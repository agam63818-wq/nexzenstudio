import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Container } from './container';

/** Vertical rhythm block: mobile-first spacing, no horizontal overflow. */
export function Section({
  children,
  className,
  id,
  labelledBy,
  container = true,
  size,
  tone,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  labelledBy?: string;
  container?: boolean;
  size?: 'default' | 'wide' | 'narrow';
  tone?: 'none' | 'surface';
}) {
  const body = container ? <Container size={size}>{children}</Container> : children;
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn('relative py-14 sm:py-20 lg:py-24', tone === 'surface' && 'bg-surface/45 backdrop-blur-[2px]', className)}>
      {tone === 'surface' && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent" />}
      {body}
    </section>
  );
}

export function SectionHead({
  eyebrow,
  title,
  body,
  align = 'left',
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  body?: string;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between', align === 'center' && 'sm:flex-col sm:items-center sm:text-center')}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center')}>
        {eyebrow && (
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300">
            <span className="mr-2 inline-block h-1 w-1 -translate-y-0.5 rounded-full bg-violet-400 align-middle" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h2 className="mt-3 font-display text-[1.75rem] font-semibold leading-[1.1] text-fg sm:text-4xl lg:text-[2.75rem]">{title}</h2>
        {body && <p className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base">{body}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
