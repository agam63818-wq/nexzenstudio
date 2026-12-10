import type { Metadata } from 'next';
import Link from 'next/link';
import { ClipboardList, CreditCard, LockKeyhole } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';
import { ManualGrantForm } from '@/components/admin/store/manual-grant-form';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Orders', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getCommerceSnapshot() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const [{ data: orders, error: ordersError }, { data: entitlements, error: entitlementsError }, { data: products, error: productsError }] = await Promise.all([
      admin.from('store_orders').select('id,customer_id,total_paise,currency,status,created_at,paid_at').order('created_at', { ascending: false }).limit(50),
      admin.from('store_entitlements').select('id,customer_id,product_id,source_type,status,created_at').order('created_at', { ascending: false }).limit(100),
      admin.from('store_products').select('id,slug,title,status').order('title'),
    ]);
    if (ordersError) throw ordersError;
    if (entitlementsError) throw entitlementsError;
    if (productsError) throw productsError;
    const customerIds = [...new Set([...(orders ?? []).map((order) => order.customer_id), ...(entitlements ?? []).map((grant) => grant.customer_id)])];
    const { data: customers, error: customersError } = customerIds.length ? await admin.from('store_customers').select('id,email_normalized').in('id', customerIds) : { data: [], error: null };
    if (customersError) throw customersError;
    const emailById = new Map((customers ?? []).map((customer) => [customer.id, customer.email_normalized]));
    const titleById = new Map((products ?? []).map((product) => [product.id, product.title]));
    return { orders: orders ?? [], entitlements: entitlements ?? [], products: products ?? [], emailById, titleById };
  } catch (error) {
    console.warn('Commerce snapshot unavailable:', error);
    return null;
  }
}

function formatINR(paise: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(paise) / 100);
}

export default async function StoreOrdersPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const snapshot = await getCommerceSnapshot();
  const confirmed = snapshot?.orders.filter((order) => ['paid', 'partially_refunded', 'refunded'].includes(order.status)) ?? [];
  const revenue = confirmed.reduce((total, order) => total + Number(order.total_paise), 0);
  const productSlugs = snapshot?.products.filter((product) => product.status !== 'archived').map((product) => product.slug) ?? [];

  return <StoreModuleShell eyebrow="Digital store" title="Orders and access" description="Review verified payment state, customer references and entitlement history without exposing private delivery paths. Payment records are server-verified Razorpay transactions with immutable customer and order snapshots."><div className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl glass p-5"><ClipboardList size={18} className="text-neon-purple" /><p className="mt-4 font-display text-2xl font-black text-white">{confirmed.length}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Confirmed orders</p></div><div className="rounded-2xl glass p-5"><CreditCard size={18} className="text-neon-cyan" /><p className="mt-4 font-display text-2xl font-black text-white">{formatINR(revenue)}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Recorded revenue</p></div><div className="rounded-2xl glass p-5"><LockKeyhole size={18} className="text-neon-gold" /><p className="mt-4 font-display text-2xl font-black text-white">{snapshot?.entitlements.filter((grant) => grant.status === 'active').length ?? 0}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Active entitlements</p></div></div><div className="mt-6">{snapshot ? <div className="overflow-x-auto rounded-2xl glass"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b border-white/10 text-left text-[10px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th></tr></thead><tbody>{snapshot.orders.map((order) => <tr key={order.id} className="border-b border-white/5"><td className="px-5 py-4"><Link href={`/admin/store/orders/${order.id}`} className="font-mono text-xs text-slate-400 transition hover:text-neon-cyan">{order.id.slice(0, 8)}…</Link></td><td className="px-5 py-4 text-slate-300">{snapshot.emailById.get(order.customer_id) ?? '—'}</td><td className="px-5 py-4 font-display font-semibold text-white">{formatINR(Number(order.total_paise))}</td><td className="px-5 py-4"><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] capitalize text-slate-400">{order.status.replace('_', ' ')}</span></td><td className="px-5 py-4 text-xs text-slate-600">{new Date(order.created_at).toLocaleString('en-IN')}</td></tr>)}</tbody></table>{snapshot.orders.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No orders recorded yet.</p>}</div> : <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Commerce schema not connected:</span> apply only the reconciled migrations in staging before expecting order data.</div>}</div><div className="mt-6">{snapshot && <ManualGrantForm productSlugs={productSlugs} />}</div></StoreModuleShell>;
}
