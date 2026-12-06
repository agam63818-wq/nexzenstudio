import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/utils';
import { NAV_LINKS, PUBLIC_INFORMATION_LINKS } from '@/lib/nav';
import { getPublishedStoreProducts } from '@/lib/store/commerce';
import { getPublishedSalesPageSlugs } from '@/lib/store/sales';
import { isPublicStoreEnabled } from '@/lib/store/feature';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const storeEnabled = isPublicStoreEnabled();
  const staticLinks = Array.from(new Map([...NAV_LINKS, ...PUBLIC_INFORMATION_LINKS].map((link) => [link.href, link])).values());
  const staticEntries: MetadataRoute.Sitemap = staticLinks
    .filter((link) => storeEnabled || link.href !== '/store')
    .map((link) => ({
      url: `${SITE_URL}${link.href}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: link.href === '/' ? 1 : link.href === '/store' ? 0.9 : 0.6,
    }));

  if (!storeEnabled) return staticEntries;

  const [products, salesPages] = await Promise.all([
    getPublishedStoreProducts().catch((error) => {
      console.error('Published Store products were not included in the sitemap:', error);
      return [];
    }),
    getPublishedSalesPageSlugs().catch((error) => {
      console.error('Published Store collections were not included in the sitemap:', error);
      return [];
    }),
  ]);

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${SITE_URL}/p/${product.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));
  const salesPageEntries: MetadataRoute.Sitemap = salesPages.map((page) => ({
    url: `${SITE_URL}/s/${page.slug}`,
    lastModified: page.updated_at ? new Date(page.updated_at) : new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [...staticEntries, ...productEntries, ...salesPageEntries];
}
