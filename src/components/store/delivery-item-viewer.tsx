import { ExternalLink, FileArchive, FileText, LockKeyhole, PlaySquare } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';

const ICONS = [FileText, FileArchive, ExternalLink, PlaySquare];

export function DeliveryItemViewer({ product, gated = true, publicPreview = false }: { product: MockProduct; gated?: boolean; publicPreview?: boolean }) {
  const showLock = gated && !publicPreview;
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">{publicPreview ? 'Public preview' : 'Delivery map'}</p>
          <h3 className="mt-1 font-display text-lg font-bold text-white">{publicPreview ? 'What you can inspect now' : 'What arrives in your library'}</h3>
        </div>
        {showLock && <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200"><LockKeyhole size={12} /> Locked preview</span>}
      </div>
      <div className="divide-y divide-white/5">
        {product.deliveryItems.length ? product.deliveryItems.map((item, index) => {
          const Icon = ICONS[index % ICONS.length];
          return (
            <div key={item} className="flex items-center gap-3 px-5 py-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-space-950/70 text-neon-purple"><Icon size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-200">{item}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{publicPreview ? `Public preview item ${String(index + 1).padStart(2, '0')}` : `Delivery item ${String(index + 1).padStart(2, '0')} · Available after verified access`}</p>
              </div>
              {showLock && <LockKeyhole size={14} className="shrink-0 text-slate-600" />}
            </div>
          );
        }) : <p className="px-5 py-6 text-sm leading-relaxed text-slate-500">No delivery items are exposed for public preview. The recorded delivery label above is not a download link.</p>}
      </div>
    </div>
  );
}
