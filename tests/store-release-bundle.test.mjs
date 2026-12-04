import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundlePath = path.join(repoRoot, 'docs/release/store-migrations-0011-0016-transaction.sql');
const manifestPath = path.join(repoRoot, 'docs/release/store-migrations-0011-0016.sha256');
const sourceFiles = [
  'supabase/migrations/0011_store_catalog.sql',
  'supabase/migrations/0012_store_sales_pages.sql',
  'supabase/migrations/0013_store_access_storage.sql',
  'supabase/migrations/0014_store_payments_entitlements.sql',
  'supabase/migrations/0015_store_commerce_hardening.sql',
  'supabase/migrations/0016_store_operations.sql',
];

async function text(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

test('out-of-band Store bundle preserves source hashes and the six-file order', async () => {
  const bundle = await readFile(bundlePath, 'utf8');
  const manifest = await text('docs/release/store-migrations-0011-0016.sha256');
  const expected = new Map(manifest.trim().split('\n').map((line) => {
    const [hash, file] = line.split(/\s+/, 2);
    return [file, hash];
  }));

  for (const file of sourceFiles) {
    assert.equal(sha256(await text(file)), expected.get(file), `${file} changed after the bundle was generated`);
  }
  assert.equal(sha256(bundle), expected.get('docs/release/store-migrations-0011-0016-transaction.sql'));
  assert.deepEqual(
    [...bundle.matchAll(/-- BEGIN SOURCE: ([^\n]+)/g)].map((match) => match[1]),
    sourceFiles.map((file) => path.basename(file)),
  );
  assert.equal(bundle.match(/^BEGIN;$/gim)?.length, 1, 'bundle must have one outer transaction BEGIN');
  assert.equal(bundle.match(/^COMMIT;$/gim)?.length, 1, 'bundle must have one outer transaction COMMIT');
});

test('Store bundle is isolated from CMS objects and migration history', async () => {
  const bundle = await text('docs/release/store-migrations-0011-0016-transaction.sql');
  const withoutComments = bundle.replace(/--[^\n]*/g, '');

  assert.doesNotMatch(withoutComments, /supabase_migrations/i);
  assert.doesNotMatch(withoutComments, /\b(create|alter|drop|truncate|insert\s+into|update|delete\s+from)\s+(?:table\s+|schema\s+|function\s+|policy\s+|trigger\s+)?(?:auth\.)/i);

  const publicObjects = [...withoutComments.matchAll(/\bpublic\.([a-z_][a-z0-9_]*)\b/gi)].map((match) => match[1]);
  assert.ok(publicObjects.length > 0);
  assert.ok(publicObjects.every((name) => name.startsWith('store_')), `non-Store public object found: ${publicObjects.join(', ')}`);

  const cmsRelations = ['admins', 'analytics', 'apks', 'blogs', 'categories', 'comments', 'downloads', 'gallery', 'games', 'image_prompts', 'likes', 'prompts', 'resources', 'settings', 'tags', 'tools', 'video_prompts', 'views'];
  for (const relation of cmsRelations) {
    assert.doesNotMatch(withoutComments, new RegExp(`\\bpublic\\.${relation}\\b`, 'i'), `CMS relation ${relation} appears in the bundle`);
  }
});

test('Store source migrations remain CLI-history files and the release bundle stays outside that directory', async () => {
  const bundle = path.relative(repoRoot, bundlePath);
  assert.match(bundle, /^docs\/release\//);
  assert.ok(sourceFiles.every((file) => file.startsWith('supabase/migrations/')));
  assert.doesNotMatch(bundle, /^supabase\/migrations\//);
});
