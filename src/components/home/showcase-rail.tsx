'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, FileText } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';
import { ProductVisual } from '@/components/store/product-visual';

function RailCard({ product, index }: { product: MockProduct; index: number }) {
  return (
    <Link
      href={`/p/${product.slug}`}
      className="edge group relative w-[78vw] max-w-[20rem] shrink-0 snap-start overflow-hidden rounded-card bg-surface/80 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_70px_-32px_rgba(139,92,246,0.45)] sm:w-[19rem] lg:w-[26rem] lg:max-w-none"
    >
      <ProductVisual product={product} compact priority={index === 0} />
      <div className="p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-300">{product.category}</p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-fg transition-colors group-hover:text-white">{product.title}</h3>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-mono text-sm tabular text-fg/90">{formatINR(product.pricePaise)}</span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition-colors group-hover:text-cyan-300">View <ArrowUpRight size={12} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
        </div>
      </div>
    </Link>
  );
}

/** Mounted only when cards exist so `useScroll({ target })` always has a hydrated DOM node. */
function DesktopPinnedRail({ cards }: { cards: MockProduct[] }) {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], ['2%', '-58%']);

  return (
    <div ref={wrap} className="relative hidden lg:block lg:h-[190vh]">
      <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center overflow-hidden">
        <motion.div style={reduce ? undefined : { x }} className="flex w-max gap-6 will-change-transform">
          {cards.map((product, i) => <RailCard key={product.id} product={product} index={i} />)}
          <Link href="/store" className="flex w-[16rem] shrink-0 snap-start flex-col justify-between rounded-card border border-dashed border-line bg-surface/40 p-6 backdrop-blur-md transition hover:border-violet-400/40">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-300">All products</p>
            <p className="font-display text-2xl font-semibold leading-tight text-fg">See the full library →</p>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Desktop: pinned horizontal rail (translateX driven by page scroll).
 * Mobile: a normal swipe carousel with scroll-snap.
 * Transform-only, disabled for reduced motion.
 */
export function ShowcaseRail({ products }: { products: MockProduct[] }) {
  const cards = products.slice(0, 6);

  if (!cards.length) {
    return (
      <div className="edge rounded-card bg-surface/70 p-8 text-center backdrop-blur-md">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-line bg-white/[0.03] text-violet-300" aria-hidden="true"><FileText size={19} /></span>
        <p className="mt-4 font-display text-lg font-semibold text-fg">The shelves are being stocked</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Published guides appear here the moment they go live. Nothing is faked to fill the space.</p>
        <Link href="/store" className="mt-5 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-semibold text-fg transition hover:bg-white/[0.06]">Open the store <ArrowUpRight size={14} /></Link>
      </div>
    );
  }

  return (
    <>
      {/* Mobile / tablet: swipe rail */}
      <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 no-scrollbar sm:-mx-6 sm:px-6 lg:hidden">
        {cards.map((product, i) => <RailCard key={product.id} product={product} index={i} />)}
      </div>

      <DesktopPinnedRail cards={cards} />
    </>
  );
}
