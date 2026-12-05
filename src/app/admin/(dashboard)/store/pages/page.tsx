import type { Metadata } from 'next';
import Link from 'next/link';
import { LayoutTemplate, Plus, Sparkles } from 'lucide-react';
import { MOCK_SALES_PAGES } from '@/lib/store/mock-data';
import { LiveSalesPageList, type LiveSalesPageRow } from '@/components/admin/store/live-sales-page-list';
import { StoreActionNotice } from '@/components/admin/store/store-action-notice';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Landing Pages', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getLivePages(): Promise<LiveSalesPageRow[] | null> {
  try {
    const { adminClient } = await requireCatalogAdmin();
    const { data: pages, error } = await adminClient.from('store_sales_pages').select('id,slug,title,description,status').order('created_at', { ascending: false });
    if (error) throw error;
    const ids = (pages ?? []).map((page) => page.id);
    const { data: blocks, error: blockError } = ids.length ? await adminClient.from('store_sales_page_blocks').select('page_id').in('page_id', ids) : { data: [], error: null };
    if (blockError) throw blockError;
    return (pages ?? []).map((page) => ({ ...page, block_count: (blocks ?? []).filter((block) => block.page_id === page.id).length })) as LiveSalesPageRow[];
  } catch (error) {
    console.warn('Store sales pages are not available for the admin list:', error);
    return null;
  }
}

export default async function StorePagesPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  const [{ error, status }, livePages] = await Promise.all([searchParams, getLivePages()]);
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> Digital store</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Landing pages</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Build custom sales pages from structured sections and existing products. Each product keeps its own price and access path.</p></div><Link href="/admin/store/pages/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New page</Link></div>
      <StoreActionNotice error={error} status={status} />
      {livePages ? <LiveSalesPageList pages={livePages} /> : allowPreviewFallback ? <div className="mt-6 grid gap-5 lg:grid-cols-2">{MOCK_SALES_PAGES.map((page) => <Link key={page.slug} href={`/admin/store/pages/${page.slug}`} className="group rounded-2xl glass p-5 transition hover:-translate-y-0.5 hover:border-white/25 sm:p-6"><div className="flex items-start justify-between gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-neon-cyan/10 text-neon-cyan"><LayoutTemplate size={19} /></span><span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200"><Sparkles size={12} /> Preview fallback</span></div><h2 className="mt-5 font-display text-2xl font-bold text-white">{page.title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-400">{page.description}</p><div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4"><span className="text-xs text-slate-500">{page.blocks.length} structured blocks</span><span className="text-xs font-semibold text-neon-cyan">Open builder →</span></div></Link>)}</div> : <StoreAdminUnavailable subject="Sales pages" />}
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-sm leading-relaxed text-slate-500"><span className="font-semibold text-slate-300">Builder rule:</span> page content is structured data, not executable HTML. Checkout always resolves the authoritative product and price on the server.</div>
    </section>
  );
}
