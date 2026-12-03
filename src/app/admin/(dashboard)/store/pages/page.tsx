import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, LayoutTemplate, Plus, Sparkles } from 'lucide-react';
import { MOCK_SALES_PAGES } from '@/lib/store/mock-data';

export const metadata: Metadata = { title: 'Store Landing Pages', robots: { index: false, follow: false } };

export default function StorePagesPage() {
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> Digital store</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Landing pages</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Build custom sales pages from structured sections and existing products. Each product keeps its own price and access path.</p></div><Link href="/admin/store/pages/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New page</Link></div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">{MOCK_SALES_PAGES.map((page) => <Link key={page.slug} href={`/admin/store/pages/${page.slug}`} className="group rounded-2xl glass p-5 transition hover:-translate-y-0.5 hover:border-white/25 sm:p-6"><div className="flex items-start justify-between gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-neon-cyan/10 text-neon-cyan"><LayoutTemplate size={19} /></span><span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200">Draft preview</span></div><h2 className="mt-5 font-display text-2xl font-bold text-white">{page.title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-400">{page.description}</p><div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4"><span className="inline-flex items-center gap-2 text-xs text-slate-500"><Sparkles size={13} className="text-neon-purple" /> {page.blocks.length} structured blocks</span><span className="inline-flex items-center gap-1 text-xs font-semibold text-neon-cyan transition group-hover:text-white">Open builder <ArrowUpRight size={14} /></span></div></Link>)}</div>
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-sm leading-relaxed text-slate-500"><span className="font-semibold text-slate-300">Builder rule:</span> page content is presentation only. Checkout always resolves the authoritative product and price on the server in a later phase.</div>
    </section>
  );
}
