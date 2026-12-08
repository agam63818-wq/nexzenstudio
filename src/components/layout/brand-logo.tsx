import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * NexZen Studio monogram: geometric "N" with the violet accent stroke.
 * Flat, crisp at 28-40px; same artwork as src/app/icon.svg.
 */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="NexZen Studio logo" className={cn('shrink-0', className)}>
      <defs>
        <linearGradient id="nz-tile" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1A1440" />
          <stop offset="1" stopColor="#0B0920" />
        </linearGradient>
        <linearGradient id="nz-edge" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#A78BFA" stopOpacity="0.9" />
          <stop offset="1" stopColor="#22D3EE" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="nz-glyph" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DDD6FE" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#nz-tile)" />
      <rect x="1.75" y="1.75" width="60.5" height="60.5" rx="15.25" fill="none" stroke="url(#nz-edge)" strokeWidth="1.5" />
      <path d="M18 47V17h5.2l17.6 20.4V17H46v30h-5.2L23.2 26.6V47z" fill="url(#nz-glyph)" />
      <rect x="18" y="50.5" width="28" height="3" rx="1.5" fill="#8B5CF6" />
    </svg>
  );
}

export function BrandLogo({ size = 32, className, textClassName }: { size?: number; className?: string; textClassName?: string }) {
  return (
    <Link href="/" aria-label="NexZen Studio home" className={cn('group inline-flex items-center gap-2.5 rounded-lg', className)}>
      <BrandMark size={size} className="transition-transform duration-300 group-hover:scale-[1.04]" />
      <span className={cn('font-display font-semibold leading-none tracking-[-0.03em] text-fg', textClassName ?? 'text-lg')}>
        NexZen<span className="ml-[3px] font-normal text-violet-300">Studio</span>
      </span>
    </Link>
  );
}
