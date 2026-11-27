/**
 * CinematicSlideshow
 * Reusable, dependency-free background slideshow controller with:
 * - Layered GPU-composited crossfades (no black frames or flashes)
 * - Intelligent preloading + image.decode() before transitioning
 * - Pause/resume preserving remaining slide time
 * - Keyboard, touch swipe, visibility, and reduced-motion support
 */
export class CinematicSlideshow {
  constructor(rootEl, options = {}) {
    if (!rootEl) {
      throw new Error('CinematicSlideshow requires a root element.');
    }

    this.root = rootEl;
    this.slides = Array.from(rootEl.querySelectorAll('.slideshow-slide'));
    this.dots = Array.from(rootEl.querySelectorAll('.slideshow-dot'));
    this.prevBtn = rootEl.querySelector('[data-slideshow-prev]');
    this.nextBtn = rootEl.querySelector('[data-slideshow-next]');
    this.pauseBtn = rootEl.querySelector('[data-slideshow-pause]');

    this.holdMs = options.holdMs ?? 6000;
    this.transitionMs = options.transitionMs ?? 2000;
    this.pauseOnHover = options.pauseOnHover ?? false;
    this.onSlideChange = typeof options.onSlideChange === 'function' ? options.onSlideChange : null;

    this.currentIndex = 0;
    this.isPaused = false;
    this.isTransitioning = false;
    this.remainingMs = this.holdMs;
    this.lastTickStart = 0;
    this.advanceTimer = null;
    this.transitionTimer = null;
    this.progressRaf = null;
    this.touchStartX = null;
    this.touchStartY = null;
    this.preloaded = new Set();
    this.isDestroyed = false;

    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.root.style.setProperty('--slide-transition-ms', `${this.transitionMs}ms`);

    this._bindHandlers();
    this._init();
  }

  _bindHandlers() {
    this._onPrev = () => this.prev();
    this._onNext = () => this.next();
    this._onTogglePause = () => this.togglePause();
    this._onMouseEnter = () => this.pause(false);
    this._onMouseLeave = () => this.resume(false);
    this._onVisibilityChange = () => {
      if (document.hidden) {
        this.pause(false);
      } else if (!this.userPaused) {
        this.resume(false);
      }
    };
    this._onKeyDown = (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.next();
      }
    };
    this._onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    };
    this._onTouchEnd = (e) => {
      if (this.touchStartX === null || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - this.touchStartX;
      const dy = e.changedTouches[0].clientY - this.touchStartY;
      this.touchStartX = null;
      this.touchStartY = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) this.next();
        else this.prev();
      }
    };
  }

  _init() {
    if (this.slides.length === 0) return;

    this.userPaused = false;
    this.slides[0].classList.add('is-active');
    this._updateDots(0);
    this._notifySlideChange(0);

    // Preload slide 0 immediately and slide 1 right after mount
    this._preloadSlide(0);
    if (this.slides.length > 1) {
      this._preloadSlide(1);
    }

    // Event listeners
    this.prevBtn?.addEventListener('click', this._onPrev);
    this.nextBtn?.addEventListener('click', this._onNext);
    this.pauseBtn?.addEventListener('click', this._onTogglePause);

    this.dots.forEach((dot, idx) => {
      dot.addEventListener('click', () => this.goTo(idx));
    });

    if (this.pauseOnHover) {
      this.root.addEventListener('mouseenter', this._onMouseEnter);
      this.root.addEventListener('mouseleave', this._onMouseLeave);
    }
    this.root.addEventListener('touchstart', this._onTouchStart, { passive: true });
    this.root.addEventListener('touchend', this._onTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    document.addEventListener('keydown', this._onKeyDown);

    this._scheduleNext(this.holdMs);
  }

  _preloadSlide(index) {
    const idx = (index + this.slides.length) % this.slides.length;
    if (this.preloaded.has(idx)) return Promise.resolve();

    const slide = this.slides[idx];
    const img = slide?.querySelector('img');
    const sources = slide?.querySelectorAll('source[data-srcset]');

    if (!img) return Promise.resolve();

    sources?.forEach((source) => {
      if (source.dataset.srcset) {
        source.srcset = source.dataset.srcset;
        source.removeAttribute('data-srcset');
      }
    });

    if (img.dataset.src) {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    }

    img.loading = 'eager';

    return new Promise((resolve) => {
      const done = () => {
        this.preloaded.add(idx);
        resolve();
      };
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          img.decode().then(done).catch(done);
        } else {
          done();
        }
      } else {
        img.addEventListener('load', () => {
          if (typeof img.decode === 'function') {
            img.decode().then(done).catch(done);
          } else {
            done();
          }
        }, { once: true });
        img.addEventListener('error', done, { once: true });
      }
    });
  }

  async goTo(targetIndex) {
    if (this.isDestroyed || this.slides.length <= 1) return;

    const nextIdx = (targetIndex + this.slides.length) % this.slides.length;
    if (nextIdx === this.currentIndex) return;

    clearTimeout(this.advanceTimer);
    clearTimeout(this.transitionTimer);
    cancelAnimationFrame(this.progressRaf);

    // Ensure target image is decoded before crossfade starts
    await this._preloadSlide(nextIdx);
    if (this.isDestroyed) return;

    const prevIdx = this.currentIndex;
    const prevSlide = this.slides[prevIdx];
    const nextSlide = this.slides[nextIdx];

    // Clean any lingering exiting state
    this.slides.forEach((s, i) => {
      if (i !== prevIdx && i !== nextIdx) {
        s.classList.remove('is-active', 'is-exiting');
      }
    });

    // Restart Ken Burns animation cleanly on incoming slide
    const nextImg = nextSlide.querySelector('.slideshow-img');
    if (nextImg) {
      nextImg.style.animation = 'none';
      // Force reflow for fresh Ken Burns start
      void nextImg.offsetWidth;
      nextImg.style.animation = '';
    }

    prevSlide.classList.remove('is-active');
    prevSlide.classList.add('is-exiting');
    nextSlide.classList.remove('is-exiting');
    nextSlide.classList.add('is-active');

    this.currentIndex = nextIdx;
    this.isTransitioning = true;
    this.remainingMs = this.holdMs;

    this._updateDots(nextIdx);
    this._notifySlideChange(nextIdx);

    // Intelligently preload the upcoming slide(s)
    this._preloadSlide(nextIdx + 1);

    const fadeMs = this.reducedMotionQuery.matches ? 600 : this.transitionMs;
    this.transitionTimer = setTimeout(() => {
      prevSlide.classList.remove('is-exiting');
      this.isTransitioning = false;
    }, fadeMs);

    if (!this.isPaused && !this.userPaused) {
      this._scheduleNext(this.holdMs);
    } else {
      this._setDotProgress(nextIdx, 0);
    }
  }

  next() {
    this.goTo(this.currentIndex + 1);
  }

  prev() {
    this.goTo(this.currentIndex - 1);
  }

  pause(byUser = true) {
    if (byUser) this.userPaused = true;
    if (this.isPaused) return;
    this.isPaused = true;

    const elapsed = performance.now() - this.lastTickStart;
    this.remainingMs = Math.max(400, this.remainingMs - elapsed);

    clearTimeout(this.advanceTimer);
    cancelAnimationFrame(this.progressRaf);
    this._updatePauseButton();
  }

  resume(byUser = true) {
    if (byUser) this.userPaused = false;
    if (this.userPaused || !this.isPaused || document.hidden) return;
    this.isPaused = false;

    this._updatePauseButton();
    this._scheduleNext(this.remainingMs);
  }

  togglePause() {
    if (this.userPaused || this.isPaused) {
      this.resume(true);
    } else {
      this.pause(true);
    }
  }

  _scheduleNext(delayMs) {
    clearTimeout(this.advanceTimer);
    cancelAnimationFrame(this.progressRaf);

    this.remainingMs = delayMs;
    this.lastTickStart = performance.now();

    if (this.isPaused || this.userPaused) return;

    const tickProgress = () => {
      if (this.isPaused || this.userPaused || this.isDestroyed) return;
      const elapsed = performance.now() - this.lastTickStart;
      const totalElapsed = (this.holdMs - delayMs) + elapsed;
      const progress = Math.min(1, Math.max(0, totalElapsed / this.holdMs));
      this._setDotProgress(this.currentIndex, progress);
      if (progress < 1) {
        this.progressRaf = requestAnimationFrame(tickProgress);
      }
    };
    this.progressRaf = requestAnimationFrame(tickProgress);

    this.advanceTimer = setTimeout(() => {
      this.next();
    }, delayMs);
  }

  _updateDots(activeIdx) {
    this.dots.forEach((dot, i) => {
      const active = i === activeIdx;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', active ? 'true' : 'false');
      if (!active) {
        this._setDotProgress(i, 0);
      }
    });
  }

  _setDotProgress(index, ratio) {
    const fill = this.dots[index]?.querySelector('.slideshow-dot-fill');
    if (fill) {
      fill.style.transform = `translateY(-50%) scaleX(${ratio})`;
    }
  }

  _updatePauseButton() {
    if (!this.pauseBtn) return;
    const paused = this.isPaused || this.userPaused;
    this.pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    this.pauseBtn.setAttribute('aria-label', paused ? 'Resume slideshow' : 'Pause slideshow');
    const iconPause = this.pauseBtn.querySelector('[data-icon-pause]');
    const iconPlay = this.pauseBtn.querySelector('[data-icon-play]');
    if (iconPause && iconPlay) {
      iconPause.hidden = paused;
      iconPlay.hidden = !paused;
    }
  }

  _notifySlideChange(index) {
    if (!this.onSlideChange) return;
    const slide = this.slides[index];
    this.onSlideChange({
      index,
      biome: slide?.dataset.biome ?? '',
      realm: slide?.dataset.realm ?? '',
      accent: slide?.dataset.accent ?? '#9ff7b5',
      particleType: slide?.dataset.particles ?? 'spores',
    });
  }

  destroy() {
    this.isDestroyed = true;
    clearTimeout(this.advanceTimer);
    clearTimeout(this.transitionTimer);
    cancelAnimationFrame(this.progressRaf);

    this.prevBtn?.removeEventListener('click', this._onPrev);
    this.nextBtn?.removeEventListener('click', this._onNext);
    this.pauseBtn?.removeEventListener('click', this._onTogglePause);
    this.root.removeEventListener('mouseenter', this._onMouseEnter);
    this.root.removeEventListener('mouseleave', this._onMouseLeave);
    this.root.removeEventListener('touchstart', this._onTouchStart);
    this.root.removeEventListener('touchend', this._onTouchEnd);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    document.removeEventListener('keydown', this._onKeyDown);
  }
}
