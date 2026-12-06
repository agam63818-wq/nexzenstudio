'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { FolderOpen, MousePointerClick, ShieldCheck } from 'lucide-react';

const STEPS = [
  { title: 'Choose a product', body: 'Browse the Digital Store and open the product page to see what is included, the file format and the price.', Icon: MousePointerClick },
  { title: 'Pay securely with Razorpay', body: 'Payment is completed on Razorpay. The price is checked on the server before your order is created.', Icon: ShieldCheck },
  { title: 'Access your files in My Library', body: 'After payment is verified, your files appear in My Library and are opened through short-lived private links.', Icon: FolderOpen },
] as const;

export function DeliveryTimeline() {
  const reduce = useReducedMotion();
  return (
    <ol className="relative mt-10 grid gap-5 md:grid-cols-3">
      {STEPS.map(({ title, body, Icon }, i) => (
        <motion.li
          key={title}
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: reduce ? 0 : i * 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative rounded-2xl border border-white/10 bg-white/[0.035] p-6"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full border border-neon-purple/40 bg-neon-purple/15 font-display text-sm font-bold text-white" aria-hidden="true">{i + 1}</span>
            <Icon size={20} className="text-neon-cyan" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-white">{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{body}</p>
        </motion.li>
      ))}
    </ol>
  );
}
