import * as THREE from 'three';

const ORE_TEXTURES = [
  'assets/ores/diamond.png',
  'assets/ores/emerald.png',
  'assets/ores/redstone.png',
  'assets/ores/gold-ingot.png',
  'assets/ores/lapis-lazuli.png',
  'assets/ores/iron-ingot.png',
  'assets/ores/copper-ingot.png',
];

/**
 * PortalTransition
 * Cinematic Three.js 3D tunnel transition when entering the encyclopedia:
 * - Rotating 3D ore blocks flying past the camera on curved paths
 * - Glowing green, gold, cyan, and purple/blue energy particles & streaks
 * - Smooth bright portal flash handing off to encyclopedia.html
 */
export class PortalTransition {
  constructor() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.isDestroyed = false;
    this.rafId = null;
  }

  play(onComplete) {
    if (this.reducedMotion.matches) {
      setTimeout(() => onComplete?.(), 320);
      return;
    }

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:90;pointer-events:none;overflow:hidden;';

    const flash = document.createElement('div');
    flash.style.cssText =
      'position:fixed;inset:0;z-index:92;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 50%, #eafff0 0%, #6ee458 45%, #06090c 100%);transition:opacity 340ms ease;';

    document.body.append(overlay, flash);

    let renderer, scene, camera;
    try {
      const w = window.innerWidth;
      const h = window.innerHeight;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(65, w / h, 0.1, 80);
      camera.position.set(0, 0, 5);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      overlay.appendChild(renderer.domElement);
    } catch {
      setTimeout(() => {
        overlay.remove();
        flash.remove();
        onComplete?.();
      }, 650);
      return;
    }

    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    // Load ore sprites as crisp textures for 3D flying ore blocks
    const texLoader = new THREE.TextureLoader();
    const oreMats = ORE_TEXTURES.map((url) => {
      const tex = texLoader.load(url);
      tex.magFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    });
    // Amethyst purple crystal material
    oreMats.push(new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.92 }));

    const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth < 768;
    const oreCount = lowPower ? 24 : 36;
    const oreGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const oreMeshes = [];
    for (let i = 0; i < oreCount; i++) {
      const mat = oreMats[i % oreMats.length];
      const mesh = new THREE.Mesh(oreGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.8 + Math.random() * 4.2;
      mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -24 - Math.random() * 26);
      mesh.userData = {
        angle,
        radius,
        speed: 26 + Math.random() * 22,
        curve: (Math.random() - 0.5) * 2.2,
        rx: (Math.random() - 0.5) * 5,
        ry: (Math.random() - 0.5) * 5,
      };
      scene.add(mesh);
      oreMeshes.push(mesh);
    }

    // Energy trail & streak particles (green, gold, cyan, amethyst)
    const pCount = lowPower ? 140 : 210;
    const positions = new Float32Array(pCount * 3);
    const colors = new Float32Array(pCount * 3);
    const palette = [
      new THREE.Color(0x6ee458), // Emerald green
      new THREE.Color(0xffcf56), // Sunset gold
      new THREE.Color(0x52e5ff), // Diamond cyan
      new THREE.Color(0xb678ff), // Amethyst purple
    ];
    const pSpeeds = [];

    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 4.8;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = Math.sin(a) * r;
      positions[i * 3 + 2] = -30 + Math.random() * 30;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      pSpeeds.push(28 + Math.random() * 28);
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    const start = performance.now();
    const totalMs = 820;
    let last = start;

    const tick = (now) => {
      if (this.isDestroyed) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const elapsed = now - start;
      const t = Math.min(1, elapsed / totalMs);

      // Accelerate camera zoom
      camera.position.z = 5 - t * 4.5;
      camera.fov = 65 + t * 28;
      camera.updateProjectionMatrix();

      for (const m of oreMeshes) {
        m.position.z += m.userData.speed * dt * (1 + t * 1.8);
        m.position.x += Math.cos(m.userData.angle + t * 2) * m.userData.curve * dt;
        m.position.y += Math.sin(m.userData.angle + t * 2) * m.userData.curve * dt;
        m.rotation.x += m.userData.rx * dt;
        m.rotation.y += m.userData.ry * dt;
        if (m.position.z > 6) m.position.z = -28;
      }

      const attr = pGeo.getAttribute('position');
      for (let i = 0; i < pCount; i++) {
        let z = attr.getZ(i) + pSpeeds[i] * dt * (1 + t * 2.1);
        if (z > 6) z = -30;
        attr.setZ(i, z);
      }
      attr.needsUpdate = true;

      if (t > 0.72) {
        flash.style.opacity = String(Math.min(1, (t - 0.72) / 0.25));
      }

      renderer.render(scene, camera);

      if (t < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        oreGeo.dispose();
        oreMats.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
        pGeo.dispose();
        pMat.dispose();
        renderer.dispose();
        onComplete?.();
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.rafId);
  }
}
