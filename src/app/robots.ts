import type { MetadataRoute } from 'next';
import { isPublicStoreEnabled } from '@/lib/store/feature';
import { SITE_URL } from '@/lib/utils';

export default function robots(): MetadataRoute.Robots {
  const storePaths = isPublicStoreEnabled() ? [] : ['/store', '/p', '/s'];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private surfaces are not an indexable customer experience. Legacy CMS
      // paths return 404 so crawlers can remove them rather than being blocked
      // from seeing their retirement status.
      disallow: ['/admin', '/api', '/auth', '/checkout', '/my-purchases', '/search', ...storePaths],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
