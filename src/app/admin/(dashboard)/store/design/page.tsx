import type { Metadata } from 'next';
import { Check, Palette, SlidersHorizontal, Type } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';
import { StoreThemeForm } from '@/components/admin/store/store-settings-form';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Design', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getTheme() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const { data, error } = await admin.from('store_settings').select('theme').eq('singleton', true).maybeSingle();
    if (error) throw error;
    const theme = data?.theme && typeof data.theme === 'object' && !Array.isArray(data.theme) ? data.theme as Record<string, unknown> : {};
    return typeof theme.preset === 'string' ? theme.preset : 'aurora-violet';
  } catch (error) {
    console.warn('Store design settings are not available:', error);
    return null;
  }
}

export default async function StoreDesignPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const preset = await getTheme();
  return <StoreModuleShell eyebrow="Digital store" title="Design settings" description="Tune the commerce visual system with persisted, contrast-safe presets instead of arbitrary markup or scripts."><div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.8fr]">{preset ? <StoreThemeForm preset={preset} /> : <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Design settings are migration-gated:</span> apply the prepared 0016 operations migration in staging before saving a theme.</div>}<div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-purple/15 to-transparent p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-purple">Live preview · {preset ?? 'default'}</p><div className="mt-5 rounded-2xl border border-white/10 bg-space-950/80 p-4"><div className="h-2 w-20 rounded-full bg-neon-gradient" /><div className="mt-5 h-3 w-4/5 rounded-full bg-white/15" /><div className="mt-2 h-2 w-3/5 rounded-full bg-white/10" /><div className="mt-5 flex gap-2"><span className="h-8 w-20 rounded-full bg-neon-gradient" /><span className="h-8 w-16 rounded-full border border-white/15" /></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-white/10 bg-black/10 p-4"><div className="flex items-center gap-2 text-sm font-medium text-white"><Type size={15} className="text-neon-cyan" /> Font pair</div><p className="mt-3 text-xs text-slate-500">Display: Space Grotesk · Body: Inter</p></div><div className="rounded-xl border border-white/10 bg-black/10 p-4"><div className="flex items-center gap-2 text-sm font-medium text-white"><SlidersHorizontal size={15} className="text-neon-magenta" /> Card style</div><p className="mt-3 text-xs text-slate-500">Glass · soft border · deep shadow</p></div></div><div className="mt-5 flex items-center gap-2 text-xs text-emerald-300"><Check size={14} /> Contrast-safe preset system</div></div></div></StoreModuleShell>;
}
