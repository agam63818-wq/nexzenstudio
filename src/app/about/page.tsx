import Link from 'next/link';
import { ArrowRight, Boxes, Compass, FileText, PenLine, ShieldCheck } from 'lucide-react';
import { PublicPageShell, InfoCard, InfoSection, PolicyLinkRow, SecurityNote } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { Reveal } from '@/components/ui/reveal';

export const metadata = publicPageMetadata({
  title: 'About NexZen Studio',
  description: 'NexZen Studio publishes practical digital guides and downloadable learning resources, delivered instantly through a secure private library.',
  path: '/about',
});

const PRINCIPLES = [
  { Icon: PenLine, title: 'Written by hand', body: 'Every guide is written and checked by a person, then published with the format and scope stated plainly.' },
  { Icon: Compass, title: 'Clarity over hype', body: 'Product pages describe what a resource covers and what it cannot promise. No inflated claims to sell a PDF.' },
  { Icon: ShieldCheck, title: 'Private by default', body: 'Prices are revalidated on the server, payments run through Razorpay, and files open only for the buyer.' },
  { Icon: Boxes, title: 'Small on purpose', body: 'A short catalogue is easier to keep honest than a long one. New guides are added when they are genuinely ready.' },
] as const;

export default function AboutPage() {
  return (
    <PublicPageShell
      badge="About the studio"
      title="A small studio, making guides that get used."
      highlight="that get used."
      description="NexZen Studio is the public brand behind this website. It publishes practical digital guides and downloadable resources for people who would rather follow a clear document than watch a 40-minute video."
    >
      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Reveal>
          <InfoSection eyebrow="The studio" title="Useful digital work, explained step by step.">
            <p>NexZen Studio is the public brand used by this website. It publishes practical digital guides, setup guides and downloadable learning resources for people who want to learn and create.</p>
            <p>The Digital Store is the main part of the site. Every product is a digital good — a PDF, another file format, a protected link or a buyer-only library item. Each product page states what is actually included, the format and any requirements before you pay.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <InfoCard title="Learn" tone="violet"><FileText size={15} className="mb-2 text-violet-300" aria-hidden="true" />Practical guides written to be followed, not skimmed.</InfoCard>
              <InfoCard title="Set up" tone="cyan"><Compass size={15} className="mb-2 text-cyan-300" aria-hidden="true" />Setup walkthroughs with clear scope and requirements.</InfoCard>
              <InfoCard title="Keep" tone="gold"><Boxes size={15} className="mb-2 text-violet-200" aria-hidden="true" />Files stay in My Library, opened through private links.</InfoCard>
            </div>
          </InfoSection>
        </Reveal>

        <div className="space-y-5">
          <Reveal delay={0.05}>
            <InfoSection eyebrow="Our approach" title="Customer clarity over hype.">
              <p>Product descriptions tell you what a resource covers, what format it uses and what it cannot guarantee. Third-party services change, so their current official documentation stays the final authority.</p>
              <p>The store uses server-validated prices, Razorpay for payments and protected delivery, so files stay available only to the customer who bought them.</p>
            </InfoSection>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="rounded-card border border-line bg-surface/50 p-5 sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted/70">Founder</p>
              <h2 className="mt-2 font-display text-lg font-semibold text-fg">Run by Agam</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">NexZen Studio is run by Agam, who writes and publishes the resources sold in the store.</p>
              {/* TODO(owner): add the registered business/legal name, address and any registration details once confirmed. */}
            </div>
          </Reveal>
        </div>
      </div>

      <Reveal>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map(({ Icon, title, body }) => (
            <li key={title} className="rounded-card border border-line bg-surface/40 p-5">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white/[0.04] text-violet-200" aria-hidden="true"><Icon size={16} /></span>
              <h3 className="mt-4 text-[13.5px] font-semibold text-fg">{title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="mt-5">
          <SecurityNote>Payments are processed by Razorpay. Card and UPI details never reach NexZen Studio, and every download re-checks your entitlement on the server.</SecurityNote>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <section className="mt-5 rounded-card border border-line bg-surface/50 p-5 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">Next step</p>
              <h2 className="mt-2 font-display text-[1.4rem] font-semibold text-fg sm:text-2xl">Find the right guide.</h2>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-muted">Browse the store, read the delivery terms, or write to the studio with a question before you buy.</p>
            </div>
            <Link href="/store" className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white transition hover:brightness-110">
              Open the store <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-6 grid gap-2.5 md:grid-cols-3">
            <PolicyLinkRow href="/contact" label="Contact us" description="Order, delivery, billing and refund questions" />
            <PolicyLinkRow href="/delivery-policy" label="Digital delivery" description="Formats, access and troubleshooting" />
            <PolicyLinkRow href="/privacy" label="Privacy policy" description="What the current implementation stores" />
          </div>
        </section>
      </Reveal>
    </PublicPageShell>
  );
}
