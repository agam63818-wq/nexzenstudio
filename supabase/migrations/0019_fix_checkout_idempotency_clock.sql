-- Fix live checkout order creation (NexZen Studio).
-- Root cause: public.store_claim_checkout_idempotency (migration 0015) used
-- `current_time` as a PL/pgSQL variable name. In PostgreSQL that token resolves
-- to the built-in CURRENT_TIME (time with time zone), so inserting into the
-- timestamptz column expires_at failed with SQLSTATE 42804:
--   column "expires_at" is of type timestamp with time zone but expression
--   is of type time with time zone
-- Same bug class as migration 0017, which fixed the rate-limit function but
-- missed this one. This replaces only the function body (variable renamed to
-- v_now); table, signature and service-role boundary are unchanged.
-- Run once in Supabase Dashboard -> SQL Editor. Safe to run again.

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
