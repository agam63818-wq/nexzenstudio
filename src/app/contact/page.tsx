import type { Metadata } from 'next';
import { ClipboardCheck, CreditCard, Download, HelpCircle, MessageCircle } from 'lucide-react';
import { PublicPageShell, BulletList, InfoCard, InfoSection, OwnerReviewNotice, SupportCallout } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';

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
      title="Contact NexZen Studio"
      gradientTitle="Contact"
      description="Email us about an order, delivery, billing or refund question. This page lists what to include so we can help quickly."
    >
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <InfoSection eyebrow="Before you contact us" title="Give support enough context to help.">
          <p>For a Digital Store question, include the email used for the purchase and the relevant order ID when one exists. Do not send card numbers, passwords, Razorpay secrets or authentication codes.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <InfoCard title="Order or billing" tone="violet"><CreditCard size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Ask about a payment attempt, duplicate debit, order status or receipt.</InfoCard>
            <InfoCard title="Download access" tone="cyan"><Download size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />Share the product name and explain whether your verified library or download link is unavailable.</InfoCard>
            <InfoCard title="Refund request" tone="gold"><ClipboardCheck size={16} className="mb-3 text-neon-gold" aria-hidden="true" />Include the order ID, purchase email and the reason for the request. See the Refund Policy for the current terms.</InfoCard>
            <InfoCard title="General question" tone="violet"><HelpCircle size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Describe the page or product and what you expected to happen.</InfoCard>
          </div>
        </InfoSection>

        <div className="space-y-6">
          <SupportCallout supportEmail={settings.supportEmail} />
          {!settings.supportEmail && <OwnerReviewNotice title="A verified support address is missing" />}
          <InfoSection eyebrow="Support scope" title="What this channel is for.">
            <BulletList items={[
              'Product descriptions, formats and digital delivery questions.',
              'Payment status, duplicate payment and billing questions once checkout is enabled.',
              'Refund and cancellation requests handled under the owner-approved policy.',
              'Account, guest-claim and private-library access troubleshooting.',
            ]} />
          </InfoSection>
        </div>
      </div>

      <section className="mt-6 flex items-start gap-3 rounded-[1.75rem] border border-white/10 bg-white/[0.025] p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
        <MessageCircle size={19} className="mt-0.5 shrink-0 text-neon-cyan" aria-hidden="true" />
        <p>Support is handled by email. Please write to the address shown on this page.</p>
      </section>
    </PublicPageShell>
  );
}
