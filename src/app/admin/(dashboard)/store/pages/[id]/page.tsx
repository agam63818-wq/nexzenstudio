import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react';
import { LandingPageBuilderPreview } from '@/components/admin/store/landing-page-builder-preview';
import { StoreActionNotice } from '@/components/admin/store/store-action-notice';
import { MOCK_PRODUCTS, getMockSalesPage } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { getAdminSalesPage } from '@/lib/store/sales';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';
import { requireCatalogAdmin } from '@/lib/store/admin';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
interface Params { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: 'Edit Store Landing Page', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function EditStorePageBuilder({ params, searchParams }: Params & { searchParams: Promise<{ saved?: string }> }) {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  await requireCatalogAdmin();
  const { id } = await params;
  const { saved } = await searchParams;
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const livePage = await getAdminSalesPage(id).catch(() => null);
  const mockPage = allowPreviewFallback ? getMockSalesPage(id) : null;
  const page = livePage ?? (mockPage ? { ...mockPage, id: undefined, status: 'draft' as const } : null);
  if (!page && !allowPreviewFallback) return <StoreAdminUnavailable subject="Sales page" />;
  if (!page) notFound();
  const liveProducts = await getPublishedStoreProducts().catch(() => null);
  const products = liveProducts === null && allowPreviewFallback ? MOCK_PRODUCTS : liveProducts?.map((product) => storeProductToMockProduct(product)) ?? [];
  const previewOnly = allowPreviewFallback && (!livePage || liveProducts === null);

  return (
    <section className="pb-16">
      <Link href="/admin/store/pages" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to landing pages</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> No-code builder</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Edit landing page</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Reorder sections, link published products and save a structured draft before publishing.</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${livePage ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}><Sparkles size={12} /> {livePage ? `${livePage.blocks.length} live blocks` : 'Preview fallback'}</span></div>
      <StoreActionNotice status={saved === '1' ? 'saved' : undefined} />
      <LandingPageBuilderPreview initialBlocks={page.blocks} products={products} initialMeta={{ id: page.id, slug: page.slug, title: page.title, description: page.description }} previewOnly={previewOnly} />
    </section>
  );
}
