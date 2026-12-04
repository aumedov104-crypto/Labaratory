import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import { EquipmentId } from '../../types/lab';
import { EquipmentModel3D } from './EquipmentModels';

const PREVIEW_CAMERA = { position: [1.4, 1.1, 1.8] as [number, number, number], fov: 40 };

export function EquipmentPreview3D({ equipmentId }: { equipmentId: EquipmentId }) {
  const demoVisual = useMemo(
    () => ({
      solutionColor: '#38bdf8',
      solutionOpacity: 0.6,
      hasBubbles: false,
      hasPrecipitate: false,
      hasVapor: false,
      hasFlame: equipmentId === 'alcohol_burner',
    }),
    [equipmentId],
  );

  return (
    <div
      className="h-52 w-full overflow-hidden rounded-lg border border-slate-800 bg-[#080B10] sm:h-64"
      style={{ touchAction: 'none' }}
    >
      <Suspense fallback={null}>
        <Canvas camera={PREVIEW_CAMERA}>
          <color attach="background" args={['#080b10']} />
          <hemisphereLight args={['#bae6fd', '#0f172a', 0.8]} />
          <directionalLight position={[3, 5, 4]} intensity={1.7} color="#fff7ed" />
          <directionalLight position={[-3, 2, -2]} intensity={0.7} color="#38bdf8" />
          <group position={[0, -0.4, 0]}>
            <EquipmentModel3D
              equipmentId={equipmentId}
              visual={demoVisual}
              fillRatio={0.45}
              temperatureC={25}
              isHeating={equipmentId === 'alcohol_burner'}
              isMixed={false}
              totalMassG={12.5}
            />
          </group>
          <OrbitControls enableZoom={true} autoRotate autoRotateSpeed={1.8} />
        </Canvas>
      </Suspense>
    </div>
  );
}
