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

export function blendContentsVisual(
  contents: VesselContent[],
  temperatureC: number,
): ReactionVisualEffect {
  if (contents.length === 0) {
    return {
      solutionColor: '#93c5fd',
      solutionOpacity: 0,
      hasBubbles: false,
      hasPrecipitate: false,
      hasVapor: false,
      hasFlame: false,
    };
  }

  let r = 0;
  let g = 0;
  let b = 0;
  let totalWeight = 0;
  let maxOpacity = 0.25;
  let minBoiling = 999;

  for (const item of contents) {
    const sub = SUBSTANCE_MAP.get(item.substanceId);
    if (!sub) continue;
    const hex = sub.colorHex.replace('#', '');
    const cr = parseInt(hex.substring(0, 2), 16);
    const cg = parseInt(hex.substring(2, 4), 16);
    const cb = parseInt(hex.substring(4, 6), 16);
    const w = Math.max(1, item.amount);
    r += cr * w;
    g += cg * w;
    b += cb * w;
    totalWeight += w;
    maxOpacity = Math.max(maxOpacity, sub.opacity);
    if (sub.boilingPointC !== null && sub.boilingPointC > 0) {
      minBoiling = Math.min(minBoiling, sub.boilingPointC);
    }
  }

  const avgR = Math.round(r / Math.max(1, totalWeight));
  const avgG = Math.round(g / Math.max(1, totalWeight));
  const avgB = Math.round(b / Math.max(1, totalWeight));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  const solutionColor = `#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`;

  const isBoiling = temperatureC >= minBoiling;
  const hasVapor = temperatureC >= Math.min(60, minBoiling * 0.75);

  return {
    solutionColor,
    solutionOpacity: Math.min(0.92, maxOpacity),
    hasBubbles: isBoiling,
    bubbleColor: '#e2e8f0',
    bubbleIntensity: isBoiling ? 0.65 : 0,
    hasPrecipitate: false,
    hasVapor,
    vaporColor: '#e2e8f0',
    hasFlame: false,
  };
}

export interface EvaluateReactionInput {
  equipmentId: EquipmentId;
  contents: VesselContent[];
  temperatureC: number;
  isHeating: boolean;
  isMixed: boolean;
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
  isMixed,
}: EvaluateReactionInput): EvaluatedState {
  const baseVisual = blendContentsVisual(contents, temperatureC);
  if (contents.length === 0) {
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Зарф холӣ аст. Модда илова кунед.',
    };
  }

  const ids = getIds(contents);
  const reactantsSummary = contents.map(formatReactant);

  // 1. Дистилятсияи этанол + об (Experiment 8)
  if (
    equipmentId === 'distillation_apparatus' &&
    has(contents, 'ethanol') &&
    has(contents, 'water')
  ) {
    if (temperatureC >= 78) {
      return {
        reaction: {
          id: 'rx-distillation-ethanol-water',
          experimentId: 'exp-distillation',
          title: 'Дистилятсияи омехтаи этанол ва об',
          equation: 'C₂H₅OH(моеъ, 78.4°C) + H₂O(моеъ, 100°C) → C₂H₅OH(дистилят) + H₂O',
          reactantsSummary,
          products: ['Дистиляти этаноли тоза (C₂H₅OH)', 'Оби боқимонда дар колба (H₂O)'],
          scientificExplanation:
            'Ҳарорати ҷӯшиши этанол (78.4°C) нисбат ба об (100°C) пасттар аст. Ҳангоми гарм кардан дар 78–85°C буғи этанол бартарӣ дошта, дар конденсатори Либих хунук шуда, ба колбаи қабулкунанда ҷамъ мешавад.',
          conclusion:
            'Тавассути дистилятсияи одӣ этанол аз об бо самаранокии баланд ҷудо карда шуд.',
          visual: {
            solutionColor: '#bae6fd',
            solutionOpacity: 0.45,
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.85,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#e0f2fe',
            hasFlame: false,
            distillateCollected: true,
            distillateColor: '#e0f2fe',
          },
        },
        visual: {
          solutionColor: '#bae6fd',
          solutionOpacity: 0.45,
          hasBubbles: true,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.85,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#e0f2fe',
          hasFlame: false,
          distillateCollected: true,
          distillateColor: '#e0f2fe',
        },
        statusHint: 'Дистилятсия фаъол аст: буғи этанол конденсатсия шуда ҷамъ мешавад.',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои оғози дистилятсия ҳароратро то ≥ 78°C гарм кунед.',
    };
  }

  // 2. Эстерификатсия (Experiment 3): acetic_acid + ethanol (+ optional sulfuric_acid)
  if (has(contents, 'acetic_acid') && has(contents, 'ethanol')) {
    if (temperatureC >= 70 && isMixed) {
      const hasCat = has(contents, 'sulfuric_acid');
      return {
        reaction: {
          id: 'rx-esterification',
          experimentId: 'exp-esterification',
          title: 'Реаксияи эстерификатсия (ҳосилшавии этилацетат)',
          equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
          reactantsSummary,
          products: [
            'Этилацетат (CH₃COOC₂H₅) — эфири мураккаби хушбӯй',
            'Об (H₂O)',
          ],
          scientificExplanation: hasCat
            ? 'Дар ҳузури катализатори H₂SO₄ ва гармии 70°C+ гурӯҳи гидроксилии кислота бо гидрогени спирт об ҷудо карда, эфири мураккаби этилацетатро бо бӯйи мевагӣ ҳосил мекунанд.'
            : 'Гармкунӣ ва омехта кардан реаксияи эстерификатсияро суръат мебахшад (бо иловаи H₂SO₄ ҳосил боз ҳам баландтар мешавад).',
          conclusion:
            'Реаксияи байни кислотаи сирко ва этанол эфири мураккаби этилацетат ва обро ба вуҷуд овард.',
          visual: {
            solutionColor: '#fef3c7',
            solutionOpacity: 0.52,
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
          solutionOpacity: 0.52,
          hasBubbles: true,
          bubbleColor: '#fef9c3',
          bubbleIntensity: 0.55,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#fefce8',
          hasFlame: false,
        },
        statusHint: 'Этилацетат (бӯйи мевагӣ) ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint: 'Барои эстерификатсия моддаҳоро омехта кунед ва то ≥ 70°C гарм созед.',
    };
  }

  // 3. Оксидшавии этанол бо CuO (Experiment 2)
  if (has(contents, 'ethanol') && has(contents, 'copper_oxide')) {
    if (temperatureC >= 78) {
      return {
        reaction: {
          id: 'rx-ethanol-cuo',
          experimentId: 'exp-ethanol-oxidation',
          title: 'Оксидшавии этанол бо оксиди мис(II)',
          equation: 'C₂H₅OH + CuO → CH₃CHO + Cu↓ + H₂O',
          reactantsSummary,
          products: [
            'Ацетальдегид (CH₃CHO)',
            'Миси холиси сурх (Cu)',
            'Об (H₂O)',
          ],
          scientificExplanation:
            'Ҳангоми гарм кардан оксиди сиёҳи мис(II) этанолро то ацетальдегид оксид намуда, худаш то миси металлии сурхи тобон барқарор мешавад.',
          conclusion:
            'Оксидшавии спирти якумин бо CuO боиси ҳосил шудани алдегид ва тағйири ранги сиёҳ ба сурхи мисӣ гардид.',
          visual: {
            solutionColor: '#e0f2fe',
            solutionOpacity: 0.45,
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.6,
            hasPrecipitate: true,
            precipitateColor: '#b45309',
            hasVapor: true,
            vaporColor: '#e0f2fe',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#e0f2fe',
          solutionOpacity: 0.45,
          hasBubbles: true,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.6,
          hasPrecipitate: true,
          precipitateColor: '#b45309',
          hasVapor: true,
          vaporColor: '#e0f2fe',
          hasFlame: false,
        },
        statusHint: 'Оксидшавӣ гузашт: ацетальдегид ва миси сурх (Cu) ҳосил шуд.',
      };
    }
    return {
      reaction: null,
      visual: { ...baseVisual, hasPrecipitate: true, precipitateColor: '#1e293b' },
      statusHint: 'Барои оксидшавии этанол бо CuO ҳароратро то ≥ 78°C гарм кунед.',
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
          equation: 'C₆H₁₂O₆ + 2Cu(OH)₂ → C₆H₁₂O₇ + Cu₂O↓ + 2H₂O',
          reactantsSummary,
          products: [
            'Кислотаи глюкон (C₆H₁₂O₇)',
            'Оксиди мис(I) — таҳшини сурхи хиштӣ (Cu₂O↓)',
            'Об (H₂O)',
          ],
          scientificExplanation:
            'Ҳангоми гарм кардан гурӯҳи алдегидии глюкоза миси(II)-ро то миси(I) барқарор мекунад, ки дар шакли таҳшини сурхи хиштии Cu₂O ба таги пробирка менишинад.',
          conclusion:
            'Таҳшини сурхи хиштии Cu₂O мавҷудияти гурӯҳи алдегидиро дар молекулаи глюкоза исбот намуд.',
          visual: {
            solutionColor: '#0ea5e9',
            solutionOpacity: 0.42,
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
          solutionColor: '#0ea5e9',
          solutionOpacity: 0.42,
          hasBubbles: true,
          bubbleColor: '#bae6fd',
          bubbleIntensity: 0.35,
          hasPrecipitate: true,
          precipitateColor: '#c2410c',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        statusHint: 'Таҳшини сурхи хиштии Cu₂O ҳосил шуд!',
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
            'Дар ҳарорати хона глюкоза ҳамчун спирти бисёратома бо Cu(OH)₂ пайваст шуда, маҳлули шаффофи кабуди дурахшон месозад. Барои ҳосил шудани таҳшини сурхи Cu₂O маҳлулро то 80°C гарм кунед.',
          conclusion:
            'Маҳлули кабуди равшан хосияти спирти бисёратомаи глюкозаро тасдиқ кард.',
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
        statusHint: 'Комплекси кабуди равшан ҳосил шуд. Акнун барои таҳшини Cu₂O гарм кунед (≥75°C)!',
      };
    }
    return {
      reaction: null,
      visual: { ...baseVisual, solutionColor: '#0284c7', solutionOpacity: 0.8 },
      statusHint: 'Глюкоза ва Cu(OH)₂ омодаанд. Омехта кунед ва баъдан гарм созед.',
    };
  }

  // 5. Муайян кардани пайванди дукарата дар этилен ё ацетилен (Experiment 4)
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
            solutionColor: '#e2e8f0',
            solutionOpacity: 0.3,
            hasBubbles: true,
            bubbleColor: '#f8fafc',
            bubbleIntensity: 0.45,
            hasPrecipitate: false,
            hasVapor: false,
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#e2e8f0',
          solutionOpacity: 0.3,
          hasBubbles: true,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.45,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
        statusHint: 'Оби бром пурра беранг шуд — пайванди носер муайян гардид!',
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
            solutionOpacity: 0.45,
            hasBubbles: temperatureC >= 95,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#f8fafc',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#fef9c3',
          solutionOpacity: 0.45,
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
            solutionOpacity: 0.9,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: 0.75,
            hasPrecipitate: true,
            precipitateColor: '#f1f5f9',
            hasVapor: true,
            vaporColor: '#ffffff',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#f8fafc',
          solutionOpacity: 0.9,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 0.75,
          hasPrecipitate: true,
          precipitateColor: '#f1f5f9',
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
            solutionOpacity: 0.55,
            hasBubbles: true,
            bubbleColor: '#fef3c7',
            bubbleIntensity: 0.6,
            hasPrecipitate: false,
            hasVapor: true,
            vaporColor: '#fef3c7',
            hasFlame: false,
          },
        },
        visual: {
          solutionColor: '#fde68a',
          solutionOpacity: 0.55,
          hasBubbles: true,
          bubbleColor: '#fef3c7',
          bubbleIntensity: 0.6,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#fef3c7',
          hasFlame: false,
        },
        statusHint: 'Бромбензол ва гази HBr ҳосил шуд!',
      };
    }
    return {
      reaction: null,
      visual: baseVisual,
      statusHint:
        'Бензол бе катализатор бо бром реаксия намекунад! FeCl₃ илова карда, то ≥ 45°C гарм созед.',
    };
  }

  // 8b. Карбиди калсий + Об -> Ҳосилшавии ацетилен
  if (has(contents, 'calcium_carbide') && has(contents, 'water')) {
    if (has(contents, 'bromine_water')) {
      return {
        reaction: {
          id: 'rx-carbide-water-br2',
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
            solutionOpacity: 0.68,
            hasBubbles: true,
            bubbleColor: '#ffffff',
            bubbleIntensity: 0.9,
            hasPrecipitate: true,
            precipitateColor: '#e2e8f0',
            hasVapor: true,
            vaporColor: '#f8fafc',
            hasFlame: false,
          },
          exothermicDeltaC: 18,
        },
        visual: {
          solutionColor: '#f1f5f9',
          solutionOpacity: 0.68,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 0.9,
          hasPrecipitate: true,
          precipitateColor: '#e2e8f0',
          hasVapor: true,
          vaporColor: '#f8fafc',
          hasFlame: false,
        },
        statusHint: 'Ацетилен ҷудо шуда, оби бромро беранг кард!',
      };
    }

    return {
      reaction: {
        id: 'rx-calcium-carbide-water',
        title: 'Ҳосилшавии ацетилен аз карбиди калсий',
        equation: 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂↓ + Q',
        reactantsSummary,
        products: [
          'Гази ацетилен (C₂H₂↑)',
          'Гидроксиди калсий (Ca(OH)₂ — маҳлули ширмонанди сафед)',
        ],
        scientificExplanation:
          'Карбиди калсий бо об фавран ба реаксияи гидролиз дохил шуда, гази беранги ацетиленро бо ҳубобчаҳои зиёд ва ҷудошавии гармӣ хориҷ мекунад; дар зарф суспензияи сафеди Ca(OH)₂ боқӣ мемонад.',
        conclusion:
          'Гидролизи карбиди калсий усули асосии лаборатории ба даст овардани ацетилен мебошад.',
        visual: {
          solutionColor: '#e2e8f0',
          solutionOpacity: 0.78,
          hasBubbles: true,
          bubbleColor: '#ffffff',
          bubbleIntensity: 0.95,
          hasPrecipitate: true,
          precipitateColor: '#f8fafc',
          hasVapor: true,
          vaporColor: '#f1f5f9',
          hasFlame: false,
        },
        exothermicDeltaC: 20,
      },
      visual: {
        solutionColor: '#e2e8f0',
        solutionOpacity: 0.78,
        hasBubbles: true,
        bubbleColor: '#ffffff',
        bubbleIntensity: 0.95,
        hasPrecipitate: true,
        precipitateColor: '#f8fafc',
        hasVapor: true,
        vaporColor: '#f1f5f9',
        hasFlame: false,
      },
      statusHint: 'Реаксияи бошиддат: гази ацетилен (C₂H₂↑) ва Ca(OH)₂ ҳосил шуда истодаанд!',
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
          solutionColor: '#6b21a8',
          solutionOpacity: 0.9,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#6b21a8',
        solutionOpacity: 0.9,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ранги бунафши тира пайдо шуд — гурӯҳи фенолӣ муайян гардид!',
    };
  }

  // 10. Сӯхтани этанол ё метанол (Experiment 1)
  if (
    (has(contents, 'ethanol') || has(contents, 'methanol') || has(contents, 'propanol')) &&
    ids.size === 1 &&
    (isHeating || temperatureC >= 75)
  ) {
    const isMeth = has(contents, 'methanol');
    const isProp = has(contents, 'propanol');
    const name = isMeth ? 'метанол' : isProp ? 'пропанол' : 'этанол';
    const eq = isMeth
      ? '2CH₃OH + 3O₂ → 2CO₂ + 4H₂O + Q'
      : isProp
        ? '2C₃H₇OH + 9O₂ → 6CO₂ + 8H₂O + Q'
        : 'C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O + Q';
    return {
      reaction: {
        id: `rx-combustion-${name}`,
        experimentId: has(contents, 'ethanol') ? 'exp-ethanol-combustion' : undefined,
        title: `Сӯхтани ${name}`,
        equation: eq,
        reactantsSummary: [...reactantsSummary, 'Оксигени ҳаво (O₂)'],
        products: ['Гази карбон (CO₂)', 'Буғи об (H₂O)', 'Энергияи гармӣ (Q)'],
        scientificExplanation: `Ҳангоми расидан ба ҳарорати алангагирӣ ${name} бо оксигени ҳаво ба пуррагӣ оксид шуда, бо алангаи кабуди тоза месӯзад.`,
        conclusion: `Сӯхтани пурраи ${name} гази карбон, буғи об ва гармӣ ҳосил мекунад.`,
        visual: {
          solutionColor: '#bae6fd',
          solutionOpacity: 0.35,
          hasBubbles: true,
          bubbleColor: '#e0f2fe',
          bubbleIntensity: 0.4,
          hasPrecipitate: false,
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: true,
          flameColor: '#38bdf8',
        },
      },
      visual: {
        solutionColor: '#bae6fd',
        solutionOpacity: 0.35,
        hasBubbles: true,
        bubbleColor: '#e0f2fe',
        bubbleIntensity: 0.4,
        hasPrecipitate: false,
        hasVapor: true,
        vaporColor: '#e2e8f0',
        hasFlame: true,
        flameColor: '#38bdf8',
      },
      statusHint: `Сӯхтани ${name} бо алангаи кабуди равшан идома дорад!`,
    };
  }

  // EXTRA BONUS REACTIONS FOR SANDBOX DISCOVERY!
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
          solutionOpacity: 0.88,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#1d4ed8',
        solutionOpacity: 0.88,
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
    has(contents, 'copper_hydroxide') &&
    temperatureC >= 65
  ) {
    const isForm = has(contents, 'formaldehyde');
    const isAcid = has(contents, 'formic_acid');
    return {
      reaction: {
        id: 'rx-aldehyde-cuoh2',
        title: 'Реаксияи сифатии гурӯҳи алдегидӣ бо Cu(OH)₂',
        equation: isForm
          ? 'HCHO + 4Cu(OH)₂ → CO₂↑ + 2Cu₂O↓ + 5H₂O'
          : isAcid
            ? 'HCOOH + 2Cu(OH)₂ → CO₂↑ + Cu₂O↓ + 3H₂O'
            : 'CH₃CHO + 2Cu(OH)₂ → CH₃COOH + Cu₂O↓ + 2H₂O',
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
          solutionOpacity: 0.45,
          hasBubbles: isForm || isAcid,
          bubbleColor: '#f8fafc',
          bubbleIntensity: 0.6,
          hasPrecipitate: true,
          precipitateColor: '#c2410c',
          hasVapor: true,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#38bdf8',
        solutionOpacity: 0.45,
        hasBubbles: isForm || isAcid,
        bubbleColor: '#f8fafc',
        bubbleIntensity: 0.6,
        hasPrecipitate: true,
        precipitateColor: '#c2410c',
        hasVapor: true,
        vaporColor: '#e2e8f0',
        hasFlame: false,
      },
      statusHint: 'Таҳшини сурхи хиштии Cu₂O ҳосил шуд!',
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
          solutionOpacity: 0.65,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#ffffff',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#f1f5f9',
        solutionOpacity: 0.65,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#ffffff',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Таҳшини сафеди 2,4,6-трибромфенол ҳосил шуд!',
    };
  }

  // D. Этилен / Ацетилен / Этанол + KMnO₄
  if ((has(contents, 'ethylene') || has(contents, 'acetylene')) && has(contents, 'kmno4')) {
    return {
      reaction: {
        id: 'rx-alkene-kmno4',
        title: 'Оксидшавии карбогидридҳои носер бо KMnO₄ (реаксияи Вагнер)',
        equation: '3CH₂=CH₂ + 2KMnO₄ + 4H₂O → 3HO–CH₂–CH₂–OH + 2MnO₂↓ + 2KOH',
        reactantsSummary,
        products: ['Этиленгликол', 'Диоксиди манган (таҳшини қаҳваранги MnO₂↓)'],
        scientificExplanation:
          'Перманганати калий пайванди дукаратаи алкенро оксид намуда, худаш то MnO₂ барқарор мешавад ва ранги бунафш гум мешавад.',
        conclusion: 'Берангшавии KMnO₄ мавҷудияти пайванди носерро исбот кард.',
        visual: {
          solutionColor: '#a16207',
          solutionOpacity: 0.5,
          hasBubbles: false,
          hasPrecipitate: true,
          precipitateColor: '#451a03',
          hasVapor: false,
          hasFlame: false,
        },
      },
      visual: {
        solutionColor: '#a16207',
        solutionOpacity: 0.5,
        hasBubbles: false,
        hasPrecipitate: true,
        precipitateColor: '#451a03',
        hasVapor: false,
        hasFlame: false,
      },
      statusHint: 'Ранги бунафши KMnO₄ беранг шуда, таҳшини MnO₂ афтод!',
    };
  }

  // E. Безараргардонии кислотаҳои органикӣ бо NaOH
  if (
    (has(contents, 'acetic_acid') || has(contents, 'formic_acid') || has(contents, 'citric_acid')) &&
    has(contents, 'naoh')
  ) {
    const acidName = has(contents, 'acetic_acid')
      ? 'Кислотаи сирко'
      : has(contents, 'formic_acid')
        ? 'Кислотаи формиат'
        : 'Кислотаи лимӯ';
    const eq = has(contents, 'acetic_acid')
      ? 'CH₃COOH + NaOH → CH₃COONa + H₂O'
      : has(contents, 'formic_acid')
        ? 'HCOOH + NaOH → HCOONa + H₂O'
        : 'C₆H₈O₇ + 3NaOH → Na₃C₆H₅O₇ + 3H₂O';
    return {
      reaction: {
        id: 'rx-acid-base',
        title: `Безараргардонии ${acidName} бо ишқор`,
        equation: eq,
        reactantsSummary,
        products: ['Намаки органикии натрий', 'Об (H₂O)', 'Гармии реаксия'],
        scientificExplanation:
          'Кислотаи карбонӣ бо гидроксиди натрий ба реаксияи безараргардонӣ ворид шуда, намаки ҳалшаванда ва об ҳосил мекунад.',
        conclusion: 'Реаксияи безараргардонӣ бо ҷудошавии гармии сабук анҷом ёфт.',
        visual: {
          solutionColor: '#e0f2fe',
          solutionOpacity: 0.42,
          hasBubbles: false,
          hasPrecipitate: false,
          hasVapor: temperatureC > 55,
          vaporColor: '#e2e8f0',
          hasFlame: false,
        },
        exothermicDeltaC: 12,
      },
      visual: {
        solutionColor: '#e0f2fe',
        solutionOpacity: 0.42,
        hasBubbles: false,
        hasPrecipitate: false,
        hasVapor: temperatureC > 55,
        vaporColor: '#e2e8f0',
        hasFlame: false,
      },
      statusHint: 'Реаксияи безараргардонӣ ба анҷом расид (намак ва об ҳосил шуд).',
    };
  }

  return {
    reaction: null,
    visual: baseVisual,
    statusHint:
      contents.length === 1
        ? 'Моддаи дуюмро илова кунед ё ҳароратро тағйир диҳед.'
        : 'Омехта омода аст. Кӯшиш кунед омехта намоед, гарм кунед ё реактиви ташхисӣ илова кунед.',
  };
}
