-- NexZen Studio Digital Store — Phase 2 sales-page builder persistence
-- PREPARED ONLY: do not apply until the live/local migration ledger is reconciled
-- and the user explicitly approves database changes.
-- Depends on 0011_store_catalog.sql.

begin;

set search_path = pg_catalog, public, pg_temp;

create table public.store_sales_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  seo_title text,
  seo_description text,
  social_image_path text,
  theme jsonb not null default '{}'::jsonb
    check (jsonb_typeof(theme) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_sales_pages_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index store_sales_pages_status_published_idx
  on public.store_sales_pages (status, published_at desc nulls last);

create table public.store_sales_page_blocks (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.store_sales_pages(id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  block_type text not null check (block_type in ('hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta')),
  content jsonb not null default '{}'::jsonb
    check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page_id, sort_order)
);

create index store_sales_page_blocks_page_idx
  on public.store_sales_page_blocks (page_id, sort_order);

create table public.store_sales_page_block_products (
  block_id uuid not null references public.store_sales_page_blocks(id) on delete cascade,
  product_id uuid not null references public.store_products(id) on delete restrict,
  sort_order integer not null check (sort_order >= 0),
  created_at timestamptz not null default now(),
  primary key (block_id, product_id),
  unique (block_id, sort_order)
);

create index store_page_block_products_product_idx
  on public.store_sales_page_block_products (product_id);

create trigger store_sales_pages_touch_updated_at
before update on public.store_sales_pages
for each row execute function public.store_touch_updated_at();

create trigger store_sales_page_blocks_touch_updated_at
before update on public.store_sales_page_blocks
for each row execute function public.store_touch_updated_at();

alter table public.store_sales_pages enable row level security;
alter table public.store_sales_page_blocks enable row level security;
alter table public.store_sales_page_block_products enable row level security;

create policy store_sales_pages_public_read
on public.store_sales_pages for select to public
using (status = 'published');

create policy store_sales_pages_admin_all
on public.store_sales_pages for all to service_role
using (true) with check (true);

create policy store_sales_page_blocks_public_read
on public.store_sales_page_blocks for select to public
using (
  exists (
    select 1
    from public.store_sales_pages p
    where p.id = store_sales_page_blocks.page_id
      and p.status = 'published'
  )
);

create policy store_sales_page_blocks_admin_all
on public.store_sales_page_blocks for all to service_role
using (true) with check (true);

create policy store_sales_page_products_public_read
on public.store_sales_page_block_products for select to public
using (
  exists (
    select 1
    from public.store_sales_page_blocks b
    join public.store_sales_pages p on p.id = b.page_id
    join public.store_products product on product.id = store_sales_page_block_products.product_id
    where b.id = store_sales_page_block_products.block_id
      and p.status = 'published'
      and product.status = 'published'
  )
);

create policy store_sales_page_products_admin_all
on public.store_sales_page_block_products for all to service_role
using (true) with check (true);

commit;
