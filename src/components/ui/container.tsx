import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Container({ children, className, size = 'default' }: { children: ReactNode; className?: string; size?: 'default' | 'wide' | 'narrow' }) {
  const width = size === 'narrow' ? 'max-w-2xl' : size === 'wide' ? 'max-w-[88rem]' : 'max-w-7xl';
  return <div className={cn('mx-auto w-full px-5 sm:px-6 md:px-8', width, className)}>{children}</div>;
}
