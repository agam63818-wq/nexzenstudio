/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import { FileText } from 'lucide-react';
import type { MockProduct, StoreAccent } from '@/lib/store/mock-data';

/** Accent tints stay inside the brand: violet → cyan only. */
const ACCENTS: Record<StoreAccent, { glow: string; tone: string }> = {
  violet: { glow: 'from-violet-500/40 via-violet-500/10', tone: 'text-violet-200' },
  cyan: { glow: 'from-cyan-400/35 via-cyan-400/10', tone: 'text-cyan-200' },
  pink: { glow: 'from-violet-400/35 via-fuchsia-400/10', tone: 'text-violet-200' },
  gold: { glow: 'from-cyan-300/30 via-violet-400/10', tone: 'text-cyan-100' },
};

/**
 * Cover-first product visual. Real cover when it exists, otherwise a deliberate
 * typographic placeholder (never a fake artwork).
 */
export function ProductVisual({ product, compact = false, priority = false }: { product: MockProduct; compact?: boolean; priority?: boolean }) {
  const accent = ACCENTS[product.accent];
  return (
    <div className={`relative isolate overflow-hidden bg-ink ${compact ? 'aspect-[4/3]' : 'aspect-[4/3] sm:aspect-[16/11]'}`}>
      <div className={`absolute inset-0 bg-gradient-to-br ${accent.glow} to-transparent opacity-70`} aria-hidden="true" />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,0.14)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.14)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:radial-gradient(ellipse_at_50%_40%,#000_10%,transparent_75%)]"
      />

      {product.coverUrl ? (
        <div className="absolute inset-0 grid place-items-center p-6 sm:p-8">
          <div className="relative h-full w-auto max-w-[62%] overflow-hidden rounded-lg border border-white/15 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95)] transition-transform duration-500 group-hover:scale-[1.02]">
            <div className="relative aspect-[3/4] h-full">
              {product.coverIsExternal ? (
                <img src={product.coverUrl} alt={`Cover of ${product.title}`} className="h-full w-full object-cover object-top" />
              ) : (
                <Image src={product.coverUrl} alt={`Cover of ${product.title}`} fill sizes={compact ? '(max-width: 768px) 100vw, 33vw' : '(max-width: 1024px) 100vw, 50vw'} className="object-cover object-top" priority={priority} />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-7">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            <span>NexZen / digital</span>
            <span>PDF</span>
          </div>
          <div className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur-sm ${accent.tone}`} aria-hidden="true">
            <FileText size={26} strokeWidth={1.5} />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">{product.category}</p>
            <p className="mt-1.5 line-clamp-2 font-display text-lg font-medium leading-tight text-white/90 sm:text-xl">{product.title}</p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink/85 to-transparent" aria-hidden="true" />
    </div>
  );
}
