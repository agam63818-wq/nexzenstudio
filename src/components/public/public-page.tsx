import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, CircleAlert, Mail, ShieldCheck } from 'lucide-react';
import { PageHero } from '@/components/ui/page-hero';
import { Container } from '@/components/ui/container';

/** Shared shell for About / Contact / policy pages. */
export function PublicPageShell({
  badge,
  title,
  gradientTitle,
  highlight,
  description,
  children,
}: {
  badge: string;
  title: string;
  gradientTitle?: string;
  highlight?: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageHero badge={badge} title={title} highlight={highlight ?? gradientTitle} description={description} />
      <Container className="pb-16 pt-10 sm:pt-12">{children}</Container>
    </>
  );
}

export function InfoSection({
  eyebrow,
  title,
  children,
  className = '',
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-card border border-line bg-surface/50 p-5 sm:p-8 ${className}`}>
      {eyebrow && <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">{eyebrow}</p>}
      <h2 className="mt-2.5 font-display text-[1.4rem] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[1.75rem]">{title}</h2>
      <div className="mt-4 space-y-3.5 text-[13.5px] leading-relaxed text-muted sm:text-sm">{children}</div>
    </section>
  );
}

export function InfoCard({ title, children, tone = 'violet' }: { title: string; children: ReactNode; tone?: 'violet' | 'cyan' | 'gold' }) {
  const toneClasses = {
    violet: 'border-violet-400/20 bg-violet-500/[0.06]',
    cyan: 'border-cyan-400/20 bg-cyan-400/[0.05]',
    gold: 'border-line bg-white/[0.035]',
  }[tone];
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${toneClasses}`}>
      <h3 className="text-[13.5px] font-semibold text-fg">{title}</h3>
      <div className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{children}</div>
    </div>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-cyan-300" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function OwnerReviewNotice({ title = 'Owner review required' }: { title?: string }) {
  return (
    <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 text-[12.5px] leading-relaxed text-amber-100/80">
      <CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-200" aria-hidden="true" />
      <div>
        <p className="font-semibold text-amber-100">{title}</p>
        <p className="mt-1">This page reflects the current website implementation. Missing merchant identity, contact, jurisdiction and policy decisions must be supplied and approved before relying on it for live checkout or payment review.</p>
      </div>
    </div>
  );
}

export function SupportCallout({ supportEmail }: { supportEmail: string | null }) {
  return (
    <div className="rounded-card border border-cyan-400/20 bg-cyan-400/[0.05] p-5 sm:p-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">Customer support</p>
      {supportEmail ? (
        <a
          href={`mailto:${supportEmail}`}
          className="mt-3 inline-flex min-h-[46px] w-full items-center gap-2 rounded-full border border-line bg-ink/40 px-4 text-[13.5px] font-semibold text-fg transition hover:border-cyan-400/40 hover:text-cyan-100"
        >
          <Mail size={15} className="shrink-0 text-cyan-300" aria-hidden="true" />
          <span className="truncate">{supportEmail}</span>
        </a>
      ) : (
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">No verified public support email is configured in the current Store settings. The owner must add one before live customer support or Razorpay review.</p>
      )}
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted/80">Support is handled by email only. Include the purchase email and order ID when you have one.</p>
    </div>
  );
}

export function PolicyLinkRow({ href, label, description }: { href: string; label: string; description: string }) {
  return (
    <Link href={href} className="group flex min-h-[64px] items-center justify-between gap-4 rounded-2xl border border-line bg-white/[0.025] px-4 py-3 transition hover:border-violet-400/30 hover:bg-white/[0.05]">
      <span>
        <span className="block text-[13.5px] font-semibold text-fg">{label}</span>
        <span className="mt-0.5 block text-[11.5px] text-muted">{description}</span>
      </span>
      <ArrowRight size={15} className="shrink-0 text-cyan-300 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}

export function SecurityNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4 text-[12.5px] leading-relaxed text-emerald-100/80">
      <ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-300" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
