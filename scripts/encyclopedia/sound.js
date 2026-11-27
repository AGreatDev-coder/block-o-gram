/**
 * SoundFX
 * Optional, OFF-by-default Web Audio API Minecraft-inspired UI sound effects.
 */
export class SoundFX {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this._ensureCtx();
      this.playClick();
    }
    return this.enabled;
  }

  _ensureCtx() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _tone(freq, duration, type = 'square', gainVal = 0.035) {
    if (!this.enabled) return;
    this._ensureCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playClick() {
    this._tone(520, 0.06, 'square', 0.03);
  }

  playSelect() {
    this._tone(660, 0.08, 'triangle', 0.04);
    setTimeout(() => this._tone(880, 0.09, 'triangle', 0.035), 45);
  }

  playHover() {
    this._tone(420, 0.03, 'sine', 0.015);
  }
}
