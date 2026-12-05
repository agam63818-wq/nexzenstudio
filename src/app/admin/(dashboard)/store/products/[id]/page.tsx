import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Package, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { getMockProduct } from '@/lib/store/mock-data';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { StoreAdminUnavailable } from '@/components/admin/store/store-unavailable';
import { StoreProductForm, type AdminProductFormValue } from '@/components/admin/store/product-form';
import { ProductEditorPreview } from '@/components/admin/store/product-editor-preview';
import { StoreActionNotice } from '@/components/admin/store/store-action-notice';
import { StoreAssetUpload } from '@/components/admin/store/asset-upload';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogAdminEnabled } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
interface Params { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: 'Edit Store Product', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getLiveProduct(id: string): Promise<AdminProductFormValue | null> {
  try {
    const { adminClient } = await requireCatalogAdmin();
    const { data: product, error } = await adminClient.from('store_products').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!product) return null;
    const [{ data: delivery, error: deliveryError }, { data: components, error: componentError }, { data: features, error: featureError }] = await Promise.all([
      adminClient.from('store_product_delivery_items').select('id,item_type,access_mode,title,description,object_path,external_url,text_content,mime_type,size_bytes').eq('product_id', product.id).order('sort_order'),
      adminClient.from('store_product_components').select('component_product_id,sort_order').eq('bundle_product_id', product.id).order('sort_order'),
      adminClient.from('store_product_features').select('label').eq('product_id', product.id).order('sort_order'),
    ]);
    if (deliveryError) throw deliveryError;
    if (componentError) throw componentError;
    if (featureError) throw featureError;
    const componentIds = (components ?? []).map((component) => component.component_product_id);
    const { data: componentProducts, error: componentProductsError } = componentIds.length ? await adminClient.from('store_products').select('slug,id').in('id', componentIds) : { data: [], error: null };
    if (componentProductsError) throw componentProductsError;
    const slugById = new Map((componentProducts ?? []).map((component) => [component.id, component.slug]));

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      eyebrow: product.eyebrow,
      short_description: product.short_description,
      description: product.description,
      category: product.category,
      format_label: product.format_label,
      delivery_label: product.delivery_label,
      price_paise: Number(product.price_paise),
      compare_at_paise: product.compare_at_paise === null ? null : Number(product.compare_at_paise),
      currency: product.currency,
      accent: product.accent,
      product_kind: product.product_kind,
      badge: product.badge,
      featured: product.featured,
      tags: product.tags ?? [],
      features: (features ?? []).map((feature) => feature.label),
      cover_path: product.cover_path,
      social_image_path: product.social_image_path,
      seo_title: product.seo_title,
      seo_description: product.seo_description,
      status: product.status,
      delivery_items: delivery ?? [],
      component_slugs: (components ?? []).flatMap((component) => { const slug = slugById.get(component.component_product_id); return slug ? [slug] : []; }),
    };
  } catch (error) {
    console.warn('Live store product unavailable:', error);
    return null;
  }
}

export default async function EditStoreProductPage({ params, searchParams }: Params & { searchParams: Promise<{ saved?: string }> }) {
  if (!isStoreCatalogAdminEnabled()) return <StoreDisabledState />;
  const { id } = await params;
  const { saved } = await searchParams;
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  const liveProduct = await getLiveProduct(id);
  const mock = allowPreviewFallback ? getMockProduct(id) : null;
  if (!liveProduct && !mock && !allowPreviewFallback) return <StoreAdminUnavailable subject="Product record" />;
  if (!liveProduct && !mock) notFound();
  let componentOptions: Array<{ slug: string; title: string; status: string }> = [];
  if (liveProduct) {
    try {
      const { adminClient } = await requireCatalogAdmin();
      const { data } = await adminClient.from('store_products').select('slug,title,status').eq('status', 'published').order('title');
      componentOptions = data ?? [];
    } catch {
      componentOptions = [];
    }
  }

  return (
    <section className="pb-16">
      <Link href="/admin/store/products" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to products</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Product manager</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Edit product</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Save a real catalog record, configure delivery items and keep publish/archive actions separate.</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${liveProduct ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}><Sparkles size={12} /> {liveProduct ? 'Live record' : 'Preview fallback'}</span></div>
      <StoreActionNotice status={saved === '1' ? 'saved' : undefined} />
      {liveProduct ? <StoreProductForm product={liveProduct} componentOptions={componentOptions} /> : mock ? <ProductEditorPreview product={mock} /> : null}
      {liveProduct?.id && <StoreAssetUpload allowPrivateDelivery={isStoreCatalogAdminEnabled() && !isTestCheckoutConfigured()} productId={liveProduct.id} deliveryItems={liveProduct.delivery_items.flatMap((item) => typeof item.id === 'string' && typeof item.title === 'string' && item.item_type === 'file' && item.access_mode === 'buyer_only' ? [{ id: item.id, title: item.title }] : [])} />}
      {isTestCheckoutConfigured() && <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-xs leading-relaxed text-amber-100/70">Test Mode private delivery is isolated from this Production catalog editor. Use the authenticated Test admin upload-intent and complete routes documented in the Test Mode runbook; the Production asset form will not link Test delivery objects.</p>}
    </section>
  );
}
