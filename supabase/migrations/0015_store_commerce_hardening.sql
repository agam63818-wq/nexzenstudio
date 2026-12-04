-- NexZen Studio Digital Store — commerce hardening
-- PREPARED FOR STAGING ONLY. Do not apply until the remote migration ledger,
-- including the unresolved 0009 gap, has been reconciled and the release is approved.
-- Depends on 0011_store_catalog.sql, 0012_store_sales_pages.sql,
-- 0013_store_access_storage.sql and 0014_store_payments_entitlements.sql.

begin;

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

commit;
