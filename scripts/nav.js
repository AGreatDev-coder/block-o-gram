/**
 * Header Navigation Configuration & Handlers
 * Update `aboutMeUrl` and `guideUrl` below when destinations are ready.
 */
export const NAV_CONFIG = {
  aboutMeUrl: '',
  guideUrl: 'https://minecraft-rho-pied-13.vercel.app/',
};

export function initHeaderNavigation(config = NAV_CONFIG) {
  const aboutBtn = document.getElementById('nav-about-btn');

  const handleAboutClick = (e) => {
    const target = (config.aboutMeUrl || '').trim();
    if (!target) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('blockopedia:about'));
      return;
    }
    e.preventDefault();
    window.location.href = target;
  };

  aboutBtn?.addEventListener('click', handleAboutClick);

  return () => {
    aboutBtn?.removeEventListener('click', handleAboutClick);
  };
}
