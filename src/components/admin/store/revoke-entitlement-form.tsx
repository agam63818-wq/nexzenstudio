'use client';

import { useActionState } from 'react';
import { revokeStoreEntitlementFromForm, type AccessActionResult } from '@/app/admin/(dashboard)/store/access-actions';

const initialState: AccessActionResult = { ok: false, message: '' };

export function RevokeEntitlementForm({ entitlementId }: { entitlementId: string }) {
  const [state, action, pending] = useActionState(async (_previous: AccessActionResult, formData: FormData) => revokeStoreEntitlementFromForm(formData), initialState);
  return <form action={action} className="mt-3 flex flex-wrap items-end gap-2"><input type="hidden" name="entitlement_id" value={entitlementId} /><label className="min-w-[14rem] flex-1"><span className="text-[10px] uppercase tracking-wider text-slate-600">Revocation reason</span><input name="reason" minLength={10} required placeholder="Refund or support decision" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-red-300/50" /></label><button disabled={pending} className="tap-target rounded-lg border border-red-400/20 px-3 text-xs font-semibold text-red-200 hover:bg-red-400/10 disabled:opacity-50">{pending ? 'Revoking…' : 'Revoke access'}</button>{state.message && <p role={state.ok ? 'status' : 'alert'} className={`basis-full text-xs ${state.ok ? 'text-emerald-300' : 'text-red-300'}`}>{state.message}</p>}</form>;
}
