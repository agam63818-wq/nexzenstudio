import type { Metadata } from 'next';
import type { MockProduct } from '@/lib/store/mock-data';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Check, CircleAlert, LockKeyhole, Sparkles } from 'lucide-react';
import { DeliveryItemViewer } from '@/components/store/delivery-item-viewer';
import { ProductCard } from '@/components/store/product-card';
import { ShareProductButton } from '@/components/store/share-product-button';
import { StoreEventTracker } from '@/components/store/store-event-tracker';
import { ProductVisual } from '@/components/store/product-visual';
import { StoreHeader } from '@/components/store/store-header';
import { getPublishedProductComponents, getPublishedStoreProduct, getPublishedStoreProducts, getPublicAssetUrl, getPublicDeliveryPreviews, getPublicProductFeatures, storeProductToMockProduct } from '@/lib/store/commerce';
import { formatINR } from '@/lib/store/mock-data';
import { PurchasesComingSoonState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { isTestPaymentEnabled } from '@/lib/store/test-payment';
import { RAZORPAY_TEST_PRODUCT_SLUG } from '@/lib/store/razorpay';
import { absoluteSiteUrl, publicPageMetadata } from '@/lib/public-metadata';
import { getPublicSiteSettings } from '@/lib/public-settings';

interface Params {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return { title: 'Digital Store unavailable', robots: { index: false, follow: false } };
  let product;
  try {
    product = await getPublishedStoreProduct(slug);
  } catch {
    return { title: 'Product unavailable', robots: { index: false, follow: false } };
  }
  if (!product) return { title: 'Product not found', robots: { index: false, follow: false } };

  const description = product.seo_description ?? product.description ?? product.short_description ?? 'Published NexZen Studio digital product.';
  const coverUrl = getPublicAssetUrl(product.cover_path);
  const baseMetadata = publicPageMetadata({ title: product.title, description, path: `/p/${product.slug}` });
  return {
    ...baseMetadata,
    openGraph: {
      ...baseMetadata.openGraph,
      type: 'website',
      images: coverUrl ? [{ url: coverUrl, alt: `${product.title} cover` }] : [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: `${product.title} digital product` }],
    },
  };
}

export const dynamic = 'force-dynamic';

function productJsonLd(product: MockProduct, purchasesEnabled: boolean) {
  const url = absoluteSiteUrl(`/p/${product.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    ...(product.coverUrl ? { image: [product.coverUrl] } : {}),
    category: product.category,
    brand: { '@type': 'Brand', name: 'NexZen Studio' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price: (product.pricePaise / 100).toFixed(2),
      availability: purchasesEnabled ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: 'NexZen Studio', url: absoluteSiteUrl('/') },
    },
  };
}

function breadcrumbJsonLd(product: MockProduct) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteSiteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Store', item: absoluteSiteUrl('/store') },
      { '@type': 'ListItem', position: 3, name: product.title, item: absoluteSiteUrl(`/p/${product.slug}`) },
    ],
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;

  let product;
  try {
    product = await getPublishedStoreProduct(slug);
  } catch {
    notFound();
  }
  if (!product) notFound();

  const purchasesEnabled = isStoreEnabled();
  const previewItems = await getPublicDeliveryPreviews(product.id).catch(() => []);
  const features = await getPublicProductFeatures(product.id).catch(() => []);
  const bundleComponents = await getPublishedProductComponents(product.id).catch(() => []);
  const displayProduct: MockProduct = storeProductToMockProduct(product, previewItems.map((item) => item.title), getPublicAssetUrl(product.cover_path), features, bundleComponents);
  const testModeEligible = !purchasesEnabled && slug === RAZORPAY_TEST_PRODUCT_SLUG && displayProduct.pricePaise === 6000 && isTestPaymentEnabled();
  const relatedCatalog = (await getPublishedStoreProducts().catch(() => [])).map((item) => storeProductToMockProduct(item, undefined, getPublicAssetUrl(item.cover_path)));
  const related = relatedCatalog.filter((item) => item.id !== displayProduct.id).slice(0, 2);
  const settings = await getPublicSiteSettings();
  const productSchema = productJsonLd(displayProduct, purchasesEnabled);
  const breadcrumbSchema = breadcrumbJsonLd(displayProduct);

  return (
    <section className="relative overflow-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[38rem] bg-[radial-gradient(ellipse_60%_55%_at_70%_0%,rgba(155,109,255,0.13),transparent_72%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <StoreEventTracker eventType="product_view" productSlug={displayProduct.slug} />
        <StoreHeader compact purchasesEnabled={purchasesEnabled} testCheckoutEnabled={testModeEligible} />

        <nav aria-label="Breadcrumb" className="mt-7 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link href="/" className="transition hover:text-white">Home</Link><span>/</span><Link href="/store" className="transition hover:text-white">Store</Link><span>/</span><span className="text-slate-300">{displayProduct.title}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-start">
          <ProductVisual product={displayProduct} />

          <div className="rounded-[2rem] border border-white/10 bg-space-900/75 p-6 shadow-glass-lg backdrop-blur-xl sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-purple/25 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-neon-purple"><Sparkles size={12} /> {displayProduct.eyebrow}</span>
              {displayProduct.badge && <span className="rounded-full border border-neon-cyan/25 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neon-cyan">{displayProduct.badge}</span>}
            </div>
            <h1 className="mt-5 font-display text-4xl font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl">{displayProduct.title}</h1>
            <p className="mt-5 text-base leading-relaxed text-slate-400">{displayProduct.description}</p>

            <div className="mt-7 flex flex-wrap items-end justify-between gap-5 border-y border-white/10 py-5">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Recorded price</p><div className="mt-1 flex items-baseline gap-2"><span className="font-display text-3xl font-black text-white">{formatINR(displayProduct.pricePaise)}</span>{displayProduct.compareAtPaise && <span className="text-sm text-slate-600 line-through">{formatINR(displayProduct.compareAtPaise)}</span>}</div></div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400">{displayProduct.format}</span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {purchasesEnabled ? <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white shadow-neon-md transition hover:shadow-neon-lg"><LockKeyhole size={15} /> Buy securely</Link> : testModeEligible ? <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-5 text-sm font-bold text-amber-100 transition hover:bg-amber-300/15"><LockKeyhole size={15} /> Open Test checkout</Link> : <PurchasesComingSoonState compact />}
              <Link href="#details" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10"><ArrowUpRight size={15} /> Product details</Link>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">{purchasesEnabled ? 'The server revalidates the published price before checkout and verifies payment before granting access.' : testModeEligible ? 'Guest checkout is available in a clearly labeled Razorpay Test flow. Verification only: no customer order, entitlement or download is created.' : 'Catalog-only mode is active. This recorded price is shown for browsing; purchases and downloads are not enabled.'}</p>

            <div className="mt-7 flex flex-wrap gap-2">
              <ShareProductButton title={displayProduct.title} />
              <Link href="/refund-policy" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/10 px-3 text-xs font-medium text-slate-400 transition hover:bg-white/10 hover:text-white">Refund policy</Link>
              <Link href="/contact" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/10 px-3 text-xs font-medium text-slate-400 transition hover:bg-white/10 hover:text-white">Support</Link>
            </div>
          </div>
        </div>

        <div id="details" className="mt-8 grid scroll-mt-28 gap-8 lg:grid-cols-[1fr_0.85fr]">
          <section className="rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Product details</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">What the published record says.</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                ['Category', displayProduct.category],
                ['Format', displayProduct.format],
                ['Price', `${formatINR(displayProduct.pricePaise)} · INR`],
                ['Recorded delivery', displayProduct.deliveryLabel],
                ['Requirements', 'No separate requirements are recorded. Review the description and any third-party platform requirements before use.'],
                ['Support', settings.supportEmail ? settings.supportEmail : 'See the Contact page; a verified mailbox is not configured.'],
              ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-black/10 p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">{label}</p><p className="mt-2 text-sm leading-relaxed text-slate-300">{value}</p></div>)}
            </div>
            <div className="mt-7 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-relaxed text-amber-100/75"><div className="flex items-start gap-3"><CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-200" /><p>{purchasesEnabled ? 'Protected delivery is controlled by verified commerce and entitlement checks.' : 'The current release does not advertise buyer-only delivery. The catalog record has a delivery label, but the full purchase and download path is not enabled.'}</p></div></div>
            <div className="mt-7">
              {displayProduct.includes.length ? <div className="grid gap-3 sm:grid-cols-2">{displayProduct.includes.map((item) => <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-black/10 p-4"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><Check size={14} /></span><p className="text-sm leading-relaxed text-slate-300">{item}</p></div>)}</div> : <p className="rounded-2xl border border-dashed border-white/15 p-5 text-sm leading-relaxed text-slate-500">The catalog does not list included contents separately. Review the product description above before deciding.</p>}
            </div>
            {displayProduct.bundleComponents?.length ? <div className="mt-7 rounded-2xl border border-neon-cyan/20 bg-neon-cyan/5 p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Bundle contents</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{displayProduct.bundleComponents.map((component) => <Link key={component.slug} href={`/p/${component.slug}`} className="rounded-xl border border-white/10 bg-space-950/40 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-neon-cyan/30 hover:text-white">{component.title}</Link>)}</div></div> : null}
            <div className="mt-7 flex flex-wrap gap-2">{displayProduct.tags.map((tag) => <span key={tag} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-500">#{tag}</span>)}</div>
          </section>

          <section id="delivery" className="scroll-mt-28">
            <DeliveryItemViewer product={displayProduct} gated={!purchasesEnabled} publicPreview={previewItems.length > 0} />
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Delivery policy</p><p className="mt-2 text-sm leading-relaxed text-slate-400">The product page shows the delivery items visible in the catalog record. Read the <Link href="/delivery-policy" className="text-neon-cyan underline underline-offset-4">Digital Delivery Policy</Link> for the protected-access rules.</p></div>
          </section>
        </div>

        <section id="checkout" className="scroll-mt-28 py-16 sm:py-20">
          {purchasesEnabled ? <div className="relative overflow-hidden rounded-[2rem] border border-neon-purple/25 bg-neon-purple/10 p-6 sm:p-10"><div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-neon-purple/25 blur-[80px]" /><div className="relative grid gap-8 lg:grid-cols-[1fr_0.7fr] lg:items-center"><div><span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-neon-purple"><LockKeyhole size={12} /> Verified checkout</span><h2 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">Private access, after verified payment.</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">Razorpay handles the payment form. The server verifies the signature, amount, currency and captured status before library access is created.</p></div><Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-space-950 transition hover:bg-neon-cyan">Continue to checkout <ArrowUpRight size={15} /></Link></div></div> : testModeEligible ? <div className="rounded-[2rem] border border-amber-300/25 bg-amber-300/5 p-6 sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">Razorpay Test Mode</p><h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">Verify the ₹60 payment flow, without delivery.</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-amber-100/70">This authorized Test flow is guest-accessible and verifies a Razorpay payment only. It does not create a customer order, entitlement, library access or download.</p><Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target mt-6 inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-5 text-sm font-bold text-amber-100 transition hover:bg-amber-300/15"><LockKeyhole size={15} /> Open Test checkout</Link></div> : <PurchasesComingSoonState />}
        </section>

        {related.length > 0 && <section className="border-t border-white/10 pt-12"><div className="flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-magenta">More published products</p><h2 className="mt-2 font-display text-2xl font-bold text-white">Continue browsing</h2></div><Link href="/store" className="hidden items-center gap-2 text-sm font-semibold text-neon-cyan sm:flex">All products <ArrowUpRight size={15} /></Link></div><div className="mt-6 grid gap-5 md:grid-cols-2">{related.map((item) => <ProductCard key={item.id} product={item} />)}</div></section>}
      </div>
    </section>
  );
}
