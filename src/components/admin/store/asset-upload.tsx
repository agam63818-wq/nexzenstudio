'use client';

import { useState } from 'react';
import { ImagePlus, UploadCloud } from 'lucide-react';

type UploadResponse = { ok?: boolean; error?: string };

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

export function StoreAssetUpload({ productId }: { productId: string }) {
  const [kind, setKind] = useState<'cover' | 'social'>('cover');
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return setMessage('Choose a file first.');
    setPending(true);
    setMessage('Uploading through the server-controlled bucket boundary…');
    try {
      const body = new FormData();
      body.set('product_id', productId);
      body.set('kind', kind);
      body.set('file', file);
      const response = await fetch('/api/admin/store/assets', { method: 'POST', body });
      await readUploadResponse(response);
      setMessage(`Uploaded safely. Save the product to attach this ${kind} visual.`);
      setFile(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={upload} className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon-cyan/10 text-neon-cyan"><ImagePlus size={18} /></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Server-controlled assets</p><h2 className="mt-1 font-display text-lg font-bold text-white">Upload public product visuals</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Cover and social images are public visual assets. Buyer-only files are uploaded from their delivery item row and remain in store-private.</p></div></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><label><span className="text-[10px] uppercase tracking-wider text-slate-500">Asset kind</span><select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} className="mt-2 w-full rounded-xl border border-white/10 bg-space-950 px-3 py-3 text-sm text-white outline-none"><option value="cover">Public cover image</option><option value="social">Public social image</option></select></label><label><span className="text-[10px] uppercase tracking-wider text-slate-500">File</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" /></label></div><div className="mt-5 flex flex-wrap items-center gap-3"><button disabled={pending} className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-bold text-white disabled:opacity-50"><UploadCloud size={15} /> {pending ? 'Uploading…' : 'Upload visual'}</button>{message && <p role="status" className="text-xs text-slate-400">{message}</p>}</div></form>;
}
