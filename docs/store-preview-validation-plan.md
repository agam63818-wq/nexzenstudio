# Store Preview validation plan

**Date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Status:** plan only; no Preview deployment, environment change, Supabase mutation,
product publication or payment was performed.

This plan is deliberately limited to an isolated staging Supabase project and
Razorpay Test-mode verification. It does not enable Live commerce or authorize a
real payment.

## 1. Exact purchase gates

### Full customer commerce

`isStoreEnabled()` is the single full-commerce gate. It returns true only when all
of these are true:

- `STORE_ENABLED` is exactly `true`;
- `RAZORPAY_MODE` is exactly `live`;
- `RAZORPAY_KEY_ID` is present and starts with `rzp_live_`;
- `RAZORPAY_KEY_SECRET` is present;
- `VERCEL_ENV` is exactly `production`; and
- `NEXT_PUBLIC_SITE_URL` is an absolute HTTPS URL.

The same gate protects the customer checkout page, create-order/verify/failed
routes, webhook processing, downloads, `/my-purchases`, commerce admin pages,
orders, refunds, settings, analytics and access actions. A valid Razorpay config is
necessary but not sufficient: the Store schema, service-role connection, migrations,
private Storage object and customer/order prerequisites must also pass.

### Catalog-only access

`isStoreCatalogEnabled()` controls non-payment catalog/page administration and public
catalog access:

- Production: `STORE_CATALOG_ENABLED=true` and `VERCEL_ENV=production`;
- Preview: `STORE_CATALOG_ENABLED=true`, `STORE_PREVIEW_CATALOG_ENABLED=true`, and
  `VERCEL_ENV=preview`.

The new Preview opt-in is intentionally separate. It must point at a staging
Supabase project only. It does not enable checkout, payments, entitlements, library
access or downloads.

`isStoreCatalogAdminEnabled()` is the union of full commerce and catalog-only access.
The authenticated user must still be present in `auth.users` and have a matching row
in `public.admins` for catalog administration.

### Isolated Razorpay Test flow

The anonymous Test flow is independent of full commerce and requires:

- `STORE_TEST_CHECKOUT_ENABLED=true`;
- `RAZORPAY_MODE=test`;
- `RAZORPAY_KEY_ID` beginning with `rzp_test_`;
- paired server-only `RAZORPAY_KEY_SECRET`;
- `STORE_TEST_CHECKOUT_SIGNING_SECRET` with at least 32 characters; and
- a published staging product with slug
  `kaggle-free-tpu-setup-guide`, currency `INR`, and exactly 6000 paise.

It intentionally does not create `store_orders`, payments, entitlements, product
access or downloads. It is a provider-verification flow, not evidence of
payment-to-delivery readiness. No Test transaction was run in this investigation.

## 2. Why the dashboard and checkout can disagree

The Admin Store Overview first checks `isStoreCatalogAdminEnabled()`, so catalog
administration can be available while full commerce remains disabled. Previously it
then rendered `<PurchasesComingSoonState compact />` unconditionally, even when
`isStoreEnabled()` was true. That was a UI defect, not a payment gate.

The Overview now computes `purchasesEnabled = isStoreEnabled()` and shows:

- **Purchases coming soon** when only catalog access is enabled; or
- **Purchases enabled** when the full Live gate is valid.

The public `/checkout` route is a dynamic status page, not the full-commerce gate:

- with full commerce enabled, it renders Live `CheckoutClient`;
- with full commerce disabled but the approved Test configuration enabled and the
  approved product slug supplied, it renders the isolated Razorpay Test flow;
- with catalog-only access, it renders the coming-soon state; and
- with neither catalog nor Test access, it renders the Store-disabled state.

Therefore a Preview URL can be reachable and can even show a Test checkout while the
Admin Overview correctly says customer purchases are disabled. A reachable URL is
not proof that Live checkout, settlement, access, downloads or library access is
enabled.

## 3. Checkout, delivery and library prerequisites

### Before a Live order can be created

- full `isStoreEnabled()` gate passes;
- Supabase URL, anon key and service-role key point to the reconciled target;
- `STORE_GUEST_CLAIM_PEPPER` is present and at least 32 characters for HMAC-keyed
  rate limiting and guest/session hashing;
- `0011`–`0016`, `0017`, `0018` and `0019` have been reconciled/applied in the
  correct target, with the existing `0009`/remote-ledger discrepancy resolved;
- the requested product is published, `INR`, server-priced and within the accepted
  quantity limits;
- every product has valid buyer-only delivery; files use the exact product-managed
  private path, approved MIME/size and verified Storage metadata;
- customer name is a string normalized to 2–100 characters, phone is a valid
  10-digit Indian mobile number, email is valid, and the idempotency key is valid;
- the service-role rate-limit RPC succeeds;
- `store_claim_checkout_idempotency` claims the request before mutable coupon/order
  work; and
- Razorpay order creation succeeds with the server-computed amount and currency.

### Before access or a download can succeed

- payment signature, provider order binding, captured status, amount and currency
  pass server verification or a verified webhook;
- settlement RPC creates/updates the payment, order, entitlement and active product
  access atomically;
- the account customer or verified guest session resolves to the same customer;
- both `store_product_access.status='active'` and
  `store_entitlements.status='active'` exist for the delivery product;
- the delivery item is `buyer_only` and valid; and
- file downloads use the exact `store-private` bucket and a 300-second signed URL.

The download route rechecks these conditions on every request. A library page also
requires the full Store gate, then intersects active access and active entitlements
before showing products and delivery items.

## 4. Migration 0019 safety review

`supabase/migrations/0019_fix_checkout_idempotency_clock.sql` is suitable for an
isolated staging test after the dependency schema exists.

- It uses `CREATE OR REPLACE FUNCTION` for the existing signature
  `store_claim_checkout_idempotency(text,text,text,integer)`.
- It changes only the PL/pgSQL body from the conflicting `current_time` identifier
  to `v_now timestamptz`.
- It preserves the table, primary key, `order_id` reference, return states, row-lock
  behavior, `SECURITY DEFINER`, locked search path and service-role grant.
- It does not alter tables, rows, policies, Storage, Auth, payment credentials or
  migration history.
- It is compatible with the observed PostgreSQL 17 target and uses only existing
  `now()`/`make_interval` functionality.
- The dependency `public.store_checkout_idempotency` is created by `0015`; the
  function must already exist or the replacement cannot be created.
- The explicit transaction rolls back on an application error. After a successful
  commit there is no automatic down migration; restoring the old body would restore
  the known type bug and is not a normal rollback. Use a staging snapshot and the
  approved migration/revert procedure rather than ad-hoc `DROP FUNCTION` statements.

Read-only Production evidence currently shows the table and old function body, with
`expires_at` as `timestamptz`; `0019` has not been applied there.

## 5. Separate staging Supabase decision

A separate staging target is **not currently available in the connected Supabase
account**:

- projects listed: `nexzenstudio`, `birthday-surprise` and `clashArena`;
- `nexzenstudio` is the only project identified for this application;
- no database branches are listed for `nexzenstudio`; and
- the other projects are unrelated and must not be used as Store staging targets.

The migration can be tested safely once the owner creates or approves a dedicated
staging project. Do not use Production as a staging substitute and do not apply the
migration to an unrelated project.

### Staging database sequence

1. Create/approve a disposable staging Supabase project in the approved region.
2. Reproduce the required CMS baseline and resolve the missing `0009`/ledger history
   question before Store migrations. Do not blindly run the non-idempotent `0011`–`0014`
   files against an unknown schema.
3. Apply the reconciled Store sequence through `0018` using the existing release
   runbook, then apply `0019` as the forward repair.
4. Read back `pg_get_functiondef` and confirm there is no executable `current_time`
   identifier in `store_claim_checkout_idempotency` and that `v_now` is
   `timestamptz`.
5. In a transaction, call the RPC with synthetic 64-character identity/request
   hashes and a synthetic idempotency key, verify `claimed` then `in_progress`,
   inspect the inserted `expires_at` type/value, and roll back. This creates no
   order and no payment.
6. Run the repository preflight/postflight SQL against staging and retain results in
   the approved private evidence system.

No Supabase mutation was performed for this plan.

## 6. Preview deployment checklist

### Required staging configuration, applied only to Preview later

The owner must configure these in the Vercel Preview environment after the staging
Supabase project exists. This investigation did not change Vercel variables.

```text
NEXT_PUBLIC_SUPABASE_URL=<staging Supabase URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<staging anon key>
SUPABASE_SERVICE_ROLE_KEY=<staging service-role key>
STORE_ENABLED=false
STORE_CATALOG_ENABLED=true
STORE_PREVIEW_CATALOG_ENABLED=true
STORE_ALLOW_MOCK_FALLBACK=false
STORE_PRIVATE_BUCKET=store-private
STORE_GUEST_CLAIM_PEPPER=<staging-only server secret, at least 32 characters>
STORE_GUEST_CLAIM_TTL_SECONDS=900
STORE_GUEST_SESSION_TTL_SECONDS=86400
```

For the isolated provider Test run only, add Preview/Development values for:

```text
STORE_TEST_CHECKOUT_ENABLED=true
STORE_TEST_CHECKOUT_SIGNING_SECRET=<staging-only server secret, at least 32 characters>
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<approved Test key ID>
RAZORPAY_KEY_SECRET=<approved Test secret>
NEXT_PUBLIC_SITE_URL=https://<Preview-host>
```

For the persisted single-product Test-commerce run, use the separate Preview-only
switch instead of the provider-only flag:

```text
STORE_TEST_COMMERCE_ENABLED=true
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_<approved Test key ID>
RAZORPAY_KEY_SECRET=<approved Test secret>
RAZORPAY_WEBHOOK_SECRET=<staging-only Test webhook secret>
```

The persisted switch also requires `STORE_ENABLED=false`, both catalog gates,
`STORE_PRIVATE_BUCKET=store-private`, the staging guest pepper, HTTPS Preview URL,
and the reconciled Store schema. Do not copy Live keys, the Production service-role
key, Production Supabase URL, Production webhook secret or Production customer data
into Preview.

### Preview execution order

- Build the Preview deployment from the reviewed branch after the changes are
  committed through the normal release process; do not deploy this dirty worktree
  directly.
- Confirm the Preview deployment reports `VERCEL_ENV=preview` and that all Supabase
  values resolve to the staging project. Use only presence/identity diagnostics;
  never print secret values.
- Confirm the Preview catalog loads only published staging products and valid public
  previews. Confirm draft/archived products are absent.
- Confirm the Admin Store Overview can be reached only by a staging admin. With only
  catalog gates it shows **Purchases coming soon**; with the explicit persisted-Test
  gate it shows staging Test Mode, never Live purchases.
- Confirm the approved staging product shows the clearly labelled Test checkout CTA.
- Run static/local checks and the migration RPC transaction test before any provider
  request.
- If separately authorized, use the provider-only Test flow to verify its
  `persisted: false` boundary. Do not use a Live key or real payment.
- For the persisted Test-commerce run, open the product, submit the direct checkout,
  complete one Razorpay Test payment, and verify the server-created local order,
  captured-status lookup, entitlement/access rows and configured delivery.
- Replay verify and the signed `payment.captured` webhook, then confirm one payment,
  one settlement and one active entitlement/access grant. Test failed/cancelled
  payment, cross-buyer denial, later My Library access and refund/revocation before
  considering the path verified.
- Do not call the Live customer-commerce path from Preview; the explicit Test gate
  is staging-only and cannot activate in Production.

### What Preview cannot prove under the current design

Preview persisted-Test commerce can prove the Test-mode payment-to-delivery path only
when the isolated staging schema, credentials, private Storage and signed webhook
fixtures are actually present. It cannot prove Live payment settlement, Production
webhook behavior or Production deployment readiness. Those remain Production launch
blockers; a Test payment must never be presented as Live payment evidence.

## 7. Launch blockers checklist

### Remaining code/release fixes

- [x] Correct the Admin Overview status so it reflects `isStoreEnabled()` instead of
      unconditionally saying purchases are coming soon.
- [x] Keep the 32-character guest pepper requirement and safe diagnostics.
- [x] Keep customer-name normalization/mapping strict and server-authoritative.
- [x] Prepare `0019_fix_checkout_idempotency_clock.sql` and regression contracts.
- [ ] Reconcile the remote CMS/Store schema and migration ledger, including `0009`.
- [ ] Apply and verify `0019` in isolated staging.
- [ ] Verify the reviewed branch in a fresh Preview deployment; the currently listed
      Preview deployment is an older commit and does not contain this worktree state.

### Required environment variables

- [ ] Preview staging Supabase URL, anon key and service-role key.
- [ ] Preview explicit catalog opt-in and `STORE_ENABLED=false`.
- [ ] Staging-only pepper and private bucket configuration.
- [ ] Approved Razorpay Test key pair; provider-only signing secret only if that
      separate flow is exercised.
- [ ] Persisted Test-commerce flag and staging-only Razorpay webhook secret for the
      full payment-to-delivery run.
- [ ] Production Live variables remain unchanged until all gates pass; do not copy
      them into Preview.

### Required database state

- [ ] Reconciled baseline and Store migrations through `0018` in staging.
- [ ] `0019` applied and function body/return behavior verified in staging.
- [ ] Private `store-private` bucket and Storage policies verified.
- [ ] Published staging product with buyer-only delivery and exact object metadata.
- [ ] Admin/Auth, RPC ACL, RLS and webhook/payment tables verified.

### Production launch blockers

- [ ] Production `0019` not applied; current Production function still has the
      `current_time` bug.
- [ ] No reviewed branch deployment containing the current fixes.
- [ ] No verified runtime pepper diagnostic on the reviewed deployment.
- [ ] No end-to-end captured payment and signature verification evidence.
- [ ] No duplicate webhook, failed payment, refund or retry evidence.
- [ ] No entitlement/access/library/download evidence using a protected private file.
- [ ] No approval to publish products or accept real payments.

**Conclusion:** the repository now has a safer Preview opt-in and an accurate Admin
status indicator, but neither Preview nor Production is launch-ready. Do not enable
Live commerce, publish products or accept a real payment based on source checks alone.
