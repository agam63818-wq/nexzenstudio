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
    <div className="relative border-y border-line bg-surface/50">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 divide-line px-5 sm:px-6 md:grid-cols-4 md:divide-x md:px-8">
        {CHIPS.map(({ label, href, Icon }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex min-h-[58px] items-center gap-2.5 py-3 pr-3 text-[12.5px] font-medium text-muted transition-colors hover:text-fg md:justify-center"
            >
              <Icon size={15} className="shrink-0 text-violet-300" aria-hidden="true" />
              <span className="leading-tight">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
