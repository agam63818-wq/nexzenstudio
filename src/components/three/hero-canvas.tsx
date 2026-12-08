'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const PrismScene = dynamic(
  () => import('./prism-scene').then((m) => m.PrismScene),
  { ssr: false, loading: () => null },
);

function webglOk() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

/**
 * Desktop-only, lazy 3D layer. Mobile / reduced-motion / no-WebGL fall back to a
 * pure CSS gradient orb (no canvas is ever mounted there).
 */
export function HeroCanvas({ className }: { className?: string }) {
  const [mount, setMount] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    const evaluate = () => setMount(desktop.matches && fine.matches && !reduce.matches && webglOk());
    evaluate();
    desktop.addEventListener('change', evaluate);
    reduce.addEventListener('change', evaluate);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setPointer({ x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      desktop.removeEventListener('change', evaluate);
      reduce.removeEventListener('change', evaluate);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div className={className} aria-hidden="true">
      {/* CSS version: the default, also the mobile + reduced-motion fallback */}
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative h-[min(78vw,26rem)] w-[min(78vw,26rem)]">
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_28%,rgba(139,92,246,0.55),transparent_62%),radial-gradient(circle_at_68%_70%,rgba(34,211,238,0.35),transparent_60%)] blur-[46px]" />
          <div className="float-slow absolute inset-[16%] rounded-[38%] border border-white/10 bg-gradient-to-br from-violet-500/25 to-cyan-400/10 backdrop-blur-[2px]" />
          <div className="float-slower absolute inset-[30%] rounded-[46%] border border-white/[0.14] bg-white/[0.04]" />
          <div className="absolute inset-[26%] rounded-full border border-dashed border-white/10" />
        </div>
      </div>
      {mount && <PrismScene pointer={pointer} />}
    </div>
  );
}
