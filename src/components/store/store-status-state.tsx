'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Clock3, LockKeyhole, RefreshCw } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, SkeletonCard } from '@/components/ui/skeleton';

export function StoreErrorState({ title = 'This store view needs another try.', description = 'The store could not load this view right now. Your account and existing purchases are unchanged.', reset }: { title?: string; description?: string; reset: () => void }) {
  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-6 md:py-24">
      <EmptyState
        tone="danger"
        icon={<AlertTriangle size={20} />}
        title={title}
        body={description}
        action={
          <>
            <button type="button" onClick={reset} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand px-5 text-[13px] font-semibold text-white"><RefreshCw size={14} /> Try again</button>
            <Link href="/store" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line px-5 text-[13px] font-semibold text-fg"><ArrowLeft size={14} /> Back to store</Link>
          </>
        }
      />
    </section>
  );
}

export function StoreLoadingState({ variant = 'catalog' }: { variant?: 'catalog' | 'detail' | 'checkout' | 'library' }) {
  const wide = variant === 'catalog' || variant === 'detail';
  return (
    <section aria-busy="true" aria-live="polite" className="mx-auto max-w-7xl px-5 py-10 sm:px-6 md:px-8 md:py-14">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-40 rounded-full" />
      <div className={`mt-8 grid gap-6 ${wide ? 'lg:grid-cols-2' : 'max-w-2xl'}`}>
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-card" />)}
      </div>
      {wide && <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <SkeletonCard key={i} />)}</div>}
    </section>
  );
}

export function PurchasesComingSoonState({ compact = false }: { compact?: boolean }) {
  return (
    <div role="status" className={`rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] text-amber-100 ${compact ? 'p-4' : 'p-6 sm:p-8'}`}>
      <div className="flex items-start gap-3">
        <Clock3 size={17} className="mt-0.5 shrink-0 text-amber-200" aria-hidden="true" />
        <div>
          <h2 className={`${compact ? 'text-[13.5px]' : 'text-lg'} font-semibold text-fg`}>Purchases coming soon</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-amber-100/75">
            The catalog is open for browsing, but checkout, payments, downloads and library access are not enabled yet.
          </p>
        </div>
      </div>
    </div>
  );
}

export function StoreDisabledState() {
  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-6 md:py-24">
      <EmptyState
        icon={<LockKeyhole size={20} />}
        title="The digital store is temporarily unavailable"
        body="Store access is disabled until the database and payment integrations have completed release verification. Existing purchases and accounts are untouched."
        action={<Link href="/" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line px-5 text-[13px] font-semibold text-fg">Back home</Link>}
      />
    </section>
  );
}

export function StoreDiagnosticState({ description }: { description: string }) {
  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-6 md:py-24">
      <EmptyState
        tone="warn"
        icon={<AlertTriangle size={20} />}
        title="The store is not connected"
        body={description}
        action={
          <>
            <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand px-5 text-[13px] font-semibold text-white"><RefreshCw size={14} /> Try again</button>
            <Link href="/store" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line px-5 text-[13px] font-semibold text-fg"><ArrowLeft size={14} /> Reload store</Link>
          </>
        }
      />
    </section>
  );
}
