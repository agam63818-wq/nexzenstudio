import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Blocks, Clock3, LayoutTemplate, Package, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { MOCK_PRODUCTS, formatINR } from '@/lib/store/mock-data';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';
import { PurchasesComingSoonState, StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled, isStoreEnabled, isStoreTestCommerceEnabled } from '@/lib/store/feature';

export const metadata: Metadata = { title: 'Digital Store', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type CatalogProduct = {
  id: string;
  title: string;
  category: string | null;
  delivery_label: string | null;
  price_paise: number;
};

async function getOverview() {
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const [{ data: products, error: productError }, { data: pages, error: pageError }] = await Promise.all([
      admin.from('store_products').select('id,title,category,delivery_label,price_paise,status').order('created_at', { ascending: false }),
      admin.from('store_sales_pages').select('id,status').order('created_at', { ascending: false }),
    ]);
    if (productError) throw productError;
    if (pageError) throw pageError;
    return { products: products ?? [], pages: pages ?? [] };
  } catch (error) {
    console.warn('Store catalog overview is not available:', error);
    return null;
  }
}

export default async function StoreAdminOverview() {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  const live = await getOverview();
  const purchasesEnabled = isStoreEnabled();
  const testCommerceEnabled = isStoreTestCommerceEnabled();
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const previewProducts: CatalogProduct[] = MOCK_PRODUCTS.slice(0, 3).map((product) => ({
    id: product.id,
    title: product.title,
    category: product.category,
    delivery_label: product.deliveryLabel,
    price_paise: product.pricePaise,
  }));
  const products: CatalogProduct[] = live?.products ?? (allowPreviewFallback ? previewProducts : []);
  const metrics = live
    ? [
        { label: 'Published products', value: String(live.products.filter((product) => product.status === 'published').length), note: `${live.products.length} total catalog records`, icon: Package, tone: 'text-neon-purple' },
        { label: 'Published pages', value: String(live.pages.filter((page) => page.status === 'published').length), note: `${live.pages.length} total sales pages`, icon: LayoutTemplate, tone: 'text-neon-cyan' },
      ]
    : [
        { label: 'Published products', value: '—', note: 'catalog schema unavailable', icon: Package, tone: 'text-neon-purple' },
        { label: 'Published pages', value: '—', note: 'sales-page schema unavailable', icon: LayoutTemplate, tone: 'text-neon-cyan' },
      ];

  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><ShoppingBag size={14} /> Digital catalog</p>
          <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Store command center</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Create real products, upload public visual assets, and compose published sales pages from one focused workspace. {purchasesEnabled ? (testCommerceEnabled ? 'Staging Razorpay Test checkout and delivery are enabled for verification.' : 'Live checkout and delivery are enabled behind the verified payment flow.') : 'Checkout and delivery remain disabled while the catalog is being verified.'}</p>
        </div>
        <Link href="/admin/store/products/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New product</Link>
      </div>

      <div className="mt-6">
        {purchasesEnabled ? (
          <div role="status" className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-4 text-emerald-100">
            <p className="text-[13.5px] font-semibold text-fg">Purchases enabled{testCommerceEnabled ? ' · staging Test Mode' : ''}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-emerald-100/75">{testCommerceEnabled ? 'Razorpay Test checkout, verified settlement, buyer access and protected delivery are enabled only for staging verification.' : 'Live checkout, verified payment settlement, buyer access and protected downloads are enabled by the full Store gate.'}</p>
          </div>
        ) : <PurchasesComingSoonState compact />}
      </div>

      {!live && !allowPreviewFallback && <div className="mt-6"><StoreAdminUnavailable subject="Store catalog" /></div>}
      {!live && allowPreviewFallback && <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-slate-300"><Sparkles size={17} className="mt-0.5 shrink-0 text-amber-200" /><div><p className="font-semibold text-white">Preview catalog only</p><p className="mt-1 text-xs leading-relaxed text-slate-400">These preview rows are disposable and cannot be published or written to a database.</p></div></div>}

      <div className="mt-6 grid grid-cols-2 gap-4 sm:max-w-xl">{metrics.map(({ label, value, note, icon: Icon, tone }) => <div key={label} className="rounded-2xl glass p-5"><Icon size={17} className={tone} /><p className={`mt-4 font-display text-2xl font-black ${tone}`}>{value}</p><p className="mt-1 text-xs font-semibold text-white">{label}</p><p className="mt-1 text-[10px] text-slate-600">{note}</p></div>)}</div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { href: '/admin/store/products', title: 'Product manager', body: 'Create products, edit descriptions, prices, categories, tags and publishing state.', icon: Package },
          { href: '/admin/store/pages', title: 'Landing page builder', body: 'Compose structured sales pages that link only to published catalog products.', icon: Blocks },
          { href: '/admin/store/templates', title: 'Page templates', body: 'Start a landing page from a focused, editable structure.', icon: LayoutTemplate },
        ].map(({ href, title, body, icon: Icon }) => <Link key={href} href={href} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.05]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-neon-purple"><Icon size={18} /></span><div className="mt-4 flex items-center justify-between gap-3"><h2 className="font-semibold text-white">{title}</h2><ArrowUpRight size={15} className="text-slate-600 transition group-hover:text-white" /></div><p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p></Link>)}
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl glass p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{live ? 'Live catalog' : allowPreviewFallback ? 'Preview catalog' : 'Catalog unavailable'}</p><h2 className="mt-1 font-display text-lg font-bold text-white">Your product signal</h2></div><Link href="/admin/store/products" className="text-xs font-semibold text-neon-cyan">Open manager</Link></div>
          {products.length ? <div className="mt-5 space-y-3">{products.slice(0, 5).map((product, index) => <div key={product.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 font-mono text-xs text-neon-purple">{String(index + 1).padStart(2, '0')}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{product.title}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">{product.category ?? 'Digital product'} · {product.delivery_label ?? 'Catalog item'}</p></div><span className="font-display text-sm font-bold text-slate-300">{formatINR(Number(product.price_paise))}</span></div>)}</div> : null}
        </div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/10 to-transparent p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Catalog flow</p><h2 className="mt-2 font-display text-lg font-bold text-white">From draft to public page</h2><ol className="mt-5 space-y-4">{['Draft a product and define its public catalog details', 'Upload an approved cover or social image through Storage', 'Publish only after the server validates the record', purchasesEnabled ? 'Open the public detail page; verified buyers can check out' : 'Open the public detail page; purchases remain coming soon'].map((step, index) => <li key={step} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/15 font-mono text-[10px] text-neon-cyan">{index + 1}</span><p className="text-sm leading-relaxed text-slate-400">{step}</p></li>)}</ol><p className={`mt-6 inline-flex items-center gap-2 text-xs ${purchasesEnabled ? 'text-emerald-200/80' : 'text-amber-200/80'}`}><Clock3 size={13} /> {purchasesEnabled ? 'Purchase processing is enabled.' : 'Purchase processing is disabled.'}</p></div>
      </div>
    </section>
  );
}
