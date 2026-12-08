'use client';

import { useState } from 'react';

export function GuestClaimForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/store/guest/request-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json()) as { message?: string; error?: string };
      setMessage(response.ok ? body.message ?? 'Check your inbox for a secure link.' : body.error ?? 'Unable to request a library link.');
    } catch {
      setMessage('Unable to request a library link right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-line bg-white/[0.025] p-4 sm:p-5">
      <p className="text-[13.5px] font-semibold text-fg">Purchased as a guest?</p>
      <p className="mt-1 text-[11.5px] leading-relaxed text-muted">We email a one-time link once ownership of the purchase email is verified.</p>
      <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="receipt email"
          className="min-h-[46px] flex-1 rounded-xl border border-line bg-ink/50 px-3.5 text-[13px] text-fg outline-none transition placeholder:text-muted/50 focus:border-cyan-400/50"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-white/[0.08] px-4 text-[12.5px] font-semibold text-fg transition hover:bg-white/[0.14] disabled:opacity-50"
        >
          {loading ? 'Sending…' : 'Email my link'}
        </button>
      </div>
      {message && <p role="status" className="mt-3 text-[11.5px] leading-relaxed text-muted">{message}</p>}
    </form>
  );
}
