import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import type { MockSalesPage, MockSalesPageBlock, StoreAccent } from '@/lib/store/mock-data';

function text(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function accent(value: unknown): StoreAccent {
  return value === 'cyan' || value === 'pink' || value === 'gold' ? value : 'violet';
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 24) : [];
}

function parseBlock(
  row: { id: string; block_type: string; content: unknown },
  productSlugsByBlock: Map<string, string[]>
): MockSalesPageBlock | null {
  const content = row.content && typeof row.content === 'object' && !Array.isArray(row.content) ? row.content as Record<string, unknown> : {};
  const id = row.id;

  if (row.block_type === 'hero') {
    return { id, type: 'hero', eyebrow: text(content.eyebrow, 'NexZen Studio collection'), title: text(content.title, 'A focused collection for better work.'), description: text(content.description), accent: accent(content.accent) };
  }
  if (row.block_type === 'rich_text') {
    return { id, type: 'rich_text', title: text(content.title, 'A clearer path forward.'), body: text(content.body) };
  }
  if (row.block_type === 'product_grid') {
    return { id, type: 'product_grid', title: text(content.title, 'Choose your next unlock'), description: text(content.description), productSlugs: productSlugsByBlock.get(id) ?? [] };
  }
  if (row.block_type === 'benefits') {
    return { id, type: 'benefits', title: text(content.title, 'Designed for forward motion'), items: stringList(content.items) };
  }
  if (row.block_type === 'faq') {
    const items = Array.isArray(content.items)
      ? content.items.flatMap((item) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
          const record = item as Record<string, unknown>;
          const question = text(record.question);
          const answer = text(record.answer);
          return question && answer ? [{ question, answer }] : [];
        }).slice(0, 24)
      : [];
    return { id, type: 'faq', title: text(content.title, 'Questions before you choose?'), items };
  }
  if (row.block_type === 'cta') {
    return { id, type: 'cta', title: text(content.title, 'Ready when you are.'), description: text(content.description), label: text(content.label, 'Browse the store') };
  }
  return null;
}

async function loadSalesPage(query: { column: 'slug' | 'id'; value: string; publishedOnly: boolean }) {
  const admin = createAdminClient();
  let pageQuery = admin.from('store_sales_pages').select('id,slug,title,description,status').eq(query.column, query.value);
  if (query.publishedOnly) pageQuery = pageQuery.eq('status', 'published');
  const { data: page, error: pageError } = await pageQuery.maybeSingle();
  if (pageError) throw pageError;
  if (!page) return null;

  const { data: blocks, error: blockError } = await admin
    .from('store_sales_page_blocks')
    .select('id,block_type,content,sort_order')
    .eq('page_id', page.id)
    .order('sort_order');
  if (blockError) throw blockError;

  const blockIds = (blocks ?? []).map((block) => block.id);
  const { data: blockProducts, error: productLinkError } = blockIds.length
    ? await admin.from('store_sales_page_block_products').select('block_id,product_id,sort_order').in('block_id', blockIds).order('sort_order')
    : { data: [], error: null };
  if (productLinkError) throw productLinkError;

  const productIds = [...new Set((blockProducts ?? []).map((item) => item.product_id))];
  const { data: products, error: productsError } = productIds.length
    ? await admin.from('store_products').select('id,slug').in('id', productIds).eq('status', 'published')
    : { data: [], error: null };
  if (productsError) throw productsError;

  const slugsById = new Map((products ?? []).map((product) => [product.id, product.slug]));
  const productSlugsByBlock = new Map<string, string[]>();
  for (const item of blockProducts ?? []) {
    const productSlug = slugsById.get(item.product_id);
    if (!productSlug) continue;
    const list = productSlugsByBlock.get(item.block_id) ?? [];
    list.push(productSlug);
    productSlugsByBlock.set(item.block_id, list);
  }

  return {
    id: page.id,
    status: page.status as 'draft' | 'published' | 'archived',
    slug: page.slug,
    title: page.title,
    description: page.description ?? '',
    blocks: (blocks ?? []).flatMap((block) => {
      const parsed = parseBlock(block, productSlugsByBlock);
      return parsed ? [parsed] : [];
    }),
  };
}

export async function getPublishedSalesPage(slug: string): Promise<MockSalesPage | null> {
  const page = await loadSalesPage({ column: 'slug', value: slug, publishedOnly: true });
  if (!page) return null;
  return { slug: page.slug, title: page.title, description: page.description, blocks: page.blocks };
}

export async function getAdminSalesPage(id: string): Promise<(MockSalesPage & { id: string; status: 'draft' | 'published' | 'archived' }) | null> {
  const page = await loadSalesPage({ column: 'id', value: id, publishedOnly: false });
  if (!page) return null;
  return page;
}

export async function getPublishedSalesPageSlugs() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_sales_pages')
    .select('slug,published_at,updated_at')
    .eq('status', 'published')
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
