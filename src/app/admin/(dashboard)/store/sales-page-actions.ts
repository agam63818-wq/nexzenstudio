'use server';

import { redirect } from 'next/navigation';
import { requireStoreAdmin, revalidateStore, errorMessage, formString, slugifyStore, assertStoreSlug } from '@/lib/store/admin';

type BlockInput = {
  id?: string;
  type: 'hero' | 'rich_text' | 'product_grid' | 'benefits' | 'faq' | 'cta';
  eyebrow?: string;
  title?: string;
  description?: string;
  body?: string;
  accent?: 'violet' | 'cyan' | 'pink' | 'gold';
  items?: unknown;
  productSlugs?: unknown;
  label?: string;
};

const BLOCK_TYPES = new Set(['hero', 'rich_text', 'product_grid', 'benefits', 'faq', 'cta']);

function boundedText(value: unknown, fallback = '', max = 2000) {
  const text = typeof value === 'string' ? value.trim() : fallback;
  if (text.length > max) throw new Error('A sales page field is too long.');
  return text;
}

function parseStringArray(value: unknown, max = 24) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => boundedText(item, '', 500)).filter(Boolean).slice(0, max);
}

function normalizeBlock(input: unknown, index: number): BlockInput & { type: BlockInput['type']; content: Record<string, unknown>; productSlugs: string[] } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error(`Sales block ${index + 1} is invalid.`);
  const value = input as Record<string, unknown>;
  const type = value.type;
  if (typeof type !== 'string' || !BLOCK_TYPES.has(type)) throw new Error(`Sales block ${index + 1} has an unsupported type.`);
  const title = boundedText(value.title, type === 'hero' ? 'A focused collection.' : 'A clear next step.', 240);
  const description = boundedText(value.description, '', 2400);
  const content: Record<string, unknown> = { title, description };

  if (type === 'hero') {
    content.eyebrow = boundedText(value.eyebrow, 'NexZen Studio collection', 120);
    content.accent = ['violet', 'cyan', 'pink', 'gold'].includes(String(value.accent)) ? value.accent : 'violet';
  } else if (type === 'rich_text') {
    content.body = boundedText(value.body, '', 4000);
  } else if (type === 'benefits') {
    content.items = parseStringArray(value.items, 12);
  } else if (type === 'faq') {
    const items = Array.isArray(value.items) ? value.items.slice(0, 24).flatMap((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const row = item as Record<string, unknown>;
      const question = boundedText(row.question, '', 240);
      const answer = boundedText(row.answer, '', 2000);
      return question && answer ? [{ question, answer }] : [];
    }) : [];
    content.items = items;
  } else if (type === 'cta') {
    content.label = boundedText(value.label, 'Browse the store', 120);
  }

  const productSlugs = type === 'product_grid' ? parseStringArray(value.productSlugs, 24) : [];
  return { ...value, type: type as BlockInput['type'], content, productSlugs };
}

export async function saveSalesPage(formData: FormData): Promise<void> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const id = formString(formData, 'id') || null;
    const title = formString(formData, 'title');
    const slug = slugifyStore(formString(formData, 'slug') || title);
    const description = formString(formData, 'description');
    const rawBlocks = formString(formData, 'blocks_json');
    if (!title || title.length > 180) throw new Error('A sales page title is required.');
    assertStoreSlug(slug);
    let parsed: unknown;
    try { parsed = JSON.parse(rawBlocks); } catch { throw new Error('Sales page blocks are invalid JSON.'); }
    if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 40) throw new Error('A sales page needs between 1 and 40 blocks.');
    const blocks = parsed.map(normalizeBlock);

    let pageId = id;
    if (id) {
      const { data: existingPage, error: existingPageError } = await admin.from('store_sales_pages').select('id,slug,status').eq('id', id).maybeSingle();
      if (existingPageError) throw existingPageError;
      if (!existingPage) throw new Error('Sales page not found.');
      if (existingPage.status === 'published' && existingPage.slug !== slug) throw new Error('Published sales-page URLs are stable. Archive it before changing the slug.');
      const { error } = await admin.from('store_sales_pages').update({ slug, title, description: description || null, updated_by: user.id }).eq('id', id);
      if (error) throw error;
    } else {
      const { data, error } = await admin.from('store_sales_pages').insert({ slug, title, description: description || null, status: 'draft', created_by: user.id, updated_by: user.id }).select('id').single();
      if (error) throw error;
      pageId = data.id;
    }

    const { error: clearError } = await admin.from('store_sales_page_blocks').delete().eq('page_id', pageId);
    if (clearError) throw clearError;

    for (const [index, block] of blocks.entries()) {
      const { data: savedBlock, error: blockError } = await admin.from('store_sales_page_blocks').insert({ page_id: pageId, sort_order: index, block_type: block.type, content: block.content }).select('id').single();
      if (blockError) throw blockError;
      if (block.productSlugs.length) {
        if (block.type !== 'product_grid') throw new Error('Only product grid blocks may link products.');
        const { data: products, error: productError } = await admin.from('store_products').select('id,slug').in('slug', block.productSlugs).eq('status', 'published');
        if (productError) throw productError;
        if (!products || products.length !== block.productSlugs.length) throw new Error('Every sales-page product must be published before it can be linked.');
        const bySlug = new Map(products.map((product) => [product.slug, product.id]));
        const { error: linkError } = await admin.from('store_sales_page_block_products').insert(block.productSlugs.map((productSlug, productIndex) => ({ block_id: savedBlock.id, product_id: bySlug.get(productSlug), sort_order: productIndex })));
        if (linkError) throw linkError;
      }
    }

    revalidateStore();
    redirect(`/admin/store/pages/${pageId}?saved=1`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/pages?error=${encodeURIComponent(errorMessage(error))}`);
  }
}

export async function setSalesPageStatus(id: string, status: 'draft' | 'published' | 'archived'): Promise<void> {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const { data: page, error: pageError } = await admin.from('store_sales_pages').select('id').eq('id', id).maybeSingle();
    if (pageError) throw pageError;
    if (!page) throw new Error('Sales page not found.');
    if (status === 'published') {
      const { count, error } = await admin.from('store_sales_page_blocks').select('id', { count: 'exact', head: true }).eq('page_id', id);
      if (error) throw error;
      if (!count) throw new Error('Add at least one block before publishing.');
    }
    const { error } = await admin.from('store_sales_pages').update({ status, published_at: status === 'published' ? new Date().toISOString() : null }).eq('id', id);
    if (error) throw error;
    revalidateStore();
    redirect(`/admin/store/pages?status=${encodeURIComponent(status)}`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/pages?error=${encodeURIComponent(errorMessage(error))}`);
  }
}

export async function deleteSalesPage(id: string): Promise<void> {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const { data: page, error: pageError } = await admin.from('store_sales_pages').select('status').eq('id', id).maybeSingle();
    if (pageError) throw pageError;
    if (!page) throw new Error('Sales page not found.');
    if (page.status === 'published') throw new Error('Archive a published sales page before deleting it.');
    const { error } = await admin.from('store_sales_pages').delete().eq('id', id);
    if (error) throw error;
    revalidateStore();
    redirect('/admin/store/pages?status=deleted');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/pages?error=${encodeURIComponent(errorMessage(error))}`);
  }
}
