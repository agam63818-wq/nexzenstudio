'use client';

import { useActionState } from 'react';
import { createStoreRefund, type RefundActionResult } from '@/app/admin/(dashboard)/store/refund-actions';

const initialState: RefundActionResult = { ok: false, message: '' };

export function RefundForm({ orderId, paymentId, paymentIdForProvider, maxAmountPaise }: { orderId: string; paymentId: string; paymentIdForProvider?: string; maxAmountPaise: number }) {
  const [state, action, pending] = useActionState(async (_previous: RefundActionResult, formData: FormData) => createStoreRefund(formData), initialState);
  return <form action={action} className="mt-4 rounded-xl border border-red-400/15 bg-red-400/5 p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-red-200">Payment controls</p><p className="mt-1 text-xs leading-relaxed text-slate-500">Test Mode refund only. A processed refund revokes the related digital entitlement; a pending refund keeps access until confirmation.</p><input type="hidden" name="order_id" value={orderId} /><input type="hidden" name="payment_id" value={paymentId} /><input type="hidden" name="provider_payment_id" value={paymentIdForProvider ?? ''} /><div className="mt-3 flex flex-wrap items-end gap-3"><label className="block"><span className="text-[10px] uppercase tracking-wider text-slate-500">Amount in paise</span><input name="amount_paise" type="number" min="1" max={maxAmountPaise} defaultValue={maxAmountPaise} required className="mt-1 w-44 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-red-300/50" /></label><button disabled={pending} className="tap-target rounded-lg border border-red-300/30 px-3 text-xs font-semibold text-red-100 hover:bg-red-400/10 disabled:opacity-50">{pending ? 'Requesting…' : 'Request refund'}</button></div>{state.message && <p role={state.ok ? 'status' : 'alert'} className={`mt-3 text-xs ${state.ok ? 'text-emerald-300' : 'text-red-300'}`}>{state.message}</p>}</form>;
}
