'use client';

/* eslint-disable @next/next/no-img-element */

import { ImagePlus, Link2, LoaderCircle, Trash2, UploadCloud } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isManagedProductPath } from '@/lib/store/rules';
import { isHttpsUrl } from '@/lib/store/url-policy';

type ImageDraft = {
  path: string;
  url: string;
  alt: string;
  uploading: boolean;
  progress: number;
  error: string;
};

type UploadResponse = { error?: string; path?: string; public_url?: string };

function readImage(value: Record<string, unknown>): ImageDraft {
  return {
    path: typeof value.path === 'string' ? value.path : '',
    url: typeof value.url === 'string' ? value.url : '',
    alt: typeof value.alt === 'string' ? value.alt : '',
    uploading: false,
    progress: 0,
    error: '',
  };
}

async function uploadImage(productId: string, kind: 'cover' | 'preview', file: File) {
  const body = new FormData();
  body.set('product_id', productId);
  body.set('kind', kind);
  body.set('file', file);
  const response = await fetch('/api/admin/store/assets', { method: 'POST', body });
  const result = await response.json().catch(() => ({})) as UploadResponse;
  if (!response.ok || !result.path || !result.public_url) throw new Error(result.error ?? 'Image upload failed.');
  return { path: result.path, url: result.public_url };
}

export function ProductImagesEditor({
  productId,
  initialCover,
  initialSocialImage = '',
  initialPreviews,
  ensureProductId,
  onCoverReady,
}: {
  productId?: string;
  initialCover: { path: string; url: string };
  initialSocialImage?: string;
  initialPreviews: Array<Record<string, unknown>>;
  ensureProductId?: () => Promise<string>;
  onCoverReady?: (ready: boolean) => void;
}) {
  const [cover, setCover] = useState<ImageDraft>(() => ({ ...readImage(initialCover as unknown as Record<string, unknown>), path: initialCover.path, url: initialCover.url }));
  const [previews, setPreviews] = useState<ImageDraft[]>(() => initialPreviews.map(readImage));

  const coverReady = Boolean(
    (cover.path && productId && isManagedProductPath(cover.path, productId, 'public'))
      || (!cover.path && isHttpsUrl(cover.url))
      || (cover.path && isHttpsUrl(cover.path) && isHttpsUrl(cover.url)),
  );
  useEffect(() => onCoverReady?.(coverReady), [coverReady, onCoverReady]);

  async function selectImage(kind: 'cover' | 'preview', file: File, index?: number) {
    if (!file.type.startsWith('image/')) {
      const error = 'Choose an image file.';
      if (kind === 'cover') setCover((current) => ({ ...current, error }));
      else if (typeof index === 'number') setPreviews((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, error } : item));
      return;
    }
    const setPending = (pending: boolean, progress: number, error = '') => {
      if (kind === 'cover') setCover((current) => ({ ...current, uploading: pending, progress, error }));
      else if (typeof index === 'number') setPreviews((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, uploading: pending, progress, error } : item));
    };
    setPending(true, 15);
    try {
      const resolvedProductId = productId ?? await ensureProductId?.();
      if (!resolvedProductId) throw new Error('A secure draft could not be prepared for this image.');
      setPending(true, 55);
      const uploaded = await uploadImage(resolvedProductId, kind, file);
      const next = { path: uploaded.path, url: uploaded.url, uploading: false, progress: 100, error: '' };
      if (kind === 'cover') setCover((current) => ({ ...current, ...next }));
      else if (typeof index === 'number') setPreviews((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...next } : item));
    } catch (error) {
      setPending(false, 0, error instanceof Error ? error.message : 'Image upload failed.');
    }
  }

  function addPreview() {
    if (previews.length < 5) setPreviews((current) => [...current, { path: '', url: '', alt: '', uploading: false, progress: 0, error: '' }]);
  }

  return (
    <div className="mt-6">
      <input type="hidden" name="cover_path" value={cover.path || cover.url} readOnly />
      <input type="hidden" name="social_image_path" value={initialSocialImage} readOnly />
      <input type="hidden" name="product_images_json" value={JSON.stringify(previews.map(({ path, url, alt }) => ({ path: path || null, url, alt })))} readOnly />
      <div className="rounded-xl border border-neon-gold/15 bg-neon-gold/5 p-4 text-xs leading-relaxed text-slate-300"><p className="font-semibold text-white">Public visuals only</p><p className="mt-1 text-slate-400">These images are safe to show on the store. Paid files belong in the Buyer delivery section and never use this upload.</p></div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <article className="rounded-2xl border border-white/10 bg-black/15 p-4">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Cover image</p><p className="mt-1 text-xs text-slate-400">Shown first on the product card and page.</p></div><ImagePlus size={18} className="text-neon-gold" /></div>
          <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-space-950/70">{cover.url && isHttpsUrl(cover.url) ? <img src={cover.url} alt={cover.alt || 'Cover preview'} className="h-48 w-full object-cover" /> : <div className="grid h-48 place-items-center text-xs text-slate-600">No cover selected yet</div>}</div>
          <label className="mt-4 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Upload cover</span><input type="file" accept="image/*" disabled={cover.uploading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void selectImage('cover', file); }} className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white disabled:opacity-50" /></label>
          <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Or use an HTTPS image link</span><div className="mt-2 flex items-center gap-2"><Link2 size={15} className="shrink-0 text-slate-500" /><input value={cover.path && !cover.url ? cover.path : cover.url} onChange={(event) => setCover((current) => ({ ...current, path: '', url: event.target.value, error: '' }))} placeholder="https://images.example.com/cover.jpg" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-neon-gold/50" /></div></label>
          <button type="button" onClick={() => setCover((current) => ({ ...current, path: '', url: '', error: '' }))} disabled={cover.uploading || !cover.url} className="mt-3 inline-flex items-center gap-1 rounded-lg border border-red-400/15 px-3 py-2 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-30">Remove cover</button>
          {cover.uploading && <p role="status" className="mt-2 text-xs text-cyan-200"><LoaderCircle size={13} className="mr-1 inline animate-spin" /> Uploading cover… {cover.progress}%</p>}
          {cover.error && <p role="alert" className="mt-2 text-xs text-red-200">{cover.error}</p>}
        </article>

        <article className="rounded-2xl border border-white/10 bg-black/15 p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Preview images</p><p className="mt-1 text-xs text-slate-400">Optional gallery, up to five images.</p></div><span className="rounded-full border border-white/10 px-2 py-1 text-[10px] text-slate-500">{previews.length}/5</span></div><div className="mt-4 space-y-3">{previews.map((image, index) => <div key={index} className="rounded-xl border border-white/10 p-3"><div className="flex gap-3"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-space-950/70">{image.url && isHttpsUrl(image.url) ? <img src={image.url} alt={image.alt || `Preview ${index + 1}`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-[10px] text-slate-700">Image</div>}</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-white">Preview {index + 1}</p><input value={image.url} onChange={(event) => setPreviews((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, path: '', url: event.target.value, error: '' } : item))} placeholder="HTTPS image link or upload below" className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-xs text-white outline-none focus:border-neon-gold/50" /><input value={image.alt} onChange={(event) => setPreviews((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, alt: event.target.value } : item))} placeholder="Short image description" className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-xs text-white outline-none focus:border-neon-gold/50" /></div><button type="button" onClick={() => setPreviews((current) => current.filter((_item, itemIndex) => itemIndex !== index))} disabled={image.uploading} aria-label={`Remove preview ${index + 1}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-red-400/15 text-red-300 hover:bg-red-400/10 disabled:opacity-30"><Trash2 size={13} /></button></div><label className="mt-3 flex items-center gap-2 text-[10px] text-slate-500"><UploadCloud size={13} /><span className="sr-only">Upload preview {index + 1}</span><input type="file" accept="image/*" disabled={image.uploading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void selectImage('preview', file, index); }} className="block min-w-0 flex-1 text-[10px] file:mr-2 file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-white disabled:opacity-50" /></label>{image.uploading && <p className="mt-1 text-[10px] text-cyan-200">Uploading… {image.progress}%</p>}{image.error && <p role="alert" className="mt-1 text-[10px] text-red-200">{image.error}</p>}</div>)}</div><button type="button" onClick={addPreview} disabled={previews.length >= 5} className="tap-target mt-4 inline-flex items-center gap-2 rounded-lg border border-neon-gold/20 px-3 text-xs font-semibold text-neon-gold hover:bg-neon-gold/10 disabled:opacity-40">Add preview image</button></article>
      </div>
    </div>
  );
}
