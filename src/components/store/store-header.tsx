import Link from 'next/link';
import { ArrowRight, LockKeyhole, ShoppingBag, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/**
 * Store hero (store page) or a slim status bar (compact, used above product /
 * library pages). Keeps the original props so payment-mode messaging stays exact.
 */
export function StoreHeader({ compact = false, purchasesEnabled = true, testCheckoutEnabled = false }: { compact?: boolean; purchasesEnabled?: boolean; testCheckoutEnabled?: boolean }) {
  if (compact) {
    const label = purchasesEnabled
      ? 'Checkout open · Razorpay verified'
      : testCheckoutEnabled
        ? 'Razorpay Test mode · verification only'
        : 'Catalog mode · purchases paused';
    const tone = purchasesEnabled ? 'success' : testCheckoutEnabled ? 'warn' : 'neutral';
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface/60 px-4 py-3">
        <span className="inline-flex items-center gap-2 text-[12.5px] text-muted">
          <LockKeyhole size={14} className="text-cyan-300" aria-hidden="true" />
          {label}
        </span>
        {purchasesEnabled ? (
          <Link href="/my-purchases" className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line px-3 text-[12px] font-semibold text-fg transition hover:bg-white/[0.06]">
            My library <ArrowRight size={12} aria-hidden="true" />
          </Link>
        ) : (
          <Badge tone={tone} mono>{testCheckoutEnabled ? 'Test mode' : 'Browsing only'}</Badge>
        )}
      </div>
    );
  }

  return (
    <div className="edge relative overflow-hidden rounded-card bg-surface/70 p-6 sm:p-9">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-600/20 blur-[80px]" />
      <div className="relative">
        <Badge tone="violet" mono><Sparkles size={11} className="mr-1" /> NexZen Studio</Badge>
        <h1 className="mt-5 max-w-2xl font-display text-[2rem] font-semibold leading-[1.02] tracking-[-0.04em] text-fg sm:text-5xl lg:text-[3.5rem]">
          The <span className="text-gradient">digital store</span>
        </h1>
        <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted sm:text-base">
          Practical guides and downloadable resources. Every product page lists what is included, the file format and the price in INR before you pay.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link href="/store#catalog" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:brightness-110">
            <ShoppingBag size={15} aria-hidden="true" /> Browse products
          </Link>
          {purchasesEnabled ? (
            <Link href="/my-purchases" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-fg transition hover:bg-white/[0.06]">
              <LockKeyhole size={14} aria-hidden="true" /> My library
            </Link>
          ) : (
            <span className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-line px-5 text-sm text-muted">
              <LockKeyhole size={14} aria-hidden="true" /> {testCheckoutEnabled ? 'Test mode available' : 'Purchases paused'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
