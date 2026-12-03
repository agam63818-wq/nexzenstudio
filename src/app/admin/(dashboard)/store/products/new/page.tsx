import type { Metadata } from 'next';
import { ArrowLeft, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { StoreProductForm, type AdminProductFormValue } from '@/components/admin/store/product-form';
import { requireStoreAdmin } from '@/lib/store/admin';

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
  social_image_path: null,
  seo_title: null,
  seo_description: null,
  status: 'draft',
  delivery_items: [{ item_type: 'file', access_mode: 'buyer_only', title: 'First delivery item' }],
  component_slugs: [],
};

export default async function NewStoreProductPage() {
  let componentOptions: Array<{ slug: string; title: string; status: string }> = [];
  try {
    const { adminClient } = await requireStoreAdmin();
    const { data } = await adminClient.from('store_products').select('slug,title,status').eq('status', 'published').order('title');
    componentOptions = data ?? [];
  } catch {
    componentOptions = [];
  }
  return (
    <section className="pb-16">
      <Link href="/admin/store/products" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to products</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Product manager</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">New product</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Create a draft, validate delivery and publish only after the server checks the offer.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-purple/20 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-purple"><Sparkles size={12} /> Database-ready form</span></div>
      <StoreProductForm product={NEW_PRODUCT} isNew componentOptions={componentOptions} />
    </section>
  );
}
