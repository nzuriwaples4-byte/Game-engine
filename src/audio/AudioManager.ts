import { noteToFrequency, synthesize, type SynthOptions } from './Synth';

export interface PlayOptions {
  /** 0..1, multiplied with the master volume. Default 1. */
  volume?: number;
  /** Playback rate (1 = normal; 2 = an octave up). Default 1. */
  rate?: number;
  /** Random +/- variation applied to the rate, so repeated sounds feel less mechanical. */
  rateVariance?: number;
  /** Stereo position, -1 (left) .. 1 (right). */
  pan?: number;
  loop?: boolean;
}

export interface SoundHandle {
  stop(): void;
}

export interface TuneTrack {
  /** Space-separated steps: a note (`C4`, `F#3`), `-` to hold the previous note, or `.` for silence. */
  notes: string;
  wave?: OscillatorType;
  volume?: number;
  /** Fraction of each step a note sounds for when it is not held. Default 0.8. */
  gate?: number;
}

export interface Tune {
  bpm: number;
  /** Steps per beat. Default 2 (eighth notes). */
  stepsPerBeat?: number;
  tracks: TuneTrack[];
  loop?: boolean;
}

interface ParsedNote {
  freq: number;
  steps: number;
}

/**
 * Web Audio wrapper: decoded or synthesized sound effects, and a tiny step sequencer for chiptune music.
 *
 * Browsers only allow audio after a user gesture. The engine calls `unlock()` on the first
 * key press or click; sounds played before that are silently skipped.
 */
export class AudioManager {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly recipes = new Map<string, SynthOptions>();
  private volume_ = 0.8;
  private musicVolume_ = 0.5;
  private muted_ = false;
  private musicStop: (() => void) | null = null;
  private pendingTune: Tune | null = null;

  get volume(): number {
    return this.volume_;
  }

  set volume(v: number) {
    this.volume_ = Math.min(1, Math.max(0, v));
    this.applyGain();
  }

  get musicVolume(): number {
    return this.musicVolume_;
  }

  set musicVolume(v: number) {
    this.musicVolume_ = Math.min(1, Math.max(0, v));
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume_;
  }

  get muted(): boolean {
    return this.muted_;
  }

  set muted(m: boolean) {
    this.muted_ = m;
    this.applyGain();
  }

  /** True once audio can actually be heard. */
  get unlocked(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Creates/resumes the AudioContext. Must be called from a user gesture (the engine does this). */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume_;
      this.musicGain.connect(this.master);
      this.applyGain();
      for (const [name, recipe] of this.recipes) this.buffers.set(name, this.render(recipe));
    }
    if (this.ctx.state === 'running') this.flushPending();
    else this.ctx.resume().then(() => this.flushPending(), () => {});
  }

  /** Registers a synthesized sound effect under `name`. */
  define(name: string, recipe: SynthOptions): void {
    this.recipes.set(name, recipe);
    if (this.ctx) this.buffers.set(name, this.render(recipe));
  }

  /** Registers several synthesized sounds: `audio.defineAll({ jump: Sfx.jump, coin: Sfx.coin })`. */
  defineAll(recipes: Record<string, SynthOptions>): void {
    for (const [name, recipe] of Object.entries(recipes)) this.define(name, recipe);
  }

  /** Registers an already decoded buffer. */
  add(name: string, buffer: AudioBuffer): void {
    this.buffers.set(name, buffer);
  }

  has(name: string): boolean {
    return this.buffers.has(name) || this.recipes.has(name);
  }

  /** Decodes encoded audio data (e.g. a fetched .ogg/.mp3). Needs an unlocked or creatable context. */
  async decode(data: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ctx ?? new OfflineAudioContext(1, 1, 44100);
    return ctx.decodeAudioData(data);
  }

  /** Plays a registered sound. Returns null (and does nothing) until audio is unlocked. */
  play(name: string, opts: PlayOptions = {}): SoundHandle | null {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!ctx || !this.master || ctx.state !== 'running') return null;
    if (!buffer) {
      if (!this.recipes.has(name)) console.warn(`AudioManager: unknown sound "${name}"`);
      return null;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const variance = opts.rateVariance ?? 0;
    src.playbackRate.value = (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * variance);
    src.loop = opts.loop ?? false;
    let node: AudioNode = src;
    const gain = ctx.createGain();
    gain.gain.value = opts.volume ?? 1;
    node.connect(gain);
    node = gain;
    if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      node.connect(panner);
      node = panner;
    }
    node.connect(this.master);
    src.start();
    return {
      stop: () => {
        try {
          src.stop();
        } catch {
          /* already stopped */
        }
      },
    };
  }

  /**
   * Plays a looping chiptune from note strings (replacing any current tune).
   * If audio is still locked, it starts as soon as the player interacts.
   *
   * ```ts
   * audio.playTune({ bpm: 120, tracks: [
   *   { notes: 'C4 E4 G4 E4 F4 A4 C5 A4', wave: 'square', volume: 0.12 },
   *   { notes: 'C3 - - - F3 - - -', wave: 'triangle', volume: 0.2 },
   * ]});
   * ```
   */
  playTune(tune: Tune): void {
    this.stopMusic();
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') {
      this.pendingTune = tune;
      return;
    }
    const stepDur = 60 / tune.bpm / (tune.stepsPerBeat ?? 2);
    const tracks = tune.tracks.map((t) => ({ track: t, notes: parseTrack(t.notes) }));
    const length = Math.max(...tracks.map((t) => t.notes.reduce((n, note) => n + note.steps, 0)));
    const loop = tune.loop ?? true;
    const out = this.musicGain;
    let loopStart = ctx.currentTime + 0.05;
    let scheduledUntil = loopStart;
    const scheduled: OscillatorNode[] = [];

    const scheduleLoop = (start: number) => {
      for (const { track, notes } of tracks) {
        let step = 0;
        for (const note of notes) {
          if (note.freq > 0) {
            const t0 = start + step * stepDur;
            const held = note.steps > 1;
            const dur = (held ? note.steps : track.gate ?? 0.8) * stepDur;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = track.wave ?? 'square';
            osc.frequency.value = note.freq;
            const v = track.volume ?? 0.15;
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(v, t0 + 0.005);
            g.gain.setValueAtTime(v, t0 + Math.max(0.006, dur - 0.03));
            g.gain.linearRampToValueAtTime(0, t0 + dur);
            osc.connect(g).connect(out);
            osc.start(t0);
            osc.stop(t0 + dur + 0.01);
            scheduled.push(osc);
            osc.onended = () => {
              const i = scheduled.indexOf(osc);
              if (i >= 0) scheduled.splice(i, 1);
            };
          }
          step += note.steps;
        }
      }
    };

    // Schedule one loop ahead at a time, topping up shortly before it runs out.
    scheduleLoop(loopStart);
    scheduledUntil = loopStart + length * stepDur;
    const timer = setInterval(() => {
      if (!loop) return;
      if (ctx.currentTime > scheduledUntil - 1) {
        loopStart = scheduledUntil;
        scheduleLoop(loopStart);
        scheduledUntil = loopStart + length * stepDur;
      }
    }, 250);

    this.musicStop = () => {
      clearInterval(timer);
      for (const osc of [...scheduled]) {
        try {
          osc.stop();
        } catch {
          /* not started yet or already stopped */
        }
      }
      scheduled.length = 0;
    };
  }

  stopMusic(): void {
    this.pendingTune = null;
    this.musicStop?.();
    this.musicStop = null;
  }

  private flushPending(): void {
    if (!this.pendingTune || this.ctx?.state !== 'running') return;
    const tune = this.pendingTune;
    this.pendingTune = null;
    this.playTune(tune);
  }

  private render(recipe: SynthOptions): AudioBuffer {
    const ctx = this.ctx!;
    const samples = synthesize(recipe, ctx.sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  private applyGain(): void {
    if (this.master) this.master.gain.value = this.muted_ ? 0 : this.volume_;
  }
}

/** @internal Exported for tests. Turns `"C4 - . E4"` into notes with lengths in steps. */
export function parseTrack(notes: string): ParsedNote[] {
  const out: ParsedNote[] = [];
  for (const token of notes.trim().split(/\s+/)) {
    if (token === '') continue;
    if (token === '-') {
      const last = out[out.length - 1];
      if (last) last.steps++;
      else out.push({ freq: 0, steps: 1 });
    } else if (token === '.') {
      out.push({ freq: 0, steps: 1 });
    } else {
      out.push({ freq: noteToFrequency(token), steps: 1 });
    }
  }
  return out;
}
