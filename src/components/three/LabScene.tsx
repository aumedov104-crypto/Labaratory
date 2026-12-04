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
  const benchGridTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#181e29';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 512; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 510, 510);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      benchGridTex.dispose();
    };
  }, [benchGridTex]);

  return (
    <group>
      {/* Epoxy Lab Bench Top */}
      <mesh position={[0, -0.08, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.5, 0.16, 5.2]} />
        <meshStandardMaterial map={benchGridTex} roughness={0.45} metalness={0.18} />
      </mesh>
      {/* Front stainless trim rail */}
      <mesh position={[0, -0.07, 2.61]}>
        <boxGeometry args={[9.52, 0.14, 0.04]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Lab Backsplash & Reagent Shelf */}
      <mesh position={[0, 0.85, -2.55]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.5, 1.9, 0.14]} />
        <meshStandardMaterial color="#111622" roughness={0.7} metalness={0.1} />
      </mesh>
      <mesh position={[0, 1.45, -2.28]}>
        <boxGeometry args={[9.2, 0.06, 0.42]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.4} />
      </mesh>
      {/* Subtle overhead hood bar */}
      <mesh position={[0, 2.9, -0.4]}>
        <boxGeometry args={[8.8, 0.08, 0.6]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, 2.85, -0.4]}>
        <boxGeometry args={[7.4, 0.02, 0.18]} />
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
  isSelected: boolean;
  isConnectTarget: boolean;
  showLabel: boolean;
  isSoftwareGl: boolean;
  onSelect: (instanceId: string) => void;
  onStartDrag: (instanceId: string) => void;
}

function DraggableBenchEquipment({
  item,
  isSelected,
  isConnectTarget,
  showLabel,
  isSoftwareGl,
  onSelect,
  onStartDrag,
}: DraggableEquipmentProps) {
  const spec = EQUIPMENT_MAP.get(item.equipmentId);
  const evaluated = useMemo(
    () =>
      evaluateReaction({
        equipmentId: item.equipmentId,
        contents: item.contents,
        temperatureC: item.temperatureC,
        isHeating: item.isHeating,
        isMixed: item.isMixed,
      }),
    [item.equipmentId, item.contents, item.temperatureC, item.isHeating, item.isMixed],
  );

  const totalAmount = item.contents.reduce((acc, c) => acc + c.amount, 0);
  const fillRatio = spec && spec.capacityMl > 0 ? Math.min(1, totalAmount / Math.max(25, spec.capacityMl * 0.4)) : totalAmount > 0 ? 0.45 : 0;
  const totalMassG = totalAmount * 0.95;

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect(item.instanceId);
    onStartDrag(item.instanceId);
  };

  return (
    <group
      position={item.position}
      rotation={[0, item.rotationY, 0]}
      scale={item.scale}
      onPointerDown={handlePointerDown}
    >
      {/* Selection / Connection Ring on bench */}
      {(isSelected || isConnectTarget) && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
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
        temperatureC={item.temperatureC}
        isHeating={item.isHeating}
        isMixed={item.isMixed}
        totalMassG={totalMassG}
        isSoftwareGl={isSoftwareGl}
      />

      {showLabel && (isSelected || item.contents.length > 0 || item.isHeating) && (
        <SpriteLabel3D
          text={spec?.name || item.label}
          tempText={item.contents.length > 0 ? `${Math.round(item.temperatureC)}°C` : null}
        />
      )}
    </group>
  );
}

function ConnectionLines({ items }: { items: BenchItem[] }) {
  const lines = useMemo(() => {
    const result: { key: string; points: [number, number, number][] }[] = [];
    for (const item of items) {
      if (!item.connectedToId) continue;
      const target = items.find((b) => b.instanceId === item.connectedToId);
      if (!target) continue;
      const mid: [number, number, number] = [
        (item.position[0] + target.position[0]) / 2,
        0.55,
        (item.position[2] + target.position[2]) / 2,
      ];
      result.push({
        key: `${item.instanceId}->${target.instanceId}`,
        points: [
          [item.position[0], 0.2, item.position[2]],
          mid,
          [target.position[0], 0.2, target.position[2]],
        ],
      });
    }
    return result;
  }, [items]);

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

  const handleBenchPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingId) return;
    e.stopPropagation();
    let x = THREE.MathUtils.clamp(e.point.x, -4.1, 4.1);
    let z = THREE.MathUtils.clamp(e.point.z, -1.9, 2.1);
    if (settings.snapToGrid) {
      x = Math.round(x * 4) / 4;
      z = Math.round(z * 4) / 4;
    }
    onMoveItem(draggingId, [x, 0, z]);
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
          <color attach="background" args={['#0b0e14']} />
          <fog attach="fog" args={['#0b0e14', 8, 22]} />

          {/* Studio Lighting Rig */}
          <hemisphereLight args={['#bae6fd', '#0f172a', 0.65]} />
          <directionalLight
            position={[4, 7, 5]}
            intensity={1.65}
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
          <directionalLight position={[-4, 4, -3]} intensity={0.75} color="#7dd3fc" />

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

          <ConnectionLines items={items} />

          {items.map((item) => (
            <DraggableBenchEquipment
              key={item.instanceId}
              item={item}
              isSelected={selectedId === item.instanceId}
              isConnectTarget={
                connectModeFromId !== null && connectModeFromId !== item.instanceId
              }
              showLabel={settings.showLabels3D}
              isSoftwareGl={isSoftwareGl}
              onSelect={(id) => onSelect(id)}
              onStartDrag={(id) => setDraggingId(id)}
            />
          ))}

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
