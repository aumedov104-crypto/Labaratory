import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

const _dummy = new THREE.Object3D();

interface BubblesProps {
  active: boolean;
  color?: string;
  intensity?: number;
  radius: number;
  baseY: number;
  height: number;
}

export function RisingBubbles({
  active,
  color = '#e2e8f0',
  intensity = 0.6,
  radius,
  baseY,
  height,
}: BubblesProps) {
  const count = 24;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        rFactor: 0.2 + ((i * 37) % 100) / 140,
        speed: 0.45 + ((i * 53) % 100) / 120,
        phase: ((i * 19) % 100) / 100,
        size: 0.014 + ((i * 13) % 10) * 0.0022,
      })),
    [],
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (!active) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const t = clock.getElapsedTime();
    const activeCount = Math.max(4, Math.floor(count * intensity));

    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const progress = (t * s.speed + s.phase) % 1;
      const y = baseY + progress * Math.max(0.08, height);
      const r = radius * s.rFactor;
      const wobble = Math.sin(t * 5 + i) * 0.015;
      _dummy.position.set(
        Math.cos(s.angle) * r + wobble,
        y,
        Math.sin(s.angle) * r - wobble,
      );
      _dummy.scale.setScalar(s.size * (0.7 + progress * 0.6));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial
        color={color}
        roughness={0.1}
        metalness={0.1}
        transparent
        opacity={0.78}
      />
    </instancedMesh>
  );
}

interface VaporProps {
  active: boolean;
  color?: string;
  originY: number;
  spread?: number;
}

export function RisingVapor({
  active,
  color = '#e2e8f0',
  originY,
  spread = 0.14,
}: VaporProps) {
  const count = 14;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i * 1.9) % (Math.PI * 2),
        speed: 0.35 + (i % 5) * 0.07,
        phase: (i * 0.13) % 1,
        r: (i % 4) * 0.25,
      })),
    [],
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (!active) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const t = clock.getElapsedTime();

    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const p = (t * s.speed + s.phase) % 1;
      const y = originY + p * 0.85;
      const rad = spread * (0.3 + p * 1.4) * (0.5 + s.r);
      _dummy.position.set(
        Math.cos(s.angle + t * 0.6) * rad,
        y,
        Math.sin(s.angle + t * 0.6) * rad,
      );
      const scale = (0.045 + p * 0.08) * Math.sin(p * Math.PI);
      _dummy.scale.setScalar(Math.max(0.001, scale));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial
        color={color}
        transparent
        opacity={0.26}
        depthWrite={false}
        roughness={1}
      />
    </instancedMesh>
  );
}

interface FlameProps {
  active: boolean;
  position?: [number, number, number];
  scale?: number;
  primaryColor?: string;
  innerColor?: string;
}

export function AnimatedFlame({
  active,
  position = [0, 0, 0],
  scale = 1,
  primaryColor = '#f97316',
  innerColor = '#38bdf8',
}: FlameProps) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    if (outerRef.current) {
      outerRef.current.scale.set(
        1 + Math.sin(t * 14) * 0.08,
        1 + Math.sin(t * 19 + 1) * 0.14,
        1 + Math.cos(t * 13) * 0.08,
      );
      outerRef.current.rotation.z = Math.sin(t * 9) * 0.06;
    }
    if (innerRef.current) {
      innerRef.current.scale.set(
        1 + Math.cos(t * 17) * 0.06,
        1 + Math.sin(t * 21) * 0.1,
        1,
      );
    }
  });

  if (!active) return null;

  return (
    <group position={position} scale={scale}>
      <mesh ref={outerRef} position={[0, 0.14, 0]}>
        <coneGeometry args={[0.075, 0.28, 12]} />
        <meshBasicMaterial color={primaryColor} transparent opacity={0.82} />
      </mesh>
      <mesh ref={innerRef} position={[0, 0.09, 0]}>
        <coneGeometry args={[0.042, 0.18, 10]} />
        <meshBasicMaterial color={innerColor} transparent opacity={0.94} />
      </mesh>
      <pointLight position={[0, 0.15, 0]} color={primaryColor} intensity={0.9} distance={2.8} />
    </group>
  );
}
