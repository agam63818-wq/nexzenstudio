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
    <div className="relative mt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[16%] right-[16%] top-11 hidden h-px bg-gradient-to-r from-transparent via-white/15 to-transparent md:block"
      />
      <ol className="relative grid gap-4 md:grid-cols-3 md:gap-5">
        {STEPS.map(({ title, body, Icon }, i) => (
          <motion.li
            key={title}
            initial={reduce ? false : { y: 14 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.45, delay: reduce ? 0 : i * 0.06, ease: EASE }}
            className="edge group relative rounded-card bg-surface/75 p-6 backdrop-blur-md transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-32px_rgba(139,92,246,0.4)]"
          >
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.05] text-violet-200 transition-colors group-hover:border-violet-400/35 group-hover:text-cyan-300" aria-hidden="true"><Icon size={18} /></span>
              <span className="font-mono text-[11px] tabular text-muted/60">0{i + 1}</span>
            </div>
            <h3 className="mt-5 font-display text-lg font-semibold text-fg">{title}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
