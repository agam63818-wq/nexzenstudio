import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { StoreHeader } from '@/components/store/store-header';

export const metadata: Metadata = {
  title: 'My Library',
  description: 'Secure access to your NexZen Studio digital purchases.',
  robots: { index: false, follow: false },
};

export default function MyPurchasesPage() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(0,229,255,0.1),transparent_70%)]" />
      <div className="relative mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        <StoreHeader compact />
        <div className="mx-auto mt-10 max-w-2xl rounded-[2rem] border border-white/10 bg-space-900/80 p-6 text-center shadow-glass-lg backdrop-blur-xl sm:p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-neon-cyan/25 bg-neon-cyan/10 text-neon-cyan shadow-neon-sm"><LockKeyhole size={26} /></div>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500"><Sparkles size={12} className="text-neon-purple" /> Private library</p>
          <h1 className="mt-4 font-display text-3xl font-black tracking-tight text-white sm:text-4xl">Your purchased tools, in one calm place.</h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">The secure purchase history and entitlement flow is mapped here. Authentication, verified payments and protected downloads will be connected after the Phase 1 visual approval.</p>
          <div className="mt-7 grid gap-3 text-left sm:grid-cols-3">
            {[
              ['01', 'Verified access'],
              ['02', 'Private delivery'],
              ['03', 'Your library'],
            ].map(([number, label]) => <div key={number} className="rounded-2xl border border-white/10 bg-black/10 p-4"><span className="font-mono text-xs text-neon-cyan">{number}</span><p className="mt-3 text-sm font-semibold text-white">{label}</p></div>)}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/store" className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 font-bold text-white shadow-neon-md transition hover:shadow-neon-lg">Explore the store <ArrowRight size={16} /></Link>
            <span className="tap-target inline-flex items-center gap-2 rounded-full border border-white/10 px-4 text-xs text-slate-500"><ShieldCheck size={14} /> Secure access planned</span>
          </div>
        </div>
      </div>
    </section>
  );
}
