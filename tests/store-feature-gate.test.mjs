import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

async function filesUnder(relativePath, suffix) {
  const root = path.join(repoRoot, relativePath);
  const result = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(suffix)) result.push(path.relative(repoRoot, full));
    }
  }
  await walk(root);
  return result.sort();
}

test('Store is explicitly disabled by default and the public route surface fails closed', async () => {
  const env = await source('.env.example');
  const feature = await source('src/lib/store/feature.ts');
  assert.match(env, /^STORE_ENABLED=false$/m);
  assert.match(feature, /process\.env\.STORE_ENABLED === 'true'/);

  const publicPages = [
    'src/app/store/page.tsx',
    'src/app/p/[slug]/page.tsx',
    'src/app/s/[slug]/page.tsx',
    'src/app/checkout/page.tsx',
    'src/app/my-purchases/page.tsx',
  ];
  for (const file of publicPages) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /dynamic = 'force-dynamic'/, `${file} must evaluate STORE_ENABLED at request time`);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return <StoreDisabledState \/>/, `${file} must stop before Store data access`);
  }
  for (const file of ['src/app/p/[slug]/page.tsx', 'src/app/s/[slug]/page.tsx']) {
    assert.match(await source(file), /if \(!isStoreEnabled\(\)\) return \{ title: 'Digital Store unavailable' \};/);
  }
});

test('every Store API, asset endpoint and webhook has a first-line disabled response', async () => {
  const routes = [
    ...(await filesUnder('src/app/api/store', 'route.ts')),
    'src/app/api/admin/store/assets/route.ts',
    'src/app/api/webhooks/razorpay/route.ts',
  ];
  for (const file of [...new Set(routes)]) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\);/, `${file} must gate before request processing`);
  }
});

test('all Store admin pages and actions fail closed through the shared authorization boundary', async () => {
  const pages = await filesUnder('src/app/admin/(dashboard)/store', 'page.tsx');
  for (const file of pages) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /dynamic = 'force-dynamic'/, `${file} must evaluate STORE_ENABLED at request time`);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return <StoreDisabledState \/>/, `${file} must not show a mock admin workspace while disabled`);
  }
  assert.match(await source('src/app/admin/(dashboard)/store/layout.tsx'), /StoreDisabledState/);
  for (const file of [
    'src/app/admin/(dashboard)/store/page.tsx',
    'src/app/admin/(dashboard)/store/products/page.tsx',
    'src/app/admin/(dashboard)/store/pages/page.tsx',
    'src/app/admin/(dashboard)/store/products/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/pages/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/pages/new/page.tsx',
  ]) {
    assert.match(await source(file), /isStorePreviewFallbackAllowed/, `${file} must scope any mock admin fallback to Preview`);
  }
  const admin = await source('src/lib/store/admin.ts');
  assert.match(admin, /if \(!isStoreEnabled\(\)\) throw new Error\(STORE_DISABLED_MESSAGE\)/);
  for (const file of await filesUnder('src/app/admin/(dashboard)/store', '-actions.ts')) {
    assert.match(await source(file), /requireStoreAdmin\(\)/, `${file} must use the Store admin boundary`);
  }
});

test('Razorpay mode and key prefix are validated together and default non-live', async () => {
  const env = await source('.env.example');
  const config = await source('src/lib/store/razorpay.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');

  assert.match(env, /^RAZORPAY_MODE=test$/m);
  assert.match(config, /\| 'live'/);
  assert.match(config, /\|\| 'test'/);
  assert.match(config, /mode === 'test' \? 'rzp_test_' : 'rzp_live_'/);
  assert.match(config, /RAZORPAY_MODE must be either test or live/);
  assert.match(config, /Live Razorpay mode is not allowed on a non-production Vercel deployment/);
  assert.match(commerce, /getRazorpayConfig/);
  assert.match(commerce, /Validate the mode\/key pair before any customer/);
  assert.match(webhook, /getRazorpayConfig\(\)/);
  assert.match(webhook, /status: 503/);
});
