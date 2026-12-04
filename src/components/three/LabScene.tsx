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
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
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
import { getLabGeometryPack } from './labGeometries';
import { createReagentLabelTexture, getLabMaterialPack } from './labMaterials';

let rectAreaLightInitialized = false;
export function ensureRectAreaLights() {
  if (!rectAreaLightInitialized) {
    RectAreaLightUniformsLib.init();
    rectAreaLightInitialized = true;
  }
}

export type CameraPreset = 'default' | 'top' | 'closeup' | 'side';

export class CanvasErrorBoundary extends Component<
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

export function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    scene.environmentIntensity = 0.72;

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene]);

  return null;
}

export function detectSoftwareGl(): boolean {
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

const SHELF_BOTTLES: {
  x: number;
  formula: string;
  subtitle: string;
  band: string;
  amber: boolean;
  capColor: string;
  liquidColor: string;
}[] = [
  { x: -3.1, formula: 'H₂SO₄', subtitle: '98% p.a.', band: '#dc2626', amber: false, capColor: '#dc2626', liquidColor: '#f1f5f9' },
  { x: -2.4, formula: 'C₂H₅OH', subtitle: '96% EtOH', band: '#2563eb', amber: true, capColor: '#1d4ed8', liquidColor: '#fef3c7' },
  { x: -1.7, formula: 'CH₃COOH', subtitle: 'Glacial', band: '#d97706', amber: false, capColor: '#1d4ed8', liquidColor: '#e2e8f0' },
  { x: 1.7, formula: 'CuSO₄', subtitle: '0.5M aq', band: '#0284c7', amber: false, capColor: '#1d4ed8', liquidColor: '#0284c7' },
  { x: 2.4, formula: 'AgNO₃', subtitle: '0.1M aq', band: '#b45309', amber: true, capColor: '#1e293b', liquidColor: '#fef9c3' },
  { x: 3.1, formula: 'NaOH', subtitle: '1.0M aq', band: '#0d9488', amber: false, capColor: '#1d4ed8', liquidColor: '#f8fafc' },
];

export function LabBenchEnvironment({
  shadowsEnabled,
  isSoftwareGl,
}: {
  shadowsEnabled: boolean;
  isSoftwareGl: boolean;
}) {
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const geos = useMemo(() => getLabGeometryPack(), []);

  const labelTextures = useMemo(
    () => SHELF_BOTTLES.map((b) => createReagentLabelTexture(b.formula, b.subtitle, b.band)),
    [],
  );

  useEffect(() => {
    return () => {
      labelTextures.forEach((tex) => tex.dispose());
    };
  }, [labelTextures]);

  return (
    <group>
      {/* Wide Open-Plan Light-Quartz Laboratory Island Benchtop */}
      <mesh position={[0, -0.08, 0]} material={mats.benchResin} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[11.6, 0.16, 6.0]} />
      </mesh>
      {/* Brushed Stainless Drip Rail & Side Trims */}
      <mesh position={[0, -0.08, 3.015]} material={mats.stainless} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[11.64, 0.164, 0.045]} />
      </mesh>
      <mesh position={[-5.81, -0.08, 0]} material={mats.stainless}>
        <boxGeometry args={[0.04, 0.164, 6.02]} />
      </mesh>
      <mesh position={[5.81, -0.08, 0]} material={mats.stainless}>
        <boxGeometry args={[0.04, 0.164, 6.02]} />
      </mesh>

      {/* Open-Air Under-Bench Light Steel Apron & Drawers */}
      <mesh position={[0, -0.27, 0]} material={mats.stainless}>
        <boxGeometry args={[10.8, 0.22, 5.4]} />
      </mesh>
      {[-3.4, -1.1, 1.1, 3.4].map((dx) => (
        <group key={dx} position={[dx, -0.27, 2.71]}>
          <mesh>
            <boxGeometry args={[1.9, 0.16, 0.03]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.42} metalness={0.12} />
          </mesh>
          <mesh position={[0, 0, 0.025]} material={mats.stainless}>
            <boxGeometry args={[0.45, 0.02, 0.02]} />
          </mesh>
        </group>
      ))}

      {/* 4 Brushed Steel Frame Legs */}
      {[
        [-5.2, -0.96, 2.6],
        [5.2, -0.96, 2.6],
        [-5.2, -0.96, -2.6],
        [5.2, -0.96, -2.6],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} material={mats.stainless}>
          <boxGeometry args={[0.16, 1.36, 0.16]} />
        </mesh>
      ))}

      {/* Bright Laboratory Tiled Floor */}
      <mesh
        position={[0, -1.65, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mats.labFloorTile}
        receiveShadow={shadowsEnabled}
      >
        <planeGeometry args={[28, 28]} />
      </mesh>

      {/* Open Low-Profile Ceramic Backsplash Divider (leaves upper skyline open & spacious) */}
      <mesh position={[0, 0.72, -2.96]} material={mats.backsplashTile} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[11.6, 1.56, 0.12]} />
      </mesh>
      <mesh position={[0, 0.025, -2.88]} material={mats.stainless} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[11.6, 0.05, 0.05]} />
      </mesh>
      <mesh position={[0, 1.52, -2.95]} material={mats.stainless}>
        <boxGeometry args={[11.64, 0.04, 0.16]} />
      </mesh>

      {/* Open-Plan Rear Reagent Shelf & Brackets */}
      <mesh position={[0, 1.54, -2.72]} material={mats.benchResin} castShadow receiveShadow>
        <boxGeometry args={[10.8, 0.055, 0.44]} />
      </mesh>
      <mesh position={[0, 1.54, -2.495]} material={mats.stainless}>
        <boxGeometry args={[10.8, 0.058, 0.02]} />
      </mesh>
      {[-3.6, 0, 3.6].map((bx) => (
        <mesh key={bx} position={[bx, 1.42, -2.82]} material={mats.stainless}>
          <boxGeometry args={[0.07, 0.18, 0.28]} />
        </mesh>
      ))}
      <mesh position={[0, 1.508, -2.78]}>
        <boxGeometry args={[10.2, 0.012, 0.035]} />
        <meshBasicMaterial color="#fffbeb" />
      </mesh>

      {/* Realistic GL45 Borosilicate & Amber Reagent Bottles on Back Shelf */}
      {SHELF_BOTTLES.map((b, idx) => (
        <group key={b.formula} position={[b.x, 1.568, -2.68]}>
          <mesh
            geometry={geos.reagentBottleGlass}
            material={b.amber ? mats.amberGlass : mats.glass}
            castShadow={shadowsEnabled}
          />
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.142, 0.142, 0.22, 20]} />
            <meshStandardMaterial color={b.liquidColor} transparent opacity={b.amber ? 0.35 : 0.72} roughness={0.15} />
          </mesh>
          {/* Ribbed GL45 Screw Cap */}
          <mesh position={[0, 0.455, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.065, 18]} />
            <meshStandardMaterial color={b.capColor} roughness={0.42} />
          </mesh>
          {/* Front Chemical Label */}
          <mesh position={[0, 0.17, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.163, 0.163, 0.15, 20, 1, true, -0.65, 1.3]} />
            <meshStandardMaterial map={labelTextures[idx]} roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Overhead Architectural Daylight Studio Fixtures */}
      {[-2.6, 2.6].map((lx) => (
        <group key={lx} position={[lx, 3.55, 0.4]}>
          <mesh material={mats.stainless}>
            <boxGeometry args={[3.8, 0.07, 0.92]} />
          </mesh>
          <mesh position={[0, -0.038, 0]}>
            <planeGeometry args={[3.6, 0.78]} />
            <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function SpriteLabel3D({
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
    let x = THREE.MathUtils.clamp(e.point.x, -5.0, 5.0);
    let z = THREE.MathUtils.clamp(e.point.z, -2.2, 2.5);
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
      toneMappingExposure: 1.04,
    }),
    [isSoftwareGl],
  );
  const orbitTarget = useMemo<[number, number, number]>(() => [0, 0.45, 0], []);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      if (!isSoftwareGl) {
        ensureRectAreaLights();
      }
      gl.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        setWebglError(true);
      });
    },
    [isSoftwareGl],
  );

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
          {/* Warm architectural wash lighting the backsplash behind clear glassware */}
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
