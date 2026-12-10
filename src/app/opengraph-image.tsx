export const runtime = 'edge';
export const alt = 'NexZen Studio digital guides and learning resources';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Keep the metadata route lightweight. The branded PNG is a static public
 * asset; this compatibility route preserves the existing /opengraph-image URL
 * without bundling the large next/og renderer into an Edge Function.
 */
export default function OgImage() {
  return new Response(null, {
    status: 307,
    headers: {
      Location: '/opengraph-image.png',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
