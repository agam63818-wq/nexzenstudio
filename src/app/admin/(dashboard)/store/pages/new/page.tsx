import type { Metadata } from 'next';
import { ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { LandingPageBuilderPreview } from '@/components/admin/store/landing-page-builder-preview';
import { MOCK_PRODUCTS, MOCK_SALES_PAGES, type MockSalesPageBlock } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';
import { requireCatalogAdmin } from '@/lib/store/admin';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'New Store Landing Page', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const TEMPLATE_NAMES: Record<string, string> = {
  ebook: 'Guide sales page',
  study: 'Study material page',
  bundle: 'Creator resource bundle',
  prompt: 'AI prompt pack page',
  preset: 'Template and preset page',
  course: 'Course resource page',
};

function blocksForTemplate(template: string): MockSalesPageBlock[] {
  const all = MOCK_SALES_PAGES[0].blocks;
  const typesByTemplate: Record<string, MockSalesPageBlock['type'][]> = {
    ebook: ['hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta'],
    study: ['hero', 'product_grid', 'benefits', 'faq'],
    bundle: ['hero', 'product_grid', 'benefits', 'cta'],
    prompt: ['hero', 'rich_text', 'product_grid', 'faq', 'cta'],
    preset: ['hero', 'product_grid', 'benefits', 'cta'],
    course: ['hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta'],
  };
  const types = typesByTemplate[template] ?? typesByTemplate.course;
  return types.flatMap((type, index) => {
    const source = all.find((block) => block.type === type);
    return source ? [{ ...source, id: `template-${template}-${index}` }] : [];
  });
}

export default async function NewStorePageBuilder({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  await requireCatalogAdmin();
  const { template: requestedTemplate } = await searchParams;
  const template = requestedTemplate && TEMPLATE_NAMES[requestedTemplate] ? requestedTemplate : 'course';
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const liveProducts = await getPublishedStoreProducts().catch(() => null);
  if (liveProducts === null && !allowPreviewFallback) return <StoreAdminUnavailable subject="Published product catalog" />;
  const products = liveProducts === null ? MOCK_PRODUCTS : liveProducts.map((product) => storeProductToMockProduct(product));
  const previewOnly = allowPreviewFallback && liveProducts === null;
  return (
    <section className="pb-16">
      <Link href="/admin/store/pages" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to landing pages</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> No-code builder</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">New landing page</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Start from the <span className="font-semibold text-slate-300">{TEMPLATE_NAMES[template]}</span> layout, then edit every block and product link before saving a real draft.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/20 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-cyan"><Sparkles size={12} /> Template applied</span></div>
      <LandingPageBuilderPreview initialBlocks={blocksForTemplate(template)} products={products} initialMeta={{ slug: '', title: TEMPLATE_NAMES[template], description: 'A focused collection for better work.' }} previewOnly={previewOnly} />
    </section>
  );
}
