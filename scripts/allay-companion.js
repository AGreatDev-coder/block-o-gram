import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * AllayCompanion
 * Autonomous 3D Minecraft Allay companion built with 8 independent systems:
 *  1. Autonomous Steering Controller (Reynolds wander + organic curvature + hover pauses)
 *  2. Velocity & Acceleration Controller (single authoritative viewport state, delta-time)
 *  3. Viewport Boundary Controller (soft inward edge-turn steering, resize/orientation/scroll aware)
 *  4. Obstacle Avoidance Controller (soft radial + tangential steering around live UI elements)
 *  5. Item-Seeking Behaviour (reusable Minecraft ore/gem pickups + celebration)
 *  6. Jump Interaction Controller (double-click / double-tap upward impulse + particles)
 *  7. Character Animation Controller (independent wings, arms, banking, bobbing)
 *  8. Head & Gaze Controller (independent cursor/item/idle look-at)
 */

const ITEM_TYPES = [
  { id: 'diamond', src: 'assets/ores/diamond.png', color: 0x4df4ff },
  { id: 'emerald', src: 'assets/ores/emerald.png', color: 0x39e56b },
  { id: 'gold', src: 'assets/ores/gold-ingot.png', color: 0xffd24a },
  { id: 'iron', src: 'assets/ores/iron-ingot.png', color: 0xd9e1e8 },
  { id: 'redstone', src: 'assets/ores/redstone.png', color: 0xff3b3b },
  { id: 'lapis', src: 'assets/ores/lapis-lazuli.png', color: 0x3f6bff },
  { id: 'amethyst', src: null, color: 0xc26bff },
];

const PROTECTED_SELECTOR = [
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'nav',
  '[role="dialog"]',
  '[role="button"]',
  '.mc-header',
  '.blockopedia-title',
  '.blockopedia-tagline',
  '.blockopedia-enter-btn',
  '.hero-scroll-cta',
  '.overview-card',
  '.about-modal-card',
  '.recipe-modal-card',
  '.mc-card',
].join(',');

function makeAmethystTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  const px = [
    [7, 1, '#f7d6ff'], [8, 1, '#e8a8ff'],
    [6, 2, '#f0bdff'], [7, 2, '#d57eff'], [8, 2, '#b954f2'], [9, 2, '#9a36d6'],
    [5, 3, '#e8a8ff'], [6, 3, '#c968fa'], [7, 3, '#a844e4'], [8, 3, '#8d2cc8'], [9, 3, '#721ea8'],
    [5, 4, '#d57eff'], [6, 4, '#b954f2'], [7, 4, '#9a36d6'], [8, 4, '#7d22b8'], [9, 4, '#621794'], [10, 4, '#b954f2'],
    [4, 5, '#e8a8ff'], [5, 5, '#b954f2'], [6, 5, '#9a36d6'], [7, 5, '#7d22b8'], [8, 5, '#621794'], [9, 5, '#7d22b8'], [10, 5, '#9a36d6'],
    [4, 6, '#c968fa'], [5, 6, '#9a36d6'], [6, 6, '#7d22b8'], [7, 6, '#621794'], [8, 6, '#7d22b8'], [9, 6, '#9a36d6'], [10, 6, '#50107a'],
    [5, 7, '#a844e4'], [6, 7, '#7d22b8'], [7, 7, '#50107a'], [8, 7, '#621794'], [9, 7, '#50107a'],
    [5, 8, '#8d2cc8'], [6, 8, '#621794'], [7, 8, '#50107a'], [8, 8, '#50107a'],
    [6, 9, '#721ea8'], [7, 9, '#50107a'], [8, 9, '#3e0a62'],
    [6, 10, '#50107a'], [7, 10, '#3e0a62'],
  ];
  for (const [x, y, col] of px) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AllayCompanion {
  constructor(container, options = {}) {
    this.container = container;
    if (!this.container) return;

    this.modelUrl = options.modelUrl || 'assets/models/custom_allay.glb';
    this.isDestroyed = false;
    this.isPageVisible = !document.hidden;
    this.isContainerVisible = true;
    this.rafId = null;
    this.lastTime = 0;

    // Hero container metrics
    this.vw = this.container.clientWidth || window.innerWidth || 1280;
    this.vh = this.container.clientHeight || window.innerHeight || 720;
    this.worldWidth = 10;
    this.worldHeight = 6;

    // Single authoritative movement state (viewport coordinates)
    this.pos = { x: this.vw * 0.82, y: this.vh * 0.42 };
    this.vel = { x: -65, y: 35 };

    // Autonomous Steering state
    this.mode = 'WANDER'; // 'WANDER' | 'HOVER' | 'CURIOUS' | 'SEEK_ITEM' | 'CELEBRATE'
    this.modeTimer = 0;
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.wanderTurnRate = 0;
    this.cruiseSpeed = 118;
    this.nextHoverIn = 4.2 + Math.random() * 3.5;
    this.hoverDuration = 1.1;
    this.nextDirectionShiftIn = 1.6 + Math.random() * 2.4;
    this.curiousCooldown = 0;
    this.curiousDuration = 0;
    this.seed = Math.random() * 100;

    // Jump interaction state (orthogonal to pos/vel)
    this.jumpOffsetPx = 0;
    this.jumpVelPx = 0;
    this.isJumping = false;
    this.wingBoost = 0;
    this.celebrateSpin = 0;

    // Character orientation
    this.bodyYaw = -0.3;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.headYaw = 0;
    this.headPitch = 0;

    // Pointer / touch tracking (viewport coordinates)
    this.pointer = { x: -9999, y: -9999, active: false, lastMoveAt: 0 };
    this.lastTapTime = 0;
    this.lastTapPos = { x: 0, y: 0 };

    // Dynamic protected UI regions (viewport coordinates)
    this.protectedRects = [];
    this.rectsDirty = true;
    this.lastRectScanAt = 0;

    // 3D nodes
    this.allayRoot = null;
    this.bodyGroup = null;
    this.headPivot = null;
    this.leftArmPivot = null;
    this.rightArmPivot = null;
    this.leftWingPivot = null;
    this.rightWingPivot = null;
    this.cyanLight = null;
    this.shadowMesh = null;

    // Item pickup pool (viewport coordinates)
    this.itemGroup = null;
    this.itemTextures = new Map();
    this.activeItem = null; // { type, x, y, age, scale }
    this.nextItemSpawnAt = 3.0;

    // Pooled particle system (zero per-frame allocations)
    this.maxParticles = 90;
    this.particles = [];
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);
    this.particleGeo = null;
    this.particlePoints = null;
    this.ambientSparkleTimer = 0;

    this._tmpColor = new THREE.Color();

    this._initRenderer();
    this._initScene();
    this._initParticles();
    this._initItemPool();
    this._bindEvents();
    this._scanProtectedRects();
    this._placeInSafeStart();
    this._loadModel();
    this._startLoop();
  }

  _initRenderer() {
    const isLowPower =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      window.innerWidth < 768;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isLowPower,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPower ? 1.5 : 2));
    this.renderer.setSize(this.vw, this.vh);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();

    this.camZ = 12;
    this.fov = 38;
    this.camera = new THREE.PerspectiveCamera(this.fov, this.vw / Math.max(1, this.vh), 0.1, 50);
    this.camera.position.set(0, 0, this.camZ);
    this._updateWorldMetrics();

    const hemi = new THREE.HemisphereLight(0xd9faff, 0x1e4e68, 1.35);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(4, 7, 8);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5ef2ff, 0.85);
    rimLight.position.set(-5, 2, -4);
    this.scene.add(rimLight);

    this.cyanLight = new THREE.PointLight(0x4bf0ff, 1.2, 4.5, 2);
    this.scene.add(this.cyanLight);

    this.allayRoot = new THREE.Group();
    this.scene.add(this.allayRoot);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 45, 65, 0.36)');
    grad.addColorStop(0.6, 'rgba(30, 140, 180, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.28),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    this.shadowMesh.rotation.x = -Math.PI * 0.42;
    this.shadowMesh.position.y = -0.52;
    this.allayRoot.add(this.shadowMesh);
  }

  _updateWorldMetrics() {
    const vRad = THREE.MathUtils.degToRad(this.fov);
    this.worldHeight = 2 * Math.tan(vRad * 0.5) * this.camZ;
    this.worldWidth = this.worldHeight * (this.vw / Math.max(1, this.vh));
  }

  _screenToWorld(sx, sy) {
    const nx = sx / Math.max(1, this.vw) - 0.5;
    const ny = 0.5 - sy / Math.max(1, this.vh);
    return {
      x: nx * this.worldWidth,
      y: ny * this.worldHeight,
    };
  }

  _initParticles() {
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        r: 0.3, g: 0.95, b: 1.0,
      });
      this.particlePositions[i * 3 + 2] = -999;
    }

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 8;
    pCanvas.height = 8;
    const pCtx = pCanvas.getContext('2d');
    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(1, 1, 6, 6);
    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.magFilter = THREE.NearestFilter;
    pTex.minFilter = THREE.NearestFilter;

    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.12,
      map: pTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.2,
      depthWrite: false,
    });

    this.particlePoints = new THREE.Points(this.particleGeo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  _spawnParticleBurst(wx, wy, wz, count, colors) {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = wx + (Math.random() - 0.5) * 0.22;
      p.y = wy + (Math.random() - 0.5) * 0.22;
      p.z = wz + (Math.random() - 0.5) * 0.22;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.7 + Math.random() * 1.9;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed + 0.5;
      p.vz = (Math.random() - 0.5) * 1.2;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.45;
      const hex = colors[spawned % colors.length];
      this._tmpColor.setHex(hex);
      p.r = this._tmpColor.r;
      p.g = this._tmpColor.g;
      p.b = this._tmpColor.b;
      spawned++;
    }
  }

  _initItemPool() {
    const loader = new THREE.TextureLoader();
    for (const item of ITEM_TYPES) {
      let tex;
      if (item.src) {
        tex = loader.load(item.src);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
      } else {
        tex = makeAmethystTexture();
      }
      this.itemTextures.set(item.id, tex);
    }

    this.itemGroup = new THREE.Group();
    this.itemGroup.visible = false;

    const itemMat = new THREE.MeshStandardMaterial({
      transparent: true,
      alphaTest: 0.4,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.itemMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.055), itemMat);
    this.itemGroup.add(this.itemMesh);

    this.itemLight = new THREE.PointLight(0xffffff, 0.65, 2.2, 2);
    this.itemGroup.add(this.itemLight);

    this.scene.add(this.itemGroup);
  }

  _loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      this.modelUrl,
      (gltf) => {
        if (this.isDestroyed) return;
        const model = gltf.scene;
        const baseScale = this.vw < 768 ? 1.15 : 1.45;
        model.scale.setScalar(baseScale);

        model.traverse((obj) => {
          if (obj.isMesh && obj.material) {
            if (obj.material.map) {
              obj.material.map.magFilter = THREE.NearestFilter;
              obj.material.map.minFilter = THREE.NearestFilter;
              obj.material.map.needsUpdate = true;
            }
            if (obj.material.emissiveMap) {
              obj.material.emissiveMap.magFilter = THREE.NearestFilter;
              obj.material.emissiveMap.minFilter = THREE.NearestFilter;
              obj.material.emissiveMap.needsUpdate = true;
            }
          }
        });

        this.bodyGroup = model.getObjectByName('BodyGroup') || model;
        this.headPivot = model.getObjectByName('HeadPivot');
        this.leftArmPivot = model.getObjectByName('LeftArmPivot');
        this.rightArmPivot = model.getObjectByName('RightArmPivot');
        this.leftWingPivot = model.getObjectByName('LeftWingPivot');
        this.rightWingPivot = model.getObjectByName('RightWingPivot');

        this.allayRoot.add(model);
      },
      undefined,
      (err) => {
        console.error('AllayCompanion: Failed to load custom_allay.glb', err);
      }
    );
  }

  _bindEvents() {
    this._onResize = () => {
      this.vw = this.container.clientWidth || window.innerWidth || 1280;
      this.vh = this.container.clientHeight || window.innerHeight || 720;
      this.camera.aspect = this.vw / Math.max(1, this.vh);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.vw, this.vh);
      this._updateWorldMetrics();
      if (this.allayRoot && this.allayRoot.children.length > 1) {
        const model = this.allayRoot.children[1];
        model.scale.setScalar(this.vw < 768 ? 1.15 : 1.45);
      }
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, 42, Math.max(46, this.vw - 42));
      this.pos.y = THREE.MathUtils.clamp(this.pos.y, 70, Math.max(78, this.vh - 96));
      this.rectsDirty = true;
    };

    this._onScroll = () => {
      this.rectsDirty = true;
    };

    this._onPointerMove = (e) => {
      const cRect = this.container.getBoundingClientRect();
      this.pointer.x = e.clientX - cRect.left;
      this.pointer.y = e.clientY - cRect.top;
      this.pointer.active = e.clientY >= cRect.top && e.clientY <= cRect.bottom;
      this.pointer.lastMoveAt = performance.now();
    };

    this._onPointerLeave = () => {
      this.pointer.active = false;
    };

    this._onDblClick = (e) => {
      if (this._isHitOnAllay(e.clientX, e.clientY) && !this._isInteractiveTarget(e.target)) {
        this._triggerJump();
      }
    };

    this._onTouchEnd = (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const now = performance.now();
      const dx = touch.clientX - this.lastTapPos.x;
      const dy = touch.clientY - this.lastTapPos.y;
      const withinWindow = now - this.lastTapTime <= 340;
      const withinDist = dx * dx + dy * dy <= 48 * 48;

      if (
        withinWindow &&
        withinDist &&
        this._isHitOnAllay(touch.clientX, touch.clientY) &&
        !this._isInteractiveTarget(e.target)
      ) {
        this._triggerJump();
        this.lastTapTime = 0;
      } else {
        this.lastTapTime = now;
        this.lastTapPos.x = touch.clientX;
        this.lastTapPos.y = touch.clientY;
        const cRect = this.container.getBoundingClientRect();
        this.pointer.x = touch.clientX - cRect.left;
        this.pointer.y = touch.clientY - cRect.top;
        this.pointer.active = touch.clientY >= cRect.top && touch.clientY <= cRect.bottom;
        this.pointer.lastMoveAt = now;
      }
    };

    this._onVisibilityChange = () => {
      this.isPageVisible = !document.hidden;
      if (this.isPageVisible) {
        this.lastTime = performance.now();
        this.rectsDirty = true;
      }
    };

    if ('IntersectionObserver' in window) {
      this._observer = new IntersectionObserver(
        (entries) => {
          this.isContainerVisible = entries[0]?.isIntersecting ?? true;
          if (this.isContainerVisible) {
            this.lastTime = performance.now();
          }
        },
        { threshold: 0.02 }
      );
      this._observer.observe(this.container);
    }

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('orientationchange', this._onResize, { passive: true });
    window.addEventListener('scroll', this._onScroll, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerleave', this._onPointerLeave, { passive: true });
    window.addEventListener('dblclick', this._onDblClick, { passive: true });
    window.addEventListener('touchend', this._onTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  _isInteractiveTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(target.closest('button, a, input, select, textarea, [role="button"]'));
  }

  _isHitOnAllay(clientX, clientY) {
    const hitRadius = this.vw < 768 ? 58 : 74;
    const cRect = this.container.getBoundingClientRect();
    const dx = clientX - (cRect.left + this.pos.x);
    const dy = clientY - (cRect.top + this.pos.y - this.jumpOffsetPx);
    return dx * dx + dy * dy <= hitRadius * hitRadius;
  }

  // 6. Jump Interaction Controller
  _triggerJump() {
    this.isJumping = true;
    this.jumpVelPx = 310;
    this.wingBoost = 1.0;
    const w = this._screenToWorld(this.pos.x, this.pos.y - this.jumpOffsetPx);
    this._spawnParticleBurst(w.x, w.y, 0.1, 18, [0x66ffff, 0x26b6e8, 0x99ffff, 0x1a75ff]);
  }

  // 4. Obstacle Avoidance Scanner (Hero container coordinates)
  _scanProtectedRects() {
    this.lastRectScanAt = performance.now();
    this.rectsDirty = false;

    const cRect = this.container.getBoundingClientRect();
    const margin = this.vw < 768 ? 10 : 14;
    const nodes = document.querySelectorAll(PROTECTED_SELECTOR);
    const rects = [];

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.hidden || el.getAttribute('aria-hidden') === 'true') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.bottom < cRect.top || r.top > cRect.bottom || r.right < cRect.left || r.left > cRect.right) continue;
      if (r.width > this.vw * 0.82 || r.height > this.vh * 0.82) continue;

      rects.push({
        left: r.left - cRect.left - margin,
        top: r.top - cRect.top - margin,
        right: r.right - cRect.left + margin,
        bottom: r.bottom - cRect.top + margin,
      });
    }
    this.protectedRects = rects;
  }

  _isPointSafe(x, y, radius = 26) {
    if (x < radius + 12 || x > this.vw - radius - 12 || y < 74 || y > this.vh - 96) {
      return false;
    }
    for (let i = 0; i < this.protectedRects.length; i++) {
      const r = this.protectedRects[i];
      if (x + radius > r.left && x - radius < r.right && y + radius > r.top && y - radius < r.bottom) {
        return false;
      }
    }
    return true;
  }

  _placeInSafeStart() {
    for (let i = 0; i < 30; i++) {
      const x = 64 + Math.random() * Math.max(40, this.vw - 128);
      const y = 88 + Math.random() * Math.max(40, this.vh - 150);
      if (this._isPointSafe(x, y, 30)) {
        this.pos.x = x;
        this.pos.y = y;
        break;
      }
    }
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.vel.x = Math.cos(this.wanderAngle) * this.cruiseSpeed;
    this.vel.y = Math.sin(this.wanderAngle) * this.cruiseSpeed;
  }

  // 5. Item-Seeking Pool
  _spawnItem() {
    let pt = null;
    for (let i = 0; i < 30; i++) {
      const x = 64 + Math.random() * Math.max(40, this.vw - 128);
      const y = 88 + Math.random() * Math.max(40, this.vh - 150);
      if (this._isPointSafe(x, y, 28)) {
        pt = { x, y };
        break;
      }
    }
    if (!pt) {
      pt = {
        x: Math.random() > 0.5 ? Math.max(60, this.vw * 0.15) : Math.min(this.vw - 60, this.vw * 0.85),
        y: 96 + Math.random() * Math.max(40, this.vh - 180),
      };
    }

    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    const tex = this.itemTextures.get(type.id);
    this.itemMesh.material.map = tex;
    this.itemMesh.material.needsUpdate = true;
    this.itemLight.color.setHex(type.color);

    this.activeItem = {
      type,
      x: pt.x,
      y: pt.y,
      age: 0,
      scale: 0.01,
    };
    this.itemGroup.visible = true;
    const w = this._screenToWorld(pt.x, pt.y);
    this.itemGroup.position.set(w.x, w.y, 0);
  }

  _collectActiveItem() {
    if (!this.activeItem) return;
    const w = this._screenToWorld(this.activeItem.x, this.activeItem.y);
    this._spawnParticleBurst(w.x, w.y, 0.1, 20, [
      this.activeItem.type.color,
      0x66ffff,
      0xffffff,
    ]);
    this.activeItem = null;
    this.itemGroup.visible = false;
    this.nextItemSpawnAt = 6.0 + Math.random() * 5.0;

    this.mode = 'CELEBRATE';
    this.modeTimer = 0;
    this.celebrateSpin = Math.PI * 2;
    this.wingBoost = 0.85;
  }

  // 1. Autonomous Steering Controller + 3. Viewport Boundary + 4. Soft Obstacle Avoidance
  _computeSteering(dt, elapsed) {
    let steerX = 0;
    let steerY = 0;

    const now = performance.now();
    const pointerFresh = this.pointer.active && now - this.pointer.lastMoveAt < 2200;
    const pDx = this.pointer.x - this.pos.x;
    const pDy = this.pointer.y - this.pos.y;
    const pDist = Math.hypot(pDx, pDy);

    // Update cooldowns & mode transitions
    this.modeTimer += dt;
    if (this.curiousCooldown > 0) this.curiousCooldown = Math.max(0, this.curiousCooldown - dt);

    if (this.mode === 'CELEBRATE') {
      if (this.modeTimer > 0.78) {
        this.mode = 'WANDER';
        this.modeTimer = 0;
        this.wanderAngle = Math.random() * Math.PI * 2;
      }
    } else if (this.activeItem && this.activeItem.age > 0.35) {
      this.mode = 'SEEK_ITEM';
    } else if (pointerFresh && pDist < 200 && this.curiousCooldown <= 0) {
      if (this.mode !== 'CURIOUS') {
        this.mode = 'CURIOUS';
        this.modeTimer = 0;
        this.curiousDuration = 0;
      }
    } else if (this.mode === 'CURIOUS') {
      this.mode = 'WANDER';
      this.modeTimer = 0;
    }

    // Mode-specific desired velocity
    let desiredVx = 0;
    let desiredVy = 0;

    if (this.mode === 'WANDER') {
      // Continuous organic angular wander + occasional smooth direction/speed shifts
      this.nextDirectionShiftIn -= dt;
      if (this.nextDirectionShiftIn <= 0) {
        this.wanderTurnRate = (Math.random() - 0.5) * 3.4;
        this.cruiseSpeed = 90 + Math.random() * 68;
        this.nextDirectionShiftIn = 1.4 + Math.random() * 2.2;
      }

      this.wanderAngle +=
        (this.wanderTurnRate + Math.sin(elapsed * 0.85 + this.seed) * 0.9) * dt;
      this.wanderTurnRate *= Math.exp(-1.5 * dt);

      desiredVx = Math.cos(this.wanderAngle) * this.cruiseSpeed;
      desiredVy = Math.sin(this.wanderAngle) * this.cruiseSpeed;

      // Occasional natural hover pause
      this.nextHoverIn -= dt;
      if (this.nextHoverIn <= 0) {
        this.mode = 'HOVER';
        this.modeTimer = 0;
        this.hoverDuration = 0.85 + Math.random() * 1.15;
      }
    } else if (this.mode === 'HOVER') {
      desiredVx = Math.sin(elapsed * 1.4 + this.seed) * 18;
      desiredVy = Math.cos(elapsed * 1.8 + this.seed) * 14;
      if (this.modeTimer >= this.hoverDuration) {
        this.mode = 'WANDER';
        this.modeTimer = 0;
        this.nextHoverIn = 3.8 + Math.random() * 4.0;
        this.wanderAngle += (Math.random() - 0.5) * Math.PI * 1.2;
      }
    } else if (this.mode === 'CURIOUS') {
      this.curiousDuration += dt;
      if (this.curiousDuration > 2.6 || !pointerFresh || pDist > 240) {
        this.curiousCooldown = 3.5;
        this.mode = 'WANDER';
        this.modeTimer = 0;
      } else if (pDist > 92) {
        const approachX = this.pointer.x - (pDx / pDist) * 86;
        const approachY = this.pointer.y - (pDy / pDist) * 86;
        if (this._isPointSafe(approachX, approachY, 26)) {
          desiredVx = (approachX - this.pos.x) * 1.4;
          desiredVy = (approachY - this.pos.y) * 1.4;
        } else {
          desiredVx = Math.cos(elapsed * 1.6) * 38;
          desiredVy = Math.sin(elapsed * 1.6) * 38;
        }
      }
    } else if (this.mode === 'SEEK_ITEM' && this.activeItem) {
      const dx = this.activeItem.x - this.pos.x;
      const dy = this.activeItem.y - this.pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 28) {
        this._collectActiveItem();
      } else {
        const speed = Math.min(210, Math.max(96, dist * 2.0));
        desiredVx = (dx / dist) * speed;
        desiredVy = (dy / dist) * speed;
        this.wanderAngle = Math.atan2(desiredVy, desiredVx);
      }
    }

    steerX += (desiredVx - this.vel.x) * 3.8;
    steerY += (desiredVy - this.vel.y) * 3.8;

    // 3. Hero Boundary Controller (soft inward turn near all 4 edges, stays above CTA strip)
    const padX = 44;
    const padTop = 64;
    const padBottom = 96;
    const turnZone = 72;

    if (this.pos.x < padX + turnZone) {
      const ratio = 1 - Math.max(0, this.pos.x - padX) / turnZone;
      steerX += ratio * 380;
      if (Math.cos(this.wanderAngle) < 0) {
        this.wanderAngle = Math.atan2(Math.sin(this.wanderAngle), Math.abs(Math.cos(this.wanderAngle)));
      }
    } else if (this.pos.x > this.vw - padX - turnZone) {
      const ratio = 1 - Math.max(0, this.vw - padX - this.pos.x) / turnZone;
      steerX -= ratio * 380;
      if (Math.cos(this.wanderAngle) > 0) {
        this.wanderAngle = Math.atan2(Math.sin(this.wanderAngle), -Math.abs(Math.cos(this.wanderAngle)));
      }
    }

    if (this.pos.y < padTop + turnZone) {
      const ratio = 1 - Math.max(0, this.pos.y - padTop) / turnZone;
      steerY += ratio * 380;
      if (Math.sin(this.wanderAngle) < 0) {
        this.wanderAngle = Math.atan2(Math.abs(Math.sin(this.wanderAngle)), Math.cos(this.wanderAngle));
      }
    } else if (this.pos.y > this.vh - padBottom - turnZone) {
      const ratio = 1 - Math.max(0, this.vh - padBottom - this.pos.y) / turnZone;
      steerY -= ratio * 380;
      if (Math.sin(this.wanderAngle) > 0) {
        this.wanderAngle = Math.atan2(-Math.abs(Math.sin(this.wanderAngle)), Math.cos(this.wanderAngle));
      }
    }

    // 4. Soft Obstacle Avoidance Controller (radial push + tangential glide)
    const avoidRadius = this.vw < 768 ? 26 : 32;
    for (let i = 0; i < this.protectedRects.length; i++) {
      const r = this.protectedRects[i];
      const cx = Math.max(r.left, Math.min(this.pos.x, r.right));
      const cy = Math.max(r.top, Math.min(this.pos.y, r.bottom));
      const dx = this.pos.x - cx;
      const dy = this.pos.y - cy;
      const distSq = dx * dx + dy * dy;

      if (distSq < avoidRadius * avoidRadius) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let ny = 0;
        if (dist > 0.001) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          const dL = Math.abs(this.pos.x - r.left);
          const dR = Math.abs(r.right - this.pos.x);
          const dT = Math.abs(this.pos.y - r.top);
          const dB = Math.abs(r.bottom - this.pos.y);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) nx = -1;
          else if (m === dR) nx = 1;
          else if (m === dT) ny = -1;
          else ny = 1;
        }

        const strength = (avoidRadius - dist) / avoidRadius;
        const t1x = -ny;
        const t1y = nx;
        const slideSign = t1x * this.vel.x + t1y * this.vel.y >= 0 ? 1 : -1;

        steerX += nx * strength * 520 + t1x * slideSign * strength * 260;
        steerY += ny * strength * 520 + t1y * slideSign * strength * 260;

        // Gently bend wanderAngle away from obstacle so it explores around it
        if (this.mode === 'WANDER' && nx * Math.cos(this.wanderAngle) + ny * Math.sin(this.wanderAngle) < 0) {
          const escapeAngle = Math.atan2(ny + t1y * slideSign * 0.65, nx + t1x * slideSign * 0.65);
          this.wanderAngle = escapeAngle;
        }
      }
    }

    return { steerX, steerY };
  }

  // 2. Velocity & Acceleration Controller
  _updatePhysics(dt, elapsed) {
    const now = performance.now();
    if (this.rectsDirty || now - this.lastRectScanAt > 360) {
      this._scanProtectedRects();
    }

    // Item spawning & floating update
    if (!this.activeItem) {
      this.nextItemSpawnAt -= dt;
      if (this.nextItemSpawnAt <= 0) {
        this._spawnItem();
      }
    } else {
      this.activeItem.age += dt;
      this.activeItem.scale = THREE.MathUtils.lerp(this.activeItem.scale, 1, 1 - Math.exp(-8 * dt));
      const w = this._screenToWorld(this.activeItem.x, this.activeItem.y);
      this.itemGroup.position.set(w.x, w.y + Math.sin(elapsed * 3.2) * 0.08, 0);
      this.itemGroup.scale.setScalar(this.activeItem.scale);
      this.itemMesh.rotation.y = elapsed * 2.2;
    }

    const { steerX, steerY } = this._computeSteering(dt, elapsed);

    this.vel.x += steerX * dt;
    this.vel.y += steerY * dt;

    const maxSpeed = this.mode === 'SEEK_ITEM' ? 220 : 175;
    const speed = Math.hypot(this.vel.x, this.vel.y);
    if (speed > maxSpeed) {
      this.vel.x = (this.vel.x / speed) * maxSpeed;
      this.vel.y = (this.vel.y / speed) * maxSpeed;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    // Last-resort Hero boundary safety clamp (never enters bottom CTA/Overview)
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, 38, Math.max(44, this.vw - 38));
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, 68, Math.max(76, this.vh - 92));

    // Jump physics (orthogonal)
    if (this.isJumping) {
      this.jumpOffsetPx += this.jumpVelPx * dt;
      this.jumpVelPx -= 980 * dt;
      if (this.jumpOffsetPx <= 0) {
        this.jumpOffsetPx = 0;
        this.jumpVelPx = 0;
        this.isJumping = false;
      }
    }
  }

  // 7. Character Animation & 8. Head/Gaze Controller
  _updateCharacterAnimation(dt, elapsed) {
    if (!this.allayRoot) return;

    const floatPx = Math.sin(elapsed * 2.6) * 7;
    const w = this._screenToWorld(this.pos.x, this.pos.y - this.jumpOffsetPx + floatPx);
    this.allayRoot.position.set(w.x, w.y, 0);
    this.cyanLight.position.set(w.x, w.y + 0.25, 0.8);

    if (this.shadowMesh) {
      const jumpRatio = THREE.MathUtils.clamp(this.jumpOffsetPx / 70, 0, 1);
      this.shadowMesh.scale.setScalar(1 - jumpRatio * 0.45);
      this.shadowMesh.position.y = -0.52 - (this.jumpOffsetPx / Math.max(1, this.vh)) * this.worldHeight * 0.5;
    }

    let targetBodyYaw = THREE.MathUtils.clamp(this.vel.x * 0.0045, -0.58, 0.58);
    if (this.mode === 'CURIOUS') {
      targetBodyYaw = THREE.MathUtils.clamp((this.pointer.x - this.pos.x) * 0.0035, -0.65, 0.65);
    } else if (this.mode === 'HOVER') {
      targetBodyYaw = Math.sin(elapsed * 0.9) * 0.28;
    }

    if (this.celebrateSpin > 0.01) {
      const step = Math.min(this.celebrateSpin, dt * 11.5);
      this.celebrateSpin -= step;
      this.bodyYaw += step;
    } else {
      this.bodyYaw = THREE.MathUtils.lerp(this.bodyYaw, targetBodyYaw, 1 - Math.exp(-7 * dt));
    }

    const targetPitch = THREE.MathUtils.clamp(this.vel.y * 0.0018, -0.22, 0.25);
    const targetRoll = THREE.MathUtils.clamp(-this.vel.x * 0.0018, -0.22, 0.22);
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetPitch, 1 - Math.exp(-8 * dt));
    this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, targetRoll, 1 - Math.exp(-8 * dt));

    if (this.bodyGroup) {
      this.bodyGroup.rotation.set(this.bodyPitch, this.bodyYaw, this.bodyRoll);
    }

    let targetHeadYaw = 0;
    let targetHeadPitch = 0;
    if (this.mode === 'CURIOUS' || (this.pointer.active && performance.now() - this.pointer.lastMoveAt < 1800)) {
      const dx = this.pointer.x - this.pos.x;
      const dy = this.pointer.y - (this.pos.y - this.jumpOffsetPx);
      targetHeadYaw = THREE.MathUtils.clamp(dx / 240, -0.52, 0.52) - this.bodyYaw * 0.35;
      targetHeadPitch = THREE.MathUtils.clamp(dy / 240, -0.32, 0.32);
    } else if (this.mode === 'SEEK_ITEM' && this.activeItem) {
      const dx = this.activeItem.x - this.pos.x;
      const dy = this.activeItem.y - this.pos.y;
      targetHeadYaw = THREE.MathUtils.clamp(dx / 220, -0.45, 0.45);
      targetHeadPitch = THREE.MathUtils.clamp(dy / 220, -0.3, 0.3);
    } else {
      targetHeadYaw = Math.sin(elapsed * 1.1) * 0.16;
      targetHeadPitch = Math.cos(elapsed * 1.4) * 0.08;
    }

    const headLerp = 1 - Math.exp(-10 * dt);
    this.headYaw = THREE.MathUtils.lerp(this.headYaw, THREE.MathUtils.clamp(targetHeadYaw, -0.58, 0.58), headLerp);
    this.headPitch = THREE.MathUtils.lerp(this.headPitch, THREE.MathUtils.clamp(targetHeadPitch, -0.36, 0.36), headLerp);

    if (this.headPivot) {
      const curiousRoll = this.mode === 'CURIOUS' ? Math.sin(elapsed * 3.5) * 0.08 : 0;
      this.headPivot.rotation.set(this.headPitch, this.headYaw, curiousRoll);
    }

    this.wingBoost = Math.max(0, this.wingBoost - dt * 1.4);
    const flapSpeed = 9.5 + this.wingBoost * 16.0;
    const flapAmp = 0.38 + this.wingBoost * 0.35;
    const flap = Math.sin(elapsed * flapSpeed) * flapAmp;

    if (this.leftWingPivot && this.rightWingPivot) {
      this.leftWingPivot.rotation.y = 0.25 + flap;
      this.leftWingPivot.rotation.z = 0.12 + flap * 0.25;
      this.rightWingPivot.rotation.y = -0.25 - flap;
      this.rightWingPivot.rotation.z = -0.12 - flap * 0.25;
    }

    if (this.leftArmPivot && this.rightArmPivot) {
      const reach = this.mode === 'SEEK_ITEM' || this.mode === 'CELEBRATE' ? -0.42 : -0.12;
      const sway = Math.sin(elapsed * 3.2) * 0.08;
      this.leftArmPivot.rotation.x = reach + sway;
      this.rightArmPivot.rotation.x = reach - sway;
    }

    this.ambientSparkleTimer += dt;
    if (this.ambientSparkleTimer > 0.24) {
      this.ambientSparkleTimer = 0;
      this._spawnParticleBurst(w.x, w.y - 0.1, -0.1, 1, [0x4df4ff, 0x26b6e8]);
    }
  }

  _updateParticles(dt) {
    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 2] = -999;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 1.4 * dt;

      const fade = 1 - p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    if (anyChanged) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  _startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.isDestroyed) return;
      this.rafId = requestAnimationFrame(tick);
      if (!this.isPageVisible || !this.isContainerVisible) return;

      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      const elapsed = now * 0.001;

      this._updatePhysics(dt, elapsed);
      this._updateCharacterAnimation(dt, elapsed);
      this._updateParticles(dt);

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this.isDestroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);

    this._observer?.disconnect();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    window.removeEventListener('scroll', this._onScroll);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('dblclick', this._onDblClick);
    window.removeEventListener('touchend', this._onTouchEnd);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);

    for (const tex of this.itemTextures.values()) {
      tex.dispose();
    }
    this.particleGeo?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement && this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
