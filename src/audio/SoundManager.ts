import { platformAdapter } from '../platform/crazygames/CrazyGamesAdapter.ts';

/**
 * Procedural Web Audio API sound engine.
 * Produces cohesive sci-fi magnetic SFX & subtle ambient bed with zero external audio assets.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private attractOsc: OscillatorNode | null = null;
  private attractGain: GainNode | null = null;
  private ambienceTimer: number | null = null;
  private ambienceStep = 0;

  private userMuted = false;
  private platformMuted = false;
  private volume = 0.75;
  private pageHidden = false;
  private isAttractHumPlaying = false;

  constructor() {
    this.platformMuted = platformAdapter.isPlatformMuted();
    platformAdapter.onPlatformMuteChange((muted) => {
      this.platformMuted = muted;
      this.syncMasterGain();
    });
  }

  setUserMuted(muted: boolean): void {
    this.userMuted = muted;
    this.syncMasterGain();
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.syncMasterGain();
  }

  isEffectivelyMuted(): boolean {
    return this.userMuted || this.platformMuted || this.pageHidden;
  }

  setPageHidden(hidden: boolean): void {
    this.pageHidden = hidden;
    if (hidden) {
      this.setAttractLoop(false);
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx && this.ctx.state === 'suspended' && !this.isEffectivelyMuted()) {
      void this.ctx.resume().catch(() => {});
    }
    this.syncMasterGain();
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.syncMasterGain();
    }

    if (this.ctx.state === 'suspended' && !this.pageHidden) {
      void this.ctx.resume().catch(() => {});
    }
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.isEffectivelyMuted() ? 0 : this.volume * 0.55;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    if (this.isEffectivelyMuted()) {
      this.setAttractLoop(false);
    }
  }

  private ensureReady(): boolean {
    if (this.isEffectivelyMuted()) return false;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.masterGain) return false;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setAttractLoop(active: boolean): void {
    if (!active || !this.ensureReady()) {
      if (this.attractGain && this.ctx && this.isAttractHumPlaying) {
        this.attractGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      this.isAttractHumPlaying = false;
      return;
    }

    if (!this.ctx || !this.masterGain) return;
    if (!this.attractOsc) {
      this.attractOsc = this.ctx.createOscillator();
      this.attractGain = this.ctx.createGain();
      this.attractOsc.type = 'triangle';
      this.attractOsc.frequency.value = 108;
      this.attractGain.gain.value = 0;
      this.attractOsc.connect(this.attractGain);
      this.attractGain.connect(this.masterGain);
      this.attractOsc.start();
    }

    if (!this.isAttractHumPlaying && this.attractGain) {
      this.attractGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.06);
      this.isAttractHumPlaying = true;
    }
  }

  startAmbience(): void {
    if (typeof window === 'undefined' || this.ambienceTimer !== null) return;
    const notes = [110, 130.81, 146.83, 164.81, 130.81, 196.0, 164.81, 146.83];
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[this.ambienceStep % notes.length], now);
      this.ambienceStep++;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.038, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.58);
    }, 620);
  }

  stopAmbience(): void {
    if (this.ambienceTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    this.setAttractLoop(false);
  }

  playUiClick(): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCollect(combo: number): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 320 + Math.min(combo, 14) * 34;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.09);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playRepel(launchedCount: number): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(launchedCount > 0 ? 270 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.18);

    gain.gain.setValueAtTime(launchedCount > 0 ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playScore(salvoCount: number, isHotGate: boolean): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const root = isHotGate ? 587.33 : 493.88; // D5 or B4
    const ratios = salvoCount >= 3 ? [1, 1.25, 1.5] : [1, 1.5];

    ratios.forEach((r, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(root * r, now + idx * 0.025);
      gain.gain.setValueAtTime(0.12, now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + idx * 0.025 + 0.24);
    });
  }

  playHazardHit(): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(55, now + 0.24);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playEmpWarn(): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playArenaEvent(): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [330, 440, 660];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.11, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.22);
    });
  }

  playRoundEnd(): void {
    if (!this.ensureReady() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.075);
      gain.gain.setValueAtTime(0.14, now + idx * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.36);
    });
  }
}

export const soundManager = new SoundManager();
