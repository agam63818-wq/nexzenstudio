import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/utils';
import { EXPLORE_LINKS, NAV_LINKS, PUBLIC_INFORMATION_LINKS } from '@/lib/nav';
import { listPrompts, listGames, listApks, listBlogs } from '@/lib/queries';
import { MOCK_PRODUCTS, MOCK_SALES_PAGES } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { getPublishedSalesPageSlugs } from '@/lib/store/sales';
import { isPublicStoreEnabled } from '@/lib/store/feature';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const storeEnabled = isPublicStoreEnabled();
  const staticLinks = Array.from(new Map([...NAV_LINKS, ...EXPLORE_LINKS, ...PUBLIC_INFORMATION_LINKS].map((link) => [link.href, link])).values());
  const staticEntries: MetadataRoute.Sitemap = staticLinks
    .filter((link) => storeEnabled || link.href !== '/store')
    .map((link) => ({
      url: `${SITE_URL}${link.href}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: link.href === '/' ? 1 : 0.7,
    }));

  const [prompts, games, apks, blogs] = await Promise.all([
    listPrompts(),
    listGames(),
    listApks(),
    listBlogs(),
  ]);

  if (!storeEnabled) {
    return [
      ...staticEntries,
      ...prompts.map((p) => ({ url: `${SITE_URL}/prompts/${p.tool}/${p.slug}`, lastModified: new Date(p.updated_at) })),
      ...games.map((g) => ({ url: `${SITE_URL}/games/${g.slug}` })),
      ...apks.map((a) => ({ url: `${SITE_URL}/apks/${a.slug}` })),
      ...blogs.map((b) => ({ url: `${SITE_URL}/blog/${b.slug}` })),
    ];
  }

  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const [liveProducts, liveSalesPages] = await Promise.all([
    getPublishedStoreProducts().catch((error) => {
      console.error('Store products were not included in the sitemap:', error);
      return allowPreviewFallback ? null : [];
    }),
    getPublishedSalesPageSlugs().catch((error) => {
      console.error('Store sales pages were not included in the sitemap:', error);
      return allowPreviewFallback ? null : [];
    }),
  ]);
  const productEntries = liveProducts === null
    ? MOCK_PRODUCTS.map((product) => ({ url: `${SITE_URL}/p/${product.slug}`, lastModified: new Date() }))
    : liveProducts.map((product) => ({ url: `${SITE_URL}/p/${product.slug}`, lastModified: new Date() }));
  const salesPageEntries = liveSalesPages === null
    ? MOCK_SALES_PAGES.map((page) => ({ url: `${SITE_URL}/s/${page.slug}`, lastModified: new Date() }))
    : liveSalesPages.map((page) => ({ url: `${SITE_URL}/s/${page.slug}`, lastModified: page.updated_at ? new Date(page.updated_at) : new Date() }));

  const dynamicEntries: MetadataRoute.Sitemap = [
    ...prompts.map((p) => ({ url: `${SITE_URL}/prompts/${p.tool}/${p.slug}`, lastModified: new Date(p.updated_at) })),
    ...games.map((g) => ({ url: `${SITE_URL}/games/${g.slug}` })),
    ...apks.map((a) => ({ url: `${SITE_URL}/apks/${a.slug}` })),
    ...blogs.map((b) => ({ url: `${SITE_URL}/blog/${b.slug}` })),
    ...productEntries,
    ...salesPageEntries,
  ];

  return [...staticEntries, ...dynamicEntries];
}
