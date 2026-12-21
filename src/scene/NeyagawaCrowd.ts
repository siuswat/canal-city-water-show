import * as THREE from 'three';

export interface ActiveJetPoint {
  x: number;
  z: number;
  height: number;
}

export interface NeyagawaCrowdStats {
  adults: number;
  kids: number;
  kidsInside: number;
}

type ArmPose = 'relaxed' | 'forward' | 'filming';
type KidState = 'waiting' | 'running-in' | 'playing' | 'returning';

interface ParentSpec {
  x: number;
  z: number;
  yaw: number;
  scaleY: number;
  scaleXZ: number;
  pose: ArmPose;
  hasBag: boolean;
  topColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  bagColor: string;
}

interface KidAnchor {
  angleDeg: number;
  homeR: number;
  shirtColor: string;
  shortsColor: string;
  shoeColor: string;
  skinColor: string;
  hairColor: string;
  hatColor?: string;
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

const OUTER_DRY_Y = -0.025;
const PAD_WET_Y = -0.045;
const YELLOW_LINE_R = 11.45;
const PLAY_MAX_R = 9.2;
const FENCE_EXCL_R = 2.25; // strictly outside central guardrail (R = 1.85m)

const TOP_PALETTE = [
  '#f4f1ea',
  '#b8d8ee',
  '#f5d0b8',
  '#dce6d5',
  '#355576',
  '#cf6f62',
  '#f0df94',
  '#7b90a0',
  '#647864',
  '#e0a2b2',
];
const PANTS_PALETTE = ['#28384e', '#3a4454', '#5c5246', '#222428', '#465a70'];
const SKIN_PALETTE = ['#f2cca9', '#e8ba96', '#dca682', '#f5d8bc', '#cf9570'];
const HAIR_PALETTE = ['#171516', '#261d18', '#3c2b20', '#201e20', '#4f3a2b'];
const SHOE_PALETTE = ['#f2f4f6', '#282c32', '#4a3d32', '#d4d0c8'];
const BAG_PALETTE = ['#3a312b', '#5d4a3a', '#2c3b4d', '#87725e'];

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
  const r = Math.hypot(x, z);
  const blend = THREE.MathUtils.clamp((r - (YELLOW_LINE_R - 0.3)) / 0.6, 0, 1);
  return THREE.MathUtils.lerp(PAD_WET_Y, OUTER_DRY_Y, blend);
}

/**
 * 12 playful Japanese summer park kids waiting just outside the yellow circular line
 * (avoiding front stage camera sightline 68°..112°).
 */
const KID_ANCHORS: readonly KidAnchor[] = [
  { angleDeg: 130, homeR: 12.0, shirtColor: '#ff6b4a', shortsColor: '#254266', shoeColor: '#f5f6f8', skinColor: '#f2cca9', hairColor: '#1b1716', hatColor: '#f5e8c8', heightScale: 0.98, speed: 3.1, reactDelay: 0.28, returnDelay: 1.7 },
  { angleDeg: 152, homeR: 12.05, shirtColor: '#ffd147', shortsColor: '#365578', shoeColor: '#e85848', skinColor: '#f4d3b6', hairColor: '#261d18', heightScale: 1.08, speed: 3.4, reactDelay: 0.45, returnDelay: 2.1 },
  { angleDeg: 175, homeR: 11.95, shirtColor: '#38c7e0', shortsColor: '#2b3442', shoeColor: '#f0f2f4', skinColor: '#e8ba96', hairColor: '#181515', hatColor: '#ffffff', heightScale: 0.92, speed: 2.9, reactDelay: 0.85, returnDelay: 1.8 },
  { angleDeg: 202, homeR: 12.0, shirtColor: '#ff6fa8', shortsColor: '#35486e', shoeColor: '#fafafa', skinColor: '#f3d0b2', hairColor: '#1b1718', hatColor: '#fce4ec', heightScale: 0.95, speed: 3.05, reactDelay: 0.55, returnDelay: 2.0 },
  { angleDeg: 228, homeR: 12.05, shirtColor: '#52d17a', shortsColor: '#2d3a4f', shoeColor: '#f4f6f8', skinColor: '#f0c8a8', hairColor: '#2f2119', heightScale: 1.05, speed: 3.3, reactDelay: 0.35, returnDelay: 2.3 },
  { angleDeg: 254, homeR: 12.0, shirtColor: '#ff9636', shortsColor: '#2a3646', shoeColor: '#f0f0f0', skinColor: '#e6b896', hairColor: '#1e1917', hatColor: '#d9ecff', heightScale: 1.1, speed: 3.5, reactDelay: 0.65, returnDelay: 1.9 },
  { angleDeg: 282, homeR: 12.0, shirtColor: '#9b7dff', shortsColor: '#2d3f5a', shoeColor: '#f4f4f6', skinColor: '#eec4a2', hairColor: '#2a1f19', heightScale: 0.94, speed: 2.8, reactDelay: 1.1, returnDelay: 1.6 },
  { angleDeg: 308, homeR: 12.05, shirtColor: '#4da6ff', shortsColor: '#24344c', shoeColor: '#f5f6f8', skinColor: '#f1c9a8', hairColor: '#1a1716', hatColor: '#fff2a8', heightScale: 1.06, speed: 3.35, reactDelay: 0.5, returnDelay: 2.2 },
  { angleDeg: 334, homeR: 11.95, shirtColor: '#ff5c77', shortsColor: '#343e52', shoeColor: '#fafafa', skinColor: '#e8b994', hairColor: '#221a16', heightScale: 1.0, speed: 3.0, reactDelay: 1.35, returnDelay: 2.4 },
  { angleDeg: 356, homeR: 12.05, shirtColor: '#32c9b8', shortsColor: '#293a4d', shoeColor: '#f2f4f6', skinColor: '#f2cba8', hairColor: '#1a1716', heightScale: 0.91, speed: 2.75, reactDelay: 0.95, returnDelay: 1.8 },
  { angleDeg: 24, homeR: 12.0, shirtColor: '#ffa726', shortsColor: '#2c3d54', shoeColor: '#ffffff', skinColor: '#f0c8a8', hairColor: '#231b18', hatColor: '#e8f5e9', heightScale: 1.03, speed: 3.2, reactDelay: 0.72, returnDelay: 2.1 },
  { angleDeg: 52, homeR: 12.0, shirtColor: '#e066ff', shortsColor: '#303b52', shoeColor: '#fafafa', skinColor: '#f4d3b6', hairColor: '#1d1718', heightScale: 0.96, speed: 2.95, reactDelay: 1.2, returnDelay: 2.5 },
];

function generateParentSpecs(): ParentSpec[] {
  const rand = createSeededRandom(20261222);
  const adults: ParentSpec[] = [];

  const pushAdult = (angDeg: number, r: number, forcedPose?: ArmPose) => {
    const rad = (angDeg * Math.PI) / 180;
    const x = Math.cos(rad) * r;
    const z = Math.sin(rad) * r;
    const baseYaw = Math.atan2(-x, -z);
    const roll = rand();
    const pose: ArmPose = forcedPose ?? (roll < 0.48 ? 'relaxed' : roll < 0.78 ? 'forward' : 'filming');
    adults.push({
      x,
      z,
      yaw: baseYaw + (rand() - 0.5) * 0.22,
      scaleY: 0.92 + rand() * 0.13,
      scaleXZ: 0.92 + rand() * 0.12,
      pose,
      hasBag: rand() < 0.4,
      topColor: pick(TOP_PALETTE, rand()),
      pantsColor: pick(PANTS_PALETTE, rand()),
      skinColor: pick(SKIN_PALETTE, rand()),
      hairColor: pick(HAIR_PALETTE, rand()),
      shoeColor: pick(SHOE_PALETTE, rand()),
      bagColor: pick(BAG_PALETTE, rand()),
    });
  };

  // One parent standing slightly behind/beside each kid outside the yellow boundary line (12)
  KID_ANCHORS.forEach((kid, idx) => {
    pushAdult(kid.angleDeg + (idx % 2 === 0 ? 4.2 : -4.2), 12.45 + rand() * 0.35, idx % 3 === 0 ? 'filming' : undefined);
  });

  // Extra watching park visitors around outer plaza (8) — clear of stage camera 68°..112°
  const extraAngles: ReadonlyArray<[number, number]> = [
    [140, 13.0],
    [188, 12.9],
    [216, 13.1],
    [268, 13.0],
    [296, 12.8],
    [322, 13.1],
    [12, 12.95],
    [40, 12.85],
  ];
  for (const [deg, r] of extraAngles) {
    pushAdult(deg, r);
  }

  return adults;
}

/**
 * Crowd controller for Osaka Neyagawa Park (大阪の寝屋川公園):
 *   - 20 static instanced parents & park visitors outside the yellow circular line
 *   - 12 articulated summer kids who run onto the circular brick splash pad when water fires,
 *     hop & play under outer arches & around the center geyser (staying outside R = 2.25m fence),
 *     and jog back to their parents when the water stops.
 */
export class NeyagawaCrowd {
  readonly group = new THREE.Group();

  private readonly adultCount: number;
  private readonly kids: KidActor[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.group.name = 'NeyagawaCrowd';
    const parents = generateParentSpecs();
    this.adultCount = parents.length;
    this.buildParents(parents);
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

  private buildParents(people: ParentSpec[]): void {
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

    const clothMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.05 }));
    const pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0.04 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.03 }));
    const hairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.06 }));
    const shoeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.08 }));
    const bagMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.06 }));
    const phoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1b2733', emissive: '#355872', emissiveIntensity: 0.3, roughness: 0.35 })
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
    const leftArm = new THREE.Object3D();
    const rightArm = new THREE.Object3D();
    const leftHand = new THREE.Object3D();
    const rightHand = new THREE.Object3D();
    const neck = new THREE.Object3D();
    const head = new THREE.Object3D();
    const hair = new THREE.Object3D();
    const bag = new THREE.Object3D();
    const phone = new THREE.Object3D();

    leftShoe.position.set(-0.095, 0.032, 0.035);
    rightShoe.position.set(0.095, 0.032, 0.035);
    leftLeg.position.set(-0.092, 0.44, 0);
    rightLeg.position.set(0.092, 0.44, 0);
    torso.position.set(0, 1.09, 0);
    torso.scale.set(1.02, 1.0, 0.61);
    shoulders.position.set(0, 1.33, 0);
    shoulders.scale.set(1.12, 0.44, 0.62);
    leftArm.position.set(-0.215, 1.29, 0.01);
    rightArm.position.set(0.215, 1.29, 0.01);
    leftHand.position.set(0, -0.49, 0);
    rightHand.position.set(0, -0.49, 0);
    phone.position.set(-0.02, -0.48, 0.055);
    phone.rotation.set(0.25, -0.08, 0);
    neck.position.set(0, 1.41, 0);
    head.position.set(0, 1.555, 0.01);
    head.scale.set(0.92, 1.08, 0.98);
    hair.position.set(0, 1.59, -0.018);
    hair.scale.set(1.02, 0.96, 1.02);
    bag.position.set(0, 1.08, -0.14);

    leftArm.add(leftHand);
    rightArm.add(rightHand, phone);
    root.add(leftShoe, rightShoe, leftLeg, rightLeg, torso, shoulders, leftArm, rightArm, neck, head, hair, bag);

    const tmp = new THREE.Color();
    let bIdx = 0;
    let pIdx = 0;
    for (let i = 0; i < count; i++) {
      const p = people[i];
      root.position.set(p.x, OUTER_DRY_Y, p.z);
      root.rotation.set(0, p.yaw, 0);
      root.scale.set(p.scaleXZ, p.scaleY, p.scaleXZ);

      if (p.pose === 'filming') {
        leftArm.rotation.set(-0.08, 0, -0.07);
        rightArm.rotation.set(-1.35, 0.14, 0.08);
      } else if (p.pose === 'forward') {
        leftArm.rotation.set(-0.28, -0.14, 0.04);
        rightArm.rotation.set(-0.28, 0.14, -0.04);
      } else {
        leftArm.rotation.set(-0.05, 0, -0.06);
        rightArm.rotation.set(-0.06, 0, 0.06);
      }

      root.updateMatrixWorld(true);
      shoesMesh.setMatrixAt(i * 2, leftShoe.matrixWorld);
      shoesMesh.setMatrixAt(i * 2 + 1, rightShoe.matrixWorld);
      tmp.set(p.shoeColor);
      shoesMesh.setColorAt(i * 2, tmp);
      shoesMesh.setColorAt(i * 2 + 1, tmp);

      legsMesh.setMatrixAt(i * 2, leftLeg.matrixWorld);
      legsMesh.setMatrixAt(i * 2 + 1, rightLeg.matrixWorld);
      tmp.set(p.pantsColor);
      legsMesh.setColorAt(i * 2, tmp);
      legsMesh.setColorAt(i * 2 + 1, tmp);

      torsoMesh.setMatrixAt(i, torso.matrixWorld);
      shouldersMesh.setMatrixAt(i, shoulders.matrixWorld);
      armsMesh.setMatrixAt(i * 2, leftArm.matrixWorld);
      armsMesh.setMatrixAt(i * 2 + 1, rightArm.matrixWorld);
      tmp.set(p.topColor);
      torsoMesh.setColorAt(i, tmp);
      shouldersMesh.setColorAt(i, tmp);
      armsMesh.setColorAt(i * 2, tmp);
      armsMesh.setColorAt(i * 2 + 1, tmp);

      handsMesh.setMatrixAt(i * 2, leftHand.matrixWorld);
      handsMesh.setMatrixAt(i * 2 + 1, rightHand.matrixWorld);
      neckMesh.setMatrixAt(i, neck.matrixWorld);
      headMesh.setMatrixAt(i, head.matrixWorld);
      tmp.set(p.skinColor);
      handsMesh.setColorAt(i * 2, tmp);
      handsMesh.setColorAt(i * 2 + 1, tmp);
      neckMesh.setColorAt(i, tmp);
      headMesh.setColorAt(i, tmp);

      hairMesh.setMatrixAt(i, hair.matrixWorld);
      tmp.set(p.hairColor);
      hairMesh.setColorAt(i, tmp);

      if (p.hasBag) {
        bagsMesh.setMatrixAt(bIdx, bag.matrixWorld);
        tmp.set(p.bagColor);
        bagsMesh.setColorAt(bIdx, tmp);
        bIdx++;
      }
      if (p.pose === 'filming') {
        phonesMesh.setMatrixAt(pIdx, phone.matrixWorld);
        pIdx++;
      }
    }

    for (const m of allMeshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private buildKids(): void {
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
    const hatCrownGeo = this.trackGeo(new THREE.SphereGeometry(0.124, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const hatBrimGeo = this.trackGeo(new THREE.CylinderGeometry(0.185, 0.195, 0.016, 14));

    KID_ANCHORS.forEach((cfg, idx) => {
      const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.78 }));
      const shortsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.shortsColor, roughness: 0.84 }));
      const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.7 }));
      const hairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.82 }));
      const shoeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.shoeColor, roughness: 0.72 }));

      const root = new THREE.Group();
      root.scale.setScalar(cfg.heightScale);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const makeLeg = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.43, 0);
        const shortsLeg = new THREE.Mesh(shortGeo, shortsMat);
        shortsLeg.position.y = -0.1;
        const calf = new THREE.Mesh(calfGeo, skinMat);
        calf.position.y = -0.29;
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.402, 0.032);
        pivot.add(shortsLeg, calf, shoe);
        return pivot;
      };
      const leftLegPivot = makeLeg(-0.072);
      const rightLegPivot = makeLeg(0.072);
      bodyGroup.add(leftLegPivot, rightLegPivot);

      const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
      pelvis.position.set(0, 0.46, 0);
      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.set(0, 0.67, 0);
      torso.scale.set(1.0, 1.0, 0.72);
      bodyGroup.add(pelvis, torso);

      const makeArm = (sx: number): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.81, 0);
        const arm = new THREE.Mesh(armGeo, shirtMat);
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.set(0, -0.32, 0);
        pivot.add(arm, hand);
        return pivot;
      };
      const leftArmPivot = makeArm(-0.175);
      const rightArmPivot = makeArm(0.175);
      bodyGroup.add(leftArmPivot, rightArmPivot);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.set(0, 0.96, 0.008);
      head.scale.set(0.96, 1.02, 0.98);
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.0, -0.014);
      hair.scale.set(1.02, 0.86, 1.0);
      bodyGroup.add(head, hair);

      if (cfg.hatColor) {
        const hatMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.hatColor, roughness: 0.82 }));
        const crown = new THREE.Mesh(hatCrownGeo, hatMat);
        crown.position.set(0, 1.0, 0);
        const brim = new THREE.Mesh(hatBrimGeo, hatMat);
        brim.position.set(0, 1.005, 0.01);
        bodyGroup.add(crown, brim);
      }

      const ang = (cfg.angleDeg * Math.PI) / 180;
      const hx = Math.cos(ang) * cfg.homeR;
      const hz = Math.sin(ang) * cfg.homeR;
      const homeYaw = Math.atan2(-hx, -hz);
      root.position.set(hx, OUTER_DRY_Y, hz);
      root.rotation.y = homeYaw;
      this.group.add(root);

      this.kids.push({
        root,
        bodyGroup,
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        homeX: hx,
        homeZ: hz,
        x: hx,
        y: OUTER_DRY_Y,
        z: hz,
        yaw: homeYaw,
        targetX: hx,
        targetZ: hz,
        state: 'waiting',
        timer: cfg.reactDelay,
        idleTimer: 0,
        speed: cfg.speed,
        phase: idx * 1.13,
        reactDelay: cfg.reactDelay,
        returnDelay: cfg.returnDelay,
        stride: idx * 0.8,
        hopAmp: 0,
      });
    });
  }

  private clampToSplashPad(x: number, z: number): [number, number] {
    const r = Math.hypot(x, z);
    if (r < FENCE_EXCL_R) {
      const ang = r > 0.01 ? Math.atan2(z, x) : Math.random() * Math.PI * 2;
      return [Math.cos(ang) * FENCE_EXCL_R, Math.sin(ang) * FENCE_EXCL_R];
    }
    if (r > PLAY_MAX_R) {
      const ang = Math.atan2(z, x);
      return [Math.cos(ang) * PLAY_MAX_R, Math.sin(ang) * PLAY_MAX_R];
    }
    return [x, z];
  }

  private pickPlayTarget(activeJets: ReadonlyArray<ActiveJetPoint>, avoidX?: number, avoidZ?: number): [number, number] {
    if (activeJets.length > 0 && Math.random() < 0.78) {
      let jet = activeJets[Math.floor(Math.random() * activeJets.length)];
      if (avoidX !== undefined && avoidZ !== undefined) {
        for (let t = 0; t < 4; t++) {
          const cand = activeJets[Math.floor(Math.random() * activeJets.length)];
          if (Math.hypot(cand.x - avoidX, cand.z - avoidZ) > 1.6) {
            jet = cand;
            break;
          }
        }
      }
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.hypot(jet.x, jet.z) < 0.5 ? 2.55 + Math.random() * 1.3 : 0.75 + Math.random() * 0.9;
      return this.clampToSplashPad(jet.x + Math.cos(ang) * dist, jet.z + Math.sin(ang) * dist);
    }
    const ang = Math.random() * Math.PI * 2;
    const rad = FENCE_EXCL_R + 0.4 + Math.random() * (PLAY_MAX_R - FENCE_EXCL_R - 0.6);
    return [Math.cos(ang) * rad, Math.sin(ang) * rad];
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

  update(dt: number, time: number, activeJets: ReadonlyArray<ActiveJetPoint>, totalFlow: number): void {
    const safeDt = Math.min(0.05, dt);
    const waterOn = activeJets.length > 0 || totalFlow > 0.04;
    const waterOff = activeJets.length === 0 && totalFlow < 0.02;

    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      k.idleTimer = waterOff ? k.idleTimer + safeDt : 0;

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
            k.yaw = lerpAngle(k.yaw, Math.atan2(dx, dz), Math.min(1, safeDt * 9.0));
            k.stride += safeDt * k.speed * 4.2;
          }
        }
      } else if (k.state === 'playing') {
        const nearest = this.findNearestJet(k.x, k.z, activeJets);
        if (nearest.jet && nearest.dist < 0.6 && nearest.jet.height > 1.0 && Math.hypot(nearest.jet.x, nearest.jet.z) > 1.0) {
          const awayAng = Math.atan2(k.z - nearest.jet.z, k.x - nearest.jet.x) + (Math.random() - 0.5) * 0.7;
          const [tx, tz] = this.clampToSplashPad(
            nearest.jet.x + Math.cos(awayAng) * 1.6,
            nearest.jet.z + Math.sin(awayAng) * 1.6
          );
          k.targetX = tx;
          k.targetZ = tz;
          k.state = 'running-in';
        } else if (waterOff && k.idleTimer > k.returnDelay) {
          k.state = 'returning';
          k.targetX = k.homeX;
          k.targetZ = k.homeZ;
        } else {
          k.timer -= safeDt;
          if (nearest.jet) {
            k.yaw = lerpAngle(k.yaw, Math.atan2(nearest.jet.x - k.x, nearest.jet.z - k.z), Math.min(1, safeDt * 5.0));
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
          nearest.jet && nearest.dist < 3.0 ? 1.0 : 0.45,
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
          if (dist < 0.22) {
            k.x = k.homeX;
            k.z = k.homeZ;
            k.state = 'waiting';
            k.timer = k.reactDelay * (0.7 + Math.random() * 0.6);
          } else {
            const jogSpeed = k.speed * 0.8;
            const step = Math.min(dist, jogSpeed * safeDt);
            k.x += (dx / dist) * step;
            k.z += (dz / dist) * step;
            k.yaw = lerpAngle(k.yaw, Math.atan2(dx, dz), Math.min(1, safeDt * 7.5));
            k.stride += safeDt * jogSpeed * 4.0;
          }
        }
      }
    }

    // Kid-to-kid separation & strict central safety guardrail exclusion (R >= 2.25m)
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
    }

    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      const r = Math.hypot(k.x, k.z);
      if (r < FENCE_EXCL_R) {
        const ang = r > 0.01 ? Math.atan2(k.z, k.x) : (i / this.kids.length) * Math.PI * 2;
        k.x = Math.cos(ang) * FENCE_EXCL_R;
        k.z = Math.sin(ang) * FENCE_EXCL_R;
      }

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
        armLX = -2.25 + Math.sin(time * 8.5 + k.phase) * 0.42 * k.hopAmp;
        armRX = -2.25 + Math.cos(time * 8.2 + k.phase) * 0.42 * k.hopAmp;
        armLZ = -0.45 - Math.abs(Math.sin(time * 5.2 + k.phase)) * 0.2;
        armRZ = 0.45 + Math.abs(Math.cos(time * 5.0 + k.phase)) * 0.2;
      } else {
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

  getStats(): NeyagawaCrowdStats {
    let kidsInside = 0;
    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      if (Math.hypot(k.x, k.z) < YELLOW_LINE_R) kidsInside++;
    }
    return {
      adults: this.adultCount,
      kids: this.kids.length,
      kidsInside,
    };
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
