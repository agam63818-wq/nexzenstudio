import type { Metadata } from 'next';
import { ArrowLeft, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { ProductEditorPreview } from '@/components/admin/store/product-editor-preview';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';

export const metadata: Metadata = { title: 'New Store Product', robots: { index: false, follow: false } };

const NEW_PRODUCT = {
  ...MOCK_PRODUCTS[0],
  id: 'new-product-preview',
  slug: 'your-product-slug',
  title: 'Untitled product',
  eyebrow: 'New digital product',
  shortDescription: 'Add a concise promise for the product you are preparing.',
  description: 'The product editor preview keeps identity, delivery and SEO in one focused flow.',
  pricePaise: 0,
  compareAtPaise: undefined,
  badge: undefined,
  includes: ['Define the first benefit', 'Add delivery instructions', 'Set a clear outcome'],
  deliveryItems: ['Your first delivery item'],
};

export default function NewStoreProductPage() {
  return (
    <section className="pb-16">
      <Link href="/admin/store/products" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to products</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Product manager</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">New product</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Start with the offer, then shape its delivery experience. This is a UI-only draft preview.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-purple/20 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-purple"><Sparkles size={12} /> Phase 1 shell</span></div>
      <ProductEditorPreview product={NEW_PRODUCT} />
    </section>
  );
}
