'use client';

import dynamic from 'next/dynamic';
import {
  Component,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useDeviceCapability } from '@/lib/use-device-capability';

const AuroraBackdropScene = dynamic(
  () => import('@/components/three/aurora-backdrop-scene').then((m) => m.AuroraBackdropScene),
  { ssr: false, loading: () => null },
);

const MEDIA_QUERY = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

// Start fetching the 3D scene chunk immediately on eligible desktop/tablet viewports
// so it paints on first hydration, while mobile / reduced-motion never downloads it.
if (typeof window !== 'undefined' && window.matchMedia(MEDIA_QUERY).matches) {
  void import('@/components/three/aurora-backdrop-scene');
}

function subscribeMedia(onChange: () => void) {
  const mq = window.matchMedia(MEDIA_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
const getMediaSnapshot = () => window.matchMedia(MEDIA_QUERY).matches;
const getMediaServerSnapshot = () => false;

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Full-viewport fixed 3D studio backdrop.
 * - Mounted once in RootLayout (single WebGL context, zero navigation flicker).
 * - Desktop & tablet with reduced-motion off: renders volumetric GLSL aurora + depth bokeh.
 * - Mobile / reduced-motion / no-WebGL: renders zero WebGL overhead; CSS .aurora fallback remains.
 * - Strictly pointer-events-none behind page content.
 */
export function AmbientBackdrop() {
  const enabled = useSyncExternalStore(subscribeMedia, getMediaSnapshot, getMediaServerSnapshot);
  const tier = useDeviceCapability();
  const [glReady, setGlReady] = useState(false);
  const [errored, setErrored] = useState(false);

  const pointer = useRef({ x: 0, y: 0 });
  const scrollProgress = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    if (!hasWebGL()) return;
    // Defer WebGL check/mount to post-hydration so SSR & initial paint match cleanly.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGlReady(true);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !glReady) return;

    const updateScroll = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      scrollProgress.current = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled, glReady]);

  if (!enabled || !glReady || errored) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <CanvasErrorBoundary onError={() => setErrored(true)}>
        <AuroraBackdropScene
          tier={tier}
          pointer={pointer}
          scrollProgress={scrollProgress}
        />
      </CanvasErrorBoundary>
      {/* Top & bottom ink vignette so header/footer seams remain razor-clean */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_85%_at_50%_35%,transparent_38%,rgba(7,8,15,0.68)_100%)]" />
    </div>
  );
}
