/** Synthesised effects, wind that follows speed, and a slow generative score. No audio files. */
import { synthesize, type SynthOptions } from '../../src/audio/Synth';

const FX: Record<string, SynthOptions> = {
  attach: { wave: 'triangle', freq: [900, 260], duration: 0.16, volume: 0.3 }, release: { wave: 'noise', freq: [2400, 900], duration: 0.18, volume: 0.12 }, clean: { wave: 'sine', freq: 660, duration: 0.4, arpeggio: [1, 1.5, 2], volume: 0.2 },
  jump: { wave: 'noise', freq: [900, 300], duration: 0.12, volume: 0.14 }, land: { wave: 'noise', freq: [300, 60], duration: 0.18, volume: 0.35 }, zip: { wave: 'sawtooth', freq: [240, 980], duration: 0.22, volume: 0.1 }, kite: { wave: 'noise', freq: [700, 1800], duration: 0.3, volume: 0.16 },
  swing: { wave: 'noise', freq: [1600, 400], duration: 0.12, volume: 0.14 }, hit: { wave: 'triangle', freq: [260, 50], duration: 0.16, volume: 0.6 }, hurt: { wave: 'sawtooth', freq: [240, 70], duration: 0.24, volume: 0.2 }, dodge: { wave: 'sine', freq: [420, 1200], duration: 0.25, volume: 0.16 },
  mark: { wave: 'sine', freq: 784, duration: 0.35, arpeggio: [1, 1.335], volume: 0.2 }, done: { wave: 'triangle', freq: 392, duration: 0.9, arpeggio: [1, 1.25, 1.5, 2], arpeggioStep: 0.13, volume: 0.3 }, warn: { wave: 'square', freq: 880, duration: 0.09, volume: 0.06 },
};
export class Sound {
  private ctx: AudioContext | null = null;
  private readonly buf = new Map<string, AudioBuffer>();
  private master!: GainNode;
  private wind!: GainNode;
  private tone!: BiquadFilterNode;
  private next = 0;
  private bar = 0;
  muted = false;
  start(): void {
    if (this.ctx) return void this.ctx.resume();
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(c.destination);
    for (const [k, o] of Object.entries(FX)) { const d = synthesize(o, c.sampleRate); const b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); this.buf.set(k, b); }
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource();
    s.buffer = n;
    s.loop = true;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'bandpass';
    this.wind = c.createGain();
    this.wind.gain.value = 0;
    s.connect(this.tone).connect(this.wind).connect(this.master);
    s.start();
  }
  play(name: string, rate = 1): void {
    const b = this.buf.get(name);
    if (!this.ctx || !b) return;
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    s.connect(this.master);
    s.start();
  }
  mute(on: boolean): void { this.muted = on; if (this.ctx) this.master.gain.value = on ? 0 : 0.8; }
  update(speed: number, tense: boolean): void {
    const c = this.ctx;
    if (!c) return;
    this.wind.gain.setTargetAtTime(0.02 + Math.min(0.32, speed * speed * 0.00016), c.currentTime, 0.12);
    this.tone.frequency.setTargetAtTime(260 + speed * 26, c.currentTime, 0.12);
    if (c.currentTime < this.next) return;
    const len = tense ? 1.8 : 4;
    this.next = c.currentTime + len;
    const root = [146.8, 116.5, 174.6, 130.8][this.bar++ % 4]!;
    for (const [k, r] of [1, 1.5, 2, 2.52].entries()) this.note(root * r, len * 1.25, 0.028, k * 0.05, 'triangle');
    const steps = tense ? 8 : 4;
    for (let k = 0; k < steps; k++) if (tense || Math.random() < 0.6) this.note(root * (tense ? 0.5 : 4) * [1, 1.5, 1.125, 2][(k * 3) % 4]!, tense ? 0.2 : 1.2, tense ? 0.08 : 0.02, (k * len) / steps, tense ? 'sawtooth' : 'sine');
  }
  private note(f: number, len: number, vol: number, at: number, type: OscillatorType): void {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    const l = c.createBiquadFilter();
    l.frequency.value = 1100;
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.5, len * 0.2));
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(l).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}
