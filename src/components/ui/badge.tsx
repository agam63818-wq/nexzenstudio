import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'violet' | 'cyan' | 'neutral' | 'success' | 'warn' | 'danger';

const TONES: Record<Tone, string> = {
  violet: 'border-violet-400/25 bg-violet-500/10 text-violet-300',
  cyan: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
  neutral: 'border-line bg-white/[0.04] text-muted',
  success: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
  warn: 'border-amber-400/25 bg-amber-400/10 text-amber-100',
  danger: 'border-rose-400/25 bg-rose-400/10 text-rose-200',
};

/** Small pill. `mono` for tags / prices / counts only. */
export function Badge({ children, tone = 'neutral', mono = false, className }: { children: ReactNode; tone?: Tone; mono?: boolean; className?: string }) {
  return (
    <span className={cn(
      'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none',
      mono ? 'font-mono text-[11px] uppercase tracking-[0.12em]' : 'tracking-[0.01em]',
      TONES[tone],
      className,
    )}>
      {children}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300', className)}>{children}</p>
  );
}
