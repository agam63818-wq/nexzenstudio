'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Card: 1px gradient edge, hover lift + pointer glow.
 * Tilt is desktop/fine-pointer only. Never animates layout properties.
 */
export function Card({
  children,
  className,
  href,
  tilt = false,
  interactive = false,
  as = 'div',
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  tilt?: boolean;
  interactive?: boolean;
  as?: 'div' | 'article' | 'li';
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = tilt || interactive;

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${e.clientX - r.left}px`);
    el.style.setProperty('--gy', `${e.clientY - r.top}px`);
    if (!tilt || e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * 3.4).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateY(-4px)`;
  };
  const onLeave = () => {
    const el = ref.current;
    if (el) el.style.transform = '';
  };

  const inner = (
    <>
      <div className="pointer-glow" aria-hidden="true" />
      {children}
    </>
  );

  const cls = cn(
    'edge group relative overflow-hidden rounded-card bg-surface/70',
    enabled && 'tilt-card will-change-transform hover:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.9)]',
    className,
  );

  if (href) {
    return (
      <Link href={href} ref={ref as unknown as React.Ref<HTMLAnchorElement>} aria-label={ariaLabel} className={cls} onPointerMove={onMove} onPointerLeave={onLeave}>
        {inner}
      </Link>
    );
  }
  const Tag = as as 'div';
  return (
    <Tag ref={ref} aria-label={ariaLabel} className={cls} onPointerMove={enabled ? onMove : undefined} onPointerLeave={enabled ? onLeave : undefined}>
      {inner}
    </Tag>
  );
}
