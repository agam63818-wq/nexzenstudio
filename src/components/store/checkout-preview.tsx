import Link from 'next/link';
import { FlaskConical, LockKeyhole } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';

export function CheckoutPreview({ product }: { product: MockProduct }) {
  return (
    <div className="rounded-card border border-amber-400/20 bg-surface/70 p-5 sm:p-7">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200">
        <FlaskConical size={11} aria-hidden="true" /> Safe preview checkout
      </span>
      <h2 className="mt-4 font-display text-xl font-semibold leading-tight text-fg sm:text-2xl">Unlock {product.title}</h2>
      <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
        This local preview shows the customer handoff without creating an order or contacting Razorpay. Staging checkout becomes available once the live catalog and Test Mode environment are configured.
      </p>
      <div className="mt-4 flex items-center justify-between gap-4 border-y border-line py-4">
        <span className="text-[12.5px] text-muted">One-time access</span>
        <span className="font-mono text-xl font-medium tabular text-fg">{formatINR(product.pricePaise)}</span>
      </div>
      <div className="mt-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3.5 text-[11.5px] leading-relaxed text-amber-100/80">
        <LockKeyhole size={13} className="mb-1.5 text-amber-200" aria-hidden="true" /> No payment data is collected in preview mode. Price and access stay server-authoritative in staging.
      </div>
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Link href={`/p/${product.slug}`} className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-brand px-5 text-[13px] font-semibold text-white">Back to product</Link>
        <Link href="/my-purchases" className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-line px-5 text-[13px] font-semibold text-fg">My library</Link>
      </div>
    </div>
  );
}
