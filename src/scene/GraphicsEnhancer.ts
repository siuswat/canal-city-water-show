import * as THREE from 'three';

export interface SkyEnvMaps {
  day: THREE.Texture;
  dusk: THREE.Texture;
  night: THREE.Texture;
  dispose: () => void;
}

function buildSkyEnvScene(
  zenithHex: string,
  horizonHex: string,
  groundHex: string,
  sunHex: string,
  sunPos: [number, number, number],
  sunSize: number,
  sunIntensity: number
): THREE.Scene {
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uZenith: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uGround: { value: new THREE.Color(groundHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        vec3 col;
        if (vDir.y >= 0.0) {
          col = mix(uHorizon, uZenith, pow(clamp(vDir.y, 0.0, 1.0), 0.65));
        } else {
          col = mix(uHorizon, uGround, pow(clamp(-vDir.y, 0.0, 1.0), 0.5));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Bright sun / moon specular lobe for realistic glass, metal & wet-paver reflections
  const sunGeo = new THREE.SphereGeometry(sunSize, 12, 12);
  const sunMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(sunHex).multiplyScalar(sunIntensity),
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(...sunPos);
  envScene.add(sunMesh);

  // Subtle opposite sky bounce card for richer glass curtain-wall gradients
  const bounceGeo = new THREE.PlaneGeometry(14, 6);
  const bounceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(horizonHex).multiplyScalar(1.35),
    side: THREE.DoubleSide,
  });
  const bounce = new THREE.Mesh(bounceGeo, bounceMat);
  bounce.position.set(-sunPos[0] * 0.5, 4, -sunPos[2] * 0.5);
  bounce.lookAt(0, 0, 0);
  envScene.add(bounce);

  return envScene;
}

function disposeTempScene(s: THREE.Scene): void {
  s.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    }
  });
}

/**
 * Generates three lightweight procedural sky/horizon/sun/ground IBL environment maps
 * (day, dusk, night) via PMREMGenerator once at startup.
 */
export function generateSkyEnvironments(renderer: THREE.WebGLRenderer): SkyEnvMaps {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const dayScene = buildSkyEnvScene(
    '#2e7fd6',
    '#b8e0fa',
    '#5c584e',
    '#fff5dc',
    [10, 14, 8],
    2.0,
    3.2
  );
  const duskScene = buildSkyEnvScene(
    '#1b2550',
    '#e07e54',
    '#2c1f24',
    '#ffbc72',
    [12, 5.5, 8],
    2.2,
    2.8
  );
  const nightScene = buildSkyEnvScene(
    '#091020',
    '#223552',
    '#141a24',
    '#7faeff',
    [10, 12, 10],
    1.8,
    1.4
  );

  const dayRT = pmrem.fromScene(dayScene, 0.04);
  const duskRT = pmrem.fromScene(duskScene, 0.04);
  const nightRT = pmrem.fromScene(nightScene, 0.04);

  disposeTempScene(dayScene);
  disposeTempScene(duskScene);
  disposeTempScene(nightScene);
  pmrem.dispose();

  return {
    day: dayRT.texture,
    dusk: duskRT.texture,
    night: nightRT.texture,
    dispose: () => {
      dayRT.dispose();
      duskRT.dispose();
      nightRT.dispose();
    },
  };
}

/**
 * Enhances existing scene meshes with grounded real-time shadow flags, anisotropic
 * texture filtering, subtle procedural bump relief on matte/semi-rough textured surfaces,
 * and physically calibrated IBL envMapIntensity.
 */
export function enhanceSceneMaterialsAndShadows(
  root: THREE.Object3D,
  maxAnisotropy: number
): void {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const seenMats = new Set<THREE.Material>();
  const worldScale = new THREE.Vector3();

  root.traverse((obj) => {
    if (obj.name === 'SkyDome' || obj instanceof THREE.Points) return;
    if (!(obj instanceof THREE.Mesh)) return;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const hasTransparentShader = mats.some(
      (m) => m instanceof THREE.ShaderMaterial && m.transparent
    );
    if (hasTransparentShader) return;

    // Skip water surface & panorama sheets
    if (obj.name === 'AquaPanorama' || obj.name === 'WaterSurface') return;

    // Decide castShadow vs receiveShadow from bounding box height
    const geo = obj.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    let isElevated = false;
    if (bb) {
      obj.getWorldScale(worldScale);
      const localH = bb.max.y - bb.min.y;
      const worldH = localH * Math.abs(worldScale.y);
      // Instanced meshes with tiny unit heights (e.g. unit torso/legs) still cast shadows cleanly
      isElevated = worldH > 0.16 || obj instanceof THREE.InstancedMesh;
    }

    const isTransparentGlass = mats.some(
      (m) =>
        (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) &&
        m.transparent &&
        m.opacity < 0.55
    );

    obj.receiveShadow = !isTransparentGlass;
    obj.castShadow = isElevated && !isTransparentGlass;

    for (const mat of mats) {
      if (seenMats.has(mat)) continue;
      seenMats.add(mat);

      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
        if (mat.map) {
          mat.map.anisotropy = aniso;
          if (!mat.bumpMap && !mat.transparent && mat.alphaTest === 0 && mat.roughness > 0.25) {
            mat.bumpMap = mat.map;
            mat.bumpScale = 0.015;
            mat.needsUpdate = true;
          }
        }
        if (mat.roughness < 0.35 || mat.metalness > 0.4) {
          mat.envMapIntensity = 1.15;
        } else {
          mat.envMapIntensity = 0.65;
        }
      }
    }
  });
}
