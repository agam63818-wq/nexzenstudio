'use client';

import { useSyncExternalStore } from 'react';
import { AdaptiveThree } from '@/components/three/adaptive-three';

const QUERY = '(min-width: 769px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const getSnapshot = () => window.matchMedia(QUERY).matches;
const getServerSnapshot = () => false;

// A fixed camera: the 3D layer is ambient only and never follows the pointer.
const STILL_POINTER = { x: 0, y: 0 };

/**
 * Existing animated 3D scene, kept as a quiet backdrop: low opacity, behind the
 * content, pointer-events:none. It is not even mounted on phones, touch
 * devices or when the visitor prefers reduced motion (the static gradients in
 * `.nz-hero` are used instead), so no WebGL cost is paid there.
 */
export function AmbientBackground() {
  const enabled = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!enabled) return null;
  return (
    <div aria-hidden="true" className="nz-hero-ambient">
      <AdaptiveThree pointer={STILL_POINTER} />
    </div>
  );
}
