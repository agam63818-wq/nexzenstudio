# Digital Store release runbook

Status: prepared only. No production SQL has been applied by this change, the Store remains disabled by default, PR #10 remains open, and Vercel has not been deployed.

This runbook is for the next separately approved release task. It deliberately does not authorize production execution.

## Release artifacts

- Source migrations, retained as Supabase CLI history files:
  `supabase/migrations/0011_store_catalog.sql` through
  `supabase/migrations/0016_store_operations.sql`.
- Out-of-band transactional bundle:
  `docs/release/store-migrations-0011-0016-transaction.sql`.
- Source and bundle checksums:
  `docs/release/store-migrations-0011-0016.sha256`.
- Read-only isolated-target verification SQL:
  `docs/staging-readonly-verification.sql`.

The bundle is intentionally outside `supabase/migrations/`. Do not rename it into that directory, run `supabase db push`, run migration repair, use `--include-all`, or write `supabase_migrations.schema_migrations`. The six source files each contain their own historical transaction wrapper; the bundle removes only those six outer wrappers and supplies one outer `BEGIN`/`COMMIT`, while preserving the source file bodies and their hashes.

## Application safety gate

`STORE_ENABLED` is an explicit server-side opt-in and defaults to false when absent. Keep it absent or set to `false` while database postflight or external integration verification is incomplete. With the gate closed:

- public Store, product, sales-page, checkout, and library pages return the disabled state without Store reads;
- Store APIs, the admin asset endpoint, and the Razorpay webhook return a non-cacheable `503` before parsing or mutating a request;
- Store admin pages and server actions fail closed; no mock admin workspace is shown as ready;
- the Store is omitted from the sitemap;
- Preview mock data remains separately gated by `VERCEL_ENV=preview` and `STORE_ALLOW_MOCK_FALLBACK=true` and never enables checkout or provider calls.

Enablement is not part of this implementation task. The next task may set `STORE_ENABLED=true` only after every postflight and integration check below passes.

## Razorpay configuration

Set the explicit mode and a key with the matching prefix in the approved deployment environment:

```text
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=<server-only test secret>
RAZORPAY_WEBHOOK_SECRET=<server-only webhook secret>
```

For an explicitly approved live release only, use `RAZORPAY_MODE=live` with `rzp_live_...` on a production deployment. Live mode is rejected on a non-production Vercel deployment. An absent mode safely defaults to non-live test mode; an unsupported mode, missing key/secret, or mismatched mode/key prefix fails closed in checkout and webhook processing. Never copy secrets into command output, commits, tickets, or chat. Staging must remain in test mode.

## Exact execution order for the next task

1. **Freeze and identify the release.** Check out the approved commit on the existing PR #10 branch. Confirm the branch, PR number, and that no unrelated worktree change is included. Record the commit SHA and the six source hashes.

2. **Verify local artifacts without a database connection.** From the repository root run:

   ```bash
   sha256sum -c docs/release/store-migrations-0011-0016.sha256
   node --test tests/store-release-bundle.test.mjs
   ```

   Stop if any hash, source order, one-transaction, CMS-isolation, or ledger-isolation check fails.

3. **Capture a read-only production baseline.** Using an approved read-only database connection, capture the current `supabase_migrations.schema_migrations` rows, required CMS relation and schema metadata, installed extensions, relevant Store relation names, and Storage bucket metadata. Do not select credential values. Save the evidence outside the repository's secret-bearing environment and retain its checksum. The expected six Store migrations must not already be marked as applied unless the release owner has reconciled them separately.

4. **Confirm preconditions.** Independently verify that the unresolved historical migration gap is reconciled, the target is the intended project, no Store relation or Store bucket name collision exists, and the expected `0014` provider-order constraint exists exactly once. Confirm the existing CMS objects, Auth schema, Storage infrastructure, and migration ledger are unchanged from the baseline. If any precondition is false, stop without running the bundle.

5. **Execute only the approved bundle with `psql`.** Use the approved connection mechanism without exposing its value. The next task should use `psql` with `ON_ERROR_STOP=1` and a single transaction, for example:

   ```bash
   psql "$APPROVED_DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction \
     -f docs/release/store-migrations-0011-0016-transaction.sql
   ```

   Do not use Supabase CLI migration commands, `supabase db push`, `--include-all`, repair commands, direct ledger writes, `psql` commands that disable transactions, or any CMS/Auth/Storage modification outside the approved Store bundle. If `psql` reports an error, treat the transaction as failed and do not retry blindly; capture the error privately and return to reconciliation.

6. **Run read-only postflight before enabling traffic.** Re-run the approved ledger/schema comparison. Verify all expected Store tables, indexes, constraints, functions, triggers, RLS policies, Storage bucket visibility/limits/MIME settings, and service-role-only function grants. Confirm that CMS relations/functions/policies/data, Auth schema objects, existing Storage objects, and `supabase_migrations.schema_migrations` are unchanged except for the separately approved Store effects. Confirm the postflight evidence against the bundle and source checksums.

7. **Verify application integrations while the gate is still closed.** In an approved staging or production-like target, run the external integration suite for Supabase database/RLS, Storage upload and signed downloads, Auth account linking, Resend guest claim delivery, Razorpay test checkout and signed captured/failed/refund webhooks, entitlement grant/revocation, duplicate payment delivery, and guest claim expiry/single-use behavior. Keep tests requiring those services explicitly marked as external integration tests; local source tests do not replace them.

8. **Enable Store only after all checks pass.** Set `STORE_ENABLED=true` only in the approved deployment environment, keep `STORE_ALLOW_MOCK_FALLBACK=false` outside Vercel Preview, and restart/redeploy through the separately approved deployment procedure. Smoke-test the disabled behavior in an environment with the flag absent or false and the enabled behavior only against the verified target. Never enable the Store as a workaround for a failed postflight.

9. **Merge and deploy only under the separate approval.** This task does not merge PR #10 or deploy Vercel. The next task may do so only after the preceding evidence is reviewed, the existing PR remains the source of truth, and the release owner explicitly approves the merge/deployment sequence.

## Rollback posture

Do not invent down migrations or edit the remote ledger. If postflight or integration verification fails, leave `STORE_ENABLED=false`, stop traffic to the Store, preserve the evidence, and use a separately reviewed forward-only remediation. Payment, Auth, Storage, CMS, and credentials are not repaired by editing migration history.
