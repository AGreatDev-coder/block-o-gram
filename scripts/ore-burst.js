/**
 * OreBurst
 * Spawns a crisp Minecraft item-drop radial burst of ore & mineral sprites
 * around the clicked element using GPU-composited Web Animations API.
 */
const ORE_SPRITES = [
  'assets/ores/diamond.png',
  'assets/ores/emerald.png',
  'assets/ores/gold-ingot.png',
  'assets/ores/iron-ingot.png',
  'assets/ores/copper-ingot.png',
  'assets/ores/redstone.png',
  'assets/ores/lapis-lazuli.png',
  'assets/ores/coal.png',
  'assets/ores/quartz.png',
];

export class OreBurst {
  constructor() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.layer = document.createElement('div');
    this.layer.className = 'ore-burst-layer';
    this.layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.layer);

    this._preload();
  }

  _preload() {
    ORE_SPRITES.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  trigger(originEl, pointerEvent) {
    if (this.reducedMotion.matches || !this.layer) return;

    let originX = window.innerWidth * 0.85;
    let originY = 36;

    if (pointerEvent && pointerEvent.clientX > 0 && pointerEvent.clientY > 0) {
      originX = pointerEvent.clientX;
      originY = pointerEvent.clientY;
    } else if (originEl) {
      const rect = originEl.getBoundingClientRect();
      originX = rect.left + rect.width * 0.5;
      originY = rect.top + rect.height * 0.5;
    }

    // Pick 10 shuffled sprites for a crisp, uncluttered radial drop
    const pool = [...ORE_SPRITES, ORE_SPRITES[Math.floor(Math.random() * ORE_SPRITES.length)]];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const count = pool.length;
    for (let i = 0; i < count; i++) {
      const spriteSrc = pool[i];
      const img = document.createElement('img');
      img.className = 'ore-burst-item';
      img.src = spriteSrc;
      img.alt = '';
      img.decoding = 'async';

      const size = 22 + Math.floor(Math.random() * 12); // 22px - 33px
      img.style.width = `${size}px`;
      img.style.height = `${size}px`;

      const baseAngle = (i / count) * Math.PI * 2;
      const angle = baseAngle + (Math.random() - 0.5) * 0.45;
      const dist = 62 + Math.random() * 88;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;

      // Slight upward arc mid-flight, then gravity pull downward
      const arcX = dx * 0.58;
      const arcY = dy * 0.52 - (18 + Math.random() * 20);
      const endX = dx;
      const endY = dy + (24 + Math.random() * 26);

      const rotMid = (Math.random() - 0.5) * 36;
      const rotEnd = rotMid + (Math.random() - 0.5) * 32;
      const duration = 520 + Math.random() * 150; // 520 - 670ms

      const half = size * 0.5;
      this.layer.appendChild(img);

      const anim = img.animate(
        [
          {
            transform: `translate3d(${originX - half}px, ${originY - half}px, 0) scale(0.45) rotate(0deg)`,
            opacity: 0.95,
          },
          {
            transform: `translate3d(${originX + arcX - half}px, ${originY + arcY - half}px, 0) scale(1.06) rotate(${rotMid}deg)`,
            opacity: 1,
            offset: 0.48,
          },
          {
            transform: `translate3d(${originX + endX - half}px, ${originY + endY - half}px, 0) scale(0.75) rotate(${rotEnd}deg)`,
            opacity: 0,
          },
        ],
        {
          duration,
          easing: 'cubic-bezier(0.18, 0.72, 0.3, 1)',
          fill: 'forwards',
        }
      );

      anim.onfinish = () => img.remove();
      anim.oncancel = () => img.remove();
    }
  }

  destroy() {
    this.layer?.remove();
  }
}
