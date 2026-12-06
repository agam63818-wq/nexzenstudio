import Link from 'next/link';
import { BadgeCheck, CreditCard, LifeBuoy, Zap } from 'lucide-react';

// Each chip links to the page that actually describes the claim.
const CHIPS = [
  { label: 'Secure Razorpay checkout', href: '/terms', Icon: CreditCard },
  { label: 'Instant digital delivery', href: '/delivery-policy', Icon: Zap },
  { label: 'Email support', href: '/contact', Icon: LifeBuoy },
  { label: 'Clear refund policy', href: '/refund-policy', Icon: BadgeCheck },
] as const;

export function TrustChips() {
  return (
    <section aria-label="Why customers can shop with confidence" className="relative z-10 mx-auto max-w-7xl px-4 pt-8 md:px-8">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CHIPS.map(({ label, href, Icon }) => (
          <li key={label}>
            <Link href={href} className="tap-target flex h-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-medium text-slate-100 transition hover:border-neon-purple/40 hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-cyan">
              <Icon size={18} className="shrink-0 text-neon-cyan" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
