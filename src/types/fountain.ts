export type BankId =
  | 'punch'
  | 'fan'
  | 'matrix'
  | 'swing'
  | 'ring'
  | 'geyser'
  | 'screen'
  | 'arch'
  | 'wiggle'
  | 'circle';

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

export type FanStyle = 'sheet' | 'peacock' | 'dual';
export type PunchPattern = 'volley' | 'center-pair' | 'sweep-lr' | 'alternate' | 'step';
export type SwingMode = 'whip' | 'cross' | 'fan' | 'wave' | 'manual';
export type ArchMode = 'bridge' | 'sweep' | 'left' | 'right' | 'alternate';
export type ChaseMode = 'wave' | 'ltr' | 'rtl' | 'center-out' | 'alternate' | 'all';
export type WiggleMode = 'wave' | 'mirror' | 'twist';
export type CircleMode = 'crown' | 'spin' | 'spiral' | 'bloom';
export type FormationId = 'finale' | 'fan-punch' | 'side-arch' | 'whip-cross' | 'aquatree' | 'stop';
export type MusicSourceMode = 'builtin' | 'youtube' | 'audiofile';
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
  'punch',
  'fan',
  'matrix',
  'swing',
  'ring',
  'geyser',
  'screen',
  'arch',
  'wiggle',
  'circle',
] as const;

export const FOUNTAIN_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'punch',
    index: 0,
    name: 'Punch Shooters',
    jpName: '強力エアシューター',
    shortName: 'Punch Cannons',
    count: 8,
    key: '1',
    defaultColor: '#ff705c',
    maxHeightMeters: 25,
    description:
      '8 compressed-air pneumatic cannons (4 central pairs) blasting opaque frothy dome-capped 25m water slugs with explosive bass booms.',
  },
  {
    id: 'fan',
    index: 1,
    name: 'Fan Nozzles',
    jpName: 'ファンノズル',
    shortName: 'Fan Nozzles',
    count: 12,
    key: '2',
    defaultColor: '#38d4e8',
    maxHeightMeters: 5,
    description:
      '12 front Sun Plaza nozzles producing crisp 60° flat V-fan water sheets and 9-finger splayed peacock fans with dedicated RGB uplights.',
  },
  {
    id: 'matrix',
    index: 2,
    name: 'Straight Matrix',
    jpName: 'ストレート噴水列',
    shortName: 'Straight Row',
    count: 36,
    key: '3',
    defaultColor: '#5cf2d6',
    maxHeightMeters: 22,
    description:
      '36 vertical aerated water columns in two dense curving canal rows (18 frothy foreground plumes + 18 tall tiered staircase columns), each with a recessed underwater spotlight ring.',
  },
  {
    id: 'swing',
    index: 3,
    name: 'Swing Whips',
    jpName: 'スイングジェット',
    shortName: 'Swing Whips',
    count: 12,
    key: '4',
    defaultColor: '#f3be57',
    maxHeightMeters: 13,
    description:
      '12 angled black motorized tubular barrels carving rapid sinusoidal S-curve water whips and high crossing parabolic arcs.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Bouquet Rings',
    jpName: 'サークルリング',
    shortName: 'Bouquet Ring',
    count: 12,
    key: '5',
    defaultColor: '#7be3ff',
    maxHeightMeters: 10,
    description:
      '12 nozzles arranged in twin symmetric 6-jet circular flower-crown clusters flanking the center canal.',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'Super Geyser',
    jpName: 'センター大噴水',
    shortName: 'Super Geyser',
    count: 3,
    key: '6',
    defaultColor: '#ffd46e',
    maxHeightMeters: 26,
    description:
      '3 high-pressure central liquid towers (1 towering main spire + 2 flank spires) rising past the 5th-floor balconies.',
  },
  {
    id: 'screen',
    index: 6,
    name: 'Water Screen',
    jpName: 'ウォータースクリーン',
    shortName: 'Water Screen',
    count: 14,
    key: '7',
    defaultColor: '#d4f6ff',
    maxHeightMeters: 13,
    description:
      '14 rear semicircular manifold nozzles creating the wide water-curtain projection veil in front of Grand Hyatt Fukuoka.',
  },
  {
    id: 'arch',
    index: 7,
    name: 'Side Long Arches',
    jpName: '両サイド超ロングアーチ',
    shortName: 'Side Arches',
    count: 4,
    key: '8',
    defaultColor: '#69f0ff',
    maxHeightMeters: 19,
    description:
      '4 outer left and right long-range parabolic cannons launching colossal 35m luminous water bridges all the way across the plaza.',
  },
  {
    id: 'wiggle',
    index: 8,
    name: 'Wiggle Fans',
    jpName: 'スイングファン',
    shortName: 'Wiggle Fans',
    count: 11,
    key: '9',
    defaultColor: '#6ef2ff',
    maxHeightMeters: 5,
    description:
      '11 motorized rapid-oscillating whip nozzles arranged in a staggered double concave arc (6 primary tall + 5 counter-phase secondary) carving crisp sinusoidal S-wave water streams.',
  },
  {
    id: 'circle',
    index: 9,
    name: 'Circle Crown',
    jpName: '円形サークル噴水',
    shortName: 'Circle Crown',
    count: 32,
    key: '0',
    defaultColor: '#9ff5ff',
    maxHeightMeters: 19,
    description:
      '32 vertical aerated jets arranged in twin flanking 360° circular rings on the left and right sides of the canal (12 tall outer crown jets + 4 shorter inner jets per side) over glowing circular submerged spotlights.',
  },
] as const;

export const TOTAL_NOZZLES = FOUNTAIN_BANKS.reduce((sum, b) => sum + b.count, 0); // 144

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

export interface YouTubePreset {
  id: string;
  title: string;
  label: string;
}

export const YOUTUBE_PRESETS: readonly YouTubePreset[] = [
  {
    id: '__xQgvgZaLs',
    title: 'Ado — 新時代 (New Genesis) @ Canal City Hakata',
    label: 'Ado 新時代',
  },
  {
    id: 'MFI1M80tz7I',
    title: 'Ride of the Valkyries (Nozzle Up) @ Canal City',
    label: 'Valkyries Nozzle Up',
  },
  {
    id: 'i2BGXwLyxHY',
    title: 'Time To Say Goodbye (Nozzle Up) @ Canal City',
    label: 'Time To Say Goodbye',
  },
  {
    id: 'nfPnoF3CS0A',
    title: 'The Blue Danube 60fps @ Canal City Hakata',
    label: 'Blue Danube',
  },
  {
    id: 'o9dKuvCRh0k',
    title: 'Happy New Year Fountain show: Ob-La-Di Ob-La-Da @ Canal City Hakata',
    label: 'Ob-La-Di Ob-La-Da',
  },
];

export interface CueEvent {
  id: number;
  beat: number;
  bank: BankId | 'climax';
  durationBeats: number;
  type: 'tap' | 'hold' | 'climax' | 'sweep';
  label?: string;
  fanStyle?: FanStyle;
  punchPattern?: PunchPattern;
  swingMode?: SwingMode;
  archMode?: ArchMode;
  chaseMode?: ChaseMode;
  wiggleMode?: WiggleMode;
  circleMode?: CircleMode;
}

export interface ChoreographyEvent {
  beat: number;
  durationBeats: number;
  banks: Partial<Record<BankId, number>>;
  palette?: PaletteId;
  fanStyle?: FanStyle;
  punchPattern?: PunchPattern;
  swingMode?: SwingMode;
  archMode?: ArchMode;
  chaseMode?: ChaseMode;
  wiggleMode?: WiggleMode;
  circleMode?: CircleMode;
  projection?: ProjectionTheme;
  strobe?: boolean;
  climax?: boolean;
  punchOnBeats?: number[]; // e.g. [0, 2] triggers punch cannon on those beat offsets inside bar
  bannerTitle?: string;
  bannerSubtitle?: string;
}

export interface SynthNote {
  beat: number;
  durationBeats: number;
  midi: number;
  velocity?: number;
  voice: 'brass' | 'strings' | 'timpani' | 'harp' | 'lead' | 'pad' | 'bass' | 'arp';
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
  youtubeId: string;
  youtubeStartSec: number;
  /** Optional atmosphere to switch to when the show starts (e.g. a daytime show). */
  timeOfDay?: TimeOfDay;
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
  kind:
    | 'bank'
    | 'climax'
    | 'palette'
    | 'fanStyle'
    | 'punchPattern'
    | 'swingMode'
    | 'archMode'
    | 'chaseMode'
    | 'wiggleMode'
    | 'circleMode'
    | 'formation'
    | 'aim';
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
  bassOnset: boolean;
}
