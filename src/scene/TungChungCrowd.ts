import * as THREE from 'three';

export interface ActiveJetPoint {
  x: number;
  z: number;
  height: number;
}

export interface TungChungCrowdStats {
  adults: number;
  kids: number;
  kidsInside: number;
  crossingAdults: number;
  eatingAdults: number;
}

type ArmPose = 'relaxed' | 'forward' | 'filming' | 'couple-lean';
type HairStyle = 'short' | 'medium' | 'bob';
type KidState = 'waiting' | 'running-in' | 'playing' | 'returning';
type CrosserState = 'waiting' | 'sizing-up' | 'running';
type FoodType = 'burger' | 'fries' | 'icecream';

interface AdultSpec {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scaleY: number;
  scaleXZ: number;
  coatLong: boolean;
  pose: ArmPose;
  hairStyle: HairStyle;
  hasBag: boolean;
  topColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  bagColor: string;
}

interface KidAnchor {
  x: number;
  z: number;
  shirtColor: string;
  shortsColor: string;
  shoeColor: string;
  skinColor: string;
  hairColor: string;
  heightScale: number;
  speed: number;
  reactDelay: number;
  returnDelay: number;
}

interface KidActor {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  state: KidState;
  timer: number;
  idleTimer: number;
  speed: number;
  phase: number;
  reactDelay: number;
  returnDelay: number;
  stride: number;
  hopAmp: number;
}

interface AdultCrosserConfig {
  startX: number;
  startZ: number;
  destX: number;
  destZ: number;
  topColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  bagColor?: string;
  scaleY: number;
  scaleXZ: number;
  baseSpeed: number;
  triggerThreshold: number;
}

interface AdultCrosser {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  startX: number;
  startZ: number;
  destX: number;
  destZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: CrosserState;
  cooldown: number;
  triggerThreshold: number;
  baseSpeed: number;
  stride: number;
  shieldAmt: number;
  dodgeTimer: number;
  sizeUpTimer: number;
  phase: number;
}

interface AdultEaterConfig {
  x: number;
  z: number;
  yaw?: number;
  seated?: boolean;
  food: FoodType;
  hasDrink: boolean;
  topColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  bagColor?: string;
  scaleY: number;
  scaleXZ: number;
  bitePeriod: number;
  phase: number;
}

interface AdultEater {
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  headPivot: THREE.Group;
  bitePeriod: number;
  phase: number;
  hasDrink: boolean;
}

const DRY_Y = -0.025;
const WET_Y = -0.072;
const WET_HALF_W = 9.55;
const WET_HALF_D = 7.15;
const PLAY_HALF_W = 8.6;
const PLAY_HALF_D = 6.2;

const ADULT_TOP_PALETTE = [
  '#f0ece4', // crisp white-cream tee
  '#e8dfd2', // oatmeal shirt
  '#b8d4e8', // pastel sky shirt
  '#f2c9b8', // soft peach linen
  '#355376', // navy polo / light jacket
  '#566d5c', // sage olive overshirt
  '#d46e5e', // coral casual top
  '#8c99a6', // cool slate tee
  '#3d4552', // charcoal light jacket
  '#c9a67c', // warm sand shirt
  '#a65f70', // muted rose blouse
  '#4e6a88', // denim chambray
];

const ADULT_PANTS_PALETTE = [
  '#233248', // dark indigo jeans
  '#323c4d', // charcoal chinos
  '#201f1f', // matte black
  '#5c5043', // warm khaki
  '#3e536e', // mid-wash denim
  '#47413c', // taupe slacks
];

const SKIN_PALETTE = [
  '#f0c8a8',
  '#e4b592',
  '#d5a07a',
  '#c28962',
  '#f4d3b6',
  '#b37f5c',
];

const HAIR_PALETTE = [
  '#171516',
  '#281e19',
  '#3f2c20',
  '#543c2b',
  '#211e22',
  '#6a5340',
  '#8c8b8e',
];

const SHOE_PALETTE = ['#1e2024', '#332b24', '#40444c', '#d0ccc4'];
const BAG_PALETTE = ['#2b2420', '#584130', '#24303f', '#755e4d', '#b8ab9a', '#3b424b'];

function createSeededRandom(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pick<T>(arr: readonly T[], r: number): T {
  return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngle(from: number, to: number, t: number): number {
  return from + normalizeAngle(to - from) * t;
}

function groundHeightAt(x: number, z: number): number {
  const dx = Math.abs(x) - WET_HALF_W;
  const dz = Math.abs(z) - WET_HALF_D;
  const outside = Math.max(dx, dz);
  const blend = THREE.MathUtils.clamp((outside + 0.25) / 0.5, 0, 1);
  return THREE.MathUtils.lerp(WET_Y, DRY_Y, blend);
}

/**
 * 9 playful kids anchored near parent spots on all 4 dry perimeter sides of the
 * Tung Chung Citygate Outlets Kinetica splash zone.
 */
const KID_ANCHORS: readonly KidAnchor[] = [
  // Left (Citygate colonnade side)
  { x: -10.35, z: -3.2, shirtColor: '#ff6b4a', shortsColor: '#254266', shoeColor: '#f2f4f7', skinColor: '#ecc09e', hairColor: '#1d1816', heightScale: 0.98, speed: 3.1, reactDelay: 0.3, returnDelay: 1.6 },
  { x: -10.3, z: 0.85, shirtColor: '#ffd147', shortsColor: '#365578', shoeColor: '#e85848', skinColor: '#f2cca9', hairColor: '#261d18', heightScale: 1.06, speed: 3.35, reactDelay: 0.55, returnDelay: 2.1 },
  { x: -10.4, z: 4.5, shirtColor: '#38c7e0', shortsColor: '#2b3442', shoeColor: '#f0f2f4', skinColor: '#e2b18c', hairColor: '#181515', heightScale: 0.92, speed: 2.85, reactDelay: 0.9, returnDelay: 1.8 },
  // Right promenade
  { x: 10.35, z: -3.6, shirtColor: '#52d17a', shortsColor: '#2d3a4f', shoeColor: '#f4f6f8', skinColor: '#f0c8a8', hairColor: '#2f2119', heightScale: 1.04, speed: 3.25, reactDelay: 0.42, returnDelay: 2.2 },
  { x: 10.4, z: 1.6, shirtColor: '#ff6fa8', shortsColor: '#35486e', shoeColor: '#ffffff', skinColor: '#f3d0b2', hairColor: '#1b1718', heightScale: 0.96, speed: 3.0, reactDelay: 0.75, returnDelay: 1.5 },
  // North (MTR side)
  { x: -4.2, z: -8.35, shirtColor: '#ff9636', shortsColor: '#2a3646', shoeColor: '#f0f0f0', skinColor: '#e0ad87', hairColor: '#1e1917', heightScale: 1.1, speed: 3.45, reactDelay: 0.35, returnDelay: 2.4 },
  { x: 3.9, z: -8.4, shirtColor: '#9b7dff', shortsColor: '#2d3f5a', shoeColor: '#f4f4f6', skinColor: '#eec4a2', hairColor: '#2a1f19', heightScale: 0.94, speed: 2.75, reactDelay: 1.1, returnDelay: 1.7 },
  // South (front camera side — left cluster & single right parent edge, clear of stage camera sightline)
  { x: -5.4, z: 8.25, shirtColor: '#4da6ff', shortsColor: '#24344c', shoeColor: '#f5f6f8', skinColor: '#f1c9a8', hairColor: '#1a1716', heightScale: 1.08, speed: 3.4, reactDelay: 0.6, returnDelay: 2.0 },
  { x: 6.4, z: 8.25, shirtColor: '#ff5c77', shortsColor: '#343e52', shoeColor: '#fafafa', skinColor: '#e8b994', hairColor: '#221a16', heightScale: 1.0, speed: 2.95, reactDelay: 1.35, returnDelay: 2.3 },
];

/**
 * 5 perimeter-to-perimeter adult commuters/shoppers who test their luck trying
 * not to get wet by timing gaps and sprinting across the firing splash square.
 */
const ADULT_CROSSER_CONFIGS: readonly AdultCrosserConfig[] = [
  // 1. Left colonnade <-> Right promenade
  { startX: -11.1, startZ: -4.4, destX: 11.1, destZ: -2.6, topColor: '#2e5c78', pantsColor: '#232c3a', skinColor: '#ecc09e', hairColor: '#1b1817', shoeColor: '#1f2228', bagColor: '#46382e', scaleY: 1.02, scaleXZ: 1.0, baseSpeed: 3.65, triggerThreshold: 1.0 },
  // 2. Right promenade <-> Left colonnade
  { startX: 11.2, startZ: 3.8, destX: -11.0, destZ: 2.2, topColor: '#d9d0c2', pantsColor: '#384659', skinColor: '#f2cba8', hairColor: '#2a1f1a', shoeColor: '#352f29', bagColor: '#252d38', scaleY: 0.96, scaleXZ: 0.95, baseSpeed: 3.35, triggerThreshold: 1.45 },
  // 3. North MTR <-> South-left
  { startX: -5.2, startZ: -8.8, destX: -4.0, destZ: 8.9, topColor: '#5c725e', pantsColor: '#202226', skinColor: '#e2b18d', hairColor: '#181515', shoeColor: '#c9c6be', bagColor: '#695342', scaleY: 1.04, scaleXZ: 1.02, baseSpeed: 3.85, triggerThreshold: 1.9 },
  // 4. South-right <-> North MTR
  { startX: 4.6, startZ: 8.7, destX: 2.8, destZ: -8.8, topColor: '#c7685b', pantsColor: '#29374a', skinColor: '#f0c8a8', hairColor: '#3a291f', shoeColor: '#2c2926', scaleY: 0.98, scaleXZ: 0.96, baseSpeed: 3.5, triggerThreshold: 2.4 },
  // 5. Left colonnade <-> North-right MTR
  { startX: -11.1, startZ: -0.8, destX: 6.2, destZ: -8.7, topColor: '#3c4556', pantsColor: '#52493f', skinColor: '#d9a47e', hairColor: '#201c1c', shoeColor: '#1d1f24', bagColor: '#343b42', scaleY: 1.0, scaleXZ: 0.99, baseSpeed: 4.05, triggerThreshold: 2.9 },
];

/**
 * 8 adults enjoying takeaway food & drinks around the Tung Chung plaza
 * (6 standing on the dry perimeter + 2 seated on the south granite benches).
 */
const ADULT_EATER_CONFIGS: readonly AdultEaterConfig[] = [
  // Standing along left Citygate colonnade
  { x: -10.85, z: -1.65, food: 'burger', hasDrink: true, topColor: '#e8a87c', pantsColor: '#2c3a4f', skinColor: '#f0c8a8', hairColor: '#1c1817', shoeColor: '#2e2925', bagColor: '#3a424d', scaleY: 0.99, scaleXZ: 0.98, bitePeriod: 3.6, phase: 0.2 },
  { x: -10.9, z: 1.95, food: 'fries', hasDrink: true, topColor: '#5e88a6', pantsColor: '#22262e', skinColor: '#e4b592', hairColor: '#2a1f19', shoeColor: '#d2cfc8', scaleY: 1.02, scaleXZ: 1.0, bitePeriod: 4.2, phase: 1.4 },
  // Standing along right promenade
  { x: 10.75, z: -0.85, food: 'burger', hasDrink: true, topColor: '#f2eadc', pantsColor: '#3d5169', skinColor: '#f4d3b6', hairColor: '#3b2b20', shoeColor: '#262422', bagColor: '#5a4332', scaleY: 0.97, scaleXZ: 0.96, bitePeriod: 3.9, phase: 2.5 },
  { x: 10.85, z: 4.95, food: 'icecream', hasDrink: false, topColor: '#d97e96', pantsColor: '#2b3342', skinColor: '#ecc09e', hairColor: '#181616', shoeColor: '#f0f0f0', scaleY: 0.94, scaleXZ: 0.93, bitePeriod: 3.3, phase: 0.9 },
  // Standing on north MTR side
  { x: -0.2, z: -8.85, food: 'fries', hasDrink: true, topColor: '#4f6e5c', pantsColor: '#4a4138', skinColor: '#d8a37c', hairColor: '#1d1918', shoeColor: '#22252b', bagColor: '#2d333b', scaleY: 1.03, scaleXZ: 1.01, bitePeriod: 4.5, phase: 1.9 },
  // Standing on south front-left (clear of stage camera)
  { x: -6.85, z: 8.75, food: 'icecream', hasDrink: true, topColor: '#f5d27a', pantsColor: '#29384d', skinColor: '#f1c9a8', hairColor: '#2b2019', shoeColor: '#33363e', scaleY: 0.96, scaleXZ: 0.95, bitePeriod: 3.5, phase: 3.1 },
  // Seated on front-left granite bench (bench centered at z = 10.6, top y = 0.60, front face z = 10.21)
  { x: -11.4, z: 10.5, yaw: Math.atan2(11.4, -10.5), seated: true, food: 'fries', hasDrink: true, topColor: '#6f8ea8', pantsColor: '#232e3f', skinColor: '#e6b896', hairColor: '#191616', shoeColor: '#242222', bagColor: '#4a3c30', scaleY: 1.0, scaleXZ: 0.98, bitePeriod: 3.8, phase: 0.7 },
  // Seated on front-right granite bench (bench centered at z = 10.6, top y = 0.60, front face z = 10.21)
  { x: 11.3, z: 10.5, yaw: Math.atan2(-11.3, -10.5), seated: true, food: 'burger', hasDrink: true, topColor: '#c96b59', pantsColor: '#2f343f', skinColor: '#f0c8a8', hairColor: '#32231b', shoeColor: '#d0ccc4', scaleY: 0.98, scaleXZ: 0.97, bitePeriod: 4.1, phase: 2.2 },
];

function generateAdultSpecs(): AdultSpec[] {
  const rand = createSeededRandom(20261221);
  const adults: AdultSpec[] = [];

  const pushAdult = (
    x: number,
    z: number,
    yawOffset = 0,
    forcedPose?: ArmPose
  ) => {
    const baseYaw = Math.atan2(-x, -z);
    const poseRoll = rand();
    let pose: ArmPose = forcedPose ?? 'relaxed';
    if (!forcedPose) {
      if (poseRoll < 0.44) pose = 'relaxed';
      else if (poseRoll < 0.72) pose = 'forward';
      else if (poseRoll < 0.9) pose = 'filming';
      else pose = 'couple-lean';
    }
    const hairRoll = rand();
    const hairStyle: HairStyle = hairRoll < 0.46 ? 'short' : hairRoll < 0.78 ? 'medium' : 'bob';

    adults.push({
      x,
      y: DRY_Y,
      z,
      yaw: baseYaw + yawOffset,
      scaleY: 0.91 + rand() * 0.14,
      scaleXZ: 0.92 + rand() * 0.13,
      coatLong: rand() < 0.2,
      pose,
      hairStyle,
      hasBag: rand() < 0.42,
      topColor: pick(ADULT_TOP_PALETTE, rand()),
      pantsColor: pick(ADULT_PANTS_PALETTE, rand()),
      skinColor: pick(SKIN_PALETTE, rand()),
      hairColor: pick(HAIR_PALETTE, rand()),
      shoeColor: pick(SHOE_PALETTE, rand()),
      bagColor: pick(BAG_PALETTE, rand()),
    });
  };

  // Dedicated parents right beside each kid's dry-perimeter home anchor (9 parents)
  const parentOffsets: ReadonlyArray<[number, number]> = [
    [-0.58, -0.25], // left kid 1
    [-0.6, 0.22], // left kid 2
    [-0.58, 0.3], // left kid 3
    [0.58, -0.25], // right kid 1
    [0.6, 0.24], // right kid 2
    [-0.58, -0.35], // north kid 1
    [0.58, -0.35], // north kid 2
    [-0.6, 0.42], // south-left kid
    [0.62, 0.4], // south-right kid
  ];
  KID_ANCHORS.forEach((kid, idx) => {
    const [ox, oz] = parentOffsets[idx];
    pushAdult(kid.x + ox, kid.z + oz, (rand() - 0.5) * 0.18, idx % 3 === 0 ? 'filming' : 'forward');
  });

  // Left walkway — Citygate Outlets colonnade side (x ∈ [-12.4, -10.5], z ∈ [-6.6, 6.6])
  const leftGroups: ReadonlyArray<[number, number, number]> = [
    [-11.4, -5.8, 2],
    [-11.8, -2.1, 2],
    [-11.5, -0.2, 1],
    [-11.9, 2.7, 2],
    [-11.2, 5.8, 2],
  ];
  for (const [gx, gz, size] of leftGroups) {
    for (let m = 0; m < size; m++) {
      pushAdult(
        THREE.MathUtils.clamp(gx + (rand() - 0.5) * 0.45, -12.4, -10.5),
        THREE.MathUtils.clamp(gz + (m - (size - 1) * 0.5) * 0.68, -6.6, 6.6),
        (m === 0 ? 0.1 : -0.1) + (rand() - 0.5) * 0.14
      );
    }
  }

  // Right promenade (x ∈ [10.5, 12.6], z ∈ [-6.8, 7.2]) — clear of benches (z = ±11) & lamps (x = 13.8)
  const rightGroups: ReadonlyArray<[number, number, number]> = [
    [11.4, -5.8, 2],
    [11.8, -1.6, 2],
    [11.6, 0.1, 1],
    [11.9, 3.6, 2],
    [11.3, 6.3, 2],
  ];
  for (const [gx, gz, size] of rightGroups) {
    for (let m = 0; m < size; m++) {
      pushAdult(
        THREE.MathUtils.clamp(gx + (rand() - 0.5) * 0.45, 10.5, 12.6),
        THREE.MathUtils.clamp(gz + (m - (size - 1) * 0.5) * 0.68, -6.8, 7.2),
        (m === 0 ? -0.1 : 0.1) + (rand() - 0.5) * 0.14
      );
    }
  }

  // North — MTR Exit side (x ∈ [-8.4, 8.4], z ∈ [-10.2, -8.4])
  const northGroups: ReadonlyArray<[number, number, number]> = [
    [-7.6, -9.2, 2],
    [-1.4, -9.5, 2],
    [1.1, -9.1, 1],
    [6.8, -9.3, 2],
  ];
  for (const [gx, gz, size] of northGroups) {
    for (let m = 0; m < size; m++) {
      pushAdult(
        THREE.MathUtils.clamp(gx + (m - (size - 1) * 0.5) * 0.68, -8.4, 8.4),
        THREE.MathUtils.clamp(gz + (rand() - 0.5) * 0.4, -10.2, -8.4),
        (rand() - 0.5) * 0.22
      );
    }
  }

  // South — Front camera side: front-left cluster, right flank, and 1 parent near x = 2.6, z = 8.6
  // Keeps default stage camera [7.5, 4.0, 18.2] looking at [-1.0, 3.8, -3.5] wide open
  const southCoords: ReadonlyArray<[number, number, ArmPose?]> = [
    [-8.6, 8.9, 'relaxed'],
    [-7.9, 9.2, 'couple-lean'],
    [-3.1, 8.85, 'forward'],
    [-2.35, 9.1, 'filming'],
    [2.6, 8.6, 'filming'],
    [8.2, 8.75, 'relaxed'],
    [8.95, 9.1, 'forward'],
  ];
  for (const [sx, sz, pose] of southCoords) {
    pushAdult(sx, sz, (rand() - 0.5) * 0.18, pose);
  }

  return adults;
}

/**
 * Crowd controller for Tung Chung Citygate Outlets:
 *   - 42 realistic static instanced adults standing around all 4 dry perimeter walkways
 *   - 8 animated adults eating takeaway food & drinks around the plaza (including 2 seated on south benches)
 *   - 5 articulated crossing adults who time the jets and sprint across trying not to get wet
 *   - 9 articulated animated kids who excitedly run into the splash zone when water jets fire,
 *     hop & play near active jets, and jog back to their parents when the water stops.
 */
export class TungChungCrowd {
  readonly group = new THREE.Group();

  private readonly staticAdultCount: number;
  private readonly kids: KidActor[] = [];
  private readonly crossers: AdultCrosser[] = [];
  private readonly eaters: AdultEater[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private sustainedFireTime = 0;

  constructor() {
    this.group.name = 'TungChungCrowd';
    const adults = generateAdultSpecs();
    this.staticAdultCount = adults.length;
    this.buildAdults(adults);
    this.buildEaters();
    this.buildCrossers();
    this.buildKids();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildAdults(people: AdultSpec[]): void {
    const count = people.length;

    const shoeGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.065, 0.21));
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.066, 0.052, 0.78, 8));
    const torsoGeo = this.trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.56, 10));
    const shouldersGeo = this.trackGeo(new THREE.SphereGeometry(0.188, 10, 8));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.035, 0.48, 8));
    armGeo.translate(0, -0.24, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 6, 6));
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.054, 0.11, 8));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const hairGeo = this.trackGeo(new THREE.SphereGeometry(0.118, 10, 8));
    const bagGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.1));
    const phoneGeo = this.trackGeo(new THREE.BoxGeometry(0.068, 0.125, 0.012));

    const clothMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.05 })
    );
    const pantsMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0.04 })
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.03 })
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.06 })
    );
    const shoeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.08 })
    );
    const bagMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.06 })
    );
    const phoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1b2733',
        emissive: '#355872',
        emissiveIntensity: 0.4,
        roughness: 0.35,
        metalness: 0.3,
      })
    );

    const bagCount = people.filter((p) => p.hasBag).length;
    const phoneCount = people.filter((p) => p.pose === 'filming').length;

    const shoesMesh = new THREE.InstancedMesh(shoeGeo, shoeMat, count * 2);
    const legsMesh = new THREE.InstancedMesh(legGeo, pantsMat, count * 2);
    const torsoMesh = new THREE.InstancedMesh(torsoGeo, clothMat, count);
    const shouldersMesh = new THREE.InstancedMesh(shouldersGeo, clothMat, count);
    const armsMesh = new THREE.InstancedMesh(armGeo, clothMat, count * 2);
    const handsMesh = new THREE.InstancedMesh(handGeo, skinMat, count * 2);
    const neckMesh = new THREE.InstancedMesh(neckGeo, skinMat, count);
    const headMesh = new THREE.InstancedMesh(headGeo, skinMat, count);
    const hairMesh = new THREE.InstancedMesh(hairGeo, hairMat, count);
    const bagsMesh = new THREE.InstancedMesh(bagGeo, bagMat, Math.max(1, bagCount));
    const phonesMesh = new THREE.InstancedMesh(phoneGeo, phoneMat, Math.max(1, phoneCount));
    bagsMesh.count = bagCount;
    phonesMesh.count = phoneCount;

    const allMeshes = [
      shoesMesh,
      legsMesh,
      torsoMesh,
      shouldersMesh,
      armsMesh,
      handsMesh,
      neckMesh,
      headMesh,
      hairMesh,
      bagsMesh,
      phonesMesh,
    ];
    for (const m of allMeshes) {
      m.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      this.group.add(m);
    }

    const root = new THREE.Object3D();
    const leftShoe = new THREE.Object3D();
    const rightShoe = new THREE.Object3D();
    const leftLeg = new THREE.Object3D();
    const rightLeg = new THREE.Object3D();
    const torso = new THREE.Object3D();
    const shoulders = new THREE.Object3D();
    const leftArmPivot = new THREE.Object3D();
    const rightArmPivot = new THREE.Object3D();
    const leftHandTip = new THREE.Object3D();
    const rightHandTip = new THREE.Object3D();
    const neck = new THREE.Object3D();
    const headPivot = new THREE.Object3D();
    const headNode = new THREE.Object3D();
    const hairNode = new THREE.Object3D();
    const bagNode = new THREE.Object3D();
    const phoneNode = new THREE.Object3D();

    leftShoe.position.set(-0.095, 0.032, 0.035);
    rightShoe.position.set(0.095, 0.032, 0.035);
    leftLeg.position.set(-0.092, 0.44, 0);
    rightLeg.position.set(0.092, 0.44, 0);
    shoulders.position.set(0, 1.33, 0);
    shoulders.scale.set(1.12, 0.44, 0.62);

    leftArmPivot.position.set(-0.215, 1.29, 0.01);
    rightArmPivot.position.set(0.215, 1.29, 0.01);
    leftHandTip.position.set(0, -0.49, 0);
    rightHandTip.position.set(0, -0.49, 0);
    phoneNode.position.set(-0.02, -0.48, 0.055);
    phoneNode.rotation.set(0.25, -0.08, 0);

    neck.position.set(0, 1.41, 0);
    headPivot.position.set(0, 1.43, 0);
    headPivot.rotation.set(-0.1, 0, 0);
    headNode.position.set(0, 0.125, 0.01);
    headNode.scale.set(0.92, 1.08, 0.98);
    bagNode.position.set(0, 1.08, -0.14);

    leftArmPivot.add(leftHandTip);
    rightArmPivot.add(rightHandTip, phoneNode);
    headPivot.add(headNode, hairNode);
    root.add(
      leftShoe,
      rightShoe,
      leftLeg,
      rightLeg,
      torso,
      shoulders,
      leftArmPivot,
      rightArmPivot,
      neck,
      headPivot,
      bagNode
    );

    const tmpColor = new THREE.Color();
    let bagIdx = 0;
    let phoneIdx = 0;

    for (let i = 0; i < count; i++) {
      const p = people[i];
      root.position.set(p.x, p.y, p.z);
      root.rotation.set(0, p.yaw, 0);
      root.scale.set(p.scaleXZ, p.scaleY, p.scaleXZ);

      const stanceSpread = ((i % 3) - 1) * 0.025;
      leftLeg.rotation.set(0, 0, -stanceSpread);
      rightLeg.rotation.set(0, 0, stanceSpread);

      if (p.coatLong) {
        torso.position.set(0, 1.02, 0);
        torso.scale.set(1.06, 1.24, 0.65);
      } else {
        torso.position.set(0, 1.09, 0);
        torso.scale.set(1.02, 1.0, 0.61);
      }

      if (p.pose === 'filming') {
        leftArmPivot.rotation.set(-0.08, 0, -0.07);
        rightArmPivot.rotation.set(-1.92, 0.14, 0.08);
      } else if (p.pose === 'forward') {
        leftArmPivot.rotation.set(-0.32, -0.18, 0.05);
        rightArmPivot.rotation.set(-0.32, 0.18, -0.05);
      } else if (p.pose === 'couple-lean') {
        leftArmPivot.rotation.set(-0.14, 0, -0.11);
        rightArmPivot.rotation.set(-0.22, 0, 0.12);
      } else {
        leftArmPivot.rotation.set(-0.05, 0, -0.06);
        rightArmPivot.rotation.set(-0.06, 0, 0.06);
      }

      if (p.hairStyle === 'bob') {
        hairNode.position.set(0, 0.135, -0.025);
        hairNode.scale.set(1.08, 1.18, 1.06);
      } else if (p.hairStyle === 'medium') {
        hairNode.position.set(0, 0.155, -0.022);
        hairNode.scale.set(1.04, 1.06, 1.04);
      } else {
        hairNode.position.set(0, 0.172, -0.018);
        hairNode.scale.set(0.98, 0.9, 1.0);
      }

      root.updateMatrixWorld(true);

      shoesMesh.setMatrixAt(i * 2, leftShoe.matrixWorld);
      shoesMesh.setMatrixAt(i * 2 + 1, rightShoe.matrixWorld);
      tmpColor.set(p.shoeColor);
      shoesMesh.setColorAt(i * 2, tmpColor);
      shoesMesh.setColorAt(i * 2 + 1, tmpColor);

      legsMesh.setMatrixAt(i * 2, leftLeg.matrixWorld);
      legsMesh.setMatrixAt(i * 2 + 1, rightLeg.matrixWorld);
      tmpColor.set(p.pantsColor);
      legsMesh.setColorAt(i * 2, tmpColor);
      legsMesh.setColorAt(i * 2 + 1, tmpColor);

      torsoMesh.setMatrixAt(i, torso.matrixWorld);
      shouldersMesh.setMatrixAt(i, shoulders.matrixWorld);
      armsMesh.setMatrixAt(i * 2, leftArmPivot.matrixWorld);
      armsMesh.setMatrixAt(i * 2 + 1, rightArmPivot.matrixWorld);
      tmpColor.set(p.topColor);
      torsoMesh.setColorAt(i, tmpColor);
      shouldersMesh.setColorAt(i, tmpColor);
      armsMesh.setColorAt(i * 2, tmpColor);
      armsMesh.setColorAt(i * 2 + 1, tmpColor);

      handsMesh.setMatrixAt(i * 2, leftHandTip.matrixWorld);
      handsMesh.setMatrixAt(i * 2 + 1, rightHandTip.matrixWorld);
      neckMesh.setMatrixAt(i, neck.matrixWorld);
      headMesh.setMatrixAt(i, headNode.matrixWorld);
      tmpColor.set(p.skinColor);
      handsMesh.setColorAt(i * 2, tmpColor);
      handsMesh.setColorAt(i * 2 + 1, tmpColor);
      neckMesh.setColorAt(i, tmpColor);
      headMesh.setColorAt(i, tmpColor);

      hairMesh.setMatrixAt(i, hairNode.matrixWorld);
      tmpColor.set(p.hairColor);
      hairMesh.setColorAt(i, tmpColor);

      if (p.hasBag) {
        bagsMesh.setMatrixAt(bagIdx, bagNode.matrixWorld);
        tmpColor.set(p.bagColor);
        bagsMesh.setColorAt(bagIdx, tmpColor);
        bagIdx++;
      }
      if (p.pose === 'filming') {
        phonesMesh.setMatrixAt(phoneIdx, phoneNode.matrixWorld);
        phoneIdx++;
      }
    }

    for (const m of allMeshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private buildCrossers(): void {
    // Shared articulated adult geometries (local scale ~1.72m tall)
    const shoeGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.065, 0.21));
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.066, 0.052, 0.78, 8));
    legGeo.translate(0, -0.39, 0);
    const torsoGeo = this.trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.56, 10));
    const shouldersGeo = this.trackGeo(new THREE.SphereGeometry(0.188, 10, 8));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.035, 0.48, 8));
    armGeo.translate(0, -0.24, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 6, 6));
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.054, 0.11, 8));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const hairGeo = this.trackGeo(new THREE.SphereGeometry(0.118, 10, 8));
    const bagGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.1));

    ADULT_CROSSER_CONFIGS.forEach((cfg, idx) => {
      const topMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.topColor, roughness: 0.82, metalness: 0.05 })
      );
      const pantsMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.pantsColor, roughness: 0.88, metalness: 0.04 })
      );
      const skinMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.72, metalness: 0.03 })
      );
      const hairMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.82, metalness: 0.06 })
      );
      const shoeMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.shoeColor, roughness: 0.78, metalness: 0.08 })
      );

      const root = new THREE.Group();
      root.scale.set(cfg.scaleXZ, cfg.scaleY, cfg.scaleXZ);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const makeLeg = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.83, 0);

        const leg = new THREE.Mesh(legGeo, pantsMat);
        pivot.add(leg);

        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.798, 0.035);
        pivot.add(shoe);

        return pivot;
      };
      const leftLegPivot = makeLeg(-0.092);
      const rightLegPivot = makeLeg(0.092);
      bodyGroup.add(leftLegPivot, rightLegPivot);

      const torso = new THREE.Mesh(torsoGeo, topMat);
      torso.position.set(0, 1.09, 0);
      torso.scale.set(1.02, 1.0, 0.61);
      bodyGroup.add(torso);

      const shoulders = new THREE.Mesh(shouldersGeo, topMat);
      shoulders.position.set(0, 1.33, 0);
      shoulders.scale.set(1.12, 0.44, 0.62);
      bodyGroup.add(shoulders);

      const makeArm = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 1.29, 0.01);

        const arm = new THREE.Mesh(armGeo, topMat);
        pivot.add(arm);

        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.set(0, -0.49, 0);
        pivot.add(hand);

        return pivot;
      };
      const leftArmPivot = makeArm(-0.215);
      const rightArmPivot = makeArm(0.215);
      bodyGroup.add(leftArmPivot, rightArmPivot);

      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 1.41, 0);
      bodyGroup.add(neck);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.set(0, 1.555, 0.01);
      head.scale.set(0.92, 1.08, 0.98);
      bodyGroup.add(head);

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.59, -0.018);
      hair.scale.set(1.02, 0.96, 1.02);
      bodyGroup.add(hair);

      if (cfg.bagColor) {
        const bagMat = this.trackMat(
          new THREE.MeshStandardMaterial({ color: cfg.bagColor, roughness: 0.8, metalness: 0.06 })
        );
        const bag = new THREE.Mesh(bagGeo, bagMat);
        bag.position.set(0, 1.08, -0.14);
        bodyGroup.add(bag);
      }

      const initYaw = Math.atan2(cfg.destX - cfg.startX, cfg.destZ - cfg.startZ);
      root.position.set(cfg.startX, DRY_Y, cfg.startZ);
      root.rotation.y = initYaw;
      this.group.add(root);

      this.crossers.push({
        root,
        bodyGroup,
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        startX: cfg.startX,
        startZ: cfg.startZ,
        destX: cfg.destX,
        destZ: cfg.destZ,
        x: cfg.startX,
        y: DRY_Y,
        z: cfg.startZ,
        yaw: initYaw,
        state: 'waiting',
        cooldown: 0,
        triggerThreshold: cfg.triggerThreshold,
        baseSpeed: cfg.baseSpeed,
        stride: idx * 1.1,
        shieldAmt: 0,
        dodgeTimer: 0,
        sizeUpTimer: 0,
        phase: idx * 1.43,
      });
    });
  }

  private buildEaters(): void {
    // Shared adult geometries
    const shoeGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.065, 0.21));
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.066, 0.052, 0.78, 8));
    legGeo.translate(0, -0.39, 0);
    const thighGeo = this.trackGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.42, 8));
    thighGeo.rotateX(Math.PI / 2);
    thighGeo.translate(0, 0, 0.21);
    const shinGeo = this.trackGeo(new THREE.CylinderGeometry(0.056, 0.048, 0.56, 8));
    shinGeo.translate(0, -0.28, 0);
    const torsoGeo = this.trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.56, 10));
    const shouldersGeo = this.trackGeo(new THREE.SphereGeometry(0.188, 10, 8));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.035, 0.48, 8));
    armGeo.translate(0, -0.24, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 6, 6));
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.054, 0.11, 8));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const hairGeo = this.trackGeo(new THREE.SphereGeometry(0.118, 10, 8));
    const bagGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.1));

    // Stylized takeaway food & beverage geometries & materials
    const bunGeo = this.trackGeo(new THREE.CylinderGeometry(0.082, 0.078, 0.042, 10));
    const pattyGeo = this.trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.024, 10));
    const lettuceGeo = this.trackGeo(new THREE.CylinderGeometry(0.084, 0.084, 0.012, 10));
    const fryBoxGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.13, 0.065));
    const fryStickGeo = this.trackGeo(new THREE.BoxGeometry(0.02, 0.085, 0.02));
    const coneGeo = this.trackGeo(new THREE.ConeGeometry(0.052, 0.14, 10));
    coneGeo.rotateX(Math.PI);
    const scoopGeo = this.trackGeo(new THREE.SphereGeometry(0.064, 10, 8));
    const cupGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.038, 0.15, 10));
    const lidGeo = this.trackGeo(new THREE.CylinderGeometry(0.054, 0.054, 0.018, 10));
    const strawGeo = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6));

    const bunMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#d89b4d', roughness: 0.78 }));
    const pattyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#563120', roughness: 0.85 }));
    const lettuceMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5ea844', roughness: 0.75 }));
    const fryBoxMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#d9382c', roughness: 0.65 }));
    const fryMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f4c542', roughness: 0.7 }));
    const coneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cf9e64', roughness: 0.82 }));
    const scoopMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fff3e0', roughness: 0.58 }));
    const cupMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f2f4f7', roughness: 0.45 }));
    const lidMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dce4eb', roughness: 0.38 }));
    const strawMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e6423a', roughness: 0.4 }));

    for (const cfg of ADULT_EATER_CONFIGS) {
      const topMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.topColor, roughness: 0.82, metalness: 0.05 })
      );
      const pantsMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.pantsColor, roughness: 0.88, metalness: 0.04 })
      );
      const skinMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.72, metalness: 0.03 })
      );
      const hairMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.82, metalness: 0.06 })
      );
      const shoeMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.shoeColor, roughness: 0.78, metalness: 0.08 })
      );

      const root = new THREE.Group();
      root.scale.set(cfg.scaleXZ, cfg.scaleY, cfg.scaleXZ);
      root.position.set(cfg.x, DRY_Y, cfg.z);
      root.rotation.y = cfg.yaw ?? Math.atan2(-cfg.x, -cfg.z);

      const bodyGroup = new THREE.Group();
      if (cfg.seated) {
        // Drop hips onto top of the 0.60m granite bench (0.83 - 0.20 = 0.63)
        bodyGroup.position.y = -0.2;
      }
      root.add(bodyGroup);

      if (cfg.seated) {
        for (const sx of [-0.095, 0.095]) {
          const thigh = new THREE.Mesh(thighGeo, pantsMat);
          thigh.position.set(sx, 0.83, 0);
          bodyGroup.add(thigh);

          const shin = new THREE.Mesh(shinGeo, pantsMat);
          shin.position.set(sx, 0.83, 0.42);
          bodyGroup.add(shin);

          const shoe = new THREE.Mesh(shoeGeo, shoeMat);
          shoe.position.set(sx, 0.255, 0.455);
          bodyGroup.add(shoe);
        }
      } else {
        for (const sx of [-0.092, 0.092]) {
          const leg = new THREE.Mesh(legGeo, pantsMat);
          leg.position.set(sx, 0.83, 0);
          bodyGroup.add(leg);

          const shoe = new THREE.Mesh(shoeGeo, shoeMat);
          shoe.position.set(sx, 0.032, 0.035);
          bodyGroup.add(shoe);
        }
      }

      const torso = new THREE.Mesh(torsoGeo, topMat);
      torso.position.set(0, 1.09, 0);
      torso.scale.set(1.02, 1.0, 0.61);
      bodyGroup.add(torso);

      const shoulders = new THREE.Mesh(shouldersGeo, topMat);
      shoulders.position.set(0, 1.33, 0);
      shoulders.scale.set(1.12, 0.44, 0.62);
      bodyGroup.add(shoulders);

      // Left arm (optionally holding takeaway cup + straw)
      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.215, 1.29, 0.01);
      leftArmPivot.add(new THREE.Mesh(armGeo, topMat));
      const leftHand = new THREE.Mesh(handGeo, skinMat);
      leftHand.position.set(0, -0.49, 0);
      leftArmPivot.add(leftHand);
      if (cfg.hasDrink) {
        const drink = new THREE.Group();
        drink.position.set(0.02, -0.5, 0.055);
        drink.rotation.x = 0.72; // keeps cup upright when left arm is bent forward
        drink.add(new THREE.Mesh(cupGeo, cupMat));
        const lid = new THREE.Mesh(lidGeo, lidMat);
        lid.position.y = 0.08;
        drink.add(lid);
        const straw = new THREE.Mesh(strawGeo, strawMat);
        straw.position.set(0.01, 0.125, 0);
        drink.add(straw);
        leftArmPivot.add(drink);
      }
      bodyGroup.add(leftArmPivot);

      // Right arm holding food prop
      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.215, 1.29, 0.01);
      rightArmPivot.add(new THREE.Mesh(armGeo, topMat));
      const rightHand = new THREE.Mesh(handGeo, skinMat);
      rightHand.position.set(0, -0.49, 0);
      rightArmPivot.add(rightHand);

      const foodProp = new THREE.Group();
      foodProp.position.set(-0.02, -0.52, 0.06);
      foodProp.rotation.x = 1.1; // orient upright when arm is raised toward mouth
      if (cfg.food === 'burger') {
        const bBot = new THREE.Mesh(bunGeo, bunMat);
        bBot.position.y = -0.028;
        const patty = new THREE.Mesh(pattyGeo, pattyMat);
        const lettuce = new THREE.Mesh(lettuceGeo, lettuceMat);
        lettuce.position.y = 0.018;
        const bTop = new THREE.Mesh(bunGeo, bunMat);
        bTop.position.y = 0.04;
        bTop.scale.set(0.98, 1.15, 0.98);
        foodProp.add(bBot, patty, lettuce, bTop);
      } else if (cfg.food === 'fries') {
        const box = new THREE.Mesh(fryBoxGeo, fryBoxMat);
        foodProp.add(box);
        for (let f = 0; f < 5; f++) {
          const stick = new THREE.Mesh(fryStickGeo, fryMat);
          stick.position.set((f - 2) * 0.019, 0.085 + (f % 2) * 0.018, ((f % 3) - 1) * 0.012);
          stick.rotation.z = (f - 2) * 0.09;
          foodProp.add(stick);
        }
      } else {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = -0.03;
        const scoop = new THREE.Mesh(scoopGeo, scoopMat);
        scoop.position.y = 0.065;
        foodProp.add(cone, scoop);
      }
      rightArmPivot.add(foodProp);
      bodyGroup.add(rightArmPivot);

      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 1.41, 0);
      bodyGroup.add(neck);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 1.43, 0);
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.set(0, 0.125, 0.01);
      head.scale.set(0.92, 1.08, 0.98);
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 0.16, -0.018);
      hair.scale.set(1.02, 0.96, 1.02);
      headPivot.add(head, hair);
      bodyGroup.add(headPivot);

      if (cfg.bagColor) {
        const bagMat = this.trackMat(
          new THREE.MeshStandardMaterial({ color: cfg.bagColor, roughness: 0.8, metalness: 0.06 })
        );
        const bag = new THREE.Mesh(bagGeo, bagMat);
        bag.position.set(0, 1.08, -0.14);
        bodyGroup.add(bag);
      }

      this.group.add(root);
      this.eaters.push({
        rightArmPivot,
        leftArmPivot,
        headPivot,
        bitePeriod: cfg.bitePeriod,
        phase: cfg.phase,
        hasDrink: cfg.hasDrink,
      });
    }
  }

  private buildKids(): void {
    // Shared kid geometries (built in ~1.05m child-proportion local space)
    const shoeGeo = this.trackGeo(new THREE.BoxGeometry(0.085, 0.055, 0.16));
    const calfGeo = this.trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.22, 8));
    const shortGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.054, 0.2, 8));
    const torsoGeo = this.trackGeo(new THREE.CylinderGeometry(0.145, 0.125, 0.36, 10));
    const pelvisGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.16));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.034, 0.028, 0.31, 8));
    armGeo.translate(0, -0.155, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 6, 6));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.115, 12, 10));
    const hairGeo = this.trackGeo(new THREE.SphereGeometry(0.122, 12, 10));

    KID_ANCHORS.forEach((cfg, idx) => {
      const shirtMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.78, metalness: 0.04 })
      );
      const shortsMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.shortsColor, roughness: 0.84, metalness: 0.04 })
      );
      const skinMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.7, metalness: 0.02 })
      );
      const hairMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.82, metalness: 0.05 })
      );
      const shoeMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.shoeColor, roughness: 0.72, metalness: 0.06 })
      );

      const root = new THREE.Group();
      root.scale.setScalar(cfg.heightScale);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      // Legs pivoted at hips (y = 0.43)
      const makeLeg = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.43, 0);

        const shortsLeg = new THREE.Mesh(shortGeo, shortsMat);
        shortsLeg.position.y = -0.1;
        pivot.add(shortsLeg);

        const calf = new THREE.Mesh(calfGeo, skinMat);
        calf.position.y = -0.29;
        pivot.add(calf);

        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.402, 0.032);
        pivot.add(shoe);

        return pivot;
      };
      const leftLegPivot = makeLeg(-0.072);
      const rightLegPivot = makeLeg(0.072);
      bodyGroup.add(leftLegPivot, rightLegPivot);

      // Shorts waist + colorful tee
      const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
      pelvis.position.set(0, 0.46, 0);
      bodyGroup.add(pelvis);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.set(0, 0.67, 0);
      torso.scale.set(1.0, 1.0, 0.72);
      bodyGroup.add(torso);

      // Arms pivoted at shoulders (y = 0.81)
      const makeArm = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.81, 0);

        const arm = new THREE.Mesh(armGeo, shirtMat);
        pivot.add(arm);

        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.set(0, -0.32, 0);
        pivot.add(hand);

        return pivot;
      };
      const leftArmPivot = makeArm(-0.175);
      const rightArmPivot = makeArm(0.175);
      bodyGroup.add(leftArmPivot, rightArmPivot);

      // Head + hair cap (slightly larger head-to-body ratio reads authentically as child)
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.set(0, 0.96, 0.008);
      head.scale.set(0.96, 1.02, 0.98);
      bodyGroup.add(head);

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.0, -0.014);
      hair.scale.set(1.02, 0.86, 1.0);
      bodyGroup.add(hair);

      const homeYaw = Math.atan2(-cfg.x, -cfg.z);
      root.position.set(cfg.x, DRY_Y, cfg.z);
      root.rotation.y = homeYaw;
      this.group.add(root);

      this.kids.push({
        root,
        bodyGroup,
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        homeX: cfg.x,
        homeZ: cfg.z,
        x: cfg.x,
        y: DRY_Y,
        z: cfg.z,
        yaw: homeYaw,
        targetX: cfg.x,
        targetZ: cfg.z,
        state: 'waiting',
        timer: cfg.reactDelay,
        idleTimer: 0,
        speed: cfg.speed,
        phase: idx * 1.17,
        reactDelay: cfg.reactDelay,
        returnDelay: cfg.returnDelay,
        stride: idx * 0.9,
        hopAmp: 0,
      });
    });
  }

  private pickPlayTarget(activeJets: ReadonlyArray<ActiveJetPoint>, avoidX?: number, avoidZ?: number): [number, number] {
    if (activeJets.length > 0) {
      // Try a few times to pick a jet not identical to the avoided spot
      let jet = activeJets[Math.floor(Math.random() * activeJets.length)];
      if (avoidX !== undefined && avoidZ !== undefined) {
        for (let t = 0; t < 4; t++) {
          const candidate = activeJets[Math.floor(Math.random() * activeJets.length)];
          if (Math.hypot(candidate.x - avoidX, candidate.z - avoidZ) > 1.3) {
            jet = candidate;
            break;
          }
        }
      }
      const ang = Math.random() * Math.PI * 2;
      const dist = 0.65 + Math.random() * 0.85;
      return [
        THREE.MathUtils.clamp(jet.x + Math.cos(ang) * dist, -PLAY_HALF_W, PLAY_HALF_W),
        THREE.MathUtils.clamp(jet.z + Math.sin(ang) * dist, -PLAY_HALF_D, PLAY_HALF_D),
      ];
    }
    return [
      (Math.random() * 2 - 1) * (PLAY_HALF_W * 0.78),
      (Math.random() * 2 - 1) * (PLAY_HALF_D * 0.78),
    ];
  }

  private findNearestJet(x: number, z: number, activeJets: ReadonlyArray<ActiveJetPoint>): { jet: ActiveJetPoint | null; dist: number } {
    let best: ActiveJetPoint | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < activeJets.length; i++) {
      const j = activeJets[i];
      const d = Math.hypot(j.x - x, j.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = j;
      }
    }
    return { jet: best, dist: bestDist };
  }

  update(
    dt: number,
    time: number,
    activeJets: ReadonlyArray<ActiveJetPoint>,
    totalFlow: number
  ): void {
    const safeDt = Math.min(0.05, dt);
    const waterOn = activeJets.length > 0 || totalFlow > 0.04;
    const waterOff = activeJets.length === 0 && totalFlow < 0.02;

    if (waterOn) {
      this.sustainedFireTime += safeDt;
    } else {
      this.sustainedFireTime = Math.max(0, this.sustainedFireTime - safeDt * 1.5);
    }

    // Update crossing adults who time the jets and sprint across trying not to get wet
    for (let i = 0; i < this.crossers.length; i++) {
      const a = this.crossers[i];
      if (a.cooldown > 0) a.cooldown = Math.max(0, a.cooldown - safeDt);
      if (a.dodgeTimer > 0) a.dodgeTimer = Math.max(0, a.dodgeTimer - safeDt);

      if (a.state === 'waiting') {
        if (this.sustainedFireTime >= a.triggerThreshold && a.cooldown <= 0) {
          a.state = 'sizing-up';
          a.sizeUpTimer = 0.4 + Math.random() * 0.35;
        }
      } else if (a.state === 'sizing-up') {
        a.sizeUpTimer -= safeDt;
        if (a.sizeUpTimer <= 0) {
          a.state = 'running';
        }
      } else {
        const toDx = a.destX - a.x;
        const toDz = a.destZ - a.z;
        const dist = Math.hypot(toDx, toDz);
        if (dist < 0.55) {
          // Swap start <-> destination so next sprint goes back across the plaza
          const prevSX = a.startX;
          const prevSZ = a.startZ;
          a.startX = a.destX;
          a.startZ = a.destZ;
          a.destX = prevSX;
          a.destZ = prevSZ;
          a.state = 'waiting';
          a.cooldown = 3.2 + Math.random() * 3.8;
        } else {
          let dirX = toDx / dist;
          let dirZ = toDz / dist;
          let nearTallJet = false;

          // Actively weave around active water jets trying to stay dry
          const avoidRadius = 2.2;
          for (let j = 0; j < activeJets.length; j++) {
            const jet = activeJets[j];
            if (jet.height <= 0.35) continue;
            const ox = a.x - jet.x;
            const oz = a.z - jet.z;
            const jd = Math.hypot(ox, oz);
            if (jd > 0.001 && jd < avoidRadius) {
              const weight = (avoidRadius - jd) / avoidRadius;
              const side = dirX * oz - dirZ * ox >= 0 ? 1 : -1;
              const latX = -dirZ * side;
              const latZ = dirX * side;
              dirX += (ox / jd * 0.55 + latX * 1.25) * weight * 1.45;
              dirZ += (oz / jd * 0.55 + latZ * 1.25) * weight * 1.45;
              if (jet.height > 0.8 && jd < 1.35) {
                nearTallJet = true;
              }
            }
          }

          if (nearTallJet) {
            a.dodgeTimer = 0.7;
          }

          const dirLen = Math.hypot(dirX, dirZ) || 1;
          dirX /= dirLen;
          dirZ /= dirLen;

          const moveSpeed = a.baseSpeed * (a.dodgeTimer > 0 ? 1.25 : 1.0);
          const step = Math.min(dist, moveSpeed * safeDt);
          a.x += dirX * step;
          a.z += dirZ * step;

          const desiredYaw = Math.atan2(dirX, dirZ);
          a.yaw = lerpAngle(a.yaw, desiredYaw, Math.min(1, safeDt * 8.5));
          a.stride += safeDt * moveSpeed * 4.4;
        }
      }

      a.shieldAmt = THREE.MathUtils.lerp(
        a.shieldAmt,
        a.state === 'running' && a.dodgeTimer > 0 ? 1.0 : 0.0,
        Math.min(1, safeDt * 8.0)
      );
    }

    // Gentle separation among active running adults
    const crosserMinSep = 0.9;
    for (let i = 0; i < this.crossers.length; i++) {
      const a = this.crossers[i];
      if (a.state !== 'running') continue;
      for (let j = i + 1; j < this.crossers.length; j++) {
        const b = this.crossers[j];
        if (b.state !== 'running') continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < crosserMinSep) {
          const push = (crosserMinSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }

    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      if (waterOff) {
        k.idleTimer += safeDt;
      } else {
        k.idleTimer = 0;
      }

      if (k.state === 'waiting') {
        if (waterOn) {
          k.timer -= safeDt;
          if (k.timer <= 0) {
            const [tx, tz] = this.pickPlayTarget(activeJets);
            k.targetX = tx;
            k.targetZ = tz;
            k.state = 'running-in';
          }
        } else {
          k.timer = k.reactDelay * (0.7 + Math.random() * 0.6);
        }
      } else if (k.state === 'running-in') {
        if (waterOff && k.idleTimer > k.returnDelay) {
          k.state = 'returning';
          k.targetX = k.homeX;
          k.targetZ = k.homeZ;
        } else {
          const dx = k.targetX - k.x;
          const dz = k.targetZ - k.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            k.state = 'playing';
            k.timer = 1.5 + Math.random() * 1.7;
          } else {
            const step = Math.min(dist, k.speed * safeDt);
            k.x += (dx / dist) * step;
            k.z += (dz / dist) * step;
            const desiredYaw = Math.atan2(dx, dz);
            k.yaw = lerpAngle(k.yaw, desiredYaw, Math.min(1, safeDt * 9.0));
            k.stride += safeDt * k.speed * 4.2;
          }
        }
      } else if (k.state === 'playing') {
        const nearest = this.findNearestJet(k.x, k.z, activeJets);
        // Dodge straight up out of a jet erupting directly underfoot
        if (nearest.jet && nearest.dist < 0.55 && nearest.jet.height > 1.0) {
          const awayAng = Math.atan2(k.z - nearest.jet.z, k.x - nearest.jet.x) + (Math.random() - 0.5) * 0.8;
          const hopDist = 1.2 + Math.random() * 1.0;
          k.targetX = THREE.MathUtils.clamp(nearest.jet.x + Math.cos(awayAng) * hopDist, -PLAY_HALF_W, PLAY_HALF_W);
          k.targetZ = THREE.MathUtils.clamp(nearest.jet.z + Math.sin(awayAng) * hopDist, -PLAY_HALF_D, PLAY_HALF_D);
          k.state = 'running-in';
        } else if (waterOff && k.idleTimer > k.returnDelay) {
          k.state = 'returning';
          k.targetX = k.homeX;
          k.targetZ = k.homeZ;
        } else {
          k.timer -= safeDt;
          if (nearest.jet) {
            const faceYaw = Math.atan2(nearest.jet.x - k.x, nearest.jet.z - k.z);
            k.yaw = lerpAngle(k.yaw, faceYaw, Math.min(1, safeDt * 5.0));
          }
          if (k.timer <= 0 && waterOn) {
            const [tx, tz] = this.pickPlayTarget(activeJets, k.x, k.z);
            k.targetX = tx;
            k.targetZ = tz;
            k.state = 'running-in';
          }
        }
        k.hopAmp = THREE.MathUtils.lerp(
          k.hopAmp,
          nearest.jet && nearest.dist < 2.4 ? 1.0 : 0.45,
          Math.min(1, safeDt * 5.0)
        );
      } else if (k.state === 'returning') {
        if (waterOn) {
          const [tx, tz] = this.pickPlayTarget(activeJets);
          k.targetX = tx;
          k.targetZ = tz;
          k.state = 'running-in';
        } else {
          const dx = k.homeX - k.x;
          const dz = k.homeZ - k.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.2) {
            k.x = k.homeX;
            k.z = k.homeZ;
            k.state = 'waiting';
            k.timer = k.reactDelay * (0.7 + Math.random() * 0.6);
          } else {
            const jogSpeed = k.speed * 0.8;
            const step = Math.min(dist, jogSpeed * safeDt);
            k.x += (dx / dist) * step;
            k.z += (dz / dist) * step;
            const desiredYaw = Math.atan2(dx, dz);
            k.yaw = lerpAngle(k.yaw, desiredYaw, Math.min(1, safeDt * 7.5));
            k.stride += safeDt * jogSpeed * 4.0;
          }
        }
      }
    }

    // Gentle kid-to-kid and kid-to-crosser separation inside the fountain so nobody overlaps
    const minSep = 0.85;
    for (let i = 0; i < this.kids.length; i++) {
      const a = this.kids[i];
      if (a.state === 'waiting') continue;
      for (let j = i + 1; j < this.kids.length; j++) {
        const b = this.kids[j];
        if (b.state === 'waiting') continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < minSep) {
          const push = (minSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
      for (let j = 0; j < this.crossers.length; j++) {
        const c = this.crossers[j];
        if (c.state !== 'running') continue;
        const dx = c.x - a.x;
        const dz = c.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 0.9) {
          const push = (0.9 - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          c.x += nx * push;
          c.z += nz * push;
        }
      }
    }

    // Animate eating adults around the plaza (cyclic raise-to-mouth bite + head nod + drink hold)
    for (let i = 0; i < this.eaters.length; i++) {
      const e = this.eaters[i];
      const u = ((time + e.phase) % e.bitePeriod) / e.bitePeriod;
      let biteAmt = 0;
      if (u < 0.16) {
        biteAmt = u / 0.16;
      } else if (u < 0.3) {
        biteAmt = 1.0;
      } else if (u < 0.46) {
        biteAmt = 1.0 - (u - 0.3) / 0.16;
      }
      const ease = biteAmt * biteAmt * (3 - 2 * biteAmt);
      e.rightArmPivot.rotation.set(
        THREE.MathUtils.lerp(-0.78, -1.82, ease),
        THREE.MathUtils.lerp(0.18, 0.38, ease),
        THREE.MathUtils.lerp(-0.08, -0.22, ease)
      );
      if (e.hasDrink) {
        e.leftArmPivot.rotation.set(
          -0.72 + Math.sin(time * 1.4 + e.phase) * 0.04,
          -0.12,
          0.08
        );
      } else {
        e.leftArmPivot.rotation.set(-0.08, 0, -0.06);
      }
      const chew = ease > 0.7 ? Math.sin(time * 14.0 + e.phase) * 0.04 : 0;
      e.headPivot.rotation.set(ease * 0.12 + chew, Math.sin(time * 0.9 + e.phase) * 0.1, 0);
    }

    // Apply transforms & energetic sprint/shield animations for crossing adults
    for (let i = 0; i < this.crossers.length; i++) {
      const a = this.crossers[i];
      a.y = groundHeightAt(a.x, a.z);

      let bobY = 0;
      let leanX = 0;
      let legL = 0;
      let legR = 0;
      let armLX = -0.05;
      let armRX = -0.06;
      let armLZ = -0.07;
      let armRZ = 0.07;

      if (a.state === 'running') {
        const s = Math.sin(a.stride);
        bobY = Math.abs(s) * 0.085;
        leanX = 0.24 + a.shieldAmt * 0.1;
        legL = s * 0.88;
        legR = -s * 0.88;
        armLX = -s * 0.78 - 0.35;
        const swingR = s * 0.78 - 0.35;
        armLZ = -0.18;
        // Blend right arm overhead to shield face/brow from nearby plumes while running
        armRX = THREE.MathUtils.lerp(swingR, -2.45, a.shieldAmt);
        armRZ = THREE.MathUtils.lerp(0.18, -0.28, a.shieldAmt);
      } else if (a.state === 'sizing-up') {
        const faceYaw = Math.atan2(a.destX - a.x, a.destZ - a.z);
        const glance = Math.sin(time * 7.5 + a.phase) * 0.24;
        a.yaw = lerpAngle(a.yaw, faceYaw + glance, Math.min(1, safeDt * 6.5));
        leanX = 0.14;
        bobY = Math.abs(Math.sin(time * 5.0 + a.phase)) * 0.02;
        armLX = -0.45;
        armRX = -0.45;
      } else {
        const faceYaw = Math.atan2(a.destX - a.x, a.destZ - a.z);
        a.yaw = lerpAngle(a.yaw, faceYaw, Math.min(1, safeDt * 3.0));
        bobY = Math.sin(time * 1.8 + a.phase) * 0.008;
      }

      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;
      a.bodyGroup.position.y = bobY;
      a.bodyGroup.rotation.x = leanX;
      a.leftLegPivot.rotation.x = legL;
      a.rightLegPivot.rotation.x = legR;
      a.leftArmPivot.rotation.set(armLX, 0, armLZ);
      a.rightArmPivot.rotation.set(armRX, 0, armRZ);
    }

    // Apply transforms & expressive child limb animations
    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      k.y = groundHeightAt(k.x, k.z);

      let bobY = 0;
      let leanX = 0;
      let legL = 0;
      let legR = 0;
      let armLX = 0;
      let armRX = 0;
      let armLZ = -0.1;
      let armRZ = 0.1;

      if (k.state === 'running-in' || k.state === 'returning') {
        const s = Math.sin(k.stride);
        bobY = Math.abs(s) * 0.065;
        leanX = k.state === 'running-in' ? 0.18 : 0.1;
        legL = s * 0.72;
        legR = -s * 0.72;
        armLX = k.state === 'running-in' ? -s * 0.68 - 0.35 : -s * 0.55;
        armRX = k.state === 'running-in' ? s * 0.68 - 0.35 : s * 0.55;
        armLZ = -0.22;
        armRZ = 0.22;
      } else if (k.state === 'playing') {
        const hopWave = Math.sin(time * 7.8 + k.phase);
        const hop = Math.max(0, hopWave) * 0.16 * k.hopAmp;
        bobY = hop;
        leanX = -0.06 + Math.sin(time * 3.2 + k.phase) * 0.05;
        legL = hop > 0.03 ? -0.38 : 0.08 * Math.sin(time * 6.0 + k.phase);
        legR = hop > 0.03 ? -0.24 : -0.08 * Math.sin(time * 6.0 + k.phase);
        // Excited raised waving arms around firing jets
        armLX = -2.25 + Math.sin(time * 8.5 + k.phase) * 0.42 * k.hopAmp;
        armRX = -2.25 + Math.cos(time * 8.2 + k.phase) * 0.42 * k.hopAmp;
        armLZ = -0.45 - Math.abs(Math.sin(time * 5.2 + k.phase)) * 0.2;
        armRZ = 0.45 + Math.abs(Math.cos(time * 5.0 + k.phase)) * 0.2;
      } else {
        // Waiting near parent with gentle curious sway
        const sway = Math.sin(time * 1.9 + k.phase);
        k.yaw = lerpAngle(k.yaw, Math.atan2(-k.x, -k.z) + sway * 0.12, Math.min(1, safeDt * 2.5));
        bobY = Math.sin(time * 2.6 + k.phase) * 0.012;
        armLX = -0.1 + sway * 0.08;
        armRX = -0.1 - sway * 0.08;
      }

      k.root.position.set(k.x, k.y, k.z);
      k.root.rotation.y = k.yaw;
      k.bodyGroup.position.y = bobY;
      k.bodyGroup.rotation.x = leanX;
      k.leftLegPivot.rotation.x = legL;
      k.rightLegPivot.rotation.x = legR;
      k.leftArmPivot.rotation.set(armLX, 0, armLZ);
      k.rightArmPivot.rotation.set(armRX, 0, armRZ);
    }
  }

  getStats(): TungChungCrowdStats {
    let kidsInside = 0;
    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      if (Math.abs(k.x) < 9.6 && Math.abs(k.z) < 7.2) {
        kidsInside++;
      }
    }
    let crossingAdults = 0;
    for (let i = 0; i < this.crossers.length; i++) {
      const a = this.crossers[i];
      if (Math.abs(a.x) < 9.6 && Math.abs(a.z) < 7.2) {
        crossingAdults++;
      }
    }
    return {
      adults: this.staticAdultCount + this.crossers.length + this.eaters.length,
      kids: this.kids.length,
      kidsInside,
      crossingAdults,
      eatingAdults: this.eaters.length,
    };
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
