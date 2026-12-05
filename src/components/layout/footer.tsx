import Link from 'next/link';
import { ArrowUpRight, Zap } from 'lucide-react';
import { InstagramIcon } from '@/components/ui/brand-icons';
import { COMPANY_LINKS, EXPLORE_LINKS, LEGAL_LINKS, SOCIALS } from '@/lib/nav';
import { getPublicSiteSettings } from '@/lib/public-settings';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

const ICONS = { instagram: InstagramIcon };

function FooterLinkList({ links }: { links: Array<{ label: string; href: string }> }) {
  return (
    <ul className="space-y-2.5">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className="group inline-flex items-center gap-1 text-sm text-slate-400 transition-colors duration-200 hover:text-white">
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

  return (
    <footer className="relative mt-24 overflow-hidden">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-neon-purple/40 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -bottom-1/2 left-1/2 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-neon-purple/[0.06] blur-[100px]" />
      </div>

      <div className="relative bg-space-900/80 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.25fr_repeat(3,minmax(0,1fr))]">
            <div>
              <Link href="/" className="group inline-flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-gradient text-white shadow-neon-sm transition-all duration-300 group-hover:shadow-neon-md" aria-hidden="true"><Zap size={18} /></span>
                <span className="font-display text-xl font-bold text-white">NexZen<span className="text-gradient"> Studio</span></span>
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-500">A digital resource hub for AI prompts, apps, games, tools and carefully described digital products.</p>
              <div className="mt-5 flex gap-2">
                {SOCIALS.map((social) => {
                  const Icon = ICONS[social.icon];
                  return <a key={social.href} href={social.href} aria-label={social.label} target="_blank" rel="noopener noreferrer" className="tap-target grid place-items-center rounded-full glass text-slate-400 transition-all duration-200 hover:scale-110 hover:text-white hover:shadow-neon-sm"><Icon size={17} /></a>;
                })}
              </div>
              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-4 text-xs leading-relaxed text-slate-500">
                <p className="font-semibold uppercase tracking-[0.16em] text-slate-400">Support</p>
                <a className="mt-2 inline-block text-neon-cyan underline underline-offset-4" href={`mailto:${supportEmail ?? OFFICIAL_SUPPORT_EMAIL}`}>{supportEmail ?? OFFICIAL_SUPPORT_EMAIL}</a>
              </div>
            </div>

            <nav aria-label="Company"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Company</p><FooterLinkList links={COMPANY_LINKS} /></nav>
            <nav aria-label="Legal"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Legal</p><FooterLinkList links={LEGAL_LINKS} /></nav>
            <nav aria-label="Explore"><p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Explore</p><FooterLinkList links={EXPLORE_LINKS} /></nav>
          </div>

          <div className="my-10 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
          <div className="flex flex-col items-center justify-between gap-4 text-center md:flex-row md:text-left">
            <p className="font-display text-base font-semibold text-slate-300 md:text-lg">Powered by <span className="text-gradient">Passion</span>. Driven by <span className="text-gradient">AI</span>. Built for the <span className="text-gradient">Future</span>.</p>
            <p className="text-xs text-slate-600">© {new Date().getFullYear()} NexZen Studio. All rights reserved.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
