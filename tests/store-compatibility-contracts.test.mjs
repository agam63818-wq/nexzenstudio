import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

const storeMigrations = [
  'supabase/migrations/0011_store_catalog.sql',
  'supabase/migrations/0012_store_sales_pages.sql',
  'supabase/migrations/0013_store_access_storage.sql',
  'supabase/migrations/0014_store_payments_entitlements.sql',
  'supabase/migrations/0015_store_commerce_hardening.sql',
  'supabase/migrations/0016_store_operations.sql',
];

const cmsRelations = [
  'admins', 'categories', 'tags', 'prompts', 'image_prompts', 'video_prompts',
  'games', 'apks', 'blogs', 'resources', 'downloads', 'likes', 'views',
  'comments', 'analytics', 'settings', 'tools', 'gallery',
];

test('Store migrations are forward-only and do not mutate the existing CMS relations', async () => {
  const cmsPattern = new RegExp(`(?:from|into|update|delete\\s+from|alter\\s+table|drop\\s+table)\\s+(?:public\\.)?(?:${cmsRelations.join('|')})\\b`, 'i');

  for (const file of storeMigrations) {
    const sql = await source(file);
    assert.match(sql, /\bbegin;\s*$/im, `${file} must start a transaction`);
    assert.match(sql, /set search_path = pg_catalog, public, pg_temp;/i, `${file} must pin the migration session search_path`);
    assert.match(sql, /\bcommit;\s*$/im, `${file} must commit its transaction`);
    assert.doesNotMatch(sql, /\b(?:drop\s+table|truncate\b|drop\s+column)\b/i, `${file} must not destroy tables or columns`);
    assert.doesNotMatch(sql, cmsPattern, `${file} must not mutate an existing CMS relation`);
    assert.doesNotMatch(sql, /(?:from|join|update|into|delete\s+from|references|on|create\s+table|alter\s+table)\s+(?!public\.)store_/i, `${file} must schema-qualify Store relation references`);
    assert.doesNotMatch(sql, /create policy [^\n]*admin[^\n]*\n[^\n]*to authenticated/i, `${file} must not expose Store admin policy paths to browser sessions`);
  }
});

test('Product and sales-page ON/OFF state is enforced server-side', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const productActions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const salesActions = await source('src/app/admin/(dashboard)/store/sales-page-actions.ts');
  const sales = await source('src/lib/store/sales.ts');
  const catalogMigration = await source('supabase/migrations/0011_store_catalog.sql');
  const salesMigration = await source('supabase/migrations/0012_store_sales_pages.sql');

  assert.match(commerce, /\.from\('store_products'\)[\s\S]*?\.in\('slug', \[\.\.\.requested\.keys\(\)\]\)[\s\S]*?\.eq\('status', 'published'\)/);
  assert.match(commerce, /getPublishedStoreProduct[\s\S]*?\.eq\('status', 'published'\)/);
  assert.match(commerce, /salesPageSlug/);
  assert.match(commerce, /assertSalesPageCheckoutContext/);
  assert.match(commerce, /\.eq\('slug', salesPageSlug\)[\s\S]*?\.eq\('status', 'published'\)/);
  assert.match(productActions, /export async function setProductStatus/);
  assert.match(productActions, /if \(status === 'published'\)/);
  assert.match(productActions, /\.from\('store_products'\)\s*\.update\(\{ status, published_at:/);
  assert.match(salesActions, /export async function setSalesPageStatus/);
  assert.match(salesActions, /if \(status === 'published'\)/);
  assert.match(salesActions, /\.from\('store_products'\)\.select\('id,slug'\)\.in\('slug', allProductSlugs\)\.eq\('status', 'published'\)/);
  assert.match(sales, /if \(query\.publishedOnly\) pageQuery = pageQuery\.eq\('status', 'published'\)/);
  assert.match(sales, /\.from\('store_products'\)\.select\('id,slug'\)\.in\('id', productIds\)\.eq\('status', 'published'\)/);
  assert.match(catalogMigration, /status text not null default 'draft' check \(status in \('draft', 'published', 'archived'\)\)/);
  assert.match(salesMigration, /status text not null default 'draft' check \(status in \('draft', 'published', 'archived'\)\)/);
});

test('Storage definitions keep private buyer delivery out of direct object reads and writes', async () => {
  const migration = await source('supabase/migrations/0013_store_access_storage.sql');
  const uploadRoute = await source('src/app/api/admin/store/assets/route.ts');
  const downloadRoute = await source('src/app/api/store/download/route.ts');

  assert.match(migration, /'store-public',[\s\S]*?true/);
  assert.match(migration, /'store-private',[\s\S]*?false/);
  assert.doesNotMatch(migration, /on storage\.objects for select to authenticated[\s\S]*?bucket_id = 'store-private'/);
  assert.match(migration, /There is intentionally no direct buyer SELECT policy for the private/);
  assert.doesNotMatch(migration, /on storage\.objects for (?:insert|update|delete) to authenticated/);
  assert.match(migration, /store_private_assets_admin_read\s+on storage\.objects for select to service_role/);
  assert.match(uploadRoute, /requireCatalogAdmin/);
  assert.doesNotMatch(uploadRoute, /requireStoreAdmin/);
  assert.match(uploadRoute, /admin\.storage\.from\(PUBLIC_BUCKET\)\.upload/);
  assert.match(downloadRoute, /store_entitlements/);
  assert.match(downloadRoute, /createSignedUrl\(item\.object_path, 300\)/);
});
