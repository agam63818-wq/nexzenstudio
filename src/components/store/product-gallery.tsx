'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import type { MockProduct, StorePreviewImage } from '@/lib/store/mock-data';
import { ProductVisual } from './product-visual';

/**
 * Swipeable gallery. Real preview images when published, otherwise the single
 * cover/placeholder visual. Uses native scroll-snap (no JS drag loop) so it stays
 * smooth on mid-range phones.
 */
export function ProductGallery({ product, images }: { product: MockProduct; images?: StorePreviewImage[] }) {
  const slides = images?.length ? images : [];
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const total = slides.length + 1;

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== index) setIndex(Math.min(next, total - 1));
  };

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' });
    setIndex(i);
  };

  if (total === 1) {
    return (
      <div className="edge overflow-hidden rounded-card">
        <ProductVisual product={product} priority />
      </div>
    );
  }

  return (
    <div className="edge relative overflow-hidden rounded-card bg-surface/60">
      <div
        ref={track}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar"
        aria-label="Product images"
        role="group"
      >
        <div className="w-full shrink-0 snap-center">
          <ProductVisual product={product} priority />
        </div>
        {slides.map((image, i) => (
          <figure key={`${image.url}-${i}`} className="w-full shrink-0 snap-center">
            <div className="aspect-[4/3] w-full overflow-hidden bg-ink">
              <img
                src={image.url}
                alt={image.alt || `${image.title || product.title} preview ${i + 1}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                className="h-full w-full object-cover"
              />
            </div>
            {image.title && (
              <figcaption className="border-t border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {image.title}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {/* dots + counter */}
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: total }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Go to image ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-violet-300' : 'w-1.5 bg-white/20 hover:bg-white/40'}`}
            />
          ))}
        </div>
        <span className="font-mono text-[10px] tabular tracking-[0.14em] text-muted/70">
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}
