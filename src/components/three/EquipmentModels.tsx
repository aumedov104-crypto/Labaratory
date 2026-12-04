import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BenchAdditionEffect, EquipmentId, ReactionVisualEffect } from '../../types/lab';
import {
  AnimatedFlame,
  AnimatedSolutionMaterial,
  PouringStreamEffect,
  RisingBubbles,
  RisingVapor,
  SaltCrystalsLayer,
  SolidChunksLayer,
} from './ReactionEffects';

// Shared materials helper
function useGlassMaterial(isSoftwareGl: boolean) {
  return useMemo(() => {
    if (isSoftwareGl) {
      return new THREE.MeshStandardMaterial({
        color: '#dbeafe',
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.78,
      transparent: true,
      opacity: 0.48,
      ior: 1.47,
      thickness: 0.25,
      depthWrite: false,
    });
  }, [isSoftwareGl]);
}

function useGraduationTexture(maxValue = 250) {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 256);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
      ctx.font = 'bold 16px monospace';
      for (let i = 1; i <= 5; i++) {
        const y = 230 - i * 38;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(22, y);
        ctx.lineTo(58, y);
        ctx.stroke();
        ctx.fillText(`${Math.round((maxValue / 5) * i)}`, 64, y + 6);
        if (i < 5) {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(28, y - 19);
          ctx.lineTo(46, y - 19);
          ctx.stroke();
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [maxValue]);
}

function useBalanceLcdTexture(massGrams: number) {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#062c22';
      ctx.fillRect(0, 0, 256, 96);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 88);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${massGrams.toFixed(2)} g`, 234, 62);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [massGrams]);
}

export interface EquipmentModelProps {
  equipmentId: EquipmentId;
  visual: ReactionVisualEffect;
  fillRatio: number; // 0..1
  temperatureC: number;
  isHeating: boolean;
  isIgnited?: boolean;
  isDocked?: boolean;
  dockedToType?: EquipmentId;
  isMixed: boolean;
  totalMassG: number;
  lastAdded?: BenchAdditionEffect;
  isSoftwareGl?: boolean;
}

export function EquipmentModel3D({
  equipmentId,
  visual,
  fillRatio,
  temperatureC,
  isHeating,
  isIgnited = false,
  isDocked = false,
  dockedToType,
  isMixed,
  totalMassG,
  lastAdded,
  isSoftwareGl = false,
}: EquipmentModelProps) {
  const glassMat = useGlassMaterial(isSoftwareGl);
  const gradTex = useGraduationTexture(250);
  const lcdTex = useBalanceLcdTexture(totalMassG);

  const metalMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 }),
    [],
  );
  const darkMetalMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.45 }),
    [],
  );
  const brassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.82, roughness: 0.28 }),
    [],
  );
  const ceramicMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.05, roughness: 0.38 }),
    [],
  );
  const rubberMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.05, roughness: 0.9 }),
    [],
  );
  const woodMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.02, roughness: 0.78 }),
    [],
  );
  const phosphorusMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#b91c1c', metalness: 0.05, roughness: 0.5 }),
    [],
  );
  const silverMirrorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.96,
        roughness: 0.1,
        transparent: true,
        opacity: 0.76,
        side: THREE.DoubleSide,
      }),
    [],
  );

  // Subtle mixing shake / pestle grind / dripping animations
  const animGroupRef = useRef<THREE.Group>(null);
  const pestleRef = useRef<THREE.Group>(null);
  const dropRef = useRef<THREE.Mesh>(null);
  const distillDropRef = useRef<THREE.Mesh>(null);
  const sepDropRef = useRef<THREE.Mesh>(null);
  const condDropRef = useRef<THREE.Mesh>(null);

  const hasContents = fillRatio > 0.01;
  const hasFluidVisual = hasContents && visual.solutionOpacity > 0.04;
  const distillingActive =
    Boolean(visual.distillateCollected) || (hasFluidVisual && temperatureC >= 55);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (animGroupRef.current && isMixed) {
      animGroupRef.current.rotation.z = Math.sin(t * 7) * 0.03;
    } else if (animGroupRef.current) {
      animGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        animGroupRef.current.rotation.z,
        0,
        0.1,
      );
    }
    if (pestleRef.current && isMixed) {
      pestleRef.current.position.x = Math.cos(t * 5) * 0.06;
      pestleRef.current.position.z = Math.sin(t * 5) * 0.06;
    }
    if (dropRef.current) {
      const p = (t * 0.9) % 1;
      dropRef.current.position.y = 0.62 - p * 0.35;
      dropRef.current.visible = hasFluidVisual;
    }
    if (distillDropRef.current) {
      const p = (t * 1.15) % 1;
      distillDropRef.current.position.y = 0.50 - p * 0.28;
      distillDropRef.current.visible = distillingActive;
    }
    if (sepDropRef.current) {
      const p = (t * 0.95) % 1;
      sepDropRef.current.position.y = 0.34 - p * 0.26;
      sepDropRef.current.visible = hasFluidVisual;
    }
    if (condDropRef.current) {
      const p = (t * 1.1) % 1;
      condDropRef.current.position.y = 0.20 - p * 0.16;
      condDropRef.current.visible = Boolean(visual.distillateCollected || visual.hasVapor);
    }
  });

  const clampedFill = Math.max(0.08, Math.min(0.88, fillRatio));

  // Lathe geometries cached per shape
  const erlenmeyerGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.38, 0.0),
      new THREE.Vector2(0.41, 0.06),
      new THREE.Vector2(0.14, 0.68),
      new THREE.Vector2(0.14, 0.95),
      new THREE.Vector2(0.17, 0.98),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const volumetricGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.36, 0.22),
      new THREE.Vector2(0.28, 0.42),
      new THREE.Vector2(0.075, 0.54),
      new THREE.Vector2(0.075, 1.08),
      new THREE.Vector2(0.1, 1.11),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const funnelGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.035, 0.0),
      new THREE.Vector2(0.045, 0.42),
      new THREE.Vector2(0.34, 0.85),
      new THREE.Vector2(0.36, 0.88),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  const mortarGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.22, 0.0),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.42, 0.36),
      new THREE.Vector2(0.35, 0.36),
      new THREE.Vector2(0.27, 0.14),
      new THREE.Vector2(0.0, 0.08),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const sepFunnelGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.02, 0.0),
      new THREE.Vector2(0.028, 0.22),
      new THREE.Vector2(0.055, 0.32),
      new THREE.Vector2(0.24, 0.56),
      new THREE.Vector2(0.22, 0.78),
      new THREE.Vector2(0.075, 0.95),
      new THREE.Vector2(0.075, 1.06),
      new THREE.Vector2(0.095, 1.09),
    ];
    return new THREE.LatheGeometry(pts, 26);
  }, []);

  const gasTubeDockedGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0),
      new THREE.Vector3(0, 0.17, 0),
      new THREE.Vector3(0.18, 0.28, 0),
      new THREE.Vector3(0.44, 0.24, 0),
      new THREE.Vector3(0.58, 0.18, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.024, 12, false);
  }, []);

  const gasTubeStandGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.54, 0),
      new THREE.Vector3(-0.08, 0.78, 0),
      new THREE.Vector3(0.14, 0.88, 0),
      new THREE.Vector3(0.4, 0.8, 0),
      new THREE.Vector3(0.52, 0.72, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.024, 12, false);
  }, []);

  switch (equipmentId) {
    // 1. ПРОБИРКА (Test Tube + Optional Stand Holder)
    case 'test_tube':
      return (
        <group ref={animGroupRef}>
          {!isDocked && (
            <>
              {/* Wooden/Dark base stand */}
              <mesh position={[0, 0.03, 0]} material={darkMetalMat} castShadow receiveShadow>
                <cylinderGeometry args={[0.24, 0.27, 0.06, 20]} />
              </mesh>
              <mesh position={[-0.16, 0.42, 0]} material={metalMat} castShadow>
                <cylinderGeometry args={[0.02, 0.02, 0.82, 10]} />
              </mesh>
              <mesh position={[-0.08, 0.74, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
                <cylinderGeometry args={[0.02, 0.02, 0.18, 10]} />
              </mesh>
              <mesh position={[0, 0.74, 0]} rotation={[Math.PI / 2, 0, 0]} material={darkMetalMat}>
                <torusGeometry args={[0.125, 0.018, 8, 20]} />
              </mesh>
            </>
          )}

          {isDocked && dockedToType === 'retort_stand' && (
            <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={rubberMat}>
              <torusGeometry args={[0.122, 0.016, 8, 20]} />
            </mesh>
          )}

          {/* Liquid interior */}
          {hasFluidVisual && (
            <group>
              <mesh position={[0, 0.24, 0]}>
                <sphereGeometry args={[0.103, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
                <AnimatedSolutionMaterial
                  color={visual.solutionColor}
                  opacity={Math.max(0.42, visual.solutionOpacity)}
                />
              </mesh>
              <mesh position={[0, 0.24 + (clampedFill * 0.65) / 2, 0]}>
                <cylinderGeometry args={[0.103, 0.103, clampedFill * 0.65, 18]} />
                <AnimatedSolutionMaterial
                  color={visual.solutionColor}
                  opacity={Math.max(0.42, visual.solutionOpacity)}
                />
              </mesh>
            </group>
          )}

          {/* Precipitate, solid chunks, salt crystals & silver mirror */}
          {hasContents && visual.hasPrecipitate && (
            <mesh position={[0, 0.21, 0]}>
              <sphereGeometry args={[0.096, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              <meshStandardMaterial color={visual.precipitateColor || '#c2410c'} roughness={0.85} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.072}
            baseY={0.145}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.075}
            baseY={0.148}
          />
          {visual.hasSilverMirror && (
            <group>
              <mesh position={[0, 0.44, 0]} material={silverMirrorMat} renderOrder={3}>
                <cylinderGeometry args={[0.108, 0.108, 0.42, 20, 1, true]} />
              </mesh>
              <mesh position={[0, 0.23, 0]} material={silverMirrorMat} renderOrder={3}>
                <sphereGeometry args={[0.108, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              </mesh>
            </group>
          )}

          {/* Pouring / Solid Drop Animation */}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={1.06}
            targetY={0.22 + clampedFill * 0.4}
          />

          {/* Outer Glass Tube */}
          <mesh position={[0, 0.64, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.115, 0.115, 0.82, 22, 1, true]} />
          </mesh>
          <mesh position={[0, 0.23, 0]} material={glassMat} renderOrder={4}>
            <sphereGeometry args={[0.115, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={glassMat} renderOrder={5}>
            <torusGeometry args={[0.122, 0.014, 8, 22]} />
          </mesh>

          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.07}
            baseY={0.22}
            height={clampedFill * 0.58}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={1.08} spread={0.08} />
          <AnimatedFlame active={visual.hasFlame} position={[0, 1.02, 0]} scale={0.75} primaryColor={visual.flameColor} />
        </group>
      );

    // 2. КОЛБАИ ЭРЛЕНМЕЙЕР
    case 'erlenmeyer_flask':
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <mesh position={[0, 0.03 + (clampedFill * 0.45) / 2, 0]}>
              <cylinderGeometry
                args={[0.36 - clampedFill * 0.19, 0.37, clampedFill * 0.45, 24]}
              />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
              />
            </mesh>
          )}
          {hasContents && visual.hasPrecipitate && (
            <mesh position={[0, 0.035, 0]}>
              <cylinderGeometry args={[0.34, 0.36, 0.04, 22]} />
              <meshStandardMaterial color={visual.precipitateColor || '#c2410c'} roughness={0.9} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.24}
            baseY={0.025}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.25}
            baseY={0.028}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.24, 0]} material={silverMirrorMat} renderOrder={3}>
              <cylinderGeometry args={[0.26, 0.38, 0.36, 22, 1, true]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.99}
            targetY={0.08 + clampedFill * 0.32}
          />

          <mesh geometry={erlenmeyerGeo} material={glassMat} renderOrder={4} castShadow />
          {/* Graduation band */}
          <mesh position={[0, 0.34, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.27, 0.35, 0.32, 22, 1, true]} />
            <meshBasicMaterial map={gradTex} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.2}
            baseY={0.08}
            height={clampedFill * 0.38}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.98} spread={0.1} />
          <AnimatedFlame active={visual.hasFlame} position={[0, 0.96, 0]} scale={0.85} primaryColor={visual.flameColor} />
        </group>
      );

    // 3. КОЛБАИ ГИРДТАҲ (Round Bottom Flask with cork ring base when undocked)
    case 'round_bottom_flask':
      return (
        <group ref={animGroupRef}>
          {!isDocked && (
            <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.04, 12, 24]} />
              <meshStandardMaterial color="#92400e" roughness={0.85} />
            </mesh>
          )}
          {hasFluidVisual && (
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.315, 22, 18, 0, Math.PI * 2, Math.PI * (1 - clampedFill * 0.72), Math.PI * clampedFill * 0.72]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}
          {hasContents && visual.hasPrecipitate && (
            <mesh position={[0, 0.12, 0]}>
              <sphereGeometry args={[0.21, 16, 10, 0, Math.PI * 2, Math.PI * 0.7, Math.PI * 0.3]} />
              <meshStandardMaterial color={visual.precipitateColor || '#b45309'} roughness={0.85} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.17}
            baseY={0.04}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.18}
            baseY={0.045}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.34, 0]} material={silverMirrorMat} renderOrder={3}>
              <sphereGeometry args={[0.325, 22, 16]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.98}
            targetY={0.12 + clampedFill * 0.32}
          />

          <mesh position={[0, 0.34, 0]} material={glassMat} renderOrder={4} castShadow>
            <sphereGeometry args={[0.34, 28, 22]} />
          </mesh>
          <mesh position={[0, 0.78, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.105, 0.105, 0.36, 20, 1, true]} />
          </mesh>
          <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={glassMat} renderOrder={5}>
            <torusGeometry args={[0.115, 0.018, 10, 22]} />
          </mesh>
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.18}
            baseY={0.1}
            height={0.38}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.98} spread={0.09} />
          <AnimatedFlame active={visual.hasFlame} position={[0, 0.95, 0]} scale={0.8} primaryColor={visual.flameColor} />
        </group>
      );

    // 4. КОЛБАИ ЧЕНАКӢ (Volumetric Flask)
    case 'volumetric_flask':
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <mesh position={[0, 0.24, 0]}>
              <sphereGeometry args={[0.29, 20, 16]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
              />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.17}
            baseY={0.03}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.18}
            baseY={0.035}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={1.12}
            targetY={0.18 + clampedFill * 0.24}
          />
          <mesh geometry={volumetricGeo} material={glassMat} renderOrder={4} castShadow />
          {/* Calibration mark line */}
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.006, 8, 22]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          {/* Stopper */}
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.07, 0.06, 0.11, 16]} />
            <meshStandardMaterial color="#334155" roughness={0.4} />
          </mesh>
          <RisingBubbles active={visual.hasBubbles} color={visual.bubbleColor} radius={0.14} baseY={0.08} height={0.3} />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={1.18} spread={0.07} />
        </group>
      );

    // 5. СТАКАНИ ЛАБОРАТОРӢ (Beaker)
    case 'beaker':
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <mesh position={[0, 0.03 + (clampedFill * 0.62) / 2, 0]}>
              <cylinderGeometry args={[0.32, 0.32, clampedFill * 0.62, 26]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
              />
            </mesh>
          )}
          {hasContents && visual.hasPrecipitate && (
            <mesh position={[0, 0.038, 0]}>
              <cylinderGeometry args={[0.31, 0.31, 0.045, 24]} />
              <meshStandardMaterial color={visual.precipitateColor || '#c2410c'} roughness={0.9} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.22}
            baseY={0.03}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.23}
            baseY={0.035}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.36, 0]} material={silverMirrorMat} renderOrder={3}>
              <cylinderGeometry args={[0.328, 0.328, 0.6, 24, 1, true]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.78}
            targetY={0.08 + clampedFill * 0.45}
          />

          {/* Glass body */}
          <mesh position={[0, 0.39, 0]} material={glassMat} renderOrder={4} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.76, 28, 1, true]} />
          </mesh>
          <mesh position={[0, 0.015, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.34, 0.34, 0.03, 28]} />
          </mesh>
          <mesh position={[0, 0.77, 0]} rotation={[Math.PI / 2, 0, 0]} material={glassMat} renderOrder={5}>
            <torusGeometry args={[0.345, 0.016, 10, 28]} />
          </mesh>
          {/* Graduation label */}
          <mesh position={[0, 0.4, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.343, 0.343, 0.56, 24, 1, true, -0.7, 1.4]} />
            <meshBasicMaterial map={gradTex} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.22}
            baseY={0.05}
            height={clampedFill * 0.55}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.8} spread={0.18} />
          <AnimatedFlame active={visual.hasFlame} position={[0, 0.76, 0]} scale={0.95} primaryColor={visual.flameColor} />
        </group>
      );

    // 6. ПИПЕТКА (Pipette on cradle stand)
    case 'pipette':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.02, 0]} material={darkMetalMat} castShadow>
                <boxGeometry args={[0.35, 0.04, 0.25]} />
              </mesh>
              <mesh position={[-0.1, 0.45, 0]} material={metalMat}>
                <cylinderGeometry args={[0.015, 0.015, 0.86, 10]} />
              </mesh>
              <mesh position={[-0.03, 0.82, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
                <cylinderGeometry args={[0.012, 0.012, 0.14, 10]} />
              </mesh>
            </>
          )}
          {/* Glass pipette body */}
          <mesh position={[0.05, 0.24, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.025, 0.008, 0.22, 16]} />
          </mesh>
          <mesh position={[0.05, 0.55, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.032, 0.026, 0.44, 16]} />
          </mesh>
          <mesh position={[0.05, 0.52, 0]} material={glassMat} renderOrder={4}>
            <sphereGeometry args={[0.06, 16, 14]} />
          </mesh>
          {/* Rubber dropper bulb */}
          <mesh position={[0.05, 0.85, 0]}>
            <capsuleGeometry args={[0.048, 0.08, 8, 14]} />
            <meshStandardMaterial color="#dc2626" roughness={0.65} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[0.05, 0.46, 0]}>
              <cylinderGeometry args={[0.02, 0.012, 0.26, 12]} />
              <AnimatedSolutionMaterial color={visual.solutionColor} opacity={0.85} />
            </mesh>
          )}
        </group>
      );

    // 7. БЮРЕТКА (Burette mounted on stand)
    case 'burette':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.025, 0]} material={darkMetalMat} castShadow receiveShadow>
                <boxGeometry args={[0.45, 0.05, 0.34]} />
              </mesh>
              <mesh position={[-0.14, 0.68, 0]} material={metalMat} castShadow>
                <cylinderGeometry args={[0.02, 0.02, 1.32, 12]} />
              </mesh>
              <mesh position={[-0.04, 1.02, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
                <cylinderGeometry args={[0.015, 0.015, 0.2, 10]} />
              </mesh>
            </>
          )}
          {/* Long glass burette column */}
          <mesh position={[0.08, 0.82, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.042, 0.042, 0.92, 18, 1, true]} />
          </mesh>
          {/* Stopcock */}
          <mesh position={[0.08, 0.32, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.08, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0.08, 0.32, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <boxGeometry args={[0.12, 0.025, 0.02]} />
            <meshStandardMaterial color="#0284c7" roughness={0.3} />
          </mesh>
          {/* Tip */}
          <mesh position={[0.08, 0.2, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.022, 0.008, 0.16, 12]} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[0.08, 0.38 + (clampedFill * 0.72) / 2, 0]}>
              <cylinderGeometry args={[0.034, 0.034, clampedFill * 0.72, 14]} />
              <AnimatedSolutionMaterial color={visual.solutionColor} opacity={0.82} />
            </mesh>
          )}
        </group>
      );

    // 8. ВОРОНКА (Funnel on ring stand)
    case 'funnel':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.02, 0]} material={darkMetalMat} castShadow>
                <cylinderGeometry args={[0.24, 0.26, 0.04, 22]} />
              </mesh>
              <mesh position={[-0.18, 0.45, 0]} material={metalMat}>
                <cylinderGeometry args={[0.018, 0.018, 0.86, 10]} />
              </mesh>
              <mesh position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
                <torusGeometry args={[0.2, 0.014, 8, 22]} />
              </mesh>
            </>
          )}
          <mesh position={[0, 0.12, 0]} geometry={funnelGeo} material={glassMat} renderOrder={4} />
          {/* Filter paper cone */}
          <mesh position={[0, 0.78, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.3, 0.34, 20, 1, true]} />
            <meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} roughness={0.92} />
          </mesh>
        </group>
      );

    // 9. ШТАТИВ (Retort Stand)
    case 'retort_stand':
      return (
        <group>
          <mesh position={[0, 0.035, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.58, 0.07, 0.4]} />
          </mesh>
          <mesh position={[-0.18, 0.68, 0]} material={metalMat} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 1.3, 14]} />
          </mesh>
          {/* Upper Bosshead & Ring clamp */}
          <mesh position={[-0.14, 0.86, 0]} material={darkMetalMat}>
            <boxGeometry args={[0.12, 0.08, 0.08]} />
          </mesh>
          <mesh position={[0.01, 0.86, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
            <cylinderGeometry args={[0.014, 0.014, 0.26, 10]} />
          </mesh>
          <mesh position={[0.18, 0.86, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
            <torusGeometry args={[0.16, 0.016, 10, 24]} />
          </mesh>
          {/* Lower Bosshead & Test-Tube Clamp Jaw */}
          <mesh position={[-0.14, 0.56, 0]} material={darkMetalMat}>
            <boxGeometry args={[0.11, 0.075, 0.075]} />
          </mesh>
          <mesh position={[-0.06, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
            <cylinderGeometry args={[0.013, 0.013, 0.14, 10]} />
          </mesh>
          <mesh position={[0.05, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
            <torusGeometry args={[0.115, 0.015, 8, 22, Math.PI * 1.55]} />
          </mesh>
        </group>
      );

    // 10. СПИРТОВКА (Alcohol Burner)
    case 'alcohol_burner':
      return (
        <group>
          {/* Faceted Glass Fuel Reservoir */}
          <mesh position={[0, 0.14, 0]} material={glassMat} renderOrder={4} castShadow>
            <cylinderGeometry args={[0.2, 0.24, 0.28, 10]} />
          </mesh>
          {/* Alcohol inside reservoir */}
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.18, 0.21, 0.18, 10]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} />
          </mesh>
          {/* Brass neck collar */}
          <mesh position={[0, 0.3, 0]} material={brassMat}>
            <cylinderGeometry args={[0.08, 0.1, 0.06, 16]} />
          </mesh>
          {/* Wick holder */}
          <mesh position={[0, 0.36, 0]} material={metalMat}>
            <cylinderGeometry args={[0.028, 0.032, 0.08, 12]} />
          </mesh>
          {/* Cotton wick */}
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.015, 0.018, 0.06, 10]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.95} />
          </mesh>
          <AnimatedFlame active={isHeating} position={[0, 0.43, 0]} scale={0.95} />
        </group>
      );

    // 11. КОНДЕНСАТОР (Liebig Condenser with condensation drop)
    case 'condenser':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.025, 0]} material={darkMetalMat} castShadow>
                <boxGeometry args={[0.75, 0.05, 0.3]} />
              </mesh>
              <mesh position={[-0.25, 0.32, 0]} material={metalMat}>
                <cylinderGeometry args={[0.015, 0.015, 0.58, 10]} />
              </mesh>
              <mesh position={[0.25, 0.22, 0]} material={metalMat}>
                <cylinderGeometry args={[0.015, 0.015, 0.38, 10]} />
              </mesh>
            </>
          )}
          {/* Angled Liebig Condenser Body */}
          <group position={[0, 0.38, 0]} rotation={[0, 0, -0.32]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={glassMat} renderOrder={3}>
              <cylinderGeometry args={[0.035, 0.035, 1.15, 16, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={glassMat} renderOrder={4}>
              <cylinderGeometry args={[0.085, 0.085, 0.78, 20, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.075, 0.075, 0.76, 16]} />
              <meshStandardMaterial color="#38bdf8" transparent opacity={0.22} depthWrite={false} />
            </mesh>
            <mesh position={[-0.28, 0.11, 0]} material={glassMat} renderOrder={4}>
              <cylinderGeometry args={[0.018, 0.018, 0.12, 10]} />
            </mesh>
            <mesh position={[0.28, -0.11, 0]} material={glassMat} renderOrder={4}>
              <cylinderGeometry args={[0.018, 0.018, 0.12, 10]} />
            </mesh>
          </group>
          <mesh ref={condDropRef} position={[0.53, 0.2, 0]}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshStandardMaterial color={visual.distillateColor || '#bae6fd'} transparent opacity={0.85} />
          </mesh>
          <group position={[0.53, 0, 0]}>
            <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.2} spread={0.07} />
          </group>
        </group>
      );

    // 12. ТЕРМОМЕТР (Thermometer with live temperature column)
    case 'thermometer': {
      const tempNorm = Math.max(0.05, Math.min(1, (temperatureC + 10) / 300));
      const colHeight = tempNorm * 0.78;
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.02, 0]} material={darkMetalMat} castShadow>
                <cylinderGeometry args={[0.18, 0.2, 0.04, 18]} />
              </mesh>
              <mesh position={[-0.1, 0.52, 0]} material={metalMat}>
                <cylinderGeometry args={[0.012, 0.012, 1.0, 10]} />
              </mesh>
              <mesh position={[-0.04, 0.78, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
                <cylinderGeometry args={[0.01, 0.01, 0.12, 8]} />
              </mesh>
            </>
          )}
          {/* Thermometer glass stem */}
          <mesh position={[0.04, 0.62, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.028, 0.028, 0.96, 14]} />
          </mesh>
          {/* Bulb */}
          <mesh position={[0.04, 0.13, 0]}>
            <sphereGeometry args={[0.045, 14, 14]} />
            <meshStandardMaterial color="#ef4444" roughness={0.2} />
          </mesh>
          {/* Rising red alcohol column */}
          <mesh position={[0.04, 0.16 + colHeight / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.012, colHeight, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.35} />
          </mesh>
        </group>
      );
    }

    // 13. ШИШАИ СОАТӢ (Watch Glass)
    case 'watch_glass':
      return (
        <group ref={animGroupRef}>
          {/* Concave glass dish */}
          <mesh position={[0, 0.18, 0]} material={glassMat} renderOrder={4} castShadow>
            <sphereGeometry args={[0.38, 28, 14, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32]} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.24, 0.16, 0.03, 22]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.5, visual.solutionOpacity)}
                roughness={0.2}
              />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.16}
            baseY={0.03}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.17}
            baseY={0.032}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.28}
            targetY={0.05}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.14} spread={0.14} />
          <AnimatedFlame active={visual.hasFlame} position={[0, 0.05, 0]} scale={0.9} primaryColor={visual.flameColor} />
        </group>
      );

    // 14. МИЗОНИ ЭЛЕКТРОНӢ (Electronic Balance with live LCD)
    case 'electronic_balance':
      return (
        <group>
          {/* Angled chassis */}
          <mesh position={[0, 0.07, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.14, 0.76]} />
          </mesh>
          {/* Front display bevel */}
          <mesh position={[0, 0.06, 0.39]} rotation={[-0.4, 0, 0]} material={darkMetalMat}>
            <boxGeometry args={[0.58, 0.1, 0.06]} />
          </mesh>
          {/* Live LCD screen */}
          <mesh position={[0, 0.066, 0.422]} rotation={[-0.4, 0, 0]}>
            <planeGeometry args={[0.42, 0.085]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
          {/* Weighing stainless steel pan */}
          <mesh position={[0, 0.16, -0.05]} material={metalMat} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.028, 28]} />
          </mesh>
          {/* Sample powder/crystals if weighed */}
          {hasContents && (
            <mesh position={[0, 0.19, -0.05]}>
              <coneGeometry args={[0.11, 0.06, 16]} />
              <meshStandardMaterial color={visual.solidColor || visual.solutionColor} roughness={0.85} />
            </mesh>
          )}
        </group>
      );

    // 15. ҲАВАНГ ВА КӮБАНДА (Mortar and Pestle)
    case 'mortar_pestle':
      return (
        <group>
          <mesh geometry={mortarGeo} material={ceramicMat} castShadow receiveShadow />
          {hasFluidVisual && (
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.23, 0.16, 0.05, 20]} />
              <AnimatedSolutionMaterial color={visual.solutionColor} opacity={0.85} roughness={0.85} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && (visual.hasSolidChunks || !hasFluidVisual)}
            color={visual.solidColor || visual.solutionColor}
            radius={0.14}
            baseY={0.1}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.15}
            baseY={0.11}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.42}
            targetY={0.14}
          />
          <group ref={pestleRef}>
            <mesh position={[0.06, 0.34, 0]} rotation={[0.15, 0, -0.45]} material={ceramicMat} castShadow>
              <capsuleGeometry args={[0.055, 0.36, 8, 14]} />
            </mesh>
          </group>
        </group>
      );

    // 16. МИКРОСКОП (Optical Microscope)
    case 'microscope':
      return (
        <group>
          {/* Base */}
          <mesh position={[0, 0.035, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.07, 0.56]} />
          </mesh>
          {/* Light illuminator */}
          <mesh position={[0, 0.085, 0.08]}>
            <cylinderGeometry args={[0.07, 0.08, 0.03, 16]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} />
          </mesh>
          {/* Curved Arm */}
          <mesh position={[0, 0.42, -0.16]} material={ceramicMat} castShadow>
            <boxGeometry args={[0.12, 0.72, 0.14]} />
          </mesh>
          <mesh position={[0, 0.75, -0.04]} material={ceramicMat} castShadow>
            <boxGeometry args={[0.12, 0.1, 0.28]} />
          </mesh>
          {/* Mechanical stage */}
          <mesh position={[0, 0.34, 0.06]} material={darkMetalMat} castShadow>
            <boxGeometry args={[0.32, 0.03, 0.3]} />
          </mesh>
          {/* Glass slide */}
          <mesh position={[0, 0.36, 0.06]} material={glassMat}>
            <boxGeometry args={[0.18, 0.01, 0.07]} />
          </mesh>
          {/* Nosepiece & 3 Objectives */}
          <mesh position={[0, 0.63, 0.06]} material={metalMat}>
            <cylinderGeometry args={[0.07, 0.08, 0.04, 16]} />
          </mesh>
          <mesh position={[0, 0.54, 0.06]} material={metalMat}>
            <cylinderGeometry args={[0.022, 0.018, 0.14, 12]} />
          </mesh>
          <mesh position={[0.045, 0.56, 0.02]} rotation={[0.2, 0, -0.25]} material={metalMat}>
            <cylinderGeometry args={[0.02, 0.016, 0.12, 10]} />
          </mesh>
          {/* Eyepiece */}
          <mesh position={[0, 0.9, 0.08]} rotation={[0.35, 0, 0]} material={darkMetalMat} castShadow>
            <cylinderGeometry args={[0.038, 0.042, 0.28, 16]} />
          </mesh>
        </group>
      );

    // 17. ДАСТГОҲИ ДИСТИЛЯТСИЯ (Distillation Apparatus with live condensation & distillate collection)
    case 'distillation_apparatus': {
      const thermHeight = Math.max(0.04, Math.min(0.22, ((temperatureC - 10) / 200) * 0.22));
      return (
        <group>
          {/* Left Retort Stand + Burner + Round Flask */}
          <mesh position={[-0.65, 0.03, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.52, 0.06, 0.42]} />
          </mesh>
          <mesh position={[-0.84, 0.62, 0]} material={metalMat}>
            <cylinderGeometry args={[0.02, 0.02, 1.18, 12]} />
          </mesh>
          <mesh position={[-0.73, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
            <cylinderGeometry args={[0.014, 0.014, 0.22, 10]} />
          </mesh>
          {/* Heating burner underneath left flask */}
          <mesh position={[-0.62, 0.14, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.14, 0.16, 0.16, 12]} />
          </mesh>
          <mesh position={[-0.62, 0.23, 0]} material={brassMat}>
            <cylinderGeometry args={[0.04, 0.06, 0.03, 12]} />
          </mesh>
          <AnimatedFlame active={isHeating} position={[-0.62, 0.24, 0]} scale={0.75} />

          {/* Distillation Round Flask */}
          <mesh position={[-0.62, 0.54, 0]} material={glassMat} renderOrder={4}>
            <sphereGeometry args={[0.24, 22, 18]} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[-0.62, 0.48, 0]}>
              <sphereGeometry args={[0.215, 18, 14]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
              />
            </mesh>
          )}
          <group position={[-0.62, 0, 0]}>
            <SolidChunksLayer
              active={hasContents && visual.hasSolidChunks}
              color={visual.solidColor}
              radius={0.12}
              baseY={0.32}
            />
            <SaltCrystalsLayer
              active={hasContents && visual.hasSaltCrystals}
              color={visual.saltColor}
              radius={0.13}
              baseY={0.33}
            />
            <PouringStreamEffect
              timestamp={lastAdded?.timestamp}
              color={lastAdded?.color || visual.solutionColor}
              isSolid={Boolean(lastAdded?.isSolid)}
              mouthY={1.06}
              targetY={0.44}
            />
          </group>
          {/* Distillation neck + Thermometer */}
          <mesh position={[-0.62, 0.88, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.055, 0.055, 0.34, 16]} />
          </mesh>
          <mesh position={[-0.62, 1.05, 0]} material={rubberMat}>
            <cylinderGeometry args={[0.058, 0.05, 0.07, 14]} />
          </mesh>
          <mesh position={[-0.62, 1.16, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.016, 0.016, 0.26, 10]} />
          </mesh>
          <mesh position={[-0.62, 1.04 + thermHeight / 2, 0]}>
            <cylinderGeometry args={[0.008, 0.008, thermHeight, 8]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.35} />
          </mesh>

          {/* Angled Liebig Condenser with cooling water jacket */}
          <group position={[0.0, 0.72, 0]} rotation={[0, 0, -0.35]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={glassMat} renderOrder={3}>
              <cylinderGeometry args={[0.028, 0.028, 1.24, 14, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={glassMat} renderOrder={4}>
              <cylinderGeometry args={[0.068, 0.068, 0.78, 18, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.058, 0.058, 0.76, 16]} />
              <meshStandardMaterial color="#38bdf8" transparent opacity={0.24} depthWrite={false} />
            </mesh>
            {/* Condensing vapor mist inside inner tube when boiling */}
            {distillingActive && (
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.02, 0.02, 1.1, 12]} />
                <meshStandardMaterial color="#e0f2fe" transparent opacity={0.55} />
              </mesh>
            )}
          </group>

          {/* Dripping distillate droplet entering receiving flask */}
          <mesh ref={distillDropRef} position={[0.62, 0.50, 0]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshStandardMaterial color={visual.distillateColor || '#e0f2fe'} transparent opacity={0.9} />
          </mesh>

          {/* Right Stand + Receiving Erlenmeyer Flask */}
          <mesh position={[0.68, 0.03, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.45, 0.06, 0.38]} />
          </mesh>
          <mesh position={[0.66, 0.06, 0]} scale={0.68} geometry={erlenmeyerGeo} material={glassMat} renderOrder={4} />
          {(visual.distillateCollected || distillingActive) && (
            <mesh position={[0.66, 0.16, 0]}>
              <cylinderGeometry args={[0.13, 0.22, visual.distillateCollected ? 0.18 : 0.08, 18]} />
              <meshStandardMaterial
                color={visual.distillateColor || '#e0f2fe'}
                transparent
                opacity={0.78}
              />
            </mesh>
          )}

          <group position={[-0.62, 0, 0]}>
            <RisingBubbles
              active={visual.hasBubbles}
              color={visual.bubbleColor}
              intensity={visual.bubbleIntensity || 0.85}
              radius={0.14}
              baseY={0.34}
              height={0.28}
            />
            <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.96} spread={0.09} />
          </group>
        </group>
      );
    }

    // 18. ДАСТГОҲИ ФИЛТРАТСИЯ (Filtration Apparatus)
    case 'filtration_apparatus':
      return (
        <group>
          <mesh position={[0, 0.03, 0]} material={darkMetalMat} castShadow receiveShadow>
            <boxGeometry args={[0.52, 0.06, 0.38]} />
          </mesh>
          <mesh position={[-0.18, 0.62, 0]} material={metalMat}>
            <cylinderGeometry args={[0.02, 0.02, 1.16, 12]} />
          </mesh>
          <mesh position={[0.02, 0.76, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
            <torusGeometry args={[0.17, 0.014, 8, 22]} />
          </mesh>
          {/* Funnel + Filter Paper */}
          <mesh position={[0.02, 0.28, 0]} scale={0.78} geometry={funnelGeo} material={glassMat} renderOrder={4} />
          <mesh position={[0.02, 0.82, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.23, 0.26, 20, 1, true]} />
            <meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
          {/* Dripping filtrate drop */}
          <mesh ref={dropRef} position={[0.02, 0.45, 0]}>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshStandardMaterial color={visual.solutionColor} transparent opacity={0.85} />
          </mesh>
          {/* Receiving Beaker */}
          <mesh position={[0.02, 0.26, 0]} material={glassMat} renderOrder={4}>
            <cylinderGeometry args={[0.2, 0.2, 0.4, 22, 1, true]} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[0.02, 0.16, 0]}>
              <cylinderGeometry args={[0.185, 0.185, 0.18, 20]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.42, visual.solutionOpacity)}
              />
            </mesh>
          )}
          <group position={[0.02, 0, 0]}>
            <SolidChunksLayer
              active={hasContents && visual.hasSolidChunks}
              color={visual.solidColor}
              radius={0.1}
              baseY={0.75}
            />
            <PouringStreamEffect
              timestamp={lastAdded?.timestamp}
              color={lastAdded?.color || visual.solutionColor}
              isSolid={Boolean(lastAdded?.isSolid)}
              mouthY={0.95}
              targetY={0.68}
            />
          </group>
        </group>
      );

    // 19. НАЙЧАИ ГАЗГУЗАР (Gas Delivery Tube with nozzle vapor/gas stream & ignition flame)
    case 'gas_delivery_tube': {
      const gasActive = Boolean(visual.emittedGas) || visual.hasVapor;
      const tipX = isDocked ? 0.58 : 0.52;
      const tipY = isDocked ? 0.18 : 0.72;
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.025, 0]} material={darkMetalMat} castShadow receiveShadow>
                <boxGeometry args={[0.42, 0.05, 0.32]} />
              </mesh>
              <mesh position={[-0.14, 0.4, 0]} material={metalMat} castShadow>
                <cylinderGeometry args={[0.016, 0.016, 0.76, 10]} />
              </mesh>
              <mesh position={[-0.11, 0.54, 0]} material={darkMetalMat}>
                <boxGeometry args={[0.09, 0.06, 0.06]} />
              </mesh>
              <mesh position={[-0.08, 0.54, 0]} material={rubberMat}>
                <cylinderGeometry args={[0.068, 0.055, 0.1, 16]} />
              </mesh>
              <mesh geometry={gasTubeStandGeo} material={glassMat} renderOrder={4} />
            </>
          )}
          {isDocked && (
            <>
              <mesh position={[0, -0.02, 0]} material={rubberMat}>
                <cylinderGeometry args={[0.095, 0.075, 0.13, 18]} />
              </mesh>
              <mesh geometry={gasTubeDockedGeo} material={glassMat} renderOrder={4} />
            </>
          )}
          {/* Glass nozzle collar */}
          <mesh position={[tipX, tipY, 0]} rotation={[0, Math.PI / 2, 0]} material={glassMat} renderOrder={5}>
            <torusGeometry args={[0.024, 0.008, 8, 16]} />
          </mesh>
          {/* Emitted Gas Stream at Nozzle Tip */}
          <group position={[tipX, 0, 0]}>
            <RisingVapor
              active={gasActive}
              color={visual.gasColor || visual.vaporColor || '#f8fafc'}
              originY={tipY}
              spread={0.075}
            />
          </group>
          {/* Lit Gas Flame at Nozzle Tip when Matchstick ignites flammable gas */}
          <AnimatedFlame
            active={Boolean(isIgnited && visual.hasFlame)}
            position={[tipX, tipY - 0.02, 0]}
            scale={0.92}
            primaryColor={visual.flameColor || '#fbbf24'}
            innerColor="#fef08a"
          />
        </group>
      );
    }

    // 20. ГУГИРДЧӮБ (Matchstick — ignites gas / alcohol burner / flammable liquids)
    case 'matchstick':
      return isDocked ? (
        <group>
          <group position={[0, 0.08, 0]} rotation={[0, 0, 0.52]}>
            <mesh position={[0, 0, 0]} material={woodMat} castShadow>
              <boxGeometry args={[0.028, 0.36, 0.028]} />
            </mesh>
            <mesh position={[-0.0, 0.19, 0]} material={phosphorusMat}>
              <sphereGeometry args={[0.026, 12, 12]} />
            </mesh>
            <AnimatedFlame
              active={isHeating || isIgnited}
              position={[0, 0.21, 0]}
              scale={0.55}
              primaryColor="#f97316"
              innerColor="#fde047"
            />
          </group>
        </group>
      ) : (
        <group>
          <mesh position={[0, 0.02, 0]} material={darkMetalMat} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.04, 18]} />
          </mesh>
          <group position={[0.04, 0.2, 0]} rotation={[0, 0, -0.35]}>
            <mesh material={woodMat} castShadow>
              <boxGeometry args={[0.03, 0.38, 0.03]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} material={phosphorusMat}>
              <sphereGeometry args={[0.028, 12, 12]} />
            </mesh>
            <AnimatedFlame
              active={isHeating || isIgnited}
              position={[0, 0.22, 0]}
              scale={0.6}
              primaryColor="#f97316"
              innerColor="#fde047"
            />
          </group>
        </group>
      );

    // 21. ВОРОНКАИ ҶУДОКУНӢ (Separatory Funnel with two-layer support & stopcock)
    case 'separatory_funnel':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh position={[0, 0.025, 0]} material={darkMetalMat} castShadow receiveShadow>
                <boxGeometry args={[0.45, 0.05, 0.34]} />
              </mesh>
              <mesh position={[-0.18, 0.56, 0]} material={metalMat} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 1.08, 12]} />
              </mesh>
              <mesh position={[-0.08, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
                <cylinderGeometry args={[0.014, 0.014, 0.2, 10]} />
              </mesh>
              <mesh position={[0.04, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
                <torusGeometry args={[0.19, 0.014, 8, 24]} />
              </mesh>
            </>
          )}
          <group position={[0.04, 0.08, 0]}>
            <mesh geometry={sepFunnelGeo} material={glassMat} renderOrder={4} castShadow />
            {/* PTFE stopper */}
            <mesh position={[0, 1.12, 0]}>
              <cylinderGeometry args={[0.065, 0.055, 0.1, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
            {/* Stopcock valve */}
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.07, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.28, 0.036]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.11, 0.024, 0.02]} />
              <meshStandardMaterial color="#0284c7" roughness={0.3} />
            </mesh>
            {/* Lower & upper liquid layers inside bulb */}
            {hasFluidVisual && (
              <>
                <mesh position={[0, 0.56, 0]}>
                  <sphereGeometry args={[0.18, 18, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
                  <meshStandardMaterial color="#bae6fd" transparent opacity={0.55} />
                </mesh>
                <mesh position={[0, 0.66, 0]}>
                  <cylinderGeometry args={[0.2, 0.21, 0.12, 20]} />
                  <AnimatedSolutionMaterial
                    color={visual.solutionColor}
                    opacity={Math.max(0.5, visual.solutionOpacity)}
                  />
                </mesh>
              </>
            )}
            <PouringStreamEffect
              timestamp={lastAdded?.timestamp}
              color={lastAdded?.color || visual.solutionColor}
              isSolid={Boolean(lastAdded?.isSolid)}
              mouthY={1.14}
              targetY={0.62}
            />
            {/* Animated dripping droplet */}
            <mesh ref={sepDropRef} position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.018, 10, 10]} />
              <meshStandardMaterial color={visual.solutionColor} transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
      );

    // 22. ҲАММОМИ ОБӢ (Water Bath with live heater indicator & steam)
    case 'water_bath':
      return (
        <group>
          {/* Stainless housing */}
          <mesh position={[0, 0.17, 0]} material={darkMetalMat} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.45, 0.34, 28]} />
          </mesh>
          {/* Top stainless rim */}
          <mesh position={[0, 0.345, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
            <torusGeometry args={[0.39, 0.032, 12, 28]} />
          </mesh>
          {/* Warm water surface */}
          <mesh position={[0, 0.31, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.05, 26]} />
            <meshStandardMaterial
              color={isHeating || temperatureC >= 50 ? '#38bdf8' : '#0284c7'}
              transparent
              opacity={0.55}
              roughness={0.15}
            />
          </mesh>
          {/* Front control dial & indicator LED */}
          <mesh position={[0, 0.16, 0.44]} material={metalMat} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.04, 16]} />
          </mesh>
          <mesh position={[0.14, 0.16, 0.435]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial
              color={isHeating ? '#f59e0b' : '#22c55e'}
              emissive={isHeating ? '#f59e0b' : '#16a34a'}
              emissiveIntensity={isHeating ? 1.4 : 0.4}
            />
          </mesh>
          <RisingVapor
            active={isHeating || temperatureC >= 55}
            color="#e0f2fe"
            originY={0.36}
            spread={0.22}
          />
        </group>
      );
  }
}
