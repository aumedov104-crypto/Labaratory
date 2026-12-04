import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const meniscusGeoCache = new Map<number, THREE.LatheGeometry>();

function getMeniscusSurfaceGeo(radius: number): THREE.LatheGeometry {
  const key = Math.max(10, Math.round(radius * 1000));
  const cached = meniscusGeoCache.get(key);
  if (cached) return cached;

  const r = key / 1000;
  const pts: THREE.Vector2[] = [];
  const rings = 14;
  // Ordered outer -> center so normal faces +Y upward
  for (let i = 0; i <= rings; i++) {
    const t = 1 - i / rings; // 1 at rim -> 0 at center
    const meniscusCurve = Math.pow(t, 4) * Math.min(0.009, r * 0.055);
    pts.push(new THREE.Vector2(r * t, meniscusCurve));
  }
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.computeVertexNormals();
  meniscusGeoCache.set(key, geo);
  return geo;
}

export interface SloshUniforms {
  uSlosh: { value: THREE.Vector2 };
  uWaveTime: { value: number };
  uWaveAmp: { value: number };
  uVortexDepth: { value: number };
  uMinY: { value: number };
  uHeight: { value: number };
  uTopRadius: { value: number };
  uMaxTiltDelta: { value: number };
}

function createSloshUniforms(
  minY: number,
  height: number,
  topRadius: number,
  maxTiltDelta: number,
): SloshUniforms {
  return {
    uSlosh: { value: new THREE.Vector2(0, 0) },
    uWaveTime: { value: 0 },
    uWaveAmp: { value: 0 },
    uVortexDepth: { value: 0 },
    uMinY: { value: minY },
    uHeight: { value: Math.max(0.04, height) },
    uTopRadius: { value: Math.max(0.02, topRadius) },
    uMaxTiltDelta: { value: maxTiltDelta },
  };
}

function createPhysicalFluidMaterial(
  color: string,
  opacity: number,
  isSoftwareGl: boolean,
  uniforms: SloshUniforms,
  side: THREE.Side = THREE.FrontSide,
): THREE.MeshPhysicalMaterial {
  const clearFactor = Math.max(0, 1 - opacity);
  const baseCol = new THREE.Color(color);
  const brightTint = baseCol.clone().lerp(new THREE.Color('#ffffff'), clearFactor * 0.35);

  const mat = isSoftwareGl
    ? new THREE.MeshPhysicalMaterial({
        color: brightTint,
        roughness: 0.06,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: Math.max(0.32, Math.min(0.9, opacity * 0.88)),
        side,
        envMapIntensity: 1.4,
      })
    : new THREE.MeshPhysicalMaterial({
        color: brightTint,
        roughness: 0.025 + opacity * 0.09,
        metalness: 0.0,
        transmission: Math.max(0.06, 0.92 - opacity * 0.88),
        ior: 1.333,
        thickness: 0.34,
        attenuationColor: brightTint,
        attenuationDistance: 0.16 + clearFactor * 1.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.025,
        envMapIntensity: 1.65,
        transparent: true,
        opacity: opacity < 0.6 ? 1.0 : Math.min(0.95, opacity + 0.08),
        side,
      });

  mat.customProgramCacheKey = () => `lab-slosh-fluid-${isSoftwareGl ? 'sw' : 'hw'}-${side}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec2 uSlosh;
        uniform float uWaveTime;
        uniform float uWaveAmp;
        uniform float uVortexDepth;
        uniform float uMinY;
        uniform float uHeight;
        uniform float uTopRadius;
        uniform float uMaxTiltDelta;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sloshNormH = clamp((transformed.y - uMinY) / max(0.04, uHeight), 0.0, 1.0);
        float sloshDist = length(transformed.xz);
        float radialNorm = clamp(sloshDist / max(0.02, uTopRadius), 0.0, 1.0);
        float sloshWave = sin(sloshDist * 42.0 - uWaveTime * 11.5) * cos(transformed.x * 16.0 + uWaveTime * 3.0) * uWaveAmp;
        float vortexFunnel = -uVortexDepth * (1.0 - radialNorm * radialNorm) * sloshNormH;
        float vortexAngle = atan(transformed.z, transformed.x);
        float swirlRipple = sin(vortexAngle * 3.0 - uWaveTime * 12.0 + sloshDist * 20.0) * (uVortexDepth * 0.24) * radialNorm * sloshNormH;
        float sloshTilt = clamp(transformed.x * uSlosh.x + transformed.z * uSlosh.y, -uMaxTiltDelta, uMaxTiltDelta);
        transformed.y += (sloshTilt + sloshWave + vortexFunnel + swirlRipple) * sloshNormH;
        `,
      );
  };
  return mat;
}

function updateFluidMaterialLook(
  mat: THREE.MeshPhysicalMaterial,
  color: string,
  opacity: number,
  isSoftwareGl: boolean,
  delta: number,
) {
  const step = Math.min(1, delta * 3.4);
  const clearFactor = Math.max(0, 1 - opacity);
  const targetCol = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), clearFactor * 0.35);

  mat.color.lerp(targetCol, step);
  if (!isSoftwareGl) {
    mat.attenuationColor.lerp(targetCol, step);
    mat.transmission = THREE.MathUtils.lerp(mat.transmission, Math.max(0.06, 0.92 - opacity * 0.88), step);
    mat.attenuationDistance = THREE.MathUtils.lerp(mat.attenuationDistance, 0.16 + clearFactor * 1.45, step);
    mat.roughness = THREE.MathUtils.lerp(mat.roughness, 0.025 + opacity * 0.09, step);
    const targetAlpha = opacity < 0.6 ? 1.0 : Math.min(0.95, opacity + 0.08);
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetAlpha, step);
  } else {
    const targetAlpha = Math.max(0.32, Math.min(0.9, opacity * 0.88));
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetAlpha, step);
  }
}

const _worldPos = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();
const _deltaVec = new THREE.Vector3();

function useInertialSloshTracker(
  groupRef: React.RefObject<THREE.Group | null>,
  bodyUniforms: SloshUniforms,
  capUniforms: SloshUniforms,
  isMixed: boolean,
  isBoiling: boolean,
  bubbleIntensity: number,
  lastAddedTimestamp?: number,
  maxTilt = 0.16,
) {
  const physRef = useRef({
    initialized: false,
    prevWorld: new THREE.Vector3(),
    prevVelX: 0,
    prevVelZ: 0,
    sloshX: 0,
    sloshZ: 0,
    velX: 0,
    velZ: 0,
    splashEnergy: 0,
    lastTimestamp: 0,
  });

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const p = physRef.current;
    const t = clock.getElapsedTime();

    if (lastAddedTimestamp && lastAddedTimestamp !== p.lastTimestamp) {
      p.lastTimestamp = lastAddedTimestamp;
      p.splashEnergy = 1.0;
      p.velX += (Math.random() - 0.5) * 0.35;
      p.velZ += (Math.random() - 0.5) * 0.35;
    }

    if (groupRef.current) {
      groupRef.current.getWorldPosition(_worldPos);
      if (!p.initialized) {
        p.prevWorld.copy(_worldPos);
        p.initialized = true;
      } else {
        _deltaVec.copy(_worldPos).sub(p.prevWorld);
        // Convert world displacement into local vessel horizontal frame so slosh direction stays true even if vessel is rotated
        groupRef.current.getWorldQuaternion(_worldQuat);
        _invQuat.copy(_worldQuat).invert();
        _deltaVec.applyQuaternion(_invQuat);

        const vx = _deltaVec.x / dt;
        const vz = _deltaVec.z / dt;
        const ax = THREE.MathUtils.clamp((vx - p.prevVelX) / dt, -22, 22);
        const az = THREE.MathUtils.clamp((vz - p.prevVelZ) / dt, -22, 22);
        // Also gentle drag lean proportional to steady velocity + strong acceleration inertia kick
        const driveX = -ax * 0.052 - THREE.MathUtils.clamp(vx, -4, 4) * 0.18;
        const driveZ = -az * 0.052 - THREE.MathUtils.clamp(vz, -4, 4) * 0.18;

        const stiffness = 36.0;
        const damping = 4.2;
        p.velX += (driveX - stiffness * p.sloshX - damping * p.velX) * dt;
        p.velZ += (driveZ - stiffness * p.sloshZ - damping * p.velZ) * dt;
        p.sloshX = THREE.MathUtils.clamp(p.sloshX + p.velX * dt, -maxTilt, maxTilt);
        p.sloshZ = THREE.MathUtils.clamp(p.sloshZ + p.velZ * dt, -maxTilt, maxTilt);

        // Velocity spike excites subtle surface wave
        const speed = Math.hypot(vx, vz);
        if (speed > 0.18) {
          p.splashEnergy = Math.max(p.splashEnergy, Math.min(0.65, speed * 0.16));
        }

        p.prevVelX = vx;
        p.prevVelZ = vz;
        p.prevWorld.copy(_worldPos);
      }
    }

    p.splashEnergy = Math.max(0, p.splashEnergy - dt * 0.52);

    let swirlX = 0;
    let swirlZ = 0;
    if (isMixed) {
      swirlX = Math.cos(t * 7.2) * (maxTilt * 0.72);
      swirlZ = Math.sin(t * 7.2) * (maxTilt * 0.72);
      p.splashEnergy = Math.max(p.splashEnergy, 0.45);
    }

    const boilRipple = isBoiling ? 0.0032 + bubbleIntensity * 0.0046 : 0;
    const waveAmp = boilRipple + p.splashEnergy * 0.012;
    const targetVortex = isMixed ? Math.min(0.036, bodyUniforms.uTopRadius.value * 0.28) : 0;
    const nextVortex = THREE.MathUtils.damp(bodyUniforms.uVortexDepth.value, targetVortex, 6.0, dt);

    const sx = THREE.MathUtils.clamp(p.sloshX + swirlX, -maxTilt, maxTilt);
    const sz = THREE.MathUtils.clamp(p.sloshZ + swirlZ, -maxTilt, maxTilt);

    bodyUniforms.uSlosh.value.set(sx, sz);
    bodyUniforms.uWaveTime.value = t;
    bodyUniforms.uWaveAmp.value = waveAmp;
    bodyUniforms.uVortexDepth.value = nextVortex;

    capUniforms.uSlosh.value.set(sx, sz);
    capUniforms.uWaveTime.value = t;
    capUniforms.uWaveAmp.value = waveAmp;
    capUniforms.uVortexDepth.value = nextVortex;
  });
}

export interface SloshingLiquidColumnProps {
  baseY: number;
  height: number;
  bottomRadius: number;
  topRadius: number;
  color: string;
  opacity: number;
  isMixed?: boolean;
  isBoiling?: boolean;
  bubbleIntensity?: number;
  lastAddedTimestamp?: number;
  hasRoundBottom?: boolean;
  maxTilt?: number;
  isSoftwareGl?: boolean;
}

export function SloshingLiquidColumn({
  baseY,
  height,
  bottomRadius,
  topRadius,
  color,
  opacity,
  isMixed = false,
  isBoiling = false,
  bubbleIntensity = 0.5,
  lastAddedTimestamp,
  hasRoundBottom = false,
  maxTilt = 0.14,
  isSoftwareGl = false,
}: SloshingLiquidColumnProps) {
  const groupRef = useRef<THREE.Group>(null);
  const safeHeight = Math.max(0.03, height);
  const maxTiltDelta = Math.min(safeHeight * 0.42, topRadius * maxTilt * 1.15);

  const bodyUniforms = useMemo(
    () => createSloshUniforms(-safeHeight / 2, safeHeight, topRadius, maxTiltDelta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const capUniforms = useMemo(
    () => createSloshUniforms(-10.0, 1.0, topRadius, maxTiltDelta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const bottomUniforms = useMemo(
    () => createSloshUniforms(1000.0, 1.0, bottomRadius, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Sync dynamic dimensions smoothly without recreating materials
  bodyUniforms.uMinY.value = -safeHeight / 2;
  bodyUniforms.uHeight.value = safeHeight;
  bodyUniforms.uTopRadius.value = topRadius;
  bodyUniforms.uMaxTiltDelta.value = maxTiltDelta;

  capUniforms.uTopRadius.value = topRadius;
  capUniforms.uMaxTiltDelta.value = maxTiltDelta;

  const bodyMat = useMemo(
    () => createPhysicalFluidMaterial(color, opacity, isSoftwareGl, bodyUniforms, THREE.FrontSide),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSoftwareGl, bodyUniforms],
  );
  const capMat = useMemo(
    () => createPhysicalFluidMaterial(color, Math.min(0.95, opacity + 0.08), isSoftwareGl, capUniforms, THREE.DoubleSide),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSoftwareGl, capUniforms],
  );
  const bottomMat = useMemo(
    () => createPhysicalFluidMaterial(color, opacity, isSoftwareGl, bottomUniforms, THREE.DoubleSide),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSoftwareGl, bottomUniforms],
  );

  useEffect(() => {
    return () => {
      bodyMat.dispose();
      capMat.dispose();
      bottomMat.dispose();
    };
  }, [bodyMat, capMat, bottomMat]);

  useInertialSloshTracker(
    groupRef,
    bodyUniforms,
    capUniforms,
    isMixed,
    isBoiling,
    bubbleIntensity,
    lastAddedTimestamp,
    maxTilt,
  );

  useFrame((_, delta) => {
    updateFluidMaterialLook(bodyMat, color, opacity, isSoftwareGl, delta);
    updateFluidMaterialLook(capMat, color, Math.min(0.95, opacity + 0.08), isSoftwareGl, delta);
    updateFluidMaterialLook(bottomMat, color, opacity, isSoftwareGl, delta);
  });

  const capGeo = useMemo(() => getMeniscusSurfaceGeo(topRadius), [topRadius]);

  return (
    <group ref={groupRef}>
      {hasRoundBottom && (
        <mesh position={[0, baseY, 0]} material={bottomMat}>
          <sphereGeometry args={[bottomRadius, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        </mesh>
      )}
      {/* Open-ended cylinder wall + static bottom cap, top capped seamlessly by meniscus surface */}
      <mesh position={[0, baseY + safeHeight / 2, 0]} material={bodyMat}>
        <cylinderGeometry args={[topRadius, bottomRadius, safeHeight, 32, 6, true]} />
      </mesh>
      {!hasRoundBottom && (
        <mesh position={[0, baseY + 0.001, 0]} rotation={[Math.PI / 2, 0, 0]} material={bottomMat}>
          <circleGeometry args={[bottomRadius, 28]} />
        </mesh>
      )}
      <mesh position={[0, baseY + safeHeight, 0]} geometry={capGeo} material={capMat} />
    </group>
  );
}

export interface SloshingLiquidSphereProps {
  centerY: number;
  radius: number;
  fillRatio: number;
  color: string;
  opacity: number;
  isMixed?: boolean;
  isBoiling?: boolean;
  bubbleIntensity?: number;
  lastAddedTimestamp?: number;
  isSoftwareGl?: boolean;
}

export function SloshingLiquidSphere({
  centerY,
  radius,
  fillRatio,
  color,
  opacity,
  isMixed = false,
  isBoiling = false,
  bubbleIntensity = 0.5,
  lastAddedTimestamp,
  isSoftwareGl = false,
}: SloshingLiquidSphereProps) {
  const groupRef = useRef<THREE.Group>(null);
  const clamped = Math.max(0.14, Math.min(0.84, fillRatio));
  const thetaMax = Math.PI * (0.28 + clamped * 0.54);
  const meniscusLocalY = -Math.cos(thetaMax) * radius;
  const meniscusWorldY = centerY + meniscusLocalY;
  const meniscusRadius = Math.max(0.04, Math.sin(thetaMax) * radius);
  const liqHeight = radius + meniscusLocalY;
  const maxTiltDelta = Math.min(0.028, meniscusRadius * 0.14);

  const bodyUniforms = useMemo(
    () => createSloshUniforms(-radius, liqHeight, meniscusRadius, maxTiltDelta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const capUniforms = useMemo(
    () => createSloshUniforms(-10.0, 1.0, meniscusRadius, maxTiltDelta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  bodyUniforms.uMinY.value = -radius;
  bodyUniforms.uHeight.value = Math.max(0.05, liqHeight);
  bodyUniforms.uTopRadius.value = meniscusRadius;
  bodyUniforms.uMaxTiltDelta.value = maxTiltDelta;

  capUniforms.uTopRadius.value = meniscusRadius;
  capUniforms.uMaxTiltDelta.value = maxTiltDelta;

  const bodyMat = useMemo(
    () => createPhysicalFluidMaterial(color, opacity, isSoftwareGl, bodyUniforms, THREE.DoubleSide),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSoftwareGl, bodyUniforms],
  );
  const capMat = useMemo(
    () => createPhysicalFluidMaterial(color, Math.min(0.95, opacity + 0.08), isSoftwareGl, capUniforms, THREE.DoubleSide),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSoftwareGl, capUniforms],
  );

  useEffect(() => {
    return () => {
      bodyMat.dispose();
      capMat.dispose();
    };
  }, [bodyMat, capMat]);

  useInertialSloshTracker(
    groupRef,
    bodyUniforms,
    capUniforms,
    isMixed,
    isBoiling,
    bubbleIntensity,
    lastAddedTimestamp,
    0.11,
  );

  useFrame((_, delta) => {
    updateFluidMaterialLook(bodyMat, color, opacity, isSoftwareGl, delta);
    updateFluidMaterialLook(capMat, color, Math.min(0.95, opacity + 0.08), isSoftwareGl, delta);
  });

  const capGeo = useMemo(() => getMeniscusSurfaceGeo(meniscusRadius), [meniscusRadius]);

  return (
    <group ref={groupRef}>
      <mesh position={[0, centerY, 0]} material={bodyMat}>
        <sphereGeometry args={[radius, 30, 22, 0, Math.PI * 2, Math.PI - thetaMax, thetaMax]} />
      </mesh>
      <mesh position={[0, meniscusWorldY, 0]} geometry={capGeo} material={capMat} />
    </group>
  );
}
