-- NexZen Studio Store release — CMS invariant snapshot
-- READ ONLY ONLY. This file is used by the manually approved GitHub Actions
-- release workflow to compare the protected CMS baseline before and after the
-- out-of-band Store transaction.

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
