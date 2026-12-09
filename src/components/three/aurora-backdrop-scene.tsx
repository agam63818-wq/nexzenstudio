'use client';

import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface BackdropInput {
  tier: 'high' | 'low';
  pointer: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: React.MutableRefObject<number>;
}

/** Deterministic PRNG so buffer generation is pure across renders. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── 3D Perspective Volumetric Aurora Wave Shader ──────────────────────────── */
const WAVE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uScroll;
  uniform float uSpeed;
  uniform float uAmp;
  uniform float uSeed;

  varying vec2 vUv;
  varying float vHeight;
  varying float vRidge;

  float waveHeight(vec2 p, float t) {
    float a = sin(p.x * 0.36 + t * 0.52 + uSeed) * cos(p.y * 0.32 - t * 0.34);
    float b = sin(p.x * 0.72 - p.y * 0.46 + t * 0.68 + uSeed * 1.4) * 0.5;
    float c = cos(p.x * 0.20 + p.y * 0.64 - t * 0.38) * 0.7;
    return (a + b + c) * 0.52;
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    float t = uTime * uSpeed;
    vec2 samplePos = pos.xy + vec2(uPointer.x * 0.75, uPointer.y * 0.55 - uScroll * 2.1);

    float h0 = waveHeight(samplePos, t);
    float hx = waveHeight(samplePos + vec2(0.2, 0.0), t);
    float hy = waveHeight(samplePos + vec2(0.0, 0.2), t);

    float envelope = sin(uv.x * 3.14159265) * sin(uv.y * 3.14159265);
    pos.z += h0 * uAmp * (0.2 + 0.8 * envelope);

    float slope = length(vec2(h0 - hx, h0 - hy)) * 4.5;
    vHeight = h0;
    vRidge = clamp(slope, 0.0, 1.0);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WAVE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uScroll;
  uniform float uContourDensity;
  uniform vec3 uColorDeep;
  uniform vec3 uColorMid;
  uniform vec3 uColorCrest;

  varying vec2 vUv;
  varying float vHeight;
  varying float vRidge;

  void main() {
    // Radial elliptical fade so the mesh boundary completely vanishes into #07080F
    // (GLSL smoothstep requires edge0 < edge1, so invert with 1.0 - smoothstep)
    vec2 centered = (vUv - 0.5) * vec2(2.05, 2.15);
    float edgeMask = 1.0 - smoothstep(0.18, 1.0, length(centered));

    // Sculptural silk folds + ultra-fine delicate light filaments (no harsh cyan blobs)
    float crest = smoothstep(-0.42, 0.88, vHeight);
    float contourWave = 0.5 + 0.5 * sin(vHeight * uContourDensity - uTime * 0.42);
    float filament = pow(contourWave, 16.0);
    float silkSheen = smoothstep(0.22, 0.92, 0.5 + 0.5 * sin(vUv.x * 4.5 - vUv.y * 2.2 + vHeight * 1.6));

    vec3 col = mix(uColorDeep, uColorMid, crest);
    col = mix(col, uColorCrest, clamp(vRidge * 0.34 + filament * 0.42 + silkSheen * 0.16, 0.0, 0.65));

    float energy = 0.32 + 0.46 * crest + 0.38 * filament + 0.24 * vRidge;
    float scrollAtten = mix(1.0, 0.34, smoothstep(0.0, 0.45, uScroll));
    float alpha = edgeMask * energy * uOpacity * scrollAtten;

    gl_FragColor = vec4(col * (1.05 + filament * 0.35), clamp(alpha, 0.0, 0.68));
  }
`;

/* ── Depth-of-Field Bokeh & Starlight Field ────────────────────────────────── */
const PARTICLE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform float uScroll;

  attribute float aSize;
  attribute float aPhase;
  attribute float aMix;

  varying float vAlpha;
  varying float vMix;
  varying float vDepth;

  void main() {
    vMix = aMix;
    vec3 pos = position;

    float t = uTime * 0.24 + aPhase;
    float depthFactor = clamp((pos.z + 7.0) / 8.0, 0.15, 1.0);
    vDepth = depthFactor;

    pos.x += sin(t * 0.72 + pos.y * 0.35) * 0.26 + uPointer.x * (0.22 + depthFactor * 0.4);
    pos.y += cos(t * 0.58 + pos.x * 0.32) * 0.2 - uPointer.y * (0.16 + depthFactor * 0.3);

    pos.y += mod(uScroll * (2.2 + depthFactor * 2.8), 11.0);
    if (pos.y > 5.5) pos.y -= 11.0;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float distFade = smoothstep(-11.5, -2.8, mvPos.z) * (1.0 - smoothstep(-0.8, 1.4, mvPos.z));
    float pulse = 0.55 + 0.45 * sin(uTime * 1.0 + aPhase * 3.7);

    vAlpha = distFade * pulse;
    gl_PointSize = aSize * uPixelRatio * (285.0 / max(-mvPos.z, 1.2));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  uniform vec3 uViolet;
  uniform vec3 uCyan;
  uniform vec3 uStar;

  varying float vAlpha;
  varying float vMix;
  varying float vDepth;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float r = length(d) * 2.0;
    if (r > 1.0) discard;

    float bokeh = exp(-r * r * 3.8);
    float core = (1.0 - smoothstep(0.0, 0.36, r)) * 0.75;
    float intensity = clamp(bokeh * 0.74 + core, 0.0, 1.0);

    vec3 col = vMix < 0.52
      ? mix(uViolet, uCyan, vMix / 0.52)
      : mix(uCyan, uStar, (vMix - 0.52) / 0.48);

    gl_FragColor = vec4(col, intensity * vAlpha * (0.62 + 0.38 * vDepth));
  }
`;

/* ── Studio Backlight Halo Behind Portrait (zero hard quad edges) ──────────── */
const HALO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uPointer;
  varying vec2 vUv;

  void main() {
    vec2 center = vec2(0.5 + uPointer.x * 0.035, 0.48 - uPointer.y * 0.035);
    float d = length((vUv - center) * vec2(1.0, 1.08));

    // Strict radial bounds mask guarantees alpha reaches 0.0 well inside the quad
    float boundsMask = 1.0 - smoothstep(0.14, 0.49, d);
    float inner = exp(-d * d * 8.5);
    float outer = exp(-d * d * 3.8) * 0.45;

    vec3 violet = vec3(0.545, 0.361, 0.965);
    vec3 cyan = vec3(0.133, 0.827, 0.933);
    vec3 col = mix(violet, cyan, smoothstep(0.16, 0.44, d));

    float scrollFade = 1.0 - smoothstep(0.0, 0.26, uScroll);
    float alpha = boundsMask * (inner * 0.42 + outer * 0.32) * scrollFade;

    gl_FragColor = vec4(col, alpha);
  }
`;

function AuroraWaveMesh({
  tier,
  pointer,
  scrollProgress,
  position,
  rotation,
  size,
  speed,
  amp,
  seed,
  opacity,
  contourDensity,
  colors,
}: {
  tier: 'high' | 'low';
  pointer: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: React.MutableRefObject<number>;
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];
  speed: number;
  amp: number;
  seed: number;
  opacity: number;
  contourDensity: number;
  colors: [string, string, string];
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
      uSpeed: { value: speed },
      uAmp: { value: amp },
      uSeed: { value: seed },
      uOpacity: { value: opacity },
      uContourDensity: { value: contourDensity },
      uColorDeep: { value: new THREE.Color(colors[0]) },
      uColorMid: { value: new THREE.Color(colors[1]) },
      uColorCrest: { value: new THREE.Color(colors[2]) },
    }),
    [speed, amp, seed, opacity, contourDensity, colors],
  );

  useFrame((state) => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPointer.value.set(pointer.current.x, pointer.current.y);
    mat.uniforms.uScroll.value = scrollProgress.current;
  });

  const segX = tier === 'high' ? 112 : 48;
  const segY = tier === 'high' ? 84 : 36;

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[size[0], size[1], segX, segY]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={WAVE_VERTEX}
        fragmentShader={WAVE_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function PortraitStudioHalo({
  pointer,
  scrollProgress,
}: {
  pointer: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: React.MutableRefObject<number>;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const { viewport } = useThree();

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    }),
    [],
  );

  useFrame((state) => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uScroll.value = scrollProgress.current;
    mat.uniforms.uPointer.value.set(pointer.current.x, pointer.current.y);
  });

  const isPortraitViewport = viewport.width < viewport.height;
  const xPos = isPortraitViewport ? 0 : Math.min(viewport.width * 0.21, 2.35);
  const yPos = isPortraitViewport ? -1.15 : 0.1;
  const haloSize = isPortraitViewport ? 6.2 : 8.4;

  return (
    <mesh position={[xPos, yPos, -2.5]}>
      <planeGeometry args={[haloSize, haloSize]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={HALO_VERTEX}
        fragmentShader={HALO_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

function DepthParticles({
  tier,
  pointer,
  scrollProgress,
}: {
  tier: 'high' | 'low';
  pointer: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: React.MutableRefObject<number>;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const { gl } = useThree();
  const count = tier === 'high' ? 240 : 95;

  const { positions, sizes, phases, mixes } = useMemo(() => {
    const rand = mulberry32(20261208);
    const pos = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const ph = new Float32Array(count);
    const mx = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 17.5;
      pos[i * 3 + 1] = (rand() - 0.5) * 11.0;
      pos[i * 3 + 2] = -6.5 + rand() * 7.2;
      sz[i] = 0.48 + Math.pow(rand(), 1.7) * 1.7;
      ph[i] = rand() * Math.PI * 2;
      mx[i] = rand();
    }
    return { positions: pos, sizes: sz, phases: ph, mixes: mx };
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
      uViolet: { value: new THREE.Color('#a78bfa') },
      uCyan: { value: new THREE.Color('#22d3ee') },
      uStar: { value: new THREE.Color('#f4f5fb') },
    }),
    [gl],
  );

  useFrame((state) => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPointer.value.set(pointer.current.x, pointer.current.y);
    mat.uniforms.uScroll.value = scrollProgress.current;
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aMix" args={[mixes, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={matRef}
        vertexShader={PARTICLE_VERTEX}
        fragmentShader={PARTICLE_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function CameraRig({
  pointer,
  scrollProgress,
}: {
  pointer: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: React.MutableRefObject<number>;
}) {
  const smoothPointer = useRef({ x: 0, y: 0 });
  const smoothScroll = useRef(0);

  useFrame((state, delta) => {
    const ease = 1 - Math.exp(-delta * 3.4);
    smoothPointer.current.x += (pointer.current.x - smoothPointer.current.x) * ease;
    smoothPointer.current.y += (pointer.current.y - smoothPointer.current.y) * ease;
    smoothScroll.current += (scrollProgress.current - smoothScroll.current) * ease;

    const cam = state.camera;
    cam.position.set(
      smoothPointer.current.x * 0.32,
      -smoothPointer.current.y * 0.2 - smoothScroll.current * 0.4,
      5.6 + smoothScroll.current * 0.5,
    );
    cam.lookAt(0, -0.15 - smoothScroll.current * 0.25, -2.6);
  });

  return null;
}

export function AuroraBackdropScene({ tier, pointer, scrollProgress }: BackdropInput) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5.6], fov: 44, near: 0.1, far: 30 }}
      dpr={tier === 'high' ? [1, 1.75] : [1, 1.25]}
      gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'high-performance' }}
    >
      <CameraRig pointer={pointer} scrollProgress={scrollProgress} />

      {/* Sculptural sweeping 3D perspective aurora wave terrain */}
      <AuroraWaveMesh
        tier={tier}
        pointer={pointer}
        scrollProgress={scrollProgress}
        position={tier === 'high' ? [0.45, -0.45, -3.3] : [0, -0.25, -3.4]}
        rotation={[-0.72, 0.12, -0.14]}
        size={[24, 15]}
        speed={0.55}
        amp={1.15}
        seed={0.7}
        opacity={tier === 'high' ? 0.48 : 0.56}
        contourDensity={7.0}
        colors={['#1e1b4b', '#6d28d9', '#22d3ee']}
      />

      {/* Deep volumetric silk veil behind the portrait */}
      {tier === 'high' && (
        <AuroraWaveMesh
          tier={tier}
          pointer={pointer}
          scrollProgress={scrollProgress}
          position={[1.35, 0.85, -4.4]}
          rotation={[0.36, -0.2, 0.22]}
          size={[20, 12]}
          speed={0.4}
          amp={1.25}
          seed={3.6}
          opacity={0.34}
          contourDensity={6.0}
          colors={['#0f172a', '#5b21b6', '#38bdf8']}
        />
      )}

      <PortraitStudioHalo pointer={pointer} scrollProgress={scrollProgress} />
      <DepthParticles tier={tier} pointer={pointer} scrollProgress={scrollProgress} />
    </Canvas>
  );
}
