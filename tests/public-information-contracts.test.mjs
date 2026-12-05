import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('public information pages cover company, support, legal and digital delivery surfaces', async () => {
  const pages = {
    about: await source('src/app/about/page.tsx'),
    contact: await source('src/app/contact/page.tsx'),
    terms: await source('src/app/terms/page.tsx'),
    privacy: await source('src/app/privacy/page.tsx'),
    refund: await source('src/app/refund-policy/page.tsx'),
    delivery: await source('src/app/delivery-policy/page.tsx'),
  };

  for (const [name, page] of Object.entries(pages)) {
    assert.match(page, /publicPageMetadata/,
      `${name} should declare page-specific metadata`);
  }
  for (const name of ['contact', 'terms', 'privacy', 'refund', 'delivery']) {
    assert.match(pages[name], /OwnerReviewNotice|owner|Owner/, `${name} should avoid presenting unapproved business details as verified`);
  }
  assert.match(pages.about, /digital goods/);
  assert.match(pages.contact, /secure support-submission backend/);
  assert.doesNotMatch(pages.contact, /<form/);
  assert.match(pages.terms, /Razorpay/);
  assert.match(pages.privacy, /Supabase/);
  assert.match(pages.privacy, /No automatic deletion promise/);
  assert.match(pages.refund, /require owner approval/);
  assert.match(pages.delivery, /300-second lifetime/);
});

test('footer exposes working company, legal and explore navigation without placeholder social links', async () => {
  const footer = await source('src/components/layout/footer.tsx');
  const nav = await source('src/lib/nav.ts');

  for (const href of ['/about', '/contact', '/terms', '/privacy', '/refund-policy', '/delivery-policy', '/store', '/prompts', '/apks', '/games', '/tools']) {
    assert.match(`${footer}\n${nav}`, new RegExp(`['"]${href.replace('/', '\\/')}['"]`), `${href} should be linked`);
  }
  assert.doesNotMatch(nav, /href:\s*['"]#/);
  assert.match(footer, /Verified support contact pending owner confirmation/);
});

test('public metadata, sitemap and robots protect private surfaces and expose policy routes', async () => {
  const metadata = await source('src/lib/public-metadata.ts');
  const sitemap = await source('src/app/sitemap.ts');
  const robots = await source('src/app/robots.ts');
  const settings = await source('src/lib/public-settings.ts');

  assert.match(metadata, /alternates: \{ canonical: path \}/);
  assert.match(metadata, /openGraph:/);
  assert.match(metadata, /twitter:/);
  assert.match(sitemap, /PUBLIC_INFORMATION_LINKS/);
  assert.match(sitemap, /getPublishedStoreProducts/);
  assert.match(sitemap, /productEntries/);
  assert.match(robots, /'\/admin'/);
  assert.match(robots, /'\/api'/);
  assert.match(robots, /'\/checkout'/);
  assert.match(robots, /'\/my-purchases'/);
  assert.match(settings, /support_email/);
  assert.match(settings, /supportEmail: null/);
});

test('store policy pages keep commerce claims behind the existing gate', async () => {
  const store = await source('src/app/store/page.tsx');
  const product = await source('src/app/p/[slug]/page.tsx');
  const checkout = await source('src/app/checkout/page.tsx');
  const download = await source('src/app/api/store/download/route.ts');
  const docs = await source('docs/public-policy-payment-readiness.md');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(store, /if \(!isPublicStoreEnabled\(\)\)/);
  assert.match(commerce, /\.eq\('currency', DEFAULT_CURRENCY\)/);
  assert.match(product, /PurchasesComingSoonState/);
  assert.match(checkout, /if \(!isStoreEnabled\(\)\)/);
  assert.match(download, /if \(!isStoreEnabled\(\)\)/);
  assert.match(docs, /Razorpay Live Mode/);
  assert.match(docs, /support_email.*null|support email.*null/i);
  assert.match(await source('.env.example'), /^STORE_EMAIL_FROM=$/m);
});
