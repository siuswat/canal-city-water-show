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

export type VenueId = 'canal-city' | 'shatin-ntp' | 'tung-chung' | 'tat-tung' | 'neyagawa' | 'ogimachi';

export type PaletteId =
  | 'hakata'
  | 'neogenesis'
  | 'valkyrie'
  | 'sakura'
  | 'emerald'
  | 'prism'
  | 'christmas'
  | 'waterlight'
  | 'kinetica'
  | 'garden'
  | 'neyagawa'
  | 'ogimachi';

export interface VenueSpec {
  id: VenueId;
  name: string;
  shortName: string;
  location: string;
  subtitle: string;
  eyebrow: string;
  badge: string;
  description: string;
  defaultShowId: string;
  defaultPalette: PaletteId;
  defaultTimeOfDay: TimeOfDay;
  hasPanorama: boolean;
  hasMusic?: boolean;
}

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

/**
 * Dedicated 8-bank dry-deck nozzle array for Sha Tin New Town Plaza (7/F NTP Sky Garden),
 * modeled directly from reference show RzxyaZ2vcBA (167 emitters across 8 real systems).
 * Mapped onto existing BankId slots so ShowDirector, cues, choreography, and recorder stay shared.
 */
export const SHATIN_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'punch',
    index: 0,
    name: 'Air Spires',
    jpName: '氣爆大噴柱',
    shortName: 'Air Spires',
    count: 5,
    key: '1',
    defaultColor: '#d855ff',
    maxHeightMeters: 14,
    description:
      '5 thick aerated vertical burst spires blasting frothy magenta/gold columns up past the conservatory cupola.',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'High Shooters',
    jpName: '直流高射柱',
    shortName: 'Shooters',
    count: 7,
    key: '2',
    defaultColor: '#ff5ea8',
    maxHeightMeters: 11,
    description:
      '7 evenly spaced feathery crystalline vertical spears spanning the full width of the granite plaza.',
  },
  {
    id: 'matrix',
    index: 2,
    name: '2D Floor Matrix',
    jpName: '廣場矩陣噴泉',
    shortName: '2D Matrix',
    count: 160,
    key: '3',
    defaultColor: '#38d4e8',
    maxHeightMeters: 5,
    description:
      '160 tightly spaced rectilinear dry-deck jets (4 rows × 40 cols) over glowing linear RGB floor LED troughs.',
  },
  {
    id: 'circle',
    index: 9,
    name: 'Rear Curtain',
    jpName: '後排密集水牆',
    shortName: 'Curtain',
    count: 48,
    key: '4',
    defaultColor: '#6d9bff',
    maxHeightMeters: 5,
    description:
      '48 dense straight rear vertical jets spanning full width behind the silver dome creating a silky neon wall of water.',
  },
  {
    id: 'fan',
    index: 1,
    name: 'Twin Wing Blocks',
    jpName: '左右彩虹噴陣',
    shortName: 'Wing Grid',
    count: 48,
    key: '5',
    defaultColor: '#35e0a1',
    maxHeightMeters: 4,
    description:
      'Twin flanking 2×12 dense rainbow dry-deck wings framing the central open mirror aisle for the 180° water fan.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Calyx Cones',
    jpName: '旋轉花萼噴泉',
    shortName: 'Calyx',
    count: 3,
    key: '6',
    defaultColor: '#ff8a4c',
    maxHeightMeters: 4,
    description:
      '3 rotating flared morning-glory / tulip vortex cones spiraling outward in vivid coral, electric blue, and gold.',
  },
  {
    id: 'screen',
    index: 6,
    name: '180° Water Fan',
    jpName: '180° 水幕扇面',
    shortName: '180° Fan',
    count: 1,
    key: '7',
    defaultColor: '#d4f6ff',
    maxHeightMeters: 11,
    description:
      'Physical central brushed-steel slotted half-dome nozzle blasting a 22.8 m semicircular radial water-screen fan.',
  },
  {
    id: 'wiggle',
    index: 8,
    name: 'Fog & Center Plume',
    jpName: '霧森及中心湧泉',
    shortName: 'Fog+Plume',
    count: 15,
    key: '8',
    defaultColor: '#ffd166',
    maxHeightMeters: 5,
    description:
      'Glowing low-lying plaza fog blanket hovering over the granite deck plus a bubbling sapphire central foaming plume beside the dome.',
  },
] as const;

export const SHATIN_TOTAL_NOZZLES = SHATIN_BANKS.reduce((sum, b) => sum + b.count, 0); // 167

/**
 * Dedicated 6-zone uniform dry-deck fountain array for Tung Chung Citygate Outlets (Kinetica).
 * All 165 recessed square-corner nozzles are identical (11m max power); each push varies power
 * and randomly chooses which nozzles inside the zone fire water.
 */
export const TUNG_CHUNG_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'punch',
    index: 0,
    name: 'Random Burst',
    jpName: '隨機爆發',
    shortName: 'Rand Burst',
    count: 165,
    key: '1',
    defaultColor: '#00d4ff',
    maxHeightMeters: 11,
    description:
      'Fires a tight random cluster of nearby square-corner nozzles per push, all shooting up high near full 11m max power.',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'Center Zone',
    jpName: '中心區域',
    shortName: 'Center',
    count: 25,
    key: '2',
    defaultColor: '#38f0ff',
    maxHeightMeters: 11,
    description:
      'Inner 5×5 square corners firing a randomized subset with varied power up to 11m on every push.',
  },
  {
    id: 'matrix',
    index: 2,
    name: 'Main Grid',
    jpName: '中央矩陣',
    shortName: 'Main Grid',
    count: 99,
    key: '3',
    defaultColor: '#38e890',
    maxHeightMeters: 11,
    description:
      'Interior 9×11 square-corner matrix firing randomized subsets and dynamic heights up to 11m.',
  },
  {
    id: 'circle',
    index: 9,
    name: 'Side Flanks',
    jpName: '兩側列陣',
    shortName: 'Flanks',
    count: 36,
    key: '4',
    defaultColor: '#ff4d94',
    maxHeightMeters: 11,
    description:
      'Twin outer 2×9 perimeter square-corner columns firing random subsets with varied power up to 11m.',
  },
  {
    id: 'fan',
    index: 1,
    name: 'Cross Lines',
    jpName: '對角交叉',
    shortName: 'Cross',
    count: 22,
    key: '5',
    defaultColor: '#ffd166',
    maxHeightMeters: 11,
    description:
      'Crossing diagonal square-corner lines firing randomized subsets and stepped varied power up to 11m.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Outer Border',
    jpName: '四周邊界',
    shortName: 'Border',
    count: 30,
    key: '6',
    defaultColor: '#ff8c42',
    maxHeightMeters: 11,
    description:
      'Front & rear perimeter corner rows beside the stainless covers firing random subsets with varied power up to 11m.',
  },
] as const;

export const TUNG_CHUNG_TOTAL_NOZZLES = 165;

/**
 * Dedicated 4-bank ambient garden fountain array for Tat Tung Road Garden (Tung Chung),
 * built from reference Street View photos beside Ngong Ping Cable Car Station (11 nozzles, no music).
 */
export const TAT_TUNG_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'matrix',
    index: 2,
    name: 'Front Universal Jets',
    jpName: '前池直流噴泉',
    shortName: 'Front Jets',
    count: 6,
    key: '1',
    defaultColor: '#8be0cf',
    maxHeightMeters: 1.6,
    description:
      '6 slender universal single-stream vertical jets curving evenly along the raised sandstone front reflecting basin.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Alcove Goblet',
    jpName: '花杯水幕',
    shortName: 'Goblet',
    count: 1,
    key: '2',
    defaultColor: '#fff2d6',
    maxHeightMeters: 2.4,
    description:
      'Graceful flared morning-glory / goblet water veil in the recessed upper sandstone alcove pond behind the glass balustrade.',
  },
  {
    id: 'fan',
    index: 1,
    name: 'Side Channel Jets',
    jpName: '側池直流噴泉',
    shortName: 'Side Pool',
    count: 3,
    key: '3',
    defaultColor: '#6dd5ed',
    maxHeightMeters: 1.4,
    description:
      '3 slender universal single-stream vertical jets along the left L-return garden water channel.',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'Center Boost Jets',
    jpName: '庭園加壓直流',
    shortName: 'Center Boost',
    count: 1,
    key: '4',
    defaultColor: '#f4c77b',
    maxHeightMeters: 3.0,
    description:
      '1 taller slender universal single-stream jet boosting height at the center of the front reflecting pool.',
  },
] as const;

export const TAT_TUNG_TOTAL_NOZZLES = TAT_TUNG_BANKS.reduce((sum, b) => sum + b.count, 0); // 11

/**
 * 4-bank daytime circular splash-pad fountain array for Osaka Neyagawa Park (大阪の寝屋川公園),
 * modeled from reference video x2fC9wnwchI: 24 inward-arching perimeter streams, 12 inner
 * spray-ring jets, 1 giant frothy center geyser, and 6 center crown frothy columns.
 */
export const NEYAGAWA_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'arch',
    index: 7,
    name: 'Outer Arches',
    jpName: '外周アーチ噴水',
    shortName: 'Outer Arches',
    count: 24,
    key: '1',
    defaultColor: '#5cd2ff',
    maxHeightMeters: 5.5,
    description:
      '24 inward-angled parabolic streams recessed in alternating square concrete plates around the circular brick splash pad forming a 360° water dome.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Inner Ring',
    jpName: '内側リング噴水',
    shortName: 'Inner Ring',
    count: 12,
    key: '2',
    defaultColor: '#9beeff',
    maxHeightMeters: 3.5,
    description:
      '12 crisp mid-pad spray jets inside the circular slotted trench drain angled slightly inward toward the central geysers.',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'Center Geyser',
    jpName: '中央大噴水',
    shortName: 'Center Geyser',
    count: 1,
    key: '3',
    defaultColor: '#eef9ff',
    maxHeightMeters: 10,
    description:
      '1 towering thick frothy white central geyser column erupting from inside the circular galvanized safety guardrail.',
  },
  {
    id: 'matrix',
    index: 2,
    name: 'Center Crown',
    jpName: '中央囲み噴水',
    shortName: 'Center Crown',
    count: 6,
    key: '4',
    defaultColor: '#d4f4ff',
    maxHeightMeters: 7.5,
    description:
      '6 heavy frothy aerated vertical foam columns ringing the central geyser inside the safety guardrail.',
  },
] as const;

export const NEYAGAWA_TOTAL_NOZZLES = NEYAGAWA_BANKS.reduce((sum, b) => sum + b.count, 0); // 43

/**
 * 4-bank dry-deck & rock-basin musical fountain array for Osaka Ogimachi Park (大阪[扇町公園]),
 * combining the 2024 renewed daytime splash pad (warm yellow permeable concrete, blue-rimmed
 * pop-up jets, mist row) and evening LED musical fountain show (1lQhcUtgOXU).
 */
export const OGIMACHI_BANKS: readonly FountainBankSpec[] = [
  {
    id: 'matrix',
    index: 2,
    name: 'Pop-up Jets',
    jpName: 'ポップアップ噴水',
    shortName: 'Pop-up Jets',
    count: 16,
    key: '1',
    defaultColor: '#2d7dff',
    maxHeightMeters: 4.6,
    description:
      '16 flush blue-rimmed pop-up jet nozzles in two outer longitudinal rows across the pale-yellow permeable concrete deck, each with an integrated RGB LED ring.',
  },
  {
    id: 'wiggle',
    index: 8,
    name: 'Plaza Mist',
    jpName: 'ミスト噴射',
    shortName: 'Plaza Mist',
    count: 6,
    key: '2',
    defaultColor: '#b8e8ff',
    maxHeightMeters: 1.8,
    description:
      '6 flush ground-hugging mist emitters down the plaza centerline illuminated from below by full-color RGB LEDs at night.',
  },
  {
    id: 'ring',
    index: 4,
    name: 'Rock Basin Dome',
    jpName: '岩池ドーム噴水',
    shortName: 'Basin Dome',
    count: 1,
    key: '3',
    defaultColor: '#28e0a8',
    maxHeightMeters: 2.4,
    description:
      'Frothy aerated cascade dome erupting inside the boulder-rimmed headwater pool feeding the park stream (小川).',
  },
  {
    id: 'geyser',
    index: 5,
    name: 'Basin Spire',
    jpName: '岩池大噴水',
    shortName: 'Basin Spire',
    count: 1,
    key: '4',
    defaultColor: '#8b5cff',
    maxHeightMeters: 8.5,
    description:
      'Towering 8.5m vertical finale spire rising from the rock headwater basin behind the timber/rope barrier.',
  },
] as const;

export const OGIMACHI_TOTAL_NOZZLES = OGIMACHI_BANKS.reduce((sum, b) => sum + b.count, 0); // 24

export function getVenueBanks(venue: VenueId): readonly FountainBankSpec[] {
  if (venue === 'shatin-ntp') return SHATIN_BANKS;
  if (venue === 'tung-chung') return TUNG_CHUNG_BANKS;
  if (venue === 'tat-tung') return TAT_TUNG_BANKS;
  if (venue === 'neyagawa') return NEYAGAWA_BANKS;
  if (venue === 'ogimachi') return OGIMACHI_BANKS;
  return FOUNTAIN_BANKS;
}

export function getVenueTotalNozzles(venue: VenueId): number {
  if (venue === 'shatin-ntp') return SHATIN_TOTAL_NOZZLES;
  if (venue === 'tung-chung') return TUNG_CHUNG_TOTAL_NOZZLES;
  if (venue === 'tat-tung') return TAT_TUNG_TOTAL_NOZZLES;
  if (venue === 'neyagawa') return NEYAGAWA_TOTAL_NOZZLES;
  if (venue === 'ogimachi') return OGIMACHI_TOTAL_NOZZLES;
  return TOTAL_NOZZLES;
}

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
  christmas: {
    id: 'christmas',
    name: 'Christmas Gala',
    jpName: '聖誕慶典',
    colors: ['#ff3b5c', '#ffd166', '#d855ff'],
    accent: '#ffd166',
    beamTint: '#ff6b8a',
  },
  waterlight: {
    id: 'waterlight',
    name: 'Waterlight Neon',
    jpName: '水光交響',
    colors: ['#00d4ff', '#ff2ec4', '#8a3dff'],
    accent: '#00d4ff',
    beamTint: '#ff2ec4',
  },
  kinetica: {
    id: 'kinetica',
    name: 'Kinetica Prism',
    jpName: '動感彩虹',
    colors: ['#00c8ff', '#ff3b8d', '#38e890'],
    accent: '#00c8ff',
    beamTint: '#38e890',
  },
  garden: {
    id: 'garden',
    name: 'Garden Lantern',
    jpName: '庭園暖光',
    colors: ['#fff2d6', '#8be0cf', '#f4c77b'],
    accent: '#f4c77b',
    beamTint: '#8be0cf',
  },
  neyagawa: {
    id: 'neyagawa',
    name: 'Summer Splash',
    jpName: '夏の噴水',
    colors: ['#eef9ff', '#5cd2ff', '#9beeff'],
    accent: '#3ec6f5',
    beamTint: '#9beeff',
  },
  ogimachi: {
    id: 'ogimachi',
    name: 'Ogimachi Illumination',
    jpName: '扇町ナイト',
    colors: ['#2d7dff', '#28e0a8', '#8b5cff'],
    accent: '#3ec8ff',
    beamTint: '#6fa8ff',
  },
};

export const VENUES: readonly VenueSpec[] = [
  {
    id: 'canal-city',
    name: 'Canal City Hakata',
    shortName: 'Canal City',
    location: 'Fukuoka, Japan',
    subtitle: 'Sun Plaza Stage · 144 Nozzles',
    eyebrow: 'FUKUOKA · SUN PLAZA STAGE',
    badge: '5 Shows · Aqua Panorama',
    description:
      'Command all 144 Dancing Water nozzles — Punch Shooters, V-Fan & Peacock Nozzles, Wiggle Fans, twin side Circle Crowns, Straight Matrix, Swing Whips, Bouquet Rings, Super Geyser, Water Screen, and 35m Side Long Arches — synced to Real YouTube Song Audio.',
    defaultShowId: 'new-genesis',
    defaultPalette: 'hakata',
    defaultTimeOfDay: 'night',
    hasPanorama: true,
  },
  {
    id: 'shatin-ntp',
    name: 'Sha Tin New Town Plaza',
    shortName: 'Sha Tin NTP',
    location: 'Sha Tin, Hong Kong',
    subtitle: 'NTP Sky Garden · 8-Bank Dry-Deck Fountain',
    eyebrow: 'HONG KONG · 7/F NTP SKY GARDEN',
    badge: '4 Shows · 287 Emitters',
    description:
      'Command Sha Tin Sky Garden’s dense 287-emitter dry-deck array — central 180° Silver Dome Water Fan, 3 saturated two-tone Calyx Vortex Cones, 5 Air Spires, 7 feathery High Shooters, 256-jet liquid curtains (160-jet 2D Matrix, 48-jet Rear Curtain, 48-jet Twin Wings) over linear RGB floor LED troughs, and Plaza Fog & Center Plume.',
    defaultShowId: 'shatin-christmas',
    defaultPalette: 'christmas',
    defaultTimeOfDay: 'night',
    hasPanorama: false,
  },
  {
    id: 'tung-chung',
    name: 'Tung Chung Citygate Outlets',
    shortName: 'Tung Chung',
    location: 'Tung Chung, Lantau, HK',
    subtitle: 'Kinetica Fountain Square · 165 Identical Nozzles',
    eyebrow: 'HONG KONG · LANTAU · CITYGATE KINETICA',
    badge: 'No Music · 165 Nozzles',
    description:
      'Step into Citygate Outlets’ walkable Kinetica dry-deck fountain beside Tung Chung MTR & Lantau Peak — 165 identical recessed square-corner nozzles (11m max power) across 6 zones where every push varies power and randomly selects which nozzles fire water.',
    defaultShowId: 'tungchung-kinetica',
    defaultPalette: 'kinetica',
    defaultTimeOfDay: 'day',
    hasPanorama: false,
    hasMusic: false,
  },
  {
    id: 'tat-tung',
    name: 'Tat Tung Road Garden',
    shortName: 'Tat Tung',
    location: 'Tung Chung, Lantau, HK',
    subtitle: 'Tensile Pavilion Reflecting Pool · 11 Nozzles',
    eyebrow: 'HONG KONG · TAT TUNG ROAD GARDEN',
    badge: 'Ambient · No Music',
    description:
      'Relax beside Tat Tung Road Garden’s raised sandstone reflecting pool beneath the iconic white tensile membrane pavilion roof near Ngong Ping Cable Car Station — rear alcove goblet water veil plus slender universal single-stream jets in the curved front & side channels (ambient water sound, no music).',
    defaultShowId: 'tattung-ambient',
    defaultPalette: 'garden',
    defaultTimeOfDay: 'day',
    hasPanorama: false,
    hasMusic: false,
  },
  {
    id: 'neyagawa',
    name: '大阪の寝屋川公園',
    shortName: '寝屋川公園',
    location: 'Neyagawa, Osaka, Japan',
    subtitle: '噴水広場 · 43 Nozzles',
    eyebrow: 'OSAKA · NEYAGAWA PARK FOUNTAIN PLAZA',
    badge: 'No Music · 43 Nozzles',
    description:
      'Play inside Osaka Neyagawa Park’s circular brick splash pad surrounded by curved brick retaining wall, arched pergola, terraced lawn steps, stepped wading water channel & twin-pylon clock tower — 24 inward-arching perimeter streams, 12 inner ring jets, and 7 towering frothy center geysers inside the safety fence.',
    defaultShowId: 'neyagawa-cycle',
    defaultPalette: 'neyagawa',
    defaultTimeOfDay: 'day',
    hasPanorama: false,
    hasMusic: false,
  },
  {
    id: 'ogimachi',
    name: '大阪[扇町公園]',
    shortName: '扇町公園',
    location: 'Kita-ku, Osaka, Japan',
    subtitle: '噴水広場 · 24 Nozzles',
    eyebrow: 'OSAKA · OGIMACHI PARK FOUNTAIN PLAZA',
    badge: 'Day & Night · 24 Nozzles',
    description:
      'Explore the 2024 renewed Ogimachi Park splash plaza beside Kids Plaza Osaka / Kansai TV, Botanico cafe & the stone stream bridge — 16 blue-rimmed RGB pop-up jets and 6 centerline mist emitters on pale-yellow permeable concrete, plus a frothy cascade dome and 8.5m finale spire inside the boulder-rimmed headwater pool.',
    defaultShowId: 'ogimachi-daytime',
    defaultPalette: 'ogimachi',
    defaultTimeOfDay: 'day',
    hasPanorama: false,
    hasMusic: true,
  },
] as const;

export function getVenueById(id: VenueId): VenueSpec {
  return VENUES.find((v) => v.id === id) ?? VENUES[0];
}

export interface YouTubePreset {
  id: string;
  title: string;
  label: string;
  venue: VenueId;
  startSec?: number;
}

export const YOUTUBE_PRESETS: readonly YouTubePreset[] = [
  {
    id: '__xQgvgZaLs',
    title: 'Ado — 新時代 (New Genesis) @ Canal City Hakata',
    label: 'Ado 新時代',
    venue: 'canal-city',
    startSec: 7,
  },
  {
    id: 'MFI1M80tz7I',
    title: 'Ride of the Valkyries (Nozzle Up) @ Canal City',
    label: 'Valkyries Nozzle Up',
    venue: 'canal-city',
    startSec: 0,
  },
  {
    id: 'i2BGXwLyxHY',
    title: 'Time To Say Goodbye (Nozzle Up) @ Canal City',
    label: 'Time To Say Goodbye',
    venue: 'canal-city',
    startSec: 0,
  },
  {
    id: 'nfPnoF3CS0A',
    title: 'The Blue Danube 60fps @ Canal City Hakata',
    label: 'Blue Danube',
    venue: 'canal-city',
    startSec: 0,
  },
  {
    id: 'o9dKuvCRh0k',
    title: 'Happy New Year Fountain show: Ob-La-Di Ob-La-Da @ Canal City Hakata',
    label: 'Ob-La-Di Ob-La-Da',
    venue: 'canal-city',
    startSec: 0,
  },
  {
    id: 'Y2dOh1hac-A',
    title: 'Shatin New Town Plaza Sky Garden — Christmas Soundtrack Remix',
    label: 'Sha Tin Christmas',
    venue: 'shatin-ntp',
    startSec: 15,
  },
  {
    id: 'eL1Zm_wVnSs',
    title: 'Shatin New Town Plaza — Non-Music Hours (Christmas Daytime)',
    label: 'Sha Tin Daytime',
    venue: 'shatin-ntp',
    startSec: 0,
  },
  {
    id: 'RzxyaZ2vcBA',
    title: 'Shatin New Town Plaza Sky Garden — Full Show (Dusk)',
    label: 'Sha Tin Dusk Full Show',
    venue: 'shatin-ntp',
    startSec: 15,
  },
  {
    id: '4dCy1saJkaY',
    title: 'Waterlight Symphony @ Sha Tin New Town Plaza',
    label: 'Waterlight Symphony',
    venue: 'shatin-ntp',
    startSec: 120,
  },
  {
    id: '1lQhcUtgOXU',
    title: '扇町公園 音楽噴水ショー (Ogimachi Park Musical Fountain Show)',
    label: 'Ogimachi Night Show',
    venue: 'ogimachi',
    startSec: 0,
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
  venue: VenueId;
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
