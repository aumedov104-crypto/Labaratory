import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AppSettings,
  ReactionVisualEffect,
  VideoLesson,
  VideoLessonChapter,
  VideoPourCue,
} from '../../types/lab';
import { getVesselMouthLocalY } from '../../utils/labDocking';
import { EquipmentModel3D } from './EquipmentModels';
import {
  CanvasErrorBoundary,
  LabBenchEnvironment,
  SpriteLabel3D,
  StudioEnvironment,
  detectSoftwareGl,
  ensureRectAreaLights,
} from './LabScene';
import { AnimatedFlame } from './ReactionEffects';
import { getLabGeometryPack } from './labGeometries';
import { createReagentLabelTexture, getLabMaterialPack } from './labMaterials';

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

const _grainDummy = new THREE.Object3D();

/**
 * Deterministic reagent bottle pouring stream / solid granules synced strictly to video currentTime.
 */
function AnimatedPouringBottle({
  pourCue,
  targetPos,
  targetEquipmentId,
  targetScale = 1,
  currentTimeRef,
  isSoftwareGl,
}: {
  pourCue: VideoPourCue;
  targetPos: [number, number, number];
  targetEquipmentId: VideoLessonChapter['primaryVessel']['equipmentId'];
  targetScale?: number;
  currentTimeRef: React.MutableRefObject<number>;
  isSoftwareGl: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const geos = useMemo(() => getLabGeometryPack(), []);
  const labelTex = useMemo(
    () =>
      createReagentLabelTexture(
        pourCue.reagentLabel,
        pourCue.isSolid ? 'Реактив (сахт)' : 'Реактив',
        '#0284c7',
      ),
    [pourCue.reagentLabel, pourCue.isSolid],
  );

  useEffect(() => {
    return () => {
      labelTex.dispose();
    };
  }, [labelTex]);

  const rootRef = useRef<THREE.Group>(null);
  const bottleRef = useRef<THREE.Group>(null);
  const streamRef = useRef<THREE.Mesh>(null);
  const grainsRef = useRef<THREE.InstancedMesh>(null);

  const mouthWorldY = targetPos[1] + getVesselMouthLocalY(targetEquipmentId) * targetScale;

  useFrame(() => {
    const t = currentTimeRef.current;
    const enterStart = pourCue.startSec - 0.35;
    const exitEnd = pourCue.endSec + 0.35;
    const active = t >= enterStart && t <= exitEnd;

    if (!rootRef.current) return;
    rootRef.current.visible = active;
    if (!active) return;

    const span = Math.max(0.2, pourCue.endSec - pourCue.startSec);
    const enterP = smoothstep01((t - enterStart) / 0.35);
    const exitP = t > pourCue.endSec ? smoothstep01((t - pourCue.endSec) / 0.35) : 0;
    const approach = enterP * (1 - exitP);
    const pourPhase = THREE.MathUtils.clamp((t - pourCue.startSec) / span, 0, 1);

    if (bottleRef.current) {
      const restX = targetPos[0] + 0.62;
      const pourX = targetPos[0] + 0.24;
      const restY = mouthWorldY + 0.72;
      const pourY = mouthWorldY + 0.44;
      bottleRef.current.position.set(
        THREE.MathUtils.lerp(restX, pourX, approach),
        THREE.MathUtils.lerp(restY, pourY, approach),
        targetPos[2] + 0.04,
      );
      const tilt = approach * (pourCue.isSolid ? 1.08 : 0.96);
      bottleRef.current.rotation.set(0, 0, tilt);
    }

    const isPouringNow = t >= pourCue.startSec && t <= pourCue.endSec;

    if (streamRef.current) {
      if (pourCue.isSolid || !isPouringNow) {
        streamRef.current.visible = false;
      } else {
        streamRef.current.visible = true;
        const fade =
          pourPhase < 0.12
            ? pourPhase / 0.12
            : pourPhase > 0.85
              ? (1 - pourPhase) / 0.15
              : 1;
        const streamTopY = mouthWorldY + 0.34;
        const streamBottomY = Math.max(targetPos[1] + 0.16, mouthWorldY - 0.55);
        const streamLen = Math.max(0.22, streamTopY - streamBottomY);
        streamRef.current.position.set(targetPos[0], streamBottomY + streamLen / 2, targetPos[2]);
        streamRef.current.scale.set(Math.max(0.05, fade), streamLen, Math.max(0.05, fade));
      }
    }

    if (grainsRef.current) {
      if (!isPouringNow) {
        grainsRef.current.visible = false;
      } else {
        grainsRef.current.visible = true;
        const count = 12;
        const topY = mouthWorldY + 0.32;
        const botY = Math.max(targetPos[1] + 0.18, mouthWorldY - 0.52);
        const dropSpan = Math.max(0.2, topY - botY);
        for (let i = 0; i < count; i++) {
          const p = (pourPhase * 2.4 + i * 0.11) % 1;
          const y = topY - p * p * dropSpan;
          const jx = Math.sin(i * 2.3) * (pourCue.isSolid ? 0.032 : 0.016);
          const jz = Math.cos(i * 1.7) * (pourCue.isSolid ? 0.032 : 0.016);
          _grainDummy.position.set(targetPos[0] + jx, y, targetPos[2] + jz);
          _grainDummy.rotation.set(p * 6, i, p * 4);
          _grainDummy.scale.setScalar(pourCue.isSolid ? 0.022 + (i % 3) * 0.005 : 0.015);
          _grainDummy.updateMatrix();
          grainsRef.current.setMatrixAt(i, _grainDummy.matrix);
        }
        grainsRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      <group ref={bottleRef} scale={0.78}>
        <mesh geometry={geos.reagentBottleGlass} material={mats.glass} renderOrder={4} castShadow />
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.135, 0.135, 0.22, 18]} />
          <meshStandardMaterial
            color={pourCue.color}
            transparent={!pourCue.isSolid}
            opacity={pourCue.isSolid ? 0.95 : 0.72}
            roughness={pourCue.isSolid ? 0.75 : 0.15}
          />
        </mesh>
        <mesh position={[0, 0.18, 0]} renderOrder={5}>
          <cylinderGeometry args={[0.162, 0.162, 0.15, 18, 1, true, -0.65, 1.3]} />
          <meshStandardMaterial map={labelTex} roughness={0.65} />
        </mesh>
      </group>

      <mesh ref={streamRef} visible={false}>
        <cylinderGeometry args={[0.014, 0.009, 1, 12]} />
        <meshPhysicalMaterial
          color={pourCue.color}
          transparent
          opacity={0.78}
          roughness={0.05}
          clearcoat={1}
          ior={1.333}
        />
      </mesh>

      <instancedMesh ref={grainsRef} args={[undefined, undefined, 12]} frustumCulled={false} visible={false}>
        {pourCue.isSolid ? <icosahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 10, 10]} />}
        <meshPhysicalMaterial
          color={pourCue.color}
          roughness={pourCue.isSolid ? 0.8 : 0.05}
          transparent={!pourCue.isSolid}
          opacity={pourCue.isSolid ? 1 : 0.86}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Deterministic lit matchstick approaching gas nozzle / open dish to ignite vapors.
 */
function AnimatedMatchstickIgniter({
  targetPos,
  startSec,
  endSec,
  currentTimeRef,
  isSoftwareGl,
}: {
  targetPos: [number, number, number];
  startSec: number;
  endSec: number;
  currentTimeRef: React.MutableRefObject<number>;
  isSoftwareGl: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const t = currentTimeRef.current;
    const enterStart = startSec - 0.25;
    const exitEnd = endSec + 0.25;
    const visible = t >= enterStart && t <= exitEnd;
    if (!groupRef.current) return;
    groupRef.current.visible = visible;
    if (!visible) return;

    const span = Math.max(0.2, endSec - startSec);
    const p = THREE.MathUtils.clamp((t - startSec) / span, 0, 1);
    const moveIn = smoothstep01(Math.min(1, p * 2.4));
    const moveOut = p > 0.72 ? smoothstep01((p - 0.72) / 0.28) : 0;
    const hold = moveIn * (1 - moveOut);

    const startX = targetPos[0] + 0.65;
    const startY = targetPos[1] + 0.35;
    const x = THREE.MathUtils.lerp(startX, targetPos[0] + 0.08, hold);
    const y = THREE.MathUtils.lerp(startY, targetPos[1] + 0.08, hold);
    const z = targetPos[2] + 0.05;
    groupRef.current.position.set(x, y, z);
    groupRef.current.rotation.set(0, 0, 0.62);
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh position={[0, 0, 0]} material={mats.wood} castShadow>
        <boxGeometry args={[0.025, 0.38, 0.025]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} material={mats.phosphorus}>
        <capsuleGeometry args={[0.021, 0.016, 8, 12]} />
      </mesh>
      <AnimatedFlame
        active
        position={[0, 0.22, 0]}
        scale={0.62}
        primaryColor="#f97316"
        innerColor="#fde047"
      />
    </group>
  );
}

/**
 * Silicone & glass delivery extension hose connecting the gas nozzle straight down into the receiving vessel.
 */
function GasDeliveryExtensionTube({
  nozzlePos,
  targetPos,
  targetEquipmentId,
  targetScale = 1,
}: {
  nozzlePos: [number, number, number];
  targetPos: [number, number, number];
  targetEquipmentId: VideoLessonChapter['primaryVessel']['equipmentId'];
  targetScale?: number;
}) {
  const geo = useMemo(() => {
    const mouthY = targetPos[1] + getVesselMouthLocalY(targetEquipmentId) * targetScale;
    const dipY = targetPos[1] + 0.24 * targetScale;
    const midX = (nozzlePos[0] + targetPos[0]) * 0.5;
    const archY = Math.max(nozzlePos[1] + 0.14, mouthY + 0.24);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(nozzlePos[0], nozzlePos[1], nozzlePos[2]),
      new THREE.Vector3(midX, archY, (nozzlePos[2] + targetPos[2]) * 0.5),
      new THREE.Vector3(targetPos[0], mouthY + 0.08, targetPos[2]),
      new THREE.Vector3(targetPos[0], dipY, targetPos[2]),
    ]);
    return new THREE.TubeGeometry(curve, 28, 0.016, 12, false);
  }, [nozzlePos, targetPos, targetEquipmentId, targetScale]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  return (
    <mesh geometry={geo} renderOrder={5}>
      <meshPhysicalMaterial
        color="#cbd5e1"
        transparent
        opacity={0.55}
        roughness={0.22}
        clearcoat={0.7}
      />
    </mesh>
  );
}

/**
 * Photochemical UV Quartz Lamp for free-radical halogenation (CH4 + Cl2 -> CH3Cl).
 */
function UvQuartzLamp({
  position,
  active,
  isSoftwareGl,
}: {
  position: [number, number, number];
  active: boolean;
  isSoftwareGl: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);

  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} material={mats.castIron} castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.04, 0.24]} />
      </mesh>
      <mesh position={[0.08, 0.48, 0]} material={mats.stainless} castShadow>
        <cylinderGeometry args={[0.016, 0.016, 0.92, 12]} />
      </mesh>
      <group position={[-0.08, 0.82, 0]} rotation={[0, 0, 0.35]}>
        <mesh material={mats.castIron} castShadow>
          <boxGeometry args={[0.28, 0.11, 0.14]} />
        </mesh>
        <mesh position={[-0.02, -0.058, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.22, 14]} />
          <meshStandardMaterial
            color={active ? '#c4b5fd' : '#64748b'}
            emissive={active ? '#8b5cf6' : '#000000'}
            emissiveIntensity={active ? 2.4 : 0}
          />
        </mesh>
        {active && (
          <>
            <mesh position={[-0.04, -0.34, 0]} rotation={[0, 0, 0.05]}>
              <coneGeometry args={[0.36, 0.56, 20, 1, true]} />
              <meshBasicMaterial
                color="#8b5cf6"
                transparent
                opacity={0.14}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <pointLight position={[-0.06, -0.18, 0.05]} color="#a78bfa" intensity={2.2} distance={2.2} />
          </>
        )}
      </group>
      <SpriteLabel3D text="Лампаи UV (hν)" tempText={active ? 'ФАЪОЛ' : 'ХОМӮШ'} />
    </group>
  );
}

/**
 * Smoothly frames camera onto the active lesson chapter unless the user manually orbits.
 */
function TeacherCameraRig({
  lessonId,
  chapterId,
  cameraPos,
  cameraTarget,
  cameraResetNonce,
  controlsRef,
  userInteractingRef,
}: {
  lessonId: string;
  chapterId: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraResetNonce: number;
  controlsRef: React.RefObject<any>;
  userInteractingRef: React.MutableRefObject<boolean>;
}) {
  const { camera, size } = useThree();
  const isAutoFramingRef = useRef(true);
  const desiredPosVec = useMemo(() => new THREE.Vector3(), []);
  const desiredTargetVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    isAutoFramingRef.current = true;
    userInteractingRef.current = false;
  }, [lessonId, chapterId, cameraResetNonce, userInteractingRef]);

  useFrame((_, delta) => {
    if (!isAutoFramingRef.current || userInteractingRef.current) return;

    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 1;
    const distScale = isPortrait ? Math.min(1.5, 0.94 / Math.max(0.55, aspect)) : 1;

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isPortrait ? Math.min(56, 44 + (1 - aspect) * 22) : 44;
      if (Math.abs(camera.fov - targetFov) > 0.25) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    desiredTargetVec.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    const dx = (cameraPos[0] - cameraTarget[0]) * distScale;
    const dy = (cameraPos[1] - cameraTarget[1]) * (isPortrait ? 1.08 : 1);
    const dz = (cameraPos[2] - cameraTarget[2]) * distScale;
    desiredPosVec.set(cameraTarget[0] + dx, cameraTarget[1] + dy, cameraTarget[2] + dz);

    const lambda = 4.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosVec.x, lambda, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosVec.y, lambda, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosVec.z, lambda, delta);

    if (controlsRef.current) {
      const tgt = controlsRef.current.target;
      tgt.x = THREE.MathUtils.damp(tgt.x, desiredTargetVec.x, lambda, delta);
      tgt.y = THREE.MathUtils.damp(tgt.y, desiredTargetVec.y, lambda, delta);
      tgt.z = THREE.MathUtils.damp(tgt.z, desiredTargetVec.z, lambda, delta);
      controlsRef.current.update();
    }
  });

  return null;
}

export interface VideoLessonScene3DProps {
  lesson: VideoLesson;
  currentTime: number;
  settings: AppSettings;
  cameraResetNonce: number;
}

const EMPTY_VISUAL: ReactionVisualEffect = {
  solutionColor: '#eef6ff',
  solutionOpacity: 0,
  hasBubbles: false,
  hasPrecipitate: false,
  hasVapor: false,
  hasFlame: false,
};

export function VideoLessonScene3D({
  lesson,
  currentTime,
  settings,
  cameraResetNonce,
}: VideoLessonScene3DProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const controlsRef = useRef<any>(null);
  const userInteractingRef = useRef(false);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const [webglError, setWebglError] = useState(false);

  const { chapter, prevChapter, chapterProgress } = useMemo(() => {
    const chapters = lesson.chapters;
    let idx = chapters.findIndex(
      (c) => currentTime >= c.startSec && currentTime < c.endSec,
    );
    if (idx === -1) {
      idx = currentTime >= lesson.durationSec ? chapters.length - 1 : 0;
    }
    const curr = chapters[idx];
    const prev = idx > 0 ? chapters[idx - 1] : null;
    const span = Math.max(0.01, curr.endSec - curr.startSec);
    const prog = THREE.MathUtils.clamp((currentTime - curr.startSec) / span, 0, 1);
    return { chapter: curr, prevChapter: prev, chapterProgress: prog };
  }, [lesson, currentTime]);

  const tempRamp = smoothstep01(chapterProgress / 0.48);
  const primaryTempC = prevChapter
    ? THREE.MathUtils.lerp(
        prevChapter.primaryVessel.temperatureC,
        chapter.primaryVessel.temperatureC,
        tempRamp,
      )
    : chapter.primaryVessel.temperatureC;

  const secondaryTempC =
    chapter.secondaryVessel && prevChapter?.secondaryVessel
      ? THREE.MathUtils.lerp(
          prevChapter.secondaryVessel.temperatureC,
          chapter.secondaryVessel.temperatureC,
          tempRamp,
        )
      : chapter.secondaryVessel?.temperatureC ?? 22;

  const computeVesselFill = (
    targetIdx: number,
    currFill: number,
    prevFill?: number,
  ): number => {
    if (chapter.pourCue && chapter.pourCue.targetVesselIndex === targetIdx) {
      const pSpan = Math.max(0.1, chapter.pourCue.endSec - chapter.pourCue.startSec);
      const pourP = smoothstep01((currentTime - chapter.pourCue.startSec) / pSpan);
      return THREE.MathUtils.lerp(prevFill ?? 0, currFill, pourP);
    }
    return currFill;
  };

  const primaryFill = computeVesselFill(
    0,
    chapter.primaryVessel.fillRatio,
    prevChapter?.primaryVessel.fillRatio,
  );
  const secondaryFill = chapter.secondaryVessel
    ? computeVesselFill(
        1,
        chapter.secondaryVessel.fillRatio,
        prevChapter?.secondaryVessel?.fillRatio,
      )
    : 0;

  // Mount primaryVessel onto a real Retort Stand whenever an Alcohol Burner heats it
  const primaryScale = chapter.primaryVessel.scale || 1;
  const rawPrimaryPos = chapter.primaryVessel.position;
  const mountOnRetort = Boolean(chapter.hasBurnerUnderPrimary && rawPrimaryPos[1] < 0.2);
  const elevY = mountOnRetort
    ? (chapter.primaryVessel.equipmentId === 'test_tube' ? 0.28 : 0.46) * primaryScale
    : 0;

  const primaryPos: [number, number, number] = [
    rawPrimaryPos[0],
    rawPrimaryPos[1] + elevY,
    rawPrimaryPos[2],
  ];

  const retortStandPos: [number, number, number] | null = mountOnRetort
    ? [
        primaryPos[0] - (chapter.primaryVessel.equipmentId === 'test_tube' ? 0.05 : 0.18) * primaryScale,
        0,
        primaryPos[2],
      ]
    : null;

  // Alcohol burner sits directly centered underneath the elevated primary vessel!
  const burnerPos: [number, number, number] = [primaryPos[0], 0, primaryPos[2]];

  // Docked Gas Delivery Tube position & outlet nozzle tip
  const mouthY =
    Math.max(0.18, getVesselMouthLocalY(chapter.primaryVessel.equipmentId) - 0.03) * primaryScale;
  const gasTubePos: [number, number, number] = [
    primaryPos[0] +
      (chapter.primaryVessel.equipmentId === 'distillation_apparatus' ? -0.62 * primaryScale : 0),
    primaryPos[1] + mouthY,
    primaryPos[2],
  ];
  const gasTubeNozzlePos: [number, number, number] = [
    gasTubePos[0] + 0.58,
    gasTubePos[1] + 0.18,
    gasTubePos[2],
  ];

  const gasTubeVisual = useMemo<ReactionVisualEffect>(() => {
    const gasActive = Boolean(chapter.gasTubeEmittedGas);
    const ignited = Boolean(chapter.gasTubeIgnited);
    return {
      solutionColor: '#eef6ff',
      solutionOpacity: 0,
      hasBubbles: false,
      hasPrecipitate: false,
      hasVapor: gasActive,
      vaporColor: chapter.gasTubeSmokeColor || '#f8fafc',
      hasFlame: ignited,
      flameColor: chapter.gasTubeFlameColor || '#fbbf24',
      flameInnerColor: chapter.gasTubeFlameInnerColor || '#fef08a',
      emittedGas: chapter.gasTubeEmittedGas || null,
      gasFlammable: chapter.gasTubeFlammable,
      gasColor: chapter.gasTubeSmokeColor || '#f8fafc',
    };
  }, [chapter]);

  const burnerVisual = useMemo<ReactionVisualEffect>(
    () => ({
      solutionColor: '#dbeafe',
      solutionOpacity: 0.35,
      hasBubbles: false,
      hasPrecipitate: false,
      hasVapor: false,
      hasFlame: Boolean(chapter.burnerOn),
    }),
    [chapter.burnerOn],
  );

  // Matchstick igniter target adjusted for elevated gas nozzle or vessel
  const matchstickTarget: [number, number, number] | null = chapter.matchstickCue
    ? chapter.gasTubeIgnited && chapter.hasGasTubeOnPrimary
      ? [gasTubeNozzlePos[0], gasTubeNozzlePos[1] - 0.02, gasTubeNozzlePos[2]]
      : [
          chapter.matchstickCue.targetPos[0],
          chapter.matchstickCue.targetPos[1] + elevY,
          chapter.matchstickCue.targetPos[2],
        ]
    : null;

  // Adjust camera slightly upward when apparatus is mounted on retort stand
  const adjustedCameraTarget: [number, number, number] = [
    chapter.cameraTarget[0],
    chapter.cameraTarget[1] + elevY * 0.5,
    chapter.cameraTarget[2],
  ];
  const adjustedCameraPos: [number, number, number] = [
    chapter.cameraPos[0],
    chapter.cameraPos[1] + elevY * 0.4,
    chapter.cameraPos[2],
  ];

  const dprValue = useMemo<[number, number] | number>(
    () => (isSoftwareGl ? 1 : settings.highQuality3D ? [1, 2] : 1),
    [isSoftwareGl, settings.highQuality3D],
  );
  const cameraConfig = useMemo(
    () => ({ position: [0.3, 2.1, 4.2] as [number, number, number], fov: 44, near: 0.1, far: 50 }),
    [],
  );
  const glConfig = useMemo(
    () => ({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.04,
    }),
    [isSoftwareGl],
  );

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      if (!isSoftwareGl) {
        ensureRectAreaLights();
      }
      const dom = gl.domElement;
      const onLost = (e: Event) => {
        e.preventDefault();
        setWebglError(true);
      };
      const onRestored = () => {
        setWebglError(false);
      };
      dom.addEventListener('webglcontextlost', onLost);
      dom.addEventListener('webglcontextrestored', onRestored);
    },
    [isSoftwareGl],
  );

  const errorFallback = (
    <div className="flex h-full w-full items-center justify-center bg-[#0B0E14] p-6 text-center text-slate-300">
      <div>
        <p className="text-base font-semibold">Контексти 3D WebGL дастнорас нест</p>
        <p className="mt-1 text-xs text-slate-400">
          Лутфан саҳифаро навсозӣ кунед ё браузери муосирро истифода баред.
        </p>
      </div>
    </div>
  );

  if (webglError) {
    return errorFallback;
  }

  // Show flexible delivery hose connecting primary gas tube nozzle to secondary vessel when bubbling/reacting gas
  const showDeliveryExtension = Boolean(
    chapter.hasGasTubeOnPrimary &&
      chapter.secondaryVessel &&
      !chapter.gasTubeIgnited &&
      (chapter.secondaryVessel.visual.hasBubbles || chapter.gasTubeEmittedGas),
  );

  return (
    <div className="relative h-full w-full select-none" style={{ touchAction: 'none' }}>
      <CanvasErrorBoundary fallback={errorFallback}>
        <Suspense fallback={null}>
          <Canvas
            shadows={!isSoftwareGl && settings.shadowsEnabled}
            dpr={dprValue}
            camera={cameraConfig}
            gl={glConfig}
            onCreated={handleCreated}
          >
            <color attach="background" args={['#d8e2ee']} />
            <fog attach="fog" args={['#d8e2ee', 15, 34]} />

            {/* Open Daylight Laboratory & Studio Softbox Rig */}
            <hemisphereLight args={['#ffffff', '#cbd5e1', 1.12]} />
            <directionalLight
              position={[4.6, 7.6, 5.4]}
              intensity={2.0}
              color="#fffdf8"
              castShadow={!isSoftwareGl && settings.shadowsEnabled}
              shadow-mapSize-width={isSoftwareGl ? 1024 : 2048}
              shadow-mapSize-height={isSoftwareGl ? 1024 : 2048}
              shadow-camera-left={-5.8}
              shadow-camera-right={5.8}
              shadow-camera-top={4.5}
              shadow-camera-bottom={-4.5}
              shadow-bias={-0.0004}
              shadow-normalBias={0.02}
            />
            <directionalLight position={[-4.8, 4.4, -2.5]} intensity={1.05} color="#e0f2fe" />
            <pointLight position={[0, 1.44, -2.35]} intensity={0.65} distance={7.5} color="#fff9eb" />

            {!isSoftwareGl && (
              <>
                <rectAreaLight
                  position={[-2.2, 3.2, 0.6]}
                  rotation={[Math.PI / 2, 0, 0]}
                  width={3.2}
                  height={0.8}
                  intensity={3.6}
                  color="#fffaf0"
                />
                <rectAreaLight
                  position={[2.2, 3.2, 0.6]}
                  rotation={[Math.PI / 2, 0, 0]}
                  width={3.2}
                  height={0.8}
                  intensity={3.4}
                  color="#f0f7ff"
                />
              </>
            )}

            <StudioEnvironment />
            <LabBenchEnvironment
              shadowsEnabled={!isSoftwareGl && settings.shadowsEnabled}
              isSoftwareGl={isSoftwareGl}
            />

            {!isSoftwareGl && (
              <ContactShadows
                position={[0, 0.003, 0]}
                opacity={0.38}
                scale={10.5}
                blur={1.8}
                far={2.6}
                frames={1}
              />
            )}

            {/* Retort Stand clamping primary vessel when heated by Alcohol Burner */}
            {retortStandPos && (
              <group position={retortStandPos} scale={primaryScale}>
                <EquipmentModel3D
                  equipmentId="retort_stand"
                  visual={EMPTY_VISUAL}
                  fillRatio={0}
                  temperatureC={22}
                  isHeating={false}
                  isMixed={false}
                  totalMassG={0}
                  isSoftwareGl={isSoftwareGl}
                />
              </group>
            )}

            {/* Primary Reaction Vessel */}
            <group position={primaryPos} scale={primaryScale}>
              <EquipmentModel3D
                equipmentId={chapter.primaryVessel.equipmentId}
                visual={chapter.primaryVessel.visual}
                fillRatio={primaryFill}
                temperatureC={primaryTempC}
                isHeating={Boolean(chapter.primaryVessel.isHeating || chapter.burnerOn)}
                isIgnited={Boolean(chapter.primaryVessel.isIgnited)}
                isDocked={mountOnRetort}
                dockedToType={mountOnRetort ? 'retort_stand' : undefined}
                isMixed={Boolean(chapter.primaryVessel.isMixed)}
                totalMassG={primaryFill * 45}
                isSoftwareGl={isSoftwareGl}
              />
              {settings.showLabels3D && (
                <SpriteLabel3D
                  text={chapter.primaryVessel.label}
                  tempText={`${Math.round(primaryTempC)}°C`}
                />
              )}
            </group>

            {/* Secondary Proof / Halogenation Vessel */}
            {chapter.secondaryVessel && (
              <group
                position={chapter.secondaryVessel.position}
                scale={chapter.secondaryVessel.scale || 1}
              >
                <EquipmentModel3D
                  equipmentId={chapter.secondaryVessel.equipmentId}
                  visual={chapter.secondaryVessel.visual}
                  fillRatio={secondaryFill}
                  temperatureC={secondaryTempC}
                  isHeating={Boolean(chapter.secondaryVessel.isHeating)}
                  isIgnited={Boolean(chapter.secondaryVessel.isIgnited)}
                  isMixed={Boolean(chapter.secondaryVessel.isMixed)}
                  totalMassG={secondaryFill * 40}
                  isSoftwareGl={isSoftwareGl}
                />
                {settings.showLabels3D && (
                  <SpriteLabel3D
                    text={chapter.secondaryVessel.label}
                    tempText={`${Math.round(secondaryTempC)}°C`}
                  />
                )}
              </group>
            )}

            {/* Alcohol Burner centered underneath Primary Vessel */}
            {chapter.hasBurnerUnderPrimary && (
              <group position={burnerPos} rotation={[0, 0.25, 0]}>
                <EquipmentModel3D
                  equipmentId="alcohol_burner"
                  visual={burnerVisual}
                  fillRatio={0.72}
                  temperatureC={chapter.burnerOn ? 320 : 22}
                  isHeating={Boolean(chapter.burnerOn)}
                  isMixed={false}
                  totalMassG={120}
                  isSoftwareGl={isSoftwareGl}
                />
                {settings.showLabels3D && (
                  <SpriteLabel3D
                    text="Спиртовка"
                    tempText={chapter.burnerOn ? 'ГИРОН' : null}
                  />
                )}
              </group>
            )}

            {/* Gas Delivery Tube docked flush into Primary Vessel mouth */}
            {chapter.hasGasTubeOnPrimary && (
              <group position={gasTubePos}>
                <EquipmentModel3D
                  equipmentId="gas_delivery_tube"
                  visual={gasTubeVisual}
                  fillRatio={0}
                  temperatureC={primaryTempC}
                  isHeating={false}
                  isIgnited={Boolean(chapter.gasTubeIgnited)}
                  isDocked
                  dockedToType={chapter.primaryVessel.equipmentId}
                  isMixed={false}
                  totalMassG={0}
                  isSoftwareGl={isSoftwareGl}
                />
              </group>
            )}

            {/* Silicone Gas Delivery Hose dipping into Secondary Vessel */}
            {showDeliveryExtension && chapter.secondaryVessel && (
              <GasDeliveryExtensionTube
                nozzlePos={gasTubeNozzlePos}
                targetPos={chapter.secondaryVessel.position}
                targetEquipmentId={chapter.secondaryVessel.equipmentId}
                targetScale={chapter.secondaryVessel.scale || 1}
              />
            )}

            {/* UV Quartz Lamp for Photochemical Halogenation */}
            {chapter.hasUvLamp && chapter.secondaryVessel && (
              <UvQuartzLamp
                position={[
                  chapter.secondaryVessel.position[0] + 0.66,
                  0,
                  chapter.secondaryVessel.position[2] - 0.14,
                ]}
                active={Boolean(chapter.uvLampOn)}
                isSoftwareGl={isSoftwareGl}
              />
            )}

            {/* Animated Pouring Bottle Cue */}
            {chapter.pourCue && (
              <AnimatedPouringBottle
                pourCue={chapter.pourCue}
                targetPos={
                  chapter.pourCue.targetVesselIndex === 1 && chapter.secondaryVessel
                    ? chapter.secondaryVessel.position
                    : primaryPos
                }
                targetEquipmentId={
                  chapter.pourCue.targetVesselIndex === 1 && chapter.secondaryVessel
                    ? chapter.secondaryVessel.equipmentId
                    : chapter.primaryVessel.equipmentId
                }
                targetScale={
                  chapter.pourCue.targetVesselIndex === 1 && chapter.secondaryVessel
                    ? chapter.secondaryVessel.scale || 1
                    : primaryScale
                }
                currentTimeRef={currentTimeRef}
                isSoftwareGl={isSoftwareGl}
              />
            )}

            {/* Animated Matchstick Igniter Cue */}
            {chapter.matchstickCue && matchstickTarget && (
              <AnimatedMatchstickIgniter
                targetPos={matchstickTarget}
                startSec={chapter.matchstickCue.startSec}
                endSec={chapter.matchstickCue.endSec}
                currentTimeRef={currentTimeRef}
                isSoftwareGl={isSoftwareGl}
              />
            )}

            <OrbitControls
              ref={controlsRef}
              enableDamping={!isSoftwareGl}
              dampingFactor={0.07}
              minDistance={1.5}
              maxDistance={8.5}
              maxPolarAngle={Math.PI / 2 - 0.05}
              onStart={() => {
                userInteractingRef.current = true;
              }}
            />

            <TeacherCameraRig
              lessonId={lesson.id}
              chapterId={chapter.id}
              cameraPos={adjustedCameraPos}
              cameraTarget={adjustedCameraTarget}
              cameraResetNonce={cameraResetNonce}
              controlsRef={controlsRef}
              userInteractingRef={userInteractingRef}
            />
          </Canvas>
        </Suspense>
      </CanvasErrorBoundary>
    </div>
  );
}
