import type { Metadata } from 'next';
import type { MockProduct } from '@/lib/store/mock-data';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, Sparkles } from 'lucide-react';
import { DeliveryItemViewer } from '@/components/store/delivery-item-viewer';
import { ProductPreviewGallery } from '@/components/store/product-preview-gallery';
import { ProductCard } from '@/components/store/product-card';
import { ShareProductButton } from '@/components/store/share-product-button';
import { StoreEventTracker } from '@/components/store/store-event-tracker';
import { ProductVisual } from '@/components/store/product-visual';
import { StoreHeader } from '@/components/store/store-header';
import { getPublishedProductComponents, getPublishedStoreProduct, getPublishedStoreProducts, getPublicAssetUrl, getPublicDeliveryPreviews, getPublicProductFeatures, getPublicProductPreviewImages, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { MOCK_PRODUCTS, formatINR, getMockProduct } from '@/lib/store/mock-data';
import { PurchasesComingSoonState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { isTestPaymentEnabled } from '@/lib/store/test-payment';
import { RAZORPAY_TEST_PRODUCT_SLUG } from '@/lib/store/razorpay';
import { absoluteSiteUrl } from '@/lib/public-metadata';
import { filterProductsWithValidDelivery, isProductDeliverable } from '@/lib/store/public-catalog';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

interface Params {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return { title: 'Digital Store unavailable', robots: { index: false, follow: false } };
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let liveProduct;
  try {
    liveProduct = await getPublishedStoreProduct(slug);
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    liveProduct = undefined;
  }
  const product = liveProduct === undefined && allowPreviewFallback ? getMockProduct(slug) : liveProduct;
  if (!product) return { title: 'Product not found', robots: { index: false, follow: false } };
  // A published product without a valid delivery configuration is not offered.
  if (liveProduct && !(await isProductDeliverable(liveProduct).catch(() => false))) {
    return { title: 'Product not found', robots: { index: false, follow: false } };
  }

  const description = 'shortDescription' in product ? product.shortDescription : product.short_description ?? undefined;
  const coverUrl = 'cover_path' in product ? getPublicAssetUrl(product.cover_path) : undefined;
  const socialImage = coverUrl ?? absoluteSiteUrl('/opengraph-image');
  return {
    title: product.title,
    description,
    alternates: { canonical: `/p/${product.slug}` },
    openGraph: {
      title: `${product.title} | NexZen Studio`,
      description,
      url: absoluteSiteUrl(`/p/${product.slug}`),
      type: 'website',
      images: [{ url: socialImage, alt: product.title }],
    },
    twitter: { card: 'summary_large_image', title: `${product.title} | NexZen Studio`, description, images: [socialImage] },
  };
}

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;
  const purchasesEnabled = isStoreEnabled();
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let liveProduct;
  try {
    liveProduct = await getPublishedStoreProduct(slug);
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    liveProduct = undefined;
  }
  const product = liveProduct === undefined && allowPreviewFallback ? getMockProduct(slug) : liveProduct;
  if (!product) notFound();
  if (liveProduct && !(await isProductDeliverable(liveProduct).catch(() => false))) notFound();

  const isLiveProduct = 'short_description' in product;
  const previewItems = isLiveProduct ? await getPublicDeliveryPreviews(product.id).catch(() => []) : [];
  const previewImages = isLiveProduct ? await getPublicProductPreviewImages(product.id).catch(() => []) : [];
  const features = isLiveProduct ? await getPublicProductFeatures(product.id).catch(() => []) : [];
  const bundleComponents = isLiveProduct ? await getPublishedProductComponents(product.id).catch(() => []) : [];
  const displayProduct: MockProduct = isLiveProduct ? storeProductToMockProduct(product, previewItems.map((item) => item.title), getPublicAssetUrl(product.cover_path), features, bundleComponents, previewImages) : product;
  const testModeEligible = !purchasesEnabled && isLiveProduct && slug === RAZORPAY_TEST_PRODUCT_SLUG && displayProduct.pricePaise === 6000 && isTestPaymentEnabled();
  const relatedCatalog = isLiveProduct
    ? (await filterProductsWithValidDelivery(await getPublishedStoreProducts()).catch(() => [])).map((item) => storeProductToMockProduct(item, undefined, getPublicAssetUrl(item.cover_path)))
    : MOCK_PRODUCTS;
  const related = relatedCatalog.filter((item) => item.id !== displayProduct.id).slice(0, 2);

  const productUrl = absoluteSiteUrl(`/p/${displayProduct.slug}`);
  const structuredData: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteSiteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Store', item: absoluteSiteUrl('/store') },
          { '@type': 'ListItem', position: 3, name: displayProduct.title, item: productUrl },
        ],
      },
      // Product + Offer only for real catalog products, with the real INR price.
      // No ratings or reviews are ever emitted.
      ...(isLiveProduct ? [{
        '@type': 'Product',
        name: displayProduct.title,
        description: displayProduct.shortDescription,
        url: productUrl,
        sku: displayProduct.slug,
        ...(displayProduct.coverUrl ? { image: [displayProduct.coverUrl] } : {}),
        brand: { '@type': 'Brand', name: 'NexZen Studio' },
        offers: {
          '@type': 'Offer',
          url: productUrl,
          price: (displayProduct.pricePaise / 100).toFixed(2),
          priceCurrency: 'INR',
          ...(purchasesEnabled ? { availability: 'https://schema.org/InStock' } : {}),
        },
      }] : []),
    ],
  };

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[38rem] bg-[radial-gradient(ellipse_60%_55%_at_70%_0%,rgba(155,109,255,0.13),transparent_72%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        {isLiveProduct && !testModeEligible && <StoreEventTracker eventType="product_view" productSlug={displayProduct.slug} />}
        <StoreHeader compact purchasesEnabled={purchasesEnabled} testCheckoutEnabled={testModeEligible} />

        <nav aria-label="Breadcrumb" className="mt-7 text-xs text-slate-300">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="transition hover:text-white">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/store" className="transition hover:text-white">Store</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-white">{displayProduct.title}</li>
          </ol>
        </nav>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-start">
          <ProductVisual product={displayProduct} />

          <div className="rounded-[2rem] border border-white/10 bg-space-900/75 p-6 shadow-glass-lg backdrop-blur-xl sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-purple/25 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-neon-purple"><Sparkles size={12} /> {displayProduct.eyebrow}</span>
              {displayProduct.badge && <span className="rounded-full border border-neon-cyan/25 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neon-cyan">{displayProduct.badge}</span>}
            </div>
            <h1 className="mt-5 font-display text-4xl font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl">{displayProduct.title}</h1>
            <p className="mt-5 text-base leading-relaxed text-slate-200">{displayProduct.description}</p>

            <div className="mt-7 flex flex-wrap items-end justify-between gap-5 border-y border-white/10 py-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">One-time access</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-black text-white">{formatINR(displayProduct.pricePaise)}</span>
                  {displayProduct.compareAtPaise && <span className="text-sm text-slate-400 line-through">{formatINR(displayProduct.compareAtPaise)}</span>}
                </div>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400">{displayProduct.format}</span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {purchasesEnabled ? <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target inline-flex items-center justify-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white shadow-neon-md transition hover:shadow-neon-lg"><LockKeyhole size={15} /> Buy securely</Link> : testModeEligible ? <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-5 text-sm font-bold text-amber-100 transition hover:bg-amber-300/15"><LockKeyhole size={15} /> Open Test checkout</Link> : <PurchasesComingSoonState compact />}
              <Link href="#delivery" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10"><ArrowUpRight size={15} /> See delivery</Link>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">{purchasesEnabled ? 'Prices are read and revalidated on the server before a Razorpay order is created. Access is granted only after payment verification.' : testModeEligible ? 'Guest checkout is available in a clearly labeled Razorpay Test flow. Verification only: no customer order, entitlement or download is created.' : 'Catalog-only mode is active. Prices and delivery details are shown for browsing; purchases and downloads are not enabled.'}</p>

            <div className="mt-7 flex flex-wrap gap-2">
              <ShareProductButton title={displayProduct.title} />
              {purchasesEnabled ? <Link href="/my-purchases" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/10 px-3 text-xs font-medium text-slate-400 transition hover:bg-white/10 hover:text-white"><LockKeyhole size={13} /> My library</Link> : <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/5 px-3 text-xs font-medium text-amber-100/80"><LockKeyhole size={13} /> {testModeEligible ? 'Test verification only' : 'Purchases coming soon'}</span>}
            </div>
          </div>
        </div>

        <ProductPreviewGallery images={displayProduct.previewImages} />

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.85fr]">
          <section className="rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">What&apos;s included</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Everything you receive with this product.</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {displayProduct.includes.map((item) => (
                <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-black/10 p-4">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><Check size={14} /></span>
                  <p className="text-sm leading-relaxed text-slate-300">{item}</p>
                </div>
              ))}
            </div>
            {displayProduct.bundleComponents?.length ? <div className="mt-7 rounded-2xl border border-neon-cyan/20 bg-neon-cyan/5 p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Bundle contents</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{displayProduct.bundleComponents.map((component) => <Link key={component.slug} href={`/p/${component.slug}`} className="rounded-xl border border-white/10 bg-space-950/40 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-neon-cyan/30 hover:text-white">{component.title}</Link>)}</div><p className="mt-3 text-[10px] leading-relaxed text-slate-400">Each component is granted independently from the immutable bundle snapshot after verified payment.</p></div> : null}
            <div className="mt-7 flex flex-wrap gap-2">
              {displayProduct.tags.map((tag) => <span key={tag} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300">#{tag}</span>)}
            </div>
          </section>

          <section id="delivery" className="scroll-mt-28">
            <DeliveryItemViewer product={displayProduct} gated={!isLiveProduct || previewItems.length === 0} publicPreview={isLiveProduct && previewItems.length > 0} />
          </section>
        </div>

        <section aria-labelledby="product-details" className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
          <h2 id="product-details" className="font-display text-2xl font-bold text-white sm:text-3xl">Product details</h2>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-slate-300">File format</dt><dd className="mt-1 text-sm text-white">{displayProduct.format}</dd></div>
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-slate-300">Delivery method</dt><dd className="mt-1 text-sm text-white">{displayProduct.deliveryLabel}. Files open from <Link href="/my-purchases" className="underline underline-offset-4 hover:text-neon-cyan">My Library</Link> after payment is verified. See the <Link href="/delivery-policy" className="underline underline-offset-4 hover:text-neon-cyan">Delivery Policy</Link>.</dd></div>
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-slate-300">Requirements</dt><dd className="mt-1 text-sm text-white">A device and app that can open the file format listed above. Any product-specific requirements are described in the product description.</dd></div>
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-slate-300">Refunds &amp; support</dt><dd className="mt-1 text-sm text-white">Read the <Link href="/refund-policy" className="underline underline-offset-4 hover:text-neon-cyan">Refund Policy</Link> before buying. Questions? Email <a href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`} className="underline underline-offset-4 hover:text-neon-cyan">{OFFICIAL_SUPPORT_EMAIL}</a> or use the <Link href="/contact" className="underline underline-offset-4 hover:text-neon-cyan">Contact page</Link>.</dd></div>
          </dl>
        </section>

        <section id="checkout" className="scroll-mt-28 py-16 sm:py-20">
          {purchasesEnabled ? <div className="relative overflow-hidden rounded-[2rem] border border-neon-purple/25 bg-neon-purple/10 p-6 sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-neon-purple/25 blur-[80px]" />
            <div className="relative grid gap-8 lg:grid-cols-[1fr_0.7fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-neon-purple"><LockKeyhole size={12} /> Verified checkout</span>
                <h2 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">Private access, after verified payment.</h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">Razorpay handles the payment form. The server verifies the signature, amount, currency and captured status before your library access is created.</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-space-950/60 p-5">
                <div className="flex items-center justify-between text-xs text-slate-300"><span>Order status</span><span className="text-emerald-200">Server verified</span></div>
                <div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm font-medium text-white">{displayProduct.title}</span><span className="font-display font-bold text-white">{formatINR(displayProduct.pricePaise)}</span></div>
                <div className="mt-4 border-t border-white/10 pt-4"><div className="flex items-center justify-between text-xs text-slate-300"><span>Download links</span><span className="text-slate-300">Short-lived</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full w-full rounded-full bg-neon-gradient" /></div></div>
                <Link href="/store" className="tap-target mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 text-sm font-semibold text-slate-200 transition hover:bg-white/10"><ArrowLeft size={15} /> Back to store</Link>
              </div>
            </div>
          </div> : testModeEligible ? <div className="rounded-[2rem] border border-amber-300/25 bg-amber-300/5 p-6 sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">Razorpay Test Mode</p><h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">Verify the ₹60 payment flow, without delivery.</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-amber-100/70">This authorized-user test creates and verifies a Razorpay Test payment only. It does not create a customer order, entitlement, library access or download.</p><Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="tap-target mt-6 inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-5 text-sm font-bold text-amber-100 transition hover:bg-amber-300/15"><LockKeyhole size={15} /> Open Test checkout</Link></div> : <PurchasesComingSoonState />}
        </section>

        <section className="border-t border-white/10 pt-12">
          <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-magenta">Keep browsing</p><h2 className="mt-2 font-display text-2xl font-bold text-white">More digital resources</h2></div><Link href="/store" className="hidden items-center gap-2 text-sm font-semibold text-neon-cyan sm:flex">All products <ArrowUpRight size={15} /></Link></div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">{related.map((item) => <ProductCard key={item.id} product={item} />)}</div>
        </section>
      </div>
    </section>
  );
}
