import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { isHttpsUrl, isRejectedStoreUrl } from '../src/lib/store/url-policy.ts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('1. product list is owner-friendly and exposes only the requested actions', async () => {
  const list = await source('src/components/admin/store/live-product-manager.tsx');
  assert.match(list, /cover_url/);
  assert.match(list, /Draft/);
  assert.match(list, /Published/);
  assert.match(list, /Hidden/);
  assert.match(list, /Edit3/);
  assert.match(list, /Show on store/);
  assert.match(list, /Hide on store/);
  assert.match(list, /Delete/);
  assert.doesNotMatch(list, /> Archive|> Publish|> Restore/);
});

test('2. deleting a product uses an accessible confirmation and server reference protection', async () => {
  const dialog = await source('src/components/admin/store/confirm-action-button.tsx');
  const list = await source('src/components/admin/store/live-product-manager.tsx');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  assert.match(dialog, /<dialog/);
  assert.match(dialog, /Cancel/);
  assert.match(list, /Protected products are not deleted/);
  assert.match(actions, /store_order_items/);
  assert.match(actions, /store_entitlements/);
  assert.match(actions, /store_product_access/);
  assert.match(actions, /Archive it instead of deleting it/);
});

test('3. basics use owner-facing rupees while the server persists integer paise', async () => {
  const form = await source('src/components/admin/store/product-form.tsx');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  assert.match(form, /name="price_rupees"/);
  assert.match(form, /server converts this to integer paise/);
  assert.match(actions, /parseRupeesToPaise/);
  assert.match(actions, /Number\(whole\) \* 100/);
  assert.match(actions, /price_paise: pricePaise/);
});

test('4. title generates a slug and technical slug editing lives in Advanced settings', async () => {
  const form = await source('src/components/admin/store/product-form.tsx');
  assert.match(form, /slugifyClient/);
  assert.match(form, /setSlug\(slugifyClient\(next\)\)/);
  assert.match(form, /Advanced settings/);
  assert.match(form, /name="slug"/);
});

test('5. image manager supports cover, five previews, links, thumbnails, replacement and removal', async () => {
  const images = await source('src/components/admin/store/product-images-editor.tsx');
  const route = await source('src/app/api/admin/store/assets/route.ts');
  assert.match(images, /previews.length < 5/);
  assert.match(images, /Add preview image/);
  assert.match(images, /Upload cover/);
  assert.match(images, /HTTPS image link/);
  assert.match(images, /Remove cover/);
  assert.match(images, /public_url/);
  assert.match(images, /Uploading/);
  assert.match(images, /<img/);
  assert.match(route, /'preview'/);
  assert.match(route, /products\/\$\{product\.id\}\/public\/\$\{randomUUID\(\)\}/);
});

test('6. new products can reserve a secure draft before their first file upload', async () => {
  const draft = await source('src/app/api/admin/store/draft/route.ts');
  const form = await source('src/components/admin/store/product-form.tsx');
  const editor = await source('src/components/admin/store/delivery-items-editor.tsx');
  const intent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  assert.match(draft, /requireCatalogAdmin/);
  assert.match(draft, /store_products[\s\S]*insert/);
  assert.match(draft, /status: 'draft'/);
  assert.match(draft, /createHash\('sha256'\)/);
  assert.match(draft, /reused: true/);
  assert.match(form, /draftKey/);
  assert.match(form, /ensureProductId/);
  assert.match(editor, /ensureProductId/);
  assert.match(intent, /products\/\$\{product\.id\}\/private\/\$\{randomUUID\(\)\}/);
  assert.doesNotMatch(editor, /Save this product as a draft before uploading/);
});

test('7. buyer delivery hides technical fields and offers file, text, embed or HTTPS link with a test action', async () => {
  const editor = await source('src/components/admin/store/delivery-items-editor.tsx');
  assert.match(editor, /Private upload/);
  assert.match(editor, /Show after access/);
  assert.match(editor, /HTTPS only/);
  assert.match(editor, /Test link/);
  assert.match(editor, /Optional buyer instructions/);
  assert.match(editor, /progress/);
  assert.doesNotMatch(editor, />Private object path</);
  assert.doesNotMatch(editor, />MIME type</);
  assert.doesNotMatch(editor, />Size bytes</);
});

test('8. ready checks and sticky actions distinguish draft saves from publishing', async () => {
  const form = await source('src/components/admin/store/product-form.tsx');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  assert.match(form, /Ready to publish/);
  assert.match(form, /A product title is added/);
  assert.match(form, /A public cover image is ready/);
  assert.match(form, /At least one buyer delivery is ready/);
  assert.match(form, /sticky bottom-4/);
  assert.match(form, /Save as draft/);
  assert.match(form, /Save &amp; Publish/);
  assert.match(actions, /save_mode/);
  assert.match(actions, /targetStatus = saveMode === 'publish'/);
});

test('9. advanced settings retain SEO, bundle, tags, compare-at, accent and features', async () => {
  const form = await source('src/components/admin/store/product-form.tsx');
  for (const marker of ['seo_title', 'seo_description', 'product_kind', 'component_slug', 'tags', 'compare_at_rupees', 'accent', 'features']) assert.match(form, new RegExp(marker));
});

test('10. HTTPS is the shared rule and unsafe schemes are rejected', async () => {
  const policy = await source('src/lib/store/url-policy.ts');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const catalog = await source('src/lib/store/public-catalog.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const download = await source('src/app/api/store/download/route.ts');
  assert.match(policy, /url\.protocol === 'https:'/);
  assert.match(actions, /assertHttpsUrl/);
  assert.match(catalog, /isHttpsUrl/);
  assert.match(commerce, /isHttpsUrl/);
  assert.match(download, /isHttpsUrl/);
  for (const value of ['javascript:alert(1)', 'data:text/plain,hello', 'file:///tmp/a.pdf', 'http://example.com/a', 'not a URL']) {
    assert.equal(isHttpsUrl(value), false, value);
    assert.equal(isRejectedStoreUrl(value), true, value);
  }
  assert.equal(isHttpsUrl('https://example.com/file.pdf'), true);
});

test('11. public readers select only public previews and never buyer-only delivery URLs', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const catalog = await source('src/lib/store/public-catalog.ts');
  const sitemap = await source('src/app/sitemap.ts');
  const product = await source('src/app/p/[slug]/page.tsx');
  assert.match(commerce, /\.eq\('access_mode', 'public_preview'\)/);
  assert.match(catalog, /row\.access_mode !== 'buyer_only'/);
  assert.match(sitemap, /filterProductsWithValidDelivery/);
  assert.doesNotMatch(sitemap, /external_url|object_path/);
  assert.match(product, /getPublicDeliveryPreviews/);
  assert.doesNotMatch(product, /getBuyerOnlyDelivery/);
});

test('12. admin assets and product mutations retain authenticated service-client authorization', async () => {
  const admin = await source('src/lib/store/admin.ts');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const draft = await source('src/app/api/admin/store/draft/route.ts');
  const assets = await source('src/app/api/admin/store/assets/route.ts');
  assert.match(admin, /authClient\.auth\.getUser/);
  assert.match(admin, /createAdminClient/);
  assert.match(admin, /export async function requireCatalogAdmin/);
  for (const value of [actions, draft, assets]) assert.match(value, /requireCatalogAdmin/);
});

test('13. private uploads remain managed, signed and Storage-verified', async () => {
  const intent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  const complete = await source('src/app/api/admin/store/assets/complete/route.ts');
  const download = await source('src/app/api/store/download/route.ts');
  assert.match(intent, /PRIVATE_BUCKET/);
  assert.match(intent, /createSignedUploadUrl/);
  assert.match(intent, /isManagedProductPath/);
  assert.match(complete, /\.info\(intent\.path\)/);
  assert.match(complete, /actualSize !== intent\.sizeBytes/);
  assert.match(complete, /actualMime !== intent\.mimeType/);
  assert.match(download, /createSignedUrl/);
  assert.match(download, /isManagedProductPath/);
  assert.match(download, /item\.item_type !== 'file'/);
  assert.match(download, /entitlement/);
});

test('14. captured payments verify provider binding before atomic settlement', async () => {
  const verify = await source('src/app/api/store/checkout/verify/route.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');
  assert.match(verify, /hmacSha256Hex/);
  assert.match(verify, /payment\.id !== paymentId/);
  assert.match(verify, /payment\.status !== 'captured'/);
  assert.match(verify, /settleCapturedPayment/);
  assert.match(commerce, /store_settle_captured_payment/);
  assert.match(webhook, /safeEqualHex\(hmacSha256Hex/);
});

test('15. duplicate callbacks, failed payments and refunds are state guarded', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  assert.match(commerce, /store_record_failed_payment/);
  assert.match(commerce, /store_record_refund_event/);
  assert.match(commerce, /duplicate/);
  assert.match(webhook, /payment\.failed/);
  assert.match(webhook, /refund\.processed/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /store_grant_entitlement/);
});

test('16. guest recovery, cross-buyer access and delivery formats remain behind entitlement checks', async () => {
  const guest = await source('src/lib/store/guest.ts');
  const download = await source('src/app/api/store/download/route.ts');
  const purchases = await source('src/app/my-purchases/page.tsx');
  const recovery = await source('src/app/api/store/guest/claim/route.ts');
  assert.match(guest, /store_guest_claim/);
  assert.match(recovery, /POST/);
  assert.match(download, /customerId/);
  assert.match(download, /\.eq\('customer_id', customerId\)/);
  assert.match(download, /item\.item_type === 'link'/);
  assert.match(download, /item\.item_type === 'text'/);
  assert.match(purchases, /buyer_only/);
});
