import type { Metadata } from 'next';
import { BarChart3, Download, Eye, MousePointerClick, ShoppingBag, TrendingUp } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Analytics', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getAnalytics() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [{ data: events, error: eventError }, { data: orders, error: orderError }, { data: products, error: productError }] = await Promise.all([
      admin.from('store_analytics_events').select('event_type,product_id,page_id,created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(10000),
      admin.from('store_orders').select('id,total_paise,status,created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(1000),
      admin.from('store_products').select('id,title,slug').order('title'),
    ]);
    if (eventError) throw eventError;
    if (orderError) throw orderError;
    if (productError) throw productError;
    return { events: events ?? [], orders: orders ?? [], products: products ?? [] };
  } catch (error) {
    console.warn('Store analytics are not available:', error);
    return null;
  }
}

function Metric({ label, value, icon: Icon, tone, note }: { label: string; value: string; icon: typeof Eye; tone: string; note: string }) {
  return <div className="rounded-2xl glass p-5"><Icon size={17} className={tone} /><p className={`mt-4 font-display text-2xl font-black ${tone}`}>{value}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-[10px] text-slate-700">{note}</p></div>;
}

export default async function StoreAnalyticsPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const data = await getAnalytics();
  if (!data) return <StoreModuleShell eyebrow="Digital store" title="Commerce analytics" description="A privacy-preserving funnel for product views, checkout starts, verified orders and delivery events."><div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Analytics migration is pending:</span> apply the prepared 0016 operations migration in staging before collecting events.</div></StoreModuleShell>;
  const eventCount = (type: string) => data.events.filter((event) => event.event_type === type).length;
  const views = eventCount('product_view');
  const checkoutStarts = eventCount('checkout_start');
  const confirmedOrders = data.orders.filter((order) => ['paid', 'partially_refunded', 'refunded'].includes(order.status));
  const conversion = checkoutStarts ? `${((confirmedOrders.length / checkoutStarts) * 100).toFixed(1)}%` : '—';
  const revenue = confirmedOrders.reduce((total, order) => total + Number(order.total_paise), 0);
  const productMap = new Map(data.products.map((product) => [product.id, product]));
  const productViews = new Map<string, number>();
  for (const event of data.events.filter((item) => item.event_type === 'product_view' && item.product_id)) productViews.set(event.product_id!, (productViews.get(event.product_id!) ?? 0) + 1);
  const topProducts = [...productViews.entries()].sort(([, left], [, right]) => right - left).slice(0, 8);

  return <StoreModuleShell eyebrow="Digital store" title="Commerce analytics" description="A privacy-preserving funnel for product views, checkout starts, verified orders and delivery events. Window: last 30 days."><div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5"><Metric label="Product views" value={String(views)} icon={Eye} tone="text-neon-cyan" note="Tracked page views" /><Metric label="Checkout starts" value={String(checkoutStarts)} icon={MousePointerClick} tone="text-neon-purple" note="Client handoffs" /><Metric label="Verified orders" value={String(confirmedOrders.length)} icon={ShoppingBag} tone="text-neon-gold" note="Captured payments" /><Metric label="Conversion rate" value={conversion} icon={TrendingUp} tone="text-emerald-300" note="Orders / starts" /><Metric label="Delivery events" value={String(eventCount('delivery_download'))} icon={Download} tone="text-neon-magenta" note="Protected opens" /></div><div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.8fr]"><div className="rounded-2xl glass p-6"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-purple/10 text-neon-purple"><BarChart3 size={18} /></span><div><h2 className="font-semibold text-white">Product signal</h2><p className="mt-1 text-xs text-slate-500">Raw visitor identifiers are hashed and never shown.</p></div></div>{topProducts.length ? <div className="mt-6 space-y-3">{topProducts.map(([productId, count], index) => { const product = productMap.get(productId); return <div key={productId} className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 font-mono text-[10px] text-neon-purple">0{index + 1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{product?.title ?? 'Archived product'}</p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-neon-gradient" style={{ width: `${Math.max(8, (count / topProducts[0][1]) * 100)}%` }} /></div></div><span className="text-xs text-slate-500">{count} view{count === 1 ? '' : 's'}</span></div>; })}</div> : <div className="mt-6 grid h-36 place-items-center rounded-xl border border-dashed border-white/10 bg-black/10"><p className="text-xs uppercase tracking-[0.18em] text-slate-700">No product events yet</p></div>}</div><div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/10 to-transparent p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Revenue signal</p><p className="mt-3 font-display text-3xl font-black text-white">₹{(revenue / 100).toLocaleString('en-IN')}</p><p className="mt-1 text-xs text-slate-500">Recorded confirmed-order gross total</p><div className="mt-6 space-y-3 text-xs"><div className="flex justify-between gap-3 text-slate-500"><span>Sales-page views</span><span className="text-slate-300">{eventCount('sales_page_view')}</span></div><div className="flex justify-between gap-3 text-slate-500"><span>Successful purchase events</span><span className="text-slate-300">{eventCount('purchase_success')}</span></div><div className="flex justify-between gap-3 text-slate-500"><span>Failed / pending orders</span><span className="text-slate-300">{data.orders.filter((order) => ['failed', 'pending'].includes(order.status)).length}</span></div></div></div></div></StoreModuleShell>;
}
