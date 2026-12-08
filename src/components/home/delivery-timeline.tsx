'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { FolderOpen, MousePointerClick, ShieldCheck } from 'lucide-react';
import { EASE } from '@/lib/motion';

const STEPS = [
  { title: 'Pick your guide', body: 'Open the product page to see exactly what is included, the file format and the price in INR.', Icon: MousePointerClick },
  { title: 'Pay on Razorpay', body: 'The server checks the price before the order is created. Payment happens on Razorpay — never on our servers.', Icon: ShieldCheck },
  { title: 'Open it in your library', body: 'Once payment is verified, your files appear in My Library behind short-lived private links.', Icon: FolderOpen },
] as const;

export function DeliveryTimeline() {
  const reduce = useReducedMotion();
  return (
    <ol className="relative mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
      {STEPS.map(({ title, body, Icon }, i) => (
        <motion.li
          key={title}
          initial={reduce ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.5, delay: reduce ? 0 : i * 0.08, ease: EASE }}
          className="edge relative rounded-card bg-surface/70 p-6"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.04] text-violet-200" aria-hidden="true"><Icon size={18} /></span>
            <span className="font-mono text-[11px] tabular text-muted/50">0{i + 1}</span>
          </div>
          <h3 className="mt-5 font-display text-lg font-semibold text-fg">{title}</h3>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p>
        </motion.li>
      ))}
    </ol>
  );
}
