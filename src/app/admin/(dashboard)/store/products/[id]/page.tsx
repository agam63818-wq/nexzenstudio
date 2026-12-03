import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { ProductEditorPreview } from '@/components/admin/store/product-editor-preview';
import { getMockProduct } from '@/lib/store/mock-data';

interface Params { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: 'Edit Store Product', robots: { index: false, follow: false } };

export default async function EditStoreProductPage({ params }: Params) {
  const { id } = await params;
  const product = getMockProduct(id);
  if (!product) notFound();

  return (
    <section className="pb-16">
      <Link href="/admin/store/products" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to products</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Product manager</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Edit product</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Review the offer details, delivery map and social metadata before the future publish step.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-purple/20 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-purple"><Sparkles size={12} /> Preview data</span></div>
      <ProductEditorPreview product={product} />
    </section>
  );
}
