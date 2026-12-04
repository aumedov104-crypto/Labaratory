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
  const count = 28;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        rFactor: 0.15 + ((i * 37) % 100) / 130,
        speed: 0.55 + ((i * 53) % 100) / 110,
        phase: ((i * 19) % 100) / 100,
        size: 0.014 + ((i * 13) % 10) * 0.0024,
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
    const activeCount = Math.max(5, Math.floor(count * intensity));

    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const progress = (t * s.speed + s.phase) % 1;
      const y = baseY + progress * Math.max(0.1, height);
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
        opacity={0.82}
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
  const count = 16;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i * 1.9) % (Math.PI * 2),
        speed: 0.42 + (i % 5) * 0.08,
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
      const y = originY + p * 0.92;
      const rad = spread * (0.28 + p * 1.45) * (0.5 + s.r);
      _dummy.position.set(
        Math.cos(s.angle + t * 0.6) * rad,
        y,
        Math.sin(s.angle + t * 0.6) * rad,
      );
      const scale = (0.048 + p * 0.085) * Math.sin(p * Math.PI);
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
        opacity={0.34}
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
        <meshBasicMaterial color={primaryColor} transparent opacity={0.84} />
      </mesh>
      <mesh ref={innerRef} position={[0, 0.09, 0]}>
        <coneGeometry args={[0.042, 0.18, 10]} />
        <meshBasicMaterial color={innerColor} transparent opacity={0.95} />
      </mesh>
      <pointLight position={[0, 0.15, 0]} color={primaryColor} intensity={0.95} distance={2.8} />
    </group>
  );
}

/**
 * Smoothly interpolates solution color & opacity over time so color transitions
 * (e.g., orange bromine -> colorless, blue Cu(OH)2 -> brick-red Cu2O) appear gradual and natural.
 */
export function AnimatedSolutionMaterial({
  color,
  opacity,
  roughness = 0.15,
  metalness = 0.02,
  side = THREE.FrontSide,
}: {
  color: string;
  opacity: number;
  roughness?: number;
  metalness?: number;
  side?: THREE.Side;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const targetColor = useMemo(() => new THREE.Color(color), [color]);

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const step = Math.min(1, delta * 3.4);
    mat.color.lerp(targetColor, step);
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, opacity, step);
  });

  return (
    <meshStandardMaterial
      ref={matRef}
      color={color}
      transparent
      opacity={opacity}
      roughness={roughness}
      metalness={metalness}
      side={side}
    />
  );
}

/**
 * Renders visible 3D solid lumps / powder mounds (e.g. CaC2, CuO, Na, glucose)
 * at the bottom of a vessel.
 */
export function SolidChunksLayer({
  active,
  color = '#64748b',
  radius = 0.12,
  baseY = 0.06,
}: {
  active?: boolean;
  color?: string;
  radius?: number;
  baseY?: number;
}) {
  const chunks = useMemo(
    () => [
      { pos: [0, 0.02, 0], rot: [0.3, 0.5, 0.2], s: 1.0 },
      { pos: [0.42, 0.015, 0.28], rot: [0.8, 0.2, 0.4], s: 0.78 },
      { pos: [-0.4, 0.018, 0.22], rot: [0.2, 1.1, 0.6], s: 0.85 },
      { pos: [0.15, 0.015, -0.42], rot: [1.0, 0.4, 0.1], s: 0.72 },
      { pos: [-0.25, 0.02, -0.32], rot: [0.5, 0.9, 0.8], s: 0.68 },
    ],
    [],
  );

  if (!active) return null;

  const chunkSize = Math.max(0.022, Math.min(0.052, radius * 0.28));

  return (
    <group position={[0, baseY, 0]}>
      {chunks.map((c, idx) => (
        <mesh
          key={idx}
          position={[c.pos[0] * radius, c.pos[1], c.pos[2] * radius]}
          rotation={[c.rot[0], c.rot[1], c.rot[2]]}
          scale={c.s}
        >
          <dodecahedronGeometry args={[chunkSize, 0]} />
          <meshStandardMaterial color={color} roughness={0.78} metalness={0.12} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Renders shimmering crystalline salt grains / precipitate crystals formed by a reaction.
 */
export function SaltCrystalsLayer({
  active,
  color = '#f8fafc',
  radius = 0.14,
  baseY = 0.06,
}: {
  active?: boolean;
  color?: string;
  radius?: number;
  baseY?: number;
}) {
  const grains = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i * 2.4) % (Math.PI * 2);
        const r = 0.15 + ((i * 29) % 70) / 100;
        return {
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          ry: (i * 0.9) % Math.PI,
          s: 0.7 + (i % 4) * 0.18,
        };
      }),
    [],
  );

  if (!active) return null;

  const crystalSize = Math.max(0.016, Math.min(0.036, radius * 0.2));

  return (
    <group position={[0, baseY, 0]}>
      {grains.map((g, idx) => (
        <mesh
          key={idx}
          position={[g.x * radius, crystalSize * 0.6, g.z * radius]}
          rotation={[0.4, g.ry, 0.3]}
          scale={[g.s, g.s * 1.25, g.s]}
        >
          <octahedronGeometry args={[crystalSize, 0]} />
          <meshStandardMaterial
            color={color}
            roughness={0.18}
            metalness={0.22}
            emissive={color}
            emissiveIntensity={0.08}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Animated pouring liquid stream or falling solid chunks when a substance is added to a vessel.
 */
export function PouringStreamEffect({
  timestamp,
  color,
  isSolid,
  mouthY,
  targetY,
}: {
  timestamp?: number;
  color: string;
  isSolid: boolean;
  mouthY: number;
  targetY: number;
}) {
  const streamRef = useRef<THREE.Mesh>(null);
  const dropletsRef = useRef<THREE.InstancedMesh>(null);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    if (!timestamp) {
      group.visible = false;
      return;
    }
    const elapsed = (Date.now() - timestamp) / 1000;
    if (elapsed < 0 || elapsed > 1.45) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const progress = elapsed / 1.45;
    const startY = mouthY + 0.42;
    const span = Math.max(0.25, startY - targetY);

    if (streamRef.current) {
      if (isSolid) {
        streamRef.current.visible = false;
      } else {
        streamRef.current.visible = progress < 0.85;
        const fade = progress < 0.15 ? progress / 0.15 : progress > 0.65 ? (0.85 - progress) / 0.2 : 1;
        streamRef.current.scale.set(Math.max(0.01, fade), 1, Math.max(0.01, fade));
        streamRef.current.position.y = targetY + span / 2;
      }
    }

    if (dropletsRef.current) {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const localP = (progress * 1.5 - i * 0.14);
        if (localP <= 0 || localP >= 1) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          dropletsRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const y = startY - localP * localP * span;
        const jitterX = Math.sin(i * 2.1) * 0.028;
        const jitterZ = Math.cos(i * 1.7) * 0.028;
        _dummy.position.set(jitterX, y, jitterZ);
        _dummy.rotation.set(localP * 4, i, localP * 2);
        _dummy.scale.setScalar(isSolid ? 0.03 : 0.022);
        _dummy.updateMatrix();
        dropletsRef.current.setMatrixAt(i, _dummy.matrix);
      }
      dropletsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={streamRef} position={[0, targetY + 0.3, 0]}>
        <cylinderGeometry args={[0.016, 0.011, Math.max(0.3, mouthY + 0.42 - targetY), 10]} />
        <meshStandardMaterial color={color} transparent opacity={0.82} roughness={0.1} />
      </mesh>
      <instancedMesh ref={dropletsRef} args={[undefined, undefined, 6]} frustumCulled={false}>
        {isSolid ? <dodecahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 8, 8]} />}
        <meshStandardMaterial color={color} roughness={isSolid ? 0.75 : 0.15} />
      </instancedMesh>
    </group>
  );
}
