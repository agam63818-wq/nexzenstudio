'use client';

import Link from 'next/link';
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MockProduct } from '@/lib/store/mock-data';
import { ProductCard } from './product-card';
import { ProductGrid } from './product-grid';

export function StoreCatalogBrowser({ products, usingPreviewCatalog = false }: { products: MockProduct[]; usingPreviewCatalog?: boolean }) {
  const categories = useMemo(() => ['All products', ...Array.from(new Set(products.map((product) => product.category))).sort()], [products]);
  const [category, setCategory] = useState(categories[0] ?? 'All products');
  const [query, setQuery] = useState('');
  const selectedCategory = categories.includes(category) ? category : categories[0] ?? 'All products';
  const normalizedQuery = query.trim().toLowerCase();
  const visibleProducts = useMemo(() => {
    const categoryProducts = selectedCategory === 'All products' ? products : products.filter((product) => product.category === selectedCategory);
    if (!normalizedQuery) return categoryProducts;
    return categoryProducts.filter((product) => [product.title, product.eyebrow, product.category, product.shortDescription, ...product.tags].some((value) => value.toLowerCase().includes(normalizedQuery)));
  }, [normalizedQuery, products, selectedCategory]);
  const featuredProduct = visibleProducts.find((product) => product.featured) ?? visibleProducts[0];
  const supportingProducts = featuredProduct ? visibleProducts.filter((product) => product.id !== featuredProduct.id) : [];

  return <>
    <div id="featured" className="scroll-mt-28 pt-16 sm:pt-20">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple"><Sparkles size={13} /> The library</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Choose your next unlock</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">No bloated bundles or mystery files. Every product tells you exactly what it is, what arrives and where it fits.</p>
        </div>
        <Link href="/s/creator-launch-library" className="inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan transition hover:text-white">View a curated collection <ArrowRight size={15} /></Link>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <label className="relative block">
          <span className="sr-only">Search products</span>
          <Search aria-hidden size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, systems and prompts" className="min-h-[46px] w-full rounded-full border border-white/10 bg-white/[0.03] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-neon-purple/50 focus:bg-white/[0.05]" />
        </label>
        <span className="text-xs text-slate-600 sm:text-right">{visibleProducts.length} {usingPreviewCatalog ? 'preview products' : 'products'}</span>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Product categories">
        {categories.map((item) => <button key={item} type="button" role="tab" aria-selected={selectedCategory === item} aria-controls="catalog-results" onClick={() => setCategory(item)} className={`tap-target shrink-0 rounded-full border px-4 text-xs font-medium transition ${selectedCategory === item ? 'border-neon-purple/40 bg-neon-purple/15 text-neon-purple' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white'}`}>{item}</button>)}
      </div>

      <div className="mt-7">
        {featuredProduct ? <ProductCard product={featuredProduct} featured /> : <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-sm text-slate-500">No products match your search or category.</div>}
      </div>
    </div>

    <section id="catalog-results" role="tabpanel" aria-live="polite" className="pt-16 sm:pt-20">
      <div className="mb-7 flex items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">More signal</p><h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Build your own toolkit</h2></div>
      </div>
      {supportingProducts.length ? <ProductGrid products={supportingProducts} /> : <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-500">{normalizedQuery ? 'No other products match this search.' : 'Choose another category to see more products.'}</div>}
    </section>
  </>;
}
