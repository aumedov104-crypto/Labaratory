import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BenchAdditionEffect, EquipmentId, ReactionVisualEffect } from '../../types/lab';
import { getLabGeometryPack } from './labGeometries';
import {
  createBalanceLcdTexture,
  createGraduationTexture,
  createThermometerScaleTexture,
  createWaterBathDisplayTexture,
  getLabMaterialPack,
} from './labMaterials';
import {
  AnimatedFlame,
  AnimatedSolutionMaterial,
  CondensationMistLayer,
  MagneticStirBar,
  PouringStreamEffect,
  PrecipitateBedLayer,
  RisingBubbles,
  RisingVapor,
  SaltCrystalsLayer,
  SolidChunksLayer,
} from './ReactionEffects';
import { SloshingLiquidColumn, SloshingLiquidSphere } from './SloshingFluid';

let sharedGradTex250: THREE.CanvasTexture | null = null;
let sharedThermTex: THREE.CanvasTexture | null = null;

function getSharedGradTex() {
  if (!sharedGradTex250) sharedGradTex250 = createGraduationTexture(250);
  return sharedGradTex250;
}

function getSharedThermTex() {
  if (!sharedThermTex) sharedThermTex = createThermometerScaleTexture();
  return sharedThermTex;
}

/**
 * Machined Bosshead & T-bar Thumbscrew sub-assembly for realistic lab stands.
 */
function BossheadClamp({
  position,
  castIron,
  stainless,
}: {
  position: [number, number, number];
  castIron: THREE.Material;
  stainless: THREE.Material;
}) {
  return (
    <group position={position}>
      <mesh material={castIron} castShadow>
        <boxGeometry args={[0.1, 0.075, 0.072]} />
      </mesh>
      <mesh position={[-0.068, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={stainless}>
        <cylinderGeometry args={[0.008, 0.008, 0.045, 10]} />
      </mesh>
      <mesh position={[-0.09, 0, 0]} material={stainless}>
        <cylinderGeometry args={[0.007, 0.007, 0.065, 10]} />
      </mesh>
      <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={stainless}>
        <cylinderGeometry args={[0.008, 0.008, 0.04, 10]} />
      </mesh>
      <mesh position={[0, 0, 0.07]} rotation={[0, 0, Math.PI / 2]} material={stainless}>
        <cylinderGeometry args={[0.007, 0.007, 0.06, 10]} />
      </mesh>
    </group>
  );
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
  const mats = useMemo(() => getLabMaterialPack(isSoftwareGl), [isSoftwareGl]);
  const geos = useMemo(() => getLabGeometryPack(), []);
  const gradTex = getSharedGradTex();
  const thermTex = getSharedThermTex();

  // Dynamic LCD texture for Analytical Balance
  const roundedMass = Math.round(totalMassG * 100) / 100;
  const lcdTex = useMemo(
    () => (equipmentId === 'electronic_balance' ? createBalanceLcdTexture(roundedMass) : null),
    [equipmentId, roundedMass],
  );
  useEffect(() => {
    return () => {
      lcdTex?.dispose();
    };
  }, [lcdTex]);

  // Dynamic PID display texture for Water Bath
  const roundedTemp = Math.round(temperatureC);
  const waterBathTex = useMemo(
    () => (equipmentId === 'water_bath' ? createWaterBathDisplayTexture(roundedTemp, isHeating) : null),
    [equipmentId, roundedTemp, isHeating],
  );
  useEffect(() => {
    return () => {
      waterBathTex?.dispose();
    };
  }, [waterBathTex]);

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
      animGroupRef.current.rotation.z = Math.sin(t * 7) * 0.025;
    } else if (animGroupRef.current) {
      animGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        animGroupRef.current.rotation.z,
        0,
        0.1,
      );
    }
    if (pestleRef.current && isMixed) {
      pestleRef.current.position.x = Math.cos(t * 5) * 0.055;
      pestleRef.current.position.z = Math.sin(t * 5) * 0.055;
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

  switch (equipmentId) {
    // 1. ПРОБИРКА (Test Tube in 3-slot Wooden/Stainless Rack or Retort Clamp)
    case 'test_tube': {
      const liqHeight = clampedFill * 0.65;
      const liqTopY = 0.23 + liqHeight;
      return (
        <group ref={animGroupRef}>
          {!isDocked && (
            <group>
              {/* Natural Birch Base Plate with 4 tiny rubber feet */}
              <mesh position={[0, 0.025, 0]} material={mats.wood} castShadow receiveShadow>
                <boxGeometry args={[0.56, 0.04, 0.22]} />
              </mesh>
              {[
                [-0.24, 0.004, -0.08],
                [0.24, 0.004, -0.08],
                [-0.24, 0.004, 0.08],
                [0.24, 0.004, 0.08],
              ].map(([fx, fy, fz], idx) => (
                <mesh key={idx} position={[fx, fy, fz]} material={mats.rubber}>
                  <cylinderGeometry args={[0.018, 0.018, 0.008, 12]} />
                </mesh>
              ))}
              {/* Twin Stainless Support Pillars */}
              <mesh position={[-0.23, 0.28, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.014, 0.014, 0.52, 12]} />
              </mesh>
              <mesh position={[0.23, 0.28, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.014, 0.014, 0.52, 12]} />
              </mesh>
              {/* Brass Cap Nuts on top of pillars */}
              <mesh position={[-0.23, 0.545, 0]} material={mats.brass}>
                <cylinderGeometry args={[0.019, 0.019, 0.02, 12]} />
              </mesh>
              <mesh position={[0.23, 0.545, 0]} material={mats.brass}>
                <cylinderGeometry args={[0.019, 0.019, 0.02, 12]} />
              </mesh>
              {/* Upper Wooden Collar Deck with Center Rubber Grommet */}
              <mesh position={[-0.16, 0.51, 0]} material={mats.wood} castShadow>
                <boxGeometry args={[0.12, 0.032, 0.2]} />
              </mesh>
              <mesh position={[0.16, 0.51, 0]} material={mats.wood} castShadow>
                <boxGeometry args={[0.12, 0.032, 0.2]} />
              </mesh>
              <mesh position={[0, 0.51, 0.085]} material={mats.wood} castShadow>
                <boxGeometry args={[0.22, 0.032, 0.03]} />
              </mesh>
              <mesh position={[0, 0.51, -0.085]} material={mats.wood} castShadow>
                <boxGeometry args={[0.22, 0.032, 0.03]} />
              </mesh>
              <mesh position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
                <torusGeometry args={[0.118, 0.014, 10, 24]} />
              </mesh>
              <mesh position={[0, 0.052, 0]} material={mats.rubber}>
                <cylinderGeometry args={[0.095, 0.095, 0.014, 18]} />
              </mesh>
            </group>
          )}

          {isDocked && dockedToType === 'retort_stand' && (
            <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
              <torusGeometry args={[0.12, 0.016, 10, 24]} />
            </mesh>
          )}

          {/* Realistic Sloshing Optical Fluid + Meniscus */}
          {hasFluidVisual && (
            <SloshingLiquidColumn
              baseY={0.23}
              height={liqHeight}
              bottomRadius={0.101}
              topRadius={0.101}
              color={visual.solutionColor}
              opacity={Math.max(0.32, visual.solutionOpacity)}
              isMixed={isMixed}
              isBoiling={visual.hasBubbles}
              bubbleIntensity={visual.bubbleIntensity || 0.5}
              lastAddedTimestamp={lastAdded?.timestamp}
              hasRoundBottom
              maxTilt={0.18}
              isSoftwareGl={isSoftwareGl}
            />
          )}

          {hasContents && visual.hasPrecipitate && (
            <group>
              <mesh position={[0, 0.21, 0]}>
                <sphereGeometry args={[0.097, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
                <meshStandardMaterial
                  color={visual.precipitateColor || '#c2410c'}
                  normalMap={mats.mineralNormalMap}
                  roughnessMap={mats.mineralRoughnessMap}
                  roughness={0.86}
                />
              </mesh>
              <PrecipitateBedLayer
                active
                color={visual.precipitateColor || '#c2410c'}
                radius={0.088}
                baseY={0.205}
                height={0.024}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.072}
            baseY={0.145}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.075}
            baseY={0.148}
            isSoftwareGl={isSoftwareGl}
          />
          {visual.hasSilverMirror && (
            <group>
              <mesh position={[0, 0.44, 0]} material={mats.silverMirror} renderOrder={3}>
                <cylinderGeometry args={[0.109, 0.109, 0.42, 24, 1, true]} />
              </mesh>
              <mesh position={[0, 0.23, 0]} material={mats.silverMirror} renderOrder={3}>
                <sphereGeometry args={[0.109, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              </mesh>
            </group>
          )}

          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={1.06}
            targetY={hasFluidVisual ? liqTopY : 0.19}
          />

          {/* Seamless Spline Borosilicate Test Tube */}
          <mesh geometry={geos.testTubeGlass} material={mats.glass} renderOrder={4} castShadow />

          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.07}
            baseY={0.22}
            height={clampedFill * 0.58}
          />
          <CondensationMistLayer
            active={hasFluidVisual && (isHeating || visual.hasVapor || temperatureC >= 55)}
            radius={0.104}
            baseY={Math.min(0.84, liqTopY + 0.05)}
            height={0.2}
          />
          <RisingVapor
            active={visual.hasVapor && Boolean(visual.emittedGas || visual.hasBubbles)}
            color={visual.gasColor || visual.vaporColor}
            originY={hasFluidVisual ? Math.min(0.95, liqTopY + 0.04) : 0.28}
            spread={0.045}
            density={0.38}
          />
          <RisingVapor
            active={visual.hasVapor}
            color={visual.gasColor || visual.vaporColor}
            originY={1.08}
            spread={0.08}
            density={0.5}
          />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 1.02, 0]}
            scale={0.75}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );
    }

    // 2. КОЛБАИ ЭРЛЕНМЕЙЕР (Erlenmeyer Flask)
    case 'erlenmeyer_flask': {
      const liqHeight = clampedFill * 0.45;
      const topRad = Math.max(0.142, 0.355 - clampedFill * 0.19);
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <SloshingLiquidColumn
              baseY={0.028}
              height={liqHeight}
              bottomRadius={0.36}
              topRadius={topRad}
              color={visual.solutionColor}
              opacity={Math.max(0.32, visual.solutionOpacity)}
              isMixed={isMixed}
              isBoiling={visual.hasBubbles}
              bubbleIntensity={visual.bubbleIntensity || 0.5}
              lastAddedTimestamp={lastAdded?.timestamp}
              maxTilt={0.13}
              isSoftwareGl={isSoftwareGl}
            />
          )}
          <PrecipitateBedLayer
            active={hasContents && visual.hasPrecipitate}
            color={visual.precipitateColor || '#c2410c'}
            radius={0.32}
            baseY={0.026}
            height={0.036}
            isSoftwareGl={isSoftwareGl}
          />
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.24}
            baseY={0.025}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.25}
            baseY={0.028}
            isSoftwareGl={isSoftwareGl}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.24, 0]} material={mats.silverMirror} renderOrder={3}>
              <cylinderGeometry args={[0.258, 0.378, 0.36, 28, 1, true]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.99}
            targetY={hasFluidVisual ? 0.03 + liqHeight : 0.05}
          />

          <mesh geometry={geos.erlenmeyerGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Frosted 24/40 neck lip collar + graduation band */}
          <mesh position={[0, 0.91, 0]} material={mats.frostedGlass} renderOrder={5}>
            <cylinderGeometry args={[0.143, 0.141, 0.075, 28, 1, true]} />
          </mesh>
          <mesh position={[0, 0.35, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.265, 0.348, 0.32, 28, 1, true, -0.75, 1.5]} />
            <meshBasicMaterial map={gradTex} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>

          <MagneticStirBar
            active={hasFluidVisual && isMixed}
            baseY={0.042}
            length={0.13}
          />
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.2}
            baseY={0.06}
            height={clampedFill * 0.38}
          />
          <CondensationMistLayer
            active={hasFluidVisual && (isHeating || visual.hasVapor || temperatureC >= 55)}
            radius={0.18}
            baseY={0.48}
            height={0.28}
          />
          <RisingVapor
            active={visual.hasVapor && Boolean(visual.emittedGas || visual.hasBubbles)}
            color={visual.gasColor || visual.vaporColor}
            originY={hasFluidVisual ? 0.06 + liqHeight : 0.14}
            spread={0.075}
            density={0.4}
          />
          <RisingVapor
            active={visual.hasVapor}
            color={visual.gasColor || visual.vaporColor}
            originY={0.98}
            spread={0.1}
            density={0.54}
          />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 0.96, 0]}
            scale={0.85}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );
    }

    // 3. КОЛБАИ ГИРДТАҲ (Seamless Round Bottom Flask + Natural Cork Stand Ring)
    case 'round_bottom_flask': {
      return (
        <group ref={animGroupRef}>
          {!isDocked && (
            <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.cork} castShadow receiveShadow>
              <torusGeometry args={[0.195, 0.044, 16, 36]} />
            </mesh>
          )}
          {hasFluidVisual && (
            <SloshingLiquidSphere
              centerY={0.34}
              radius={0.312}
              fillRatio={clampedFill}
              color={visual.solutionColor}
              opacity={Math.max(0.32, visual.solutionOpacity)}
              isMixed={isMixed}
              isBoiling={visual.hasBubbles}
              bubbleIntensity={visual.bubbleIntensity || 0.5}
              lastAddedTimestamp={lastAdded?.timestamp}
              isSoftwareGl={isSoftwareGl}
            />
          )}
          {hasContents && visual.hasPrecipitate && (
            <group>
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.205, 20, 12, 0, Math.PI * 2, Math.PI * 0.7, Math.PI * 0.3]} />
                <meshStandardMaterial
                  color={visual.precipitateColor || '#b45309'}
                  normalMap={mats.mineralNormalMap}
                  roughnessMap={mats.mineralRoughnessMap}
                  roughness={0.86}
                />
              </mesh>
              <PrecipitateBedLayer
                active
                color={visual.precipitateColor || '#b45309'}
                radius={0.165}
                baseY={0.045}
                height={0.025}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.17}
            baseY={0.04}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.18}
            baseY={0.045}
            isSoftwareGl={isSoftwareGl}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.34, 0]} material={mats.silverMirror} renderOrder={3}>
              <sphereGeometry args={[0.326, 26, 20]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.98}
            targetY={0.12 + clampedFill * 0.32}
          />

          {/* Single Seamless Spline Round-Bottom Flask */}
          <mesh geometry={geos.roundFlaskGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Frosted Ground-Glass 24/40 Joint Collar */}
          <mesh position={[0, 0.89, 0]} material={mats.frostedGlass} renderOrder={5}>
            <cylinderGeometry args={[0.109, 0.109, 0.085, 28, 1, true]} />
          </mesh>

          <MagneticStirBar
            active={hasFluidVisual && isMixed}
            baseY={0.052}
            length={0.11}
          />
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.18}
            baseY={0.1}
            height={0.38}
          />
          <CondensationMistLayer
            active={hasFluidVisual && (isHeating || visual.hasVapor || temperatureC >= 55)}
            radius={0.102}
            baseY={0.62}
            height={0.24}
          />
          <RisingVapor
            active={visual.hasVapor && Boolean(visual.emittedGas || visual.hasBubbles)}
            color={visual.gasColor || visual.vaporColor}
            originY={hasFluidVisual ? 0.44 : 0.22}
            spread={0.065}
            density={0.38}
          />
          <RisingVapor
            active={visual.hasVapor}
            color={visual.gasColor || visual.vaporColor}
            originY={0.98}
            spread={0.09}
            density={0.54}
          />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 0.95, 0]}
            scale={0.8}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );
    }

    // 4. КОЛБАИ ЧЕНАКӢ (Volumetric Flask)
    case 'volumetric_flask':
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <SloshingLiquidSphere
              centerY={0.22}
              radius={0.292}
              fillRatio={Math.max(0.45, Math.min(0.84, 0.4 + clampedFill * 0.45))}
              color={visual.solutionColor}
              opacity={Math.max(0.32, visual.solutionOpacity)}
              isMixed={isMixed}
              isBoiling={visual.hasBubbles}
              bubbleIntensity={visual.bubbleIntensity || 0.5}
              lastAddedTimestamp={lastAdded?.timestamp}
              isSoftwareGl={isSoftwareGl}
            />
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.17}
            baseY={0.03}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.18}
            baseY={0.035}
            isSoftwareGl={isSoftwareGl}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={1.12}
            targetY={0.18 + clampedFill * 0.24}
          />
          <mesh geometry={geos.volumetricGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Frosted 19/26 collar + white/blue calibration meniscus line */}
          <mesh position={[0, 1.04, 0]} material={mats.frostedGlass} renderOrder={5}>
            <cylinderGeometry args={[0.077, 0.077, 0.075, 24, 1, true]} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.076, 0.005, 8, 28]} />
            <meshBasicMaterial color="#e0f2fe" />
          </mesh>
          {/* Precision Polypropylene / Glass Penny-Head Stopper */}
          <mesh position={[0, 1.135, 0]} material={mats.ptfe} castShadow>
            <cylinderGeometry args={[0.068, 0.056, 0.085, 20]} />
          </mesh>
          <mesh position={[0, 1.195, 0]} material={mats.keckBlue} castShadow>
            <cylinderGeometry args={[0.09, 0.072, 0.036, 16]} />
          </mesh>
          <RisingBubbles active={visual.hasBubbles} color={visual.bubbleColor} radius={0.14} baseY={0.08} height={0.3} />
          <RisingVapor
            active={visual.hasVapor && Boolean(visual.emittedGas || visual.hasBubbles)}
            color={visual.gasColor || visual.vaporColor}
            originY={0.22}
            spread={0.06}
            density={0.36}
          />
          <RisingVapor active={visual.hasVapor} color={visual.gasColor || visual.vaporColor} originY={1.18} spread={0.07} />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 1.15, 0]}
            scale={0.75}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );

    // 5. СТАКАНИ ЛАБОРАТОРӢ (Borosilicate Beaker)
    case 'beaker': {
      const liqHeight = clampedFill * 0.62;
      return (
        <group ref={animGroupRef}>
          {hasFluidVisual && (
            <SloshingLiquidColumn
              baseY={0.028}
              height={liqHeight}
              bottomRadius={0.315}
              topRadius={0.315}
              color={visual.solutionColor}
              opacity={Math.max(0.32, visual.solutionOpacity)}
              isMixed={isMixed}
              isBoiling={visual.hasBubbles}
              bubbleIntensity={visual.bubbleIntensity || 0.5}
              lastAddedTimestamp={lastAdded?.timestamp}
              maxTilt={0.14}
              isSoftwareGl={isSoftwareGl}
            />
          )}
          <PrecipitateBedLayer
            active={hasContents && visual.hasPrecipitate}
            color={visual.precipitateColor || '#c2410c'}
            radius={0.295}
            baseY={0.026}
            height={0.038}
            isSoftwareGl={isSoftwareGl}
          />
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.22}
            baseY={0.03}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.23}
            baseY={0.035}
            isSoftwareGl={isSoftwareGl}
          />
          {visual.hasSilverMirror && (
            <mesh position={[0, 0.36, 0]} material={mats.silverMirror} renderOrder={3}>
              <cylinderGeometry args={[0.326, 0.326, 0.6, 28, 1, true]} />
            </mesh>
          )}
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.78}
            targetY={hasFluidVisual ? 0.03 + liqHeight : 0.05}
          />

          <mesh geometry={geos.beakerGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Ceramic-Enamel Pyrex Graduation Scale */}
          <mesh position={[0, 0.4, 0]} renderOrder={5}>
            <cylinderGeometry args={[0.343, 0.343, 0.56, 28, 1, true, -0.75, 1.5]} />
            <meshBasicMaterial map={gradTex} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>

          <MagneticStirBar
            active={hasFluidVisual && isMixed}
            baseY={0.044}
            length={0.14}
          />
          <RisingBubbles
            active={visual.hasBubbles}
            color={visual.bubbleColor}
            intensity={visual.bubbleIntensity}
            radius={0.22}
            baseY={0.05}
            height={clampedFill * 0.55}
          />
          <CondensationMistLayer
            active={hasFluidVisual && (isHeating || visual.hasVapor || temperatureC >= 55)}
            radius={0.315}
            baseY={Math.min(0.62, 0.08 + liqHeight)}
            height={0.22}
          />
          <RisingVapor
            active={visual.hasVapor}
            color={visual.gasColor || visual.vaporColor}
            originY={hasFluidVisual ? Math.max(0.25, 0.04 + liqHeight) : 0.16}
            spread={0.18}
            density={0.5}
          />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 0.76, 0]}
            scale={0.95}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );
    }

    // 6. ПИПЕТКА (Volumetric Bulb Pipette on Lab Cradle)
    case 'pipette':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} scale={[0.8, 0.8, 0.75]} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.1, 0.44, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.014, 0.014, 0.86, 14]} />
              </mesh>
              <BossheadClamp position={[-0.085, 0.82, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.02, 0.82, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
                <cylinderGeometry args={[0.01, 0.01, 0.14, 12]} />
              </mesh>
              <mesh position={[0.05, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
                <torusGeometry args={[0.036, 0.008, 8, 18]} />
              </mesh>
            </>
          )}
          {/* Tapered Delivery Tip, Shaft & Volumetric Bulb */}
          <mesh position={[0.05, 0.24, 0]} material={mats.glass} renderOrder={4}>
            <cylinderGeometry args={[0.024, 0.007, 0.22, 20]} />
          </mesh>
          <mesh position={[0.05, 0.56, 0]} material={mats.glass} renderOrder={4}>
            <cylinderGeometry args={[0.03, 0.025, 0.44, 20]} />
          </mesh>
          <mesh position={[0.05, 0.52, 0]} material={mats.glass} renderOrder={4}>
            <sphereGeometry args={[0.058, 20, 16]} />
          </mesh>
          {/* Calibration Ring + Natural Latex Bulb */}
          <mesh position={[0.05, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.032, 0.004, 8, 18]} />
            <meshBasicMaterial color="#e0f2fe" />
          </mesh>
          <mesh position={[0.05, 0.845, 0]} castShadow>
            <capsuleGeometry args={[0.046, 0.075, 10, 18]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.78} metalness={0.02} />
          </mesh>
          <mesh position={[0.05, 0.78, 0]} material={mats.rubber}>
            <cylinderGeometry args={[0.036, 0.034, 0.024, 16]} />
          </mesh>
          {hasFluidVisual && (
            <mesh position={[0.05, 0.46, 0]}>
              <cylinderGeometry args={[0.018, 0.011, 0.26, 14]} />
              <AnimatedSolutionMaterial color={visual.solutionColor} opacity={0.85} />
            </mesh>
          )}
        </group>
      );

    // 7. БЮРЕТКА (Precision Titration Burette with PTFE Stopcock & Spring Clamp)
    case 'burette': {
      const liqHeight = clampedFill * 0.72;
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.14, 0.68, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 1.32, 14]} />
              </mesh>
              <BossheadClamp position={[-0.125, 0.96, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.03, 0.96, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
                <cylinderGeometry args={[0.012, 0.012, 0.2, 12]} />
              </mesh>
              <mesh position={[0.08, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
                <torusGeometry args={[0.048, 0.01, 10, 22, Math.PI * 1.65]} />
              </mesh>
            </>
          )}
          {/* Glass Column + Beaded Top Funnel Rim */}
          <mesh position={[0.08, 0.82, 0]} material={mats.glass} renderOrder={4} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.92, 24, 1, true]} />
          </mesh>
          <mesh position={[0.08, 1.28, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.glass} renderOrder={5}>
            <torusGeometry args={[0.046, 0.008, 10, 22]} />
          </mesh>
          {/* PTFE Stopcock Housing & Ribbed Valve Handle */}
          <mesh position={[0.08, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.ptfe}>
            <cylinderGeometry args={[0.028, 0.028, 0.085, 18]} />
          </mesh>
          <mesh position={[0.08, 0.32, 0.046]} rotation={[Math.PI / 2, 0, 0]} material={mats.keckBlue}>
            <boxGeometry args={[0.115, 0.024, 0.02]} />
          </mesh>
          {/* Tapered Delivery Tip */}
          <mesh position={[0.08, 0.2, 0]} material={mats.glass} renderOrder={4}>
            <cylinderGeometry args={[0.022, 0.007, 0.16, 16]} />
          </mesh>
          {hasFluidVisual && (
            <group position={[0.08, 0, 0]}>
              <SloshingLiquidColumn
                baseY={0.38}
                height={liqHeight}
                bottomRadius={0.033}
                topRadius={0.033}
                color={visual.solutionColor}
                opacity={Math.max(0.45, visual.solutionOpacity)}
                isMixed={isMixed}
                lastAddedTimestamp={lastAdded?.timestamp}
                maxTilt={0.12}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
          )}
        </group>
      );
    }

    // 8. ВОРОНКА (Double-Walled Glass Funnel + Pleated Filter Paper)
    case 'funnel':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} scale={[0.9, 0.9, 0.9]} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.16, 0.45, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.017, 0.017, 0.86, 14]} />
              </mesh>
              <BossheadClamp position={[-0.145, 0.65, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.06, 0.65, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
                <cylinderGeometry args={[0.012, 0.012, 0.16, 10]} />
              </mesh>
              <mesh position={[0, 0.65, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless}>
                <torusGeometry args={[0.2, 0.014, 10, 28]} />
              </mesh>
            </>
          )}
          <mesh position={[0, 0.12, 0]} geometry={geos.funnelGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Cellulose Filter Paper Cone */}
          <mesh position={[0, 0.78, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.295, 0.33, 24, 1, true]} />
            <meshStandardMaterial color="#f5f5f0" side={THREE.DoubleSide} roughness={0.94} />
          </mesh>
        </group>
      );

    // 9. ШТАТИВ (Heavy Hammered Cast-Iron Retort Stand + 3-Prong Clamp + Support Ring)
    case 'retort_stand':
      return (
        <group>
          <mesh geometry={geos.standBase} material={mats.castIron} castShadow receiveShadow />
          {/* 4 Rubber Anti-Slip Feet */}
          {[
            [-0.24, 0.005, -0.15],
            [0.24, 0.005, -0.15],
            [-0.24, 0.005, 0.15],
            [0.24, 0.005, 0.15],
          ].map(([fx, fy, fz], idx) => (
            <mesh key={idx} position={[fx, fy, fz]} material={mats.rubber}>
              <cylinderGeometry args={[0.025, 0.028, 0.01, 14]} />
            </mesh>
          ))}
          {/* Machined Brass & Stainless Collar Nut + Chrome Rod */}
          <mesh position={[-0.18, 0.075, 0]} material={mats.brass}>
            <cylinderGeometry args={[0.044, 0.048, 0.032, 16]} />
          </mesh>
          <mesh position={[-0.18, 0.71, 0]} material={mats.stainless} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 1.32, 18]} />
          </mesh>
          <mesh position={[-0.18, 1.375, 0]} material={mats.stainless}>
            <sphereGeometry args={[0.025, 14, 12]} />
          </mesh>

          {/* Upper Bosshead + Support Ring */}
          <BossheadClamp position={[-0.165, 0.86, 0]} castIron={mats.castIron} stainless={mats.stainless} />
          <mesh position={[0.01, 0.86, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless} castShadow>
            <cylinderGeometry args={[0.013, 0.013, 0.24, 12]} />
          </mesh>
          <mesh position={[0.18, 0.86, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless} castShadow>
            <torusGeometry args={[0.16, 0.015, 12, 32]} />
          </mesh>

          {/* Lower Bosshead + Neoprene-Sleeved 3-Prong Clamp */}
          <BossheadClamp position={[-0.165, 0.56, 0]} castIron={mats.castIron} stainless={mats.stainless} />
          <mesh position={[-0.06, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.14, 12]} />
          </mesh>
          <mesh position={[0.05, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
            <torusGeometry args={[0.115, 0.016, 10, 26, Math.PI * 1.55]} />
          </mesh>
        </group>
      );

    // 10. СПИРТОВКА (Thick Borosilicate Alcohol Burner + Knurled Brass Collar + Snuffer Cap)
    case 'alcohol_burner':
      return (
        <group>
          {/* Sculpted Heavy Glass Reservoir */}
          <mesh geometry={geos.alcoholBurnerGlass} material={mats.glass} renderOrder={4} castShadow />
          {/* Clear Ethanol Fuel (sloshes when burner is moved) & Submerged Cotton Wick Tail */}
          <SloshingLiquidColumn
            baseY={0.025}
            height={0.15}
            bottomRadius={0.21}
            topRadius={0.188}
            color="#dbeafe"
            opacity={0.35}
            maxTilt={0.09}
            isSoftwareGl={isSoftwareGl}
          />
          <mesh position={[0, 0.15, 0]} rotation={[0.12, 0, 0.16]}>
            <cylinderGeometry args={[0.013, 0.015, 0.24, 10]} />
            <meshStandardMaterial color="#ede9de" roughness={0.95} />
          </mesh>
          {/* Knurled Brass Threaded Neck Collar */}
          <mesh position={[0, 0.302, 0]} material={mats.brass} castShadow>
            <cylinderGeometry args={[0.078, 0.098, 0.052, 24]} />
          </mesh>
          <mesh position={[0, 0.332, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.brass}>
            <torusGeometry args={[0.072, 0.008, 8, 24]} />
          </mesh>
          {/* Stainless Wick Tube */}
          <mesh position={[0, 0.365, 0]} material={mats.stainless}>
            <cylinderGeometry args={[0.025, 0.03, 0.08, 16]} />
          </mesh>
          {/* Braided Cotton Wick Tip */}
          <mesh position={[0, 0.422, 0]}>
            <cylinderGeometry args={[0.014, 0.017, 0.052, 12]} />
            <meshStandardMaterial color={isHeating ? '#27272a' : '#e5e7eb'} roughness={0.95} />
          </mesh>
          {/* Ground-glass Snuffer Cap resting neatly beside burner */}
          <group position={[0.31, 0.0, 0.1]}>
            <mesh position={[0, 0.048, 0]} material={mats.glass} renderOrder={4} castShadow>
              <cylinderGeometry args={[0.042, 0.058, 0.095, 20]} />
            </mesh>
            <mesh position={[0, 0.105, 0]} material={mats.brass}>
              <sphereGeometry args={[0.016, 12, 10]} />
            </mesh>
          </group>
          <AnimatedFlame active={isHeating} position={[0, 0.43, 0]} scale={0.95} />
        </group>
      );

    // 11. КОНДЕНСАТОР (Liebig Condenser with Frosted 24/40 Joints & Coolant Hose Barbs)
    case 'condenser':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} scale={[1.65, 1, 0.9]} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.25, 0.32, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.015, 0.015, 0.62, 14]} />
              </mesh>
              <mesh position={[0.25, 0.22, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.015, 0.015, 0.42, 14]} />
              </mesh>
              <BossheadClamp position={[-0.25, 0.46, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <BossheadClamp position={[0.25, 0.3, 0]} castIron={mats.castIron} stainless={mats.stainless} />
            </>
          )}
          {/* Angled Liebig Condenser Body */}
          <group position={[0, 0.38, 0]} rotation={[0, 0, -0.32]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.glass} renderOrder={3}>
              <cylinderGeometry args={[0.032, 0.032, 1.15, 22, 1, true]} />
            </mesh>
            {/* Frosted 24/40 end joints */}
            <mesh position={[-0.53, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.frostedGlass} renderOrder={5}>
              <cylinderGeometry args={[0.036, 0.038, 0.09, 20]} />
            </mesh>
            <mesh position={[0.53, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.frostedGlass} renderOrder={5}>
              <cylinderGeometry args={[0.038, 0.035, 0.09, 20]} />
            </mesh>
            {/* Outer Cooling Jacket */}
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.glass} renderOrder={4}>
              <cylinderGeometry args={[0.082, 0.082, 0.78, 28, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.072, 0.072, 0.76, 20]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} />
            </mesh>
            {/* Glass Water Hose Barbs */}
            <mesh position={[-0.28, 0.11, 0]} material={mats.glass} renderOrder={4}>
              <cylinderGeometry args={[0.016, 0.018, 0.12, 14]} />
            </mesh>
            <mesh position={[0.28, -0.11, 0]} material={mats.glass} renderOrder={4}>
              <cylinderGeometry args={[0.016, 0.018, 0.12, 14]} />
            </mesh>
          </group>
          <mesh ref={condDropRef} position={[0.53, 0.2, 0]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial color={visual.distillateColor || '#bae6fd'} transparent opacity={0.85} />
          </mesh>
          <group position={[0.53, 0, 0]}>
            <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.2} spread={0.07} />
          </group>
        </group>
      );

    // 12. ТЕРМОМЕТР (Porcelain-Backed Laboratory Glass Thermometer)
    case 'thermometer': {
      const tempNorm = Math.max(0.05, Math.min(1, (temperatureC + 10) / 300));
      const colHeight = tempNorm * 0.78;
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} scale={[0.75, 0.8, 0.75]} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.1, 0.52, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.011, 0.011, 1.0, 12]} />
              </mesh>
              <BossheadClamp position={[-0.09, 0.78, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.03, 0.78, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
                <cylinderGeometry args={[0.009, 0.009, 0.12, 10]} />
              </mesh>
              <mesh position={[0.04, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.rubber}>
                <torusGeometry args={[0.032, 0.007, 8, 18]} />
              </mesh>
            </>
          )}
          {/* Protective Glass Outer Sheath + Porcelain Graduated Backing Strip */}
          <mesh position={[0.04, 0.62, 0]} material={mats.glass} renderOrder={4}>
            <cylinderGeometry args={[0.028, 0.028, 0.96, 20]} />
          </mesh>
          <mesh position={[0.04, 0.62, -0.005]}>
            <planeGeometry args={[0.034, 0.86]} />
            <meshStandardMaterial map={thermTex} roughness={0.35} />
          </mesh>
          <mesh position={[0.04, 1.11, 0]} material={mats.keckBlue}>
            <cylinderGeometry args={[0.016, 0.022, 0.035, 14]} />
          </mesh>
          {/* Bulb + Crimson Capillary Alcohol Column */}
          <mesh position={[0.04, 0.13, 0]}>
            <sphereGeometry args={[0.042, 18, 16]} />
            <meshStandardMaterial color="#dc2626" roughness={0.18} />
          </mesh>
          <mesh position={[0.04, 0.16 + colHeight / 2, 0.006]}>
            <cylinderGeometry args={[0.009, 0.009, colHeight, 12]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.3} />
          </mesh>
        </group>
      );
    }

    // 13. ШИШАИ СОАТӢ (Double-Walled Optical Watch Glass)
    case 'watch_glass':
      return (
        <group ref={animGroupRef}>
          <mesh geometry={geos.watchGlassDish} material={mats.glass} renderOrder={4} castShadow />
          {hasFluidVisual && (
            <mesh position={[0, 0.045, 0]}>
              <cylinderGeometry args={[0.24, 0.15, 0.026, 28]} />
              <AnimatedSolutionMaterial
                color={visual.solutionColor}
                opacity={Math.max(0.5, visual.solutionOpacity)}
                roughness={0.14}
              />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && visual.hasSolidChunks}
            color={visual.solidColor}
            radius={0.16}
            baseY={0.03}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.17}
            baseY={0.032}
            isSoftwareGl={isSoftwareGl}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.28}
            targetY={0.05}
          />
          <RisingVapor active={visual.hasVapor} color={visual.vaporColor} originY={0.14} spread={0.14} />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 0.05, 0]}
            scale={0.9}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );

    // 14. МИЗОНИ ЭЛЕКТРОНӢ (Analytical Balance with 3-Sided Glass Draft Shield)
    case 'electronic_balance':
      return (
        <group>
          {/* Chamfered Die-Cast Housing */}
          <mesh geometry={geos.balanceChassis} material={mats.castIron} castShadow receiveShadow />
          {/* Rubber Leveling Feet */}
          {[
            [-0.28, 0.005, -0.32],
            [0.28, 0.005, -0.32],
            [-0.28, 0.005, 0.32],
            [0.28, 0.005, 0.32],
          ].map(([fx, fy, fz], idx) => (
            <mesh key={idx} position={[fx, fy, fz]} material={mats.rubber}>
              <cylinderGeometry args={[0.026, 0.028, 0.01, 14]} />
            </mesh>
          ))}
          {/* Recessed Weighing Deck & Brushed Stainless Pan */}
          <mesh position={[0, 0.132, -0.05]} material={mats.rubber}>
            <cylinderGeometry args={[0.27, 0.27, 0.008, 32]} />
          </mesh>
          <mesh position={[0, 0.156, -0.05]} material={mats.stainless} castShadow receiveShadow>
            <cylinderGeometry args={[0.245, 0.245, 0.024, 36]} />
          </mesh>

          {/* 3-Sided Analytical Glass Draft Shield + Aluminum Frame Posts */}
          {[
            [-0.31, 0.36, -0.35],
            [0.31, 0.36, -0.35],
            [-0.31, 0.36, 0.24],
            [0.31, 0.36, 0.24],
          ].map(([px, py, pz], idx) => (
            <mesh key={idx} position={[px, py, pz]} material={mats.stainless} castShadow>
              <boxGeometry args={[0.022, 0.44, 0.022]} />
            </mesh>
          ))}
          {/* Top Frame Rails */}
          <mesh position={[0, 0.58, -0.35]} material={mats.stainless}>
            <boxGeometry args={[0.64, 0.02, 0.024]} />
          </mesh>
          <mesh position={[0, 0.58, 0.24]} material={mats.stainless}>
            <boxGeometry args={[0.64, 0.02, 0.024]} />
          </mesh>
          <mesh position={[-0.31, 0.58, -0.055]} material={mats.stainless}>
            <boxGeometry args={[0.024, 0.02, 0.6]} />
          </mesh>
          <mesh position={[0.31, 0.58, -0.055]} material={mats.stainless}>
            <boxGeometry args={[0.024, 0.02, 0.6]} />
          </mesh>
          {/* Left, Right & Back Glass Panels */}
          <mesh position={[-0.31, 0.36, -0.055]} material={mats.glass} renderOrder={4}>
            <boxGeometry args={[0.008, 0.42, 0.56]} />
          </mesh>
          <mesh position={[0.31, 0.36, -0.055]} material={mats.glass} renderOrder={4}>
            <boxGeometry args={[0.008, 0.42, 0.56]} />
          </mesh>
          <mesh position={[0, 0.36, -0.35]} material={mats.glass} renderOrder={4}>
            <boxGeometry args={[0.6, 0.42, 0.008]} />
          </mesh>
          {/* Angled Control Panel Bevel + Backlit LCD */}
          <mesh position={[0, 0.058, 0.388]} rotation={[-0.42, 0, 0]} material={mats.castIron} castShadow>
            <boxGeometry args={[0.58, 0.105, 0.055]} />
          </mesh>
          {lcdTex && (
            <mesh position={[0, 0.066, 0.418]} rotation={[-0.42, 0, 0]}>
              <planeGeometry args={[0.42, 0.088]} />
              <meshBasicMaterial map={lcdTex} />
            </mesh>
          )}
          {/* Tactile Membrane Buttons (TARE / CAL / MODE) */}
          {[-0.245, 0.245].map((bx) => (
            <mesh key={bx} position={[bx, 0.064, 0.416]} rotation={[-0.42, 0, 0]} material={mats.keckBlue}>
              <boxGeometry args={[0.042, 0.032, 0.008]} />
            </mesh>
          ))}
          {hasContents && (
            <mesh position={[0, 0.188, -0.05]}>
              <coneGeometry args={[0.105, 0.055, 20]} />
              <meshStandardMaterial color={visual.solidColor || visual.solutionColor} roughness={0.85} />
            </mesh>
          )}
        </group>
      );

    // 15. ҲАВАНГ ВА КӮБАНДА (Glazed Porcelain Mortar & Sculpted Pestle)
    case 'mortar_pestle':
      return (
        <group>
          <mesh geometry={geos.mortarCeramic} material={mats.porcelain} castShadow receiveShadow />
          {hasFluidVisual && (
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.23, 0.16, 0.05, 24]} />
              <AnimatedSolutionMaterial color={visual.solutionColor} opacity={0.85} roughness={0.78} />
            </mesh>
          )}
          <SolidChunksLayer
            active={hasContents && (visual.hasSolidChunks || !hasFluidVisual)}
            color={visual.solidColor || visual.solutionColor}
            radius={0.14}
            baseY={0.1}
            isSoftwareGl={isSoftwareGl}
          />
          <SaltCrystalsLayer
            active={hasContents && visual.hasSaltCrystals}
            color={visual.saltColor}
            radius={0.15}
            baseY={0.11}
            isSoftwareGl={isSoftwareGl}
          />
          <PouringStreamEffect
            timestamp={lastAdded?.timestamp}
            color={lastAdded?.color || visual.solutionColor}
            isSolid={Boolean(lastAdded?.isSolid)}
            mouthY={0.42}
            targetY={0.14}
          />
          <group ref={pestleRef}>
            <mesh
              position={[0.03, 0.14, 0]}
              rotation={[0.14, 0, -0.44]}
              geometry={geos.pestleCeramic}
              material={mats.porcelain}
              castShadow
            />
          </group>
          <RisingVapor active={visual.hasVapor} color={visual.gasColor || visual.vaporColor} originY={0.14} spread={0.12} />
          <AnimatedFlame
            active={visual.hasFlame}
            position={[0, 0.16, 0]}
            scale={0.82}
            primaryColor={visual.flameColor}
            innerColor={visual.flameInnerColor}
          />
        </group>
      );

    // 16. МИКРОСКОП (Optical Laboratory Microscope with Coaxial Focus & Color-Ringed Objectives)
    case 'microscope':
      return (
        <group>
          <mesh geometry={geos.microscopeBase} material={mats.castIron} castShadow receiveShadow />
          {/* Abbe Condenser & Warm Illuminator Field Lens */}
          <mesh position={[0, 0.088, 0.07]} material={mats.stainless}>
            <cylinderGeometry args={[0.072, 0.082, 0.032, 22]} />
          </mesh>
          <mesh position={[0, 0.106, 0.07]}>
            <cylinderGeometry args={[0.052, 0.052, 0.008, 20]} />
            <meshStandardMaterial color="#fffbeb" emissive="#fef3c7" emissiveIntensity={0.85} />
          </mesh>
          {/* Sweeping Porcelain Enamel C-Arm */}
          <mesh position={[0, 0.34, -0.19]} rotation={[-0.12, 0, 0]} material={mats.porcelain} castShadow>
            <boxGeometry args={[0.11, 0.56, 0.13]} />
          </mesh>
          <mesh position={[0, 0.65, -0.14]} rotation={[0.25, 0, 0]} material={mats.porcelain} castShadow>
            <boxGeometry args={[0.11, 0.24, 0.12]} />
          </mesh>
          <mesh position={[0, 0.76, -0.02]} material={mats.porcelain} castShadow>
            <boxGeometry args={[0.115, 0.095, 0.28]} />
          </mesh>
          {/* Coaxial Brass & Knurled Black Coarse / Fine Focus Drums */}
          {[-0.075, 0.075].map((fx) => (
            <group key={fx} position={[fx, 0.26, -0.17]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={mats.rubber}>
                <cylinderGeometry args={[0.048, 0.048, 0.028, 22]} />
              </mesh>
              <mesh position={[Math.sign(fx) * 0.022, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.brass}>
                <cylinderGeometry args={[0.026, 0.026, 0.022, 18]} />
              </mesh>
            </group>
          ))}
          {/* Mechanical XY Stage + Stainless Specimen Clips + Glass Slide */}
          <mesh position={[0, 0.34, 0.07]} material={mats.castIron} castShadow>
            <boxGeometry args={[0.32, 0.028, 0.3]} />
          </mesh>
          <mesh position={[0, 0.358, 0.07]} material={mats.glass}>
            <boxGeometry args={[0.18, 0.008, 0.07]} />
          </mesh>
          {[-0.06, 0.06].map((cx) => (
            <mesh key={cx} position={[cx, 0.365, 0.045]} material={mats.stainless}>
              <boxGeometry args={[0.015, 0.006, 0.055]} />
            </mesh>
          ))}
          {/* Revolving Nosepiece & 3 Color-Banded Objectives */}
          <mesh position={[0, 0.65, 0.07]} material={mats.castIron}>
            <cylinderGeometry args={[0.072, 0.084, 0.042, 24]} />
          </mesh>
          {[
            { pos: [0, 0.56, 0.07] as [number, number, number], rot: [0, 0, 0] as [number, number, number], band: '#2563eb', len: 0.14 },
            { pos: [0.05, 0.575, 0.03] as [number, number, number], rot: [0.22, 0, -0.26] as [number, number, number], band: '#eab308', len: 0.115 },
            { pos: [-0.05, 0.585, 0.03] as [number, number, number], rot: [0.22, 0, 0.26] as [number, number, number], band: '#dc2626', len: 0.095 },
          ].map((obj, idx) => (
            <group key={idx} position={obj.pos} rotation={obj.rot}>
              <mesh material={mats.stainless}>
                <cylinderGeometry args={[0.021, 0.016, obj.len, 16]} />
              </mesh>
              <mesh position={[0, -obj.len * 0.25, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.016, 16]} />
                <meshStandardMaterial color={obj.band} roughness={0.3} />
              </mesh>
            </group>
          ))}
          {/* Inclined Head Tube + Eyepiece + Soft Rubber Eyecup */}
          <mesh position={[0, 0.89, 0.09]} rotation={[0.42, 0, 0]} material={mats.castIron} castShadow>
            <cylinderGeometry args={[0.036, 0.044, 0.26, 22]} />
          </mesh>
          <mesh position={[0, 1.0, 0.14]} rotation={[0.42, 0, 0]} material={mats.rubber}>
            <cylinderGeometry args={[0.041, 0.038, 0.035, 20]} />
          </mesh>
        </group>
      );

    // 17. ДАСТГОҲИ ДИСТИЛЯТСИЯ (Full Glassware & Cast-Iron Distillation Rig with Keck Clips & Coolant Hoses)
    case 'distillation_apparatus': {
      const thermHeight = Math.max(0.04, Math.min(0.22, ((temperatureC - 10) / 200) * 0.22));
      return (
        <group>
          {/* Left Hammered Cast-Iron Stand + Rod + Bosshead Clamp */}
          <mesh position={[-0.65, 0, 0]} geometry={geos.standBase} scale={[0.92, 0.92, 1.05]} material={mats.castIron} castShadow receiveShadow />
          <mesh position={[-0.84, 0.62, 0]} material={mats.stainless} castShadow>
            <cylinderGeometry args={[0.019, 0.019, 1.18, 16]} />
          </mesh>
          <BossheadClamp position={[-0.825, 0.72, 0]} castIron={mats.castIron} stainless={mats.stainless} />
          <mesh position={[-0.73, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
            <cylinderGeometry args={[0.013, 0.013, 0.2, 12]} />
          </mesh>
          {/* Support Ring + Ceramic Wire Gauze under Flask */}
          <mesh position={[-0.62, 0.305, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless}>
            <torusGeometry args={[0.165, 0.012, 10, 26]} />
          </mesh>
          <mesh position={[-0.62, 0.308, 0]} material={mats.porcelain}>
            <cylinderGeometry args={[0.15, 0.15, 0.01, 20]} />
          </mesh>

          {/* Heating Burner underneath Left Round-Bottom Flask */}
          <mesh position={[-0.62, 0, 0]} scale={[0.68, 0.62, 0.68]} geometry={geos.alcoholBurnerGlass} material={mats.glass} renderOrder={4} />
          <mesh position={[-0.62, 0.185, 0]} material={mats.brass}>
            <cylinderGeometry args={[0.045, 0.058, 0.036, 18]} />
          </mesh>
          <AnimatedFlame active={isHeating} position={[-0.62, 0.21, 0]} scale={0.72} />

          {/* Seamless Distillation Round Flask */}
          <mesh position={[-0.62, 0.31, 0]} scale={[0.72, 0.68, 0.72]} geometry={geos.roundFlaskGlass} material={mats.glass} renderOrder={4} castShadow />
          {hasFluidVisual && (
            <group position={[-0.62, 0, 0]}>
              <SloshingLiquidSphere
                centerY={0.51}
                radius={0.212}
                fillRatio={Math.max(0.4, Math.min(0.8, 0.35 + clampedFill * 0.45))}
                color={visual.solutionColor}
                opacity={Math.max(0.32, visual.solutionOpacity)}
                isMixed={isMixed}
                isBoiling={visual.hasBubbles || distillingActive}
                bubbleIntensity={visual.bubbleIntensity || 0.7}
                lastAddedTimestamp={lastAdded?.timestamp}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
          )}
          <group position={[-0.62, 0, 0]}>
            <SolidChunksLayer
              active={hasContents && visual.hasSolidChunks}
              color={visual.solidColor}
              radius={0.12}
              baseY={0.34}
              isSoftwareGl={isSoftwareGl}
            />
            <SaltCrystalsLayer
              active={hasContents && visual.hasSaltCrystals}
              color={visual.saltColor}
              radius={0.13}
              baseY={0.345}
              isSoftwareGl={isSoftwareGl}
            />
            <PouringStreamEffect
              timestamp={lastAdded?.timestamp}
              color={lastAdded?.color || visual.solutionColor}
              isSolid={Boolean(lastAdded?.isSolid)}
              mouthY={1.06}
              targetY={0.44}
            />
          </group>

          {/* Frosted Ground-Glass Still Head + Blue Keck Clip + Thermometer */}
          <mesh position={[-0.62, 0.9, 0]} material={mats.frostedGlass} renderOrder={5}>
            <cylinderGeometry args={[0.058, 0.058, 0.16, 20]} />
          </mesh>
          <mesh position={[-0.62, 0.88, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.keckBlue}>
            <torusGeometry args={[0.064, 0.011, 8, 18, Math.PI * 1.5]} />
          </mesh>
          <mesh position={[-0.62, 1.04, 0]} material={mats.rubber}>
            <cylinderGeometry args={[0.058, 0.05, 0.065, 16]} />
          </mesh>
          <mesh position={[-0.62, 1.16, 0]} material={mats.glass} renderOrder={4}>
            <cylinderGeometry args={[0.016, 0.016, 0.26, 12]} />
          </mesh>
          <mesh position={[-0.62, 1.04 + thermHeight / 2, 0]}>
            <cylinderGeometry args={[0.008, 0.008, thermHeight, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.35} />
          </mesh>

          {/* Angled Liebig Condenser with Frosted Ends, Blue Keck Clips & Translucent Silicone Hoses */}
          <group position={[0.0, 0.72, 0]} rotation={[0, 0, -0.35]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.glass} renderOrder={3}>
              <cylinderGeometry args={[0.028, 0.028, 1.24, 18, 1, true]} />
            </mesh>
            <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.frostedGlass} renderOrder={5}>
              <cylinderGeometry args={[0.034, 0.036, 0.09, 18]} />
            </mesh>
            <mesh position={[0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.frostedGlass} renderOrder={5}>
              <cylinderGeometry args={[0.036, 0.034, 0.09, 18]} />
            </mesh>
            <mesh position={[-0.54, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.keckBlue}>
              <torusGeometry args={[0.042, 0.009, 8, 18, Math.PI * 1.4]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.glass} renderOrder={4}>
              <cylinderGeometry args={[0.068, 0.068, 0.78, 24, 1, true]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.058, 0.058, 0.76, 18]} />
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.22} depthWrite={false} />
            </mesh>
            {distillingActive && (
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.02, 0.02, 1.1, 14]} />
                <meshStandardMaterial color="#e0f2fe" transparent opacity={0.55} />
              </mesh>
            )}
          </group>

          {/* Silicone Cooling Water Supply & Drain Hoses */}
          <mesh geometry={geos.coolingHoseIn}>
            <meshStandardMaterial color="#93c5fd" transparent opacity={0.55} roughness={0.4} />
          </mesh>
          <mesh geometry={geos.coolingHoseOut}>
            <meshStandardMaterial color="#93c5fd" transparent opacity={0.55} roughness={0.4} />
          </mesh>

          {/* Dripping Distillate Droplet */}
          <mesh ref={distillDropRef} position={[0.62, 0.50, 0]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial color={visual.distillateColor || '#e0f2fe'} transparent opacity={0.9} />
          </mesh>

          {/* Right Cast-Iron Stand + Receiving Erlenmeyer Flask */}
          <mesh position={[0.68, 0, 0]} geometry={geos.smallStandBase} material={mats.castIron} castShadow receiveShadow />
          <mesh position={[0.66, 0.05, 0]} scale={0.68} geometry={geos.erlenmeyerGlass} material={mats.glass} renderOrder={4} castShadow />
          {(visual.distillateCollected || distillingActive) && (
            <group position={[0.66, 0, 0]}>
              <SloshingLiquidColumn
                baseY={0.065}
                height={visual.distillateCollected ? 0.18 : 0.08}
                bottomRadius={0.215}
                topRadius={0.135}
                color={visual.distillateColor || '#e0f2fe'}
                opacity={0.42}
                maxTilt={0.1}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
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
          <mesh geometry={geos.standBase} scale={[0.92, 0.92, 0.95]} material={mats.castIron} castShadow receiveShadow />
          <mesh position={[-0.18, 0.62, 0]} material={mats.stainless} castShadow>
            <cylinderGeometry args={[0.019, 0.019, 1.18, 16]} />
          </mesh>
          <BossheadClamp position={[-0.165, 0.76, 0]} castIron={mats.castIron} stainless={mats.stainless} />
          <mesh position={[-0.08, 0.76, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
            <cylinderGeometry args={[0.012, 0.012, 0.16, 10]} />
          </mesh>
          <mesh position={[0.02, 0.76, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless}>
            <torusGeometry args={[0.17, 0.014, 10, 28]} />
          </mesh>
          {/* Double-Walled Funnel + Pleated Filter Paper */}
          <mesh position={[0.02, 0.28, 0]} scale={0.78} geometry={geos.funnelGlass} material={mats.glass} renderOrder={4} castShadow />
          <mesh position={[0.02, 0.82, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.23, 0.26, 24, 1, true]} />
            <meshStandardMaterial color="#f5f5f0" side={THREE.DoubleSide} roughness={0.92} />
          </mesh>
          <mesh ref={dropRef} position={[0.02, 0.45, 0]}>
            <sphereGeometry args={[0.02, 12, 12]} />
            <meshStandardMaterial color={visual.solutionColor} transparent opacity={0.85} />
          </mesh>
          {/* Receiving Borosilicate Beaker */}
          <mesh position={[0.02, 0.06, 0]} scale={[0.58, 0.54, 0.58]} geometry={geos.beakerGlass} material={mats.glass} renderOrder={4} castShadow />
          {hasFluidVisual && (
            <group position={[0.02, 0, 0]}>
              <SloshingLiquidColumn
                baseY={0.075}
                height={0.17}
                bottomRadius={0.178}
                topRadius={0.178}
                color={visual.solutionColor}
                opacity={Math.max(0.32, visual.solutionOpacity)}
                isMixed={isMixed}
                lastAddedTimestamp={lastAdded?.timestamp}
                maxTilt={0.12}
                isSoftwareGl={isSoftwareGl}
              />
            </group>
          )}
          <group position={[0.02, 0, 0]}>
            <SolidChunksLayer
              active={hasContents && visual.hasSolidChunks}
              color={visual.solidColor}
              radius={0.1}
              baseY={0.75}
              isSoftwareGl={isSoftwareGl}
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

    // 19. НАЙЧАИ ГАЗГУЗАР (Bent Borosilicate Gas Delivery Tube + Neoprene Rubber Stopper)
    case 'gas_delivery_tube': {
      const gasActive = Boolean(visual.emittedGas) || visual.hasVapor;
      const tipX = isDocked ? 0.58 : 0.52;
      const tipY = isDocked ? 0.18 : 0.72;
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.14, 0.4, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.015, 0.015, 0.76, 14]} />
              </mesh>
              <BossheadClamp position={[-0.125, 0.54, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.08, 0.54, 0]} material={mats.rubber}>
                <cylinderGeometry args={[0.068, 0.055, 0.1, 20]} />
              </mesh>
              <mesh geometry={geos.gasTubeStand} material={mats.glass} renderOrder={4} castShadow />
            </>
          )}
          {isDocked && (
            <>
              <mesh position={[0, -0.02, 0]} material={mats.rubber} castShadow>
                <cylinderGeometry args={[0.096, 0.074, 0.13, 22]} />
              </mesh>
              <mesh geometry={geos.gasTubeDocked} material={mats.glass} renderOrder={4} castShadow />
            </>
          )}
          {/* Beaded Nozzle Rim */}
          <mesh position={[tipX, tipY, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.glass} renderOrder={5}>
            <torusGeometry args={[0.023, 0.007, 10, 18]} />
          </mesh>
          <group position={[tipX, 0, 0]}>
            <RisingVapor
              active={gasActive}
              color={visual.gasColor || visual.vaporColor || '#f8fafc'}
              originY={tipY}
              spread={0.075}
            />
          </group>
          <AnimatedFlame
            active={Boolean(isIgnited && visual.hasFlame)}
            position={[tipX, tipY - 0.02, 0]}
            scale={0.92}
            primaryColor={visual.flameColor || '#fbbf24'}
            innerColor={visual.flameInnerColor || '#fef08a'}
          />
        </group>
      );
    }

    // 20. ГУГИРДЧӮБ (Birch Wood Splint & Phosphorus Matchstick + Brass Clip Stand)
    case 'matchstick':
      return isDocked ? (
        <group>
          <group position={[0, 0.08, 0]} rotation={[0, 0, 0.52]}>
            <mesh position={[0, 0, 0]} material={mats.wood} castShadow>
              <boxGeometry args={[0.026, 0.36, 0.026]} />
            </mesh>
            <mesh position={[0, 0.19, 0]} material={mats.phosphorus}>
              <capsuleGeometry args={[0.021, 0.016, 8, 12]} />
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
          <mesh position={[0, 0.018, 0]} material={mats.brass} castShadow receiveShadow>
            <cylinderGeometry args={[0.13, 0.15, 0.036, 24]} />
          </mesh>
          <mesh position={[0, 0.055, 0]} material={mats.stainless}>
            <cylinderGeometry args={[0.024, 0.03, 0.045, 14]} />
          </mesh>
          <group position={[0.04, 0.2, 0]} rotation={[0, 0, -0.35]}>
            <mesh material={mats.wood} castShadow>
              <boxGeometry args={[0.028, 0.38, 0.028]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} material={mats.phosphorus}>
              <capsuleGeometry args={[0.023, 0.018, 8, 12]} />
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

    // 21. ВОРОНКАИ ҶУДОКУНӢ (Separatory Funnel with Two-Phase Liquid & PTFE Stopcock)
    case 'separatory_funnel':
      return (
        <group>
          {!isDocked && (
            <>
              <mesh geometry={geos.smallStandBase} material={mats.castIron} castShadow receiveShadow />
              <mesh position={[-0.18, 0.56, 0]} material={mats.stainless} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 1.08, 14]} />
              </mesh>
              <BossheadClamp position={[-0.165, 0.72, 0]} castIron={mats.castIron} stainless={mats.stainless} />
              <mesh position={[-0.08, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.stainless}>
                <cylinderGeometry args={[0.012, 0.012, 0.18, 12]} />
              </mesh>
              <mesh position={[0.04, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless}>
                <torusGeometry args={[0.19, 0.014, 10, 28]} />
              </mesh>
            </>
          )}
          <group position={[0.04, 0.08, 0]}>
            <mesh geometry={geos.sepFunnelGlass} material={mats.glass} renderOrder={4} castShadow />
            <mesh position={[0, 1.03, 0]} material={mats.frostedGlass} renderOrder={5}>
              <cylinderGeometry args={[0.078, 0.078, 0.08, 22, 1, true]} />
            </mesh>
            <mesh position={[0, 1.12, 0]} material={mats.ptfe} castShadow>
              <cylinderGeometry args={[0.064, 0.054, 0.1, 18]} />
            </mesh>
            {/* PTFE Stopcock Valve */}
            <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.ptfe}>
              <cylinderGeometry args={[0.028, 0.028, 0.08, 16]} />
            </mesh>
            <mesh position={[0, 0.28, 0.042]} rotation={[Math.PI / 2, 0, 0]} material={mats.keckBlue}>
              <boxGeometry args={[0.11, 0.024, 0.02]} />
            </mesh>
            {hasFluidVisual && (
              <>
                <mesh position={[0, 0.56, 0]}>
                  <sphereGeometry args={[0.18, 22, 16, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
                  <meshPhysicalMaterial
                    color="#bae6fd"
                    transparent
                    opacity={0.45}
                    roughness={0.04}
                    clearcoat={1}
                    ior={1.333}
                  />
                </mesh>
                <SloshingLiquidColumn
                  baseY={0.6}
                  height={0.12}
                  bottomRadius={0.205}
                  topRadius={0.195}
                  color={visual.solutionColor}
                  opacity={Math.max(0.45, visual.solutionOpacity)}
                  isMixed={isMixed}
                  lastAddedTimestamp={lastAdded?.timestamp}
                  maxTilt={0.1}
                  isSoftwareGl={isSoftwareGl}
                />
              </>
            )}
            <PouringStreamEffect
              timestamp={lastAdded?.timestamp}
              color={lastAdded?.color || visual.solutionColor}
              isSolid={Boolean(lastAdded?.isSolid)}
              mouthY={1.14}
              targetY={0.62}
            />
            <mesh ref={sepDropRef} position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.018, 12, 12]} />
              <meshStandardMaterial color={visual.solutionColor} transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
      );

    // 22. ҲАММОМИ ОБӢ (Brushed Stainless Laboratory Water Bath + PID Display)
    case 'water_bath':
      return (
        <group>
          {/* Brushed Stainless Cylindrical Body + Thermal Rim */}
          <mesh position={[0, 0.165, 0]} material={mats.stainless} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.44, 0.33, 36]} />
          </mesh>
          <mesh position={[0, 0.01, 0]} material={mats.rubber}>
            <cylinderGeometry args={[0.445, 0.445, 0.02, 32]} />
          </mesh>
          <mesh position={[0, 0.338, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.castIron}>
            <torusGeometry args={[0.395, 0.028, 14, 36]} />
          </mesh>
          {/* Concentric Stainless Cover Ring */}
          <mesh position={[0, 0.335, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.stainless}>
            <torusGeometry args={[0.26, 0.012, 10, 32]} />
          </mesh>
          {/* Heated Water Reservoir */}
          <mesh position={[0, 0.31, 0]}>
            <cylinderGeometry args={[0.365, 0.365, 0.045, 32]} />
            <meshPhysicalMaterial
              color={isHeating || temperatureC >= 50 ? '#38bdf8' : '#0284c7'}
              transparent
              opacity={0.58}
              roughness={0.08}
              transmission={isSoftwareGl ? 0 : 0.45}
            />
          </mesh>
          {/* Sloped Front PID Controller Console */}
          <mesh position={[0, 0.15, 0.42]} rotation={[-0.25, 0, 0]} material={mats.castIron} castShadow>
            <boxGeometry args={[0.34, 0.16, 0.08]} />
          </mesh>
          {waterBathTex && (
            <mesh position={[-0.04, 0.16, 0.46]} rotation={[-0.25, 0, 0]}>
              <planeGeometry args={[0.17, 0.075]} />
              <meshBasicMaterial map={waterBathTex} />
            </mesh>
          )}
          {/* Thermostat Dial + Status Indicator LED */}
          <mesh position={[0.1, 0.155, 0.46]} rotation={[Math.PI / 2 - 0.25, 0, 0]} material={mats.stainless}>
            <cylinderGeometry args={[0.028, 0.032, 0.03, 18]} />
          </mesh>
          <mesh position={[0.1, 0.205, 0.448]}>
            <sphereGeometry args={[0.014, 12, 12]} />
            <meshStandardMaterial
              color={isHeating ? '#f59e0b' : '#22c55e'}
              emissive={isHeating ? '#f59e0b' : '#16a34a'}
              emissiveIntensity={isHeating ? 1.5 : 0.4}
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
