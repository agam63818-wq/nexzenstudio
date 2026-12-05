-- NexZen Studio Digital Store — Production Auth to isolated Test commerce identity
-- The Test Supabase project must apply this migration after 0016. The
-- production Auth UUID is intentionally not stored in store_customers.user_id:
-- that column references the Test project's auth.users table.

begin;

set search_path = pg_catalog, public, pg_temp;

create table public.store_test_customer_identities (
  id uuid primary key default gen_random_uuid(),
  production_user_id uuid not null unique,
  test_customer_id uuid not null unique references public.store_customers(id) on delete cascade,
  email_normalized text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_test_customer_identity_email_check check (position('@' in email_normalized) > 1)
);

create index store_test_customer_identities_customer_idx
  on public.store_test_customer_identities (test_customer_id);

create trigger store_test_customer_identities_touch_updated_at
before update on public.store_test_customer_identities
for each row execute function public.store_touch_updated_at();

alter table public.store_test_customer_identities enable row level security;

create policy store_test_customer_identities_admin_all
on public.store_test_customer_identities for all to service_role
using (true) with check (true);

revoke all on public.store_test_customer_identities from public, anon, authenticated;
grant all on public.store_test_customer_identities to service_role;

commit;
