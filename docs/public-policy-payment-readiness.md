# Public policy and payment-verification readiness

Prepared from the NexZen Studio repository and the read-only Store/catalog/Storage
checks performed during the Digital Store transformation. This is a review handoff,
not a claim that Razorpay website verification, KYC, mailbox ownership or live
payment activation is complete.

## Public storefront behavior

- Customer navigation is exactly `Home`, `Store`, `About`, `Contact`.
- The homepage and `/store` read only published `store_products` rows. Mock catalog
  products are not used by the public storefront, product pages, checkout handoff
  or sitemap.
- Product pages use the published title, description, included feature labels,
  format, INR price, recorded delivery label, cover object and public-preview rows.
  Missing feature or preview rows are shown as missing rather than invented.
- The current inspected catalog contains one published product:
  `kaggle-free-tpu-setup-guide`, priced at `6000` paise / `₹60` / `INR`.
- The public store is catalog-only while the full `STORE_ENABLED` commerce gate is
  false. The approved Razorpay Test CTA remains isolated to the configured Kaggle
  product and is clearly described as payment/signature verification only. It does
  not create a customer order, entitlement, library access, download or other
  commerce record.
- Unrelated customer-facing CMS route families (`/prompts`, `/images`, `/videos`,
  `/games`, `/apks`, `/tools`, `/resources`, `/blog`, `/gallery`, `/search`) are
  retained in source/database for Admin or recovery purposes but now return 404 and
  are not linked or emitted in the sitemap. `/rss.xml` returns 410 with noindex.
- Admin routes and Admin-only CMS/store operations remain in place. No Supabase
  records, Storage objects, migrations or schemas were changed by this work.

## Policy and owner-review status

- `/about`, `/contact`, `/terms`, `/privacy`, `/refund-policy` and
  `/delivery-policy` have page-specific metadata and explain the current
  implementation without claiming an unverified registered-business identity,
  GST status, address, phone number, mailbox, certification, review, rating,
  customer count, award, discount or guarantee.
- `/contact` shows a support mailbox only if a valid value is explicitly present in
  `store_settings.support_email`. The inspected row is null, so the public page
  shows the owner checklist instead of a fallback mailbox.
- The refund wording is a proposed, conditional 7-calendar-day review framework
  marked pending merchant/account-holder and legal review. It is not a live refund
  commitment.
- The owner must still provide and approve: legal merchant/owner identity,
  support mailbox and monitoring responsibility, business/correspondence address,
  phone or other support channel if offered, GST position, canonical domain,
  applicable law/jurisdiction, final refund and delivery terms, and privacy
  retention/deletion handling.

## Technical SEO and structured data

- Root metadata now positions NexZen Studio as a digital-products storefront.
- Public pages use unique title/description/canonical values plus Open Graph and
  Twitter metadata. Product pages prefer the published cover asset for social
  previews and image alt text.
- The sitemap contains only Home, Store, About, Contact, legal pages, published
  product URLs and published Store collection URLs. It does not query or emit
  legacy CMS entries or mock products.
- Robots disallows Admin, API, Auth, checkout, library and search surfaces. Legacy
  public pages return 404 so crawlers can observe their retirement instead of being
  blocked from it.
- JSON-LD is limited to truthful Organization and WebSite graph data in the root
  layout, BreadcrumbList on product pages, and Product/Offer on published product
  pages. Offers are marked `OutOfStock` while commerce is disabled. No Review or
  AggregateRating schema is emitted.

## Verified implementation statements

- Public catalog queries select only `store_products.status = 'published'` and
  `currency = 'INR'`.
- Draft and archived products are excluded from public product and collection
  queries.
- `STORE_ENABLED` remains false by default and `isStoreEnabled()` still requires
  live-mode conditions that this Test-only release rejects.
- Razorpay server configuration accepts Test Mode only and rejects live-mode values
  before provider work.
- Razorpay secrets, Supabase service-role credentials, claim peppers and email
  provider keys remain server-only.
- Private delivery requires active product access and an active entitlement before
  the server creates a short-lived signed Storage URL.
- Checkout continues to validate server-side price, signature, provider order and
  payment state. Guest checkout remains the approved Test boundary; no buyer login,
  confirmed-email or buyer allowlist was added to it.

## Read-only catalog and Storage findings

The inspected `kaggle-free-tpu-setup-guide` row reports:

- `status = published`, `price_paise = 6000`, `currency = INR`.
- Delivery row title `Kaggle Free TPU Setup Guide PDF`, `item_type = file`,
  `access_mode = public_preview`, `object_path = null`, `mime_type = application/pdf`,
  and `size_bytes = 6422891`.
- The matching public cover exists in `store-public` under the product-scoped
  public prefix.
- No buyer-only delivery item or matching product-scoped private PDF was found.
  The unrelated private root object was intentionally not adopted.
- The description covers Kaggle login/account verification, notebook creation,
  available TPU selection, live `free -h`, `lscpu`, `nproc`, Python CPU visibility
  and JAX/optional TensorFlow checks. It avoids promising fixed RAM, CPU cores,
  quotas, accelerator availability or performance.

The public page therefore does not present a live purchase or download. Before any
future live commerce approval, the authorized Admin workflow must create and verify
a buyer-only delivery item and matching managed private object; this task does not
perform that write.
