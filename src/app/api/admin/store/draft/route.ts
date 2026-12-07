import { NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isStoreCatalogAdminEnabled, storeCatalogAdminDisabledResponse } from '@/lib/store/feature';

export const runtime = 'nodejs';

/**
 * Reserve a server-created draft id for first-upload flows. The browser never
 * supplies a storage path or a product id to insert; this route creates the
 * draft through the authenticated catalog-admin service boundary.
 */
export async function POST(request: Request) {
  if (!isStoreCatalogAdminEnabled()) return storeCatalogAdminDisabledResponse();
  try {
    const { user, adminClient: admin } = await requireCatalogAdmin();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const requestedTitle = typeof body?.title === 'string' ? body.title.trim().slice(0, 180) : '';
    const title = requestedTitle || 'Untitled product';
    const idempotencyKey = typeof body?.draft_key === 'string' ? body.draft_key.trim() : '';
    if (idempotencyKey && !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      return NextResponse.json({ error: 'The draft key is invalid.' }, { status: 400 });
    }

    // No schema change is needed for idempotency: hash the caller's stable key
    // into the unique draft slug and scope the lookup to the authenticated owner.
    const slug = idempotencyKey
      ? `draft-${createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 32)}`
      : `draft-${randomUUID()}`;
    if (idempotencyKey) {
      const { data: existing, error: existingError } = await admin
        .from('store_products')
        .select('id,slug,status')
        .eq('created_by', user.id)
        .eq('slug', slug)
        .maybeSingle();
      if (existingError) throw existingError;
      if (existing) {
        if (existing.status !== 'draft') throw new Error('The draft key is already attached to a non-draft product.');
        return NextResponse.json({ ok: true, product_id: existing.id, slug: existing.slug, reused: true }, { headers: { 'Cache-Control': 'no-store' } });
      }
    }
    const { data, error } = await admin.from('store_products').insert({
      slug,
      title,
      short_description: null,
      description: null,
      category: null,
      format_label: 'Digital download',
      delivery_label: 'Private delivery',
      price_paise: 0,
      currency: 'INR',
      accent: 'violet',
      product_kind: 'single',
      featured: false,
      tags: [],
      status: 'draft',
      created_by: user.id,
      updated_by: user.id,
    }).select('id,slug').single();
    if (error) {
      // Two tabs can race before either sees the idempotency row. Resolve the
      // unique-slug loser to the owner's existing draft instead of duplicating.
      if (idempotencyKey && error.code === '23505') {
        const { data: existing, error: existingError } = await admin
          .from('store_products')
          .select('id,slug,status')
          .eq('created_by', user.id)
          .eq('slug', slug)
          .maybeSingle();
        if (existingError) throw existingError;
        if (existing?.status === 'draft') {
          return NextResponse.json({ ok: true, product_id: existing.id, slug: existing.slug, reused: true }, { headers: { 'Cache-Control': 'no-store' } });
        }
      }
      throw error;
    }

    return NextResponse.json({ ok: true, product_id: data.id, slug: data.slug }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Store draft bootstrap failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'A secure draft could not be prepared for this upload.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
