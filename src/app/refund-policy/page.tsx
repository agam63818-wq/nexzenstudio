import { CircleDollarSign, FileSearch, RefreshCcw, TriangleAlert } from 'lucide-react';
import { PublicPageShell, BulletList, InfoCard, InfoSection, OwnerReviewNotice, SupportCallout } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { PROPOSED_REFUND_POLICY, PROPOSED_REFUND_POLICY_REVIEW_TITLE } from '@/lib/public-policy-copy';

// TODO(owner): confirm business/legal name, jurisdiction and final policy terms before relying on this page for live payments.
export const metadata = publicPageMetadata({
  title: 'Refund & Cancellation Policy',
  description: 'Proposed 7-day conditional guidance for duplicate payments, failed delivery and digital-product refund requests at NexZen Studio.',
  path: '/refund-policy',
});

export const dynamic = 'force-dynamic';

export default async function RefundPolicyPage() {
  const settings = await getPublicSiteSettings();

  return (
    <PublicPageShell
      badge="Refunds and cancellations"
      title="Refund & Cancellation Policy"
      gradientTitle="Refunds"
      description="A proposed 7-day conditional framework for digital-product support requests. It remains pending merchant/account-holder and legal review before live checkout."
    >
      <OwnerReviewNotice title={PROPOSED_REFUND_POLICY_REVIEW_TITLE} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <InfoSection eyebrow="Proposed policy · pending review" title="Requests within 7 calendar days.">
          <p>{PROPOSED_REFUND_POLICY.window}</p>
          <p>{PROPOSED_REFUND_POLICY.requestDetails}</p>
          <p>The following situations may be eligible for review:</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <InfoCard title="Duplicate payment" tone="violet"><CircleDollarSign size={16} className="mb-3 text-neon-purple" aria-hidden="true" />{PROPOSED_REFUND_POLICY.eligibleCases[0]}</InfoCard>
            <InfoCard title="Failed but debited" tone="cyan"><RefreshCcw size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />{PROPOSED_REFUND_POLICY.eligibleCases[1]}</InfoCard>
            <InfoCard title="Delivery failure" tone="gold"><FileSearch size={16} className="mb-3 text-neon-gold" aria-hidden="true" />{PROPOSED_REFUND_POLICY.eligibleCases[2]}</InfoCard>
            <InfoCard title="Incorrect or inaccessible file" tone="violet"><TriangleAlert size={16} className="mb-3 text-neon-purple" aria-hidden="true" />{PROPOSED_REFUND_POLICY.eligibleCases[3]}</InfoCard>
          </div>
        </InfoSection>

        <div className="space-y-6">
          <SupportCallout supportEmail={settings.supportEmail} />
          <InfoSection eyebrow="What to include" title="Help us locate the transaction.">
            <BulletList items={[
              'Order ID, if one was created.',
              'Purchase email and product title.',
              'Date and amount of the payment attempt.',
              'A short explanation of the issue and any non-sensitive error message.',
            ]} />
          </InfoSection>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <InfoSection eyebrow="Conditions" title="No automatic blanket promise.">
          <p>{PROPOSED_REFUND_POLICY.conditions}</p>
          <p>{PROPOSED_REFUND_POLICY.outcome}</p>
        </InfoSection>
        <InfoSection eyebrow="Approval status" title="The merchant must approve the final terms.">
          <p>{PROPOSED_REFUND_POLICY.approval}</p>
          <p>Any applicable consumer rights remain in force. No guaranteed processing timeline is stated because provider, bank and account setup details have not been independently verified.</p>
        </InfoSection>
      </div>
    </PublicPageShell>
  );
}
