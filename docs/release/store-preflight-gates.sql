-- NexZen Studio Store release — read-only preflight gates
-- READ ONLY ONLY. Non-zero/failed values stop the production workflow.

-- Every statement below is a SELECT-only catalog check. The psql caller
-- captures one check|value row per statement and stops on any non-expected value.

with required(relation_name) as (
  values
    ('admins'), ('analytics'), ('apks'), ('blogs'), ('categories'),
    ('comments'), ('downloads'), ('gallery'), ('games'), ('image_prompts'),
    ('likes'), ('prompts'), ('resources'), ('settings'), ('tags'), ('tools'),
    ('video_prompts'), ('views')
)
select 'cms_missing', count(*)::text
from required r
left join pg_class c
  on c.relnamespace = 'public'::regnamespace
 and c.relname = r.relation_name
where c.oid is null;

with required(relation_name) as (
  values
    ('admins'), ('analytics'), ('apks'), ('blogs'), ('categories'),
    ('comments'), ('downloads'), ('gallery'), ('games'), ('image_prompts'),
    ('likes'), ('prompts'), ('resources'), ('settings'), ('tags'), ('tools'),
    ('video_prompts'), ('views')
)
select 'cms_rls_bad', count(*)::text
from required r
left join pg_class c
  on c.relnamespace = 'public'::regnamespace
 and c.relname = r.relation_name
where c.oid is null or not c.relrowsecurity or c.relforcerowsecurity;

select 'store_relations', count(*)::text
from pg_class c
where c.relnamespace = 'public'::regnamespace
  and c.relname like 'store_%';

select 'store_buckets', count(*)::text
from storage.buckets
where id in ('store-public', 'store-private')
   or name in ('store-public', 'store-private');

select 'store_ledger_rows', count(*)::text
from supabase_migrations.schema_migrations
where version in ('0011', '0012', '0013', '0014', '0015', '0016');

select 'missing_0009', count(*)::text
from supabase_migrations.schema_migrations
where version = '0009';

select 'is_admin_ok', case when count(*) = 1 and bool_and(
    pg_get_userbyid(p.proowner) = 'postgres'
    and p.prosecdef
    and coalesce(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=public']
  ) then '1' else '0' end
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname = 'is_admin'
  and pg_get_function_identity_arguments(p.oid) = '';
