'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Image as ImageIcon, Save, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, UploadCloud } from 'lucide-react';
import { saveProduct, setProductStatus, deleteProduct, type StoreActionResult } from '@/app/admin/(dashboard)/store/product-actions';
import { DeliveryItemsEditor } from '@/components/admin/store/delivery-items-editor';
import { ProductImagesEditor } from '@/components/admin/store/product-images-editor';
import { StoreFormButton } from '@/components/admin/store/store-form-button';
import { ConfirmActionButton } from '@/components/admin/store/confirm-action-button';
import type { MockProduct } from '@/lib/store/mock-data';

export type AdminProductFormValue = {
  id?: string;
  slug: string;
  title: string;
  eyebrow?: string | null;
  short_description?: string | null;
  description?: string | null;
  category?: string | null;
  format_label?: string | null;
  delivery_label?: string | null;
  price_paise: number;
  compare_at_paise?: number | null;
  currency: string;
  accent: string;
  product_kind: 'single' | 'bundle';
  badge?: string | null;
  featured: boolean;
  tags: string[];
  features: string[];
  cover_path?: string | null;
  cover_url?: string | null;
  social_image_path?: string | null;
  preview_images?: Array<Record<string, unknown>>;
  seo_title?: string | null;
  seo_description?: string | null;
  status: 'draft' | 'published' | 'archived';
  delivery_items: Array<Record<string, unknown>>;
  component_slugs: string[];
};

type ComponentOption = { slug: string; title: string; status: string };
const INITIAL_SAVE_STATE: StoreActionResult = { ok: true, message: '' };

export function mockProductToAdminForm(product: MockProduct): AdminProductFormValue {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    eyebrow: product.eyebrow,
    short_description: product.shortDescription,
    description: product.description,
    category: product.category,
    format_label: product.format,
    delivery_label: product.deliveryLabel,
    price_paise: product.pricePaise,
    compare_at_paise: product.compareAtPaise ?? null,
    currency: 'INR',
    accent: product.accent,
    product_kind: 'single',
    badge: product.badge ?? null,
    featured: Boolean(product.featured),
    tags: product.tags,
    features: product.includes,
    cover_path: null,
    cover_url: product.coverUrl ?? null,
    social_image_path: null,
    preview_images: [],
    seo_title: null,
    seo_description: product.shortDescription,
    status: 'draft',
    delivery_items: product.deliveryItems.map((title) => ({ item_type: 'file', access_mode: 'buyer_only', title })),
    component_slugs: [],
  };
}

function slugifyClient(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
}

function rupeesFromPaise(value: number) {
  return (Number(value || 0) / 100).toFixed(2);
}

function statusLabel(status: AdminProductFormValue['status']) {
  return status === 'archived' ? 'Hidden' : status === 'published' ? 'Published' : 'Draft';
}

export function StoreProductForm({ product, isNew = false, componentOptions = [] }: { product: AdminProductFormValue; isNew?: boolean; componentOptions?: ComponentOption[] }) {
  const router = useRouter();
  const [saveState, saveAction] = useActionState(saveProduct, INITIAL_SAVE_STATE);
  const [draftId, setDraftId] = useState(product.id);
  const [title, setTitle] = useState(product.title);
  const [slug, setSlug] = useState(product.slug || slugifyClient(product.title));
  const [slugEdited, setSlugEdited] = useState(Boolean(product.slug));
  const [priceRupees, setPriceRupees] = useState(rupeesFromPaise(product.price_paise));
  const [coverReady, setCoverReady] = useState(Boolean(product.cover_path || product.cover_url));
  const [deliveryReady, setDeliveryReady] = useState(false);
  const [productKind, setProductKind] = useState(product.product_kind);
  const [selectedComponentSlugs, setSelectedComponentSlugs] = useState(product.component_slugs);
  const draftPromise = useRef<Promise<string> | null>(null);
  const draftKey = useRef<string | null>(null);

  const ensureProductId = useCallback(async () => {
    if (draftId) return draftId;
    if (!draftPromise.current) {
      draftPromise.current = fetch('/api/admin/store/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          draft_key: draftKey.current ?? (draftKey.current = `product-draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`),
        }),
      }).then(async (response) => {
        const result = await response.json().catch(() => ({})) as { product_id?: string; error?: string };
        if (!response.ok || !result.product_id) throw new Error(result.error ?? 'A secure draft could not be prepared.');
        setDraftId(result.product_id);
        return result.product_id;
      }).finally(() => { draftPromise.current = null; });
    }
    return draftPromise.current;
  }, [draftId, title]);

  useEffect(() => {
    if (saveState.ok && saveState.redirectTo) router.push(saveState.redirectTo);
  }, [router, saveState]);

  const statusAction = draftId ? setProductStatus.bind(null, draftId, product.status === 'published' ? 'archived' : 'published') : null;
  const deleteAction = draftId ? deleteProduct.bind(null, draftId) : null;
  const validTitle = title.trim().length > 0;
  const validPrice = /^\d+(?:\.\d{1,2})?$/.test(priceRupees.trim()) && Number(priceRupees) > 0;
  const bundleReady = productKind !== 'bundle'
    || (selectedComponentSlugs.length > 0 && selectedComponentSlugs.every((slug) => componentOptions.some((option) => option.slug === slug)));
  const readyToPublish = validTitle && validPrice && coverReady && deliveryReady && bundleReady;
  const handleTitleChange = (next: string) => {
    setTitle(next);
    if (!slugEdited) setSlug(slugifyClient(next));
  };

  return (
    <form action={saveAction} className="mt-6 space-y-5 pb-28">
      {draftId && <input type="hidden" name="id" value={draftId} readOnly />}
      <input type="hidden" name="slug" value={slug} readOnly />

      <section id="product-basics" className="scroll-mt-6 rounded-2xl glass p-5 sm:p-7">
        <SectionHeading number="1" icon={<Sparkles size={18} />} eyebrow="Product basics" title="Start with the essentials" description="Tell buyers what this is, what it costs and who it is for. You can add the technical details later." />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field name="title" label="Product title" value={title} onChange={handleTitleChange} required placeholder="Example: Creator Launch Kit" />
          <Field name="category" label="Category" defaultValue={product.category ?? ''} placeholder="Example: Creator systems" />
          <label className="block sm:col-span-2"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Price in rupees</span><div className="mt-2 flex items-center rounded-xl border border-white/10 bg-black/20 focus-within:border-neon-purple/50"><span className="pl-3 text-sm text-slate-500">₹</span><input name="price_rupees" inputMode="decimal" type="text" value={priceRupees} onChange={(event) => setPriceRupees(event.target.value)} placeholder="499.00" required className="w-full bg-transparent px-2 py-3 text-sm text-white outline-none" /></div><span className="mt-1 block text-[10px] leading-relaxed text-slate-600">Use rupees and paise, for example 499.50. The server converts this to integer paise.</span></label>
          <div className="sm:col-span-2"><TextField name="short_description" label="Short description" defaultValue={product.short_description ?? ''} required rows={3} placeholder="One clear sentence about the result buyers will get." /></div>
        </div>
        <p className="mt-5 flex items-start gap-2 rounded-xl border border-neon-cyan/15 bg-neon-cyan/5 p-3 text-xs leading-relaxed text-slate-300"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-neon-cyan" /> We create a clean URL from the title automatically. You can change it under Advanced settings if you need to.</p>
      </section>

      <section id="product-images" className="scroll-mt-6 rounded-2xl glass p-5 sm:p-7">
        <SectionHeading number="2" icon={<ImageIcon size={18} />} eyebrow="Product images" title="Make it recognizable" description="Add a cover and up to five preview images. These are public visuals only; they never contain buyer files." />
        <ProductImagesEditor productId={draftId} initialCover={{ path: product.cover_path ?? '', url: product.cover_url ?? '' }} initialSocialImage={product.social_image_path ?? ''} initialPreviews={product.preview_images ?? []} ensureProductId={ensureProductId} onCoverReady={setCoverReady} />
      </section>

      <section id="buyer-delivery" className="scroll-mt-6 rounded-2xl glass p-5 sm:p-7">
        <SectionHeading number="3" icon={<UploadCloud size={18} />} eyebrow="Buyer delivery" title="What buyers receive" description="Choose a file upload or an HTTPS download link. Add a short instruction if buyers need help using it." />
        <DeliveryItemsEditor productId={draftId} initialItems={product.delivery_items} ensureProductId={ensureProductId} onReadyChange={setDeliveryReady} />
      </section>

      <section id="ready-to-publish" className="scroll-mt-6 rounded-2xl glass p-5 sm:p-7">
        <SectionHeading number="4" icon={<Check size={18} />} eyebrow="Ready to publish" title="One final look" description="We will run these checks again on the server. Fix anything marked incomplete before choosing Save & Publish." />
        <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-live="polite">
          <ReadinessItem ok={validTitle} label="A product title is added" href="#product-basics" />
          <ReadinessItem ok={validPrice} label="The price is a valid rupee amount" href="#product-basics" />
          <ReadinessItem ok={coverReady} label="A public cover image is ready" href="#product-images" />
          <ReadinessItem ok={deliveryReady} label="At least one buyer delivery is ready" href="#buyer-delivery" />
          {productKind === 'bundle' && <ReadinessItem ok={bundleReady} label="Every bundle component is published" href="#product-basics" />}
        </div>
        {!readyToPublish && <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-relaxed text-amber-100/80">Save as draft is always available. Save &amp; Publish will explain the first missing item if anything still needs attention.</p>}
      </section>

      <details className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-7">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4"><span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-slate-400"><SlidersHorizontal size={17} /></span><span><span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Optional</span><span className="mt-1 block font-display text-lg font-bold text-white">Advanced settings</span></span></span><ChevronDown size={18} className="text-slate-500 transition group-open:rotate-180" /></summary>
        <div className="mt-6 grid gap-5 sm:grid-cols-2"><Field name="slug" label="URL slug" value={slug} onChange={(next) => { setSlug(next); setSlugEdited(true); }} hint="Lowercase letters, numbers and hyphens. Published URLs should stay stable." /><Field name="compare_at_rupees" label="Compare-at price in rupees" defaultValue={product.compare_at_paise ? rupeesFromPaise(product.compare_at_paise) : ''} placeholder="799.00" /><Field name="eyebrow" label="Small label above title" defaultValue={product.eyebrow ?? ''} /><Field name="badge" label="Badge" defaultValue={product.badge ?? ''} /><Field name="format_label" label="Format label" defaultValue={product.format_label ?? ''} placeholder="PDF + templates" /><Field name="delivery_label" label="Delivery label" defaultValue={product.delivery_label ?? ''} placeholder="Instant download" /><SelectField name="accent" label="Accent" value={product.accent} options={['violet', 'cyan', 'pink', 'gold']} /><SelectField name="product_kind" label="Product kind" value={productKind} options={['single', 'bundle']} onChange={(value) => setProductKind(value as 'single' | 'bundle')} /><div className="sm:col-span-2"><Field name="tags" label="Tags" defaultValue={product.tags.join(', ')} hint="Comma-separated labels." /></div><div className="sm:col-span-2"><TextField name="features" label="What is included" defaultValue={product.features.join('\n')} rows={4} hint="One buyer-facing feature per line." /></div><div className="sm:col-span-2"><TextField name="description" label="Long description" defaultValue={product.description ?? ''} rows={5} placeholder="Optional details for the product page." /></div><label className="flex items-center gap-3 text-sm text-slate-300 sm:col-span-2"><input type="checkbox" name="featured" defaultChecked={product.featured} className="h-4 w-4 accent-purple-400" /> Feature this product in the store</label><div className="sm:col-span-2"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Bundle contents</p>{componentOptions.length ? <div className="mt-2 grid gap-2 sm:grid-cols-2">{componentOptions.filter((option) => option.slug !== product.slug).map((option) => <label key={option.slug} className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/15 p-3 text-xs text-slate-300"><input type="checkbox" name="component_slug" value={option.slug} checked={selectedComponentSlugs.includes(option.slug)} onChange={(event) => setSelectedComponentSlugs((current) => event.target.checked ? [...new Set([...current, option.slug])] : current.filter((slug) => slug !== option.slug))} className="mt-0.5 accent-purple-400" /><span><span className="block font-medium text-white">{option.title}</span><span className="mt-1 block text-[10px] text-slate-600">Published product</span></span></label>)}</div> : <p className="mt-2 text-xs text-slate-500">Bundle choices appear after published products are available.</p>}</div><div className="sm:col-span-2"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Search preview</p><div className="mt-2 grid gap-4 sm:grid-cols-2"><Field name="seo_title" label="Search title" defaultValue={product.seo_title ?? ''} /><TextField name="seo_description" label="Search description" defaultValue={product.seo_description ?? ''} rows={2} /></div></div></div>
      </details>

      <div className="sticky bottom-4 z-20 rounded-2xl border border-white/15 bg-space-900/95 p-3 shadow-2xl backdrop-blur-xl sm:p-4"><div className="flex flex-wrap items-center gap-3"><div className="mr-auto flex items-center gap-2 text-xs text-slate-400"><span className={`h-2 w-2 rounded-full ${readyToPublish ? 'bg-emerald-300' : 'bg-amber-300'}`} /> {isNew && !draftId ? 'New product' : `${statusLabel(product.status)} product`}</div><StoreFormButton name="save_mode" value="draft" pendingLabel="Saving…" className="tap-target inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200 hover:bg-white/10"><Save size={15} /> Save as draft</StoreFormButton><StoreFormButton name="save_mode" value="publish" pendingLabel="Publishing…" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white shadow-neon-md hover:shadow-neon-lg"><Check size={15} /> Save &amp; Publish</StoreFormButton>{statusAction && <StoreFormButton formAction={statusAction} pendingLabel="Updating…" className="hidden tap-target rounded-lg border border-white/10 px-3 text-xs text-slate-400 hover:bg-white/10 sm:inline-flex">{product.status === 'published' ? 'Hide from store' : 'Show on store'}</StoreFormButton>}{deleteAction && <ConfirmActionButton formAction={deleteAction} title="Delete this product?" message="Deletion is only allowed when this product has no orders, entitlements, access records or page references. If it is protected, nothing will be removed and you will see why." className="tap-target inline-flex items-center gap-2 rounded-lg border border-red-400/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-400/10"><Trash2 size={14} /> Delete</ConfirmActionButton>}</div>{saveState.message && <p role={saveState.ok ? 'status' : 'alert'} aria-live="polite" className={`mt-3 rounded-xl border px-3 py-3 text-xs leading-relaxed ${saveState.ok ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-100' : 'border-red-400/20 bg-red-400/5 text-red-100'}`}>{saveState.ok ? 'Saved:' : 'Save failed:'} {saveState.message}</p>}</div>
    </form>
  );
}

function SectionHeading({ number, icon, eyebrow, title, description }: { number: string; icon: React.ReactNode; eyebrow: string; title: string; description: string }) {
  return <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon-purple/10 text-neon-purple"><span aria-hidden>{icon}</span></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-purple">{number}. {eyebrow}</p><h2 className="mt-1 font-display text-xl font-bold text-white">{title}</h2><p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-500">{description}</p></div></div>;
}

function ReadinessItem({ ok, label, href }: { ok: boolean; label: string; href: string }) {
  return <a href={href} className={`flex items-center gap-3 rounded-xl border p-3 text-xs transition hover:bg-white/5 ${ok ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-100' : 'border-amber-400/20 bg-amber-400/5 text-amber-100'}`}><span className={`grid h-6 w-6 place-items-center rounded-full ${ok ? 'bg-emerald-400/15 text-emerald-200' : 'bg-amber-400/15 text-amber-200'}`}>{ok ? <Check size={14} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}</span>{label}<span className="ml-auto text-[10px] opacity-60">{ok ? 'Ready' : 'Fix'}</span></a>;
}

function Field({ name, label, value, defaultValue, onChange, type = 'text', required = false, hint, placeholder }: { name: string; label: string; value?: string | number; defaultValue?: string | number; onChange?: (value: string) => void; type?: string; required?: boolean; hint?: string; placeholder?: string }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><input name={name} type={type} required={required} value={onChange ? value : undefined} defaultValue={onChange ? undefined : defaultValue ?? value} placeholder={placeholder} onChange={onChange ? (event) => { const next = event.target.value; onChange(next); } : undefined} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-slate-200 outline-none focus:border-neon-purple/50" />{hint && <span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{hint}</span>}</label>;
}

function TextField({ name, label, value, defaultValue, rows = 3, required = false, hint, placeholder }: { name: string; label: string; value?: string; defaultValue?: string; rows?: number; required?: boolean; hint?: string; placeholder?: string }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><textarea name={name} required={required} defaultValue={defaultValue ?? value} rows={rows} placeholder={placeholder} className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm leading-relaxed text-slate-200 outline-none focus:border-neon-purple/50" />{hint && <span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{hint}</span>}</label>;
}

function SelectField({ name, label, value, options, onChange }: { name: string; label: string; value: string; options: string[]; onChange?: (value: string) => void }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><select name={name} value={onChange ? value : undefined} defaultValue={onChange ? undefined : value} onChange={onChange ? (event) => onChange(event.target.value) : undefined} className="mt-2 w-full rounded-xl border border-white/10 bg-space-950 px-3 py-3 text-sm text-slate-200 outline-none focus:border-neon-purple/50">{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}
