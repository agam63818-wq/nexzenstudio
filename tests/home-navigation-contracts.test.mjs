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

test('homepage hero uses the supplied founder image, preserves the orbital layer, and keeps every ecosystem card accessible', async () => {
  const heroClient = await source('src/components/sections/hero-client.tsx');
  const globals = await source('src/app/globals.css');
  const image = await readFile(path.join(repoRoot, 'public/hero/founder-workspace.png'));

  assert.ok(image.length > 100000, 'the supplied production hero asset must be present');
  assert.match(heroClient, /src="\/hero\/founder-workspace\.png"/);
  assert.doesNotMatch(heroClient, /src="\/hero\/portrait\.png"/);
  assert.match(heroClient, /aspect-\[16\/9\]/);
  assert.match(heroClient, /object-contain object-center/);
  assert.match(heroClient, /alt="NexZen Studio founder in a cinematic purple technology workspace"/);
  assert.match(heroClient, /<AdaptiveThree pointer=\{scenePointer\} \/>/);
  for (const label of ['AI Prompts', 'NeuroZen', 'Games', 'APK Store', 'AI Tools', 'Digital Store']) {
    assert.match(heroClient, new RegExp(`title: '${label}'`));
  }
  for (const subtitle of [
    'ChatGPT, Claude, Gemini & more',
    'Brain training & cognitive games',
    'Play online games',
    'Discover Android apps',
    'Explore powerful AI tools',
    'Premium digital products',
  ]) {
    assert.match(heroClient, new RegExp(`desc: '${subtitle.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}'`));
  }
  assert.equal((heroClient.match(/status: 'LIVE',/g) ?? []).length, 5);
  assert.match(heroClient, /status: 'COMING SOON'/);
  assert.match(heroClient, /gradient-border-animated group\/card relative isolate overflow-visible/);
  assert.match(heroClient, /aria-label=\{`Status: \$\{card\.status\}`\}/);
  assert.match(heroClient, /pt-\[clamp\(4\.75rem,8vh,7rem\)\]/);
  assert.match(heroClient, /lg:flex-nowrap/);
  assert.match(heroClient, /whitespace-nowrap/);
  assert.match(heroClient, /right-\[2%\] top-\[54%\]/);
  assert.match(heroClient, /right-\[2%\] top-\[73%\]/);
  assert.match(globals, /prefers-reduced-motion: reduce/);
});

test('public navigation does not expose Admin while direct /admin access remains protected', async () => {
  const navbar = await source('src/components/layout/navbar.tsx');
  const proxy = await source('src/proxy.ts');
  const login = await source('src/app/admin/login/page.tsx');

  assert.doesNotMatch(navbar, /href="\/admin\/login"/);
  assert.doesNotMatch(navbar, />Admin</);
  assert.doesNotMatch(navbar, />Admin Login</);
  assert.match(proxy, /matcher: \['\/admin\/:path\*'\]/);
  assert.match(proxy, /new URL\('\/admin\/login', request\.url\)/);
  assert.match(proxy, /if \(pathname === '\/admin\/login'\) return NextResponse\.next\(\);/);
  assert.match(login, /export default async function AdminLoginPage/);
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
