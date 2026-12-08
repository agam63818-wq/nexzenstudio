import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { HeroPortrait } from './hero-portrait';
import { HeroReveal } from './hero-reveal';

const LINES = ['Digital guides', 'that actually', 'get you building.'];

export function Hero({ productCount }: { productCount: number }) {
  return (
    <section
      className="relative overflow-hidden pb-14 sm:pb-20 lg:pb-24"
      aria-labelledby="home-hero-title"
    >
      {/* signature aurora fallback (subtle beneath WebGL on desktop, full on mobile) */}
      <div aria-hidden="true" className="aurora md:opacity-25" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_64%_at_24%_46%,rgba(7,8,15,0.68),transparent_74%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent" />

      {/*
        Top padding clears the sticky h-16 navbar plus 32px, so the eyebrow pill
        can never slide under the header. Mobile stacks photo *after* the copy;
        desktop puts the portrait beside it.
      */}
      <Container className="relative pb-4 pt-8 sm:pb-6 sm:pt-12 lg:pt-14">
        <div className="grid items-center gap-10 sm:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-12">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
              <Sparkles size={12} className="text-violet-300" aria-hidden="true" />
              NexZen Studio · Digital store
            </p>

            <h1
              id="home-hero-title"
              className="mt-5 font-display text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.04em] text-fg sm:text-[3.25rem] lg:text-[4.25rem] xl:text-[4.5rem]"
            >
              {LINES.map((line, i) => (
                <span key={line} className="block overflow-hidden">
                  <span className={`block ${i === LINES.length - 1 ? 'text-gradient' : ''}`}>
                    <HeroReveal index={i}>{line}</HeroReveal>
                  </span>
                </span>
              ))}
            </h1>

            <HeroReveal index={3} as="p" className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted sm:text-[17px]">
              Practical PDF guides, setup walkthroughs and downloadable resources — written to be followed step by step, delivered to your private library the moment payment is verified.
            </HeroReveal>

            <HeroReveal index={4} className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/store"
                className="group inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-[0_14px_40px_-14px_rgba(139,92,246,0.92),inset_0_1px_0_rgba(255,255,255,0.28)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0"
              >
                Browse the store
                <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/about"
                className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-line bg-white/[0.04] px-6 text-sm font-semibold text-fg backdrop-blur-md transition duration-200 hover:border-white/25 hover:bg-white/[0.08]"
              >
                How the studio works
              </Link>
            </HeroReveal>

            <HeroReveal index={5} className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted/80">
              <span className="inline-flex items-center gap-1.5 text-fg/85">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" aria-hidden="true" />
                {productCount > 0 ? `${productCount} live ${productCount === 1 ? 'product' : 'products'}` : 'Catalog opening soon'}
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>Razorpay checkout</span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>Instant delivery</span>
            </HeroReveal>
          </div>

          {/* Owner portrait. No card, no box: the cut-out sits on the page. */}
          <div className="relative mt-2 lg:mt-0">
            <HeroPortrait />
          </div>
        </div>
      </Container>
    </section>
  );
}
