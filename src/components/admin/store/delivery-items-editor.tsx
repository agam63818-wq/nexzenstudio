'use client';

import { ArrowDown, ArrowUp, FileText, Link2, Plus, Trash2, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { createClient as createSupabaseClient } from '@/lib/supabase/client';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';

type DeliveryType = 'file' | 'text' | 'link' | 'embed';
type AccessMode = 'public_preview' | 'buyer_only' | 'admin_only';
type DeliveryDraft = {
  id?: string;
  item_type: DeliveryType;
  access_mode: AccessMode;
  title: string;
  description: string;
  object_path: string;
  external_url: string;
  text_content: string;
  mime_type: string;
  size_bytes: string;
  uploading: boolean;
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

function draft(value: Record<string, unknown>, index: number): DeliveryDraft {
  const itemType = ['file', 'text', 'link', 'embed'].includes(String(value.item_type)) ? String(value.item_type) as DeliveryType : 'file';
  const accessMode = ['public_preview', 'buyer_only', 'admin_only'].includes(String(value.access_mode)) ? String(value.access_mode) as AccessMode : 'buyer_only';
  return {
    id: typeof value.id === 'string' ? value.id : undefined,
    item_type: itemType,
    access_mode: accessMode,
    title: typeof value.title === 'string' ? value.title : `Delivery item ${index + 1}`,
    description: typeof value.description === 'string' ? value.description : '',
    object_path: typeof value.object_path === 'string' ? value.object_path : '',
    external_url: typeof value.external_url === 'string' ? value.external_url : '',
    text_content: typeof value.text_content === 'string' ? value.text_content : '',
    mime_type: typeof value.mime_type === 'string' ? value.mime_type : '',
    size_bytes: value.size_bytes === null || value.size_bytes === undefined ? '' : String(value.size_bytes),
    uploading: false,
    upload_error: '',
    uploaded_file_name: '',
  };
}

const EMPTY: DeliveryDraft = { item_type: 'file', access_mode: 'buyer_only', title: '', description: '', object_path: '', external_url: '', text_content: '', mime_type: '', size_bytes: '', uploading: false, upload_error: '', uploaded_file_name: '' };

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

export function DeliveryItemsEditor({ productId, initialItems }: { productId?: string; initialItems: Array<Record<string, unknown>> }) {
  const [items, setItems] = useState(() => initialItems.map(draft));
  const update = (index: number, patch: Partial<DeliveryDraft>) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const move = (index: number, direction: -1 | 1) => setItems((current) => { const target = index + direction; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next; });
  const remove = (index: number) => setItems((current) => current.filter((_item, itemIndex) => itemIndex !== index));

  const changeItemType = (index: number, itemType: DeliveryType) => {
    update(index, itemType === 'file' ? { item_type: itemType } : { item_type: itemType, object_path: '', mime_type: '', size_bytes: '', uploaded_file_name: '', upload_error: '' });
  };
  const changeAccessMode = (index: number, accessMode: AccessMode) => {
    update(index, accessMode === 'buyer_only' ? { access_mode: accessMode } : { access_mode: accessMode, object_path: '', mime_type: '', size_bytes: '', uploaded_file_name: '', upload_error: '' });
  };

  async function uploadPrivateFile(index: number, file: File) {
    if (!productId) {
      update(index, { upload_error: 'Save this product as a draft before uploading a private file.' });
      return;
    }
    if (!PRIVATE_MIME.has(file.type.toLowerCase()) || file.size < 1 || file.size > MAX_PRIVATE_DELIVERY_BYTES) {
      update(index, { upload_error: 'This file type or size is not allowed for private delivery.' });
      return;
    }

    const item = items[index];
    update(index, { uploading: true, upload_error: '' });
    try {
      const intentResponse = await fetch('/api/admin/store/assets/upload-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: productId,
          delivery_item_id: item?.id ?? null,
          mime_type: file.type,
          size_bytes: file.size,
        }),
      });
      const intent = await readUploadResponse(intentResponse);
      if (!intent.path || !intent.token || !intent.upload_intent) throw new Error('The server did not return a complete private upload intent.');

      const supabase = createSupabaseClient();
      const { error: storageError } = await supabase.storage
        .from(PRIVATE_BUCKET)
        .uploadToSignedUrl(intent.path, intent.token, file, {
          contentType: file.type,
          cacheControl: '0',
          upsert: false,
        });
      if (storageError) throw new Error(storageError.message);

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
        upload_error: '',
        uploaded_file_name: file.name,
      });
    } catch (error) {
      update(index, { uploading: false, upload_error: error instanceof Error ? error.message : 'Private upload failed.' });
    }
  }

  return <div className="mt-5"><input type="hidden" name="delivery_items_json" value={JSON.stringify(items.map((item) => ({ item_type: item.item_type, access_mode: item.access_mode, title: item.title, description: item.description, object_path: item.object_path || null, external_url: item.external_url, text_content: item.text_content, mime_type: item.mime_type || null, size_bytes: item.size_bytes ? Number(item.size_bytes) : null })))} readOnly /><div className="space-y-3">{items.map((item, index) => <article key={`${index}-${item.title}`} className="rounded-xl border border-white/10 bg-black/15 p-4"><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-neon-purple/10 text-neon-purple">{item.item_type === 'file' ? <FileText size={16} /> : item.item_type === 'link' || item.item_type === 'embed' ? <Link2 size={16} /> : <FileText size={16} />}</span><div className="min-w-0 flex-1"><div className="grid gap-3 sm:grid-cols-2"><label><span className="text-[10px] uppercase tracking-wider text-slate-600">Title</span><input value={item.title} onChange={(event) => update(index, { title: event.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-neon-purple/50" /></label><label><span className="text-[10px] uppercase tracking-wider text-slate-600">Item type</span><select value={item.item_type} onChange={(event) => changeItemType(index, event.target.value as DeliveryType)} className="mt-1 w-full rounded-lg border border-white/10 bg-space-950 px-3 py-2 text-xs text-white outline-none"><option value="file">Private file</option><option value="text">Text content</option><option value="link">Protected link</option><option value="embed">Protected embed</option></select></label><label><span className="text-[10px] uppercase tracking-wider text-slate-600">Access mode</span><select value={item.access_mode} onChange={(event) => changeAccessMode(index, event.target.value as AccessMode)} className="mt-1 w-full rounded-lg border border-white/10 bg-space-950 px-3 py-2 text-xs text-white outline-none"><option value="buyer_only">Buyer only</option><option value="public_preview">Public preview</option><option value="admin_only">Admin only</option></select></label><label><span className="text-[10px] uppercase tracking-wider text-slate-600">Description</span><input value={item.description} onChange={(event) => update(index, { description: event.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-neon-purple/50" /></label></div>{item.item_type === 'file' && <div className="mt-3 grid gap-3 sm:grid-cols-3"><label className="sm:col-span-2"><span className="text-[10px] uppercase tracking-wider text-slate-600">Private object path</span><input value={item.object_path} readOnly aria-readonly="true" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 font-mono text-xs text-white outline-none" />{item.uploaded_file_name && <span className="mt-1 block text-[10px] text-emerald-200">Uploaded: {item.uploaded_file_name}</span>}</label><label><span className="text-[10px] uppercase tracking-wider text-slate-600">MIME type</span><input value={item.mime_type} readOnly aria-readonly="true" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none" /></label><label><span className="text-[10px] uppercase tracking-wider text-slate-600">Size bytes</span><input value={item.size_bytes} readOnly aria-readonly="true" inputMode="numeric" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none" /></label>{item.access_mode === 'buyer_only' && <label className="sm:col-span-3"><span className="text-[10px] uppercase tracking-wider text-slate-600">Upload buyer-only file</span><input type="file" accept={Array.from(PRIVATE_MIME).join(',')} disabled={!productId || item.uploading} onChange={(event) => { const selected = event.target.files?.[0]; event.target.value = ''; if (selected) void uploadPrivateFile(index, selected); }} className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white disabled:opacity-50" />{item.uploading && <span role="status" className="mt-1 flex items-center gap-1 text-[10px] text-cyan-200"><UploadCloud size={12} /> Uploading and verifying private object…</span>}{!productId && <span className="mt-1 block text-[10px] text-slate-600">Save the product as a draft before uploading its private file.</span>}{item.upload_error && <span role="alert" className="mt-1 block text-[10px] leading-relaxed text-red-200">{item.upload_error}</span>}</label>}</div>}{(item.item_type === 'link' || item.item_type === 'embed') && <label className="mt-3 block"><span className="text-[10px] uppercase tracking-wider text-slate-600">External URL</span><input value={item.external_url} onChange={(event) => update(index, { external_url: event.target.value })} placeholder="https://…" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-neon-purple/50" /></label>}{item.item_type === 'text' && <label className="mt-3 block"><span className="text-[10px] uppercase tracking-wider text-slate-600">Text content</span><textarea value={item.text_content} onChange={(event) => update(index, { text_content: event.target.value })} rows={4} className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-neon-purple/50" /></label>}</div><div className="flex shrink-0 gap-1"><button type="button" onClick={() => move(index, -1)} disabled={index === 0 || item.uploading} aria-label={`Move delivery item ${index + 1} up`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-500 hover:bg-white/10 disabled:opacity-30"><ArrowUp size={13} /></button><button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1 || item.uploading} aria-label={`Move delivery item ${index + 1} down`} className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-500 hover:bg-white/10 disabled:opacity-30"><ArrowDown size={13} /></button><button type="button" onClick={() => remove(index)} disabled={item.uploading} aria-label={`Remove delivery item ${index + 1}`} className="grid h-8 w-8 place-items-center rounded-lg border border-red-400/15 text-red-300 hover:bg-red-400/10 disabled:opacity-30"><Trash2 size={13} /></button></div></div></article>)}</div><button type="button" onClick={() => setItems((current) => [...current, { ...EMPTY, title: `Delivery item ${current.length + 1}` }])} className="tap-target mt-4 inline-flex items-center gap-2 rounded-lg border border-neon-cyan/20 px-3 text-xs font-semibold text-neon-cyan hover:bg-neon-cyan/10"><Plus size={14} /> Add delivery item</button>{items.length === 0 && <p className="mt-3 text-xs text-slate-600">No delivery items yet. Add one before publishing.</p>}</div>;
}
