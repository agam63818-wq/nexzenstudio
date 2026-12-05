import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Boxes, FileStack, LayoutTemplate, Palette, Sparkles } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireCatalogAdmin } from '@/lib/store/admin';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Store Templates', robots: { index: false, follow: false } };

const TEMPLATES = [
  { id: 'ebook', title: 'Ebook / Guide', description: 'A focused product page for a guide with a clear contents section.', icon: BookOpen, tone: 'text-neon-purple' },
  { id: 'study', title: 'Study Material', description: 'A structured layout for worksheets, notes and learning resources.', icon: FileStack, tone: 'text-neon-cyan' },
  { id: 'bundle', title: 'Creator Resource Bundle', description: 'A visual-first page for assets, presets and practical kits.', icon: Boxes, tone: 'text-neon-magenta' },
  { id: 'prompt', title: 'AI Prompt Pack', description: 'Show models, use cases, examples and prompt delivery items.', icon: Sparkles, tone: 'text-neon-gold' },
  { id: 'preset', title: 'Template / Preset Pack', description: 'A concise showcase for reusable files and workflow starters.', icon: Palette, tone: 'text-neon-blue' },
  { id: 'course', title: 'Course / Resource Page', description: 'A sectioned sales page for a guided multi-part experience.', icon: LayoutTemplate, tone: 'text-emerald-300' },
];

export default async function StoreTemplatesPage() {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  await requireCatalogAdmin();
  return <StoreModuleShell eyebrow="Digital store" title="Templates" description="Starting points for product and sales pages. Templates create editable layouts; they never duplicate product records."><div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{TEMPLATES.map(({ id, title, description, icon: Icon, tone }) => <Link key={id} href={`/admin/store/pages/new?template=${id}`} className="group rounded-2xl glass p-5 transition hover:-translate-y-0.5 hover:border-white/25"><span className={`grid h-11 w-11 place-items-center rounded-xl bg-white/5 ${tone}`}><Icon size={19} /></span><h2 className="mt-5 font-display text-lg font-bold text-white">{title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">{description}</p><span className="mt-5 inline-flex rounded-full border border-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600 transition group-hover:border-neon-purple/30 group-hover:text-neon-purple">Use template →</span></Link>)}</div></StoreModuleShell>;
}
