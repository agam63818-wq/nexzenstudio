'use client';

import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

type Action = (formData: FormData) => void | Promise<void>;

/** A keyboard-friendly confirmation dialog for destructive server actions. */
export function ConfirmActionButton({
  children,
  formAction,
  title = 'Are you sure?',
  message,
  pendingLabel = 'Working…',
  className = '',
}: {
  children: ReactNode;
  formAction?: Action;
  title?: string;
  message: string;
  pendingLabel?: string;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { pending } = useFormStatus();

  function showDialog() {
    setOpen(true);
    window.requestAnimationFrame(() => dialogRef.current?.showModal());
  }

  function closeDialog() {
    dialogRef.current?.close();
    setOpen(false);
  }

  function confirm() {
    dialogRef.current?.close();
    setOpen(false);
    submitRef.current?.click();
  }

  return (
    <>
      <button type="button" disabled={pending} onClick={showDialog} className={`${className} disabled:cursor-wait disabled:opacity-50`}>
        {pending ? pendingLabel : children}
      </button>
      <dialog ref={dialogRef} onCancel={() => setOpen(false)} className="w-[min(92vw,30rem)] max-w-lg rounded-2xl border border-white/15 bg-space-900 p-0 text-white shadow-2xl backdrop:bg-black/70">
        {open && <div className="p-6">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{message}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={closeDialog} className="tap-target rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200 hover:bg-white/10">Cancel</button>
            <button type="button" onClick={confirm} className="tap-target rounded-lg bg-red-500/90 px-4 text-sm font-semibold text-white hover:bg-red-500">Continue</button>
          </div>
        </div>}
      </dialog>
      <button ref={submitRef} type="submit" formAction={formAction} tabIndex={-1} aria-hidden="true" className="sr-only">Confirm action</button>
    </>
  );
}
