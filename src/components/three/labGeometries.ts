import * as THREE from 'three';

function smoothLathe(points: [number, number][], radialSegments = 48): THREE.LatheGeometry {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const sampled = curve.getPoints(Math.max(24, points.length * 6));
  // Ensure bottom & top axis/lip points stay crisp if needed
  const geo = new THREE.LatheGeometry(sampled, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function piecewiseLathe(points: [number, number][], radialSegments = 48): THREE.LatheGeometry {
  const geo = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    radialSegments,
  );
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chamfered/rounded-corner box using ExtrudeGeometry with bevels so housings, stands,
 * and bases look machined and authentic rather than sharp CG blocks.
 */
export function createBeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius = 0.03,
  bevelSize = 0.012,
): THREE.ExtrudeGeometry {
  const w = Math.max(0.02, width - bevelSize * 2);
  const d = Math.max(0.02, depth - bevelSize * 2);
  const r = Math.min(cornerRadius, w * 0.45, d * 0.45);
  const hw = w / 2;
  const hd = d / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.005, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Rotate so extrusion axis aligns along +Y and center on Y = [0..height]
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevelSize, 0);
  geo.computeVertexNormals();
  return geo;
}

export interface LabGeometryPack {
  testTubeGlass: THREE.LatheGeometry;
  erlenmeyerGlass: THREE.LatheGeometry;
  roundFlaskGlass: THREE.LatheGeometry;
  volumetricGlass: THREE.LatheGeometry;
  beakerGlass: THREE.LatheGeometry;
  alcoholBurnerGlass: THREE.LatheGeometry;
  sepFunnelGlass: THREE.LatheGeometry;
  funnelGlass: THREE.LatheGeometry;
  mortarCeramic: THREE.LatheGeometry;
  pestleCeramic: THREE.LatheGeometry;
  watchGlassDish: THREE.LatheGeometry;
  gasTubeDocked: THREE.TubeGeometry;
  gasTubeStand: THREE.TubeGeometry;
  coolingHoseIn: THREE.TubeGeometry;
  coolingHoseOut: THREE.TubeGeometry;
  reagentBottleGlass: THREE.LatheGeometry;
  standBase: THREE.ExtrudeGeometry;
  smallStandBase: THREE.ExtrudeGeometry;
  balanceChassis: THREE.ExtrudeGeometry;
  microscopeBase: THREE.ExtrudeGeometry;
}

let cachedGeometries: LabGeometryPack | null = null;

export function getLabGeometryPack(): LabGeometryPack {
  if (cachedGeometries) return cachedGeometries;

  // 1. Seamless Test Tube (hemispherical U-bottom at y=0.115..0.23 + cylindrical shaft + rolled beaded lip at y=1.05)
  const testTubePts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    testTubePts.push([Math.sin(a) * 0.115, 0.23 - Math.cos(a) * 0.115]);
  }
  testTubePts.push([0.115, 0.55], [0.115, 0.99], [0.123, 1.032], [0.132, 1.05], [0.124, 1.062], [0.112, 1.05]);
  const testTubeGlass = piecewiseLathe(testTubePts, 40);

  // 2. Erlenmeyer Flask (rounded heel, conical wall, cylindrical neck, beaded rim at y=0.98)
  const erlenmeyerGlass = smoothLathe(
    [
      [0.0, 0.002],
      [0.33, 0.004],
      [0.395, 0.032],
      [0.405, 0.09],
      [0.33, 0.28],
      [0.21, 0.54],
      [0.142, 0.72],
      [0.136, 0.88],
      [0.14, 0.95],
      [0.168, 0.982],
      [0.158, 0.992],
    ],
    48,
  );

  // 3. Single Seamless Round-Bottom Flask (bulb center y=0.34 r=0.34, flowing seamlessly into neck + 24/40 lip at y=0.96)
  const rbfPts: [number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const theta = (i / 18) * (Math.PI * 0.82); // bottom up to shoulder
    rbfPts.push([Math.sin(theta) * 0.34, 0.34 - Math.cos(theta) * 0.34]);
  }
  rbfPts.push(
    [0.142, 0.65],
    [0.108, 0.72],
    [0.105, 0.86],
    [0.106, 0.935],
    [0.126, 0.96],
    [0.116, 0.972],
    [0.102, 0.96],
  );
  const roundFlaskGlass = smoothLathe(rbfPts, 48);

  // 4. Volumetric Flask (flat base, pear bulb, slender calibration neck, rim at y=1.11)
  const volumetricGlass = smoothLathe(
    [
      [0.0, 0.002],
      [0.24, 0.004],
      [0.32, 0.07],
      [0.355, 0.22],
      [0.275, 0.4],
      [0.12, 0.51],
      [0.074, 0.58],
      [0.072, 0.88],
      [0.073, 1.07],
      [0.098, 1.11],
      [0.088, 1.122],
    ],
    44,
  );

  // 5. Borosilicate Beaker (rounded bottom heel, vertical shaft, flared lip at y=0.77)
  const beakerGlass = smoothLathe(
    [
      [0.0, 0.002],
      [0.295, 0.004],
      [0.336, 0.028],
      [0.34, 0.12],
      [0.34, 0.45],
      [0.34, 0.72],
      [0.365, 0.768],
      [0.354, 0.78],
    ],
    48,
  );

  // 6. Alcohol Burner Reservoir (wide glass base, rounded dome body, short neck)
  const alcoholBurnerGlass = smoothLathe(
    [
      [0.0, 0.002],
      [0.21, 0.005],
      [0.245, 0.035],
      [0.248, 0.14],
      [0.205, 0.235],
      [0.115, 0.278],
      [0.088, 0.29],
    ],
    40,
  );

  // 7. Separatory Funnel (slim stem, pear bulb, narrow neck, rim)
  const sepFunnelGlass = smoothLathe(
    [
      [0.018, 0.0],
      [0.024, 0.22],
      [0.052, 0.33],
      [0.175, 0.48],
      [0.245, 0.62],
      [0.215, 0.78],
      [0.082, 0.94],
      [0.074, 1.05],
      [0.096, 1.09],
    ],
    40,
  );

  // 8. Analytical Funnel (true wall thickness + rolled rim)
  const funnelGlass = piecewiseLathe(
    [
      [0.024, 0.0],
      [0.032, 0.0],
      [0.04, 0.37],
      [0.068, 0.46],
      [0.345, 0.855],
      [0.365, 0.88],
      [0.352, 0.892],
      [0.332, 0.862],
      [0.056, 0.465],
      [0.028, 0.37],
      [0.024, 0.0],
    ],
    44,
  );

  // 9. Thick-walled Porcelain Mortar
  const mortarCeramic = smoothLathe(
    [
      [0.0, 0.002],
      [0.21, 0.004],
      [0.245, 0.045],
      [0.355, 0.16],
      [0.425, 0.345],
      [0.405, 0.372],
      [0.355, 0.355],
      [0.285, 0.17],
      [0.14, 0.095],
      [0.0, 0.085],
    ],
    44,
  );

  // 10. Sculpted Porcelain Pestle
  const pestleCeramic = smoothLathe(
    [
      [0.0, 0.0],
      [0.056, 0.02],
      [0.068, 0.075],
      [0.044, 0.16],
      [0.036, 0.29],
      [0.048, 0.41],
      [0.035, 0.45],
      [0.0, 0.462],
    ],
    28,
  );

  // 11. Concave Watch Glass (double-walled glass thickness from bottom to top inner dish)
  const watchGlassPts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const r = (i / 12) * 0.38;
    const y = 0.006 + (r * r) * 0.72;
    watchGlassPts.push([r, y]);
  }
  watchGlassPts.push([0.388, 0.118]);
  for (let i = 12; i >= 0; i--) {
    const r = (i / 12) * 0.38;
    const y = 0.022 + (r * r) * 0.72;
    watchGlassPts.push([r, y]);
  }
  const watchGlassDish = piecewiseLathe(watchGlassPts, 48);

  // 12. Bent Borosilicate Gas Delivery Tubes
  const gasTubeDocked = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0),
      new THREE.Vector3(0, 0.17, 0),
      new THREE.Vector3(0.18, 0.28, 0),
      new THREE.Vector3(0.44, 0.24, 0),
      new THREE.Vector3(0.58, 0.18, 0),
    ]),
    44,
    0.022,
    16,
    false,
  );

  const gasTubeStand = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.54, 0),
      new THREE.Vector3(-0.08, 0.78, 0),
      new THREE.Vector3(0.14, 0.88, 0),
      new THREE.Vector3(0.4, 0.8, 0),
      new THREE.Vector3(0.52, 0.72, 0),
    ]),
    44,
    0.022,
    16,
    false,
  );

  // 13. Silicone Coolant Hoses for Distillation Condenser
  const coolingHoseIn = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.26, 0.52, 0.02),
      new THREE.Vector3(0.32, 0.36, 0.14),
      new THREE.Vector3(0.25, 0.12, 0.26),
      new THREE.Vector3(0.12, 0.02, 0.34),
    ]),
    28,
    0.015,
    12,
    false,
  );
  const coolingHoseOut = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.86, -0.02),
      new THREE.Vector3(-0.34, 0.64, -0.18),
      new THREE.Vector3(-0.38, 0.24, -0.26),
      new THREE.Vector3(-0.46, 0.02, -0.32),
    ]),
    28,
    0.015,
    12,
    false,
  );

  // 14. Shelf GL45 Reagent Bottle
  const reagentBottleGlass = smoothLathe(
    [
      [0.0, 0.002],
      [0.145, 0.004],
      [0.16, 0.035],
      [0.16, 0.28],
      [0.135, 0.34],
      [0.068, 0.38],
      [0.068, 0.435],
      [0.075, 0.445],
    ],
    32,
  );

  // 15. Beveled Hardware Bases
  const standBase = createBeveledBoxGeometry(0.58, 0.065, 0.4, 0.035, 0.012);
  const smallStandBase = createBeveledBoxGeometry(0.44, 0.05, 0.34, 0.03, 0.01);
  const balanceChassis = createBeveledBoxGeometry(0.68, 0.13, 0.76, 0.04, 0.014);
  const microscopeBase = createBeveledBoxGeometry(0.48, 0.075, 0.62, 0.05, 0.014);

  cachedGeometries = {
    testTubeGlass,
    erlenmeyerGlass,
    roundFlaskGlass,
    volumetricGlass,
    beakerGlass,
    alcoholBurnerGlass,
    sepFunnelGlass,
    funnelGlass,
    mortarCeramic,
    pestleCeramic,
    watchGlassDish,
    gasTubeDocked,
    gasTubeStand,
    coolingHoseIn,
    coolingHoseOut,
    reagentBottleGlass,
    standBase,
    smallStandBase,
    balanceChassis,
    microscopeBase,
  };

  return cachedGeometries;
}
