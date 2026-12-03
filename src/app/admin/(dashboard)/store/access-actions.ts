'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireStoreAdmin, errorMessage, formString } from '@/lib/store/admin';
import { isValidEmail, normalizeEmail } from '@/lib/store/security';

async function ensureAccess(admin: SupabaseClient, customerId: string, productId: string) {
  const { data: activeAccess, error: activeError } = await admin
    .from('store_product_access')
    .select('id')
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'active')
    .maybeSingle();
  if (activeError) throw activeError;
  if (activeAccess) return activeAccess.id;

  const { data: revokedAccess, error: revokedError } = await admin
    .from('store_product_access')
    .select('id')
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'revoked')
    .maybeSingle();
  if (revokedError) throw revokedError;
  if (revokedAccess) {
    const { error } = await admin
      .from('store_product_access')
      .update({ status: 'active', revoked_at: null, revoked_by: null, revocation_reason: null })
      .eq('id', revokedAccess.id);
    if (error) throw error;
    return revokedAccess.id;
  }

  const { data: createdAccess, error: createError } = await admin
    .from('store_product_access')
    .insert({ customer_id: customerId, product_id: productId, status: 'active' })
    .select('id')
    .single();
  if (!createError) return createdAccess.id;
  if (createError.code !== '23505') throw createError;

  const { data: racedAccess, error: raceError } = await admin
    .from('store_product_access')
    .select('id')
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'active')
    .single();
  if (raceError) throw raceError;
  return racedAccess.id;
}

export async function grantStoreAccess(formData: FormData) {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const email = normalizeEmail(formString(formData, 'email'));
    const productSlug = formString(formData, 'product_slug');
    const sourceType = formString(formData, 'source_type', 'manual');
    const reason = formString(formData, 'grant_reason');
    const approvalReference = formString(formData, 'approval_reference');
    if (!isValidEmail(email)) throw new Error('A valid customer email is required.');
    if (!['manual', 'migration'].includes(sourceType)) throw new Error('Invalid grant source.');
    if (reason.length < 10) throw new Error('Add an audit reason of at least 10 characters.');
    if (sourceType === 'migration' && approvalReference.length < 3) throw new Error('Approved migration grants need an approval reference.');

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug,product_kind')
      .eq('slug', productSlug)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) throw new Error('Product was not found.');

    let targets: Array<{ id: string; slug: string; sourceType: 'manual' | 'migration' }> = [{ id: product.id, slug: product.slug, sourceType: sourceType as 'manual' | 'migration' }];
    if (product.product_kind === 'bundle') {
      const { data: components, error: componentError } = await admin
        .from('store_product_components')
        .select('component_product_id,sort_order')
        .eq('bundle_product_id', product.id)
        .order('sort_order');
      if (componentError) throw componentError;
      if (!components?.length) throw new Error('This bundle has no explicit components to grant.');
      const componentIds = components.map((component) => component.component_product_id);
      const { data: componentProducts, error: productsError } = await admin.from('store_products').select('id,slug').in('id', componentIds);
      if (productsError) throw productsError;
      const slugById = new Map((componentProducts ?? []).map((component) => [component.id, component.slug]));
      targets = components.flatMap((component) => {
        const slug = slugById.get(component.component_product_id);
        return slug ? [{ id: component.component_product_id, slug, sourceType: sourceType as 'manual' | 'migration' }] : [];
      });
      if (targets.length !== components.length) throw new Error('A configured bundle component no longer exists.');
    }

    const { data: existingCustomer, error: customerError } = await admin
      .from('store_customers')
      .select('id')
      .eq('email_normalized', email)
      .maybeSingle();
    if (customerError) throw customerError;
    let customerId = existingCustomer?.id;
    if (!customerId) {
      const { data: customer, error } = await admin
        .from('store_customers')
        .insert({ email_normalized: email, customer_type: 'guest' })
        .select('id')
        .single();
      if (error) throw error;
      customerId = customer.id;
    }

    const reference = sourceType === 'migration' ? approvalReference : `manual-${randomUUID()}`;
    let recorded = 0;
    for (const target of targets) {
      const accessId = await ensureAccess(admin, customerId, target.id);
      const grantKey = `${sourceType}:${customerId}:${target.id}:${reference}`;
      const { error: entitlementError } = await admin.from('store_entitlements').insert({
        order_item_id: null,
        payment_id: null,
        customer_id: customerId,
        product_id: target.id,
        access_id: accessId,
        source_type: target.sourceType,
        source_reference: reference,
        grant_key: grantKey,
        granted_by: user.id,
        grant_reason: reason,
        approval_reference: sourceType === 'migration' ? approvalReference : null,
        status: 'active',
      });
      if (entitlementError?.code === '23505') continue;
      if (entitlementError) throw entitlementError;
      recorded += 1;

      const { error: eventError } = await admin.from('store_product_access_events').upsert(
        {
          event_key: `access-grant:${accessId}:${grantKey}`,
          access_id: accessId,
          action: 'grant',
          actor_user_id: user.id,
          source: sourceType,
          source_reference: reference,
          reason,
          metadata: { email_normalized: email, grant_key: grantKey, selected_product_slug: productSlug },
        },
        { onConflict: 'event_key', ignoreDuplicates: true }
      );
      if (eventError) throw eventError;
    }

    revalidatePath('/admin/store/orders');
    revalidatePath('/my-purchases');
    return { ok: true, message: recorded ? `${sourceType === 'migration' ? 'Migration' : 'Manual'} access recorded for ${recorded} product${recorded === 1 ? '' : 's'}.` : 'That approved grant is already recorded.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function revokeStoreEntitlement(entitlementId: string, reason: string) {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const cleanReason = reason.trim();
    if (cleanReason.length < 10) throw new Error('Add a revocation reason of at least 10 characters.');
    const { data: entitlement, error: entitlementError } = await admin.from('store_entitlements').select('id,customer_id,product_id,access_id').eq('id', entitlementId).eq('status', 'active').maybeSingle();
    if (entitlementError) throw entitlementError;
    if (!entitlement) throw new Error('Active entitlement was not found.');

    const { error } = await admin.from('store_entitlements').update({ status: 'revoked', revoked_at: new Date().toISOString(), revoked_by: user.id, revocation_reason: cleanReason }).eq('id', entitlement.id).eq('status', 'active');
    if (error) throw error;
    const { count, error: remainingError } = await admin.from('store_entitlements').select('id', { count: 'exact', head: true }).eq('customer_id', entitlement.customer_id).eq('product_id', entitlement.product_id).eq('status', 'active');
    if (remainingError) throw remainingError;
    if (!count) {
      const { error: accessError } = await admin.from('store_product_access').update({ status: 'revoked', revoked_at: new Date().toISOString(), revoked_by: user.id, revocation_reason: cleanReason }).eq('id', entitlement.access_id).eq('status', 'active');
      if (accessError) throw accessError;
      const { error: eventError } = await admin.from('store_product_access_events').insert({ event_key: `access-revoke:${entitlement.id}:manual:${Date.now()}`, access_id: entitlement.access_id, action: 'revoke', actor_user_id: user.id, source: 'manual', source_reference: entitlement.id, reason: cleanReason });
      if (eventError) throw eventError;
    }
    revalidatePath('/admin/store/orders');
    revalidatePath('/my-purchases');
    return { ok: true, message: 'Entitlement revoked and access recomputed.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
