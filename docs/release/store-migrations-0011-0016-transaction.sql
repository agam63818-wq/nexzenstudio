-- NexZen Studio Digital Store — out-of-band release bundle
-- DO NOT place this file under supabase/migrations/ or run it through Supabase CLI.
-- Execute only with psql after the migration ledger and preflight checks pass.
-- One transaction covers the six ordered Store migration bodies below.
-- Generated from the source files listed in docs/release/store-migrations-0011-0016.sha256.

BEGIN;

-- BEGIN SOURCE: 0011_store_catalog.sql
-- NexZen Studio Digital Store — Phase 2 catalog foundation
-- PREPARED ONLY: do not apply until the live/local migration ledger is reconciled
-- and the user explicitly approves database changes.
-- Store administration is enforced by the server-side requireStoreAdmin() boundary and service-role client; no browser admin policy is granted.


set search_path = pg_catalog, public, pg_temp;

create table public.store_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  eyebrow text,
  short_description text,
  description text,
  category text,
  format_label text,
  delivery_label text,
  price_paise bigint not null check (price_paise >= 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  compare_at_paise bigint check (compare_at_paise is null or compare_at_paise >= price_paise),
  accent text not null default 'violet' check (accent in ('violet', 'cyan', 'pink', 'gold')),
  product_kind text not null default 'single' check (product_kind in ('single', 'bundle')),
  badge text,
  featured boolean not null default false,
  tags text[] not null default '{}'::text[],
  cover_path text,
  social_image_path text,
  seo_title text,
  seo_description text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_products_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index store_products_status_published_idx
  on public.store_products (status, published_at desc nulls last);

create index store_products_category_idx
  on public.store_products (category);

create table public.store_product_components (
  bundle_product_id uuid not null references public.store_products(id) on delete restrict,
  component_product_id uuid not null references public.store_products(id) on delete restrict,
  sort_order integer not null default 0 check (sort_order >= 0),
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  primary key (bundle_product_id, component_product_id),
  unique (bundle_product_id, sort_order),
  constraint store_product_components_not_self check (bundle_product_id <> component_product_id)
);

create index store_product_components_component_idx
  on public.store_product_components (component_product_id);

create table public.store_product_features (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.store_products(id) on delete cascade,
  sort_order integer not null default 0 check (sort_order >= 0),
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, sort_order)
);

create index store_product_features_product_idx
  on public.store_product_features (product_id, sort_order);

create table public.store_product_delivery_items (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.store_products(id) on delete cascade,
  sort_order integer not null default 0 check (sort_order >= 0),
  item_type text not null check (item_type in ('file', 'text', 'link', 'embed')),
  access_mode text not null default 'buyer_only' check (access_mode in ('public_preview', 'buyer_only', 'admin_only')),
  title text not null,
  description text,
  object_path text unique,
  external_url text,
  text_content text,
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, sort_order),
  constraint store_delivery_private_path check (object_path is null or access_mode = 'buyer_only')
);

create index store_delivery_items_product_idx
  on public.store_product_delivery_items (product_id, sort_order);

create index store_delivery_items_object_path_idx
  on public.store_product_delivery_items (object_path)
  where object_path is not null;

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

create trigger store_products_touch_updated_at
before update on public.store_products
for each row execute function public.store_touch_updated_at();

create trigger store_product_features_touch_updated_at
before update on public.store_product_features
for each row execute function public.store_touch_updated_at();

create trigger store_delivery_items_touch_updated_at
before update on public.store_product_delivery_items
for each row execute function public.store_touch_updated_at();

alter table public.store_products enable row level security;
alter table public.store_product_components enable row level security;
alter table public.store_product_features enable row level security;
alter table public.store_product_delivery_items enable row level security;

-- Store administration is server-only. The service-role client is used only
-- after requireStoreAdmin(); no authenticated browser policy can bypass the
-- server-side product, bundle, delivery or publication checks.
create policy store_products_public_read
on public.store_products for select to public
using (status = 'published');

create policy store_products_admin_all
on public.store_products for all to service_role
using (true) with check (true);

create policy store_product_components_public_read
on public.store_product_components for select to public
using (
  exists (
    select 1
    from public.store_products bundle
    join public.store_products component on component.id = store_product_components.component_product_id
    where bundle.id = store_product_components.bundle_product_id
      and bundle.product_kind = 'bundle'
      and bundle.status = 'published'
      and component.status = 'published'
  )
);

create policy store_product_components_admin_all
on public.store_product_components for all to service_role
using (true) with check (true);

create policy store_product_features_public_read
on public.store_product_features for select to public
using (
  exists (
    select 1
    from public.store_products p
    where p.id = store_product_features.product_id
      and p.status = 'published'
  )
);

create policy store_product_features_admin_all
on public.store_product_features for all to service_role
using (true) with check (true);

create policy store_delivery_items_admin_all
on public.store_product_delivery_items for all to service_role
using (true) with check (true);
-- END SOURCE: 0011_store_catalog.sql

-- BEGIN SOURCE: 0012_store_sales_pages.sql
-- NexZen Studio Digital Store — Phase 2 sales-page builder persistence
-- PREPARED ONLY: do not apply until the live/local migration ledger is reconciled
-- and the user explicitly approves database changes.
-- Depends on 0011_store_catalog.sql.


set search_path = pg_catalog, public, pg_temp;

create table public.store_sales_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  seo_title text,
  seo_description text,
  social_image_path text,
  theme jsonb not null default '{}'::jsonb
    check (jsonb_typeof(theme) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_sales_pages_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index store_sales_pages_status_published_idx
  on public.store_sales_pages (status, published_at desc nulls last);

create table public.store_sales_page_blocks (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.store_sales_pages(id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  block_type text not null check (block_type in ('hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta')),
  content jsonb not null default '{}'::jsonb
    check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page_id, sort_order)
);

create index store_sales_page_blocks_page_idx
  on public.store_sales_page_blocks (page_id, sort_order);

create table public.store_sales_page_block_products (
  block_id uuid not null references public.store_sales_page_blocks(id) on delete cascade,
  product_id uuid not null references public.store_products(id) on delete restrict,
  sort_order integer not null check (sort_order >= 0),
  created_at timestamptz not null default now(),
  primary key (block_id, product_id),
  unique (block_id, sort_order)
);

create index store_page_block_products_product_idx
  on public.store_sales_page_block_products (product_id);

create trigger store_sales_pages_touch_updated_at
before update on public.store_sales_pages
for each row execute function public.store_touch_updated_at();

create trigger store_sales_page_blocks_touch_updated_at
before update on public.store_sales_page_blocks
for each row execute function public.store_touch_updated_at();

alter table public.store_sales_pages enable row level security;
alter table public.store_sales_page_blocks enable row level security;
alter table public.store_sales_page_block_products enable row level security;

create policy store_sales_pages_public_read
on public.store_sales_pages for select to public
using (status = 'published');

create policy store_sales_pages_admin_all
on public.store_sales_pages for all to service_role
using (true) with check (true);

create policy store_sales_page_blocks_public_read
on public.store_sales_page_blocks for select to public
using (
  exists (
    select 1
    from public.store_sales_pages p
    where p.id = store_sales_page_blocks.page_id
      and p.status = 'published'
  )
);

create policy store_sales_page_blocks_admin_all
on public.store_sales_page_blocks for all to service_role
using (true) with check (true);

create policy store_sales_page_products_public_read
on public.store_sales_page_block_products for select to public
using (
  exists (
    select 1
    from public.store_sales_page_blocks b
    join public.store_sales_pages p on p.id = b.page_id
    join public.store_products product on product.id = store_sales_page_block_products.product_id
    where b.id = store_sales_page_block_products.block_id
      and p.status = 'published'
      and product.status = 'published'
  )
);

create policy store_sales_page_products_admin_all
on public.store_sales_page_block_products for all to service_role
using (true) with check (true);
-- END SOURCE: 0012_store_sales_pages.sql

-- BEGIN SOURCE: 0013_store_access_storage.sql
-- NexZen Studio Digital Store — unified customer identity, guest claims, access and storage
-- PREPARED/REVISED for the commerce implementation. Apply only after the
-- remote migration ledger has been reconciled and the commerce release is approved.
-- Store administration is enforced by the server-side requireStoreAdmin() boundary and service-role client; no browser admin policy is granted.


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
-- END SOURCE: 0013_store_access_storage.sql

-- BEGIN SOURCE: 0014_store_payments_entitlements.sql
-- NexZen Studio Digital Store — payment, entitlement and refund foundation
-- PREPARED/REVISED for verified Razorpay processing. Apply only after the
-- remote migration ledger and schema are reconciled.
-- Depends on 0011_store_catalog.sql and 0013_store_access_storage.sql.


set search_path = pg_catalog, public, pg_temp;

create table public.store_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.store_customers(id) on delete restrict,
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  provider_order_id text unique,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'partially_refunded', 'refunded', 'cancelled')),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  email_snapshot text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint store_orders_total_check check (total_paise = subtotal_paise - discount_paise),
  constraint store_orders_email_format check (position('@' in email_snapshot) > 1)
);

create index store_orders_customer_idx
  on public.store_orders (customer_id, created_at desc);

create index store_orders_status_idx
  on public.store_orders (status, created_at desc);

create table public.store_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders(id) on delete restrict,
  product_id uuid not null references public.store_products(id) on delete restrict,
  title_snapshot text not null,
  product_kind_snapshot text not null check (product_kind_snapshot in ('single', 'bundle')),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  quantity integer not null default 1 check (quantity > 0),
  line_total_paise bigint not null check (line_total_paise = unit_price_paise * quantity),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create index store_order_items_order_idx
  on public.store_order_items (order_id);

create index store_order_items_product_idx
  on public.store_order_items (product_id);

create or replace function public.store_prevent_order_item_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'store_order_items are immutable';
end;
$$;

create trigger store_order_items_immutable_update
before update or delete on public.store_order_items
for each row execute function public.store_prevent_order_item_mutation();

create table public.store_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders(id) on delete restrict,
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  provider_order_id text not null,
  provider_payment_id text unique,
  provider_event_id text unique,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null check (status in ('created', 'verified', 'failed', 'refunded', 'partially_refunded')),
  signature_verified boolean not null default false,
  captured_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, provider_order_id),
  constraint store_payments_amount_currency_check check (amount_paise >= 0)
);

create index store_payments_order_idx
  on public.store_payments (order_id, created_at desc);

create index store_payments_provider_order_idx
  on public.store_payments (provider_order_id);

create table public.store_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.store_payments(id) on delete restrict,
  provider_refund_id text not null unique,
  amount_paise bigint not null check (amount_paise > 0),
  status text not null check (status in ('created', 'processed', 'failed')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index store_refunds_payment_idx
  on public.store_refunds (payment_id, created_at desc);

create table public.store_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  provider_event_id text not null unique,
  event_type text not null,
  provider_order_id text,
  provider_payment_id text,
  body_sha256 text not null check (length(body_sha256) = 64),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index store_payment_events_order_idx
  on public.store_payment_events (provider_order_id, created_at desc);

create table public.store_entitlements (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid references public.store_order_items(id) on delete restrict,
  payment_id uuid references public.store_payments(id) on delete restrict,
  customer_id uuid not null references public.store_customers(id) on delete restrict,
  product_id uuid not null references public.store_products(id) on delete restrict,
  access_id uuid not null references public.store_product_access(id) on delete restrict,
  source_type text not null check (source_type in ('purchase', 'bundle', 'manual', 'migration')),
  source_reference text not null,
  grant_key text not null unique,
  granted_by uuid references auth.users(id) on delete set null,
  grant_reason text,
  approval_reference text,
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  created_at timestamptz not null default now(),
  constraint store_entitlements_source_check check (
    (source_type in ('purchase', 'bundle') and order_item_id is not null and payment_id is not null)
    or (source_type in ('manual', 'migration') and order_item_id is null)
  ),
  constraint store_entitlements_status_check check (
    (status = 'active' and revoked_at is null)
    or (status in ('revoked', 'expired') and revoked_at is not null)
  ),
  constraint store_entitlements_audit_check check (
    (source_type in ('purchase', 'bundle') and granted_by is null and approval_reference is null)
    or (source_type = 'manual' and granted_by is not null and length(coalesce(grant_reason, '')) >= 10)
    or (source_type = 'migration' and granted_by is not null and length(coalesce(approval_reference, '')) >= 3)
  )
);

create unique index store_entitlements_order_product_key
  on public.store_entitlements (order_item_id, product_id)
  where order_item_id is not null;

create index store_entitlements_customer_product_idx
  on public.store_entitlements (customer_id, product_id, status);

create index store_entitlements_payment_idx
  on public.store_entitlements (payment_id, status);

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

create trigger store_orders_touch_updated_at
before update on public.store_orders
for each row execute function public.store_touch_updated_at();

create trigger store_payments_touch_updated_at
before update on public.store_payments
for each row execute function public.store_touch_updated_at();

alter table public.store_orders enable row level security;
alter table public.store_order_items enable row level security;
alter table public.store_payments enable row level security;
alter table public.store_refunds enable row level security;
alter table public.store_payment_events enable row level security;
alter table public.store_entitlements enable row level security;

create policy store_orders_buyer_read
on public.store_orders for select to authenticated
using (
  exists (
    select 1 from public.store_customers c
    where c.id = store_orders.customer_id
      and c.user_id = auth.uid()
  )
);

create policy store_orders_admin_read
on public.store_orders for select to service_role
using (true);

create policy store_orders_admin_update
on public.store_orders for update to service_role
using (true) with check (true);

create policy store_order_items_buyer_read
on public.store_order_items for select to authenticated
using (
  exists (
    select 1
    from public.store_orders o
    join public.store_customers c on c.id = o.customer_id
    where o.id = store_order_items.order_id
      and c.user_id = auth.uid()
  )
);

create policy store_order_items_admin_read
on public.store_order_items for select to service_role
using (true);

create policy store_payments_admin_read
on public.store_payments for select to service_role
using (true);

create policy store_payments_admin_update
on public.store_payments for update to service_role
using (true) with check (true);

create policy store_refunds_admin_read
on public.store_refunds for select to service_role
using (true);

create policy store_payment_events_admin_read
on public.store_payment_events for select to service_role
using (true);

create policy store_entitlements_buyer_read
on public.store_entitlements for select to authenticated
using (
  exists (
    select 1 from public.store_customers c
    where c.id = store_entitlements.customer_id
      and c.user_id = auth.uid()
  )
  and status = 'active'
);

create policy store_entitlements_admin_read
on public.store_entitlements for select to service_role
using (true);

create policy store_entitlements_admin_update
on public.store_entitlements for update to service_role
using (true) with check (true);

-- No browser insert policies are granted for orders, payments, events or
-- entitlements. Checkout/webhook/admin-grant server routes use the service
-- role only after performing their own authorization and idempotency checks.
-- END SOURCE: 0014_store_payments_entitlements.sql

-- BEGIN SOURCE: 0015_store_commerce_hardening.sql
-- NexZen Studio Digital Store — commerce hardening
-- PREPARED FOR STAGING ONLY. Do not apply until the remote migration ledger,
-- including the unresolved 0009 gap, has been reconciled and the release is approved.
-- Depends on 0011_store_catalog.sql, 0012_store_sales_pages.sql,
-- 0013_store_access_storage.sql and 0014_store_payments_entitlements.sql.


set search_path = pg_catalog, public, pg_temp;

-- A Razorpay order can have more than one payment attempt. The provider payment
-- ID is the idempotency key; the provider order ID is an order-level grouping key.
-- Production release gate: 0014 must have created the exact original
-- provider-order uniqueness constraint. Do not silently continue if the
-- reconciled baseline differs.
do $$
begin
  if (
    select count(*)
    from pg_constraint c
    join pg_class r on r.oid = c.conrelid
    join pg_namespace n on n.oid = r.relnamespace
    where n.nspname = 'public'
      and r.relname = 'store_payments'
      and c.conname = 'store_payments_order_id_provider_order_id_key'
  ) <> 1 then
    raise exception '0014 prerequisite missing: expected exactly one store_payments_order_id_provider_order_id_key constraint';
  end if;
end;
$$;

alter table public.store_payments
  drop constraint store_payments_order_id_provider_order_id_key;

create index if not exists store_payments_order_provider_idx
  on public.store_payments (order_id, provider_order_id, created_at desc);

-- Immutable component snapshots prevent later bundle edits from changing an
-- already-created order's deliverable set.
create table public.store_order_item_components (
  order_item_id uuid not null references public.store_order_items(id) on delete restrict,
  component_product_id uuid not null references public.store_products(id) on delete restrict,
  title_snapshot text not null,
  quantity integer not null default 1 check (quantity > 0),
  sort_order integer not null check (sort_order >= 0),
  created_at timestamptz not null default now(),
  primary key (order_item_id, component_product_id),
  unique (order_item_id, sort_order)
);

create index store_order_item_components_product_idx
  on public.store_order_item_components (component_product_id);

create or replace function public.store_prevent_order_item_component_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'store_order_item_components are immutable';
end;
$$;

create trigger store_order_item_components_immutable_update
before update or delete on public.store_order_item_components
for each row execute function public.store_prevent_order_item_component_mutation();

-- Checkout idempotency is scoped to a hashed buyer identity and a client key.
-- Rows are server-only and expire only while no local order has been bound.
create table public.store_checkout_idempotency (
  identity_hash text not null check (length(identity_hash) = 64),
  idempotency_key text not null check (length(idempotency_key) between 16 and 128),
  request_hash text not null check (length(request_hash) = 64),
  order_id uuid references public.store_orders(id) on delete restrict,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (identity_hash, idempotency_key)
);

create index store_checkout_idempotency_expiry_idx
  on public.store_checkout_idempotency (expires_at)
  where order_id is null;

alter table public.store_order_item_components enable row level security;
alter table public.store_checkout_idempotency enable row level security;

-- These tables are written only by server-side service-role code.

create or replace function public.store_enforce_monotonic_commerce_state()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if TG_TABLE_NAME = 'store_orders' and new.status is distinct from old.status then
    if not (
      (old.status = 'pending' and new.status in ('paid', 'failed', 'cancelled'))
      or (old.status = 'failed' and new.status in ('paid', 'cancelled'))
      or (old.status = 'paid' and new.status in ('partially_refunded', 'refunded'))
      or (old.status = 'partially_refunded' and new.status = 'refunded')
    ) then
      raise exception 'Invalid order status transition from % to %', old.status, new.status;
    end if;
  elsif TG_TABLE_NAME = 'store_payments' and new.status is distinct from old.status then
    if not (
      (old.status = 'created' and new.status in ('verified', 'failed'))
      or (old.status = 'failed' and new.status = 'verified')
      or (old.status = 'verified' and new.status in ('partially_refunded', 'refunded'))
      or (old.status = 'partially_refunded' and new.status = 'refunded')
    ) then
      raise exception 'Invalid payment status transition from % to %', old.status, new.status;
    end if;
  elsif TG_TABLE_NAME = 'store_refunds' and new.status is distinct from old.status then
    if not (
      (old.status = 'created' and new.status in ('processed', 'failed'))
      or (old.status = 'failed' and new.status = 'processed')
    ) then
      raise exception 'Invalid refund status transition from % to %', old.status, new.status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists store_orders_monotonic_state on public.store_orders;
create trigger store_orders_monotonic_state
before update on public.store_orders
for each row execute function public.store_enforce_monotonic_commerce_state();

drop trigger if exists store_payments_monotonic_state on public.store_payments;
create trigger store_payments_monotonic_state
before update on public.store_payments
for each row execute function public.store_enforce_monotonic_commerce_state();

drop trigger if exists store_refunds_monotonic_state on public.store_refunds;
create trigger store_refunds_monotonic_state
before update on public.store_refunds
for each row execute function public.store_enforce_monotonic_commerce_state();

create or replace function public.store_claim_checkout_idempotency(
  p_identity_hash text,
  p_idempotency_key text,
  p_request_hash text,
  p_ttl_seconds integer default 900
)
returns table (state text, order_id uuid)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  current_row public.store_checkout_idempotency%rowtype;
  current_time timestamptz := now();
  inserted_count integer;
begin
  if length(p_identity_hash) <> 64
     or length(p_request_hash) <> 64
     or length(p_idempotency_key) < 16
     or length(p_idempotency_key) > 128
     or p_ttl_seconds < 60
     or p_ttl_seconds > 3600 then
    raise exception 'Invalid checkout idempotency input';
  end if;

  insert into public.store_checkout_idempotency (
    identity_hash, idempotency_key, request_hash, expires_at
  )
  values (
    p_identity_hash,
    p_idempotency_key,
    p_request_hash,
    current_time + make_interval(secs => p_ttl_seconds)
  )
  on conflict (identity_hash, idempotency_key) do nothing;
  get diagnostics inserted_count = row_count;

  -- The request that inserted the row owns the claim. A concurrent request
  -- waits on the row lock below and then observes either the bound order or the
  -- still-running claim; it can never create a second local order.
  if inserted_count = 1 then
    return query select 'claimed'::text, null::uuid;
    return;
  end if;

  select * into current_row
  from public.store_checkout_idempotency
  where identity_hash = p_identity_hash
    and idempotency_key = p_idempotency_key
  for update;

  if current_row.request_hash <> p_request_hash then
    return query select 'conflict'::text, current_row.order_id;
    return;
  end if;

  if current_row.order_id is not null then
    return query select 'existing'::text, current_row.order_id;
    return;
  end if;

  if current_row.expires_at <= current_time then
    update public.store_checkout_idempotency
    set expires_at = current_time + make_interval(secs => p_ttl_seconds),
        created_at = current_time
    where identity_hash = p_identity_hash
      and idempotency_key = p_idempotency_key;
    return query select 'claimed'::text, null::uuid;
    return;
  end if;

  return query select 'in_progress'::text, null::uuid;
end;
$$;

create or replace function public.store_bind_checkout_idempotency(
  p_identity_hash text,
  p_idempotency_key text,
  p_request_hash text,
  p_order_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  update public.store_checkout_idempotency
  set order_id = p_order_id
  where identity_hash = p_identity_hash
    and idempotency_key = p_idempotency_key
    and request_hash = p_request_hash
    and order_id is null
    and expires_at > now();
  return found;
end;
$$;

revoke all on function public.store_claim_checkout_idempotency(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.store_bind_checkout_idempotency(text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.store_claim_checkout_idempotency(text, text, text, integer) to service_role;
grant execute on function public.store_bind_checkout_idempotency(text, text, text, uuid) to service_role;

-- Atomic entitlement/access grant. A revoked entitlement is never silently
-- reactivated by a duplicate grant key. A new valid grant may reactivate a
-- revoked access row, but only in the same transaction that inserts its active
-- entitlement.
create or replace function public.store_grant_entitlement(
  p_order_item_id uuid,
  p_payment_id uuid,
  p_customer_id uuid,
  p_product_id uuid,
  p_source_type text,
  p_source_reference text,
  p_grant_key text,
  p_granted_by uuid default null,
  p_grant_reason text default null,
  p_approval_reference text default null,
  p_event_source text default null,
  p_event_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns table (entitlement_id uuid, access_id uuid, active boolean, created boolean)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  existing_entitlement public.store_entitlements%rowtype;
  active_access_id uuid;
  revoked_access_id uuid;
  new_entitlement_id uuid;
  event_source_value text;
  event_reason_value text;
begin
  if p_source_type not in ('purchase', 'bundle', 'manual', 'migration') then
    raise exception 'Invalid entitlement source';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_customer_id::text || ':' || p_product_id::text, 0)
  );

  select * into existing_entitlement
  from public.store_entitlements
  where grant_key = p_grant_key
  for update;

  if found then
    if existing_entitlement.customer_id <> p_customer_id
       or existing_entitlement.product_id <> p_product_id then
      raise exception 'Entitlement grant key does not match the requested customer or product';
    end if;
    if existing_entitlement.status <> 'active' then
      return query select
        existing_entitlement.id,
        existing_entitlement.access_id,
        false,
        false;
      return;
    end if;

    update public.store_product_access
    set status = 'active',
        revoked_at = null,
        revoked_by = null,
        revocation_reason = null
    where id = existing_entitlement.access_id;

    event_source_value := coalesce(
      p_event_source,
      case when p_source_type in ('purchase', 'bundle') then 'order' else p_source_type end
    );
    event_reason_value := coalesce(p_event_reason, 'Verified entitlement grant');

    insert into public.store_product_access_events (
      event_key, access_id, action, actor_user_id, source,
      source_reference, reason, metadata
    )
    values (
      'access-grant:' || existing_entitlement.access_id::text || ':' || p_grant_key,
      existing_entitlement.access_id,
      'grant',
      p_granted_by,
      event_source_value,
      p_source_reference,
      event_reason_value,
      coalesce(p_metadata, '{}'::jsonb)
    )
    on conflict (event_key) do nothing;

    return query select
      existing_entitlement.id,
      existing_entitlement.access_id,
      true,
      false;
    return;
  end if;

  select id into active_access_id
  from public.store_product_access
  where customer_id = p_customer_id
    and product_id = p_product_id
    and status = 'active'
  order by created_at
  limit 1
  for update;

  if active_access_id is null then
    select id into revoked_access_id
    from public.store_product_access
    where customer_id = p_customer_id
      and product_id = p_product_id
      and status = 'revoked'
    order by created_at
    limit 1
    for update;

    if revoked_access_id is not null then
      update public.store_product_access
      set status = 'active',
          revoked_at = null,
          revoked_by = null,
          revocation_reason = null
      where id = revoked_access_id
      returning id into active_access_id;
    else
      insert into public.store_product_access (customer_id, product_id, status)
      values (p_customer_id, p_product_id, 'active')
      on conflict do nothing
      returning id into active_access_id;

      if active_access_id is null then
        select id into active_access_id
        from public.store_product_access
        where customer_id = p_customer_id
          and product_id = p_product_id
          and status = 'active'
        limit 1
        for update;
      end if;
    end if;
  end if;

  if active_access_id is null then
    raise exception 'Could not establish product access';
  end if;

  insert into public.store_entitlements (
    order_item_id, payment_id, customer_id, product_id, access_id,
    source_type, source_reference, grant_key, granted_by,
    grant_reason, approval_reference, status
  )
  values (
    p_order_item_id,
    p_payment_id,
    p_customer_id,
    p_product_id,
    active_access_id,
    p_source_type,
    p_source_reference,
    p_grant_key,
    p_granted_by,
    p_grant_reason,
    p_approval_reference,
    'active'
  )
  returning id into new_entitlement_id;

  event_source_value := coalesce(
    p_event_source,
    case when p_source_type in ('purchase', 'bundle') then 'order' else p_source_type end
  );
  event_reason_value := coalesce(p_event_reason, 'Verified entitlement grant');

  insert into public.store_product_access_events (
    event_key, access_id, action, actor_user_id, source,
    source_reference, reason, metadata
  )
  values (
    'access-grant:' || active_access_id::text || ':' || p_grant_key,
    active_access_id,
    'grant',
    p_granted_by,
    event_source_value,
    p_source_reference,
    event_reason_value,
    coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (event_key) do nothing;

  return query select new_entitlement_id, active_access_id, true, true;
end;
$$;

revoke all on function public.store_grant_entitlement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.store_grant_entitlement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, text, text, text, jsonb) to service_role;

-- Failed-payment bookkeeping follows the same order -> payment lock order as
-- captured settlement and refund processing. Keeping the event, payment and
-- pending-order transition in one transaction avoids the direct client writes
-- deadlocking against a concurrent captured-payment webhook.
create or replace function public.store_record_failed_payment(
  p_provider_order_id text,
  p_provider_payment_id text,
  p_provider_event_id text,
  p_body_sha256 text,
  p_amount_paise bigint,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  order_row public.store_orders%rowtype;
  payment_row public.store_payments%rowtype;
  event_row public.store_payment_events%rowtype;
  payment_is_settled boolean := false;
begin
  if nullif(trim(coalesce(p_provider_order_id, '')), '') is null
     or nullif(trim(coalesce(p_provider_payment_id, '')), '') is null
     or p_amount_paise is null
     or p_amount_paise <= 0
     or p_currency is null
     or length(coalesce(p_body_sha256, '')) <> 64 then
    raise exception 'Invalid failed payment input';
  end if;

  select * into order_row
  from public.store_orders
  where provider_order_id = p_provider_order_id
  for update;
  if not found then
    raise exception 'Local order for provider order was not found';
  end if;
  if order_row.total_paise <> p_amount_paise or order_row.currency <> p_currency then
    raise exception 'Failed payment does not match the local order';
  end if;

  if p_provider_event_id is not null then
    select * into event_row
    from public.store_payment_events
    where provider_event_id = p_provider_event_id
    for update;

    if found then
      if event_row.provider_order_id is distinct from p_provider_order_id
         or event_row.provider_payment_id is distinct from p_provider_payment_id
         or event_row.body_sha256 is distinct from p_body_sha256 then
        raise exception 'Payment event identity does not match the stored event';
      end if;
      if event_row.processed_at is not null then
        return jsonb_build_object('duplicate', true, 'orderId', order_row.id);
      end if;
    else
      insert into public.store_payment_events (
        provider_event_id, event_type, provider_order_id,
        provider_payment_id, body_sha256
      )
      values (
        p_provider_event_id, 'payment.failed', p_provider_order_id,
        p_provider_payment_id, p_body_sha256
      );
    end if;
  end if;

  select * into payment_row
  from public.store_payments
  where provider_payment_id = p_provider_payment_id
  for update;

  if found then
    if payment_row.order_id <> order_row.id
       or payment_row.provider_order_id <> p_provider_order_id
       or payment_row.amount_paise <> p_amount_paise
       or payment_row.currency <> p_currency then
      raise exception 'Payment identity does not match the local order';
    end if;

    payment_is_settled := payment_row.status in ('verified', 'partially_refunded', 'refunded');
    if not payment_is_settled then
      update public.store_payments
      set provider_event_id = coalesce(p_provider_event_id, provider_event_id),
          status = 'failed',
          signature_verified = false
      where id = payment_row.id;
    end if;
  else
    insert into public.store_payments (
      order_id, provider_order_id, provider_payment_id, provider_event_id,
      amount_paise, currency, status, signature_verified
    )
    values (
      order_row.id, p_provider_order_id, p_provider_payment_id, p_provider_event_id,
      p_amount_paise, p_currency, 'failed', false
    );
  end if;

  if not payment_is_settled and order_row.status = 'pending' then
    update public.store_orders
    set status = 'failed'
    where id = order_row.id;
  end if;

  if p_provider_event_id is not null then
    update public.store_payment_events
    set processed_at = coalesce(processed_at, now())
    where provider_event_id = p_provider_event_id;
  end if;

  return jsonb_build_object('duplicate', false, 'orderId', order_row.id);
end;
$$;

revoke all on function public.store_record_failed_payment(text, text, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.store_record_failed_payment(text, text, text, text, bigint, text) to service_role;

-- Captured payment settlement, payment-event bookkeeping, entitlement grants and
-- order transition share one transaction. The JSON payload is built from the
-- immutable order-item/component snapshot by server-only code and is checked
-- again here before any access is granted.
create or replace function public.store_settle_captured_payment(
  p_provider_order_id text,
  p_provider_payment_id text,
  p_provider_event_id text,
  p_body_sha256 text,
  p_amount_paise bigint,
  p_currency text,
  p_signature_verified boolean,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  order_row public.store_orders%rowtype;
  existing_payment public.store_payments%rowtype;
  payment_id uuid;
  event_row public.store_payment_events%rowtype;
  item_row jsonb;
  expected_item record;
  snapshot_row record;
  expected_count integer := 0;
  component_count integer;
  grant_result record;
  item_id uuid;
  item_product_id uuid;
  source_type_value text;
  grant_key_value text;
begin
  if nullif(trim(coalesce(p_provider_order_id, '')), '') is null
     or nullif(trim(coalesce(p_provider_payment_id, '')), '') is null
     or p_amount_paise is null
     or p_amount_paise <= 0
     or p_currency is null
     or p_signature_verified is not true
     or length(coalesce(p_body_sha256, '')) <> 64
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Invalid captured payment settlement input';
  end if;

  select * into order_row
  from public.store_orders
  where provider_order_id = p_provider_order_id
  for update;
  if not found then
    raise exception 'Local order for provider order was not found';
  end if;
  if order_row.status in ('partially_refunded', 'refunded', 'cancelled') then
    raise exception 'A refunded or cancelled order cannot grant access again';
  end if;
  if order_row.total_paise <> p_amount_paise or order_row.currency <> p_currency then
    raise exception 'Payment amount or currency does not match the local order';
  end if;

  if p_provider_event_id is not null then
    select * into event_row
    from public.store_payment_events
    where provider_event_id = p_provider_event_id
    for update;

    if found then
      if event_row.provider_order_id is distinct from p_provider_order_id
         or event_row.provider_payment_id is distinct from p_provider_payment_id
         or event_row.body_sha256 is distinct from p_body_sha256 then
        raise exception 'Payment event identity does not match the stored event';
      end if;
      if event_row.processed_at is not null then
        return jsonb_build_object('duplicate', true, 'orderId', order_row.id);
      end if;
    else
      insert into public.store_payment_events (
        provider_event_id, event_type, provider_order_id,
        provider_payment_id, body_sha256
      )
      values (
        p_provider_event_id, 'payment.captured', p_provider_order_id,
        p_provider_payment_id, p_body_sha256
      );
    end if;
  end if;

  select * into existing_payment
  from public.store_payments
  where provider_payment_id = p_provider_payment_id
  for update;

  if found then
    if existing_payment.order_id <> order_row.id
       or existing_payment.provider_order_id <> p_provider_order_id
       or existing_payment.amount_paise <> p_amount_paise
       or existing_payment.currency <> p_currency then
      raise exception 'Payment identity does not match the local order';
    end if;
    if existing_payment.status in ('refunded', 'partially_refunded') then
      raise exception 'A refunded payment cannot grant access again';
    end if;

    update public.store_payments
    set provider_event_id = coalesce(p_provider_event_id, provider_event_id),
        status = 'verified',
        signature_verified = p_signature_verified,
        captured_at = coalesce(captured_at, now())
    where id = existing_payment.id;
    payment_id := existing_payment.id;
  else
    insert into public.store_payments (
      order_id, provider_order_id, provider_payment_id, provider_event_id,
      amount_paise, currency, status, signature_verified, captured_at
    )
    values (
      order_row.id, p_provider_order_id, p_provider_payment_id, p_provider_event_id,
      p_amount_paise, p_currency, 'verified', p_signature_verified, now()
    )
    returning id into payment_id;
  end if;

  -- A second captured attempt for an already-paid order is recorded for
  -- reconciliation but must not grant the same order a second time. This also
  -- makes checkout verification and the later provider webhook idempotent even
  -- when they use different internal event identifiers.
  if order_row.status = 'paid' then
    if p_provider_event_id is not null then
      update public.store_payment_events
      set processed_at = coalesce(processed_at, now())
      where provider_event_id = p_provider_event_id;
    end if;
    return jsonb_build_object('duplicate', true, 'orderId', order_row.id);
  end if;

  for expected_item in
    select id, product_id, product_kind_snapshot
    from public.store_order_items
    where order_id = order_row.id
  loop
    if expected_item.product_kind_snapshot = 'bundle' then
      select count(*) into component_count
      from public.store_order_item_components
      where order_item_id = expected_item.id;
      if component_count = 0 then
        raise exception 'Bundle order item is missing its component snapshot';
      end if;
      expected_count := expected_count + component_count;
    else
      expected_count := expected_count + 1;
    end if;
  end loop;

  if expected_count <> jsonb_array_length(p_items) then
    raise exception 'Captured payment entitlement set does not match the order snapshot';
  end if;

  -- Count equality alone is not enough: reject duplicate targets that omit a
  -- different snapshot component.
  for expected_item in
    select id, product_id, product_kind_snapshot
    from public.store_order_items
    where order_id = order_row.id
  loop
    if expected_item.product_kind_snapshot = 'bundle' then
      for snapshot_row in
        select component_product_id
        from public.store_order_item_components
        where order_item_id = expected_item.id
      loop
        if not exists (
          select 1
          from jsonb_array_elements(p_items) candidate
          where candidate->>'order_item_id' = expected_item.id::text
            and candidate->>'product_id' = snapshot_row.component_product_id::text
            and candidate->>'source_type' = 'bundle'
        ) then
          raise exception 'Captured payment entitlement set omits a bundle component';
        end if;
      end loop;
    elsif not exists (
      select 1
      from jsonb_array_elements(p_items) candidate
      where candidate->>'order_item_id' = expected_item.id::text
        and candidate->>'product_id' = expected_item.product_id::text
        and candidate->>'source_type' = 'purchase'
    ) then
      raise exception 'Captured payment entitlement set omits an order item';
    end if;
  end loop;

  for item_row in select value from jsonb_array_elements(p_items)
  loop
    item_id := (item_row->>'order_item_id')::uuid;
    item_product_id := (item_row->>'product_id')::uuid;
    source_type_value := item_row->>'source_type';
    grant_key_value := item_row->>'grant_key';

    if source_type_value not in ('purchase', 'bundle')
       or grant_key_value <> item_id::text || ':' || item_product_id::text then
      raise exception 'Captured payment entitlement item is invalid';
    end if;

    if not exists (
      select 1 from public.store_order_items oi
      where oi.id = item_id
        and oi.order_id = order_row.id
        and (
          (oi.product_kind_snapshot = 'single' and source_type_value = 'purchase' and oi.product_id = item_product_id)
          or (oi.product_kind_snapshot = 'bundle' and source_type_value = 'bundle'
              and exists (
                select 1 from public.store_order_item_components snapshot
                where snapshot.order_item_id = oi.id
                  and snapshot.component_product_id = item_product_id
              ))
        )
    ) then
      raise exception 'Captured payment entitlement item is not in the order snapshot';
    end if;

    select * into grant_result
    from public.store_grant_entitlement(
      item_id,
      payment_id,
      order_row.customer_id,
      item_product_id,
      source_type_value,
      p_provider_payment_id,
      grant_key_value,
      null,
      null,
      null,
      'order',
      'Verified captured payment',
      '{}'::jsonb
    );
  end loop;

  update public.store_orders
  set status = 'paid',
      paid_at = coalesce(paid_at, now())
  where id = order_row.id;

  if p_provider_event_id is not null then
    update public.store_payment_events
    set processed_at = coalesce(processed_at, now())
    where provider_event_id = p_provider_event_id;
  end if;

  return jsonb_build_object('duplicate', false, 'orderId', order_row.id);
end;
$$;

revoke all on function public.store_settle_captured_payment(text, text, text, text, bigint, text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.store_settle_captured_payment(text, text, text, text, bigint, text, boolean, jsonb) to service_role;

create or replace function public.store_revoke_entitlement(
  p_entitlement_id uuid,
  p_actor_user_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  entitlement_row public.store_entitlements%rowtype;
  active_count integer;
  access_revoked boolean := false;
begin
  if length(trim(coalesce(p_reason, ''))) < 10 then
    raise exception 'A revocation reason of at least 10 characters is required';
  end if;

  -- Acquire the same customer/product advisory lock before locking the
  -- entitlement row. Grant and revoke therefore share one lock order and do
  -- not deadlock when support acts while a payment webhook is settling.
  select * into entitlement_row
  from public.store_entitlements
  where id = p_entitlement_id;
  if not found then
    raise exception 'Entitlement was not found';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(entitlement_row.customer_id::text || ':' || entitlement_row.product_id::text, 0)
  );

  select * into entitlement_row
  from public.store_entitlements
  where id = p_entitlement_id
  for update;
  if not found then
    raise exception 'Entitlement was not found';
  end if;
  if entitlement_row.status <> 'active' then
    return jsonb_build_object('revoked', false, 'access_revoked', false);
  end if;

  update public.store_entitlements
  set status = 'revoked',
      revoked_at = now(),
      revoked_by = p_actor_user_id,
      revocation_reason = trim(p_reason)
  where id = entitlement_row.id
    and status = 'active';

  select count(*) into active_count
  from public.store_entitlements
  where customer_id = entitlement_row.customer_id
    and product_id = entitlement_row.product_id
    and status = 'active';

  if active_count = 0 then
    update public.store_product_access
    set status = 'revoked',
        revoked_at = now(),
        revoked_by = p_actor_user_id,
        revocation_reason = trim(p_reason)
    where id = entitlement_row.access_id
      and status = 'active';
    access_revoked := found;

    insert into public.store_product_access_events (
      event_key, access_id, action, actor_user_id, source,
      source_reference, reason
    )
    values (
      'access-revoke:' || entitlement_row.id::text || ':manual',
      entitlement_row.access_id,
      'revoke',
      p_actor_user_id,
      'manual',
      entitlement_row.id::text,
      trim(p_reason)
    )
    on conflict (event_key) do nothing;
  end if;

  return jsonb_build_object(
    'revoked', true,
    'access_revoked', access_revoked
  );
end;
$$;

revoke all on function public.store_revoke_entitlement(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.store_revoke_entitlement(uuid, uuid, text) to service_role;

-- Refund lifecycle is one atomic operation. Created/failed events only record
-- state. Processed events update the refund, payment, order, entitlements and
-- derived access in one transaction. Repeating a processed event recomputes
-- safely instead of returning before the consistency work.
create or replace function public.store_record_refund_event(
  p_provider_payment_id text,
  p_provider_refund_id text,
  p_amount_paise bigint,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  payment_ref public.store_payments%rowtype;
  payment_row public.store_payments%rowtype;
  order_row public.store_orders%rowtype;
  refund_row public.store_refunds%rowtype;
  refund_status text;
  refunded_total bigint;
  revoked_count integer := 0;
  partial_result boolean := false;
  duplicate_result boolean := false;
  entitlement_row record;
  active_count integer;
begin
  if p_status not in ('created', 'processed', 'failed') then
    raise exception 'Invalid refund status';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Refund amount is invalid';
  end if;

  -- Lock order before payment, matching captured-payment settlement's lock
  -- order and preventing an order/payment deadlock during concurrent refund and
  -- capture webhooks.
  select * into payment_ref
  from public.store_payments
  where provider_payment_id = p_provider_payment_id;
  if not found then
    raise exception 'Payment for refund was not found';
  end if;

  select * into order_row
  from public.store_orders
  where id = payment_ref.order_id
  for update;
  if not found then
    raise exception 'Order for refund payment was not found';
  end if;

  select * into payment_row
  from public.store_payments
  where id = payment_ref.id
  for update;
  if not found then
    raise exception 'Payment for refund was not found';
  end if;
  if payment_row.status not in ('verified', 'partially_refunded', 'refunded') then
    raise exception 'Only a verified payment can be refunded';
  end if;
  if p_amount_paise > payment_row.amount_paise then
    raise exception 'Refund amount exceeds payment amount';
  end if;

  select * into refund_row
  from public.store_refunds
  where provider_refund_id = p_provider_refund_id
  for update;

  if found then
    duplicate_result := true;
    if refund_row.payment_id <> payment_row.id then
      raise exception 'Refund identity does not match the original payment';
    end if;
    if refund_row.amount_paise <> p_amount_paise then
      raise exception 'Refund amount does not match the original refund event';
    end if;

    refund_status := refund_row.status;
    if refund_status = 'processed' and p_status <> 'processed' then
      p_status := 'processed';
    elsif refund_status = 'failed' and p_status = 'created' then
      p_status := 'failed';
    end if;

    update public.store_refunds
    set status = case
          when p_status = 'processed' then 'processed'
          when refund_status = 'processed' then 'processed'
          when refund_status = 'failed' and p_status = 'created' then 'failed'
          else p_status
        end,
        processed_at = case
          when p_status = 'processed' then coalesce(processed_at, now())
          else processed_at
        end
    where id = refund_row.id;
  else
    insert into public.store_refunds (
      payment_id, provider_refund_id, amount_paise, status, processed_at
    )
    values (
      payment_row.id,
      p_provider_refund_id,
      p_amount_paise,
      p_status,
      case when p_status = 'processed' then now() else null end
    );
  end if;

  select status into refund_status
  from public.store_refunds
  where provider_refund_id = p_provider_refund_id;

  if refund_status <> 'processed' then
    return jsonb_build_object(
      'duplicate', duplicate_result,
      'partial', false,
      'revoked', 0,
      'status', refund_status
    );
  end if;

  select coalesce(sum(amount_paise), 0)::bigint into refunded_total
  from public.store_refunds
  where payment_id = payment_row.id
    and status = 'processed';

  if refunded_total > payment_row.amount_paise then
    raise exception 'Cumulative refunds exceed payment amount';
  end if;

  if refunded_total < payment_row.amount_paise then
    partial_result := true;
    update public.store_payments
    set status = 'partially_refunded'
    where id = payment_row.id
      and status in ('verified', 'partially_refunded');

    update public.store_orders
    set status = 'partially_refunded'
    where id = payment_row.order_id
      and status in ('paid', 'partially_refunded');
  else
    for entitlement_row in
      select id, customer_id, product_id, access_id
      from public.store_entitlements
      where payment_id = payment_row.id
        and status = 'active'
      for update
    loop
      update public.store_entitlements
      set status = 'revoked',
          revoked_at = now(),
          revocation_reason = 'Verified full Razorpay refund'
      where id = entitlement_row.id
        and status = 'active';

      revoked_count := revoked_count + 1;

      select count(*) into active_count
      from public.store_entitlements
      where customer_id = entitlement_row.customer_id
        and product_id = entitlement_row.product_id
        and status = 'active';

      if active_count = 0 then
        update public.store_product_access
        set status = 'revoked',
            revoked_at = now(),
            revocation_reason = 'No remaining active entitlement after full refund'
        where id = entitlement_row.access_id
          and status = 'active';

        insert into public.store_product_access_events (
          event_key, access_id, action, source, source_reference, reason
        )
        values (
          'access-revoke:' || entitlement_row.id::text || ':' || p_provider_refund_id,
          entitlement_row.access_id,
          'revoke',
          'refund',
          p_provider_refund_id,
          'No remaining active entitlement after full refund'
        )
        on conflict (event_key) do nothing;
      end if;
    end loop;

    update public.store_payments
    set status = 'refunded',
        refunded_at = coalesce(refunded_at, now())
    where id = payment_row.id
      and status in ('verified', 'partially_refunded', 'refunded');

    update public.store_orders
    set status = 'refunded'
    where id = payment_row.order_id
      and status in ('paid', 'partially_refunded', 'refunded');
  end if;

  return jsonb_build_object(
    'duplicate', duplicate_result,
    'partial', partial_result,
    'revoked', revoked_count,
    'status', refund_status
  );
end;
$$;

revoke all on function public.store_record_refund_event(text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.store_record_refund_event(text, text, bigint, text) to service_role;

-- Consuming a guest token and creating its server-side session are one
-- transaction, so a transient session insert failure cannot burn the only link.
create or replace function public.store_consume_guest_claim(
  p_token_hash text,
  p_session_hash text,
  p_session_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  token_customer_id uuid;
  customer_row public.store_customers%rowtype;
  consumed_at_value timestamptz := now();
begin
  if length(coalesce(p_token_hash, '')) <> 64
     or length(coalesce(p_session_hash, '')) <> 64
     or p_session_expires_at <= consumed_at_value then
    raise exception 'Invalid guest claim input';
  end if;

  update public.store_guest_claim_tokens
  set consumed_at = consumed_at_value
  where token_hash = p_token_hash
    and consumed_at is null
    and expires_at > consumed_at_value
  returning customer_id into token_customer_id;

  if token_customer_id is null then
    raise exception 'Invalid or expired claim link';
  end if;

  select * into customer_row
  from public.store_customers
  where id = token_customer_id
  for update;
  if not found or customer_row.user_id is not null or customer_row.customer_type <> 'guest' then
    raise exception 'Invalid or expired claim link';
  end if;

  update public.store_customers
  set email_verified_at = coalesce(email_verified_at, consumed_at_value)
  where id = token_customer_id;

  insert into public.store_guest_claim_sessions (
    customer_id, session_hash, expires_at
  )
  values (
    token_customer_id, p_session_hash, p_session_expires_at
  );

  return token_customer_id;
end;
$$;

revoke all on function public.store_consume_guest_claim(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.store_consume_guest_claim(text, text, timestamptz) to service_role;

-- Rebuild sales-page blocks atomically. The server validates structured content
-- and product slugs before calling this function; the function makes the delete
-- and replacement one transaction and rechecks published product links.
create or replace function public.store_replace_sales_page_blocks(
  p_page_id uuid,
  p_blocks jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  block_row jsonb;
  product_value text;
  saved_block_id uuid;
  block_index integer := 0;
  product_count integer;
  valid_product_count integer;
  page_status text;
begin
  if jsonb_typeof(p_blocks) <> 'array' then
    raise exception 'Sales page blocks must be an array';
  end if;
  select status into page_status
  from public.store_sales_pages
  where id = p_page_id;
  if not found then
    raise exception 'Sales page was not found';
  end if;
  if page_status = 'published' and not exists (
    select 1
    from jsonb_array_elements(p_blocks) candidate
    where candidate->>'block_type' = 'product_grid'
  ) then
    raise exception 'A published sales page must keep a product collection block';
  end if;

  delete from public.store_sales_page_blocks where page_id = p_page_id;

  for block_row in select value from jsonb_array_elements(p_blocks)
  loop
    if block_row->>'block_type' not in ('hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta') then
      raise exception 'Sales block type is invalid';
    end if;
    if jsonb_typeof(block_row->'content') <> 'object' then
      raise exception 'Sales block content must be an object';
    end if;
    if block_row ? 'product_ids' and jsonb_typeof(block_row->'product_ids') <> 'array' then
      raise exception 'Sales block product links must be an array';
    end if;

    insert into public.store_sales_page_blocks (
      page_id, sort_order, block_type, content
    )
    values (
      p_page_id,
      block_index,
      block_row->>'block_type',
      block_row->'content'
    )
    returning id into saved_block_id;

    product_count := jsonb_array_length(coalesce(block_row->'product_ids', '[]'::jsonb));
    if block_row->>'block_type' = 'product_grid' and product_count = 0 then
      raise exception 'A product collection block must contain at least one published product';
    end if;
    select count(*) into valid_product_count
    from public.store_products
    where id in (
      select value::uuid
      from jsonb_array_elements_text(coalesce(block_row->'product_ids', '[]'::jsonb))
    )
    and status = 'published';

    if product_count <> valid_product_count then
      raise exception 'Every sales-page product must be published';
    end if;

    for product_value in
      select value from jsonb_array_elements_text(coalesce(block_row->'product_ids', '[]'::jsonb))
    loop
      insert into public.store_sales_page_block_products (
        block_id, product_id, sort_order
      )
      values (
        saved_block_id,
        product_value::uuid,
        (select count(*) from public.store_sales_page_block_products where block_id = saved_block_id)
      );
    end loop;

    block_index := block_index + 1;
  end loop;
end;
$$;

revoke all on function public.store_replace_sales_page_blocks(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.store_replace_sales_page_blocks(uuid, jsonb) to service_role;
-- END SOURCE: 0015_store_commerce_hardening.sql

-- BEGIN SOURCE: 0016_store_operations.sql
-- NexZen Studio Digital Store — operations, coupons, settings and analytics
-- PREPARED FOR STAGING ONLY. Do not apply until the remote migration ledger,
-- including the unresolved 0009 gap, has been reconciled and the release is approved.
-- Depends on 0011_store_catalog.sql through 0015_store_commerce_hardening.sql.


set search_path = pg_catalog, public, pg_temp;

-- Coupons are server-authoritative. A reservation is counted when a local order
-- is created and released automatically if that order becomes failed. A
-- successful/refunded order keeps its redemption for auditability.
create table public.store_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  discount_type text not null check (discount_type in ('fixed', 'percent')),
  discount_value bigint not null check (
    (discount_type = 'fixed' and discount_value > 0)
    or (discount_type = 'percent' and discount_value between 1 and 100)
  ),
  min_subtotal_paise bigint not null default 0 check (min_subtotal_paise >= 0),
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redeemed_count integer not null default 0 check (redeemed_count >= 0),
  product_id uuid references public.store_products(id) on delete restrict,
  starts_at timestamptz,
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_coupons_date_order check (expires_at is null or starts_at is null or expires_at > starts_at),
  constraint store_coupons_count_not_over_limit check (max_redemptions is null or redeemed_count <= max_redemptions)
);

create index store_coupons_status_window_idx
  on public.store_coupons (status, starts_at, expires_at);

create table public.store_coupon_redemptions (
  coupon_id uuid not null references public.store_coupons(id) on delete restrict,
  order_id uuid not null references public.store_orders(id) on delete restrict,
  customer_id uuid not null references public.store_customers(id) on delete restrict,
  discount_paise bigint not null check (discount_paise > 0),
  created_at timestamptz not null default now(),
  primary key (coupon_id, order_id),
  unique (coupon_id, customer_id)
);

create index store_coupon_redemptions_order_idx
  on public.store_coupon_redemptions (order_id);

alter table public.store_coupons enable row level security;
alter table public.store_coupon_redemptions enable row level security;

create policy store_coupons_admin_all
on public.store_coupons for all to service_role
using (true) with check (true);

create policy store_coupon_redemptions_admin_read
on public.store_coupon_redemptions for select to service_role
using (true);

alter table public.store_orders
  add column if not exists coupon_id uuid references public.store_coupons(id) on delete restrict,
  add column if not exists coupon_code_snapshot text;

create index store_orders_coupon_idx
  on public.store_orders (coupon_id)
  where coupon_id is not null;

create or replace function public.store_release_coupon_reservation(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  redemption_row public.store_coupon_redemptions%rowtype;
  released boolean := false;
begin
  select * into redemption_row
  from public.store_coupon_redemptions
  where order_id = p_order_id
  for update;

  if not found then
    return false;
  end if;

  delete from public.store_coupon_redemptions
  where coupon_id = redemption_row.coupon_id
    and order_id = redemption_row.order_id;

  update public.store_coupons
  set redeemed_count = greatest(0, redeemed_count - 1)
  where id = redemption_row.coupon_id;

  released := true;
  return released;
end;
$$;

create or replace function public.store_reserve_coupon(
  p_code text,
  p_customer_id uuid,
  p_order_id uuid,
  p_subtotal_paise bigint,
  p_discount_paise bigint
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  coupon_row public.store_coupons%rowtype;
  order_row public.store_orders%rowtype;
  computed_discount bigint;
  existing_redemption public.store_coupon_redemptions%rowtype;
begin
  if p_subtotal_paise is null or p_subtotal_paise < 0 or p_discount_paise is null or p_discount_paise <= 0 then
    raise exception 'Invalid coupon reservation amount';
  end if;

  select * into order_row
  from public.store_orders
  where id = p_order_id
    and customer_id = p_customer_id
  for update;
  if not found then
    raise exception 'Coupon order was not found';
  end if;
  if order_row.subtotal_paise <> p_subtotal_paise
     or order_row.discount_paise <> p_discount_paise
     or order_row.total_paise <> p_subtotal_paise - p_discount_paise then
    raise exception 'Coupon amount does not match the local order';
  end if;

  select * into coupon_row
  from public.store_coupons
  where code = upper(trim(p_code))
  for update;
  if not found or coupon_row.status <> 'active' then
    raise exception 'Coupon is not available';
  end if;
  if coupon_row.starts_at is not null and coupon_row.starts_at > now() then
    raise exception 'Coupon is not active yet';
  end if;
  if coupon_row.expires_at is not null and coupon_row.expires_at <= now() then
    raise exception 'Coupon has expired';
  end if;
  if p_subtotal_paise < coupon_row.min_subtotal_paise then
    raise exception 'Order does not meet the coupon minimum';
  end if;
  if coupon_row.max_redemptions is not null and coupon_row.redeemed_count >= coupon_row.max_redemptions then
    raise exception 'Coupon redemption limit has been reached';
  end if;

  if coupon_row.discount_type = 'percent' then
    computed_discount := floor((p_subtotal_paise * coupon_row.discount_value)::numeric / 100)::bigint;
  else
    computed_discount := least(p_subtotal_paise, coupon_row.discount_value);
  end if;
  if computed_discount <> p_discount_paise or computed_discount <= 0 or computed_discount >= p_subtotal_paise then
    raise exception 'Coupon discount is invalid for this order';
  end if;

  if coupon_row.product_id is not null and not exists (
    select 1 from public.store_order_items
    where order_id = p_order_id and product_id = coupon_row.product_id
  ) then
    raise exception 'Coupon does not apply to this order';
  end if;

  select * into existing_redemption
  from public.store_coupon_redemptions
  where coupon_id = coupon_row.id
    and order_id = p_order_id
  for update;
  if found then
    if existing_redemption.discount_paise <> computed_discount then
      raise exception 'Coupon reservation does not match the existing order';
    end if;
    return jsonb_build_object('reserved', true, 'duplicate', true, 'couponId', coupon_row.id);
  end if;

  if exists (
    select 1 from public.store_coupon_redemptions
    where coupon_id = coupon_row.id and customer_id = p_customer_id
  ) then
    raise exception 'This coupon has already been used for this customer';
  end if;

  insert into public.store_coupon_redemptions (coupon_id, order_id, customer_id, discount_paise)
  values (coupon_row.id, p_order_id, p_customer_id, computed_discount);

  update public.store_coupons
  set redeemed_count = redeemed_count + 1
  where id = coupon_row.id;

  return jsonb_build_object('reserved', true, 'duplicate', false, 'couponId', coupon_row.id);
end;
$$;

revoke all on function public.store_reserve_coupon(text, uuid, uuid, bigint, bigint) from public, anon, authenticated;
revoke all on function public.store_release_coupon_reservation(uuid) from public, anon, authenticated;
grant execute on function public.store_reserve_coupon(text, uuid, uuid, bigint, bigint) to service_role;
grant execute on function public.store_release_coupon_reservation(uuid) to service_role;

create or replace function public.store_release_coupon_after_failed_order()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.status = 'failed' and old.status is distinct from 'failed' then
    perform public.store_release_coupon_reservation(new.id);
  end if;
  return new;
end;
$$;

-- This function is invoked by the failed-order trigger, not by browser/API
-- callers. Keep direct EXECUTE limited to the server-side role that can perform
-- the related order transition.
revoke all on function public.store_release_coupon_after_failed_order() from public, anon, authenticated;
grant execute on function public.store_release_coupon_after_failed_order() to service_role;

drop trigger if exists store_release_coupon_after_failed_order on public.store_orders;
create trigger store_release_coupon_after_failed_order
after update of status on public.store_orders
for each row execute function public.store_release_coupon_after_failed_order();

-- A small privacy-preserving event ledger supports operational funnel counts.
-- It stores no raw IP address, email, payment secret or browser payload.
create table public.store_analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('product_view', 'sales_page_view', 'checkout_start', 'purchase_success', 'delivery_download')),
  product_id uuid references public.store_products(id) on delete set null,
  page_id uuid references public.store_sales_pages(id) on delete set null,
  order_id uuid references public.store_orders(id) on delete set null,
  visitor_hash text not null check (length(visitor_hash) = 64),
  created_at timestamptz not null default now()
);

create index store_analytics_events_type_time_idx
  on public.store_analytics_events (event_type, created_at desc);

create index store_analytics_events_product_time_idx
  on public.store_analytics_events (product_id, created_at desc)
  where product_id is not null;

alter table public.store_analytics_events enable row level security;

create policy store_analytics_events_admin_read
on public.store_analytics_events for select to service_role
using (true);

-- Store-wide operator settings intentionally exclude provider secrets. Secret
-- presence/status is derived from server environment at render time.
create table public.store_settings (
  singleton boolean primary key default true check (singleton),
  store_name text not null default 'NexZen Studio',
  support_email text,
  canonical_url text,
  refund_policy text,
  checkout_note text,
  theme jsonb not null default '{"preset":"aurora-violet"}'::jsonb
    check (jsonb_typeof(theme) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;

create policy store_settings_admin_all
on public.store_settings for all to service_role
using (true) with check (true);

insert into public.store_settings (singleton)
values (true)
on conflict (singleton) do nothing;

create or replace function public.store_touch_settings_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger store_settings_touch_updated_at
before update on public.store_settings
for each row execute function public.store_touch_settings_updated_at();
-- END SOURCE: 0016_store_operations.sql

COMMIT;
