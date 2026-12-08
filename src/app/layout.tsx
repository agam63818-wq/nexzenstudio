import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ScrollProgress } from '@/components/ui/scroll-progress';
import { AmbientBackdrop } from '@/components/three/ambient-backdrop';
import {
  InAppBrowserNotice,
  HydrationBeacon,
} from '@/components/layout/in-app-browser-notice';
import { absoluteSiteUrl } from '@/lib/public-metadata';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';
import { SITE_URL } from '@/lib/utils';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-display',
});
const body = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500'],
  variable: '--font-mono',
});

const SITE_TITLE = 'NexZen Studio | Digital Guides & Downloadable Learning Resources';
const SITE_DESCRIPTION =
  'NexZen Studio is a digital store for practical PDF guides, setup guides and downloadable learning resources, with secure Razorpay checkout and instant digital delivery.';

export const viewport: Viewport = {
  themeColor: '#07080F',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: SITE_URL },
  title: {
    default: SITE_TITLE,
    template: '%s | NexZen Studio',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'NexZen Studio',
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'NexZen Studio',
    type: 'website',
    locale: 'en_IN',
    images: [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: 'NexZen Studio digital guides and learning resources' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [absoluteSiteUrl('/opengraph-image')],
  },
};

// Only facts that are true and verifiable from this repository: the brand name,
// the public URL and the support email already published on the Contact page.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'NexZen Studio',
      url: SITE_URL,
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: OFFICIAL_SUPPORT_EMAIL,
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'NexZen Studio',
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: 'en-IN',
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="grain min-h-dvh bg-ink text-fg">
        {/* Must stay first in <body>: runs before paint, without React. */}
        <InAppBrowserNotice />
        <HydrationBeacon />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-ink">Skip to content</a>
        <AmbientBackdrop />
        <ScrollProgress />
        <Navbar />
        <main id="main-content" className="relative z-10">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
