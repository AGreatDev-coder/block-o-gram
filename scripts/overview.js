/**
 * ProjectOverview
 * Handles:
 * - Smooth cinematic scroll from bottom-center hero CTA ("What I built in this website")
 * - One-time scroll-triggered reveal animations via IntersectionObserver
 * - Subtle desktop-only scroll parallax on the three block visuals
 */
export class ProjectOverview {
  constructor() {
    this.ctaBtn = document.getElementById('hero-scroll-cta');
    this.targetSection = document.getElementById('project-overview');
    this.revealEls = Array.from(document.querySelectorAll('.reveal-on-scroll'));
    this.parallaxEls = Array.from(document.querySelectorAll('[data-parallax-speed]'));
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.desktopQuery = window.matchMedia('(min-width: 901px)');

    this.observer = null;
    this.scrollRaf = null;

    this._onCtaClick = (e) => {
      e.preventDefault();
      if (!this.targetSection) return;
      this.targetSection.scrollIntoView({
        behavior: this.reducedMotion.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    };

    this._onScroll = () => {
      if (this.reducedMotion.matches || !this.desktopQuery.matches || this.scrollRaf) return;
      this.scrollRaf = requestAnimationFrame(() => {
        this.scrollRaf = null;
        this._updateParallax();
      });
    };

    this.ctaBtn?.addEventListener('click', this._onCtaClick);
    this._initObserver();
    window.addEventListener('scroll', this._onScroll, { passive: true });
  }

  _initObserver() {
    if (!('IntersectionObserver' in window) || this.reducedMotion.matches) {
      this.revealEls.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            this.observer?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    this.revealEls.forEach((el) => this.observer.observe(el));
  }

  _updateParallax() {
    const vh = window.innerHeight || 900;
    for (const el of this.parallaxEls) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > vh + 100) continue;
      const speed = parseFloat(el.dataset.parallaxSpeed || '0.06');
      const offsetFromCenter = (rect.top + rect.height * 0.5) - vh * 0.5;
      const shift = Math.max(-28, Math.min(28, offsetFromCenter * speed));
      el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    }
  }

  destroy() {
    this.ctaBtn?.removeEventListener('click', this._onCtaClick);
    this.observer?.disconnect();
    window.removeEventListener('scroll', this._onScroll);
    cancelAnimationFrame(this.scrollRaf);
  }
}
