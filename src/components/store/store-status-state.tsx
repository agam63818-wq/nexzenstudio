'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Clock3, LockKeyhole, RefreshCw } from 'lucide-react';

export function StoreErrorState({ title = 'This store view needs another try.', description = 'The store could not load this view right now. Your account and existing purchases are unchanged.', reset }: { title?: string; description?: string; reset: () => void }) {
  return <section className="relative overflow-hidden"><div className="mx-auto max-w-2xl px-4 py-16 md:px-8 md:py-24"><div className="rounded-[2rem] border border-red-400/20 bg-space-900/80 p-8 text-center shadow-glass-lg sm:p-12"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-red-400/25 bg-red-400/10 text-red-200"><AlertTriangle size={22} /></span><h1 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">{title}</h1><p className="mt-3 text-sm leading-relaxed text-slate-400">{description}</p><div className="mt-7 flex flex-wrap justify-center gap-3"><button type="button" onClick={reset} className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white"><RefreshCw size={15} /> Try again</button><Link href="/store" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200"><ArrowLeft size={15} /> Back to store</Link></div></div></div></section>;
}

export function StoreLoadingState({ variant = 'catalog' }: { variant?: 'catalog' | 'detail' | 'checkout' | 'library' }) {
  const wide = variant === 'catalog' || variant === 'detail';
  return <section className="relative overflow-hidden"><div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12"><div className="h-8 w-36 animate-pulse rounded-full bg-white/10" /><div className={`mt-8 grid gap-6 ${wide ? 'lg:grid-cols-2' : 'max-w-2xl'}`}><div className="h-72 animate-pulse rounded-[2rem] bg-white/[0.05]" /><div className="h-72 animate-pulse rounded-[2rem] bg-white/[0.05]" /></div><div className="mt-8 grid gap-4 sm:grid-cols-3"><div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" /><div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" /><div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" /></div></div></section>;
}


export function PurchasesComingSoonState({ compact = false }: { compact?: boolean }) {
  return <div role="status" className={`rounded-2xl border border-amber-400/20 bg-amber-400/5 text-amber-100 ${compact ? 'p-4' : 'p-6 sm:p-8'}`}><div className="flex items-start gap-3"><Clock3 size={18} className="mt-0.5 shrink-0 text-amber-200" /><div><h2 className={`${compact ? 'text-sm' : 'text-xl'} font-bold text-white`}>Purchases coming soon</h2><p className="mt-2 text-sm leading-relaxed text-amber-100/75">The catalog is open for browsing, but checkout, payments, downloads and library access are not enabled yet.</p></div></div></div>;
}

export function StoreDisabledState() {
  return <section className="relative overflow-hidden"><div className="mx-auto max-w-2xl px-4 py-16 md:px-8 md:py-24"><div className="rounded-[2rem] border border-white/10 bg-space-900/80 p-8 text-center shadow-glass-lg sm:p-12"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/[0.04] text-slate-300"><LockKeyhole size={22} /></span><h1 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">Digital Store is temporarily unavailable</h1><p className="mt-3 text-sm leading-relaxed text-slate-400">Store access is disabled until the database and payment integrations have completed release verification.</p><Link href="/" className="mt-7 inline-flex tap-target items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200"><ArrowLeft size={15} /> Back home</Link></div></div></section>;
}

export function StoreDiagnosticState({ description }: { description: string }) {
  return <section className="relative overflow-hidden"><div className="mx-auto max-w-2xl px-4 py-16 md:px-8 md:py-24"><div className="rounded-[2rem] border border-amber-400/20 bg-space-900/80 p-8 text-center shadow-glass-lg sm:p-12"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-200"><AlertTriangle size={22} /></span><h1 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">Digital Store is not connected</h1><p className="mt-3 text-sm leading-relaxed text-slate-400">{description}</p><div className="mt-7 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => window.location.reload()} className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 text-sm font-bold text-white"><RefreshCw size={15} /> Try again</button><Link href="/store" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200"><ArrowLeft size={15} /> Reload store</Link></div></div></div></section>;
}
