import type { MetadataRoute } from 'next';
import { isPublicStoreEnabled } from '@/lib/store/feature';
import { SITE_URL } from '@/lib/utils';

// Private and operational surfaces are never crawled. The public catalog
// (/store, /p/*) is allowed whenever the public store is enabled.
const PRIVATE_PATHS = ['/admin', '/api', '/auth', '/checkout', '/my-purchases', '/search'];

export default function robots(): MetadataRoute.Robots {
  const storePaths = isPublicStoreEnabled() ? [] : ['/store', '/p', '/s'];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...PRIVATE_PATHS, ...storePaths],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
