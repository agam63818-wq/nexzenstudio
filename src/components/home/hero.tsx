import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { AmbientBackground } from './ambient-background';
import { FeaturedShowcase } from './featured-showcase';
import { HeroPortrait } from './hero-portrait';

/**
 * Homepage hero. Layers (back to front):
 *   0 ambient 3D (subtle, desktop only, pointer-events none)
 *   1 portrait (bottom-anchored, edge-masked)
 *   2 readability scrim
 *   3 copy + featured showcase
 */
export function Hero({ products }: { products: MockProduct[] }) {
  return (
    <section className="nz-hero" aria-labelledby="home-hero-title">
      {/* Preload only the portrait the current viewport will use. */}
      <link rel="preload" as="image" href="/images/agam-nexzen-studio-mobile.webp" type="image/webp" media="(max-width: 768px)" fetchPriority="high" />
      <link rel="preload" as="image" href="/images/agam-nexzen-studio.webp" type="image/webp" media="(min-width: 769px)" fetchPriority="high" />

      <AmbientBackground />
      <HeroPortrait />
      <div className="nz-hero-scrim" aria-hidden="true" />

      <div className="relative z-[3] mx-auto flex h-full max-w-7xl flex-col px-4 pb-10 pt-10 md:px-8 md:pt-20 lg:min-h-[inherit] lg:justify-center">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">NexZen Studio · Digital Store</p>
          <h1 id="home-hero-title" className="mt-4 font-display text-[2.15rem] font-black leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Discover Digital Resources That Help You Build Smarter.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Explore practical digital guides, downloadable resources and carefully curated learning materials designed to help you learn and create.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/store" className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue px-6 text-sm font-bold text-white shadow-neon-sm transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan">
              Explore Digital Store <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/about" className="tap-target inline-flex items-center justify-center rounded-full border border-white/25 bg-[rgba(8,6,23,0.55)] px-6 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan">
              Learn About NexZen Studio
            </Link>
          </div>
        </div>

        <FeaturedShowcase products={products.slice(0, 6)} className="hidden w-full max-w-sm lg:absolute lg:bottom-10 lg:right-8 lg:mt-0 lg:block lg:w-[340px]" />
      </div>
    </section>
  );
}
