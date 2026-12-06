import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/utils';
import { PUBLIC_INFORMATION_LINKS } from '@/lib/nav';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { filterProductsWithValidDelivery } from '@/lib/store/public-catalog';
import { isPublicStoreEnabled } from '@/lib/store/feature';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

/**
 * Public, indexable URLs only: Home, Store, product pages, About, Contact and
 * the policy pages. Retired sections, sales-page collections, search,
 * checkout, library and admin are intentionally absent.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const storeEnabled = isPublicStoreEnabled();
  const now = new Date();

  const staticPaths = [
    { path: '/', priority: 1 },
    ...(storeEnabled ? [{ path: '/store', priority: 0.9 }] : []),
    ...PUBLIC_INFORMATION_LINKS.map((link) => ({ path: link.href, priority: 0.5 })),
  ];
  const staticEntries: MetadataRoute.Sitemap = staticPaths.map(({ path, priority }) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}` || SITE_URL,
    lastModified: now,
    changeFrequency: path === '/' || path === '/store' ? 'weekly' : 'monthly',
    priority,
  }));

  if (!storeEnabled) return staticEntries;

  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const liveProducts = await getPublishedStoreProducts()
    .then((products) => filterProductsWithValidDelivery(products))
    .catch((error) => {
      console.error('Store products were not included in the sitemap:', error);
      return allowPreviewFallback ? null : [];
    });

  const productEntries: MetadataRoute.Sitemap = (liveProducts === null ? MOCK_PRODUCTS : liveProducts).map((product) => ({
    url: `${SITE_URL}/p/${product.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticEntries, ...productEntries];
}
