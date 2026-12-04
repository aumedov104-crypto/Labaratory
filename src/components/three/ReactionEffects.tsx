import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getLabMaterialPack, getVaporSmokeTexture } from './labMaterials';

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
  color = '#f8fafc',
  intensity = 0.6,
  radius,
  baseY,
  height,
}: BubblesProps) {
  const count = 42;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        rFactor: 0.08 + ((i * 37) % 100) / 118,
        speed: 0.62 + ((i * 53) % 100) / 95,
        phase: ((i * 19) % 100) / 100,
        size: 0.0055 + ((i * 17) % 12) * 0.0014,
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
    const activeCount = Math.max(8, Math.floor(count * intensity));

    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const progress = (t * s.speed + s.phase) % 1;
      // Accelerating buoyancy rise
      const easedP = progress * (0.65 + 0.35 * progress);
      const y = baseY + easedP * Math.max(0.08, height);
      const r = radius * s.rFactor;
      const wobble = Math.sin(t * 6.5 + i * 1.4) * 0.011;
      _dummy.position.set(
        Math.cos(s.angle) * r + wobble,
        y,
        Math.sin(s.angle) * r - wobble,
      );
      const popScale = progress > 0.94 ? (1 - progress) / 0.06 : 1;
      _dummy.scale.setScalar(s.size * (0.7 + progress * 0.65) * popScale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshPhysicalMaterial
        color={color}
        roughness={0.03}
        metalness={0.02}
        clearcoat={1.0}
        ior={1.33}
        transparent
        opacity={0.72}
        envMapIntensity={1.8}
      />
    </instancedMesh>
  );
}

interface VaporProps {
  active: boolean;
  color?: string;
  originY: number;
  spread?: number;
  density?: number;
}

export function RisingVapor({
  active,
  color = '#e2e8f0',
  originY,
  spread = 0.14,
  density = 0.56,
}: VaporProps) {
  const count = 56;
  const smokeTex = useMemo(() => getVaporSmokeTexture(), []);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seeds[i * 4 + 0] = (i * 0.173) % 1; // phase
      seeds[i * 4 + 1] = (i * 2.39996) % (Math.PI * 2); // azimuth
      seeds[i * 4 + 2] = 0.35 + ((i * 37) % 100) / 140; // speed
      seeds[i * 4 + 3] = 0.65 + ((i * 29) % 100) / 140; // size scale
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    return geo;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOriginY: { value: originY },
      uSpread: { value: spread },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: density },
      uTex: { value: smokeTex },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [smokeTex],
  );

  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute vec4 aSeed;
          uniform float uTime;
          uniform float uOriginY;
          uniform float uSpread;
          varying float vAlpha;
          varying float vRot;
          void main() {
            float p = fract(uTime * aSeed.z * 0.42 + aSeed.x);
            float rise = p * 1.15;
            float rad = uSpread * (0.22 + pow(p, 0.85) * 1.85);
            float swirlAng = aSeed.y + uTime * 0.55 + p * 2.6;
            vec3 pos = vec3(
              cos(swirlAng) * rad + sin(uTime * 1.3 + aSeed.x * 12.0) * 0.03 * p,
              uOriginY + rise,
              sin(swirlAng) * rad + cos(uTime * 1.1 + aSeed.x * 9.0) * 0.03 * p
            );
            vAlpha = smoothstep(0.0, 0.16, p) * (1.0 - smoothstep(0.45, 1.0, p));
            vRot = aSeed.y + uTime * (0.45 - mod(aSeed.x * 10.0, 0.9)) + p * 1.8;
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;
            float worldSize = (0.09 + p * 0.24) * aSeed.w;
            gl_PointSize = clamp(worldSize * (420.0 / max(0.5, -mvPos.z)), 6.0, 160.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform vec3 uColor;
          uniform float uOpacity;
          varying float vAlpha;
          varying float vRot;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float c = cos(vRot);
            float s = sin(vRot);
            vec2 ruv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + 0.5;
            vec4 tex = texture2D(uTex, ruv);
            float a = tex.a * vAlpha * uOpacity;
            if (a < 0.008) discard;
            gl_FragColor = vec4(uColor, a);
          }
        `,
      }),
    [uniforms],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      shaderMat.dispose();
    };
  }, [geometry, shaderMat]);

  const pointsRef = useRef<THREE.Points>(null);

  useFrame(({ clock }) => {
    uniforms.uOriginY.value = originY;
    uniforms.uSpread.value = spread;
    uniforms.uColor.value.set(color);
    // Colored vapors (NO2, Br2, Cl2) AND dark carbon soot smoke (benzene, acetylene, phenol) look denser than colorless steam
    const col = uniforms.uColor.value;
    const chroma = Math.max(col.r, col.g, col.b) - Math.min(col.r, col.g, col.b);
    const darkness = 1.0 - (col.r + col.g + col.b) / 3.0;
    uniforms.uOpacity.value = THREE.MathUtils.clamp(
      density * (0.55 + chroma * 0.65 + darkness * 0.72),
      0.2,
      0.78,
    );
    uniforms.uTime.value = clock.getElapsedTime();
    if (pointsRef.current) {
      pointsRef.current.visible = active;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={shaderMat} frustumCulled={false} visible={active} />;
}

let cachedFlameGeo: THREE.LatheGeometry | null = null;
function getFlameTeardropGeo(): THREE.LatheGeometry {
  if (cachedFlameGeo) return cachedFlameGeo;
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Teardrop profile from base (y=0) to tip (y=0.30)
    const r = Math.sin(Math.pow(t, 0.58) * Math.PI) * (1 - t * 0.42) * 0.068;
    pts.push(new THREE.Vector2(Math.max(0.001, r), t * 0.3));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  cachedFlameGeo = geo;
  return geo;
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
  const flameGeo = useMemo(() => getFlameTeardropGeo(), []);
  const lightRef = useRef<THREE.PointLight>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOuterColor: { value: new THREE.Color(primaryColor) },
      uInnerColor: { value: new THREE.Color(innerColor) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const flameMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          uniform float uTime;
          varying float vH;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            vH = clamp(position.y / 0.30, 0.0, 1.0);
            vec3 p = position;
            float ang = atan(p.z, p.x);
            float tongue = sin(vH * 14.0 - uTime * 24.0 + ang * 3.0) * 0.008 * vH;
            float sway = sin(uTime * 13.0 + vH * 5.2) * 0.016 * vH * vH + tongue;
            float swayZ = cos(uTime * 10.2 + vH * 4.8) * 0.012 * vH * vH;
            p.x += sway;
            p.z += swayZ;
            p.y *= 1.0 + sin(uTime * 18.0 + ang) * 0.075 * vH;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vViewPos = -mv.xyz;
            vNormalView = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uOuterColor;
          uniform vec3 uInnerColor;
          varying float vH;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            vec3 viewDir = normalize(vViewPos);
            float coreFacing = abs(dot(normalize(vNormalView), viewDir));
            float flicker = 0.86 + 0.14 * sin(uTime * 22.0 - vH * 9.0);
            vec3 hotCore = vec3(1.0, 0.96, 0.78);
            vec3 col = mix(uInnerColor, hotCore, smoothstep(0.16, 0.44, vH));
            col = mix(col, uOuterColor, smoothstep(0.4, 0.86, vH));
            float rimFade = smoothstep(0.06, 0.72, coreFacing);
            float verticalAlpha = smoothstep(0.0, 0.07, vH) * (1.0 - smoothstep(0.60, 1.0, vH));
            float alpha = clamp(rimFade * verticalAlpha * flicker * 1.18, 0.0, 0.95);
            gl_FragColor = vec4(col * 1.22, alpha);
          }
        `,
      }),
    [uniforms],
  );

  const emberRef = useRef<THREE.InstancedMesh>(null);
  const emberCount = 12;
  const emberSeeds = useMemo(
    () =>
      Array.from({ length: emberCount }, (_, i) => ({
        a: (i * 2.4) % (Math.PI * 2),
        r: 0.015 + (i % 4) * 0.012,
        speed: 0.9 + (i % 5) * 0.25,
        phase: (i * 0.19) % 1,
      })),
    [],
  );

  useEffect(() => {
    return () => {
      flameMat.dispose();
    };
  }, [flameMat]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uOuterColor.value.set(primaryColor);
    uniforms.uInnerColor.value.set(innerColor);
    if (lightRef.current) {
      lightRef.current.intensity = 1.08 + Math.sin(t * 18) * 0.15;
    }
    if (emberRef.current) {
      for (let i = 0; i < emberCount; i++) {
        const s = emberSeeds[i];
        const p = (t * s.speed + s.phase) % 1;
        const y = 0.08 + p * 0.42;
        const swirl = s.a + p * 3.2;
        _dummy.position.set(
          Math.cos(swirl) * s.r * (1 + p * 1.8),
          y,
          Math.sin(swirl) * s.r * (1 + p * 1.8),
        );
        const sc = 0.0055 * (1 - p);
        _dummy.scale.setScalar(Math.max(0.0001, sc));
        _dummy.updateMatrix();
        emberRef.current.setMatrixAt(i, _dummy.matrix);
      }
      emberRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (!active) return null;

  return (
    <group position={position} scale={scale}>
      <mesh geometry={flameGeo} material={flameMat} renderOrder={7} />
      <instancedMesh ref={emberRef} args={[undefined, undefined, emberCount]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color={primaryColor} transparent opacity={0.85} />
      </instancedMesh>
      <pointLight ref={lightRef} position={[0, 0.14, 0]} color={primaryColor} intensity={1.08} distance={2.8} />
    </group>
  );
}

/**
 * Fine glistening condensation micro-droplets on inner glass walls during heating & evaporation.
 */
export function CondensationMistLayer({
  active,
  radius = 0.1,
  baseY = 0.55,
  height = 0.34,
}: {
  active?: boolean;
  radius?: number;
  baseY?: number;
  height?: number;
}) {
  const droplets = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i * 2.39996) % (Math.PI * 2);
        const h = ((i * 37) % 100) / 100;
        const size = 0.0045 + (i % 4) * 0.0018;
        return { a, h, size };
      }),
    [],
  );

  if (!active) return null;

  return (
    <group>
      {droplets.map((d, idx) => (
        <mesh
          key={idx}
          position={[
            Math.cos(d.a) * radius,
            baseY + d.h * height,
            Math.sin(d.a) * radius,
          ]}
        >
          <sphereGeometry args={[d.size, 8, 8]} />
          <meshPhysicalMaterial
            color="#f0f9ff"
            roughness={0.04}
            clearcoat={1}
            ior={1.333}
            transparent
            opacity={0.72}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Spinning PTFE magnetic stir bar inside flat-bottomed flasks & beakers during mixing.
 */
export function MagneticStirBar({
  active,
  baseY = 0.045,
  length = 0.12,
}: {
  active?: boolean;
  baseY?: number;
  length?: number;
}) {
  const barRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!barRef.current || !active) return;
    barRef.current.rotation.y = clock.getElapsedTime() * 16.0;
  });

  if (!active) return null;

  return (
    <mesh ref={barRef} position={[0, baseY, 0]} rotation={[0, 0, Math.PI / 2]}>
      <capsuleGeometry args={[0.013, length, 6, 12]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.02} />
    </mesh>
  );
}

/**
 * Glossy optical solution material with smooth chemical color & transmission transitions.
 */
export function AnimatedSolutionMaterial({
  color,
  opacity,
  roughness = 0.06,
  metalness = 0.0,
  side = THREE.FrontSide,
}: {
  color: string;
  opacity: number;
  roughness?: number;
  metalness?: number;
  side?: THREE.Side;
}) {
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const targetColor = useMemo(() => new THREE.Color(color), [color]);

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const step = Math.min(1, delta * 3.4);
    mat.color.lerp(targetColor, step);
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, opacity, step);
  });

  return (
    <meshPhysicalMaterial
      ref={matRef}
      color={color}
      transparent
      opacity={opacity}
      roughness={roughness}
      metalness={metalness}
      clearcoat={1.0}
      clearcoatRoughness={0.03}
      ior={1.333}
      side={side}
    />
  );
}

/**
 * Granular mineral / metallic / powder lumps (CaC2 stones, CuO powder granules, Na metal chunks, etc.).
 */
export function SolidChunksLayer({
  active,
  color = '#64748b',
  radius = 0.12,
  baseY = 0.06,
  isSoftwareGl = false,
}: {
  active?: boolean;
  color?: string;
  radius?: number;
  baseY?: number;
  isSoftwareGl?: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const chunks = useMemo(
    () => [
      { pos: [0, 0.018, 0], rot: [0.3, 0.5, 0.2], s: [1.15, 0.72, 0.95] as [number, number, number], shade: 1.0 },
      { pos: [0.42, 0.014, 0.28], rot: [0.8, 0.2, 0.4], s: [0.85, 0.68, 0.92] as [number, number, number], shade: 0.88 },
      { pos: [-0.4, 0.016, 0.22], rot: [0.2, 1.1, 0.6], s: [0.95, 0.75, 0.78] as [number, number, number], shade: 1.08 },
      { pos: [0.15, 0.014, -0.42], rot: [1.0, 0.4, 0.1], s: [0.78, 0.65, 0.88] as [number, number, number], shade: 0.92 },
      { pos: [-0.25, 0.018, -0.32], rot: [0.5, 0.9, 0.8], s: [0.74, 0.62, 0.76] as [number, number, number], shade: 0.85 },
      { pos: [0.28, 0.022, 0.04], rot: [1.3, 0.7, 0.3], s: [0.62, 0.55, 0.68] as [number, number, number], shade: 1.05 },
      { pos: [-0.14, 0.02, 0.38], rot: [0.4, 1.5, 0.9], s: [0.58, 0.5, 0.64] as [number, number, number], shade: 0.95 },
    ],
    [],
  );

  if (!active) return null;

  const baseCol = new THREE.Color(color);
  const lowerCol = color.toLowerCase();
  // Detect metallic sodium / reduced metallic copper vs matte porous carbon char vs mineral solid
  const isSodiumMetal = lowerCol === '#cbd5e1';
  const isReducedCopper = lowerCol === '#b45309' || lowerCol === '#c2410c';
  const isCharredCarbon = lowerCol === '#1c1917' || lowerCol === '#171717' || lowerCol === '#18181b';
  const isMetallic = isSodiumMetal || isReducedCopper;
  const chunkSize = Math.max(0.019, Math.min(0.048, radius * 0.27));

  return (
    <group position={[0, baseY, 0]}>
      {chunks.map((c, idx) => {
        const col = baseCol.clone().multiplyScalar(c.shade);
        return (
          <mesh
            key={idx}
            position={[c.pos[0] * radius, c.pos[1], c.pos[2] * radius]}
            rotation={[c.rot[0], c.rot[1], c.rot[2]]}
            scale={c.s}
            castShadow
          >
            {isSodiumMetal ? (
              <boxGeometry args={[chunkSize * 1.4, chunkSize * 1.1, chunkSize * 1.2]} />
            ) : (
              <icosahedronGeometry args={[chunkSize, 1]} />
            )}
            <meshStandardMaterial
              color={col}
              normalMap={mats.mineralNormalMap}
              roughnessMap={mats.mineralRoughnessMap}
              normalScale={new THREE.Vector2(0.85, 0.85)}
              roughness={isMetallic ? 0.3 : isCharredCarbon ? 0.96 : 0.84}
              metalness={isSodiumMetal ? 0.86 : isReducedCopper ? 0.74 : 0.04}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Faceted translucent salt/sugar crystals formed by precipitation or crystallization.
 */
export function SaltCrystalsLayer({
  active,
  color = '#f8fafc',
  radius = 0.14,
  baseY = 0.06,
  isSoftwareGl = false,
}: {
  active?: boolean;
  color?: string;
  radius?: number;
  baseY?: number;
  isSoftwareGl?: boolean;
}) {
  const grains = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i * 2.3999) % (Math.PI * 2);
        const r = 0.12 + ((i * 29) % 78) / 100;
        return {
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          rx: (i * 0.5) % 1.2,
          ry: (i * 0.9) % Math.PI,
          s: 0.6 + (i % 5) * 0.16,
          isCubic: i % 3 === 0,
        };
      }),
    [],
  );

  if (!active) return null;

  const crystalSize = Math.max(0.014, Math.min(0.032, radius * 0.18));

  return (
    <group position={[0, baseY, 0]}>
      {grains.map((g, idx) => (
        <mesh
          key={idx}
          position={[g.x * radius, crystalSize * 0.55, g.z * radius]}
          rotation={[g.rx, g.ry, 0.25]}
          scale={[g.s, g.s * 1.35, g.s]}
        >
          {g.isCubic ? (
            <boxGeometry args={[crystalSize * 1.3, crystalSize * 1.3, crystalSize * 1.3]} />
          ) : (
            <octahedronGeometry args={[crystalSize, 0]} />
          )}
          <meshPhysicalMaterial
            color={color}
            roughness={0.08}
            metalness={0.05}
            clearcoat={1.0}
            clearcoatRoughness={0.05}
            ior={1.54}
            transmission={isSoftwareGl ? 0 : 0.42}
            transparent
            opacity={0.92}
            envMapIntensity={1.6}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Granular settled precipitate bed + slowly descending flocculent precipitate particles.
 */
export function PrecipitateBedLayer({
  active,
  color = '#c2410c',
  radius = 0.2,
  baseY = 0.03,
  height = 0.045,
  isSoftwareGl = false,
}: {
  active?: boolean;
  color?: string;
  radius?: number;
  baseY?: number;
  height?: number;
  isSoftwareGl?: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const flocRef = useRef<THREE.InstancedMesh>(null);
  const count = 24;
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        a: (i * 2.4) % (Math.PI * 2),
        r: 0.15 + ((i * 31) % 75) / 100,
        speed: 0.14 + ((i * 19) % 100) / 500,
        phase: ((i * 23) % 100) / 100,
        s: 0.006 + (i % 4) * 0.0025,
      })),
    [],
  );

  useFrame(({ clock }) => {
    const mesh = flocRef.current;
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
      // Gently drift downward toward settled bed
      const y = baseY + height + (1 - p) * Math.max(0.08, radius * 0.75);
      const driftX = Math.sin(t * 1.4 + i) * 0.012;
      _dummy.position.set(
        Math.cos(s.a) * radius * s.r + driftX,
        y,
        Math.sin(s.a) * radius * s.r - driftX,
      );
      _dummy.scale.setScalar(s.s * Math.sin(p * Math.PI));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <group>
      <mesh position={[0, baseY + height * 0.4, 0]} receiveShadow>
        <cylinderGeometry args={[radius * 0.88, radius, height, 28]} />
        <meshStandardMaterial
          color={color}
          normalMap={mats.mineralNormalMap}
          roughnessMap={mats.mineralRoughnessMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>
      <instancedMesh ref={flocRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={color} roughness={0.9} transparent opacity={0.78} />
      </instancedMesh>
    </group>
  );
}

/**
 * Glossy optical liquid stream or tumbling solid grains with splash ripple ring when substances are added.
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
  const rippleRef = useRef<THREE.Mesh>(null);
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
    if (elapsed < 0 || elapsed > 1.5) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const progress = elapsed / 1.5;
    const startY = mouthY + 0.44;
    const span = Math.max(0.25, startY - targetY);

    if (streamRef.current) {
      if (isSolid) {
        streamRef.current.visible = false;
      } else {
        streamRef.current.visible = progress < 0.84;
        const fade = progress < 0.14 ? progress / 0.14 : progress > 0.64 ? (0.84 - progress) / 0.2 : 1;
        streamRef.current.scale.set(Math.max(0.01, fade), 1, Math.max(0.01, fade));
        streamRef.current.position.y = targetY + span / 2;
      }
    }

    if (rippleRef.current) {
      const rp = Math.max(0, (progress - 0.12) / 0.78);
      rippleRef.current.visible = rp > 0 && rp < 1;
      const rScale = 0.25 + rp * 1.4;
      rippleRef.current.scale.set(rScale, rScale, 1);
      const rMat = rippleRef.current.material as THREE.MeshBasicMaterial;
      rMat.opacity = (1 - rp) * 0.58;
    }

    if (dropletsRef.current) {
      const count = 10;
      for (let i = 0; i < count; i++) {
        const localP = progress * 1.55 - i * 0.085;
        if (localP <= 0 || localP >= 1) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          dropletsRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const y = startY - localP * localP * span;
        const jitterX = Math.sin(i * 2.4) * (isSolid ? 0.042 : 0.022);
        const jitterZ = Math.cos(i * 1.9) * (isSolid ? 0.042 : 0.022);
        _dummy.position.set(jitterX, y, jitterZ);
        _dummy.rotation.set(localP * 5, i * 1.1, localP * 3);
        _dummy.scale.setScalar(isSolid ? 0.024 + (i % 3) * 0.005 : 0.018);
        _dummy.updateMatrix();
        dropletsRef.current.setMatrixAt(i, _dummy.matrix);
      }
      dropletsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={streamRef} position={[0, targetY + 0.3, 0]}>
        <cylinderGeometry args={[0.015, 0.009, Math.max(0.3, mouthY + 0.44 - targetY), 14]} />
        <meshPhysicalMaterial
          color={color}
          transparent
          opacity={0.78}
          roughness={0.04}
          clearcoat={1.0}
          ior={1.333}
        />
      </mesh>
      <mesh ref={rippleRef} position={[0, targetY + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.035, 0.055, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={dropletsRef} args={[undefined, undefined, 10]} frustumCulled={false}>
        {isSolid ? <icosahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 10, 10]} />}
        <meshPhysicalMaterial
          color={color}
          roughness={isSolid ? 0.78 : 0.05}
          clearcoat={isSolid ? 0.1 : 1.0}
          transparent={!isSolid}
          opacity={isSolid ? 1 : 0.85}
        />
      </instancedMesh>
    </group>
  );
}
