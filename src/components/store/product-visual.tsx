/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import { Layers3, Palette, Sparkles, Zap } from 'lucide-react';
import type { MockProduct, StoreAccent } from '@/lib/store/mock-data';

const ACCENTS: Record<StoreAccent, {
  shell: string;
  glow: string;
  icon: typeof Sparkles;
  label: string;
}> = {
  violet: {
    shell: 'from-neon-purple/35 via-neon-blue/15 to-space-950',
    glow: 'bg-neon-purple/30',
    icon: Sparkles,
    label: 'SIGNAL / 01',
  },
  cyan: {
    shell: 'from-neon-cyan/30 via-neon-blue/15 to-space-950',
    glow: 'bg-neon-cyan/25',
    icon: Zap,
    label: 'SIGNAL / 02',
  },
  pink: {
    shell: 'from-neon-magenta/35 via-neon-purple/15 to-space-950',
    glow: 'bg-neon-magenta/25',
    icon: Palette,
    label: 'SIGNAL / 03',
  },
  gold: {
    shell: 'from-neon-gold/25 via-neon-magenta/10 to-space-950',
    glow: 'bg-neon-gold/20',
    icon: Layers3,
    label: 'SIGNAL / 04',
  },
};

export function ProductVisual({ product, compact = false }: { product: MockProduct; compact?: boolean }) {
  const accent = ACCENTS[product.accent];
  const Icon = accent.icon;

  return (
    <div
      className={`group/visual relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br ${accent.shell} ${compact ? 'min-h-[190px]' : 'min-h-[300px]'} border border-white/10`}
    >
      <div className={`absolute -right-12 -top-16 h-48 w-48 rounded-full ${accent.glow} blur-3xl`} />
      <div className={`absolute -bottom-24 -left-10 h-56 w-56 rounded-full ${accent.glow} opacity-60 blur-3xl`} />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] bg-[size:34px_34px] opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      {product.coverUrl && (product.coverIsExternal ? <img src={product.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-screen" /> : <Image src={product.coverUrl} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover opacity-25 mix-blend-screen" />)}

      <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-6">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.24em] text-white/55">
          <span>NEXZEN / DIGITAL</span>
          <span>{accent.label}</span>
        </div>

        <div className="relative mx-auto flex w-full max-w-[18rem] flex-1 items-center justify-center py-6">
          <div className="absolute h-36 w-36 rounded-full border border-white/15 bg-white/[0.05] shadow-[0_0_80px_rgba(155,109,255,0.18)] backdrop-blur-xl transition-transform duration-500 group-hover/visual:scale-110 sm:h-44 sm:w-44" />
          <div className="absolute h-24 w-24 rounded-full border border-white/20 bg-white/[0.08] shadow-neon-md backdrop-blur-xl transition-transform duration-500 group-hover/visual:-translate-y-2 sm:h-28 sm:w-28" />
          <div className="relative grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-neon-sm backdrop-blur-xl sm:h-16 sm:w-16">
            <Icon size={compact ? 24 : 28} strokeWidth={1.6} />
          </div>
          <span className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/15 animate-[spin-slow_18s_linear_infinite] sm:h-56 sm:w-56" />
        </div>

        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-white/50">{product.category}</p>
            <p className="mt-1 max-w-[14rem] font-display text-lg font-bold leading-tight text-white sm:text-xl">{product.title}</p>
          </div>
          <span className="shrink-0 rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[10px] uppercase tracking-wider text-white/65">
            {product.format}
          </span>
        </div>
      </div>
    </div>
  );
}
