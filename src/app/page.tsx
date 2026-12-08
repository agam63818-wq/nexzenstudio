import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, ArrowUpRight, BadgeCheck, CreditCard, FileText, LifeBuoy, ShieldCheck, Zap } from 'lucide-react';
import { Hero } from '@/components/home/hero';
import { TrustStrip } from '@/components/home/trust-strip';
import { ShowcaseRail } from '@/components/home/showcase-rail';
import { DeliveryTimeline } from '@/components/home/delivery-timeline';
import { Faq } from '@/components/home/faq';
import { Container } from '@/components/ui/container';
import { Section, SectionHead } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';
import { Marquee } from '@/components/ui/marquee';
import { Badge } from '@/components/ui/badge';
import { getHomepageCatalog } from '@/lib/store/public-catalog';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { absoluteSiteUrl } from '@/lib/public-metadata';

export const dynamic = 'force-dynamic';

const TITLE = 'NexZen Studio | Digital Guides & Downloadable Learning Resources';
const DESCRIPTION = 'Practical digital guides, downloadable resources and curated learning material from NexZen Studio. Secure Razorpay checkout and instant digital delivery to your My Library.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: absoluteSiteUrl('/'),
    siteName: 'NexZen Studio',
    type: 'website',
    images: [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: 'NexZen Studio' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [absoluteSiteUrl('/opengraph-image')] },
};

const WHY = [
  { Icon: FileText, title: 'Written to be followed', body: 'Each guide is a step-by-step document, not a wall of theory. Every product page states what is inside before you pay.' },
  { Icon: CreditCard, title: 'Razorpay checkout', body: 'Payments are handled by Razorpay. The price is re-checked on the server before an order exists, and card details never reach us.' },
  { Icon: Zap, title: 'Instant delivery', body: 'The moment payment is verified, the files unlock in My Library. Nothing is shipped, nothing waits for an inbox.' },
  { Icon: BadgeCheck, title: 'Policies before you buy', body: 'Refund and delivery terms are published and linked from every product page — read them before checkout, not after.' },
] as const;

function categoriesFrom(products: Array<{ category: string }>) {
  const counts = new Map<string, number>();
  for (const p of products) {
    const name = p.category?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count }));
}

export default async function HomePage() {
  const [{ products }, { supportEmail }] = await Promise.all([getHomepageCatalog(), getPublicSiteSettings()]);
  const categories = categoriesFrom(products);

  return (
    <>
      <Hero productCount={products.length} />
      <TrustStrip />

      {/* Categories: marquee on every screen, plus real, clickable links */}
      {categories.length > 0 && (
        <div className="border-b border-line py-5">
          <Marquee
            items={categories.map(({ name, count }) => (
              <Link key={name} href={`/store?category=${encodeURIComponent(name)}`} className="pointer-events-auto inline-flex items-center gap-2 font-display text-[15px] text-muted transition-colors hover:text-fg">
                {name}
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted/50">{String(count).padStart(2, '0')}</span>
              </Link>
            ))}
          />
        </div>
      )}

      <Section labelledBy="featured-heading">
        <Reveal>
          <SectionHead
            eyebrow="Inside the store"
            title={<>Guides built for one job: <span className="text-gradient">getting you unstuck.</span></>}
            body="A small, deliberate catalog. Each product page tells you the format, the requirements and the price in INR — before checkout."
            action={
              <Link href="/store" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-semibold text-fg transition hover:border-violet-400/40 hover:bg-white/[0.06]">
                All products <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>
        <div id="featured-heading" className="mt-10">
          <ShowcaseRail products={products} />
        </div>
      </Section>

      <Section tone="surface" labelledBy="why-heading">
        <Reveal>
          <SectionHead
            eyebrow="Why buy here"
            title="No hype, no hidden steps."
            body="Four promises we can actually keep, each one linkable to the page that explains it."
          />
        </Reveal>
        <h2 id="why-heading" className="sr-only">Why shop with NexZen Studio</h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map(({ Icon, title, body }, i) => (
            <Reveal as="li" key={title} delay={i * 0.06} className="edge group flex h-full flex-col rounded-card bg-surface/70 p-6 backdrop-blur-md transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-32px_rgba(139,92,246,0.4)]">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.04] text-violet-200 transition-colors group-hover:border-violet-400/35 group-hover:text-cyan-300" aria-hidden="true">
                <Icon size={18} />
              </span>
              <h3 className="mt-5 font-display text-[17px] font-semibold text-fg">{title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p>
            </Reveal>
          ))}
        </ul>
      </Section>

      <Section labelledBy="delivery-heading">
        <Reveal>
          <SectionHead
            eyebrow="Delivery"
            title="Three steps, in this order."
            body="From choosing a product to opening the file, nothing is ambiguous."
          />
        </Reveal>
        <h2 id="delivery-heading" className="sr-only">How delivery works</h2>
        <DeliveryTimeline />
        <p className="mt-6 text-[13px] text-muted">
          Full terms in the <Link href="/delivery-policy" className="font-medium text-fg/90 underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Delivery Policy</Link>.
        </p>
      </Section>

      {/* Support CTA */}
      <Section className="pt-0" labelledBy="support-heading">
        <Reveal className="edge relative overflow-hidden rounded-[26px] bg-surface/70 p-7 backdrop-blur-md sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-violet-600/20 blur-[80px]" />
          <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <Badge tone="cyan" mono>Customer support</Badge>
              <h2 id="support-heading" className="mt-4 font-display text-[1.75rem] font-semibold leading-tight text-fg sm:text-4xl">
                Stuck on a product, a payment or a download?
              </h2>
              <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-muted">
                Write to us with the email you used and your order ID. We answer by email — no ticket ping-pong.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href="/contact" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:brightness-110">
                  Contact support <LifeBuoy size={15} aria-hidden="true" />
                </Link>
                <Link href="/refund-policy" className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-fg transition hover:bg-white/[0.06]">
                  Refund policy
                </Link>
              </div>
            </div>
            <dl className="grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-1">
              {supportEmail && (
                <div className="rounded-2xl border border-line bg-ink/40 p-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">Email</dt>
                  <dd className="mt-1.5 break-all font-medium text-fg"><a href={`mailto:${supportEmail}`} className="hover:text-cyan-300">{supportEmail}</a></dd>
                </div>
              )}
              <div className="rounded-2xl border border-line bg-ink/40 p-4">
                <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">Payments</dt>
                <dd className="mt-1.5 inline-flex items-center gap-1.5 font-medium text-fg"><ShieldCheck size={14} className="text-cyan-300" aria-hidden="true" /> Processed by Razorpay</dd>
              </div>
              <div className="rounded-2xl border border-line bg-ink/40 p-4">
                <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">Your files</dt>
                <dd className="mt-1.5 font-medium text-fg"><Link href="/my-purchases" className="hover:text-cyan-300">Open My Library</Link></dd>
              </div>
            </dl>
          </div>
        </Reveal>
      </Section>

      <Section className="pt-0" size="narrow" labelledBy="faq-heading">
        <Reveal>
          <SectionHead eyebrow="FAQ" title="The questions people actually ask." />
        </Reveal>
        <h2 id="faq-heading" className="sr-only">Frequently asked questions</h2>
        <Faq />
        <p className="mt-8 text-center text-[13px] text-muted">
          Still unsure? <Link href="/contact" className="font-medium text-fg/90 underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Ask us directly</Link> before buying.
        </p>
      </Section>
    </>
  );
}
