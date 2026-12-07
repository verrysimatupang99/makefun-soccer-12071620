export class Soundboard {
  constructor() {
    this.context = null;
    this.enabled = true;
    this.lastPlay = new Map();
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  play(name, intensity = 1) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.context || this.context.state !== 'running') return;
    const now = performance.now();
    if ((this.lastPlay.get(name) ?? 0) + 90 > now) return;
    this.lastPlay.set(name, now);
    if (name === 'goal') this.goal(intensity);
    else if (name === 'whistle') this.whistle();
    else if (name === 'card') this.card();
    else if (name === 'save') this.thump(170, 0.12, 0.11);
    else if (name === 'kick') this.thump(105, 0.07, 0.07 * intensity);
    else if (name === 'splash') this.splash(intensity);
  }

  envelope(gainValue, duration) {
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    gain.connect(ctx.destination);
    return gain;
  }

  thump(frequency, duration, gainValue) {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, frequency * 0.45), ctx.currentTime + duration);
    osc.connect(this.envelope(gainValue, duration));
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  whistle() {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2100, ctx.currentTime);
    osc.frequency.setValueAtTime(1850, ctx.currentTime + 0.12);
    osc.connect(this.envelope(0.045, 0.28));
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  }

  card() {
    this.thump(420, 0.08, 0.06);
    setTimeout(() => this.thump(310, 0.09, 0.05), 90);
  }

  splash(intensity) {
    const ctx = this.context;
    const bufferSize = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 850;
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(this.envelope(0.025 * intensity, 0.08));
    source.start();
  }

  goal(intensity) {
    this.thump(92, 0.24, 0.12 * intensity);
    const ctx = this.context;
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.8);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const swell = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * swell * 0.5;
    }
    const noise = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    noise.buffer = buffer;
    noise.connect(filter);
    filter.connect(this.envelope(0.09 * intensity, 0.85));
    noise.start();
  }
}
