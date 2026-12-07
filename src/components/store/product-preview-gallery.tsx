/* eslint-disable @next/next/no-img-element */
import type { StorePreviewImage } from '@/lib/store/mock-data';

export function ProductPreviewGallery({ images }: { images?: StorePreviewImage[] }) {
  if (!images?.length) return null;

  return (
    <section aria-labelledby="product-preview-gallery" className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan">Preview gallery</p>
        <h2 id="product-preview-gallery" className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Take a look before you choose.</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">These public preview images are reference visuals only. The buyer-only file stays protected until verified access is granted.</p>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <figure key={`${image.url}-${index}`} className="overflow-hidden rounded-2xl border border-white/10 bg-space-950/60">
            <img src={image.url} alt={image.alt || `${image.title || 'Product'} preview ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} className="aspect-[4/3] h-full w-full object-cover" />
            {image.title && <figcaption className="border-t border-white/10 px-4 py-3 text-xs text-slate-400">{image.title}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}
