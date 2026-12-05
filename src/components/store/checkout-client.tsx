'use client';

import Script from 'next/script';
import { useState } from 'react';
import type { StoreProductRecord } from '@/lib/store/commerce';
import { formatINR } from '@/lib/store/mock-data';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, handler: (response: unknown) => void) => void };
  }
}

export function CheckoutClient({ product, salesPageSlug, apiBase = '/api/store/checkout', analyticsEndpoint = '/api/store/events' }: { product: StoreProductRecord; salesPageSlug?: string; apiBase?: string; analyticsEndpoint?: string | null }) {
  const [email, setEmail] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'pending' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function startCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage('Creating a secure order from the current product price…');
    if (analyticsEndpoint) {
      void fetch(analyticsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'checkout_start', productSlug: product.slug, pageSlug: salesPageSlug }),
        keepalive: true,
      }).catch(() => undefined);
    }

    try {
      const idempotencyKey = crypto.randomUUID();
      const orderResponse = await fetch(`${apiBase}/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ items: [{ slug: product.slug, quantity: 1 }], email, couponCode: couponCode.trim() || undefined, salesPageSlug }),
      });
      const order = (await orderResponse.json()) as { error?: string; localOrderId?: string; providerOrderId?: string; amountPaise?: number; discountPaise?: number; currency?: string; keyId?: string; mode?: 'test'; modeLabel?: string };
      if (!orderResponse.ok || !order.providerOrderId || !order.keyId || order.mode !== 'test') throw new Error(order.error ?? 'Unable to start checkout.');
      if (order.discountPaise) setMessage(`Coupon applied: ${formatINR(order.discountPaise)} off. Opening secure payment…`);
      if (!window.Razorpay) throw new Error('Razorpay Checkout is still loading. Please try again.');

      let paymentVerified = false;
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'NexZen Studio',
        description: product.title,
        order_id: order.providerOrderId,
        prefill: { email },
        notes: { local_order_id: order.localOrderId },
        theme: { color: '#9b6dff' },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setState('pending');
          setMessage('Payment returned. Verifying the captured payment securely…');
          try {
            const verifyResponse = await fetch(`${apiBase}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ localOrderId: order.localOrderId, ...response }),
            });
            const verification = (await verifyResponse.json()) as { error?: string };
            if (!verifyResponse.ok) throw new Error(verification.error ?? 'Payment verification failed.');
            paymentVerified = true;
            setState('success');
            setMessage('Payment verified. Your product access is ready in My Library.');
          } catch (error) {
            setState('error');
            setMessage(error instanceof Error ? error.message : 'Payment verification failed.');
          }
        },
        modal: {
          ondismiss: () => {
            if (!paymentVerified) {
              void fetch(`${apiBase}/cancelled`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ localOrderId: order.localOrderId, razorpay_order_id: order.providerOrderId }),
                keepalive: true,
              }).catch(() => undefined);
              setState('idle');
              setMessage('Checkout was closed. No access was granted.');
            }
          },
        },
      });
      checkout.on('payment.failed', (failureResponse: unknown) => {
        const failure = failureResponse as { error?: { metadata?: { order_id?: string; payment_id?: string } } };
        const failedOrderId = failure.error?.metadata?.order_id;
        const failedPaymentId = failure.error?.metadata?.payment_id;
        if (failedOrderId && failedPaymentId) {
          void fetch(`${apiBase}/failed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ localOrderId: order.localOrderId, razorpay_order_id: failedOrderId, razorpay_payment_id: failedPaymentId }),
            keepalive: true,
          }).catch(() => undefined);
        }
        setState('error');
        setMessage('Payment was not captured. No access was granted; you can safely try again.');
      });
      checkout.open();
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'Unable to start checkout.');
    }
  }

  return (
    <div className="rounded-[2rem] border border-white/10 bg-space-900/80 p-6 shadow-glass-lg sm:p-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple">Secure checkout</p>
      <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white">Unlock {product.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">The server re-reads the published product price and creates the Razorpay order in paise. Access is granted only after signature and captured-payment verification.</p>
      <div className="mt-5 rounded-2xl border border-amber-300/25 bg-amber-300/5 p-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-200">Razorpay Test Mode</p><p className="mt-2 text-xs leading-relaxed text-amber-100/70">This protected checkout uses Test Mode credentials and test instruments only. It does not create a live charge. Test orders stay in the isolated Test Mode Store environment.</p></div>

      <div className="mt-6 border-y border-white/10 py-5"><div className="flex items-center justify-between gap-4"><span className="text-sm text-slate-400">One-time access</span><span className="font-display text-2xl font-black text-white">{formatINR(product.price_paise)}</span></div><p className="mt-2 text-[11px] text-slate-600">Any coupon is validated against the current server catalog before the provider order is created.</p></div>

      <form onSubmit={startCheckout} className="mt-6 space-y-4">
        <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Email for receipt and secure library access</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="mt-2 min-h-[48px] w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-neon-purple/50" /></label>
        <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Coupon code <span className="normal-case tracking-normal text-slate-700">optional</span></span><input value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} maxLength={32} autoCapitalize="characters" placeholder="WELCOME10" className="mt-2 min-h-[48px] w-full rounded-xl border border-white/10 bg-black/20 px-4 font-mono text-sm uppercase text-white outline-none placeholder:text-slate-600 focus:border-neon-purple/50" /></label>
        <button type="submit" disabled={state === 'loading' || state === 'pending'} className="tap-target w-full rounded-full bg-neon-gradient text-sm font-bold text-white shadow-neon-md transition hover:shadow-neon-lg disabled:cursor-wait disabled:opacity-60">{state === 'loading' ? 'Preparing secure order…' : state === 'pending' ? 'Verifying payment…' : 'Continue to Razorpay'}</button>
      </form>

      {message && <p role={state === 'error' ? 'alert' : 'status'} className={`mt-4 rounded-xl border p-3 text-xs leading-relaxed ${state === 'error' ? 'border-red-400/25 bg-red-400/10 text-red-200' : state === 'success' ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-slate-400'}`}>{message}</p>}
      {state === 'success' && <a href="/my-purchases" className="mt-4 inline-flex text-sm font-semibold text-neon-cyan hover:text-white">Open My Library →</a>}
      <p className="mt-6 text-[11px] leading-relaxed text-slate-600">Never share payment credentials with NexZen Studio. Razorpay handles the payment form. This page never receives card data.</p>
    </div>
  );
}
