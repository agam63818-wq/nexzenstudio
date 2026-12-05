# Razorpay Test Mode — payment-only runbook

This release adds one deliberately narrow flow on the existing public site,
`https://nexzenstudio.vercel.app`:

- product: `kaggle-free-tpu-setup-guide`
- server-validated amount: `6000` paise / `₹60`
- provider: Razorpay Standard Checkout in Test Mode only
- result: payment/signature verification evidence, not product delivery

The public catalog remains a normal catalog. Real customer checkout stays off with
`STORE_ENABLED=false`. The Test flow uses the same existing Supabase project for the
Production Auth session and published catalog lookup. No second Supabase project,
separate Auth system, migration, audit table, Store order, entitlement, download,
refund, or private delivery path is required.

## Environment names

Set these in the authorized deployment environment. Use values from the appropriate
Razorpay Test Mode account, but never commit or paste secret values into chat.

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_BUYER_EMAILS=<comma-separated confirmed Auth email allowlist>
STORE_TEST_CHECKOUT_SIGNING_SECRET=<at least 32 random server-only characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Test Mode key ID>
RAZORPAY_KEY_SECRET=<paired Test Mode key secret>
```

`STORE_TEST_BUYER_EMAILS`, `STORE_TEST_CHECKOUT_SIGNING_SECRET`,
`RAZORPAY_KEY_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` are server-only. The
server returns the validated `RAZORPAY_KEY_ID` to Razorpay Checkout; it never
returns a secret. The server rejects `RAZORPAY_MODE=live` before any provider
request, along with any other non-Test mode or key ID that does not begin with
`rzp_test_`.

`STORE_TEST_CHECKOUT_ENABLED` defaults to `false` in `.env.example`. Do not turn
it on until the allowlist and Test key pair are configured. Keep `STORE_ENABLED`
false: it is the gate for the existing Production commerce routes.

## Authorization boundary

Every Test request performs all of the following on the server:

1. reads the existing Supabase Auth session;
2. requires a signed-in user with `email_confirmed_at`;
3. normalizes the user email and checks the server-only
   `STORE_TEST_BUYER_EMAILS` allowlist;
4. reads the published approved product from the existing catalog and requires
   exactly INR `6000` paise; and
5. binds the provider order to the authorized user, approved slug, amount, and
   a server-only signing secret.

Unauthenticated, unconfirmed, non-allowlisted, incorrectly priced, or non-approved
requests are rejected before a provider order is accepted by the application.

## Browser flow

1. Sign in on the existing site with a confirmed allowlisted account.
2. Open `/p/kaggle-free-tpu-setup-guide` and select **Open Test checkout**.
3. The browser calls `/api/store/test-payment/create-order`; it does not choose
   the amount and does not call Razorpay directly to create an order.
4. The server creates a Razorpay Test order for `6000` INR paise and returns only
   the provider order ID, amount, currency, Test key ID, and display metadata.
5. Razorpay Checkout opens with a visible **Razorpay Test Mode** label.
6. On a callback, the browser sends the provider order ID, payment ID, and
   signature to `/api/store/test-payment/verify`.
7. The server recomputes the HMAC with `RAZORPAY_KEY_SECRET`, fetches the
   provider order and payment, and requires matching order ID, captured status,
   amount, and INR currency before reporting success.
8. The UI reports success, failure, or cancellation. A success callback by itself
   is never treated as payment success.

There is intentionally no delivery step after verification. Success says only that
the Razorpay Test payment was verified. It does not grant library access or enable a
PDF download.

## Failed and cancelled attempts

- Razorpay's `payment.failed` callback is sent to the server-only failed-payment
  inspection route when provider identifiers are available. The UI reports a
  failed Test payment and no access is granted.
- Closing the Checkout modal calls the cancellation inspection route for the
  server-created provider order. The UI reports cancellation and no access is
  granted. A dismissal is not treated as a successful payment.
- These endpoints do not write Production commerce rows. The implementation
  intentionally returns `persisted: false`; the provider-side Test order and the
  server response are the only verification evidence. If durable audit history is
  later required, it must be a separately reviewed Test-only design and must never
  reuse Production order or entitlement tables.

## Required evidence matrix

Run this with real Test credentials and one real confirmed allowlisted account.
Do not mark a row complete from source inspection alone.

| Evidence | Status in this checkout | Expected observation |
|---|---|---|
| Unauthorized request | Not run here | Existing Auth user outside the allowlist receives rejection; no provider order is accepted. |
| Test checkout opens | Not run here | Razorpay modal opens with the Test key and the server-created order for ₹60. |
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
