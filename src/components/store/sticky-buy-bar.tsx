'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';
import { formatINR } from '@/lib/store/mock-data';

/**
 * Mobile sticky buy bar. Appears once the main CTA scrolls out of view,
 * sits above the safe area, and never covers the footer links.
 */
export function StickyBuyBar({ slug, title, pricePaise, enabled }: { slug: string; title: string; pricePaise: number; enabled: boolean }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const anchor = document.getElementById('buy-anchor');
    if (!anchor || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: '0px' },
    );
    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  if (!enabled) return null;

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl transition-transform duration-300 lg:hidden ${show ? 'translate-y-0' : 'translate-y-full'}`}
      aria-hidden={!show}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-fg">{title}</p>
          <p className="font-mono text-[11px] tabular text-muted">{formatINR(pricePaise)} · one-time</p>
        </div>
        <Link
          href={`/checkout?product=${encodeURIComponent(slug)}`}
          tabIndex={show ? 0 : -1}
          className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white"
        >
          <LockKeyhole size={14} aria-hidden="true" /> Buy now
        </Link>
      </div>
    </div>
  );
}
