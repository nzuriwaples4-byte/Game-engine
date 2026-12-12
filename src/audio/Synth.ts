import { Random } from '../math/Random';

export type Waveform = 'square' | 'sawtooth' | 'sine' | 'triangle' | 'noise';

/** Parameters for a procedurally synthesized sound effect. */
export interface SynthOptions {
  wave?: Waveform;
  /** Frequency in Hz, or [start, end] for an exponential slide. Default 440. */
  freq?: number | readonly [number, number];
  /** Total length in seconds. Default 0.2. */
  duration?: number;
  /** Fade-in time in seconds. Default 0.005. */
  attack?: number;
  /** Fade-out time in seconds at the end. Default 60% of the duration. */
  release?: number;
  /** Peak amplitude, 0..1. Default 0.3. */
  volume?: number;
  /** Pulse width for square waves, 0..1. Default 0.5. */
  duty?: number;
  /** Vibrato speed in Hz. */
  vibratoRate?: number;
  /** Vibrato depth as a fraction of the frequency (0.05 = 5%). */
  vibratoDepth?: number;
  /** Frequency multipliers stepped through over time (e.g. [1, 1.5] for a two-note "coin" chirp). */
  arpeggio?: readonly number[];
  /** Seconds per arpeggio step. Default 0.05. */
  arpeggioStep?: number;
  /** Seed for noise, so a sound is identical every time it is generated. */
  seed?: number;
}

/** Ready-made effect recipes; pass them to `audio.define(name, Sfx.jump)` or tweak a copy. */
export const Sfx = {
  jump: { wave: 'square', freq: [220, 560], duration: 0.16, duty: 0.25, volume: 0.22 },
  coin: { wave: 'square', freq: 988, duration: 0.28, arpeggio: [1, 1.335], arpeggioStep: 0.07, volume: 0.18 },
  hurt: { wave: 'sawtooth', freq: [420, 90], duration: 0.25, volume: 0.25 },
  explosion: { wave: 'noise', freq: [1400, 40], duration: 0.55, volume: 0.35 },
  powerup: { wave: 'square', freq: [300, 1100], duration: 0.45, vibratoRate: 14, vibratoDepth: 0.06, volume: 0.18 },
  laser: { wave: 'sawtooth', freq: [1500, 220], duration: 0.14, volume: 0.15 },
  blip: { wave: 'square', freq: 660, duration: 0.06, release: 0.03, volume: 0.15 },
  stomp: { wave: 'triangle', freq: [520, 70], duration: 0.18, volume: 0.5 },
  land: { wave: 'noise', freq: [260, 90], duration: 0.08, volume: 0.15 },
} satisfies Record<string, SynthOptions>;

/** Renders a sound effect to raw mono samples in [-1, 1]. Pure function: runs anywhere. */
export function synthesize(opts: SynthOptions, sampleRate = 44100): Float32Array<ArrayBuffer> {
  const duration = Math.max(0.001, opts.duration ?? 0.2);
  const n = Math.max(1, Math.floor(duration * sampleRate));
  const out = new Float32Array(n);
  const wave = opts.wave ?? 'square';
  const [f0, f1] = typeof opts.freq === 'number' || opts.freq === undefined ? [opts.freq ?? 440, opts.freq ?? 440] : opts.freq;
  const attack = Math.max(1e-4, opts.attack ?? 0.005);
  const release = Math.max(1e-4, opts.release ?? duration * 0.6);
  const volume = opts.volume ?? 0.3;
  const duty = opts.duty ?? 0.5;
  const arp = opts.arpeggio;
  const arpStep = opts.arpeggioStep ?? 0.05;
  const vibRate = opts.vibratoRate ?? 0;
  const vibDepth = opts.vibratoDepth ?? 0;
  const rng = new Random(opts.seed ?? 1);
  const ratio = f1 / f0;

  let phase = 0;
  let noise = rng.range(-1, 1);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const p = i / n;
    let f = f0 * Math.pow(ratio, p);
    if (arp && arp.length) f *= arp[Math.min(Math.floor(t / arpStep), arp.length - 1)]!;
    if (vibRate > 0) f *= 1 + vibDepth * Math.sin(2 * Math.PI * vibRate * t);

    phase += f / sampleRate;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      if (wave === 'noise') noise = rng.range(-1, 1);
    }

    let s: number;
    switch (wave) {
      case 'square':
        s = phase < duty ? 1 : -1;
        break;
      case 'sawtooth':
        s = 2 * phase - 1;
        break;
      case 'sine':
        s = Math.sin(2 * Math.PI * phase);
        break;
      case 'triangle':
        s = 1 - 4 * Math.abs(phase - 0.5);
        break;
      case 'noise':
        s = noise;
        break;
    }
    const env = Math.min(1, t / attack) * Math.min(1, (duration - t) / release);
    out[i] = s * env * volume;
  }
  return out;
}

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Converts a note name such as `A4`, `C#5` or `Eb3` to a frequency in Hz (A4 = 440). */
export function noteToFrequency(note: string): number {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(note.trim());
  if (!m) throw new Error(`Invalid note: ${note}`);
  let semitone = NOTE_INDEX[m[1]!.toUpperCase()]!;
  if (m[2] === '#') semitone++;
  if (m[2] === 'b') semitone--;
  const midi = (Number(m[3]) + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}
