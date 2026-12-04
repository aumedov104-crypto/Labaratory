import { SUBSTANCE_MAP } from '../data/substances';
import {
  EquipmentId,
  ReactionResult,
  ReactionVisualEffect,
  VesselContent,
} from '../types/lab';

function has(contents: VesselContent[], id: string): boolean {
  return contents.some((c) => c.substanceId === id && c.amount > 0);
}

function getIds(contents: VesselContent[]): Set<string> {
  return new Set(contents.filter((c) => c.amount > 0).map((c) => c.substanceId));
}

function formatReactant(c: VesselContent): string {
  const s = SUBSTANCE_MAP.get(c.substanceId);
  if (!s) return `${c.substanceId} (${c.amount} ${c.unit})`;
  return `${s.name} (${s.formula}) — ${c.amount} ${c.unit}`;
}

const SOLUBLE_SOLIDS_IN_WATER = new Set([
  'glucose',
  'sucrose',
  'citric_acid',
  'sodium_bicarbonate',
]);

export function blendContentsVisual(
  contents: VesselContent[],
  temperatureC: number,
  isMixed = false,
): ReactionVisualEffect {
  if (contents.length === 0) {
    return {
      solutionColor: '#eef6ff',
      solutionOpacity: 0,
      hasBubbles: false,
      hasPrecipitate: false,
      hasVapor: false,
      hasFlame: false,
      hasSolidChunks: false,
      hasSaltCrystals: false,
      hasSilverMirror: false,
    };
  }

  let fr = 0;
  let fg = 0;
  let fb = 0;
  let fluidWeight = 0;
  let maxFluidOpacity = 0;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let solidWeight = 0;

  let hasLiquid = false;
  let hasSolids = false;
  let hasGas = false;
  let minBoiling = 999;

  const hasAqueousMedium = contents.some((item) => {
    const s = SUBSTANCE_MAP.get(item.substanceId);
    return s && (s.id === 'water' || s.state === 'Маҳлул');
  });

  // Track pure gas identity if only gas(es) are in the vessel
  let gasId: string | null = null;
  let hasCuOh2Suspension = false;
  let hasStarchSuspension = false;

  for (const item of contents) {
    const sub = SUBSTANCE_MAP.get(item.substanceId);
    if (!sub) continue;

    if (sub.state === 'Газ') {
      hasGas = true;
      gasId = sub.id;
      continue;
    }

    const hex = sub.colorHex.replace('#', '');
    let cr = parseInt(hex.substring(0, 2), 16);
    let cg = parseInt(hex.substring(2, 4), 16);
    let cb = parseInt(hex.substring(4, 6), 16);
    const w = Math.max(1, item.amount);

    const isMelted = sub.state === 'Сахт' && sub.meltingPointC !== null && temperatureC >= sub.meltingPointC;
    const isDissolvedInWater =
      sub.state === 'Сахт' &&
      hasAqueousMedium &&
      (isMixed || temperatureC >= 38) &&
      (SOLUBLE_SOLIDS_IN_WATER.has(sub.id) || (sub.id === 'phenol' && temperatureC >= 66));

    if (sub.state === 'Сахт' && !isMelted && !isDissolvedInWater) {
      hasSolids = true;
      if (sub.id === 'starch' && hasAqueousMedium) {
        hasStarchSuspension = true;
      }
      sr += cr * w;
      sg += cg * w;
      sb += cb * w;
      solidWeight += w;
    } else {
      hasLiquid = true;
      let effOpacity = sub.opacity;

      if (isMelted) {
        effOpacity = 0.72;
        if (sub.id === 'glucose' || sub.id === 'sucrose') {
          // Caramelization darkening on melting
          const charFactor = Math.min(1, Math.max(0, (temperatureC - 146) / 60));
          cr = Math.round(217 * (1 - charFactor) + 41 * charFactor);
          cg = Math.round(119 * (1 - charFactor) + 25 * charFactor);
          cb = Math.round(6 * (1 - charFactor) + 18 * charFactor);
          effOpacity = 0.85;
        }
      } else if (isDissolvedInWater) {
        // Dissolved sugar / citric acid / NaHCO3 turns water clear
        cr = 238;
        cg = 246;
        cb = 255;
        effOpacity = 0.28;
      }

      if (sub.id === 'copper_hydroxide') {
        hasCuOh2Suspension = true;
      }

      fr += cr * w;
      fg += cg * w;
      fb += cb * w;
      fluidWeight += w;
      maxFluidOpacity = Math.max(maxFluidOpacity, effOpacity);
    }

    if (sub.boilingPointC !== null && sub.boilingPointC > 0) {
      minBoiling = Math.min(minBoiling, sub.boilingPointC);
    }
  }

  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  const solidColor = hasSolids
    ? `#${toHex(Math.round(sr / Math.max(1, solidWeight)))}${toHex(Math.round(sg / Math.max(1, solidWeight)))}${toHex(Math.round(sb / Math.max(1, solidWeight)))}`
    : undefined;

  const solutionColor = hasLiquid
    ? `#${toHex(Math.round(fr / Math.max(1, fluidWeight)))}${toHex(Math.round(fg / Math.max(1, fluidWeight)))}${toHex(Math.round(fb / Math.max(1, fluidWeight)))}`
    : '#eef6ff';

  const isBoiling = hasLiquid && temperatureC >= minBoiling;
  const hasLiquidVapor = hasLiquid && temperatureC >= Math.min(55, minBoiling * 0.72);

  const gasType: ReactionVisualEffect['emittedGas'] =
    gasId === 'acetylene' || gasId === 'ethylene' || gasId === 'methane' || gasId === 'ethane'
      ? gasId
      : null;

  return {
    solutionColor,
    solutionOpacity: hasLiquid ? Math.min(0.92, Math.max(0.24, maxFluidOpacity)) : 0,
    hasBubbles: isBoiling || (hasGas && hasLiquid),
    bubbleColor: '#f8fafc',
    bubbleIntensity: isBoiling ? 0.72 : hasGas && hasLiquid ? 0.48 : 0,
    hasPrecipitate: hasCuOh2Suspension || hasStarchSuspension,
    precipitateColor: hasCuOh2Suspension ? '#0284c7' : hasStarchSuspension ? '#f8fafc' : undefined,
    hasSolidChunks: hasSolids,
    solidColor,
    hasSaltCrystals: false,
    hasSilverMirror: false,
    hasVapor: hasLiquidVapor || hasGas,
    vaporColor: '#e2e8f0',
    hasFlame: false,
    emittedGas: gasType,
    gasFlammable: Boolean(gasType),
    gasColor: hasGas ? '#f8fafc' : undefined,
  };
}

interface CombustionProfile {
  name: string;
  eq: string;
  flame: string;
  flameInner: string;
  sootSmoke: string;
  minTempToIgnite: number;
  productNote: string;
  isCharredSolid?: boolean;
  ashColor?: string;
}

const COMBUSTION_PROFILES: Record<string, CombustionProfile> = {
  // Gases
  methane: {
    name: 'Метан (CH₄)',
    eq: 'CH₄ + 2O₂ → CO₂↑ + 2H₂O↑ + Q',
    flame: '#38bdf8',
    flameInner: '#60a5fa',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуди тозаи бедуд — сӯхтани пурраи алкан',
  },
  ethane: {
    name: 'Этан (C₂H₆)',
    eq: '2C₂H₆ + 7O₂ → 4CO₂↑ + 6H₂O↑ + Q',
    flame: '#60a5fa',
    flameInner: '#38bdf8',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуд-зардча — сӯхтани этан',
  },
  ethylene: {
    name: 'Этилен (C₂H₄)',
    eq: 'C₂H₄ + 3O₂ → 2CO₂↑ + 2H₂O↑ + Q',
    flame: '#f59e0b',
    flameInner: '#fef08a',
    sootSmoke: '#cbd5e1',
    minTempToIgnite: 15,
    productNote: 'Алангаи дурахшони зард — ҳиссаи баландтари карбон нисбат ба алканҳо',
  },
  acetylene: {
    name: 'Ацетилен (C₂H₂)',
    eq: '2C₂H₂ + 5O₂ → 4CO₂↑ + 2H₂O↑ + Q',
    flame: '#fbbf24',
    flameInner: '#fef9c3',
    sootSmoke: '#475569',
    minTempToIgnite: 15,
    productNote: 'Алангаи хеле равшан бо дуди сиёҳи карбон (дуда) аз сабаби пайванди секарата',
  },

  // Liquids & Solutions
  methanol: {
    name: 'Метанол (CH₃OH)',
    eq: '2CH₃OH + 3O₂ → 2CO₂↑ + 4H₂O↑ + Q',
    flame: '#38bdf8',
    flameInner: '#93c5fd',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуди равшани бедуд',
  },
  ethanol: {
    name: 'Этанол (C₂H₅OH)',
    eq: 'C₂H₅OH + 3O₂ → 2CO₂↑ + 3H₂O↑ + Q',
    flame: '#38bdf8',
    flameInner: '#60a5fa',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуди бедуд бо нӯги норинҷӣ',
  },
  propanol: {
    name: 'Пропанол (C₃H₇OH)',
    eq: '2C₃H₇OH + 9O₂ → 6CO₂↑ + 8H₂O↑ + Q',
    flame: '#60a5fa',
    flameInner: '#38bdf8',
    sootSmoke: '#cbd5e1',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуд-зардчаи спиртӣ',
  },
  glycerol: {
    name: 'Глицерин (C₃H₈O₃)',
    eq: '2C₃H₈O₃ + 7O₂ → 6CO₂↑ + 8H₂O↑ + Q',
    flame: '#60a5fa',
    flameInner: '#38bdf8',
    sootSmoke: '#cbd5e1',
    minTempToIgnite: 15,
    productNote: 'Глицерини гармшуда бо алангаи кабуди ором месӯзад',
  },
  acetone: {
    name: 'Ацетон (CH₃COCH₃)',
    eq: 'CH₃COCH₃ + 4O₂ → 3CO₂↑ + 3H₂O↑ + Q',
    flame: '#f59e0b',
    flameInner: '#fef08a',
    sootSmoke: '#94a3b8',
    minTempToIgnite: 15,
    productNote: 'Алангаи дурахшони зард-норинҷӣ',
  },
  diethyl_ether: {
    name: 'Диэтил эфир ((C₂H₅)₂O)',
    eq: '(C₂H₅)₂O + 6O₂ → 4CO₂↑ + 5H₂O↑ + Q',
    flame: '#fbbf24',
    flameInner: '#fef08a',
    sootSmoke: '#cbd5e1',
    minTempToIgnite: 15,
    productNote: 'Буғи эфир зуд оташ гирифта бо алангаи равшани зард месӯзад',
  },
  hexane: {
    name: 'Гексан (C₆H₁₄)',
    eq: '2C₆H₁₄ + 19O₂ → 12CO₂↑ + 14H₂O↑ + Q',
    flame: '#fb923c',
    flameInner: '#fde047',
    sootSmoke: '#94a3b8',
    minTempToIgnite: 15,
    productNote: 'Алангаи равшани зард-норинҷӣ',
  },
  benzene: {
    name: 'Бензол (C₆H₆)',
    eq: '2C₆H₆ + 15O₂ → 12CO₂↑ + 6H₂O↑ + Q (бо дуди сиёҳ)',
    flame: '#ea580c',
    flameInner: '#f59e0b',
    sootSmoke: '#334155',
    minTempToIgnite: 15,
    productNote: 'Бо алангаи дуднок ва дуди ғализи сиёҳи дуда месӯзад (ҳиссаи карбон 92.3%)',
  },
  toluene: {
    name: 'Толуол (C₆H₅CH₃)',
    eq: 'C₆H₅CH₃ + 9O₂ → 7CO₂↑ + 4H₂O↑ + Q (бо дуди сиёҳ)',
    flame: '#ea580c',
    flameInner: '#f59e0b',
    sootSmoke: '#334155',
    minTempToIgnite: 15,
    productNote: 'Алангаи норинҷӣ бо дуди сиёҳи дудаи карбон',
  },
  acetaldehyde: {
    name: 'Ацетальдегид (CH₃CHO)',
    eq: '2CH₃CHO + 5O₂ → 4CO₂↑ + 4H₂O↑ + Q',
    flame: '#f59e0b',
    flameInner: '#60a5fa',
    sootSmoke: '#cbd5e1',
    minTempToIgnite: 15,
    productNote: 'Алангаи зард-кабуди равшан',
  },
  formaldehyde: {
    name: 'Формальдегид (HCHO)',
    eq: 'HCHO + O₂ → CO₂↑ + H₂O↑ + Q',
    flame: '#60a5fa',
    flameInner: '#38bdf8',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Алангаи кабуди сабук бо буғи тез',
  },
  acetic_acid: {
    name: 'Кислотаи сирко (CH₃COOH)',
    eq: 'CH₃COOH + 2O₂ → 2CO₂↑ + 2H₂O↑ + Q',
    flame: '#60a5fa',
    flameInner: '#38bdf8',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Буғи кислотаи консентронида бо алангаи кабуди сабук месӯзад',
  },
  formic_acid: {
    name: 'Кислотаи формиат (HCOOH)',
    eq: '2HCOOH + O₂ → 2CO₂↑ + 2H₂O↑ + Q',
    flame: '#38bdf8',
    flameInner: '#93c5fd',
    sootSmoke: '#e2e8f0',
    minTempToIgnite: 15,
    productNote: 'Бо алангаи кабуди суст месӯзад',
  },
  aniline: {
    name: 'Анилин (C₆H₅NH₂)',
    eq: '4C₆H₅NH₂ + 31O₂ → 24CO₂↑ + 14H₂O↑ + 2N₂↑ + Q',
    flame: '#f97316',
    flameInner: '#fbbf24',
    sootSmoke: '#334155',
    minTempToIgnite: 15,
    productNote: 'Бо алангаи дудноки норинҷӣ ва дуди сиёҳ месӯзад',
  },
  fats: {
    name: 'Равған (C₅₇H₁₁₀O₆)',
    eq: '2C₅₇H₁₁₀O₆ + 163O₂ → 114CO₂↑ + 110H₂O↑ + Q',
    flame: '#f97316',
    flameInner: '#fde047',
    sootSmoke: '#475569',
    minTempToIgnite: 15,
    productNote: 'Равғани тафсон бо алангаи равшани зард-норинҷӣ ва дуди равғанӣ месӯзад',
  },

  // Solids
  sodium_metal: {
    name: 'Натрийи металлӣ (Na)',
    eq: '2Na + O₂ → Na₂O₂ (ва 4Na + O₂ → 2Na₂O) + Q',
    flame: '#facc15',
    flameInner: '#fef08a',
    sootSmoke: '#f8fafc',
    minTempToIgnite: 15,
    productNote: 'Алангаи зарди тиллоии хоси ионҳои Na⁺ (589 нм) бо дуди сафеди оксиду пероксиди натрий',
    isCharredSolid: true,
    ashColor: '#f8fafc',
  },
  phenol: {
    name: 'Фенол (C₆H₅OH)',
    eq: 'C₆H₅OH + 7O₂ → 6CO₂↑ + 3H₂O↑ + Q',
    flame: '#ea580c',
    flameInner: '#f59e0b',
    sootSmoke: '#334155',
    minTempToIgnite: 15,
    productNote: 'Кристаллҳои фенол гудохта шуда бо алангаи дудноки норинҷӣ месӯзанд',
    isCharredSolid: true,
    ashColor: '#1c1917',
  },
  glucose: {
    name: 'Глюкоза (C₆H₁₂O₆)',
    eq: 'C₆H₁₂O₆ + 6O₂ → 6CO₂↑ + 6H₂O↑ + Q (бо карамелшавӣ ва ангиштшавӣ)',
    flame: '#f97316',
    flameInner: '#fde047',
    sootSmoke: '#64748b',
    minTempToIgnite: 15,
    productNote: 'Аввал гудохта шуда карамел (қаҳваранг) мешавад, баъд ангишт (C) шуда бо алангаи норинҷӣ месӯзад',
    isCharredSolid: true,
    ashColor: '#1c1917',
  },
  sucrose: {
    name: 'Сахароза (C₁₂H₂₂O₁₁)',
    eq: 'C₁₂H₂₂O₁₁ + 12O₂ → 12CO₂↑ + 11H₂O↑ + Q (ангиштшавии карбон)',
    flame: '#f97316',
    flameInner: '#fde047',
    sootSmoke: '#64748b',
    minTempToIgnite: 15,
    productNote: 'Қанд карамел ва ангишти сиёҳ шуда, бо алангаи зард-норинҷӣ месӯзад',
    isCharredSolid: true,
    ashColor: '#171717',
  },
  starch: {
    name: 'Крахмал ((C₆H₁₀O₅)ₙ)',
    eq: '(C₆H₁₀O₅)ₙ + 6nO₂ → 6nCO₂↑ + 5nH₂O↑ + Q',
    flame: '#f97316',
    flameInner: '#fbbf24',
    sootSmoke: '#64748b',
    minTempToIgnite: 15,
    productNote: 'Хокаи крахмал сиёҳ (ангишт) шуда, бо алангаи норинҷӣ ва дуди гарм месӯзад',
    isCharredSolid: true,
    ashColor: '#1c1917',
  },
  citric_acid: {
    name: 'Кислотаи лимӯ (C₆H₈O₇)',
    eq: '2C₆H₈O₇ + 9O₂ → 12CO₂↑ + 8H₂O↑ + Q',
    flame: '#fb923c',
    flameInner: '#fde047',
    sootSmoke: '#94a3b8',
    minTempToIgnite: 15,
    productNote: 'Кристаллҳо гудохта, таҷзия шуда бо алангаи зард-норинҷӣ месӯзанд',
    isCharredSolid: true,
    ashColor: '#292524',
  },
};

const NON_COMBUSTIBLE_REASONS: Record<string, string> = {
  water: 'Об (H₂O) оксиди пурраи гидроген аст; вай намесӯзад ва баръакс оташро хомӯш мекунад.',
  copper_oxide: 'Оксиди мис(II) (CuO) аллакай дар дараҷаи баланди оксидшавӣ (+2) қарор дорад ва дар ҳаво намесӯзад.',
  copper_hydroxide: 'Гидроксиди мис(II) намесӯзад; ҳангоми гарм кардан то ≥ 80°C ба оксиди сиёҳи CuO ва об таҷзия мешавад.',
  sodium_bicarbonate: 'Содаи нонпазӣ (NaHCO₃) намесӯзад; ҳангоми гарм кардан гази сӯзишнашавандаи CO₂ мебарорад, ки оташро хомӯш мекунад.',
  calcium_carbide: 'Карбиди калсий (CaC₂) дар ҳолати хушк намесӯзад — танҳо баъди иловаи об гази сӯзандаи ацетилен (C₂H₂) медиҳад.',
  hydrochloric_acid: 'Маҳлули обии кислотаи хлорид (HCl) моддаи сӯзишнашаванда аст.',
  sulfuric_acid: 'Кислотаи сулфат (H₂SO₄) бо оксигени ҳаво намесӯзад (сулфур дар дараҷаи олии +6 аст).',
  naoh: 'Гидроксиди натрий (NaOH aq) маҳлули обии ғайриорганикӣ буда, намесӯзад.',
  kmno4: 'Маҳлули перманганати калий (KMnO₄ aq) маҳлули обии оксидкунанда буда, худаш намесӯзад.',
  bromine_water: 'Оби бром маҳлули обӣ аст ва намесӯзад.',
  iodine_solution: 'Маҳлули обӣ-йодидии йод намесӯзад.',
  fecl3: 'Маҳлули хлориди оҳан(III) намесӯзад.',
  calcium_hydroxide: 'Оҳакоб (Ca(OH)₂ aq) маҳлули обӣ аст ва намесӯзад.',
  tollens_reagent: 'Реактиви Толленс маҳлули обии ғайриорганикӣ аст ва намесӯзад.',
};

export interface EvaluateReactionInput {
  equipmentId: EquipmentId;
  contents: VesselContent[];
  temperatureC: number;
  isHeating: boolean;
  isIgnited?: boolean;
  isMixed: boolean;
  linkedSourceEvaluation?: EvaluatedState | null;
}

export interface EvaluatedState {
  reaction: ReactionResult | null;
  visual: ReactionVisualEffect;
  statusHint: string;
}

export function evaluateReaction({
  equipmentId,
  contents,
  temperatureC,
  isHeating,
  isIgnited = false,
  isMixed,
  linkedSourceEvaluation = null,
}: EvaluateReactionInput): EvaluatedState {
  // 0a. НАЙЧАИ ГАЗГУЗАР (Gas Delivery Tube linked to a gas-producing reaction vessel)
  if (equipmentId === 'gas_delivery_tube') {
    const gasType = linkedSourceEvaluation?.visual.emittedGas;
    const isFlammable = Boolean(linkedSourceEvaluation?.visual.gasFlammable);
    if (gasType) {
      const gasLabels: Record<
        string,
        { name: string; formula: string; eq: string; flame: string; flameInner: string }
      > = {
        acetylene: {
          name: 'Ацетилен',
          formula: 'C₂H₂',
          eq: '2C₂H₂ + 5O₂ → 4CO₂ + 2H₂O + Q',
          flame: '#fbbf24',
          flameInner: '#fef08a',
        },
        ethylene: {
          name: 'Этилен',
          formula: 'C₂H₄',
          eq: 'C₂H₄ + 3O₂ → 2CO₂ + 2H₂O + Q',
          flame: '#f59e0b',
          flameInner: '#fde047',
        },
        methane: {
          name: 'Метан',
          formula: 'CH₄',
          eq: 'CH₄ + 2O₂ → CO₂ + 2H₂O + Q',
          flame: '#38bdf8',
          flameInner: '#60a5fa',
        },
        ethane: {
          name: 'Этан',
          formula: 'C₂H₆',
          eq: '2C₂H₆ + 7O₂ → 4CO₂ + 6H₂O + Q',
          flame: '#60a5fa',
          flameInner: '#38bdf8',
        },
        co2: {
          name: 'Гази карбон',
          formula: 'CO₂',
          eq: 'CO₂ (гази сӯзишнашаванда — оташро хомӯш мекунад)',
          flame: '#94a3b8',
          flameInner: '#cbd5e1',
        },
        hbr: {
          name: 'Бромиди гидроген',
          formula: 'HBr',
          eq: 'HBr (гази кислотагӣ — намесӯзад)',
          flame: '#94a3b8',
          flameInner: '#cbd5e1',
        },
        hydrogen: {
          name: 'Гидроген',
          formula: 'H₂',
          eq: '2H₂ + O₂ → 2H₂O + Q',
          flame: '#60a5fa',
          flameInner: '#93c5fd',
        },
      };
      const info = gasLabels[gasType] || gasLabels.acetylene;

      if (isIgnited && isFlammable) {
        const smokeCol = gasType === 'acetylene' ? '#334155' : '#e2e8f0';
        return {
          reaction: {
            id: `rx-gas-burn-${gasType}`,
            experimentId: gasType === 'acetylene' ? 'exp-acetylene-carbide' : undefined,
            title: `Сӯхтани гази ${info.name} (${info.formula}) дар нӯги найчаи газгузар`,
            equation: info.eq,
            reactantsSummary: [`Гази ${info.name} (${info.formula}) аз найчаи газгузар`, 'Оксигени ҳаво (O₂)'],
            products: ['Гази карбон (CO₂)', 'Буғи об (H₂O)', 'Алангаи равшан ва гармӣ (Q)'],
            scientificExplanation: `Гази ${info.name}, ки дар зарфи пайваст ҳосил шуда, тавассути найчаи газгузар хориҷ мешавад, ҳангоми наздик кардани гугирдчӯб фавран оташ гирифта, бо алангаи хос месӯзад.`,
            conclusion: `Пайдоиши аланга дар нӯги найчаи газгузар хориҷшавии гази сӯзандаи ${info.formula}-ро пурра тасдиқ кард.`,
            visual: {
              solutionColor: '#eef6ff',
              solutionOpacity: 0,
              hasBubbles: false,
              hasPrecipitate: false,
              hasVapor: true,
              vaporColor: smokeCol,
              hasFlame: true,
              flameColor: info.flame,
              flameInnerColor: info.flameInner,
              emittedGas: gasType,
              gasFlammable: true,
              gasColor: '#f8fafc',
            },
          },
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0,
            hasBubbles: false,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: smokeCol,
            hasFlame: true,
            flameColor: info.flame,
            flameInnerColor: info.flameInner,
            emittedGas: gasType,
            gasFlammable: true,
            gasColor: '#f8fafc',
          },
          statusHint: `Гази ${info.formula} бо гугирдчӯб дар нӯги найча оташ гирифта месӯзад!`,
        };
      }

      if (isIgnited && !isFlammable) {
        return {
          reaction: null,
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0,
            hasBubbles: false,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#cbd5e1',
            hasFlame: false,
            emittedGas: gasType,
            gasFlammable: false,
          },
          statusHint: `Гази ${info.formula} сӯзишнашаванда аст — гугирдчӯб дар он хомӯш мешавад!`,
        };
      }

      return {
        reaction: linkedSourceEvaluation?.reaction || null,
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: false,
          emittedGas: gasType,
          gasFlammable: isFlammable,
          gasColor: '#f8fafc',
        },
        statusHint: `Гази ${info.name} (${info.formula}) аз нӯги найчаи газгузар хориҷ мешавад! Барои санҷиш «Гугирдчӯб»-ро истифода баред.`,
      };
    }

    return {
      reaction: null,
      visual: blendContentsVisual([], temperatureC),
      statusHint: 'Найчаи газгузарро ба колба ё пробиркае, ки газ ҷудо мекунад, пайваст кунед.',
    };
  }

  // 0b. КОНДЕНСАТОР (Condenser linked to boiling/distilling vessel)
  if (equipmentId === 'condenser') {
    if (linkedSourceEvaluation?.visual.hasVapor || linkedSourceEvaluation?.visual.distillateCollected) {
      return {
        reaction: linkedSourceEvaluation.reaction,
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.35,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#e0f2fe',
          hasFlame: false,
          distillateCollected: true,
          distillateColor: '#eef6ff',
        },
        statusHint: 'Буғ дар конденсатори Либих хунук шуда, ба қатраҳои дистилят табдил меёбад.',
      };
    }
    return {
      reaction: null,
      visual: blendContentsVisual([], temperatureC),
      statusHint: 'Конденсаторро ба колбаи гармшаванда пайваст кунед.',
    };
  }

  const baseVisual = blendContentsVisual(contents, temperatureC, isMixed);
  if (contents.length === 0) {
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Зарф холӣ аст. Модда илова кунед.',
    };
  }

  const ids = getIds(contents);
  const reactantsSummary = contents.map(formatReactant);

  // 1. Дистилятсия (Experiment 8 & универсалӣ барои ҳама омехтаҳои бухоршаванда)
  if (equipmentId === 'distillation_apparatus') {
    const volatileTargets: { id: string; name: string; formula: string; boilC: number; color: string }[] = [
      { id: 'diethyl_ether', name: 'Диэтил эфир', formula: '(C₂H₅)₂O', boilC: 35, color: '#f4f8fc' },
      { id: 'acetone', name: 'Ацетон', formula: 'CH₃COCH₃', boilC: 56, color: '#f4f8fc' },
      { id: 'methanol', name: 'Метанол', formula: 'CH₃OH', boilC: 65, color: '#eef6ff' },
      { id: 'hexane', name: 'Гексан', formula: 'C₆H₁₄', boilC: 69, color: '#f4f8fc' },
      { id: 'ethanol', name: 'Этанол', formula: 'C₂H₅OH', boilC: 78, color: '#eef6ff' },
      { id: 'benzene', name: 'Бензол', formula: 'C₆H₆', boilC: 80, color: '#f4f8fc' },
      { id: 'propanol', name: 'Пропанол', formula: 'C₃H₇OH', boilC: 97, color: '#eef6ff' },
      { id: 'water', name: 'Об', formula: 'H₂O', boilC: 100, color: '#e6f2ff' },
      { id: 'toluene', name: 'Толуол', formula: 'C₆H₅CH₃', boilC: 111, color: '#f4f8fc' },
      { id: 'acetic_acid', name: 'Кислотаи сирко', formula: 'CH₃COOH', boilC: 118, color: '#f4f8fc' },
    ];
    const presentVolatiles = volatileTargets.filter((v) => has(contents, v.id));

    if (presentVolatiles.length > 0 && !has(contents, 'calcium_carbide') && !has(contents, 'sodium_metal')) {
      const lowest = presentVolatiles[0];
      const hasWater = has(contents, 'water') && lowest.id !== 'water';
      const triggerC = lowest.boilC;
      if (temperatureC >= triggerC) {
        return {
          reaction: {
            id: `rx-distillation-${lowest.id}`,
            experimentId: lowest.id === 'ethanol' && hasWater ? 'exp-distillation' : undefined,
            title: hasWater
              ? `Дистилятсияи омехтаи ${lowest.name} ва об`
              : `Дистилятсия ва тозакунии ${lowest.name}`,
            equation: hasWater
              ? `${lowest.formula}(моеъ, ${lowest.boilC}°C) + H₂O(100°C) → ${lowest.formula}(дистилят) + H₂O`
              : `${lowest.formula}(моеъ) —(${lowest.boilC}°C)→ ${lowest.formula}(буғ) → ${lowest.formula}(дистиляти тоза)`,
            reactantsSummary,
            products: hasWater
              ? [`Дистиляти тозаи ${lowest.name} (${lowest.formula}) дар колбаи қабулкунанда`, 'Оби боқимонда дар колба (H₂O)']
              : [`Дистиляти тозашудаи ${lowest.name} (${lowest.formula})`],
            scientificExplanation: `Дар ҳарорати ${Math.round(temperatureC)}°C ҷузъи зудбухортарин — ${lowest.name} (t_ҷӯшиш ≈ ${lowest.boilC}°C) ба буғ табдил ёфта, тавассути конденсатори Либих хунук мешавад ва ба колбаи Эрленмейер қатра-қатра ҷамъ мегардад.`,
            conclusion: `Тавассути дистилятсия ${lowest.name} бо самаранокӣ ҷудо ва тоза карда шуд.`,
            visual: {
              solutionColor: baseVisual.solutionColor,
              solutionOpacity: Math.max(0.32, baseVisual.solutionOpacity),
              hasBubbles: true,
              bubbleColor: '#f8fafc',
              bubbleIntensity: 0.88,
              hasPrecipitate: false,
              hasVapor: true,
              vaporColor: '#e0f2fe',
              hasFlame: false,
              distillateCollected: true,
              distillateColor: lowest.color,
            },
          },
          visual: {
            solutionColor: baseVisual.solutionColor,
            solutionOpacity: Math.max(0.32, baseVisual.solutionOpacity),
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.88,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#e0f2fe',
            hasFlame: false,
            distillateCollected: true,
            distillateColor: lowest.color,
          },
          statusHint: `Дистилятсия фаъол аст (${Math.round(temperatureC)}°C): ${lowest.name} конденсатсия шуда ба колбаи рост мерезад!`,
        };
      }
      return {
        reaction: null,
        visual: baseVisual,
        statusHint: `Гармкуниро фаъол кунед: барои ҷудокунии ${lowest.name} ҳароратро то ≥ ${triggerC}°C расонед (ҳозир ${Math.round(temperatureC)}°C).`,
      };
    }
  }

  // 2. Эстерификатсия (Experiment 3 ва ҳама спирту кислотаҳои карбонӣ)
  if (
    (has(contents, 'acetic_acid') || has(contents, 'formic_acid')) &&
    (has(contents, 'ethanol') || has(contents, 'methanol') || has(contents, 'propanol'))
  ) {
    if (temperatureC >= 70 && isMixed) {
      const hasCat = has(contents, 'sulfuric_acid');
      const isFormic = has(contents, 'formic_acid');
      const alcohol = has(contents, 'methanol') ? 'methanol' : has(contents, 'propanol') ? 'propanol' : 'ethanol';
      const esterName =
        isFormic && alcohol === 'ethanol'
          ? 'Этилформиат (HCOOC₂H₅)'
          : isFormic && alcohol === 'methanol'
            ? 'Метилформиат (HCOOCH₃)'
            : isFormic
              ? 'Пропилформиат (HCOOC₃H₇)'
              : alcohol === 'methanol'
                ? 'Метилацетат (CH₃COOCH₃)'
                : alcohol === 'propanol'
                  ? 'Пропилацетат (CH₃COOC₃H₇)'
                  : 'Этилацетат (CH₃COOC₂H₅)';
      const acidFormula = isFormic ? 'HCOOH' : 'CH₃COOH';
      const alcFormula = alcohol === 'methanol' ? 'CH₃OH' : alcohol === 'propanol' ? 'C₃H₇OH' : 'C₂H₅OH';
      const esterFormula = esterName.match(/\(([^)]+)\)/)?.[1] || 'CH₃COOC₂H₅';

      return {
        reaction: {
          id: `rx-esterification-${isFormic ? 'formic' : 'acetic'}-${alcohol}`,
          experimentId: !isFormic && alcohol === 'ethanol' ? 'exp-esterification' : undefined,
          title: `Реаксияи эстерификатсия (ҳосилшавии ${esterName})`,
          equation: `${acidFormula} + ${alcFormula} ⇌ ${esterFormula} + H₂O`,
          reactantsSummary,
          products: [
            `${esterName} — эфири мураккаби хушбӯй`,
            'Об (H₂O)',
          ],
          scientificExplanation: hasCat
            ? `Дар ҳузури катализатори H₂SO₄ ва гармии ≥70°C гурӯҳи гидроксилии кислота бо гидрогени спирт об ҷудо карда, эфири мураккаби ${esterName}-ро бо бӯйи мевагӣ ҳосил мекунанд.`
            : 'Гармкунӣ ва омехта кардан реаксияи эстерификатсияро суръат мебахшад (бо иловаи H₂SO₄ ҳосил боз ҳам баландтар мешавад).',
          conclusion: `Реаксияи байни кислота ва спирт эфири мураккаби ${esterName} ва обро ба вуҷуд овард.`,
          visual: {
            solutionColor: '#fef3c7',
            solutionOpacity: 0.44,
            hasBubbles: true,
            bubbleColor: '#fef9c3',
            bubbleIntensity: 0.55,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#fefce8',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#fef3c7',
          solutionOpacity: 0.44,
          hasBubbles: true,
          bubbleColor: '#fef9c3',
          bubbleIntensity: 0.55,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#fefce8',
          hasFlame: false,
        },
        statusHint: `${esterName} (бӯйи мевагӣ) ҳосил шуд!`,
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои эстерификатсия моддаҳоро омехта кунед ва то ≥ 70°C гарм созед.',
    };
  }

  // 3. Оксидшавии спиртҳои якумин (Этанол, Метанол, Пропанол) бо CuO (Experiment 2)
  if (
    (has(contents, 'ethanol') || has(contents, 'methanol') || has(contents, 'propanol')) &&
    has(contents, 'copper_oxide')
  ) {
    const isEthanol = has(contents, 'ethanol');
    const isMethanol = has(contents, 'methanol');
    const alcName = isEthanol ? 'этанол' : isMethanol ? 'метанол' : 'пропанол';
    const alcFormula = isEthanol ? 'C₂H₅OH' : isMethanol ? 'CH₃OH' : 'C₃H₇OH';
    const aldName = isEthanol
      ? 'Ацетальдегид (CH₃CHO)'
      : isMethanol
        ? 'Формальдегид (HCHO)'
        : 'Пропанал (C₂H₅CHO)';
    const aldFormula = isEthanol ? 'CH₃CHO' : isMethanol ? 'HCHO' : 'C₂H₅CHO';

    if (temperatureC >= 75) {
      return {
        reaction: {
          id: `rx-${alcName}-cuo`,
          experimentId: isEthanol ? 'exp-ethanol-oxidation' : undefined,
          title: `Оксидшавии ${alcName} бо оксиди мис(II)`,
          equation: `${alcFormula} + CuO —(t°)→ ${aldFormula} + Cu↓ + H₂O`,
          reactantsSummary,
          products: [
            aldName,
            'Миси холиси сурх (Cu↓)',
            'Об (H₂O)',
          ],
          scientificExplanation: `Ҳангоми гарм кардан оксиди сиёҳи мис(II) ${alcName}-ро то ${aldName} оксид намуда, худаш то миси металлии сурхи тобон барқарор мешавад.`,
          conclusion:
            'Оксидшавии спирти якумин бо CuO боиси ҳосил шудани алдегид ва тағйири ранги сиёҳ ба сурхи мисӣ гардид.',
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0.36,
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.6,
            hasPrecipitate: true,
            precipitateColor: '#b45309',
            hasSolidChunks: true,
            solidColor: '#b45309',
            hasVapor: true,
            vaporColor: '#e0f2fe',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.36,
          hasBubbles: true,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.6,
          hasPrecipitate: true,
          precipitateColor: '#b45309',
          hasSolidChunks: true,
          solidColor: '#b45309',
          hasVapor: true,
          vaporColor: '#e0f2fe',
          hasFlame: false,
        },
        statusHint: `Оксидшавӣ гузашт: ${aldFormula} ва миси сурхи металлӣ (Cu) ҳосил шуд!`,
      };
    }
    return {
      reaction: null,
      visual: { ...baseVisual, hasPrecipitate: true, precipitateColor: '#18181b' },
      statusHint: `Барои оксидшавии ${alcName} бо CuO ҳароратро то ≥ 75°C гарм кунед.`,
    };
  }

  // 4. Реаксияи сифатии глюкоза бо Cu(OH)₂ (Experiment 5)
  if (has(contents, 'glucose') && has(contents, 'copper_hydroxide')) {
    if (temperatureC >= 75) {
      return {
        reaction: {
          id: 'rx-glucose-cuoh2-hot',
          experimentId: 'exp-glucose-qualitative',
          title: 'Оксидшавии глюкоза бо гидроксиди мис(II)',
          equation: 'C₆H₁₂O₆ + 2Cu(OH)₂ —(t°)→ C₆H₁₂O₇ + Cu₂O↓ + 2H₂O',
          reactantsSummary,
          products: [
            'Кислотаи глюкон (C₆H₁₂O₇)',
            'Оксиди мис(I) — таҳшини сурхи хиштӣ (Cu₂O↓)',
            'Об (H₂O)',
          ],
          scientificExplanation:
            'Ҳангоми гарм кардан гурӯҳи алдегидии глюкоза миси(II)-ро то миси(I) барқарор мекунад, ки дар шакли таҳшини сурхи хиштии Cu₂O ба таги зарф менишинад.',
          conclusion:
            'Таҳшини сурхи хиштии Cu₂O мавҷудияти гурӯҳи алдегидиро дар молекулаи глюкоза исбот намуд.',
          visual: {
            solutionColor: '#38bdf8',
            solutionOpacity: 0.34,
            hasBubbles: true,
            bubbleColor: '#bae6fd',
            bubbleIntensity: 0.35,
            hasPrecipitate: true,
            precipitateColor: '#c2410c',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#38bdf8',
          solutionOpacity: 0.34,
          hasBubbles: true,
          bubbleColor: '#bae6fd',
          bubbleIntensity: 0.35,
          hasPrecipitate: true,
          precipitateColor: '#c2410c',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Ранги кабуд ба таҳшини сурхи хиштии Cu₂O↓ табдил ёфт!',
      };
    }
    if (isMixed) {
      return {
        reaction: {
          id: 'rx-glucose-cuoh2-cold',
          experimentId: 'exp-glucose-qualitative',
          title: 'Таъсири глюкоза бо Cu(OH)₂ дар ҳарорати хона',
          equation: 'C₆H₁₂O₆ + Cu(OH)₂ → Глюконати мис(II) (маҳлули кабуди равшан)',
          reactantsSummary,
          products: ['Комплекси кабуди равшани глюкоза бо мис(II)'],
          scientificExplanation:
            'Дар ҳарорати хона глюкоза ҳамчун спирти бисёратома таҳшини Cu(OH)₂-ро ҳал карда, маҳлули шаффофи кабуди дурахшон месозад. Барои ҳосил шудани таҳшини сурхи Cu₂O маҳлулро то ≥ 75°C гарм кунед.',
          conclusion:
            'Маҳлули кабуди равшан хосияти спирти бисёратомаи глюкозаро тасдиқ кард.',
          visual: {
            solutionColor: '#1d4ed8',
            solutionOpacity: 0.82,
            hasBubbles: false,
            hasPrecipitate: false,
            hasVapor: false,
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#1d4ed8',
          solutionOpacity: 0.82,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
        statusHint: 'Маҳлули кабуди равшан ҳосил шуд. Акнун барои таҳшини Cu₂O гарм кунед (≥75°C)!',
      };
    }
    return {
      reaction: null,
      visual: { ...baseVisual, solutionColor: '#0284c7', solutionOpacity: 0.78, hasPrecipitate: true, precipitateColor: '#0284c7' },
      statusHint: 'Глюкоза ва Cu(OH)₂ омодаанд. Омехта кунед ва баъдан гарм созед.',
    };
  }

  // 5. Муайян кардани пайванди дукарата дар этилен ё ацетилен бо оби бром (Experiment 4)
  if ((has(contents, 'ethylene') || has(contents, 'acetylene')) && has(contents, 'bromine_water')) {
    const isAlkyne = has(contents, 'acetylene');
    if (isMixed || temperatureC >= 20) {
      return {
        reaction: {
          id: isAlkyne ? 'rx-acetylene-br2' : 'rx-ethylene-br2',
          experimentId: 'exp-ethylene-double-bond',
          title: isAlkyne
            ? 'Бромронии ацетилен (пайванди секарата)'
            : 'Муайян кардани пайванди дукарата дар этилен',
          equation: isAlkyne
            ? 'CH≡CH + 2Br₂ → CHBr₂–CHBr₂'
            : 'CH₂=CH₂ + Br₂ → CH₂Br–CH₂Br',
          reactantsSummary,
          products: [
            isAlkyne ? '1,1,2,2-тетрабромэтан (беранг)' : '1,2-дибромэтан (моеъи беранг)',
          ],
          scientificExplanation:
            'Пайвандҳои π-и носер дар алкенҳо ва алкинҳо ба осонӣ шикаста, атомҳои бромро ба худ пайваст мекунанд. Аз ин рӯ ранги норинҷӣ-қаҳваранги оби бром зуд нест мешавад.',
          conclusion:
            'Берангшавии оби бром мавҷудияти пайванди носерро пурра исбот кард.',
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0.28,
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.45,
            hasPrecipitate: false,
            hasVapor: false,
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.28,
          hasBubbles: true,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.45,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
        statusHint: 'Оби бром пурра беранг шуд — пайванди носер исбот гардид!',
      };
    }
  }

  // 6. Муайян кардани крахмал бо маҳлули йод (Experiment 6)
  if (has(contents, 'starch') && has(contents, 'iodine_solution')) {
    if (temperatureC >= 75) {
      return {
        reaction: {
          id: 'rx-starch-iodine-hot',
          experimentId: 'exp-starch-iodine',
          title: 'Маҳлули крахмал ва йод дар ҳарорати баланд',
          equation: '[Крахмал · I₂] (кабуд) ⇌ (C₆H₁₀O₅)ₙ + I₂ (беранг, >75°C)',
          reactantsSummary,
          products: ['Комплекси таҷзияшуда (беранг то хунукшавӣ)'],
          scientificExplanation:
            'Дар ҳарорати баланд спирали амилоза кушода шуда, молекулаҳои йод берун меоянд ва ранги кабуд гум мешавад; ҳангоми хунукшавӣ ранг дубора бармегардад.',
          conclusion:
            'Ташаккул ва таҷзияи комплекси крахмал-йод раванди баргардандаи вобаста ба ҳарорат аст.',
          visual: {
            solutionColor: '#fef9c3',
            solutionOpacity: 0.42,
            hasBubbles: temperatureC >= 95,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#f8fafc',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#fef9c3',
          solutionOpacity: 0.42,
          hasBubbles: temperatureC >= 95,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: false,
        },
        statusHint: 'Дар ҳарорати >75°C ранги кабуд нопадид шуд. Ҳароратро паст кунед, боз кабуд мешавад.',
      };
    }
    return {
      reaction: {
        id: 'rx-starch-iodine',
        experimentId: 'exp-starch-iodine',
        title: 'Муайян кардани крахмал бо маҳлули йод',
        equation: '(C₆H₁₀O₅)ₙ + I₂ → [Крахмал · I₂] (комплекси кабуди тира)',
        reactantsSummary,
        products: ['Комплекси кабуди тираи амилоза-йод'],
        scientificExplanation:
          'Молекулаҳои йод ба дохили сохтори спиралии амилозаи крахмал ворид шуда, ранги кабуди тираи хосро ба вуҷуд меоранд.',
        conclusion:
          'Пайдоиши ранги кабуди тира мавҷудияти крахмалро бешубҳа исбот намуд.',
        visual: {
          solutionColor: '#1e1b4b',
          solutionOpacity: 0.92,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#1e1b4b',
        solutionOpacity: 0.92,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ранги кабуди тираи хос пайдо шуд — крахмал муайян гардид!',
    };
  }

  // 7. Ҳосилшавии собун — сапонификатсия (Experiment 7)
  if (has(contents, 'fats') && has(contents, 'naoh')) {
    if (temperatureC >= 80 && isMixed) {
      return {
        reaction: {
          id: 'rx-saponification',
          experimentId: 'exp-saponification',
          title: 'Сапонификатсия — ҳосилшавии собун',
          equation: 'C₃H₅(OOCC₁₇H₃₅)₃ + 3NaOH → 3C₁₇H₃₅COONa + C₃H₅(OH)₃',
          reactantsSummary,
          products: [
            'Собуни сахт — стеарати натрий (C₁₇H₃₅COONa)',
            'Глицерин (C₃H₅(OH)₃)',
          ],
          scientificExplanation:
            'Дар ҳарорати баланд ишқори NaOH пайвандҳои эфирии триглицеридро мешиканад (гидролизи ишқорӣ). Дар натиҷа намаки натрийи кислотаи чарбӣ (собун) ва глицерин ҳосил мешаванд.',
          conclusion:
            'Реаксияи сапонификатсия равғанро ба собуни сафед ва глицерин табдил дод.',
          visual: {
            solutionColor: '#f8fafc',
            solutionOpacity: 0.88,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: 0.75,
            hasPrecipitate: true,
            precipitateColor: '#f1f5f9',
            hasSaltCrystals: true,
            saltColor: '#f8fafc',
            hasVapor: true,
            vaporColor: '#ffffff',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#f8fafc',
          solutionOpacity: 0.88,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 0.75,
          hasPrecipitate: true,
          precipitateColor: '#f1f5f9',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#ffffff',
          hasFlame: false,
        },
        statusHint: 'Собуни сафед ва глицерин ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои сапонификатсия омехта кунед ва то ≥ 80°C гарм намоед.',
    };
  }

  // 8. Реаксияи бензол бо бром (Experiment 9)
  if (has(contents, 'benzene') && has(contents, 'bromine_water')) {
    if (has(contents, 'fecl3') && temperatureC >= 45) {
      return {
        reaction: {
          id: 'rx-benzene-bromination',
          experimentId: 'exp-benzene-properties',
          title: 'Бромронии электрофилии бензол',
          equation: 'C₆H₆ + Br₂ —(FeCl₃)→ C₆H₅Br + HBr↑',
          reactantsSummary,
          products: [
            'Бромбензол (C₆H₅Br)',
            'Бромиди гидроген (HBr↑)',
          ],
          scientificExplanation:
            'Ҳалқаи бензол устувории баланди ароматӣ дорад. Танҳо дар ҳузури катализатори кислотаи Льюис (FeCl₃) ва гармкунӣ реаксияи ивазшавии электрофилӣ сурат мегирад.',
          conclusion:
            'Бензол ба реаксияи ивазшавӣ бо ҷудошавии HBr дучор шуда, устувории ароматиро нигоҳ дошт.',
          visual: {
            solutionColor: '#fde68a',
            solutionOpacity: 0.45,
            hasBubbles: true,
            bubbleColor: '#fef3c7',
            bubbleIntensity: 0.6,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#fef3c7',
            hasFlame: false,
            emittedGas: 'hbr',
            gasFlammable: false,
            gasColor: '#fef3c7',
          },
        },
        visual: {
          solutionColor: '#fde68a',
          solutionOpacity: 0.45,
          hasBubbles: true,
          bubbleColor: '#fef3c7',
          bubbleIntensity: 0.6,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#fef3c7',
          hasFlame: false,
          emittedGas: 'hbr',
          gasFlammable: false,
          gasColor: '#fef3c7',
        },
        statusHint: 'Бромбензол ва гази HBr ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint:
        'Исбот: Бензол бе катализатор (FeCl₃) бо оби бром реаксия намекунад (ранг беранг намешавад). FeCl₃ илова карда, то ≥ 45°C гарм созед.',
    };
  }

  // 8b. Карбиди калсий + Об ё HCl -> Ҳосилшавии ацетилен (ва сӯхтан бо гугирдчӯб)
  if (has(contents, 'calcium_carbide') && (has(contents, 'water') || has(contents, 'hydrochloric_acid'))) {
    const heatedIntensified = isHeating || temperatureC >= 40;
    const withHCl = has(contents, 'hydrochloric_acid');

    if (has(contents, 'bromine_water')) {
      return {
        reaction: {
          id: 'rx-carbide-water-br2',
          experimentId: 'exp-acetylene-carbide',
          title: 'Ҳосилшавии ацетилен аз карбиди калсий ва берангшавии оби бром',
          equation: 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂ ;  C₂H₂ + 2Br₂ → CHBr₂–CHBr₂',
          reactantsSummary,
          products: [
            'Ацетилен (C₂H₂↑)',
            '1,1,2,2-тетрабромэтан (беранг)',
            'Гидроксиди калсий — таҳшини сафед Ca(OH)₂↓',
          ],
          scientificExplanation:
            'Карбиди калсий бо об бошиддат реаксия карда гази ацетиленро ҷудо мекунад, ки он фавран пайванди секаратаи худро ба бром пайваст намуда оби бромро беранг месозад.',
          conclusion:
            'Тавассути гидролизи карбиди калсий ацетилен ҳосил шуд ва носерии он бо оби бром исбот гардид.',
          visual: {
            solutionColor: '#f1f5f9',
            solutionOpacity: 0.62,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: heatedIntensified ? 1.0 : 0.9,
            hasPrecipitate: true,
            precipitateColor: '#e2e8f0',
            hasSolidChunks: true,
            solidColor: '#475569',
            hasSaltCrystals: true,
            saltColor: '#f8fafc',
            hasVapor: true,
            vaporColor: isIgnited ? '#475569' : '#f8fafc',
            hasFlame: isIgnited,
            flameColor: '#fbbf24',
            emittedGas: 'acetylene',
            gasFlammable: true,
            gasColor: '#f8fafc',
          },
          exothermicDeltaC: 18,
        },
        visual: {
          solutionColor: '#f1f5f9',
          solutionOpacity: 0.62,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: heatedIntensified ? 1.0 : 0.9,
          hasPrecipitate: true,
          precipitateColor: '#e2e8f0',
          hasSolidChunks: true,
          solidColor: '#475569',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: isIgnited ? '#475569' : '#f8fafc',
          hasFlame: isIgnited,
          flameColor: '#fbbf24',
          emittedGas: 'acetylene',
          gasFlammable: true,
          gasColor: '#f8fafc',
        },
        statusHint: isIgnited
          ? 'Ацетилени изофӣ бо алангаи равшан месӯзад ва оби бром беранг шуд!'
          : 'Ацетилен ҷудо шуда, оби бромро беранг кард!',
      };
    }

    if (isIgnited) {
      return {
        reaction: {
          id: 'rx-calcium-carbide-acetylene-burn',
          experimentId: 'exp-acetylene-carbide',
          title: 'Ҳосилшавӣ ва сӯхтани гази ацетилен аз карбиди калсий',
          equation: withHCl
            ? 'CaC₂ + 2HCl → C₂H₂↑ + CaCl₂ ;  2C₂H₂ + 5O₂ → 4CO₂ + 2H₂O + Q'
            : 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂↓ ;  2C₂H₂ + 5O₂ → 4CO₂ + 2H₂O + Q',
          reactantsSummary: [...reactantsSummary, 'Оксигени ҳаво (O₂)'],
          products: [
            'Гази ацетилен (C₂H₂↑) — дар ҳаво сӯхта истодааст',
            withHCl ? 'Намаки хлориди калсий (CaCl₂)' : 'Гидроксиди калсий — таҳшини сафед Ca(OH)₂↓',
            'Гази карбон (CO₂) ва буғи об (H₂O)',
          ],
          scientificExplanation:
            'Карбиди калсий бо об (ё кислотаи хлорид) реаксия карда гази ацетилен (C₂H₂) мебарорад; ҳангоми гарм кардан бо спиртовка ҷудошавии газ боз ҳам меафзояд ва бо наздик кардани гугирдчӯб ацетилен бо алангаи дурахшони зард-норинҷӣ месӯзад.',
          conclusion:
            'Алангаи дурахшон хориҷшавии гази сӯзандаи ацетиленро (C₂H₂) пурра тасдиқ мекунад.',
          visual: {
            solutionColor: withHCl ? '#eef6ff' : '#e2e8f0',
            solutionOpacity: withHCl ? 0.36 : 0.72,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: 1.0,
            hasPrecipitate: !withHCl,
            precipitateColor: '#f8fafc',
            hasSolidChunks: true,
            solidColor: '#475569',
            hasSaltCrystals: true,
            saltColor: '#f8fafc',
            hasVapor: true,
            vaporColor: '#475569',
            hasFlame: true,
            flameColor: '#fbbf24',
            emittedGas: 'acetylene',
            gasFlammable: true,
            gasColor: '#f8fafc',
          },
          exothermicDeltaC: 25,
        },
        visual: {
          solutionColor: withHCl ? '#eef6ff' : '#e2e8f0',
          solutionOpacity: withHCl ? 0.36 : 0.72,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 1.0,
          hasPrecipitate: !withHCl,
          precipitateColor: '#f8fafc',
          hasSolidChunks: true,
          solidColor: '#475569',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#475569',
          hasFlame: true,
          flameColor: '#fbbf24',
          emittedGas: 'acetylene',
          gasFlammable: true,
          gasColor: '#f8fafc',
        },
        statusHint: 'Гази ацетилен (C₂H₂) бо гугирдчӯб оташ гирифта, бо алангаи дурахшон месӯзад!',
      };
    }

    return {
      reaction: {
        id: withHCl ? 'rx-calcium-carbide-hcl' : 'rx-calcium-carbide-water',
        experimentId: 'exp-acetylene-carbide',
        title: withHCl
          ? 'Ҳосилшавии ацетилен ва намаки CaCl₂ аз карбиди калсий'
          : 'Ҳосилшавии ацетилен аз карбиди калсий',
        equation: withHCl
          ? 'CaC₂ + 2HCl → C₂H₂↑ + CaCl₂ (намак) + Q'
          : 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂↓ + Q',
        reactantsSummary,
        products: [
          'Гази ацетилен (C₂H₂↑)',
          withHCl
            ? 'Хлориди калсий (намаки сафеди CaCl₂)'
            : 'Гидроксиди калсий (Ca(OH)₂ — маҳлули ширмонанди сафед)',
        ],
        scientificExplanation: withHCl
          ? 'Карбиди калсий бо кислотаи хлорид бошиддат таъсир карда, гази ацетилен (C₂H₂) ва намаки хлориди калсий (CaCl₂) ҳосил мекунад.'
          : 'Карбиди калсий бо об ба реаксияи гидролиз дохил шуда, гази ацетиленро бо ҳубобчаҳои зиёд хориҷ мекунад (гармкунӣ суръати хориҷшавиро боз ҳам метезонад). Гази ацетилен тавассути найчаи газгузар баромада, бо гугирдчӯб оташ мегирад.',
        conclusion:
          'Гидролизи карбиди калсий усули асосии лаборатории ба даст овардани ацетилен мебошад.',
        visual: {
          solutionColor: withHCl ? '#eef6ff' : '#e2e8f0',
          solutionOpacity: withHCl ? 0.36 : 0.72,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: heatedIntensified ? 1.0 : 0.9,
          hasPrecipitate: !withHCl,
          precipitateColor: '#f8fafc',
          hasSolidChunks: true,
          solidColor: '#475569',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#f1f5f9',
          hasFlame: false,
          emittedGas: 'acetylene',
          gasFlammable: true,
          gasColor: '#f8fafc',
        },
        exothermicDeltaC: heatedIntensified ? 25 : 18,
      },
      visual: {
        solutionColor: withHCl ? '#eef6ff' : '#e2e8f0',
        solutionOpacity: withHCl ? 0.36 : 0.72,
        hasBubbles: true,
        bubbleColor: '#ffffff',
        bubbleIntensity: heatedIntensified ? 1.0 : 0.9,
        hasPrecipitate: !withHCl,
        precipitateColor: '#f8fafc',
        hasSolidChunks: true,
        solidColor: '#475569',
        hasSaltCrystals: true,
        saltColor: '#f8fafc',
        hasVapor: true,
        vaporColor: '#f1f5f9',
        hasFlame: false,
        emittedGas: 'acetylene',
        gasFlammable: true,
        gasColor: '#f8fafc',
      },
      statusHint: heatedIntensified
        ? 'Реаксияи бошиддат бо гармкунӣ: гази ацетилен (C₂H₂↑) аз найчаи газгузар хориҷ мешавад! Бо «Гугирдчӯб» бисӯзонед.'
        : 'Гази ацетилен (C₂H₂↑) ҳосил мешавад! «Найчаи газгузар»-ро пайваст кунед ё бо «Гугирдчӯб» санҷед.',
    };
  }

  // 9. Муайян кардани гурӯҳҳои функсионалӣ: Фенол + FeCl₃ (Experiment 10)
  if (has(contents, 'phenol') && has(contents, 'fecl3')) {
    return {
      reaction: {
        id: 'rx-phenol-fecl3',
        experimentId: 'exp-functional-groups',
        title: 'Муайян кардани гурӯҳи фенолӣ бо FeCl₃',
        equation: '6C₆H₅OH + FeCl₃ → [Fe(OC₆H₅)₆]³⁻ + 3H⁺ + 3HCl',
        reactantsSummary,
        products: ['Комплекси бунафши феноляти оҳан(III)'],
        scientificExplanation:
          'Фенол бо хлориди оҳан(III) фавран комплекси хелатии ранги бунафши тираро ба вуҷуд меорад. Спиртҳои одӣ ин реаксияро намедиҳанд.',
        conclusion:
          'Пайдоиши ранги бунафши тира мавҷудияти гурӯҳи фенолии –OH-ро тасдиқ кард.',
        visual: {
          solutionColor: '#581c87',
          solutionOpacity: 0.9,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#581c87',
        solutionOpacity: 0.9,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ранги бунафши тира пайдо шуд — гурӯҳи фенолӣ муайян гардид!',
    };
  }

  // 10. Филтратсия ва Воронкаи ҷудокунӣ
  if (
    equipmentId === 'filtration_apparatus' &&
    (has(contents, 'starch') ||
      has(contents, 'calcium_carbide') ||
      has(contents, 'copper_oxide') ||
      has(contents, 'copper_hydroxide') ||
      has(contents, 'fats'))
  ) {
    return {
      reaction: {
        id: 'rx-filtration-separation',
        title: 'Филтр кардани суспензия ва ҷудокунии таҳшин',
        equation: 'Суспензия (таҳшин + маҳлул) —(коғази филтр)→ Таҳшин (дар филтр) + Филтрати шаффоф',
        reactantsSummary,
        products: ['Таҳшини сахт дар коғази филтр', 'Филтрати шаффоф дар стакани қабулкунанда'],
        scientificExplanation:
          'Зарраҳои сахти ҳалнашаванда дар сӯрохиҳои коғази филтр боқӣ мемонанд ва моеъи шаффоф қатра-қатра ба стакани поёнӣ мечакад.',
        conclusion: 'Ҷудокунии механикии фазаи сахт аз моеъ бо муваффақият анҷом ёфт.',
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.3,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#f8fafc',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#eef6ff',
        solutionOpacity: 0.3,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#f8fafc',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Филтратсия фаъол аст: филтрати шаффоф ба стакан мечакад!',
    };
  }

  if (
    equipmentId === 'separatory_funnel' &&
    has(contents, 'water') &&
    (has(contents, 'benzene') || has(contents, 'hexane') || has(contents, 'toluene') || has(contents, 'diethyl_ether') || has(contents, 'fats'))
  ) {
    return {
      reaction: {
        id: 'rx-separatory-layers',
        title: 'Ҷудошавии моеъҳои омехтанашаванда дар воронкаи ҷудокунӣ',
        equation: 'Қабати органикӣ (боло, ρ < 1) + Қабати обӣ (поён, ρ = 1.0)',
        reactantsSummary,
        products: ['Қабати болоии органикӣ', 'Қабати поёнии обӣ'],
        scientificExplanation:
          'Карбогидридҳо, эфирҳо ва равғанҳо дар об ҳал намешаванд ва зичии камтар доранд, бинобар ин ду қабати равшан ҷудо мешаванд.',
        conclusion: 'Бо кушодани крани воронка қабати поёниро ба зарфи дигар рехтан мумкин аст.',
        visual: {
          solutionColor: has(contents, 'fats') ? '#eab308' : '#f4f8fc',
          solutionOpacity: has(contents, 'fats') ? 0.65 : 0.35,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: has(contents, 'fats') ? '#eab308' : '#f4f8fc',
        solutionOpacity: has(contents, 'fats') ? 0.65 : 0.35,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ду қабати ҷудошуда ҳосил шуд! Барои рехтани қабат тугмаи интиқолро пахш кунед.',
    };
  }

  // 11. Санҷиши йодоформ: (Ацетон ё Этанол ё Ацетальдегид) + Маҳлули йод + NaOH -> Таҳшини зарди CHI₃↓
  if (
    (has(contents, 'acetone') || has(contents, 'ethanol') || has(contents, 'acetaldehyde')) &&
    has(contents, 'iodine_solution') &&
    has(contents, 'naoh')
  ) {
    const subName = has(contents, 'acetone')
      ? 'Ацетон'
      : has(contents, 'acetaldehyde')
        ? 'Ацетальдегид'
        : 'Этанол';
    const eq = has(contents, 'acetone')
      ? 'CH₃COCH₃ + 3I₂ + 4NaOH → CHI₃↓ (зард) + CH₃COONa + 3NaI + 3H₂O'
      : has(contents, 'acetaldehyde')
        ? 'CH₃CHO + 3I₂ + 4NaOH → CHI₃↓ (зард) + HCOONa + 3NaI + 3H₂O'
        : 'C₂H₅OH + 4I₂ + 6NaOH → CHI₃↓ (зард) + HCOONa + 5NaI + 5H₂O';

    return {
      reaction: {
        id: 'rx-iodoform-test',
        title: `Реаксияи йодоформӣ (${subName} + I₂ + NaOH)`,
        equation: eq,
        reactantsSummary,
        products: ['Йодоформ — таҳшини кристаллии зарди равшан (CHI₃↓)', 'Намаки карбонӣ ва NaI'],
        scientificExplanation:
          'Пайвастагиҳои дорои гурӯҳи CH₃–CO– (ацетон, ацетальдегид) ё CH₃–CH(OH)– (этанол) бо йод дар муҳити ишқории NaOH таҳшини зарди равшани йодоформ (CHI₃↓)-ро бо бӯйи антисептикӣ медиҳанд.',
        conclusion: 'Таҳшини зарди CHI₃ мавҷудияти гурӯҳи ацетил/этанолиро исбот кард.',
        visual: {
          solutionColor: '#fef9c3',
          solutionOpacity: 0.62,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#facc15',
          hasSaltCrystals: true,
          saltColor: '#fde047',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#fef9c3',
        solutionOpacity: 0.62,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#facc15',
        hasSaltCrystals: true,
        saltColor: '#fde047',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Таҳшини зарди равшани йодоформ (CHI₃↓) ҳосил шуд!',
    };
  }

  // 12. Дегидрататсияи этанол бо H₂SO₄ конс. (>145°C) -> Гази этилен (C₂H₄↑)
  if (has(contents, 'ethanol') && has(contents, 'sulfuric_acid') && !has(contents, 'acetic_acid')) {
    if (temperatureC >= 145) {
      return {
        reaction: {
          id: 'rx-ethanol-dehydration-ethylene',
          title: 'Дегидрататсияи дохилимолекулавии этанол — ҳосилшавии этилен',
          equation: 'C₂H₅OH —(H₂SO₄ конс., ≥145°C)→ C₂H₄↑ (этилен) + H₂O',
          reactantsSummary,
          products: ['Гази этилен (C₂H₄↑ — оташгиранда)', 'Об (H₂O)'],
          scientificExplanation:
            'Дар ҳарорати баланд (>145°C) кислотаи сулфат аз молекулаи этанол молекулаи обро кашида гирифта, пайванди дукаратаи C=C (гази этилен)-ро месозад.',
          conclusion: 'Аз спирти этил гази сӯзандаи этилен (C₂H₄) ҳосил карда шуд.',
          visual: {
            solutionColor: '#e2e8f0',
            solutionOpacity: 0.48,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: 0.9,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#f8fafc',
            hasFlame: isIgnited,
            flameColor: '#f59e0b',
            emittedGas: 'ethylene',
            gasFlammable: true,
            gasColor: '#f8fafc',
          },
        },
        visual: {
          solutionColor: '#e2e8f0',
          solutionOpacity: 0.48,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 0.9,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: isIgnited,
          flameColor: '#f59e0b',
          emittedGas: 'ethylene',
          gasFlammable: true,
          gasColor: '#f8fafc',
        },
        statusHint: isIgnited
          ? 'Гази этилен (C₂H₄) бо алангаи равшан месӯзад!'
          : 'Гази этилен (C₂H₄↑) хориҷ мешавад! Бо найчаи газгузар ё гугирдчӯб санҷед.',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои ҳосилшавии этилен омехтаи этанол + H₂SO₄-ро то ≥ 145°C гарм кунед.',
    };
  }

  // A. Глицерин + Cu(OH)₂
  if (has(contents, 'glycerol') && has(contents, 'copper_hydroxide')) {
    return {
      reaction: {
        id: 'rx-glycerol-cuoh2',
        title: 'Реаксияи сифатии глицерин (спирти сеатома) бо Cu(OH)₂',
        equation: '2C₃H₅(OH)₃ + Cu(OH)₂ → [Cu(C₃H₆O₃)₂] + 2H₂O',
        reactantsSummary,
        products: ['Глицерати мис(II) — маҳлули кабуди тираи равшан'],
        scientificExplanation:
          'Глицерин ҳамчун спирти бисёратома таҳшини Cu(OH)₂-ро ҳал карда, комплекси хелатии кабуди равшанро ҳосил мекунад.',
        conclusion: 'Ин реаксияи сифатӣ барои муайян кардани спиртҳои бисёратома мебошад.',
        visual: {
          solutionColor: '#1d4ed8',
          solutionOpacity: 0.85,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#1d4ed8',
        solutionOpacity: 0.85,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Маҳлули кабуди равшани глицерати мис(II) ҳосил шуд!',
    };
  }

  // B. Формальдегид / Ацетальдегид / Кислотаи формиат + Cu(OH)₂
  if (
    (has(contents, 'formaldehyde') || has(contents, 'acetaldehyde') || has(contents, 'formic_acid')) &&
    has(contents, 'copper_hydroxide')
  ) {
    if (temperatureC >= 65) {
      const isForm = has(contents, 'formaldehyde');
      const isAcid = has(contents, 'formic_acid');
      const gasOut = isForm || isAcid ? 'co2' : null;
      return {
        reaction: {
          id: 'rx-aldehyde-cuoh2',
          title: 'Реаксияи сифатии гурӯҳи алдегидӣ бо Cu(OH)₂',
          equation: isForm
            ? 'HCHO + 4Cu(OH)₂ —(t°)→ CO₂↑ + 2Cu₂O↓ + 5H₂O'
            : isAcid
              ? 'HCOOH + 2Cu(OH)₂ —(t°)→ CO₂↑ + Cu₂O↓ + 3H₂O'
              : 'CH₃CHO + 2Cu(OH)₂ —(t°)→ CH₃COOH + Cu₂O↓ + 2H₂O',
          reactantsSummary,
          products: [
            isForm || isAcid ? 'Гази карбон (CO₂↑)' : 'Кислотаи сирко (CH₃COOH)',
            'Таҳшини сурхи хиштии оксиди мис(I) (Cu₂O↓)',
          ],
          scientificExplanation:
            'Гурӯҳи алдегидии –CHO ҳангоми гарм кардан бо Cu(OH)₂ то кислота оксид шуда, миси(II)-ро то таҳшини сурхи Cu₂O барқарор мекунад.',
          conclusion: 'Таҳшини сурхи хиштии Cu₂O мавҷудияти гурӯҳи алдегидиро тасдиқ намуд.',
          visual: {
            solutionColor: '#38bdf8',
            solutionOpacity: 0.36,
            hasBubbles: isForm || isAcid,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.6,
            hasPrecipitate: true,
            precipitateColor: '#c2410c',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
            emittedGas: gasOut,
            gasFlammable: false,
          },
        },
        visual: {
          solutionColor: '#38bdf8',
          solutionOpacity: 0.36,
          hasBubbles: isForm || isAcid,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.6,
          hasPrecipitate: true,
          precipitateColor: '#c2410c',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
          emittedGas: gasOut,
          gasFlammable: false,
        },
        statusHint: 'Таҳшини сурхи хиштии Cu₂O↓ ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: { ...baseVisual, solutionColor: '#0284c7', solutionOpacity: 0.78, hasPrecipitate: true, precipitateColor: '#0284c7' },
      statusHint: 'Барои оксидшавии гурӯҳи алдегидӣ бо Cu(OH)₂ то ≥ 65°C гарм созед.',
    };
  }

  // C. Фенол + Оби бром (таҳшини сафед)
  if (has(contents, 'phenol') && has(contents, 'bromine_water')) {
    return {
      reaction: {
        id: 'rx-phenol-br2',
        title: 'Бромронии фенол (реаксияи сифатӣ)',
        equation: 'C₆H₅OH + 3Br₂ → C₆H₂Br₃OH↓ + 3HBr',
        reactantsSummary,
        products: [
          '2,4,6-трибромфенол (таҳшини сафед)',
          'Бромиди гидроген (HBr)',
        ],
        scientificExplanation:
          'Гурӯҳи –OH ҳалқаи бензолро фаъол месозад, бинобар ин фенол бе катализатор бо оби бром реаксия карда, таҳшини сафеди 2,4,6-трибромфенол медиҳад.',
        conclusion: 'Таҳшини сафед ва берангшавии оби бром фенолро муайян кард.',
        visual: {
          solutionColor: '#f1f5f9',
          solutionOpacity: 0.62,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#f1f5f9',
        solutionOpacity: 0.62,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Оби бром беранг шуда, таҳшини сафеди 2,4,6-трибромфенол ҳосил шуд!',
    };
  }

  // D. Этилен / Ацетилен + KMnO₄ (реаксияи Вагнер)
  if ((has(contents, 'ethylene') || has(contents, 'acetylene')) && has(contents, 'kmno4')) {
    const isAlkyne = has(contents, 'acetylene');
    return {
      reaction: {
        id: isAlkyne ? 'rx-alkyne-kmno4' : 'rx-alkene-kmno4',
        title: 'Оксидшавии карбогидридҳои носер бо KMnO₄ (реаксияи Вагнер)',
        equation: isAlkyne
          ? '3C₂H₂ + 8KMnO₄ → 3K₂C₂O₄ + 8MnO₂↓ + 2KOH + 2H₂O'
          : '3CH₂=CH₂ + 2KMnO₄ + 4H₂O → 3HO–CH₂–CH₂–OH + 2MnO₂↓ + 2KOH',
        reactantsSummary,
        products: [
          isAlkyne ? 'Оксалати калий (K₂C₂O₄)' : 'Этиленгликол',
          'Диоксиди манган (таҳшини қаҳваранги MnO₂↓)',
        ],
        scientificExplanation:
          'Перманганати калий пайванди носерро оксид намуда, худаш то MnO₂ барқарор мешавад ва ранги бунафш нест шуда таҳшини қаҳваранг меафтад.',
        conclusion: 'Берангшавии KMnO₄ мавҷудияти пайванди носерро исбот кард.',
        visual: {
          solutionColor: '#a16207',
          solutionOpacity: 0.42,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#451a03',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#a16207',
        solutionOpacity: 0.42,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#451a03',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ранги бунафши KMnO₄ беранг шуда, таҳшини қаҳваранги MnO₂↓ афтод!',
    };
  }

  // D2. Оксидшавии спиртҳо ва алдегидҳо бо перманганати калий (KMnO₄)
  if (
    has(contents, 'kmno4') &&
    (has(contents, 'ethanol') ||
      has(contents, 'methanol') ||
      has(contents, 'propanol') ||
      has(contents, 'glycerol') ||
      has(contents, 'formaldehyde') ||
      has(contents, 'acetaldehyde') ||
      has(contents, 'formic_acid') ||
      has(contents, 'glucose'))
  ) {
    const isAcidic = has(contents, 'sulfuric_acid');
    const needsHeat = !has(contents, 'formaldehyde') && !has(contents, 'acetaldehyde') && !has(contents, 'formic_acid');
    if (!needsHeat || temperatureC >= 45 || isMixed) {
      const subName = has(contents, 'ethanol')
        ? 'Этанол'
        : has(contents, 'methanol')
          ? 'Метанол'
          : has(contents, 'propanol')
            ? 'Пропанол'
            : has(contents, 'glycerol')
              ? 'Глицерин'
              : has(contents, 'glucose')
                ? 'Глюкоза'
                : has(contents, 'formaldehyde')
                  ? 'Формальдегид'
                  : has(contents, 'acetaldehyde')
                    ? 'Ацетальдегид'
                    : 'Кислотаи формиат';
      const eq = has(contents, 'ethanol') && isAcidic
        ? '5C₂H₅OH + 4KMnO₄ + 6H₂SO₄ → 5CH₃COOH + 4MnSO₄(беранг) + 2K₂SO₄ + 11H₂O'
        : has(contents, 'ethanol')
          ? '3C₂H₅OH + 4KMnO₄ → 3CH₃COOK + 4MnO₂↓ + KOH + 4H₂O'
          : `${subName} + KMnO₄ → Маҳсули оксидшуда + ${isAcidic ? 'Mn²⁺ (беранг)' : 'MnO₂↓ (қаҳваранг)'}`;

      return {
        reaction: {
          id: `rx-kmno4-ox-${subName}`,
          title: `Оксидшавии ${subName} бо KMnO₄ — берангшавии маҳлул`,
          equation: eq,
          reactantsSummary,
          products: [
            isAcidic
              ? 'Маҳлули беранги намаки манган(II) (MnSO₄)'
              : 'Диоксиди манган — таҳшини қаҳваранги MnO₂↓',
            'Кислотаи карбонии мувофиқ / намак',
          ],
          scientificExplanation: isAcidic
            ? `Дар муҳити кислотагии H₂SO₄ иони перманганат (MnO₄⁻, бунафш) то иони беранги Mn²⁺ барқарор шуда, маҳлул пурра беранг мегардад.`
            : `Перманганати калий ${subName}-ро оксид карда, ранги бунафши он нест мешавад ва таҳшини қаҳваранги MnO₂↓ меафтад.`,
          conclusion: 'Тағйирёбӣ ва нестшавии ранги бунафши KMnO₄ раванди оксидшавиро исбот кард.',
          visual: {
            solutionColor: isAcidic ? '#fdf2f8' : '#b45309',
            solutionOpacity: isAcidic ? 0.34 : 0.44,
            hasBubbles: has(contents, 'formic_acid') || has(contents, 'formaldehyde'),
            hasPrecipitate: !isAcidic,
            precipitateColor: '#451a03',
            hasVapor: temperatureC >= 60,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
          exothermicDeltaC: 10,
        },
        visual: {
          solutionColor: isAcidic ? '#fdf2f8' : '#b45309',
          solutionOpacity: isAcidic ? 0.34 : 0.44,
          hasBubbles: has(contents, 'formic_acid') || has(contents, 'formaldehyde'),
          hasPrecipitate: !isAcidic,
          precipitateColor: '#451a03',
          hasVapor: temperatureC >= 60,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: isAcidic
          ? 'Ранги бунафши KMnO₄ дар муҳити турш пурра беранг шуд!'
          : 'Ранги бунафши KMnO₄ нест шуда, таҳшини қаҳваранги MnO₂↓ афтод!',
      };
    }
  }

  // E. Безараргардонии кислотаҳои органикӣ бо NaOH -> Намакҳои органикӣ
  if (
    (has(contents, 'acetic_acid') || has(contents, 'formic_acid') || has(contents, 'citric_acid')) &&
    has(contents, 'naoh')
  ) {
    const acidName = has(contents, 'acetic_acid')
      ? 'Кислотаи сирко'
      : has(contents, 'formic_acid')
        ? 'Кислотаи формиат'
        : 'Кислотаи лимӯ';
    const saltName = has(contents, 'acetic_acid')
      ? 'Ацетати натрий (CH₃COONa)'
      : has(contents, 'formic_acid')
        ? 'Формиати натрий (HCOONa)'
        : 'Цитрати натрий (Na₃C₆H₅O₇)';
    const eq = has(contents, 'acetic_acid')
      ? 'CH₃COOH + NaOH → CH₃COONa (намак) + H₂O + Q'
      : has(contents, 'formic_acid')
        ? 'HCOOH + NaOH → HCOONa (намак) + H₂O + Q'
        : 'C₆H₈O₇ + 3NaOH → Na₃C₆H₅O₇ (намак) + 3H₂O + Q';
    return {
      reaction: {
        id: 'rx-acid-base',
        title: `Безараргардонии ${acidName} бо ишқор — ҳосилшавии намак`,
        equation: eq,
        reactantsSummary,
        products: [saltName, 'Об (H₂O)', 'Гармии реаксия (Q)'],
        scientificExplanation:
          `Кислотаи карбонӣ бо гидроксиди натрий ба реаксияи безараргардонӣ ворид шуда, кристаллҳои намаки ${saltName} ва обро ҳосил мекунад (ҳангоми гарм кардан кристаллҳои намак боз ҳам равшантар мешаванд).`,
        conclusion: `Реаксияи безараргардонӣ бо ҳосилшавии намаки ${saltName} анҷом ёфт.`,
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.34,
          hasBubbles: temperatureC >= 95,
          hasPrecipitate: temperatureC >= 55,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: temperatureC > 55,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        exothermicDeltaC: 12,
      },
      visual: {
        solutionColor: '#eef6ff',
        solutionOpacity: 0.34,
        hasBubbles: temperatureC >= 95,
        hasPrecipitate: temperatureC >= 55,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: temperatureC > 55,
        vaporColor: '#e2e8f0',
        hasFlame: false,
      },
      statusHint: `Намаки ${saltName} ва об ҳосил шуд!`,
    };
  }

  // F. Реаксияи «Оинаи нуқрагӣ» бо реактиви Толленс ([Ag(NH₃)₂]OH)
  if (
    (has(contents, 'glucose') ||
      has(contents, 'formaldehyde') ||
      has(contents, 'acetaldehyde') ||
      has(contents, 'formic_acid')) &&
    has(contents, 'tollens_reagent')
  ) {
    if (temperatureC >= 55) {
      const subName = has(contents, 'glucose')
        ? 'Глюкоза'
        : has(contents, 'formaldehyde')
          ? 'Формальдегид'
          : has(contents, 'acetaldehyde')
            ? 'Ацетальдегид'
            : 'Кислотаи формиат';
      const eq = has(contents, 'glucose')
        ? 'C₆H₁₂O₆ + Ag₂O(NH₃) → C₆H₁₂O₇ + 2Ag↓ (оинаи нуқрагӣ)'
        : has(contents, 'formaldehyde')
          ? 'HCHO + 2[Ag(NH₃)₂]OH → HCOONH₄ + 2Ag↓ + 3NH₃ + H₂O'
          : has(contents, 'acetaldehyde')
            ? 'CH₃CHO + 2[Ag(NH₃)₂]OH → CH₃COONH₄ + 2Ag↓ + 3NH₃ + H₂O'
            : 'HCOOH + Ag₂O(NH₃) → CO₂↑ + 2Ag↓ + H₂O';
      return {
        reaction: {
          id: 'rx-silver-mirror',
          title: `Реаксияи «Оинаи нуқрагӣ» (${subName})`,
          equation: eq,
          reactantsSummary,
          products: [
            'Нуқраи металлии дурахшон (2Ag↓ дар девори шиша)',
            'Намаки аммонии кислотаи органикӣ',
          ],
          scientificExplanation:
            'Гурӯҳи алдегидии –CHO дар гармӣ (55–75°C) иони нуқраи [Ag(NH₃)₂]⁺-ро то нуқраи холиси металлӣ барқарор мекунад, ки он дар девори шиша қабати дурахшони оинаро месозад.',
          conclusion: 'Пайдоиши оинаи нуқрагӣ мавҷудияти гурӯҳи алдегидиро исбот намуд.',
          visual: {
            solutionColor: '#cbd5e1',
            solutionOpacity: 0.36,
            hasBubbles: has(contents, 'formic_acid'),
            hasPrecipitate: true,
            precipitateColor: '#e2e8f0',
            hasSilverMirror: true,
            hasSaltCrystals: true,
            saltColor: '#f8fafc',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#cbd5e1',
          solutionOpacity: 0.36,
          hasBubbles: has(contents, 'formic_acid'),
          hasPrecipitate: true,
          precipitateColor: '#e2e8f0',
          hasSilverMirror: true,
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Дар девори зарф қабати дурахшони «Оинаи нуқрагӣ» (Ag↓) ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои реаксияи «Оинаи нуқрагӣ» зарфро мулоим то ≥ 55°C гарм кунед.',
    };
  }

  // G. Кислотаҳо + Гидрокарбонати натрий (NaHCO₃) -> Намак + CO₂↑ + H₂O
  if (
    (has(contents, 'acetic_acid') ||
      has(contents, 'formic_acid') ||
      has(contents, 'citric_acid') ||
      has(contents, 'hydrochloric_acid') ||
      has(contents, 'sulfuric_acid')) &&
    has(contents, 'sodium_bicarbonate')
  ) {
    const isHCl = has(contents, 'hydrochloric_acid');
    const isH2SO4 = has(contents, 'sulfuric_acid');
    const isCitric = has(contents, 'citric_acid');
    const isFormic = has(contents, 'formic_acid');

    const saltFormula = isHCl
      ? 'NaCl (намаки ошӣ)'
      : isH2SO4
        ? 'Na₂SO₄ (сулфати натрий)'
        : isCitric
          ? 'Na₃C₆H₅O₇ (цитрати натрий)'
          : isFormic
            ? 'HCOONa (формиати натрий)'
            : 'CH₃COONa (ацетати натрий)';
    const eq = isHCl
      ? 'HCl + NaHCO₃ → NaCl (намак) + CO₂↑ + H₂O'
      : isH2SO4
        ? 'H₂SO₄ + 2NaHCO₃ → Na₂SO₄ (намак) + 2CO₂↑ + 2H₂O'
        : isCitric
          ? 'C₆H₈O₇ + 3NaHCO₃ → Na₃C₆H₅O₇ (намак) + 3CO₂↑ + 3H₂O'
          : isFormic
            ? 'HCOOH + NaHCO₃ → HCOONa (намак) + CO₂↑ + H₂O'
            : 'CH₃COOH + NaHCO₃ → CH₃COONa (намак) + CO₂↑ + H₂O';

    return {
      reaction: {
        id: 'rx-acid-bicarbonate',
        title: `Таъсири кислота бо сода (NaHCO₃) — ҳосилшавии ${saltFormula} ва CO₂↑`,
        equation: eq,
        reactantsSummary,
        products: [
          `Намаки кристаллӣ: ${saltFormula}`,
          'Гази карбон (CO₂↑) — ҷӯшиши бошиддат',
          'Об (H₂O)',
        ],
        scientificExplanation:
          `Кислота бо гидрокарбонати натрий фавран реаксия карда, кислотаи ноустувори карбонатро медиҳад, ки он ба об ва гази карбон (CO₂↑) таҷзия мешавад; дар маҳлул намаки ${saltFormula} ҳосил мегардад.`,
        conclusion: `Намаки ${saltFormula} ва гази сӯзишнашавандаи CO₂↑ ҳосил шуданд.`,
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.36,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 1.0,
          hasPrecipitate: false,
          hasSolidChunks: false,
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: false,
          emittedGas: 'co2',
          gasFlammable: false,
          gasColor: '#f8fafc',
        },
      },
      visual: {
        solutionColor: '#eef6ff',
        solutionOpacity: 0.36,
        hasBubbles: true,
        bubbleColor: '#ffffff',
        bubbleIntensity: 1.0,
        hasPrecipitate: false,
        hasSolidChunks: false,
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: true,
        vaporColor: '#f8fafc',
        hasFlame: false,
        emittedGas: 'co2',
        gasFlammable: false,
        gasColor: '#f8fafc',
      },
      statusHint: `Ҷӯшиши бошиддат (CO₂↑) ва намаки ${saltFormula} ҳосил шуд!`,
    };
  }

  // H. Безараргардонии кислотаи хлорид бо ишқор (HCl + NaOH → NaCl + H₂O)
  if (has(contents, 'hydrochloric_acid') && has(contents, 'naoh')) {
    return {
      reaction: {
        id: 'rx-hcl-naoh-salt',
        title: 'Ҳосилшавии намаки ошӣ (NaCl) — HCl + NaOH',
        equation: 'HCl + NaOH → NaCl (намаки ошӣ) + H₂O + Q',
        reactantsSummary,
        products: ['Хлориди натрий — намаки ошӣ (NaCl)', 'Об (H₂O)', 'Гармӣ (Q)'],
        scientificExplanation:
          'Кислотаи қавии хлорид бо ишқори NaOH ба реаксияи экзотермии безараргардонӣ ворид шуда, намаки ошӣ (NaCl) ва обро медиҳад. Ҳангоми бухор кардан кристаллҳои сафеди NaCl равшан намоён мешаванд.',
        conclusion: 'Намаки хлориди натрий (NaCl) ва об ҳосил шуданд.',
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.32,
          hasBubbles: temperatureC >= 95,
          hasPrecipitate: temperatureC >= 60,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: temperatureC >= 55,
          vaporColor: '#f8fafc',
          hasFlame: false,
        },
        exothermicDeltaC: 15,
      },
      visual: {
        solutionColor: '#eef6ff',
        solutionOpacity: 0.32,
        hasBubbles: temperatureC >= 95,
        hasPrecipitate: temperatureC >= 60,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: temperatureC >= 55,
        vaporColor: '#f8fafc',
        hasFlame: false,
      },
      statusHint: 'Намаки ошӣ (NaCl) ва об ҳосил шуд! Барои кристаллбандии пурра обро бухор кунед.',
    };
  }

  // I. Натрийи металлӣ (Na) + Спиртҳо ё Кислотаҳо ё Об -> Ҳосилшавии гази гидроген H₂↑
  if (
    has(contents, 'sodium_metal') &&
    (has(contents, 'ethanol') ||
      has(contents, 'methanol') ||
      has(contents, 'propanol') ||
      has(contents, 'glycerol') ||
      has(contents, 'acetic_acid') ||
      has(contents, 'formic_acid') ||
      has(contents, 'water'))
  ) {
    const isWater = has(contents, 'water');
    const isMethanol = has(contents, 'methanol');
    const isPropanol = has(contents, 'propanol');
    const isGlycerol = has(contents, 'glycerol');
    const isAcetic = has(contents, 'acetic_acid');
    const isFormic = has(contents, 'formic_acid');

    const eq = isWater
      ? '2Na + 2H₂O → 2NaOH + H₂↑ + Q'
      : isAcetic
        ? '2CH₃COOH + 2Na → 2CH₃COONa (намак) + H₂↑ + Q'
        : isFormic
          ? '2HCOOH + 2Na → 2HCOONa (намак) + H₂↑ + Q'
          : isGlycerol
            ? '2C₃H₅(OH)₃ + 6Na → 2C₃H₅(ONa)₃ + 3H₂↑ + Q'
            : isMethanol
              ? '2CH₃OH + 2Na → 2CH₃ONa (метилат) + H₂↑ + Q'
              : isPropanol
                ? '2C₃H₇OH + 2Na → 2C₃H₇ONa (пропилат) + H₂↑ + Q'
                : '2C₂H₅OH + 2Na → 2C₂H₅ONa (этилат) + H₂↑ + Q';

    const saltProduct = isWater
      ? 'Гидроксиди натрий (NaOH)'
      : isAcetic
        ? 'Ацетати натрий (CH₃COONa)'
        : isFormic
          ? 'Формиати натрий (HCOONa)'
          : isGlycerol
            ? 'Глицерати натрий'
            : isMethanol
              ? 'Метилати натрий (CH₃ONa)'
              : isPropanol
                ? 'Пропилати натрий (C₃H₇ONa)'
                : 'Этилати натрий (C₂H₅ONa)';

    return {
      reaction: {
        id: isWater ? 'rx-sodium-water' : 'rx-sodium-alcohol-acid',
        title: isWater
          ? 'Реаксияи бошиддати натрий бо об (H₂↑)'
          : `Реаксия бо натрийи металлӣ — ҳосилшавии ${saltProduct} ва H₂↑`,
        equation: eq,
        reactantsSummary,
        products: [saltProduct, 'Гази гидроген (H₂↑ — оташгиранда)'],
        scientificExplanation:
          `Натрийи металлӣ атоми гидрогени фаъолро иваз карда, гази гидроген (H₂↑) ва ${saltProduct}-ро ҳосил мекунад. Гази H₂ бо гугирдчӯб бо садои хоси таркиши сабук оташ мегирад.`,
        conclusion: `Ҷудошавии гази H₂↑ ва ҳосилшавии ${saltProduct} тасдиқ гардид.`,
        visual: {
          solutionColor: '#f1f5f9',
          solutionOpacity: 0.48,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 1.0,
          hasPrecipitate: false,
          hasSolidChunks: true,
          solidColor: '#cbd5e1',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: isIgnited,
          flameColor: '#facc15',
          flameInnerColor: '#60a5fa',
          emittedGas: 'hydrogen',
          gasFlammable: true,
          gasColor: '#e0f2fe',
        },
        exothermicDeltaC: 35,
      },
      visual: {
        solutionColor: '#f1f5f9',
        solutionOpacity: 0.48,
        hasBubbles: true,
        bubbleColor: '#ffffff',
        bubbleIntensity: 1.0,
        hasPrecipitate: false,
        hasSolidChunks: true,
        solidColor: '#cbd5e1',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: true,
        vaporColor: '#f8fafc',
        hasFlame: isIgnited,
        flameColor: '#facc15',
        flameInnerColor: '#60a5fa',
        emittedGas: 'hydrogen',
        gasFlammable: true,
        gasColor: '#e0f2fe',
      },
      statusHint: isIgnited
        ? 'Гази гидроген (H₂) бо алангаи равшан месӯзад!'
        : `Гази гидроген (H₂↑) ва ${saltProduct} ҳосил мешавад! Бо «Гугирдчӯб» санҷед.`,
    };
  }

  // J. Анилин + HCl -> Намаки хлориди фениламмоний
  if (has(contents, 'aniline') && has(contents, 'hydrochloric_acid')) {
    return {
      reaction: {
        id: 'rx-aniline-hcl',
        title: 'Ҳосилшавии намаки анилин бо HCl',
        equation: 'C₆H₅NH₂ + HCl → [C₆H₅NH₃]⁺Cl⁻↓ (хлориди фениламмоний)',
        reactantsSummary,
        products: ['Намаки кристаллии хлориди фениламмоний ([C₆H₅NH₃]⁺Cl⁻)'],
        scientificExplanation:
          'Анилин хосияти асосӣ дорад: ҷуфти озоди электронии нитроген протони H⁺-и кислотаи хлоридро қабул карда, намаки кристаллии сафед ҳосил мекунад.',
        conclusion: 'Ташкили намаки [C₆H₅NH₃]⁺Cl⁻ хосияти асосии аминҳоро исбот кард.',
        visual: {
          solutionColor: '#f8fafc',
          solutionOpacity: 0.56,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#f8fafc',
        solutionOpacity: 0.56,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Намаки кристаллии хлориди фениламмоний ([C₆H₅NH₃]⁺Cl⁻) ҳосил шуд!',
    };
  }

  // K. Анилин + Оби бром -> Таҳшини сафеди 2,4,6-триброманилин
  if (has(contents, 'aniline') && has(contents, 'bromine_water')) {
    return {
      reaction: {
        id: 'rx-aniline-br2',
        title: 'Реаксияи сифатии анилин бо оби бром',
        equation: 'C₆H₅NH₂ + 3Br₂ → C₆H₂Br₃NH₂↓ + 3HBr',
        reactantsSummary,
        products: ['2,4,6-триброманилин (таҳшини сафед)', 'Бромиди гидроген (HBr)'],
        scientificExplanation:
          'Гурӯҳи амино (–NH₂) ҳалқаи бензолро сахт фаъол намуда, бо оби бром фавран таҳшини сафеди 2,4,6-триброманилинро ба вуҷуд меорад.',
        conclusion: 'Берангшавии оби бром ва таҳшини сафед анилинро тасдиқ кард.',
        visual: {
          solutionColor: '#f1f5f9',
          solutionOpacity: 0.62,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#f1f5f9',
        solutionOpacity: 0.62,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#f8fafc',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Таҳшини сафеди 2,4,6-триброманилин ҳосил шуд!',
    };
  }

  // L. Толуол + KMnO₄ (дар гармӣ) -> Бензоати калий + MnO₂↓
  if (has(contents, 'toluene') && has(contents, 'kmno4')) {
    if (temperatureC >= 75) {
      return {
        reaction: {
          id: 'rx-toluene-kmno4',
          title: 'Оксидшавии толуол бо перманганати калий',
          equation: 'C₆H₅CH₃ + 2KMnO₄ —(t°)→ C₆H₅COOK (намак) + 2MnO₂↓ + KOH + H₂O',
          reactantsSummary,
          products: [
            'Бензоати калий (намаки кислотаи бензой)',
            'Диоксиди манган — таҳшини қаҳваранги MnO₂↓',
          ],
          scientificExplanation:
            'Бар хилофи бензол, гурӯҳи метилии толуол (–CH₃) дар гармӣ бо KMnO₄ то гурӯҳи карбоксилӣ оксид мешавад ва ранги бунафш бо афтодани таҳшини қаҳваранги MnO₂ гум мешавад.',
          conclusion: 'Таъсири мутақобилаи атомҳо дар толуол гурӯҳи метилиро ба оксидшавӣ ҳассос месозад.',
          visual: {
            solutionColor: '#d97706',
            solutionOpacity: 0.4,
            hasBubbles: temperatureC >= 95,
            hasPrecipitate: true,
            precipitateColor: '#451a03',
            hasSaltCrystals: true,
            saltColor: '#f8fafc',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#d97706',
          solutionOpacity: 0.4,
          hasBubbles: temperatureC >= 95,
          hasPrecipitate: true,
          precipitateColor: '#451a03',
          hasSaltCrystals: true,
          saltColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Толуол оксид шуда, таҳшини қаҳваранги MnO₂↓ ва бензоати калий ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Толуол дар ҳарорати хона бо KMnO₄ суст реаксия мекунад — то ≥ 75°C гарм созед.',
    };
  }

  // M. Сахароза ё Глюкоза ё Крахмал + Кислотаи сулфат конс. (карбонизатсия / ангиштшавӣ)
  if (
    (has(contents, 'sucrose') || has(contents, 'glucose') || has(contents, 'starch')) &&
    has(contents, 'sulfuric_acid')
  ) {
    const carbName = has(contents, 'sucrose')
      ? 'сахароза'
      : has(contents, 'glucose')
        ? 'глюкоза'
        : 'крахмал';
    const eq = has(contents, 'sucrose')
      ? 'C₁₂H₂₂O₁₁ —(H₂SO₄ конс.)→ 12C↓ (ангишти сиёҳ) + 11H₂O↑ + Q'
      : has(contents, 'glucose')
        ? 'C₆H₁₂O₆ —(H₂SO₄ конс.)→ 6C↓ (ангишти сиёҳ) + 6H₂O↑ + Q'
        : '(C₆H₁₀O₅)ₙ —(H₂SO₄ конс.)→ 6nC↓ (ангишт) + 5nH₂O↑ + Q';

    return {
      reaction: {
        id: 'rx-carbohydrate-dehydration',
        title: `Дегидрататсия (ангиштшавӣ)-и ${carbName} бо H₂SO₄`,
        equation: eq,
        reactantsSummary,
        products: ['Ангишти сиёҳи ковок (C)', 'Буғи об (H₂O↑)', 'Гармии зиёд (Q)'],
        scientificExplanation:
          `Кислотаи сулфати консентронида обро аз молекулаҳои ${carbName} кашида гирифта, онро ба массаи сиёҳи ковоки карбон (ангишт) бо ҷудошавии буғи гарм табдил медиҳад.`,
        conclusion: 'Ин реаксияи классикии обкашии H₂SO₄ аз карбогидратҳо мебошад.',
        visual: {
          solutionColor: '#1e1b18',
          solutionOpacity: 0.9,
          hasBubbles: true,
          bubbleColor: '#94a3b8',
          bubbleIntensity: 0.85,
          hasPrecipitate: true,
          precipitateColor: '#020617',
          hasSolidChunks: true,
          solidColor: '#020617',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        exothermicDeltaC: 45,
      },
      visual: {
        solutionColor: '#1e1b18',
        solutionOpacity: 0.9,
        hasBubbles: true,
        bubbleColor: '#94a3b8',
        bubbleIntensity: 0.85,
        hasPrecipitate: true,
        precipitateColor: '#020617',
        hasSolidChunks: true,
        solidColor: '#020617',
        hasVapor: true,
        vaporColor: '#e2e8f0',
        hasFlame: false,
      },
      statusHint: `Массаи сиёҳи ангишти карбон ва буғи гарм ҳосил шуд!`,
    };
  }

  // N. Сахароза + Cu(OH)₂ (бе ё бо гидролизи HCl)
  if (has(contents, 'sucrose') && has(contents, 'copper_hydroxide')) {
    if (has(contents, 'hydrochloric_acid') && temperatureC >= 75) {
      return {
        reaction: {
          id: 'rx-sucrose-hydrolysis-cu2o',
          title: 'Гидролизи сахароза ва барқароршавии Cu(OH)₂',
          equation: 'C₁₂H₂₂O₁₁ + H₂O —(H⁺, t°)→ C₆H₁₂O₆ + C₆H₁₂O₆ ;  C₆H₁₂O₆ + 2Cu(OH)₂ → Cu₂O↓',
          reactantsSummary,
          products: ['Глюкоза ва фруктоза', 'Таҳшини сурхи хиштии Cu₂O↓'],
          scientificExplanation:
            'Дар ҳузури кислотаи HCl ва гармӣ сахароза гидролиз шуда глюкоза медиҳад ва гурӯҳи алдегидии он мисро то таҳшини сурхи Cu₂O барқарор мекунад.',
          conclusion: 'Гидролизи дисахарид моносахариди барқароркунанда ҳосил намуд.',
          visual: {
            solutionColor: '#38bdf8',
            solutionOpacity: 0.36,
            hasBubbles: true,
            hasPrecipitate: true,
            precipitateColor: '#c2410c',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#38bdf8',
          solutionOpacity: 0.36,
          hasBubbles: true,
          hasPrecipitate: true,
          precipitateColor: '#c2410c',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Баъди гидролизи сахароза таҳшини сурхи хиштии Cu₂O↓ ҳосил шуд!',
      };
    }
    return {
      reaction: {
        id: 'rx-sucrose-cuoh2',
        title: 'Таъсири сахароза бо Cu(OH)₂',
        equation: '2C₁₂H₂₂O₁₁ + Cu(OH)₂ → Сахарати мис(II) (кабуди равшан) + 2H₂O',
        reactantsSummary,
        products: ['Маҳлули кабуди равшани сахарати мис(II)'],
        scientificExplanation:
          'Сахароза гурӯҳи алдегидии озод надорад, бинобар ин бо Cu(OH)₂ танҳо комплекси кабуд месозад ва ҳангоми гармкунӣ (бе кислота) таҳшини сурхи Cu₂O намедиҳад.',
        conclusion: 'Маҳлули кабуди равшан гурӯҳҳои сершумори –OH-ро дар сахароза исбот кард.',
        visual: {
          solutionColor: '#1d4ed8',
          solutionOpacity: 0.82,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#1d4ed8',
        solutionOpacity: 0.82,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Сахарати кабуди равшан ҳосил шуд (барои гидролиз HCl илова кунед).',
    };
  }

  // O. Оби оҳак (Ca(OH)₂) + Сода (NaHCO₃) ё Кислотаҳо
  if (
    has(contents, 'calcium_hydroxide') &&
    (has(contents, 'sodium_bicarbonate') ||
      has(contents, 'citric_acid') ||
      has(contents, 'acetic_acid'))
  ) {
    const isCitric = has(contents, 'citric_acid');
    const isAcetic = has(contents, 'acetic_acid');
    if (isAcetic) {
      return {
        reaction: {
          id: 'rx-lime-acetic',
          title: 'Ҳосилшавии ацетати калсий',
          equation: 'Ca(OH)₂ + 2CH₃COOH → Ca(CH₃COO)₂ (намак) + 2H₂O',
          reactantsSummary,
          products: ['Ацетати калсий (Ca(CH₃COO)₂)', 'Об (H₂O)'],
          scientificExplanation:
            'Кислотаи сирко гидроксиди калсийро безарар карда, намаки ҳалшавандаи ацетати калсийро месозад.',
          conclusion: 'Реаксияи безараргардонӣ бо ҳосилшавии намак анҷом ёфт.',
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0.34,
            hasBubbles: false,
            hasPrecipitate: false,
            hasSaltCrystals: temperatureC >= 70,
            saltColor: '#ffffff',
            hasVapor: temperatureC >= 65,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.34,
          hasBubbles: false,
          hasPrecipitate: false,
          hasSaltCrystals: temperatureC >= 70,
          saltColor: '#ffffff',
          hasVapor: temperatureC >= 65,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Намаки ацетати калсий ва об ҳосил шуд!',
      };
    }

    return {
      reaction: {
        id: isCitric ? 'rx-lime-citrate' : 'rx-lime-carbonate',
        title: isCitric
          ? 'Ҳосилшавии намаки цитрати калсий'
          : 'Тирашавии оби оҳак — таҳшини карбонати калсий (CaCO₃↓)',
        equation: isCitric
          ? '3Ca(OH)₂ + 2C₆H₈O₇ → Ca₃(C₆H₅O₇)₂↓ (намак) + 6H₂O'
          : 'Ca(OH)₂ + NaHCO₃ → CaCO₃↓ (бӯри сафед) + NaOH + H₂O',
        reactantsSummary,
        products: [
          isCitric ? 'Цитрати калсий (таҳшини сафеди кристаллӣ)' : 'Карбонати калсий (таҳшини сафеди CaCO₃↓)',
        ],
        scientificExplanation: isCitric
          ? 'Кислотаи лимӯ бо гидроксиди калсий намаки камҳалшавандаи цитрати калсийро дар шакли кристаллҳои сафед медиҳад.'
          : 'Гидроксиди калсий бо иони карбонат таъсир карда, маҳлулро ширмонанд тира месозад ва таҳшини сафеди CaCO₃ меафтад.',
        conclusion: 'Таҳшини сафеди намаки калсий ҳосил гардид.',
        visual: {
          solutionColor: '#f8fafc',
          solutionOpacity: 0.72,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#ffffff',
          hasSaltCrystals: true,
          saltColor: '#ffffff',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#f8fafc',
        solutionOpacity: 0.72,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#ffffff',
        hasSaltCrystals: true,
        saltColor: '#ffffff',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Маҳлул тира шуда, таҳшини сафеди намаки калсий афтод!',
    };
  }

  // P. Санҷишҳои назоратии устуворӣ: Алканҳо (Метан, Этан, Гексан) ё Бензол + KMnO₄ / Оби бром
  if (
    (has(contents, 'methane') || has(contents, 'ethane') || has(contents, 'hexane') || has(contents, 'benzene')) &&
    (has(contents, 'bromine_water') || has(contents, 'kmno4')) &&
    !has(contents, 'fecl3') &&
    !isIgnited
  ) {
    return {
      reaction: {
        id: 'rx-saturated-control',
        title: 'Санҷиши сифатӣ: Устувории карбогидридҳои сер / ароматӣ',
        equation: 'Алкан (ё Бензол бе катализатор) + Br₂ / KMnO₄ → Реаксия намеравад (ранг боқӣ мемонад)',
        reactantsSummary,
        products: ['Тағйироти химиявӣ нест — ранги реактив беранг намешавад'],
        scientificExplanation:
          'Карбогидридҳои сер (метан, этан, гексан) танҳо пайвандҳои устувори σ доранд ва бензол системаи пӯшидаи ароматӣ дорад. Аз ин рӯ онҳо оби бром ва KMnO₄-ро дар шароити одӣ беранг намекунанд.',
        conclusion: 'Бетағйир мондани ранг набудани пайванди кушодаи дукарата/секаратаро исбот мекунад.',
        visual: baseVisual,
      },
      visual: baseVisual,
      statusHint: 'Исботи илмӣ: ранг беранг намешавад (пайванди носери C=C / C≡C нест)!',
    };
  }

  // Q. Таҷзияи гармии моддаҳои алоҳида (ҳангоми гарм кардан бе оташгиронӣ)
  if (ids.size === 1 && !isIgnited && temperatureC >= 80) {
    const onlyId = contents[0].substanceId;
    if (onlyId === 'copper_hydroxide') {
      return {
        reaction: {
          id: 'rx-cuoh2-thermal-decomp',
          title: 'Таҷзияи гармии гидроксиди мис(II)',
          equation: 'Cu(OH)₂ —(t° ≥ 80°C)→ CuO↓ (таҳшини сиёҳ) + H₂O',
          reactantsSummary,
          products: ['Оксиди мис(II) — таҳшини сиёҳи CuO↓', 'Об (H₂O)'],
          scientificExplanation:
            'Гидроксиди мис(II) асоси ҳалнашавандаи ноустувор ба гармӣ аст: ҳангоми гармкунӣ то ≥ 80°C таҳшини кабуд ба оксиди сиёҳи мис(II) (CuO) ва об таҷзия мешавад.',
          conclusion: 'Тағйирёбии ранг аз кабуд ба сиёҳ таҷзияи термикии Cu(OH)₂-ро исбот кард.',
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0.34,
            hasBubbles: temperatureC >= 98,
            hasPrecipitate: true,
            precipitateColor: '#18181b',
            hasSolidChunks: true,
            solidColor: '#18181b',
            hasVapor: true,
            vaporColor: '#e2e8f0',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0.34,
          hasBubbles: temperatureC >= 98,
          hasPrecipitate: true,
          precipitateColor: '#18181b',
          hasSolidChunks: true,
          solidColor: '#18181b',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Таҷзияи гармӣ: таҳшини кабуди Cu(OH)₂ ба оксиди сиёҳи CuO↓ табдил ёфт!',
      };
    }

    if (onlyId === 'sodium_bicarbonate' && temperatureC >= 85) {
      return {
        reaction: {
          id: 'rx-nahco3-thermal-decomp',
          title: 'Таҷзияи гармии бикарбонати натрий (сода)',
          equation: '2NaHCO₃ —(t°)→ Na₂CO₃ (хокаи сафед) + CO₂↑ + H₂O↑',
          reactantsSummary,
          products: ['Карбонати натрий (Na₂CO₃)', 'Гази карбон (CO₂↑)', 'Буғи об (H₂O↑)'],
          scientificExplanation:
            'Содаи нонпазӣ ҳангоми гармкунӣ ба карбонати натрий, гази карбон ва буғи об таҷзия мешавад.',
          conclusion: 'Ҷудошавии гази сӯзишнашавандаи CO₂↑ тасдиқ гардид.',
          visual: {
            solutionColor: '#eef6ff',
            solutionOpacity: 0,
            hasBubbles: false,
            hasPrecipitate: false,
            hasSolidChunks: true,
            solidColor: '#f8fafc',
            hasVapor: true,
            vaporColor: '#f8fafc',
            hasFlame: false,
            emittedGas: 'co2',
            gasFlammable: false,
            gasColor: '#f8fafc',
          },
        },
        visual: {
          solutionColor: '#eef6ff',
          solutionOpacity: 0,
          hasBubbles: false,
          hasPrecipitate: false,
          hasSolidChunks: true,
          solidColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: false,
          emittedGas: 'co2',
          gasFlammable: false,
          gasColor: '#f8fafc',
        },
        statusHint: 'Сода таҷзия шуда гази сӯзишнашавандаи CO₂↑ ва буғ мебарорад!',
      };
    }
  }

  // R. Сӯхтани УНИВЕРСАЛИИ ДИЛХОҲ МОДДАИ СӮЗАНДА (Сахт, Моеъ ё Газ) — бо гугирдчӯб ё гармии баланд!
  const watchGlassVolatileHeat =
    equipmentId === 'watch_glass' &&
    ids.size === 1 &&
    (isHeating || temperatureC >= 75) &&
    ['methanol', 'ethanol', 'propanol', 'acetone', 'diethyl_ether', 'hexane', 'benzene', 'toluene', 'acetaldehyde'].includes(
      contents[0].substanceId,
    );

  const highAutoIgnition =
    temperatureC >= 200 &&
    (equipmentId === 'watch_glass' || equipmentId === 'test_tube' || equipmentId === 'beaker' || equipmentId === 'mortar_pestle');

  if (isIgnited || watchGlassVolatileHeat || highAutoIgnition) {
    let totalFuelAmount = 0;
    let totalWaterAmount = 0;
    let primaryFuelId: string | null = null;
    let maxFuelWeight = 0;

    for (const c of contents) {
      if (COMBUSTION_PROFILES[c.substanceId]) {
        totalFuelAmount += c.amount;
        if (c.amount > maxFuelWeight) {
          maxFuelWeight = c.amount;
          primaryFuelId = c.substanceId;
        }
      } else if (c.substanceId === 'water' || SUBSTANCE_MAP.get(c.substanceId)?.state === 'Маҳлул') {
        totalWaterAmount += c.amount;
      }
    }

    const totalAmt = contents.reduce((a, c) => a + c.amount, 0);
    const hasCombustibleFuel = primaryFuelId !== null && (totalWaterAmount === 0 || totalFuelAmount / Math.max(1, totalAmt) >= 0.3);

    if (hasCombustibleFuel && primaryFuelId) {
      const f = COMBUSTION_PROFILES[primaryFuelId];
      const sub = SUBSTANCE_MAP.get(primaryFuelId);
      const isSolidFuel = sub?.state === 'Сахт';
      const isGasFuel = sub?.state === 'Газ';
      const gasKind: ReactionVisualEffect['emittedGas'] =
        primaryFuelId === 'acetylene' ||
        primaryFuelId === 'ethylene' ||
        primaryFuelId === 'methane' ||
        primaryFuelId === 'ethane'
          ? primaryFuelId
          : null;

      return {
        reaction: {
          id: `rx-combustion-${primaryFuelId}`,
          experimentId: primaryFuelId === 'ethanol' ? 'exp-ethanol-combustion' : undefined,
          title: `Сӯхтани ${f.name}`,
          equation: f.eq,
          reactantsSummary: [...reactantsSummary, 'Оксигени ҳаво (O₂)'],
          products: isSolidFuel
            ? [
                primaryFuelId === 'sodium_metal' ? 'Пероксид/оксиди натрий (Na₂O₂ / Na₂O)' : 'Хокистару ангишти карбон (C)',
                'Гази карбон (CO₂↑) ва буғи об (H₂O↑)',
                'Гармӣ (Q)',
              ]
            : ['Гази карбон (CO₂↑)', 'Буғи об (H₂O↑)', 'Энергияи гармӣ (Q)'],
          scientificExplanation: `${f.productNote}. Дар рафти сӯхтан пайвандҳои молекулӣ бо оксигени ҳаво оксид шуда, гармӣ, гази карбон ва буғи обро ба вуҷуд меоранд.`,
          conclusion: `Сӯхтани ${f.name} бо алангаи хоси худ ва ҷудошавии гармӣ пурра гузашт.`,
          visual: {
            solutionColor: isGasFuel ? '#eef6ff' : f.isCharredSolid ? '#451a03' : baseVisual.solutionColor,
            solutionOpacity: isGasFuel ? 0 : isSolidFuel && !f.isCharredSolid ? 0 : isSolidFuel ? 0.52 : Math.max(0.28, baseVisual.solutionOpacity),
            hasBubbles: !isGasFuel && !isSolidFuel,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.45,
            hasPrecipitate: Boolean(f.isCharredSolid && primaryFuelId !== 'sodium_metal'),
            precipitateColor: f.ashColor || '#1c1917',
            hasSolidChunks: isSolidFuel || Boolean(f.isCharredSolid),
            solidColor: f.ashColor || baseVisual.solidColor,
            hasVapor: true,
            vaporColor: f.sootSmoke,
            hasFlame: true,
            flameColor: f.flame,
            flameInnerColor: f.flameInner,
            emittedGas: gasKind,
            gasFlammable: Boolean(gasKind),
          },
          exothermicDeltaC: 40,
        },
        visual: {
          solutionColor: isGasFuel ? '#eef6ff' : f.isCharredSolid ? '#451a03' : baseVisual.solutionColor,
          solutionOpacity: isGasFuel ? 0 : isSolidFuel && !f.isCharredSolid ? 0 : isSolidFuel ? 0.52 : Math.max(0.28, baseVisual.solutionOpacity),
          hasBubbles: !isGasFuel && !isSolidFuel,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.45,
          hasPrecipitate: Boolean(f.isCharredSolid && primaryFuelId !== 'sodium_metal'),
          precipitateColor: f.ashColor || '#1c1917',
          hasSolidChunks: isSolidFuel || Boolean(f.isCharredSolid),
          solidColor: f.ashColor || baseVisual.solidColor,
          hasVapor: true,
          vaporColor: f.sootSmoke,
          hasFlame: true,
          flameColor: f.flame,
          flameInnerColor: f.flameInner,
          emittedGas: gasKind,
          gasFlammable: Boolean(gasKind),
        },
        statusHint: `Сӯхтани ${f.name}: ${f.productNote}!`,
      };
    }

    // Агар бо гугирдчӯб санҷида шавад, вале модда сӯзишнашаванда (ё аз ҳад зиёд обдор) бошад:
    if (isIgnited) {
      const onlyId = contents[0]?.substanceId;
      const reason =
        (onlyId && NON_COMBUSTIBLE_REASONS[onlyId]) ||
        'Омехта дорои миқдори зиёди об ё моддаи сӯзишнашаванда мебошад — оташ намегирад ва алангаи гугирдчӯб хомӯш мешавад.';
      return {
        reaction: {
          id: `rx-non-flammable-${onlyId || 'mix'}`,
          title: 'Санҷиши сӯхтан: Модда намесӯзад',
          equation: 'Моддаи сӯзишнашаванда + Гугирдчӯб (O₂) → Оташгирӣ ба амал намеояд',
          reactantsSummary,
          products: ['Аланга пайдо намешавад (моддаи сӯзишнашаванда)'],
          scientificExplanation: reason,
          conclusion: reason,
          visual: baseVisual,
        },
        visual: baseVisual,
        statusHint: reason,
      };
    }
  }

  // S. Ангиштшавии карбогидратҳо дар ҳарорати хеле баланд (>165°C) бе гугирдчӯб
  if (
    (has(contents, 'glucose') || has(contents, 'sucrose') || has(contents, 'starch')) &&
    temperatureC >= 165 &&
    !has(contents, 'water')
  ) {
    const carbName = has(contents, 'sucrose') ? 'сахароза' : has(contents, 'glucose') ? 'глюкоза' : 'крахмал';
    return {
      reaction: {
        id: 'rx-carbohydrate-pyrolysis',
        title: `Карамелшавӣ ва ангиштшавии гармии ${carbName}`,
        equation: 'Карбогидрат —(t° ≥ 165°C)→ C (ангишт) + H₂O↑ + дуди карамел',
        reactantsSummary,
        products: ['Ангишти сиёҳи карбон (C)', 'Буғи об (H₂O↑)'],
        scientificExplanation: `Дар ҳарорати ≥ 165°C ${carbName} бе дастрасии шӯъла таҷзияи термикӣ (пиролиз) шуда, карамели қаҳваранг ва баъдан ангишти сиёҳ медиҳад.`,
        conclusion: 'Таҷзияи гармии карбогидрат карбон ва обро исбот кард.',
        visual: {
          solutionColor: '#78350f',
          solutionOpacity: 0.85,
          hasBubbles: true,
          bubbleColor: '#d97706',
          bubbleIntensity: 0.4,
          hasPrecipitate: true,
          precipitateColor: '#1c1917',
          hasSolidChunks: true,
          solidColor: '#1c1917',
          hasVapor: true,
          vaporColor: '#cbd5e1',
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#78350f',
        solutionOpacity: 0.85,
        hasBubbles: true,
        bubbleColor: '#d97706',
        bubbleIntensity: 0.4,
        hasPrecipitate: true,
        precipitateColor: '#1c1917',
        hasSolidChunks: true,
        solidColor: '#1c1917',
        hasVapor: true,
        vaporColor: '#cbd5e1',
        hasFlame: false,
      },
      statusHint: `${carbName} дар ҳарорати баланд карамел ва ангишти сиёҳ шуд!`,
    };
  }

  // T. Ҷӯшиши тозаи физикӣ (масалан об дар ≥100°C)
  if (ids.size === 1 && baseVisual.hasBubbles && SUBSTANCE_MAP.get(contents[0].substanceId)?.state !== 'Газ') {
    const sub = SUBSTANCE_MAP.get(contents[0].substanceId);
    if (sub && sub.boilingPointC !== null && temperatureC >= sub.boilingPointC) {
      return {
        reaction: null,
        visual: baseVisual,
        statusHint: `${sub.name} дар ҳарорати ${Math.round(temperatureC)}°C меҷӯшад ва буғ (${sub.formula}↑) мебарорад. Бо «Гугирдчӯб» сӯзонидани онро санҷед!`,
      };
    }
  }

  // 10b. Агар танҳо гази сӯзанда дар зарф бе сӯхтан бошад -> ба найчаи газгузар равон мешавад
  if (
    (has(contents, 'acetylene') || has(contents, 'ethylene') || has(contents, 'methane') || has(contents, 'ethane')) &&
    baseVisual.solutionOpacity === 0
  ) {
    const gasKind = has(contents, 'acetylene')
      ? 'acetylene'
      : has(contents, 'ethylene')
        ? 'ethylene'
        : has(contents, 'ethane')
          ? 'ethane'
          : 'methane';
    return {
      reaction: null,
      visual: {
        ...baseVisual,
        solutionOpacity: 0,
        hasVapor: true,
        vaporColor: '#f8fafc',
        emittedGas: gasKind,
        gasFlammable: true,
      },
      statusHint: 'Дар зарф гази сӯзанда мавҷуд аст. Бо «Гугирдчӯб» ё «Найчаи газгузар» сӯзонидани онро санҷед!',
    };
  }

  return {
    reaction: null,
    visual: baseVisual,
    statusHint:
      contents.length === 1
        ? 'Моддаи дуюмро илова кунед, гарм намоед ё бо «Гугирдчӯб» сӯхтанашро санҷед.'
        : 'Омехта омода аст. Кӯшиш кунед омехта намоед, гарм кунед ё бо «Гугирдчӯб» санҷед.',
  };
}
