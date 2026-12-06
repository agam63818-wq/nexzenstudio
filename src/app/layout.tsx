import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ScrollProgress } from '@/components/ui/scroll-progress';
import {
  InAppBrowserNotice,
  HydrationBeacon,
} from '@/components/layout/in-app-browser-notice';
import { absoluteSiteUrl } from '@/lib/public-metadata';
import { SITE_URL } from '@/lib/utils';

const SITE_DESCRIPTION = 'NexZen Studio is a focused storefront for clearly described digital products, INR pricing and delivery details.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: SITE_URL },
  title: {
    default: 'NexZen Studio | Digital Products',
    template: '%s | NexZen Studio',
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: 'NexZen Studio | Digital Products',
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'NexZen Studio',
    type: 'website',
    images: [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: 'NexZen Studio digital products' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NexZen Studio | Digital Products',
    description: SITE_DESCRIPTION,
    images: [absoluteSiteUrl('/opengraph-image')],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'NexZen Studio',
      url: SITE_URL,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'NexZen Studio',
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {/* Must stay first in <body>: runs before paint, without React. */}
        <InAppBrowserNotice />
        <HydrationBeacon />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <ScrollProgress />
        <Navbar />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
