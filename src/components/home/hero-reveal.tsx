'use client';

import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { EASE } from '@/lib/motion';

/** Line-by-line entrance. Transform + opacity only, ~520ms, no layout shift. */
export function HeroReveal({ children, index = 0, as = 'span', className }: { children: ReactNode; index?: number; as?: 'span' | 'p' | 'div'; className?: string }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y: '0.55em' }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: reduce ? 0 : 0.06 + index * 0.075, ease: EASE }}
    >
      {children}
    </Comp>
  );
}
