'use client';

import Link from 'next/link';
import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'ghost' | 'subtle' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base = 'relative inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold leading-none transition-[transform,box-shadow,background-color,border-color,color] duration-200 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-60';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white shadow-[0_10px_30px_-12px_rgba(139,92,246,0.9)] hover:shadow-[0_16px_40px_-14px_rgba(34,211,238,0.7)]',
  ghost: 'border border-line bg-white/[0.03] text-fg hover:border-white/20 hover:bg-white/[0.07]',
  subtle: 'bg-white/[0.06] text-fg hover:bg-white/[0.1]',
  danger: 'border border-rose-400/30 bg-rose-500/10 text-rose-100 hover:bg-rose-500/20',
};

const SIZES: Record<Size, string> = {
  sm: 'min-h-[40px] px-4 text-[13px]',
  md: 'min-h-[44px] px-5 text-sm',
  lg: 'min-h-[50px] px-6 text-[15px]',
};

function motionProps(enabled: boolean) {
  return enabled ? 'magnetic' : '';
}

/** Magnetic pointer pull — desktop + fine pointer only, transform only. */
function useMagnetic<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null);
  if (typeof window === 'undefined') return { ref, handlers: {} };
  const handlers = enabled
    ? {
        onPointerMove: (e: React.PointerEvent) => {
          const el = ref.current;
          if (!el || e.pointerType !== 'mouse') return;
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left - r.width / 2) / r.width;
          const y = (e.clientY - r.top - r.height / 2) / r.height;
          el.style.transform = `translate3d(${x * 6}px, ${y * 5}px, 0)`;
        },
        onPointerLeave: () => {
          const el = ref.current;
          if (el) el.style.transform = 'translate3d(0,0,0)';
        },
      }
    : {};
  return { ref, handlers };
}

interface Common {
  variant?: Variant;
  size?: Size;
  magnetic?: boolean;
  className?: string;
  children: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', magnetic = false, className, children, ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { ref, handlers } = useMagnetic<HTMLButtonElement>(magnetic);
  return (
    <button ref={ref} className={cn(base, VARIANTS[variant], SIZES[size], motionProps(magnetic), className)} {...handlers} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = 'primary', size = 'md', magnetic = false, className, children, onClick, ariaLabel }: Common & { href: string; onClick?: () => void; ariaLabel?: string }) {
  const { ref, handlers } = useMagnetic<HTMLAnchorElement>(magnetic);
  const isExternal = /^(https?:|mailto:|tel:)/.test(href);
  const cls = cn(base, VARIANTS[variant], SIZES[size], motionProps(magnetic), className);
  if (isExternal) {
    return (
      <a ref={ref} href={href} className={cls} aria-label={ariaLabel} {...handlers}>
        {children}
      </a>
    );
  }
  return (
    <Link ref={ref} href={href} onClick={onClick} className={cls} aria-label={ariaLabel} {...handlers}>
      {children}
    </Link>
  );
}
