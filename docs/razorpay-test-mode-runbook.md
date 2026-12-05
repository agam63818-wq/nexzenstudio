# Razorpay Standard Checkout — Test Mode runbook

This release is intentionally Test Mode only. The server rejects `RAZORPAY_MODE=live` before any Razorpay API request, and production checkout remains behind `STORE_ENABLED`.

## Authorized environment settings

Configure these through the authorized deployment environment settings. Never commit values or paste them into chat.

```text
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Razorpay Test Mode key ID>
RAZORPAY_KEY_SECRET=<paired Test Mode key secret>
RAZORPAY_WEBHOOK_SECRET=<webhook signing secret configured in Razorpay>
STORE_TEST_SUPABASE_PROJECT_REF=<dedicated Test Mode Supabase project ref>
STORE_PRODUCTION_SUPABASE_PROJECT_REF=<protected Production Supabase project ref>
STORE_TEST_BUYER_EMAILS=<comma-separated authorized Test Mode buyer emails>
```

The full Store gate also requires the runtime `NEXT_PUBLIC_SUPABASE_URL` to
resolve to `STORE_TEST_SUPABASE_PROJECT_REF`, that ref to differ from
`STORE_PRODUCTION_SUPABASE_PROJECT_REF`, and a non-empty Test Mode buyer
allowlist. `STORE_ENABLED=true` by itself can never activate checkout against
the protected Production project. This separate-project boundary is what keeps
Test Mode customers, orders, entitlements, access rows and private assets out
of the live commerce database; a shared production database is not an
acceptable staging target.

Keep these server-only:

- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY`

`RAZORPAY_KEY_ID` is not stored in the frontend bundle. The server returns the validated Test Mode key ID only as part of the server-created checkout-order response used by Standard Checkout.

Keep checkout disabled on the protected Production deployment:

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
```

For a dedicated Test Mode deployment only, an authorized operator may set
`STORE_ENABLED=true` after the separate Test Mode Supabase project, buyer
allowlist, Store schema, real approved test product and private delivery are
available. The deployment may use the public site origin only if its runtime
Supabase project is the separately configured Test Mode project; never point an
enabled Test Mode deployment at the protected Production project.

## Razorpay dashboard setup

1. Use the Razorpay **Test Mode** key pair matching the `rzp_test_` prefix.
2. Add the protected test deployment origin plus `/api/webhooks/razorpay` as the webhook URL.
3. Configure the same webhook secret as `RAZORPAY_WEBHOOK_SECRET`.
4. Enable at least:
   - `payment.captured`
   - `payment.failed`
   - `refund.created`
   - `refund.processed`
   - `refund.failed`
5. Do not configure live keys or live webhooks.

The webhook handler verifies the HMAC over the untouched request body before parsing JSON. Replayed payment events are handled by the provider event/payment identity constraints; replayed refund events are keyed by the Razorpay refund ID.

## Lifecycle evidence required before enabling the isolated Test Mode deployment

With a real authorized admin session and a real approved Test Mode product:

1. Confirm the product has a buyer-only delivery item linked to an existing metadata-matching object in `store-private` before attempting payment. Public preview rows and orphaned objects do not qualify.
2. Create a server-side order and record the local order ID and Razorpay provider order ID without exposing secrets.
3. Complete one successful Razorpay Test Mode payment.
4. Verify the browser callback reaches `/api/store/checkout/verify`, which resolves the original server-created provider order ID, verifies the signature, fetches the provider payment, checks captured status/amount/currency, and settles the local order.
5. Confirm exactly one payment row, a paid local order, and entitlements created only after verified capture.
6. Replay the same captured webhook and confirm it is acknowledged as a duplicate without a second entitlement grant.
7. Complete one failed Test Mode payment and confirm the local payment/order failure path records no entitlement. A checkout dismissal without a provider payment ID must remain no-access and be reconciled from provider state rather than being trusted as payment success.
8. Replay the failed webhook and confirm it is idempotent.
9. Trigger a Test Mode refund only if the approved staging test requires it, then verify the refund event lifecycle and entitlement state.
10. Confirm invalid webhook signatures are rejected and do not mutate data.
11. Confirm checkout, payment, order, entitlement, download, and refund routes return the disabled response again when `STORE_ENABLED=false`.

Do not run production SQL, alter the migration ledger, repair migration `0009`, create fake production products, or upload fixture content to Production as part of this verification.

## Read-only production inspection

On 2026-12-03, the authorized Supabase connector was used for metadata-only inspection of the `nexzenstudio` project. No SQL, schema, data, secrets, or migration history was changed.

- Supabase Auth, database, REST, and Storage reported healthy.
- The recorded migration ledger contains `0001` through `0008` and `0010`; it contains no `0009`. The existing Store tables, functions, constraints, indexes, and RLS policies are already present, so this release does not rerun Store SQL or manufacture a migration entry.
- The singleton Store settings row exists, but the read-only inspection found no persisted support email, canonical URL, refund policy or checkout note. Customer-facing code now falls back to the supplied `officialnexzenstudio@gmail.com` address, and the authenticated Store settings form is prefilled with that address plus the proposed 7-day conditional refund wording. Persist those values only through the existing Store settings action after merchant/account-holder and legal review.
- The read-only catalog inspection found the published `kaggle-free-tpu-setup-guide` at 6000 INR paise, but its only delivery row is a `public_preview` PDF with no object path. No buyer-only product-linked private object exists. Checkout now rechecks this condition and fails closed; no order, payment, refund or entitlement evidence was claimed from this product. The Store gate remains disabled.
- Supabase Auth currently reports `http://localhost:3000` as its site URL and only the existing `nexzenstudio.vercel.app` URL variants in the redirect allow-list. The final production origin must be explicitly verified and configured by the authorized owner before release.

These observations are configuration/schema evidence only; they are not Razorpay Test Mode payment evidence and do not authorize Live Mode.

## Razorpay flow audit

| Area | Source-level result |
|---|---|
| Price authority | Checkout re-reads published products, requires INR and positive integer paise, restricts this release to `kaggle-free-tpu-setup-guide` at exactly 6000 paise, validates coupons server-side, and creates the provider order from the server total. Client amounts are not trusted. |
| Order binding and callback | The verify route resolves the local order first, compares the browser provider-order ID with the server-stored ID, verifies the HMAC over the server ID and payment ID, fetches the provider payment, and checks captured status, amount and currency. |
| Webhooks | The handler reads the untouched raw body, verifies the Razorpay HMAC before JSON parsing or commerce mutation, pins Test Mode configuration, and acknowledges unrelated verified events without changing Store state. |
| Idempotency and duplicates | Checkout claims a hashed-identity/idempotency-key row before coupon redemption and binds it to the local order before provider creation. Payment events, provider payment IDs, entitlement grant keys and refund IDs are duplicate-protected. |
| Failed/cancelled attempts | A provider-confirmed `payment.failed` records a failed payment and leaves access absent. A browser modal dismissal has no provider payment ID and is intentionally not treated as success or as a trusted cancellation; it remains no-access and requires provider reconciliation. Local monotonic state guards reject capture after a cancelled/refunded order. |
| Entitlements and delivery | Settlement grants access only inside the server/database transaction after verified capture and an immutable order snapshot. Checkout now fails closed unless buyer-only delivery is valid and any file has matching metadata in the exact product-scoped `store-private` object path. Downloads require active access plus entitlement and return a 300-second signed URL. |
| Refunds | Admin refunds verify payment/order/amount against Razorpay. Signed refund webhooks handle created, processed and failed states idempotently; cumulative amounts are bounded, partial refunds retain access, and full verified refunds revoke purchase entitlements without removing independent grants. |
| Test labeling and isolation | Checkout visibly identifies `Razorpay Test Mode`; provider orders carry Test Mode notes; the server restricts the product to the ₹60 Kaggle guide and allows only an approved buyer email. The full Store gate requires a separate Test Mode Supabase project reference, so Test Mode rows cannot enter the protected Production database. |
| Errors and secrets | Provider secrets and service-role credentials remain server-only. Customer-facing routes return generic safe errors (with the official support address where payment reconciliation is relevant) and logs do not print credential values. |

This audit is source/contract evidence only. It does not substitute for an isolated Test Mode order, webhook delivery, replay, refund, private Storage upload or database fixture run.

## Current release gate status

This repository contains the provider-backed implementation and local security contracts, but the external payment lifecycle is **not claimed as passed**:

| Gate | Status | Evidence or blocker |
|---|---|---|
| Server-created order, Standard Checkout handoff, signature verification and captured settlement | PASS in source/contracts | `create-order`, `verify`, commerce settlement RPC and focused contract tests are present. |
| Raw-body webhook HMAC, duplicate events and refund state handling | PASS in source/contracts | `/api/webhooks/razorpay` and the payment/refund RPC contracts are covered locally. |
| Private paid delivery precondition | BLOCKED for the inspected Kaggle product | Checkout now requires buyer-only delivery plus a metadata-matching object in the exact `store-private/products/<product-id>/private/` prefix; the current row is public preview with no object path. |
| Authorized Razorpay Test Mode success/failure/replay/refund lifecycle | NOT RUN | This agent session has no authorized Test Mode environment settings and no reconciled staging schema/fixtures. |
| Production checkout | DISABLED | `STORE_ENABLED=false` remains the release default and catalog-only behavior is preserved. The full Store gate also rejects a runtime pointed at the protected Production Supabase project. |
| Test/live data isolation | BLOCKED until owner provisions the separate Test Mode project | The code fails closed unless `NEXT_PUBLIC_SUPABASE_URL`, `STORE_TEST_SUPABASE_PROJECT_REF` and `STORE_PRODUCTION_SUPABASE_PROJECT_REF` prove a different Test Mode project plus an authorized buyer allowlist. The connected project is the protected Production project, not an approved test target. |
| Live Mode configuration or payment activity | BLOCKED | Live mode is hard-rejected by `src/lib/store/razorpay.ts` in this release; no live keys, webhooks, charges or refunds are permitted. |

Actual Test Mode evidence must be captured in an isolated, protected environment using secure platform settings and test instruments. Never substitute source contracts or a successful build for provider/database evidence.
