export type NavSection =
  | 'home'
  | 'lab'
  | 'video-lessons'
  | 'experiments'
  | 'substances'
  | 'equipment'
  | 'my-experiments'
  | 'theory'
  | 'quiz'
  | 'settings';

export type EquipmentId =
  | 'test_tube'
  | 'erlenmeyer_flask'
  | 'round_bottom_flask'
  | 'volumetric_flask'
  | 'beaker'
  | 'pipette'
  | 'burette'
  | 'funnel'
  | 'retort_stand'
  | 'alcohol_burner'
  | 'condenser'
  | 'thermometer'
  | 'watch_glass'
  | 'electronic_balance'
  | 'mortar_pestle'
  | 'microscope'
  | 'distillation_apparatus'
  | 'filtration_apparatus'
  | 'gas_delivery_tube'
  | 'matchstick'
  | 'separatory_funnel'
  | 'water_bath';

export type EquipmentCategory =
  | 'Зарфҳои шишагӣ'
  | 'Асбобҳои ченакӣ'
  | 'Гармкунӣ ва хунуккунӣ'
  | 'Таҷҳизоти ёрирасон ва дастгоҳҳо';

export interface EquipmentSpec {
  id: EquipmentId;
  name: string;
  englishName: string;
  category: EquipmentCategory;
  capacityMl: number;
  description: string;
  uses: string[];
  material: string;
  isContainer: boolean;
  isHeater: boolean;
  isSensor: boolean;
  isBalance: boolean;
  defaultScale: number;
  maxTempC: number;
}

export type SubstanceGroup =
  | 'Спиртҳо'
  | 'Кислотаҳои органикӣ'
  | 'Карбогидридҳо'
  | 'Алдегидҳо ва кетонҳо'
  | 'Дигар моддаҳо'
  | 'Реактивҳои ташхисӣ';

export type PhysicalState = 'Моеъ' | 'Сахт' | 'Газ' | 'Маҳлул';
export type HazardLevel = 'Паст' | 'Миёна' | 'Баланд';

export interface ChemicalSubstance {
  id: string;
  name: string;
  formula: string;
  molarMass: number; // g/mol
  group: SubstanceGroup;
  classLabel: string;
  state: PhysicalState;
  colorHex: string;
  opacity: number;
  boilingPointC: number | null;
  meltingPointC: number | null;
  densityGPerMl: number;
  physicalProperties: string;
  chemicalProperties: string;
  hazardLevel: HazardLevel;
  safetyPrecautions: string;
  flammable: boolean;
}

export interface VesselContent {
  substanceId: string;
  amount: number; // mL for liquids/solutions/gases, g for solids
  unit: 'мл' | 'г';
}

export interface ReactionVisualEffect {
  solutionColor: string;
  solutionOpacity: number;
  hasBubbles: boolean;
  bubbleColor?: string;
  bubbleIntensity?: number; // 0..1
  hasPrecipitate: boolean;
  precipitateColor?: string;
  hasSolidChunks?: boolean;
  solidColor?: string;
  hasSaltCrystals?: boolean;
  saltColor?: string;
  hasSilverMirror?: boolean;
  hasVapor: boolean;
  vaporColor?: string;
  hasFlame: boolean;
  flameColor?: string;
  flameInnerColor?: string;
  distillateCollected?: boolean;
  distillateColor?: string;
  emittedGas?: 'acetylene' | 'ethylene' | 'methane' | 'ethane' | 'hydrogen' | 'co2' | 'hbr' | 'vapor' | null;
  gasFlammable?: boolean;
  gasColor?: string;
}

export interface ReactionResult {
  id: string;
  title: string;
  equation: string;
  reactantsSummary: string[];
  products: string[];
  scientificExplanation: string;
  conclusion: string;
  visual: ReactionVisualEffect;
  exothermicDeltaC?: number;
  minTempC?: number;
  requiresHeat?: boolean;
  requiresMix?: boolean;
  experimentId?: string;
}

export interface BenchAdditionEffect {
  color: string;
  isSolid: boolean;
  timestamp: number;
}

export interface BenchItem {
  instanceId: string;
  equipmentId: EquipmentId;
  label: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  contents: VesselContent[];
  temperatureC: number;
  isHeating: boolean; // Burner ON or heating mantle ON
  isIgnited?: boolean; // Lit with matchstick (gas delivery tube tip, matchstick, flammable vessel)
  isMixed: boolean;
  stirringProgress: number;
  connectedToId?: string; // e.g., burner linked to flask, gas_delivery_tube linked to flask, thermometer linked to flask
  activeReaction: ReactionResult | null;
  reactionCompleted: boolean;
  lastAdded?: BenchAdditionEffect;
}

export type ExperimentCategory =
  | 'Сӯхтан ва оксидшавӣ'
  | 'Реаксияҳои синтез'
  | 'Реаксияҳои сифатӣ'
  | 'Ҷудокунӣ ва тозакунӣ'
  | 'Карбогидридҳо ва ароматҳо';

export interface ExperimentStep {
  id: number;
  instruction: string;
  hint: string;
}

export interface ExperimentPresetItem {
  equipmentId: EquipmentId;
  position: [number, number, number];
  initialContents?: VesselContent[];
  connectToIndex?: number;
}

export interface ExperimentDefinition {
  id: string;
  number: number;
  title: string;
  category: ExperimentCategory;
  difficulty: 'Осон' | 'Миёна' | 'Мураккаб';
  durationMinutes: number;
  objective: string;
  requiredEquipment: EquipmentId[];
  requiredSubstances: { substanceId: string; amount: number; unit: 'мл' | 'г' }[];
  steps: ExperimentStep[];
  equation: string;
  expectedResult: string;
  scientificConclusion: string;
  animationNotes: string;
  triggerTempC: number;
  requiresHeat: boolean;
  requiresMix: boolean;
  presetBench: ExperimentPresetItem[];
}

export interface SavedExperiment {
  id: string;
  savedAt: string;
  title: string;
  experimentId?: string;
  reactants: { name: string; formula: string; amount: number; unit: 'мл' | 'г' }[];
  products: string[];
  equation: string;
  temperatureC: number;
  scientificExplanation: string;
  conclusion: string;
  equipmentUsed: string[];
  notes?: string;
}

export interface TheoryTopic {
  id: string;
  title: string;
  subtitle: string;
  classFormula: string;
  summary: string;
  keyPoints: string[];
  examples: { name: string; formula: string; note: string }[];
  keyReactions: { title: string; equation: string }[];
  relatedExperimentId?: string;
}

export interface QuizQuestion {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AppSettings {
  highQuality3D: boolean;
  shadowsEnabled: boolean;
  snapToGrid: boolean;
  temperatureUnit: 'C' | 'K';
  soundEnabled: boolean;
  showLabels3D: boolean;
}

export type VideoLessonCategory = 'Карбогидрогенҳо' | 'Гурӯҳҳои функсионалӣ';

export interface VideoStageVesselState {
  equipmentId: EquipmentId;
  label: string;
  position: [number, number, number];
  scale?: number;
  fillRatio: number;
  temperatureC: number;
  isHeating?: boolean;
  isIgnited?: boolean;
  isMixed?: boolean;
  visual: ReactionVisualEffect;
}

export interface VideoPourCue {
  targetVesselIndex: number; // 0 = primary vessel, 1 = proof/halogenation vessel
  reagentLabel: string;
  color: string;
  isSolid: boolean;
  startSec: number;
  endSec: number;
}

export interface VideoMatchstickCue {
  targetPos: [number, number, number];
  startSec: number;
  endSec: number;
}

export interface VideoLessonChapter {
  id: number;
  startSec: number;
  endSec: number;
  title: string;
  teacherSpeech: string;
  equation: string;
  proofBadge?: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  primaryVessel: VideoStageVesselState;
  secondaryVessel?: VideoStageVesselState;
  hasBurnerUnderPrimary?: boolean;
  burnerOn?: boolean;
  hasGasTubeOnPrimary?: boolean;
  gasTubeIgnited?: boolean;
  gasTubeEmittedGas?: ReactionVisualEffect['emittedGas'];
  gasTubeFlammable?: boolean;
  gasTubeFlameColor?: string;
  gasTubeFlameInnerColor?: string;
  gasTubeSmokeColor?: string;
  hasUvLamp?: boolean;
  uvLampOn?: boolean;
  pourCue?: VideoPourCue;
  matchstickCue?: VideoMatchstickCue;
  soundCue?: 'glass' | 'pour' | 'solid' | 'flame' | 'whoosh' | 'bubble' | 'success';
}

export interface VideoLesson {
  id: string;
  number: number;
  category: VideoLessonCategory;
  classTitle: string;
  functionalGroup: string;
  generalFormula: string;
  firstMemberName: string;
  firstMemberFormula: string;
  firstHalogenName: string;
  firstHalogenFormula: string;
  firstHalogenEquation: string;
  synthesisEquation: string;
  proofSummary: string;
  durationSec: number;
  chapters: VideoLessonChapter[];
  practiceExperimentPreset: {
    title: string;
    category: ExperimentCategory;
    objective: string;
    equation: string;
    expectedResult: string;
    scientificConclusion: string;
    triggerTempC: number;
    requiresHeat: boolean;
    requiresMix: boolean;
    steps: ExperimentStep[];
    presetBench: ExperimentPresetItem[];
  };
}

