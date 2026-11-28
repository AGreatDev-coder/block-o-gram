/**
 * AmbientParticles
 * High-FPS atmospheric particles using pre-rendered offscreen glow sprites
 * (eliminates expensive per-frame Canvas shadowBlur).
 */
export class AmbientParticles {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;

    this.ctx = canvas.getContext('2d');
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.particles = [];
    this.rafId = null;
    this.theme = 'spores';
    this.isDestroyed = false;

    this.palettes = {
      spores: ['rgba(205, 255, 165, 1)', 'rgba(255, 236, 165, 1)'],
      sunmotes: ['rgba(255, 232, 175, 1)', 'rgba(255, 248, 225, 1)'],
      void: ['rgba(216, 172, 255, 1)', 'rgba(175, 130, 255, 1)'],
      embers: ['rgba(255, 162, 82, 1)', 'rgba(255, 108, 56, 1)'],
      petals: ['rgba(255, 202, 226, 1)', 'rgba(255, 234, 244, 1)'],
    };

    this.sprites = {};
    this._buildSprites();

    this._onResize = () => {
      this._resize();
      this._seed();
    };
    this._onVisibility = () => {
      if (document.hidden) this._stop();
      else this._start();
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this._resize();
    this._seed();
    this._start();
  }

  _makeGlowSprite(color) {
    const size = 24;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, color);
    grad.addColorStop(0.32, color.replace('1)', '0.65)'));
    grad.addColorStop(1, color.replace('1)', '0)'));
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  _buildSprites() {
    Object.entries(this.palettes).forEach(([key, pair]) => {
      this.sprites[key] = [this._makeGlowSprite(pair[0]), this._makeGlowSprite(pair[1])];
    });
  }

  setTheme(theme) {
    if (this.palettes[theme]) {
      this.theme = theme;
    }
  }

  _resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width || window.innerWidth;
    this.height = rect.height || window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _seed() {
    const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth < 768;
    const cols = lowPower ? 5 : 7;
    const rows = lowPower ? 5 : 6;
    const cellW = (this.width || window.innerWidth) / cols;
    const cellH = (this.height || window.innerHeight) / rows;

    const list = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.09 + Math.random() * 0.2;
        list.push({
          x: (c + 0.15 + Math.random() * 0.7) * cellW,
          y: (r + 0.15 + Math.random() * 0.7) * cellH,
          size: 7 + Math.random() * 9,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.06,
          phase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.0008 + Math.random() * 0.0012,
          baseAlpha: 0.28 + Math.random() * 0.34,
          colorIdx: Math.random() > 0.45 ? 1 : 0,
        });
      }
    }
    this.particles = list;
  }

  _start() {
    if (this.isDestroyed || this.reducedMotion.matches || this.rafId) return;
    const render = (now) => {
      if (this.isDestroyed || this.reducedMotion.matches) return;
      this._draw(now);
      this.rafId = requestAnimationFrame(render);
    };
    this.rafId = requestAnimationFrame(render);
  }

  _stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _draw(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const pair = this.sprites[this.theme] || this.sprites.spores;
    const isFalling = this.theme === 'petals';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const swayX = Math.sin(now * 0.00065 + p.phase) * 0.16;
      const swayY = Math.cos(now * 0.00055 + p.phase) * 0.08;
      p.x += p.vx + swayX;
      p.y += (isFalling ? Math.abs(p.vy) * 0.85 : p.vy) + swayY;

      if (p.y < -12) p.y = this.height + 12;
      else if (p.y > this.height + 12) p.y = -12;

      if (p.x < -12) p.x = this.width + 12;
      else if (p.x > this.width + 12) p.x = -12;

      const alphaPulse = 0.55 + 0.45 * Math.sin(now * p.pulseSpeed + p.phase);
      ctx.globalAlpha = p.baseAlpha * alphaPulse;
      ctx.drawImage(pair[p.colorIdx], p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }

    ctx.globalAlpha = 1;
  }

  destroy() {
    this.isDestroyed = true;
    this._stop();
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
  }
}
