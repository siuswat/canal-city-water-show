import * as THREE from 'three';

function seededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildBladeGeometry(): THREE.BufferGeometry {
  // 3-segment curved tapered grass blade (width 0.08m base -> sharp tip, height 1.0 local)
  const positions = new Float32Array([
    // Segment 0 base
    -0.04, 0.0, 0.0,
     0.04, 0.0, 0.0,
    // Segment 1
    -0.032, 0.34, 0.03,
     0.032, 0.34, 0.03,
    // Segment 2
    -0.018, 0.68, 0.095,
     0.018, 0.68, 0.095,
    // Tip
     0.0, 1.0, 0.2,
  ]);
  const uvs = new Float32Array([
    0.0, 0.0,
    1.0, 0.0,
    0.0, 0.34,
    1.0, 0.34,
    0.0, 0.68,
    1.0, 0.68,
    0.5, 1.0,
  ]);
  const indices = [
    0, 1, 2,
    1, 3, 2,
    2, 3, 4,
    3, 5, 4,
    4, 5, 6,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single-draw-call GPU instanced grass field with rolling 2D wind gusts,
 * root-to-tip ambient occlusion, and backlit sunlight translucency.
 * Tailored for Osaka Neyagawa Park's hillside mound and 4 terraced lawn steps.
 */
export class GrassField {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    const moundTarget = 3600;
    const stepTarget = 1900;
    const total = moundTarget + stepTarget;
    const geo = buildBladeGeometry();

    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDayFactor: { value: 1.0 },
        uSunDir: { value: new THREE.Vector3(16, 48, 18).normalize() },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vColor;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(0.4, 0.68, 0.32);
          #endif

          // Extract world anchor position from instanceMatrix
          vec4 instOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float bend = uv.y * uv.y;

          // Rolling 2D wind gust waves across the park hillside
          float gust = sin(instOrigin.x * 0.32 + uTime * 2.1) * 0.6
                     + cos(instOrigin.z * 0.28 + uTime * 1.65) * 0.4
                     + sin((instOrigin.x + instOrigin.z) * 0.18 + uTime * 0.95) * 0.35;

          vec3 localPos = position;
          localPos.x += gust * 0.18 * bend;
          localPos.z += gust * 0.14 * bend;

          vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uDayFactor;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vColor;
        varying vec3 vWorldPos;
        void main() {
          // Root-to-tip ambient occlusion + sunlit tip sheen
          float ao = mix(0.36, 1.18, smoothstep(0.0, 0.95, vUv.y));
          vec3 V = normalize(cameraPosition - vWorldPos);
          // Warm backlit subsurface translucency when sun shines across blade tips
          float sss = pow(max(0.0, dot(V, -uSunDir)), 2.2) * vUv.y * 0.32 * uDayFactor;
          vec3 baseCol = vColor * ao;
          baseCol += vec3(0.42, 0.56, 0.18) * sss;

          // Smooth day/dusk/night exposure calibration
          vec3 nightTint = baseCol * vec3(0.18, 0.24, 0.28);
          vec3 finalCol = mix(nightTint, baseCol, 0.25 + 0.75 * uDayFactor);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(geo, this.mat, total);
    this.mesh.frustumCulled = false;

    const rand = seededRand(20261299);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const grassPalette = ['#4b7a38', '#598d3f', '#3d6930', '#699c46', '#72a34c'];
    let idx = 0;

    // 1. Curved hillside mound behind the retaining wall:
    //    SphereGeometry(14) scaled (1.2, 0.34, 0.8) at (22, 0.8, -16) -> radii (16.8, 4.76, 11.2)
    const mCx = 22;
    const mCy = 0.8;
    const mCz = -16;
    const mRx = 16.8;
    const mRy = 4.76;
    const mRz = 11.2;

    let attempts = 0;
    while (idx < moundTarget && attempts < moundTarget * 6) {
      attempts++;
      const u = rand() * 2 - 1;
      const v = rand() * 2 - 1;
      const rSq = u * u + v * v;
      if (rSq > 0.92) continue;

      const ny = Math.sqrt(Math.max(0, 1 - rSq));
      if (ny < 0.12) continue;

      const wx = mCx + u * mRx;
      const wy = mCy + ny * mRy - 0.04;
      const wz = mCz + v * mRz;

      // Avoid intersecting the white food truck footprint around (16.0, -4.2)
      if (Math.hypot(wx - 16.0, wz + 4.2) < 3.4) continue;
      if (wy < 0.02) continue;

      const h = 0.38 + rand() * 0.42;
      const w = 0.85 + rand() * 0.7;
      dummy.position.set(wx, wy, wz);
      dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(idx, dummy.matrix);

      col.set(grassPalette[Math.floor(rand() * grassPalette.length)]);
      col.offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06);
      this.mesh.setColorAt(idx, col);
      idx++;
    }

    // 2. All 4 terraced lawn amphitheater steps:
    //    group pos (17.5, 0, 5.5), rotY = -0.58, step t = 0..3
    const groupPos = new THREE.Vector3(17.5, 0, 5.5);
    const rotY = -0.58;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const perStep = Math.floor(stepTarget / 4);

    for (let t = 0; t < 4; t++) {
      const yTop = t * 0.52 + 0.52 - 0.02;
      const zCenter = t * 1.45;
      for (let k = 0; k < perStep && idx < total; k++) {
        const lx = (rand() * 2 - 1) * 5.55;
        const lz = zCenter - 0.58 + rand() * 1.24;

        const wx = groupPos.x + lx * cosR + lz * sinR;
        const wz = groupPos.z - lx * sinR + lz * cosR;

        const h = 0.24 + rand() * 0.28;
        const w = 0.8 + rand() * 0.55;
        dummy.position.set(wx, yTop, wz);
        dummy.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI * 2, (rand() - 0.5) * 0.15);
        dummy.scale.set(w, h, w);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, dummy.matrix);

        col.set(grassPalette[Math.floor(rand() * grassPalette.length)]);
        col.offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05);
        this.mesh.setColorAt(idx, col);
        idx++;
      }
    }

    this.mesh.count = idx;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  setDayFactor(df: number): void {
    this.mat.uniforms.uDayFactor.value = df;
  }

  update(time: number): void {
    this.mat.uniforms.uTime.value = time;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
