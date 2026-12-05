# NexZen Studio Digital Store — Migration, Staging, and Release Audit

**Audit date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Repository base commit:** `dae578b1ca060a6f30858deb33981bd71cf6a86f` (`Add files via upload`)
**Prior Preview baseline deployment:** `cc0642deff4702623cf283404dd09f3414ad8bcd` (`fix: gate preview store fallback safely`)
**Decision:** **NO-GO for remote migration application or commerce activation**

This is the primary deliverable for the independent Store preparation work. It records what is known, what is not known, the exact local migration dependencies, the safe staging bootstrap, the source-referenced environment variables, read-only verification SQL, the staging test plan, and the final PR gate.

No production Supabase object, production setting, production row, Storage bucket, Auth setting, provider setting, migration ledger, or secret was changed. No remote migration was executed. No paid infrastructure was created.

## 1. Prioritized outcome

### Completed baseline

- Preview fallback is gated by `VERCEL_ENV === 'preview' && STORE_ALLOW_MOCK_FALLBACK === 'true'`.
- Production cannot activate the mock fallback through that flag.
- Local TypeScript, ESLint, production build, contract tests, and `git diff --check` passed.
- The Preview deployment for `cc0642d` completed successfully, including Vercel Preview Comments with no unresolved feedback.
- The connected Supabase project was inspected only through read-only operations.
- Added `tests/store-compatibility-contracts.test.mjs`, a local static guard for CMS non-interference, server-side ON/OFF gating, and private Storage boundaries.
- The latest local suite reports **31 passed, 5 explicitly skipped, 0 failed**; the five skips are the documented real-database/provider/Auth/Storage tracks below. The exact validation commands and result are recorded in §6.4.
- The final review added deterministic coupon math, sales-page link-isolation, managed-path, coupon-idempotency ordering, and guest-claim enumeration regression coverage. These local checks do not substitute for blocked isolated-staging verification.
- Local syntax/static checks, TypeScript, lint, production build, and `git diff --check` remain required release checks; none substitutes for the blocked isolated-staging verification.

### P0 blockers before a real Store staging run

1. **The connected Supabase project is not an approved isolated staging target.** Treat ref `yeuadgcepwrjnnnsfldk` as protected existing CMS infrastructure and do not apply Store SQL to it.
2. **Migration `0009` is unresolved.** No original SQL, provenance, commit, tag, accessible CI artifact, or backup artifact was found in the inspected sources. Do not invent, replace, renumber, or mark it applied.
3. **The exact SQL for remote `0005`–`0010` is unavailable.** Remote names/timestamps are evidence of ledger metadata, not SQL checksums or dependency proof. Local `0004_admin_cms_upgrade.sql` is not equivalent evidence for remote `0004_security_hardening`.
4. **All 25 Store tables checked in the connected project are absent.** The local `0011`–`0016` files are prepared SQL, not a reconciled or remotely tested chain.
5. **No isolated end-to-end staging run has passed.** Admin, product, bundle, coupon, buyer-access, private-download, Auth, Storage, Razorpay Test Mode, and guest-email scenarios remain not run.
6. **Current Auth configuration is not staging configuration.** The observed project has a localhost site URL and an existing production Vercel URL allow-list; do not change it as part of this audit.
7. **Vercel encrypted environment values could not be inspected.** The Vercel CLI returned `login_required`; the names and scope checklist below is complete, but actual Preview values still require an authorized project owner.
8. **No real staging checkout run has passed.** Page-aware checkout gating is implemented in the working tree: sales-page links carry `sales_page`, order creation revalidates the page/product-grid/product linkage, unpublishing a page blocks that context, and direct `/p/[slug]` checkout remains independent. A product query still requires `status = 'published'` for every checkout route. These are static/source results only until isolated staging exercises the shared-page, page-unpublish, direct-checkout, and product-archive matrix.

### Remaining non-blocking preparation

- Razorpay Test Mode keys and webhook verification can be added later; they are not required to prepare the schema, admin/catalog UI, coupon model, or read-only verification.
- Resend and `STORE_EMAIL_FROM` are needed only for guest-claim email delivery. They are not required for the mock Preview UI or authenticated admin/catalog tests.
- A Supabase staging project/database, a Supabase branch, or another isolated database may incur plan cost. None was created; explicit cost approval is required before provisioning paid infrastructure.

## 2. Evidence boundary and current remote observations

### Connected project inspected read-only

- Project: `nexzenstudio`
- Ref: `yeuadgcepwrjnnnsfldk`
- Region: `ap-south-1`
- Health observed: `ACTIVE_HEALTHY`
- PostgreSQL observed: `17.6.1`

Remote metadata confirms the project is healthy, but this review must keep a strict evidence boundary: the available connector calls exposed project health, migration names/timestamps, and Auth configuration, not a complete live PostgreSQL catalog dump. The statements below therefore distinguish prior/available metadata evidence from facts that remain unverified in this pass.

**Observed/previously recorded remote baseline:** the public schema was reported to contain 18 CMS base tables: `admins`, `analytics`, `apks`, `blogs`, `categories`, `comments`, `downloads`, `gallery`, `games`, `image_prompts`, `likes`, `prompts`, `resources`, `settings`, `tags`, `tools`, `video_prompts`, and `views`; the inspected CMS tables were reported with RLS enabled and not forced-RLS. No `store_*` table, Store routine, Store policy, or `store-*` Storage bucket was found in that prior targeted catalog audit. This is not a newly executed SQL result, and no SQL was executed during this review.

**Not established remotely under the current restriction:** exact CMS columns, constraints, indexes, policies, table grants, function bodies/ACLs, trigger definitions, Storage object policies, bucket rows/settings, or Store absence/parity by a fresh SQL catalog query. `docs/staging-readonly-verification.sql` remains an unexecuted artifact. The required read-only evidence package must be collected by an authorized owner/operator through an approved metadata or schema-export path before any application decision.

Observed extensions were previously recorded as `pgcrypto`, `pg_trgm`, `pg_stat_statements`, `uuid-ossp`, `plpgsql`, and `supabase_vault`. This supports `gen_random_uuid()` and trigram indexes in the previously observed project, but the same must be checked in the future staging target.

The current remote `public.is_admin()` definition is:

- zero arguments;
- SQL language, `STABLE`, `SECURITY DEFINER`;
- `search_path = public`;
- owner `postgres`;
- ACL grants `EXECUTE` to `authenticated` and `service_role` plus the owner; no `anon`/`PUBLIC` grant was observed;
- body checks whether `public.admins.id = auth.uid()` through the unqualified `admins` reference.

The current Auth configuration was read without changing it: email enabled, phone disabled, signup enabled, email auto-confirm disabled, anonymous users disabled, JWT expiry 3600 seconds, refresh-token rotation enabled, `site_url` set to `http://localhost:3000`, and the existing URI allow-list contains the production Vercel origin. This is evidence for staging planning only, not permission to edit the project.

## 3. Migration ledger and `0009` investigation

### 3.1 Local versus remote inventory

| Sequence | Local repository | Remote migration history observed | Disposition |
|---|---|---|---|
| `0001`–`0003` | Present: `0001_init`, `0002_tools_search`, `0003_gallery_analytics` | Present | Local SQL is available, but remote SQL bodies/checksums were not retrieved. |
| `0004` | Present as `0004_admin_cms_upgrade` | Present as `0004_security_hardening` | Names differ; local file is not proof of remote equivalence. |
| `0005`–`0008` | Absent locally | Present as `published_at_everywhere`, `admin_cms_upgrade`, `lock_is_admin_rpc`, `fix_admin_check_regression` | Exact SQL and provenance unavailable. |
| `0009` | Absent locally | Absent between `0008` and `0010` | **Unresolved; do not fabricate.** |
| `0010` | Absent locally | Present as `0010_categories_tags_publish_parity` | Exact SQL unavailable. |
| `0011`–`0016` | Present locally as prepared Store files | No remote history entry observed | Not applied; do not apply to the connected project. |

Remote ledger timestamps observed for the known entries were:

```text
0001_init                         20260724150406
0002_tools_search                 20260724150416
0003_gallery_analytics            20260724150428
0004_security_hardening           20260724150609
0005_published_at_everywhere      20260727134726
0006_admin_cms_upgrade             20260728065154
0007_lock_is_admin_rpc             20260728065227
0008_fix_admin_check_regression    20260728065738
0010_categories_tags_publish_parity 20260728082925
```

### 3.2 Sources inspected for missing `0009`

- All available local and remote Git branches, tags, and migration-path history.
- `git ls-remote` heads/tags and local unreachable Git blobs from `git fsck`; no `0009` SQL artifact or matching migration history was found.
- Repository `.github` paths; no local GitHub Actions configuration exists.
- Authenticated GitHub API/CLI workflow, artifact, release, tag, and path searches available to this checkout; no usable `0009` artifact surfaced.
- Connected Google Drive searches for full-text `0009`, `store_products`, and `nexzen`; no matching migration artifact was returned. Broad `nexzen` results were unrelated PDFs.
- Existing local evidence guides and prior schema/migration reports.

This is evidence of absence in the inspected sources, not proof that no external backup, protected CI artifact, deployment bundle, dashboard SQL history, or owner-held copy exists. The correct current disposition is **“artifact not found; `0009` unresolved.”** The owner must supply provenance before any migration-ledger repair or Store rollout decision.

## 4. Migration dependency report (`0001`–`0016`)

### 4.1 Dependency and execution map

| File | Dependencies | Main objects and behavior | Transaction / repeatability | Gate |
|---|---|---|---|---|
| `0001_init.sql` | `auth.users`, `pgcrypto`/`gen_random_uuid()` | CMS tables, RLS, public-read policies, admin policies, `is_admin()` | No outer transaction; several dynamic `CREATE POLICY` statements are not rerunnable. | Must match the authoritative remote CMS baseline. |
| `0002_tools_search.sql` | `0001`; `pg_trgm` | `tools`, RLS, trigram indexes | No outer transaction; policies are not guarded. | Requires the exact remote `tools` shape. |
| `0003_gallery_analytics.sql` | `0001`; `analytics` | `gallery`, RLS, three analytics views | No outer transaction; views use `CREATE OR REPLACE`. | Requires the exact remote analytics shape. |
| `0004_admin_cms_upgrade.sql` | `0001`–`0003` tables | Adds CMS columns/indexes and backfills `published_at`; inserts the singleton settings row. | Anonymous statements/DO block; mostly idempotent through `IF NOT EXISTS`/upsert, but it **updates existing content rows**. | Not interchangeable with remote `0004_security_hardening`. |
| `0005`–`0010` | Unknown from available SQL | Remote CMS evolution, admin helper hardening, publish parity, and the unresolved number gap according to names only. | Cannot honestly classify from names. | Obtain original SQL or owner-approved schema/provenance package. |
| `0011_store_catalog.sql` | `auth.users`, `pgcrypto` | Products, bundle components, features, delivery items, shared timestamp trigger, catalog RLS. Store admin paths are service-role-only; application authorization is `requireStoreAdmin()`. | `BEGIN`/`COMMIT`; tables, policies, and triggers are not generally rerunnable. | First Store migration after a verified CMS baseline. |
| `0012_store_sales_pages.sql` | `0011`, especially `store_products` and `store_touch_updated_at()` | Sales pages, blocks, product links, public/service-role RLS. | Transactional; `CREATE TRIGGER` statements are not guarded. | Must follow `0011`. |
| `0013_store_access_storage.sql` | `0011`, `auth.users`, `storage.buckets`, `storage.objects` | Customers, access, access events, guest tokens/sessions/rate limits, rate-limit RPC, two buckets, Storage RLS. Store admin and private Storage reads are service-role-only. | Transactional; bucket rows use `ON CONFLICT DO NOTHING`, which can hide incompatible existing bucket settings. | Requires Storage preflight and exact bucket compatibility check. |
| `0014_store_payments_entitlements.sql` | `0011` and `0013` | Orders, immutable order items, payment attempts/events, refunds, entitlements, buyer/service-role RLS. | Transactional; browser insert policies are intentionally absent. | Must follow access/customer tables. Razorpay is not needed to create the schema, but is needed for live payment tests. |
| `0015_store_commerce_hardening.sql` | `0011`–`0014` | Payment-attempt relationship, bundle snapshots, checkout idempotency, monotonic status triggers, server-only settlement/refund/claim/sales-page RPCs. | Transactional; selected old constraint/triggers are explicitly dropped/replaced; new tables/triggers are not all rerunnable. | Requires exact preceding definitions and a PostgreSQL staging run. |
| `0016_store_operations.sql` | `0011`–`0015` | Coupons/redemptions, coupon reservation/release, analytics ledger, store settings, settings trigger. | Transactional; adds columns to `store_orders`; one trigger is dropped/recreated. | Final prepared Store migration; must follow all prior Store files. |

### 4.2 Safe forward order

For a future isolated staging target, the prepared Store order is:

```text
verified CMS baseline / Auth / extensions / Storage preflight
  -> 0011_store_catalog.sql
  -> 0012_store_sales_pages.sql
  -> 0013_store_access_storage.sql
  -> 0014_store_payments_entitlements.sql
  -> 0015_store_commerce_hardening.sql
  -> 0016_store_operations.sql
  -> read-only verification after every step
```

`0012` and `0013` are separately dependent on `0011`, but the complete release must retain the numbered order because `0015` uses sales-page and access objects and `0016` depends on all prior commerce objects. Do not run a later file to “fill” the `0009` gap.

### 4.3 Conflicts and compatibility checks

- `store_touch_updated_at()` is created in `0011` and replaced in `0013` and `0014`. The signature is intentionally stable; applying these files out of order is unsafe.
- `0015` drops `store_payments_order_id_provider_order_id_key` so one Razorpay order can have multiple payment attempts. Before applying in staging, verify the old constraint exists if the baseline claims it does, and record any duplicate provider-order rows.
- `0015` drops/recreates the three monotonic state triggers. `0016` drops/recreates the failed-order coupon trigger. These are controlled replacements, not evidence that the migrations are generally rerunnable.
- Most Store tables, policies, and triggers use bare `CREATE` rather than `IF NOT EXISTS`; a retry after partial success will normally fail. Use the migration tool’s single-run ledger and a disposable staging target, not ad-hoc reruns.
- `0013`’s bucket inserts leave an existing bucket untouched. A bucket with the right name but wrong `public`, size, or MIME settings would pass the insert and fail later at runtime unless preflight rejects it.
- Buyer-facing Store RLS tables use `auth.uid()`; Store administration and private Storage reads use server-only service-role paths after application authorization. The existing `public.is_admin()` helper remains part of the CMS baseline but is not required by the Store policies. Verify Store table grants and service-role ACLs before staging.
- Table grants are separate from RLS. The existing project grants broad table privileges to `anon`/`authenticated` on CMS and Storage relations, with RLS providing the row boundary. The future staging verification must inspect both grants and policies; do not treat a policy list alone as sufficient.

### 4.4 Destructive or data-changing operations

No local migration contains `DROP TABLE`, `TRUNCATE`, or `DROP COLUMN`. The following operations are still consequential:

| File / object | Operation | Safety treatment |
|---|---|---|
| `0004_admin_cms_upgrade.sql:12-35` | Backfills `published_at` for every existing row whose status is `published` and timestamp is null. | Data mutation; never run against protected production as a reconciliation shortcut. |
| `0015:11-14` | Drops the old order/provider uniqueness constraint. | Broadens payment-attempt cardinality; verify and document the pre-state. |
| `0015` monotonic triggers | Drops/recreates three triggers. | Preserve the final trigger definitions and verify state-transition tests. |
| `0015:1179` | `store_replace_sales_page_blocks()` deletes all blocks for a page and rebuilds them in one transaction. | Server-only, admin-authorized, atomic; test invalid payload rollback and concurrent calls. |
| `0016:88-94` | `store_release_coupon_reservation()` deletes a failed-order redemption and decrements the counter. | Only failed-order reservation release; test duplicate/replay and counter invariants. |
| Foreign keys | Catalog features/delivery rows and sales blocks cascade from their parents; commerce rows mostly use `RESTRICT`; actor references use `SET NULL`. | Archive products/orders rather than deleting; verify audit rows survive. |

## 5. Required schema and security inventory

### 5.1 Existing CMS baseline that staging must preserve

The baseline must include the existing CMS tables and the remote-only columns/policies introduced by `0005`–`0010`, not merely the local `0001`–`0004` files:

```text
admins, categories, tags, prompts, image_prompts, video_prompts,
games, apks, blogs, resources, downloads, likes, views, comments,
analytics, settings, tools, gallery
```

The Store migrations do not alter these CMS tables or `resources.file_url`. A clean staging project must reproduce the CMS schema through an authoritative export or approved baseline, while production data remains in the protected project.

### 5.2 Store tables: all 25 expected objects

**Catalog (`0011`):**

```text
store_products
store_product_components
store_product_features
store_product_delivery_items
```

**Sales pages (`0012`):**

```text
store_sales_pages
store_sales_page_blocks
store_sales_page_block_products
```

**Access and guest claims (`0013`):**

```text
store_customers
store_product_access
store_product_access_events
store_guest_claim_tokens
store_guest_claim_sessions
store_guest_claim_rate_limits
```

**Payments and entitlements (`0014`):**

```text
store_orders
store_order_items
store_payments
store_refunds
store_payment_events
store_entitlements
```

**Commerce hardening (`0015`):**

```text
store_order_item_components
store_checkout_idempotency
```

**Operations (`0016`):**

```text
store_coupons
store_coupon_redemptions
store_analytics_events
store_settings
```

A prior targeted catalog audit reported `exists = false` for every one of the 25 expected names in the connected project. Because no fresh SQL/catalog query was run during this review, treat that as recorded prior evidence rather than a newly verified observation. It remains consistent with the no-go decision and is not a reason to apply the files there.

### 5.3 Required functions

The eventual staging schema must contain:

```text
public.is_admin()
public.store_touch_updated_at()
public.store_consume_guest_claim_rate_limit(text, integer, integer)
public.store_prevent_order_item_mutation()
public.store_prevent_order_item_component_mutation()
public.store_enforce_monotonic_commerce_state()
public.store_claim_checkout_idempotency(text, text, text, integer)
public.store_bind_checkout_idempotency(text, text, text, uuid)
public.store_grant_entitlement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, text, text, text, jsonb)
public.store_record_failed_payment(text, text, text, text, bigint, text)
public.store_settle_captured_payment(text, text, text, text, bigint, text, boolean, jsonb)
public.store_revoke_entitlement(uuid, uuid, text)
public.store_record_refund_event(text, text, bigint, text)
public.store_consume_guest_claim(text, text, timestamptz)
public.store_replace_sales_page_blocks(uuid, jsonb)
public.store_release_coupon_reservation(uuid)
public.store_reserve_coupon(text, uuid, uuid, bigint, bigint)
public.store_release_coupon_after_failed_order()
public.store_touch_settings_updated_at()
```

The first, third, and all `0015`/`0016` business RPCs are the important function-signature dependencies. Verify identity arguments, owner, `SECURITY DEFINER`, `search_path`, ACL, and body hash/definition in staging; a same-named function is not enough.

### 5.4 Required triggers

```text
store_products_touch_updated_at
store_product_features_touch_updated_at
store_delivery_items_touch_updated_at
store_sales_pages_touch_updated_at
store_sales_page_blocks_touch_updated_at
store_customers_touch_updated_at
store_product_access_touch_updated_at
store_order_items_immutable_update
store_orders_touch_updated_at
store_payments_touch_updated_at
store_order_item_components_immutable_update
store_orders_monotonic_state
store_payments_monotonic_state
store_refunds_monotonic_state
store_release_coupon_after_failed_order
store_settings_touch_updated_at
```

The immutable order-item triggers must remain active even for service-role writes; server code must create order snapshots once and never mutate them. The monotonic triggers must permit only the transitions encoded in `0015`.

### 5.5 RLS policies

**CMS baseline:** local `0001` creates admin-all policies for the CMS tables, public published-read policies for `prompts`, `image_prompts`, `video_prompts`, `games`, `apks`, `blogs`, and `resources`, and public reads for `categories`, `tags`, and `settings`; local `0002` adds `tools_public_read`/`tools_admin_all`; local `0003` adds `gallery_public_read`/`gallery_admin_all`. Prior remote evidence reported corresponding CMS policies, but exact remote definitions and grants are unavailable without an approved catalog/schema export. Do not treat the local files or policy names as proof of remote parity.

**Catalog and sales pages:**

```text
public reads: store_products_public_read,
  store_product_components_public_read, store_product_features_public_read,
  store_sales_pages_public_read, store_sales_page_blocks_public_read,
  store_sales_page_products_public_read
service-role only: store_products_admin_all,
  store_product_components_admin_all, store_product_features_admin_all,
  store_delivery_items_admin_all, store_sales_pages_admin_all,
  store_sales_page_blocks_admin_all, store_sales_page_products_admin_all
```

Public page/product policies require the page/product to be published. `store_product_delivery_items` gets its public-preview and authenticated-buyer read policies in `0013`; those buyer reads remain scoped to an active customer access row and published product.

**Access and Storage-facing delivery:**

```text
buyer/public reads: store_customers_buyer_read, store_product_access_buyer_read,
  store_delivery_items_public_preview,
  store_delivery_items_authenticated_buyer_read
service-role only: store_customers_admin_all, store_product_access_admin_read,
  store_product_access_admin_insert, store_product_access_admin_update,
  store_access_events_admin_read, store_access_events_admin_insert
```

Guest token, guest session, and rate-limit tables intentionally have no browser-facing policy. Store access and delivery reads require the authenticated user to map through `store_customers.user_id`; guest claim and signed-download paths stay server-side.

**Payments and entitlements:**

```text
buyer reads: store_orders_buyer_read, store_order_items_buyer_read,
  store_entitlements_buyer_read
service-role only: store_orders_admin_read, store_orders_admin_update,
  store_order_items_admin_read, store_payments_admin_read,
  store_payments_admin_update, store_refunds_admin_read,
  store_payment_events_admin_read, store_entitlements_admin_read,
  store_entitlements_admin_update
```

There are deliberately no browser insert policies for orders, order items, payments, refunds, payment events, or entitlements. The server creates/updates these only after its own authorization, provider verification, and idempotency checks.

**Hardening and operations:**

- `store_order_item_components` and `store_checkout_idempotency` have RLS enabled but no client policies; they are service-role/server-only.
- `store_coupons_admin_all`, `store_coupon_redemptions_admin_read`, `store_analytics_events_admin_read`, and `store_settings_admin_all` are service-role-only.
- Storage policies are listed below because they live on `storage.objects`, not public Store tables.

### 5.6 Storage buckets and object policies

`0013` prepares two isolated buckets:

| Bucket | Public | Limit | Allowed content |
|---|---:|---:|---|
| `store-public` | `true` | 10 MiB | PNG, JPEG, WebP, AVIF, GIF image assets |
| `store-private` | `false` | 500 MiB | PDF, ZIP, text/Markdown, Office documents, MP4, QuickTime |

Required object policies:

```text
store_public_assets_read
store_private_assets_admin_read
```

There is intentionally no direct buyer `SELECT` policy for `store-private`. The protected download route rechecks a current `store_product_access` row and active `store_entitlements` row, then creates a five-minute signed URL. This is verified from local migration and route source, not from live Storage policy execution. Verify that an existing bucket with either name has exactly compatible visibility, size, and MIME settings before applying any future staging migration. Never point `STORE_PRIVATE_BUCKET` at `store-public`.

### 5.7 Auth configuration required for staging

Auth is platform configuration, not a SQL migration. In an isolated staging project, configure and verify without touching the connected project:

1. Set the staging `site_url` to the exact staging origin.
2. Allow-list the staging origin and `/auth/callback`; add a specific Preview origin only when it is intentionally used for Auth tests. Do not use a broad wildcard.
3. Keep phone and anonymous sign-in disabled unless a separately approved feature needs them.
4. Decide whether staging buyer signup is enabled. For admin-only tests, create/invite a staging Auth user and map that exact `auth.users.id` into `public.admins`; the `admins.email` value is informational, while authorization is by ID.
5. Keep email confirmation behavior explicit. The observed project has email enabled and auto-confirm disabled; test the confirmation path with a staging mailbox or use a pre-confirmed staging fixture approved by the owner.
6. Remember that `RESEND_API_KEY` sends the application’s guest-claim email; it does **not** configure Supabase Auth confirmation/magic-link delivery. Auth SMTP/provider settings are separate.
7. Do not enable OAuth providers, change production redirects, or copy production Auth users as part of this task.

## 6. `SECURITY DEFINER` and grant review

### 6.1 Function-by-function result

| Function | Source | Expected execute grant | Review result |
|---|---|---|---|
| `is_admin()` | `0001`; hardened in the remote baseline | `authenticated` and `service_role`; owner; no anon/public | CMS baseline helper only; current Store policies do not call it. Preserve the remote CMS definition and ACL while verifying Store service-role/table policy ACLs separately. |
| `store_consume_guest_claim_rate_limit(text, integer, integer)` | `0013` | `service_role` only | Explicit `REVOKE` from `public`, `anon`, and `authenticated`, then grant to `service_role`. Atomic row lock is appropriate. |
| `store_claim_checkout_idempotency(text, text, text, integer)` | `0015` | `service_role` only | Explicitly restricted; validates hash/key lengths and locks the claim row. |
| `store_bind_checkout_idempotency(text, text, text, uuid)` | `0015` | `service_role` only | Explicitly restricted; binds only the matching unexpired request hash. |
| `store_grant_entitlement(...)` | `0015` | `service_role` only | Explicitly restricted; advisory-locks customer/product, validates grant identity, and records access events. Caller controls trusted actor/metadata, so it must not be exposed to a browser. |
| `store_record_failed_payment(...)` | `0015` | `service_role` only | Explicitly restricted; locks and validates the local order/payment identity. Provider signature verification remains a route responsibility. |
| `store_settle_captured_payment(...)` | `0015` | `service_role` only | Explicitly restricted; requires the caller to pass `p_signature_verified = true`, validates amount/currency/snapshot, and grants access transactionally. The route/webhook must establish that truth before calling it. |
| `store_revoke_entitlement(uuid, uuid, text)` | `0015` | `service_role` only | Explicitly restricted; accepts an actor UUID but does not independently prove that actor is an admin. The server action must call `requireStoreAdmin()` first; current admin action does so. |
| `store_record_refund_event(...)` | `0015` | `service_role` only | Explicitly restricted; validates payment/refund identity and atomically updates refund/payment/order/access state. The caller must accept only verified provider events or approved admin operations. |
| `store_consume_guest_claim(text, text, timestamptz)` | `0015` | `service_role` only | Explicitly restricted; consumes a live token and inserts a guest session in one transaction. |
| `store_replace_sales_page_blocks(uuid, jsonb)` | `0015` | `service_role` only | Explicitly restricted and atomic, but intentionally deletes/rebuilds all blocks for a page. Caller must authenticate/authorize the admin and validate the payload. |
| `store_release_coupon_reservation(uuid)` | `0016` | `service_role` only | Explicitly restricted; deletes only the failed-order reservation and decrements the counter. |
| `store_reserve_coupon(...)` | `0016` | `service_role` only | Explicitly restricted; locks the order/coupon and validates server-computed discount values. |
| `store_release_coupon_after_failed_order()` | `0016` trigger function | `service_role` only | **Fixed:** the migration now explicitly revokes `EXECUTE` from `public`, `anon`, and `authenticated`, then grants `EXECUTE` only to `service_role`. The trigger remains the only intended invocation path; the function calls the already restricted `store_release_coupon_reservation(uuid)`. |

The non-`SECURITY DEFINER` trigger helpers (`store_touch_updated_at`, immutability helpers, monotonic-state helper, and `store_touch_settings_updated_at`) still need trigger-definition and ownership verification, but they are not privilege-escalation RPCs.

### 6.2 Definer hardening and admin authorization findings

- **Fixed in the prepared migrations:** all 13 Store `SECURITY DEFINER` functions across `0013`, `0015`, and `0016` now pin `search_path = pg_catalog, public, pg_temp`. Store relation references, Store function calls, `%rowtype` references, function declarations, and trigger invocations in the hardened paths are explicitly schema-qualified with `public.`; `pg_temp` is last and no untrusted schema is searched.
- Migrations `0011`, `0012`, and `0014` contain no `SECURITY DEFINER` function. Their timestamp/immutability/transition helpers remain non-definer trigger functions; this review did not broaden their grants or convert them to definers.
- **Ownership:** the SQL does not transfer function ownership. The future migration executor must be a trusted database owner (normally `postgres`/the approved Supabase migration owner), and the read-only verification now reports the owner and fails its `security_regression_pass` result for a missing routine, untrusted owner, unsafe path, or unexpected ACL. The connected project has no Store routines, so no live Store owner can be claimed here.
- The current remote `is_admin()` owner is `postgres`, and its ACL excludes `anon`/`PUBLIC`. Preserve that CMS posture. Store server actions must continue to authorize through `requireStoreAdmin()`; do not broaden any helper or Store service-role path to anonymous callers.
- Store administration policies are explicitly scoped to `service_role`; authenticated browsers receive only the intended public/buyer reads. `requireStoreAdmin()` is the application authorization boundary before the server-only service-role client is used. Existing CMS policies and tables are untouched.
- Server actions currently use `requireStoreAdmin()` before manual grants, revocations, product, page, coupon, asset, and refund administration. Webhook and checkout RPCs are server-only and must remain inaccessible to browser clients. The `SECURITY DEFINER` functions remain service-role-only because the definer owner can operate beyond ordinary caller RLS; callers must establish provider verification or admin authorization before invoking them.
- No existing CMS RLS policy, table grant, Storage policy, or object was weakened or changed by this hardening. Store admin writes and private Storage reads are not available to authenticated browser clients. RLS and grants must still be verified together: `SECURITY DEFINER` is not a substitute for row policies, and row policies are not a substitute for routine/table ACLs.

### 6.3 Security blocker resolution record

The two prior local hardening blockers were reviewed and resolved in the prepared local SQL; this is **not** evidence that they are applied remotely:

1. `store_release_coupon_after_failed_order()` was inspected as a trigger function. Its `SECURITY DEFINER` body has the locked path `pg_catalog, public, pg_temp`, calls only `public.store_release_coupon_reservation(new.id)`, and now has the exact ACL:

   ```sql
   revoke all on function public.store_release_coupon_after_failed_order() from public, anon, authenticated;
   grant execute on function public.store_release_coupon_after_failed_order() to service_role;
   ```

2. The 12 other Store definers were inspected for the same path/reference/ACL contract. Every one has explicit revocation from `public`, `anon`, and `authenticated` and an explicit `service_role` execute grant. No Store definer was added in `0011`, `0012`, or `0014`.
3. The security regression test statically enumerates all 13 expected routines, parses each function body, rejects unqualified `store_*` references, checks the safe path, checks the exact function-signature ACL statements, and rejects unreviewed definers in the remaining Store migrations.
4. `docs/staging-readonly-verification.sql` now includes a read-only catalog query that reports each expected routine's owner, `SECURITY DEFINER` flag, pinned path, `service_role` execute grant, untrusted-role execute flags, and a `security_regression_pass` boolean. It has not been run against the connected project because that project has no Store schema and remote execution remains out of scope.

### 6.4 Local validation of the hardening

- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed; Next.js emitted only the existing edge-runtime static-generation warning.
- `node --test tests/*.mjs` — **31 passed, 5 explicitly skipped** for unavailable live staging/provider fixtures, 0 failed.
- `node --check tests/store-security-contracts.test.mjs`, `node --check tests/store-operations-contracts.test.mjs`, `node --check tests/store-compatibility-contracts.test.mjs`, `node --check tests/store-sales-page-gating.test.mjs`, and `node --check tests/store-behavior.test.mjs` — passed.
- Static migration security scan — passed for exactly 13 Store `SECURITY DEFINER` functions, each with the pinned path and no unqualified `store_*` body reference.
- `git diff --check` — passed for the working-tree patch.
- A standalone PostgreSQL parser (`pglast`) accepted all six Store migration files (0011–0016); no `psql`/PostgreSQL execution was available and no SQL was sent to Supabase. The parser does not validate PL/pgSQL function bodies, extension/schema compatibility, migration ordering against the remote ledger, or runtime constraints; isolated PostgreSQL staging remains required.

## 7. Clean staging bootstrap plan that preserves production CMS

### Phase A — freeze and choose the target

1. Keep the connected project read-only. Do not run `supabase db push`, `migration up`, `migration repair`, `db reset`, Dashboard Apply/Repair/Restore, or Store SQL there.
2. Obtain owner-approved original SQL/evidence for remote `0005`–`0010`, or explicitly record an owner-approved “unresolved/out-of-band” baseline decision. Never manufacture `0009`.
3. Choose one isolated target: a separate Supabase project/database, an approved isolated branch, or a local disposable Supabase/Postgres instance for SQL-only testing. Report and obtain approval for any paid branch/project.
4. Keep the target’s Supabase URL, service-role key, Auth users, Storage objects, and Vercel variables entirely separate from production.

### Phase B — reproduce only the CMS baseline

5. Prefer an owner-approved schema-only export/restore of the existing CMS baseline into the isolated target. If content parity is needed, use a sanitized/approved fixture export; do not copy production rows by default.
6. Verify the 18 CMS tables, remote CMS columns, RLS, `is_admin()` definition/ACL, extensions, and Storage baseline before Store SQL. The local `0001`–`0004` files may be useful design references but are not a substitute for the missing remote artifacts. Under this task’s restriction, use an owner-supplied schema/catalog export or approved metadata evidence; do not run the companion SQL from this branch against the protected project.
7. Create a staging-only Auth admin user, then add its exact Auth ID to the staging `admins` table through an approved protected bootstrap. Confirm a non-admin Auth user cannot reach `/admin` or write CMS data.

### Phase C — apply Store SQL only after approval

8. Run the read-only preflight in [`staging-readonly-verification.sql`](./staging-readonly-verification.sql). It must show no pre-existing Store objects unless the owner has explicitly reconciled them, compatible bucket names/settings, and the required baseline function.
9. After explicit staging approval, apply the approved out-of-band transaction bundle `docs/release/store-migrations-0011-0016-transaction.sql` once. It contains the six Store bodies in order and must be executed with `psql`, not Supabase CLI migration history. Capture the migration ledger and stop on the first error; do not rerun a failed transaction blindly.
10. Run the same read-only verification after each file. Confirm object counts, function signatures/ACLs, triggers, RLS policies, table grants, Storage metadata, and Auth settings.
11. Seed only synthetic staging fixtures: one published single product, one draft, one archived product, two published component products, one bundle, delivery items for preview/text/link/file, one coupon, one admin, one authenticated buyer, and one guest purchase identity. Never use production payment/email/customer data.

### Phase D — connect Preview to staging

12. Configure Vercel Preview with the staging Supabase values and `STORE_ALLOW_MOCK_FALLBACK=false` for real integration tests. Use `STORE_ALLOW_MOCK_FALLBACK=true` only for the already-accepted database-independent Preview UI smoke test.
13. Set the staging Auth URL/allow-list and `NEXT_PUBLIC_SITE_URL` to the exact staging origin. Use Test Mode Razorpay and staging email only when those test tracks are approved.
14. Run the test plan below, capture request/provider IDs and sanitized database evidence, and clean the staging fixtures after the run.

### Production-preservation invariant

The bootstrap is safe for the existing CMS only if every database command targets the isolated staging ref, Store names remain `store_*`, Store buckets remain `store-public`/`store-private`, existing CMS/media tables are not altered, and no production Auth/Storage/settings/provider configuration is reused or edited.

### Staging deployment and rollback

- **Deploy:** after owner approval, create or select an isolated staging target, capture its project/ref and cost, run the read-only preflight, execute the approved out-of-band Store transaction bundle once, capture the migration ledger/catalog evidence, configure only staging environment values with `STORE_ENABLED=false`, and deploy the current branch to a Preview/staging deployment with `STORE_ALLOW_MOCK_FALLBACK=false`. Use Razorpay Test Mode and an approved staging sender only.
- **Application rollback:** if a Preview build fails, point the staging deployment back to the last known-good branch/commit. Do not roll the database backward by guessing or by replaying a partial migration. Keep the Store schema forward-compatible and preserve the failed deployment logs.
- **Database rollback:** these Store files intentionally have no general down-migrations. Before applying them, take an isolated staging schema/data backup or use a disposable staging project. If a migration fails, stop, save the exact error and ledger state, restore the isolated snapshot or discard/recreate that staging target, then apply a reviewed corrected forward plan. Never use production as the rollback target.
- **Cleanup:** after evidence capture, remove synthetic staging rows, Storage objects, Auth users, provider test artifacts and staging variables through the approved staging cleanup procedure. Re-run the read-only verification; production CMS, settings, Auth, Storage and payment configuration must remain untouched.

## 8. Vercel Preview environment-variable checklist

These are the exact names referenced by source or the checked-in `.env.example`. Values are intentionally not included.

### 8.1 Immediately required for the accepted Preview fallback baseline

| Name | Scope | Required value/behavior |
|---|---|---|
| `VERCEL_ENV` | Vercel platform-provided | Must be `preview` for the fallback branch to be eligible. Do not spoof it in application code. |
| `STORE_ALLOW_MOCK_FALLBACK` | Preview application variable | Set `true` only for a database-independent Preview UI smoke test. Set `false` or unset for real staging and production. |

Preview fallback does not create orders, call Razorpay, or collect payment data. `NODE_ENV` is platform-provided and may still be `production` on Vercel Preview; it is not a safe fallback gate.

### 8.2 Required for real staging CMS/Store behavior before payment or email

Keep `STORE_ENABLED=false` during schema application, postflight, and integration setup. The same-domain Test lifecycle uses the separate `STORE_TEST_CHECKOUT_ENABLED` flag only after the isolated Test project and runbook checks pass; do not set `STORE_ENABLED=true` in Production.

| Name | Exposure | Purpose and staging rule |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public URL | Existing Production Supabase project URL for the public catalog, Production Auth session and browser/server Production clients. Do not replace it with Test. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public client key | Existing Production anon key for browser/session/Auth clients; never substitute the Test service-role key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only secret | Required only for Production-bound server catalog/legacy Store operations. Never expose to browser code, logs, or client bundles. |
| `STORE_TEST_SUPABASE_URL` | Server-only URL/config | Dedicated Test Supabase project URL; never replace the Production `NEXT_PUBLIC_SUPABASE_URL`. |
| `STORE_TEST_SUPABASE_SERVICE_ROLE_KEY` | Server-only secret | Dedicated Test service-role key for explicit Test commerce, Storage and RPC routes; never expose to browser code, logs, or client bundles. |
| `STORE_TEST_SUPABASE_PROJECT_REF` | Server config | Must match the project ref parsed from `STORE_TEST_SUPABASE_URL` and differ from the configured Production ref. |
| `STORE_PRODUCTION_SUPABASE_PROJECT_REF` | Server config | Must match the existing Production `NEXT_PUBLIC_SUPABASE_URL` project ref. |
| `STORE_TEST_CHECKOUT_ENABLED` | Server config | `false` until isolated Test setup/review; controls only explicit same-domain Test routes. |
| `STORE_TEST_BUYER_EMAILS` | Server-only allowlist | Confirmed Production Auth emails authorized for Test requests; rechecked server-side on every user-facing Test request. |
| `NEXT_PUBLIC_SITE_URL` | Public origin/config | Exact staging/Preview origin used for canonical links and guest-claim URLs. |
| `STORE_ENABLED` | Server config | Keep `false` in Production; the explicit Test routes do not use this legacy Production-bound gate. |
| `STORE_PRIVATE_BUCKET` | Server config | Set exactly to `store-private`; the implemented upload, checkout and download boundaries reject alternate or public buckets. |
| `STORE_GUEST_CLAIM_PEPPER` | Server-only secret | Required for guest-token/session HMACs; source rejects missing values or values shorter than 32 characters. Use a unique staging value. |
| `STORE_GUEST_CLAIM_TTL_SECONDS` | Server config | Guest claim token TTL; source accepts 60–3600 seconds. Set explicitly for deterministic staging tests, e.g. the checked-in default range, without copying a secret. |
| `STORE_GUEST_SESSION_TTL_SECONDS` | Server config | Guest session TTL; source accepts 300–604800 seconds. Set explicitly for deterministic staging tests. |
| `STORE_ALLOW_MOCK_FALLBACK` | Preview/staging config | `false` during real staging tests so missing schema/configuration fails visibly rather than masking it. |

For admin login, product/bundle management, coupon administration, Authenticated buyer tests, and private-download tests, the Supabase, private-bucket, and guest-claim rows above are the immediate application configuration. Guest claim variables are only exercised if the guest-access path is included; they do not replace Supabase Auth configuration.

### 8.3 Razorpay-only variables — do not block independent preparation

| Name | Exposure | Use |
|---|---|---|
| `RAZORPAY_MODE` | Server config | Test Mode only in this release: set `test`; any other value is rejected before provider or commerce work. |
| `RAZORPAY_KEY_ID` | Server config; used to expose the checkout key ID only where intentionally needed | `RAZORPAY_MODE=test` requires an `rzp_test_` key. Live keys are rejected in this release. |
| `RAZORPAY_KEY_SECRET` | Server-only secret | Server API authentication and checkout signature verification; it must be the secret paired with the configured key ID. |
| `RAZORPAY_WEBHOOK_SECRET` | Server-only secret | HMAC verification for Razorpay webhooks. |

These are not needed by the mock Preview fallback, schema audit, admin catalog CRUD, or read-only SQL preparation. Payment tests remain blocked until an explicitly validated Test Mode configuration, webhook configuration, and refund-capable fixtures are provided.

### 8.4 Guest-email-only variables — separate from Razorpay

| Name | Exposure | Use |
|---|---|---|
| `RESEND_API_KEY` | Server-only secret | Application guest-claim email delivery through Resend. |
| `STORE_EMAIL_FROM` | Server config | Verified sender for the application guest-claim email. |

`NEXT_PUBLIC_SITE_URL`, `STORE_GUEST_CLAIM_PEPPER`, and the two guest TTL variables support the guest-claim feature but are not email-provider credentials. Supabase Auth confirmation email delivery is configured separately in Supabase Auth/SMTP.

### 8.5 Platform/runtime names and non-variables

- `NODE_ENV` is read for the guest-session cookie’s `secure` flag; Vercel supplies it. Do not use it to authorize mock fallback.
- `VERCEL_ENV` is read for the Preview fallback gate; Vercel supplies it.
- `RAZORPAY_API` and `STORE_PRODUCT_COLUMNS` are source constants, not environment variables, and should not be added to Vercel.
- No secret value was printed or copied into this document.

## 9. Staging test plan

All rows below are **NOT RUN** in this audit. A passing HTTP response alone is insufficient; record sanitized request IDs, relevant row/status invariants, and screenshots/log evidence. The local contract suite is static source inspection only; it does not prove PostgreSQL, RLS, Storage, Auth, email, or provider behavior.

### Admin and CMS boundary

| ID | Test | Expected result |
|---|---|---|
| A-01 | Anonymous request to `/admin` and `/admin/store` | Redirects to admin login; no Store data or admin mutation. |
| A-02 | Authenticated non-admin user | Can use only permitted buyer surfaces; cannot read/write admin data or invoke admin actions. |
| A-03 | Staging admin Auth user whose exact ID is in `admins` | Login succeeds; admin dashboard and Store admin routes load; `is_admin()` returns true only for that ID. |
| A-04 | Remove/replace the staging admin mapping in a disposable fixture | Existing session loses admin authorization; production CMS is untouched. |

### Products, delivery items, pages, and bundles

| ID | Test | Expected result |
|---|---|---|
| P-01 | Create draft single product with features and ordered delivery items | Server validates title/slug/INR price; draft is not public; feature/item order is preserved. |
| P-02 | Publish with missing buyer-only delivery data, then with valid file/text/link data | Invalid publish is rejected; valid publish exposes only published catalog and configured public preview. |
| P-03 | Draft/archived product public read | Draft and archived products are absent from public catalog/detail/page-product links. |
| P-04 | Create bundle from two published component products; try missing/draft/self component | Only existing published non-self components are accepted; invalid bundle remains unchanged. |
| P-05 | Edit a bundle after creating an order snapshot | Future settlement uses the immutable `store_order_item_components` snapshot, not the edited live component list. |
| P-06 | Delete referenced product or page-linked product | Restrict/error response; archive is the supported lifecycle. Existing CMS/media tables remain unchanged. |
| P-07 | Replace sales-page blocks with valid, invalid, duplicate, and forced-failure payloads | Valid replacement is atomic; invalid/failing replacement leaves the old block set intact. |
| P-08 | Page-aware checkout matrix: unpublish one page, preserve a shared product on another page, direct-buy the still-published product, then archive the product | Page-origin checkout is rejected after page unpublish; the unrelated page remains valid; direct checkout works only while the product is published; archive rejects every route. |

### Coupons

| ID | Test | Expected result |
|---|---|---|
| C-01 | Admin creates valid fixed and percentage coupons | Only admin succeeds; code/discount/date/product constraints are enforced. |
| C-02 | Buyer attempts coupon table read/write or guessed code enumeration through client RLS | No unauthorized coupon data or mutation. |
| C-03 | Reserve coupon on a server-created order with correct/incorrect server-computed amounts | Correct reservation increments once; tampered subtotal/discount is rejected. |
| C-04 | Concurrent reservations at the redemption limit | Coupon row lock prevents over-redemption; counts and redemptions remain consistent. |
| C-05 | Mark reserved order failed and replay failure | One reservation is released and the count returns exactly once; paid/refunded reservations remain auditable. |
| C-06 | Reuse a coupon for the same customer after a successful redemption | Rejected by the customer uniqueness rule. |

### Buyer access and entitlements

| ID | Test | Expected result |
|---|---|---|
| B-01 | Authenticated buyer with active entitlement opens library | Only that buyer’s active access/orders/entitlements are visible. |
| B-02 | Admin manual grant with short/valid reason and migration grant with/without approval reference | Short/missing audit fields fail; valid grant records actor, reason, source, and idempotent grant key. |
| B-03 | Guest claim request for an email with and without a purchase | Same generic outward behavior; no purchase enumeration; rate-limit key is hashed. |
| B-04 | Guest claim link scanner-like `GET`, explicit claim `POST`, replay, expired/malformed token | GET does not consume; explicit POST creates one HTTP-only SameSite session; replay/expiry fails safely. |
| B-05 | Revoke one entitlement while another active entitlement covers the same product | Entitlement is revoked; product access remains active while another grant exists. |
| B-06 | Revoke the last active entitlement | Access becomes revoked and an audit event records actor/reason. |

### Private downloads and Storage

| ID | Test | Expected result |
|---|---|---|
| D-01 | Anonymous direct access to `store-private` object | Denied; no object bytes or signed URL. |
| D-02 | Buyer with active access downloads buyer-only file | Fresh access plus entitlement checks pass; only a five-minute signed URL is returned; service key is never exposed. |
| D-03 | No entitlement, revoked entitlement, revoked access, expired guest session, and account/guest mismatch | 401/403; no signed URL or content. |
| D-04 | Public preview item and paid item on the same product | Only explicitly `public_preview` item is public; private item remains protected. |
| D-05 | Buyer-only text/link/embed | Content/redirect is returned only after authorization with private/no-store behavior. |
| D-06 | Wrong bucket configuration or object path outside the expected product prefix | Fails closed; `store-public` cannot be used for private delivery. |
| D-07 | Admin upload/update/delete to both buckets | Only protected admin route succeeds; MIME/size/path policy is enforced. |

### Payment and operational tracks, blocked independently

| ID | Test | Current status / gate |
|---|---|---|
| R-01 | Razorpay Test Mode failed/captured webhook, replay, concurrent events, partial/full refunds | **NOT RUN — requires Test Mode credentials and webhook setup.** |
| R-02 | Checkout idempotency replay/concurrent cart conflict | **NOT RUN — requires isolated server and payment fixture.** |
| R-03 | Payment capture for bundle and entitlement expansion | **NOT RUN — requires Test Mode and seeded order snapshots.** |
| O-01 | Read-only SQL verification after each migration and after fixture cleanup | **NOT RUN — requires isolated staging target.** |
| O-02 | Vercel Preview real-staging deploy with `STORE_ALLOW_MOCK_FALLBACK=false` | **NOT RUN — Vercel encrypted env access is pending.** |

## 10. Read-only SQL verification

The companion file [`docs/staging-readonly-verification.sql`](./staging-readonly-verification.sql) contains only catalog/metadata `SELECT` statements inside `BEGIN READ ONLY` / `COMMIT`. It verifies:

- local/remote migration ledger visibility;
- required CMS and all 25 Store tables;
- columns, constraints, foreign keys, indexes, RLS enabled/forced state;
- all expected functions, definitions, owners, security-definer flags, search paths, and ACLs, including the `security_regression_pass` query for all 13 Store definers;
- all expected triggers and trigger definitions;
- Store/CMS/Storage policies and table/routine grants;
- Storage bucket visibility, limits, and MIME settings;
- installed extensions and non-PII Auth-user/admin counts.

This SQL file was reviewed for read-only intent but was **not executed** against the connected project. Therefore the exact remote schema, constraints, indexes, policies, grants, functions, triggers, Storage buckets/policies, CMS row counts, and Auth-user/admin counts remain unverified in this review unless separately identified above as prior metadata evidence.

Auth site URL, URI allow-list, signup, provider, SMTP, and mailer settings are Supabase platform configuration and are listed as a separate connector/Dashboard verification step in that file; they cannot be inferred from the public SQL schema.

## 11. Final GitHub PR checklist

### Scope and safety

- [ ] Work remains on `arena/ed4bba0c-nexzenstudio`; no branch rename or branch switch.
- [ ] No merge into `main`.
- [ ] No production Supabase migration, repair, reset, branch, setting, Auth, Storage, or data write.
- [ ] No production deployment or live Razorpay activation.
- [ ] No secret values, service-role keys, provider credentials, claim peppers, or email keys appear in the diff, logs, screenshots, or comments.
- [ ] Any proposed paid Supabase/Vercel/provider infrastructure has a cost report and explicit approval.

### Migration and database evidence

- [ ] Remote migration history and schema-only evidence are attached with project ref, UTC timestamp, source, and hashes.
- [ ] Original remote `0005`–`0010` SQL/provenance is obtained, or the owner signs an explicit unresolved/out-of-band disposition.
- [ ] `0009` remains unresolved unless original evidence is found; no fake/no-op migration was created.
- [ ] Isolated staging target is named and verified to be different from the protected connected project.
- [ ] Preflight confirms CMS baseline, `is_admin()` definition/ACL, extensions, Store-name absence/reconciliation, Storage bucket compatibility, table grants, functions, triggers, and RLS.
- [ ] `0011`–`0016` are applied only once, in order, in isolated staging, with post-migration read-only evidence.
- [ ] Backup/restore or rollback procedure is documented for staging; production is not used as a rollback target.

### Application and environment

- [ ] Vercel Preview variables are configured by exact name and correct scope; service-role/provider/email secrets are server-only.
- [ ] Real staging sets `STORE_ALLOW_MOCK_FALLBACK=false`; Preview UI-only smoke test is the only use of `true`.
- [ ] Auth site URL and redirect allow-list point to staging/approved Preview origins only.
- [ ] Staging admin Auth ID is mapped to `admins`; non-admin and anonymous checks pass.
- [ ] `STORE_PRIVATE_BUCKET` is exactly `store-private`, and that bucket is non-public with the approved limits/MIME policy.
- [ ] Razorpay variables, if enabled, are Test Mode only and webhook signatures/replays/refunds pass.
- [ ] Resend variables, if enabled, use an approved staging sender/mailbox; Auth mail settings are separately verified.

### Verification and review

- [ ] Admin, products, bundles, coupons, buyer access, private downloads, Storage, guest claim, and cleanup test evidence is complete.
- [ ] Payment rows remain explicitly blocked until Razorpay Test Mode evidence exists.
- [ ] `npx tsc --noEmit`, `npm run lint`, `node --test tests/*.mjs`, `npm run build`, and `git diff --check` pass.
- [ ] Preview deployment succeeds and contains no unresolved automated feedback.
- [ ] At least one reviewer signs off on RLS, Storage, Auth, `SECURITY DEFINER` ACLs, admin authorization, and the `0009` disposition.

## Appendix A — local migration hashes

These hashes identify the prepared local files reviewed in this audit; they are not remote migration checksums:

```text
1f09c04f9902ae6716f606dbbf896674055d3abbcb910f4c005525e41d14dea3  supabase/migrations/0001_init.sql
537b37ec22472f8dda6cb37c1abca8043f802f5c46f2c679b16d760504e655df  supabase/migrations/0002_tools_search.sql
8a6c6bd33b4f8354a0c50f4a659a4702dfe06e4f22582bbce481a5bc2b46d29d  supabase/migrations/0003_gallery_analytics.sql
b3100cbe00e6ed3320a7aaa2c272dccc04292a2558bcd686cbd0172d06ee16cc  supabase/migrations/0004_admin_cms_upgrade.sql
2718ef1bfb3cc0d7524fdb964236b696b337555fcbc7b6a848b80992edc11ecf  supabase/migrations/0011_store_catalog.sql
2af3438695a40b8fc25743151c660cdcceb0b653d64ad983442837eaa2bead9f  supabase/migrations/0012_store_sales_pages.sql
aac261ada59d66bb06f1628d5ddf7bc03d568d8d1d4bb8986e7723f6fa0949ec  supabase/migrations/0013_store_access_storage.sql
b24191a0fdbfca0d250ba60d395291c750902250ca342a0336cd6c29e5378dd5  supabase/migrations/0014_store_payments_entitlements.sql
36a8a7affbbf354d8af03a23ab99c711160c33647c408ca93be9330ffa3c0976  supabase/migrations/0015_store_commerce_hardening.sql
b134776abb1d15df52819ebc0020b6a857bfc2ef45b1760ec9b7ce8f948222d9  supabase/migrations/0016_store_operations.sql
```

## Appendix B — known source paths

- `supabase/migrations/0001_init.sql`–`0004_admin_cms_upgrade.sql`: existing CMS/bootstrap SQL.
- `supabase/migrations/0011_store_catalog.sql`–`0016_store_operations.sql`: prepared Store SQL; not applied.
- `src/lib/store/commerce.ts`: strict Preview fallback, checkout, payment, and Store diagnostics.
- `src/lib/store/admin.ts`: server-side Store admin authorization.
- `src/lib/store/guest.ts` and `src/lib/store/security.ts`: guest claims, email, HMAC, and TTL handling.
- `src/app/api/store/download/route.ts`: fresh access checks and five-minute private signed URLs.
- `src/app/api/webhooks/razorpay/route.ts`: Store gate, shared Razorpay mode/key validation and webhook signature gate.
- `.env.example`: checked-in environment-name source of truth.
