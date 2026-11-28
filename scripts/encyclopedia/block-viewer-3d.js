import * as THREE from 'three';

/**
 * Family palette definitions for authentic 16x16 Minecraft pixel-art textures
 * on the interactive 3D block cube (matching Java Edition 26.3 wood families).
 */
const FAMILY_PALETTES = {
  oak: { bark: ['#6c5234', '#553f26', '#7d603f'], end: ['#b8945f', '#9c7847', '#cbb07b'], stripped: ['#b48d56', '#9e7844', '#c59d65'], planks: ['#a2824e', '#8e7040', '#b3915b'] },
  spruce: { bark: ['#3b2615', '#2a1a0d', '#4a301b'], end: ['#6b4c2e', '#583d23', '#7f5b38'], stripped: ['#735334', '#614529', '#85623e'], planks: ['#735431', '#604526', '#82613b'] },
  birch: { bark: ['#d7d4cc', '#e8e5de', '#33312d'], end: ['#d2c397', '#b8a87a', '#e0d3a9'], stripped: ['#c8b783', '#b3a16e', '#d6c695'], planks: ['#c3b37b', '#ae9e68', '#d2c28b'] },
  jungle: { bark: ['#574420', '#443416', '#695329'], end: ['#a77b54', '#8e6441', '#ba8d65'], stripped: ['#a97a52', '#946741', '#ba8b63'], planks: ['#a07351', '#8b6243', '#b0825e'] },
  acacia: { bark: ['#676158', '#524d45', '#9d532c'], end: ['#ab5d34', '#8e4924', '#c16f42'], stripped: ['#ad5c32', '#954b25', '#be6d41'], planks: ['#a85a32', '#924b26', '#ba6a40'] },
  dark_oak: { bark: ['#382616', '#291a0d', '#47311d'], end: ['#4c341d', '#3b2613', '#5c4127'], stripped: ['#4b341f', '#3c2816', '#5a4028'], planks: ['#422b15', '#34200e', '#51361c'] },
  mangrove: { bark: ['#533c2e', '#3e2b20', '#694439'], end: ['#783431', '#5f2523', '#8c413d'], stripped: ['#7b3632', '#652926', '#8d433e'], planks: ['#763631', '#602925', '#87433d'] },
  cherry: { bark: ['#452d36', '#331f27', '#613c48'], end: ['#dba6a8', '#c48d90', '#eabbc0'], stripped: ['#df9fa2', '#c8878b', '#ebb1b4'], planks: ['#e3b2b7', '#cc999f', '#eec2c7'] },
  pale_oak: { bark: ['#8c8985', '#6e6b67', '#a6a39e'], end: ['#d8d4cd', '#beb9b1', '#e8e4dd'], stripped: ['#d8d4cd', '#c2bdb5', '#e4e0d9'], planks: ['#dcd8d1', '#c5c1ba', '#e8e4dd'] },
  poplar: { bark: ['#988d77', '#7d735e', '#aea38c'], end: ['#cbbd9d', '#b3a484', '#dcd0b3'], stripped: ['#c8ba98', '#b2a482', '#d7c9a8'], planks: ['#c9ba96', '#b3a480', '#d8caaa'] },
  crimson: { bark: ['#5b1b32', '#3d1022', '#8f294a'], end: ['#7a203e', '#59142b', '#a33658'], stripped: ['#8b2c4e', '#70203d', '#a2385d'], planks: ['#682e46', '#542237', '#7b3954'] },
  warped: { bark: ['#224e53', '#153438', '#2c8f88'], end: ['#256c6d', '#194d4f', '#34a199'], stripped: ['#368b86', '#286f6b', '#44a09a'], planks: ['#2b6963', '#20524d', '#377c75'] },
};

function makeCanvasTexture(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVariantTextures(familyId, variantType) {
  const pal = FAMILY_PALETTES[familyId] || FAMILY_PALETTES.oak;
  const isStripped = variantType === 'stripped' || variantType === 'stripped_wood_or_hyphae';
  const isWood = variantType === 'wood_or_hyphae' || variantType === 'stripped_wood_or_hyphae';
  const isPlanks = variantType === 'planks';

  if (isPlanks) {
    const plankTex = makeCanvasTexture((ctx) => {
      const [c0, c1, c2] = pal.planks;
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (y % 4 === 0 || (y < 8 && x === 7) || (y >= 8 && x === 14)) {
            ctx.fillStyle = c1;
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 5 === 0) {
            ctx.fillStyle = c2;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
    return { side: plankTex, end: plankTex };
  }

  const sideColors = isStripped ? pal.stripped : pal.bark;
  const sideTex = makeCanvasTexture((ctx) => {
    const [c0, c1, c2] = sideColors;
    ctx.fillStyle = c0;
    ctx.fillRect(0, 0, 16, 16);
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 16; y++) {
        const hash = (x * 17 + y * 31) % 11;
        if (!isStripped && familyId === 'birch' && hash < 2 && (y % 4 === 1)) {
          ctx.fillStyle = c2;
          ctx.fillRect(x, y, 2, 1);
        } else if (hash < 3) {
          ctx.fillStyle = c1;
          ctx.fillRect(x, y, 1, 1);
        } else if (hash === 7) {
          ctx.fillStyle = c2;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  if (isWood) {
    return { side: sideTex, end: sideTex };
  }

  const endTex = makeCanvasTexture((ctx) => {
    const [e0, e1, e2] = pal.end;
    const [b0] = sideColors;
    ctx.fillStyle = b0;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = e0;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = e1;
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = e2;
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = e1;
    ctx.fillRect(7, 7, 2, 2);
  });

  return { side: sideTex, end: endTex };
}

/**
 * Interactive Three.js 3D Block Viewer with full zoom, drag, pinch, double-click focus, & presets.
 */
export class BlockViewer3D {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    if (!this.container) return;

    this.fallbackImgEl = options.fallbackImgEl || null;
    this.onZoomChange = typeof options.onZoomChange === 'function' ? options.onZoomChange : null;

    this.minDistance = 2.05;
    this.maxDistance = 6.2;
    this.defaultDistance = 3.65;
    this.targetDistance = this.defaultDistance;
    this.currentDistance = this.defaultDistance;

    this.rotY = -0.68;
    this.rotX = 0.48;
    this.targetRotY = this.rotY;
    this.targetRotX = this.rotX;
    this.autoRotate = true;

    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.activePointers = new Map();
    this.lastPinchDist = null;
    this.isDestroyed = false;
    this.rafId = null;

    if (!this._initRenderer()) return;
    this._initLighting();
    this._initParticles();
    this._initCube();
    this._bindEvents();
    this._startLoop();
  }

  _initRenderer() {
    try {
      const w = this.container.clientWidth || 420;
      const h = this.container.clientHeight || 360;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
      this.camera.position.set(0, 0, this.currentDistance);

      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.container.appendChild(this.renderer.domElement);
      return true;
    } catch {
      if (this.fallbackImgEl) this.fallbackImgEl.hidden = false;
      return false;
    }
  }

  _initLighting() {
    this.scene.add(new THREE.HemisphereLight(0xeef6ff, 0x1a202c, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(3.2, 4.5, 4.0);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x7ef05c, 0.45);
    rim.position.set(-3.5, -1.5, -2.5);
    this.scene.add(rim);
  }

  _initParticles() {
    const count = 24;
    const pos = new Float32Array(count * 3);
    this.particleMeta = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.random() * 1.4;
      const y = (Math.random() - 0.5) * 2.4;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
      this.particleMeta.push({ a, r, y, speed: 0.15 + Math.random() * 0.25 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0x7ef05c, size: 0.045, transparent: true, opacity: 0.55 });
    this.points = new THREE.Points(geo, mat);
    this.scene.add(this.points);
  }

  _initCube() {
    const geo = new THREE.BoxGeometry(1.42, 1.42, 1.42);
    const mats = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.04 }));
    this.cube = new THREE.Mesh(geo, mats);
    this.scene.add(this.cube);
  }

  setBlock(familyId, variantType, fallbackImgSrc) {
    if (this.fallbackImgEl && fallbackImgSrc) {
      this.fallbackImgEl.src = fallbackImgSrc;
    }
    if (!this.cube) return;

    const { side, end } = createVariantTextures(familyId, variantType);
    // BoxGeometry face order: +X, -X, +Y (top), -Y (bottom), +Z, -Z
    const faceTextures = [side, side, end, end, side, side];
    this.cube.material.forEach((mat, idx) => {
      if (mat.map && mat.map !== faceTextures[idx]) {
        mat.map.dispose();
      }
      mat.map = faceTextures[idx];
      mat.needsUpdate = true;
    });

    // Subtle pop on variant switch
    this.cube.scale.setScalar(0.92);
  }

  zoomIn() {
    this.setDistance(this.targetDistance - 0.55);
  }

  zoomOut() {
    this.setDistance(this.targetDistance + 0.55);
  }

  focusBlock() {
    this.setDistance(2.45);
  }

  resetView() {
    this.targetRotY = -0.68;
    this.targetRotX = 0.48;
    this.setDistance(this.defaultDistance);
  }

  setAngle(preset) {
    if (preset === 'top') {
      this.targetRotX = 1.45;
      this.targetRotY = 0;
    } else if (preset === 'side') {
      this.targetRotX = 0.06;
      this.targetRotY = 0;
    } else {
      this.targetRotX = 0.48;
      this.targetRotY = -0.68;
    }
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
  }

  rotateBy(dYaw = 0, dPitch = 0) {
    this.targetRotY += dYaw;
    this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + dPitch, -1.45, 1.45);
  }

  setDistance(d) {
    this.targetDistance = THREE.MathUtils.clamp(d, this.minDistance, this.maxDistance);
    this.onZoomChange?.(this.getZoomPercent());
  }

  getZoomPercent() {
    const t = (this.maxDistance - this.targetDistance) / (this.maxDistance - this.minDistance);
    return Math.round(60 + t * 140); // 60% .. 200%
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.container.setPointerCapture?.(e.pointerId);
      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        this.lastPinchDist = this._pinchDistance();
      }
    };

    this._onPointerMove = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const dist = this._pinchDistance();
        if (this.lastPinchDist !== null) {
          const delta = this.lastPinchDist - dist;
          this.setDistance(this.targetDistance + delta * 0.012);
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.targetRotY += dx * 0.011;
      this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + dy * 0.011, -1.45, 1.45);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };

    this._onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      this.container.releasePointerCapture?.(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchDist = null;
      if (this.activePointers.size === 0) this.isDragging = false;
    };

    this._onWheel = (e) => {
      e.preventDefault();
      this.setDistance(this.targetDistance + Math.sign(e.deltaY) * 0.34);
    };

    this._onDblClick = () => this.focusBlock();

    this._onResize = () => {
      if (!this.renderer || !this.camera || !this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };

    this.container.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    this.container.addEventListener('wheel', this._onWheel, { passive: false });
    this.container.addEventListener('dblclick', this._onDblClick);
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  _pinchDistance() {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _startLoop() {
    let last = performance.now();
    const tick = (now) => {
      if (this.isDestroyed) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (this.autoRotate && !this.isDragging) {
        this.targetRotY += dt * 0.35;
      }

      const damp = 1 - Math.exp(-10 * dt);
      this.rotY = THREE.MathUtils.lerp(this.rotY, this.targetRotY, damp);
      this.rotX = THREE.MathUtils.lerp(this.rotX, this.targetRotX, damp);
      this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.targetDistance, damp);

      if (this.cube) {
        this.cube.rotation.y = this.rotY;
        this.cube.rotation.x = this.rotX;
        this.cube.scale.setScalar(THREE.MathUtils.lerp(this.cube.scale.x, 1, damp));
      }
      if (this.camera) {
        this.camera.position.z = this.currentDistance;
      }
      if (this.points) {
        const attr = this.points.geometry.getAttribute('position');
        for (let i = 0; i < this.particleMeta.length; i++) {
          const m = this.particleMeta[i];
          const a = m.a + now * 0.0004 * m.speed;
          attr.setXYZ(i, Math.cos(a) * m.r, m.y + Math.sin(now * 0.001 + i) * 0.1, Math.sin(a) * m.r);
        }
        attr.needsUpdate = true;
      }
      this.renderer?.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    cancelAnimationFrame(this.rafId);
    this.container?.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.container?.removeEventListener('wheel', this._onWheel);
    this.container?.removeEventListener('dblclick', this._onDblClick);
    window.removeEventListener('resize', this._onResize);
    this.cube?.geometry.dispose();
    this.cube?.material.forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    this.points?.geometry.dispose();
    this.points?.material.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
