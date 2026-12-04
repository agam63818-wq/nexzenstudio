-- NexZen Studio Digital Store — unified customer identity, guest claims, access and storage
-- PREPARED/REVISED for the commerce implementation. Apply only after the
-- remote migration ledger has been reconciled and the commerce release is approved.
-- Store administration is enforced by the server-side requireStoreAdmin() boundary and service-role client; no browser admin policy is granted.

begin;

set search_path = pg_catalog, public, pg_temp;

create table public.store_customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email_normalized text not null unique,
  customer_type text not null default 'guest' check (customer_type in ('guest', 'account')),
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_customers_email_format check (position('@' in email_normalized) > 1),
  constraint store_customers_type_identity_check check (
    (customer_type = 'guest' and user_id is null)
    or (customer_type = 'account' and user_id is not null)
  )
);

create index store_customers_type_idx on public.store_customers (customer_type);

create table public.store_product_access (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.store_customers(id) on delete restrict,
  product_id uuid not null references public.store_products(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'revoked')),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_product_access_status_check check (
    (status = 'active' and revoked_at is null)
    or (status = 'revoked' and revoked_at is not null)
  )
);

create unique index store_product_access_active_key
  on public.store_product_access (customer_id, product_id)
  where status = 'active';

create index store_product_access_customer_idx
  on public.store_product_access (customer_id, status);

create index store_product_access_product_idx
  on public.store_product_access (product_id, status);

create table public.store_product_access_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  access_id uuid not null references public.store_product_access(id) on delete restrict,
  action text not null check (action in ('grant', 'revoke', 'expire', 'link')),
  actor_user_id uuid references auth.users(id) on delete set null,
  source text not null check (source in ('manual', 'order', 'migration', 'refund', 'system', 'account_link')),
  source_reference text,
  reason text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index store_access_events_access_idx
  on public.store_product_access_events (access_id, created_at desc);

create index store_access_events_source_idx
  on public.store_product_access_events (source, source_reference);

create table public.store_guest_claim_tokens (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.store_customers(id) on delete cascade,
  token_hash text not null unique,
  purpose text not null default 'library_access' check (purpose in ('library_access', 'account_link')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  created_at timestamptz not null default now(),
  constraint store_guest_claim_token_hash_length check (length(token_hash) = 64)
);

create index store_guest_claim_tokens_customer_idx
  on public.store_guest_claim_tokens (customer_id, expires_at desc);

create index store_guest_claim_tokens_expiry_idx
  on public.store_guest_claim_tokens (expires_at)
  where consumed_at is null;

create table public.store_guest_claim_sessions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.store_customers(id) on delete cascade,
  session_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint store_guest_claim_session_hash_length check (length(session_hash) = 64)
);

create index store_guest_claim_sessions_customer_idx
  on public.store_guest_claim_sessions (customer_id, expires_at desc)
  where revoked_at is null;

create table public.store_guest_claim_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  blocked_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint store_guest_claim_rate_key_length check (length(key_hash) = 64)
);

-- Atomic server-side rate limiter for claim-email requests. The key is an
-- HMAC hash of the normalized email plus a coarse client key; no email/IP is
-- stored in this table. Only the service role should execute this function.
create or replace function public.store_consume_guest_claim_rate_limit(
  p_key_hash text,
  p_limit integer default 5,
  p_window_seconds integer default 900
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  current_row public.store_guest_claim_rate_limits%rowtype;
  current_time timestamptz := now();
begin
  if length(p_key_hash) <> 64 or p_limit < 1 or p_window_seconds < 60 then
    return false;
  end if;

  insert into public.store_guest_claim_rate_limits (key_hash, window_started_at, attempt_count, updated_at)
  values (p_key_hash, current_time, 0, current_time)
  on conflict (key_hash) do nothing;

  select * into current_row
  from public.store_guest_claim_rate_limits
  where key_hash = p_key_hash
  for update;

  if current_row.blocked_until is not null and current_row.blocked_until > current_time then
    return false;
  end if;

  if current_time >= current_row.window_started_at + make_interval(secs => p_window_seconds) then
    update public.store_guest_claim_rate_limits
    set window_started_at = current_time,
        attempt_count = 1,
        blocked_until = null,
        updated_at = current_time
    where key_hash = p_key_hash;
    return true;
  end if;

  if current_row.attempt_count >= p_limit then
    update public.store_guest_claim_rate_limits
    set blocked_until = current_row.window_started_at + make_interval(secs => p_window_seconds),
        updated_at = current_time
    where key_hash = p_key_hash;
    return false;
  end if;

  update public.store_guest_claim_rate_limits
  set attempt_count = current_row.attempt_count + 1,
      updated_at = current_time
  where key_hash = p_key_hash;
  return true;
end;
$$;

revoke all on function public.store_consume_guest_claim_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.store_consume_guest_claim_rate_limit(text, integer, integer) to service_role;

create or replace function public.store_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger store_customers_touch_updated_at
before update on public.store_customers
for each row execute function public.store_touch_updated_at();

create trigger store_product_access_touch_updated_at
before update on public.store_product_access
for each row execute function public.store_touch_updated_at();

alter table public.store_customers enable row level security;
alter table public.store_product_access enable row level security;
alter table public.store_product_access_events enable row level security;
alter table public.store_guest_claim_tokens enable row level security;
alter table public.store_guest_claim_sessions enable row level security;
alter table public.store_guest_claim_rate_limits enable row level security;

create policy store_customers_buyer_read
on public.store_customers for select to authenticated
using (user_id = auth.uid());

create policy store_customers_admin_all
on public.store_customers for all to service_role
using (true) with check (true);

create policy store_product_access_buyer_read
on public.store_product_access for select to authenticated
using (
  exists (
    select 1
    from public.store_customers c
    where c.id = store_product_access.customer_id
      and c.user_id = auth.uid()
  )
  and status = 'active'
);

create policy store_product_access_admin_read
on public.store_product_access for select to service_role
using (true);

create policy store_product_access_admin_insert
on public.store_product_access for insert to service_role
with check (true);

create policy store_product_access_admin_update
on public.store_product_access for update to service_role
using (true) with check (true);

create policy store_access_events_admin_read
on public.store_product_access_events for select to service_role
using (true);

create policy store_access_events_admin_insert
on public.store_product_access_events for insert to service_role
with check (true);

-- Claim tokens/sessions are server-only. There are intentionally no public or
-- authenticated-client policies for these tables. Server routes use the
-- service-role client only after validating the request and rate limits.

create policy store_delivery_items_public_preview
on public.store_product_delivery_items for select to public
using (
  access_mode = 'public_preview'
  and exists (
    select 1 from public.store_products p
    where p.id = store_product_delivery_items.product_id
      and p.status = 'published'
  )
);

create policy store_delivery_items_authenticated_buyer_read
on public.store_product_delivery_items for select to authenticated
using (
  access_mode = 'buyer_only'
  and exists (
    select 1
    from public.store_product_access access
    join public.store_customers customer on customer.id = access.customer_id
    join public.store_products product on product.id = access.product_id
    where access.product_id = store_product_delivery_items.product_id
      and customer.user_id = auth.uid()
      and access.status = 'active'
      and product.status = 'published'
  )
);

-- Keep public visual assets and paid delivery files isolated. Paid files are
-- uploaded only through a server action using the service role; no general
-- authenticated insert policy is granted on storage.objects.
-- Production release gate: do not silently accept an existing bucket with
-- incompatible visibility, size, or MIME settings.
do $$
begin
  if exists (
    select 1
    from storage.buckets
    where id in ('store-public', 'store-private')
       or name in ('store-public', 'store-private')
  ) then
    raise exception 'Store bucket name collision; inspect storage.buckets before release';
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-public',
  'store-public',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif']::text[]
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-private',
  'store-private',
  false,
  524288000,
  array[
    'application/pdf', 'application/zip', 'application/x-zip-compressed',
    'text/plain', 'text/markdown', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'video/mp4', 'video/quicktime'
  ]::text[]
);

create policy store_public_assets_read
on storage.objects for select to public
using (bucket_id = 'store-public');

create policy store_private_assets_admin_read
on storage.objects for select to service_role
using (bucket_id = 'store-private');

-- There is intentionally no direct buyer SELECT policy for the private
-- bucket. Buyers receive short-lived signed URLs only from the protected
-- server download route after a fresh entitlement check.

-- No authenticated INSERT/UPDATE/DELETE policies are granted. Admin upload,
-- replacement, and deletion must pass through server-side authorization that
-- chooses the bucket/path and uses the service-role client.

commit;
