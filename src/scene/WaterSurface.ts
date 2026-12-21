import * as THREE from 'three';

const MAX_RIPPLES = 16;
const BANK_COUNT = 10;

export class WaterSurface {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly ripples: THREE.Vector4[];
  private rippleIndex = 0;
  private currentTime = 0;

  private readonly bankPositions: THREE.Vector3[] = [
    new THREE.Vector3(0, 0, -0.7),     // punch shooters
    new THREE.Vector3(0, 0, 3.8),      // fan nozzles
    new THREE.Vector3(0, 0, -2.0),     // straight matrix
    new THREE.Vector3(0, 0, 2.2),      // swing whips
    new THREE.Vector3(0, 0, -3.4),     // bouquet rings
    new THREE.Vector3(0, 0, -3.3),     // super geyser
    new THREE.Vector3(0, 0, -6.5),     // water screen
    new THREE.Vector3(0, 0, -0.8),     // side long arches
    new THREE.Vector3(0, 0, 0.55),     // wiggle fans
    new THREE.Vector3(0, 0, -0.35),    // circle crown
  ];
  private readonly bankColors: THREE.Color[] = Array.from(
    { length: BANK_COUNT },
    () => new THREE.Color('#38d4e8')
  );
  private readonly bankIntensity: number[] = new Array(BANK_COUNT).fill(0);

  constructor() {
    this.ripples = Array.from(
      { length: MAX_RIPPLES },
      () => new THREE.Vector4(0, 0, -100, 0)
    );

    const geometry = new THREE.PlaneGeometry(96, 26, 128, 48);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDayFactor: { value: 0 }, // 0 = night, 0.5 = dusk, 1 = day
        uSkyHorizon: { value: new THREE.Color('#13223b') },
        uSkyZenith: { value: new THREE.Color('#070b14') },
        uSunColor: { value: new THREE.Color('#ffcf78') },
        uSunPos: { value: new THREE.Vector3(0, 24.5, -1.0) },
        uRipples: { value: this.ripples },
        uBankPos: { value: this.bankPositions },
        uBankColor: { value: this.bankColors },
        uBankIntensity: { value: this.bankIntensity },
        uPanoramaTint: { value: new THREE.Color('#38d4e8') },
        uOpacityScale: { value: 1.0 },
        uReflectMap: { value: null as THREE.Texture | null },
        uReflectMatrix: { value: new THREE.Matrix4() },
        uHasReflect: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform mat4 uReflectMatrix;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec4 vReflectUv;

        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(pos.x * 0.42 + uTime * 1.45) * 0.025
                     + cos(pos.z * 0.65 - uTime * 1.15) * 0.022
                     + sin((pos.x + pos.z) * 0.9 + uTime * 2.1) * 0.012;
          pos.y += wave;
          vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
          vWorldPos = worldPosition.xyz;
          vReflectUv = uReflectMatrix * worldPosition;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDayFactor;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyZenith;
        uniform vec3 uSunColor;
        uniform vec3 uSunPos;
        uniform vec4 uRipples[16];
        uniform vec3 uBankPos[10];
        uniform vec3 uBankColor[10];
        uniform float uBankIntensity[10];
        uniform vec3 uPanoramaTint;
        uniform float uOpacityScale;
        uniform sampler2D uReflectMap;
        uniform float uHasReflect;

        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec4 vReflectUv;

        // Multi-directional capillary wave height & gradient
        vec3 evaluateWaves(vec2 p, float t) {
          float h = 0.0;
          float dx = 0.0;
          float dz = 0.0;

          // Canal flow + ambient swell
          float a1 = p.x * 0.72 + p.y * 0.28 + t * 1.75;
          h += sin(a1) * 0.032;
          dx += cos(a1) * 0.72 * 0.032;
          dz += cos(a1) * 0.28 * 0.032;

          float a2 = -p.x * 0.45 + p.y * 0.95 - t * 2.25;
          h += sin(a2) * 0.024;
          dx += -cos(a2) * 0.45 * 0.024;
          dz += cos(a2) * 0.95 * 0.024;

          float a3 = p.x * 1.65 + p.y * 1.45 + t * 3.1;
          h += sin(a3) * 0.011;
          dx += cos(a3) * 1.65 * 0.011;
          dz += cos(a3) * 1.45 * 0.011;

          // Expanding splash impact ripples
          for (int i = 0; i < 16; i++) {
            vec4 rip = uRipples[i];
            float age = t - rip.z;
            if (age > 0.0 && age < 2.8 && rip.w > 0.01) {
              vec2 d = p - rip.xy;
              float dist = length(d) + 0.001;
              float radius = age * 4.8;
              float ring = exp(-pow((dist - radius) * 1.35, 2.0));
              float fade = (1.0 - age / 2.8) * rip.w;
              float s = sin((dist - radius) * 7.5);
              float amp = ring * fade * 0.095;
              h += s * amp;
              float deriv = cos((dist - radius) * 7.5) * 7.5 * amp / dist;
              dx += d.x * deriv;
              dz += d.y * deriv;
            }
          }

          return vec3(dx, dz, h);
        }

        // Fast dual-layer Voronoi cellular caustics with sharp luminous web lines
        vec2 voronoiHash2(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453);
        }

        float voronoiCaustic(vec2 x, float t) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          float m1 = 8.0;
          float m2 = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = voronoiHash2(n + g);
              o = 0.5 + 0.45 * sin(t + 6.2831 * o);
              vec2 r = g + o - f;
              float d = dot(r, r);
              if (d < m1) { m2 = m1; m1 = d; }
              else if (d < m2) { m2 = d; }
            }
          }
          // Bright web ridge where two Voronoi cells nearly meet
          return smoothstep(0.28, 0.0, sqrt(m2) - sqrt(m1));
        }

        vec3 evaluateChromaticCaustics(vec2 p, float t) {
          vec2 q1 = p * 0.58 + vec2(t * 0.09, -t * 0.06);
          vec2 q2 = p * 0.86 - vec2(t * 0.07, t * 0.08);
          float r = voronoiCaustic(q1 + vec2(0.03, 0.01), t * 1.15) * 0.62
                  + voronoiCaustic(q2 + vec2(0.02, -0.02), t * 1.45) * 0.52;
          float g = voronoiCaustic(q1, t * 1.15) * 0.62
                  + voronoiCaustic(q2, t * 1.45) * 0.52;
          float b = voronoiCaustic(q1 - vec2(0.03, 0.01), t * 1.15) * 0.62
                  + voronoiCaustic(q2 - vec2(0.02, -0.02), t * 1.45) * 0.52;
          return pow(max(vec3(r, g, b), 0.0), vec3(1.7));
        }

        void main() {
          vec3 wData = evaluateWaves(vWorldPos.xz, uTime);
          vec3 N = normalize(vec3(-wData.x * 1.65, 1.0, -wData.y * 1.65));
          vec3 V = normalize(cameraPosition - vWorldPos);

          float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.6);
          fresnel = clamp(fresnel * 0.85 + 0.14, 0.0, 1.0);

          // Shallow turquoise-slate canal water base color modulated by day/night
          vec3 deepNight = vec3(0.015, 0.052, 0.088);
          vec3 deepDay = vec3(0.055, 0.24, 0.31);
          vec3 waterBase = mix(deepNight, deepDay, uDayFactor);

          // Optical chromatic Voronoi caustics projected across the shallow basin bed
          vec3 caustics = evaluateChromaticCaustics(vWorldPos.xz + wData.xy * 1.6, uTime);
          waterBase += caustics * mix(vec3(0.08, 0.26, 0.34), vec3(0.32, 0.52, 0.56), uDayFactor);

          // Reflected sky + architectural warm glow from flanking canyon
          vec3 R = reflect(-V, N);
          float skyGrad = clamp(R.y * 0.65 + 0.25, 0.0, 1.0);
          vec3 reflSky = mix(uSkyHorizon, uSkyZenith, skyGrad);

          // Subtle warm Jon Jerde terracotta reflection on left/right wings + Aqua Panorama shimmer on rear
          float wingGlow = smoothstep(8.0, 26.0, abs(vWorldPos.x)) * (1.0 - uDayFactor * 0.65);
          vec3 canyonWarm = vec3(0.62, 0.29, 0.16) * wingGlow * 0.42;

          float panoProx = exp(-pow((vWorldPos.z + 9.5) * 0.12, 2.0)) * exp(-pow(vWorldPos.x * 0.045, 2.0));
          vec3 panoRefl = uPanoramaTint * panoProx * (0.36 - uDayFactor * 0.24);

          vec3 reflTotal = reflSky + canyonWarm + panoRefl;
          if (uHasReflect > 0.5 && vReflectUv.w > 0.001) {
            vec2 reflUv = vReflectUv.xy / vReflectUv.w;
            reflUv += vec2(-wData.x, wData.y) * 0.045;
            reflUv = clamp(reflUv, 0.002, 0.998);
            vec3 planarCol = texture2D(uReflectMap, reflUv).rgb;
            reflTotal = mix(reflTotal, planarCol, 0.78) + panoRefl * 0.28;
          }

          vec3 color = mix(waterBase, reflTotal, fresnel);

          // Dual-lobe sun/overhead specular glints (sharp sparkle + silky sheen)
          vec3 L = normalize(uSunPos - vWorldPos);
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0001);
          float specSparkle = pow(ndh, 180.0);
          float specSheen = pow(ndh, 36.0) * 0.22;
          color += uSunColor * (specSparkle + specSheen) * mix(0.92, 0.78, uDayFactor);

          // 10 Underwater LED Illumination Zones + crisp cellular caustic shimmer
          float ledGlowFactor = mix(1.3, 0.38, uDayFactor);
          float causticMask = 0.68 + 0.72 * caustics.g;
          for (int i = 0; i < 10; i++) {
            float inten = uBankIntensity[i];
            if (inten > 0.01) {
              float pool = 0.0;
              if (i == 9) {
                vec2 dL = vWorldPos.xz - vec2(-13.2, -0.35);
                vec2 dR = vWorldPos.xz - vec2(13.2, -0.35);
                float pL = exp(-(dL.x * dL.x + dL.y * dL.y) * 0.11);
                float pR = exp(-(dR.x * dR.x + dR.y * dR.y) * 0.11);
                pool = max(pL, pR) * inten;
              } else {
                vec2 diff = vWorldPos.xz - uBankPos[i].xz;
                float scaleX = (i == 1 || i == 2 || i == 6 || i == 7 || i == 8) ? 0.045 : 0.095;
                float distSq = diff.x * diff.x * scaleX + diff.y * diff.y * 0.18;
                pool = exp(-distSq * 0.72) * inten;
              }
              color += uBankColor[i] * pool * causticMask * ledGlowFactor;
            }
          }

          // Subtle foam highlight on steep ripple crests
          float crest = smoothstep(0.04, 0.12, abs(wData.x) + abs(wData.y));
          color += vec3(0.68, 0.9, 1.0) * crest * 0.18;

          // Keep shallow canal clear enough to see submerged white circular nozzle rings & caustics
          float alpha = mix(0.78, 0.58, uDayFactor) * uOpacityScale;
          gl_FragColor = vec4(color, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.set(0, 0, 0.5);
    this.mesh.name = 'CanalWaterSurface';
  }

  addRipple(x: number, z: number, intensity = 0.8): void {
    this.ripples[this.rippleIndex].set(x, z, this.currentTime, Math.min(1.5, intensity));
    this.rippleIndex = (this.rippleIndex + 1) % MAX_RIPPLES;
  }

  setBankLights(
    colors: THREE.Color[],
    intensities: number[]
  ): void {
    for (let i = 0; i < BANK_COUNT; i++) {
      if (colors[i]) this.bankColors[i].copy(colors[i]);
      if (intensities[i] !== undefined) this.bankIntensity[i] = intensities[i];
    }
  }

  setPanoramaTint(color: THREE.Color): void {
    (this.material.uniforms.uPanoramaTint.value as THREE.Color).copy(color);
  }

  setOpacityScale(scale: number): void {
    this.material.uniforms.uOpacityScale.value = scale;
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.material.uniforms.uReflectMap.value = reflectTex;
    this.material.uniforms.uReflectMatrix.value = reflectMatrix;
    this.material.uniforms.uHasReflect.value = 1.0;
  }

  setEnvironment(dayFactor: number, horizon: THREE.Color, zenith: THREE.Color, sunColor: THREE.Color): void {
    this.material.uniforms.uDayFactor.value = dayFactor;
    (this.material.uniforms.uSkyHorizon.value as THREE.Color).copy(horizon);
    (this.material.uniforms.uSkyZenith.value as THREE.Color).copy(zenith);
    (this.material.uniforms.uSunColor.value as THREE.Color).copy(sunColor);
  }

  update(time: number): void {
    this.currentTime = time;
    this.material.uniforms.uTime.value = time;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
