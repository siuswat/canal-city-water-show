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
 */
export class OgimachiCrowd {
  readonly group = new THREE.Group();
  private kids: KidActor[] = [];
  private strollers: StrollerActor[] = [];
  private disposables: { dispose: () => void }[] = [];

  constructor() {
    this.buildKids();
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
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
