import * as THREE from 'three';

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Generates paired albedo, roughness, and tangent-space normal maps from a height callback.
 */
function buildSurfacePbrMaps(
  size: number,
  repeatX: number,
  repeatY: number,
  sampler: (u: number, v: number, px: number, py: number) => {
    r: number;
    g: number;
    b: number;
    rough: number;
    height: number;
  },
  normalStrength = 1.6,
) {
  const colorData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const heightField = new Float32Array(size * size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const idx = py * size + px;
      const s = sampler(u, v, px, py);
      const off = idx * 4;
      colorData[off] = Math.max(0, Math.min(255, Math.round(s.r)));
      colorData[off + 1] = Math.max(0, Math.min(255, Math.round(s.g)));
      colorData[off + 2] = Math.max(0, Math.min(255, Math.round(s.b)));
      colorData[off + 3] = 255;

      const rv = Math.max(12, Math.min(250, Math.round(s.rough * 255)));
      roughData[off] = rv;
      roughData[off + 1] = rv;
      roughData[off + 2] = rv;
      roughData[off + 3] = 255;

      heightField[idx] = s.height;
    }
  }

  const normalData = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const ym = (py - 1 + size) % size;
    const yp = (py + 1) % size;
    for (let px = 0; px < size; px++) {
      const xm = (px - 1 + size) % size;
      const xp = (px + 1) % size;
      const dx = (heightField[py * size + xp] - heightField[py * size + xm]) * normalStrength;
      const dy = (heightField[yp * size + px] - heightField[ym * size + px]) * normalStrength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const off = (py * size + px) * 4;
      normalData[off] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      normalData[off + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      normalData[off + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      normalData[off + 3] = 255;
    }
  }

  const setupTex = (tex: THREE.DataTexture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setupTex(new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat), true);
  const roughnessMap = setupTex(new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat), false);
  const normalMap = setupTex(new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat), false);

  return { map, roughnessMap, normalMap };
}

export interface LabMaterialPack {
  glass: THREE.MeshPhysicalMaterial;
  frostedGlass: THREE.MeshPhysicalMaterial;
  amberGlass: THREE.MeshPhysicalMaterial;
  stainless: THREE.MeshPhysicalMaterial;
  castIron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  cork: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  ptfe: THREE.MeshStandardMaterial;
  keckBlue: THREE.MeshStandardMaterial;
  silverMirror: THREE.MeshStandardMaterial;
  phosphorus: THREE.MeshStandardMaterial;
  benchResin: THREE.MeshStandardMaterial;
  backsplashTile: THREE.MeshStandardMaterial;
  labFloorTile: THREE.MeshStandardMaterial;
  mineralNormalMap: THREE.DataTexture;
  mineralRoughnessMap: THREE.DataTexture;
}

const packCache = new Map<boolean, LabMaterialPack>();

export function getLabMaterialPack(isSoftwareGl: boolean): LabMaterialPack {
  const existing = packCache.get(isSoftwareGl);
  if (existing) return existing;

  // 1. Open Bright Light-Quartz Phenolic Laboratory Benchtop (clean satin alabaster/slate)
  const resinMaps = buildSurfacePbrMaps(
    256,
    4,
    2.5,
    (u, v, px, py) => {
      const fine = hash2d(px, py, 1.3);
      const grain = Math.sin(u * Math.PI * 14) * Math.cos(v * Math.PI * 10) * 0.03;
      const speck = fine > 0.93 ? -10 : fine < 0.07 ? 6 : (fine - 0.5) * 5;
      const base = 224 + grain * 12 + speck;
      // Subtle architectural module hairline
      const onLine = px % 128 < 2 || py % 128 < 2;
      return {
        r: onLine ? base - 14 : base,
        g: onLine ? base - 10 : base + 4,
        b: onLine ? base - 6 : base + 8,
        rough: onLine ? 0.54 : 0.34 + fine * 0.08,
        height: (onLine ? -0.14 : fine * 0.12) + grain,
      };
    },
    1.0,
  );

  // 2. Architectural Satin Ceramic Wall Tiles (neutral bright alabaster behind glassware)
  const tileMaps = buildSurfacePbrMaps(
    256,
    6,
    1.5,
    (_u, _v, px, py) => {
      const gx = px % 64;
      const gy = py % 64;
      const isMortar = gx < 3 || gy < 3;
      const edgeBevel = !isMortar && (gx < 6 || gx > 61 || gy < 6 || gy > 61);
      const tileId = Math.floor(px / 64) * 7 + Math.floor(py / 64) * 13;
      const tileTint = (hash2d(tileId, tileId * 0.3, 4.1) - 0.5) * 8;
      const micro = (hash2d(px, py, 2.7) - 0.5) * 3;
      if (isMortar) {
        return { r: 158, g: 168, b: 181, rough: 0.88, height: 0.0 };
      }
      const shade = 221 + tileTint + micro - (edgeBevel ? 6 : 0);
      return {
        r: shade,
        g: shade + 3,
        b: shade + 7,
        rough: edgeBevel ? 0.28 : 0.18 + hash2d(px, py, 5.2) * 0.05,
        height: edgeBevel ? 0.68 : 0.96 + micro * 0.01,
      };
    },
    2.4,
  );

  // 3. Bright Daylight Laboratory Floor Tiles
  const floorMaps = buildSurfacePbrMaps(
    256,
    12,
    12,
    (_u, _v, px, py) => {
      const isJoint = px % 128 < 3 || py % 128 < 3;
      const n = hash2d(px, py, 9.1);
      if (isJoint) return { r: 168, g: 178, b: 192, rough: 0.8, height: 0.1 };
      const c = 204 + (n - 0.5) * 9;
      return { r: c, g: c + 4, b: c + 8, rough: 0.44 + n * 0.1, height: 0.8 + n * 0.1 };
    },
    1.2,
  );

  // 4. Brushed Stainless Steel
  const steelMaps = buildSurfacePbrMaps(
    256,
    2,
    2,
    (_u, _v, px, py) => {
      const streak = hash2d(Math.floor(px / 18), py, 3.4);
      const micro = hash2d(px, py, 6.2);
      const val = 178 + (streak - 0.5) * 24 + (micro - 0.5) * 8;
      return {
        r: val,
        g: val + 3,
        b: val + 7,
        rough: 0.22 + streak * 0.14,
        height: 0.5 + streak * 0.35,
      };
    },
    1.1,
  );

  // 5. Hammered Powder-Coated Cast Iron (Retort stand, analytical balance base)
  const ironMaps = buildSurfacePbrMaps(
    256,
    3,
    3,
    (u, v, px, py) => {
      const cell =
        Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 36) * 0.5 +
        Math.sin((u + v) * Math.PI * 24) * 0.3;
      const n = hash2d(px, py, 8.8);
      const base = 36 + cell * 8 + (n - 0.5) * 6;
      return {
        r: base,
        g: base + 4,
        b: base + 10,
        rough: 0.54 + cell * 0.12,
        height: 0.5 + cell * 0.42,
      };
    },
    1.8,
  );

  // 6. Natural Porous Cork
  const corkMaps = buildSurfacePbrMaps(
    256,
    2,
    2,
    (_u, _v, px, py) => {
      const p1 = hash2d(Math.floor(px / 3), Math.floor(py / 2), 11.4);
      const p2 = hash2d(px, py, 14.2);
      const pore = p1 < 0.16;
      return {
        r: pore ? 105 : 168 + (p2 - 0.5) * 26,
        g: pore ? 72 : 122 + (p2 - 0.5) * 20,
        b: pore ? 44 : 78 + (p2 - 0.5) * 14,
        rough: pore ? 0.96 : 0.84 + p2 * 0.1,
        height: pore ? 0.15 : 0.78 + p2 * 0.18,
      };
    },
    2.2,
  );

  // 7. Natural Birch Wood Grain (test-tube rack, matchstick)
  const woodMaps = buildSurfacePbrMaps(
    256,
    1,
    1,
    (u, v, px, py) => {
      const wave = Math.sin(u * Math.PI * 22 + Math.sin(v * Math.PI * 4) * 2.2);
      const fiber = hash2d(px, Math.floor(py / 4), 17.5);
      const tone = wave * 12 + (fiber - 0.5) * 10;
      return {
        r: 196 + tone,
        g: 158 + tone * 0.8,
        b: 112 + tone * 0.55,
        rough: 0.64 + (1 - wave) * 0.08,
        height: 0.55 + wave * 0.25 + fiber * 0.1,
      };
    },
    1.3,
  );

  // 8. Granular Mineral / Powder / Precipitate Surface Maps
  const mineralMaps = buildSurfacePbrMaps(
    128,
    2,
    2,
    (u, v, px, py) => {
      const coarse = Math.sin(u * Math.PI * 18) * Math.cos(v * Math.PI * 16) * 0.35;
      const grit = hash2d(px, py, 21.7);
      const grain = hash2d(Math.floor(px / 2), Math.floor(py / 2), 23.1);
      return {
        r: 230,
        g: 230,
        b: 230,
        rough: 0.72 + grit * 0.24,
        height: 0.5 + coarse + (grain - 0.5) * 0.45 + (grit - 0.5) * 0.25,
      };
    },
    2.6,
  );

  // Borosilicate 3.3 Glass (high fidelity physical transmission on hardware GPU, crisp Fresnel glass fallback on software GL)
  const glass = isSoftwareGl
    ? new THREE.MeshPhysicalMaterial({
        color: '#dff2ff',
        roughness: 0.05,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.36,
        envMapIntensity: 1.4,
        depthWrite: false,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#f2faff',
        roughness: 0.025,
        metalness: 0.0,
        transmission: 0.94,
        ior: 1.474,
        thickness: 0.38,
        attenuationColor: new THREE.Color('#daf0ff'),
        attenuationDistance: 2.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.85,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
      });

  const frostedGlass = isSoftwareGl
    ? new THREE.MeshPhysicalMaterial({
        color: '#e8eff6',
        roughness: 0.62,
        metalness: 0.0,
        transparent: true,
        opacity: 0.68,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#edf3f8',
        roughness: 0.58,
        metalness: 0.0,
        transmission: 0.36,
        ior: 1.474,
        thickness: 0.16,
        clearcoat: 0.18,
        clearcoatRoughness: 0.45,
        transparent: true,
        opacity: 0.92,
      });

  const amberGlass = isSoftwareGl
    ? new THREE.MeshPhysicalMaterial({
        color: '#92400e',
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#b45309',
        roughness: 0.04,
        metalness: 0.0,
        transmission: 0.72,
        ior: 1.48,
        thickness: 0.42,
        attenuationColor: new THREE.Color('#78350f'),
        attenuationDistance: 0.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.6,
        transparent: true,
        opacity: 1.0,
      });

  const pack: LabMaterialPack = {
    glass,
    frostedGlass,
    amberGlass,
    stainless: new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      map: steelMaps.map,
      roughnessMap: steelMaps.roughnessMap,
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      metalness: 0.92,
      roughness: 0.3,
      anisotropy: 0.82,
      clearcoat: 0.15,
      envMapIntensity: 1.25,
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: ironMaps.map,
      roughnessMap: ironMaps.roughnessMap,
      normalMap: ironMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      metalness: 0.34,
      roughness: 0.65,
      envMapIntensity: 0.9,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: '#c99b49',
      roughnessMap: steelMaps.roughnessMap,
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      metalness: 0.88,
      roughness: 0.26,
      envMapIntensity: 1.3,
    }),
    porcelain: new THREE.MeshPhysicalMaterial({
      color: '#f4f2ec',
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.9,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: '#1b1f26',
      roughness: 0.88,
      metalness: 0.04,
    }),
    cork: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: corkMaps.map,
      roughnessMap: corkMaps.roughnessMap,
      normalMap: corkMaps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.92,
      metalness: 0.02,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: woodMaps.map,
      roughnessMap: woodMaps.roughnessMap,
      normalMap: woodMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.72,
      metalness: 0.02,
    }),
    ptfe: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.36,
      metalness: 0.02,
    }),
    keckBlue: new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      roughness: 0.38,
      metalness: 0.05,
    }),
    silverMirror: new THREE.MeshStandardMaterial({
      color: '#e8eef5',
      metalness: 0.97,
      roughness: 0.08,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      envMapIntensity: 1.7,
    }),
    phosphorus: new THREE.MeshStandardMaterial({
      color: '#8f2424',
      roughness: 0.72,
      metalness: 0.04,
    }),
    benchResin: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: resinMaps.map,
      roughnessMap: resinMaps.roughnessMap,
      normalMap: resinMaps.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.48,
      metalness: 0.08,
      envMapIntensity: 0.75,
    }),
    backsplashTile: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tileMaps.map,
      roughnessMap: tileMaps.roughnessMap,
      normalMap: tileMaps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.32,
      metalness: 0.04,
      envMapIntensity: 0.65,
    }),
    labFloorTile: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      normalMap: floorMaps.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.62,
      metalness: 0.08,
    }),
    mineralNormalMap: mineralMaps.normalMap,
    mineralRoughnessMap: mineralMaps.roughnessMap,
  };

  packCache.set(isSoftwareGl, pack);
  return pack;
}

/**
 * Crisp blue-slate ceramic-enamel graduation markings for Pyrex/Duran Boro 3.3 glassware.
 */
export function createGraduationTexture(maxValue = 250): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    for (let i = 1; i <= 5; i++) {
      const y = 450 - i * 74;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(118, y);
      ctx.stroke();
      ctx.fillText(`${Math.round((maxValue / 5) * i)}`, 130, y + 9);
      if (i < 5) {
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(58, y - 37);
        ctx.lineTo(94, y - 37);
        ctx.stroke();
      }
    }
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${maxValue} ml`, 54, 44);
    ctx.font = '600 15px sans-serif';
    ctx.fillStyle = 'rgba(30, 58, 138, 0.78)';
    ctx.fillText('BORO 3.3', 54, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createThermometerScaleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 64, 512);
    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    for (let i = 0; i <= 25; i++) {
      const y = 480 - i * 18;
      const major = i % 5 === 0;
      ctx.lineWidth = major ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.lineTo(major ? 26 : 16, y);
      ctx.stroke();
      if (major) {
        ctx.fillText(`${i * 10}`, 29, y + 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBalanceLcdTexture(massGrams: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07221b';
    ctx.fillRect(0, 0, 320, 112);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 312, 104);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 15px sans-serif';
    ctx.fillText('ANALYTICAL  CAL', 16, 26);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 48px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${massGrams.toFixed(2)} g`, 302, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterBathDisplayTexture(tempC: number, isHeating: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b121b';
    ctx.fillRect(0, 0, 256, 112);
    ctx.strokeStyle = isHeating ? '#f59e0b' : '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 104);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('PID TEMP', 14, 28);
    ctx.fillStyle = isHeating ? '#fbbf24' : '#38bdf8';
    ctx.font = 'bold 44px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(tempC)}°C`, 238, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createReagentLabelTexture(
  formula: string,
  subtitle: string,
  bandColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = bandColor;
    ctx.fillRect(0, 0, 256, 26);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 156);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(formula, 128, 92);
    ctx.fillStyle = '#475569';
    ctx.font = '600 19px sans-serif';
    ctx.fillText(subtitle, 128, 132);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedSmokeTex: THREE.DataTexture | null = null;

/**
 * Generates a soft procedural multi-octave wispy puff texture for realistic gas, vapor, and smoke plumes.
 */
export function getVaporSmokeTexture(): THREE.DataTexture {
  if (cachedSmokeTex) return cachedSmokeTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const ny = (py / (size - 1)) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const nx = (px / (size - 1)) * 2 - 1;
      const dist = Math.hypot(nx, ny);
      const radial = Math.max(0, 1 - dist);
      const smooth = radial * radial * (3 - 2 * radial);

      // Multi-lobe wispy organic noise
      const ang = Math.atan2(ny, nx);
      const lobe1 = Math.sin(nx * 5.2 + Math.cos(ny * 4.7) * 1.3) * 0.5 + 0.5;
      const lobe2 = Math.cos(ny * 7.8 - Math.sin(nx * 6.4) * 1.1) * 0.5 + 0.5;
      const swirl = Math.sin(ang * 3 + dist * 6.0) * 0.16 + 0.84;
      const micro = hash2d(px, py, 31.2) * 0.12;
      const density = Math.max(0, Math.min(1, smooth * (0.45 + 0.35 * lobe1 + 0.2 * lobe2) * swirl - micro * (1 - smooth)));

      const off = (py * size + px) * 4;
      data[off] = 255;
      data[off + 1] = 255;
      data[off + 2] = 255;
      data[off + 3] = Math.round(density * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedSmokeTex = tex;
  return tex;
}

