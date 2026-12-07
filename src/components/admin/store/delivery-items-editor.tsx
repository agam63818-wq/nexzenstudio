'use client';

import { ArrowDown, ArrowUp, ExternalLink, FileArchive, FileText, Link2, Plus, Trash2, UploadCloud } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createClient as createSupabaseClient } from '@/lib/supabase/client';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import { isManagedProductPath } from '@/lib/store/rules';
import { isHttpsUrl } from '@/lib/store/url-policy';

type DeliveryType = 'file' | 'text' | 'link' | 'embed';
type DeliveryDraft = {
  id?: string;
  item_type: DeliveryType;
  access_mode: 'buyer_only';
  title: string;
  description: string;
  object_path: string;
  external_url: string;
  text_content: string;
  mime_type: string;
  size_bytes: string;
  uploading: boolean;
  upload_progress: number;
  upload_error: string;
  uploaded_file_name: string;
};

type UploadResponse = {
  ok?: boolean;
  error?: string;
  path?: string;
  token?: string;
  upload_intent?: string;
  mime_type?: string;
  size_bytes?: number;
};

const DELIVERY_TYPES: DeliveryType[] = ['file', 'text', 'link', 'embed'];

function draft(value: Record<string, unknown>, index: number): DeliveryDraft {
  const rawType = typeof value.item_type === 'string' ? value.item_type : '';
  const itemType = DELIVERY_TYPES.includes(rawType as DeliveryType)
    ? rawType as DeliveryType
    : value.external_url
      ? 'link'
      : 'file';
  return {
    id: typeof value.id === 'string' ? value.id : undefined,
    item_type: itemType,
    access_mode: 'buyer_only',
    title: typeof value.title === 'string' ? value.title : `Delivery item ${index + 1}`,
    description: typeof value.description === 'string' ? value.description : '',
    object_path: typeof value.object_path === 'string' ? value.object_path : '',
    external_url: typeof value.external_url === 'string' ? value.external_url : '',
    text_content: typeof value.text_content === 'string' ? value.text_content : '',
    mime_type: typeof value.mime_type === 'string' ? value.mime_type : '',
    size_bytes: value.size_bytes === null || value.size_bytes === undefined ? '' : String(value.size_bytes),
    uploading: false,
    upload_progress: 0,
    upload_error: '',
    uploaded_file_name: '',
  };
}

const EMPTY: DeliveryDraft = {
  item_type: 'file',
  access_mode: 'buyer_only',
  title: '',
  description: '',
  object_path: '',
  external_url: '',
  text_content: '',
  mime_type: '',
  size_bytes: '',
  uploading: false,
  upload_progress: 0,
  upload_error: '',
  uploaded_file_name: '',
};

async function readUploadResponse(response: Response) {
  const raw = await response.text();
  let result: UploadResponse = {};
  if (raw.trim()) {
    try {
      result = JSON.parse(raw) as UploadResponse;
    } catch {
      throw new Error(`Upload failed (HTTP ${response.status}): ${raw.trim().slice(0, 240)}`);
    }
  }
  if (!response.ok) throw new Error(result.error ?? `Upload failed (HTTP ${response.status}).`);
  return result;
}

function isDeliveryReady(item: DeliveryDraft, productId?: string) {
  if (!item.title.trim() || item.title.length > 160 || item.uploading) return false;
  if (item.item_type === 'file') {
    const size = Number(item.size_bytes);
    return Boolean(
      productId
        && item.object_path
        && isManagedProductPath(item.object_path, productId, 'private')
        && PRIVATE_MIME.has(item.mime_type.trim().toLowerCase())
        && Number.isInteger(size)
        && size >= 1
        && size <= MAX_PRIVATE_DELIVERY_BYTES,
    );
  }
  if (item.item_type === 'text') return Boolean(item.text_content.trim());
  return isHttpsUrl(item.external_url);
}

export function DeliveryItemsEditor({
  productId,
  initialItems,
  ensureProductId,
  onReadyChange,
}: {
  productId?: string;
  initialItems: Array<Record<string, unknown>>;
  ensureProductId?: () => Promise<string>;
  onReadyChange?: (ready: boolean) => void;
}) {
  const [items, setItems] = useState(() => initialItems.map(draft));
  const update = (index: number, patch: Partial<DeliveryDraft>) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const move = (index: number, direction: -1 | 1) => setItems((current) => {
    const target = index + direction;
    if (target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const remove = (index: number) => setItems((current) => current.filter((_item, itemIndex) => itemIndex !== index));

  // The server validates every retained buyer-only row. Reporting `some`
  // here used to let the UI say "Ready" while another row would make publish
  // fail, so readiness deliberately mirrors the server's all-items rule.
  const ready = items.length > 0 && items.length <= 50 && items.every((item) => isDeliveryReady(item, productId));

  useEffect(() => onReadyChange?.(ready), [onReadyChange, ready]);

  async function uploadPrivateFile(index: number, file: File) {
    if (!PRIVATE_MIME.has(file.type.toLowerCase()) || file.size < 1 || file.size > MAX_PRIVATE_DELIVERY_BYTES) {
      update(index, { upload_error: 'This file type or size is not allowed for buyer delivery.' });
      return;
    }

    const item = items[index];
    update(index, { uploading: true, upload_progress: 10, upload_error: '' });
    try {
      const resolvedProductId = productId ?? await ensureProductId?.();
      if (!resolvedProductId) throw new Error('A secure draft could not be prepared for this upload. Try saving the draft first.');
      update(index, { upload_progress: 25 });
      const intentResponse = await fetch('/api/admin/store/assets/upload-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: resolvedProductId,
          delivery_item_id: item?.id ?? null,
          mime_type: file.type,
          size_bytes: file.size,
        }),
      });
      const intent = await readUploadResponse(intentResponse);
      if (!intent.path || !intent.token || !intent.upload_intent) throw new Error('The server did not return a complete private upload intent.');

      const supabase = createSupabaseClient();
      update(index, { upload_progress: 45 });
      const { error: storageError } = await supabase.storage
        .from(PRIVATE_BUCKET)
        .uploadToSignedUrl(intent.path, intent.token, file, {
          contentType: file.type,
          cacheControl: '0',
          upsert: false,
        });
      if (storageError) throw new Error(storageError.message);

      update(index, { upload_progress: 80 });
      const completionResponse = await fetch('/api/admin/store/assets/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_intent: intent.upload_intent }),
      });
      const completed = await readUploadResponse(completionResponse);
      if (!completed.path || !completed.mime_type || !Number.isInteger(completed.size_bytes)) throw new Error('The server did not return verified private file metadata.');
      update(index, {
        object_path: completed.path,
        mime_type: completed.mime_type,
        size_bytes: String(completed.size_bytes),
        uploading: false,
        upload_progress: 100,
        upload_error: '',
        uploaded_file_name: file.name,
        item_type: 'file',
        text_content: '',
        external_url: '',
      });
    } catch (error) {
      update(index, { uploading: false, upload_progress: 0, upload_error: error instanceof Error ? error.message : 'Private upload failed.' });
    }
  }

  function changeType(index: number, itemType: DeliveryType) {
    if (itemType === 'file') {
      update(index, { item_type: itemType, external_url: '', text_content: '', upload_error: '' });
    } else if (itemType === 'text') {
      update(index, { item_type: itemType, object_path: '', external_url: '', mime_type: '', size_bytes: '', uploaded_file_name: '', upload_error: '' });
    } else {
      update(index, { item_type: itemType, object_path: '', text_content: '', mime_type: '', size_bytes: '', uploaded_file_name: '', upload_error: '' });
    }
  }

  // Storage metadata is intentionally not rendered for owners; it stays in the
  // hidden payload and is verified again on the server.
  return (
    <div className="mt-6">
      <input type="hidden" name="delivery_items_json" value={JSON.stringify(items.map((item) => ({ id: item.id, item_type: item.item_type, access_mode: item.access_mode, title: item.title, description: item.description, object_path: item.object_path || null, external_url: item.item_type === 'link' || item.item_type === 'embed' ? item.external_url : null, text_content: item.item_type === 'text' ? item.text_content : null, mime_type: item.mime_type || null, size_bytes: item.size_bytes ? Number(item.size_bytes) : null })))} readOnly />
      <div className="rounded-xl border border-neon-cyan/15 bg-neon-cyan/5 p-4 text-xs leading-relaxed text-slate-300">
        <p className="font-semibold text-white">What will the buyer receive?</p>
        <p className="mt-1 text-slate-400">Choose a private file, text, embed or secure HTTPS link. Technical storage details are checked automatically and stay hidden.</p>
      </div>
      <div className="mt-4 space-y-3">
        {items.map((item, index) => (
          <article key={`${index}-${item.id ?? item.title}`} className="rounded-xl border border-white/10 bg-black/15 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-neon-purple/10 text-neon-purple">{item.item_type === 'file' ? <FileText size={16} /> : item.item_type === 'text' ? <FileArchive size={16} /> : <Link2 size={16} />}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Delivery item {index + 1}</p>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(index, -1)} disabled={index === 0 || item.uploading} aria-label={`Move delivery item ${index + 1} up`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-500 hover:bg-white/10 disabled:opacity-30"><ArrowUp size={13} /></button>
                    <button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1 || item.uploading} aria-label={`Move delivery item ${index + 1} down`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-500 hover:bg-white/10 disabled:opacity-30"><ArrowDown size={13} /></button>
                    <button type="button" onClick={() => remove(index)} disabled={item.uploading} aria-label={`Remove delivery item ${index + 1}`} className="grid h-8 w-8 place-items-center rounded-lg border border-red-400/15 text-red-300 hover:bg-red-400/10 disabled:opacity-30"><Trash2 size={13} /></button>
                  </div>
                </div>
                <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Name buyers will see</span><input value={item.title} onChange={(event) => update(index, { title: event.target.value })} placeholder="Workbook PDF" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-neon-purple/50" /></label>
                <div className="mt-3 grid gap-2 sm:grid-cols-4" role="group" aria-label={`Delivery method for item ${index + 1}`}>
                  <button type="button" onClick={() => changeType(index, 'file')} className={`rounded-xl border px-3 py-3 text-left text-xs ${item.item_type === 'file' ? 'border-neon-purple/60 bg-neon-purple/10 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><span className="flex items-center gap-2 font-semibold"><UploadCloud size={14} /> File</span><span className="mt-1 block text-[10px] text-slate-500">Private upload</span></button>
                  <button type="button" onClick={() => changeType(index, 'text')} className={`rounded-xl border px-3 py-3 text-left text-xs ${item.item_type === 'text' ? 'border-neon-gold/60 bg-neon-gold/10 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><span className="flex items-center gap-2 font-semibold"><FileArchive size={14} /> Text</span><span className="mt-1 block text-[10px] text-slate-500">Show after access</span></button>
                  <button type="button" onClick={() => changeType(index, 'link')} className={`rounded-xl border px-3 py-3 text-left text-xs ${item.item_type === 'link' ? 'border-neon-cyan/60 bg-neon-cyan/10 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><span className="flex items-center gap-2 font-semibold"><Link2 size={14} /> Link</span><span className="mt-1 block text-[10px] text-slate-500">HTTPS only</span></button>
                  <button type="button" onClick={() => changeType(index, 'embed')} className={`rounded-xl border px-3 py-3 text-left text-xs ${item.item_type === 'embed' ? 'border-neon-pink/60 bg-neon-pink/10 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><span className="flex items-center gap-2 font-semibold"><Link2 size={14} /> Embed</span><span className="mt-1 block text-[10px] text-slate-500">HTTPS only</span></button>
                </div>
                {item.item_type === 'file' ? <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">File</span><input type="file" accept={Array.from(PRIVATE_MIME).join(',')} disabled={item.uploading} onChange={(event) => { const selected = event.target.files?.[0]; event.target.value = ''; if (selected) void uploadPrivateFile(index, selected); }} className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white disabled:opacity-50" />{item.uploaded_file_name && <span className="mt-2 block text-xs text-emerald-200">Ready: {item.uploaded_file_name}</span>}{item.object_path && !item.uploaded_file_name && <span className="mt-2 block text-xs text-emerald-200">Existing verified file ready</span>}{item.uploading && <span role="status" className="mt-2 block text-[10px] text-cyan-200"><UploadCloud size={12} className="mr-1 inline" /> Uploading and checking securely… {item.upload_progress}%<span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-neon-gradient transition-all" style={{ width: `${item.upload_progress}%` }} /></span></span>}</label> : item.item_type === 'text' ? <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Text content</span><textarea value={item.text_content} onChange={(event) => update(index, { text_content: event.target.value })} rows={4} placeholder="Write the buyer-only text content." className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm leading-relaxed text-white outline-none focus:border-neon-gold/50" /></label> : <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">HTTPS {item.item_type === 'embed' ? 'embed' : 'download'} link</span><div className="mt-2 flex gap-2"><input value={item.external_url} onChange={(event) => update(index, { external_url: event.target.value, upload_error: '' })} placeholder="https://downloads.example.com/your-file" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-neon-cyan/50" /><button type="button" onClick={() => { if (isHttpsUrl(item.external_url)) window.open(item.external_url, '_blank', 'noopener,noreferrer'); else update(index, { upload_error: 'Enter a valid HTTPS link before testing it.' }); }} className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 px-3 text-xs text-slate-200 hover:bg-white/10"><ExternalLink size={13} /> Test link</button></div></label>}
                <label className="mt-3 block"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Optional buyer instructions</span><textarea value={item.description} onChange={(event) => update(index, { description: event.target.value })} rows={2} placeholder="Tell buyers how to open or use this file." className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm leading-relaxed text-white outline-none focus:border-neon-purple/50" /></label>
                {item.upload_error && <p role="alert" className="mt-2 text-xs leading-relaxed text-red-200">{item.upload_error}</p>}
              </div>
            </div>
          </article>
        ))}
      </div>
      <button type="button" onClick={() => setItems((current) => [...current, { ...EMPTY, title: `Delivery item ${current.length + 1}` }])} disabled={items.length >= 50} className="tap-target mt-4 inline-flex items-center gap-2 rounded-lg border border-neon-cyan/20 px-3 text-xs font-semibold text-neon-cyan hover:bg-neon-cyan/10 disabled:opacity-40"><Plus size={14} /> Add delivery item</button>
      {items.length === 0 && <p className="mt-3 text-xs text-slate-600">Add at least one item before publishing.</p>}
    </div>
  );
}
