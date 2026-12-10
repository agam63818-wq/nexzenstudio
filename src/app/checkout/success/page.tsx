import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Download, ExternalLink, Library, LockKeyhole } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getGuestCustomerFromSession } from '@/lib/store/guest';
import { GuestClaimForm } from '@/components/store/guest-claim-form';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Payment confirmed',
  description: 'Your verified NexZen Studio purchase and private download access.',
  robots: { index: false, follow: false },
};

type SuccessSnapshot = {
  order: { id: string; total_paise: number; currency: string; status: string; created_at: string };
  items: Array<{ id: string; title: string; productTitle: string; itemType: 'file' | 'link' }>;
};

async function getSuccessSnapshot(orderId: string): Promise<SuccessSnapshot | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const auth = await createClient();
  const { data: userData } = await auth.auth.getUser();
  const admin = createAdminClient();
  let customerId: string | null = null;

  if (userData.user) {
    const { data: customer } = await admin.from('store_customers').select('id').eq('user_id', userData.user.id).maybeSingle();
    customerId = customer?.id ?? null;
  } else {
    customerId = (await getGuestCustomerFromSession())?.id ?? null;
  }
  if (!customerId) return null;

  const { data: order, error: orderError } = await admin
    .from('store_orders')
    .select('id,customer_id,total_paise,currency,status,created_at')
    .eq('id', orderId)
    .eq('customer_id', customerId)
    .in('status', ['paid', 'partially_refunded'])
    .maybeSingle();
  if (orderError) throw orderError;
  if (!order) return null;

  const { data: orderItems, error: itemError } = await admin
    .from('store_order_items')
    .select('id,product_id,product_kind_snapshot,title_snapshot')
    .eq('order_id', order.id)
    .order('created_at');
  if (itemError) throw itemError;
  const bundleItemIds = (orderItems ?? []).filter((item) => item.product_kind_snapshot === 'bundle').map((item) => item.id);
  const { data: componentRows, error: componentError } = bundleItemIds.length
    ? await admin.from('store_order_item_components').select('order_item_id,component_product_id').in('order_item_id', bundleItemIds)
    : { data: [], error: null };
  if (componentError) throw componentError;
  const componentIdsByItem = new Map<string, string[]>();
  for (const component of componentRows ?? []) componentIdsByItem.set(component.order_item_id, [...(componentIdsByItem.get(component.order_item_id) ?? []), component.component_product_id]);
  const productIds = [...new Set((orderItems ?? []).flatMap((item) => item.product_kind_snapshot === 'bundle' ? (componentIdsByItem.get(item.id) ?? []) : [item.product_id]))];
  if (!productIds.length) return { order, items: [] };

  const [{ data: access, error: accessError }, { data: entitlements, error: entitlementError }, { data: products, error: productError }, { data: delivery, error: deliveryError }] = await Promise.all([
    admin.from('store_product_access').select('product_id').eq('customer_id', customerId).eq('status', 'active').in('product_id', productIds),
    admin.from('store_entitlements').select('product_id').eq('customer_id', customerId).eq('status', 'active').in('product_id', productIds),
    admin.from('store_products').select('id,title').in('id', productIds),
    admin.from('store_product_delivery_items').select('id,product_id,title,item_type').eq('access_mode', 'buyer_only').in('item_type', ['file', 'link']).in('product_id', productIds).order('sort_order'),
  ]);
  if (accessError) throw accessError;
  if (entitlementError) throw entitlementError;
  if (productError) throw productError;
  if (deliveryError) throw deliveryError;

  const accessIds = new Set((access ?? []).map((row) => row.product_id));
  const entitledIds = new Set((entitlements ?? []).map((row) => row.product_id));
  const productTitle = new Map((products ?? []).map((product) => [product.id, product.title]));
  const purchasedIds = new Set((orderItems ?? []).map((item) => item.product_id).filter((id) => accessIds.has(id) && entitledIds.has(id)));
  return {
    order,
    items: (delivery ?? [])
      .filter((item) => purchasedIds.has(item.product_id))
      .map((item) => ({ id: item.id, title: item.title, productTitle: productTitle.get(item.product_id) ?? 'Purchased product', itemType: item.item_type === 'link' ? 'link' as const : 'file' as const })),
  };
}

function formatINR(paise: number, currency: string) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(paise) / 100);
}

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const { order: orderId } = await searchParams;
  const snapshot = await getSuccessSnapshot(String(orderId ?? '')).catch(() => null);

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_65%_60%_at_50%_0%,rgba(16,185,129,0.14),transparent_70%)]" />
      <Container size="narrow" className="relative py-12 sm:py-16">
        {snapshot ? (
          <>
            <div className="rounded-card border border-emerald-400/25 bg-emerald-400/[0.06] p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><CheckCircle2 size={22} aria-hidden="true" /></span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-200">Payment verified</p>
                  <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-fg sm:text-4xl">Your private library is ready.</h1>
                  <p className="mt-3 text-[13px] leading-relaxed text-muted">The server verified the Razorpay signature, captured status, amount and currency. Your download access is now protected by the same entitlement checks used in My Library.</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-emerald-300/15 pt-4 text-[11px] text-muted">
                <span>Order {snapshot.order.id.slice(0, 8)}…</span>
                <span>{formatINR(snapshot.order.total_paise, snapshot.order.currency)}</span>
                <span>{new Date(snapshot.order.created_at).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <section className="mt-6 rounded-card border border-line bg-surface/60 p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-cyan-400/10 text-cyan-300"><Download size={16} aria-hidden="true" /></span>
                <div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-300">Verified delivery</p><h2 className="mt-1 font-display text-xl font-semibold text-fg">Access your purchase</h2></div>
              </div>
              {snapshot.items.length ? (
                <ul className="mt-5 space-y-2.5">
                  {snapshot.items.map((item) => {
                    const isLink = item.itemType === 'link';
                    return (
                      <li key={item.id}>
                        <a href={`/api/store/download?item=${encodeURIComponent(item.id)}`} className="flex min-h-[54px] items-center justify-between gap-4 rounded-xl border border-line bg-white/[0.03] px-4 text-[13px] text-fg transition hover:border-cyan-400/30 hover:bg-cyan-400/[0.06]">
                          <span className="min-w-0"><span className="block truncate">{item.title}</span><span className="mt-0.5 block text-[10px] text-muted">{item.productTitle}</span></span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-cyan-400/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-200">{isLink ? <ExternalLink size={13} aria-hidden="true" /> : <Download size={13} aria-hidden="true" />} {isLink ? 'Open link' : 'Download PDF'}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-4 text-[12px] leading-relaxed text-amber-100/80">Your payment is verified, but the private delivery item is still being indexed. Open My Library in a moment or use the resend link below.</p>
              )}
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <Link href="/my-purchases" className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[13px] font-semibold text-white"><Library size={14} aria-hidden="true" /> Open My Library</Link>
                <Link href="/store" className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-line px-5 text-[13px] font-semibold text-fg">Continue browsing</Link>
              </div>
            </section>

            <GuestClaimForm />
          </>
        ) : (
          <EmptyState icon={<LockKeyhole size={19} />} tone="warn" title="This purchase page is unavailable" body="Open My Library with the same account or verified guest session used at checkout. If you need a new access link, request one below." action={<Link href="/my-purchases" className="inline-flex min-h-[44px] items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-white">Open My Library</Link>} />
        )}
      </Container>
    </section>
  );
}
