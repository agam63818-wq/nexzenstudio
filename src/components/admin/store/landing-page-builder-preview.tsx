'use client';

import Link from 'next/link';
import { ArrowDown, ArrowUp, Eye, GripVertical, LayoutTemplate, Plus, Save, Smartphone, Sparkles, Trash2, Type, WandSparkles, Monitor, Layers3, MousePointerClick } from 'lucide-react';
import { useState } from 'react';
import type { MockProduct, MockSalesPageBlock, StoreAccent } from '@/lib/store/mock-data';
import { SalesPageSection } from '@/components/store/sales-page-section';
import { saveSalesPage } from '@/app/admin/(dashboard)/store/sales-page-actions';
import { StoreFormButton } from '@/components/admin/store/store-form-button';

const LIBRARY = [
  { type: 'hero', label: 'Hero', description: 'Lead with the offer', Icon: Layers3 },
  { type: 'rich_text', label: 'Rich text', description: 'A focused story block', Icon: Type },
  { type: 'product_grid', label: 'Product grid', description: 'Independent product cards', Icon: LayoutTemplate },
  { type: 'benefits', label: 'Benefits', description: 'Clear outcomes', Icon: Sparkles },
  { type: 'faq', label: 'FAQ', description: 'Answer buying questions', Icon: WandSparkles },
  { type: 'cta', label: 'Call to action', description: 'Close with a next step', Icon: MousePointerClick },
] as const;

type BlockType = (typeof LIBRARY)[number]['type'];

function newBlock(type: BlockType, index: number, products: MockProduct[]): MockSalesPageBlock {
  const id = `preview-${type}-${Date.now()}-${index}`;
  if (type === 'hero') {
    return { id, type, eyebrow: 'A curated NexZen collection', title: 'Build the launch system your next idea deserves.', description: 'A clear, focused offer for the work in front of you.', accent: 'violet' };
  }
  if (type === 'rich_text') return { id, type, title: 'A new story section', body: 'Add a short, clear explanation of why this collection matters.' };
  if (type === 'product_grid') return { id, type, title: 'Choose your next unlock', description: 'Select products and arrange them in the order you want.', productSlugs: products.slice(0, 3).map((product) => product.slug) };
  if (type === 'benefits') return { id, type, title: 'Designed for forward motion', items: ['A clear outcome', 'A practical delivery', 'A focused next step'] };
  if (type === 'faq') return { id, type, title: 'Questions before you choose?', items: [{ question: 'What is included?', answer: 'Describe the delivery items and access expectations here.' }] };
  return { id, type, title: 'Ready when you are.', description: 'Choose the product that matches the work in front of you.', label: 'Browse the store' };
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{children}</span>;
}

function EditorInput({ value, onChange, multiline = false }: { value: string; onChange: (value: string) => void; multiline?: boolean }) {
  return multiline
    ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs leading-relaxed text-slate-200 outline-none focus:border-neon-purple/50" />
    : <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-200 outline-none focus:border-neon-purple/50" />;
}

export function LandingPageBuilderPreview({ initialBlocks, products, initialMeta, previewOnly = false }: { initialBlocks: MockSalesPageBlock[]; products: MockProduct[]; initialMeta?: { id?: string; slug?: string; title?: string; description?: string }; previewOnly?: boolean }) {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [title, setTitle] = useState(initialMeta?.title ?? 'Creator Launch Library');
  const [slug, setSlug] = useState(initialMeta?.slug ?? 'creator-launch-library');
  const [description, setDescription] = useState(initialMeta?.description ?? 'A focused collection for better work.');
  const [selectedId, setSelectedId] = useState(initialBlocks[0]?.id ?? '');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  const selectedIndex = blocks.findIndex((block) => block.id === selectedId);
  const selectedBlock = blocks[selectedIndex];

  function updateSelected(update: (block: MockSalesPageBlock) => MockSalesPageBlock) {
    setBlocks((current) => current.map((block) => block.id === selectedId ? update(block) : block));
  }

  function addBlock(type: BlockType) {
    const block = newBlock(type, blocks.length, products);
    setBlocks((current) => [...current, block]);
    setSelectedId(block.id);
  }

  function moveBlock(direction: -1 | 1) {
    if (selectedIndex < 0) return;
    const nextIndex = selectedIndex + direction;
    if (nextIndex < 0 || nextIndex >= blocks.length) return;
    setBlocks((current) => {
      const next = [...current];
      const [moved] = next.splice(selectedIndex, 1);
      next.splice(nextIndex, 0, moved);
      return next;
    });
  }

  function removeBlock() {
    if (selectedIndex < 0) return;
    const nextSelection = blocks[selectedIndex - 1]?.id ?? blocks[selectedIndex + 1]?.id ?? '';
    setBlocks((current) => current.filter((block) => block.id !== selectedId));
    setSelectedId(nextSelection);
  }

  function renderSelectedEditor() {
    if (!selectedBlock) return <p className="mt-3 text-xs text-slate-600">Select a block to edit it.</p>;

    if (selectedBlock.type === 'hero') {
      return <div className="mt-4 space-y-3">
        <label className="block"><FieldLabel>Eyebrow</FieldLabel><EditorInput value={selectedBlock.eyebrow} onChange={(value) => updateSelected((block) => block.type === 'hero' ? { ...block, eyebrow: value } : block)} /></label>
        <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'hero' ? { ...block, title: value } : block)} /></label>
        <label className="block"><FieldLabel>Description</FieldLabel><EditorInput multiline value={selectedBlock.description} onChange={(value) => updateSelected((block) => block.type === 'hero' ? { ...block, description: value } : block)} /></label>
        <label className="block"><FieldLabel>Accent</FieldLabel><select value={selectedBlock.accent} onChange={(event) => updateSelected((block) => block.type === 'hero' ? { ...block, accent: event.target.value as StoreAccent } : block)} className="mt-2 w-full rounded-lg border border-white/10 bg-space-950 px-3 py-2 text-xs text-white outline-none">{['violet', 'cyan', 'pink', 'gold'].map((accent) => <option key={accent} value={accent}>{accent}</option>)}</select></label>
      </div>;
    }

    if (selectedBlock.type === 'rich_text') {
      return <div className="mt-4 space-y-3">
        <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'rich_text' ? { ...block, title: value } : block)} /></label>
        <label className="block"><FieldLabel>Body</FieldLabel><EditorInput multiline value={selectedBlock.body} onChange={(value) => updateSelected((block) => block.type === 'rich_text' ? { ...block, body: value } : block)} /></label>
      </div>;
    }

    if (selectedBlock.type === 'product_grid') {
      return <div className="mt-4 space-y-3">
        <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'product_grid' ? { ...block, title: value } : block)} /></label>
        <label className="block"><FieldLabel>Description</FieldLabel><EditorInput multiline value={selectedBlock.description} onChange={(value) => updateSelected((block) => block.type === 'product_grid' ? { ...block, description: value } : block)} /></label>
        <div><FieldLabel>Published products</FieldLabel><div className="mt-2 space-y-1.5">{products.map((product) => { const checked = selectedBlock.productSlugs.includes(product.slug); return <label key={product.slug} className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/15 p-2 text-xs text-slate-300"><input type="checkbox" checked={checked} onChange={() => updateSelected((block) => block.type === 'product_grid' ? { ...block, productSlugs: checked ? block.productSlugs.filter((slug) => slug !== product.slug) : [...block.productSlugs, product.slug] } : block)} className="mt-0.5 accent-purple-400" /><span className="min-w-0"><span className="block truncate font-medium text-white">{product.title}</span><span className="text-[10px] text-slate-600">{product.slug}</span></span></label>; })}</div></div>
      </div>;
    }

    if (selectedBlock.type === 'benefits') {
      return <div className="mt-4 space-y-3">
        <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'benefits' ? { ...block, title: value } : block)} /></label>
        <label className="block"><FieldLabel>One benefit per line</FieldLabel><EditorInput multiline value={selectedBlock.items.join('\n')} onChange={(value) => updateSelected((block) => block.type === 'benefits' ? { ...block, items: value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 12) } : block)} /></label>
      </div>;
    }

    if (selectedBlock.type === 'faq') {
      return <div className="mt-4 space-y-3">
        <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'faq' ? { ...block, title: value } : block)} /></label>
        {selectedBlock.items.map((item, index) => <div key={`${selectedBlock.id}-faq-${index}`} className="rounded-lg border border-white/10 bg-black/15 p-3"><label className="block"><FieldLabel>Question {index + 1}</FieldLabel><EditorInput value={item.question} onChange={(value) => updateSelected((block) => block.type === 'faq' ? { ...block, items: block.items.map((row, rowIndex) => rowIndex === index ? { ...row, question: value } : row) } : block)} /></label><label className="mt-3 block"><FieldLabel>Answer</FieldLabel><EditorInput multiline value={item.answer} onChange={(value) => updateSelected((block) => block.type === 'faq' ? { ...block, items: block.items.map((row, rowIndex) => rowIndex === index ? { ...row, answer: value } : row) } : block)} /></label><button type="button" onClick={() => updateSelected((block) => block.type === 'faq' ? { ...block, items: block.items.filter((_row, rowIndex) => rowIndex !== index) } : block)} className="mt-2 text-[10px] font-semibold text-red-300">Remove question</button></div>)}<button type="button" onClick={() => updateSelected((block) => block.type === 'faq' && block.items.length < 24 ? { ...block, items: [...block.items, { question: 'New question', answer: 'Add a useful answer.' }] } : block)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-neon-cyan"><Plus size={13} /> Add question</button>
      </div>;
    }

    return <div className="mt-4 space-y-3">
      <label className="block"><FieldLabel>Title</FieldLabel><EditorInput value={selectedBlock.title} onChange={(value) => updateSelected((block) => block.type === 'cta' ? { ...block, title: value } : block)} /></label>
      <label className="block"><FieldLabel>Description</FieldLabel><EditorInput multiline value={selectedBlock.description} onChange={(value) => updateSelected((block) => block.type === 'cta' ? { ...block, description: value } : block)} /></label>
      <label className="block"><FieldLabel>Button label</FieldLabel><EditorInput value={selectedBlock.label} onChange={(value) => updateSelected((block) => block.type === 'cta' ? { ...block, label: value } : block)} /></label>
    </div>;
  }

  return (
    <form action={previewOnly ? undefined : saveSalesPage} className="mt-6 overflow-hidden rounded-2xl glass">
      <input type="hidden" name="id" value={initialMeta?.id ?? ''} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="description" value={description} />
      <input type="hidden" name="blocks_json" value={JSON.stringify(blocks)} readOnly />
      <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-purple">No-code page builder</p><input value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Sales page title" className="mt-1 w-full max-w-md bg-transparent font-display text-lg font-bold text-white outline-none" /><div className="mt-2 flex flex-wrap gap-2"><input value={slug} onChange={(event) => setSlug(event.target.value)} aria-label="Sales page slug" className="rounded-md border border-white/10 bg-black/20 px-2 py-1 font-mono text-[10px] text-slate-400 outline-none" /><input value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Sales page description" className="min-w-[16rem] flex-1 rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[10px] text-slate-400 outline-none" /></div></div>
        <div className="flex flex-wrap gap-2"><div className="flex rounded-lg border border-white/10 bg-black/20 p-1" role="group" aria-label="Preview viewport"><button type="button" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs ${viewport === 'desktop' ? 'bg-white/10 text-white' : 'text-slate-500'}`}><Monitor size={13} /> Desktop</button><button type="button" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs ${viewport === 'mobile' ? 'bg-white/10 text-white' : 'text-slate-500'}`}><Smartphone size={13} /> Mobile</button></div><Link href={slug ? `/s/${encodeURIComponent(slug)}` : '/store'} target="_blank" className="tap-target inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-300 transition hover:bg-white/10"><Eye size={14} /> Preview page</Link><span className={`inline-flex items-center rounded-lg border px-3 text-xs font-medium ${previewOnly ? 'border-amber-400/20 bg-amber-400/10 text-amber-200' : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'}`}>{previewOnly ? 'Preview only' : 'Editable draft'}</span></div>
      </div>

      <div className="grid min-h-[48rem] lg:grid-cols-[14rem_minmax(0,1fr)_18rem]">
        <aside className="border-b border-white/10 bg-black/10 p-4 lg:border-b-0 lg:border-r"><div className="flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Section library</p><span className="text-[10px] text-slate-700">{blocks.length} blocks</span></div><div className="mt-4 space-y-2">{LIBRARY.map(({ type, label, description: blockDescription, Icon }) => <button key={type} type="button" onClick={() => addBlock(type)} className="group flex w-full items-start gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3 text-left transition hover:border-neon-purple/35 hover:bg-neon-purple/10"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-neon-purple"><Icon size={15} /></span><span className="min-w-0"><span className="block text-xs font-semibold text-white">{label}</span><span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{blockDescription}</span></span><Plus size={13} className="mt-1 shrink-0 text-slate-600 transition group-hover:text-neon-purple" /></button>)}</div><div className="mt-5 rounded-xl border border-neon-cyan/15 bg-neon-cyan/5 p-3 text-[10px] leading-relaxed text-slate-500">Blocks are structured data, not executable HTML. Product prices always come from the product record.</div></aside>

        <main className="min-w-0 overflow-auto bg-space-950/45 p-4 sm:p-6"><div className={`mx-auto transition-all ${viewport === 'mobile' ? 'max-w-[390px]' : 'max-w-3xl'}`}><div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-slate-600"><span>{viewport} canvas</span><span>Draft preview</span></div><div className="space-y-10 rounded-2xl border border-white/10 bg-space-950 p-3 sm:p-5">{blocks.map((block, index) => <div key={block.id} onClick={() => setSelectedId(block.id)} className={`group relative rounded-[2rem] transition ${selectedId === block.id ? 'ring-2 ring-neon-purple/70 ring-offset-4 ring-offset-space-950' : 'hover:ring-1 hover:ring-white/20'}`}><div className="pointer-events-none absolute left-4 top-4 z-20 rounded-full bg-black/70 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-neon-purple opacity-0 transition group-hover:opacity-100">Block {index + 1}</div><SalesPageSection block={block} products={products} /></div>)}</div></div></main>

        <aside className="border-t border-white/10 bg-black/10 p-4 lg:border-l lg:border-t-0"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Page structure</p><div className="mt-4 space-y-1.5">{blocks.map((block, index) => <button key={block.id} type="button" onClick={() => setSelectedId(block.id)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${selectedId === block.id ? 'bg-neon-purple/15 text-white' : 'text-slate-500 hover:bg-white/5 hover:text-white'}`}><GripVertical size={13} className="shrink-0 text-slate-700" /><span className="min-w-0 flex-1 truncate capitalize">{index + 1}. {block.type.replace('_', ' ')}</span></button>)}</div><div className="mt-5 border-t border-white/10 pt-4"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Selected block</p>{selectedBlock ? <><p className="mt-3 text-sm font-semibold capitalize text-white">{selectedBlock.type.replace('_', ' ')}</p><p className="mt-1 text-xs leading-relaxed text-slate-600">Edit structured content, product links and questions here.</p>{renderSelectedEditor()}<div className="mt-4 flex gap-2"><button type="button" onClick={() => moveBlock(-1)} disabled={selectedIndex <= 0} aria-label="Move block up" className="tap-target grid place-items-center rounded-lg border border-white/10 text-slate-400 transition hover:bg-white/10 disabled:opacity-30"><ArrowUp size={14} /></button><button type="button" onClick={() => moveBlock(1)} disabled={selectedIndex < 0 || selectedIndex >= blocks.length - 1} aria-label="Move block down" className="tap-target grid place-items-center rounded-lg border border-white/10 text-slate-400 transition hover:bg-white/10 disabled:opacity-30"><ArrowDown size={14} /></button><button type="button" onClick={removeBlock} disabled={selectedIndex < 0} aria-label="Remove selected block" className="tap-target ml-auto grid place-items-center rounded-lg border border-red-400/20 text-red-300 transition hover:bg-red-400/10 disabled:opacity-30"><Trash2 size={14} /></button></div></> : <p className="mt-3 text-xs text-slate-600">Select a block to edit it.</p>}<div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3"><div className="flex items-center gap-2 text-xs font-medium text-white"><Save size={13} className="text-neon-purple" /> {previewOnly ? 'Preview workspace' : 'Database draft'}</div><p className="mt-2 text-[10px] leading-relaxed text-slate-600">{previewOnly ? 'Changes stay local in this preview. Apply the staging store migration to enable saving.' : 'Blocks are stored as validated structured data. Product prices are never copied into page content.'}</p>{previewOnly ? <button type="button" disabled className="tap-target mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 text-xs font-bold text-slate-500"><Save size={13} /> Preview only</button> : <StoreFormButton pendingLabel="Saving…" className="tap-target mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-neon-gradient text-xs font-bold text-white"><Save size={13} /> Save draft</StoreFormButton>}</div></div></aside>
      </div>
    </form>
  );
}
