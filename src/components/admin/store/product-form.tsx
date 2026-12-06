'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';
import { Eye, FileText, Save, ShieldCheck } from 'lucide-react';
import { saveProduct, setProductStatus, deleteProduct, type StoreActionResult } from '@/app/admin/(dashboard)/store/product-actions';
import { DeliveryItemsEditor } from '@/components/admin/store/delivery-items-editor';
import { StoreFormButton } from '@/components/admin/store/store-form-button';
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
  social_image_path?: string | null;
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
    social_image_path: null,
    seo_title: null,
    seo_description: product.shortDescription,
    status: 'draft',
    delivery_items: product.deliveryItems.map((title) => ({ item_type: 'file', access_mode: 'buyer_only', title })),
    component_slugs: [],
  };
}

function value(value: string | number | null | undefined) {
  return value ?? '';
}

export function StoreProductForm({ product, isNew = false, componentOptions = [] }: { product: AdminProductFormValue; isNew?: boolean; componentOptions?: ComponentOption[] }) {
  const router = useRouter();
  const [saveState, saveAction] = useActionState(saveProduct, INITIAL_SAVE_STATE);
  const nextStatus = product.status === 'published' ? 'archived' : product.status === 'archived' ? 'draft' : 'published';
  const statusAction = product.id ? setProductStatus.bind(null, product.id, nextStatus) : null;
  const deleteAction = product.id ? deleteProduct.bind(null, product.id) : null;

  useEffect(() => {
    if (saveState.ok && saveState.redirectTo) router.push(saveState.redirectTo);
  }, [router, saveState]);

  return (
    <form action={saveAction} className="mt-6 space-y-6">
      {!isNew && product.id && <input type="hidden" name="id" value={product.id} />}
      <section className="rounded-2xl glass p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-purple">Product identity</p><h2 className="mt-1 font-display text-lg font-bold text-white">Offer and URL</h2></div><div className="flex flex-wrap gap-2">{product.id && <Link href={`/p/${product.slug}`} target="_blank" className="tap-target inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10"><Eye size={14} /> Public preview</Link>}<span className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-500"><ShieldCheck size={14} /> Server validated</span></div></div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field name="title" label="Title" value={value(product.title)} required />
          <Field name="slug" label="URL slug" value={value(product.slug)} required hint="Lowercase letters, numbers and hyphens." />
          <Field name="eyebrow" label="Eyebrow" value={value(product.eyebrow)} />
          <Field name="category" label="Category" value={value(product.category)} />
          <Field name="format_label" label="Format" value={value(product.format_label)} />
          <Field name="delivery_label" label="Delivery label" value={value(product.delivery_label)} />
          <Field name="badge" label="Badge" value={value(product.badge)} />
          <SelectField name="accent" label="Accent" value={product.accent} options={['violet', 'cyan', 'pink', 'gold']} />
          <div className="sm:col-span-2"><TextField name="short_description" label="Short description" value={String(value(product.short_description))} required /></div>
          <div className="sm:col-span-2"><TextField name="description" label="Long description" value={String(value(product.description))} required rows={5} /></div>
        </div>
      </section>

      <section className="rounded-2xl glass p-5 sm:p-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Pricing and classification</p><div className="mt-5 grid gap-5 sm:grid-cols-2"><Field name="price_paise" label="Price in paise" value={value(product.price_paise)} type="number" min="0" required hint="Example: 149900 = ₹1,499." /><Field name="compare_at_paise" label="Compare-at paise" value={value(product.compare_at_paise)} type="number" min="0" /><SelectField name="currency" label="Currency" value={product.currency} options={['INR']} /><SelectField name="product_kind" label="Product kind" value={product.product_kind} options={['single', 'bundle']} /><div className="sm:col-span-2"><Field name="tags" label="Tags" value={product.tags.join(', ')} hint="Comma-separated labels." /></div><div className="sm:col-span-2"><TextField name="features" label="Product features" value={product.features.join('\n')} rows={4} hint="One buyer-facing feature per line; up to 24." /></div><label className="flex items-center gap-3 text-sm text-slate-300 sm:col-span-2"><input type="checkbox" name="featured" defaultChecked={product.featured} className="h-4 w-4 accent-purple-400" /> Feature this product in the store</label><div className="sm:col-span-2"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Bundle components</span>{componentOptions.length ? <div className="mt-2 grid gap-2 sm:grid-cols-2">{componentOptions.filter((option) => option.slug !== product.slug).map((option) => <label key={option.slug} className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/15 p-3 text-xs text-slate-300"><input type="checkbox" name="component_slug" value={option.slug} defaultChecked={product.component_slugs.includes(option.slug)} className="mt-0.5 accent-purple-400" /><span><span className="block font-medium text-white">{option.title}</span><span className="mt-1 block font-mono text-[10px] text-slate-600">{option.slug}</span></span></label>)}</div> : <Field name="component_slugs" label="Bundle component slugs" value={product.component_slugs.join(', ')} hint="Required for bundles. Components must already be published; components are snapshotted at checkout." />}<p className="mt-2 text-[10px] leading-relaxed text-slate-600">Required only for bundles. Components must be published and are snapshotted into each order.</p></div></div></section>

      <section className="rounded-2xl glass p-5 sm:p-7"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon-purple/10 text-neon-purple"><FileText size={18} /></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-purple">Delivery map</p><h2 className="mt-1 font-display text-lg font-bold text-white">Private files and preview items</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Add a buyer-only file and upload it directly from its row. The private object is verified again when you save.</p></div></div><DeliveryItemsEditor productId={product.id} initialItems={product.delivery_items} /></section>

      <section className="rounded-2xl glass p-5 sm:p-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-gold">Public metadata</p><div className="mt-5 grid gap-5 sm:grid-cols-2"><Field name="cover_path" label="Public cover path" value={value(product.cover_path)} hint="Public visual asset only; paid files belong in store-private." /><Field name="social_image_path" label="Social image path" value={value(product.social_image_path)} /><Field name="seo_title" label="SEO title" value={value(product.seo_title)} /><div className="sm:col-span-2"><TextField name="seo_description" label="SEO description" value={String(value(product.seo_description))} rows={3} /></div></div></section>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><div className="flex flex-wrap items-center gap-3"><StoreFormButton pendingLabel={isNew ? 'Creating…' : 'Saving…'} className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white shadow-neon-md hover:shadow-neon-lg"><Save size={15} /> {isNew ? 'Create draft' : 'Save changes'}</StoreFormButton>{statusAction && <StoreFormButton formAction={statusAction} pendingLabel="Updating…" className="tap-target rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200 hover:bg-white/10">{product.status === 'published' ? 'Archive safely' : product.status === 'archived' ? 'Restore as draft' : 'Publish safely'}</StoreFormButton>}{deleteAction && <StoreFormButton formAction={deleteAction} pendingLabel="Deleting…" confirmMessage="Delete this product if it has no commerce references? This cannot be undone." className="tap-target rounded-lg border border-red-400/20 px-4 text-sm font-semibold text-red-300 hover:bg-red-400/10">Delete if unreferenced</StoreFormButton>}<span className="text-xs text-slate-600">Current state: {product.status}</span></div>{saveState.message && <p role={saveState.ok ? 'status' : 'alert'} aria-live="polite" className={`mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed ${saveState.ok ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-100' : 'border-red-400/20 bg-red-400/5 text-red-100'}`}>{saveState.ok ? 'Saved:' : 'Save failed:'} {saveState.message}</p>}</div>
    </form>
  );
}

function Field({ name, label, value, type = 'text', required = false, hint, min }: { name: string; label: string; value: string | number; type?: string; required?: boolean; hint?: string; min?: string }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><input name={name} type={type} min={min} required={required} defaultValue={value} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-slate-200 outline-none focus:border-neon-purple/50" />{hint && <span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{hint}</span>}</label>;
}

function TextField({ name, label, value, rows = 3, required = false, hint }: { name: string; label: string; value: string; rows?: number; required?: boolean; hint?: string }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><textarea name={name} required={required} defaultValue={value} rows={rows} className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm leading-relaxed text-slate-200 outline-none focus:border-neon-purple/50" />{hint && <span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{hint}</span>}</label>;
}

function SelectField({ name, label, value, options }: { name: string; label: string; value: string; options: string[] }) {
  return <label className="block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</span><select name={name} defaultValue={value} className="mt-2 w-full rounded-xl border border-white/10 bg-space-950 px-3 py-3 text-sm text-slate-200 outline-none focus:border-neon-purple/50">{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}
