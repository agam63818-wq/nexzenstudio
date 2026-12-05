# Public policy and payment-verification readiness

Prepared from the current NexZen Studio repository and the read-only Store settings check. This document is a review handoff, not a claim that Razorpay website verification, KYC or live payment activation is complete.

## Public routes added

- `/about` — studio purpose and digital-goods scope.
- `/contact` — order, delivery, billing and refund support guidance. It does not render a form because the project has no secure support-submission backend.
- `/terms` — website, digital-product, account, intellectual-property and service-change terms.
- `/privacy` — account, order, provider, delivery, analytics, retention and security practices based on the current code and Store schema.
- `/refund-policy` — transparent draft handling for duplicate payments, failed-but-debited payments, delivery failures and inaccessible/incorrect files. It is visibly marked as requiring owner approval.
- `/delivery-policy` — product formats, entitlement checks, private signed downloads, guest/account access and troubleshooting.

The public footer now links to Company, Legal and Explore sections. Only the verified Instagram profile already present in the repository is shown; unknown social profiles are not rendered as placeholder links.

## Verified implementation statements

- Public catalog queries select only `store_products.status = 'published'`.
- Draft and archived products are excluded from public product and sales-page queries.
- `STORE_ENABLED` remains unchanged and defaults to `false` in `.env.example`.
- The full commerce gate still protects checkout, payment, entitlements, buyer library and downloads.
- Razorpay server configuration accepts Test Mode only and rejects live-mode values before provider work.
- Razorpay secrets, Supabase service-role credentials, claim peppers and email-provider keys remain server-only.
- Private delivery requires both active product access and an active entitlement before the server creates a 300-second signed Storage URL.
- The current public Store does not provide a customer file-upload feature. Admin-managed product assets are a separate workflow.
- Metadata helpers now provide page-specific canonical URLs and Open Graph/Twitter metadata for the new public pages and the existing static public collections. The production-origin fallback is `https://nexzenstudio.vercel.app`, with `NEXT_PUBLIC_SITE_URL` remaining the deployment override.
- `robots.ts` disallows `/admin`, `/api`, `/auth`, `/checkout` and `/my-purchases`; draft product records are also excluded from public database queries and sitemap generation.

## Executed checks for this change

- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed; Next reported its existing informational edge-runtime static-generation warning.
- `node --test tests/*.mjs` — 53 passed, 5 skipped, 0 failed.
- `git diff --check` — passed.
- Local HTTP smoke checks returned `200` for all six policy routes, `/robots.txt`, `/sitemap.xml`, `/store`, `/checkout` and `/my-purchases`. The rendered policy pages exposed page-specific canonical and Open Graph tags; the disabled Store/product/checkout/library surfaces emitted noindex metadata and were excluded from the sitemap. This was an HTTP/render smoke check, not a browser screenshot or mobile-device verification.

## Owner-provided information still required

The current `store_settings` row was checked read-only. It contains `store_name = NexZen Studio`, but no support email, canonical URL or approved refund policy. Do not publish or infer the following:

- Legal merchant/business name.
- Verified customer-support email.
- Business address, if required by the applicable selling channel or payment review.
- Applicable law and jurisdiction.
- Owner-approved refund and cancellation conditions, exceptions and consumer-rights wording.
- Actual support response-time commitment.
- Data-retention and deletion commitments.
- Merchant identity and payment-account ownership.
- Razorpay website-verification/KYC outcome and the eligible account holder responsible for it.

The UI intentionally displays a clear pending-owner state instead of inventing these values. The owner or authorized adult must complete merchant/KYC, bank, legal and policy approvals in the relevant provider accounts.

## Razorpay readiness checklist

| Check | State | Evidence or next action |
|---|---|---|
| Website accessible without login | Repository/build verified; live HTTP check pending | Verify the production origin from an external browser/operator environment. |
| About page | Implemented | Route and build check required after review. |
| Contact page | Implemented | Support email remains owner-provided; no fake form is used. |
| Terms page | Implemented as owner-review draft | Add legal merchant identity and jurisdiction before relying on it. |
| Privacy page | Implemented from code/schema | Approve retention, deletion and privacy-request process. |
| Refund policy | Implemented as owner-review draft | Approve actual eligibility and process before checkout. |
| Delivery policy | Implemented from delivery route | Keep claims synchronized with any future delivery changes. |
| Product information | Server-authoritative | Confirm each published product's price, format, contents and limitations. |
| INR pricing | Implemented in Store schema/checkout validation | Do not activate checkout until product and payment records are reconciled. |
| Support contact verified | **Blocked** | `store_settings.support_email` is currently null. |
| HTTPS | Production URL is HTTPS | External browser verification still required. |
| Mobile layout | Responsive classes and 44px tap targets present | Visual browser/device check still required; no browser driver is installed in this workspace. |
| Razorpay Test Mode | Server-enforced | Use only approved Test Mode credentials in an isolated environment. |
| Razorpay Live Mode | Disabled | Do not change `RAZORPAY_MODE`, keys or `STORE_ENABLED` in this task. |
| Website verification / merchant KYC | **Not verified** | Must be completed by the eligible account holder in Razorpay. |

## Product-specific note

The latest read-only Supabase check on 2026-12-03 for `kaggle-free-tpu-setup-guide` reports:

- `status = published`, `price_paise = 6000`, `currency = INR`, `format_label = PDF guide` and `delivery_label = 1 private PDF`.
- The description covers Kaggle login/account verification, notebook creation, available TPU selection, live `free -h`, `lscpu`, `nproc`, Python CPU visibility and JAX/optional TensorFlow checks. It explicitly avoids promising 330 GB RAM, 96 CPU cores, fixed quotas, accelerator availability or performance.
- Its current delivery row is `access_mode = public_preview`, `item_type = file`, `mime_type = application/pdf`, `object_path = null`, with preview text present. That row is not proof of a buyer-only private PDF delivery object.

The public page must continue to show purchases and downloads as unavailable while the full Store gate is disabled. The published status and the `public_preview`/missing-object delivery state are an owner-approved catalog decision that must be reconciled before enabling checkout or representing the item as a completed private delivery. This task does not perform direct production database or Storage writes.
