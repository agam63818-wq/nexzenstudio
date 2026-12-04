import type { Metadata } from 'next';
import { Percent, ShieldCheck, TicketPercent } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';
import { CouponCreateForm } from '@/components/admin/store/coupon-create-form';
import { StoreFormButton } from '@/components/admin/store/store-form-button';
import { setCouponStatus } from '@/app/admin/(dashboard)/store/coupon-actions';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Coupons', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getCoupons() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const [{ data: coupons, error: couponError }, { data: products, error: productError }] = await Promise.all([
      admin.from('store_coupons').select('id,code,discount_type,discount_value,min_subtotal_paise,max_redemptions,redeemed_count,product_id,starts_at,expires_at,status').order('created_at', { ascending: false }),
      admin.from('store_products').select('id,slug,title,status').eq('status', 'published').order('title'),
    ]);
    if (couponError) throw couponError;
    if (productError) throw productError;
    return { coupons: coupons ?? [], products: products ?? [] };
  } catch (error) {
    console.warn('Store coupons are not available:', error);
    return null;
  }
}

function formatDiscount(coupon: { discount_type: string; discount_value: number }) {
  return coupon.discount_type === 'percent' ? `${coupon.discount_value}% off` : `₹${(Number(coupon.discount_value) / 100).toLocaleString('en-IN')} off`;
}

export default async function StoreCouponsPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const data = await getCoupons();
  const productSlugs = data?.products.map((product) => product.slug) ?? [];
  return <StoreModuleShell eyebrow="Digital store" title="Coupons" description="Create controlled discounts with server-side validation, one-use-per-customer redemption and automatic release for failed payments.">{data ? <><div className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl glass p-5"><TicketPercent size={17} className="text-neon-purple" /><p className="mt-4 font-display text-2xl font-black text-white">{data.coupons.length}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Total coupons</p></div><div className="rounded-2xl glass p-5"><Percent size={17} className="text-neon-cyan" /><p className="mt-4 font-display text-2xl font-black text-white">{data.coupons.filter((coupon) => coupon.status === 'active').length}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Active now</p></div><div className="rounded-2xl glass p-5"><ShieldCheck size={17} className="text-emerald-300" /><p className="mt-4 font-display text-2xl font-black text-white">{data.coupons.reduce((total, coupon) => total + Number(coupon.redeemed_count), 0)}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Reserved / used</p></div></div><div className="mt-6"><CouponCreateForm productSlugs={productSlugs} /></div><div className="mt-6 overflow-x-auto rounded-2xl glass"><table className="w-full min-w-[880px] text-sm"><thead><tr className="border-b border-white/10 text-left text-[10px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Code</th><th className="px-5 py-3">Discount</th><th className="px-5 py-3">Scope</th><th className="px-5 py-3">Usage</th><th className="px-5 py-3">Window</th><th className="px-5 py-3 text-right">State</th></tr></thead><tbody>{data.coupons.map((coupon) => { const product = data.products.find((item) => item.id === coupon.product_id); const usage = coupon.max_redemptions ? `${coupon.redeemed_count}/${coupon.max_redemptions}` : `${coupon.redeemed_count}/∞`; return <tr key={coupon.id} className="border-b border-white/5"><td className="px-5 py-4 font-mono font-semibold text-white">{coupon.code}</td><td className="px-5 py-4 text-slate-300">{formatDiscount(coupon)}</td><td className="px-5 py-4 text-xs text-slate-500">{product?.slug ?? 'All published products'}</td><td className="px-5 py-4 text-xs text-slate-400">{usage}</td><td className="px-5 py-4 text-xs text-slate-500">{coupon.expires_at ? `until ${new Date(coupon.expires_at).toLocaleDateString('en-IN')}` : 'No expiry'}</td><td className="px-5 py-4"><div className="flex justify-end gap-2"><span className={`rounded-full border px-2.5 py-1 text-[10px] capitalize ${coupon.status === 'active' ? 'border-emerald-400/20 text-emerald-300' : 'border-white/10 text-slate-500'}`}>{coupon.status}</span>{coupon.status === 'active' ? <form action={setCouponStatus.bind(null, coupon.id, 'paused')}><StoreFormButton pendingLabel="Pausing…" className="text-xs text-amber-200 hover:text-white">Pause</StoreFormButton></form> : coupon.status === 'paused' ? <form action={setCouponStatus.bind(null, coupon.id, 'active')}><StoreFormButton pendingLabel="Activating…" className="text-xs text-emerald-200 hover:text-white">Activate</StoreFormButton></form> : null}</div></td></tr>; })}</tbody></table>{data.coupons.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No coupons created yet.</p>}</div></> : <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Coupons are migration-gated:</span> apply the prepared 0016 operations migration in staging before creating discounts.</div>}</StoreModuleShell>;
}
