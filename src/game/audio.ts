import type { CursorForm } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  public playArm(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sine', 520, 740, now, 0.065, 0.08);
  }

  public playMorph(form: CursorForm): void {
    const ctx = this.ready();
    this.vibrate(12);
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitches: Record<CursorForm, [number, number]> = {
      default: [420, 340],
      text: [480, 780],
      pointer: [390, 620],
      'not-allowed': [310, 560],
      wait: [640, 410],
    };
    const [f1, f2] = pitches[form];
    this.tone(ctx, 'triangle', f1, f2, now, 0.11, 0.13);
    this.tone(ctx, 'sine', f2 * 1.25, f2 * 1.5, now + 0.03, 0.08, 0.06);
  }

  public playGrab(): void {
    const ctx = this.ready();
    this.vibrate(10);
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'square', 260, 440, now, 0.04, 0.055);
    this.tone(ctx, 'triangle', 600, 680, now + 0.015, 0.035, 0.06);
  }

  public playRelease(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'triangle', 420, 240, now, 0.055, 0.075);
  }

  public playDeflect(combo = 0): void {
    const ctx = this.ready();
    this.vibrate(18);
    if (!ctx) return;
    const now = ctx.currentTime;
    const boost = Math.min(combo, 5) * 65;
    this.tone(ctx, 'triangle', 660 + boost, 1180 + boost, now, 0.1, 0.14);
    this.tone(ctx, 'sine', 1320 + boost, 980 + boost, now + 0.04, 0.12, 0.08);
  }

  public playTurretHit(): void {
    const ctx = this.ready();
    this.vibrate(15);
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 240, 110, now, 0.12, 0.09);
  }

  public playTurretDestroy(): void {
    const ctx = this.ready();
    this.vibrate([18, 28, 22]);
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 280, 65, now, 0.24, 0.11);
    this.tone(ctx, 'triangle', 520, 180, now + 0.03, 0.18, 0.09);
    this.noiseBurst(ctx, now, 0.18, 0.08, 900);
  }

  public playUnlock(): void {
    const ctx = this.ready();
    this.vibrate(16);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(ctx, 'triangle', n, n, now + i * 0.045, 0.14, 0.095);
    });
  }

  public playCheckbox(checked: boolean): void {
    const ctx = this.ready();
    this.vibrate(10);
    if (!ctx) return;
    const now = ctx.currentTime;
    if (checked) {
      this.tone(ctx, 'sine', 540, 820, now, 0.09, 0.1);
    } else {
      this.tone(ctx, 'sine', 420, 290, now, 0.08, 0.07);
    }
  }

  public playToken(): void {
    const ctx = this.ready();
    this.vibrate(14);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [784, 987.77, 1318.51];
    notes.forEach((n, i) => {
      this.tone(ctx, 'sine', n, n * 1.02, now + i * 0.05, 0.16, 0.09);
    });
  }

  public playBump(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sine', 165, 110, now, 0.05, 0.045);
  }

  public playFail(): void {
    const ctx = this.ready();
    this.vibrate([26, 30, 32]);
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 210, 78, now, 0.24, 0.11);
    this.tone(ctx, 'square', 155, 62, now + 0.02, 0.22, 0.06);
    this.noiseBurst(ctx, now, 0.14, 0.07, 1400);
  }

  public playWin(): void {
    const ctx = this.ready();
    this.vibrate([15, 30, 20, 30, 30]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((n, i) => {
      this.tone(ctx, 'triangle', n, n, now + i * 0.065, 0.34, 0.1);
    });
  }

  public playShoot(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, 'square', 340, 170, now, 0.05, 0.028);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        startTime + duration
      );
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    peakGain: number,
    cutoffHz: number
  ): void {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration + 0.01);
  }
}

export const sound = new SoundEngine();
