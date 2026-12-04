-- NexZen Studio Digital Store — operations, coupons, settings and analytics
-- PREPARED FOR STAGING ONLY. Do not apply until the remote migration ledger,
-- including the unresolved 0009 gap, has been reconciled and the release is approved.
-- Depends on 0011_store_catalog.sql through 0015_store_commerce_hardening.sql.

begin;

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

commit;
