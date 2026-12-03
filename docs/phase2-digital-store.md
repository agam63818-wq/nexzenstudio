# Phase 2 Digital Store preparation

Status: **prepared locally, not applied**  
Prepared on: 2026-12-03  
Branch: `arena/ed4bba0c-nexzenstudio`

This document and the SQL files in `supabase/migrations/0011_store_catalog.sql` through `0013_store_access_storage.sql` are a design/application packet only. No migration, SQL write, storage bucket creation, auth configuration change, or production environment change was executed while preparing this packet.

## 1. Phase 1 UI review

### 1.1 Multi-product sales page

Implementation: `src/components/store/sales-page-section.tsx`, `src/components/store/product-card.tsx`, `src/app/s/[slug]/page.tsx`.

- The `product_grid` block resolves a list of product slugs into independent product records.
- Each card renders its own INR price and compare-at price from that product record.
- Each card now has a `Buy now` action that links to that product's own `/p/[slug]#checkout` handoff.
- The product detail page keeps the checkout handoff separate from delivery previews.
- The collection page does not calculate or copy prices into page content. This is the Phase 2 persistence rule as well: product records remain authoritative.

### 1.2 Multiple delivery items

Implementation: `MockProduct.deliveryItems`, `src/components/store/delivery-item-viewer.tsx`, and the Delivery Items tab in `src/components/admin/store/product-editor-preview.tsx`.

- Delivery items are an ordered list, not a single file field.
- The editor preview renders drag/order affordances, item type icons, protected state, and a Phase 3 add-item affordance.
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

### Reconciliation gate before applying

1. Obtain/export the exact SQL for remote migrations `0005`, `0006`, `0007`, `0008`, and `0010`, and determine the intended status of the missing `0009` entry.
2. Make the repository migration ledger match the remote ledger without renumbering, deleting, or replaying remote migrations.
3. Run a migration-list comparison against the live project and confirm the proposed first store migration is the next unapplied version: `0011_store_catalog`.
4. Independently verify the live store table, policy, bucket, and object-policy names are absent. Do not use `create_migration`, `execute_query` with DDL/DML, or `supabase db push` until approval.
5. Apply `0011`, `0012`, and `0013` only as forward-only migrations, in order, after the user explicitly approves the SQL and reconciliation result.

## 3. Proposed exact schema

### `store_products`

The authoritative public product record. Prices are integer paise; the first release is INR. Status controls public visibility. `cover_path` and `social_image_path` point only into `store-public`; no delivery file URL is stored here.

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

A buyer authorization record, intentionally independent from payment-provider order tables. Phase 2 can support admin-granted access; the later verified-payment flow can create the same `active` row idempotently using `source = 'order'`.

## 4. Authorization and RLS matrix

| Surface | Anonymous/authenticated buyer | Admin | Service role/server-only |
| --- | --- | --- | --- |
| Published products | Read | Full CRUD | Bypass only when explicitly needed |
| Published features | Read | Full CRUD | Bypass only when explicitly needed |
| Delivery items | Public preview only; buyer-only after active access | Full CRUD | Signed URL generation/server workflows |
| Published sales pages/blocks | Read | Full CRUD | Server-only publishing tasks |
| Page product links | Read only for published page + published product | Full CRUD | Server-only |
| Access rows | Own active rows only | Full CRUD | Webhook/admin provisioning later |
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

## 6. Approval gate

Before any database change, approve all of the following separately:

- remote/local migration reconciliation strategy and missing migration SQL;
- exact `0011`–`0013` SQL in this branch;
- the two bucket names and MIME/size limits;
- buyer-auth approach and production redirect URL policy;
- whether Phase 2 should create empty buyer-access infrastructure now or defer it until verified payments.

No database or storage change has been applied as part of this preparation.
