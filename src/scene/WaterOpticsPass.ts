import * as THREE from 'three';

/**
 * Shared real-time water optics helper for Three.js:
 *  - Planar Mirror Reflection (`reflectRT`): mirrors the active camera across horizontal plane `y = planeY`
 *    and computes `reflectMatrix = bias * virtualProj * virtualView` so water surfaces & wet splash decks
 *    accurately reflect the sky, buildings, trees, people, and illuminated fountain jets.
 *  - Scene Refraction Background (`refractRT`): renders the opaque scene behind the water jets (with
 *    fountain/water meshes temporarily hidden to prevent WebGL feedback loops) so water columns and
 *    parabolic arches can refract the real background with chromatic dispersion.
 */
export class WaterOpticsPass {
  readonly reflectRT: THREE.WebGLRenderTarget;
  readonly refractRT: THREE.WebGLRenderTarget;
  readonly reflectMatrix = new THREE.Matrix4();

  private readonly virtualCam = new THREE.PerspectiveCamera();
  private readonly reflPlane = new THREE.Plane();
  private readonly clipPlane = new THREE.Plane();
  private readonly biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );

  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private readonly camUp = new THREE.Vector3();
  private readonly camRight = new THREE.Vector3();
  private readonly reflPos = new THREE.Vector3();
  private readonly reflLook = new THREE.Vector3();
  private readonly reflUp = new THREE.Vector3();
  private readonly normal = new THREE.Vector3(0, 1, 0);
  private readonly clipVec = new THREE.Vector4();
  private readonly qVec = new THREE.Vector4();
  private readonly projMat = new THREE.Matrix4();

  constructor(size = 512) {
    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    };
    this.reflectRT = new THREE.WebGLRenderTarget(size, size, rtOpts);
    this.refractRT = new THREE.WebGLRenderTarget(size, size, rtOpts);
  }

  get reflectTexture(): THREE.Texture {
    return this.reflectRT.texture;
  }

  get refractTexture(): THREE.Texture {
    return this.refractRT.texture;
  }

  update(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    planeY: number,
    hideForReflect: readonly THREE.Object3D[],
    hideForRefract: readonly THREE.Object3D[]
  ): void {
    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevXr = renderer.xr.enabled;
    const prevTone = renderer.toneMapping;

    renderer.shadowMap.autoUpdate = false;
    renderer.xr.enabled = false;
    // Keep linear/non-tonemapped values consistent with main EffectComposer pipeline
    renderer.toneMapping = THREE.NoToneMapping;

    // --- 1. Build virtual mirrored camera across horizontal plane y = planeY ---
    this.camPos.setFromMatrixPosition(camera.matrixWorld);
    this.camLook.set(0, 0, -1).applyQuaternion(camera.quaternion).add(this.camPos);
    this.camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);

    // Only compute planar reflection when camera is above the water plane
    if (this.camPos.y > planeY + 0.05) {
      this.reflPlane.set(this.normal, -planeY);
      this.reflPos.set(this.camPos.x, 2 * planeY - this.camPos.y, this.camPos.z);
      this.reflLook.set(this.camLook.x, 2 * planeY - this.camLook.y, this.camLook.z);
      this.reflUp.set(this.camUp.x, -this.camUp.y, this.camUp.z);

      this.virtualCam.fov = camera.fov;
      this.virtualCam.aspect = camera.aspect;
      this.virtualCam.near = camera.near;
      this.virtualCam.far = camera.far;
      this.virtualCam.position.copy(this.reflPos);
      this.virtualCam.up.copy(this.reflUp);
      this.virtualCam.lookAt(this.reflLook);
      this.virtualCam.updateMatrixWorld();
      this.virtualCam.updateProjectionMatrix();

      // Update projective texture matrix: bias * virtualProj * virtualView
      this.reflectMatrix.copy(this.biasMatrix);
      this.reflectMatrix.multiply(this.virtualCam.projectionMatrix);
      this.reflectMatrix.multiply(this.virtualCam.matrixWorldInverse);

      // Oblique near-plane clipping so underwater geometry never leaks into reflections
      this.clipPlane.copy(this.reflPlane).applyMatrix4(this.virtualCam.matrixWorldInverse);
      this.clipVec.set(
        this.clipPlane.normal.x,
        this.clipPlane.normal.y,
        this.clipPlane.normal.z,
        this.clipPlane.constant
      );
      this.projMat.copy(this.virtualCam.projectionMatrix);
      const e = this.projMat.elements;
      this.qVec.x = (Math.sign(this.clipVec.x) + e[8]) / e[0];
      this.qVec.y = (Math.sign(this.clipVec.y) + e[9]) / e[5];
      this.qVec.z = -1.0;
      this.qVec.w = (1.0 + e[10]) / e[14];
      this.clipVec.multiplyScalar(2.0 / this.clipVec.dot(this.qVec));
      e[2] = this.clipVec.x;
      e[6] = this.clipVec.y;
      e[10] = this.clipVec.z + 1.0 - 0.004;
      e[14] = this.clipVec.w;
      this.virtualCam.projectionMatrix.copy(this.projMat);

      // Hide meshes that sample reflectRT to prevent WebGL feedback loops
      const savedReflectVis = hideForReflect.map((o) => o.visible);
      for (const o of hideForReflect) o.visible = false;

      renderer.setRenderTarget(this.reflectRT);
      renderer.clear();
      renderer.render(scene, this.virtualCam);

      for (let i = 0; i < hideForReflect.length; i++) {
        hideForReflect[i].visible = savedReflectVis[i];
      }
    }

    // --- 2. Render background refraction pass (fountain jets + water planes hidden) ---
    const savedRefractWaterVis = hideForReflect.map((o) => o.visible);
    const savedRefractEngineVis = hideForRefract.map((o) => o.visible);
    for (const o of hideForReflect) o.visible = false;
    for (const o of hideForRefract) o.visible = false;

    renderer.setRenderTarget(this.refractRT);
    renderer.clear();
    renderer.render(scene, camera);

    for (let i = 0; i < hideForReflect.length; i++) {
      hideForReflect[i].visible = savedRefractWaterVis[i];
    }
    for (let i = 0; i < hideForRefract.length; i++) {
      hideForRefract[i].visible = savedRefractEngineVis[i];
    }

    renderer.toneMapping = prevTone;
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.setRenderTarget(prevTarget);
  }

  dispose(): void {
    this.reflectRT.dispose();
    this.refractRT.dispose();
  }
}
