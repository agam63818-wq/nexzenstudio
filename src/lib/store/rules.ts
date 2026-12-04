export type CouponRule = {
  discount_type: 'fixed' | 'percent';
  discount_value: number;
  min_subtotal_paise: number;
};

/**
 * Coupon math is deliberately side-effect free so it can be exercised without
 * a database or provider fixture. The database reservation function repeats
 * the same calculation before it mutates redemption state.
 */
export function calculateCouponDiscount(coupon: CouponRule, subtotalPaise: number) {
  if (!Number.isInteger(subtotalPaise) || subtotalPaise <= 0 || subtotalPaise < Number(coupon.min_subtotal_paise)) return 0;
  const discount = coupon.discount_type === 'percent'
    ? Math.floor((subtotalPaise * Number(coupon.discount_value)) / 100)
    : Math.min(subtotalPaise, Number(coupon.discount_value));
  return discount > 0 && discount < subtotalPaise ? discount : 0;
}

/**
 * A sales page may render only products explicitly linked from its product
 * collection blocks. This prevents a globally featured catalog item from
 * appearing in a page hero when it is not part of that page.
 */
export function selectSalesPageProducts<T extends { slug: string }>(products: readonly T[], linkedSlugs: readonly string[]) {
  const linked = new Set(linkedSlugs);
  return products.filter((product) => linked.has(product.slug));
}

/**
 * Storage objects are managed only below a product-specific prefix. The
 * caller still chooses the bucket and access mode; this helper only protects
 * path ownership and traversal boundaries.
 */
export function isManagedProductPath(path: string | null | undefined, productId: string, prefix: 'public' | 'private') {
  const managedPrefix = `products/${productId}/${prefix}/`;
  return Boolean(path && path.startsWith(managedPrefix) && path.length > managedPrefix.length && !path.includes('..') && !path.startsWith('/'));
}
