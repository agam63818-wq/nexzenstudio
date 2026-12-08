import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * CSS marquee: duplicate track, translateX(-50%), pauses on hover.
 * Pure transform animation (GPU) — safe on mid-range phones.
 */
export function Marquee({ items, className, itemClassName }: { items: ReactNode[]; className?: string; itemClassName?: string }) {
  if (!items.length) return null;
  const track = [...items, ...items];
  return (
    <div className={cn('marquee relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]', className)} aria-hidden="true">
      <div className="marquee-track flex w-max shrink-0 items-center">
        {track.map((item, i) => (
          <span key={i} className={cn('flex shrink-0 items-center gap-3 px-5 text-sm text-muted', itemClassName)}>
            <span className="h-1 w-1 shrink-0 rounded-full bg-violet-400/60" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
