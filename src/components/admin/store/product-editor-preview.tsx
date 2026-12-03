'use client';

import Link from 'next/link';
import { Eye, FileText, GripVertical, Link2, Plus, Save, Sparkles, UploadCloud, Video } from 'lucide-react';
import { useState } from 'react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';

const TABS = [
  { id: 'details', label: 'Product details' },
  { id: 'delivery', label: 'Delivery items' },
  { id: 'seo', label: 'SEO & sharing' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function ProductEditorPreview({ product }: { product: MockProduct }) {
  const [activeTab, setActiveTab] = useState<TabId>('details');

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="overflow-hidden rounded-2xl glass">
        <div className="flex flex-col gap-4 border-b border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-purple">Draft editor</p><h2 className="mt-1 font-display text-lg font-bold text-white">{product.title}</h2></div>
          <div className="flex flex-wrap gap-2"><Link href={`/p/${product.slug}`} target="_blank" className="tap-target inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-300 transition hover:bg-white/10"><Eye size={14} /> Preview page</Link><span className="inline-flex items-center rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 text-xs font-medium text-amber-200">Draft</span></div>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 px-4 pt-3 sm:px-5" role="tablist" aria-label="Product preview sections">{TABS.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`shrink-0 border-b-2 px-3 pb-3 text-xs font-semibold transition ${activeTab === tab.id ? 'border-neon-purple text-white' : 'border-transparent text-slate-500 hover:text-white'}`}>{tab.label}</button>)}</div>

        {activeTab === 'details' && <DetailsPanel product={product} />}
        {activeTab === 'delivery' && <DeliveryPanel product={product} />}
        {activeTab === 'seo' && <SeoPanel product={product} />}

        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-white/[0.02] p-4 sm:p-5"><button type="button" disabled className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white opacity-60"><Save size={15} /> Preview only</button><span className="text-xs text-slate-600">Changes stay local in this preview. Apply the staging store migration to enable saving.</span></div>
      </div>

      <aside className="h-fit space-y-4 xl:sticky xl:top-6">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-purple/15 to-transparent p-5"><Sparkles size={18} className="text-neon-purple" /><p className="mt-4 text-sm font-semibold text-white">Product checklist</p><div className="mt-4 space-y-3">{['Title and slug', 'Price in paise', 'Delivery items', 'Cover and previews', 'SEO description'].map((item, index) => <div key={item} className="flex items-center gap-2 text-xs text-slate-400"><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${index < 2 ? 'bg-emerald-400/15 text-emerald-300' : 'border border-white/10 text-slate-600'}`}>{index < 2 ? '✓' : index + 1}</span>{item}</div>)}</div></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Publish workflow</p><p className="mt-3 text-sm leading-relaxed text-slate-400">Draft, preview and publish stay separate so a product can be reviewed before it becomes public.</p><div className="mt-4 h-2 rounded-full bg-white/10"><div className="h-full w-2/5 rounded-full bg-neon-gradient" /></div><p className="mt-2 text-[10px] text-slate-600">2 of 5 sections ready</p></div>
      </aside>
    </div>
  );
}

function DetailsPanel({ product }: { product: MockProduct }) {
  return <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-6"><Field label="Product title" value={product.title} /><Field label="URL slug" value={`/p/${product.slug}`} mono /><Field label="Category" value={product.category} /><Field label="Format" value={product.format} /><Field label="Price" value={formatINR(product.pricePaise)} hint="Stored as integer paise" /><Field label="Compare-at price" value={product.compareAtPaise ? formatINR(product.compareAtPaise) : '—'} /><div className="sm:col-span-2"><Field label="Short description" value={product.shortDescription} textarea /></div><div className="sm:col-span-2"><Field label="Long description" value={product.description} textarea /></div><div className="sm:col-span-2"><div className="flex items-center justify-between rounded-xl border border-dashed border-white/15 bg-black/15 p-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-cyan/10 text-neon-cyan"><UploadCloud size={18} /></span><div><p className="text-sm font-semibold text-white">Cover and preview gallery</p><p className="mt-1 text-xs text-slate-500">Private delivery files stay separate from public visual assets.</p></div></div><span className="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-slate-500">Preview only</span></div></div></div>;
}

function DeliveryPanel({ product }: { product: MockProduct }) {
  return <div className="p-4 sm:p-6"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-sm font-semibold text-white">Ordered delivery items</p><p className="mt-1 text-xs text-slate-500">Group files, text, gated links and video embeds into a buyer-friendly sequence.</p></div><span className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-400"><Plus size={13} /> Preview only</span></div><div className="mt-5 space-y-3">{product.deliveryItems.map((item, index) => <div key={item} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/15 p-3"><GripVertical size={16} className="shrink-0 text-slate-700" /><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-neon-purple">{index === 0 ? <FileText size={15} /> : index === 1 ? <Link2 size={15} /> : <Video size={15} />}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{item}</p><p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-slate-600">Item {String(index + 1).padStart(2, '0')} · Active · Protected</p></div><span className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] text-emerald-300 sm:inline-flex">Ready</span></div>)}</div></div>;
}

function SeoPanel({ product }: { product: MockProduct }) {
  return <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-6"><Field label="SEO title" value={`${product.title} | NexZen Studio`} /><Field label="Social image" value="Not selected · Preview only" /><div className="sm:col-span-2"><Field label="Meta description" value={product.shortDescription} textarea /></div><div className="sm:col-span-2 rounded-xl border border-neon-cyan/20 bg-neon-cyan/5 p-4 text-xs leading-relaxed text-slate-400">Every published product will get a stable canonical URL, Open Graph metadata and a safe sitemap entry. Draft products remain private.</div></div>;
}

function Field({ label, value, hint, mono = false, textarea = false }: { label: string; value: string; hint?: string; mono?: boolean; textarea?: boolean }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span>{textarea ? <textarea readOnly value={value} rows={3} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm leading-relaxed text-slate-300 outline-none" /> : <input readOnly value={value} className={`mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-slate-300 outline-none ${mono ? 'font-mono text-xs' : ''}`} />}{hint && <span className="mt-1 block text-[10px] text-slate-600">{hint}</span>}</label>;
}
