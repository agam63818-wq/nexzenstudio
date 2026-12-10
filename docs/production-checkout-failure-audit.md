# Production checkout failure audit

**Audit date:** 2026-12-03 UTC
**Branch:** `arena/ed4bba0c-nexzenstudio`
**Base commit:** `dae578b1ca060a6f30858deb33981bd71cf6a86f`
**Decision:** **No-go. Checkout is not verified or declared fixed.**

This audit covers the three reported Production checkout failures without changing
Vercel, Production Supabase, payment credentials or payment mode. Secret values were
not retrieved, printed, logged or transmitted. At audit time no provider payment,
deployment, commit, push or merge had been performed. The follow-up changes are now
recorded in commit `580d028` on this branch; no Production deployment or payment was
performed. The Preview/staging checklist is in
[`store-preview-validation-plan.md`](./store-preview-validation-plan.md).

## Executive findings

| Failure | Finding | Repository action |
| --- | --- | --- |
| `STORE_GUEST_CLAIM_PEPPER` missing/short | The exception is emitted only when the running Node process sees the dedicated pepper as absent or shorter than 32 characters. The code never substitutes `RAZORPAY_WEBHOOK_SECRET`. Read-only Vercel metadata shows both Production variable entries and both names in the latest promoted deployment, but redacts values; this does not prove the runtime value or explain the reported request by itself. | Preserved the 32-character requirement and added presence/minimum-status diagnostics that never include the secret. A fresh deployment/runtime check is still required. |
| PostgreSQL 42804 on `expires_at` | The connected Production function `store_claim_checkout_idempotency(text,text,text,integer)` still declares `current_time timestamptz`. `current_time` is also PostgreSQL's special `time with time zone` expression, so the `expires_at` expression can receive the wrong type. The target column is confirmed as `timestamp with time zone`. | Added the un-applied, forward-only `supabase/migrations/0019_fix_checkout_idempotency_clock.sql`, using `v_now timestamptz`. |
| Customer-name validation | The client, API and commerce layer all use the same `customerName` property. The server trims/collapses whitespace and intentionally accepts only 2–100 characters. No source-level mapping mismatch was found. A blank/whitespace name, one-character name, overlong name, or non-string runtime value is invalid and must remain rejected. | Kept the validation strict, added a runtime string check, and return the safe name/phone validation message instead of hiding it behind the generic checkout error. |

## 1. Pepper failure: separate secret and deployment evidence

The runtime path is:

1. `src/lib/store/commerce.ts` validates Live Razorpay configuration and then hashes
the checkout rate-limit key.
2. `hashOpaqueToken` in `src/lib/store/security.ts` reads
`process.env.STORE_GUEST_CLAIM_PEPPER` at runtime.
3. It throws `STORE_GUEST_CLAIM_PEPPER must be configured with at least 32 characters.`
if that value is absent or shorter than 32 characters.
4. The HMAC key is never taken from `RAZORPAY_WEBHOOK_SECRET`. That variable is used
by the Razorpay webhook path and is an independent credential.

The read-only Vercel check found `STORE_GUEST_CLAIM_PEPPER` and
`RAZORPAY_WEBHOOK_SECRET` as separate sensitive variables targeted at Production.
Sensitive values were redacted by the connector, so the returned empty display fields
must not be interpreted as empty secrets. The latest promoted Production deployment
(`dpl_AspQi6hJzCpqZch3b2YoeYRHLA3c`, serving `nexzenstudio.vercel.app`) also lists
both names in its build and runtime environment metadata. It runs the `main` commit
`9b2ee57d21692eef8b21989a2b9caf2b9ccc31d6`, not this uncommitted branch.

Therefore the evidence does **not** support “the variable is missing from the Vercel
project” or “the webhook secret was used instead.” If the owner's independent
confirmation that the Production pepper is 32 or more characters is correct, the
reported exception is a runtime/deployment evidence mismatch: it may belong to an
older function before the variable was available, a different deployment/environment
or alias, or a runtime value that was not the value being checked. The connector does
not expose runtime invocation logs, and retrieving the secret to compare its value is
prohibited, so this audit does not claim a more specific cause.

### Pepper code change

- `security.ts` still reads only `STORE_GUEST_CLAIM_PEPPER` and still rejects values
  shorter than 32 characters.
- `getGuestClaimPepperDiagnostics()` reports only `configured` and
  `meetsMinimumLength` booleans.
- The checkout route logs those booleans with the error message; it never logs the
  secret, its value, or its length.
- No fallback, rotation, secret substitution or requirement reduction was added.

### Required manual verification

After the code is approved for deployment, verify the following without exposing a
secret value:

1. Confirm the request hostname is served by the intended promoted Production
   deployment and that the runtime reports `VERCEL_ENV=production`.
2. On a controlled non-provider validation request, inspect only the server-side
   `guestClaimPepper.configured` and `guestClaimPepper.meetsMinimumLength` booleans.
   Do not return them to a browser or print a value. A deliberately invalid customer
   name can exercise the checkout route before any provider order is created.
3. If the booleans are false, reconcile the exact Vercel Production target and
   redeploy after the owner has verified the existing value. Do not replace or rotate
   either existing secret as part of this investigation.
4. Do not treat a successful configuration check as proof of an order, payment,
   entitlement or download. No payment verification was run here.

## 2. PostgreSQL 42804: exact deployed function and forward fix

The read-only Production definition of
`public.store_claim_checkout_idempotency(text,text,text,integer)` contains:

- `current_time timestamptz := now();`
- `current_time + make_interval(secs => p_ttl_seconds)` inserted into
  `store_checkout_idempotency.expires_at`;
- comparisons and renewal updates using `current_time`.

PostgreSQL reserves `current_time` as a special expression returning `time with time
zone`. A read-only type probe returned `time with time zone` for both
`current_time` and `current_time + make_interval(...)`, but `timestamp with time
zone` for `now() + make_interval(...)`. Naming a PL/pgSQL variable the same thing
explains the reported 42804 type failure. Read-only schema evidence confirms
`expires_at` and `created_at` are `timestamp with time zone` (`timestamptz`).

The existing guest-claim rate-limit repair uses `v_now timestamptz`, but it repairs a
different function. It does not repair checkout idempotency. The new migration is
intentionally separate and does not rewrite or delete migration history:

- **File:** `supabase/migrations/0019_fix_checkout_idempotency_clock.sql`
- **Function:** `store_claim_checkout_idempotency(text,text,text,integer)`
- **Change:** replace the conflicting variable with `v_now timestamptz := now()` and
  use it for the insert, expiry comparison and renewal timestamps.
- **Preserved:** table, function signature, return states, claim/lock semantics,
  `security definer`, search path and service-role-only execute grant.
- **Remote status:** not applied by this investigation. The current Production
  function definition still shows the old `current_time` body, which is the direct
  evidence that this forward fix is not yet live.

A read-only migration-history response also reports a remote migration named
`fix_guest_claim_rate_limit_clock`, while the task state says the repository's
candidate was not to be applied remotely. No mutating Supabase call was made in this
turn. Reconcile that history entry and the existing function before treating the
rate-limit repair as a release artifact; it does not change the need for `0019`.

### Required manual migration/deployment sequence

1. In the verified Production Supabase project, review
   `0019_fix_checkout_idempotency_clock.sql` and apply it through the approved
   migration process. Do not run it from this investigation and do not edit the old
   `0013`/`0015` history files.
2. Read back `pg_get_functiondef` and confirm the checkout claim function contains
   `v_now timestamptz` and no executable `current_time` identifier.
3. If a non-destructive database check is approved, run the function inside an
   explicit transaction with synthetic 64-character hashes and `p_ttl_seconds=60`,
   confirm the first result is `claimed`, and roll the transaction back. This creates
   no order or payment.
4. Deploy the approved branch after the migration is available. The application
   deployment and database function must be from a reconciled release; neither was
   deployed by this audit.
5. Keep the store disabled until a separate, authorized end-to-end verification is
   completed. This audit does not authorize a real payment.

## 3. Customer-name validation: input versus mapping

The field is mapped unchanged at every source boundary:

```text
checkout-client.tsx: customerName
  -> POST JSON customerName
  -> create-order route: body.customerName
  -> createCheckoutOrder: input.customerName
  -> normalizeCustomerName
  -> store_orders.customer_name
```

The intended normalization is server-authoritative: trim leading/trailing
whitespace, collapse internal whitespace, then require 2–100 characters. The
browser's `required`, `minLength` and `maxLength` attributes are only an early UX
check; they are not trusted for checkout authorization.

Invalid input includes an absent value, `null`/non-string runtime value, an empty or
whitespace-only value, a normalized value shorter than two characters, or a value
longer than 100 characters. The server continues to reject these cases. The route now
returns the safe name or phone validation message for those known input failures, so
they can be distinguished from a database/provider/configuration failure without
revealing internals.

No frontend/API name-property mapping defect was found in the current source. The
exact Production payload and runtime log were not supplied, so this audit cannot
classify the original report more narrowly than “invalid input is possible; mapping
is correct in source.” A valid example must be a real full name of 2–100 characters;
validation must not be weakened to make an invalid example pass.

## Exact files changed in this investigation

- `supabase/migrations/0019_fix_checkout_idempotency_clock.sql` — forward-only SQL
  repair; not applied remotely.
- `src/lib/store/security.ts` — retained pepper minimum and added presence-only
  diagnostics.
- `src/app/api/store/checkout/create-order/route.ts` — logs only diagnostic booleans
  and surfaces safe customer-input errors.
- `src/lib/store/commerce.ts` — rejects non-string customer names before normalization.
- `src/lib/store/feature.ts` — adds the explicit Preview catalog-only opt-in while
  keeping full commerce Production-only.
- `src/app/admin/(dashboard)/store/page.tsx` — reports the Admin purchase status from
  the full Store gate instead of unconditionally saying coming soon.
- `.env.example` — documents `STORE_PREVIEW_CATALOG_ENABLED=false`.
- `tests/store-production-checkout-failure-contracts.test.mjs` — regression contracts
  for the pepper boundary, SQL clock repair, name mapping/validation and Preview gate.
- `docs/production-checkout-failure-audit.md` — this evidence and runbook.
- `docs/store-preview-validation-plan.md` — safe staging/Preview checklist.

The changes listed above are committed on this branch but are not a Production
release. The working tree's pre-existing application/store changes were preserved;
this audit did not reset or discard them.

## Validation and remaining blockers

The requested local checks were run after installing the lockfile dependencies with
`npm ci --ignore-scripts`:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed |
| `npm run build` | Passed; Next reported its existing informational edge-runtime static-generation warning |
| `npm run lint` | Passed |
| `node --test tests/store*.mjs` | 75 passed, 5 skipped, 0 failed |
| `git diff --check` | Passed |

The full repository command `node --test tests/*.mjs` was also run. It produced 83
passes, 5 skips and 8 failures in unrelated homepage/navigation contract checks
(`home-navigation-contracts.test.mjs`); those failures are outside the Store suite
and were not changed in this investigation. No Store test failed.

Static/local checks do not prove Vercel runtime secret injection, Production Supabase
migration state, Razorpay provider behavior or payment-to-delivery behavior.

Remaining blockers before any claim of readiness:

- The new migration has not been applied to Production Supabase.
- The current deployed Production function still contains the `current_time` bug.
- The current Production deployment is from `main`, not this uncommitted branch.
- No runtime invocation has safely confirmed the pepper booleans on the intended
  deployed function.
- The original customer-name payload has not been reproduced; the source mapping is
  correct, but invalid input remains possible.
- No successful checkout, provider payment, webhook settlement, entitlement or
  private download was observed. Checkout remains unverified and no actual provider
  payment is authorized by this audit.
