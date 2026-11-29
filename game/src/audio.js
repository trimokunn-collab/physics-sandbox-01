// audio.js — tiny generated sounds, no audio files.
// A lazy WebAudio context (created on the first user gesture, so the page
// never begs for autoplay) and a handful of short synth blips: a wooden
// thunk, a joint snap, a bomb pop and a little star fanfare.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThunk = 0;
  }

  /** Create the context on a user gesture; safe to call any time. */
  ensure() {
    if (!this.ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short oscillator blip with a falling pitch and a gain envelope. */
  blip(freqStart, freqEnd, duration, type, gain) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** A filtered noise burst, for dust and debris. */
  noise(duration, gain, cutoff) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.ctx.destination);
    src.start(now);
  }

  /** A wooden thunk on a hard hit; throttled so a collapse stays musical. */
  thunk(strength) {
    const now = performance.now();
    if (now - this.lastThunk < 70) return;
    this.lastThunk = now;
    const g = Math.min(0.5, 0.08 + strength * 0.015);
    this.blip(180, 70, 0.12, 'triangle', g);
    this.noise(0.08, g * 0.5, 900);
  }

  /** A joint snapping: a dry crack. */
  snap() {
    this.blip(900, 300, 0.07, 'square', 0.12);
    this.noise(0.06, 0.2, 2400);
  }

  /** The bomb: a low boom with a noise tail. */
  boom() {
    this.blip(120, 30, 0.5, 'sine', 0.6);
    this.noise(0.4, 0.4, 500);
  }

  /** A click for the toolbar. */
  click() {
    this.blip(700, 500, 0.05, 'square', 0.08);
  }

  /** A little ascending fanfare when the star comes down. */
  fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      setTimeout(() => this.blip(freq, freq, 0.18, 'triangle', 0.22), i * 110);
    });
  }
}
