import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { HeroCanvas } from '@/components/three/hero-canvas';
import { HeroReveal } from './hero-reveal';

const LINES = ['Digital guides', 'that actually', 'get you building.'];

export function Hero({ productCount }: { productCount: number }) {
  return (
    <section className="relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20" aria-labelledby="home-hero-title">
      {/* signature aurora */}
      <div aria-hidden="true" className="aurora" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent" />

      <Container className="relative">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
              <Sparkles size={12} className="text-violet-300" aria-hidden="true" />
              NexZen Studio · Digital store
            </p>

            <h1 id="home-hero-title" className="mt-6 font-display text-[2.6rem] font-semibold leading-[0.98] tracking-[-0.045em] text-fg sm:text-6xl lg:text-[5.25rem]">
              {LINES.map((line, i) => (
                <span key={line} className="block overflow-hidden">
                  <span className={`block ${i === LINES.length - 1 ? 'text-gradient' : ''}`}>
                    <HeroReveal index={i}>{line}</HeroReveal>
                  </span>
                </span>
              ))}
            </h1>

            <HeroReveal index={3} as="p" className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted sm:text-[17px]">
              Practical PDF guides, setup walkthroughs and downloadable resources — written to be followed step by step, delivered to your private library the moment payment is verified.
            </HeroReveal>

            <HeroReveal index={4} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/store"
                className="group inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-[0_14px_40px_-16px_rgba(139,92,246,0.95)] transition hover:brightness-110"
              >
                Browse the store
                <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/about"
                className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-line bg-white/[0.03] px-6 text-sm font-semibold text-fg transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                How the studio works
              </Link>
            </HeroReveal>

            <HeroReveal index={5} className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted/70">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                {productCount > 0 ? `${productCount} live ${productCount === 1 ? 'product' : 'products'}` : 'Catalog opening soon'}
              </span>
              <span>Razorpay checkout</span>
              <span>Instant delivery</span>
            </HeroReveal>
          </div>

          {/* 3D on desktop, CSS orb on mobile */}
          <div className="relative h-[280px] sm:h-[360px] lg:h-[520px]">
            <HeroCanvas className="absolute inset-0 [&>div:last-child]:h-full [&>div:last-child]:w-full" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#07080F_100%)]" />
          </div>
        </div>
      </Container>
    </section>
  );
}
