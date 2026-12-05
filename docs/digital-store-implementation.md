# Digital Store implementation

This branch keeps the public Digital Store catalog on the existing Supabase project
and the public site at `https://nexzenstudio.vercel.app`, and adds a deliberately
minimal Razorpay Test Mode payment-verification path. It is not a customer-commerce
release.

## Public catalog

- `STORE_CATALOG_ENABLED=true` exposes the published catalog on the approved
  Production deployment; `STORE_ENABLED` is not required for browsing.
- Published products and sales pages are read from the existing Supabase project.
- The catalog remains available to ordinary visitors and does not expose the Test
  checkout CTA to them.
- Mock fallback remains Preview-only and does not create provider orders.

## Payment-only Test flow

The approved Test target is the published product
`kaggle-free-tpu-setup-guide` at exactly `6000` INR paise (`₹60`). The relevant
code is:

- `src/lib/store/razorpay.ts` — Test-only mode and `rzp_test_` key validation.
- `src/lib/store/test-environment.ts` — existing-project configuration and
  server-only buyer allowlist helpers.
- `src/lib/store/test-payment.ts` — confirmed-session authorization, published
  catalog price validation, server-side Razorpay order creation, HMAC verification,
  provider payment lookup, and failed/cancelled inspection.
- `src/app/api/store/test-payment/*` — payment-only server routes.
- `src/components/store/checkout-client.tsx` — clearly labeled Test Checkout UI.

For every Test request, the server checks the existing Supabase Auth session,
requires `email_confirmed_at`, normalizes the email, checks
`STORE_TEST_BUYER_EMAILS`, and revalidates the approved product and price. The
browser cannot select a price or create a provider order.

The verification route requires all of the following before reporting success:

- the provider order was created by this server flow and is bound to the authorized
  user and approved product;
- the Razorpay signature matches `order_id|payment_id` using the server-only
  Test key secret;
- the provider payment belongs to the original order;
- the provider status is `captured`; and
- amount and currency are `6000` and `INR`.

The failed and cancelled routes report no-success states and do not grant access.
The UI explicitly says that no customer order, entitlement, download, refund, or
private delivery is created.

## Deliberate non-goals

- No separate Supabase project or second Auth system.
- No Test migration or new table.
- No write to `store_orders`, `store_payments`, `store_entitlements`, access rows,
  analytics commerce rows, or any other Production commerce table.
- No entitlement settlement, library access, PDF download, private delivery,
  refund workflow, or webhook dependency for this verification flow.
- No Razorpay Live credentials, charges, refunds, or secret logging.

Because no durable Test audit table is needed for this narrow objective, the server
returns `persisted: false`. The provider-side Test order and server verification
response are the available evidence. Durable audit persistence would require a
separate review of isolation and access controls and is intentionally not part of
this change.

## Existing customer-commerce code

The existing full Store order, entitlement, download, refund, and webhook surfaces
remain separately gated by `STORE_ENABLED`. Keep that variable `false` for the
current deployment. The payment-only Test routes do not call the full commerce
helpers and cannot settle a Production order.

## Environment names

The checked-in `.env.example` is the source of truth for names. The Test flow uses
the existing Supabase names plus:

```text
STORE_TEST_CHECKOUT_ENABLED=false
STORE_TEST_BUYER_EMAILS=<confirmed server-only email allowlist>
STORE_TEST_CHECKOUT_SIGNING_SECRET=<server-only secret, at least 32 characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Test key ID>
RAZORPAY_KEY_SECRET=<server-only Test key secret>
```

Never put secret values in source control, browser code, logs, screenshots, or chat.

## Validation status

Static and build checks are listed in
[`docs/razorpay-test-mode-runbook.md`](./razorpay-test-mode-runbook.md). A real
Razorpay Test Checkout session, simulated success, server verification, failed
payment, cancellation, and unauthorized deployed request were not run during this
implementation pass. They remain explicit acceptance evidence, not claims.
