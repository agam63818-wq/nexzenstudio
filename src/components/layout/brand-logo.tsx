import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * NexZen Studio monogram: a geometric "N" with a "Z" stroke on a deep navy tile.
 * Flat and crisp (no glow or sweep effects) so it reads as a professional brand mark
 * at 32-40px. The same artwork is used for the favicon (src/app/icon.svg).
 */
export function BrandMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="NexZen Studio logo"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id="nz-tile" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1b1546" />
          <stop offset="1" stopColor="#0b0925" />
        </linearGradient>
        <linearGradient id="nz-edge" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" stopOpacity="0.85" />
          <stop offset="1" stopColor="#4f8ef7" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="nz-glyph" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c4b5fd" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="url(#nz-tile)" />
      <rect x="1.75" y="1.75" width="60.5" height="60.5" rx="14.25" fill="none" stroke="url(#nz-edge)" strokeWidth="1.5" />
      {/* N: two verticals joined by a diagonal */}
      <path d="M18 47V17h5.2l17.6 20.4V17H46v30h-5.2L23.2 26.6V47z" fill="url(#nz-glyph)" />
      {/* accent bar (the Z stroke) */}
      <rect x="18" y="50.5" width="28" height="3" rx="1.5" fill="#8b5cf6" />
    </svg>
  );
}

export function BrandLogo({ size = 36, className, textClassName }: { size?: number; className?: string; textClassName?: string }) {
  return (
    <Link
      href="/"
      aria-label="NexZen Studio home"
      className={cn('group inline-flex items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon-cyan', className)}
    >
      <BrandMark size={size} className="transition-transform duration-300 group-hover:scale-[1.04]" />
      <span className={cn('font-display text-lg font-bold leading-none tracking-tight text-white', textClassName)}>
        NexZen<span className="ml-1 font-medium text-violet-300">Studio</span>
      </span>
    </Link>
  );
}
