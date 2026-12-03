import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react';
import { LandingPageBuilderPreview } from '@/components/admin/store/landing-page-builder-preview';
import { MOCK_PRODUCTS, getMockSalesPage } from '@/lib/store/mock-data';

interface Params { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: 'Edit Store Landing Page', robots: { index: false, follow: false } };

export default async function EditStorePageBuilder({ params }: Params) {
  const { id } = await params;
  const page = getMockSalesPage(id);
  if (!page) notFound();

  return (
    <section className="pb-16">
      <Link href="/admin/store/pages" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to landing pages</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> No-code builder</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Edit landing page</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Reorder sections, add product blocks and preview the page at desktop or mobile width.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/20 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-cyan"><Sparkles size={12} /> {page.blocks.length} blocks</span></div>
      <LandingPageBuilderPreview initialBlocks={page.blocks} products={MOCK_PRODUCTS} />
    </section>
  );
}
