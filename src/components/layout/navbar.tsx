'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Search, Zap } from 'lucide-react';
import { NAV_LINKS, PUBLIC_INFORMATION_LINKS } from '@/lib/nav';
import { cn } from '@/lib/utils';

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/store') return pathname === '/store' || pathname.startsWith('/p/') || pathname.startsWith('/s/');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className={cn('sticky top-0 z-50 w-full transition-all duration-500', scrolled ? 'glass border-b border-white/[0.08] shadow-[0_4px_30px_rgba(0,0,0,0.4)]' : 'border-b border-transparent bg-transparent')}>
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8" aria-label="Primary navigation">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-neon-gradient text-lg font-black text-white shadow-neon-sm transition-all duration-300 group-hover:scale-105 group-hover:shadow-neon-md" aria-hidden="true"><Zap size={18} className="relative z-10" /><span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-500 group-hover:translate-x-full" /></span>
          <span className="font-display text-lg font-bold tracking-tight text-white">NexZen<span className="text-gradient"> Studio</span></span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => <li key={link.href}><Link href={link.href} aria-current={isActive(link.href) ? 'page' : undefined} className={cn('animated-underline relative rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 hover:text-white', isActive(link.href) ? 'bg-white/[0.08] text-white' : 'text-slate-300', link.href === '/store' && 'font-semibold text-neon-cyan')}>{link.label}</Link></li>)}
        </ul>

        <div className="flex items-center gap-2">
          <Link href="/search" aria-label="Search" className="tap-target grid place-items-center rounded-full p-2 text-slate-300 transition-all duration-200 hover:bg-white/10 hover:text-white"><Search size={18} /></Link>
          <button type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-controls="mobile-navigation" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="tap-target grid place-items-center rounded-full p-2 text-white transition-all duration-200 hover:bg-white/10 lg:hidden">
            <span className={cn('transition-all duration-300', open ? 'absolute rotate-90 opacity-0' : 'rotate-0 opacity-100')}><Menu size={22} /></span>
            <span className={cn('transition-all duration-300', open ? 'rotate-0 opacity-100' : 'absolute -rotate-90 opacity-0')}><X size={22} /></span>
          </button>
        </div>
      </nav>

      <div id="mobile-navigation" aria-hidden={!open} className={cn('overflow-hidden transition-[max-height,opacity] duration-400 ease-in-out lg:hidden', open ? 'max-h-[48rem] opacity-100' : 'max-h-0 opacity-0')}>
        <div className="border-t border-white/[0.08] px-4 py-4">
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((link, i) => <li key={link.href} style={{ animationDelay: `${i * 40}ms` }} className={cn(open ? 'animate-slide-up' : '')}><Link href={link.href} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} aria-current={isActive(link.href) ? 'page' : undefined} className={cn('tap-target flex items-center rounded-xl px-4 transition-all duration-200 hover:bg-white/[0.07] hover:text-white', isActive(link.href) ? 'bg-white/[0.08] text-white' : 'text-slate-200', link.href === '/store' && 'font-semibold text-neon-cyan')}>{link.label}</Link></li>)}
          </ul>
          <div className="mt-4 border-t border-white/[0.08] pt-4">
            <p className="px-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Company & legal</p>
            <ul className="mt-2 grid grid-cols-2 gap-1">
              {PUBLIC_INFORMATION_LINKS.map((link) => <li key={link.href}><Link href={link.href} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} className="tap-target flex items-center rounded-xl px-4 text-sm text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white">{link.label}</Link></li>)}
            </ul>
          </div>
        </div>
      </div>
    </header>
  );
}
