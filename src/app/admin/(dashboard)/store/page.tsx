import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, BarChart3, Blocks, CircleDollarSign, LayoutTemplate, Package, Plus, ShoppingBag, Sparkles, TicketPercent } from 'lucide-react';
import { MOCK_PRODUCTS, formatINR } from '@/lib/store/mock-data';
import { requireStoreAdmin } from '@/lib/store/admin';
import { isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Digital Store', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getOverview() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const [{ data: products, error: productError }, { data: pages, error: pageError }, { data: orders, error: orderError }] = await Promise.all([
      admin.from('store_products').select('id,slug,title,category,delivery_label,price_paise,status').order('created_at', { ascending: false }),
      admin.from('store_sales_pages').select('id,status').order('created_at', { ascending: false }),
      admin.from('store_orders').select('total_paise,status').order('created_at', { ascending: false }).limit(1000),
    ]);
    if (productError) throw productError;
    if (pageError) throw pageError;
    if (orderError) throw orderError;
    const confirmed = (orders ?? []).filter((order) => ['paid', 'partially_refunded', 'refunded'].includes(order.status));
    return { products: products ?? [], pages: pages ?? [], orders: orders ?? [], revenue: confirmed.reduce((sum, order) => sum + Number(order.total_paise), 0) };
  } catch (error) {
    console.warn('Store overview is not available:', error);
    return null;
  }
}

export default async function StoreAdminOverview() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const live = await getOverview();
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const metrics = live ? [
    { label: 'Published products', value: String(live.products.filter((product) => product.status === 'published').length), note: `${live.products.length} total catalog records`, icon: Package, tone: 'text-neon-purple' },
    { label: 'Published pages', value: String(live.pages.filter((page) => page.status === 'published').length), note: `${live.pages.length} total sales pages`, icon: LayoutTemplate, tone: 'text-neon-cyan' },
    { label: 'Recorded revenue', value: formatINR(live.revenue), note: 'confirmed provider orders', icon: CircleDollarSign, tone: 'text-neon-gold' },
    { label: 'Orders', value: String(live.orders.length), note: 'pending, failed and paid', icon: BarChart3, tone: 'text-neon-magenta' },
  ] : [
    { label: 'Published products', value: '—', note: 'catalog migration pending', icon: Package, tone: 'text-neon-purple' },
    { label: 'Sales pages', value: '—', note: 'page migration pending', icon: LayoutTemplate, tone: 'text-neon-cyan' },
    { label: 'Test revenue', value: '₹0', note: 'payments not connected', icon: CircleDollarSign, tone: 'text-neon-gold' },
    { label: 'Orders', value: '—', note: 'commerce migration pending', icon: BarChart3, tone: 'text-neon-magenta' },
  ];
  const products = live?.products ?? (allowPreviewFallback ? MOCK_PRODUCTS.slice(0, 3).map((product) => ({ id: product.id, title: product.title, category: product.category, delivery_label: product.deliveryLabel, price_paise: product.pricePaise })) : []);

  return <section className="pb-16"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><ShoppingBag size={14} /> Digital commerce</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Store command center</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Shape products, no-code sales pages and protected delivery experiences from one focused workspace. Live catalog and order metrics are read server-side.</p></div><Link href="/admin/store/products/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New product</Link></div>{!live && <div className="mt-6 flex items-start gap-3 rounded-2xl border border-neon-purple/25 bg-neon-purple/10 p-4 text-sm text-slate-300"><Sparkles size={17} className="mt-0.5 shrink-0 text-neon-purple" /><div><p className="font-semibold text-white">Migration-gated commerce workspace</p><p className="mt-1 text-xs leading-relaxed text-slate-400">Apply the reconciled store migrations in staging before expecting live catalog, order or page data. Preview content never writes to production.</p></div></div>}<div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">{metrics.map(({ label, value, note, icon: Icon, tone }) => <div key={label} className="rounded-2xl glass p-5"><Icon size={17} className={tone} /><p className={`mt-4 font-display text-2xl font-black ${tone}`}>{value}</p><p className="mt-1 text-xs font-semibold text-white">{label}</p><p className="mt-1 text-[10px] text-slate-600">{note}</p></div>)}</div><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{ href: '/admin/store/products', title: 'Product manager', body: 'Create products, set pricing and arrange delivery items.', icon: Package }, { href: '/admin/store/pages', title: 'Landing page builder', body: 'Compose structured multi-product sales pages.', icon: Blocks }, { href: '/admin/store/orders', title: 'Orders and access', body: 'Review payments, refunds and entitlement history.', icon: ShoppingBag }, { href: '/admin/store/coupons', title: 'Coupons', body: 'Create server-validated discounts and limits.', icon: TicketPercent }].map(({ href, title, body, icon: Icon }) => <Link key={href} href={href} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.05]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-neon-purple"><Icon size={18} /></span><div className="mt-4 flex items-center justify-between gap-3"><h2 className="font-semibold text-white">{title}</h2><ArrowUpRight size={15} className="text-slate-600 transition group-hover:text-white" /></div><p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p></Link>)}</div><div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]"><div className="rounded-2xl glass p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{live ? 'Live catalog' : allowPreviewFallback ? 'Preview catalog' : 'Catalog unavailable'}</p><h2 className="mt-1 font-display text-lg font-bold text-white">Your product signal</h2></div><Link href="/admin/store/products" className="text-xs font-semibold text-neon-cyan">Open manager</Link></div>{!live && !allowPreviewFallback ? <StoreAdminUnavailable subject="Store overview" /> : <div className="mt-5 space-y-3">{products.slice(0, 5).map((product, index) => <div key={product.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 font-mono text-xs text-neon-purple">{String(index + 1).padStart(2, '0')}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{product.title}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">{product.category ?? 'Digital product'} · {product.delivery_label ?? 'Private delivery'}</p></div><span className="font-display text-sm font-bold text-slate-300">{formatINR(Number(product.price_paise))}</span></div>)}</div>}</div><div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/10 to-transparent p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Suggested flow</p><h2 className="mt-2 font-display text-lg font-bold text-white">From idea to published offer</h2><ol className="mt-5 space-y-4">{['Draft a product and define its delivery map', 'Compose a sales page with independent product CTAs', 'Preview desktop and mobile before publishing', 'Use verified provider checkout and private delivery'].map((step, index) => <li key={step} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/15 font-mono text-[10px] text-neon-cyan">{index + 1}</span><p className="text-sm leading-relaxed text-slate-400">{step}</p></li>)}</ol></div></div></section>;
}
