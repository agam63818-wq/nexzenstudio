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

type TestOrder = {
  error?: string;
  providerOrderId?: string;
  amountPaise?: number;
  currency?: string;
  keyId?: string;
  mode?: 'test';
  modeLabel?: string;
};

export function CheckoutClient({ product, apiBase = '/api/store/test-payment' }: { product: StoreProductRecord; apiBase?: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'pending' | 'success' | 'failed' | 'cancelled'>('idle');
  const [message, setMessage] = useState('');

  async function startCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage('Creating a server-authorized Razorpay Test order…');

    try {
      const orderResponse = await fetch(`${apiBase}/create-order`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const order = await orderResponse.json() as TestOrder;
      if (!orderResponse.ok || !order.providerOrderId || !order.keyId || order.mode !== 'test' || order.amountPaise !== 6000 || order.currency !== 'INR') {
        throw new Error(order.error ?? 'Unable to start Razorpay Test checkout.');
      }
      if (!window.Razorpay) throw new Error('Razorpay Checkout is still loading. Please try again.');

      let terminalState: 'success' | 'failed' | 'cancelled' | null = null;
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'NexZen Studio',
        description: product.title,
        order_id: order.providerOrderId,
        theme: { color: '#9b6dff' },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setState('pending');
          setMessage('Payment returned. Verifying the Razorpay signature and captured status on the server…');
          try {
            const verifyResponse = await fetch(`${apiBase}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verification = await verifyResponse.json() as { error?: string };
            if (!verifyResponse.ok) throw new Error(verification.error ?? 'Payment verification failed.');
            terminalState = 'success';
            setState('success');
            setMessage('Razorpay Test payment verified successfully. No Supabase commerce record or entitlement was created.');
          } catch (error) {
            terminalState = 'failed';
            setState('failed');
            setMessage(error instanceof Error ? error.message : 'Payment verification failed.');
          }
        },
        modal: {
          ondismiss: () => {
            if (!terminalState) {
              void fetch(`${apiBase}/cancelled`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ razorpay_order_id: order.providerOrderId }),
                keepalive: true,
              }).catch(() => undefined);
              setState('cancelled');
              setMessage('Razorpay Test checkout was cancelled. No payment was verified and no Supabase record was created.');
            }
          },
        },
      });
      checkout.on('payment.failed', (failureResponse: unknown) => {
        const failure = failureResponse as { error?: { metadata?: { order_id?: string; payment_id?: string } } };
        const failedOrderId = failure.error?.metadata?.order_id || order.providerOrderId;
        const failedPaymentId = failure.error?.metadata?.payment_id;
        terminalState = 'failed';
        if (failedOrderId && failedPaymentId) {
          void fetch(`${apiBase}/failed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ razorpay_order_id: failedOrderId, razorpay_payment_id: failedPaymentId }),
            keepalive: true,
          }).catch(() => undefined);
        }
        setState('failed');
        setMessage('Razorpay reported a failed Test payment. No payment was verified and no Supabase record was created.');
      });
      checkout.open();
    } catch (error) {
      setState('failed');
      setMessage(error instanceof Error ? error.message : 'Unable to start Razorpay Test checkout.');
    }
  }

  return (
    <div className="rounded-[2rem] border border-white/10 bg-space-900/80 p-6 shadow-glass-lg sm:p-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple">Payment verification test</p>
      <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white">Test ₹60 for {product.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">This guest flow creates only a Razorpay Test order. The server reads the published Production catalog price, verifies the Razorpay signature and fetches payment status. No NexZen Studio login or registration is required, and no Supabase order, entitlement or download is created.</p>
      <div className="mt-5 rounded-2xl border border-amber-300/25 bg-amber-300/5 p-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-200">Razorpay Test Mode</p><p className="mt-2 text-xs leading-relaxed text-amber-100/70">Use Razorpay Test instruments only. This is not a live charge and does not grant product access.</p></div>
      <div className="mt-6 border-y border-white/10 py-5"><div className="flex items-center justify-between gap-4"><span className="text-sm text-slate-400">Server-validated test amount</span><span className="font-display text-2xl font-black text-white">{formatINR(6000)}</span></div></div>
      <form onSubmit={startCheckout} className="mt-6">
        <button type="submit" disabled={state === 'loading' || state === 'pending'} className="tap-target w-full rounded-full bg-neon-gradient text-sm font-bold text-white shadow-neon-md transition hover:shadow-neon-lg disabled:cursor-wait disabled:opacity-60">{state === 'loading' ? 'Preparing Test order…' : state === 'pending' ? 'Verifying Test payment…' : 'Open Razorpay Test Checkout'}</button>
      </form>
      {message && <p role={state === 'failed' ? 'alert' : 'status'} className={`mt-4 rounded-xl border p-3 text-xs leading-relaxed ${state === 'failed' ? 'border-red-400/25 bg-red-400/10 text-red-200' : state === 'success' ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-slate-400'}`}>{message}</p>}
      <p className="mt-6 text-[11px] leading-relaxed text-slate-600">No card data reaches NexZen Studio. Razorpay handles the Test payment form; the server remains the source of truth for verification.</p>
    </div>
  );
}
