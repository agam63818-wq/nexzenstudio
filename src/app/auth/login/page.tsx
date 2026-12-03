import type { Metadata } from 'next';
import Link from 'next/link';
import { LockKeyhole, MailCheck } from 'lucide-react';
import { submitBuyerAuth } from '@/app/auth/actions';

export const metadata: Metadata = {
  title: 'Buyer Login',
  description: 'Sign in or create a NexZen Studio buyer account to open your private product library.',
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ error?: string; message?: string; mode?: string; next?: string }>;
}

function safeNext(value: string | undefined) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/my-purchases';
}

export default async function BuyerLoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const mode = params.mode === 'signup' ? 'signup' : 'login';
  const next = safeNext(params.next);

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(155,109,255,0.14),transparent_70%)]" />
      <div className="relative mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl border border-neon-cyan/25 bg-neon-cyan/10 text-neon-cyan"><LockKeyhole size={21} /></span><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Private library</p><h1 className="mt-1 font-display text-3xl font-black text-white">{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1></div></div>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">Use an account for persistent library access across devices. You can also continue as a guest and claim access by email.</p>

        {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-red-200">{params.error}</p>}
        {params.message && <p role="status" className="mt-5 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{params.message}</p>}

        <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs font-semibold"><Link href={`/auth/login?next=${encodeURIComponent(next)}`} className={`rounded-lg px-3 py-2 text-center ${mode === 'login' ? 'bg-white/10 text-white' : 'text-slate-500'}`}>Sign in</Link><Link href={`/auth/login?mode=signup&next=${encodeURIComponent(next)}`} className={`rounded-lg px-3 py-2 text-center ${mode === 'signup' ? 'bg-white/10 text-white' : 'text-slate-500'}`}>Create account</Link></div>

        <form action={submitBuyerAuth} className="mt-5 space-y-4 rounded-[1.75rem] border border-white/10 bg-space-900/75 p-6 shadow-glass-lg sm:p-7">
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="next" value={next} />
          <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Email</span><input type="email" name="email" required autoComplete="email" className="mt-2 min-h-[48px] w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-neon-cyan/40" placeholder="you@example.com" /></label>
          <label className="block"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Password</span><input type="password" name="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className="mt-2 min-h-[48px] w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-neon-cyan/40" placeholder="At least 8 characters" /></label>
          <button type="submit" className="tap-target inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-neon-gradient text-sm font-bold text-white shadow-neon-md">{mode === 'signup' ? 'Create buyer account' : 'Sign in to my library'}</button>
        </form>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4"><MailCheck size={17} className="mt-0.5 shrink-0 text-neon-cyan" /><p className="text-xs leading-relaxed text-slate-500">New accounts may need email confirmation. After confirmation, sign in with the same purchase email and your guest purchases can be linked to your account.</p></div>
        <Link href="/my-purchases" className="mt-5 text-center text-xs font-semibold text-slate-500 transition hover:text-white">Continue to guest claim →</Link>
      </div>
    </section>
  );
}
