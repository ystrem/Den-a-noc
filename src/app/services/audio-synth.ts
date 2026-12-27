import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class AudioSynth {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private ctx: AudioContext | null = null;
  private flameGain: GainNode | null = null;
  private flameOsc: OscillatorNode | null = null;
  private flameOscSub: OscillatorNode | null = null;
  private flameLfo: OscillatorNode | null = null;
  private flameFilter: BiquadFilterNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private sizzleCooldownUntil = 0;
  private muted = false;

  setMuted(value: boolean): void {
    this.muted = value;
    if (value) {
      this.stopFlameLoop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isBrowser || this.muted) return null;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        /* ignore autoplay restriction until gesture */
      });
    }
    return this.ctx;
  }

  playFlameBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy plasma core sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + 0.34);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);

    // Filtered noise discharge whoosh
    const nLen = Math.floor(ctx.sampleRate * 0.32);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      nData[i] = (Math.random() * 2 - 1) * (1 - i / nLen);
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(950, now);
    nFilter.frequency.exponentialRampToValueAtTime(260, now + 0.3);
    nFilter.Q.setValueAtTime(1.1, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);
    nSrc.start(now);
    nSrc.stop(now + 0.34);
  }

  playPlasmaIgnite(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.24);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(1.4, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playPlasmaOverheat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Steam vent hiss + falling plasma whine
    const nLen = Math.floor(ctx.sampleRate * 0.45);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      nData[i] = (Math.random() * 2 - 1) * (1 - i / nLen);
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, now);
    hp.frequency.exponentialRampToValueAtTime(600, now + 0.42);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.12, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    nSrc.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    nSrc.start(now);
    nSrc.stop(now + 0.45);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.36);
    oGain.gain.setValueAtTime(0.08, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playPlasmaSizzle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now < this.sizzleCooldownUntil) return;
    this.sizzleCooldownUntil = now + 0.14;

    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800 + Math.random() * 1400, now);
    bp.Q.setValueAtTime(2.2, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  }

  startFlameLoop(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.flameGain) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 1.4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      // Slightly smoothed turbulent noise for a fuller roaring flame
      const white = Math.random() * 2 - 1;
      last = (last + 0.25 * white) / 1.25;
      data[i] = last * 2.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(360, now);
    bandpass.Q.setValueAtTime(0.85, now);

    // Subtle breathing LFO modulating filter frequency
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(7.5, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    // Plasma hum & deep sub-rumble
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.055, now);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(42, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.09, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.16, now + 0.08);

    noise.connect(bandpass);
    bandpass.connect(master);
    osc.connect(oscGain);
    oscGain.connect(master);
    oscSub.connect(subGain);
    subGain.connect(master);
    master.connect(ctx.destination);

    noise.start(now);
    osc.start(now);
    oscSub.start(now);
    lfo.start(now);

    this.noiseSource = noise;
    this.flameOsc = osc;
    this.flameOscSub = oscSub;
    this.flameLfo = lfo;
    this.flameFilter = bandpass;
    this.flameGain = master;
  }

  updateFlameLoopIntensity(heat01: number): void {
    if (!this.ctx || !this.flameGain) return;
    const clamped = Math.max(0, Math.min(1, heat01));
    const now = this.ctx.currentTime;
    try {
      this.flameFilter?.frequency.setTargetAtTime(340 + clamped * 520, now, 0.08);
      this.flameOsc?.frequency.setTargetAtTime(76 + clamped * 54, now, 0.08);
      this.flameOscSub?.frequency.setTargetAtTime(40 + clamped * 16, now, 0.08);
      this.flameGain.gain.setTargetAtTime(0.14 + clamped * 0.08, now, 0.08);
    } catch {
      /* ignore scheduling edge cases */
    }
  }

  stopFlameLoop(): void {
    if (!this.flameGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const gain = this.flameGain;
    const noise = this.noiseSource;
    const osc = this.flameOsc;
    const oscSub = this.flameOscSub;
    const lfo = this.flameLfo;
    this.flameGain = null;
    this.noiseSource = null;
    this.flameOsc = null;
    this.flameOscSub = null;
    this.flameLfo = null;
    this.flameFilter = null;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      setTimeout(() => {
        try {
          noise?.stop();
          osc?.stop();
          oscSub?.stop();
          lfo?.stop();
        } catch {
          /* already stopped */
        }
      }, 180);
    } catch {
      /* ignore */
    }
  }

  playClawHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playRoar(female = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    const base = female ? 132 : 84;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.85);

    osc2.type = 'square';
    osc2.frequency.setValueAtTime(base * 0.75, now);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.4, now + 0.85);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(female ? 900 : 540, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.85);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.92);
    osc2.stop(now + 0.92);
  }

  playTelepathyPing(tone: 'low' | 'mid' | 'high' | 'resonant' = 'mid'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqMap = { low: 220, mid: 392, high: 587, resonant: 293.66 };
    const f = freqMap[tone];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playWingFlap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.2);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}
