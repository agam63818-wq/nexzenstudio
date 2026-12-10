import { PublicPageShell, BulletList, InfoSection, OwnerReviewNotice, SecurityNote } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

// TODO(owner): confirm business/legal name, jurisdiction and final policy terms before relying on this page for live payments.
export const metadata = publicPageMetadata({
  title: 'Privacy Policy',
  description: 'How NexZen Studio handles account, order, delivery and privacy-related information in the current implementation.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <PublicPageShell
      badge="Privacy"
      title="Privacy Policy"
      gradientTitle="Privacy"
      description="A practical description of the information handled by the current NexZen Studio website and Digital Store implementation."
    >
      <OwnerReviewNotice />
      <div className="mt-6 space-y-6">
        <InfoSection eyebrow="1 · What is collected" title="Information depends on the feature you use.">
          <BulletList items={[
            'Public browsing does not require a buyer account. The hosting and web platform may process ordinary request, security and performance data; the application does not define a separate public contact form.',
            'Buyer authentication can use an email address, password and email-confirmation state through Supabase Auth.',
            'When checkout is enabled, the Store records the customer name, email, 10-digit Indian phone number, customer type, order amount and currency, order status, provider order/payment references and verification state needed to reconcile access.',
            'Guest delivery uses a one-time claim token and a time-limited claim session. The database stores hashes and expiry/consumption state rather than the raw token.',
            'The Store can record privacy-preserving analytics events such as product views, checkout starts, verified purchase events and delivery downloads. The current event ledger stores a hash derived from request headers and server-side identifiers rather than retaining the raw forwarded address or user-agent value.',
          ]} />
        </InfoSection>
        <div className="grid gap-6 lg:grid-cols-2">
          <InfoSection eyebrow="2 · Payments" title="Razorpay handles the hosted payment form.">
            <p>The checkout client is designed to hand the payment form to Razorpay. The application receives the provider identifiers and payment status needed for server-side signature, amount, currency and capture verification. The application code does not ask customers to type card or bank credentials into a NexZen form.</p>
            <p>Razorpay Test Mode remains the safe Preview/Development verification path. Razorpay Live Mode is accepted only when the full Store gate, live key pair, Vercel Production environment and HTTPS site URL all validate on the server.</p>
          </InfoSection>
          <InfoSection eyebrow="3 · Delivery records" title="Access is tied to a product and entitlement.">
            <p>After verified access, the server reads buyer-only delivery records and can create a short-lived private Storage URL. Product access, entitlement, order and delivery records are kept server-side so that a public object link is not the access check.</p>
            <p>The current public website does not provide a customer file-upload feature. Admin-managed product assets are a separate operational workflow and should not be described as customer uploads.</p>
          </InfoSection>
        </div>
        <InfoSection eyebrow="4 · Service providers" title="Infrastructure used by the implementation.">
          <BulletList items={[
            'Vercel hosts the Next.js website and its server routes in the configured deployment environment.',
            'Supabase provides authentication, database access and Storage buckets for the Store implementation. The service-role credential is server-only.',
            'Razorpay is the configured payment-provider integration. Test Mode is used for Preview/Development verification; Live Mode is restricted to a validated Vercel Production deployment.',
            'Resend is the configured integration point for guest-claim email delivery when the required server settings are present. No email is promised when that path is not configured.',
          ]} />
          <p>Third-party providers process information under their own terms and privacy notices. The owner should complete provider-account and data-processing review before live commerce.</p>
        </InfoSection>
        <div className="grid gap-6 lg:grid-cols-2">
          <InfoSection eyebrow="5 · Retention and deletion" title="No automatic deletion promise is implemented.">
            <p>Order, payment, entitlement, claim, access-event and analytics records have operational and audit purposes. The current repository does not implement a general automatic deletion schedule for those records.</p>
            <p>Do not assume that an account or purchase record disappears automatically. The owner must approve retention periods, deletion handling and any legal/accounting retention requirements before publishing a final commitment.</p>
          </InfoSection>
          <InfoSection eyebrow="6 · Security" title="Controls are applied where implemented.">
            <BulletList items={[
              'Server-only credentials are kept out of browser components and public responses.',
              'Store prices, product status, payment verification and entitlement checks are performed server-side.',
              'Private delivery files use a private Storage bucket and short-lived signed download URLs.',
              'Row-level security and service-role boundaries are part of the prepared Store schema; deployment and provider configuration still require operational verification.',
            ]} />
          </InfoSection>
        </div>
        <InfoSection eyebrow="7 · Privacy requests" title="A verified request channel is still needed.">
          <p>For an account, purchase, delivery or privacy request, use <a className="text-neon-cyan underline underline-offset-4" href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`}>{OFFICIAL_SUPPORT_EMAIL}</a> or the contact guidance on the <a className="text-neon-cyan underline underline-offset-4" href="/contact">Contact page</a>. The merchant identity, jurisdiction and final privacy-request process still require owner and legal review.</p>
          <p>Requests should include enough information to locate the relevant record without sending passwords, payment credentials or claim tokens.</p>
        </InfoSection>
      </div>
      <div className="mt-6"><SecurityNote>This page describes code and schema that are present in the repository. It does not claim that every deployment, provider setting or legal retention process has been independently verified.</SecurityNote></div>
    </PublicPageShell>
  );
}
