# Staging Readiness & Migration Reconciliation Report

> **Superseded primary deliverable:** See [`digital-store-staging-audit.md`](./digital-store-staging-audit.md) for the complete `0001`–`0016` dependency report, `0016` operations review, exact environment checklist, read-only SQL companion, staging plan, test plan, and PR checklist. This file remains the earlier evidence snapshot.

**Date:** 2026-12-03 (UTC)
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Decision:** **NO-GO for applying `0011`–`0015` to the connected Supabase project or enabling commerce against it**

This is a staging-readiness and evidence report, not an approval to apply SQL. The connected Supabase project was inspected read-only. No migration, table, policy, Storage bucket, Auth setting, production setting, or provider setting was changed.

## 1. Executive decision

The code is source-validated, but the deployment is not staging-ready. The hard blockers are:

1. The remote ledger contains `0001`–`0008`, then `0010`; `0009` is absent and `0011`–`0015` are absent.
2. The exact remote SQL for `0005`–`0010` is unavailable. Migration names and timestamps do not prove checksums or compatibility.
3. A targeted remote catalog audit found no `store_*` tables, routines, policies, or `store-*` Storage buckets. Therefore the prepared commerce schema and RPCs cannot be validated against the connected project.
4. No isolated staging database/provider/Storage/Auth integration test has passed. Five tests remain explicitly skipped, not passed.
5. `0011`–`0015` are prepared SQL, not a reconciled migration chain. The files have been syntax-parsed, but not executed by PostgreSQL/Supabase in this audit.

**Conditional staging GO criteria:** obtain the artifacts listed in §3, document the `0009` disposition without inventing it, reproduce the reconciled baseline in an isolated staging project, apply and inspect `0011`–`0015` there, and complete the matrix in §9 with real Supabase, Razorpay Test Mode, private Storage, email-claim, and Auth-linking evidence.

## 2. Evidence and remote/local ledger reconciliation

### 2.1 Connected project

- Project: `nexzenstudio`
- Ref: `yeuadgcepwrjnnnsfldk`
- Region: `ap-south-1`
- Status observed: `ACTIVE_HEALTHY`
- PostgreSQL observed: `17.6.1`
- Inspection mode: read-only Supabase connector calls; no write operation was performed.

### 2.2 Remote migration history observed

| Remote version | Remote name | Timestamp observed |
|---|---|---:|
| `0001` | `0001_init` | `20260724150406` |
| `0002` | `0002_tools_search` | `20260724150416` |
| `0003` | `0003_gallery_analytics` | `20260724150428` |
| `0004` | `0004_security_hardening` | `20260724150609` |
| `0005` | `0005_published_at_everywhere` | `20260727134726` |
| `0006` | `0006_admin_cms_upgrade` | `20260728065154` |
| `0007` | `0007_lock_is_admin_rpc` | `20260728065227` |
| `0008` | `0008_fix_admin_check_regression` | `20260728065738` |
| `0010` | `0010_categories_tags_publish_parity` | `20260728082925` |

There is no remote `0009` entry and no remote `0011`, `0012`, `0013`, `0014`, or `0015` entry in the observed history. The absence of `0009` does **not** establish whether it was never applied, was deleted, was applied outside the migration ledger, or was renumbered. It must remain unresolved until owner evidence is obtained. No `0009` was fabricated or marked applied.

### 2.3 Local migration files

The repository contains:

- `0001_init.sql`
- `0002_tools_search.sql`
- `0003_gallery_analytics.sql`
- `0004_admin_cms_upgrade.sql`
- `0011_store_catalog.sql`
- `0012_store_sales_pages.sql`
- `0013_store_access_storage.sql`
- `0014_store_payments_entitlements.sql`
- `0015_store_commerce_hardening.sql`

Local `0004_admin_cms_upgrade.sql` is not evidence of equivalence to remote `0004_security_hardening`. The local repository does not contain the remote `0005`–`0010` SQL bodies. This report does not reconstruct them from the live schema.

### 2.4 Remote catalog results relevant to commerce

The targeted read-only catalog checks returned zero matching rows for:

- `store_*` tables;
- `store_*` routines;
- `store_*` RLS policies;
- `store-*` Storage buckets.

The remote `public.is_admin()` helper was inspected and is a zero-argument, SQL-language, `STABLE`, `SECURITY DEFINER` function with `search_path = public`. That is compatible with the basic dependency expected by the prepared policies, but it does not prove that the complete historical baseline or every grant is compatible.

## 3. Exact artifact request and safe acquisition procedure

The following artifacts are required before migration approval. They must be obtained by an authorized project owner/operator or CI identity. Do not put a database URL, service-role key, provider secret, claim pepper, or email-provider key in Git, this report, a URL, or chat.

### 3.1 Remote schema-only export

Use an isolated temporary checkout and a timestamped, access-controlled artifact directory. Linking the CLI locally is not a database mutation, but the generated link state and temporary credentials must not be committed.

```bash
mkdir -p audit-artifacts/remote-2026-12-03T00-00Z
supabase link --project-ref yeuadgcepwrjnnnsfldk
supabase migration list --linked \
  > audit-artifacts/remote-2026-12-03T00-00Z/migration-list.txt
supabase db dump --linked --schema-only --schema public \
  --file audit-artifacts/remote-2026-12-03T00-00Z/public-schema.sql
supabase db dump --linked --schema-only --schema storage \
  --file audit-artifacts/remote-2026-12-03T00-00Z/storage-schema.sql
sha256sum audit-artifacts/remote-2026-12-03T00-00Z/*.sql \
  > audit-artifacts/remote-2026-12-03T00-00Z/SHA256SUMS
```

If the installed CLI does not accept the flags exactly as shown, use its equivalent linked-project schema-only command; do not use a data dump as a substitute for the schema-only export. The export must preserve, or be accompanied by catalog extracts for, at least:

- tables, columns, types, defaults, constraints, indexes and foreign keys;
- functions and complete function definitions;
- triggers;
- RLS enabled/forced flags and policies;
- role/table/routine/storage grants;
- extensions relied on by the migrations, including `pgcrypto`/`gen_random_uuid` availability;
- `public.is_admin()` definition and ACL.

A schema-only dump does not reliably prove the current rows in `storage.buckets`. Obtain this separate non-secret catalog extract from the same snapshot:

```sql
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

select version, name, inserted_at
from supabase_migrations.schema_migrations
order by version;
```

Save the results as `storage-buckets.csv` and `migration-history.csv`, with the project ref, UTC timestamp, operator/CI identity, and SHA-256 manifest. If the CLI output omits ACLs or policies, also export the relevant `pg_policies`, `information_schema.role_table_grants`, `information_schema.routine_privileges`, `pg_proc`, `pg_namespace`, and `pg_trigger` catalog results.

The schema dump must be from the connected project, not a local Supabase instance, a generated TypeScript type file, or a hand-copied Dashboard view. Do not include table data except the explicitly requested non-secret Storage bucket and migration-ledger metadata.

### 3.2 Original SQL artifacts for remote `0005`–`0010`

For **each** remote version `0005`, `0006`, `0007`, `0008`, `0009`, and `0010`, request:

1. The complete original SQL file/body, byte-for-byte as executed or as stored by the migration system.
2. The exact remote version and name, filename/path, and migration application timestamp.
3. The source commit SHA, tag, release artifact, CI build URL/ID, backup identifier, or other provenance that binds the SQL to the remote project.
4. SHA-256 for the supplied file and the person/system attesting that it is the original artifact.
5. Any apply log showing whether it was applied through CLI, CI, Dashboard SQL editor, or another approved path.
6. Any statements executed outside the migration file that affect `public`, `storage`, Auth redirect configuration, roles, grants, or policies.

Search, in order, the original repository/tag, protected CI migration artifact, release bundle, project-owner backup, and authorized Supabase/Dashboard export. A schema dump can validate resulting state but cannot recover the original migration body or prove its checksum. The Dashboard migration list's version/name/timestamp metadata is not sufficient.

For `0009`, the required result may be **“no artifact found and disposition unresolved.”** That is an acceptable evidence state; inventing SQL, copying a nearby migration, renumbering a later migration, or marking `0009` applied is not. The owner must decide whether the correct response is to reproduce a known external change, leave the gap documented, or create a new separately approved reconciliation migration with a new version. This report makes none of those changes.

## 4. File-level review of `0011`–`0015`

### 4.1 Dependency and object map

| File | Main objects | Dependencies and gate |
|---|---|---|
| `0011_store_catalog.sql` | Products, components, features, delivery items, timestamp trigger, catalog RLS | Existing `admins`, `auth.users`, `public.is_admin()`, and UUID generation. Public reads are limited to published catalog/preview relationships. |
| `0012_store_sales_pages.sql` | Sales pages, blocks, block-product links, sales-page RLS | `0011` tables and `store_touch_updated_at()`. Public reads require a published page and published linked product. |
| `0013_store_access_storage.sql` | Customers, product access/events, guest tokens/sessions/rate limits, claim-rate RPC, buckets, Storage RLS | `0011`, `auth.users`, `storage` schema, `storage.objects`, and `public.is_admin()`. Claim/session tables have no browser policies. |
| `0014_store_payments_entitlements.sql` | Orders, immutable order items, payments, refunds, payment events, entitlements, buyer/admin RLS | `0011` products and `0013` customers/access. Browser inserts are intentionally absent. |
| `0015_store_commerce_hardening.sql` | Retry-safe payment relationship, immutable bundle snapshots, checkout idempotency, monotonic triggers, failed/captured/refund/entitlement/claim/sales-page RPCs | Exact `0014` table definitions and constraint names are required. It is not independently applicable. |

All five files were syntax-parsed with a PostgreSQL parser in the audit environment:

- `0011`: 27 top-level statements parsed;
- `0012`: 19;
- `0013`: 43;
- `0014`: 42;
- `0015`: 46 after the targeted lock-order changes.

This is only a parser result. There was no local PostgreSQL/Supabase executor available and the files were not applied to the connected project.

### 4.2 SQL correctness, permissions and RLS

Positive controls in the prepared files:

- Application-facing security-definer RPCs set `search_path = public`.
- The application RPCs revoke execution from `public`, `anon`, and `authenticated`, then grant execution to `service_role` only.
- Store tables enable RLS. Browser-facing reads are limited to published catalog/page content or the authenticated buyer's own active customer/access/order/entitlement rows.
- Guest claim tokens, guest sessions, rate-limit rows, payment events, checkout idempotency rows, and commerce writes have no browser insert policies; server code uses the service-role client.
- The private Storage bucket has no direct buyer `storage.objects` SELECT policy. Downloads check both active product access and an active entitlement, then request a five-minute signed URL.
- Public Storage is explicitly separate from paid delivery. The upload route rejects paid delivery to `store-public`, but staging must verify that `STORE_PRIVATE_BUCKET` is exactly the non-public `store-private` bucket and that an operator cannot configure an arbitrary public bucket.

Compatibility and execution risks that remain:

- `0015` removes only the named `store_payments_order_id_provider_order_id_key` constraint. If the actual `0014` schema uses a different name or has a different uniqueness constraint, the retry design may still reject a second payment attempt. This must be checked against the schema-only export before application.
- `0011`–`0014` contain non-idempotent `CREATE TABLE`/`CREATE POLICY` operations. They are suitable for one clean, reconciled staging sequence, not blind re-execution against an unknown schema.
- The `storage.buckets ... on conflict (id) do nothing` clauses do not reconcile an existing bucket's `public`, size, or MIME settings. A preflight must fail on a conflicting bucket rather than treating `on conflict` as proof of correctness.
- The RLS policies call unqualified `is_admin()`. The inspected remote helper has the expected zero-argument signature and hardened definition, but the complete `admins` table/policy/grant baseline still needs to be represented in staging and verified.
- Trigger-only helper functions such as `store_touch_updated_at()` are not application RPCs and do not have the application RPC revoke/grant block. They should remain inaccessible as a meaningful browser operation; the final staging ACL inspection must confirm that only the intended service-role RPCs are callable.

### 4.3 Concurrency and hardening review

Implemented controls:

- Checkout idempotency is keyed by hashed buyer identity plus client idempotency key, with a request hash. A conflicting cart returns `conflict`; a live concurrent claim returns `in_progress`; a bound order returns `existing`.
- The server binds the local order before creating the provider order, so concurrent requests cannot create two local orders for the same identity/key. A failed provider call marks the bound local order failed; the buyer must use a new checkout key.
- The rate limiter atomically locks one key row. Checkout uses ten attempts per 900 seconds; guest-claim requests use the function defaults of five per 900 seconds. The deployment proxy must sanitize/overwrite `x-forwarded-for` and `x-real-ip`; otherwise a client may rotate spoofed address headers.
- Bundle components are copied into immutable `store_order_item_components` rows. An update/delete trigger rejects later mutation, and settlement checks the supplied entitlement set against the snapshot.
- Entitlement/access grant and manual revoke serialize by customer/product advisory lock. Active access is retained if another active entitlement still authorizes the product.
- Order, payment and refund status transitions have monotonic triggers.
- Captured settlement, failed-payment bookkeeping, and refund processing now use the same order-then-payment lock order. The targeted changes are on the branch in pushed commits `5135ff1` and `8cf2642`.

Remaining concurrency/edge cases to test rather than assume:

- A provider sequence that sends `payment.failed` and later `payment.captured` for the **same** provider payment ID is rejected by the current payment transition guard (`failed -> verified` is not allowed). The supported retry model is a new provider payment ID under the same provider order. Confirm this behavior with Razorpay Test Mode.
- A refund webhook that reaches the application before the payment-captured webhook has created a verified local payment returns an error and relies on provider retry. This needs a deliberately reordered staging test and an operational retry/reconciliation procedure.
- Two first-time guest checkouts for the same email can race on the unique customer email row. One request may fail and must be retried with a fresh idempotency key.
- Account linking is performed by application page/checkout updates rather than a dedicated link RPC. It is not currently accompanied by a `store_product_access_events` row with action `link`, even though that audit action exists in the schema. The linking race, session revocation, and audit expectation must be decided and tested.
- Nested bundle products are not explicitly prohibited by the schema. The application snapshots direct components and grants access to those component product IDs; staging seeds should use direct single-product components until nested bundles are either prohibited or specified.

### 4.4 Rollback safety

- Each migration is wrapped in `begin`/`commit`; an error in a migration transaction or a hardening RPC rolls back that transaction.
- Settlement, failed-payment bookkeeping, entitlement/access changes, refund processing, guest-token consumption, and sales-page block replacement are transactionally grouped inside their SQL functions.
- There is no down migration. A rollback plan must be a tested restore/revert procedure, not ad hoc `DROP` statements. Take a staging schema/catalog snapshot before applying.
- The external Razorpay API is not part of the database transaction. A process crash after provider order creation or before the local provider-order update can leave an orphan provider order or a pending/failed local order; reconciliation is required.
- Asset upload writes Storage first and metadata second, so a metadata failure can leave an orphan object. The upload path needs cleanup/operations coverage before production use.
- Sales-page metadata is updated before the transactional block replacement RPC; a replacement failure leaves metadata changed while the old blocks remain. That is safe from partial block deletion, but not an all-or-nothing page save.

## 5. Application RPC contract verification

The following are the application RPCs found under `src/`. The parameter names are the names sent by Supabase JS and match the prepared SQL declarations. All listed hardening/access RPCs revoke execution from `public`, `anon`, and `authenticated`, and grant it to `service_role` only. These grants are verified from local SQL, not from the remote project, because the remote routines do not exist there.

| RPC | Declared parameters | Return shape | Application use and compatibility |
|---|---|---|---|
| `store_consume_guest_claim_rate_limit` | `p_key_hash text`, `p_limit integer default 5`, `p_window_seconds integer default 900` | `boolean` | Checkout sends all three and strictly checks `true`; guest-claim request sends only the key and relies on defaults. |
| `store_claim_checkout_idempotency` | `p_identity_hash text`, `p_idempotency_key text`, `p_request_hash text`, `p_ttl_seconds integer default 900` | Table row: `state text`, `order_id uuid` | JS takes the first row from the PostgREST array. States consumed: `claimed`, `existing`, `conflict`, `in_progress`. |
| `store_bind_checkout_idempotency` | `p_identity_hash text`, `p_idempotency_key text`, `p_request_hash text`, `p_order_id uuid` | `boolean` | JS requires exactly `true` before provider order creation. |
| `store_grant_entitlement` | `p_order_item_id uuid`, `p_payment_id uuid`, `p_customer_id uuid`, `p_product_id uuid`, `p_source_type text`, `p_source_reference text`, `p_grant_key text`, `p_granted_by uuid default null`, `p_grant_reason text default null`, `p_approval_reference text default null`, `p_event_source text default null`, `p_event_reason text default null`, `p_metadata jsonb default '{}'` | Table row: `entitlement_id uuid`, `access_id uuid`, `active boolean`, `created boolean` | JS takes the first row. Used for verified purchases and audited manual/migration grants. |
| `store_record_failed_payment` | `p_provider_order_id text`, `p_provider_payment_id text`, `p_provider_event_id text`, `p_body_sha256 text`, `p_amount_paise bigint`, `p_currency text` | `jsonb`: `duplicate`, `orderId` | Webhook failed-payment handling is now one order->payment transaction, preventing the formerly direct-write lock inversion. |
| `store_settle_captured_payment` | `p_provider_order_id text`, `p_provider_payment_id text`, `p_provider_event_id text`, `p_body_sha256 text`, `p_amount_paise bigint`, `p_currency text`, `p_signature_verified boolean`, `p_items jsonb` | `jsonb`: `duplicate`, `orderId` | Used by verified browser callbacks and signed webhooks. SQL rechecks order amount/currency/signature flag and the immutable entitlement set. |
| `store_revoke_entitlement` | `p_entitlement_id uuid`, `p_actor_user_id uuid`, `p_reason text` | `jsonb`: `revoked`, `access_revoked` | Admin action requires a reason of at least ten characters and treats repeated revocation as a no-op. |
| `store_record_refund_event` | `p_provider_payment_id text`, `p_provider_refund_id text`, `p_amount_paise bigint`, `p_status text` | `jsonb`: `duplicate`, `partial`, `revoked`, `status` | Handles `created`, `processed`, and `failed`; cumulative amount is checked before full/partial transitions. |
| `store_consume_guest_claim` | `p_token_hash text`, `p_session_hash text`, `p_session_expires_at timestamptz` | `uuid` customer ID | The route intentionally ignores the returned customer ID and uses the HTTP-only raw session cookie. |
| `store_replace_sales_page_blocks` | `p_page_id uuid`, `p_blocks jsonb` | `void` / null data | The admin action ignores the return and relies on the function transaction. |

The local contracts are internally consistent. Live signature, ACL, return-type and PostgREST resolution testing remains blocked until the functions exist in an isolated staging database. In particular, verify that defaulted parameters resolve correctly through the deployed Supabase API and that table-returning RPCs arrive as arrays with the expected snake_case column names.

## 6. End-to-end behavior review

### Checkout, idempotency and rate limiting

- Product slugs, published status, price, currency, bundle components, and totals are read/recomputed server-side; browser prices are not trusted.
- Razorpay configuration is hard-pinned to Test Mode in this release and requires `RAZORPAY_MODE=test` with an `rzp_test_` key. Live mode and live keys are rejected before provider or commerce work. Provider order amount is sent in paise and INR.
- Same identity + same idempotency key + same cart returns the existing local/provider order. The same key with a different cart is rejected. An in-progress concurrent claim is not allowed to create a second order.
- The rate limit is applied before product/provider work. Its shared table is also used by guest claim requests.
- If the provider API fails, the local order is moved from pending to failed. If the process dies at a boundary, a pending/failed order or orphan provider order may still require operator reconciliation.

### Payment verification and retries

- Browser verification checks the payment HMAC, fetches the provider payment, requires the provider order ID to match, and requires provider status `captured`.
- Webhooks verify the raw-body HMAC and the same validated mode/key pair as checkout, then dispatch captured/failed/refund events.
- Amount and currency are checked again against the local order. Payment IDs and event IDs are idempotency anchors; one provider order can have multiple payment attempts after `0015` removes the old order/provider-order uniqueness constraint.
- A failed attempt followed by a successful attempt with a new provider payment ID is the intended supported retry. Duplicate captured events do not grant twice.

### Refund ordering and revocation

- `refund.created` records a created refund without revoking access.
- `refund.failed` records failure and can later transition to processed.
- `refund.processed` sums all processed refunds for the payment. A partial total marks payment/order `partially_refunded` but does not revoke product access. A full total revokes active entitlements associated with the payment and revokes derived product access only when no independent active entitlement remains.
- Repeating a processed refund is safe; mismatched refund payment or amount is rejected; cumulative refunds above payment amount are rejected.
- Refund-before-capture ordering, multiple partial refunds, full refund after partials, duplicate webhook delivery, and preservation of an independent manual grant must be real staging cases.

### Bundle snapshots

- Checkout requires every bundle component to exist and be published, snapshots component ID/title/quantity/order, and writes immutable order-item component rows.
- Settlement checks both count and exact order-item/component membership before granting component entitlements.
- Later edits to the live bundle do not alter the paid snapshot. The current code does not define nested bundle semantics; do not seed nested bundles for the first staging run.

### Guest claims

- Claim requests are generic whether or not an email has access.
- Raw tokens and sessions are never stored; HMAC-SHA-256 hashes are stored. Tokens expire and are single-use.
- GET renders a scanner-safe confirmation page and does not consume the token. Explicit POST consumes the token, creates a session transactionally, and sets an HTTP-only, `SameSite=Lax` cookie.
- Resend/email-provider failure deletes the unconsumed token. Claim rate limiting and provider delivery failures need evidence in staging.

### Account linking

- Confirmed buyer signup/login is available. Authenticated checkout links a matching unlinked guest customer before order creation.
- `/my-purchases` also links a confirmed authenticated user to a same-email guest customer and revokes active guest claim sessions.
- A customer already linked to a different user is not silently transferred. A user with an unconfirmed email cannot purchase as an authenticated buyer.
- The link operation is currently application-side and lacks a dedicated audit event/atomic link RPC; this is an explicit residual risk and test requirement.

### Download authorization

- Authenticated buyers resolve customer by `auth.users.id`; guests resolve it from the unexpired, non-revoked claim session.
- The download route requires both active `store_product_access` and active `store_entitlements` for the delivery product. A revoked or incomplete row pair is denied.
- File delivery uses a short-lived signed URL from the configured private bucket. Text is returned privately after the same entitlement check; link/embed items redirect only after authorization.
- Direct private-bucket access must be denied to anonymous users and users without the product entitlement. Public preview objects must not contain paid files.

## 7. Verification status: source tests versus live integration

### Source/local checks completed

| Check | Result |
|---|---|
| `npm run lint` | Passed |
| `npx tsc --noEmit` | Passed |
| `npm run build` | Passed; existing warning: edge runtime disables static generation for one page |
| `node --test tests/*.mjs` | 17 tests: **12 passed, 0 failed, 5 skipped** |
| PostgreSQL parser pass over `0011`–`0015` | Parsed; not execution-tested |
| `git diff --check` | Passed |
| Existing local HTTP smoke checks | Auth login page, scanner-safe guest claim GET, and invalid webhook validation behaved as expected |

The five skipped tests are not passed:

1. real provider/database/refund/Storage integration;
2. captured and failed payment attempts for one Razorpay order;
3. refund-created to refund-processed lifecycle and retry recovery;
4. bundle grant, duplicate grant, full refund, and entitlement recomputation;
5. guest claim delivery, expiry, single-use session, and account linking.

No real Razorpay Test Mode payment, Supabase database transaction, refund, Resend delivery, private Storage signed URL, guest claim, or Auth-linking test has passed in this audit.

## 8. Exact staging prerequisites

1. **Isolation and authority:** an explicitly identified non-production Supabase staging project or approved isolated database; no use of the connected production project for test writes; no paid infrastructure created as part of this report.
2. **Reconciliation packet:** the schema-only exports, migration history, original `0005`–`0010` artifacts/checksums, and a written `0009` disposition from §3.
3. **Baseline reproduction:** reproduce the remote baseline in staging, verify `admins`, all referenced existing columns/constraints, `pgcrypto`, `public.is_admin()` definition/ACL/search path, RLS state, and the exact `0014` payment uniqueness constraint before applying `0015`.
4. **Migration controls:** apply only the approved sequence in an isolated environment, capture before/after schema snapshots, inspect `pg_policies`, `pg_proc`, `information_schema.routine_privileges`, triggers, indexes, and `storage.buckets`. Do not fabricate or mark `0009`.
5. **Catalog fixtures:** at least one published single product, one published bundle with two direct single-product components, one archived product retained for prior access, public preview item, buyer-only text item, buyer-only file item, buyer-only link/embed item, and a private Storage object whose path matches the delivery row.
6. **Identity fixtures:** a confirmed buyer account, an unconfirmed account, an unlinked guest customer with an active purchase, a customer already linked to an account, and distinct accounts for conflict/race checks. Use test addresses only.
7. **Provider:** explicit `RAZORPAY_MODE=test` with a matching `rzp_test_...` key ID, paired server-only key secret, server-only webhook secret, test payment instruments/simulator, refund capability, and webhook endpoint configured for captured, failed, refund-created, refund-processed, and refund-failed events. Never use live keys in staging.
8. **Email/Auth:** staging `NEXT_PUBLIC_SITE_URL`, Supabase Auth redirect allow-list, email confirmation delivery, Resend Test/staging credentials and sender, and a mailbox capable of checking scanner-safe GET versus explicit POST behavior.
9. **Server secrets/config:** staging Supabase URL/anon/service-role variables, `STORE_ENABLED=false`, a claim pepper of at least 32 characters, `STORE_PRIVATE_BUCKET=store-private`, `RAZORPAY_MODE=test` with paired provider values, and `STORE_ALLOW_MOCK_FALLBACK=false` for commerce tests. Keep all secrets server-only.
10. **Proxy/operations:** a stable staging origin, sanitized forwarding headers, webhook request/body/event logging without secrets, database logs, provider event lookup, and a documented replay/retry method. The app must not call localhost from browser code.
11. **Data cleanup:** a repeatable fixture reset that removes test customers/orders/payments/refunds/entitlements/events, expires claim sessions, removes test Storage objects, and does not touch production data.

## 9. Complete staging test matrix

Every row below is **NOT RUN** in this audit and must be recorded with request IDs, provider IDs, relevant database rows/statuses, and screenshot/log evidence. A row is not complete merely because an HTTP request returned 2xx.

| ID | Scenario and setup | Required expected result/invariants | Status |
|---|---|---|---|
| P-01 | Read published catalog and product detail; include draft/archived products | Only published records are public; server price/currency/product kind match seeded rows; no mock fallback | NOT RUN |
| P-02 | Guest checkout for one published single product | One pending local order, correct paise total, one provider order, idempotency row bound; no browser-supplied price accepted | NOT RUN |
| P-03 | Authenticated confirmed buyer checkout | Customer is account-linked, order email snapshot is normalized, provider amount/currency match | NOT RUN |
| P-04 | Replay the same checkout request/key and send two concurrent requests | Exactly one local order and provider order; second response is existing or in-progress, never a second order | NOT RUN |
| P-05 | Reuse a key with a different cart or quantity | `conflict`/4xx; no second order; original order remains unchanged | NOT RUN |
| P-06 | Exceed checkout and claim rate limits; rotate/spoof forwarding headers in a controlled proxy test | Limit is atomic and shared as designed; spoofed headers cannot bypass the trusted proxy's client identity policy | NOT RUN |
| P-07 | Razorpay failed payment webhook with valid signature and matching amount | Failed-payment RPC records event/payment and transitions only a pending order to failed; duplicate delivery is a no-op | NOT RUN |
| P-08 | Same provider order: failed attempt, then successful capture using a new provider payment ID | Order can move failed -> paid; two payment attempts are allowed; only successful payment grants access | NOT RUN |
| P-09 | Concurrent `payment.failed` and `payment.captured` webhooks | No deadlock; order/payment lock order completes; final state reflects the valid captured attempt; no false failed overwrite | NOT RUN |
| P-10 | Browser verify with bad signature, wrong provider order, non-captured status, wrong amount/currency | 400/409; no payment, entitlement, or order authorization mutation | NOT RUN |
| P-11 | Valid captured webhook and browser verify for same payment in both orders; replay both | Payment/event/grant keys are idempotent; one paid order and one entitlement per target | NOT RUN |
| P-12 | Checkout a bundle, then edit live component title/list before capture | Settlement uses immutable snapshot; exact original component set is granted; omitted/extra target is rejected | NOT RUN |
| P-13 | Replay bundle capture and attempt duplicate component target | No duplicate entitlement/access event; bundle component uniqueness remains intact | NOT RUN |
| P-14 | Crash/retry around provider order creation/local provider-order update | Pending/failed/orphan cases are detectable and operator reconciliation procedure is documented | NOT RUN |
| R-01 | Send valid `refund.created` for a paid payment | Refund row is `created`; payment/order/access/entitlements remain authorized | NOT RUN |
| R-02 | Send `refund.failed`, replay it, then send `refund.processed` and replay it | Failed -> processed is allowed; processed replay is duplicate-safe; exactly one refund row | NOT RUN |
| R-03 | Process a partial refund below payment amount | Refund processed; payment/order become `partially_refunded`; entitlement/download remain active under the documented policy | NOT RUN |
| R-04 | Process cumulative refunds reaching the exact payment amount | Payment/order become `refunded`; all active entitlements for that payment revoke atomically; access events are recorded | NOT RUN |
| R-05 | Full-refund one purchase while a separate active grant/order still covers the same product | Refunded entitlement revokes, but shared product access remains active; download still works through the independent entitlement | NOT RUN |
| R-06 | Process a refund whose cumulative amount exceeds payment amount or whose identity/amount changes on replay | RPC rejects atomically; no status/access corruption | NOT RUN |
| R-07 | Deliver refund before captured-payment settlement, then retry after capture | First failure is observable and safe; retry succeeds once payment is present; no permanent loss of refund state | NOT RUN |
| R-08 | Manual admin revoke with short/valid reason and concurrent duplicate revoke | Short reason rejected; valid revoke records actor/reason; repeated revoke is safe; access only revokes when no active entitlement remains | NOT RUN |
| C-01 | Request guest claim for an email with no purchase and one with purchase | Same generic HTTP response; no purchase enumeration in response/logs/email behavior | NOT RUN |
| C-02 | Request claim, open email URL with a scanner-like GET | HTML confirmation is returned; token remains unconsumed; no session cookie is created | NOT RUN |
| C-03 | Submit explicit claim POST with valid form token and JSON token | Token consumed once; guest session created; HTTP-only SameSite cookie set; library visible | NOT RUN |
| C-04 | Replay consumed token; use expired token; use malformed/short token | 400/redirect-invalid; no second session; token/session rows remain safe | NOT RUN |
| C-05 | Make email delivery fail after token insertion | Request fails generically and token is deleted/unusable; rate-limit behavior is recorded | NOT RUN |
| L-01 | Confirm a new account with the same email as a guest purchase, sign in, open library | Guest customer links to `auth.users`, customer type becomes account, active guest sessions revoke, purchases remain visible | NOT RUN |
| L-02 | Open an existing guest session after account linking | Session is rejected/revoked; it cannot download after linking | NOT RUN |
| L-03 | Attempt to link a guest customer already linked to another account or use an unconfirmed account | No transfer; purchase requires the correct account/confirmation; no access disclosure | NOT RUN |
| L-04 | Concurrent login/page-link and authenticated checkout for the same guest email | At most one `user_id`; no duplicate customer; orders/entitlements attach to the same customer; decide/audit the `link` event requirement | NOT RUN |
| D-01 | Guest with active access downloads buyer-only file | Fresh checks find active access + entitlement; response is a five-minute private signed URL; object downloads | NOT RUN |
| D-02 | Confirmed account with active access downloads buyer-only file | Same authorization succeeds through account identity; guest session is not required | NOT RUN |
| D-03 | No entitlement, revoked entitlement, revoked access, or only one of the two rows | 401/403; no signed URL or file content | NOT RUN |
| D-04 | Anonymous direct private Storage URL/object request and expired signed URL | Direct access denied; signed URL expires at configured TTL; service key never appears | NOT RUN |
| D-05 | Public preview and paid item for same product | Preview is public only when configured; paid object/text/link remains buyer-only | NOT RUN |
| D-06 | Authorized text, external link/embed, missing object path, wrong bucket config | Text is private/no-store; link redirects only after entitlement; missing/misconfigured items fail safely; `store-public` cannot be used for private files | NOT RUN |
| S-01 | Replace sales-page blocks with valid payload, invalid product, duplicate product, and forced mid-call failure | Valid replacement is atomic; invalid payload leaves old blocks; no partial block set; page metadata behavior is documented | NOT RUN |

## 10. Final recommendation and change record

**Recommendation: NO-GO.** Do not apply `0011`–`0015`, create commerce buckets, configure commerce webhooks, or enable purchase/download flows against the connected project yet.

The branch contains only targeted source/schema hardening for identified payment lock-order defects:

- `5135ff1` — serializes refund processing in the same order-then-payment lock order as capture settlement;
- `8cf2642` — moves failed-payment event/payment/order bookkeeping into a transactionally locked `store_record_failed_payment` RPC and updates the webhook path to use it.

Both commits were pushed only to `origin/arena/ed4bba0c-nexzenstudio`. No Supabase migration was applied. The code/source checks are green, but skipped live tests remain skipped and the remote migration/schema evidence is incomplete. A future conditional GO requires the artifacts, isolated staging run, and complete matrix evidence above.
