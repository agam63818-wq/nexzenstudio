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

  return <form onSubmit={submit} className="mt-5 rounded-2xl border border-white/10 bg-black/10 p-5"><p className="text-sm font-semibold text-white">Purchased as a guest?</p><p className="mt-1 text-xs leading-relaxed text-slate-500">We will email a one-time link after verifying ownership of your purchase email.</p><div className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="receipt email" className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-neon-cyan/40" /><button disabled={loading} className="tap-target rounded-xl bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-50">{loading ? 'Sending…' : 'Email my link'}</button></div>{message && <p role="status" className="mt-3 text-xs leading-relaxed text-slate-400">{message}</p>}</form>;
}
