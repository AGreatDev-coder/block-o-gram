/**
 * MinecraftLoader
 * Preloads critical BLOCKOGRAM landing page assets with real task-based progress,
 * individual asset timeouts, and a smooth Minecraft-style fade transition.
 */
const CRITICAL_IMAGES = [
  'assets/images/blockopedia-forest-bg.png',
  'assets/slides/01-bamboo-sanctuary.webp',
  'assets/images/minecraft-logo.png',
  'assets/images/ronak-avatar.png',
  'assets/images/creeper-heart.png',
  'assets/blocks/grass-block.png',
  'assets/blocks/crafting-table.png',
  'assets/blocks/enchanting-table.png',
];

export class MinecraftLoader {
  constructor() {
    this.root = document.getElementById('mc-loader');
    this.percentEl = document.getElementById('mc-loader-percent');
    if (!this.root || !this.percentEl) {
      document.body.classList.remove('is-loading');
      return;
    }

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.targetPct = 0;
    this.displayPct = 0;
    this.rafId = null;
    this.isFinished = false;
    this.isDestroyed = false;

    this._start();
  }

  _preloadImage(src, timeoutMs = 4500) {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };

      const timer = setTimeout(done, timeoutMs);
      const img = new Image();
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(done).catch(done);
        } else {
          done();
        }
      };
      img.onerror = done;
      img.src = src;
    });
  }

  _preloadFetch(url, timeoutMs = 4500) {
    return new Promise((resolve) => {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
        resolve();
      }, timeoutMs);

      fetch(url, { cache: 'force-cache', signal: controller.signal })
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null)
        .finally(() => {
          clearTimeout(timer);
          resolve();
        });
    });
  }

  _preloadFonts(timeoutMs = 2500) {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    return Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }

  _start() {
    const tasks = [
      this._preloadFonts(),
      ...CRITICAL_IMAGES.map((src) => this._preloadImage(src)),
      this._preloadFetch('assets/models/minecraft_allay.glb'),
    ];

    const total = tasks.length;
    let completed = 0;

    tasks.forEach((p) => {
      p.then(() => {
        completed++;
        this.targetPct = Math.round((completed / total) * 100);
      });
    });

    const tick = () => {
      if (this.isDestroyed) return;

      if (this.displayPct < this.targetPct) {
        const step = Math.max(1, Math.ceil((this.targetPct - this.displayPct) * 0.22));
        this.displayPct = Math.min(this.targetPct, this.displayPct + step);
        this.percentEl.textContent = `${this.displayPct}%`;
      }

      if (this.displayPct >= 100 && completed >= total && !this.isFinished) {
        this.isFinished = true;
        this._complete();
        return;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  _complete() {
    const holdMs = this.reducedMotion ? 80 : 240;
    const fadeMs = this.reducedMotion ? 220 : 520;

    setTimeout(() => {
      if (this.isDestroyed) return;
      this.root.classList.add('is-done');
      document.body.classList.remove('is-loading');

      setTimeout(() => {
        this.root?.remove();
      }, fadeMs);
    }, holdMs);
  }

  destroy() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.rafId);
  }
}
