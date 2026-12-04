-- NexZen Studio Digital Store — Phase 2 catalog foundation
-- PREPARED ONLY: do not apply until the live/local migration ledger is reconciled
-- and the user explicitly approves database changes.
-- Store administration is enforced by the server-side requireStoreAdmin() boundary and service-role client; no browser admin policy is granted.

begin;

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

commit;
