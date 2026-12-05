# Razorpay Standard Checkout — Test Mode runbook

This release is intentionally Test Mode only. The server rejects `RAZORPAY_MODE=live` before any Razorpay API request, and production checkout remains behind `STORE_ENABLED`.

## Authorized environment settings

Configure these through the authorized deployment environment settings. Never commit values or paste them into chat.

```text
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Razorpay Test Mode key ID>
RAZORPAY_KEY_SECRET=<paired Test Mode key secret>
RAZORPAY_WEBHOOK_SECRET=<webhook signing secret configured in Razorpay>
```

Keep these server-only:

- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY`

`RAZORPAY_KEY_ID` is not stored in the frontend bundle. The server returns the validated Test Mode key ID only as part of the server-created checkout-order response used by Standard Checkout.

Keep checkout disabled in Production until the full lifecycle passes:

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
```

For an isolated, protected Test Mode staging/Preview environment only, an authorized operator may set `STORE_ENABLED=true` after the Store schema and a real approved test product are available. Do not enable this on the public Production deployment before verification.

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

## Lifecycle evidence required before enabling Production checkout

With a real authorized admin session and a real approved Test Mode product:

1. Create a server-side order and record the local order ID and Razorpay provider order ID without exposing secrets.
2. Complete one successful Razorpay Test Mode payment.
3. Verify the browser callback reaches `/api/store/checkout/verify`, which resolves the original server-created provider order ID, verifies the signature, fetches the provider payment, checks captured status/amount/currency, and settles the local order.
4. Confirm exactly one payment row, a paid local order, and entitlements created only after verified capture.
5. Replay the same captured webhook and confirm it is acknowledged as a duplicate without a second entitlement grant.
6. Complete one failed Test Mode payment and confirm the local payment/order failure path records no entitlement.
7. Replay the failed webhook and confirm it is idempotent.
8. Trigger a Test Mode refund only if the approved staging test requires it, then verify the refund event lifecycle and entitlement state.
9. Confirm invalid webhook signatures are rejected and do not mutate data.
10. Confirm checkout, payment, order, entitlement, download, and refund routes return the disabled response again when `STORE_ENABLED=false`.

Do not run production SQL, alter the migration ledger, repair migration `0009`, create fake production products, or upload fixture content to Production as part of this verification.

## Read-only production inspection

On 2026-12-03, the authorized Supabase connector was used for metadata-only inspection of the `nexzenstudio` project. No SQL, schema, data, secrets, or migration history was changed.

- Supabase Auth, database, REST, and Storage reported healthy.
- The recorded migration ledger contains `0001` through `0008` and `0010`; it contains no `0009`. The existing Store tables, functions, constraints, indexes, and RLS policies are already present, so this release does not rerun Store SQL or manufacture a migration entry.
- The singleton Store settings row exists, but support email, canonical URL, refund policy, and checkout note are not configured.
- The production Store currently has no products and no order, payment, refund, or entitlement rows. Therefore pricing, delivery content, and payment lifecycle readiness remain unverified and checkout stays disabled.
- Supabase Auth currently reports `http://localhost:3000` as its site URL and only the existing `nexzenstudio.vercel.app` URL variants in the redirect allow-list. The final production origin must be explicitly verified and configured by the authorized owner before release.

These observations are configuration/schema evidence only; they are not Razorpay Test Mode payment evidence and do not authorize Live Mode.

## Current release gate status

This repository contains the provider-backed implementation and local security contracts, but the external payment lifecycle is **not claimed as passed**:

| Gate | Status | Evidence or blocker |
|---|---|---|
| Server-created order, Standard Checkout handoff, signature verification and captured settlement | PASS in source/contracts | `create-order`, `verify`, commerce settlement RPC and focused contract tests are present. |
| Raw-body webhook HMAC, duplicate events and refund state handling | PASS in source/contracts | `/api/webhooks/razorpay` and the payment/refund RPC contracts are covered locally. |
| Authorized Razorpay Test Mode success/failure/replay/refund lifecycle | NOT RUN | This agent session has no authorized Test Mode environment settings and no reconciled staging schema/fixtures. |
| Production checkout | DISABLED | `STORE_ENABLED=false` remains the release default and catalog-only behavior is preserved. |
| Live Mode configuration or payment activity | BLOCKED | Live mode is hard-rejected by `src/lib/store/razorpay.ts` in this release; no live keys, webhooks, charges or refunds are permitted. |

Actual Test Mode evidence must be captured in an isolated, protected environment using secure platform settings and test instruments. Never substitute source contracts or a successful build for provider/database evidence.
