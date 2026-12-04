import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ScrollProgress } from '@/components/ui/scroll-progress';
import {
  InAppBrowserNotice,
  HydrationBeacon,
} from '@/components/layout/in-app-browser-notice';
import { SITE_URL } from '@/lib/utils';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'NexZen Studio — Build. Create. Inspire.',
    template: '%s | NexZen Studio',
  },
  description:
    'AI prompts, image & video prompts, APKs, games, tools, resources and blogs by @agam.nexgen.ai. Build. Create. Inspire.',
  keywords: ['AI prompts', 'ChatGPT', 'Midjourney', 'APK', 'games', 'AI tools', 'NexZen Studio'],
  alternates: { types: { 'application/rss+xml': `${SITE_URL}/rss.xml` } },
  openGraph: {
    title: 'NexZen Studio — Build. Create. Inspire.',
    description: 'AI prompts, games, APKs, tools & resources for creators.',
    url: SITE_URL,
    siteName: 'NexZen Studio',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NexZen Studio — Build. Create. Inspire.',
    description: 'AI prompts, games, APKs, tools & resources for creators.',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'NexZen Studio',
  url: SITE_URL,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/search?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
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
