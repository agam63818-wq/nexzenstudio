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
        theme: { color: '#8B5CF6' },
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
    <div className="rounded-card border border-line bg-surface/70 p-5 sm:p-7">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet-300">Payment verification test</p>
      <h2 className="mt-3 font-display text-xl font-semibold leading-tight text-fg sm:text-2xl">Test ₹60 for {product.title}</h2>
      <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
        This guest flow creates only a Razorpay Test order. The server reads the published Production catalog price, verifies the Razorpay signature and fetches payment status. No NexZen Studio login or registration is required, and no Supabase order, entitlement or download is created.
      </p>

      <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-3.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200">Razorpay Test mode</p>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-amber-100/70">Use Razorpay Test instruments only. This is not a live charge and does not grant product access.</p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4 border-y border-line py-4">
        <span className="text-[12.5px] text-muted">Server-validated test amount</span>
        <span className="font-mono text-xl font-medium tabular text-fg">{formatINR(6000)}</span>
      </div>

      <form onSubmit={startCheckout} className="mt-4">
        <button
          type="submit"
          disabled={state === 'loading' || state === 'pending'}
          className="inline-flex min-h-[50px] w-full items-center justify-center rounded-full bg-brand text-[13.5px] font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          {state === 'loading' ? 'Preparing Test order…' : state === 'pending' ? 'Verifying Test payment…' : 'Open Razorpay Test Checkout'}
        </button>
      </form>

      {message && (
        <p
          role={state === 'failed' ? 'alert' : 'status'}
          className={`mt-3.5 rounded-xl border p-3 text-[11.5px] leading-relaxed ${
            state === 'failed'
              ? 'border-rose-400/25 bg-rose-400/10 text-rose-200'
              : state === 'success'
                ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                : 'border-line bg-white/[0.03] text-muted'
          }`}
        >
          {message}
        </p>
      )}

      <p className="mt-4 text-[10.5px] leading-relaxed text-muted/70">
        No card data reaches NexZen Studio. Razorpay handles the Test payment form; the server remains the source of truth for verification.
      </p>
    </div>
  );
}
