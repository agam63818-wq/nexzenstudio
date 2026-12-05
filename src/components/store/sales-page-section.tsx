import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, Layers3 } from 'lucide-react';
import type { MockProduct, MockSalesPageBlock } from '@/lib/store/mock-data';
import { PurchasesComingSoonState } from './store-status-state';
import { ProductCard } from './product-card';
import { ProductVisual } from './product-visual';

export function SalesPageSection({ block, products, salesPageSlug, purchaseEnabled = true }: { block: MockSalesPageBlock; products: MockProduct[]; salesPageSlug?: string; purchaseEnabled?: boolean }) {
  if (block.type === 'hero') {
    const heroProduct = products[0];
    return (
      <section className="grid items-center gap-8 overflow-hidden rounded-[2rem] border border-white/10 bg-space-900/80 p-6 shadow-glass-lg sm:p-10 lg:grid-cols-[1fr_0.9fr] lg:p-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/25 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-neon-cyan">
            <Layers3 size={12} /> {block.eyebrow}
          </span>
          <h1 className="mt-5 font-display text-4xl font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-6xl">{block.title}</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">{block.description}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#collection" className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 font-bold text-white shadow-neon-md transition hover:shadow-neon-lg">
              Explore the collection <ArrowRight size={16} />
            </Link>
            <span className="inline-flex items-center rounded-full border border-white/10 px-4 text-xs text-slate-500">{products.length} independent products</span>
          </div>
        </div>
        {heroProduct && <ProductVisual product={heroProduct} />}
      </section>
    );
  }

  if (block.type === 'rich_text') {
    return (
      <section className="mx-auto max-w-3xl py-4 text-center sm:py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">The signal</p>
        <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{block.title}</h2>
        <p className="mt-4 text-base leading-relaxed text-slate-400 sm:text-lg">{block.body}</p>
      </section>
    );
  }

  if (block.type === 'product_grid') {
    const selectedProducts = block.productSlugs
      .map((slug) => products.find((product) => product.slug === slug))
      .filter((product): product is MockProduct => Boolean(product));

    return (
      <section id="collection" className="scroll-mt-28">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">Independent access</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{block.title}</h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-500 sm:text-right">{block.description}</p>
        </div>
        {!purchaseEnabled && <div className="mb-5"><PurchasesComingSoonState compact /></div>}
        <div className="grid gap-5 lg:grid-cols-3">
          {selectedProducts.map((product) => <ProductCard key={product.id} product={product} ctaLabel={purchaseEnabled ? 'Buy now' : 'View product'} purchaseEnabled={purchaseEnabled} salesPageSlug={salesPageSlug} />)}
        </div>
      </section>
    );
  }

  if (block.type === 'benefits') {
    return (
      <section className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 sm:p-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-magenta">Why this collection</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{block.title}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:max-w-3xl">
            {block.items.map((item, index) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-space-950/50 p-4">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-neon-purple/15 text-neon-purple"><Check size={15} /></span>
                <p className="mt-4 text-sm font-semibold leading-relaxed text-white">{item}</p>
                <p className="mt-2 text-[10px] uppercase tracking-[0.18em] text-slate-600">Layer 0{index + 1}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'faq') {
    return (
      <section className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-gold">Clarity before checkout</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{block.title}</h2>
        </div>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] px-5">
          {block.items.map((item) => (
            <details key={item.question} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDown size={16} className="shrink-0 text-slate-500 transition group-open:rotate-180" />
              </summary>
              <p className="max-w-2xl pt-3 text-sm leading-relaxed text-slate-400">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-neon-purple/25 bg-neon-purple/10 p-6 text-center sm:p-10">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neon-purple/30 blur-[80px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">Ready when you are</p>
        <h2 className="mx-auto mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{block.title}</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-400">{block.description}</p>
        <Link href="/store#featured" className="tap-target mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 font-bold text-space-950 transition hover:bg-neon-cyan">
          {block.label} <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}
