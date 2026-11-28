import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * AllayCompanion
 * Optimized interactive 3D Minecraft Allay companion powered by Three.js.
 * Separate control layers:
 *   - Root movement: gentle living float + double-click upward hop
 *   - Body orientation: manual drag + 360° spin + subtle body lean toward cursor
 *   - Head rotation (Head_010): continuous global cursor gaze (±28° yaw, ±16° pitch)
 *   - Idle animation: continuous GLB `Allay_Idle` wing/arm animation
 * Performance: cached bounding rect, zero per-frame allocations, off-screen & hidden pause.
 */
export class AllayCompanion {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    if (!this.container) return;

    this.modelUrl = options.modelUrl ?? 'assets/models/minecraft_allay.glb';
    this.maxHeadYaw = THREE.MathUtils.degToRad(options.maxHeadYawDeg ?? 28);
    this.maxHeadPitch = THREE.MathUtils.degToRad(options.maxHeadPitchDeg ?? 16);
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.mixer = null;
    this.idleAction = null;
    this.allayPivot = null;
    this.modelRoot = null;
    this.headNode = null;
    this.headBaseQuat = null;
    this.shadowMesh = null;
    this.ambientPoints = null;
    this.burstPoints = null;

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isDestroyed = false;
    this.isInViewport = true;

    // Cached container center in viewport coordinates (updated on scroll/resize)
    this.cachedCenterX = 0;
    this.cachedCenterY = 0;
    this.lastCursorClientX = null;
    this.lastCursorClientY = null;

    // Gaze state
    this.targetHeadYaw = 0;
    this.targetHeadPitch = 0;
    this.currentHeadYaw = 0;
    this.currentHeadPitch = 0;
    this.bodyLeanYaw = 0;
    this.bodyLeanPitch = 0;

    // Manual drag state
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.lastTapTime = 0;

    // Double-click spin reaction
    this.spinActive = false;
    this.spinElapsed = 0;
    this.spinDuration = 0.78;
    this.burstParticles = [];

    // Reusable math temporaries (zero per-frame allocations)
    this._tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._tmpWorldDeltaQuat = new THREE.Quaternion();
    this._tmpParentWorldQuat = new THREE.Quaternion();
    this._tmpParentWorldInv = new THREE.Quaternion();
    this._tmpLocalDeltaQuat = new THREE.Quaternion();

    if (!this._initRenderer()) return;
    this._initLighting();
    this._initShadowDisc();
    this._initAmbientParticles();
    this._updateCachedCenter();
    this._bindEvents();
    this._loadModel();
    this._startLoop();
  }

  _initRenderer() {
    try {
      const width = this.container.clientWidth || 260;
      const height = this.container.clientHeight || 290;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 50);
      this.camera.position.set(0, 0.1, 4.4);

      const lowPower = (navigator.hardwareConcurrency || 8) <= 4;
      this.renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !lowPower,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.35 : 1.85));
      this.renderer.setSize(width, height, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.1;

      this.container.appendChild(this.renderer.domElement);
      return true;
    } catch (err) {
      console.warn('AllayCompanion: WebGL unavailable, skipping 3D companion.', err);
      this.container.style.display = 'none';
      return false;
    }
  }

  _initLighting() {
    this.scene.add(new THREE.HemisphereLight(0xd8f7ff, 0x1e2c3d, 1.35));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(2.5, 3.8, 3.5);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8be2ff, 0.65);
    fillLight.position.set(-2.6, 0.9, 2.2);
    this.scene.add(fillLight);

    const cyanGlow = new THREE.PointLight(0x52e5ff, 1.25, 7);
    cyanGlow.position.set(0, 0.35, 1.4);
    this.scene.add(cyanGlow);
  }

  _initShadowDisc() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(6, 14, 24, 0.42)');
    grad.addColorStop(0.55, 'rgba(10, 28, 44, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    const geo = new THREE.PlaneGeometry(1.15, 1.15);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    this.shadowMesh = new THREE.Mesh(geo, mat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(0, -0.95, 0);
    this.scene.add(this.shadowMesh);
  }

  _initAmbientParticles() {
    const count = 14;
    const positions = new Float32Array(count * 3);
    this.ambientMeta = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 0.65 + Math.random() * 0.55;
      const y = (Math.random() - 0.5) * 1.3;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      this.ambientMeta.push({
        angle,
        radius,
        baseY: y,
        speed: 0.35 + Math.random() * 0.45,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x7ef3ff,
      size: 0.055,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.scene.add(this.ambientPoints);

    const burstCount = 20;
    const burstPos = new Float32Array(burstCount * 3);
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    const burstMat = new THREE.PointsMaterial({
      color: 0xa6f8ff,
      size: 0.085,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.burstPoints = new THREE.Points(burstGeo, burstMat);
    this.burstPoints.visible = false;
    this.scene.add(this.burstPoints);
  }

  _loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      this.modelUrl,
      (gltf) => {
        if (this.isDestroyed) return;
        const root = gltf.scene;

        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.frustumCulled = false;

            if (obj.isSkinnedMesh && obj.geometry) {
              obj.geometry.computeBoundingBox();
              const gBox = obj.geometry.boundingBox;
              const gSize = gBox ? gBox.getSize(new THREE.Vector3()) : null;
              if (gSize && Math.max(gSize.x, gSize.y, gSize.z) > 10) {
                const posAttr = obj.geometry.getAttribute('position');
                for (let i = 0; i < posAttr.count; i++) {
                  posAttr.setXYZ(
                    i,
                    posAttr.getX(i) / 50,
                    posAttr.getY(i) / 50,
                    posAttr.getZ(i) / 50
                  );
                }
                posAttr.needsUpdate = true;
                obj.geometry.computeBoundingBox();
                obj.geometry.computeBoundingSphere();
              }
              obj.skeleton?.update();
            }

            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => {
                m.side = THREE.DoubleSide;
                if (m.transparent) {
                  m.depthWrite = true;
                  m.alphaTest = 0.02;
                }
                if (m.map) {
                  m.map.magFilter = THREE.NearestFilter;
                  m.map.minFilter = THREE.NearestMipmapLinearFilter;
                  m.map.needsUpdate = true;
                }
                m.needsUpdate = true;
              });
            }
          }
        });

        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(root);
          const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'Allay_Idle') || gltf.animations[0];
          this.idleAction = this.mixer.clipAction(idleClip);
          this.idleAction.setLoop(THREE.LoopRepeat, Infinity);
          this.idleAction.play();
          this.mixer.update(0);
        }

        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.45 / maxDim;

        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

        const facingGroup = new THREE.Group();
        facingGroup.rotation.y = -Math.PI / 2;
        facingGroup.add(root);

        this.allayPivot = new THREE.Group();
        this.allayPivot.add(facingGroup);
        this.modelRoot = root;

        this.headNode = root.getObjectByName('Head_010') || null;
        if (this.headNode) {
          this.headBaseQuat = this.headNode.quaternion.clone();
        }

        this.scene.add(this.allayPivot);

        this.allayPivot.updateMatrixWorld(true);
        const framedBox = new THREE.Box3().setFromObject(this.allayPivot);
        const sphere = new THREE.Sphere();
        framedBox.getBoundingSphere(sphere);

        const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const dist = (sphere.radius / Math.sin(fovRad / 2)) * 1.48;
        this.camera.position.set(0, 0.08, Math.max(3.6, dist));
        this.camera.lookAt(0, 0, 0);

        if (this.shadowMesh) {
          this.shadowMesh.position.y = framedBox.min.y - 0.22;
        }
      },
      undefined,
      (err) => {
        console.error('AllayCompanion: Failed to load minecraft_allay.glb.', err);
        this.container.style.display = 'none';
      }
    );
  }

  _updateCachedCenter() {
    if (!this.container) return;
    const rect = this.container.getBoundingClientRect();
    this.cachedCenterX = rect.left + rect.width * 0.5;
    this.cachedCenterY = rect.top + rect.height * 0.42;
  }

  _recomputeGazeFromPointer() {
    if (this.lastCursorClientX === null || this.lastCursorClientY === null) return;
    const dx = this.lastCursorClientX - this.cachedCenterX;
    const dy = this.lastCursorClientY - this.cachedCenterY;
    const scaleX = Math.max(240, window.innerWidth * 0.45);
    const scaleY = Math.max(200, window.innerHeight * 0.45);
    const nx = THREE.MathUtils.clamp(dx / scaleX, -1, 1);
    const ny = THREE.MathUtils.clamp(dy / scaleY, -1, 1);

    this.targetHeadYaw = nx * this.maxHeadYaw;
    this.targetHeadPitch = ny * this.maxHeadPitch;
  }

  _bindEvents() {
    this._onGlobalPointerMove = (e) => {
      if (this.isDestroyed) return;
      this.lastCursorClientX = e.clientX;
      this.lastCursorClientY = e.clientY;

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.dragYaw += dx * 0.014;
        this.dragPitch = THREE.MathUtils.clamp(this.dragPitch + dy * 0.009, -0.55, 0.55);
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        return;
      }

      this._recomputeGazeFromPointer();
    };

    this._onDocumentMouseLeave = () => {
      this.lastCursorClientX = null;
      this.lastCursorClientY = null;
      this.targetHeadYaw = 0;
      this.targetHeadPitch = 0;
    };

    this._onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.container.setPointerCapture?.(e.pointerId);
    };

    this._onPointerUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.container.releasePointerCapture?.(e.pointerId);

      if (e.pointerType === 'touch') {
        const now = performance.now();
        if (now - this.lastTapTime < 320) {
          this.triggerPlayfulSpin();
          this.lastTapTime = 0;
        } else {
          this.lastTapTime = now;
        }
      }
    };

    this._onDoubleClick = (e) => {
      e.preventDefault();
      this.triggerPlayfulSpin();
    };

    this._onScroll = () => {
      this._updateCachedCenter();
      this._recomputeGazeFromPointer();
    };

    this._onResize = () => {
      this._updateCachedCenter();
      this._recomputeGazeFromPointer();
      if (!this.renderer || !this.camera || !this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w === 0 || h === 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };

    this._onVisibilityChange = () => {
      if (document.hidden) {
        this._stopLoop();
      } else {
        this.clock.getDelta();
        this._startLoop();
      }
    };

    this._onContextLost = (e) => {
      e.preventDefault();
      this._stopLoop();
    };

    if ('IntersectionObserver' in window) {
      this._viewportObserver = new IntersectionObserver(
        (entries) => {
          this.isInViewport = entries[0]?.isIntersecting ?? true;
          if (this.isInViewport && !document.hidden) {
            this.clock.getDelta();
            this._startLoop();
          } else {
            this._stopLoop();
          }
        },
        { threshold: 0.02 }
      );
      this._viewportObserver.observe(this.container);
    }

    window.addEventListener('pointermove', this._onGlobalPointerMove, { passive: true });
    document.addEventListener('mouseleave', this._onDocumentMouseLeave);
    this.container.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    this.container.addEventListener('dblclick', this._onDoubleClick);
    window.addEventListener('scroll', this._onScroll, { passive: true });
    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer?.domElement.addEventListener('webglcontextlost', this._onContextLost);
  }

  triggerPlayfulSpin() {
    this.spinActive = true;
    this.spinElapsed = 0;

    if (!this.reducedMotion.matches) {
      this.burstParticles = [];
      const count = 20;
      for (let i = 0; i < count; i++) {
        const theta = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const phi = (Math.random() - 0.5) * 1.1;
        const speed = 0.85 + Math.random() * 1.15;
        this.burstParticles.push({
          x: 0,
          y: 0.15,
          z: 0,
          vx: Math.cos(theta) * Math.cos(phi) * speed,
          vy: Math.sin(phi) * speed + 0.35,
          vz: Math.sin(theta) * Math.cos(phi) * speed,
        });
      }
      this.burstPoints.visible = true;
      this.burstPoints.material.opacity = 0.95;
    }
  }

  _startLoop() {
    if (this.isDestroyed || this.rafId || !this.isInViewport) return;
    const tick = () => {
      if (this.isDestroyed || !this.isInViewport) {
        this.rafId = null;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      this._update();
      this.renderer?.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    const reduced = this.reducedMotion.matches;

    if (this.container.offsetParent === null) return;

    if (this.mixer) {
      if (this.spinActive && !reduced) {
        const p = Math.min(1, this.spinElapsed / this.spinDuration);
        this.mixer.timeScale = 1 + Math.sin(p * Math.PI) * 1.15;
      } else {
        this.mixer.timeScale = reduced ? 0.5 : 1.0;
      }
      this.mixer.update(dt);
    }

    if (this.allayPivot) {
      // Layer 1: Root movement (gentle living float + double-click upward hop)
      const idleFloat = reduced ? 0 : Math.sin(elapsed * 1.55) * 0.075;
      let spinYaw = 0;
      let hopY = 0;

      if (this.spinActive) {
        this.spinElapsed += dt;
        const p = Math.min(1, this.spinElapsed / this.spinDuration);
        const eased = 1 - Math.pow(1 - p, 3);
        spinYaw = reduced ? 0 : eased * Math.PI * 2;
        hopY = Math.sin(p * Math.PI) * (reduced ? 0.08 : 0.36);

        if (p >= 1) {
          this.spinActive = false;
          this.spinElapsed = 0;
        }
      }

      if (!this.isDragging) {
        const damp = 1 - Math.exp(-4.5 * dt);
        this.dragYaw = THREE.MathUtils.lerp(this.dragYaw, 0, damp);
        this.dragPitch = THREE.MathUtils.lerp(this.dragPitch, 0, damp);
      }

      this.allayPivot.position.x = 0;
      this.allayPivot.position.y = THREE.MathUtils.lerp(
        this.allayPivot.position.y,
        idleFloat + hopY,
        1 - Math.exp(-9 * dt)
      );

      // Layer 2: Body orientation (subtle lean toward cursor + manual drag + 360° spin)
      const leanDamp = 1 - Math.exp(-6 * dt);
      const allowLean = !this.spinActive && !this.isDragging && !reduced;
      this.bodyLeanYaw = THREE.MathUtils.lerp(this.bodyLeanYaw, allowLean ? this.targetHeadYaw * 0.28 : 0, leanDamp);
      this.bodyLeanPitch = THREE.MathUtils.lerp(this.bodyLeanPitch, allowLean ? this.targetHeadPitch * 0.22 : 0, leanDamp);

      const targetYaw = this.bodyLeanYaw + this.dragYaw + spinYaw;
      const targetPitch = this.bodyLeanPitch + this.dragPitch;
      const rotDamp = this.isDragging ? 1 - Math.exp(-22 * dt) : 1 - Math.exp(-10 * dt);
      this.allayPivot.rotation.y = THREE.MathUtils.lerp(this.allayPivot.rotation.y, targetYaw, rotDamp);
      this.allayPivot.rotation.x = THREE.MathUtils.lerp(this.allayPivot.rotation.x, targetPitch, rotDamp);

      // Layer 3: Continuous head gaze (Head_010 bone, independent of float & idle)
      if (this.headNode && this.headBaseQuat) {
        const allowHeadLook = !this.spinActive && !this.isDragging && !reduced;
        const goalYaw = allowHeadLook ? this.targetHeadYaw : 0;
        const goalPitch = allowHeadLook ? this.targetHeadPitch : 0;

        const headDamp = 1 - Math.exp(-10 * dt);
        this.currentHeadYaw = THREE.MathUtils.lerp(this.currentHeadYaw, goalYaw, headDamp);
        this.currentHeadPitch = THREE.MathUtils.lerp(this.currentHeadPitch, goalPitch, headDamp);

        this.headNode.parent.getWorldQuaternion(this._tmpParentWorldQuat);
        this._tmpParentWorldInv.copy(this._tmpParentWorldQuat).invert();
        this._tmpEuler.set(this.currentHeadPitch, this.currentHeadYaw, 0, 'YXZ');
        this._tmpWorldDeltaQuat.setFromEuler(this._tmpEuler);

        this._tmpLocalDeltaQuat
          .copy(this._tmpParentWorldInv)
          .multiply(this._tmpWorldDeltaQuat)
          .multiply(this._tmpParentWorldQuat);

        this.headNode.quaternion.copy(this._tmpLocalDeltaQuat).multiply(this.headBaseQuat);
      }

      if (this.shadowMesh) {
        const shadowScale = 1 - this.allayPivot.position.y * 0.25;
        this.shadowMesh.scale.setScalar(THREE.MathUtils.clamp(shadowScale, 0.72, 1.15));
      }
    }

    if (this.ambientPoints && !reduced) {
      const posAttr = this.ambientPoints.geometry.getAttribute('position');
      for (let i = 0; i < this.ambientMeta.length; i++) {
        const m = this.ambientMeta[i];
        const a = m.angle + elapsed * m.speed;
        posAttr.setXYZ(
          i,
          Math.cos(a) * m.radius,
          m.baseY + Math.sin(elapsed * 1.4 + m.bobPhase) * 0.14,
          Math.sin(a) * m.radius
        );
      }
      posAttr.needsUpdate = true;
    }

    if (this.burstPoints && this.burstPoints.visible) {
      const posAttr = this.burstPoints.geometry.getAttribute('position');
      for (let i = 0; i < this.burstParticles.length; i++) {
        const p = this.burstParticles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        posAttr.setXYZ(i, p.x, p.y, p.z);
      }
      posAttr.needsUpdate = true;
      this.burstPoints.material.opacity = Math.max(0, this.burstPoints.material.opacity - dt * 1.45);
      if (this.burstPoints.material.opacity <= 0.01) {
        this.burstPoints.visible = false;
      }
    }
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this._stopLoop();
    this._viewportObserver?.disconnect();

    window.removeEventListener('pointermove', this._onGlobalPointerMove);
    document.removeEventListener('mouseleave', this._onDocumentMouseLeave);
    this.container?.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.container?.removeEventListener('dblclick', this._onDoubleClick);
    window.removeEventListener('scroll', this._onScroll);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer?.domElement.removeEventListener('webglcontextlost', this._onContextLost);

    this.mixer?.stopAllAction();

    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      }
    });

    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
