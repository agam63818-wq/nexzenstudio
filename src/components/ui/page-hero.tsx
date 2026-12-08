import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Container } from './container';
import { Badge } from './badge';
import { Reveal } from './reveal';

/** Interior page header: breadcrumb, badge, big title, deck, actions. */
export function PageHero({
  badge,
  title,
  highlight,
  description,
  actions,
  breadcrumb,
  children,
}: {
  badge?: string;
  title: string;
  highlight?: string;
  description?: string;
  actions?: ReactNode;
  breadcrumb?: Array<{ label: string; href?: string }>;
  children?: ReactNode;
}) {
  const [before, after] = highlight && title.includes(highlight) ? [title.slice(0, title.indexOf(highlight)), title.slice(title.indexOf(highlight) + highlight.length)] : [title, ''];

  return (
    <div className="relative overflow-hidden border-b border-line pb-12 pt-10 sm:pb-16 sm:pt-14">
      <div aria-hidden="true" className="aurora !inset-x-[-30%] !top-[-60%] !h-[150%] opacity-40" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(14,16,32,0)_0%,#07080F_78%)]" />
      <Container className="relative">
        {breadcrumb?.length ? (
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
              {breadcrumb.map((crumb, i) => (
                <li key={`${crumb.label}-${i}`} className="flex items-center gap-1.5">
                  {i > 0 && <ChevronRight size={12} className="text-muted/40" aria-hidden="true" />}
                  {crumb.href ? (
                    <Link href={crumb.href} className="transition hover:text-fg">{crumb.label}</Link>
                  ) : (
                    <span aria-current="page" className="text-fg/80">{crumb.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}

        <Reveal>
          {badge && <Badge tone="violet" mono>{badge}</Badge>}
          <h1 className="mt-4 max-w-4xl font-display text-[2rem] font-semibold leading-[1.05] tracking-[-0.035em] text-fg sm:text-5xl lg:text-[3.75rem]">
            {before}
            {highlight ? <span className="text-gradient">{highlight}</span> : null}
            {after}
          </h1>
          {description && <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted sm:text-[17px]">{description}</p>}
          {actions && <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">{actions}</div>}
        </Reveal>
        {children}
      </Container>
    </div>
  );
}
