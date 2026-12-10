# NexZen Studio admin product manager and payment-delivery audit

> Historical audit baseline. The current guarded Live implementation and its
> launch prerequisites are maintained in [`LIVE_LAUNCH.md`](./LIVE_LAUNCH.md).
>
> Audit baseline: `main` at `f6066cda` (PR #31 merged). This audit is read-only; no Supabase migration, Storage mutation, payment transaction, environment change or Production deployment was performed.

## Current catalog data model

The Store catalog is represented by the following records:

- `store_products`: published catalog identity and pricing (`slug`, `title`, `price_paise`, `currency`, `status`, `product_kind`, public asset paths and metadata).
- `store_product_features`: buyer-facing feature labels ordered by `sort_order`.
- `store_product_delivery_items`: ordered delivery rows with `item_type`, `access_mode`, `object_path`, `external_url`, `text_content`, MIME and size metadata.
- `store_product_components`: bundle-to-product links and quantities.
- `store_sales_pages` plus block/link tables: optional collection context.

Public catalog readers use the server-only Supabase admin client and published rows. `getPublicDeliveryPreviews` selects only `public_preview` rows. Buyer-only delivery is intended to remain behind the authenticated download route.

## Current admin action contracts

- `requireCatalogAdmin()` checks the authenticated user against `admins` and returns a server-only service-role client.
- `saveProduct` parses the HTML form, validates product fields and delivery records, rechecks uploaded private objects through Storage `info`, replaces product delivery/features/components, and returns an action-state result on failure.
- `setProductStatus` validates the product before publishing and maps draft/published/archived states.
- `deleteProduct` blocks published products and checks order items, entitlements, access records, bundle references, sales-page references and coupons before deletion.
- Public image uploads use `store-public` and product-scoped managed paths.
- Private uploads use signed upload intents, product-scoped `store-private` paths, MIME/size checks and completion verification.

The existing delivery editor from PR #31 now uploads a file in the row and carries verified `object_path`, `mime_type` and `size_bytes` into save. The redesign must preserve this lifecycle while hiding those fields from the owner.

## Current upload lifecycle

1. The browser chooses a private file in a delivery row.
2. `/api/admin/store/assets/upload-intent` authenticates the catalog admin, validates MIME/size and creates a signed URL under `products/<product-id>/private/`.
3. Supabase Storage receives the file through `uploadToSignedUrl`.
4. `/api/admin/store/assets/complete` verifies the signed intent and Storage object metadata, then returns verified metadata without mutating a delivery row.
5. `saveProduct` verifies the object again immediately before persistence.

New products now reserve a server-created draft before the first image or buyer-file upload. The draft route is catalog-admin authenticated, scopes retries through a stable hashed `draft_key`, and never accepts a client-supplied Storage path. The upload intent still validates the product, bucket, MIME/size policy and managed product prefix before issuing a signed URL.

## Current payment and delivery lifecycle

The full commerce code contains server-side Razorpay order creation, product-price validation, idempotency, provider payment lookup, signature checks, webhook HMAC verification, atomic settlement RPC calls, entitlement grants and refund/revocation handling.

However, the current customer-facing path is deliberately Test-only and verification-only:

- `RAZORPAY_MODE` accepts only `test`.
- `/api/store/test-payment/*` creates/verifies/inspects Razorpay Test payments but explicitly does not persist `store_orders`, `store_payments`, `store_entitlements` or `store_product_access`.
- The checkout UI says no commerce record or entitlement is created.
- The persisted `createCheckoutOrder` path currently rejects non-live mode, while the Razorpay configuration rejects live mode.
- The protected download route requires active customer access and entitlement records, so the Test-only path cannot unlock a product.

Therefore a real payment-to-product unlock has **not** been evidenced and the store must not be described as ready for real customers. This task keeps that boundary explicit: no Live Mode, no real-money payment and no claim of successful end-to-end Test settlement will be made without configured Test credentials and a reconciled staging database.

## Security findings carried into the redesign

Preserved boundaries:

- Every catalog mutation uses `requireCatalogAdmin()` and the server-only client.
- Private files remain in `store-private` with managed product prefixes and signed URLs.
- Download access requires customer ownership plus active access and entitlement records.
- Product deletion retains reference checks.

Fixes required in this task:

- Enforce HTTPS-only buyer links in save, publish, public deliverability filtering, checkout validation and the protected delivery endpoint.
- Ensure buyer-only URLs never enter public preview records, public catalog DTOs, metadata, sitemap or public responses.
- Keep technical Storage paths, MIME/size fields and internal statuses out of the default owner form.
- Preserve typed values and completed uploads after failed server actions.

## Validation boundary

The redesign will be validated with source/contract tests, lint, TypeScript, production build and the full local test suite. Live Razorpay Test transactions require configured Razorpay Test credentials, a reconciled staging schema and a safe test customer/payment fixture. If those prerequisites are absent, the final report will identify the missing evidence rather than claiming payment-to-delivery readiness.
