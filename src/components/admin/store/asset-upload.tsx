'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, UploadCloud } from 'lucide-react';

type DeliveryChoice = { id: string; title: string };

export function StoreAssetUpload({ productId, deliveryItems, allowPrivateDelivery = false }: { productId: string; deliveryItems: DeliveryChoice[]; allowPrivateDelivery?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<'cover' | 'social' | 'paid_delivery'>('cover');
  const [deliveryItemId, setDeliveryItemId] = useState(deliveryItems[0]?.id ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return setMessage('Choose a file first.');
    if (kind === 'paid_delivery' && !deliveryItemId) return setMessage('Choose a buyer-only file delivery item.');
    const body = new FormData();
    body.set('product_id', productId);
    body.set('kind', kind);
    body.set('delivery_item_id', deliveryItemId);
    body.set('file', file);
    setPending(true);
    setMessage('Uploading through the server-controlled bucket boundary…');
    try {
      const response = await fetch('/api/admin/store/assets', { method: 'POST', body });
      const result = (await response.json()) as { error?: string; path?: string };
      if (!response.ok) throw new Error(result.error ?? 'Upload failed.');
      setMessage(`Uploaded safely to ${kind === 'paid_delivery' ? 'private delivery' : 'public visual'} storage.`);
      setFile(null);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={upload} className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-cyan/10 text-neon-cyan"><ImagePlus size={18} /></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">Server-controlled assets</p><h2 className="mt-1 font-display text-lg font-bold text-white">Upload product assets</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Catalog admins can upload public visuals and buyer-only delivery files through the server-controlled bucket boundary. Checkout, payments and buyer downloads remain separately gated.</p></div></div><div className="mt-5 grid gap-4 sm:grid-cols-3"><label><span className="text-[10px] uppercase tracking-wider text-slate-500">Asset kind</span><select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} className="mt-2 w-full rounded-xl border border-white/10 bg-space-950 px-3 py-3 text-sm text-white outline-none"><option value="cover">Public cover image</option><option value="social">Public social image</option>{allowPrivateDelivery && <option value="paid_delivery">Private buyer-only delivery</option>}</select></label>{kind === 'paid_delivery' && allowPrivateDelivery ? <label><span className="text-[10px] uppercase tracking-wider text-slate-500">Buyer-only file item</span><select value={deliveryItemId} onChange={(event) => setDeliveryItemId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-space-950 px-3 py-3 text-sm text-white outline-none"><option value="">Choose item</option>{deliveryItems.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label> : <div className="hidden sm:block" /> }<label className="sm:col-span-1"><span className="text-[10px] uppercase tracking-wider text-slate-500">File</span><input type="file" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" /></label></div><div className="mt-5 flex flex-wrap items-center gap-3"><button disabled={pending} className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-bold text-white disabled:opacity-50"><UploadCloud size={15} /> {pending ? 'Uploading…' : 'Upload safely'}</button>{message && <p role="status" className="text-xs text-slate-400">{message}</p>}</div></form>;
}
