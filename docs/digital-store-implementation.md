# Digital store implementation

This branch now contains the server-side commerce vertical slice and its prepared schema. It is intentionally not a production migration/deployment: the live Supabase migration ledger still has an unresolved `0009` gap and exact remote SQL for `0005`–`0010` is unavailable.

## Implemented in code

- Server-only Supabase service-role client in `src/lib/supabase/admin.ts`.
- Server-side catalog lookup and Razorpay order creation in `src/lib/store/commerce.ts`.
  - Product slug and published status are read from the database.
  - Price is read again on the server; browser-provided amounts are ignored.
  - Razorpay order creation uses paise and INR.
- Browser checkout handoff in `src/components/store/checkout-client.tsx` and `/checkout`.
- Checkout signature verification plus a provider API fetch of the payment status before granting access.
- Raw-body Razorpay webhook verification in the explicit Test route `/api/store/test/webhook/razorpay`; the legacy `/api/webhooks/razorpay` remains disabled with the Production Store gate.
- Same-domain dual Supabase boundaries: Production catalog/Auth stays on `NEXT_PUBLIC_SUPABASE_*`, while Test commerce uses the server-only `STORE_TEST_SUPABASE_URL` and `STORE_TEST_SUPABASE_SERVICE_ROLE_KEY` client.
- Explicit Test order, verification, failed/cancelled, entitlement settlement/creation, private download and delivery-upload routes with confirmed Production Auth plus server-side allowlist checks.
- Idempotent payment event and grant keys; duplicate webhook events do not grant twice.
- Bundle expansion from explicit `store_product_components` rows only.
- Refund revocation that recomputes remaining active entitlements before revoking product access.
- Authenticated and guest library access in `/my-purchases`, including preserved access to archived products.
- Admin product CRUD and publish/archive/delete safeguards in the store product manager. Deletes are rejected when order, entitlement, access, bundle or sales-page references exist.
- Structured no-code sales-page drafts with validated block content, explicit published-product links and separate publish/archive actions.
- Page-aware checkout links preserve the originating sales-page slug; the server requires that page to be currently published, contain a product-grid block, and link every requested product. Direct `/p/[slug]` checkout remains page-independent, and the public page renderer filters hero/collection data to that page’s explicit product links.
- Coupon checkout retries claim idempotency before mutable redemption checks, so replaying a successful coupon checkout returns the original provider order instead of failing because the coupon is now reserved or exhausted.
- Server-controlled admin asset upload route and UI: public cover/social assets accept images only; paid delivery uploads accept the private allowlist and can only target buyer-only file items. Replacements and unreferenced product deletion attempt cleanup only within product-scoped paths; database deletion is not rolled back by a Storage cleanup outage.
- Guest claim requests look up only existing guest customers; they do not create rows for arbitrary email probes or disclose already-linked account ownership through a different success path.
- Audited manual and approved migration grants with server-side admin checks, reasons, references, access events and refund-safe revocation.
- Production Auth to Test customer identity mapping lives in Test-only `store_test_customer_identities`; the Production UUID is never copied into Test `store_customers.user_id`.
- Guest claim flow:
  - email ownership is verified by a one-time email link;
  - raw claim/session tokens are never stored;
  - only HMAC-SHA-256 hashes are persisted;
  - claim tokens are single-use and short-lived;
  - claim sessions are expiring, HTTP-only cookie-backed, and can be revoked.
- Protected download route that performs a fresh entitlement check and creates a five-minute private Storage signed URL.
- Prepared `0013_store_access_storage.sql` with unified customers, access, claim tokens/sessions, storage buckets and restrictive policies.
- Prepared `0014_store_payments_entitlements.sql` with orders, immutable order-item snapshots, verified payments, idempotent webhook events, partial/full refund records and entitlements.
- Test-project-only `0017_test_customer_identity_mapping.sql` and `0018_store_cancelled_attempts.sql` keep Production Auth identity mapping and cancelled-attempt bookkeeping isolated from the Production project.
- Prepared staging-only `0015_store_commerce_hardening.sql` with multiple payment attempts per provider order, immutable bundle-component snapshots, checkout idempotency/rate limiting, atomic captured-payment settlement, entitlement/access grant and revoke RPCs, refund `created`/`processed`/`failed` recovery, monotonic state triggers, scanner-safe guest claim consumption and transactional sales-page block replacement.
- Buyer `/auth/login` supports password login, email-confirmed signup, safe callback redirects and guest-to-account library linking.
- Production Store availability remains fail-closed through `STORE_ENABLED=false`; the same-domain Test lifecycle is independently gated by `STORE_TEST_CHECKOUT_ENABLED`, project-ref isolation, confirmed Production Auth and the server-only buyer allowlist.
- Mock catalog fallback is opt-in only when `VERCEL_ENV=preview` and `STORE_ALLOW_MOCK_FALLBACK=true`; it never enables checkout, provider calls, or production sitemap entries.
- Razorpay is hard-pinned to Test Mode in this release: only `RAZORPAY_MODE=test` with an `rzp_test_` key is accepted; live mode and live keys fail closed before checkout, refunds or webhook processing.

## Deliberate security boundaries

- No browser insert/update policies exist for orders, payments, webhook events or entitlements.
- Paid files are expected in `store-private`; the migration grants no authenticated Storage write policy. The implemented admin upload route validates product-scoped paths, MIME/size policy and buyer-only file targets, then uses the server-only service-role client.
- Public covers/previews belong in `store-public`; existing free-resource storage and `resources.file_url` are not changed.
- `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `STORE_TEST_SUPABASE_SERVICE_ROLE_KEY`, the claim pepper and email-provider key are server-only. Only the validated `RAZORPAY_KEY_ID` is sent to the checkout browser.
- The payment success callback is not authorization. Authorization comes from verified provider data and active entitlement rows.

## Required production reconciliation before applying migrations

1. Obtain a project-owner/Supabase CLI or Dashboard schema-only export of `public` and `storage` plus the exact remote migration artifacts/checksums for `0005`–`0010`.
2. Explain and reconcile the missing `0009`; do not fabricate a replacement migration or mark it applied without exact evidence.
3. Validate the final migration sequence in an independently provisioned staging project. No Supabase staging branch is currently available for this project.
4. Review and approve the final SQL, Storage bucket policy, auth email configuration and the implemented server-side admin upload action.
5. Keep `STORE_ENABLED=false`, set `STORE_TEST_CHECKOUT_ENABLED=false` until review, and configure `RAZORPAY_MODE=test` with matching `rzp_test_*` values. When approved, use the same public origin with `/api/store/test/webhook/razorpay`; never replace the Production `NEXT_PUBLIC_SUPABASE_*` values with Test values. This release rejects live Razorpay mode server-side; do not configure live keys.
6. Apply only the approved out-of-band transaction bundle in `docs/release/`, never through Supabase CLI migration history, then create/verify catalog data, delivery rows and at least one buyer-only file item for each paid product.
7. Run the staged regression matrix: failed then captured attempts on one provider order, duplicate checkout keys, refund lifecycle/retry, duplicate bundle grants, full refund access recomputation, guest-link scanner/expiry/single-use behavior, buyer signup/login/linking, private download authorization and sales-page rollback behavior.

## Verification status

Run locally after installing dependencies and configuring a staging environment:

```bash
npm run lint
npx tsc --noEmit
npm run build
node --test tests/*.mjs
git diff --check
```

Database-backed checkout/webhook/download tests require a staged schema plus Razorpay test credentials. Production migration, Storage, auth-email settings and deployment remain intentionally blocked until reconciliation and explicit approval.
