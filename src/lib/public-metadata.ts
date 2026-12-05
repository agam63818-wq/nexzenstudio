import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/utils';

export function absoluteSiteUrl(path = '/') {
  const base = SITE_URL.endsWith('/') ? SITE_URL : `${SITE_URL}/`;
  return new URL(path.replace(/^\/+/, ''), base).toString();
}

export function publicPageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const url = absoluteSiteUrl(path);
  const image = absoluteSiteUrl('/opengraph-image');
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | NexZen Studio`,
      description,
      url,
      siteName: 'NexZen Studio',
      type: 'website',
      images: [{ url: image, width: 1200, height: 630, alt: 'NexZen Studio' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | NexZen Studio`,
      description,
      images: [image],
    },
  };
}
