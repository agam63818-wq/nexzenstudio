'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/utils';

function safeNext(value: string) {
  return value.startsWith('/') && !value.startsWith('//') ? value : '/my-purchases';
}

function authRedirect(path: string, params: Record<string, string>) {
  const query = new URLSearchParams(params);
  redirect(`${path}?${query.toString()}`);
}

export async function submitBuyerAuth(formData: FormData) {
  const mode = String(formData.get('mode') ?? 'login') === 'signup' ? 'signup' : 'login';
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? '/my-purchases'));

  if (!email || !email.includes('@')) {
    authRedirect('/auth/login', { error: 'Enter a valid email address.', mode, next });
  }
  if (password.length < 8) {
    authRedirect('/auth/login', { error: 'Use a password with at least 8 characters.', mode, next });
  }

  const supabase = await createClient();
  if (mode === 'signup') {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) authRedirect('/auth/login', { error: error.message, mode, next });
    if (data.session) redirect(next);
    authRedirect('/auth/login', { message: 'Check your inbox to confirm your email, then sign in to open your library.', next });
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) authRedirect('/auth/login', { error: error.message, mode, next });
  redirect(next);
}
