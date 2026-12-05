-- NexZen Studio Digital Store — explicit cancelled checkout bookkeeping
-- Applied to the isolated Test Supabase project before Test lifecycle checks.

begin;

set search_path = pg_catalog, public, pg_temp;

create or replace function public.store_record_cancelled_attempt(
  p_provider_order_id text,
  p_provider_event_id text,
  p_body_sha256 text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  order_row public.store_orders%rowtype;
  duplicate_event boolean := false;
  cancelled boolean := false;
begin
  if coalesce(length(trim(p_provider_order_id)), 0) = 0
     or coalesce(length(trim(p_provider_event_id)), 0) = 0
     or p_body_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid cancelled checkout input';
  end if;

  insert into public.store_payment_events (
    provider_event_id, event_type, provider_order_id, body_sha256, processed_at
  ) values (
    p_provider_event_id, 'checkout.cancelled', p_provider_order_id, p_body_sha256, now()
  ) on conflict (provider_event_id) do nothing;

  if not found then
    duplicate_event := true;
  end if;

  select * into order_row
  from public.store_orders
  where provider_order_id = p_provider_order_id
  for update;

  if not found then
    raise exception 'Checkout order was not found';
  end if;

  if order_row.status in ('pending', 'failed') then
    update public.store_orders
    set status = 'cancelled'
    where id = order_row.id;
    cancelled := true;
  elsif order_row.status = 'cancelled' then
    cancelled := true;
  end if;

  return jsonb_build_object(
    'duplicate', duplicate_event,
    'cancelled', cancelled,
    'orderId', order_row.id
  );
end;
$$;

revoke all on function public.store_record_cancelled_attempt(text, text, text) from public, anon, authenticated;
grant execute on function public.store_record_cancelled_attempt(text, text, text) to service_role;

commit;
