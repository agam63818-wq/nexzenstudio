import type { Metadata } from 'next';
import type { MockProduct } from '@/lib/store/mock-data';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, Sparkles } from 'lucide-react';
import { DeliveryItemViewer } from '@/components/store/delivery-item-viewer';
import { ProductPreviewGallery } from '@/components/store/product-preview-gallery';
import { ProductGallery } from '@/components/store/product-gallery';
import { StickyBuyBar } from '@/components/store/sticky-buy-bar';
import { ProductCard } from '@/components/store/product-card';
import { ShareProductButton } from '@/components/store/share-product-button';
import { StoreEventTracker } from '@/components/store/store-event-tracker';
import { Container } from '@/components/ui/container';
import { Badge } from '@/components/ui/badge';
import { Reveal } from '@/components/ui/reveal';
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
    <>
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_60%_60%_at_70%_0%,rgba(139,92,246,0.16),transparent_70%)]" />
        <Container className="relative pb-16 pt-6 sm:pt-8">
          {isLiveProduct && !testModeEligible && <StoreEventTracker eventType="product_view" productSlug={displayProduct.slug} />}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />

          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
              <li><Link href="/" className="hover:text-fg">Home</Link></li>
              <li aria-hidden="true" className="text-muted/40">/</li>
              <li><Link href="/store" className="hover:text-fg">Store</Link></li>
              <li aria-hidden="true" className="text-muted/40">/</li>
              <li aria-current="page" className="max-w-[16rem] truncate text-fg/80">{displayProduct.title}</li>
            </ol>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
            {/* Gallery */}
            <div className="lg:sticky lg:top-24 lg:self-start">
              <ProductGallery product={displayProduct} images={displayProduct.previewImages} />
            </div>

            {/* Buy panel */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet" mono><Sparkles size={11} className="mr-1" /> {displayProduct.eyebrow}</Badge>
                {displayProduct.badge && <Badge tone="cyan" mono>{displayProduct.badge}</Badge>}
              </div>

              <h1 className="mt-4 font-display text-[2rem] font-semibold leading-[1.03] tracking-[-0.04em] text-fg sm:text-[2.75rem]">
                {displayProduct.title}
              </h1>
              <p className="mt-4 text-[14.5px] leading-relaxed text-muted sm:text-[15.5px]">{displayProduct.description}</p>

              <div id="buy-anchor" className="mt-6 rounded-card border border-line bg-surface/70 p-5 sm:p-6">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted/70">One-time access</p>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="font-mono text-[1.75rem] font-medium tabular text-fg">{formatINR(displayProduct.pricePaise)}</span>
                      {displayProduct.compareAtPaise && <span className="font-mono text-sm text-muted/60 line-through">{formatINR(displayProduct.compareAtPaise)}</span>}
                    </div>
                  </div>
                  <Badge tone="neutral" mono>{displayProduct.format}</Badge>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  {purchasesEnabled ? (
                    <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand text-[14.5px] font-semibold text-white shadow-[0_14px_40px_-18px_rgba(139,92,246,0.95)] transition hover:brightness-110">
                      <LockKeyhole size={15} aria-hidden="true" /> Buy securely
                    </Link>
                  ) : testModeEligible ? (
                    <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 text-[14px] font-semibold text-amber-100 transition hover:bg-amber-300/15">
                      <LockKeyhole size={15} aria-hidden="true" /> Open Test checkout
                    </Link>
                  ) : (
                    <PurchasesComingSoonState compact />
                  )}

                  <Link href="#included" className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full border border-line text-[13.5px] font-semibold text-fg transition hover:bg-white/[0.06]">
                    See what&apos;s included <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <p className="mt-4 text-[11.5px] leading-relaxed text-muted/80">
                  {purchasesEnabled
                    ? 'The price is revalidated on the server before a Razorpay order is created. Access is granted only after payment verification.'
                    : testModeEligible
                      ? 'Guest checkout runs in a clearly labelled Razorpay Test flow. Verification only: no customer order, entitlement or download is created.'
                      : 'Catalog mode is active. Prices and delivery details are shown for browsing; purchases and downloads are not enabled.'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <ShareProductButton title={displayProduct.title} />
                  {purchasesEnabled ? (
                    <Link href="/my-purchases" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3.5 text-[12px] font-medium text-muted transition hover:bg-white/[0.06] hover:text-fg">
                      <LockKeyhole size={12} aria-hidden="true" /> My library
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/5 px-3.5 text-[12px] font-medium text-amber-100/80">
                      <LockKeyhole size={12} aria-hidden="true" /> {testModeEligible ? 'Test verification only' : 'Purchases coming soon'}
                    </span>
                  )}
                </div>
              </div>

              {/* Delivery map sits with the buy panel on desktop */}
              <div id="delivery" className="mt-4 scroll-mt-24">
                <DeliveryItemViewer product={displayProduct} gated={!isLiveProduct || previewItems.length === 0} publicPreview={isLiveProduct && previewItems.length > 0} />
              </div>
            </div>
          </div>

          {/* Included */}
          <Reveal>
            <section id="included" className="mt-12 scroll-mt-24 rounded-card border border-line bg-surface/50 p-5 sm:p-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">What&apos;s included</p>
              <h2 className="mt-2.5 font-display text-[1.5rem] font-semibold leading-tight text-fg sm:text-3xl">Everything you receive.</h2>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {displayProduct.includes.map((item) => (
                  <li key={item} className="flex gap-3 rounded-2xl border border-line bg-ink/40 p-3.5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300" aria-hidden="true"><Check size={12} /></span>
                    <p className="text-[13px] leading-relaxed text-muted">{item}</p>
                  </li>
                ))}
              </ul>

              {displayProduct.bundleComponents?.length ? (
                <div className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.05] p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-300">Bundle contents</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {displayProduct.bundleComponents.map((component) => (
                      <Link key={component.slug} href={`/p/${component.slug}`} className="rounded-xl border border-line bg-ink/50 px-3 py-2 text-[12.5px] font-medium text-fg/90 transition hover:border-cyan-400/30 hover:text-fg">
                        {component.title}
                      </Link>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-muted/80">Each component is granted independently from the immutable bundle snapshot after verified payment.</p>
                </div>
              ) : null}

              {displayProduct.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {displayProduct.tags.map((tag) => <Badge key={tag} tone="neutral" mono>#{tag}</Badge>)}
                </div>
              )}
            </section>
          </Reveal>

          <ProductPreviewGallery images={displayProduct.previewImages} className="mt-5" />

          {/* Details */}
          <Reveal>
            <section aria-labelledby="product-details" className="mt-5 rounded-card border border-line bg-surface/50 p-5 sm:p-8">
              <h2 id="product-details" className="font-display text-[1.5rem] font-semibold text-fg sm:text-2xl">Product details</h2>
              <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {[
                  { t: 'File format', d: displayProduct.format },
                  { t: 'Delivery method', d: `${displayProduct.deliveryLabel}. Files open from My Library after payment is verified. See the Delivery Policy.` },
                  { t: 'Requirements', d: 'Any device or app that opens the format above. Product-specific requirements are described in the description.' },
                  { t: 'Refunds & support', d: 'Read the Refund Policy before buying. Questions go to support by email or the Contact page.' },
                ].map(({ t, d }) => (
                  <div key={t} className="rounded-2xl border border-line bg-ink/40 p-4">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">{t}</dt>
                    <dd className="mt-1.5 text-[13px] leading-relaxed text-fg/85">{d}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-[12px] text-muted">
                Policy pages: <Link href="/delivery-policy" className="underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Delivery</Link>,{' '}
                <Link href="/refund-policy" className="underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Refunds</Link>,{' '}
                <Link href="/terms" className="underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">Terms</Link>. Support:{' '}
                <a href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`} className="underline decoration-white/20 underline-offset-4 hover:decoration-cyan-300">{OFFICIAL_SUPPORT_EMAIL}</a>
              </p>
            </section>
          </Reveal>

          {/* Verified checkout explainer */}
          <section id="checkout" className="scroll-mt-24 py-12 sm:py-16">
            {purchasesEnabled ? (
              <div className="relative overflow-hidden rounded-[26px] border border-violet-400/20 bg-violet-500/[0.07] p-6 sm:p-10">
                <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-violet-600/25 blur-[80px]" />
                <div className="relative grid gap-8 lg:grid-cols-[1fr_0.75fr] lg:items-center">
                  <div>
                    <Badge tone="violet" mono><LockKeyhole size={11} className="mr-1" /> Verified checkout</Badge>
                    <h2 className="mt-4 font-display text-[1.6rem] font-semibold leading-tight text-fg sm:text-4xl">Private access, after verified payment.</h2>
                    <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-muted">
                      Razorpay handles the payment form. The server verifies signature, amount, currency and captured status before your library access is created.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-ink/60 p-5">
                    <div className="flex items-center justify-between text-[11.5px] text-muted"><span>Order status</span><span className="text-emerald-300">Server verified</span></div>
                    <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3.5">
                      <span className="text-[13px] font-medium text-fg">{displayProduct.title}</span>
                      <span className="font-mono text-[13px] text-fg">{formatINR(displayProduct.pricePaise)}</span>
                    </div>
                    <div className="mt-3.5 border-t border-line pt-3.5">
                      <div className="flex items-center justify-between text-[11.5px] text-muted"><span>Download links</span><span>Short-lived</span></div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-full rounded-full bg-brand" /></div>
                    </div>
                    <Link href="/store" className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-line text-[12.5px] font-semibold text-fg transition hover:bg-white/[0.06]">
                      <ArrowLeft size={14} aria-hidden="true" /> Back to store
                    </Link>
                  </div>
                </div>
              </div>
            ) : testModeEligible ? (
              <div className="rounded-[26px] border border-amber-300/25 bg-amber-300/[0.06] p-6 sm:p-10">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-200">Razorpay Test mode</p>
                <h2 className="mt-3 font-display text-[1.6rem] font-semibold text-fg sm:text-4xl">Verify the ₹60 payment flow — without delivery.</h2>
                <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-amber-100/70">
                  This authorised-user test creates and verifies a Razorpay Test payment only. It does not create a customer order, entitlement, library access or download.
                </p>
                <Link href={`/checkout?product=${encodeURIComponent(displayProduct.slug)}`} className="mt-6 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-5 text-[13.5px] font-semibold text-amber-100 transition hover:bg-amber-300/15">
                  <LockKeyhole size={14} aria-hidden="true" /> Open Test checkout
                </Link>
              </div>
            ) : (
              <PurchasesComingSoonState />
            )}
          </section>

          {/* Related */}
          {related.length > 0 && (
            <section className="border-t border-line pt-10">
              <div className="flex items-end justify-between gap-4">
                <h2 className="font-display text-[1.35rem] font-semibold text-fg sm:text-2xl">Keep browsing</h2>
                <Link href="/store" className="hidden items-center gap-1 text-[12.5px] font-semibold text-muted transition hover:text-fg sm:flex">
                  All products <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {related.map((item) => <ProductCard key={item.id} product={item} />)}
              </div>
            </section>
          )}
        </Container>
      </div>

      <StickyBuyBar slug={displayProduct.slug} title={displayProduct.title} pricePaise={displayProduct.pricePaise} enabled={purchasesEnabled} />
    </>
  );
}
