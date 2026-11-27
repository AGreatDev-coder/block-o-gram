/**
 * MinecraftCursor
 * Reusable custom Minecraft cursor system:
 * - Default: Enchanted Diamond Sword with subtle cyan/blue sparkles
 * - Hover (interactive elements only): Diamond item with cyan glow & scale-up
 * - Click: Immediate Pickaxe + Diamond Ore block-breaking burst (~250ms, repeatable)
 * - Desktop fine-pointer only (automatically disabled on touch devices)
 */
export class MinecraftCursor {
  constructor(options = {}) {
    this.finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!this.finePointerQuery.matches) {
      this.enabled = false;
      return;
    }

    this.enabled = true;
    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.basePath = options.assetBasePath ?? 'assets/cursors';
    this.interactiveSelector =
      options.interactiveSelector ??
      'a, button, [role="button"], [role="tab"], input:not([type="hidden"]), select, textarea, summary, [data-cursor="interactive"]';

    this.assets = {
      sword: `${this.basePath}/diamond-sword.png`,
      diamond: `${this.basePath}/diamond-item.png`,
      pickaxe: `${this.basePath}/diamond-pickaxe.png`,
      ore: `${this.basePath}/diamond-ore.png`,
    };

    this.mouseX = -100;
    this.mouseY = -100;
    this.visible = false;
    this.isHovering = false;
    this.miningCount = 0;
    this.particles = [];
    this.rafId = null;
    this.lastSparkleTime = 0;
    this.isDestroyed = false;

    this._preloadAssets();
    this._mount();
    this._bindEvents();
    this._startLoop();
  }

  _preloadAssets() {
    Object.values(this.assets).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  _mount() {
    document.documentElement.classList.add('mc-cursor-active');

    this.layer = document.createElement('div');
    this.layer.className = 'mc-cursor-layer';
    this.layer.setAttribute('aria-hidden', 'true');

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'mc-cursor-canvas';
    this.ctx = this.canvas.getContext('2d');

    this.pointerEl = document.createElement('div');
    this.pointerEl.className = 'mc-cursor-pointer';

    const swordImg = document.createElement('img');
    swordImg.className = 'mc-cursor-sprite mc-cursor-sword';
    swordImg.src = this.assets.sword;
    swordImg.alt = '';
    swordImg.decoding = 'async';

    const diamondImg = document.createElement('img');
    diamondImg.className = 'mc-cursor-sprite mc-cursor-diamond';
    diamondImg.src = this.assets.diamond;
    diamondImg.alt = '';
    diamondImg.decoding = 'async';

    this.pointerEl.append(swordImg, diamondImg);
    this.layer.append(this.canvas, this.pointerEl);
    document.body.appendChild(this.layer);

    this._resizeCanvas();
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;

      if (!this.visible) {
        this.visible = true;
        this.pointerEl.classList.add('is-visible');
      }

      this._updateHoverState(e.target);

      // Spawn subtle enchanted sparkles along sword motion
      if (!this.isHovering && !this.reducedMotionQuery.matches) {
        const now = performance.now();
        if (now - this.lastSparkleTime > 58) {
          this.lastSparkleTime = now;
          this._spawnEnchantSparkle(this.mouseX + 6, this.mouseY + 6);
        }
      }
    };

    this._onPointerDown = (e) => {
      if (e.button !== 0) return;
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this._triggerMiningBurst(e.clientX, e.clientY);
    };

    this._onMouseLeave = () => {
      this.visible = false;
      this.pointerEl.classList.remove('is-visible');
    };

    this._onResize = () => this._resizeCanvas();

    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });
    document.addEventListener('mouseleave', this._onMouseLeave);
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  _updateHoverState(target) {
    const isInteractive = Boolean(target && target.closest && target.closest(this.interactiveSelector));
    if (isInteractive !== this.isHovering) {
      this.isHovering = isInteractive;
      this.pointerEl.classList.toggle('is-hover', isInteractive);
    }
  }

  _spawnEnchantSparkle(x, y) {
    const colors = ['#5cf2ff', '#4d8bff', '#b8fbff'];
    this.particles.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.25 - Math.random() * 0.45,
      size: 2 + Math.floor(Math.random() * 2),
      life: 1,
      decay: 0.028 + Math.random() * 0.02,
      color: colors[Math.floor(Math.random() * colors.length)],
      gravity: 0,
    });
  }

  _triggerMiningBurst(x, y) {
    this.miningCount++;
    this.pointerEl.classList.add('is-mining');

    const burst = document.createElement('div');
    burst.className = 'mc-mine-burst';
    burst.style.transform = `translate3d(${x - 34}px, ${y - 34}px, 0)`;

    const ore = document.createElement('img');
    ore.className = 'mc-mine-ore';
    ore.src = this.assets.ore;
    ore.alt = '';

    const flash = document.createElement('div');
    flash.className = 'mc-mine-flash';

    const pickaxe = document.createElement('img');
    pickaxe.className = 'mc-mine-pickaxe';
    pickaxe.src = this.assets.pickaxe;
    pickaxe.alt = '';

    burst.append(ore, flash, pickaxe);
    this.layer.appendChild(burst);

    // Spawn block-breaking pixel fragments (stone + diamond cyan)
    if (!this.reducedMotionQuery.matches) {
      const fragColors = ['#59f3ff', '#9bfbff', '#7b858d', '#4f575e', '#363c42'];
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.45;
        const speed = 1.4 + Math.random() * 2.4;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          size: 3 + Math.floor(Math.random() * 3),
          life: 1,
          decay: 0.048 + Math.random() * 0.025,
          color: fragColors[Math.floor(Math.random() * fragColors.length)],
          gravity: 0.16,
        });
      }
    }

    const cleanupDelay = this.reducedMotionQuery.matches ? 150 : 255;
    setTimeout(() => {
      burst.remove();
      this.miningCount = Math.max(0, this.miningCount - 1);
      if (this.miningCount === 0 && !this.isDestroyed) {
        this.pointerEl.classList.remove('is-mining');
      }
    }, cleanupDelay);
  }

  _resizeCanvas() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _startLoop() {
    const tick = (now) => {
      if (this.isDestroyed) return;

      if (this.visible) {
        this.pointerEl.style.transform = `translate3d(${this.mouseX}px, ${this.mouseY}px, 0)`;

        // Occasional idle enchanted sparkle on the sword
        if (!this.isHovering && !this.reducedMotionQuery.matches && now - this.lastSparkleTime > 280) {
          this.lastSparkleTime = now;
          this._spawnEnchantSparkle(this.mouseX + 8, this.mouseY + 8);
        }
      }

      this._drawParticles();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _drawParticles() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= p.decay;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = Math.max(0, p.life * 0.88);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    ctx.globalAlpha = 1;
  }

  destroy() {
    if (!this.enabled || this.isDestroyed) return;
    this.isDestroyed = true;
    cancelAnimationFrame(this.rafId);

    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    document.removeEventListener('mouseleave', this._onMouseLeave);
    window.removeEventListener('resize', this._onResize);

    document.documentElement.classList.remove('mc-cursor-active');
    this.layer?.remove();
  }
}
