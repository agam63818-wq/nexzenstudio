import type { Metadata } from 'next';
import { AlertTriangle, ArrowLeft, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { StoreProductForm, type AdminProductFormValue } from '@/components/admin/store/product-form';
import { requireCatalogAdmin } from '@/lib/store/admin';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'New Store Product', robots: { index: false, follow: false } };

const NEW_PRODUCT: AdminProductFormValue = {
  slug: '',
  title: '',
  eyebrow: 'New digital product',
  short_description: '',
  description: '',
  category: '',
  format_label: 'Digital download',
  delivery_label: 'Private delivery',
  price_paise: 0,
  compare_at_paise: null,
  currency: 'INR',
  accent: 'violet',
  product_kind: 'single',
  badge: null,
  featured: false,
  tags: [],
  features: [],
  cover_path: null,
  cover_url: null,
  social_image_path: null,
  preview_images: [],
  seo_title: null,
  seo_description: null,
  status: 'draft',
  delivery_items: [{ item_type: 'file', access_mode: 'buyer_only', title: 'First delivery item' }],
  component_slugs: [],
};

export default async function NewStoreProductPage() {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  let componentOptions: Array<{ slug: string; title: string; status: string }> = [];
  let storeReady = false;
  try {
    const { adminClient } = await requireCatalogAdmin();
    const { error: probeError } = await adminClient.from('store_products').select('id').limit(1);
    if (probeError) throw probeError;
    storeReady = true;
    const { data } = await adminClient.from('store_products').select('slug,title,status').eq('status', 'published').order('title');
    componentOptions = data ?? [];
  } catch {
    componentOptions = [];
  }
  return (
    <section className="pb-16">
      <Link href="/admin/store/products" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to products</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Product manager</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">New product</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Create a draft, validate delivery and publish only after the server checks the offer.</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${storeReady ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-amber-400/20 bg-amber-400/10 text-amber-200'}`}><Sparkles size={12} /> {storeReady ? 'Connected catalog' : 'Preview only'}</span></div>
      {storeReady ? <StoreProductForm product={NEW_PRODUCT} isNew componentOptions={componentOptions} /> : <div role="status" className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-6 sm:p-8"><div className="flex items-start gap-3"><AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-200" /><div><h2 className="font-display text-lg font-bold text-white">Product creation is waiting for staging</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">The store catalog table is not available, so this safe preview will not submit a draft or touch production data. Apply the prepared store migrations in staging, then return here to create and validate a real product.</p><Link href="/admin/store/products" className="tap-target mt-5 inline-flex items-center rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200 hover:bg-white/10">Back to product manager</Link></div></div></div>}
    </section>
  );
}
