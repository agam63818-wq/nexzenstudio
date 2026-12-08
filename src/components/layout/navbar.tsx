'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { BrandLogo } from './brand-logo';
import { NAV_LINKS, LEGAL_LINKS } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { EASE } from '@/lib/motion';

export function Navbar() {
  const pathname = usePathname();
  // Every link in the sheet closes it on click, so no pathname effect is needed.
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/store') return pathname === '/store' || pathname.startsWith('/p/') || pathname.startsWith('/s/');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScrolled(window.scrollY > 12));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Lock body scroll + Escape to close while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-50 w-full transition-colors duration-300',
          scrolled ? 'border-b border-line bg-ink/80 backdrop-blur-xl' : 'border-b border-transparent bg-transparent',
        )}
      >
        <nav aria-label="Primary navigation" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-6 md:px-8">
          <BrandLogo size={32} textClassName="text-[17px]" />

          <ul className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                  className={cn(
                    'animated-underline relative inline-flex h-10 items-center rounded-full px-3.5 text-[13.5px] font-medium transition-colors duration-200',
                    isActive(link.href) ? 'text-fg' : 'text-muted hover:text-fg',
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <Link
              href="/store"
              className="hidden h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-white shadow-[0_8px_24px_-12px_rgba(139,92,246,0.9)] transition hover:brightness-110 sm:inline-flex"
            >
              Browse store
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>

            <button
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-controls="mobile-navigation"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white/[0.04] text-fg transition hover:bg-white/[0.08] lg:hidden"
            >
              {open ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-navigation"
            key="mobile-sheet"
            initial={reduce ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="fixed inset-0 z-[70] flex flex-col bg-ink/97 backdrop-blur-2xl lg:hidden"
          >
            <div className="flex h-16 items-center justify-between px-5 sm:px-6">
              <BrandLogo size={30} textClassName="text-[16px]" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white/[0.04] text-fg"
              >
                <X size={19} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-10 pt-4 sm:px-6">
              <ul className="flex flex-col gap-1.5">
                {NAV_LINKS.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, delay: reduce ? 0 : 0.04 + i * 0.05, ease: EASE }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(link.href) ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[56px] items-center justify-between rounded-2xl border px-4 font-display text-[22px] font-medium',
                        isActive(link.href) ? 'border-violet-400/30 bg-violet-500/10 text-fg' : 'border-transparent text-muted',
                      )}
                    >
                      {link.label}
                      <ArrowUpRight size={18} className="text-violet-300" aria-hidden="true" />
                    </Link>
                  </motion.li>
                ))}
              </ul>

              <Link
                href="/store"
                onClick={() => setOpen(false)}
                className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white"
              >
                Browse the store
              </Link>

              <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-muted/70">Legal</p>
              <ul className="mt-3 grid grid-cols-1 gap-1">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-[44px] items-center rounded-xl px-3 text-sm text-muted transition hover:bg-white/[0.05] hover:text-fg"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
