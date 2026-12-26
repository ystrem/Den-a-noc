import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class AudioSynth {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private ctx: AudioContext | null = null;
  private flameGain: GainNode | null = null;
  private flameOsc: OscillatorNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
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

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.28);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  startFlameLoop(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.flameGain) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(340, now);
    bandpass.Q.setValueAtTime(0.7, now);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, now);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.06, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.14, now + 0.1);

    noise.connect(bandpass);
    bandpass.connect(master);
    osc.connect(oscGain);
    oscGain.connect(master);
    master.connect(ctx.destination);

    noise.start(now);
    osc.start(now);

    this.noiseSource = noise;
    this.flameOsc = osc;
    this.flameGain = master;
  }

  stopFlameLoop(): void {
    if (!this.flameGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const gain = this.flameGain;
    const noise = this.noiseSource;
    const osc = this.flameOsc;
    this.flameGain = null;
    this.noiseSource = null;
    this.flameOsc = null;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      setTimeout(() => {
        try {
          noise?.stop();
          osc?.stop();
        } catch {
          /* already stopped */
        }
      }, 160);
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
