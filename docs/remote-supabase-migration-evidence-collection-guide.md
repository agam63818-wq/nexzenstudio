# Remote Supabase Migration Evidence Collection Guide

**Project:** NexZen Studio  
**Project ref:** `yeuadgcepwrjnnnsfldk`  
**Purpose:** collect read-only evidence for an independent migration review  
**Scope:** no migration application, database mutation, deployment, setting change, secret retrieval, or paid infrastructure

This guide is deliberately conservative. A schema dump shows the current resulting schema; it does **not** recover the original SQL that produced it. Supabase's migration history records migration metadata, not a guaranteed copy of every historical SQL file. For the original `0005`–`0010` files, use the repository, CI/release artifacts, project-owner backups, or another authorized source with provenance.

## 0. Rules before starting

1. Work in a fresh temporary directory or a disposable clone. Do not run the commands from a checkout that contains uncommitted work.
2. Use an authorized Supabase account or a read-only database credential. Do not request, print, paste, commit, or share passwords, API tokens, service-role keys, provider secrets, or claim peppers.
3. Do not use `supabase db push`, `supabase migration up`, `supabase migration repair`, `supabase db reset`, `supabase db pull`, or any Dashboard action labelled Apply, Repair, Reset, Branch, Restore, or Save.
4. Do not use `supabase db query` unless the SQL is a `SELECT`/catalog query inside an explicit read-only transaction.
5. Save outputs as evidence files, not as new migrations. Never mark `0009` applied just to make the lists match.
6. Keep the evidence directory access-controlled. A schema dump can reveal table names, policy logic, function bodies, internal URLs, and object paths even when it contains no user data.

## 1. Create an evidence workspace

Run locally; these commands only create local folders and capture tool output.

```bash
set -eu

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
EVIDENCE="remote-supabase-evidence-${STAMP}"
mkdir -p "$EVIDENCE"/{cli,remote,local,artifacts,comparison}
printf 'Evidence directory: %s\n' "$EVIDENCE" | tee "$EVIDENCE/README-start.txt"
```

Expected output resembles:

```text
Evidence directory: remote-supabase-evidence-20261203T120000Z
```

Record the operator, UTC time, project ref, tool versions, and whether each output came from CLI, Dashboard, SQL connection, Git, or CI. Do not record credentials.

## 2. Confirm the local tools without contacting the database

These commands only print local tool versions/help.

```bash
for tool in supabase pg_dump psql git; do
  if command -v "$tool" >/dev/null 2>&1; then
    "$tool" --version | tee "$EVIDENCE/cli/${tool}-version.txt"
  else
    printf '%s: not installed\n' "$tool" | tee "$EVIDENCE/cli/${tool}-version.txt"
  fi
done
```

If a command is unavailable, record `not installed`; do not install a tool by copying credentials into a command. The CLI version matters because recent CLI versions use `--remote`, while older versions use the deprecated-but-supported `--linked`/`--project-ref` aliases.

To inspect available flags without connecting:

```bash
supabase db dump --help > "$EVIDENCE/cli/db-dump-help.txt"
supabase migration list --help > "$EVIDENCE/cli/migration-list-help.txt"
supabase migration fetch --help > "$EVIDENCE/cli/migration-fetch-help.txt"
```

## 3. Link the CLI safely

### 3.1 Required access

- **Supabase CLI:** yes.
- **Supabase Management API login:** yes; the operator must already have access to the project.
- **Database password:** the CLI may prompt for it when linking or dumping. Enter it interactively or use the operator's secure credential store; never put it in shell history or this guide.
- **Organization owner:** not normally required if the operator already has sufficient project/database access. An organization owner may be needed to grant project access or retrieve protected CI/backup records.

In a temporary clone, link by project ref:

```bash
supabase link yeuadgcepwrjnnnsfldk
```

For older CLI releases, the equivalent is:

```bash
supabase link --project-ref yeuadgcepwrjnnnsfldk
```

Expected output is a confirmation that the local Supabase project is linked to the NexZen Studio project. If prompted for the database password, type it at the prompt; do not add `--password 'value'` to a command.

Linking changes local CLI metadata only. It does not apply migrations. Still, use a temporary clone and do not commit generated link/config files.

## 4. Capture remote migration history

### 4.1 CLI history listing

After linking, run:

```bash
supabase migration list --linked \
  | tee "$EVIDENCE/remote/migration-list-cli.txt"
```

Some newer CLI releases accept a remote target on database commands but still use the linked target for `migration list`; use the exact flags shown by `supabase migration list --help`. The expected format is a table similar to:

```text
LOCAL │ REMOTE │ TIME (UTC)
──────┼────────┼──────────────────────
      │ 0001   │ 2026-07-24 15:04:06
      │ 0002   │ 2026-07-24 15:04:16
...
      │ 0010   │ 2026-07-28 08:29:25
```

The exact names may be shown in a separate column or through the Dashboard/Management API. Preserve the raw output; do not edit it to insert `0009`.

### 4.2 Optional read-only database history query

This provides a second, database-authenticated record. Use a read-only database connection and run only the following transaction. The connection details can be copied from the Supabase Dashboard **Connect** panel, but the password must be entered interactively.

```bash
psql -W \
  --host "$DB_HOST" \
  --port "${DB_PORT:-5432}" \
  --username "$DB_USER" \
  --dbname "$DB_NAME" \
  -X -v ON_ERROR_STOP=1 \
  > "$EVIDENCE/remote/migration-history.txt" <<'SQL'
BEGIN READ ONLY;
SELECT version, name, inserted_at
FROM supabase_migrations.schema_migrations
ORDER BY version;
COMMIT;
SQL
```

`DB_HOST`, `DB_USER`, and `DB_NAME` are placeholders supplied by the authorized operator. Do not put the password in those variables or in the command. If the project uses a connection URI instead, keep it in a secure process environment and do not echo it.

Expected result is a result set with `version`, `name`, and `inserted_at`. The important evidence is whether a row exists for `0009` and whether rows exist for `0011`–`0015`; an absent row is an observation, not proof of why it is absent.

### 4.3 Arena/Supabase connector alternative

If the Supabase connector is enabled, its read-only migration-history operation can capture project migration versions/names/timestamps without a database password. Save the returned result as `remote/migration-history-connector.json` or `.txt`. The connector does **not** retrieve original SQL bodies and does not replace a schema dump.

## 5. Obtain the schema-only export

There are two useful exports because Supabase CLI intentionally excludes managed schemas such as `auth` and `storage` from its normal database dump.

### 5.1 Public schema with Supabase CLI

Supabase CLI `db dump` is schema-only by default. Do **not** add `--data-only`; there is not a need to add a `--schema-only` flag to the CLI command.

For current CLI releases:

```bash
supabase db dump \
  --remote=yeuadgcepwrjnnnsfldk \
  --schema public \
  --file "$EVIDENCE/remote/public-schema-cli.sql" \
  2> "$EVIDENCE/remote/public-schema-cli.stderr.txt"
```

For older CLI releases:

```bash
supabase db dump \
  --linked \
  --schema public \
  --file "$EVIDENCE/remote/public-schema-cli.sql" \
  2> "$EVIDENCE/remote/public-schema-cli.stderr.txt"
```

Expected CLI output resembles:

```text
Dumping schemas from remote database...
Dumped schema to .../public-schema-cli.sql.
```

Expected file content begins with PostgreSQL dump comments and contains DDL such as `CREATE TABLE`, `CREATE FUNCTION`, `CREATE POLICY`, `CREATE TRIGGER`, indexes, constraints, and grants. It must not contain application table data.

The `--remote=...` form requires a linked project in current CLI releases. If the installed CLI rejects it, use the `--linked` form shown above and preserve the CLI help output with the evidence.

### 5.2 Complete `public` + `storage` schema with native `pg_dump`

The CLI's normal dump excludes the managed `storage` schema. To include `public` and `storage`, use a native PostgreSQL client with a database connection string/details supplied by an authorized operator:

```bash
pg_dump -W \
  --host "$DB_HOST" \
  --port "${DB_PORT:-5432}" \
  --username "$DB_USER" \
  --dbname "$DB_NAME" \
  --schema-only \
  --schema=public \
  --schema=storage \
  --file="$EVIDENCE/remote/public-storage-schema-pgdump.sql"
```

`-W` prompts for the password. Do not place the password in the command. Do not add `--no-privileges` or `--no-acl` if grants are part of the review; those flags would discard permission evidence. Do not add `--clean`, `--create`, or any restore-related flag. `pg_dump` reads the database and writes a local file; it does not apply the dump.

If the database role cannot read managed schemas, ask an authorized database owner for the same read-only export rather than weakening permissions or using a service key. The exact export should include:

- `public` and `storage` table definitions;
- functions and function definitions;
- triggers, indexes, constraints, and foreign keys;
- RLS enable/force state and policies;
- ACL/grant statements where the role can see them.

### 5.3 Storage bucket metadata is separate from a schema-only dump

`storage.buckets` rows are data, not table definitions. Capture only the non-secret bucket metadata with the read-only `psql` transaction below:

```bash
psql -W \
  --host "$DB_HOST" \
  --port "${DB_PORT:-5432}" \
  --username "$DB_USER" \
  --dbname "$DB_NAME" \
  -X -v ON_ERROR_STOP=1 \
  > "$EVIDENCE/remote/storage-buckets.txt" <<'SQL'
BEGIN READ ONLY;
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;
COMMIT;
SQL
```

Expected output contains one row per bucket and columns for bucket name, public/private status, size limit, and MIME allowlist. Do not export object contents. If object-path inventory is needed for reconciliation, export only the minimum path metadata and redact paths that are sensitive.

## 6. Retrieve original SQL for remote `0005`–`0010`

### 6.1 What Supabase can and cannot provide

The following can provide migration metadata:

- Supabase CLI `migration list --linked`;
- Supabase CLI migration-history fetch/list commands;
- Dashboard migration history;
- the Supabase connector's read-only migration listing;
- the `supabase_migrations.schema_migrations` catalog query.

These sources do **not** reliably provide the original SQL body for an applied migration. `supabase db dump` provides the current resulting schema, not historical migration files. `supabase db pull` is not an evidence-retrieval command and may offer to update remote migration history; do not use it here.

### 6.2 Search an authorized Git repository

First preserve the repository and branch/commit identity. Record a sanitized repository name/URL manually; do not save a remote URL that contains an embedded credential.

```bash
git rev-parse --show-toplevel | tee "$EVIDENCE/local/repository-root.txt"
git rev-parse --abbrev-ref HEAD | tee "$EVIDENCE/local/current-branch.txt"
git rev-parse HEAD | tee "$EVIDENCE/local/current-commit.txt"
git log --all --date=iso-strict --format='%H %ad %s' \
  | tee "$EVIDENCE/local/git-history.txt"
```

Search all local refs without changing them:

```bash
git log --all --name-only --format= \
  -- 'supabase/migrations/*' \
  | sort -u \
  | tee "$EVIDENCE/local/migration-paths-seen.txt"

git log --all --grep='0005\|0006\|0007\|0008\|0009\|0010' \
  --date=iso-strict --format='%H %ad %s' \
  | tee "$EVIDENCE/local/migration-commit-search.txt"
```

If an authorized commit/tag contains a candidate file, inspect it without checkout or merge:

```bash
git show --stat --oneline <COMMIT_SHA>
git show <COMMIT_SHA>:supabase/migrations/<EXACT_FILE>.sql \
  > "$EVIDENCE/artifacts/<REMOTE_VERSION>-original.sql"
sha256sum "$EVIDENCE/artifacts/<REMOTE_VERSION>-original.sql" \
  | tee -a "$EVIDENCE/artifacts/SHA256SUMS"
```

Replace angle-bracket placeholders only with an exact SHA and path supplied by the repository history. Do not invent a file path from the version number. `git show` reads the object; it does not change the worktree.

For each candidate, record the commit SHA, tag, path, file hash, remote version/name, and evidence tying that commit to the project deployment. A file with a familiar name but no provenance is not enough.

### 6.3 Search GitHub/CI/release artifacts

If the original file is not in the current clone, an authorized repository reader can use GitHub CLI or the GitHub web UI to locate a tag, release, workflow artifact, or deployment commit. Read-only examples:

```bash
gh repo view OWNER/REPOSITORY --json nameWithOwner,defaultBranchRef \
  | tee "$EVIDENCE/local/github-repository.json"
gh release list --repo OWNER/REPOSITORY \
  | tee "$EVIDENCE/local/github-releases.txt"
gh run list --repo OWNER/REPOSITORY --limit 50 \
  | tee "$EVIDENCE/local/github-workflows.txt"
```

If the owner identifies an exact workflow run and artifact, download it to the evidence directory:

```bash
gh run download <RUN_ID> --repo OWNER/REPOSITORY \
  --name <EXACT_ARTIFACT_NAME> \
  --dir "$EVIDENCE/artifacts/ci-<RUN_ID>"
```

This downloads an artifact locally; it does not deploy or modify the repository. It requires repository/CI artifact access. Verify the artifact's manifest and SHA-256, and keep the run ID and workflow commit in the evidence record.

Do not guess `OWNER`, `REPOSITORY`, `RUN_ID`, or an artifact name. Use values supplied by the repository owner or returned by the read-only listing commands.

### 6.4 Dashboard and owner records

Use the Supabase Dashboard only to:

- view and save the migration version/name/timestamp list;
- copy the project ref and non-secret project metadata;
- obtain the database connection details from **Connect**;
- run the read-only catalog queries in §4.2 and §5.3, if authorized.

The Dashboard migration page may not contain the original SQL file. Ask the project/organization owner for:

- the original migration repository or tag;
- CI/CD migration artifacts and deployment logs;
- backup/export records;
- any SQL Editor history showing an out-of-band migration;
- the identity and timestamp of the deployment that produced each remote version.

Owner access is required if these records are private, if the project member cannot see migration/deployment history, or if the database password/connection access must be delegated. Do not ask the owner to change production settings for this evidence exercise.

## 7. Investigate the missing `0009` correctly

Use this decision process:

### Step 1: Preserve the observation

Save all independent history outputs. State exactly:

> Remote history observed: `0001`–`0008`, then `0010`; no `0009` row was returned.

Do not state “`0009` was never applied” unless an owner-controlled deployment record proves that conclusion.

### Step 2: Search provenance

Search the original repository, all protected branches/tags, CI artifacts, release bundles, deployment logs, and owner backups for:

- a file whose remote version is `0009`;
- a migration with a different filename but the same application timestamp;
- an out-of-band SQL script around the gap;
- a migration that was renamed or squashed before/after application.

Record negative searches as evidence too: repository/ref searched, date, query, and result count.

### Step 3: Compare resulting objects without attributing them

Use the schema dump and catalog extracts to identify changes that exist remotely but not in local `0001`–`0004`. Label them as **unattributed schema differences**. Do not call them “the contents of `0009`.” A resulting column or policy can have been created by a manual SQL action, another migration number, a Dashboard action, or a prior backup restore.

### Step 4: Classify the disposition

Use one of these explicit outcomes:

1. **Resolved:** original `0009` SQL and deployment evidence found; hash and provenance recorded.
2. **Out-of-band change:** schema/deployment evidence shows a change occurred outside the migration ledger; record the exact evidence and keep the ledger gap visible.
3. **Unresolved:** no reliable artifact or deployment evidence; do not fabricate, repair, or mark applied.

Only an owner-approved reconciliation plan may determine a future migration sequence. This guide does not create or repair `0009`.

## 8. Compare remote schema with local migrations `0001`–`0015`

### 8.1 Inventory and hash the local files

Run from the repository root in a clean checkout:

```bash
find supabase/migrations -maxdepth 1 -type f -name '*.sql' -print \
  | sort | tee "$EVIDENCE/local/local-migration-files.txt"

sha256sum supabase/migrations/*.sql \
  | tee "$EVIDENCE/local/local-migration-sha256.txt"

git ls-files supabase/migrations \
  | sort | tee "$EVIDENCE/local/local-migration-tracked.txt"
```

Expected local inventory for this branch includes `0001`–`0004` and prepared `0011`–`0015`; it does not prove the contents of remote `0005`–`0010`.

### 8.2 Use a read-only Supabase schema diff when available

After linking, run the diff without `-f`. Never ask the CLI to write a new migration file during evidence collection.

Current CLI form:

```bash
supabase db diff \
  --remote=yeuadgcepwrjnnnsfldk \
  --schema public \
  > "$EVIDENCE/comparison/db-diff-public.txt"
```

Older CLI form:

```bash
supabase db diff \
  --linked \
  --schema public \
  > "$EVIDENCE/comparison/db-diff-public.txt"
```

This is a comparison aid, not proof of migration equivalence. It may require a local Docker/shadow database and may report differences caused by the unresolved historical chain. Do not pass `-f`, and do not apply its output.

### 8.3 Compare normalized schema exports

Keep the original dumps unchanged. Create normalized review copies only if the reviewer documents the normalization (for example, removing dump headers, volatile comments, or owner lines). Do not discard policies, functions, triggers, constraints, or ACLs.

```bash
diff -u \
  "$EVIDENCE/remote/public-schema-cli.sql" \
  "$EVIDENCE/remote/public-storage-schema-pgdump.sql" \
  > "$EVIDENCE/comparison/public-vs-public-storage.diff" || test $? -eq 1
```

That particular diff is only useful for understanding CLI managed-schema exclusions; it is not a local-vs-remote compatibility test. For compatibility, compare the remote dump against a locally executed schema in a disposable local PostgreSQL/Supabase environment, or use `supabase db diff` with the local migration set. Do not execute the local files against the connected project.

### 8.4 Build an object-level comparison checklist

For each local migration `0001`–`0015`, make a row containing:

- local filename and SHA-256;
- declared prerequisites;
- tables/columns/indexes/constraints added;
- functions/triggers/policies/grants added;
- expected remote object name and type;
- remote evidence location (dump line/object catalog row);
- result: `present`, `different`, `absent`, or `unattributed`;
- reviewer notes and required action.

Useful read-only searches are:

```bash
grep -nE 'CREATE TABLE|ALTER TABLE|CREATE.*FUNCTION|CREATE POLICY|CREATE TRIGGER|GRANT|REVOKE' \
  supabase/migrations/*.sql \
  > "$EVIDENCE/local/local-object-statements.txt"

grep -nE 'store_|is_admin|0009|0005|0006|0007|0008|0010' \
  "$EVIDENCE/remote/public-schema-cli.sql" \
  > "$EVIDENCE/comparison/remote-commerce-search.txt" || true
```

Interpret results carefully:

- `store_*` absent remotely means `0011`–`0015` are not present there; it does not prove anything about `0009`.
- A matching table/function name is not checksum equivalence.
- A matching resulting column is not proof of which migration created it.
- Migration history names/timestamps are not SQL bodies.
- `supabase gen types` can provide supplemental public table/type evidence, but generated types do not prove RLS, triggers, grants, function bodies, or Storage configuration.

## 9. Access and permission matrix

| Action | Needs Supabase CLI | Needs DB connection/password | Needs Dashboard | Typical permission |
|---|---:|---:|---:|---|
| `supabase --version`, help, local Git inventory | Yes/optional | No | No | Local shell/repository read access |
| `supabase link` | Yes | Often prompts for DB password | No | Supabase project access plus CLI login; owner may need to grant access |
| `supabase migration list --linked` | Yes | CLI may use linked DB access | No | Project/database migration metadata access |
| Supabase connector migration list | No | No | No | Connected Supabase project access in the conversation |
| `supabase db dump --remote/--linked --schema public` | Yes | Usually linked database access/password | No | Database/schema read access; hosted CLI container may be required |
| Native `pg_dump` for `public,storage` | No | Yes | Only to copy connection details | DB role able to connect and read both schemas; owner/high-privilege read access may be needed for complete ACLs |
| Read-only `psql` catalog queries | No | Yes | Optional SQL Editor alternative | DB role with catalog and target-schema SELECT access |
| View migration list in Dashboard | No | No | Yes | Project member with database/Dashboard access |
| Retrieve original SQL from Git | No | No | No | Read access to the original repository/ref |
| Download private CI/release artifact | No | No database password | No | Repository/workflow artifact read access; owner/admin may be needed |
| Access protected backups/deployment logs or grant project access | No | No | Maybe | Project/organization owner or delegated administrator |

No row in this table authorizes changing the project. If an operator lacks a needed permission, record `not available`; do not work around it by creating keys, changing settings, or using a service key.

## 10. Evidence package to save

Use a stable, access-controlled package with these files or equivalent names:

```text
remote-supabase-evidence-<UTC>/
├── README.md
├── SHA256SUMS
├── cli/
│   ├── supabase-version.txt
│   ├── pg_dump-version.txt
│   ├── psql-version.txt
│   ├── db-dump-help.txt
│   └── migration-list-help.txt
├── remote/
│   ├── project-metadata.json
│   ├── migration-list-cli.txt
│   ├── migration-history-connector.txt       # if connector used
│   ├── migration-history.txt
│   ├── public-schema-cli.sql
│   ├── public-schema-cli.stderr.txt
│   ├── public-storage-schema-pgdump.sql
│   └── storage-buckets.txt
├── artifacts/
│   ├── 0005-original.sql
│   ├── 0006-original.sql
│   ├── 0007-original.sql
│   ├── 0008-original.sql
│   ├── 0009-original.sql                     # only if provenance is established
│   ├── 0010-original.sql
│   ├── source-provenance.csv
│   └── ci-or-release-manifests/
├── local/
│   ├── repository-root.txt
│   ├── current-branch.txt
│   ├── current-commit.txt
│   ├── git-history.txt
│   ├── local-migration-files.txt
│   ├── local-migration-tracked.txt
│   ├── local-migration-sha256.txt
│   └── migration-commit-search.txt
└── comparison/
    ├── db-diff-public.txt
    ├── remote-commerce-search.txt
    ├── object-comparison.csv
    ├── public-vs-public-storage.diff
    └── 0009-disposition.md
```

`0009-original.sql` should be omitted or clearly labelled `not-found` unless its provenance is established. Never create a placeholder SQL file that could be mistaken for the original.

`README.md` must state:

- project ref and project name;
- exact UTC collection time;
- operator/tool identities and versions;
- which files came from CLI, direct database, Dashboard, connector, Git, or CI;
- whether the connection used a read-only database role;
- the observed remote migration sequence;
- any command that could not run and why;
- the `0009` disposition;
- confirmation that no migration, repair, write, deployment, setting change, or secret retrieval was performed.

Before sharing, scan the package for credentials and redact any accidental secret or sensitive user data. Keep the original hashes/provenance manifest for the reviewer; do not alter a SQL artifact and retain its original filename/hash without documenting the redaction.

## 11. Safe-command checklist and expected final state

Safe/read-only collection commands in this guide are:

- local version/help, Git history, and file hashing;
- `supabase migration list`;
- `supabase db dump` without `--data-only`;
- native `pg_dump --schema-only`;
- `psql` `SELECT` queries in `BEGIN READ ONLY` transactions;
- read-only GitHub/CI listing and artifact download;
- `diff`, `grep`, `sha256sum`, and local file creation.

Do **not** run migration application, repair, reset, branch creation, merge, restore, secret creation, secret listing for values, Auth configuration updates, or project setting updates as part of evidence collection.

A complete package should let an independent reviewer answer all of these without contacting the production database again:

1. What schema and policies exist now?
2. What migration versions/names/timestamps does the remote ledger report?
3. Which exact original SQL artifacts are proven for `0005`–`0010`?
4. What is known versus unknown about `0009`?
5. How do current remote objects compare with local `0001`–`0015`?
6. Which differences are historical, which are unattributed, and what must be reconciled before staging?

## 12. Official references

- Supabase CLI database dump: <https://supabase.com/docs/reference/cli/supabase-db-dump>
- Supabase CLI migration list: <https://supabase.com/docs/reference/cli/supabase-migration-list>
- Supabase CLI installation and getting started: <https://supabase.com/docs/guides/local-development/cli/getting-started>
