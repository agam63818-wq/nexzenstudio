# Phase 2 Digital Store preparation

Status: **prepared locally, not applied**  
Prepared on: 2026-12-03  
Branch: `arena/ed4bba0c-nexzenstudio`

This document and the complete SQL files in `supabase/migrations/0011_store_catalog.sql` through `0013_store_access_storage.sql` are a design/application packet only. No migration, SQL write, storage bucket creation, auth configuration change, or production environment change was executed while preparing this packet. The SQL files are intentionally tracked locally but have not been sent to Supabase.

## 1. Phase 1 UI review

### 1.1 Multi-product sales page

Implementation: `src/components/store/sales-page-section.tsx`, `src/components/store/product-card.tsx`, `src/app/s/[slug]/page.tsx`.

- The `product_grid` block resolves a list of product slugs into independent product records.
- Each card renders its own INR price and compare-at price from that product record.
- Each card now has a `Buy now` action that links to that product's own `/p/[slug]#checkout` handoff.
- The product detail page keeps the checkout handoff separate from delivery previews.
- The collection page does not calculate or copy prices into page content. This is the Phase 2 persistence rule as well: product records remain authoritative.
- A future bundle product is represented by `store_product_components`; a multi-product landing page is not automatically a bundle or a combined purchase.

### 1.2 Multiple delivery items

Implementation: `MockProduct.deliveryItems`, `src/components/store/delivery-item-viewer.tsx`, and the Delivery Items tab in `src/components/admin/store/product-editor-preview.tsx`.

- Delivery items are an ordered list, not a single file field.
- The editor preview renders ordered rows, drag/order affordances, item type icons, protected state, and a Phase 3 add-item affordance. The Phase 1 affordance is visual/local; persistence and upload actions remain out of scope until approved.
- The prepared schema maps this directly to `store_product_delivery_items`, with `sort_order`, `item_type`, `access_mode`, title, description, object path, external URL, text content, MIME type, and size.

### 1.3 Builder add/remove/reorder

Implementation: `src/components/admin/store/landing-page-builder-preview.tsx`.

- Add: the Section Library adds rich text, product grid, benefits, and FAQ blocks.
- Reorder: the selected block can move up or down.
- Remove: the selected block can now be deleted with the trash control; the next sensible block is selected automatically.
- The prepared schema keeps block order in `store_sales_page_blocks.sort_order` and product order inside `store_sales_page_block_products.sort_order`.

### 1.4 Desktop/mobile previews

- The builder has Desktop and Mobile canvas controls.
- Mobile constrains the canvas to a phone-width preview; desktop expands to the main editor canvas.
- Public product, collection, store, and admin screens use responsive grids, horizontal overflow handling for controls, and 44px tap targets.

### 1.5 Admin routes

The existing admin layout continues to protect `/admin` through the existing middleware/auth flow. The Phase 1 route tree compiles and unauthenticated requests redirect to `/admin/login`.

Prepared route surfaces:

- `/admin/store`
- `/admin/store/products`
- `/admin/store/products/new`
- `/admin/store/products/[id]`
- `/admin/store/pages`
- `/admin/store/pages/new`
- `/admin/store/pages/[id]`
- `/admin/store/templates`
- `/admin/store/orders`
- `/admin/store/coupons`
- `/admin/store/analytics`
- `/admin/store/design`
- `/admin/store/settings`

An authenticated browser session is required for a true post-login click-through. No credentials were requested or changed during this review. Build-time route generation and unauthenticated guard behavior both pass.

### 1.6 Existing design/navigation

- The public Store link was added to the existing `NAV_LINKS`, so it appears in both desktop and mobile navigation and the existing footer link list.
- Existing public content routes retain their existing layout, components, data access, and free-resource behavior.
- `resources.file_url` was not changed and is not referenced by the proposed store migrations.
- The new store UI reuses the existing dark neon/glass design tokens, layout spacing, `Navbar`, `Footer`, Supabase auth guard, and admin navigation conventions.

## 2. Read-only live Supabase reconciliation

Project inspected read-only: `nexzenstudio` / ref `yeuadgcepwrjnnnsfldk`.

### Live migration history observed

- `20260724150406` — `0001_init`
- `20260724150416` — `0002_tools_search`
- `20260724150428` — `0003_gallery_analytics`
- `20260724150609` — `0004_security_hardening`
- `20260727134726` — `0005_published_at_everywhere`
- `20260728065154` — `0006_admin_cms_upgrade`
- `20260728065227` — `0007_lock_is_admin_rpc`
- `20260728065738` — `0008_fix_admin_check_regression`
- `20260728082925` — `0010_categories_tags_publish_parity`

The remote ledger has no `0009` entry in the returned history. The repository currently contains only local migration files `0001_init.sql` through `0004_admin_cms_upgrade.sql`. This is a migration-ledger drift and is a hard gate before any `0011` file is applied.

### Live schema observations

- 18 public base tables were reported; all have RLS enabled and none were forced-RLS.
- Existing public policies use `is_admin()` for admin writes and status/true predicates for public reads.
- The live `public.is_admin()` function is SQL, stable, security definer, and has `search_path = public`.
- The only public foreign key returned by the reconciliation query was `prompts.category_id -> categories.id`; the proposed store tables use explicit foreign keys internally and do not alter existing content tables.
- `resources.file_url` remains a nullable `text` column. No proposed SQL touches it.
- `storage.buckets` returned zero rows and `storage` policy inspection returned zero rows. The proposed storage migration therefore creates two new, isolated store buckets rather than changing the existing media convention.
- Auth currently has email enabled, phone disabled, signup enabled, and a localhost site URL with the production Vercel URL in the allow-list. No auth configuration was changed. Buyer-auth rollout needs a separate redirect/site-URL decision before going live.

### What was and was not retrievable

- The Supabase connector exposes the remote migration version/name list, but not the SQL body or checksum of an applied migration.
- The repository's GitHub `main` and the available CMS-fix branches contain only local migration files through `0004`; GitHub API history searches for the remote `0005`–`0010` filenames returned no commits.
- The connector's SQL execution tool was not used during this review because this review is explicitly SQL-execution-prohibited. The live schema/policy/bucket observations recorded above are from the earlier approved read-only inspection and are not being refreshed with new SQL now.
- Therefore the exact SQL bodies of remote `0005`, `0006`, `0007`, `0008`, and `0010` cannot be honestly reconstructed from available evidence. The report does not invent them or treat their names as proof of exact contents.

### Confirmed local-versus-live differences

The following differences are directly supported by the local migration files and the prior read-only live schema result:

- Local `0001` does not define `categories.description`, `categories.status`, or `categories.published_at`; live `categories` has those columns.
- Local `0001` does not define `tags.status` or `tags.published_at`; live `tags` has those columns.
- Live content tables expose the later `published_at`/CMS columns represented partly by local `0004`, but the remote history attributes them to differently named remote versions (`0005` and `0006`). The local `0004_admin_cms_upgrade.sql` is not a checksum-equivalent proof of the remote `0004_security_hardening` or later migrations.
- Live `public.is_admin()` has `SECURITY DEFINER`, `STABLE`, and `search_path = public`; local `0001` has the first two properties but not the explicit search-path clause. The final live definition is confirmed; attribution to `0007` versus `0008` is not.
- Live has one public foreign key (`prompts.category_id -> categories.id`) in the inspected result; the existing content model otherwise relies on application-level relationships. The proposed store schema does not alter those relationships.
- Live has zero Storage buckets and zero Storage policies in the inspected result; the proposed two-bucket design is therefore additive, but still requires a future preflight because the result must be refreshed immediately before application.

These are observed schema differences, not a claim that each row was introduced by a particular remote migration.

### `0009` investigation

`list_migrations` returned `0008_fix_admin_check_regression` immediately followed by `0010_categories_tags_publish_parity`; there was no `0009` row. No `0009*.sql` file exists in the repository or available GitHub branches, and the GitHub API path search returned no commit for one. That establishes a missing artifact/history entry, not the absence of a database change. Possible explanations include a never-applied or deleted migration, a migration created outside the repository and later removed from history, or a numbering mistake in the source process. The available read-only metadata cannot distinguish those cases.

No placeholder `0009` SQL is being created. A fake no-op would make the ledger appear reconciled without proving the schema state.

### Safe baseline/reconciliation strategy

1. Freeze the Phase 2 SQL files and do not apply `0011` yet.
2. Obtain an official schema-only dump and the exact migration SQL/history export from the project owner/Supabase dashboard or CLI. The dump must include tables, constraints, indexes, functions, RLS policies, Storage metadata, and Storage policies; it must not include row data or secrets.
3. Compare the dump with local `0001`–`0004` and preserve the remote version/name/timestamp history. Recover `0005`–`0008` and `0010` exactly if Supabase can export them. Do not rename local files to pretend they are equivalent.
4. Resolve `0009` explicitly: either recover its original SQL/history record, or document that it was never applied and retain a reconciliation note tied to the schema dump. Do not infer this from the missing number.
5. If exact remote SQL cannot be recovered, establish a reviewed schema baseline using Supabase's migration-repair/baseline procedure only after a schema diff proves the live schema is the intended baseline. Repairing migration metadata is still a production change and needs explicit approval.
6. Validate the reconciled ledger on a disposable Supabase branch or staging project. Only then should `0011_store_catalog`, `0012_store_sales_pages`, and `0013_store_access_storage` be applied in order.

### Reconciliation gate before applying

1. Approve the authoritative schema-only dump and the treatment of `0009`.
2. Make the repository migration ledger match the verified remote history without renumbering, deleting, or replaying remote migrations.
3. Run a migration-list comparison against the live project and confirm the proposed first store migration is the next unapplied version: `0011_store_catalog`.
4. Independently verify the live store table, policy, bucket, and object-policy names are absent immediately before application.
5. Apply `0011`, `0012`, and `0013` only as forward-only migrations, in order, after explicit approval.

## 3. Proposed exact schema

### `store_products`

The authoritative public product record. Prices are integer paise; the first release is INR. Status controls public visibility. `cover_path` and `social_image_path` point only into `store-public`; no delivery file URL is stored here.

### `store_product_components`

Ordered bundle composition rows. A bundle product points to included product records without copying their prices. The server must validate that the parent is `product_kind = 'bundle'` and must expand the component list at verified payment time.

### `store_product_features`

Ordered customer-facing inclusion bullets. This replaces the mock `includes` array without packing editor-controlled rows into an opaque page blob.

### `store_product_delivery_items`

Ordered delivery structure. `item_type` supports `file`, `text`, `link`, and `embed`. Protected files store a private Storage object path, never a public URL. `access_mode` separates public preview items, buyer-only items, and admin-only items.

### `store_sales_pages`

The landing-page record with slug, SEO fields, status, and validated JSON theme settings.

### `store_sales_page_blocks`

Ordered, typed builder blocks. `content` stores block-specific copy/settings as JSONB; the block type is constrained to the Phase 1 block vocabulary.

### `store_sales_page_block_products`

A normalized product selection/order for product-grid blocks. It prevents the page from becoming the authority for title or price and supports independently purchasable products.

### `store_product_access`

A buyer authorization record, intentionally independent from payment-provider order tables. Phase 2 can support admin-granted access; the later verified-payment flow can create the same `active` row idempotently using `source = 'order'`. There is a partial unique index on `(user_id, product_id)` for active rows, so one user cannot receive duplicate active access rows for the same product.

### `store_product_access_events`

An append-only audit stream for grant, revoke, and expire events. It records the actor, source, source reference, reason, and structured metadata. Admin policies allow read/insert but not update/delete through the authenticated client. The service-role webhook path will append payment/refund events.

## 3.1 Complete SQL object inventory

The complete SQL text is in the three migration files. This inventory explains every object in those files.

### `0011_store_catalog.sql`

- Tables: `store_products`, `store_product_components`, `store_product_features`, and `store_product_delivery_items`.
- Foreign keys: product creators/updaters reference `auth.users`; bundle and component products reference `store_products`; feature and delivery rows reference `store_products` with cascade-on-parent-delete.
- Indexes: product status/published ordering and category; component lookup by included product; feature ordering by product; delivery ordering by product; partial delivery object-path lookup.
- Constraints: non-negative paise/size/order/quantity; three-letter uppercase currency; compare-at price not below current price; validated accent/product/status/item/access values; slug format; bundle cannot contain itself; one component/feature/delivery position per parent; private object paths require buyer-only access.
- Trigger: `store_touch_updated_at()` is a `public`-search-path, non-security-definer trigger function. It refreshes `updated_at` on products, features, and delivery items.
- RLS: published products public-read plus authenticated admin full access; published bundle components public-read plus admin full access; published product features public-read plus admin full access; delivery items admin full access initially. Public-preview and buyer delivery read policies are added in `0013` after the access table exists.

### `0012_store_sales_pages.sql`

- Tables: `store_sales_pages`, `store_sales_page_blocks`, and `store_sales_page_block_products`.
- Foreign keys: page blocks cascade when their page is deleted; block-product links cascade when a block is deleted and restrict product deletion while a page references it; page/product creator references point to `auth.users` with set-null behavior.
- Indexes: page status/published ordering; block ordering by page; product lookup from page blocks.
- Constraints: validated page/block slug and status; JSON theme/content must be objects; supported block types are hero, rich text, product grid, benefits, FAQ, and CTA; non-negative block positions; one block position per page and one product position/product per block.
- Triggers: the shared `store_touch_updated_at()` function updates page and block timestamps.
- RLS: published pages, their blocks, and links are public-read only when the page is published; page-product links additionally require the referenced product to be published; admins have full authenticated CRUD on page structures.

### `0013_store_access_storage.sql`

- Tables: `store_product_access` and `store_product_access_events`.
- Foreign keys: access rows reference `auth.users` and `store_products`; grant/revoke actors reference `auth.users`; audit events reference access rows with restrict-on-delete and optionally reference the actor.
- Indexes: partial unique active access per user/product; access lookup by user and product/status; audit lookup by access/time and source/reference.
- Constraints: allowed access/source/status/action values; active rows cannot have a revocation timestamp and revoked/expired rows must have one; audit metadata must be a JSON object.
- RLS: buyers read only their own active access rows; authenticated admins read/insert/update access but cannot delete it through client RLS; admins read/insert audit events but cannot update/delete them; public-preview delivery items require a published product; buyer-only delivery items require an active access row.
- Storage metadata: inserts `store-public` as public with image MIME types and 10 MiB limit; inserts `store-private` as non-public with document/archive/video MIME types and 500 MiB limit. `on conflict do nothing` avoids overwriting an existing bucket, so a preflight must reject an existing bucket with incompatible settings.
- Storage object policies: public read for `store-public`; authenticated admin insert/update/delete for both buckets; authenticated private read only for admins or buyers whose `auth.uid()` has active access to the product owning the exact stored object path.

## 4. Authorization and RLS matrix

| Surface | Anonymous/authenticated buyer | Admin | Service role/server-only |
| --- | --- | --- | --- |
| Published products | Read | Full CRUD | Bypass only when explicitly needed |
| Published features | Read | Full CRUD | Bypass only when explicitly needed |
| Bundle composition | Read when both products are published | Full CRUD | Bundle expansion/server workflows |
| Delivery items | Public preview only; buyer-only after active access | Full CRUD | Signed URL generation/server workflows |
| Published sales pages/blocks | Read | Full CRUD | Server-only publishing tasks |
| Page product links | Read only for published page + published product | Full CRUD | Server-only |
| Access rows | Own active rows only | Read/insert/update; no client delete | Webhook/admin provisioning later |
| Access audit events | No buyer access | Read/insert; no update/delete | Webhook/refund append-only path |
| `store-public` objects | Read | Insert/update/delete | Server-only as needed |
| `store-private` objects | Read only when object path maps to own active product access | Insert/update/delete | Signed URL generation/server-only |

Client-side buyers never insert, update, or delete access rows or Storage objects. The server must still verify the authenticated session and product/access state before generating a private signed URL.

## 5. Persistence architecture

1. The storefront reads published product/page rows through the server Supabase client. RLS is the final visibility boundary, not a UI filter.
2. The admin UI submits to server actions that re-check the session and `is_admin()` before writing. The client-side Phase 1 controls are only previews.
3. Product title, price, status, and delivery metadata live in product tables. A sales page references products by IDs/order rows and never trusts a copied price from JSON.
4. Product files are uploaded by an admin to the correct bucket. The database stores a stable object path, not a public URL. Public covers use `store-public`; buyer files use `store-private`.
5. A future verified payment/webhook layer can create an idempotent `store_product_access` row. No browser success callback can grant access.
6. Existing free-resource behavior remains separate. `resources.file_url`, current resources queries, and existing media bucket conventions are not migrated by this packet.
7. Product deletion is intentionally conservative: delivery items and page blocks cascade with their parent; a product referenced by a page or access row is restricted from deletion. Archive is the normal lifecycle operation.

## 6. Future payment compatibility

Payment tables are intentionally not created in the Phase 2 packet, but the catalog/access model is designed for them.

### Planned payment tables

- `store_orders`: one checkout intent per buyer, with `user_id`, provider (`razorpay`), provider order ID, currency, subtotal, discount, total, and lifecycle status (`pending`, `paid`, `failed`, `partially_refunded`, `refunded`, `cancelled`). The provider order ID is unique.
- `store_order_items`: immutable product/price snapshots for the order. It stores `order_id`, `product_id`, `title_snapshot`, `unit_price_paise`, `quantity`, and `line_total_paise`. The server creates these from current product rows; the browser never supplies authoritative totals.
- `store_payments`: verified provider payment attempts/events. It stores unique provider payment ID, provider order ID, amount, currency, verification status, captured/refunded timestamps, and a unique provider event/webhook ID for idempotency. Raw provider payloads should be minimized and access-controlled.
- `store_entitlements`: one auditable grant per order item and included product. It stores `order_item_id`, `user_id`, `product_id`, grant status, source payment, and revocation metadata. A unique key on `(order_item_id, product_id)` prevents duplicate bundle expansion.
- `store_product_components`: already included in `0011`; it maps a bundle product to its included product IDs and quantities. A multi-product sales page is not a bundle and does not create an order containing all page products.
- `store_product_access`: the consolidated authorization surface used by the product/download layer. Multiple purchases can create multiple entitlement/event records while the partial unique index keeps only one active access row per user/product.

### Verified Razorpay flow

1. The server creates an order from product IDs selected by the buyer, re-reads prices/status, validates bundle composition, and writes `store_orders` plus immutable `store_order_items`.
2. The client completes Razorpay checkout. The success callback is not an authorization grant.
3. A server webhook verifies the Razorpay signature using a server-held secret, validates provider order ID, amount, currency, and the local pending order, then inserts the payment event under a unique provider event/payment key.
4. In one database transaction, the webhook marks the order/payment as verified, expands each order item: a single product grants that product only; a bundle expands only its `store_product_components`; and each `(order_item, included_product)` entitlement is inserted with a unique conflict guard.
5. The same transaction inserts or reuses the corresponding active `store_product_access` row and appends a `grant` event with `source = 'order'`. Replayed webhooks become no-ops because provider event/payment IDs and entitlement keys are unique.
6. Refund events are signature-verified and idempotent. The refund policy determines whether the affected entitlement is revoked; a product is revoked only when no other active entitlement or independent admin grant still authorizes it. Admin/manual grants remain separately sourced and auditable rather than being silently removed by an order refund.

### Admin grants

An admin grant is inserted with `source = 'manual'`, `granted_by`, `grant_note`, and a matching `store_product_access_events` row. Revocation records `revoked_by`, `revocation_reason`, and a separate event. Authenticated admin clients cannot delete the access or audit rows; server-side service-role repair paths must be separately reviewed.

## 7. Storage security review

- `store-public` is intentionally public and must contain only non-sensitive covers/previews/social assets. A public bucket cannot provide secrecy for an object placed inside it; the admin upload path must reject paid delivery files for this bucket.
- `store-private` is non-public. Buyers receive no permanent public URL. A server route checks the session and active product access, then requests a short-lived signed URL, recommended at five minutes or less.
- The private object policy matches the exact `object_path` stored for a delivery item and checks `auth.uid()` against an active access row for that product. It does not authorize by a buyer-supplied product ID or URL.
- Anonymous users have no private-bucket select policy and therefore cannot download paid files. An authenticated buyer has no policy that permits another user's access rows, so knowing another object's path is insufficient.
- Storage policy separation is not enough if an admin uploads a paid file into `store-public`; the server-side admin upload action must enforce the bucket/path/type distinction. This is a required implementation gate before uploads are enabled.
- Signed URL expiry is an application concern, not a bucket default. The download endpoint must re-check access immediately before generating it, use a short expiry, avoid caching private responses, and never return the Storage service key.

## 8. Approval gate

Before any database change, approve all of the following separately:

- remote/local migration reconciliation strategy and missing migration SQL;
- exact `0011`–`0013` SQL in this branch;
- the two bucket names and MIME/size limits;
- buyer-auth approach and production redirect URL policy;
- whether Phase 2 should create empty buyer-access infrastructure now or defer it until verified payments.

No database or storage change has been applied as part of this preparation.
