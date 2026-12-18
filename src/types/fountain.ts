export type BankId =
  | 'shooters'
  | 'mini'
  | 'oarsmen'
  | 'crown'
  | 'arches'
  | 'spinners'
  | 'screen';

export type PaletteId =
  | 'hakata'
  | 'neogenesis'
  | 'valkyrie'
  | 'sakura'
  | 'emerald'
  | 'prism';

export type GameMode = 'director' | 'sandbox' | 'showcase';
export type TimeOfDay = 'night' | 'dusk' | 'day';
export type CameraPreset = 'stage' | 'nozzle' | 'balcony' | 'atrium' | 'auto';
export type ProjectionTheme = 'hakata' | 'cyber' | 'aurora' | 'fireworks' | 'off';
export type OarsmenMode = 'manual' | 'fan' | 'crisscross' | 'wave' | 'helix';
export type ChaseMode = 'ltr' | 'rtl' | 'center-out' | 'alternate' | 'all';
export type FormationId = 'finale' | 'peacock' | 'domino' | 'aquatree' | 'stop';
export type HitJudgment = 'perfect' | 'great' | 'good' | 'miss';

export interface FountainBankSpec {
  id: BankId;
  index: number;
  name: string;
  jpName: string;
  shortName: string;
  count: number;
  key: string;
  defaultColor: string;
  maxHeightMeters: number;
  description: string;
}

export const BANK_ORDER: readonly BankId[] = [
  'shooters',
  'mini',
  'oarsmen',
  'crown',
  'arches',
  'spinners',
  'screen',
] as const;

export const FOUNTAIN_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'shooters',
    index: 0,
    name: 'Air Shooters',
    jpName: 'エアシューター',
    shortName: 'Shooters',
    count: 7,
    key: '1',
    defaultColor: '#38d4e8',
    maxHeightMeters: 22,
    description:
      '7 pneumatic high-pressure cannons firing explosive 22m water columns into the atrium.',
  },
  {
    id: 'mini',
    index: 1,
    name: 'Mini Shooters',
    jpName: 'ミニシューター',
    shortName: 'Mini Row',
    count: 16,
    key: '2',
    defaultColor: '#5cf2d6',
    maxHeightMeters: 8.5,
    description:
      '16 rapid-fire staccato front jets built for rhythmic sequential waves and domino chases.',
  },
  {
    id: 'oarsmen',
    index: 2,
    name: 'Swinging Oarsmen',
    jpName: 'スイングジェット',
    shortName: 'Oarsmen',
    count: 12,
    key: '3',
    defaultColor: '#f3be57',
    maxHeightMeters: 13.5,
    description:
      '12 motorized dual-axis gimbal nozzles weaving crisscrossing, fanned, and helical water ribbons.',
  },
  {
    id: 'crown',
    index: 3,
    name: 'Crown Ring',
    jpName: 'クラウンリング',
    shortName: 'Crown',
    count: 12,
    key: '4',
    defaultColor: '#ff875c',
    maxHeightMeters: 12,
    description:
      '12 concentric blooming nozzles framing a towering central lotus spire.',
  },
  {
    id: 'arches',
    index: 4,
    name: 'Laminar Arches',
    jpName: 'アーチジェット',
    shortName: 'Arches',
    count: 10,
    key: '5',
    defaultColor: '#7be3ff',
    maxHeightMeters: 6.5,
    description:
      '10 glassy laminar streams arcing cleanly across the Sun Plaza canal basin.',
  },
  {
    id: 'spinners',
    index: 5,
    name: 'Vortex Spinners',
    jpName: 'ロータリージェット',
    shortName: 'Spinners',
    count: 8,
    key: '6',
    defaultColor: '#ffd46e',
    maxHeightMeters: 9.5,
    description:
      '8 twin-orifice rotary nozzles spinning corkscrew helixes and shimmering spray fans.',
  },
  {
    id: 'screen',
    index: 6,
    name: 'Water Screen',
    jpName: 'ウォータースクリーン',
    shortName: 'Mist Fan',
    count: 16,
    key: '7',
    defaultColor: '#d4f6ff',
    maxHeightMeters: 11,
    description:
      '16 rear semicircular mist fan nozzles forming a luminous curtain beneath the Aqua Panorama wall.',
  },
] as const;

export const TOTAL_NOZZLES = FOUNTAIN_BANKS.reduce((sum, b) => sum + b.count, 0); // 81

export interface PaletteSpec {
  id: PaletteId;
  name: string;
  jpName: string;
  colors: [string, string, string];
  accent: string;
  beamTint: string;
}

export const COLOR_PALETTES: Record<PaletteId, PaletteSpec> = {
  hakata: {
    id: 'hakata',
    name: 'Hakata Night',
    jpName: '博多ナイト',
    colors: ['#38d4e8', '#f0ba59', '#e5784f'],
    accent: '#38d4e8',
    beamTint: '#4ed9eb',
  },
  neogenesis: {
    id: 'neogenesis',
    name: 'Neo Genesis',
    jpName: '新時代ネオン',
    colors: ['#2be4ff', '#ff5978', '#ffd262'],
    accent: '#ff5978',
    beamTint: '#2be4ff',
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie Gold',
    jpName: 'ワルキューレ',
    colors: ['#f5b841', '#e85d35', '#fff2cf'],
    accent: '#f5b841',
    beamTint: '#f5c258',
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Mist',
    jpName: '桜ミスト',
    colors: ['#ff8fa3', '#ffb478', '#9eeaf9'],
    accent: '#ff8fa3',
    beamTint: '#ff9cb0',
  },
  emerald: {
    id: 'emerald',
    name: 'Canal Jade',
    jpName: '翡翠キャナル',
    colors: ['#35e0a1', '#22b8cf', '#f3c96b'],
    accent: '#35e0a1',
    beamTint: '#3de6b2',
  },
  prism: {
    id: 'prism',
    name: 'Aqua Prism',
    jpName: 'プリズム',
    colors: ['#38d4e8', '#ffb347', '#ff6482'],
    accent: '#ffd166',
    beamTint: '#80ebff',
  },
};

export interface CueEvent {
  id: number;
  beat: number;
  bank: BankId | 'climax';
  durationBeats: number;
  type: 'tap' | 'hold' | 'climax' | 'sweep';
  label?: string;
}

export interface ChoreographyEvent {
  beat: number;
  durationBeats: number;
  banks: Partial<Record<BankId, number>>;
  palette?: PaletteId;
  oarsmenMode?: OarsmenMode;
  chaseMode?: ChaseMode;
  projection?: ProjectionTheme;
  strobe?: boolean;
  climax?: boolean;
  bannerTitle?: string;
  bannerSubtitle?: string;
}

export interface SynthNote {
  beat: number;
  durationBeats: number;
  midi: number;
  velocity?: number;
  voice: 'lead' | 'pad' | 'bass' | 'arp';
}

export interface DrumHit {
  beat: number;
  type: 'kick' | 'snare' | 'hat' | 'crash';
  velocity?: number;
}

export interface ShowDefinition {
  id: string;
  title: string;
  subtitle: string;
  jpTitle: string;
  bpm: number;
  totalBeats: number;
  timeSignature: 3 | 4;
  difficulty: 'Standard' | 'Energetic' | 'Maestro';
  palette: PaletteId;
  projection: ProjectionTheme;
  description: string;
  cues: CueEvent[];
  choreography: ChoreographyEvent[];
  notes: SynthNote[];
  drums: DrumHit[];
}

export interface RecordedEvent {
  timeOffset: number;
  kind: 'bank' | 'climax' | 'palette' | 'oarsmenMode' | 'chaseMode' | 'formation' | 'aim';
  bank?: BankId;
  value?: number;
  strValue?: string;
}

export interface ShowResults {
  showId: string;
  showTitle: string;
  score: number;
  maxCombo: number;
  accuracy: number;
  peakHype: number;
  rank: 'S' | 'A' | 'B' | 'C';
  perfectCount: number;
  greatCount: number;
  goodCount: number;
  missCount: number;
}

export interface JudgmentCallout {
  id: number;
  judgment: HitJudgment;
  text: string;
  laneIndex: number;
  timestamp: number;
}

export interface AudioEnergy {
  bass: number;
  mid: number;
  high: number;
  overall: number;
}
