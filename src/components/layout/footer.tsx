import Link from 'next/link';
import { Mail } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { COMPANY_LINKS, LEGAL_LINKS, SHOP_LINKS } from '@/lib/nav';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

function LinkList({ links }: { links: Array<{ label: string; href: string }> }) {
  return (
    <ul className="space-y-1">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className="-mx-2 inline-flex min-h-[36px] items-center rounded-lg px-2 text-[13.5px] text-muted transition-colors hover:text-fg">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function Footer() {
  const { supportEmail } = await getPublicSiteSettings();
  const email = supportEmail ?? OFFICIAL_SUPPORT_EMAIL;

  return (
    <footer className="relative z-10 mt-8 overflow-hidden border-t border-line bg-ink/75 backdrop-blur-md">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-violet-600/10 blur-[90px]" />
      <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-6 md:px-8 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.5fr_repeat(3,minmax(0,1fr))] md:gap-8">
          <div>
            <BrandLogo size={34} textClassName="text-[17px]" />
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-muted">
              A digital store for practical PDF guides, setup guides and downloadable learning resources — delivered to your private library.
            </p>

            <a
              href={`mailto:${email}`}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-white/[0.03] px-4 text-[13px] font-medium text-fg transition hover:border-violet-400/40 hover:bg-white/[0.06]"
            >
              <Mail size={14} className="text-cyan-300" aria-hidden="true" />
              {email}
            </a>

            <p className="mt-4 text-[11.5px] leading-relaxed text-muted/80">Payments are processed by Razorpay. We never store your card details.</p>
          </div>

          <nav aria-label="Shop">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted/70">Shop</p>
            <div className="mt-3"><LinkList links={SHOP_LINKS} /></div>
          </nav>
          <nav aria-label="Company">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted/70">Company</p>
            <div className="mt-3"><LinkList links={COMPANY_LINKS} /></div>
          </nav>
          <nav aria-label="Legal">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted/70">Legal</p>
            <div className="mt-3"><LinkList links={LEGAL_LINKS} /></div>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-[12px] text-muted/80 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NexZen Studio. All rights reserved.</p>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em]">Digital goods · India · INR</p>
        </div>
      </div>
    </footer>
  );
}
