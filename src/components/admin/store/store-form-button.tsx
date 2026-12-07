'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

type StoreFormButtonProps = {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  type?: 'submit' | 'button' | 'reset';
  formAction?: (formData: FormData) => void | Promise<void>;
  confirmMessage?: string;
  name?: string;
  value?: string;
};

export function StoreFormButton({ children, pendingLabel = 'Working…', className, type = 'submit', formAction, confirmMessage, name, value }: StoreFormButtonProps) {
  const { pending } = useFormStatus();
  return <button type={type} name={name} value={value} formAction={formAction} disabled={pending} aria-busy={pending} onClick={(event) => { if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault(); }} className={`${className ?? ''} disabled:cursor-wait disabled:opacity-50`}>{pending ? pendingLabel : children}</button>;
}
