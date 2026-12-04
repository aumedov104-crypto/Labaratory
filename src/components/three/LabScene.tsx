import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, ThreeEvent, useThree } from '@react-three/fiber';
import {
  Component,
  ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EQUIPMENT_MAP } from '../../data/equipment';
import { evaluateReaction } from '../../engine/reactionEngine';
import { AppSettings, BenchItem } from '../../types/lab';
import {
  DockedTransform,
  getDockingRootId,
  resolveDockingTransform,
  resolveLinkedVessel,
} from '../../utils/labDocking';
import { EquipmentModel3D } from './EquipmentModels';

export type CameraPreset = 'default' | 'top' | 'closeup' | 'side';

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    scene.environmentIntensity = 0.55;

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene]);

  return null;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function LabBenchEnvironment({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const { benchGridTex, backsplashTex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // High-contrast laboratory ceramic-slate epoxy surface
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle inner tile gradient
      const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 340);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Crisp measurement grid
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 512; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 509, 509);
    }
    const benchTex = new THREE.CanvasTexture(canvas);
    benchTex.wrapS = THREE.RepeatWrapping;
    benchTex.wrapT = THREE.RepeatWrapping;
    benchTex.repeat.set(5, 3);
    benchTex.colorSpace = THREE.SRGBColorSpace;

    // Backsplash laboratory tile texture
    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 256;
    const bctx = backCanvas.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#1e293b';
      bctx.fillRect(0, 0, 512, 256);
      bctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      bctx.lineWidth = 2;
      for (let x = 0; x <= 512; x += 64) {
        bctx.beginPath();
        bctx.moveTo(x, 0);
        bctx.lineTo(x, 256);
        bctx.stroke();
      }
      for (let y = 0; y <= 256; y += 64) {
        bctx.beginPath();
        bctx.moveTo(0, y);
        bctx.lineTo(512, y);
        bctx.stroke();
      }
    }
    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.wrapS = THREE.RepeatWrapping;
    backTex.wrapT = THREE.RepeatWrapping;
    backTex.repeat.set(5, 1);
    backTex.colorSpace = THREE.SRGBColorSpace;

    return { benchGridTex: benchTex, backsplashTex: backTex };
  }, []);

  useEffect(() => {
    return () => {
      benchGridTex.dispose();
      backsplashTex.dispose();
    };
  }, [benchGridTex, backsplashTex]);

  return (
    <group>
      {/* Main Epoxy Lab Bench Top (Bright, crisp surface) */}
      <mesh position={[0, -0.08, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.6, 0.16, 5.2]} />
        <meshStandardMaterial map={benchGridTex} roughness={0.38} metalness={0.14} />
      </mesh>
      {/* Bright Brushed Aluminum Front Edge & Side Trim */}
      <mesh position={[0, -0.08, 2.615]}>
        <boxGeometry args={[9.64, 0.165, 0.05]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.002, 2.605]}>
        <boxGeometry args={[9.62, 0.015, 0.03]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} />
      </mesh>
      <mesh position={[-4.81, -0.08, 0]}>
        <boxGeometry args={[0.04, 0.165, 5.22]} />
        <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[4.81, -0.08, 0]}>
        <boxGeometry args={[0.04, 0.165, 5.22]} />
        <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.32} />
      </mesh>

      {/* Under-table Structural Apron & Drawers */}
      <mesh position={[0, -0.28, 0]}>
        <boxGeometry args={[9.1, 0.24, 4.75]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.35} />
      </mesh>
      {[-3.0, -1.0, 1.0, 3.0].map((dx) => (
        <group key={dx} position={[dx, -0.28, 2.385]}>
          <mesh>
            <boxGeometry args={[1.7, 0.16, 0.03]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <boxGeometry args={[0.38, 0.024, 0.025]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* 4 Sturdy Steel Table Legs */}
      {[
        [-4.4, -0.96, 2.25],
        [4.4, -0.96, 2.25],
        [-4.4, -0.96, -2.25],
        [4.4, -0.96, -2.25],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]}>
          <boxGeometry args={[0.16, 1.36, 0.16]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.32} />
        </mesh>
      ))}

      {/* Laboratory Floor underneath table */}
      <mesh position={[0, -1.65, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} metalness={0.1} />
      </mesh>

      {/* Lab Tiled Backsplash & Reagent Shelf */}
      <mesh position={[0, 0.9, -2.56]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.6, 1.96, 0.14]} />
        <meshStandardMaterial map={backsplashTex} roughness={0.55} metalness={0.12} />
      </mesh>
      <mesh position={[0, 1.48, -2.28]}>
        <boxGeometry args={[9.3, 0.06, 0.44]} />
        <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.45} />
      </mesh>
      {[-3.4, 0, 3.4].map((bx) => (
        <mesh key={bx} position={[bx, 1.36, -2.38]}>
          <boxGeometry args={[0.08, 0.18, 0.26]} />
          <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}

      {/* Overhead Laboratory Light Fixture */}
      <mesh position={[0, 2.9, -0.4]}>
        <boxGeometry args={[8.8, 0.08, 0.6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.55} />
      </mesh>
      <mesh position={[0, 2.85, -0.4]}>
        <boxGeometry args={[7.4, 0.025, 0.2]} />
        <meshBasicMaterial color="#e0f2fe" />
      </mesh>
    </group>
  );
}

function SpriteLabel3D({
  text,
  tempText,
}: {
  text: string;
  tempText: string | null;
}) {
  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = '600 26px Manrope, system-ui, sans-serif';
    const monoFont = '600 24px "IBM Plex Mono", monospace';
    let labelWidth = 180;
    let tempWidth = 0;
    if (ctx) {
      ctx.font = font;
      labelWidth = Math.ceil(ctx.measureText(text).width);
      if (tempText) {
        ctx.font = monoFont;
        tempWidth = Math.ceil(ctx.measureText(tempText).width) + 18;
      }
    }
    const padX = 22;
    const width = Math.min(640, Math.max(140, labelWidth + tempWidth + padX * 2));
    const height = 56;
    canvas.width = width;
    canvas.height = height;

    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      const r = 12;
      ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r, 1);
      ctx.lineTo(width - r, 1);
      ctx.quadraticCurveTo(width - 1, 1, width - 1, r);
      ctx.lineTo(width - 1, height - r);
      ctx.quadraticCurveTo(width - 1, height - 1, width - r, height - 1);
      ctx.lineTo(r, height - 1);
      ctx.quadraticCurveTo(1, height - 1, 1, height - r);
      ctx.lineTo(1, r);
      ctx.quadraticCurveTo(1, 1, r, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.font = font;
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(text, padX, height / 2 + 1);

      if (tempText) {
        ctx.font = monoFont;
        ctx.fillStyle = '#22d3ee';
        ctx.fillText(tempText, padX + labelWidth + 14, height / 2 + 1);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { texture: tex, aspect: width / height };
  }, [text, tempText]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const badgeHeight = 0.2;
  const badgeWidth = badgeHeight * aspect;

  return (
    <sprite position={[0, 1.32, 0]} scale={[badgeWidth, badgeHeight, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}

interface DraggableEquipmentProps {
  item: BenchItem;
  allItems: BenchItem[];
  dockedTx: DockedTransform;
  isSelected: boolean;
  isConnectTarget: boolean;
  showLabel: boolean;
  isSoftwareGl: boolean;
  onSelect: (instanceId: string) => void;
  onStartDrag: (instanceId: string) => void;
}

function DraggableBenchEquipment({
  item,
  allItems,
  dockedTx,
  isSelected,
  isConnectTarget,
  showLabel,
  isSoftwareGl,
  onSelect,
  onStartDrag,
}: DraggableEquipmentProps) {
  const spec = EQUIPMENT_MAP.get(item.equipmentId);
  const linkedVessel = useMemo(
    () => resolveLinkedVessel(item, allItems),
    [item, allItems],
  );

  const linkedSourceEvaluation = useMemo(() => {
    if (!linkedVessel) return null;
    return evaluateReaction({
      equipmentId: linkedVessel.equipmentId,
      contents: linkedVessel.contents,
      temperatureC: linkedVessel.temperatureC,
      isHeating: linkedVessel.isHeating,
      isIgnited: Boolean(linkedVessel.isIgnited),
      isMixed: linkedVessel.isMixed,
    });
  }, [linkedVessel]);

  const evaluated = useMemo(
    () =>
      evaluateReaction({
        equipmentId: item.equipmentId,
        contents: item.contents,
        temperatureC: item.temperatureC,
        isHeating: item.isHeating,
        isIgnited: Boolean(item.isIgnited),
        isMixed: item.isMixed,
        linkedSourceEvaluation,
      }),
    [
      item.equipmentId,
      item.contents,
      item.temperatureC,
      item.isHeating,
      item.isIgnited,
      item.isMixed,
      linkedSourceEvaluation,
    ],
  );

  const totalAmount = item.contents.reduce((acc, c) => acc + c.amount, 0);
  const fillRatio =
    spec && spec.capacityMl > 0
      ? Math.min(1, totalAmount / Math.max(25, spec.capacityMl * 0.4))
      : totalAmount > 0
        ? 0.45
        : 0;

  const linkedAmount = linkedVessel
    ? linkedVessel.contents.reduce((acc, c) => acc + c.amount, 0)
    : 0;
  const effectiveMassG =
    item.equipmentId === 'electronic_balance' && linkedVessel
      ? linkedAmount * 0.95 + (linkedVessel.contents.length > 0 ? 32.5 : 0)
      : totalAmount * 0.95;

  const effectiveTempC =
    item.equipmentId === 'thermometer' && linkedVessel
      ? linkedVessel.temperatureC
      : item.temperatureC;

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect(item.instanceId);
    onStartDrag(item.instanceId);
  };

  let badgeMeta: string | null = null;
  if (item.equipmentId === 'thermometer') {
    badgeMeta = `${Math.round(effectiveTempC)}°C`;
  } else if (item.equipmentId === 'electronic_balance') {
    badgeMeta = `${effectiveMassG.toFixed(1)} г`;
  } else if (item.equipmentId === 'gas_delivery_tube' && evaluated.visual.emittedGas) {
    badgeMeta = item.isIgnited && evaluated.visual.hasFlame ? '🔥' : '↑ Газ';
  } else if (item.contents.length > 0) {
    badgeMeta = `${Math.round(item.temperatureC)}°C`;
  }

  const shouldShowLabel =
    showLabel &&
    (isSelected ||
      item.contents.length > 0 ||
      item.isHeating ||
      Boolean(item.isIgnited) ||
      Boolean(evaluated.visual.emittedGas) ||
      item.equipmentId === 'thermometer' ||
      item.equipmentId === 'electronic_balance');

  return (
    <group
      position={dockedTx.position}
      rotation={[0, dockedTx.rotationY, 0]}
      scale={item.scale}
      onPointerDown={handlePointerDown}
    >
      {/* Selection / Connection Ring projected onto bench surface */}
      {(isSelected || isConnectTarget) && (
        <mesh
          position={[0, -dockedTx.position[1] / Math.max(0.5, item.scale) + 0.008, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.42, 0.49, 32]} />
          <meshBasicMaterial
            color={isConnectTarget ? '#f59e0b' : '#06b6d4'}
            transparent
            opacity={0.9}
          />
        </mesh>
      )}

      <EquipmentModel3D
        equipmentId={item.equipmentId}
        visual={evaluated.visual}
        fillRatio={fillRatio}
        temperatureC={effectiveTempC}
        isHeating={item.isHeating}
        isIgnited={Boolean(item.isIgnited)}
        isDocked={dockedTx.isDocked}
        dockedToType={dockedTx.dockedToType}
        isMixed={item.isMixed}
        totalMassG={effectiveMassG}
        lastAdded={item.lastAdded}
        isSoftwareGl={isSoftwareGl}
      />

      {shouldShowLabel && (
        <SpriteLabel3D text={spec?.name || item.label} tempText={badgeMeta} />
      )}
    </group>
  );
}

function ConnectionLines({
  items,
  transforms,
}: {
  items: BenchItem[];
  transforms: Map<string, DockedTransform>;
}) {
  const lines = useMemo(() => {
    const result: { key: string; points: [number, number, number][] }[] = [];
    for (const item of items) {
      if (!item.connectedToId) continue;
      const tx = transforms.get(item.instanceId);
      // Physically docked assemblies (test tube on stand, corked gas tube, etc.) don't need floating orange lines
      if (tx?.isDocked) continue;
      const target = items.find((b) => b.instanceId === item.connectedToId);
      if (!target) continue;
      const pA = tx?.position || item.position;
      const pB = transforms.get(target.instanceId)?.position || target.position;
      const mid: [number, number, number] = [
        (pA[0] + pB[0]) / 2,
        0.55,
        (pA[2] + pB[2]) / 2,
      ];
      result.push({
        key: `${item.instanceId}->${target.instanceId}`,
        points: [
          [pA[0], 0.2, pA[2]],
          mid,
          [pB[0], 0.2, pB[2]],
        ],
      });
    }
    return result;
  }, [items, transforms]);

  return (
    <group>
      {lines.map((line) => {
        const curve = new THREE.CatmullRomCurve3(
          line.points.map((p) => new THREE.Vector3(...p)),
        );
        return (
          <mesh key={line.key}>
            <tubeGeometry args={[curve, 20, 0.015, 8, false]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

function CameraController({
  preset,
  controlsRef,
}: {
  preset: CameraPreset;
  controlsRef: React.RefObject<any>;
}) {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 1;
    // Automatically zoom out and widen FOV slightly on portrait phone screens so the lab bench fits comfortably
    const distScale = isPortrait ? Math.min(1.55, 0.92 / Math.max(0.54, aspect)) : 1;

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isPortrait ? Math.min(58, 44 + (1 - aspect) * 24) : 44;
      if (Math.abs(camera.fov - targetFov) > 0.2) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    const positions: Record<CameraPreset, [number, number, number]> = {
      default: [0, 2.5 * (isPortrait ? 1.08 : 1), 4.6 * distScale],
      top: [0, 5.2 * distScale, 0.8 * distScale],
      closeup: [0, 1.5, 2.4 * (isPortrait ? 1.25 : 1)],
      side: [4.2 * distScale, 2.1, 2.4 * distScale],
    };
    const pos = positions[preset];
    camera.position.set(pos[0], pos[1], pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.45, 0);
      controlsRef.current.update();
    }
  }, [preset, camera, controlsRef, size.width, size.height]);

  return null;
}

export interface LabSceneProps {
  items: BenchItem[];
  selectedId: string | null;
  connectModeFromId: string | null;
  cameraPreset: CameraPreset;
  settings: AppSettings;
  onSelect: (instanceId: string | null) => void;
  onMoveItem: (instanceId: string, position: [number, number, number]) => void;
}

export function LabScene({
  items,
  selectedId,
  connectModeFromId,
  cameraPreset,
  settings,
  onSelect,
  onMoveItem,
}: LabSceneProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const controlsRef = useRef<any>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const transformsMap = useMemo(() => {
    const map = new Map<string, DockedTransform>();
    for (const it of items) {
      map.set(it.instanceId, resolveDockingTransform(it, items));
    }
    return map;
  }, [items]);

  const handleBenchPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingId) return;
    e.stopPropagation();
    let x = THREE.MathUtils.clamp(e.point.x, -4.1, 4.1);
    let z = THREE.MathUtils.clamp(e.point.z, -1.9, 2.1);
    if (settings.snapToGrid) {
      x = Math.round(x * 4) / 4;
      z = Math.round(z * 4) / 4;
    }
    const rootId = getDockingRootId(draggingId, items);
    onMoveItem(rootId, [x, 0, z]);
  };

  const stopDragging = () => {
    if (draggingId) setDraggingId(null);
  };

  const dprValue = useMemo<[number, number] | number>(
    () => (isSoftwareGl ? 1 : settings.highQuality3D ? [1, 2] : 1),
    [isSoftwareGl, settings.highQuality3D],
  );
  const cameraConfig = useMemo(
    () => ({ position: [0, 2.5, 4.6] as [number, number, number], fov: 44, near: 0.1, far: 50 }),
    [],
  );
  const glConfig = useMemo(
    () => ({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.08,
    }),
    [isSoftwareGl],
  );
  const orbitTarget = useMemo<[number, number, number]>(() => [0, 0.45, 0], []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    gl.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      setWebglError(true);
    });
  }, []);

  const handlePointerMissed = useCallback(() => {
    onSelect(null);
  }, [onSelect]);

  const errorFallback = (
    <div className="flex h-full w-full items-center justify-center bg-[#0B0E14] p-6 text-center text-slate-300">
      <div>
        <p className="text-lg font-semibold">Контексти WebGL дастнорас нест</p>
        <p className="mt-1 text-sm text-slate-400">
          Лутфан саҳифаро навсозӣ кунед ё суръатбахшии сахтафзории браузерро санҷед.
        </p>
      </div>
    </div>
  );

  if (webglError) {
    return errorFallback;
  }

  return (
    <div
      className="relative h-full w-full select-none"
      style={{ touchAction: 'none' }}
      onPointerUp={stopDragging}
      onPointerLeave={stopDragging}
    >
      <CanvasErrorBoundary fallback={errorFallback}>
        <Suspense fallback={null}>
          <Canvas
            shadows={!isSoftwareGl && settings.shadowsEnabled}
            dpr={dprValue}
            camera={cameraConfig}
            gl={glConfig}
            onCreated={handleCreated}
            onPointerMissed={handlePointerMissed}
          >
          <color attach="background" args={['#0d131f']} />
          <fog attach="fog" args={['#0d131f', 11, 26]} />

          {/* Studio Lighting Rig */}
          <hemisphereLight args={['#e0f2fe', '#1e293b', 0.95]} />
          <directionalLight
            position={[4, 7, 5]}
            intensity={2.05}
            color="#fff7ed"
            castShadow={!isSoftwareGl && settings.shadowsEnabled}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={4}
            shadow-camera-bottom={-4}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-4, 4, -3]} intensity={0.95} color="#7dd3fc" />

          <StudioEnvironment />

          <LabBenchEnvironment shadowsEnabled={!isSoftwareGl && settings.shadowsEnabled} />

          {/* Invisible drag plane on bench surface y = 0 */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.002, 0]}
            onPointerMove={handleBenchPointerMove}
            onPointerUp={stopDragging}
          >
            <planeGeometry args={[11, 7]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          {!isSoftwareGl && (
            <ContactShadows
              position={[0, 0.003, 0]}
              opacity={0.45}
              scale={10}
              blur={1.8}
              far={2.5}
              frames={1}
            />
          )}

          <ConnectionLines items={items} transforms={transformsMap} />

          {items.map((item) => {
            const dockedTx = transformsMap.get(item.instanceId) || {
              position: item.position,
              rotationY: item.rotationY,
              isDocked: false,
            };
            return (
              <DraggableBenchEquipment
                key={item.instanceId}
                item={item}
                allItems={items}
                dockedTx={dockedTx}
                isSelected={selectedId === item.instanceId}
                isConnectTarget={
                  connectModeFromId !== null && connectModeFromId !== item.instanceId
                }
                showLabel={settings.showLabels3D}
                isSoftwareGl={isSoftwareGl}
                onSelect={(id) => onSelect(id)}
                onStartDrag={(id) => setDraggingId(id)}
              />
            );
          })}

          <OrbitControls
            ref={controlsRef}
            enabled={!draggingId}
            enableDamping={!isSoftwareGl}
            dampingFactor={0.07}
            minDistance={1.6}
            maxDistance={9}
            maxPolarAngle={Math.PI / 2 - 0.05}
            target={orbitTarget}
          />
          <CameraController preset={cameraPreset} controlsRef={controlsRef} />
        </Canvas>
      </Suspense>
      </CanvasErrorBoundary>
    </div>
  );
}
