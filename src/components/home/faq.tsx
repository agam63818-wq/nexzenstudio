const FAQ = [
  { q: 'What exactly do I get after paying?', a: 'Digital files and access — PDF guides, setup walkthroughs or the format listed on that product page. Nothing ships physically, and every product page names its format before you buy.' },
  { q: 'Where do I find my files later?', a: 'In My Library. Every download re-checks your entitlement on the server and issues a short-lived private link, so save the page or sign in with the same account.' },
  { q: 'Is the payment safe?', a: 'Payments are processed by Razorpay. The amount and currency are validated server-side before an order is created, and card details never touch NexZen Studio.' },
  { q: 'Can I get a refund?', a: 'The Refund Policy is published before checkout and applies as written. If something is broken on our side, write to support with your order ID and we will review it.' },
  { q: 'I paid but see no files — what now?', a: 'First reopen My Library (or request the guest claim link for the email on your receipt). If it still looks empty, email support with the order ID — we answer by email.' },
] as const;

export function Faq() {
  return (
    <div className="mt-8 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface/55 backdrop-blur-md">
      {FAQ.map(({ q, a }, i) => (
        <details key={q} className="group px-5 py-1 transition-colors hover:bg-white/[0.02] sm:px-6">
          <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-medium text-fg marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-[10.5px] tabular text-muted/50">0{i + 1}</span>
              {q}
            </span>
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-transform duration-300 group-open:rotate-45 group-open:text-cyan-300">+</span>
          </summary>
          <p className="pb-5 pl-7 pr-2 text-[13.5px] leading-relaxed text-muted">{a}</p>
        </details>
      ))}
    </div>
  );
}
