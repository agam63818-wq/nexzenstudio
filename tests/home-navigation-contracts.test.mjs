import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('homepage hero has the required copy, CTAs and a single h1', async () => {
  const hero = await source('src/components/home/hero.tsx');
  const page = await source('src/app/page.tsx');

  assert.match(hero, /Discover Digital Resources That Help You Build Smarter\./);
  assert.match(hero, /Explore practical digital guides, downloadable resources and carefully curated learning materials designed to help you learn and create\./);
  assert.match(hero, /href="\/store"[^>]*>\s*Explore Digital Store/);
  assert.match(hero, /href="\/about"[^>]*>\s*Learn About NexZen Studio/);
  assert.equal((hero.match(/<h1[\s>]/g) ?? []).length, 1);
  assert.equal((page.match(/<h1[\s>]/g) ?? []).length, 0, 'the homepage h1 lives only in the hero');
  assert.match(hero, /rel="preload" as="image" href="\/images\/agam-nexzen-studio-mobile\.webp"[^>]*media="\(max-width: 768px\)"/);
  assert.match(hero, /rel="preload" as="image" href="\/images\/agam-nexzen-studio\.webp"[^>]*media="\(min-width: 769px\)"/);
});

test('hero portrait uses a <picture> with mobile source, explicit size, mask fade and no drop-shadow', async () => {
  const portrait = await source('src/components/home/hero-portrait.tsx');
  const globals = await source('src/app/globals.css');
  const desktop = await readFile(path.join(repoRoot, 'public/images/agam-nexzen-studio.webp'));
  const mobile = await readFile(path.join(repoRoot, 'public/images/agam-nexzen-studio-mobile.webp'));

  assert.equal(desktop.subarray(0, 4).toString(), 'RIFF');
  assert.equal(desktop.subarray(8, 12).toString(), 'WEBP', 'desktop portrait must be a real WebP');
  assert.equal(mobile.subarray(8, 12).toString(), 'WEBP', 'mobile portrait must be a real WebP');
  assert.match(portrait, /<source media="\(max-width: 768px\)" srcSet="\/images\/agam-nexzen-studio-mobile\.webp"/);
  assert.match(portrait, /src="\/images\/agam-nexzen-studio\.webp"/);
  assert.match(portrait, /alt="Agam, founder of NexZen Studio"/);
  assert.match(portrait, /width=\{1107\}/);
  assert.match(portrait, /height=\{1038\}/);
  assert.match(portrait, /fetchPriority="high"/);
  assert.match(portrait, /min-width: 769px\) and \(hover: hover\) and \(pointer: fine\) and \(prefers-reduced-motion: no-preference\)/);
  const heroCss = globals.slice(globals.indexOf('.nz-hero {'), globals.indexOf('/* ─── Keyframes')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(heroCss, /drop-shadow/);
  assert.match(heroCss, /mask-composite: intersect|mask-composite: source-in/);
  assert.match(heroCss, /\.nz-hero-ambient[^}]*pointer-events: none/);
  assert.match(heroCss, /#080617/);
});

test('ambient 3D layer is desktop-only, reduced-motion aware and never intercepts pointer events', async () => {
  const ambient = await source('src/components/home/ambient-background.tsx');
  assert.match(ambient, /prefers-reduced-motion: no-preference/);
  assert.match(ambient, /AdaptiveThree/);
  assert.match(ambient, /nz-hero-ambient/);
});

test('featured showcase only renders supplied real products and has a neutral empty state', async () => {
  const showcase = await source('src/components/home/featured-showcase.tsx');
  const catalog = await source('src/lib/store/public-catalog.ts');
  const hero = await source('src/components/home/hero.tsx');

  assert.match(showcase, /New digital resources are being added/);
  assert.match(showcase, /Instant digital delivery/);
  assert.match(showcase, /View product/);
  assert.match(showcase, /formatINR\(product\.pricePaise\)/);
  assert.match(showcase, /prefers-reduced-motion: reduce/);
  assert.match(showcase, /onMouseEnter=\{\(\) => setPaused\(true\)\}/);
  assert.doesNotMatch(showcase, /rating|testimonial|customers|% off|only \d+ left/i);
  assert.match(hero, /FeaturedShowcase products=/);
  assert.doesNotMatch(catalog, /MOCK_PRODUCTS|getMockProduct/, 'homepage data must never use mock products');
  assert.doesNotMatch(catalog, /\.(insert|update|delete|upsert)\(/, 'the public catalog helper is read-only');
});

test('homepage sections are factual and trust chips link to real pages', async () => {
  const page = await source('src/app/page.tsx');
  const chips = await source('src/components/home/trust-chips.tsx');
  const timeline = await source('src/components/home/delivery-timeline.tsx');

  for (const label of ['Secure Razorpay checkout', 'Instant digital delivery', 'Email support', 'Clear refund policy']) assert.match(chips, new RegExp(label));
  for (const href of ['/terms', '/delivery-policy', '/contact', '/refund-policy']) assert.match(chips, new RegExp(`href: '${href}'`));
  for (const step of ['Choose a product', 'Pay securely with Razorpay', 'Access your files in My Library']) assert.match(timeline, new RegExp(step));
  for (const heading of ['Featured products', 'Why shop with NexZen Studio', 'How delivery works', 'Customer support', 'Frequently asked questions']) assert.match(page, new RegExp(heading));
  assert.match(page, /getHomepageCatalog\(\)/);
  assert.doesNotMatch(page, /AggregateRating|testimonial|\d+\+ customers|% off/i);
});

test('public navigation does not expose Admin while direct /admin access remains protected', async () => {
  const navbar = await source('src/components/layout/navbar.tsx');
  const proxy = await source('src/proxy.ts');
  const login = await source('src/app/admin/login/page.tsx');

  assert.doesNotMatch(navbar, /href="\/admin\/login"/);
  assert.doesNotMatch(navbar, />Admin</);
  assert.doesNotMatch(navbar, />Admin Login</);
  assert.match(proxy, /'\/admin\/:path\*'/);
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

test('public navigation exposes only Home, Store, About and Contact; legal links stay in the footer', async () => {
  const nav = await source('src/lib/nav.ts');
  const footer = await source('src/components/layout/footer.tsx');
  const navBlock = nav.slice(nav.indexOf('export const NAV_LINKS'), nav.indexOf('];', nav.indexOf('export const NAV_LINKS')));
  const entries = [...navBlock.matchAll(/\{ label: '([^']+)', href: '([^']+)' \}/g)].map((m) => [m[1], m[2]]);

  assert.deepEqual(entries, [['Home', '/'], ['Store', '/store'], ['About', '/about'], ['Contact', '/contact']]);
  for (const href of ['/terms', '/privacy', '/refund-policy', '/delivery-policy']) assert.match(`${footer}\n${nav}`, new RegExp(`['"]${href.replace('/', '\\/')}['"]`));
});

test('retired sections return 410 with noindex from the proxy and have no route source left', async () => {
  const proxy = await source('src/proxy.ts');
  const nav = await source('src/lib/nav.ts');
  for (const prefix of ['/prompts', '/apks', '/games', '/tools', '/resources', '/blog', '/gallery']) {
    assert.match(nav, new RegExp(`'${prefix}'`));
    assert.match(proxy, new RegExp(`'${prefix}/:path\\*'`), `${prefix} children must be matched`);
    await assert.rejects(readFile(path.join(repoRoot, 'src/app', prefix.slice(1), 'page.tsx')), `${prefix} page source must be gone`);
  }
  assert.match(proxy, /status: 410/);
  assert.match(proxy, /noindex, nofollow/);
  assert.match(proxy, /if \(isRetiredPath\(pathname\)\) return goneResponse\(pathname\);/);
});

test('public sources no longer mention the retired product lines', async () => {
  const { readdir } = await import('node:fs/promises');
  const publicFiles = [
    'src/app/page.tsx', 'src/app/layout.tsx', 'src/app/sitemap.ts', 'src/app/robots.ts', 'src/app/opengraph-image.tsx',
    'src/app/about/page.tsx', 'src/app/contact/page.tsx', 'src/app/store/page.tsx', 'src/app/p/[slug]/page.tsx',
    'src/components/layout/footer.tsx', 'src/components/layout/navbar.tsx', 'src/lib/nav.ts',
    'src/components/store/store-header.tsx', 'src/components/store/store-catalog-browser.tsx',
  ];
  for (const dir of ['src/components/home']) for (const f of await readdir(path.join(repoRoot, dir))) publicFiles.push(`${dir}/${f}`);
  const banned = /\bgames?\b|gaming|\bapks?\b|ai prompts?|ai tools|ai-generated|neurozen|playneurozen|instagram\.com|youtube\.com|ai • games/i;
  for (const file of publicFiles) assert.doesNotMatch((await source(file)).split('RETIRED_PATH_PREFIXES')[0].replace(/\/\*[\s\S]*?\*\//g, ''), banned, `${file} must not contain retired wording`);
});

test('brand logo is a flat SVG monogram shared by header, footer and favicon', async () => {
  const logo = await source('src/components/layout/brand-logo.tsx');
  const navbar = await source('src/components/layout/navbar.tsx');
  const footer = await source('src/components/layout/footer.tsx');
  const icon = await source('src/app/icon.svg');

  assert.match(logo, /aria-label="NexZen Studio logo"/);
  assert.doesNotMatch(logo, /shimmer|animate-|drop-shadow|shadow-neon/);
  assert.match(navbar, /<BrandLogo \/>/);
  assert.match(footer, /<BrandLogo /);
  assert.match(icon, /<svg/);
});
