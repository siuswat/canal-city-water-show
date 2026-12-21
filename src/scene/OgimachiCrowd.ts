import * as THREE from 'three';

export interface OgimachiActiveJet {
  x: number;
  z: number;
  height: number;
}

interface KidSpec {
  homeX: number;
  homeZ: number;
  shirt: string;
  shorts: string;
  shoes: string;
  skin: string;
  hair: string;
  scale: number;
  speed: number;
  reactDelay: number;
  featured?: boolean; // Boy in white tee, purple shorts & crossbody bag from user's reference video
  hatColor?: string;
}

interface KidActor {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  state: 'idle' | 'run-to-jet' | 'playing' | 'return';
  timer: number;
  idleTimer: number;
  speed: number;
  phase: number;
  reactDelay: number;
  hopAmp: number;
}

interface StrollerActor {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  t: number;
  dir: number;
  speed: number;
  phase: number;
}

type ParentPose = 'watching' | 'filming' | 'waving';

interface StandingParentActor {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  pose: ParentPose;
  baseYaw: number;
  phase: number;
}

interface PoolStopVignette {
  kidRoot: THREE.Group;
  kidBody: THREE.Group;
  kidHead: THREE.Group;
  kidLeftArm: THREE.Group;
  kidRightArm: THREE.Group;
  kidLeftLeg: THREE.Group;
  kidRightLeg: THREE.Group;
  parentRoot: THREE.Group;
  parentBody: THREE.Group;
  parentHead: THREE.Group;
  parentLeftArm: THREE.Group;
  parentRightArm: THREE.Group;
  parentLeftLeg: THREE.Group;
  parentRightLeg: THREE.Group;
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

function clampToSplashDeck(x: number, z: number): { x: number; z: number } {
  // Keep kids comfortably inside the warm pale-yellow splash deck (x in [-6.0, 6.2], z in [-3.1, 3.1])
  const cx = Math.max(-5.8, Math.min(6.2, x));
  const cz = Math.max(-2.9, Math.min(2.9, z));
  return { x: cx, z: cz };
}

/**
 * Reactive park visitors for Osaka Ogimachi Park (大阪[扇町公園]):
 * - 6 playful kids on the yellow splash deck (including the featured boy from the user's
 *   Google Drive reference video: white tee, purple cargo shorts, white shoes, black/green pouch).
 * - 6 perimeter park visitors: 2 seated on cantilevered benches + 4 strolling along walkways.
 * - 9 standing parents around the splash pad perimeter watching, waving, or filming their kids.
 * - 1 animated safety vignette directly in front of the rock-pool safety sign: a curious kid
 *   trying to get into the big headwater pool while his parent hurries in to stop him.
 */
export class OgimachiCrowd {
  readonly group = new THREE.Group();
  private kids: KidActor[] = [];
  private strollers: StrollerActor[] = [];
  private standingParents: StandingParentActor[] = [];
  private poolStop!: PoolStopVignette;
  private disposables: { dispose: () => void }[] = [];

  constructor() {
    this.buildKids();
    this.buildStandingParents();
    this.buildPoolStopVignette();
    this.buildSeatedAdults();
    this.buildStrollingAdults();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private makeMat(color: string, roughness = 0.78): THREE.MeshStandardMaterial {
    return this.track(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 }));
  }

  private buildKids(): void {
    const specs: KidSpec[] = [
      {
        // Featured boy matching user's Google Drive video (white tee, purple shorts, white shoes, crossbody pouch)
        homeX: 1.6,
        homeZ: 1.15,
        shirt: '#f6f7f9',
        shorts: '#5b3982',
        shoes: '#f2f3f5',
        skin: '#f0c8a4',
        hair: '#171516',
        scale: 1.0,
        speed: 2.35,
        reactDelay: 0.35,
        featured: true,
      },
      {
        homeX: -1.8,
        homeZ: -0.9,
        shirt: '#4ea8de',
        shorts: '#2b3a4d',
        shoes: '#eef2f6',
        skin: '#f2cca9',
        hair: '#221a16',
        scale: 0.94,
        speed: 2.2,
        reactDelay: 0.55,
        hatColor: '#f7d154',
      },
      {
        homeX: 4.1,
        homeZ: -0.8,
        shirt: '#ff8da1',
        shorts: '#3a4a63',
        shoes: '#f5f6f8',
        skin: '#f3d0b2',
        hair: '#2b1e16',
        scale: 0.9,
        speed: 2.1,
        reactDelay: 0.45,
      },
      {
        homeX: -4.2,
        homeZ: 1.05,
        shirt: '#70d6a3',
        shorts: '#31363f',
        shoes: '#eceef2',
        skin: '#e8bc98',
        hair: '#1a1718',
        scale: 0.92,
        speed: 2.45,
        reactDelay: 0.4,
      },
      {
        homeX: 0.2,
        homeZ: -1.65,
        shirt: '#ffd166',
        shorts: '#364d68',
        shoes: '#f4f6f8',
        skin: '#f1c9a6',
        hair: '#271e19',
        scale: 0.88,
        speed: 2.25,
        reactDelay: 0.7,
        hatColor: '#5fa8d3',
      },
      {
        homeX: 3.2,
        homeZ: 1.65,
        shirt: '#f4a261',
        shorts: '#2f3e46',
        shoes: '#f2f4f7',
        skin: '#ebbf9b',
        hair: '#1e1918',
        scale: 0.96,
        speed: 2.3,
        reactDelay: 0.6,
      },
    ];

    const torsoGeo = this.track(new THREE.BoxGeometry(0.32, 0.38, 0.2));
    const shortGeo = this.track(new THREE.BoxGeometry(0.31, 0.16, 0.2));
    const headGeo = this.track(new THREE.SphereGeometry(0.145, 12, 10));
    const hairGeo = this.track(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6));
    const limbGeo = this.track(new THREE.BoxGeometry(0.085, 0.28, 0.085));
    const legGeo = this.track(new THREE.BoxGeometry(0.105, 0.34, 0.105));
    const shoeGeo = this.track(new THREE.BoxGeometry(0.115, 0.07, 0.18));
    const hatCapGeo = this.track(new THREE.CylinderGeometry(0.14, 0.155, 0.09, 12));
    const hatBrimGeo = this.track(new THREE.BoxGeometry(0.18, 0.02, 0.14));

    specs.forEach((sp, i) => {
      const root = new THREE.Group();
      root.position.set(sp.homeX, 0.01, sp.homeZ);
      root.scale.setScalar(sp.scale);

      const body = new THREE.Group();
      root.add(body);

      const shirtMat = this.makeMat(sp.shirt, 0.85);
      const shortMat = this.makeMat(sp.shorts, 0.86);
      const skinMat = this.makeMat(sp.skin, 0.72);
      const hairMat = this.makeMat(sp.hair, 0.9);
      const shoeMat = this.makeMat(sp.shoes, 0.58);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.62;
      body.add(torso);

      const shorts = new THREE.Mesh(shortGeo, shortMat);
      shorts.position.y = 0.39;
      body.add(shorts);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 0.97;
      body.add(head);

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 0.99, -0.01);
      body.add(hair);

      if (sp.hatColor) {
        const hatMat = this.makeMat(sp.hatColor, 0.8);
        const cap = new THREE.Mesh(hatCapGeo, hatMat);
        cap.position.y = 1.07;
        body.add(cap);
        const brim = new THREE.Mesh(hatBrimGeo, hatMat);
        brim.position.set(0, 1.03, 0.12);
        body.add(brim);
      }

      if (sp.featured) {
        // Crossbody strap + black pouch with small green pixel accent matching user's video
        const strapMat = this.makeMat('#1d2024', 0.7);
        const strap = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.03, 0.44, 0.215)), strapMat);
        strap.position.set(0.01, 0.63, 0);
        strap.rotation.z = 0.58;
        body.add(strap);

        const pouch = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.11, 0.13, 0.06)), strapMat);
        pouch.position.set(-0.08, 0.49, 0.12);
        body.add(pouch);

        const badge = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.06, 0.06, 0.015)),
          this.makeMat('#52c962', 0.55)
        );
        badge.position.set(-0.08, 0.495, 0.155);
        body.add(badge);
      }

      const leftArm = new THREE.Group();
      leftArm.position.set(-0.205, 0.76, 0);
      const lArmMesh = new THREE.Mesh(limbGeo, skinMat);
      lArmMesh.position.y = -0.14;
      leftArm.add(lArmMesh);
      body.add(leftArm);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.205, 0.76, 0);
      const rArmMesh = new THREE.Mesh(limbGeo, skinMat);
      rArmMesh.position.y = -0.14;
      rightArm.add(rArmMesh);
      body.add(rightArm);

      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.085, 0.36, 0);
      const lLegMesh = new THREE.Mesh(legGeo, skinMat);
      lLegMesh.position.y = -0.17;
      const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
      lShoe.position.set(0, -0.33, 0.035);
      leftLeg.add(lLegMesh, lShoe);
      body.add(leftLeg);

      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.085, 0.36, 0);
      const rLegMesh = new THREE.Mesh(legGeo, skinMat);
      rLegMesh.position.y = -0.17;
      const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rShoe.position.set(0, -0.33, 0.035);
      rightLeg.add(rLegMesh, rShoe);
      body.add(rightLeg);

      this.group.add(root);
      this.kids.push({
        root,
        body,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        homeX: sp.homeX,
        homeZ: sp.homeZ,
        x: sp.homeX,
        z: sp.homeZ,
        yaw: (i * 1.1) % (Math.PI * 2),
        targetX: sp.homeX,
        targetZ: sp.homeZ,
        state: 'idle',
        timer: 0,
        idleTimer: 0.6 + i * 0.45,
        speed: sp.speed,
        phase: i * 1.37,
        reactDelay: sp.reactDelay,
        hopAmp: 0.06 + (i % 3) * 0.025,
      });
    });
  }

  private buildSeatedAdults(): void {
    // Adults relaxing on the cantilevered benches flanking the north side of the splash plaza
    const seated = [
      { x: -1.8, z: -7.15, yaw: 0.12, shirt: '#e8e4dc', pants: '#34495e', skin: '#efd0b4', hair: '#241c18' },
      { x: 4.5, z: -7.15, yaw: -0.18, shirt: '#3a6073', pants: '#2c3238', skin: '#e8bfa0', hair: '#181617' },
    ];
    for (const s of seated) {
      const g = new THREE.Group();
      g.position.set(s.x, 0.01, s.z);
      g.rotation.y = s.yaw;

      const shirtMat = this.makeMat(s.shirt);
      const pantsMat = this.makeMat(s.pants);
      const skinMat = this.makeMat(s.skin, 0.72);
      const hairMat = this.makeMat(s.hair, 0.9);

      const torso = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.44, 0.56, 0.24)), shirtMat);
      torso.position.set(0, 0.78, -0.05);
      g.add(torso);

      const head = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.14, 12, 10)), skinMat);
      head.position.set(0, 1.22, -0.04);
      g.add(head);

      const hair = new THREE.Mesh(
        this.track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        hairMat
      );
      hair.position.set(0, 1.24, -0.05);
      g.add(hair);

      const thighs = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.4, 0.18, 0.44)), pantsMat);
      thighs.position.set(0, 0.49, 0.14);
      g.add(thighs);

      const lowerLegs = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.36, 0.44, 0.16)), pantsMat);
      lowerLegs.position.set(0, 0.23, 0.34);
      g.add(lowerLegs);

      this.group.add(g);
    }
  }

  private buildStrollingAdults(): void {
    const specs = [
      {
        startX: -8.5,
        startZ: -8.4,
        endX: 7.5,
        endZ: -8.4,
        shirt: '#f2f2ef',
        pants: '#28303b',
        skin: '#f0caa8',
        hair: '#171516',
        speed: 0.95,
      },
      {
        startX: 7.2,
        startZ: 7.2,
        endX: -6.8,
        endZ: 7.2,
        shirt: '#2a2d33',
        pants: '#444b54',
        skin: '#efd0b4',
        hair: '#1b1817',
        speed: 1.05,
      },
      {
        startX: 11.4,
        startZ: -6.0,
        endX: 12.2,
        endZ: 6.5,
        shirt: '#c9d6df',
        pants: '#36454f',
        skin: '#ebbf9d',
        hair: '#2a201b',
        speed: 0.85,
      },
      {
        startX: -12.5,
        startZ: 6.4,
        endX: -4.0,
        endZ: 6.8,
        shirt: '#e6b8a2',
        pants: '#3b4a5e',
        skin: '#f2ccb0',
        hair: '#201a17',
        speed: 0.8,
      },
    ];

    const torsoGeo = this.track(new THREE.BoxGeometry(0.42, 0.56, 0.24));
    const headGeo = this.track(new THREE.SphereGeometry(0.135, 10, 8));
    const hairGeo = this.track(new THREE.SphereGeometry(0.143, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const armGeo = this.track(new THREE.BoxGeometry(0.1, 0.48, 0.1));
    const legGeo = this.track(new THREE.BoxGeometry(0.13, 0.68, 0.13));

    specs.forEach((sp, i) => {
      const root = new THREE.Group();
      const shirtMat = this.makeMat(sp.shirt);
      const pantsMat = this.makeMat(sp.pants);
      const skinMat = this.makeMat(sp.skin, 0.72);
      const hairMat = this.makeMat(sp.hair, 0.9);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.06;
      root.add(torso);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.5;
      root.add(head);

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.52, -0.01);
      root.add(hair);

      const leftArm = new THREE.Group();
      leftArm.position.set(-0.27, 1.28, 0);
      const la = new THREE.Mesh(armGeo, shirtMat);
      la.position.y = -0.22;
      leftArm.add(la);
      root.add(leftArm);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.27, 1.28, 0);
      const ra = new THREE.Mesh(armGeo, shirtMat);
      ra.position.y = -0.22;
      rightArm.add(ra);
      root.add(rightArm);

      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.1, 0.76, 0);
      const ll = new THREE.Mesh(legGeo, pantsMat);
      ll.position.y = -0.34;
      leftLeg.add(ll);
      root.add(leftLeg);

      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.1, 0.76, 0);
      const rl = new THREE.Mesh(legGeo, pantsMat);
      rl.position.y = -0.34;
      rightLeg.add(rl);
      root.add(rightLeg);

      this.group.add(root);
      this.strollers.push({
        root,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        startX: sp.startX,
        startZ: sp.startZ,
        endX: sp.endX,
        endZ: sp.endZ,
        t: (i * 0.27) % 1,
        dir: i % 2 === 0 ? 1 : -1,
        speed: sp.speed,
        phase: i * 1.9,
      });
    });
  }

  private buildStandingParents(): void {
    // 9 parents standing on the brick walkway just outside the rough-cut stone curb facing inward
    const specs: {
      x: number;
      z: number;
      yaw: number;
      pose: ParentPose;
      shirt: string;
      pants: string;
      skin: string;
      hair: string;
      heightScale: number;
      hatColor?: string;
      bagColor?: string;
    }[] = [
      // South foreground edge (facing -Z toward splash pad)
      { x: -5.2, z: 5.15, yaw: Math.PI - 0.35, pose: 'watching', shirt: '#f0e6d8', pants: '#34495e', skin: '#f1c9a5', hair: '#231c18', heightScale: 0.98, bagColor: '#6d4c41' },
      { x: -2.0, z: 5.55, yaw: Math.PI - 0.08, pose: 'filming', shirt: '#4f7cac', pants: '#2a323d', skin: '#edc29c', hair: '#181515', heightScale: 1.04 },
      { x: 1.8, z: 5.65, yaw: Math.PI + 0.12, pose: 'waving', shirt: '#d98a7c', pants: '#3b4a5e', skin: '#f3d1b4', hair: '#2d2018', heightScale: 0.94, bagColor: '#3d352e' },
      { x: 5.3, z: 5.25, yaw: Math.PI + 0.42, pose: 'watching', shirt: '#5e8c61', pants: '#2e343c', skin: '#e8bc96', hair: '#1d1816', heightScale: 1.02, hatColor: '#e8dcc4' },
      // East bridge-side edge (facing -X)
      { x: 9.25, z: 2.1, yaw: -Math.PI * 0.58, pose: 'filming', shirt: '#e6be6c', pants: '#394656', skin: '#f0c8a4', hair: '#211917', heightScale: 0.97, bagColor: '#2d3a45' },
      { x: 9.35, z: -1.8, yaw: -Math.PI * 0.42, pose: 'waving', shirt: '#8aa4b8', pants: '#2b303a', skin: '#eec6a2', hair: '#1a1716', heightScale: 1.03 },
      // North stream-side edge (facing +Z)
      { x: 5.8, z: -5.25, yaw: -0.35, pose: 'watching', shirt: '#c97b84', pants: '#374250', skin: '#f2ccb0', hair: '#2c1f18', heightScale: 0.95, bagColor: '#5c4b3c' },
      { x: 0.6, z: -5.45, yaw: -0.05, pose: 'watching', shirt: '#3a506b', pants: '#282e36', skin: '#e9bd98', hair: '#171414', heightScale: 1.05, hatColor: '#2c3e50' },
      { x: -4.6, z: -5.15, yaw: 0.35, pose: 'waving', shirt: '#dde5d7', pants: '#454e58', skin: '#f1c9a8', hair: '#261d18', heightScale: 0.96, bagColor: '#7a5c44' },
    ];

    const torsoGeo = this.track(new THREE.BoxGeometry(0.43, 0.58, 0.24));
    const headGeo = this.track(new THREE.SphereGeometry(0.14, 12, 10));
    const hairGeo = this.track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const armGeo = this.track(new THREE.BoxGeometry(0.1, 0.48, 0.1));
    const legGeo = this.track(new THREE.BoxGeometry(0.13, 0.68, 0.13));
    const shoeGeo = this.track(new THREE.BoxGeometry(0.14, 0.08, 0.22));
    const phoneGeo = this.track(new THREE.BoxGeometry(0.08, 0.14, 0.02));
    const bagGeo = this.track(new THREE.BoxGeometry(0.12, 0.24, 0.2));
    const hatCapGeo = this.track(new THREE.CylinderGeometry(0.135, 0.15, 0.09, 12));
    const hatBrimGeo = this.track(new THREE.BoxGeometry(0.17, 0.02, 0.13));

    const phoneMat = this.makeMat('#15181c', 0.35);

    specs.forEach((sp, i) => {
      const root = new THREE.Group();
      root.position.set(sp.x, 0.0, sp.z);
      root.rotation.y = sp.yaw;
      root.scale.setScalar(sp.heightScale);

      const body = new THREE.Group();
      root.add(body);

      const shirtMat = this.makeMat(sp.shirt, 0.85);
      const pantsMat = this.makeMat(sp.pants, 0.86);
      const skinMat = this.makeMat(sp.skin, 0.72);
      const hairMat = this.makeMat(sp.hair, 0.9);
      const shoeMat = this.makeMat('#2d3136', 0.62);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.07;
      body.add(torso);

      const head = new THREE.Group();
      head.position.set(0, 1.5, 0);
      const headMesh = new THREE.Mesh(headGeo, skinMat);
      const hairMesh = new THREE.Mesh(hairGeo, hairMat);
      hairMesh.position.set(0, 0.02, -0.01);
      head.add(headMesh, hairMesh);

      if (sp.hatColor) {
        const hatMat = this.makeMat(sp.hatColor, 0.8);
        const cap = new THREE.Mesh(hatCapGeo, hatMat);
        cap.position.y = 0.09;
        const brim = new THREE.Mesh(hatBrimGeo, hatMat);
        brim.position.set(0, 0.055, 0.11);
        head.add(cap, brim);
      }
      body.add(head);

      if (sp.bagColor) {
        const bag = new THREE.Mesh(bagGeo, this.makeMat(sp.bagColor, 0.8));
        bag.position.set(0.24, 0.92, -0.04);
        body.add(bag);
      }

      const leftArm = new THREE.Group();
      leftArm.position.set(-0.27, 1.29, 0);
      const la = new THREE.Mesh(armGeo, shirtMat);
      la.position.y = -0.22;
      leftArm.add(la);
      body.add(leftArm);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.27, 1.29, 0);
      const ra = new THREE.Mesh(armGeo, shirtMat);
      ra.position.y = -0.22;
      rightArm.add(ra);
      if (sp.pose === 'filming') {
        const phone = new THREE.Mesh(phoneGeo, phoneMat);
        phone.position.set(-0.08, -0.42, 0.06);
        rightArm.add(phone);
      }
      body.add(rightArm);

      for (const lx of [-0.1, 0.1]) {
        const leg = new THREE.Mesh(legGeo, pantsMat);
        leg.position.set(lx, 0.42, 0);
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(lx, 0.04, 0.04);
        root.add(leg, shoe);
      }

      this.group.add(root);
      this.standingParents.push({
        root,
        body,
        head,
        leftArm,
        rightArm,
        pose: sp.pose,
        baseYaw: sp.yaw,
        phase: i * 1.13,
      });
    });
  }

  private buildPoolStopVignette(): void {
    // Dedicated animated vignette right in front of the foreground blue-and-white safety sign (-7.95, 0.62, 1.95):
    // Curious kid in red-orange tee & yellow cap tries to slip past the rope barrier into the big rock pool
    // while his parent rushes in, holds him back, and points at the KEEP CLEAR sign.

    // --- Kid ---
    const kidRoot = new THREE.Group();
    const kidBody = new THREE.Group();
    kidRoot.add(kidBody);

    const kShirtMat = this.makeMat('#e85d4a', 0.84);
    const kShortsMat = this.makeMat('#355070', 0.85);
    const kSkinMat = this.makeMat('#f1c8a3', 0.72);
    const kHairMat = this.makeMat('#1d1816', 0.9);
    const kShoeMat = this.makeMat('#f4f5f7', 0.58);
    const kHatMat = this.makeMat('#f7d154', 0.78);

    const kTorso = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.32, 0.38, 0.2)), kShirtMat);
    kTorso.position.y = 0.62;
    kidBody.add(kTorso);

    const kShorts = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.31, 0.16, 0.2)), kShortsMat);
    kShorts.position.y = 0.39;
    kidBody.add(kShorts);

    const kidHead = new THREE.Group();
    kidHead.position.set(0, 0.97, 0);
    const kHeadMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.145, 12, 10)), kSkinMat);
    const kHairMesh = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      kHairMat
    );
    kHairMesh.position.set(0, 0.02, -0.01);
    const kCap = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.14, 0.155, 0.09, 12)), kHatMat);
    kCap.position.y = 0.1;
    const kBrim = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.18, 0.02, 0.14)), kHatMat);
    kBrim.position.set(0, 0.06, 0.12);
    kidHead.add(kHeadMesh, kHairMesh, kCap, kBrim);
    kidBody.add(kidHead);

    const kArmGeo = this.track(new THREE.BoxGeometry(0.085, 0.28, 0.085));
    const kidLeftArm = new THREE.Group();
    kidLeftArm.position.set(-0.205, 0.76, 0);
    const kla = new THREE.Mesh(kArmGeo, kSkinMat);
    kla.position.y = -0.14;
    kidLeftArm.add(kla);
    kidBody.add(kidLeftArm);

    const kidRightArm = new THREE.Group();
    kidRightArm.position.set(0.205, 0.76, 0);
    const kra = new THREE.Mesh(kArmGeo, kSkinMat);
    kra.position.y = -0.14;
    kidRightArm.add(kra);
    kidBody.add(kidRightArm);

    const kLegGeo = this.track(new THREE.BoxGeometry(0.105, 0.34, 0.105));
    const kShoeGeo = this.track(new THREE.BoxGeometry(0.115, 0.07, 0.18));
    const kidLeftLeg = new THREE.Group();
    kidLeftLeg.position.set(-0.085, 0.36, 0);
    const kll = new THREE.Mesh(kLegGeo, kSkinMat);
    kll.position.y = -0.17;
    const kls = new THREE.Mesh(kShoeGeo, kShoeMat);
    kls.position.set(0, -0.33, 0.035);
    kidLeftLeg.add(kll, kls);
    kidBody.add(kidLeftLeg);

    const kidRightLeg = new THREE.Group();
    kidRightLeg.position.set(0.085, 0.36, 0);
    const krl = new THREE.Mesh(kLegGeo, kSkinMat);
    krl.position.y = -0.17;
    const krs = new THREE.Mesh(kShoeGeo, kShoeMat);
    krs.position.set(0, -0.33, 0.035);
    kidRightLeg.add(krl, krs);
    kidBody.add(kidRightLeg);

    kidRoot.position.set(-7.1, 0.01, 1.98);
    kidRoot.rotation.y = -Math.PI * 0.5;
    this.group.add(kidRoot);

    // --- Parent stopping the kid ---
    const parentRoot = new THREE.Group();
    const parentBody = new THREE.Group();
    parentRoot.add(parentBody);

    const pShirtMat = this.makeMat('#5c8eb8', 0.84);
    const pPantsMat = this.makeMat('#2c3540', 0.86);
    const pSkinMat = this.makeMat('#f0c8a4', 0.72);
    const pHairMat = this.makeMat('#1d1715', 0.9);
    const pShoeMat = this.makeMat('#282c32', 0.62);
    const pToteMat = this.makeMat('#a38362', 0.82);

    const pTorso = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.43, 0.58, 0.24)), pShirtMat);
    pTorso.position.y = 1.07;
    parentBody.add(pTorso);

    const pTote = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.14, 0.26, 0.24)), pToteMat);
    pTote.position.set(-0.26, 0.9, -0.02);
    parentBody.add(pTote);

    const parentHead = new THREE.Group();
    parentHead.position.set(0, 1.5, 0);
    const pHeadMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.14, 12, 10)), pSkinMat);
    const pHairMesh = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      pHairMat
    );
    pHairMesh.position.set(0, 0.02, -0.01);
    parentHead.add(pHeadMesh, pHairMesh);
    parentBody.add(parentHead);

    const pArmGeo = this.track(new THREE.BoxGeometry(0.1, 0.48, 0.1));
    const parentLeftArm = new THREE.Group();
    parentLeftArm.position.set(-0.27, 1.29, 0);
    const pla = new THREE.Mesh(pArmGeo, pShirtMat);
    pla.position.y = -0.22;
    parentLeftArm.add(pla);
    parentBody.add(parentLeftArm);

    const parentRightArm = new THREE.Group();
    parentRightArm.position.set(0.27, 1.29, 0);
    const pra = new THREE.Mesh(pArmGeo, pShirtMat);
    pra.position.y = -0.22;
    parentRightArm.add(pra);
    parentBody.add(parentRightArm);

    const pLegGeo = this.track(new THREE.BoxGeometry(0.13, 0.68, 0.13));
    const pShoeGeo = this.track(new THREE.BoxGeometry(0.14, 0.08, 0.22));
    const parentLeftLeg = new THREE.Group();
    parentLeftLeg.position.set(-0.1, 0.76, 0);
    const pll = new THREE.Mesh(pLegGeo, pPantsMat);
    pll.position.y = -0.34;
    const pls = new THREE.Mesh(pShoeGeo, pShoeMat);
    pls.position.set(0, -0.68, 0.04);
    parentLeftLeg.add(pll, pls);
    parentBody.add(parentLeftLeg);

    const parentRightLeg = new THREE.Group();
    parentRightLeg.position.set(0.1, 0.76, 0);
    const prl = new THREE.Mesh(pLegGeo, pPantsMat);
    prl.position.y = -0.34;
    const prs = new THREE.Mesh(pShoeGeo, pShoeMat);
    prs.position.set(0, -0.68, 0.04);
    parentRightLeg.add(prl, prs);
    parentBody.add(parentRightLeg);

    parentRoot.position.set(-6.45, 0.01, 2.28);
    parentRoot.rotation.y = -Math.PI * 0.55;
    this.group.add(parentRoot);

    this.poolStop = {
      kidRoot,
      kidBody,
      kidHead,
      kidLeftArm,
      kidRightArm,
      kidLeftLeg,
      kidRightLeg,
      parentRoot,
      parentBody,
      parentHead,
      parentLeftArm,
      parentRightArm,
      parentLeftLeg,
      parentRightLeg,
    };
  }

  update(dt: number, time: number, activeJets: ReadonlyArray<OgimachiActiveJet>): void {
    const safeDt = Math.min(0.05, dt);
    const deckJets = activeJets.filter((j) => j.x > -7.2 && j.x < 7.5 && Math.abs(j.z) < 3.6);

    // 1. Update playful kids on the yellow splash pad
    for (let i = 0; i < this.kids.length; i++) {
      const k = this.kids[i];
      let moving = false;

      if (k.state === 'idle') {
        k.idleTimer -= safeDt;
        if (deckJets.length > 0 && k.idleTimer <= 0) {
          const pick = deckJets[(i * 3 + Math.floor(time * 1.7)) % deckJets.length];
          const cl = clampToSplashDeck(pick.x + Math.cos(time + i) * 0.55, pick.z + Math.sin(time + i) * 0.55);
          k.targetX = cl.x;
          k.targetZ = cl.z;
          k.state = 'run-to-jet';
          k.timer = 0;
        } else if (k.idleTimer <= 0) {
          // Wander near a nozzle waiting for water to pop up
          const ang = (time * 0.8 + i * 2.1) % (Math.PI * 2);
          const cl = clampToSplashDeck(k.homeX + Math.cos(ang) * 1.35, k.homeZ + Math.sin(ang) * 0.9);
          k.targetX = cl.x;
          k.targetZ = cl.z;
          k.state = 'return';
          k.timer = 0;
        }
      } else if (k.state === 'run-to-jet' || k.state === 'return') {
        const dx = k.targetX - k.x;
        const dz = k.targetZ - k.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14) {
          const step = Math.min(dist, k.speed * (k.state === 'run-to-jet' ? 1.0 : 0.62) * safeDt);
          k.x += (dx / dist) * step;
          k.z += (dz / dist) * step;
          k.yaw = lerpAngle(k.yaw, Math.atan2(dx, dz), Math.min(1, safeDt * 8));
          moving = true;
        } else if (k.state === 'run-to-jet') {
          k.state = 'playing';
          k.timer = 1.6 + (i % 3) * 0.8;
        } else {
          k.state = 'idle';
          k.idleTimer = 1.1 + k.reactDelay;
        }
      } else if (k.state === 'playing') {
        k.timer -= safeDt;
        if (k.timer <= 0 || deckJets.length === 0) {
          k.state = 'idle';
          k.idleTimer = 0.5 + k.reactDelay;
        }
      }

      k.root.position.set(k.x, 0.01, k.z);
      k.root.rotation.y = k.yaw;

      if (moving) {
        const s = Math.sin(time * 11 + k.phase);
        k.leftLeg.rotation.x = s * 0.65;
        k.rightLeg.rotation.x = -s * 0.65;
        k.leftArm.rotation.x = -s * 0.62;
        k.rightArm.rotation.x = s * 0.62;
        k.body.position.y = Math.abs(s) * 0.055;
      } else if (k.state === 'playing') {
        const hop = Math.abs(Math.sin(time * 7.5 + k.phase));
        k.body.position.y = hop * k.hopAmp;
        k.leftArm.rotation.x = -1.6 + Math.sin(time * 10 + k.phase) * 0.35;
        k.rightArm.rotation.x = -1.6 - Math.sin(time * 10 + k.phase) * 0.35;
        k.leftLeg.rotation.x = -hop * 0.25;
        k.rightLeg.rotation.x = hop * 0.15;
      } else {
        // Looking down curiously at the nozzle bezel like the boy in the video
        k.body.position.y = Math.sin(time * 2.2 + k.phase) * 0.012;
        k.leftLeg.rotation.x = 0;
        k.rightLeg.rotation.x = 0;
        k.leftArm.rotation.x = Math.sin(time * 1.8 + k.phase) * 0.08;
        k.rightArm.rotation.x = -Math.sin(time * 1.8 + k.phase) * 0.08;
      }
    }

    // 2. Update strolling park visitors along the brick walkways
    for (const s of this.strollers) {
      const dist = Math.hypot(s.endX - s.startX, s.endZ - s.startZ) || 1;
      s.t += (s.dir * s.speed * safeDt) / dist;
      if (s.t >= 1) {
        s.t = 1;
        s.dir = -1;
      } else if (s.t <= 0) {
        s.t = 0;
        s.dir = 1;
      }
      const x = s.startX + (s.endX - s.startX) * s.t;
      const z = s.startZ + (s.endZ - s.startZ) * s.t;
      const yaw = Math.atan2((s.endX - s.startX) * s.dir, (s.endZ - s.startZ) * s.dir);
      s.root.position.set(x, 0.01, z);
      s.root.rotation.y = yaw;
      const w = Math.sin(time * 5.2 + s.phase);
      s.leftLeg.rotation.x = w * 0.36;
      s.rightLeg.rotation.x = -w * 0.36;
      s.leftArm.rotation.x = -w * 0.28;
      s.rightArm.rotation.x = w * 0.28;
    }

    // 3. Subtle idle animation for standing parents around the splash pad
    for (const p of this.standingParents) {
      p.body.position.y = Math.sin(time * 1.9 + p.phase) * 0.01;
      p.head.rotation.y = Math.sin(time * 0.7 + p.phase) * 0.22;
      if (p.pose === 'filming') {
        p.leftArm.rotation.set(-1.18, 0.22, 0.14);
        p.rightArm.rotation.set(-1.22, -0.22, -0.14);
      } else if (p.pose === 'waving') {
        p.leftArm.rotation.set(0, 0, Math.sin(time * 1.5 + p.phase) * 0.05);
        p.rightArm.rotation.set(-2.3, 0, -0.35 - Math.sin(time * 5.2 + p.phase) * 0.28);
      } else {
        p.leftArm.rotation.set(Math.sin(time * 1.4 + p.phase) * 0.05, 0, 0.04);
        p.rightArm.rotation.set(-Math.sin(time * 1.4 + p.phase) * 0.05, 0, -0.04);
      }
    }

    // 4. Animated vignette in front of the rock-pool safety sign (-7.95, 0.62, 1.95):
    //    ~8.4s cycle: kid dashes to barrier -> leans & reaches toward rock pool -> parent intercepts,
    //    holds kid back & points at the KEEP CLEAR sign -> gently guides kid back onto the splash pad.
    const v = this.poolStop;
    const cyc = (time % 8.4) / 8.4; // 0..1

    const smooth = (a: number, b: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    let kidX = -6.2;
    let kidZ = 2.05;
    let kidYaw = -Math.PI * 0.5;
    let parentX = -5.65;
    let parentZ = 2.55;
    let parentYaw = -Math.PI * 0.56;

    if (cyc < 0.24) {
      // Phase A: Kid hurries toward the rope & safety sign; parent notices and rushes after
      const u = smooth(0, 0.24, cyc);
      kidX = THREE.MathUtils.lerp(-6.2, -7.42, u);
      kidZ = THREE.MathUtils.lerp(2.05, 1.95, u);
      const pu = smooth(0.05, 0.28, cyc);
      parentX = THREE.MathUtils.lerp(-5.65, -6.78, pu);
      parentZ = THREE.MathUtils.lerp(2.55, 2.22, pu);

      const kw = Math.sin(time * 12);
      v.kidLeftLeg.rotation.x = kw * 0.65;
      v.kidRightLeg.rotation.x = -kw * 0.65;
      v.kidLeftArm.rotation.x = -kw * 0.6;
      v.kidRightArm.rotation.x = kw * 0.6;
      v.kidBody.rotation.x = 0.14;
      v.kidBody.position.y = Math.abs(kw) * 0.04;

      const pw = Math.sin(time * 10);
      v.parentLeftLeg.rotation.x = pw * 0.55;
      v.parentRightLeg.rotation.x = -pw * 0.55;
      v.parentLeftArm.rotation.x = -1.05;
      v.parentRightArm.rotation.x = pw * 0.45;
      v.parentBody.rotation.x = 0.16;
    } else if (cyc < 0.72) {
      // Phase B: Kid leans against the barrier reaching toward the big rock pool; parent holds him back & points at sign
      kidX = -7.42;
      kidZ = 1.95;
      parentX = -6.82;
      parentZ = 2.22;
      parentYaw = -Math.PI * 0.6;

      const reachPulse = Math.sin(time * 5.2);
      v.kidBody.rotation.x = 0.28 + Math.max(0, reachPulse) * 0.08;
      v.kidBody.position.y = 0.02 + Math.abs(reachPulse) * 0.025;
      v.kidHead.rotation.y = Math.sin(time * 2.4) * 0.2;
      v.kidLeftArm.rotation.set(-1.35 - reachPulse * 0.15, 0, 0.12);
      v.kidRightArm.rotation.set(-1.45 + reachPulse * 0.15, 0, -0.12);
      v.kidLeftLeg.rotation.x = -0.18;
      v.kidRightLeg.rotation.x = 0.24;

      // Parent leans forward, left arm reaches down to hold kid back, right arm points sternly at safety sign
      const warnWave = Math.sin(time * 6.0);
      v.parentBody.rotation.x = 0.22;
      v.parentHead.rotation.y = -0.25 + warnWave * 0.14;
      v.parentLeftArm.rotation.set(-1.12, -0.18, 0.18);
      v.parentRightArm.rotation.set(-1.55 + warnWave * 0.18, 0.12, -0.28);
      v.parentLeftLeg.rotation.x = -0.14;
      v.parentRightLeg.rotation.x = 0.18;
    } else {
      // Phase C: Parent gently steers kid back away from the pool toward the splash pad
      const u = smooth(0.72, 1.0, cyc);
      kidX = THREE.MathUtils.lerp(-7.42, -6.2, u);
      kidZ = THREE.MathUtils.lerp(1.95, 2.05, u);
      kidYaw = Math.PI * 0.5;
      parentX = THREE.MathUtils.lerp(-6.82, -5.65, u);
      parentZ = THREE.MathUtils.lerp(2.22, 2.55, u);
      parentYaw = Math.PI * 0.44;

      const kw = Math.sin(time * 7.5);
      v.kidLeftLeg.rotation.x = kw * 0.42;
      v.kidRightLeg.rotation.x = -kw * 0.42;
      v.kidLeftArm.rotation.x = -kw * 0.35;
      v.kidRightArm.rotation.x = kw * 0.35;
      v.kidBody.rotation.x = 0.04;
      v.kidBody.position.y = Math.abs(kw) * 0.02;

      const pw = Math.sin(time * 6.2);
      v.parentLeftLeg.rotation.x = pw * 0.35;
      v.parentRightLeg.rotation.x = -pw * 0.35;
      v.parentLeftArm.rotation.set(-0.65, 0, 0.18);
      v.parentRightArm.rotation.set(-pw * 0.22, 0, -0.05);
      v.parentBody.rotation.x = 0.06;
    }

    v.kidRoot.position.set(kidX, 0.01, kidZ);
    v.kidRoot.rotation.y = kidYaw;
    v.parentRoot.position.set(parentX, 0.01, parentZ);
    v.parentRoot.rotation.y = parentYaw;
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
