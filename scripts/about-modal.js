/**
 * AboutModal
 * Minecraft RPG-style player profile popup triggered by ABOUT ME.
 * Features mouse parallax on the floating avatar stage, ambient cyan/emerald motes,
 * smooth block-pop open/close animations, Escape key, and backdrop click handling.
 */
export class AboutModal {
  constructor() {
    this.backdrop = document.getElementById('about-modal');
    this.card = this.backdrop?.querySelector('.about-modal-card');
    this.stage = document.getElementById('about-stage');
    this.stageCanvas = document.getElementById('about-stage-particles');
    this.closeBtn = document.getElementById('about-modal-close');
    this.triggerBtn = document.getElementById('nav-about-btn');

    if (!this.backdrop || !this.card) return;

    this.isOpen = false;
    this.closeTimer = null;
    this.rafId = null;
    this.particles = [];
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    this._onOpenEvent = () => this.open();
    this._onCloseClick = () => this.close();
    this._onBackdropClick = (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    };
    this._onKeyDown = (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        e.preventDefault();
        this.close();
      }
    };
    this._onCardMouseMove = (e) => {
      if (!this.stage || this.reducedMotion.matches) return;
      const rect = this.card.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      this.stage.style.setProperty('--px', `${(nx * 8).toFixed(1)}px`);
      this.stage.style.setProperty('--py', `${(ny * 6).toFixed(1)}px`);
      this.stage.style.setProperty('--ry', `${(nx * 7).toFixed(2)}deg`);
      this.stage.style.setProperty('--rx', `${(-ny * 5).toFixed(2)}deg`);
    };
    this._onCardMouseLeave = () => {
      if (!this.stage) return;
      this.stage.style.setProperty('--px', '0px');
      this.stage.style.setProperty('--py', '0px');
      this.stage.style.setProperty('--ry', '0deg');
      this.stage.style.setProperty('--rx', '0deg');
    };

    window.addEventListener('blockopedia:about', this._onOpenEvent);
    this.closeBtn?.addEventListener('click', this._onCloseClick);
    this.backdrop.addEventListener('click', this._onBackdropClick);
    this.card.addEventListener('pointermove', this._onCardMouseMove, { passive: true });
    this.card.addEventListener('pointerleave', this._onCardMouseLeave);
    document.addEventListener('keydown', this._onKeyDown);
  }

  _initStageParticles() {
    if (!this.stageCanvas || !this.stage || this.reducedMotion.matches) return;
    const ctx = this.stageCanvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.stage.clientWidth || 240;
    const h = this.stage.clientHeight || 270;
    this.stageCanvas.width = Math.floor(w * dpr);
    this.stageCanvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#7ef05c', '#52e5ff', '#b8ff9e'];
    this.particles = Array.from({ length: 16 }, () => ({
      x: 20 + Math.random() * (w - 40),
      y: Math.random() * h,
      r: 1 + Math.random() * 1.5,
      vy: -0.25 - Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.18,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const render = (now) => {
      if (!this.isOpen) {
        this.rafId = null;
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of this.particles) {
        p.x += p.vx + Math.sin(now * 0.001 + p.phase) * 0.12;
        p.y += p.vy;
        if (p.y < -6) {
          p.y = h + 6;
          p.x = 20 + Math.random() * (w - 40);
        }
        ctx.globalAlpha = p.alpha * (0.6 + 0.4 * Math.sin(now * 0.002 + p.phase));
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.r * 1.5), Math.ceil(p.r * 1.5));
      }
      ctx.globalAlpha = 1;
      this.rafId = requestAnimationFrame(render);
    };

    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(render);
  }

  open() {
    if (!this.backdrop) return;
    clearTimeout(this.closeTimer);

    this.backdrop.hidden = false;
    this.backdrop.classList.remove('is-closing');
    void this.backdrop.offsetWidth;
    this.backdrop.classList.add('is-open');
    this.isOpen = true;
    this._initStageParticles();
    this.closeBtn?.focus({ preventScroll: true });
  }

  close() {
    if (!this.backdrop || !this.isOpen) return;
    this.isOpen = false;
    cancelAnimationFrame(this.rafId);
    this.rafId = null;

    this.backdrop.classList.remove('is-open');
    this.backdrop.classList.add('is-closing');

    this.closeTimer = setTimeout(() => {
      this.backdrop.hidden = true;
      this.backdrop.classList.remove('is-closing');
      this.triggerBtn?.focus({ preventScroll: true });
    }, this.reducedMotion.matches ? 120 : 220);
  }

  destroy() {
    clearTimeout(this.closeTimer);
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('blockopedia:about', this._onOpenEvent);
    this.closeBtn?.removeEventListener('click', this._onCloseClick);
    this.backdrop?.removeEventListener('click', this._onBackdropClick);
    this.card?.removeEventListener('pointermove', this._onCardMouseMove);
    this.card?.removeEventListener('pointerleave', this._onCardMouseLeave);
    document.removeEventListener('keydown', this._onKeyDown);
  }
}
