/* eslint-disable @next/next/no-img-element */
import type { StorePreviewImage } from '@/lib/store/mock-data';

export function ProductPreviewGallery({ images, className = 'mt-8' }: { images?: StorePreviewImage[]; className?: string }) {
  if (!images?.length) return null;

  return (
    <section aria-labelledby="product-preview-gallery" className={`${className} rounded-card border border-line bg-surface/50 p-5 sm:p-7`}>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">Preview gallery</p>
      <h2 id="product-preview-gallery" className="mt-2 font-display text-xl font-semibold text-fg sm:text-2xl">Look before you decide.</h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Public preview images are reference visuals. The buyer-only file stays protected until verified access is granted.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <figure key={`${image.url}-${index}`} className="overflow-hidden rounded-2xl border border-line bg-ink/60">
            <img
              src={image.url}
              alt={image.alt || `${image.title || 'Product'} preview ${index + 1}`}
              loading={index === 0 ? 'eager' : 'lazy'}
              className="aspect-[4/3] w-full object-cover"
            />
            {image.title && <figcaption className="border-t border-line px-3.5 py-2.5 text-[11.5px] text-muted">{image.title}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}
