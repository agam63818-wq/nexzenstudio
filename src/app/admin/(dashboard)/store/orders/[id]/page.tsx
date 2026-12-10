import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CreditCard, LockKeyhole, Package, UserRound } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';
import { RefundForm } from '@/components/admin/store/refund-form';
import { RevokeEntitlementForm } from '@/components/admin/store/revoke-entitlement-form';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Order Detail', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface Params { params: Promise<{ id: string }> }

async function getOrder(id: string) {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const { data: baseOrder, error: orderError } = await admin.from('store_orders').select('id,customer_id,total_paise,subtotal_paise,discount_paise,currency,status,provider_order_id,customer_name,customer_phone,email_snapshot,created_at,paid_at').eq('id', id).maybeSingle();
    if (orderError) throw orderError;
    if (!baseOrder) return null;
    let couponCodeSnapshot: string | null = null;
    const { data: couponSnapshot } = await admin.from('store_orders').select('coupon_code_snapshot').eq('id', id).maybeSingle();
    if (couponSnapshot && typeof couponSnapshot.coupon_code_snapshot === 'string') couponCodeSnapshot = couponSnapshot.coupon_code_snapshot;
    const order = { ...baseOrder, coupon_code_snapshot: couponCodeSnapshot };
    const [{ data: customer, error: customerError }, { data: items, error: itemsError }, { data: payments, error: paymentsError }, { data: entitlements, error: entitlementsError }] = await Promise.all([
      admin.from('store_customers').select('id,email_normalized,customer_type,user_id').eq('id', order.customer_id).maybeSingle(),
      admin.from('store_order_items').select('id,product_id,title_snapshot,product_kind_snapshot,unit_price_paise,quantity,line_total_paise').eq('order_id', id).order('created_at'),
      admin.from('store_payments').select('id,provider_order_id,provider_payment_id,amount_paise,currency,status,signature_verified,captured_at,refunded_at,created_at').eq('order_id', id).order('created_at', { ascending: false }),
      admin.from('store_entitlements').select('id,product_id,source_type,status,granted_at,revoked_at,revocation_reason').eq('customer_id', order.customer_id).order('created_at', { ascending: false }),
    ]);
    if (customerError) throw customerError;
    if (itemsError) throw itemsError;
    if (paymentsError) throw paymentsError;
    if (entitlementsError) throw entitlementsError;
    const paymentIds = (payments ?? []).map((payment) => payment.id);
    const { data: refunds, error: refundsError } = paymentIds.length ? await admin.from('store_refunds').select('id,payment_id,provider_refund_id,amount_paise,status,created_at,processed_at').in('payment_id', paymentIds).order('created_at', { ascending: false }) : { data: [], error: null };
    if (refundsError) throw refundsError;
    const productIds = [...new Set([...(items ?? []).map((item) => item.product_id), ...(entitlements ?? []).map((item) => item.product_id)])];
    const { data: products, error: productsError } = productIds.length ? await admin.from('store_products').select('id,slug,title').in('id', productIds) : { data: [], error: null };
    if (productsError) throw productsError;
    return { order, customer, items: items ?? [], payments: payments ?? [], refunds: refunds ?? [], entitlements: entitlements ?? [], products: products ?? [] };
  } catch (error) {
    console.warn('Store order detail is not available:', error);
    return undefined;
  }
}

function formatINR(paise: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(paise) / 100);
}

export default async function StoreOrderDetailPage({ params }: Params) {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const { id } = await params;
  const data = await getOrder(id);
  if (data === null) notFound();
  if (!data) return <StoreModuleShell eyebrow="Digital store" title="Order detail unavailable" description="The commerce schema is not connected or this order could not be read."><div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm text-slate-400">Apply the prepared store migrations in staging before opening order detail.</div></StoreModuleShell>;
  const { order, customer, items, payments, refunds, entitlements, products } = data;
  const productMap = new Map(products.map((product) => [product.id, product]));
  const refundsByPayment = new Map<string, typeof refunds>();
  for (const refund of refunds) refundsByPayment.set(refund.payment_id, [...(refundsByPayment.get(refund.payment_id) ?? []), refund]);

  return <StoreModuleShell eyebrow="Digital store" title="Order detail" description="Inspect immutable line-item snapshots, provider attempts, refunds and entitlement state from one audited view. Payment records are server-verified Razorpay transactions; customer name, email and phone are stored as the immutable checkout snapshot."><Link href="/admin/store/orders" className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to orders</Link><div className="mt-5 grid gap-4 sm:grid-cols-4"><div className="rounded-2xl glass p-5"><Package size={17} className="text-neon-purple" /><p className="mt-4 font-mono text-sm text-white">{order.id.slice(0, 12)}…</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Local order</p></div><div className="rounded-2xl glass p-5"><CreditCard size={17} className="text-neon-cyan" /><p className="mt-4 font-display text-2xl font-black text-white">{formatINR(Number(order.total_paise), order.currency)}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">{order.status.replace('_', ' ')}</p></div><div className="rounded-2xl glass p-5"><UserRound size={17} className="text-neon-gold" /><p className="mt-4 truncate text-sm font-semibold text-white">{order.customer_name ?? 'Name not captured'}</p><p className="mt-1 truncate text-xs text-slate-400">{customer?.email_normalized ?? order.email_snapshot}</p><p className="mt-1 text-xs text-slate-400">{order.customer_phone ?? 'Phone not captured'}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">{customer?.customer_type ?? 'customer'}</p></div><div className="rounded-2xl glass p-5"><LockKeyhole size={17} className="text-emerald-300" /><p className="mt-4 font-display text-2xl font-black text-white">{entitlements.filter((item) => item.status === 'active').length}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Active grants</p></div></div><div className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]"><section className="rounded-2xl glass p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Immutable order snapshot</p><h2 className="mt-1 font-display text-lg font-bold text-white">Items and pricing</h2></div>{order.provider_order_id && <span className="font-mono text-[10px] text-slate-600">Razorpay {order.provider_order_id}</span>}</div><div className="mt-5 divide-y divide-white/5">{items.map((item) => <div key={item.id} className="py-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-white">{item.title_snapshot}</p><p className="mt-1 text-xs text-slate-500">{item.product_kind_snapshot} · {item.quantity} × {formatINR(Number(item.unit_price_paise), order.currency)}</p></div><span className="font-display font-bold text-slate-200">{formatINR(Number(item.line_total_paise), order.currency)}</span></div>{item.product_kind_snapshot === 'bundle' && <p className="mt-2 text-[11px] text-neon-cyan">Bundle component set is snapshotted separately at checkout.</p>}</div>)}</div><div className="mt-4 border-t border-white/10 pt-4 text-sm"><div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{formatINR(Number(order.subtotal_paise), order.currency)}</span></div><div className="mt-2 flex justify-between text-slate-500"><span>Coupon {order.coupon_code_snapshot ? `(${order.coupon_code_snapshot})` : ''}</span><span>−{formatINR(Number(order.discount_paise), order.currency)}</span></div><div className="mt-3 flex justify-between font-semibold text-white"><span>Total</span><span>{formatINR(Number(order.total_paise), order.currency)}</span></div></div></section><section className="rounded-2xl glass p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Provider attempts</p><h2 className="mt-1 font-display text-lg font-bold text-white">Payments and refunds</h2><div className="mt-5 space-y-4">{payments.map((payment) => { const paymentRefunds = refundsByPayment.get(payment.id) ?? []; const reserved = paymentRefunds.filter((refund) => ['created', 'processed'].includes(refund.status)).reduce((sum, refund) => sum + Number(refund.amount_paise), 0); const remaining = Number(payment.amount_paise) - reserved; return <div key={payment.id} className="rounded-xl border border-white/10 bg-black/10 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-white">{payment.provider_payment_id ?? 'No provider payment ID'}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">{payment.status} · {payment.signature_verified ? 'signature verified' : 'not signature verified'}</p></div><span className="font-display font-bold text-slate-200">{formatINR(Number(payment.amount_paise), payment.currency)}</span></div>{paymentRefunds.length > 0 && <div className="mt-3 space-y-1 border-t border-white/10 pt-3">{paymentRefunds.map((refund) => <p key={refund.id} className="flex justify-between gap-3 text-[11px] text-slate-500"><span>Refund {refund.provider_refund_id}</span><span>{formatINR(Number(refund.amount_paise), payment.currency)} · {refund.status}</span></p>)}</div>}{payment.provider_payment_id && ['verified', 'partially_refunded'].includes(payment.status) && remaining > 0 && <RefundForm orderId={order.id} paymentId={payment.id} paymentIdForProvider={payment.provider_payment_id} maxAmountPaise={remaining} />}</div>; })}{payments.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-600">No payment attempts recorded.</p>}</div></section></div><section className="mt-6 rounded-2xl glass p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Entitlements</p><h2 className="mt-1 font-display text-lg font-bold text-white">Access and revocation</h2></div><span className="text-xs text-slate-600">{entitlements.length} recorded</span></div><div className="mt-5 grid gap-3 md:grid-cols-2">{entitlements.map((entitlement) => <div key={entitlement.id} className="rounded-xl border border-white/10 bg-black/10 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-white">{productMap.get(entitlement.product_id)?.title ?? 'Archived product'}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">{entitlement.source_type} · granted {new Date(entitlement.granted_at).toLocaleString('en-IN')}</p></div><span className={`rounded-full border px-2.5 py-1 text-[10px] capitalize ${entitlement.status === 'active' ? 'border-emerald-400/20 text-emerald-300' : 'border-red-400/20 text-red-300'}`}>{entitlement.status}</span></div>{entitlement.status === 'active' ? <RevokeEntitlementForm entitlementId={entitlement.id} /> : <p className="mt-3 text-xs text-slate-600">{entitlement.revocation_reason ?? 'Access revoked'}.</p>}</div>)}</div>{entitlements.length === 0 && <p className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-600">No entitlements recorded for this customer.</p>}</section><p className="mt-6 text-[11px] text-slate-700">Created {new Date(order.created_at).toLocaleString('en-IN')}{order.paid_at ? ` · paid ${new Date(order.paid_at).toLocaleString('en-IN')}` : ''}</p></StoreModuleShell>;
}
