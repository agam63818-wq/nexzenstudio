import { PublicPageShell, BulletList, InfoSection, OwnerReviewNotice, PolicyLinkRow, SecurityNote } from '@/components/public/public-page';
import { publicPageMetadata } from '@/lib/public-metadata';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

// TODO(owner): confirm business/legal name, jurisdiction and final policy terms before relying on this page for live payments.
export const metadata = publicPageMetadata({
  title: 'Terms & Conditions',
  description: 'Website, Digital Store, digital-product access and customer-use terms for NexZen Studio.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <PublicPageShell
      badge="Legal information"
      title="Terms & Conditions"
      gradientTitle="Terms"
      description="Plain-language terms for using the website and any future NexZen Studio digital-product purchase flow."
    >
      <OwnerReviewNotice />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <InfoSection eyebrow="1 · Website use" title="Use the site responsibly.">
          <p>By using this website, you agree to use its pages, public resources and Store interfaces lawfully and without attempting to disrupt, probe or bypass access controls.</p>
          <p>Some areas are public browsing surfaces. Administration areas, buyer libraries, signed delivery links and payment endpoints are protected areas and are not intended for unauthorised access.</p>
        </InfoSection>
        <InfoSection eyebrow="2 · Digital products" title="Read the product record before relying on it.">
          <p>Digital products are supplied as described on their current product page. The page should identify the title, scope, format, price, currency and delivery method. A product may be a PDF, another file type, structured content or a protected link.</p>
          <p>Guides and resources are informational. They do not promise a particular result, quota, hardware allocation, availability or outcome from a third-party platform.</p>
        </InfoSection>
        <InfoSection eyebrow="3 · Pricing and payment" title="Prices are server-authoritative.">
          <p>Prices are displayed in the currency recorded by the Store product, currently INR for the configured catalog. The server re-reads the published product price before creating a provider order.</p>
          <p>The current release keeps Razorpay in Test Mode and keeps the full Store gate disabled by default. A public catalog or product page must not be read as proof that checkout is active.</p>
        </InfoSection>
        <InfoSection eyebrow="4 · Delivery and accounts" title="Access follows verified entitlement.">
          <p>When commerce is enabled, a completed and verified payment can create buyer access. Account buyers use confirmed authentication; guest buyers use the project’s one-time email-claim flow where that flow is configured.</p>
          <p>Buyer-only files are not public links. The server checks access and creates short-lived download URLs. If checkout or delivery is disabled, no purchase or download should be promised.</p>
        </InfoSection>
        <InfoSection eyebrow="5 · Your responsibilities" title="Keep your account and access details safe.">
          <BulletList items={[
            'Provide accurate information needed for account, receipt and access handling.',
            'Keep passwords, email access, claim links and payment-provider credentials private.',
            'Do not share buyer-only download links or redistribute digital products.',
            'Do not reverse engineer, scrape, overload or bypass the website, Store, payment or delivery controls.',
          ]} />
        </InfoSection>
        <InfoSection eyebrow="6 · Intellectual property" title="Use digital goods only as permitted.">
          <p>Website copy, brand elements, code, product files and other materials belong to NexZen Studio or their respective rights holders unless a product page says otherwise.</p>
          <p>A purchase, when available, is intended to provide personal access to the purchased digital product. It does not transfer ownership of the underlying copyright, trademark or source material and does not permit resale or public redistribution.</p>
        </InfoSection>
        <InfoSection eyebrow="7 · Availability and changes" title="Digital services can change.">
          <p>Pages, product availability, third-party platforms, quotas, payment-provider services and delivery infrastructure may change or be temporarily unavailable. Product records and operational gates are used to avoid presenting unpublished or disabled commerce as available.</p>
          <p>We may correct descriptions, update resources, archive products or change the Store architecture. Changes should not be used to remove rights that cannot lawfully be excluded.</p>
        </InfoSection>
        <InfoSection eyebrow="8 · Support and disputes" title="Owner details are still required.">
          <p>Support should be contacted at <a className="text-neon-cyan underline underline-offset-4" href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`}>{OFFICIAL_SUPPORT_EMAIL}</a> or through the guidance on the <a className="text-neon-cyan underline underline-offset-4" href="/contact">Contact page</a>. The address was supplied for this release; mailbox ownership and any response-time commitment still require confirmation.</p>
          <p>The legal merchant name, business address, applicable law and jurisdiction have not been provided. No jurisdiction is stated here until the owner supplies and approves those details.</p>
        </InfoSection>
      </div>
      <div className="mt-6"><SecurityNote>These terms are written from the current implementation and are not a substitute for legal advice. The owner should obtain appropriate legal review before enabling live commerce.</SecurityNote></div>
      <section className="mt-6 grid gap-3 md:grid-cols-3">
        <PolicyLinkRow href="/privacy" label="Privacy Policy" description="Data and infrastructure practices" />
        <PolicyLinkRow href="/refund-policy" label="Refund Policy" description="Digital-product requests and approval status" />
        <PolicyLinkRow href="/delivery-policy" label="Delivery Policy" description="Formats, access and troubleshooting" />
      </section>
    </PublicPageShell>
  );
}
