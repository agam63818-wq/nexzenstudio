import { ExternalLink, FileArchive, FileText, LockKeyhole, PlaySquare } from 'lucide-react';
import type { MockProduct } from '@/lib/store/mock-data';
import { Badge } from '@/components/ui/badge';

const ICONS = [FileText, FileArchive, ExternalLink, PlaySquare];

export function DeliveryItemViewer({ product, gated = true, publicPreview = false }: { product: MockProduct; gated?: boolean; publicPreview?: boolean }) {
  const showLock = gated && !publicPreview;
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface/60">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">{publicPreview ? 'Public preview' : 'Delivery map'}</p>
          <h3 className="mt-1.5 font-display text-[17px] font-semibold text-fg">{publicPreview ? 'What you can inspect now' : 'What arrives in your library'}</h3>
        </div>
        {showLock && <Badge tone="warn" mono><LockKeyhole size={11} /> Locked</Badge>}
      </div>
      <ul className="divide-y divide-line">
        {product.deliveryItems.map((item, index) => {
          const Icon = ICONS[index % ICONS.length];
          return (
            <li key={item} className="flex items-center gap-3 px-5 py-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.04] text-violet-200" aria-hidden="true"><Icon size={15} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-fg/90">{item}</p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted/60">
                  {publicPreview ? `Preview ${String(index + 1).padStart(2, '0')}` : `Item ${String(index + 1).padStart(2, '0')} · after verified access`}
                </p>
              </div>
              {showLock && <LockKeyhole size={13} className="shrink-0 text-muted/40" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
