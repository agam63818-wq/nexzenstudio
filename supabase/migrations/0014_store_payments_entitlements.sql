-- NexZen Studio Digital Store — payment, entitlement and refund foundation
-- PREPARED/REVISED for verified Razorpay processing. Apply only after the
-- remote migration ledger and schema are reconciled.
-- Depends on 0011_store_catalog.sql and 0013_store_access_storage.sql.

begin;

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

commit;
