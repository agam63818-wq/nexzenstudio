import Link from 'next/link';
import { ArrowUpRight, Clock3, Sparkles } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';
import { ProductVisual } from './product-visual';

export function ProductCard({ product, featured = false, ctaLabel = 'View product', salesPageSlug, purchaseEnabled = true }: { product: MockProduct; featured?: boolean; ctaLabel?: string; salesPageSlug?: string; purchaseEnabled?: boolean }) {
  const checkoutContext = salesPageSlug ? `&sales_page=${encodeURIComponent(salesPageSlug)}` : '';
  const ctaHref = purchaseEnabled && ctaLabel.toLowerCase().includes('buy')
    ? `/checkout?product=${encodeURIComponent(product.slug)}${checkoutContext}`
    : `/p/${product.slug}`;
  return (
    <article className={`group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] glass transition duration-300 hover:-translate-y-1 hover:border-white/25 hover:shadow-card-hover ${featured ? 'lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:gap-0' : ''}`}>
      <div className={featured ? 'lg:order-2' : ''}>
        <ProductVisual product={product} compact={!featured} />
      </div>

      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${featured ? 'lg:order-1 lg:justify-center lg:p-8' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Sparkles size={11} className="text-neon-purple" />
            {product.eyebrow}
          </span>
          {product.badge && (
            <span className="rounded-full border border-neon-cyan/25 bg-neon-cyan/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neon-cyan">
              {product.badge}
            </span>
          )}
        </div>

        <h3 className={`mt-4 font-display font-bold tracking-tight text-white ${featured ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
          {product.title}
        </h3>
        <p className={`mt-3 leading-relaxed text-slate-400 ${featured ? 'max-w-xl text-base' : 'text-sm'}`}>
          {product.shortDescription}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Clock3 size={13} /> {product.deliveryLabel}</span>
          <span>{product.format}</span>
        </div>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">One-time access</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-black text-white">{formatINR(product.pricePaise)}</span>
              {product.compareAtPaise && <span className="text-sm text-slate-600 line-through">{formatINR(product.compareAtPaise)}</span>}
            </div>
          </div>
          <Link
            href={ctaHref}
            className="tap-target inline-flex items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-space-950 transition hover:bg-neon-cyan hover:text-space-950"
          >
            {ctaLabel}
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
