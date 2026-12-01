/**
 * ArchiveFX
 * Lightweight Minecraft Enchanted Forest ambient particles (glow-berry fireflies,
 * emerald XP/spore pixels, diamond motes), subtle mouse parallax on the forest
 * backdrop, and smooth scroll-reveal animations.
 */

const MOTE_PALETTE = [
  { fill: '#f7be1e', glow: 'rgba(247, 190, 30, 0.45)' }, // Glow berry amber
  { fill: '#3ce35b', glow: 'rgba(60, 227, 91, 0.42)' },  // Emerald spore
  { fill: '#6eff7c', glow: 'rgba(110, 255, 124, 0.35)' }, // Bright grass XP
  { fill: '#7bd0ff', glow: 'rgba(123, 208, 255, 0.38)' }, // Diamond cyan
];

export class ArchiveFX {
  constructor(canvas, bgEl) {
    this.canvas = canvas;
    this.bgEl = bgEl;
    this.isDestroyed = false;
    this.isVisible = !document.hidden;
    this.rafId = null;
    this.lastTime = 0;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.vw = window.innerWidth || 1280;
    this.vh = window.innerHeight || 720;

    // Parallax state
    this.targetPx = 0;
    this.targetPy = 0;
    this.currPx = 0;
    this.currPy = 0;

    // Particle pool
    this.motes = [];
    if (this.canvas && !this.reducedMotion) {
      this.ctx = this.canvas.getContext('2d');
      this._resizeCanvas();
      this._initMotes();
    }

    this._bindEvents();
    if (!this.reducedMotion) {
      this._startLoop();
    }
  }

  _resizeCanvas() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.vw = window.innerWidth || 1280;
    this.vh = window.innerHeight || 720;
    this.canvas.width = Math.floor(this.vw * dpr);
    this.canvas.height = Math.floor(this.vh * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _initMotes() {
    const isSmall = this.vw < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    const count = isSmall ? 18 : 34;
    this.motes = [];
    for (let i = 0; i < count; i++) {
      this.motes.push(this._makeMote(true));
    }
  }

  _makeMote(randomY = false) {
    const color = MOTE_PALETTE[Math.floor(Math.random() * MOTE_PALETTE.length)];
    return {
      x: Math.random() * this.vw,
      y: randomY ? Math.random() * this.vh : this.vh + 12 + Math.random() * 40,
      size: Math.random() > 0.65 ? 4 : 3,
      vy: -(12 + Math.random() * 22),
      vx: (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2,
      alphaBase: 0.35 + Math.random() * 0.5,
      color,
    };
  }

  _bindEvents() {
    this._onResize = () => {
      this._resizeCanvas();
    };

    this._onPointerMove = (e) => {
      if (this.reducedMotion || this.vw < 768) return;
      const nx = (e.clientX / Math.max(1, this.vw) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, this.vh) - 0.5) * 2;
      this.targetPx = -nx * 10;
      this.targetPy = -ny * 7;
    };

    this._onVisibility = () => {
      this.isVisible = !document.hidden;
      if (this.isVisible) this.lastTime = performance.now();
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  observeReveals(rootEl) {
    if (!rootEl) return;
    const targets = rootEl.querySelectorAll(
      '.category-card, .family-card, .inventory-card, .biome-atlas-card, .panel-box, .variant-btn, .recipe-card'
    );
    if (this.reducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    this._revealObserver?.disconnect();
    this._revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            this._revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px 30px 0px' }
    );

    targets.forEach((el, idx) => {
      el.classList.add('fx-reveal');
      el.style.transitionDelay = `${Math.min(idx % 8, 6) * 28}ms`;
      this._revealObserver.observe(el);
    });
  }

  _startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.isDestroyed) return;
      this.rafId = requestAnimationFrame(tick);
      if (!this.isVisible) return;

      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      const elapsed = now * 0.001;

      // Subtle forest parallax
      if (this.bgEl) {
        const lerp = 1 - Math.exp(-5 * dt);
        this.currPx += (this.targetPx - this.currPx) * lerp;
        this.currPy += (this.targetPy - this.currPy) * lerp;
        this.bgEl.style.transform = `translate3d(${this.currPx.toFixed(1)}px, ${this.currPy.toFixed(1)}px, 0) scale(1.03)`;
      }

      // Draw crisp square Minecraft motes
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.vw, this.vh);
        for (let i = 0; i < this.motes.length; i++) {
          const m = this.motes[i];
          m.y += m.vy * dt;
          m.x += (m.vx + Math.sin(elapsed * 1.2 + m.phase) * 8) * dt;

          if (m.y < -14) {
            this.motes[i] = this._makeMote(false);
            continue;
          }
          if (m.x < -10) m.x = this.vw + 6;
          if (m.x > this.vw + 10) m.x = -6;

          const flicker = 0.6 + 0.4 * Math.sin(elapsed * 2.4 + m.phase);
          const alpha = m.alphaBase * flicker;

          // Soft halo square
          this.ctx.globalAlpha = alpha * 0.35;
          this.ctx.fillStyle = m.color.glow;
          this.ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y) - 2, m.size + 4, m.size + 4);

          // Crisp core pixel
          this.ctx.globalAlpha = alpha;
          this.ctx.fillStyle = m.color.fill;
          this.ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
        }
        this.ctx.globalAlpha = 1;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this.isDestroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this._revealObserver?.disconnect();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('visibilitychange', this._onVisibility);
  }
}
