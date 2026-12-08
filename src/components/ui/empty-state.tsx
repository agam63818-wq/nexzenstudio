import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon,
  title,
  body,
  action,
  tone = 'neutral',
  className,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  tone?: 'neutral' | 'warn' | 'danger';
  className?: string;
}) {
  const toneRing = {
    neutral: 'border-line bg-white/[0.03] text-violet-300',
    warn: 'border-amber-400/25 bg-amber-400/10 text-amber-200',
    danger: 'border-rose-400/25 bg-rose-400/10 text-rose-200',
  }[tone];
  return (
    <div className={cn('edge rounded-card bg-surface/60 px-6 py-12 text-center sm:px-10', className)}>
      {icon && <span className={cn('mx-auto grid h-12 w-12 place-items-center rounded-2xl border', toneRing)} aria-hidden="true">{icon}</span>}
      <h3 className="mt-5 font-display text-lg font-semibold text-fg sm:text-xl">{title}</h3>
      {body && <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
}
