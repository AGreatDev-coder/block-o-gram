import { MinecraftLoader } from './loader.js';
import { CinematicSlideshow } from './slideshow.js';
import { AmbientParticles } from './particles.js';
import { MinecraftCursor } from './cursor.js';
import { AllayCompanion } from './allay-companion.js';
import { initHeaderNavigation } from './nav.js';
import { AboutModal } from './about-modal.js';
import { OreBurst } from './ore-burst.js';
import { ProjectOverview } from './overview.js';
import { PortalTransition } from './portal-transition.js';

document.addEventListener('DOMContentLoaded', () => {
  const loader = new MinecraftLoader();
  const worldBgEl = document.getElementById('world-bg');
  const slideshowEl = document.getElementById('hero-slideshow');
  const particleCanvas = document.getElementById('slideshow-particles');
  const enterBtn = document.getElementById('enter-encyclopedia-btn');
  const allayEl = document.getElementById('allay-companion');
  const aboutBtn = document.getElementById('nav-about-btn');

  const particles = new AmbientParticles(particleCanvas);
  const cursor = new MinecraftCursor();
  const allay = new AllayCompanion(allayEl);
  const cleanupNav = initHeaderNavigation();
  const aboutModal = new AboutModal();
  const oreBurst = new OreBurst();
  const projectOverview = new ProjectOverview();
  const portalTransition = new PortalTransition();

  const handleAboutBurst = (e) => {
    oreBurst.trigger(aboutBtn, e);
  };
  aboutBtn?.addEventListener('click', handleAboutBurst);

  const slideshow = new CinematicSlideshow(worldBgEl, {
    holdMs: 6000,
    transitionMs: 2000,
    pauseOnHover: false,
    onSlideChange: ({ particleType }) => {
      particles.setTheme(particleType);
    },
  });

  let isNavigating = false;
  let navTimer = null;

  const handleEnterClick = (e) => {
    if (!enterBtn) return;
    e.preventDefault();
    if (isNavigating) return;
    isNavigating = true;

    const targetHref = enterBtn.getAttribute('href') || 'encyclopedia.html';
    slideshow.pause(true);
    enterBtn.classList.add('is-activating');
    oreBurst.trigger(enterBtn, e);
    worldBgEl?.classList.add('is-entering');
    slideshowEl?.classList.add('is-entering');

    portalTransition.play(() => {
      window.location.href = targetHref;
    });
  };

  enterBtn?.addEventListener('click', handleEnterClick);

  window.addEventListener('beforeunload', () => {
    clearTimeout(navTimer);
    enterBtn?.removeEventListener('click', handleEnterClick);
    aboutBtn?.removeEventListener('click', handleAboutBurst);
    cleanupNav();
    aboutModal.destroy();
    oreBurst.destroy();
    projectOverview.destroy();
    portalTransition.destroy();
    loader.destroy();
    slideshow.destroy();
    particles.destroy();
    cursor.destroy();
    allay.destroy();
  }, { once: true });
});
