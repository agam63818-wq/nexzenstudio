'use client';

import Script from 'next/script';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { StoreProductRecord } from '@/lib/store/commerce';
import { formatINR } from '@/lib/store/mock-data';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, handler: (response: unknown) => void) => void };
  }
}

type CheckoutOrder = {
  error?: string;
  localOrderId?: string;
  providerOrderId?: string;
  amountPaise?: number;
  currency?: string;
  keyId?: string;
  mode?: 'test' | 'live';
  modeLabel?: string;
};

type CheckoutVerification = {
  error?: string;
  localOrderId?: string;
  duplicate?: boolean;
};

export function CheckoutClient({
  product,
  apiBase = '/api/store/test-payment',
  testMode,
}: {
  product: StoreProductRecord;
  apiBase?: string;
  testMode?: boolean;
}) {
  const router = useRouter();
  const isPersistedCheckout = apiBase === '/api/store/checkout';
  const isTestMode = testMode ?? !isPersistedCheckout;
  const [state, setState] = useState<'idle' | 'loading' | 'pending' | 'success' | 'failed' | 'cancelled'>('idle');
  const [message, setMessage] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  async function startCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage(isTestMode
      ? isPersistedCheckout ? 'Creating a staging Razorpay Test order…' : 'Creating a server-authorized Razorpay Test order…'
      : 'Creating your secure Razorpay order…');

    try {
      const orderResponse = await fetch(`${apiBase}/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(isPersistedCheckout ? { 'Idempotency-Key': crypto.randomUUID() } : {}),
        },
        body: JSON.stringify(isPersistedCheckout ? {
          items: [{ slug: product.slug, quantity: 1 }],
          customerName,
          email,
          customerPhone,
        } : {}),
      });
      const order = await orderResponse.json() as CheckoutOrder;
      const validAmount = Number.isInteger(order.amountPaise) && Number(order.amountPaise) > 0;
      const validMode = isTestMode ? order.mode === 'test' : order.mode === 'live';
      if (!orderResponse.ok || !order.providerOrderId || !order.keyId || !validMode || !validAmount || !order.currency || (isPersistedCheckout && !order.localOrderId)) {
        throw new Error(order.error ?? (isTestMode ? 'Unable to start Razorpay Test checkout.' : 'Unable to start secure checkout.'));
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
        ...(isPersistedCheckout ? { prefill: { name: customerName, email, contact: `+91${customerPhone}` } } : {}),
        theme: { color: '#8B5CF6' },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setState('pending');
          setMessage(isTestMode ? 'Payment returned. Verifying the Razorpay signature and captured status on the server…' : 'Payment returned. Verifying the signature, amount and captured status on the server…');
          try {
            const verifyResponse = await fetch(`${apiBase}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(isPersistedCheckout ? { localOrderId: order.localOrderId, ...response } : response),
            });
            const verification = await verifyResponse.json() as CheckoutVerification;
            if (!verifyResponse.ok) throw new Error(verification.error ?? 'Payment verification failed.');
            terminalState = 'success';
            if (isPersistedCheckout && verification.localOrderId) {
              setMessage(isTestMode ? 'Test payment verified. Opening your secure delivery page…' : 'Payment verified. Opening your secure download page…');
              router.push(`/checkout/success?order=${encodeURIComponent(verification.localOrderId)}`);
              return;
            }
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
              if (!isPersistedCheckout) {
                void fetch(`${apiBase}/cancelled`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ razorpay_order_id: order.providerOrderId }),
                  keepalive: true,
                }).catch(() => undefined);
              }
              setState('cancelled');
              setMessage(isTestMode && !isPersistedCheckout
                ? 'Razorpay Test checkout was cancelled. No payment was verified and no Supabase record was created.'
                : 'Checkout was cancelled. No payment was verified.');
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
            body: JSON.stringify(isPersistedCheckout
              ? { localOrderId: order.localOrderId, razorpay_order_id: failedOrderId, razorpay_payment_id: failedPaymentId }
              : { razorpay_order_id: failedOrderId, razorpay_payment_id: failedPaymentId }),
            keepalive: true,
          }).catch(() => undefined);
        }
        setState('failed');
        setMessage(isTestMode && !isPersistedCheckout
          ? 'Razorpay reported a failed Test payment. No payment was verified and no Supabase record was created.'
          : 'Razorpay reported a failed payment. If money was deducted, it will be reconciled from the provider.');
      });
      checkout.open();
    } catch (error) {
      setState('failed');
      setMessage(error instanceof Error ? error.message : (isTestMode ? 'Unable to start Razorpay Test checkout.' : 'Unable to start secure checkout.'));
    }
  }

  return (
    <div className="rounded-card border border-line bg-surface/70 p-5 sm:p-7">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet-300">{isTestMode ? 'Payment verification test' : 'Secure digital checkout'}</p>
      <h2 className="mt-3 font-display text-xl font-semibold leading-tight text-fg sm:text-2xl">{isTestMode ? `Test ₹60 for ${product.title}` : `Get ${product.title}`}</h2>
      <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
        {isTestMode
          ? isPersistedCheckout
            ? 'This staging checkout uses Razorpay Test Mode but the existing server-side commerce path. The server verifies the signature, captured status, amount and currency before creating one staging order and granting delivery access.'
            : 'This guest flow creates only a Razorpay Test order. The server reads the published catalog price, verifies the Razorpay signature and fetches payment status. No NexZen Studio login or registration is required, and no Supabase order, entitlement or download is created.'
          : 'Enter the details for your receipt. Razorpay handles the payment form; the server remains authoritative for the product, price, signature, captured status and private delivery access.'}
      </p>

      {isTestMode && (
        <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200">{isPersistedCheckout ? 'Razorpay Test Mode · staging commerce' : 'Razorpay Test Mode'}</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-amber-100/70">Use Razorpay Test instruments only. This is not a live charge.{isPersistedCheckout ? ' The staging order and access rows are created only after server verification.' : ' No product access is created by this provider-only flow.'}</p>
        </div>
      )}

      {(!isTestMode || isPersistedCheckout) && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Full name</span>
            <input required minLength={2} maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" className="mt-1.5 min-h-[46px] w-full rounded-xl border border-line bg-ink/50 px-3.5 text-[13px] text-fg outline-none transition placeholder:text-muted/50 focus:border-cyan-400/50" placeholder="Your full name" />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Email</span>
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="mt-1.5 min-h-[46px] w-full rounded-xl border border-line bg-ink/50 px-3.5 text-[13px] text-fg outline-none transition placeholder:text-muted/50 focus:border-cyan-400/50" placeholder="you@example.com" />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Indian mobile number</span>
            <input required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value.replace(/[^0-9]/g, '').slice(0, 10))} autoComplete="tel" className="mt-1.5 min-h-[46px] w-full rounded-xl border border-line bg-ink/50 px-3.5 text-[13px] text-fg outline-none transition placeholder:text-muted/50 focus:border-cyan-400/50" placeholder="9876543210" />
            <span className="mt-1 block text-[10px] text-muted/60">10 digits, starting with 6–9</span>
          </label>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-4 border-y border-line py-4">
        <span className="text-[12.5px] text-muted">{isTestMode ? 'Server-validated test amount' : 'Server-validated amount'}</span>
        <span className="font-mono text-xl font-medium tabular text-fg">{formatINR(isTestMode && !isPersistedCheckout ? 6000 : Number(product.price_paise))}</span>
      </div>

      <form onSubmit={startCheckout} className="mt-4">
        <button
          type="submit"
          disabled={state === 'loading' || state === 'pending'}
          className="inline-flex min-h-[50px] w-full items-center justify-center rounded-full bg-brand text-[13.5px] font-semibold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          {state === 'loading' ? (isTestMode ? 'Preparing Test order…' : 'Preparing secure order…') : state === 'pending' ? 'Verifying payment…' : isTestMode ? 'Open Razorpay Test Checkout' : 'Continue to secure payment'}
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
        No card data reaches NexZen Studio. Razorpay handles the payment form; the server remains the source of truth for verification.
      </p>
    </div>
  );
}
