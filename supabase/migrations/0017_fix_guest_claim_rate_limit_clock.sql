-- Fix the existing atomic rate limiter without changing its table or API.
-- The original function used `current_time` as a PL/pgSQL variable name. In
-- PostgreSQL expressions that token resolves to the built-in time value, so the
-- INSERT attempted to put time without time zone into timestamptz columns.
-- Keep the same HMAC-keyed table, function signature and service-role boundary.

begin;

set search_path = pg_catalog, public, pg_temp;

create or replace function public.store_consume_guest_claim_rate_limit(
  p_key_hash text,
  p_limit integer default 5,
  p_window_seconds integer default 900
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  current_row public.store_guest_claim_rate_limits%rowtype;
  v_now timestamptz := now();
begin
  if length(p_key_hash) <> 64 or p_limit < 1 or p_window_seconds < 60 then
    return false;
  end if;

  insert into public.store_guest_claim_rate_limits (key_hash, window_started_at, attempt_count, updated_at)
  values (p_key_hash, v_now, 0, v_now)
  on conflict (key_hash) do nothing;

  select * into current_row
  from public.store_guest_claim_rate_limits
  where key_hash = p_key_hash
  for update;

  if current_row.blocked_until is not null and current_row.blocked_until > v_now then
    return false;
  end if;

  if v_now >= current_row.window_started_at + make_interval(secs => p_window_seconds) then
    update public.store_guest_claim_rate_limits
    set window_started_at = v_now,
        attempt_count = 1,
        blocked_until = null,
        updated_at = v_now
    where key_hash = p_key_hash;
    return true;
  end if;

  if current_row.attempt_count >= p_limit then
    update public.store_guest_claim_rate_limits
    set blocked_until = current_row.window_started_at + make_interval(secs => p_window_seconds),
        updated_at = v_now
    where key_hash = p_key_hash;
    return false;
  end if;

  update public.store_guest_claim_rate_limits
  set attempt_count = current_row.attempt_count + 1,
      updated_at = v_now
  where key_hash = p_key_hash;
  return true;
end;
$function$;

revoke all on function public.store_consume_guest_claim_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.store_consume_guest_claim_rate_limit(text, integer, integer) to service_role;

commit;
