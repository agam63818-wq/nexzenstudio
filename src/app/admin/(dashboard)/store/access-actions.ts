'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requireStoreAdmin, errorMessage, formString } from '@/lib/store/admin';
import { grantEntitlement } from '@/lib/store/commerce';
import { isValidEmail, normalizeEmail } from '@/lib/store/security';

export type AccessActionResult = { ok: boolean; message: string };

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
      const grantKey = `${sourceType}:${customerId}:${target.id}:${reference}`;
      const result = await grantEntitlement({
        orderItemId: null,
        paymentId: null,
        customerId,
        productId: target.id,
        sourceType: target.sourceType,
        sourceReference: reference,
        grantKey,
        grantedBy: user.id,
        grantReason: reason,
        approvalReference: sourceType === 'migration' ? approvalReference : null,
        eventSource: sourceType as 'manual' | 'migration',
        eventReason: reason,
        metadata: { email_normalized: email, grant_key: grantKey, selected_product_slug: productSlug },
      });
      if (result.created) recorded += 1;
    }

    revalidatePath('/admin/store/orders');
    revalidatePath('/my-purchases');
    return { ok: true, message: recorded ? `${sourceType === 'migration' ? 'Migration' : 'Manual'} access recorded for ${recorded} product${recorded === 1 ? '' : 's'}.` : 'That approved grant is already recorded.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function revokeStoreEntitlement(entitlementId: string, reason: string): Promise<AccessActionResult> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const cleanReason = reason.trim();
    if (cleanReason.length < 10) throw new Error('Add a revocation reason of at least 10 characters.');
    const { data: entitlement, error: entitlementError } = await admin.from('store_entitlements').select('id,customer_id,product_id,access_id').eq('id', entitlementId).eq('status', 'active').maybeSingle();
    if (entitlementError) throw entitlementError;
    if (!entitlement) throw new Error('Active entitlement was not found.');

    const { data: revokeResult, error: revokeError } = await admin.rpc('store_revoke_entitlement', {
      p_entitlement_id: entitlement.id,
      p_actor_user_id: user.id,
      p_reason: cleanReason,
    });
    if (revokeError) throw revokeError;
    if (!revokeResult) throw new Error('Entitlement revocation did not return a result.');
    revalidatePath('/admin/store/orders');
    revalidatePath('/my-purchases');
    return { ok: true, message: 'Entitlement revoked and access recomputed.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function revokeStoreEntitlementFromForm(formData: FormData): Promise<AccessActionResult> {
  return revokeStoreEntitlement(formString(formData, 'entitlement_id'), formString(formData, 'reason'));
}
