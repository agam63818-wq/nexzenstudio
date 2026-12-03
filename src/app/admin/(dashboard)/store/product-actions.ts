'use server';

import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireStoreAdmin, revalidateStore, formBoolean, formInteger, formString, parseCsv, slugifyStore, assertStoreSlug, errorMessage } from '@/lib/store/admin';

export type StoreActionResult = { ok: boolean; message: string };

type DeliveryItemInput = {
  item_type: 'file' | 'text' | 'link' | 'embed';
  access_mode: 'public_preview' | 'buyer_only' | 'admin_only';
  title: string;
  description?: string | null;
  object_path?: string | null;
  external_url?: string | null;
  text_content?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
};

function optionalText(formData: FormData, key: string) {
  const value = formString(formData, key);
  return value || null;
}

function parseDeliveryItems(formData: FormData): DeliveryItemInput[] | null {
  const raw = formString(formData, 'delivery_items_json');
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Delivery items must be valid JSON.');
  }
  if (!Array.isArray(parsed) || parsed.length > 50) throw new Error('Delivery items must be an array of at most 50 items.');

  return parsed.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Delivery item ${index + 1} is invalid.`);
    const value = item as Record<string, unknown>;
    const itemType = value.item_type;
    const accessMode = value.access_mode;
    const title = typeof value.title === 'string' ? value.title.trim() : '';
    if (!['file', 'text', 'link', 'embed'].includes(String(itemType))) throw new Error(`Delivery item ${index + 1} has an invalid type.`);
    if (!['public_preview', 'buyer_only', 'admin_only'].includes(String(accessMode))) throw new Error(`Delivery item ${index + 1} has an invalid access mode.`);
    if (!title || title.length > 160) throw new Error(`Delivery item ${index + 1} needs a title.`);

    const objectPath = typeof value.object_path === 'string' ? value.object_path.trim() : '';
    const externalUrl = typeof value.external_url === 'string' ? value.external_url.trim() : '';
    if (objectPath && accessMode !== 'buyer_only') throw new Error('Storage object paths are private buyer-only items.');
    if (objectPath && (!objectPath.startsWith('products/') || objectPath.includes('..') || objectPath.startsWith('/'))) throw new Error('Delivery object paths must stay inside products/.');
    if (externalUrl) {
      try {
        const url = new URL(externalUrl);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      } catch {
        throw new Error(`Delivery item ${index + 1} has an invalid URL.`);
      }
    }

    const sizeValue = Number(value.size_bytes);
    return {
      item_type: itemType as DeliveryItemInput['item_type'],
      access_mode: accessMode as DeliveryItemInput['access_mode'],
      title,
      description: typeof value.description === 'string' ? value.description.trim() || null : null,
      object_path: objectPath || null,
      external_url: externalUrl || null,
      text_content: typeof value.text_content === 'string' ? value.text_content : null,
      mime_type: typeof value.mime_type === 'string' ? value.mime_type.trim() || null : null,
      size_bytes: Number.isFinite(sizeValue) && sizeValue >= 0 ? sizeValue : null,
    };
  });
}

async function productIdFromValue(admin: SupabaseClient, value: string) {
  const { data: byId, error: idError } = await admin.from('store_products').select('id,slug,status').eq('id', value).maybeSingle();
  if (idError && idError.code !== '22P02') throw idError;
  if (byId) return byId;
  const { data: bySlug, error: slugError } = await admin.from('store_products').select('id,slug,status').eq('slug', value).maybeSingle();
  if (slugError) throw slugError;
  return bySlug;
}

export async function saveProduct(formData: FormData): Promise<void> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const id = formString(formData, 'id') || null;
    const title = formString(formData, 'title');
    const slug = slugifyStore(formString(formData, 'slug') || title);
    const pricePaise = formInteger(formData, 'price_paise', -1);
    const compareRaw = formString(formData, 'compare_at_paise');
    const compareAtPaise = compareRaw ? Number(compareRaw) : null;
    const currency = formString(formData, 'currency', 'INR').toUpperCase();
    const productKind = formString(formData, 'product_kind', 'single');
    const accent = formString(formData, 'accent', 'violet');
    const deliveryItems = parseDeliveryItems(formData);
    const featureValues = formString(formData, 'features').split('\n').map((item) => item.trim()).filter(Boolean);
    if (featureValues.length > 24) throw new Error('A product can have at most 24 features.');
    const features = featureValues;
    if (features.some((feature) => feature.length > 240)) throw new Error('Each product feature must be 240 characters or fewer.');
    const coverPath = optionalText(formData, 'cover_path');
    const socialImagePath = optionalText(formData, 'social_image_path');
    for (const publicPath of [coverPath, socialImagePath]) {
      if (publicPath && (!publicPath.startsWith('products/') || publicPath.includes('..') || publicPath.startsWith('/'))) throw new Error('Public asset paths must stay inside products/.');
    }

    if (!title || title.length > 180) throw new Error('A product title is required.');
    assertStoreSlug(slug);
    if (!Number.isInteger(pricePaise) || pricePaise < 0) throw new Error('Price must be an integer number of paise.');
    if (compareAtPaise !== null && (!Number.isInteger(compareAtPaise) || compareAtPaise < pricePaise)) throw new Error('Compare-at price must be at least the product price.');
    if (currency !== 'INR') throw new Error('The current Razorpay checkout supports INR products only.');
    if (!['single', 'bundle'].includes(productKind)) throw new Error('Invalid product kind.');
    if (!['violet', 'cyan', 'pink', 'gold'].includes(accent)) throw new Error('Invalid product accent.');
    const selectedComponentSlugs = formData.getAll('component_slug').flatMap((value) => typeof value === 'string' ? [value.trim()] : []).filter(Boolean);
    const componentSlugs = selectedComponentSlugs.length ? [...new Set(selectedComponentSlugs)].slice(0, 50) : parseCsv(formString(formData, 'component_slugs'));
    let validatedComponents: Array<{ id: string; slug: string }> = [];
    if (productKind === 'bundle') {
      if (!componentSlugs.length) throw new Error('A bundle needs at least one explicitly configured component product.');
      const { data: components, error: componentError } = await admin.from('store_products').select('id,slug').in('slug', componentSlugs).eq('status', 'published');
      if (componentError) throw componentError;
      if (!components || components.length !== componentSlugs.length) throw new Error('Every bundle component must be an existing published product.');
      validatedComponents = components;
    }

    const payload = {
      slug,
      title,
      eyebrow: optionalText(formData, 'eyebrow'),
      short_description: optionalText(formData, 'short_description'),
      description: optionalText(formData, 'description'),
      category: optionalText(formData, 'category'),
      format_label: optionalText(formData, 'format_label'),
      delivery_label: optionalText(formData, 'delivery_label'),
      price_paise: pricePaise,
      currency,
      compare_at_paise: compareAtPaise,
      accent,
      product_kind: productKind,
      badge: optionalText(formData, 'badge'),
      featured: formBoolean(formData, 'featured'),
      tags: parseCsv(formString(formData, 'tags')),
      cover_path: coverPath,
      social_image_path: socialImagePath,
      seo_title: optionalText(formData, 'seo_title'),
      seo_description: optionalText(formData, 'seo_description'),
      updated_by: user.id,
    };

    let productId = id;
    let previousSlug = slug;
    if (id) {
      const existing = await productIdFromValue(admin, id);
      if (!existing) throw new Error('Product not found.');
      productId = existing.id;
      previousSlug = existing.slug;
      if (existing.status === 'published' && previousSlug !== slug) throw new Error('Published product URLs are stable. Archive it and create a new slug instead of breaking an existing link.');
      const { error } = await admin.from('store_products').update(payload).eq('id', productId);
      if (error) throw error;
    } else {
      const { data, error } = await admin.from('store_products').insert({ ...payload, status: 'draft', created_by: user.id }).select('id').single();
      if (error) throw error;
      productId = data.id;
    }

    if (deliveryItems !== null) {
      const { error: deleteError } = await admin.from('store_product_delivery_items').delete().eq('product_id', productId);
      if (deleteError) throw deleteError;
      if (deliveryItems.length) {
        const { error: deliveryError } = await admin.from('store_product_delivery_items').insert(deliveryItems.map((item, index) => ({ ...item, product_id: productId, sort_order: index })));
        if (deliveryError) throw deliveryError;
      }
    }

    const { error: deleteFeatureError } = await admin.from('store_product_features').delete().eq('product_id', productId);
    if (deleteFeatureError) throw deleteFeatureError;
    if (features.length) {
      const { error: featureError } = await admin.from('store_product_features').insert(features.map((label, index) => ({ product_id: productId, sort_order: index, label })));
      if (featureError) throw featureError;
    }

    if (productKind === 'bundle') {
      if (validatedComponents.some((component) => component.id === productId)) throw new Error('A bundle cannot contain itself.');
      const { error: deleteComponentError } = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
      if (deleteComponentError) throw deleteComponentError;
      const { error: insertComponentError } = await admin.from('store_product_components').insert(validatedComponents.map((component, index) => ({ bundle_product_id: productId, component_product_id: component.id, sort_order: index, quantity: 1 })));
      if (insertComponentError) throw insertComponentError;
    } else {
      const { error: clearComponentError } = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
      if (clearComponentError) throw clearComponentError;
    }

    revalidateStore();
    if (previousSlug !== slug) redirect(`/admin/store/products/${productId}?saved=1`);
    redirect(`/admin/store/products/${productId}?saved=1`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/products?error=${encodeURIComponent(errorMessage(error))}`);
  }
}

export async function setProductStatus(id: string, status: 'draft' | 'published' | 'archived'): Promise<void> {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const product = await productIdFromValue(admin, id);
    if (!product) throw new Error('Product not found.');

    if (status === 'published') {
      const { data: detail, error: detailError } = await admin.from('store_products').select('id,title,slug,price_paise,currency,product_kind,description').eq('id', product.id).single();
      if (detailError) throw detailError;
      if (!detail.title || !detail.slug || Number(detail.price_paise) <= 0 || detail.currency !== 'INR' || !detail.description) throw new Error('Add a description, INR price and valid product identity before publishing.');
      const { data: deliveryItems, error: deliveryError } = await admin.from('store_product_delivery_items').select('id,item_type,access_mode,object_path,external_url,text_content').eq('product_id', product.id).order('sort_order');
      if (deliveryError) throw deliveryError;
      const buyerItems = (deliveryItems ?? []).filter((item) => item.access_mode === 'buyer_only');
      if (!buyerItems.length) throw new Error('Add at least one buyer-only delivery item before publishing.');
      for (const item of buyerItems) {
        if (item.item_type === 'file' && !item.object_path) throw new Error('Every buyer-only file needs a private object path before publishing.');
        if ((item.item_type === 'link' || item.item_type === 'embed') && !item.external_url) throw new Error('Every buyer-only link or embed needs a URL before publishing.');
        if (item.item_type === 'text' && !item.text_content?.trim()) throw new Error('Every buyer-only text item needs content before publishing.');
      }
      if (detail.product_kind === 'bundle') {
        const { count: componentCount, error: componentError } = await admin.from('store_product_components').select('component_product_id', { count: 'exact', head: true }).eq('bundle_product_id', product.id);
        if (componentError) throw componentError;
        if (!componentCount) throw new Error('Configure explicit bundle components before publishing.');
      }
    }

    const { error } = await admin.from('store_products').update({ status, published_at: status === 'published' ? new Date().toISOString() : null }).eq('id', product.id);
    if (error) throw error;
    revalidateStore();
    redirect(`/admin/store/products?status=${encodeURIComponent(status)}`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/products?error=${encodeURIComponent(errorMessage(error))}`);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const product = await productIdFromValue(admin, id);
    if (!product) throw new Error('Product not found.');

    const checks = await Promise.all([
      admin.from('store_order_items').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_entitlements').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_product_access').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_product_components').select('bundle_product_id', { count: 'exact', head: true }).eq('component_product_id', product.id),
      admin.from('store_product_components').select('bundle_product_id', { count: 'exact', head: true }).eq('bundle_product_id', product.id),
      admin.from('store_sales_page_block_products').select('block_id', { count: 'exact', head: true }).eq('product_id', product.id),
    ]);
    for (const check of checks) if (check.error) throw check.error;
    if (checks.some((check) => (check.count ?? 0) > 0)) throw new Error('This product has commerce or page references. Archive it instead of deleting it.');

    const { error } = await admin.from('store_products').delete().eq('id', product.id);
    if (error) throw error;
    revalidateStore();
    redirect('/admin/store/products?status=deleted');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/products?error=${encodeURIComponent(errorMessage(error))}`);
  }
}
