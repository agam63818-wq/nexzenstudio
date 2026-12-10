# Razorpay Live launch runbook

This runbook describes the controlled switch from the existing Razorpay Test
verification flow to server-authorized Razorpay Live checkout. It is a deployment
checklist, not a place to paste keys or webhook secrets.

Before using this checklist, read [`production-checkout-failure-audit.md`](./production-checkout-failure-audit.md).
That audit records the current Production pepper evidence, the un-applied
idempotency-clock migration and the customer-name investigation. It does not claim
that checkout is fixed or authorize a real payment.

## Before changing Production

- Confirm the intended Vercel project, Supabase project, Storage bucket and custom
  site URL. Do not assume that a Preview project or an unverified database is the
  Production target.
- Reconcile and review the repository migrations in order. Apply
  `supabase/migrations/0018_store_customer_checkout_fields.sql` and the forward-only
  `supabase/migrations/0019_fix_checkout_idempotency_clock.sql` separately in the
  verified target database; this repository change does not apply either migration
  automatically. Do not enable checkout while `0019` is pending.
- Confirm that every published product has a valid buyer-only delivery item in the
  private bucket. A published catalog entry without verified delivery is not
  purchasable.
- Confirm that the merchant has approved the public terms, privacy, refund and
  delivery wording and that the Razorpay account is allowed to accept the intended
  payments.
- Keep all key IDs, key secrets, webhook secrets, Supabase service-role values and
  signing secrets in Vercel's encrypted environment-variable UI or an approved
  secret manager. Never commit them, paste them into an issue, or print them in a
  build log.

## Vercel Production variables

Set these in the Vercel **Production** environment. `VERCEL_ENV=production` is a
Vercel deployment value and must be verified on the deployed function; do not use a
Preview deployment with a manually copied value as a substitute.

| Variable | Production value/policy |
| --- | --- |
| `STORE_ENABLED` | `true` only for the deliberate go-live switch |
| `STORE_CATALOG_ENABLED` | `true` if the public catalog should remain available when checkout is switched off |
| `RAZORPAY_MODE` | `live` |
| `RAZORPAY_KEY_ID` | The authorized Razorpay Live key ID beginning with `rzp_live_`; enter the real value only in Vercel |
| `RAZORPAY_KEY_SECRET` | The paired Live secret; server-only |
| `RAZORPAY_WEBHOOK_SECRET` | The secret generated for the Production Razorpay webhook; server-only |
| `NEXT_PUBLIC_SITE_URL` | The canonical HTTPS origin, for example `https://www.example.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | The verified Production Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The verified Production Supabase public key |
| `SUPABASE_SERVICE_ROLE_KEY` | The verified Production service-role key; server-only |
| `STORE_GUEST_CLAIM_PEPPER` | Existing approved server-only guest-claim pepper |
| `STORE_EMAIL_FROM` / `RESEND_API_KEY` | Approved sender and Resend server key if guest resend links are enabled |
| `STORE_PRIVATE_BUCKET` | The verified private delivery bucket name |

The server accepts Live checkout only when all of the following are true:

1. `STORE_ENABLED` is exactly `true`.
2. `RAZORPAY_MODE` is exactly `live`.
3. The key ID begins with `rzp_live_` and a secret is present.
4. `VERCEL_ENV` is exactly `production`.
5. `NEXT_PUBLIC_SITE_URL` parses as an absolute `https:` URL.

Any other `STORE_ENABLED` value is an immediate checkout kill switch. The public
catalog can remain browsable through `STORE_CATALOG_ENABLED=true`, but checkout,
webhooks, entitlements, library access and private downloads stay unavailable.

After saving the variables, redeploy Production. Do not rely on a stale function
instance or a local `.env` file to prove the gate passed.

## Preview and Development Test variables

Use a separate Preview/Development configuration to preserve the existing
payment-verification flow. This flow is deliberately not a customer purchase: it
creates no `store_orders`, payment, entitlement, access or download record.

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true              # catalog gate
STORE_PREVIEW_CATALOG_ENABLED=true      # Preview-only opt-in; staging Supabase only
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_CHECKOUT_SIGNING_SECRET=<32 or more random server-only characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<authorized Test key ID>
RAZORPAY_KEY_SECRET=<paired Test key secret>
NEXT_PUBLIC_SITE_URL=https://<Preview-host>
```

Use `rzp_test_` credentials only in Preview/Development. The Test checkout is
available only for the approved Test flow and remains separate from Live customer
checkout. Keep `STORE_TEST_CHECKOUT_ENABLED=false` unless a test run is actively
being performed. `STORE_PREVIEW_CATALOG_ENABLED=true` must be used only with a
separate staging Supabase URL/service-role key; it does not enable Live commerce.
A Preview deployment cannot pass the Live gate because Live requires
`VERCEL_ENV=production`.

### Preview persisted Test-commerce validation (not Live evidence)

For the requested one-product payment-to-delivery rehearsal, use a separate isolated
staging Supabase project and enable the existing persisted path only in Vercel Preview:

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_PREVIEW_CATALOG_ENABLED=true
STORE_TEST_COMMERCE_ENABLED=true
STORE_PRIVATE_BUCKET=store-private
STORE_GUEST_CLAIM_PEPPER=<at least 32 random staging-only characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<authorized Test key ID>
RAZORPAY_KEY_SECRET=<paired Test secret>
RAZORPAY_WEBHOOK_SECRET=<staging-only Test webhook secret>
NEXT_PUBLIC_SITE_URL=https://<Preview-host>
```

The gate is fail-closed to `VERCEL_ENV=preview`, exact `STORE_ENABLED=false`, the
staging catalog/private bucket and valid Test configuration. Seed only the published
Kaggle guide at 6000 paise with a verified buyer-only PDF or HTTPS delivery link.
Exercise successful verification, duplicate verify/webhook replay, failed/cancelled
payment, authorized and cross-buyer delivery, later library access, and refund/
revocation. These are Test/staging results, not Live payment evidence. Do not use
Production Supabase, Live credentials or a real payment for this rehearsal.

## Razorpay Live webhook setup

1. In the Razorpay Dashboard, switch to the authorized Live account/mode.
2. Add the deployed Production endpoint:
   `https://<canonical-site>/api/webhooks/razorpay`.
3. Generate a webhook secret and save that value as
   `RAZORPAY_WEBHOOK_SECRET` in Vercel Production only. Do not put it in this
   document or in source control.
4. Subscribe to the commerce events used by the server: `payment.captured`,
   `payment.failed`, `refund.created`, `refund.processed` and `refund.failed`.
5. Redeploy after the variable is available, then send a provider test event or
   use the first controlled payment. Confirm the provider reports a successful
   HTTP response without exposing the raw body or signature in logs.

The webhook handler reads the raw request body before HMAC verification, applies the
same Live key/mode/Production/HTTPS validation as checkout, and passes only verified
provider data into the existing idempotent settlement/refund functions. Do not
replace raw-body verification with parsed JSON, do not move the secret to a client
variable, and do not bypass the `STORE_ENABLED` gate.

## First-live-test steps

Perform this in a short, monitored window with the owner available to stop the
store. Record provider IDs and local order IDs in the approved private operations
system, not in this repository or chat.

1. Verify the deployed Production origin, `VERCEL_ENV`, `STORE_ENABLED`, mode and
   HTTPS site URL through a safe health/configuration check that reports only
   booleans and non-sensitive status.
2. Open one published product whose server price and private delivery item have
   been reviewed. Start checkout with a real customer name, a reachable email and
   a valid 10-digit Indian mobile number.
3. Confirm Razorpay opens in Live mode and the amount shown is the server-created
   amount. Never trust a browser-edited amount or product title as evidence.
4. Complete one low-value authorized live payment. On return, verify that the
   signature, provider order, captured status, amount and currency are accepted.
5. Confirm the payment lands on the success page immediately and that the private
   download button works. The download route must still re-check active access and
   entitlement and issue only a short-lived signed URL.
6. Confirm the local order stores the submitted `customer_name` and
   `customer_phone`, while the admin order view shows the name, email and phone.
7. Confirm the guest resend-link flow can send a fresh one-time library link and
   that the link requires an explicit POST/click. Do not use a scanner prefetch as
   proof of a claim.
8. Deliver the same webhook event again and confirm it is an idempotent no-op. Check
   that a mismatched amount, invalid signature, wrong mode/key pair or non-HTTPS
   site URL cannot settle an order.
9. If the merchant's approved process includes a refund check, issue only the
   authorized refund and verify the refund webhook transitions access according to
   the existing entitlement/refund rules.
10. If any check is unexpected, set `STORE_ENABLED=false` (or remove the exact
    `true` value), redeploy, and confirm catalog-only behavior before investigating.

A successful first payment is not permission to publish more products, upload new
files, alter Supabase or change Storage policy without separately verifying the
correct deployed environment and schema.
