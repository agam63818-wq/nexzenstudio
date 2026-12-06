import { ArrowRight, FileText, LockKeyhole, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { PublicPageShell, InfoCard, InfoSection, OwnerInformationChecklist, PolicyLinkRow } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';

export const metadata = publicPageMetadata({
  title: 'About NexZen Studio',
  description: 'Learn how NexZen Studio presents a focused catalog of clearly described digital products.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <PublicPageShell
      badge="About the studio"
      title="A focused digital storefront."
      gradientTitle="NexZen Studio"
      description="NexZen Studio presents selected digital products with clear scope, INR pricing and delivery details."
    >
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <InfoSection eyebrow="The storefront" title="Useful digital work, clearly explained.">
          <p>NexZen Studio is the public brand used by this website. The customer-facing experience is intentionally centred on a small digital-products catalog instead of unrelated directories, feeds or promotional collections.</p>
          <p>Each published product page is the source of truth for its title, description, included digital goods, format, price and current delivery status. Third-party services, quotas and platform availability can change, so product copy does not promise an outcome that the catalog cannot verify.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <InfoCard title="Clear scope" tone="violet"><Sparkles size={16} className="mb-3 text-neon-purple" aria-hidden="true" />A product page explains what the published record contains.</InfoCard>
            <InfoCard title="Protected access" tone="cyan"><LockKeyhole size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />Buyer-only delivery remains server-controlled when commerce is enabled.</InfoCard>
            <InfoCard title="Honest status" tone="gold"><FileText size={16} className="mb-3 text-neon-gold" aria-hidden="true" />Catalog browsing is kept separate from payment and delivery claims.</InfoCard>
          </div>
        </InfoSection>

        <div className="space-y-6">
          <InfoSection eyebrow="Current release" title="Browse first. Verify before relying on delivery.">
            <p>The public catalog can show published products while the full commerce gate remains disabled. The approved Razorpay Test path is a payment-verification flow only: it does not create a customer order, entitlement, library access or download.</p>
            <p>No registered-business identity, GST status, address, phone number or support mailbox is claimed here because those owner details have not been verified in the current settings record.</p>
          </InfoSection>
          <OwnerInformationChecklist />
        </div>
      </div>

      <section className="mt-6 rounded-[1.75rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Keep exploring</p><h2 className="mt-2 font-display text-2xl font-bold text-white">Start with the published catalog.</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">Read a product page, review the delivery policy or contact the studio with the information needed for a future support response.</p></div>
          <Link href="/store" className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Open Store <ArrowRight size={15} /></Link>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <PolicyLinkRow href="/contact" label="Contact" description="Support path and owner checklist" />
          <PolicyLinkRow href="/delivery-policy" label="Digital Delivery" description="Formats, access and troubleshooting" />
          <PolicyLinkRow href="/privacy" label="Privacy Policy" description="What the implementation stores" />
        </div>
      </section>
    </PublicPageShell>
  );
}
