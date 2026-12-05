-- NexZen Studio Digital Store — isolated staging verification
-- READ ONLY ONLY. Run against the approved isolated staging target, never the
-- protected production/connected project. This file contains catalog SELECTs;
-- it must not be used to apply, repair, reset, or generate migrations.
--
-- If the executing role cannot read auth/storage catalogs, stop and obtain an
-- approved read-only database role or owner-provided export. Do not weaken
-- permissions or substitute a service key in chat/logs.

BEGIN READ ONLY;

-- 1. Execution context and installed extensions. No credential values are read.
select current_database() as database_name,
       current_user as database_role,
       now() as observed_at_utc;

select extname, extversion
from pg_extension
order by extname;

-- 2. Migration ledger metadata. This is metadata only; it does not retrieve
-- original SQL bodies and does not repair a missing version.
-- The managed ledger exposes version/name in the target project; do not
-- assume an inserted_at column exists across Supabase versions.
select version, name
from supabase_migrations.schema_migrations
order by version;

-- 3. Required CMS and Store relations. Every expected Store row must be true
-- in the isolated target before application verification can be marked ready.
with required(scope, relation_name) as (
  values
    ('cms', 'admins'),
    ('cms', 'analytics'),
    ('cms', 'apks'),
    ('cms', 'blogs'),
    ('cms', 'categories'),
    ('cms', 'comments'),
    ('cms', 'downloads'),
    ('cms', 'gallery'),
    ('cms', 'games'),
    ('cms', 'image_prompts'),
    ('cms', 'likes'),
    ('cms', 'prompts'),
    ('cms', 'resources'),
    ('cms', 'settings'),
    ('cms', 'tags'),
    ('cms', 'tools'),
    ('cms', 'video_prompts'),
    ('cms', 'views'),
    ('store', 'store_products'),
    ('store', 'store_product_components'),
    ('store', 'store_product_features'),
    ('store', 'store_product_delivery_items'),
    ('store', 'store_sales_pages'),
    ('store', 'store_sales_page_blocks'),
    ('store', 'store_sales_page_block_products'),
    ('store', 'store_customers'),
    ('store', 'store_product_access'),
    ('store', 'store_product_access_events'),
    ('store', 'store_guest_claim_tokens'),
    ('store', 'store_guest_claim_sessions'),
    ('store', 'store_guest_claim_rate_limits'),
    ('store', 'store_orders'),
    ('store', 'store_order_items'),
    ('store', 'store_payments'),
    ('store', 'store_refunds'),
    ('store', 'store_payment_events'),
    ('store', 'store_entitlements'),
    ('store', 'store_order_item_components'),
    ('store', 'store_checkout_idempotency'),
    ('store', 'store_coupons'),
    ('store', 'store_coupon_redemptions'),
    ('store', 'store_analytics_events'),
    ('store', 'store_settings')
)
select r.scope,
       r.relation_name,
       to_regclass(format('public.%I', r.relation_name)) is not null as exists
from required r
order by r.scope, r.relation_name;

-- 4. RLS state for all CMS/Store tables plus Storage relations.
select n.nspname as schema_name,
       c.relname as relation_name,
       c.relkind,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and (c.relname in (
         'admins', 'analytics', 'apks', 'blogs', 'categories', 'comments',
         'downloads', 'gallery', 'games', 'image_prompts', 'likes', 'prompts',
         'resources', 'settings', 'tags', 'tools', 'video_prompts', 'views'
       ) or c.relname like 'store_%'))
   or (n.nspname = 'storage' and c.relname in ('buckets', 'objects'))
order by n.nspname, c.relname;

-- 5. Columns, defaults, and nullability for Store relations. This catches a
-- same-name/wrong-shape table before application tests begin.
select table_name,
       ordinal_position,
       column_name,
       data_type,
       udt_schema,
       udt_name,
       is_nullable,
       column_default
from information_schema.columns
where table_schema = 'public'
  and table_name like 'store_%'
order by table_name, ordinal_position;

-- 6. Constraints and foreign-key delete behavior.
select n.nspname as schema_name,
       c.relname as relation_name,
       con.conname as constraint_name,
       case con.contype
         when 'p' then 'PRIMARY KEY'
         when 'u' then 'UNIQUE'
         when 'f' then 'FOREIGN KEY'
         when 'c' then 'CHECK'
         when 'x' then 'EXCLUSION'
         else con.contype::text
       end as constraint_type,
       pg_get_constraintdef(con.oid, true) as definition
from pg_constraint con
join pg_class c on c.oid = con.conrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname like 'store_%'
order by c.relname, con.conname;

-- 7. Store indexes, including partial-index predicates.
select schemaname, tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename like 'store_%'
order by tablename, indexname;

-- 8. Required routines: normalized catalog argument types, owner, language,
-- volatility, SECURITY DEFINER state, search_path, and complete definition.
-- Compare the definition text/hash with the approved migration artifact
-- outside production. Match pg_proc.proargtypes by type OID and ordinal
-- position; do not use a formatted signature that may contain parameter names.
with required(function_name, argument_types) as (
  values
    ('is_admin', ARRAY[]::oid[]),
    ('store_touch_updated_at', ARRAY[]::oid[]),
    ('store_consume_guest_claim_rate_limit', ARRAY['text'::regtype::oid, 'integer'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_prevent_order_item_mutation', ARRAY[]::oid[]),
    ('store_prevent_order_item_component_mutation', ARRAY[]::oid[]),
    ('store_enforce_monotonic_commerce_state', ARRAY[]::oid[]),
    ('store_claim_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_bind_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid]::oid[]),
    ('store_grant_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_record_failed_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_settle_captured_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid, 'boolean'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_revoke_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_record_refund_event', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_consume_guest_claim', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'timestamptz'::regtype::oid]::oid[]),
    ('store_replace_sales_page_blocks', ARRAY['uuid'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_release_coupon_reservation', ARRAY['uuid'::regtype::oid]::oid[]),
    ('store_reserve_coupon', ARRAY['text'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'bigint'::regtype::oid, 'bigint'::regtype::oid]::oid[]),
    ('store_release_coupon_after_failed_order', ARRAY[]::oid[]),
    ('store_touch_settings_updated_at', ARRAY[]::oid[])
)
select r.function_name,
       r.argument_types::regtype[] as expected_argument_types,
       (p.oid is not null) as exists,
       case when p.oid is null then null else p.proargtypes::oid[]::regtype[] end as actual_argument_types,
       case when p.oid is null then null else pg_get_userbyid(p.proowner) end as owner_role,
       l.lanname as language,
       case when p.oid is null then null else p.provolatile end as volatility,
       case when p.oid is null then null else p.prosecdef end as security_definer,
       case when p.oid is null then null else p.proconfig end as configuration,
       case when p.oid is null then null else pg_get_functiondef(p.oid) end as definition,
       case when p.oid is null then null else coalesce(array_to_string(p.proacl, E'\n'), 'DEFAULT ACL') end as acl
from required r
left join pg_proc p
  on p.pronamespace = 'public'::regnamespace
 and p.proname = r.function_name
 and p.pronargs = cardinality(r.argument_types)
 and not exists (
   select 1
   from (
     select actual.position, actual.type_oid, expected_type.type_oid
     from unnest(p.proargtypes::oid[]) with ordinality
       as actual(type_oid, position)
     full join unnest(r.argument_types) with ordinality
       as expected_type(type_oid, position)
       using (position)
     where actual.type_oid is distinct from expected_type.type_oid
   ) signature_mismatch
 )
left join pg_language l on l.oid = p.prolang
order by r.function_name;

-- 9. Routine grants. The expected business RPC posture is service_role-only;
-- is_admin() should not be executable by anon/PUBLIC. Trigger helpers should be
-- reviewed explicitly because they are not browser API endpoints.
select routine_schema,
       routine_name,
       specific_name,
       grantee,
       privilege_type,
       is_grantable
from information_schema.routine_privileges
where routine_schema = 'public'
  and (routine_name = 'is_admin' or routine_name like 'store_%')
order by routine_name, specific_name, grantee, privilege_type;

-- 9a. Security regression summary for every Store SECURITY DEFINER routine.
-- Every row must return security_regression_pass = true. The owner must be a
-- trusted migration owner (normally postgres/supabase_admin), not an untrusted
-- API role. No direct anon/authenticated/PUBLIC EXECUTE is allowed. Match
-- pg_proc.proargtypes by normalized type OID and ordinal position; only matched
-- functions reach aclexplode(), so missing functions fail closed without passing
-- a zero-dimensional empty ACL array to PostgreSQL.
with expected(function_name, argument_types) as (
  values
    ('store_consume_guest_claim_rate_limit', ARRAY['text'::regtype::oid, 'integer'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_claim_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'integer'::regtype::oid]::oid[]),
    ('store_bind_checkout_idempotency', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid]::oid[]),
    ('store_grant_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_record_failed_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_settle_captured_payment', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid, 'boolean'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_revoke_entitlement', ARRAY['uuid'::regtype::oid, 'uuid'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_record_refund_event', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'bigint'::regtype::oid, 'text'::regtype::oid]::oid[]),
    ('store_consume_guest_claim', ARRAY['text'::regtype::oid, 'text'::regtype::oid, 'timestamptz'::regtype::oid]::oid[]),
    ('store_replace_sales_page_blocks', ARRAY['uuid'::regtype::oid, 'jsonb'::regtype::oid]::oid[]),
    ('store_release_coupon_reservation', ARRAY['uuid'::regtype::oid]::oid[]),
    ('store_reserve_coupon', ARRAY['text'::regtype::oid, 'uuid'::regtype::oid, 'uuid'::regtype::oid, 'bigint'::regtype::oid, 'bigint'::regtype::oid]::oid[]),
    ('store_release_coupon_after_failed_order', ARRAY[]::oid[])
), matched as (
  select e.function_name,
         e.argument_types,
         p.oid,
         p.proowner,
         p.prosecdef,
         p.proconfig,
         p.proacl
  from expected e
  join pg_proc p
    on p.pronamespace = 'public'::regnamespace
   and p.proname = e.function_name
   and p.pronargs = cardinality(e.argument_types)
   and not exists (
     select 1
     from (
       select actual.position, actual.type_oid, expected_type.type_oid
       from unnest(p.proargtypes::oid[]) with ordinality
         as actual(type_oid, position)
       full join unnest(e.argument_types) with ordinality
         as expected_type(type_oid, position)
         using (position)
       where actual.type_oid is distinct from expected_type.type_oid
     ) signature_mismatch
   )
), acl_entries as (
  select m.function_name,
         a.grantee,
         a.privilege_type
  from matched m
  cross join lateral aclexplode(
    case
      when m.proacl is null then acldefault('f', m.proowner)
      when array_ndims(m.proacl) = 1 then m.proacl
      else null::aclitem[]
    end
  ) a
), acl_state as (
  select m.function_name,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and a.grantee = 0), false) as public_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'anon'), false) as anon_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'authenticated'), false) as authenticated_execute,
         coalesce(bool_or(a.privilege_type = 'EXECUTE' and r.rolname = 'service_role'), false) as service_role_execute,
         coalesce(bool_or(
           a.privilege_type = 'EXECUTE'
           and a.grantee <> 0
           and a.grantee <> m.proowner
           and r.rolname <> 'service_role'
         ), false) as unexpected_execute
  from matched m
  left join acl_entries a on a.function_name = m.function_name
  left join pg_roles r on r.oid = a.grantee
  group by m.function_name, m.proowner
), routines as (
  select e.function_name,
         e.argument_types,
         m.oid,
         m.proowner,
         m.prosecdef,
         m.proconfig,
         coalesce(a.public_execute, false) as public_execute,
         coalesce(a.anon_execute, false) as anon_execute,
         coalesce(a.authenticated_execute, false) as authenticated_execute,
         coalesce(a.service_role_execute, false) as service_role_execute,
         coalesce(a.unexpected_execute, false) as unexpected_execute
  from expected e
  left join matched m on m.function_name = e.function_name
  left join acl_state a on a.function_name = e.function_name
)
select function_name,
       argument_types::regtype[] as expected_argument_types,
       (oid is not null) as exists,
       case when oid is null then null else pg_get_userbyid(proowner) end as owner_role,
       coalesce(prosecdef, false) as security_definer,
       coalesce(proconfig, ARRAY[]::text[]) @> ARRAY['search_path=pg_catalog, public, pg_temp'] as safe_search_path,
       service_role_execute,
       public_execute,
       anon_execute,
       authenticated_execute,
       unexpected_execute,
       (oid is not null
        and prosecdef
        and coalesce(proconfig, ARRAY[]::text[]) @> ARRAY['search_path=pg_catalog, public, pg_temp']
        and service_role_execute
        and not public_execute
        and not anon_execute
        and not authenticated_execute
        and not unexpected_execute
        and pg_get_userbyid(proowner) in ('postgres', 'supabase_admin')) as security_regression_pass
from routines
order by function_name;

-- 10. Trigger definitions. Internal PostgreSQL triggers are excluded.
select n.nspname as schema_name,
       c.relname as relation_name,
       t.tgname as trigger_name,
       pg_get_userbyid(c.relowner) as relation_owner,
       pg_get_triggerdef(t.oid, true) as trigger_definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where not t.tgisinternal
  and n.nspname = 'public'
  and (c.relname like 'store_%' or t.tgname like 'store_%')
order by c.relname, t.tgname;

-- 11. Store RLS policy definitions.
select schemaname,
       tablename,
       policyname,
       permissive,
       roles,
       cmd,
       qual,
       with_check
from pg_policies
where (schemaname = 'public' and (tablename = 'admins' or tablename like 'store_%'))
   or (schemaname = 'storage' and tablename in ('objects', 'buckets'))
order by schemaname, tablename, policyname;

-- 12. Table grants. RLS does not replace these privileges.
select table_schema,
       table_name,
       grantee,
       privilege_type,
       is_grantable
from information_schema.role_table_grants
where (table_schema = 'public' and (table_name = 'admins' or table_name like 'store_%'))
   or (table_schema = 'storage' and table_name in ('objects', 'buckets'))
order by table_schema, table_name, grantee, privilege_type;

-- 13. Storage bucket rows are metadata, not schema. Verify exact settings and
-- reject incompatible pre-existing rows rather than relying on ON CONFLICT DO NOTHING.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('store-public', 'store-private')
order by id;

-- 14. PII-free fixture/account counts. Do not select emails or Auth tokens.
select count(*) as auth_user_count from auth.users;
select count(*) as cms_admin_mapping_count from public.admins;
select count(*) as store_customer_count from public.store_customers;
select count(*) as store_product_count from public.store_products;
select count(*) as store_coupon_count from public.store_coupons;

-- 15. Auth configuration is managed by Supabase Auth/GoTrue, not public SQL.
-- Run the connected Supabase read-only auth-config operation separately and
-- record only non-secret settings:
--   site_url, uri_allow_list, email/phone provider enabled flags,
--   disable_signup, mailer_autoconfirm, anonymous/OAuth provider flags,
--   refresh-token rotation, and relevant rate limits.
-- Confirm the staging site URL and /auth/callback allow-list without editing
-- the protected production project.

COMMIT;
