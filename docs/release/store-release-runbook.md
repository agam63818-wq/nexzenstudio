# NexZen Studio Store release — operator execution handoff

**Status:** handoff prepared only. This document has not run `psql`, applied SQL, merged PR #10, changed Vercel, or enabled the Store.

**Approved release commit:** `f3fa1dceb6e6a35a2490e61a597243360be30c56`

**Target:** Supabase project `nexzenstudio`, ref `yeuadgcepwrjnnnsfldk`

**Purpose:** give an authorized operator one safe, repeatable execution path for the already-approved out-of-band Store bundle. This handoff resolves the missing local `psql` runner only; it does not waive the unresolved migration-history/prerequisite gate.

## 0. Non-negotiable release invariants

1. Run from an isolated Ubuntu/Linux runner against the approved **Session Pooler** connection only.
2. The only SQL file that may be applied is:
   `docs/release/store-migrations-0011-0016-transaction.sql`.
3. The bundle is deliberately outside `supabase/migrations/`. It has one explicit outer `BEGIN`/`COMMIT` and does not write `supabase_migrations.schema_migrations`.
4. Do not use Supabase CLI, `supabase db push`, `supabase migration repair`, `--include-all`, `supabase db reset`, direct migration-history writes, Dashboard Apply/Repair/Restore, the Supabase connector, or an ad-hoc SQL editor.
5. Do not add a row for `0009`, create a no-op `0009`, rename a migration, or otherwise repair the existing ledger. The existing ledger, including the missing `0009`, must remain unchanged.
6. `STORE_ENABLED=false` and `STORE_ALLOW_MOCK_FALLBACK=false` remain in force. No production application environment is changed by this handoff.
7. Do not merge PR #10 or deploy Vercel as part of this procedure.
8. A failed or ambiguous transaction is never retried blindly. The target is quarantined until a fresh read-only check establishes whether the transaction committed or rolled back.

The apply and postflight commands below are **conditional**. If the historical `0009` reconciliation or any other release prerequisite is not separately approved in writing, stop after preflight and do not run the apply command.

## 1. Runner and exact PostgreSQL client

### 1.1 Required runner

Use a disposable Ubuntu 22.04 (`jammy`) or Ubuntu 24.04 (`noble`) x86_64 VM/container with:

- root or narrowly scoped `sudo` for installing one client package;
- no application secrets, production source edits, or long-lived credentials;
- UTC clock/time synchronization;
- outbound access only to the approved package source and the approved Session Pooler host on TCP 5432;
- a clean checkout at the approved commit;
- no Supabase CLI requirement or installation.

Use **`psql` 17.6 exactly**. The previously observed target server is PostgreSQL 17.6.1; the client gate below intentionally requires the PostgreSQL 17.6 client. A newer/different client is not an automatic substitute for this release handoff. If the exact 17.6 package cannot be obtained from the approved package mirror, stop.

The installation below uses the signed PostgreSQL Global Development Group APT repository and pins the available `postgresql-client-17` package whose executable reports 17.6. It installs the client only, not a PostgreSQL server:

```bash
set -euo pipefail

. /etc/os-release
test "${ID:-}" = "ubuntu" || {
  printf 'STOP: this handoff requires an Ubuntu runner.\n' >&2
  exit 1
}
case "${VERSION_CODENAME:-}" in
  jammy|noble) ;;
  *)
    printf 'STOP: use Ubuntu 22.04 (jammy) or 24.04 (noble); got %s.\n' "${VERSION_CODENAME:-unknown}" >&2
    exit 1
    ;;
esac

sudo apt-get update
sudo apt-get install --yes --no-install-recommends ca-certificates curl gnupg

key_tmp="$(mktemp)"
trap 'rm -f -- "$key_tmp"' EXIT
curl --fail --silent --show-error \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc \
  --output "$key_tmp"

key_fingerprint="$(gpg --show-keys --with-colons "$key_tmp" \
  | awk -F: '$1 == "fpr" { print $10; exit }')"
test "$key_fingerprint" = "B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8" || {
  printf 'STOP: unexpected PostgreSQL APT signing-key fingerprint: %s\n' "$key_fingerprint" >&2
  exit 1
}

sudo install --directory --mode=0755 /etc/apt/keyrings
gpg --dearmor < "$key_tmp" \
  | sudo tee /etc/apt/keyrings/postgresql-archive-keyring.gpg >/dev/null
printf 'deb [signed-by=/etc/apt/keyrings/postgresql-archive-keyring.gpg] https://apt.postgresql.org/pub/repos/apt %s-pgdg main\n' \
  "$VERSION_CODENAME" \
  | sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null

sudo apt-get update
pgdg_client_package="$(apt-cache madison postgresql-client-17 \
  | awk '$3 ~ /^17\\.6-/ { print $3; exit }')"
test -n "$pgdg_client_package" || {
  printf 'STOP: no PostgreSQL client package reporting version 17.6 is available.\n' >&2
  exit 1
}
sudo apt-get install --yes --no-install-recommends \
  "postgresql-client-17=$pgdg_client_package"

psql --version
case "$(psql --version)" in
  'psql (PostgreSQL) 17.6'*) ;;
  *)
    printf 'STOP: installed client is not psql 17.6.\n' >&2
    exit 1
    ;;
esac
```

Record the `psql --version` output in the private evidence directory. Do not install or invoke `supabase`, `pg_dump` restore commands, or a PostgreSQL server for this release.

## 2. Secure Session Pooler connection requirements

The operator must obtain the connection details from the approved Supabase **Connect** panel or the release owner's secret manager. Do not infer a host from a URL in application configuration.

Minimum non-secret connection settings for this target are:

| Setting | Required value |
|---|---|
| Pooler mode | **Session Pooler**, not Transaction Pooler or direct database host |
| Host | Exact Session Pooler host from the Connect panel; for this `ap-south-1` project it is expected to have the form `aws-0-ap-south-1.pooler.supabase.com` and must be independently confirmed |
| Port | `5432` |
| Database | `postgres` |
| User | `postgres.yeuadgcepwrjnnnsfldk` or the exact owner role supplied by the approved connection details |
| TLS | `sslmode=verify-full` with the runner's trusted CA bundle |
| Target session | Read/write target; do not allow a read replica |

The secret must be the database password for that approved Session Pooler role. It is **not** a Supabase anon key, service-role JWT, dashboard token, Razorpay secret, or Vercel secret. The role must be authorized to create the approved Store tables, routines, policies, and Storage bucket rows; a read-only role cannot apply the bundle.

Use a one-time secret prompt or a secret manager to create a mode-600 `PGPASSFILE`. Do not put the password in a URI, command argument, shell history, `PGPASSWORD`, process log, evidence file, ticket, commit, or chat. Do not run `env`, `set`, `ps`, `psql \conninfo`, or diagnostic commands that could reveal the secret.

The following setup keeps the password out of command arguments and removes the temporary password file on exit. Run sections 2 through 7 in this same controlled shell; if the shell ends, re-establish the connection setup and create a new evidence directory rather than reusing a password file. The password prompt is intentionally interactive and silent:

```bash
set -euo pipefail

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
EVIDENCE="/var/tmp/nexzen-store-release-${STAMP}"
umask 077
mkdir --parents --mode=0700 "$EVIDENCE"

# Copy the exact non-secret values from the approved Connect panel. Do not
# replace Session Pooler port 5432 with Transaction Pooler port 6543.
export PGHOST='aws-0-ap-south-1.pooler.supabase.com'
export PGPORT='5432'
export PGDATABASE='postgres'
export PGUSER='postgres.yeuadgcepwrjnnnsfldk'
export PGSSLMODE='verify-full'
export PGSSLROOTCERT='/etc/ssl/certs/ca-certificates.crt'
export PGTARGETSESSIONATTRS='read-write'
export PGCONNECT_TIMEOUT='10'
export PGAPPNAME="nexzen-store-release-${STAMP}"

PGPASSFILE="$EVIDENCE/.pgpass"
export PGPASSFILE
trap 'rm -f -- "$PGPASSFILE"' EXIT

read -r -s -p 'Approved Session Pooler database password: ' SESSION_POOLER_SECRET
printf '\n'
case "$SESSION_POOLER_SECRET" in
  *$'\n'*|*$'\r'*)
    printf 'STOP: the password contains a line break and cannot be placed safely in .pgpass.\n' >&2
    exit 1
    ;;
esac

# .pgpass escapes backslashes and colons in the password. The secret is fed
# over stdin to sed; it is not placed in a process argument.
escaped_secret="$(printf '%s' "$SESSION_POOLER_SECRET" \
  | sed 's/\\/\\\\/g; s/:/\\:/g')"
printf '%s:%s:%s:%s:%s\n' \
  "$PGHOST" "$PGPORT" "$PGDATABASE" "$PGUSER" "$escaped_secret" \
  > "$PGPASSFILE"
unset SESSION_POOLER_SECRET escaped_secret
chmod 0600 "$PGPASSFILE"

psql -X -qAt -v ON_ERROR_STOP=1 \
  -c 'select current_database(), current_user, version();' \
  | tee "$EVIDENCE/connection-context.txt"
```

The connection probe must identify the intended database/role and PostgreSQL 17 server. A wrong host, wrong project ref, wrong role, TLS failure, read-only target, or any inability to read the required catalogs is a stop condition. Do not weaken TLS or permissions to make the probe pass.

## 3. Freeze the approved checkout and verify local artifacts

Run from a clean checkout of the existing branch. Replace only the local path; do not switch branches or pull new commits during the handoff:

```bash
set -euo pipefail
cd /path/to/nexzenstudio

RELEASE_SHA='f3fa1dceb6e6a35a2490e61a597243360be30c56'
test "$(git rev-parse HEAD)" = "$RELEASE_SHA" || {
  printf 'STOP: checkout is not the approved release commit.\n' >&2
  exit 1
}
test -z "$(git status --porcelain)" || {
  printf 'STOP: worktree is not clean.\n' >&2
  exit 1
}

git rev-parse --abbrev-ref HEAD | tee "$EVIDENCE/branch.txt"
git rev-parse HEAD | tee "$EVIDENCE/commit.txt"

sha256sum -c docs/release/store-migrations-0011-0016.sha256 \
  | tee "$EVIDENCE/bundle-checksum.txt"
node --test tests/store-release-bundle.test.mjs \
  | tee "$EVIDENCE/bundle-contract-tests.txt"
```

Every checksum and bundle contract test must pass. Stop on any mismatch, changed source order, missing outer transaction, CMS reference, migration-ledger reference, or test failure.

## 4. Read-only preflight

### 4.1 Capture the ledger without changing it

The preflight ledger check intentionally expects the known gap: versions `0001`–`0008` and `0010`, with no `0009` and no Store versions. It is a preservation check, not a repair step:

```bash
set -euo pipefail

cat > "$EVIDENCE/expected-ledger-versions.txt" <<'EOF'
0001
0002
0003
0004
0005
0006
0007
0008
0010
EOF

psql -X -qAt -v ON_ERROR_STOP=1 \
  -c 'select version from supabase_migrations.schema_migrations order by version;' \
  > "$EVIDENCE/preflight-ledger-versions.txt"
psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 \
  -c 'select version, name from supabase_migrations.schema_migrations order by version;' \
  > "$EVIDENCE/preflight-ledger.tsv"

diff -u "$EVIDENCE/expected-ledger-versions.txt" \
  "$EVIDENCE/preflight-ledger-versions.txt"

if grep -qx '0009' "$EVIDENCE/preflight-ledger-versions.txt"; then
  printf 'STOP: 0009 is present unexpectedly; do not alter or normalize the ledger.\n' >&2
  exit 1
fi
if grep -Eq '^(0011|0012|0013|0014|0015|0016)$' \
  "$EVIDENCE/preflight-ledger-versions.txt"; then
  printf 'STOP: a Store version is already present in the ledger.\n' >&2
  exit 1
fi

printf '%s\n' \
  'The nine known ledger versions are unchanged; 0009 remains absent.' \
  'No command in this handoff writes migration history.' \
  | tee "$EVIDENCE/ledger-preservation.txt"
```

The `diff` must be empty. If the owner has not separately supplied an approved, non-mutating reconciliation record for the missing `0009` dependency/history, **stop here**. The absence of `0009` is not permission to apply the Store bundle and is never fixed by this runbook. Do not create or run a placeholder migration. The apply section is reachable only after that separate release-owner gate is satisfied.

### 4.2 Run the complete documented read-only catalog verification

`docs/staging-readonly-verification.sql` contains only catalog reads inside `BEGIN READ ONLY`/`COMMIT`. Run it once before any apply and retain both streams privately:

```bash
set -euo pipefail

psql -X -v ON_ERROR_STOP=1 -v ON_ERROR_ROLLBACK=off \
  -P pager=off \
  -f docs/staging-readonly-verification.sql \
  > "$EVIDENCE/preflight-catalog.txt" \
  2> "$EVIDENCE/preflight-catalog.stderr.txt"

test ! -s "$EVIDENCE/preflight-catalog.stderr.txt" || {
  printf 'STOP: read-only preflight emitted an error or warning.\n' >&2
  exit 1
}

cat > "$EVIDENCE/cms-invariants.sql" <<'SQL'
BEGIN READ ONLY;

with required(relation_name) as (
  values
    ('admins'), ('analytics'), ('apks'), ('blogs'), ('categories'),
    ('comments'), ('downloads'), ('gallery'), ('games'), ('image_prompts'),
    ('likes'), ('prompts'), ('resources'), ('settings'), ('tags'), ('tools'),
    ('video_prompts'), ('views')
)
select 'relation' as record_type,
       r.relation_name,
       (c.oid is not null) as exists,
       coalesce(c.relrowsecurity, false) as rls_enabled,
       coalesce(c.relforcerowsecurity, false) as rls_forced
from required r
left join pg_class c
  on c.relnamespace = 'public'::regnamespace
 and c.relname = r.relation_name
order by r.relation_name;

select 'policy' as record_type,
       schemaname,
       tablename,
       policyname,
       permissive,
       roles,
       cmd,
       qual,
       with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'admins', 'analytics', 'apks', 'blogs', 'categories', 'comments',
    'downloads', 'gallery', 'games', 'image_prompts', 'likes', 'prompts',
    'resources', 'settings', 'tags', 'tools', 'video_prompts', 'views'
  )
order by schemaname, tablename, policyname;

select 'is_admin' as record_type,
       pg_get_userbyid(p.proowner) as owner_role,
       p.prosecdef as security_definer,
       coalesce(array_to_string(p.proconfig, ','), 'DEFAULT CONFIG') as configuration,
       coalesce(array_to_string(p.proacl, E'\n'), 'DEFAULT ACL') as acl,
       pg_get_functiondef(p.oid) as definition
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname = 'is_admin'
  and pg_get_function_identity_arguments(p.oid) = '';

COMMIT;
SQL

psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 -v ON_ERROR_ROLLBACK=off \
  -f "$EVIDENCE/cms-invariants.sql" \
  > "$EVIDENCE/preflight-cms-invariants.tsv" \
  2> "$EVIDENCE/preflight-cms-invariants.stderr.txt"
test ! -s "$EVIDENCE/preflight-cms-invariants.stderr.txt" || {
  printf 'STOP: CMS invariant preflight failed.\n' >&2
  exit 1
}
```

Review the captured result against the approved baseline before proceeding. The clean-target preflight must show:

- the existing CMS relations present and their RLS state/policies/`is_admin()` metadata unchanged;
- no `store_*` table/relation name collision;
- no `store-public` or `store-private` bucket row or incompatible Storage object/policy collision;
- no Store routines, policies, constraints, or ledger entries already installed;
- the existing ledger exactly preserved, including missing `0009`;
- required extensions and catalog permissions available to the approved runner.

If any CMS relation, CMS policy, CMS function, Auth catalog object, Storage baseline, ledger row, Store name, bucket, constraint, or prerequisite differs unexpectedly, stop. Do not “make the preflight pass” with a repair or cleanup statement.

A pristine target will not have the live `0014` provider-order constraint yet. The bundle's `0015` body checks for the exact constraint immediately after `0014` creates it. If preflight finds any pre-existing `store_payments` table or Store schema, stop unless the release owner has separately reconciled that target and the exact constraint `store_payments_order_id_provider_order_id_key` with definition `UNIQUE (order_id, provider_order_id)` is present exactly once.

## 5. Conditional application of the approved bundle

Do not execute this section until all of these are true and recorded privately:

- the approved operator is satisfied that the target host/ref/role is correct;
- the clean preflight passed with no unexpected CMS, Auth, Storage, Store, ledger, or prerequisite change;
- the release owner has separately resolved/accepted the `0009` dependency/history gate without writing the ledger;
- the checksum and bundle contract tests passed;
- `STORE_ENABLED=false` and `STORE_ALLOW_MOCK_FALLBACK=false` are confirmed in the deployment configuration;
- the operator has an approved production recovery/forward-only remediation plan; these migrations have no general down migration and the production target must not be discarded or recreated.

The bundle already contains its own single outer transaction. Therefore **do not add `--single-transaction`** and do not split the file into six commands. `ON_ERROR_STOP=1` plus the bundle's `BEGIN`/`COMMIT` makes any error before `COMMIT` abort the transaction:

```bash
set -euo pipefail

set +e
psql -X \
  -v ON_ERROR_STOP=1 \
  -v ON_ERROR_ROLLBACK=off \
  -P pager=off \
  -f docs/release/store-migrations-0011-0016-transaction.sql \
  > "$EVIDENCE/apply.stdout.txt" \
  2> "$EVIDENCE/apply.stderr.txt"
apply_rc=$?
set -e

printf '%s\n' "$apply_rc" > "$EVIDENCE/apply.exit-code.txt"
if [ "$apply_rc" -ne 0 ]; then
  printf 'STOP: the Store transaction failed or its result is ambiguous; do not rerun it.\n' >&2
  exit "$apply_rc"
fi
```

The command must not be changed to `supabase db push`, `supabase migration up`, `supabase migration repair`, `--include-all`, a direct SQL editor, or a sequence of individual migration files. It must not be preceded or followed by any manual insert/update/delete against `supabase_migrations.schema_migrations`.

## 6. Transaction failure handling

If `psql` exits nonzero, the connection drops, the runner loses network after sending `COMMIT`, or the output does not clearly show a successful commit:

1. Leave `STORE_ENABLED=false` and stop all Store traffic.
2. Do not retry the bundle, run a subset, run a “repair”, delete objects, or edit the ledger.
3. Preserve `apply.stdout.txt`, `apply.stderr.txt`, exit code, UTC time, commit SHA, and the private connection context. Scrub any accidental secret before sharing evidence.
4. Open a **new** Session Pooler connection and rerun only the read-only ledger/catalog checks. Do not use the failed connection for diagnosis.
5. If no Store object exists and the ledger is unchanged, the transaction likely rolled back, but still require release-owner review before any new attempt.
6. If any Store object exists, or the ledger differs, or the postflight is incomplete, quarantine the target and keep the Store disabled. Preserve the production state and involve the release owner/DBA for an approved backup restore or separately reviewed forward-only remediation; never discard/recreate production, guess a down migration, or repair history.
7. If the client reports failure after the server may have committed, treat the state as ambiguous until the complete postflight proves a coherent committed state. Do not rerun merely because the client did not receive the final response.

## 7. Read-only postflight

Run postflight only after the apply command returns zero. A zero exit code is not by itself a release approval; every catalog check must pass.

```bash
set -euo pipefail

psql -X -v ON_ERROR_STOP=1 -v ON_ERROR_ROLLBACK=off \
  -P pager=off \
  -f docs/staging-readonly-verification.sql \
  > "$EVIDENCE/postflight-catalog.txt" \
  2> "$EVIDENCE/postflight-catalog.stderr.txt"

test ! -s "$EVIDENCE/postflight-catalog.stderr.txt" || {
  printf 'STOP: postflight emitted an error or warning.\n' >&2
  exit 1
}

psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 \
  -c 'select version, name from supabase_migrations.schema_migrations order by version;' \
  > "$EVIDENCE/postflight-ledger.tsv"

cmp --silent "$EVIDENCE/preflight-ledger.tsv" \
  "$EVIDENCE/postflight-ledger.tsv" || {
  printf 'STOP: migration ledger changed.\n' >&2
  diff -u "$EVIDENCE/preflight-ledger.tsv" "$EVIDENCE/postflight-ledger.tsv" || true
  exit 1
}

psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 -v ON_ERROR_ROLLBACK=off \
  -f "$EVIDENCE/cms-invariants.sql" \
  > "$EVIDENCE/postflight-cms-invariants.tsv" \
  2> "$EVIDENCE/postflight-cms-invariants.stderr.txt"
test ! -s "$EVIDENCE/postflight-cms-invariants.stderr.txt" || {
  printf 'STOP: CMS invariant postflight failed.\n' >&2
  exit 1
}
cmp --silent "$EVIDENCE/preflight-cms-invariants.tsv" \
  "$EVIDENCE/postflight-cms-invariants.tsv" || {
  printf 'STOP: CMS relations, policies, or is_admin() metadata changed.\n' >&2
  diff -u "$EVIDENCE/preflight-cms-invariants.tsv" \
    "$EVIDENCE/postflight-cms-invariants.tsv" || true
  exit 1
}
```

The ledger and CMS invariant comparisons must be byte-for-byte identical. This is required because the out-of-band bundle must not add `0011`–`0016`, alter the existing missing `0009` state, or modify the existing CMS baseline.

Run these postflight object assertions in a fresh read-only command. A result other than the stated expected value is a stop:

```bash
set -euo pipefail

missing_store_tables="$(psql -X -qAt -v ON_ERROR_STOP=1 <<'SQL'
with required(relation_name) as (
  values
    ('store_products'),
    ('store_product_components'),
    ('store_product_features'),
    ('store_product_delivery_items'),
    ('store_sales_pages'),
    ('store_sales_page_blocks'),
    ('store_sales_page_block_products'),
    ('store_customers'),
    ('store_product_access'),
    ('store_product_access_events'),
    ('store_guest_claim_tokens'),
    ('store_guest_claim_sessions'),
    ('store_guest_claim_rate_limits'),
    ('store_orders'),
    ('store_order_items'),
    ('store_payments'),
    ('store_refunds'),
    ('store_payment_events'),
    ('store_entitlements'),
    ('store_order_item_components'),
    ('store_checkout_idempotency'),
    ('store_coupons'),
    ('store_coupon_redemptions'),
    ('store_analytics_events'),
    ('store_settings')
)
select count(*)
from required
where to_regclass(format('public.%I', relation_name)) is null;
SQL
)"
test "$missing_store_tables" = '0' || {
  printf 'STOP: expected Store tables are missing; missing count=%s.\n' "$missing_store_tables" >&2
  exit 1
}

bucket_match_count="$(psql -X -qAt -v ON_ERROR_STOP=1 <<'SQL'
with expected(id, name, is_public, max_bytes, mime_types) as (
  values
    (
      'store-public', 'store-public', true, 10485760,
      array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif']::text[]
    ),
    (
      'store-private', 'store-private', false, 524288000,
      array[
        'application/pdf', 'application/zip', 'application/x-zip-compressed',
        'text/plain', 'text/markdown', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'video/mp4', 'video/quicktime'
      ]::text[]
    )
)
select count(*)
from storage.buckets b
join expected e on e.id = b.id
where b.name = e.name
  and b.public = e.is_public
  and b.file_size_limit = e.max_bytes
  and b.allowed_mime_types = e.mime_types;
SQL
)"
test "$bucket_match_count" = '2' || {
  printf 'STOP: Store bucket settings do not exactly match the approved bundle.\n' >&2
  exit 1
}
```

Finally, review `postflight-catalog.txt` section by section. All of the following are required:

- all 25 expected Store relations exist with RLS enabled and the intended force-RLS state;
- Store columns, defaults, foreign keys, constraints, indexes, triggers, policies, table grants, and Storage rows match the approved migrations;
- the `0015` provider-order replacement completed and the final payment-attempt index/constraint state is correct;
- all expected Store routines exist with the approved identity arguments, trusted owner, `SECURITY DEFINER` state where specified, `search_path = pg_catalog, public, pg_temp`, and service-role-only execute ACLs;
- every `security_regression_pass` row in the verification output is `true`;
- no anonymous/authenticated/PUBLIC execute grant or browser write policy was introduced for a server-only Store routine/table;
- the 18 CMS relations, CMS policies, `public.is_admin()` owner/security/search-path/ACL/definition, Auth catalog, existing Storage objects, and preflight CMS snapshot are unchanged;
- the only new Storage rows are the exact `store-public` and `store-private` buckets with the approved visibility, size, and MIME settings;
- the migration ledger is byte-for-byte unchanged, including the absent `0009` and absent `0011`–`0016` rows.

Any missing row, unexpected row, false security result, policy/grant drift, CMS difference, bucket mismatch, ledger difference, catalog error, or inability to inspect a required object is a failed postflight. Stop and do not merge or deploy.

## 8. Handoff completion criteria

The operator may return a **database execution report** only if the exact evidence directory contains:

- `psql` version showing 17.6;
- target connection context without credentials;
- clean approved commit and checksum/test output;
- preflight ledger/catalog output and the separate `0009` gate decision;
- apply stdout/stderr and zero exit code, if the conditional apply was authorized;
- postflight catalog output, exact ledger comparison, Store table assertion, bucket assertion, and reviewer disposition of CMS/RLS/Storage/function/policy checks.

This handoff does not authorize the following phases. After a successful postflight, keep `STORE_ENABLED=false` and `STORE_ALLOW_MOCK_FALLBACK=false` until the separately required real Supabase Auth/Storage/download, Razorpay checkout/webhook/refund, Resend, entitlement, duplicate-payment, and guest-claim integration tracks pass. Skipped external integration tests must remain explicitly skipped.

No PR merge, `main` SHA change, Vercel deployment, production URL, or Store activation is produced by this runbook.
