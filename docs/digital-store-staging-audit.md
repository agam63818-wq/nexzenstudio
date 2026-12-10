# Digital Store staging and Test-payment audit

> Historical Test-only audit. The current branch adds a separately gated Live
> customer-commerce path; see [`LIVE_LAUNCH.md`](./LIVE_LAUNCH.md) for its
> prerequisites. The evidence matrix below remains a record of what was not run.

**Audit date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Scope:** restore anonymous guest Razorpay Test checkout on
`https://nexzenstudio.vercel.app`

## Decision

**No-go for real customer checkout and no claim of payment lifecycle evidence.**

The public catalog may continue to use the existing Supabase project and
`STORE_CATALOG_ENABLED` gate. Keep `STORE_ENABLED=false`. The implementation is
intentionally limited to server-side Razorpay Test order creation and payment
verification for the approved ₹60 Kaggle guide. Any visitor may open it while
logged out; no customer Auth session, registration, confirmed email, or buyer
allowlist is required.

## What this change guarantees in source

- Existing Supabase catalog and server-side service-role reads remain the data
  sources; no second Supabase project or second Auth system is used.
- Only `kaggle-free-tpu-setup-guide` at `6000` INR paise is accepted by the Test
  payment module.
- The Test CTA is gated by the Test flag, `RAZORPAY_MODE=test`, a server-only
  signing secret, a valid `rzp_test_` key pair, the approved live product, and
  `STORE_ENABLED=false`.
- No customer login, registration, email confirmation, or buyer allowlist is
  checked.
- The server creates the provider order and returns only safe checkout metadata.
- Verification recomputes the HMAC over the provider order ID and payment ID,
  fetches the provider order and payment, and checks server-created order binding,
  captured status, amount, and INR currency.
- Browser success alone cannot report success.
- Failed and cancelled UI states do not grant access.
- HMAC-keyed server-side rate limiting protects order creation and provider
  inspection routes.
- Test routes do not call the full Store order/settlement helpers and contain no
  writes to Production order, payment, entitlement, access, or download records.
- The implementation intentionally returns `persisted: false` for payment results.

## Deliberate limitations

The rate limiter uses an existing atomic service-role counter table. It stores only
a keyed abuse-protection counter; it is not a Test payment or Production commerce
record. No Test-only audit table was added. The provider-side Test order and the
server response are the available verification artifacts. Adding durable Test
payment history would require a separate access-control and isolation review.

The flow also does not implement delivery, entitlements, downloads, refunds,
webhooks, or private assets. A verified Test payment is not a purchase and does not
grant the PDF or library access.

## Environment contract

Names are documented in `.env.example`; values are not recorded here.

```text
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_TEST_CHECKOUT_ENABLED=true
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
repository or in chat. There is no `STORE_TEST_BUYER_EMAILS` variable.

## Evidence matrix

The following evidence was required by the task and was **not run in this
implementation pass** because no Razorpay Test credentials or browser payment
session was available:

| Check | Status | Required observation |
|---|---|---|
| Public catalog remains available | Source/static only | Ordinary visitors can browse; the approved product shows the guest Test CTA when configured. |
| Logged-out visitor | Not run | Anonymous visitor can open the approved Test checkout without a login prompt. |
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
Razorpay provider behavior or a browser payment lifecycle.
