import Link from 'next/link';
import { ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { COMPANY_LINKS, LEGAL_LINKS, SHOP_LINKS } from '@/lib/nav';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

function FooterLinkList({ links }: { links: Array<{ label: string; href: string }> }) {
  return (
    <ul className="space-y-2.5">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className="group inline-flex items-center gap-1 text-sm text-slate-300 transition-colors duration-200 hover:text-white">
            {link.label}
            <ArrowUpRight size={11} className="opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" aria-hidden="true" />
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
    <footer className="relative mt-24 overflow-hidden">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-neon-purple/40 to-transparent" />
      <div className="relative bg-space-900/90">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
            <div>
              <BrandLogo size={40} textClassName="text-xl" />
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">A digital store for practical PDF guides, setup guides and downloadable learning resources.</p>
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Customer support</p>
                <a className="mt-2 inline-flex items-center gap-2 text-neon-cyan underline underline-offset-4" href={`mailto:${email}`}><Mail size={14} aria-hidden="true" />{email}</a>
              </div>
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={14} className="text-emerald-300" aria-hidden="true" /> Payments are processed by Razorpay.</p>
            </div>

            <nav aria-label="Shop"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Shop</p><FooterLinkList links={SHOP_LINKS} /></nav>
            <nav aria-label="Company"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Company</p><FooterLinkList links={COMPANY_LINKS} /></nav>
            <nav aria-label="Legal"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Legal</p><FooterLinkList links={LEGAL_LINKS} /></nav>
          </div>

          <div className="my-10 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
          <p className="text-center text-xs text-slate-400 md:text-left">© {new Date().getFullYear()} NexZen Studio. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
