import { ArrowRight, Boxes, Code2, FileText, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { PublicPageShell, InfoCard, InfoSection, PolicyLinkRow } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';

export const metadata = publicPageMetadata({
  title: 'About NexZen Studio',
  description: 'Learn about NexZen Studio, a small studio publishing practical digital guides and downloadable learning resources, delivered instantly through a secure library.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <PublicPageShell
      badge="About the studio"
      title="About NexZen Studio"
      gradientTitle="NexZen Studio"
      description="A digital studio publishing practical guides and downloadable learning resources."
    >
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <InfoSection eyebrow="The studio" title="Useful digital work, clearly explained.">
          <p>NexZen Studio is the public brand used by this website. It publishes practical digital guides, setup guides and downloadable learning resources for people who want to learn and create.</p>
          <p>The Digital Store is the main part of the site. Every product is a digital good: depending on the product, you may receive a PDF or another digital file, a protected link or a buyer-only library item. Each product page describes what is actually included, the file format and any requirements.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <InfoCard title="Learn" tone="violet"><Sparkles size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Practical guides written to be followed step by step.</InfoCard>
            <InfoCard title="Set up" tone="cyan"><Code2 size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />Setup guides with clear requirements and scope.</InfoCard>
            <InfoCard title="Download" tone="gold"><FileText size={16} className="mb-3 text-neon-gold" aria-hidden="true" />Digital files delivered to your My Library after payment.</InfoCard>
          </div>
        </InfoSection>

        <div className="space-y-6">
          <InfoSection eyebrow="Our approach" title="Customer clarity over hype.">
            <p>Product descriptions tell you what a resource covers, what format it uses and what it cannot guarantee. Third-party services and platforms can change, so their current official documentation remains the final authority.</p>
            <p>The Store uses server-validated prices, Razorpay for payments and protected delivery, so files are available only to the customer who bought them.</p>
          </InfoSection>
          <InfoCard title="Founder" tone="gold">
            <p>NexZen Studio is run by Agam, who creates and publishes the resources sold in the store.</p>
            {/* TODO(owner): add the registered business/legal name, address and any registration details once confirmed. */}
          </InfoCard>
        </div>
      </div>

      <section className="mt-6 rounded-[1.75rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Next steps</p><h2 className="mt-2 font-display text-2xl font-bold text-white">Find the right next step.</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">Browse the Digital Store, read the delivery terms or contact the studio with a question.</p></div>
          <Link href="/store" className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Open Digital Store <ArrowRight size={15} /></Link>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <PolicyLinkRow href="/contact" label="Contact Us" description="Order, delivery, billing and refund questions" />
          <PolicyLinkRow href="/delivery-policy" label="Digital Delivery" description="Formats, access and troubleshooting" />
          <PolicyLinkRow href="/privacy" label="Privacy Policy" description="What the current implementation stores" />
        </div>
      </section>
    </PublicPageShell>
  );
}
