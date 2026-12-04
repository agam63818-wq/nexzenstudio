import Link from 'next/link';
import { Archive, CheckCircle2, Edit3, Package, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { deleteProduct, setProductStatus } from '@/app/admin/(dashboard)/store/product-actions';
import { StoreFormButton } from '@/components/admin/store/store-form-button';

export type LiveProductRow = {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  product_kind: string;
  price_paise: number;
  delivery_label: string | null;
  status: 'draft' | 'published' | 'archived';
};

function formatINR(paise: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(paise) / 100);
}

function StatusPill({ status }: { status: LiveProductRow['status'] }) {
  const styles = status === 'published' ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20' : status === 'draft' ? 'bg-amber-400/10 text-amber-200 ring-amber-400/20' : 'bg-slate-400/10 text-slate-400 ring-slate-400/20';
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ring-1 ${styles}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{status}</span>;
}

export function LiveProductManager({ products }: { products: LiveProductRow[] }) {
  return <div className="mt-6 overflow-hidden rounded-2xl glass"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">Database catalog</p><p className="mt-1 text-xs text-slate-500">These rows are live from the reconciled store schema.</p></div><Link href="/admin/store/products/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white"><Plus size={15} /> New product</Link></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse text-sm"><thead><tr className="border-b border-white/10 bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Product</th><th className="px-5 py-3">Kind</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Delivery</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody>{products.map((product) => <tr key={product.id} className="border-b border-white/5 hover:bg-white/[0.03]"><td className="px-5 py-4"><p className="font-medium text-white">{product.title}</p><p className="mt-1 text-xs text-slate-600">/p/{product.slug} · {product.category ?? 'Uncategorised'}</p></td><td className="px-5 py-4 text-xs capitalize text-slate-400">{product.product_kind}</td><td className="px-5 py-4"><StatusPill status={product.status} /></td><td className="px-5 py-4 font-display font-semibold text-slate-200">{formatINR(Number(product.price_paise))}</td><td className="px-5 py-4 text-xs text-slate-500">{product.delivery_label ?? '—'}</td><td className="px-5 py-4"><div className="flex justify-end gap-2"><Link href={`/admin/store/products/${product.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10"><Edit3 size={13} /> Edit</Link>{product.status === 'published' ? <form action={setProductStatus.bind(null, product.id, 'archived')}><StoreFormButton pendingLabel="Archiving…" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/20 px-3 text-xs text-amber-200 hover:bg-amber-400/10"><Archive size={13} /> Archive</StoreFormButton></form> : <form action={setProductStatus.bind(null, product.id, 'published')}><StoreFormButton pendingLabel="Publishing…" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-400/20 px-3 text-xs text-emerald-200 hover:bg-emerald-400/10"><CheckCircle2 size={13} /> Publish</StoreFormButton></form>}{product.status === 'archived' && <form action={setProductStatus.bind(null, product.id, 'draft')}><StoreFormButton pendingLabel="Restoring…" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-slate-400 hover:bg-white/10"><RotateCcw size={13} /> Draft</StoreFormButton></form>}<form action={deleteProduct.bind(null, product.id)}><StoreFormButton pendingLabel="Deleting…" confirmMessage="Delete this product if it has no references? This cannot be undone." className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-400/20 px-3 text-xs text-red-300 hover:bg-red-400/10"><Trash2 size={13} /> Delete</StoreFormButton></form></div></td></tr>)}</tbody></table></div>{products.length === 0 && <div className="p-12 text-center"><Package size={26} className="mx-auto text-slate-700" /><p className="mt-3 text-sm text-slate-400">No products have been created.</p></div>}</div>;
}
