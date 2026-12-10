# Minimum Secure Launch Audit

**Date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Scope:** one product only — **Kaggle Free TPU Setup Guide**, ₹60, Razorpay, secure PDF download.

No Production Supabase data, Production environment variable, Razorpay merchant setting,
product publication, migration application, deployment, or payment was changed or performed
for this audit. The repository source includes the Preview-only persisted Test-commerce gate
described below; it was not enabled or run against a staging environment.

## How to read the evidence

- **Source inspection** means the requested behavior is present in the repository.
- **Automated verification** means Store contract tests cover the source behavior.
- **End-to-end verification** means a real staging browser/provider/database/Storage run.
  No end-to-end payment-to-PDF run has passed.

The Store contract suite currently reports **78 passed and 5 skipped** out of 83. The
skipped cases require a reconciled staging schema, Razorpay Test credentials, webhook
fixtures, Auth/email and private Storage. Passing source tests is not payment evidence.

## A. Reusable minimum components already implemented

All eight requested areas have reusable code. The status below deliberately separates
code evidence from runtime evidence.

| Required area | Existing implementation | Source/automated evidence | End-to-end status |
| --- | --- | --- | --- |
| Product listing and detail | `/store`, `/p/[slug]`, `getPublishedStoreProducts`, `getPublishedStoreProduct`, and `filterProductsWithValidDelivery` | Published status, INR price, buyer-only delivery and private-object checks are covered by Store contracts | Not run against a staging product |
| Server-side Razorpay order creation | `/api/store/checkout/create-order` and `createCheckoutOrder` | Server reads the published product, computes the amount, validates delivery/customer data, claims idempotency, persists a local order, then creates the provider order | No provider order was created |
| Payment signature verification | `/api/store/checkout/verify` | Loads the server order, compares provider order IDs, verifies HMAC, fetches the provider payment, requires `captured`, matching amount and currency | No real or Test payment was verified |
| Webhook verification and duplicate protection | `/api/webhooks/razorpay` plus `store_payment_events`, payment IDs and settlement RPCs | Raw-body HMAC verification, event identity/body hash, duplicate event handling, captured/failed/refund routing are covered by source contracts | No signed webhook was delivered |
| Order persistence | `store_orders`, `store_order_items`, `store_payments`, `store_payment_events`, checkout idempotency RPCs | Migrations and server-side inserts/RPC boundaries are covered | No order row was created in an E2E run |
| Entitlement/access creation | `store_settle_captured_payment` → `store_grant_entitlement`, `store_entitlements`, `store_product_access` | Atomic settlement and entitlement/access invariants are covered in migration/source contracts | No entitlement or access grant was observed |
| Private PDF storage and secure download | Private upload-intent/completion routes, `store-private`, managed product paths, `/api/store/download`, `/my-purchases` | Admin authentication, PDF MIME/size checks, Storage metadata checks, active access plus entitlement checks, and 300-second signed URLs are covered | No private PDF upload or signed download was exercised |
| Basic refund and revocation | Admin refund action, Razorpay refund request, `refund.*` webhook handling and `store_record_refund_event` | Provider/payment/amount binding, duplicate refund handling, partial/full refund state and full-refund revocation are covered | No refund or access revocation was exercised |

### Important reuse conclusion

The existing direct-product path is sufficient to avoid building new e-commerce
features for this one-product launch. The implementation already supports more than
needed, but the minimum path can use only one published product, one buyer-only PDF,
one direct checkout URL, one payment, one entitlement and one download item.

## B. Implemented but not verified end-to-end

These are present in code but remain launch blockers until tested in isolated staging:

1. A published product with the exact server price of **6000 paise / ₹60** and `INR`.
2. A real Razorpay Test order and browser checkout.
3. Successful payment signature verification and captured-status lookup.
4. A signed `payment.captured` webhook and duplicate delivery.
5. Failed/cancelled payment behavior with no access grant.
6. Local order/payment/event persistence and idempotent retry behavior.
7. Atomic entitlement and product-access creation.
8. A buyer's library entry and authorized PDF download.
9. A second buyer's denial of the same PDF.
10. Full refund, partial refund, duplicate refund, and access revocation behavior.
11. Guest session/recovery behavior if anonymous checkout remains enabled.

The existing isolated Razorpay Test flow remains **not** an end-to-end substitute. It returns
`persisted: false` and intentionally creates no `store_orders`, payment, entitlement,
product-access or download state. A separate `STORE_TEST_COMMERCE_ENABLED=true` gate now
exposes the existing persisted order/settlement/access/download path only on a Vercel
Preview deployment with the staging prerequisites below. That persisted Test path has not
been enabled or exercised in this audit.

## C. What is genuinely missing for a secure launch

No requested production-path component is absent from the source. The missing items
are validation capability, environment state and release evidence:

1. **A separate staging Supabase project or approved staging database branch.** The
   connected project currently has no database branches.
2. **A reconciled migration baseline.** The remote ledger has a missing `0009` entry;
   it must be explained rather than fabricated or marked applied without evidence.
3. **An isolated Preview environment for persisted Razorpay Test commerce.** The
   new `STORE_TEST_COMMERCE_ENABLED=true` gate is Preview-only, requires `STORE_ENABLED=false`,
   the explicit Preview catalog opt-ins, Test credentials, the webhook secret, the
   guest-claim pepper, HTTPS site URL and the exact private bucket. It must point only
   to staging and still needs a real run before payment-to-PDF behavior can be proven.
4. **A staging product fixture and private PDF.** The product must be created in
   staging with the exact ₹60 price and a verified buyer-only PDF object.
5. **A configured staging webhook endpoint and Test webhook secret**, followed by
   signed captured/failed/refund event tests.
6. **Observed evidence** for payment, settlement, entitlement, private download and
   revocation. None may be inferred from unit or contract tests.

These are not requests to add new customer features. They are prerequisites for
proving that the existing minimum path is safe.

## D. Features that can safely be deferred

Do not build or expose these for the first one-product launch:

- additional products and product search/filter complexity;
- bundles and component snapshots;
- sales pages and the landing-page builder;
- coupons and coupon reservations;
- analytics dashboards and funnel reporting;
- manual grants, operator templates, design settings and unrelated Store admin views;
- non-PDF buyer delivery types such as embeds, text and archives; configured HTTPS links are part of the supported minimum delivery alternative;
- catalog merchandising, related-product recommendations and promotional flows;
- partial-refund policy complexity, if the launch policy supports only a verified full
  refund. The existing code should not be removed; only the policy/test scope can be
  narrowed.

The following must not be deferred if their corresponding user journey is advertised:

- full-refund access revocation;
- private PDF authorization and cross-buyer denial;
- guest recovery if anonymous checkout is offered;
- webhook retry/duplicate handling.

## E. Exact minimum staging requirements

### 1. Isolated database

Use a new staging Supabase project or an explicitly approved staging branch. Do not use
the connected Production project as staging and do not use an unrelated Supabase
project. The read-only branch listing for project `yeuadgcepwrjnnnsfldk` returned no
branches.

The staging target needs:

- existing CMS/Auth baseline reproduced and the `0009` gap documented;
- `admins`, `auth.users`, `pgcrypto`, RLS and service-role permissions verified;
- `store-private` created as a **private** bucket;
- one staging admin user;
- one product row with slug `kaggle-free-tpu-setup-guide`, status `published`,
  currency `INR`, and `price_paise=6000`;
- one `buyer_only` `file` delivery row pointing to a product-scoped private PDF;
- Storage metadata matching `application/pdf` and the recorded byte size exactly.

### 2. Migration state

For a coherent staging copy of the current source, reconcile and apply the prepared
Store sequence in dependency order:

```text
0011_store_catalog.sql
0012_store_sales_pages.sql       # required by functions in 0015, even if not used by launch
0013_store_access_storage.sql
0014_store_payments_entitlements.sql
0015_store_commerce_hardening.sql
0016_store_operations.sql        # optional to the direct path, but used by optional source paths
0017_fix_guest_claim_rate_limit_clock.sql
0018_store_customer_checkout_fields.sql
0019_fix_checkout_idempotency_clock.sql
```

Do not blindly replay these non-idempotent files against an unknown schema. Capture the
baseline and use the approved reconciliation/runbook process first.

### 3. Staging environment

For catalog/Test Preview inspection, use staging-only values:

```text
NEXT_PUBLIC_SUPABASE_URL=<staging Supabase URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<staging anon key>
SUPABASE_SERVICE_ROLE_KEY=<staging service-role key>
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_PREVIEW_CATALOG_ENABLED=true
STORE_ALLOW_MOCK_FALLBACK=false
STORE_PRIVATE_BUCKET=store-private
STORE_GUEST_CLAIM_PEPPER=<staging-only secret, at least 32 characters>
STORE_GUEST_CLAIM_TTL_SECONDS=900
STORE_GUEST_SESSION_TTL_SECONDS=86400
NEXT_PUBLIC_SITE_URL=https://<staging-preview-host>
```

For the isolated provider Test flow only, add:

```text
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_CHECKOUT_SIGNING_SECRET=<staging-only secret, at least 32 characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<approved Test key>
RAZORPAY_KEY_SECRET=<approved Test secret>
```

For the persisted single-product Test-commerce run, do not use the provider-only flag;
use the explicit Preview gate instead:

```text
STORE_TEST_COMMERCE_ENABLED=true
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<approved Test key>
RAZORPAY_KEY_SECRET=<approved Test secret>
RAZORPAY_WEBHOOK_SECRET=<staging-only Test webhook secret>
```

The persisted gate also requires the exact Preview/catalog/private-delivery values
shown above, `VERCEL_ENV=preview`, and a staging-only Supabase project. Never copy
Production Supabase keys, Live Razorpay credentials, Production webhook secrets or
customer data.

### 4. Full payment-to-delivery test capability

The explicit Preview Test-commerce gate can exercise the existing full
order/settlement/download path without Live credentials. It is still a staging-only
verification switch, not a Production launch switch. Do **not** bypass the gate by
setting a copied `VERCEL_ENV` value or using Live credentials.

### 5. Minimum scenarios to execute

Record private evidence for each scenario:

1. Direct product page shows the published guide at ₹60.
2. Server creates exactly one Razorpay Test order for `6000` paise and `INR`.
3. Successful Test payment passes signature, provider-order, captured-status, amount
   and currency checks.
4. Settlement creates one local order/payment, one active entitlement and one active
   product-access row.
5. A duplicate verify callback and duplicate captured webhook return idempotent results
   and do not create a second grant.
6. The entitled buyer sees the guide in My Library and receives a short-lived signed
   URL for the private PDF.
7. An unauthenticated buyer and a different customer receive no PDF URL.
8. Failed and cancelled payments create no active entitlement/access.
9. A verified full refund changes payment/order state and revokes the entitlement and
   product access. Replay the refund event and confirm no duplicate revocation.
10. Confirm the staging database and Storage object state after each test.

## F. Migration dependencies and unresolved state

### Migration `0009`

The remote migration history for `nexzenstudio` contains `0001`–`0008`, then `0010`,
plus a separately named `fix_guest_claim_rate_limit_clock` entry and `0018`. There is
no `0009` entry. This does not prove whether `0009` was omitted, renamed, applied
outside the ledger or represented by an unavailable artifact.

Required action: obtain the owner/schema evidence and document the disposition in the
staging reconciliation packet. Do not invent a no-op `0009`, mark it applied by hand,
or apply `0011`–`0019` to the unknown Production baseline.

### Migration `0019`

Read-only inspection of the connected project found:

- `store_checkout_idempotency.expires_at` is `timestamptz`;
- migration `0019` is not present in the remote migration ledger; and
- the live `store_claim_checkout_idempotency` function still declares
  `current_time timestamptz := now()` and uses `current_time + make_interval(...)`.

`current_time` is a PostgreSQL time expression and conflicts with the intended
`timestamptz` variable. The local `0019` file safely replaces it with `v_now`
without changing the signature, locking, return states or grants.

Required action: apply and verify `0019` only in isolated staging first, then reconcile
and separately approve any later Production migration. No remote mutation was made by
this audit.

## G. Beginner-friendly next-step checklist

1. **Freeze the launch scope.** Use only the direct Kaggle guide product, ₹60, Razorpay,
   and one buyer-only PDF. Do not create bundles, coupons or sales pages.
2. **Create staging.** Ask the owner for a separate staging Supabase project. Do not
   use Production credentials or the unrelated connected projects.
3. **Reconcile history.** Export the staging baseline and resolve the missing `0009`
   entry with written evidence. Stop if the baseline is unclear.
4. **Apply Store schema in staging.** Apply the approved `0011`–`0019` sequence in
   order, including the `0017` rate-limit repair and `0019` idempotency repair. Read
   back the function definitions and grants.
5. **Configure Preview safely.** Add only staging Supabase values and Razorpay Test
   credentials. Keep `STORE_ENABLED=false`; use the separate Preview catalog opt-in.
6. **Prepare the fixture.** Create the guide as a staging product at 6000 paise, upload
   one private PDF, verify its MIME/size/path, and ensure the buyer-only delivery row
   is valid. Do not publish the Production product.
7. **Confirm the test boundary.** Keep the provider-only Test flow labelled
   verification-only. For payment-to-delivery evidence, enable only the explicit
   Preview persisted-Test gate with the staging-only values above; never switch Preview
   to Live or copy Production settings.
8. **Run the ten scenarios above.** Save provider IDs, database row checks, webhook
   responses and signed-download or authorized-link evidence privately.
9. **Review the result.** Only after payment, duplicate webhook, entitlement,
    private-download, failure and refund/revocation evidence all pass should the owner
    decide whether to plan a separate Production release. That later release is outside
    this audit.

**Audit conclusion: NO-GO for launch today.** The existing implementation is reusable
for the one-product launch, but no feature may be called complete until the isolated
staging payment-to-PDF chain has been exercised end to end.
