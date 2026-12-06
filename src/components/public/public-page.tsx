import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, CircleAlert, Mail, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';

export function PublicPageShell({
  badge,
  title,
  gradientTitle,
  description,
  children,
}: {
  badge: string;
  title: string;
  gradientTitle?: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_62%_50%_at_58%_0%,rgba(155,109,255,0.13),transparent_72%),radial-gradient(ellipse_45%_38%_at_8%_15%,rgba(0,229,255,0.07),transparent_72%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-16">
        <PageHeader title={title} gradientTitle={gradientTitle} description={description} badge={badge} />
        {children}
      </div>
    </section>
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
    <section className={`rounded-[1.75rem] border border-white/10 bg-space-900/65 p-6 shadow-glass-lg sm:p-8 ${className}`}>
      {eyebrow && <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-cyan">{eyebrow}</p>}
      <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h2>
      <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-400">{children}</div>
    </section>
  );
}

export function InfoCard({ title, children, tone = 'violet' }: { title: string; children: ReactNode; tone?: 'violet' | 'cyan' | 'gold' }) {
  const toneClasses = {
    violet: 'border-neon-purple/20 bg-neon-purple/5',
    cyan: 'border-neon-cyan/20 bg-neon-cyan/5',
    gold: 'border-neon-gold/20 bg-neon-gold/5',
  }[tone];
  return (
    <div className={`rounded-2xl border p-5 ${toneClasses}`}>
      <h3 className="font-semibold text-white">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-slate-400">{children}</div>
    </div>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-neon-cyan" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function OwnerReviewNotice({ title = 'Owner review required' }: { title?: string }) {
  return (
    <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm leading-relaxed text-amber-100/80">
      <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-200" aria-hidden="true" />
      <div>
        <p className="font-semibold text-amber-100">{title}</p>
        <p className="mt-1">This page is prepared from the current website implementation. Missing merchant identity, contact, jurisdiction and policy decisions must be supplied and approved before relying on it for live checkout or payment review.</p>
      </div>
    </div>
  );
}

export function SupportCallout({ supportEmail }: { supportEmail: string | null }) {
  return (
    <InfoCard title="Customer support" tone="cyan">
      {supportEmail ? (
        <p className="flex flex-wrap items-center gap-2">
          <Mail size={15} className="text-neon-cyan" aria-hidden="true" />
          <a className="font-semibold text-white underline decoration-neon-cyan/50 underline-offset-4 hover:text-neon-cyan" href={`mailto:${supportEmail}`}>{supportEmail}</a>
        </p>
      ) : (
        <p>No verified public support email is configured in the current Store settings. The owner must add and verify one before live customer support or payment review.</p>
      )}
    </InfoCard>
  );
}

export function OwnerInformationChecklist() {
  return (
    <InfoCard title="Owner information checklist" tone="gold">
      <ul className="space-y-2 text-sm leading-relaxed text-slate-400">
        <li>• Verify the customer support email and the person or team monitoring it.</li>
        <li>• Supply the legal merchant or owner name and the business or correspondence address.</li>
        <li>• Confirm phone or other support channels, if they will be offered.</li>
        <li>• Confirm GST registration details or state that GST is not being represented.</li>
        <li>• Approve the final refund, cancellation, delivery and applicable-law terms.</li>
        <li>• Confirm the canonical domain and any required consumer disclosures before live commerce.</li>
      </ul>
    </InfoCard>
  );
}

export function PolicyLinkRow({ href, label, description }: { href: string; label: string; description: string }) {
  return (
    <Link href={href} className="group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition hover:border-neon-purple/30 hover:bg-white/[0.05]">
      <span><span className="block text-sm font-semibold text-white">{label}</span><span className="mt-1 block text-xs text-slate-500">{description}</span></span>
      <ArrowRight size={16} className="shrink-0 text-neon-cyan transition group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  );
}

export function SecurityNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4 text-sm leading-relaxed text-emerald-100/80">
      <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-300" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
