-- NexZen Studio Digital Store — customer checkout snapshots
-- Forward-only migration. Apply after the existing store order schema has been
-- reconciled in the target environment; this file is not applied by the app.

begin;

set search_path = pg_catalog, public, pg_temp;

alter table public.store_orders
  add column if not exists customer_name text;

alter table public.store_orders
  add column if not exists customer_phone text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class r on r.oid = c.conrelid
    join pg_namespace n on n.oid = r.relnamespace
    where n.nspname = 'public'
      and r.relname = 'store_orders'
      and c.conname = 'store_orders_customer_name_check'
  ) then
    alter table public.store_orders
      add constraint store_orders_customer_name_check
      check (customer_name is null or length(trim(customer_name)) between 2 and 100)
      not valid;
  end if;

  if not exists (
    select 1
    from pg_constraint c
    join pg_class r on r.oid = c.conrelid
    join pg_namespace n on n.oid = r.relnamespace
    where n.nspname = 'public'
      and r.relname = 'store_orders'
      and c.conname = 'store_orders_customer_phone_check'
  ) then
    alter table public.store_orders
      add constraint store_orders_customer_phone_check
      check (customer_phone is null or customer_phone ~ '^[6-9][0-9]{9}$')
      not valid;
  end if;
end;
$$;

create index if not exists store_orders_customer_phone_idx
  on public.store_orders (customer_phone)
  where customer_phone is not null;

commit;
