'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { ProductCard } from './product-card';
import { EmptyState } from '@/components/ui/empty-state';

export function StoreCatalogBrowser({ products, usingPreviewCatalog = false, initialCategory }: { products: MockProduct[]; usingPreviewCatalog?: boolean; initialCategory?: string }) {
  const categories = useMemo(() => ['All products', ...Array.from(new Set(products.map((product) => product.category))).sort()], [products]);
  const [category, setCategory] = useState(initialCategory && categories.includes(initialCategory) ? initialCategory : categories[0] ?? 'All products');
  const [query, setQuery] = useState('');
  const selectedCategory = categories.includes(category) ? category : categories[0] ?? 'All products';
  const normalizedQuery = query.trim().toLowerCase();

  const visibleProducts = useMemo(() => {
    const inCategory = selectedCategory === 'All products' ? products : products.filter((product) => product.category === selectedCategory);
    if (!normalizedQuery) return inCategory;
    return inCategory.filter((product) =>
      [product.title, product.eyebrow, product.category, product.shortDescription, ...product.tags]
        .some((value) => value.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery, products, selectedCategory]);

  const featured = visibleProducts.find((product) => product.featured) ?? visibleProducts[0];
  const rest = featured ? visibleProducts.filter((product) => product.id !== featured.id) : [];
  const reset = () => { setQuery(''); setCategory('All products'); };

  return (
    <div id="catalog" className="scroll-mt-24">
      {/* Search */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block flex-1">
          <span className="sr-only">Search products</span>
          <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted/70" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search guides, formats, topics…"
            className="h-12 w-full rounded-full border border-line bg-white/[0.03] pl-11 pr-11 text-[14px] text-fg outline-none transition placeholder:text-muted/60 focus:border-violet-400/50 focus:bg-white/[0.05]"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-fg">
              <X size={15} />
            </button>
          )}
        </label>
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted/70 sm:text-right">
          {String(visibleProducts.length).padStart(2, '0')} {usingPreviewCatalog ? 'preview' : 'live'} {visibleProducts.length === 1 ? 'product' : 'products'}
        </p>
      </div>

      {/* Category chips: horizontally scrollable on mobile */}
      <div role="tablist" aria-label="Product categories" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
        {categories.map((item) => {
          const active = selectedCategory === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="catalog-results"
              onClick={() => setCategory(item)}
              className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[12.5px] font-medium transition ${
                active
                  ? 'border-violet-400/40 bg-violet-500/15 text-violet-200'
                  : 'border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-fg'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <div id="catalog-results" role="tabpanel" aria-live="polite">
        {visibleProducts.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={<SlidersHorizontal size={19} />}
              title="Nothing matches that filter"
              body={normalizedQuery ? `No product matches “${query.trim()}” in ${selectedCategory === 'All products' ? 'the store' : selectedCategory}. Try a shorter search or reset the filters.` : 'This category is empty right now.'}
              action={<button type="button" onClick={reset} className="inline-flex min-h-[44px] items-center rounded-full border border-line px-4 text-[13px] font-semibold text-fg transition hover:bg-white/[0.06]">Reset filters</button>}
            />
          </div>
        ) : (
          <>
            <div className="mt-8">
              <ProductCard product={featured!} featured priority />
            </div>

            {rest.length > 0 && (
              <>
                <div className="mt-12 flex items-end justify-between gap-4">
                  <h2 className="font-display text-xl font-semibold text-fg sm:text-2xl">
                    More in {selectedCategory === 'All products' ? 'the store' : selectedCategory}
                  </h2>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted/60">{rest.length} more</span>
                </div>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {rest.map((product) => <ProductCard key={product.id} product={product} />)}
                </div>
              </>
            )}

            <p className="mt-10 text-center text-[12.5px] text-muted/80">
              Looking for something specific? <Link href="/contact" className="font-medium text-fg/90 underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Ask before you buy</Link>.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
