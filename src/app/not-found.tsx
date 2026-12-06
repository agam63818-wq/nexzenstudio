import Link from 'next/link';
import { ArrowRight, Home, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(155,109,255,0.14),transparent_72%)]" />
      <div className="relative mx-auto flex min-h-[55vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center md:px-8">
        <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-neon-cyan"><SearchX size={24} /></span>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple">NexZen Store</p>
        <h1 className="mt-3 font-display text-4xl font-black tracking-tight text-white sm:text-5xl">That page is not available.</h1>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-500">This route may have been archived from the public storefront, unpublished or never existed. The published catalog remains available from the Store.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/store" className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white"><ArrowRight size={15} /> Browse the Store</Link>
          <Link href="/" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200"><Home size={15} /> Go home</Link>
        </div>
      </div>
    </section>
  );
}
