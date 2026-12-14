// Quiet Cast sound: every noise is synthesized with WebAudio — no audio files.
// Gentle water and birdsong underneath, small honest sounds for the fishing.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientOn = false;
  }

  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.12, low = 400, high = 2400, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(high, t0);
    filter.frequency.exponentialRampToValueAtTime(low, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    // Lapping water: looped filtered noise breathing slowly.
    const len = this.ctx.sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start(); lfo.start();
    // A bird now and then, while the day lasts.
    const chirp = () => {
      if (!this.ctx) return;
      const base = 2200 + Math.random() * 1400;
      const notes = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        this.tone(base + Math.random() * 500, 0.14, { gain: 0.028, slide: -700, delay: i * 0.17 });
      }
      this.birdTimer = setTimeout(chirp, 5000 + Math.random() * 11000);
    };
    this.birdTimer = setTimeout(chirp, 2600);
  }

  castWhoosh() { this.noise(0.42, { gain: 0.1, low: 300, high: 3200 }); }
  splash(big = false) { this.noise(big ? 0.5 : 0.3, { gain: big ? 0.2 : 0.12, low: 240, high: 1800 }); }
  plip() { this.tone(620, 0.16, { gain: 0.07, slide: -380 }); }
  nibble() { this.tone(880, 0.09, { gain: 0.06, slide: -240 }); }
  bite() { this.tone(1318, 0.22, { type: 'triangle', gain: 0.16 }); this.tone(1760, 0.3, { type: 'triangle', gain: 0.13, delay: 0.09 }); }
  hook() { this.noise(0.16, { gain: 0.14, low: 500, high: 2600 }); this.splash(true); }
  reelClick() { this.tone(1900 + Math.random() * 500, 0.03, { type: 'square', gain: 0.018 }); }
  strain() { this.tone(140, 0.18, { type: 'sawtooth', gain: 0.03, slide: 60 }); }
  snap() { this.noise(0.12, { gain: 0.22, low: 900, high: 5200 }); this.tone(220, 0.4, { gain: 0.1, slide: -140, delay: 0.05 }); }
  escape() { this.splash(true); this.tone(392, 0.35, { gain: 0.08, slide: -120, delay: 0.1 }); }
  coin() { this.tone(1568, 0.1, { type: 'triangle', gain: 0.1 }); this.tone(2093, 0.2, { type: 'triangle', gain: 0.1, delay: 0.07 }); }
  buy() { this.coin(); this.tone(2637, 0.24, { type: 'triangle', gain: 0.08, delay: 0.14 }); }
  denied() { this.tone(196, 0.2, { type: 'triangle', gain: 0.09 }); }
  catchFanfare(rarity = 1) {
    const scale = [523, 659, 784, 1047, 1319, 1568];
    const notes = 3 + Math.min(3, rarity);
    for (let i = 0; i < notes; i++) this.tone(scale[i], 0.34, { type: 'triangle', gain: 0.12, delay: i * 0.1 });
  }
  duskBell() { this.tone(659, 1.1, { type: 'sine', gain: 0.09 }); this.tone(494, 1.4, { type: 'sine', gain: 0.07, delay: 0.35 }); }
}
