import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('homepage Explore Now is a Next.js link to the Digital Store', async () => {
  const hero = await source('src/components/sections/hero.tsx');
  const heroClient = await source('src/components/sections/hero-client.tsx');

  assert.match(hero, /const exploreHref = '\/store';/);
  assert.match(hero, /<HeroClient exploreHref=\{exploreHref\}/);
  assert.match(heroClient, /import Link from 'next\/link';/);
  assert.match(heroClient, /href=\{exploreHref\}/);
  assert.match(heroClient, /Explore Now/);
});

test('Store is the prominent second main navigation link and remains active on Store detail routes', async () => {
  const nav = await source('src/lib/nav.ts');
  const navbar = await source('src/components/layout/navbar.tsx');
  const entries = [...nav.matchAll(/\{ label: '([^']+)', href: '([^']+)' \}/g)].map((match) => [match[1], match[2]]);

  assert.deepEqual(entries.slice(0, 2), [['Home', '/'], ['Store', '/store']], 'Store must immediately follow Home');
  assert.match(nav, /\{ label: 'Store', href: '\/store' \}/);
  assert.match(navbar, /usePathname/);
  assert.match(navbar, /pathname === '\/store' \|\| pathname\.startsWith\('\/p\/'\) \|\| pathname\.startsWith\('\/s\/'\)/);
  assert.match(navbar, /link\.href === '\/store' && 'font-semibold text-neon-cyan'/);
  assert.match(navbar, /href=\{link\.href\}/);
  assert.match(navbar, /aria-current=\{isActive\(link\.href\) \? 'page' : undefined\}/);
});
