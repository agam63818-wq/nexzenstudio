'use client';

import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { EASE } from '@/lib/motion';

/** Line-by-line entrance. Transform-only from already-visible default, ~420ms. */
export function HeroReveal({ children, index = 0, as = 'span', className }: { children: ReactNode; index?: number; as?: 'span' | 'p' | 'div'; className?: string }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { y: '0.35em' }}
      animate={{ y: 0 }}
      transition={{ duration: 0.42, delay: reduce ? 0 : index * 0.045, ease: EASE }}
    >
      {children}
    </Comp>
  );
}
