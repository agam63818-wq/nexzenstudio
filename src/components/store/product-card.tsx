import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';
import { ProductVisual } from './product-visual';
import { Badge } from '@/components/ui/badge';

/** Catalog card. Server component: hover lift is CSS-only, no JS cost per card. */
export function ProductCard({
  product,
  featured = false,
  ctaLabel = 'View product',
  salesPageSlug,
  purchaseEnabled = true,
  priority = false,
}: {
  product: MockProduct;
  featured?: boolean;
  ctaLabel?: string;
  salesPageSlug?: string;
  purchaseEnabled?: boolean;
  priority?: boolean;
}) {
  const checkoutContext = salesPageSlug ? `&sales_page=${encodeURIComponent(salesPageSlug)}` : '';
  const ctaHref = purchaseEnabled && ctaLabel.toLowerCase().includes('buy')
    ? `/checkout?product=${encodeURIComponent(product.slug)}${checkoutContext}`
    : `/p/${product.slug}`;

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface/80 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-[0_28px_70px_-34px_rgba(0,0,0,0.95)] ${
        featured ? 'lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch' : ''
      }`}
    >
      <div className={featured ? 'lg:order-2 lg:h-full lg:[&>div]:h-full' : ''}>
        <ProductVisual product={product} compact={!featured} priority={priority} />
      </div>

      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${featured ? 'lg:order-1 lg:justify-center lg:p-9' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral" mono>{product.category}</Badge>
          {product.badge && <Badge tone="cyan" mono>{product.badge}</Badge>}
        </div>

        <h3 className={`mt-4 font-display font-semibold leading-[1.15] tracking-[-0.02em] text-fg ${featured ? 'text-2xl sm:text-[2rem]' : 'text-xl sm:text-[1.35rem]'}`}>
          <Link href={`/p/${product.slug}`} className="transition-colors hover:text-violet-200">
            {product.title}
          </Link>
        </h3>

        <p className={`mt-2.5 leading-relaxed text-muted ${featured ? 'max-w-xl text-[15px] sm:text-base' : 'line-clamp-3 text-[13.5px]'}`}>
          {product.shortDescription}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted/70">
          <span>{product.format}</span>
          <span className="h-1 w-1 rounded-full bg-muted/40" aria-hidden="true" />
          <span>{product.deliveryLabel}</span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 pt-6">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xl font-medium tabular text-fg sm:text-[1.4rem]">{formatINR(product.pricePaise)}</span>
              {product.compareAtPaise && <span className="font-mono text-xs text-muted/60 line-through">{formatINR(product.compareAtPaise)}</span>}
            </div>
            <p className="mt-1 text-[11px] text-muted/70">One-time · instant delivery</p>
          </div>

          <Link
            href={ctaHref}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-4 text-[13px] font-semibold text-fg transition group-hover:border-violet-400/40 group-hover:bg-violet-500/15"
          >
            {ctaLabel}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
