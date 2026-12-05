import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// The supplied production origin is the safe fallback; deployments can still
// override it with NEXT_PUBLIC_SITE_URL for an approved custom domain or
// staging origin.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://nexzenstudio.vercel.app';
