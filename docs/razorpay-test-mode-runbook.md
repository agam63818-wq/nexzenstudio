# Razorpay Test Mode — guest payment-only runbook

> This is the isolated provider-only Test-flow runbook. The repository also contains
> a separately gated Live customer-commerce path and a distinct Preview-only persisted
> Test-commerce gate for isolated staging payment-to-delivery verification. This
> document does not authorize a Live switch or a persisted Test run.

This release adds one deliberately narrow flow on the existing public site,
`https://nexzenstudio.vercel.app`:

- product: `kaggle-free-tpu-setup-guide`
- server-validated amount: `6000` paise / `₹60`
- provider: Razorpay Standard Checkout in Test Mode only
- result: payment/signature verification evidence, not product delivery
- buyer boundary: anonymous guest checkout; NexZen Studio Auth is not required

The public catalog remains a normal catalog. Real customer checkout stays off with
`STORE_ENABLED=false`. The Test flow uses the same existing Supabase project for the
published catalog and server-side rate-limit counters. No second Supabase project,
customer registration, customer login, email confirmation, buyer allowlist, Store
order, entitlement, download, refund, delivery record, or private delivery path is
required.

## Production environment names

Set these in the Vercel **Production** environment. Use values from the authorized
Razorpay Test Mode account, but never commit or paste secret values into chat.

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_CHECKOUT_SIGNING_SECRET=<at least 32 random server-only characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Test Mode key ID>
RAZORPAY_KEY_SECRET=<paired Test Mode key secret>
```

`STORE_TEST_CHECKOUT_SIGNING_SECRET`, `RAZORPAY_KEY_SECRET`, and
`SUPABASE_SERVICE_ROLE_KEY` are server-only. The server returns the validated
`RAZORPAY_KEY_ID` to Razorpay Checkout; it never returns a secret. The isolated Test routes reject `RAZORPAY_MODE=live` before any provider request;
the server rejects `RAZORPAY_MODE=live` in this Test path, along with any other
non-Test mode or key ID that does not begin with `rzp_test_`.

`STORE_TEST_CHECKOUT_ENABLED` defaults to `false` in `.env.example`. Keep
`STORE_ENABLED=false`: it is the gate for the existing Production commerce routes.
`STORE_CATALOG_ENABLED=true` is needed for the public Production catalog and the
approved product page. No customer Auth setting, customer allowlist, or customer
email confirmation is part of this Test checkout.

The existing `STORE_GUEST_CLAIM_PEPPER` remains an unrelated server-only setting for
future/other guest-library claim functionality. It is not used to authorize this
payment-only Test flow.

## Rate-limit database dependency

The Test routes use the existing HMAC-keyed `store_guest_claim_rate_limits` table
and the service-role-only `store_consume_guest_claim_rate_limit(text, integer,
integer)` RPC. Migration `0017_fix_guest_claim_rate_limit_clock.sql` repairs the
function without changing its table, signature, limits, or permissions. The original
function used `current_time` as a PL/pgSQL variable name; PostgreSQL resolved that
token as its built-in `time with time zone` value when inserting into the
`timestamptz` columns. The corrected function uses `v_now timestamptz`. This repair
covers the rate-limit function only; the separate checkout idempotency function is
repaired by the forward-only `0019_fix_checkout_idempotency_clock.sql` migration.

A read-only Supabase check in the Production checkout audit reported a migration
named `fix_guest_claim_rate_limit_clock` and a live rate-limit function using
`v_now`; this investigation did not apply a migration or run an RPC transaction.
Reconcile the remote migration ledger and function definition before treating that
repair as deployment evidence. The separate checkout idempotency repair is
`0019_fix_checkout_idempotency_clock.sql` and remains unapplied here.

## Guest authorization boundary

Every Test request performs all of the following on the server:

1. checks that the Test flag, Test mode, signing secret, and `rzp_test_` key pair
   are configured;
2. applies an atomic server-side rate limit using an HMAC-derived client key;
3. reads the published approved product from the existing catalog and requires
   exactly INR `6000` paise when creating an order; and
4. binds the provider order to the approved slug, amount, receipt, flow version,
   and a server-only signing secret.

No request reads or requires a customer Auth session. The browser cannot choose the
amount, currency, product for the server order, provider credentials, or signature
secret. The rate limiter stores only a keyed counter in the existing rate-limit
support table; it does not persist a Test transaction or create a Production order,
payment, entitlement, download, or customer record.

## Browser flow

1. Open `/p/kaggle-free-tpu-setup-guide` while logged out and select
   **Open Test checkout**.
2. The browser calls `/api/store/test-payment/create-order`; it does not choose the
   amount and does not call Razorpay directly to create an order.
3. The server checks the published catalog price and creates a Razorpay Test order
   for `6000` INR paise. It returns only the provider order ID, amount, currency,
   Test key ID, and display metadata.
4. Razorpay Checkout opens with a visible **Razorpay Test Mode** label.
5. On a callback, the browser sends the provider order ID, payment ID, and
   signature to `/api/store/test-payment/verify`.
6. The server recomputes the HMAC with `RAZORPAY_KEY_SECRET`, fetches the provider
   order and payment, and requires matching order ID, captured status, amount, and
   INR currency before reporting success.
7. The UI reports success, failure, or cancellation. A success callback by itself
   is never treated as payment success.

There is intentionally no delivery step after verification. Success says only that
the Razorpay Test payment was verified. It does not grant library access or enable a
PDF download.

## Webhook architecture

The payment-only Test flow does **not** depend on a Razorpay webhook. It verifies the
browser callback by recomputing the payment signature, then fetches the provider
order and payment server-side. No webhook event is allowed to grant access in this
flow.

The existing full-commerce webhook route is:

```text
https://nexzenstudio.vercel.app/api/webhooks/razorpay
```

It reads the raw request body, validates `x-razorpay-signature` with the
server-only `RAZORPAY_WEBHOOK_SECRET`, derives an event ID from
`x-razorpay-event-id` or the body hash, and delegates duplicate protection to the
Production commerce RPCs. It handles these events:

```text
payment.failed
payment.captured
refund.created
refund.processed
refund.failed
```

That route remains disabled when the full Store gate is off, except for the explicit
Preview-only `STORE_TEST_COMMERCE_ENABLED=true` staging gate. In Production it accepts
only validated Live Mode configuration; in the isolated persisted Preview run it can
accept signed Test events and delegates to the same idempotent settlement/refund
functions. It is not part of this provider-only payment flow. Do not configure a Test
webhook for this runbook unless the persisted staging run is separately authorized;
provider-only callbacks do not create access.

## Failed and cancelled attempts

- Razorpay's `payment.failed` callback is sent to the server-only failed-payment
  inspection route when provider identifiers are available. The server checks the
  provider order, failed status, amount, and currency; the UI reports failure and
  no access is granted.
- Closing the Checkout modal calls the cancellation inspection route for the
  server-created provider order. The server rejects a cancellation claim for an
  order Razorpay reports as paid. No success is recorded.
- These endpoints do not write Production commerce rows. The implementation
  intentionally returns `persisted: false`; the provider-side Test order and the
  server verification response are the only payment evidence. If durable audit
  history is later required, it must be a separately reviewed Test-only design and
  must never reuse Production order or entitlement tables.

## Required evidence matrix

Run this with real Test credentials from a logged-out browser. Do not mark a row
complete from source inspection alone.

| Evidence | Status in this checkout | Expected observation |
|---|---|---|
| Logged-out product page | Not run here | Approved product shows **Open Test checkout**, not an Auth prompt. |
| Test checkout opens | Not run here | Razorpay modal opens with the Test key and server-created order for ₹60. |
| Server order creation | Not run here | Razorpay order amount is 6000 INR paise; no Supabase commerce row is written. |
| Simulated Test success | Not run here | Razorpay returns a payment ID and signature. |
| Server verification | Not run here | Signature, provider order, captured status, amount, and currency all pass. |
| Failed Test payment | Not run here | Failed provider payment is reported; no entitlement or download exists. |
| Cancelled checkout | Not run here | Dismissal is reported as cancelled; no success is recorded. |
| No real-money payment | Not run here | Only `rzp_test_` credentials are used; no Live charge or refund is created. |

No Test credentials, browser payment session, simulated payment, or deployed
lifecycle evidence was available during this implementation pass. The source and
static contract checks therefore must not be described as payment evidence.

## Local checks

```bash
npm run lint
npx tsc --noEmit
node --test tests/*.mjs
git diff --check
npm run build
```

These checks validate source contracts and compilation only. They do not call
Razorpay, Supabase Auth, or the deployed public site.
