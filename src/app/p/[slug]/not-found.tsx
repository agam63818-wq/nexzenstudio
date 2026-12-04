import Link from 'next/link';
import { ArrowLeft, PackageSearch } from 'lucide-react';

export default function ProductNotFound() {
  return <section className="mx-auto max-w-2xl px-4 py-16 text-center md:px-8 md:py-24"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400"><PackageSearch size={22} /></span><h1 className="mt-5 font-display text-2xl font-bold text-white">Product not found</h1><p className="mt-3 text-sm leading-relaxed text-slate-500">This product may be unpublished, archived or the link may be out of date.</p><Link href="/store" className="tap-target mt-7 inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white"><ArrowLeft size={15} /> Browse the store</Link></section>;
}
