# Public policy and payment-verification readiness

Prepared from the NexZen Studio repository and the read-only Store/catalog/Storage checks performed on 2026-12-03. The guarded Live implementation is now in source; use [`LIVE_LAUNCH.md`](./LIVE_LAUNCH.md) for the deployment checklist. This document remains a review handoff, not a claim that Razorpay website verification, KYC, migration application, credential configuration or live payment activation is complete.

## Public routes added

- `/about` — studio purpose and digital-goods scope.
- `/contact` — order, delivery, billing and refund support guidance. It does not render a form because the project has no secure support-submission backend.
- `/terms` — website, digital-product, account, intellectual-property and service-change terms.
- `/privacy` — account, order, provider, delivery, analytics, retention and security practices based on the current code and Store schema.
- `/refund-policy` — a proposed 7-day conditional policy for duplicate payments, failed-but-debited payments, delivery failures and inaccessible/incorrect files. It is visibly marked as pending merchant/account-holder and legal review.
- `/delivery-policy` — product formats, entitlement checks, private signed downloads, guest/account access and troubleshooting.

The public footer links to Shop, Company and Legal sections. No social-media profiles are shown in the public footer.

## Verified implementation statements

- Public catalog queries select only `store_products.status = 'published'`.
- Draft and archived products are excluded from public product and sales-page queries.
- `STORE_ENABLED` remains unchanged and defaults to `false` in `.env.example`.
- The full commerce gate still protects checkout, payment, entitlements, buyer library and downloads.
- Razorpay server configuration keeps Test Mode isolated to the payment-verification routes and accepts Live customer commerce only through the Production/HTTPS/key-prefix gates described in `docs/LIVE_LAUNCH.md`.
- Razorpay secrets, Supabase service-role credentials, claim peppers and email-provider keys remain server-only.
- Private delivery requires both active product access and an active entitlement before the server creates a 300-second signed Storage URL.
- The current public Store does not provide a customer file-upload feature. Admin-managed product assets are a separate workflow.
- Customer-facing support surfaces use `officialnexzenstudio@gmail.com` as the supplied default. A null/invalid `store_settings.support_email` falls back to that address; an authorized admin can persist it through the existing Store settings action without exposing provider secrets.
- The Store settings form is prefilled with the same support address and the proposed 7-day conditional refund copy. Saving remains an authenticated Store-admin operation; no direct production database write is performed by this change.
- Checkout now rechecks buyer-only delivery records and verifies product-scoped objects in the exact non-public `store-private` bucket before a provider order can be created. Public preview rows are not used as paid delivery and orphaned Storage objects are not adopted.
- Metadata helpers now provide page-specific canonical URLs and Open Graph/Twitter metadata for the new public pages and the existing static public collections. The production-origin fallback is `https://nexzenstudio.vercel.app`, with `NEXT_PUBLIC_SITE_URL` remaining the deployment override.
- `robots.ts` disallows `/admin`, `/api`, `/auth`, `/checkout` and `/my-purchases`; draft product records are also excluded from public database queries and sitemap generation.

## Executed checks for this change

- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed; Next reported its existing informational edge-runtime static-generation warning.
- `node --test tests/*.mjs` — 82 passed, 5 skipped, 0 failed.
- `git diff --check` — passed.
- Local HTTP smoke checks against the existing local server returned the expected responses for `/contact`, `/refund-policy`, `/terms`, `/privacy` and `/store`; the public support address appeared on the policy/support surfaces. The disabled checkout API returned HTTP 503 with the Store-disabled response. This was an HTTP/render smoke check, not a browser screenshot or mobile-device verification.
- No isolated Razorpay Test Mode transaction, refund, staging database fixture, private Storage upload or production payment was run.

## Owner-provided information still required

The current `store_settings` row was checked read-only. It contains `store_name = NexZen Studio`, while `support_email`, `canonical_url` and `refund_policy` were not populated in the inspected row. The public fallback and authenticated Store settings form now use the supplied support address and proposed policy without claiming that the mailbox, merchant account or legal terms have been independently verified.

The following still require the authorized merchant/account holder and appropriate legal review:

- Legal merchant/business name.
- Mailbox ownership and support response-time commitment for `officialnexzenstudio@gmail.com`.
- Business address, if required by the applicable selling channel or payment review.
- Applicable law and jurisdiction.
- Approval of the proposed 7-day refund eligibility conditions, exceptions and consumer-rights wording.
- Data-retention and deletion commitments.
- Merchant identity and payment-account ownership.
- Razorpay website-verification/KYC outcome and the eligible account holder responsible for it.

No direct production database or Storage write was performed. If the authorized admin wants the values persisted in `store_settings`, use the existing authenticated Store settings form/action after review.

## Proposed refund wording

The public draft currently uses this substance and is explicitly not final:

> A customer may request a refund within 7 calendar days of the purchase date by emailing `officialnexzenstudio@gmail.com`. The request should include the order ID, purchase email, product title, purchase date and amount, and a short description of the issue; customers should not send card numbers, passwords, one-time codes or Razorpay secrets.
>
> The potentially reviewable cases are a duplicate payment; a payment debit where checkout failed or no verified access was created; a verified purchase with missing, inaccessible or materially failed delivery; or a delivered file that is materially different from the published description or cannot be opened after reasonable troubleshooting.
>
> Each request is reviewed against the order, payment, entitlement and delivery records. This is a conditional review process, not an automatic promise that every request will be approved. If approved, the refund is initiated through Razorpay to the original payment method where possible; provider and bank processing times apply. A full verified refund may revoke the related entitlement and buyer-only access. Applicable consumer rights remain in force.
>
> **Pending merchant/account-holder and legal review:** the authorized merchant/account holder must approve the eligibility conditions, exceptions, merchant identity and jurisdiction, and obtain legal review before relying on this wording for live checkout.

## Razorpay readiness checklist

| Check | State | Evidence or next action |
|---|---|---|
| Website accessible without login | Repository/build verified; live HTTP check pending | Verify the production origin from an external browser/operator environment. |
| About page | Implemented | Route and build check required after review. |
| Contact page | Implemented | Uses `officialnexzenstudio@gmail.com` through the public settings fallback; no fake form is used. |
| Terms page | Implemented as owner-review draft | Add legal merchant identity and jurisdiction before relying on it. |
| Privacy page | Implemented from code/schema | Approve retention, deletion and privacy-request process. |
| Refund policy | Implemented as proposed 7-day conditional draft | Merchant/account-holder and legal approval of eligibility and process remains required. |
| Delivery policy | Implemented from delivery route | Keep claims synchronized with any future delivery changes. |
| Product information | Server-authoritative | Confirm each published product's price, format, contents and limitations. |
| INR pricing | Implemented in Store schema/checkout validation | Do not activate checkout until product and payment records are reconciled. |
| Support contact configured | **Pending external verification** | Public surfaces use `officialnexzenstudio@gmail.com`; the inspected settings row was null and can be persisted only through the authorized Store settings action. |
| HTTPS | Production URL is HTTPS | External browser verification still required. |
| Mobile layout | Responsive classes and 44px tap targets present | Visual browser/device check still required; no browser driver is installed in this workspace. |
| Razorpay Test Mode | Server-enforced | Use only approved Test Mode credentials in an isolated environment. |
| Razorpay Live Mode | Guarded in source; not activated here | Requires the separate Production credential/configuration, migration, webhook, delivery and first-live-test steps in `docs/LIVE_LAUNCH.md`. No credentials or live payment were used in this change. |
| Website verification / merchant KYC | **Not verified** | Must be completed by the eligible account holder in Razorpay. |

## Product-specific note

The latest read-only Supabase check on 2026-12-03 for the approved product reports:

- ID `2b0b81db-45d3-458b-ade8-7cd2258edb02`.
- Slug `kaggle-free-tpu-setup-guide`.
- Title `Kaggle Free TPU Setup Guide`.
- `status = draft`, `published_at = null`, `price_paise = 6000`, `currency = INR`.
- The existing description was read and matches the approved NexZen guide scope; it must be preserved through the admin form rather than rewritten from memory.
- Approved source: Google Drive file `full_guide_master.pdf`, file ID `1R_-rC-WnwPQkCYUkhxOvjXsdjke-yC7T`, 6,422,891 bytes, modified 2026-11-19. The alternate Drive PDFs were not adopted as replacements.
- Delivery row: title `Kaggle Free TPU Setup Guide PDF`, `item_type = file`, `access_mode = public_preview`, `object_path = null`, `mime_type = application/pdf`, `size_bytes = 6422891`, with text content present. This is not buyer delivery and is not a verified private object.
- The product’s matching Storage inventory contains only its public cover object under `store-public/products/2b0b81db-45d3-458b-ade8-7cd2258edb02/public/...`; no product-scoped `store-private` object was found.
- No buyer-only delivery item or product-linked private PDF was found. An unrelated private root object was intentionally not adopted.

The public page must continue to show purchases and downloads as unavailable while the full Store gate is disabled. In addition, checkout now fails closed for a product without a valid buyer-only delivery and an existing, metadata-matching object in the exact private product prefix. The Kaggle row must be corrected through the authenticated admin/upload workflow before it can be treated as paid delivery: create a buyer-only file item, upload through the signed `store-private` workflow under `store-private/products/2b0b81db-45d3-458b-ade8-7cd2258edb02/private/<generated-file>`, verify the object metadata, and link that exact managed path. Do not adopt the orphaned object or expose the PDF through a public URL. This task does not perform direct production database or Storage writes.
