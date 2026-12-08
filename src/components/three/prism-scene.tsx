'use client';

/*
 * One desktop-only 3D moment: a slow, abstract prism sculpture.
 * R3F mutates Three objects every frame by design (that IS the render loop),
 * so the immutability/purity rules are disabled for this file only.
 */
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function Prism({ pointer }: { pointer: { x: number; y: number } }) {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y += delta * 0.16;
      group.current.rotation.x = Math.sin(t * 0.25) * 0.16;
      group.current.position.x += (pointer.x * 0.28 - group.current.position.x) * 0.04;
      group.current.position.y += (-pointer.y * 0.2 - group.current.position.y) * 0.04;
    }
    if (core.current) {
      core.current.rotation.z = Math.sin(t * 0.3) * 0.28;
    }
    if (ringA.current) ringA.current.rotation.z += delta * 0.22;
    if (ringB.current) ringB.current.rotation.z -= delta * 0.15;
  });

  return (
    <group ref={group}>
      <ambientLight intensity={0.7} />
      <pointLight position={[3, 3, 4]} intensity={22} color="#a78bfa" />
      <pointLight position={[-4, -1, 2]} intensity={14} color="#22d3ee" />

      <mesh ref={core}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial
          color="#2a2350"
          emissive="#8B5CF6"
          emissiveIntensity={0.55}
          roughness={0.18}
          metalness={0.85}
          flatShading
        />
      </mesh>

      <mesh scale={1.42}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshBasicMaterial color="#a78bfa" wireframe transparent opacity={0.16} />
      </mesh>

      <mesh ref={ringA} rotation={[Math.PI / 2.4, 0.2, 0]}>
        <torusGeometry args={[1.95, 0.006, 8, 180]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.8, -0.3, 0]}>
        <torusGeometry args={[2.25, 0.004, 8, 180]} />
        <meshBasicMaterial color="#c4b5fd" transparent opacity={0.32} />
      </mesh>

      <mesh scale={3.1}>
        <sphereGeometry args={[1, 24, 24]} />
        <meshBasicMaterial color="#6D3FE8" transparent opacity={0.07} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

export function PrismScene({ pointer }: { pointer: { x: number; y: number } }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5.4], fov: 42 }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <Prism pointer={pointer} />
    </Canvas>
  );
}
