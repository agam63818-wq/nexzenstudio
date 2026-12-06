import { Download, FileCheck2, LockKeyhole, Wrench } from 'lucide-react';
import { PublicPageShell, BulletList, InfoCard, InfoSection, OwnerReviewNotice, SecurityNote, SupportCallout } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';

// TODO(owner): confirm business/legal name, jurisdiction and final policy terms before relying on this page for live payments.
export const metadata = publicPageMetadata({
  title: 'Digital Delivery Policy',
  description: 'How NexZen Studio digital products are formatted, delivered, protected and supported when Store access is enabled.',
  path: '/delivery-policy',
});

export const dynamic = 'force-dynamic';

export default async function DeliveryPolicyPage() {
  const settings = await getPublicSiteSettings();

  return (
    <PublicPageShell
      badge="Digital delivery"
      title="Digital Delivery Policy"
      gradientTitle="Delivery"
      description="What customers can expect from product formats, protected access and delivery troubleshooting."
    >
      <OwnerReviewNotice title="Delivery terms should be reviewed with the approved product and support policy" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-6">
          <InfoCard title="Formats are product-specific" tone="violet"><FileCheck2 size={17} className="mb-3 text-neon-purple" aria-hidden="true" />The catalog schema supports files, text content, protected links and embeds. The product page should identify the actual format and delivery label instead of implying a different file.</InfoCard>
          <InfoCard title="Buyer-only files stay private" tone="cyan"><LockKeyhole size={17} className="mb-3 text-neon-cyan" aria-hidden="true" />Private delivery uses a protected Storage bucket. A download is created only after the server verifies active access and entitlement.</InfoCard>
          <InfoCard title="Access is time-limited" tone="gold"><Download size={17} className="mb-3 text-neon-gold" aria-hidden="true" />The current download route creates a signed URL with a 300-second lifetime. The link is not a permanent public file address.</InfoCard>
        </div>
        <InfoSection eyebrow="How delivery works" title="A verified path from purchase to library.">
          <BulletList items={[
            'The public catalog shows only products whose database status is published. Draft and archived products are excluded from public catalog queries.',
            'When full Store access is disabled, the site can show product information for browsing but must show that purchases, payments, downloads and library access are not enabled.',
            'When commerce is enabled, the server revalidates the published product and creates the payment-provider order from the current price.',
            'After payment signature, amount, currency and captured status are verified, the buyer can use an authenticated account or a verified guest claim session.',
            'The download route checks both active product access and active entitlement before creating a private signed URL.',
          ]} />
        </InfoSection>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <InfoSection eyebrow="Troubleshooting" title="If a delivery does not appear.">
          <BulletList items={[
            'Confirm that you are using the same email address as the purchase or receipt.',
            'Sign in with a confirmed buyer account, or use the guest claim flow when it is configured.',
            'Return to My Library and retry after checking that the product was actually published and the payment was verified.',
            'Do not share a private claim token, password or download URL while asking for help.',
          ]} />
        </InfoSection>
        <div className="space-y-6">
          <InfoSection eyebrow="Delivery failures" title="What support needs.">
            <p>For an inaccessible, incorrect or missing delivery, provide the product title, purchase email, order ID if available and the non-sensitive error shown by the site. Support should first verify the order, entitlement and delivery record before discussing a refund.</p>
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-white/10 bg-black/10 p-4 text-sm text-slate-300"><Wrench size={17} className="mt-0.5 shrink-0 text-neon-cyan" aria-hidden="true" /><p>The current project has no secure contact-form submission backend, so it does not display a form that could silently lose your message.</p></div>
          </InfoSection>
          <SupportCallout supportEmail={settings.supportEmail} />
        </div>
      </div>
      <div className="mt-6"><SecurityNote>Product pages must not claim that a customer can download a draft product or bypass the full Store gate. The delivery route remains server-controlled.</SecurityNote></div>
    </PublicPageShell>
  );
}
