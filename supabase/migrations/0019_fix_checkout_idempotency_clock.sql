-- Forward-only repair for the checkout idempotency claim function.
-- The original migration declared `current_time` as timestamptz, but
-- `current_time` is also PostgreSQL's time with time zone expression. The
-- expression therefore did not reliably use the PL/pgSQL variable and could
-- insert a time with time zone into store_checkout_idempotency.expires_at.
-- Keep the existing table, function signature, claim semantics and grants.

begin;

set search_path = pg_catalog, public, pg_temp;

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
as $function$
declare
  current_row public.store_checkout_idempotency%rowtype;
  v_now timestamptz := now();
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
    v_now + make_interval(secs => p_ttl_seconds)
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

  if current_row.expires_at <= v_now then
    update public.store_checkout_idempotency
    set expires_at = v_now + make_interval(secs => p_ttl_seconds),
        created_at = v_now
    where identity_hash = p_identity_hash
      and idempotency_key = p_idempotency_key;
    return query select 'claimed'::text, null::uuid;
    return;
  end if;

  return query select 'in_progress'::text, null::uuid;
end;
$function$;

revoke all on function public.store_claim_checkout_idempotency(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.store_claim_checkout_idempotency(text, text, text, integer) to service_role;

commit;
