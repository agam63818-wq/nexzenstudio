'use client';

import Link from 'next/link';
/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, FileText, Zap } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';

const ROTATE_MS = 6500;

/**
 * Glass card showing a REAL published product with a valid delivery
 * configuration (the caller filters). With several products it rotates gently;
 * rotation pauses on hover/focus and is disabled for reduced motion (manual
 * controls always remain). With none it shows a neutral state, never a fake
 * product.
 */
export function FeaturedShowcase({ products, className = '' }: { products: MockProduct[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const count = products.length;

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reduceMotion) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reduceMotion]);

  const shell = `rounded-2xl border border-white/15 bg-[rgba(16,12,46,0.92)] p-4 shadow-glass-lg md:bg-[rgba(14,11,40,0.74)] md:backdrop-blur-md ${className}`;

  if (count === 0) {
    return (
      <aside aria-label="Featured product" className={shell}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-neon-purple" aria-hidden="true"><FileText size={20} /></span>
          <div>
            <p className="text-sm font-semibold text-white">New digital resources are being added</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">Practical guides will appear here as soon as they are published.</p>
          </div>
        </div>
        <Link href="/store" className="tap-target mt-4 inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan hover:text-white">Visit the store <ArrowRight size={14} aria-hidden="true" /></Link>
      </aside>
    );
  }

  const product = products[Math.min(index, count - 1)];
  const go = (delta: number) => setIndex((current) => (current + delta + count) % count);

  return (
    <aside
      aria-label="Featured product"
      className={shell}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Featured resource</p>
      <div key={product.id} className="mt-3 flex gap-4 animate-fade-in">
        <div className="relative h-[116px] w-[92px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-space-800">
          {product.coverUrl ? (
            product.coverIsExternal
              ? <img src={product.coverUrl} alt={`Cover of ${product.title}`} className="absolute inset-0 h-full w-full object-cover object-top" />
              : <Image src={product.coverUrl} alt={`Cover of ${product.title}`} fill sizes="92px" className="object-cover object-top" />
          ) : (
            <span className="grid h-full w-full place-items-center text-neon-purple" aria-hidden="true"><FileText size={26} /></span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-white">{product.title}</h3>
          <p className="mt-2 font-display text-2xl font-black text-white">{formatINR(product.pricePaise)}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-200"><Zap size={12} className="text-neon-cyan" aria-hidden="true" /> Instant digital delivery</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <Link href={`/p/${product.slug}`} className="tap-target inline-flex items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-space-950 transition hover:bg-neon-cyan">
          View product <ArrowRight size={14} aria-hidden="true" />
        </Link>
        {count > 1 && (
          <div className="flex items-center gap-1" role="group" aria-label="Choose featured product">
            <button type="button" onClick={() => go(-1)} aria-label="Previous product" className="tap-target grid place-items-center rounded-full text-slate-200 hover:bg-white/10"><ChevronLeft size={16} /></button>
            <span className="text-xs tabular-nums text-slate-300" aria-live={paused || reduceMotion ? 'polite' : 'off'}>{index + 1} / {count}</span>
            <button type="button" onClick={() => go(1)} aria-label="Next product" className="tap-target grid place-items-center rounded-full text-slate-200 hover:bg-white/10"><ChevronRight size={16} /></button>
          </div>
        )}
      </div>
    </aside>
  );
}
