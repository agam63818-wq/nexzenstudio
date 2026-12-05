# Digital Store staging and Test-payment audit

**Audit date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Scope:** simplify PR #25 to a payment-only Razorpay Test flow on
`https://nexzenstudio.vercel.app`

## Decision

**No-go for real customer checkout and no claim of payment lifecycle evidence.**

The public catalog may continue to use the existing Supabase project and
`STORE_CATALOG_ENABLED` gate. Keep `STORE_ENABLED=false`. The implementation is
intentionally limited to server-side Razorpay Test order creation and payment
verification for the approved ₹60 Kaggle guide, for a confirmed user whose email is
on the server-only allowlist.

## What this change guarantees in source

- Existing Supabase `NEXT_PUBLIC_SUPABASE_URL`, browser client, Auth session, and
  published catalog remain the data sources.
- No separate Supabase project, Test migration, second Auth system, or project-ref
  allowlist is used.
- Only `kaggle-free-tpu-setup-guide` at `6000` INR paise is accepted by the Test
  payment module.
- The server requires an authenticated user, `email_confirmed_at`, and a normalized
  email in `STORE_TEST_BUYER_EMAILS` for every Test request.
- Razorpay mode is hard-pinned to `test`, and the key ID must begin with
  `rzp_test_`.
- The server creates the provider order and returns only safe checkout metadata.
- Verification recomputes the HMAC over the original provider order ID and payment
  ID, fetches the provider order and payment, and checks order ownership, captured
  status, amount, and INR currency.
- Browser success alone cannot report success.
- Failed and cancelled UI states do not grant access.
- Test routes do not call the full Store order/settlement helpers and contain no
  writes to Production order, payment, entitlement, access, or download records.
- The implementation intentionally does not persist Test activity and returns
  `persisted: false`.

## Deliberate limitations

No Test-only audit table was added. Therefore the application has no durable local
Test attempt history. The provider-side Test order and the server response are the
available verification artifacts. This is safer than writing payment attempts into
normal Production commerce tables; adding durable audit persistence would require a
separate access-control and isolation review.

The flow also does not implement delivery, entitlements, downloads, refunds,
webhooks, or private assets. A verified Test payment is not a purchase and does not
grant the PDF or library access.

## Environment contract

Names are documented in `.env.example`; values are not recorded here.

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_BUYER_EMAILS=<confirmed server-only allowlist>
STORE_TEST_CHECKOUT_SIGNING_SECRET=<server-only secret, at least 32 characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<Test key ID>
RAZORPAY_KEY_SECRET=<server-only Test secret>
```

The existing Supabase variables remain:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

No secret value, live credential, real-money charge, or refund belongs in this
repository or in chat.

## Evidence matrix

The following evidence was required by the task and was **not run in this
implementation pass** because no Razorpay Test credentials, authorized deployed
session, or browser payment session was available:

| Check | Status | Required observation |
|---|---|---|
| Public catalog remains available | Source/static only | Ordinary visitors can browse; they do not see the Test CTA. |
| Unauthorized rejection | Not run | Anonymous, unconfirmed, and non-allowlisted users cannot create or verify a Test order. |
| Order creation | Not run | Server creates exactly a 6000-paise INR Razorpay Test order. |
| Checkout opening | Not run | Razorpay Standard Checkout opens with Test credentials and the server order. |
| Simulated success | Not run | Razorpay returns payment ID and signature. |
| Server verification | Not run | Signature, original order, captured status, amount, and currency pass. |
| Failed payment | Not run | Failed state is reported without access or Production writes. |
| Cancelled checkout | Not run | Cancellation is reported without success or access. |
| No real-money payment | Static only | Only `RAZORPAY_MODE=test` and `rzp_test_` are accepted; no Live request was run. |

Do not report these rows as passed until exercised against the authorized deployment.

## Local validation

Run from the repository root:

```bash
npm run lint
npx tsc --noEmit
node --test tests/*.mjs
git diff --check
npm run build
```

These checks prove compilation and source contracts only. They do not prove
Razorpay provider behavior, Supabase Auth authorization in production, or a
browser payment lifecycle.
