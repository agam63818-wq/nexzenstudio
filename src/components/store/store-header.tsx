import Link from 'next/link';
import { ArrowRight, LockKeyhole, Sparkles } from 'lucide-react';

export function StoreHeader({ compact = false, purchasesEnabled = true, testCheckoutEnabled = false }: { compact?: boolean; purchasesEnabled?: boolean; testCheckoutEnabled?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[2rem] border border-white/10 bg-space-900/75 shadow-glass-lg backdrop-blur-xl ${compact ? 'p-5 sm:p-7' : 'p-6 sm:p-10 lg:p-14'}`}>
      <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-neon-purple/20 blur-[90px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-neon-cyan/10 blur-[100px]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:44px_44px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-neon-purple/25 bg-neon-purple/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-neon-purple">
            <Sparkles size={12} /> Published digital products
          </div>
          <h1 className={`mt-5 max-w-3xl font-display font-black leading-[0.98] tracking-[-0.04em] text-white ${compact ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl lg:text-7xl'}`}>
            Browse with <span className="text-gradient">clarity.</span>
          </h1>
          <p className={`mt-5 max-w-2xl leading-relaxed text-slate-400 ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}>
            Each published product has one page for its description, included contents, format, INR price and current delivery state. The catalog is separate from the payment gate.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/store#featured" className="tap-target inline-flex items-center gap-2 rounded-full bg-neon-gradient px-5 font-bold text-white shadow-neon-md transition hover:shadow-neon-lg">
            Browse products <ArrowRight size={16} />
          </Link>
          {purchasesEnabled ? <Link href="/my-purchases" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10">
            <LockKeyhole size={15} /> My library
          </Link> : testCheckoutEnabled ? <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/5 px-5 text-xs font-semibold text-amber-100/80"><LockKeyhole size={15} /> Test verification available</span> : <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/5 px-5 text-xs font-semibold text-amber-100/80"><LockKeyhole size={15} /> Purchases not enabled</span>}
        </div>
      </div>

      {!compact && (
        <div className="relative z-10 mt-10 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-3">
          {[
            ['01', 'Read the record', 'Scope and contents'],
            ['02', 'Check the format', 'What is actually listed'],
            ['03', 'Review access', 'Current delivery state'],
          ].map(([number, title, description]) => (
            <div key={number} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/10 p-3.5">
              <span className="font-mono text-xs text-neon-cyan">{number}</span>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{description}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
