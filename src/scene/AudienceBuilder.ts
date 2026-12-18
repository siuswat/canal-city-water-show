import * as THREE from 'three';

type ArmPose = 'relaxed' | 'forward' | 'filming' | 'couple-lean';
type HairStyle = 'short' | 'medium' | 'bob';

interface AudiencePerson {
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
  coatColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  bagColor: string;
}

const COAT_PALETTE = [
  '#d6cdc2', // warm cream coat
  '#c9bca8', // oatmeal wool
  '#c59b6d', // camel trench
  '#334e6f', // navy coat
  '#4c6152', // olive parka
  '#a85544', // terracotta knit
  '#6e3c4a', // muted burgundy
  '#7e8996', // heather slate
  '#2d3442', // dark slate jacket
  '#3d546e', // indigo denim
  '#99513c', // rust wool jacket
  '#5d5650', // warm taupe
];

const PANTS_PALETTE = [
  '#1f2c40', // dark indigo denim
  '#2b3445', // charcoal slacks
  '#1c1a19', // matte black
  '#3f3a36', // espresso brown
  '#52463a', // khaki chino
  '#304056', // mid-wash denim
];

const SKIN_PALETTE = [
  '#f0c8a8',
  '#e4b592',
  '#d5a07a',
  '#c28962',
  '#f4d3b6',
  '#a47252',
];

const HAIR_PALETTE = [
  '#171516',
  '#281e19',
  '#3f2c20',
  '#543c2b',
  '#211e22',
  '#6b5340',
  '#8c8b8e',
];

const SHOE_PALETTE = ['#1b1d22', '#2e2620', '#3a3d45', '#c8c4bc'];
const BAG_PALETTE = ['#2b2420', '#4d392a', '#202834', '#665142', '#383d45'];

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

function generateAudienceSpecs(): AudiencePerson[] {
  const rand = createSeededRandom(20261218);
  const people: AudiencePerson[] = [];

  const pushPerson = (
    x: number,
    y: number,
    z: number,
    yawOffset: number,
    isGroundFloor: boolean,
    isChild = false,
    forcedPose?: ArmPose
  ) => {
    const baseYaw = Math.atan2(-x, -1.5 - z);
    const poseRoll = rand();
    let pose: ArmPose = forcedPose ?? 'relaxed';
    if (!forcedPose) {
      if (poseRoll < 0.44) pose = 'relaxed';
      else if (poseRoll < 0.74) pose = 'forward';
      else if (poseRoll < (isGroundFloor ? 0.93 : 0.8)) pose = 'filming';
      else pose = 'couple-lean';
    }

    const hairRoll = rand();
    const hairStyle: HairStyle = hairRoll < 0.45 ? 'short' : hairRoll < 0.78 ? 'medium' : 'bob';

    const adultScaleY = 0.91 + rand() * 0.14;
    const scaleY = isChild ? 0.64 + rand() * 0.08 : adultScaleY;
    const scaleXZ = isChild ? 0.72 + rand() * 0.06 : 0.93 + rand() * 0.13;

    people.push({
      x,
      y,
      z,
      yaw: baseYaw + yawOffset,
      scaleY,
      scaleXZ,
      coatLong: !isChild && rand() < 0.36,
      pose,
      hairStyle,
      hasBag: !isChild && (isGroundFloor ? rand() < 0.36 : rand() < 0.2),
      coatColor: pick(COAT_PALETTE, rand()),
      pantsColor: pick(PANTS_PALETTE, rand()),
      skinColor: pick(SKIN_PALETTE, rand()),
      hairColor: pick(HAIR_PALETTE, rand()),
      shoeColor: pick(SHOE_PALETTE, rand()),
      bagColor: pick(BAG_PALETTE, rand()),
    });
  };

  // 1. Ground Floor — B1F Sun Plaza Circular Stage flanks & rear terrace (top y = 0.73)
  // Keep |x| >= 2.25 on the front half (z < 13.0) so center sightline stays wide open.
  const stageAnchors: { thetaDeg: number; r: number; kind: 'couple' | 'family' | 'trio' | 'solo' }[] = [
    { thetaDeg: -76, r: 5.35, kind: 'couple' },
    { thetaDeg: -56, r: 5.15, kind: 'family' },
    { thetaDeg: -37, r: 5.3, kind: 'solo' },
    { thetaDeg: 35, r: 5.25, kind: 'couple' },
    { thetaDeg: 55, r: 5.1, kind: 'trio' },
    { thetaDeg: 77, r: 5.35, kind: 'couple' },
  ];

  for (const anchor of stageAnchors) {
    const baseAng = (anchor.thetaDeg * Math.PI) / 180;
    const cx = Math.sin(baseAng) * anchor.r;
    const cz = 11.4 - Math.cos(baseAng) * anchor.r;

    if (anchor.kind === 'solo') {
      pushPerson(cx, 0.73, cz, (rand() - 0.5) * 0.2, true);
    } else if (anchor.kind === 'couple') {
      pushPerson(cx - 0.29, 0.73, cz + 0.08, 0.14, true, false, rand() < 0.35 ? 'couple-lean' : undefined);
      pushPerson(cx + 0.29, 0.73, cz - 0.05, -0.14, true, false, rand() < 0.25 ? 'filming' : 'forward');
    } else if (anchor.kind === 'family') {
      pushPerson(cx - 0.42, 0.73, cz + 0.08, 0.1, true);
      pushPerson(cx + 0.02, 0.73, cz - 0.12, 0.02, true, true, 'forward');
      pushPerson(cx + 0.44, 0.73, cz + 0.06, -0.12, true, false, 'filming');
    } else {
      pushPerson(cx - 0.44, 0.73, cz + 0.12, 0.15, true);
      pushPerson(cx, 0.73, cz - 0.1, -0.02, true, false, 'filming');
      pushPerson(cx + 0.45, 0.73, cz + 0.08, -0.16, true);
    }
  }

  // Rear half of Sun Plaza stage terrace (behind main fountain center line)
  const rearStageClusters = [
    { x: -3.6, z: 13.7, count: 2 },
    { x: -1.4, z: 14.3, count: 3 },
    { x: 1.7, z: 14.1, count: 2 },
    { x: 3.9, z: 13.6, count: 2 },
  ];
  for (const cl of rearStageClusters) {
    for (let k = 0; k < cl.count; k++) {
      const px = cl.x + (k - (cl.count - 1) * 0.5) * 0.62 + (rand() - 0.5) * 0.12;
      const pz = cl.z + (rand() - 0.5) * 0.35;
      pushPerson(px, 0.73, pz, (rand() - 0.5) * 0.28, true);
    }
  }

  // 2. Ground Floor — B1F Left & Right Waterfront Promenades (southDeck y = 0.65)
  for (const side of [-1, 1]) {
    // Organic pockets directly along the glass balustrade (z = 11.55..12.1)
    let xCursor = 6.95 + rand() * 0.45;
    while (xCursor < 21.4) {
      const groupSize = rand() < 0.28 ? 3 : rand() < 0.72 ? 2 : 1;
      for (let m = 0; m < groupSize; m++) {
        const px = side * (xCursor + m * (0.56 + rand() * 0.16));
        if (Math.abs(px) > 21.8) break;
        const pz = 11.58 + rand() * 0.46;
        const isChild = groupSize === 3 && m === 1 && rand() < 0.45;
        const yawOff = groupSize >= 2 ? (m === 0 ? 0.11 : -0.11) + (rand() - 0.5) * 0.12 : (rand() - 0.5) * 0.24;
        pushPerson(px, 0.65, pz, yawOff, true, isChild);
      }
      xCursor += groupSize * 0.68 + 0.55 + rand() * 1.1;
    }

    // Relaxed second-row friends & couples further back on the promenade (z = 12.75..15.2)
    let xRow2 = 7.4 + rand() * 0.9;
    while (xRow2 < 20.6) {
      const groupSize = rand() < 0.65 ? 2 : 1;
      const baseZ = 12.8 + rand() * 2.2;
      for (let m = 0; m < groupSize; m++) {
        const px = side * (xRow2 + m * (0.62 + rand() * 0.16));
        if (Math.abs(px) > 21.4) break;
        const pz = baseZ + (rand() - 0.5) * 0.35;
        pushPerson(px, 0.65, pz, (rand() - 0.5) * 0.26, true);
      }
      xRow2 += groupSize * 0.74 + 1.15 + rand() * 1.6;
    }
  }

  // 3. Upper Curved Canyon Balconies (1F, 2F, 3F amphitheater spectators)
  for (let tier = 0; tier < 3; tier++) {
    const y = 2.45 + tier * 3.85;
    const r = 18.8 + tier * 0.9;
    for (const side of [-1, 1]) {
      let frac = 0.22 + rand() * 0.03;
      while (frac < 0.73) {
        const cluster = rand() < 0.65 ? 2 : 1;
        for (let m = 0; m < cluster; m++) {
          const f = frac + m * 0.017;
          if (f > 0.74) break;
          const ang = (side === 1 ? f : Math.PI + f) * Math.PI;
          const x = Math.sin(ang) * r;
          const z = Math.cos(ang) * r + 4.0;
          pushPerson(x, y, z, (rand() - 0.5) * 0.24, false);
        }
        frac += cluster * 0.018 + 0.024 + rand() * 0.032;
      }
    }
  }

  return people;
}

export function buildRealisticAudience(): { group: THREE.Group; dispose: () => void } {
  const people = generateAudienceSpecs();
  const count = people.length;
  const group = new THREE.Group();
  group.name = 'CanalCityRealisticAudience';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const registerMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared anatomical unit geometries
  const shoeGeo = registerGeo(new THREE.BoxGeometry(0.1, 0.065, 0.21));
  const legGeo = registerGeo(new THREE.CylinderGeometry(0.066, 0.052, 0.78, 8));
  const torsoGeo = registerGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.56, 10));
  const shouldersGeo = registerGeo(new THREE.SphereGeometry(0.188, 10, 8));
  const armGeo = registerGeo(new THREE.CylinderGeometry(0.045, 0.035, 0.48, 8));
  armGeo.translate(0, -0.24, 0); // anchor rotation cleanly at shoulder joint
  const handGeo = registerGeo(new THREE.SphereGeometry(0.036, 6, 6));
  const neckGeo = registerGeo(new THREE.CylinderGeometry(0.048, 0.054, 0.11, 8));
  const headGeo = registerGeo(new THREE.SphereGeometry(0.11, 10, 8));
  const hairGeo = registerGeo(new THREE.SphereGeometry(0.118, 10, 8));
  const bagGeo = registerGeo(new THREE.BoxGeometry(0.22, 0.28, 0.1));
  const phoneGeo = registerGeo(new THREE.BoxGeometry(0.068, 0.125, 0.012));

  // White base color so per-instance colors tint faithfully
  const clothMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.05 })
  );
  const pantsMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0.04 })
  );
  const skinMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.03 })
  );
  const hairMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.06 })
  );
  const shoeMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.08 })
  );
  const bagMat = registerMat(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.06 })
  );
  const phoneMat = registerMat(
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
    group.add(m);
  }

  // Temporary local bone hierarchy ensures zero limb misalignment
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
  headPivot.rotation.set(-0.16, 0, 0); // gaze slightly upward toward fountain plumes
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

    // Slight natural stance variation
    const stanceSpread = ((i % 3) - 1) * 0.025;
    leftLeg.rotation.set(0, 0, -stanceSpread);
    rightLeg.rotation.set(0, 0, stanceSpread);

    // Coat length
    if (p.coatLong) {
      torso.position.set(0, 1.02, 0);
      torso.scale.set(1.06, 1.24, 0.65);
    } else {
      torso.position.set(0, 1.09, 0);
      torso.scale.set(1.02, 1.0, 0.61);
    }

    // Arm poses (stationary, natural spectator postures)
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

    // Hair silhouette variations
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

    // Shoes
    shoesMesh.setMatrixAt(i * 2, leftShoe.matrixWorld);
    shoesMesh.setMatrixAt(i * 2 + 1, rightShoe.matrixWorld);
    tmpColor.set(p.shoeColor);
    shoesMesh.setColorAt(i * 2, tmpColor);
    shoesMesh.setColorAt(i * 2 + 1, tmpColor);

    // Legs / Trousers
    legsMesh.setMatrixAt(i * 2, leftLeg.matrixWorld);
    legsMesh.setMatrixAt(i * 2 + 1, rightLeg.matrixWorld);
    tmpColor.set(p.pantsColor);
    legsMesh.setColorAt(i * 2, tmpColor);
    legsMesh.setColorAt(i * 2 + 1, tmpColor);

    // Torso, Shoulders, Sleeves
    torsoMesh.setMatrixAt(i, torso.matrixWorld);
    shouldersMesh.setMatrixAt(i, shoulders.matrixWorld);
    armsMesh.setMatrixAt(i * 2, leftArmPivot.matrixWorld);
    armsMesh.setMatrixAt(i * 2 + 1, rightArmPivot.matrixWorld);
    tmpColor.set(p.coatColor);
    torsoMesh.setColorAt(i, tmpColor);
    shouldersMesh.setColorAt(i, tmpColor);
    armsMesh.setColorAt(i * 2, tmpColor);
    armsMesh.setColorAt(i * 2 + 1, tmpColor);

    // Skin: Hands, Neck, Head
    handsMesh.setMatrixAt(i * 2, leftHandTip.matrixWorld);
    handsMesh.setMatrixAt(i * 2 + 1, rightHandTip.matrixWorld);
    neckMesh.setMatrixAt(i, neck.matrixWorld);
    headMesh.setMatrixAt(i, headNode.matrixWorld);
    tmpColor.set(p.skinColor);
    handsMesh.setColorAt(i * 2, tmpColor);
    handsMesh.setColorAt(i * 2 + 1, tmpColor);
    neckMesh.setColorAt(i, tmpColor);
    headMesh.setColorAt(i, tmpColor);

    // Hair
    hairMesh.setMatrixAt(i, hairNode.matrixWorld);
    tmpColor.set(p.hairColor);
    hairMesh.setColorAt(i, tmpColor);

    // Backpacks / Shoulder bags
    if (p.hasBag) {
      bagsMesh.setMatrixAt(bagIdx, bagNode.matrixWorld);
      tmpColor.set(p.bagColor);
      bagsMesh.setColorAt(bagIdx, tmpColor);
      bagIdx++;
    }

    // Smartphones in filming pose
    if (p.pose === 'filming') {
      phonesMesh.setMatrixAt(phoneIdx, phoneNode.matrixWorld);
      phoneIdx++;
    }
  }

  for (const m of allMeshes) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, dispose };
}
