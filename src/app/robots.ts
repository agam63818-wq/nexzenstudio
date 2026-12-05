import type { MetadataRoute } from 'next';
import { isPublicStoreEnabled } from '@/lib/store/feature';
import { SITE_URL } from '@/lib/utils';

export default function robots(): MetadataRoute.Robots {
  const storePaths = isPublicStoreEnabled() ? [] : ['/store', '/p', '/s'];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api', '/auth', '/checkout', '/my-purchases', ...storePaths],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
