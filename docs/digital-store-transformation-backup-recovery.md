# Digital Store transformation — backup and recovery plan

**Scope:** public website presentation, public route indexability and SEO only.

**Safety boundary:** this transformation does not delete or mutate Supabase rows,
Store migrations, payment credentials, orders, payments, entitlements, customer
records, private delivery objects or Admin routes. Production deployment is not
performed by this work.

## Recovery points

1. Git recovery point before this transformation:
   `11cca44` on `arena/ed4bba0c-nexzenstudio`.
2. The branch remains the recovery source. Every change is committed separately
   and pushed only to the current branch; use `git revert <commit>` to undo an
   approved change without rewriting history.
3. The current Production deployment and aliases remain unchanged until the owner
   merges a reviewed PR. Vercel Production deployments are retained as rollback
   candidates by the project configuration.
4. Supabase was inspected read-only for the product, delivery, sales-page and
   settings relationships. No database write, migration, Storage mutation or
   environment-variable update is part of this task.

## Supabase relationships inspected

- `store_products` is the catalog source for public product pages and Store cards.
- `store_product_features` supplies product inclusion bullets.
- `store_product_delivery_items` supplies public previews and buyer-only delivery
  records; private file objects are validated against `store-private` at checkout.
- `store_product_components` supplies bundle relationships.
- `store_sales_pages`, `store_sales_page_blocks` and
  `store_sales_page_block_products` supply optional Store collections.
- `store_settings` supplies optional public Store/support settings with checked-in
  fallback copy.
- `store_orders`, `store_payments`, `store_payment_events`, `store_refunds`,
  `store_entitlements`, `store_product_access` and customer/claim tables are
  preserved and are not touched by the public-site transformation.
- Existing CMS tables (`prompts`, `games`, `apks`, `tools`, `resources`, `blogs`,
  `gallery`, `image_prompts`, `video_prompts`) remain in the database. Their public
  routes are removed from the customer-facing surface without deleting their data.

## Recovery procedure

### Restore source

```bash
git status --short
git log --oneline --decorate -5
git revert <transformation-commit>
git push origin arena/ed4bba0c-nexzenstudio
```

Do not reset or force-push the branch. The branch name is fixed by the Arena
session.

### Restore public route behavior

The transformation uses source-level `notFound()` boundaries and sitemap/nav
changes. Reverting the corresponding commit restores the previous public route
implementation; no database restore is required.

### Restore deployment

Do not use the Vercel production redeploy or rollback tools automatically for this
request. If an owner later approves rollback, select the exact prior READY
Production deployment from the Vercel project history and record the deployment
ID in the release notes.

## Validation boundary

Static checks can prove source and build integrity. They cannot prove Google
indexing, search ranking, customer support mailbox ownership, product-file
validity, Razorpay provider behavior or a successful live payment. Those remain
explicit owner/provider evidence items.
