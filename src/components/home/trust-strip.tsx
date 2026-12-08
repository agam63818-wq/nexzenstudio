import Link from 'next/link';
import { BadgeCheck, CreditCard, LifeBuoy, Zap } from 'lucide-react';

const CHIPS = [
  { label: 'Razorpay checkout', href: '/terms', Icon: CreditCard },
  { label: 'Instant digital delivery', href: '/delivery-policy', Icon: Zap },
  { label: 'Email support', href: '/contact', Icon: LifeBuoy },
  { label: 'Published refund policy', href: '/refund-policy', Icon: BadgeCheck },
] as const;

/** Trust strip: only true, linkable statements (no fake stats). */
export function TrustStrip() {
  return (
    <div className="relative border-y border-line bg-surface/45 backdrop-blur-md">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 divide-line px-5 sm:px-6 md:grid-cols-4 md:divide-x md:px-8">
        {CHIPS.map(({ label, href, Icon }) => (
          <li key={label}>
            <Link
              href={href}
              className="group flex min-h-[58px] items-center gap-2.5 py-3 pr-3 text-[12.5px] font-medium text-muted transition-colors hover:bg-white/[0.025] hover:text-fg md:justify-center md:px-3"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.04] text-violet-300 transition-colors group-hover:border-violet-400/35 group-hover:text-cyan-300">
                <Icon size={14} aria-hidden="true" />
              </span>
              <span className="leading-tight">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
