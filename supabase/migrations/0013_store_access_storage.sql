-- NexZen Studio Digital Store — Phase 2 buyer authorization and storage
-- PREPARED ONLY: do not apply until the live/local migration ledger is reconciled
-- and the user explicitly approves database/storage changes.
-- Depends on 0011_store_catalog.sql and 0012_store_sales_pages.sql.

begin;

create table store_product_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references store_products(id) on delete restrict,
  source text not null default 'manual' check (source in ('manual', 'order', 'migration')),
  source_reference text,
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  revoked_by uuid references auth.users(id) on delete set null,
  grant_note text,
  revocation_reason text,
  created_at timestamptz not null default now(),
  constraint store_product_access_revocation_check check (
    (status = 'active' and revoked_at is null)
    or (status in ('revoked', 'expired') and revoked_at is not null)
  )
);

create unique index store_product_access_active_key
  on store_product_access (user_id, product_id)
  where status = 'active';

create index store_product_access_user_idx
  on store_product_access (user_id, status);

create index store_product_access_product_idx
  on store_product_access (product_id, status);

create table store_product_access_events (
  id uuid primary key default gen_random_uuid(),
  access_id uuid not null references store_product_access(id) on delete restrict,
  action text not null check (action in ('grant', 'revoke', 'expire')),
  actor_user_id uuid references auth.users(id) on delete set null,
  source text not null check (source in ('manual', 'order', 'migration', 'refund', 'system')),
  source_reference text,
  reason text,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index store_access_events_access_idx
  on store_product_access_events (access_id, created_at desc);

create index store_access_events_source_idx
  on store_product_access_events (source, source_reference);

alter table store_product_access enable row level security;
alter table store_product_access_events enable row level security;

create policy store_product_access_buyer_read
on store_product_access for select to authenticated
using (user_id = auth.uid() and status = 'active');

create policy store_product_access_admin_read
on store_product_access for select to authenticated
using (is_admin());

create policy store_product_access_admin_insert
on store_product_access for insert to authenticated
with check (is_admin());

create policy store_product_access_admin_update
on store_product_access for update to authenticated
using (is_admin()) with check (is_admin());

create policy store_access_events_admin_read
on store_product_access_events for select to authenticated
using (is_admin());

create policy store_access_events_admin_insert
on store_product_access_events for insert to authenticated
with check (is_admin());

create policy store_delivery_items_public_preview
on store_product_delivery_items for select to public
using (
  access_mode = 'public_preview'
  and exists (
    select 1
    from store_products p
    where p.id = store_product_delivery_items.product_id
      and p.status = 'published'
  )
);

create policy store_delivery_items_buyer_read
on store_product_delivery_items for select to authenticated
using (
  access_mode = 'buyer_only'
  and exists (
    select 1
    from store_product_access a
    join store_products p on p.id = a.product_id
    where a.product_id = store_product_delivery_items.product_id
      and a.user_id = auth.uid()
      and a.status = 'active'
      and p.status = 'published'
  )
);

-- Public visual assets. The bucket is intentionally separate from protected
-- delivery files. Public URLs may be used for cover/preview imagery only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-public',
  'store-public',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml']::text[]
)
on conflict (id) do nothing;

-- Protected product delivery files. The bucket remains private and is served
-- through signed URLs after the buyer access query passes.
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
)
on conflict (id) do nothing;

create policy store_public_assets_read
on storage.objects for select to public
using (bucket_id = 'store-public');

create policy store_store_assets_admin_insert
on storage.objects for insert to authenticated
with check (bucket_id in ('store-public', 'store-private') and is_admin());

create policy store_store_assets_admin_update
on storage.objects for update to authenticated
using (bucket_id in ('store-public', 'store-private') and is_admin())
with check (bucket_id in ('store-public', 'store-private') and is_admin());

create policy store_store_assets_admin_delete
on storage.objects for delete to authenticated
using (bucket_id in ('store-public', 'store-private') and is_admin());

create policy store_private_assets_buyer_read
on storage.objects for select to authenticated
using (
  bucket_id = 'store-private'
  and (
    is_admin()
    or exists (
      select 1
      from public.store_product_delivery_items item
      join public.store_product_access access
        on access.product_id = item.product_id
      where item.object_path = name
        and access.user_id = auth.uid()
        and access.status = 'active'
    )
  )
);

commit;
