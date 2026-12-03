import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';

export function StoreModuleShell({ eyebrow, title, description, icon, children }: { eyebrow: string; title: string; description: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple">{icon} {eyebrow}</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/20 bg-neon-cyan/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-cyan"><Sparkles size={12} /> Staging-safe workspace</span></div>
      {children}
    </section>
  );
}
