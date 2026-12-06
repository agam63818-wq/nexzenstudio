import Link from 'next/link';
import { ArrowRight, BadgeCheck, CreditCard, FileText, LifeBuoy, ShieldCheck, Zap } from 'lucide-react';
import type { Metadata } from 'next';
import { Hero } from '@/components/home/hero';
import { FeaturedShowcase } from '@/components/home/featured-showcase';
import { TrustChips } from '@/components/home/trust-chips';
import { DeliveryTimeline } from '@/components/home/delivery-timeline';
import { ProductCard } from '@/components/store/product-card';
import { SectionReveal } from '@/components/ui/section-reveal';
import { getHomepageCatalog } from '@/lib/store/public-catalog';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { absoluteSiteUrl } from '@/lib/public-metadata';

export const dynamic = 'force-dynamic';

const TITLE = 'NexZen Studio | Digital Guides & Downloadable Learning Resources';
const DESCRIPTION = 'Practical digital guides, downloadable resources and curated learning materials from NexZen Studio. Secure Razorpay checkout and instant digital delivery to your My Library.';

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
  { Icon: FileText, title: 'Clear product pages', body: 'Every product page lists what is included, the file format, any requirements and the price in INR before you pay.' },
  { Icon: CreditCard, title: 'Secure Razorpay checkout', body: 'Payments are completed on Razorpay. We never see or store your card or UPI details.' },
  { Icon: Zap, title: 'Instant digital delivery', body: 'After payment is verified, your files are available in My Library. Nothing is shipped physically.' },
  { Icon: BadgeCheck, title: 'Published refund policy', body: 'Our refund policy is available before you buy, so you know how to ask for help if something goes wrong.' },
] as const;

const FAQ = [
  { q: 'What do I receive after buying?', a: 'Digital files or links, such as PDF guides and setup guides. Exactly what is included is listed on each product page.' },
  { q: 'How do I access my purchase?', a: 'After payment is verified, open My Library. Files are opened through private links that are generated for your account.' },
  { q: 'Is payment secure?', a: 'Yes. Payments are processed by Razorpay. The price is validated on our server before an order is created.' },
  { q: 'Can I get a refund?', a: 'Please read the Refund Policy for the current terms. If you have a problem with a purchase, contact support and we will review it.' },
  { q: 'Who do I contact for help?', a: 'Use the Contact page or email us. We reply to support requests by email.' },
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
  const featured = products.slice(0, 3);
  const categories = categoriesFrom(products);

  return (
    <>
      <Hero products={products} />
      {/* Mobile/tablet: the showcase sits under the hero so the portrait stays above the fold. */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-6 md:px-8 lg:hidden">
        <FeaturedShowcase products={products.slice(0, 6)} className="w-full max-w-md" />
      </div>
      <TrustChips />

      <section aria-labelledby="featured-products" className="mx-auto max-w-7xl px-4 py-16 md:px-8">
        <SectionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Digital Store</p>
              <h2 id="featured-products" className="mt-2 font-display text-3xl font-bold text-white md:text-4xl">Featured products</h2>
            </div>
            <Link href="/store" className="tap-target inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan hover:text-white">Browse the store <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </SectionReveal>
        {featured.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
            <p className="font-display text-lg font-semibold text-white">New digital resources are being added</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">Products appear here once they are published. Visit the store or contact us if you are looking for something specific.</p>
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section aria-labelledby="categories" className="mx-auto max-w-7xl px-4 pb-16 md:px-8">
          <h2 id="categories" className="font-display text-3xl font-bold text-white md:text-4xl">Product categories</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map(({ name, count }) => (
              <li key={name}>
                <Link href={`/store?category=${encodeURIComponent(name)}`} className="tap-target flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-neon-purple/40 hover:bg-white/[0.07]">
                  <span className="font-display text-lg font-semibold text-white">{name}</span>
                  <span className="mt-1 text-sm text-slate-300">{count} {count === 1 ? 'product' : 'products'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="why-nexzen" className="border-y border-white/10 bg-white/[0.02]">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <h2 id="why-nexzen" className="font-display text-3xl font-bold text-white md:text-4xl">Why shop with NexZen Studio</h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map(({ Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-6">
                <Icon size={22} className="text-neon-cyan" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="how-delivery" className="mx-auto max-w-7xl px-4 py-16 md:px-8">
        <h2 id="how-delivery" className="font-display text-3xl font-bold text-white md:text-4xl">How delivery works</h2>
        <p className="mt-3 max-w-2xl text-slate-300">Three simple steps from choosing a product to opening your files.</p>
        <DeliveryTimeline />
        <p className="mt-6 text-sm text-slate-300">Details are in the <Link href="/delivery-policy" className="font-semibold text-neon-cyan underline-offset-4 hover:underline">Delivery Policy</Link>.</p>
      </section>

      <section aria-labelledby="support-info" className="mx-auto max-w-7xl px-4 pb-16 md:px-8">
        <div className="grid gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-neon-purple/10 to-transparent p-8 md:grid-cols-[1.2fr_1fr] md:p-10">
          <div>
            <h2 id="support-info" className="font-display text-3xl font-bold text-white">Customer support</h2>
            <p className="mt-3 max-w-xl text-slate-200">Questions about a product, your payment or your files? Write to us and we will help.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/contact" className="tap-target inline-flex items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-space-950 hover:bg-neon-cyan">Contact support <LifeBuoy size={15} aria-hidden="true" /></Link>
              <Link href="/refund-policy" className="tap-target inline-flex items-center rounded-full border border-white/25 px-5 text-sm font-semibold text-white hover:bg-white/10">Refund Policy</Link>
            </div>
          </div>
          <dl className="space-y-3 text-sm text-slate-200">
            {supportEmail && (
              <div><dt className="text-xs uppercase tracking-wider text-slate-400">Email</dt><dd><a className="font-semibold text-white hover:text-neon-cyan" href={`mailto:${supportEmail}`}>{supportEmail}</a></dd></div>
            )}
            <div><dt className="text-xs uppercase tracking-wider text-slate-400">Payments</dt><dd className="inline-flex items-center gap-2"><ShieldCheck size={14} className="text-neon-cyan" aria-hidden="true" /> Processed by Razorpay</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-slate-400">Your purchases</dt><dd><Link href="/my-purchases" className="font-semibold text-white hover:text-neon-cyan">Open My Library</Link></dd></div>
          </dl>
        </div>
      </section>

      <section aria-labelledby="faq" className="mx-auto max-w-3xl px-4 pb-20 md:px-8">
        <h2 id="faq" className="font-display text-3xl font-bold text-white md:text-4xl">Frequently asked questions</h2>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group p-5">
              <summary className="tap-target flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white">
                {q}<span aria-hidden="true" className="text-neon-cyan transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
