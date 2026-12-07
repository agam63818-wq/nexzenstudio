/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { Edit3, Eye, EyeOff, Package, Plus, Trash2 } from 'lucide-react';
import { deleteProduct, setProductStatus } from '@/app/admin/(dashboard)/store/product-actions';
import { StoreFormButton } from '@/components/admin/store/store-form-button';
import { ConfirmActionButton } from '@/components/admin/store/confirm-action-button';

export type LiveProductRow = {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  price_paise: number;
  cover_path: string | null;
  cover_url?: string | null;
  status: 'draft' | 'published' | 'archived';
};

function formatINR(paise: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(paise) / 100);
}

function StatusPill({ status }: { status: LiveProductRow['status'] }) {
  const label = status === 'archived' ? 'Hidden' : status === 'published' ? 'Published' : 'Draft';
  const styles = status === 'published' ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20' : status === 'draft' ? 'bg-amber-400/10 text-amber-200 ring-amber-400/20' : 'bg-slate-400/10 text-slate-300 ring-slate-400/20';
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${styles}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{label}</span>;
}

export function LiveProductManager({ products }: { products: LiveProductRow[] }) {
  return <div className="mt-6 overflow-hidden rounded-2xl glass"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">Your products</p><p className="mt-1 text-xs text-slate-500">A simple view of what is visible in your store.</p></div><Link href="/admin/store/products/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white"><Plus size={15} /> Add product</Link></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-sm"><caption className="sr-only">Products with price, status and actions</caption><thead><tr className="border-b border-white/10 bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Product</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody>{products.map((product) => { const nextStatus = product.status === 'published' ? 'archived' : 'published'; const showing = product.status === 'published'; return <tr key={product.id} className="border-b border-white/5 hover:bg-white/[0.03]"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-space-950/70">{product.cover_url ? <img src={product.cover_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-700"><Package size={18} /></div>}</div><div className="min-w-0"><p className="truncate font-medium text-white">{product.title}</p><p className="mt-1 truncate text-xs text-slate-600">{product.category ?? 'No category'} · /p/{product.slug}</p></div></div></td><td className="px-5 py-4 font-display font-semibold text-slate-200">{formatINR(Number(product.price_paise))}</td><td className="px-5 py-4"><StatusPill status={product.status} /></td><td className="px-5 py-4"><div className="flex justify-end gap-2"><Link href={`/admin/store/products/${product.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10"><Edit3 size={13} /> Edit</Link><form action={setProductStatus.bind(null, product.id, nextStatus)}><StoreFormButton pendingLabel={showing ? 'Hiding…' : 'Showing…'} className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs ${showing ? 'border-amber-400/20 text-amber-200 hover:bg-amber-400/10' : 'border-emerald-400/20 text-emerald-200 hover:bg-emerald-400/10'}`}>{showing ? <EyeOff size={13} /> : <Eye size={13} />}{showing ? 'Hide on store' : 'Show on store'}</StoreFormButton></form><form action={deleteProduct.bind(null, product.id)}><ConfirmActionButton pendingLabel="Deleting…" title="Delete this product?" message="We will check orders, purchases, access records, bundle links, page links and coupons first. Protected products are not deleted; you will get a clear explanation." className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-400/20 px-3 text-xs text-red-300 hover:bg-red-400/10"><Trash2 size={13} /> Delete</ConfirmActionButton></form></div></td></tr>; })}</tbody></table></div>{products.length === 0 && <div className="p-12 text-center"><Package size={26} className="mx-auto text-slate-700" /><p className="mt-3 text-sm text-slate-400">No products have been created yet.</p><Link href="/admin/store/products/new" className="mt-4 inline-flex text-sm font-semibold text-neon-cyan">Add your first product</Link></div>}</div>;
}
