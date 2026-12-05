import { CircleDollarSign, FileSearch, RefreshCcw, TriangleAlert } from 'lucide-react';
import { PublicPageShell, BulletList, InfoCard, InfoSection, OwnerReviewNotice, SupportCallout } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';

export const metadata = publicPageMetadata({
  title: 'Refund & Cancellation Policy',
  description: 'Transparent draft guidance for duplicate payments, failed delivery and digital-product refund requests at NexZen Studio.',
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
      description="A transparent draft framework for digital-product support requests. Final eligibility terms require owner approval before live checkout."
    >
      <OwnerReviewNotice title="Refund conditions require owner approval before publication" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <InfoSection eyebrow="Proposed request categories" title="When to contact support.">
          <p>The following cases should be reviewable rather than silently rejected:</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <InfoCard title="Duplicate payment" tone="violet"><CircleDollarSign size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Report repeated debits or more than one successful payment for the same intended purchase.</InfoCard>
            <InfoCard title="Failed but debited" tone="cyan"><RefreshCcw size={16} className="mb-3 text-neon-cyan" aria-hidden="true" />Report a provider flow that failed or remained incomplete even though the account shows a debit.</InfoCard>
            <InfoCard title="Delivery failure" tone="gold"><FileSearch size={16} className="mb-3 text-neon-gold" aria-hidden="true" />Report a verified purchase where the product library or protected download is not available.</InfoCard>
            <InfoCard title="Incorrect or inaccessible file" tone="violet"><TriangleAlert size={16} className="mb-3 text-neon-purple" aria-hidden="true" />Report a material mismatch between the published product description and the delivered file, or a file that cannot be opened.</InfoCard>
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
        <InfoSection eyebrow="Review principles" title="No automatic blanket promise.">
          <p>Digital products need a case-by-case review because the relevant facts can include provider status, duplicate capture, access creation and whether a protected file was delivered.</p>
          <p>This draft does not say that every digital purchase is automatically non-refundable, and it does not promise that every request will be approved. The owner must approve the actual conditions, exceptions and consumer-rights wording.</p>
        </InfoSection>
        <InfoSection eyebrow="Processing" title="Provider and timing caveat.">
          <p>A refund request may require reconciliation with Razorpay and the order/payment records. No guaranteed processing timeline is stated because the provider workflow, account setup and owner-approved service level have not been verified.</p>
          <p>Any applicable consumer rights remain in force. The owner must provide the legal merchant identity and jurisdiction before publishing a final version.</p>
        </InfoSection>
      </div>
    </PublicPageShell>
  );
}
