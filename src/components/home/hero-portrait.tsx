'use client';

import { useEffect, useRef } from 'react';

/**
 * Hero portrait. Markup follows the supplied spec: a <picture> with a mobile
 * source and a high-priority desktop <img> with explicit width/height (no
 * layout shift).
 *
 * Parallax: transform-only (GPU friendly), pointer + scroll, enabled ONLY for
 * desktop-class devices (>=769px, hover + fine pointer) and never when the
 * user prefers reduced motion. Touch devices get a static image.
 */
export function HeroPortrait() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const query = window.matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let currentX = 0;
    let currentY = 0;
    let listening = false;

    const targetY = () => pointerY * -6 + Math.min(window.scrollY, 600) * 0.05;

    const tick = () => {
      frame = 0;
      const tx = pointerX * -10;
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
    <div className="nz-hero-portrait-wrap" aria-hidden={false}>
      <div ref={ref} className="nz-hero-parallax">
        <picture>
          <source media="(max-width: 768px)" srcSet="/images/agam-nexzen-studio-mobile.webp" width={640} height={600} />
          {/* Plain <img> on purpose: art-directed <picture>, fetchPriority and fixed dimensions. */}
          <img
            src="/images/agam-nexzen-studio.webp"
            alt="Agam, founder of NexZen Studio"
            className="nz-hero-portrait"
            width={1107}
            height={1038}
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
        </picture>
      </div>
    </div>
  );
}
