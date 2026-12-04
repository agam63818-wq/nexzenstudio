'use server';

import { revalidatePath } from 'next/cache';
import { requireStoreAdmin, errorMessage, formString } from '@/lib/store/admin';

export type CouponActionResult = { ok: boolean; message: string };

function parseDate(value: string, label: string) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(`${label} is not a valid date.`);
  return date.toISOString();
}

export async function createCoupon(formData: FormData): Promise<CouponActionResult> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const code = formString(formData, 'code').trim().toUpperCase();
    const discountType = formString(formData, 'discount_type', 'percent');
    const discountValue = Number(formString(formData, 'discount_value'));
    const minSubtotalPaise = Number(formString(formData, 'min_subtotal_paise', '0'));
    const maxRaw = formString(formData, 'max_redemptions');
    const maxRedemptions = maxRaw ? Number(maxRaw) : null;
    const startsAt = parseDate(formString(formData, 'starts_at'), 'Start date');
    const expiresAt = parseDate(formString(formData, 'expires_at'), 'Expiry date');
    const productSlug = formString(formData, 'product_slug');

    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) throw new Error('Coupon codes use 3–32 letters, numbers, hyphens or underscores.');
    if (!['fixed', 'percent'].includes(discountType)) throw new Error('Choose a fixed or percentage discount.');
    if (!Number.isInteger(discountValue) || discountValue <= 0 || (discountType === 'percent' && discountValue > 100)) throw new Error('Enter a valid discount value.');
    if (!Number.isInteger(minSubtotalPaise) || minSubtotalPaise < 0) throw new Error('Minimum subtotal must be a non-negative integer in paise.');
    if (maxRedemptions !== null && (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)) throw new Error('Maximum redemptions must be a positive integer.');
    if (startsAt && expiresAt && new Date(expiresAt) <= new Date(startsAt)) throw new Error('Expiry must be after the start date.');

    let productId: string | null = null;
    if (productSlug) {
      const { data: product, error } = await admin.from('store_products').select('id,status').eq('slug', productSlug).maybeSingle();
      if (error) throw error;
      if (!product || product.status !== 'published') throw new Error('Coupon product scope must be a published product.');
      productId = product.id;
    }

    const { error } = await admin.from('store_coupons').insert({
      code,
      discount_type: discountType,
      discount_value: discountValue,
      min_subtotal_paise: minSubtotalPaise,
      max_redemptions: maxRedemptions,
      product_id: productId,
      starts_at: startsAt,
      expires_at: expiresAt,
      status: 'active',
      created_by: user.id,
      updated_by: user.id,
    });
    if (error) throw error;
    revalidatePath('/admin/store/coupons');
    return { ok: true, message: `${code} is active and server-validated.` };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function setCouponStatus(id: string, status: 'active' | 'paused' | 'archived'): Promise<void> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const { error } = await admin.from('store_coupons').update({ status, updated_by: user.id }).eq('id', id);
    if (error) throw error;
    revalidatePath('/admin/store/coupons');
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}
