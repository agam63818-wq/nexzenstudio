import type { Metadata } from 'next';
import { ClipboardCheck, CreditCard, Download, HelpCircle, MessageCircle } from 'lucide-react';
import { PublicPageShell, BulletList, InfoCard, InfoSection, OwnerReviewNotice, SupportCallout } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { Reveal } from '@/components/ui/reveal';

export const metadata: Metadata = publicPageMetadata({
  title: 'Contact NexZen Studio',
  description: 'Contact NexZen Studio support by email for questions about a digital product, payment, download access or a refund request.',
  path: '/contact',
});

export const dynamic = 'force-dynamic';

// TODO(owner): confirm the support email, and add a phone/WhatsApp number and business address here only if you want them published.

export default async function ContactPage() {
  const settings = await getPublicSiteSettings();

  return (
    <PublicPageShell
      badge="Customer support"
      title="Tell us what broke. We'll fix it."
      highlight="We'll fix it."
      description="Email is the support channel. Include the purchase email and the order ID when you have one — that is usually enough for us to find your purchase and act."
    >
      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <InfoSection eyebrow="Before you write" title="A little context saves a day of back-and-forth.">
            <p>For a store question, include the email used for the purchase and the relevant order ID. Never send card numbers, passwords, Razorpay secrets or authentication codes.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <InfoCard title="Order or billing" tone="violet"><CreditCard size={15} className="mb-2 text-violet-300" aria-hidden="true" />Payment attempts, duplicate debits, order status or a receipt.</InfoCard>
              <InfoCard title="Download access" tone="cyan"><Download size={15} className="mb-2 text-cyan-300" aria-hidden="true" />Name the product and say whether your library or download link is unavailable.</InfoCard>
              <InfoCard title="Refund request" tone="gold"><ClipboardCheck size={15} className="mb-2 text-violet-200" aria-hidden="true" />Include the order ID, purchase email and the reason. The Refund Policy sets the terms.</InfoCard>
              <InfoCard title="General question" tone="violet"><HelpCircle size={15} className="mb-2 text-violet-300" aria-hidden="true" />Name the page or product and what you expected to happen.</InfoCard>
            </div>
          </InfoSection>
        </Reveal>

        <div className="space-y-5">
          <Reveal delay={0.05}><SupportCallout supportEmail={settings.supportEmail} /></Reveal>
          {!settings.supportEmail && <OwnerReviewNotice title="A verified support address is missing" />}
          <Reveal delay={0.1}>
            <InfoSection eyebrow="What this channel covers" title="Support scope, plainly.">
              <BulletList items={[
                'Product contents, formats and digital delivery questions.',
                'Payment status, duplicate payments and billing once checkout is enabled.',
                'Refund and cancellation requests handled under the published policy.',
                'Account, guest-claim and private-library access troubleshooting.',
              ]} />
            </InfoSection>
          </Reveal>
        </div>
      </div>

      <Reveal delay={0.05}>
        <div className="mt-5 flex items-start gap-3 rounded-card border border-line bg-surface/40 p-5 text-[13px] leading-relaxed text-muted sm:p-6">
          <MessageCircle size={18} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <p>Support is handled by email only — no phone line or chat widget. Write to the address on this page and we will reply there.</p>
        </div>
      </Reveal>
    </PublicPageShell>
  );
}
