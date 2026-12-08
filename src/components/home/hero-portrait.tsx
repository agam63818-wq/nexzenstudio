'use client';

import { useEffect, useRef } from 'react';

/**
 * Hero portrait — the owner's photo, cut out on a transparent background.
 *
 * The source WebPs are RGBA with a fully transparent backdrop, so the figure
 * stands directly on the page: no card, no box, no visible rectangle. Behind it
 * sits a soft violet→cyan glow and a faint arc, both radially masked so their
 * own edges dissolve into the page. The bottom of the photo is faded with a
 * gradient mask so the cutout merges into the background.
 *
 * Parallax: transform-only (GPU friendly), pointer + scroll, enabled ONLY for
 * desktop-class devices (>=1024px, hover + fine pointer) and never when the
 * user prefers reduced motion. Touch devices get a completely static image.
 */
export function HeroPortrait() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const query = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let currentX = 0;
    let currentY = 0;
    let listening = false;

    const targetY = () => pointerY * -6 + Math.min(window.scrollY, 600) * 0.04;

    const tick = () => {
      frame = 0;
      const tx = pointerX * -9;
      const ty = targetY();
      currentX += (tx - currentX) * 0.12;
      currentY += (ty - currentY) * 0.12;
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      if (Math.abs(tx - currentX) > 0.05 || Math.abs(ty - currentY) > 0.05) frame = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onPointerMove = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
      schedule();
    };

    const enable = () => {
      if (listening) return;
      listening = true;
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('scroll', schedule, { passive: true });
    };
    const disable = () => {
      if (!listening) return;
      listening = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', schedule);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      el.style.transform = '';
    };
    const sync = () => (query.matches ? enable() : disable());
    sync();
    query.addEventListener('change', sync);
    return () => {
      query.removeEventListener('change', sync);
      disable();
    };
  }, []);

  return (
    <div className="nz-portrait-wrap">
      {/* Glow + arc behind the cutout. Both are radially masked: no hard edges. */}
      <div aria-hidden="true" className="nz-portrait-glow" />
      <div aria-hidden="true" className="nz-portrait-ring" />
      <div aria-hidden="true" className="nz-portrait-ring nz-portrait-ring-2" />

      <div ref={ref} className="nz-portrait-parallax">
        <picture>
          <source media="(max-width: 768px)" srcSet="/images/agam-nexzen-studio-mobile.webp" width={640} height={600} />
          <img
            src="/images/agam-nexzen-studio.webp"
            alt="Agam, founder of NexZen Studio"
            className="nz-portrait-img"
            width={1295}
            height={1214}
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
        </picture>
      </div>

      {/* True statements only. Float on desktop, static on mobile / reduced motion. */}
      <span className="nz-chip nz-chip-1">
        <span className="h-1.5 w-1.5 rounded-full bg-violet-400" aria-hidden="true" />
        PDF guides
      </span>
      <span className="nz-chip nz-chip-2">
        <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" aria-hidden="true" />
        Step-by-step
      </span>
      <span className="nz-chip nz-chip-3">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
        Instant private delivery
      </span>
    </div>
  );
}
