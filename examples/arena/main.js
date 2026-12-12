var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/render/Texture.ts
function createCanvas(width, height) {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    return c;
  }
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  throw new Error("createCanvas: no canvas implementation available in this environment");
}
__name(createCanvas, "createCanvas");
function context2d(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get a 2D context");
  return ctx;
}
__name(context2d, "context2d");
var Texture = class _Texture {
  constructor(source, frames) {
    this.source = source;
    this.frames = frames ?? [{ x: 0, y: 0, w: source.width, h: source.height }];
  }
  source;
  static {
    __name(this, "Texture");
  }
  frames;
  silhouettes;
  get width() {
    return this.source.width;
  }
  get height() {
    return this.source.height;
  }
  /** Frame width of the first frame (sprite sheets usually use uniform frames). */
  get frameWidth() {
    return this.frames[0]?.w ?? 0;
  }
  get frameHeight() {
    return this.frames[0]?.h ?? 0;
  }
  /** Slices a texture into a grid of equally sized frames, left to right, top to bottom. */
  static grid(texture, frameW, frameH, opts = {}) {
    const source = texture instanceof _Texture ? texture.source : texture;
    const margin = opts.margin ?? 0;
    const spacing = opts.spacing ?? 0;
    const frames = [];
    for (let y = margin; y + frameH <= source.height - margin; y += frameH + spacing) {
      for (let x = margin; x + frameW <= source.width - margin; x += frameW + spacing) {
        frames.push({ x, y, w: frameW, h: frameH });
        if (opts.count !== void 0 && frames.length >= opts.count) return new _Texture(source, frames);
      }
    }
    return new _Texture(source, frames);
  }
  /** Draws a texture procedurally. */
  static fromCanvas(width, height, draw) {
    const canvas = createCanvas(width, height);
    draw(context2d(canvas));
    return new _Texture(canvas);
  }
  /**
   * Builds pixel art from text. Each character is one pixel, looked up in `palette`;
   * `.` and space are transparent. Pass several frames to get a sprite sheet laid out
   * horizontally, either as an array of frames or as one string with frames separated by blank lines:
   *
   * ```ts
   * const coin = Texture.fromPixels(`
   *   .yy.
   *   yooy
   *   .yy.
   * `, { y: '#ffd84a', o: '#f0a020' });
   * ```
   */
  static fromPixels(art, palette, scale = 1) {
    const frames = parsePixelArt(art);
    const fw = Math.max(...frames.flatMap((f) => f.map((row) => row.length)));
    const fh = Math.max(...frames.map((f) => f.length));
    const canvas = createCanvas(fw * frames.length * scale, fh * scale);
    const ctx = context2d(canvas);
    frames.forEach((rows, fi) => {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === "." || ch === " ") continue;
          const color = palette[ch];
          if (color === void 0) throw new Error(`Texture.fromPixels: no palette entry for "${ch}"`);
          ctx.fillStyle = color;
          ctx.fillRect((fi * fw + x) * scale, y * scale, scale, scale);
        }
      });
    });
    const frameList = frames.map((_, i) => ({ x: i * fw * scale, y: 0, w: fw * scale, h: fh * scale }));
    return new _Texture(canvas, frameList);
  }
  /**
   * A same-shaped copy of this texture filled with a flat color (cached per color).
   * Used for hit flashes and outlines.
   */
  silhouette(color) {
    this.silhouettes ??= /* @__PURE__ */ new Map();
    let tex = this.silhouettes.get(color);
    if (!tex) {
      const canvas = createCanvas(this.width, this.height);
      const ctx = context2d(canvas);
      ctx.drawImage(this.source, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
      tex = new _Texture(canvas, this.frames);
      this.silhouettes.set(color, tex);
    }
    return tex;
  }
};
function parsePixelArt(art) {
  if (typeof art === "string") {
    const frames = [];
    let current = [];
    for (const raw of art.split("\n")) {
      const line = raw.trim();
      if (line === "") {
        if (current.length) frames.push(current);
        current = [];
      } else {
        current.push(line);
      }
    }
    if (current.length) frames.push(current);
    if (frames.length === 0) throw new Error("Texture.fromPixels: empty art");
    return frames;
  }
  if (art.length === 0) throw new Error("Texture.fromPixels: empty art");
  return typeof art[0] === "string" ? [art] : art;
}
__name(parsePixelArt, "parsePixelArt");

// src/assets/Assets.ts
var Assets = class {
  constructor(audio = null) {
    this.audio = audio;
  }
  audio;
  static {
    __name(this, "Assets");
  }
  textures = /* @__PURE__ */ new Map();
  data = /* @__PURE__ */ new Map();
  queue = [];
  /** Progress of the most recent `load()` call, 0..1. */
  progress = 1;
  /** Number of assets waiting for `load()`. */
  get pending() {
    return this.queue.length;
  }
  image(key, url) {
    this.queue.push(async () => {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode().catch(() => {
        throw new Error(`Failed to load image "${key}" from ${url}`);
      });
      this.textures.set(key, new Texture(img));
    });
    return this;
  }
  json(key, url) {
    this.queue.push(async () => {
      this.data.set(key, await (await this.fetchOk(key, url)).json());
    });
    return this;
  }
  text(key, url) {
    this.queue.push(async () => {
      this.data.set(key, await (await this.fetchOk(key, url)).text());
    });
    return this;
  }
  sound(key, url) {
    this.queue.push(async () => {
      if (!this.audio) throw new Error("Assets: no AudioManager to decode sounds with");
      const bytes = await (await this.fetchOk(key, url)).arrayBuffer();
      this.audio.add(key, await this.audio.decode(bytes));
    });
    return this;
  }
  /** Registers an already-built texture (e.g. from `Texture.fromPixels`). */
  addTexture(key, texture) {
    this.textures.set(key, texture);
    return this;
  }
  /** Loads everything queued so far, reporting progress in [0, 1]. */
  async load(onProgress) {
    const jobs = this.queue;
    this.queue = [];
    let done = 0;
    this.progress = jobs.length === 0 ? 1 : 0;
    onProgress?.(this.progress);
    await Promise.all(
      jobs.map(async (job) => {
        await job();
        done++;
        this.progress = done / jobs.length;
        onProgress?.(this.progress);
      })
    );
  }
  texture(key) {
    const t = this.textures.get(key);
    if (!t) throw new Error(`Assets: no texture "${key}"`);
    return t;
  }
  get(key) {
    if (!this.data.has(key)) throw new Error(`Assets: no data "${key}"`);
    return this.data.get(key);
  }
  has(key) {
    return this.textures.has(key) || this.data.has(key);
  }
  async fetchOk(key, url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load "${key}" from ${url}: ${res.status}`);
    return res;
  }
};

// src/math/Random.ts
var Random = class {
  static {
    __name(this, "Random");
  }
  state;
  constructor(seed = Math.random() * 4294967295 >>> 0) {
    this.state = seed >>> 0;
  }
  /** Resets the generator to a new seed. */
  seed(seed) {
    this.state = seed >>> 0;
  }
  /** A float in [0, 1). */
  next() {
    let t = this.state = this.state + 1831565813 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  /** A float in [min, max). */
  range(min, max) {
    return min + (max - min) * this.next();
  }
  /** An integer in [min, max] (inclusive). */
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }
  /** True with probability `p`. */
  chance(p = 0.5) {
    return this.next() < p;
  }
  /** -1 or 1. */
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
  pick(items) {
    if (items.length === 0) throw new Error("Random.pick: empty array");
    return items[Math.floor(this.next() * items.length)];
  }
  /** Shuffles the array in place (Fisher-Yates) and returns it. */
  shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  /** Picks a key using the given relative weights. */
  weighted(weights) {
    const entries = Object.entries(weights);
    let total = 0;
    for (const [, w] of entries) total += w;
    let roll = this.next() * total;
    for (const [key, w] of entries) {
      roll -= w;
      if (roll < 0) return key;
    }
    return entries[entries.length - 1][0];
  }
};
var random = new Random();

// src/audio/Synth.ts
var Sfx = {
  jump: { wave: "square", freq: [220, 560], duration: 0.16, duty: 0.25, volume: 0.22 },
  coin: { wave: "square", freq: 988, duration: 0.28, arpeggio: [1, 1.335], arpeggioStep: 0.07, volume: 0.18 },
  hurt: { wave: "sawtooth", freq: [420, 90], duration: 0.25, volume: 0.25 },
  explosion: { wave: "noise", freq: [1400, 40], duration: 0.55, volume: 0.35 },
  powerup: { wave: "square", freq: [300, 1100], duration: 0.45, vibratoRate: 14, vibratoDepth: 0.06, volume: 0.18 },
  laser: { wave: "sawtooth", freq: [1500, 220], duration: 0.14, volume: 0.15 },
  blip: { wave: "square", freq: 660, duration: 0.06, release: 0.03, volume: 0.15 },
  stomp: { wave: "triangle", freq: [520, 70], duration: 0.18, volume: 0.5 },
  land: { wave: "noise", freq: [260, 90], duration: 0.08, volume: 0.15 }
};
function synthesize(opts, sampleRate = 44100) {
  const duration = Math.max(1e-3, opts.duration ?? 0.2);
  const n = Math.max(1, Math.floor(duration * sampleRate));
  const out = new Float32Array(n);
  const wave = opts.wave ?? "square";
  const [f0, f1] = typeof opts.freq === "number" || opts.freq === void 0 ? [opts.freq ?? 440, opts.freq ?? 440] : opts.freq;
  const attack = Math.max(1e-4, opts.attack ?? 5e-3);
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
    if (arp && arp.length) f *= arp[Math.min(Math.floor(t / arpStep), arp.length - 1)];
    if (vibRate > 0) f *= 1 + vibDepth * Math.sin(2 * Math.PI * vibRate * t);
    phase += f / sampleRate;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      if (wave === "noise") noise = rng.range(-1, 1);
    }
    let s;
    switch (wave) {
      case "square":
        s = phase < duty ? 1 : -1;
        break;
      case "sawtooth":
        s = 2 * phase - 1;
        break;
      case "sine":
        s = Math.sin(2 * Math.PI * phase);
        break;
      case "triangle":
        s = 1 - 4 * Math.abs(phase - 0.5);
        break;
      case "noise":
        s = noise;
        break;
    }
    const env = Math.min(1, t / attack) * Math.min(1, (duration - t) / release);
    out[i] = s * env * volume;
  }
  return out;
}
__name(synthesize, "synthesize");
var NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function noteToFrequency(note) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(note.trim());
  if (!m) throw new Error(`Invalid note: ${note}`);
  let semitone = NOTE_INDEX[m[1].toUpperCase()];
  if (m[2] === "#") semitone++;
  if (m[2] === "b") semitone--;
  const midi = (Number(m[3]) + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}
__name(noteToFrequency, "noteToFrequency");

// src/audio/AudioManager.ts
var AudioManager = class {
  static {
    __name(this, "AudioManager");
  }
  ctx = null;
  master = null;
  musicGain = null;
  buffers = /* @__PURE__ */ new Map();
  recipes = /* @__PURE__ */ new Map();
  volume_ = 0.8;
  musicVolume_ = 0.5;
  muted_ = false;
  musicStop = null;
  pendingTune = null;
  get volume() {
    return this.volume_;
  }
  set volume(v) {
    this.volume_ = Math.min(1, Math.max(0, v));
    this.applyGain();
  }
  get musicVolume() {
    return this.musicVolume_;
  }
  set musicVolume(v) {
    this.musicVolume_ = Math.min(1, Math.max(0, v));
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume_;
  }
  get muted() {
    return this.muted_;
  }
  set muted(m) {
    this.muted_ = m;
    this.applyGain();
  }
  /** True once audio can actually be heard. */
  get unlocked() {
    return this.ctx?.state === "running";
  }
  /** Creates/resumes the AudioContext. Must be called from a user gesture (the engine does this). */
  unlock() {
    if (typeof AudioContext === "undefined") return;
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
    if (this.ctx.state === "running") this.flushPending();
    else this.ctx.resume().then(() => this.flushPending(), () => {
    });
  }
  /** Registers a synthesized sound effect under `name`. */
  define(name, recipe) {
    this.recipes.set(name, recipe);
    if (this.ctx) this.buffers.set(name, this.render(recipe));
  }
  /** Registers several synthesized sounds: `audio.defineAll({ jump: Sfx.jump, coin: Sfx.coin })`. */
  defineAll(recipes) {
    for (const [name, recipe] of Object.entries(recipes)) this.define(name, recipe);
  }
  /** Registers an already decoded buffer. */
  add(name, buffer) {
    this.buffers.set(name, buffer);
  }
  has(name) {
    return this.buffers.has(name) || this.recipes.has(name);
  }
  /** Decodes encoded audio data (e.g. a fetched .ogg/.mp3). Needs an unlocked or creatable context. */
  async decode(data) {
    const ctx = this.ctx ?? new OfflineAudioContext(1, 1, 44100);
    return ctx.decodeAudioData(data);
  }
  /** Plays a registered sound. Returns null (and does nothing) until audio is unlocked. */
  play(name, opts = {}) {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!ctx || !this.master || ctx.state !== "running") return null;
    if (!buffer) {
      if (!this.recipes.has(name)) console.warn(`AudioManager: unknown sound "${name}"`);
      return null;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const variance = opts.rateVariance ?? 0;
    src.playbackRate.value = (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * variance);
    src.loop = opts.loop ?? false;
    let node = src;
    const gain = ctx.createGain();
    gain.gain.value = opts.volume ?? 1;
    node.connect(gain);
    node = gain;
    if (opts.pan !== void 0 && typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      node.connect(panner);
      node = panner;
    }
    node.connect(this.master);
    src.start();
    return {
      stop: /* @__PURE__ */ __name(() => {
        try {
          src.stop();
        } catch {
        }
      }, "stop")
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
  playTune(tune) {
    this.stopMusic();
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== "running") {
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
    const scheduled = [];
    const scheduleLoop = /* @__PURE__ */ __name((start) => {
      for (const { track, notes } of tracks) {
        let step = 0;
        for (const note of notes) {
          if (note.freq > 0) {
            const t0 = start + step * stepDur;
            const held = note.steps > 1;
            const dur = (held ? note.steps : track.gate ?? 0.8) * stepDur;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = track.wave ?? "square";
            osc.frequency.value = note.freq;
            const v = track.volume ?? 0.15;
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(v, t0 + 5e-3);
            g.gain.setValueAtTime(v, t0 + Math.max(6e-3, dur - 0.03));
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
    }, "scheduleLoop");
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
        }
      }
      scheduled.length = 0;
    };
  }
  stopMusic() {
    this.pendingTune = null;
    this.musicStop?.();
    this.musicStop = null;
  }
  flushPending() {
    if (!this.pendingTune || this.ctx?.state !== "running") return;
    const tune = this.pendingTune;
    this.pendingTune = null;
    this.playTune(tune);
  }
  render(recipe) {
    const ctx = this.ctx;
    const samples = synthesize(recipe, ctx.sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }
  applyGain() {
    if (this.master) this.master.gain.value = this.muted_ ? 0 : this.volume_;
  }
};
function parseTrack(notes) {
  const out = [];
  for (const token of notes.trim().split(/\s+/)) {
    if (token === "") continue;
    if (token === "-") {
      const last = out[out.length - 1];
      if (last) last.steps++;
      else out.push({ freq: 0, steps: 1 });
    } else if (token === ".") {
      out.push({ freq: 0, steps: 1 });
    } else {
      out.push({ freq: noteToFrequency(token), steps: 1 });
    }
  }
  return out;
}
__name(parseTrack, "parseTrack");

// src/ecs/Transform.ts
var Transform = class {
  constructor(x = 0, y = 0, rotation = 0, scaleX = 1, scaleY = 1) {
    this.x = x;
    this.y = y;
    this.rotation = rotation;
    this.scaleX = scaleX;
    this.scaleY = scaleY;
    this.prevX = x;
    this.prevY = y;
    this.prevRotation = rotation;
  }
  x;
  y;
  rotation;
  scaleX;
  scaleY;
  static {
    __name(this, "Transform");
  }
  prevX;
  prevY;
  prevRotation;
  /** Moves without interpolating from the old position (use for spawns and respawns). */
  teleport(x, y) {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    return this;
  }
  /** Stores the current values as the previous ones. The scene does this at the start of every step. */
  snapshot() {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;
  }
  renderX(alpha) {
    return this.prevX + (this.x - this.prevX) * alpha;
  }
  renderY(alpha) {
    return this.prevY + (this.y - this.prevY) * alpha;
  }
  renderRotation(alpha) {
    return this.prevRotation + (this.rotation - this.prevRotation) * alpha;
  }
};

// src/physics/components.ts
var Body = class {
  static {
    __name(this, "Body");
  }
  type;
  vx;
  vy;
  ax;
  ay;
  gravityScale;
  dragX;
  dragY;
  maxVx;
  maxVy;
  bounce;
  mass;
  /** Which sides touched something during the last physics step. */
  touching = { up: false, down: false, left: false, right: false };
  /** `touching` from the step before, to detect landings (`touching.down && !wasTouching.down`). */
  wasTouching = { up: false, down: false, left: false, right: false };
  /**
   * The entity this body is standing on, if it stood on a collider entity (not a tile) last step.
   * Dynamic bodies standing on a kinematic body are carried along with it (moving platforms).
   */
  ground = null;
  constructor(opts = {}) {
    this.type = opts.type ?? "dynamic";
    this.vx = opts.vx ?? 0;
    this.vy = opts.vy ?? 0;
    this.ax = opts.ax ?? 0;
    this.ay = opts.ay ?? 0;
    this.gravityScale = opts.gravityScale ?? (this.type === "dynamic" ? 1 : 0);
    this.dragX = opts.dragX ?? 0;
    this.dragY = opts.dragY ?? 0;
    this.maxVx = opts.maxVx ?? Infinity;
    this.maxVy = opts.maxVy ?? Infinity;
    this.bounce = opts.bounce ?? 0;
    this.mass = opts.mass ?? 1;
  }
  /** True on the step the body landed on something. */
  get justLanded() {
    return this.touching.down && !this.wasTouching.down;
  }
  /** @internal */
  resetContacts() {
    const t = this.touching;
    const w = this.wasTouching;
    w.up = t.up;
    w.down = t.down;
    w.left = t.left;
    w.right = t.right;
    t.up = t.down = t.left = t.right = false;
  }
};
var Collider = class {
  constructor(width, height, opts = {}) {
    this.width = width;
    this.height = height;
    this.offsetX = opts.offsetX ?? 0;
    this.offsetY = opts.offsetY ?? 0;
    this.layer = opts.layer ?? 1;
    this.mask = opts.mask ?? 4294967295;
    this.trigger = opts.trigger ?? false;
    this.collidesWithTiles = opts.collidesWithTiles ?? true;
  }
  width;
  height;
  static {
    __name(this, "Collider");
  }
  offsetX;
  offsetY;
  layer;
  mask;
  trigger;
  collidesWithTiles;
  /** True when two colliders' layers and masks allow them to interact. */
  static canInteract(a, b) {
    return (a.layer & b.mask) !== 0 && (b.layer & a.mask) !== 0;
  }
};

// src/debug/DebugOverlay.ts
var DebugOverlay = class {
  constructor(engine2, enabled = false) {
    this.engine = engine2;
    this.enabled = enabled;
  }
  engine;
  static {
    __name(this, "DebugOverlay");
  }
  enabled;
  /** Outline colliders in the top scene. */
  showColliders = true;
  toggleKey = "Backquote";
  /** @internal */
  update() {
    if (this.engine.input.isPressed(this.toggleKey)) this.enabled = !this.enabled;
  }
  /** @internal */
  render(r, alpha) {
    if (!this.enabled) return;
    const engine2 = this.engine;
    const scene = engine2.scenes.current;
    if (scene && this.showColliders) {
      r.withCamera(scene.camera, alpha, () => {
        scene.world.query(Transform, Collider).each((e, t, c) => {
          const body = scene.world.get(e, Body);
          const color = c.trigger ? "#ffd84a" : !body || body.type === "static" ? "#4aa8ff" : body.type === "kinematic" ? "#c77dff" : "#5dff8a";
          const x = t.renderX(alpha) + c.offsetX - c.width / 2;
          const y = t.renderY(alpha) + c.offsetY - c.height / 2;
          r.strokeRect(x, y, c.width, c.height, color, 1 / scene.camera.zoom);
        });
      });
    }
    const lines = [
      `${engine2.loop.fps.toFixed(0)} fps  ${engine2.renderer.drawCalls} draws`,
      `scene ${engine2.scenes.all.map((s) => s.constructor.name).join(" > ") || "-"}`,
      `entities ${scene?.world.entityCount ?? 0}  tweens ${scene?.tweens.count ?? 0}`,
      scene ? `camera ${scene.camera.x.toFixed(0)},${scene.camera.y.toFixed(0)} x${scene.camera.zoom.toFixed(2)}` : ""
    ].filter(Boolean);
    const lh = 8;
    const width = Math.max(...lines.map((l) => r.measureText(l, { size: 7 }))) + 6;
    const height = lines.length * lh + 4;
    const top = r.height - height - 2;
    r.fillRect(2, top, width, height, "#000000", 0.6);
    lines.forEach((line, i) => r.text(line, 5, top + 2 + i * lh, { size: 7, color: "#d6ffe0" }));
  }
};

// src/input/Input.ts
var PAD_BUTTONS = [
  "PadA",
  "PadB",
  "PadX",
  "PadY",
  "PadLB",
  "PadRB",
  "PadLT",
  "PadRT",
  "PadSelect",
  "PadStart",
  "PadL3",
  "PadR3",
  "PadUp",
  "PadDown",
  "PadLeft",
  "PadRight"
];
var SCROLL_KEYS = /* @__PURE__ */ new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"]);
var Input = class {
  static {
    __name(this, "Input");
  }
  pointer = { x: 0, y: 0, over: false, wheel: 0 };
  deadzone;
  /** Called on the first user gesture (used to unlock audio). */
  onFirstGesture = null;
  down = /* @__PURE__ */ new Set();
  pressed = /* @__PURE__ */ new Set();
  released = /* @__PURE__ */ new Set();
  actions = /* @__PURE__ */ new Map();
  padDown = /* @__PURE__ */ new Set();
  stickX = 0;
  stickY = 0;
  rightStickX = 0;
  rightStickY = 0;
  gestured = false;
  detachFns = [];
  toVirtual;
  constructor(options = {}) {
    this.deadzone = options.deadzone ?? 0.4;
    this.toVirtual = options.toVirtual ?? ((x, y) => ({ x, y }));
    if (options.target) this.attach(options.target);
  }
  // ---------------------------------------------------------------- queries
  /** True while the code (or any code bound to the action) is held. */
  isDown(codeOrAction) {
    return this.some(codeOrAction, this.down);
  }
  /** True during the one fixed update after it was pressed. */
  isPressed(codeOrAction) {
    return this.some(codeOrAction, this.pressed);
  }
  /** True during the one fixed update after it was released. */
  isReleased(codeOrAction) {
    return this.some(codeOrAction, this.released);
  }
  /** -1, 0 or 1 from two opposing codes/actions, e.g. `input.axis('left', 'right')`. */
  axis(negative, positive) {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }
  /** Analog left stick, with the deadzone applied. Each axis is in [-1, 1]. */
  get stick() {
    return { x: this.stickX, y: this.stickY };
  }
  get rightStick() {
    return { x: this.rightStickX, y: this.rightStickY };
  }
  /** True if anything at all was pressed this update ("press any key"). */
  get anyPressed() {
    return this.pressed.size > 0;
  }
  // ---------------------------------------------------------------- actions
  /** Binds an action name to one or more codes, replacing previous bindings. */
  bind(action, codes) {
    this.actions.set(action, [...codes]);
    return this;
  }
  /** Binds several actions at once: `input.bindAll({ jump: ['Space', 'PadA'], left: ['KeyA'] })`. */
  bindAll(map) {
    for (const [action, codes] of Object.entries(map)) this.bind(action, codes);
    return this;
  }
  bindings(action) {
    return this.actions.get(action) ?? [];
  }
  // ---------------------------------------------------------------- engine hooks
  /** Polls gamepads. Called by the engine at the start of every fixed update. */
  beginStep() {
    this.pollGamepads();
  }
  /** Clears edge events. Called by the engine at the end of every fixed update. */
  endStep() {
    this.pressed.clear();
    this.released.clear();
    this.pointer.wheel = 0;
  }
  /** Releases everything (e.g. when the window loses focus) so no key gets stuck. */
  reset() {
    for (const code of this.down) this.released.add(code);
    this.down.clear();
    this.padDown.clear();
  }
  // ---------------------------------------------------------------- raw events (public for tests and custom sources)
  keyDown(code) {
    this.gesture();
    if (this.down.has(code)) return;
    this.down.add(code);
    this.pressed.add(code);
  }
  keyUp(code) {
    if (!this.down.has(code)) return;
    this.down.delete(code);
    this.released.add(code);
  }
  pointerMove(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
  }
  // ---------------------------------------------------------------- DOM wiring
  /** Starts listening to keyboard events on the window and pointer events on `target`. */
  attach(target) {
    this.detach();
    const on = /* @__PURE__ */ __name((el, type, fn, opts) => {
      el.addEventListener(type, fn, opts);
      this.detachFns.push(() => el.removeEventListener(type, fn, opts));
    }, "on");
    on(window, "keydown", (e) => {
      if (e.isComposing) return;
      if (SCROLL_KEYS.has(e.code) || this.isBound(e.code)) e.preventDefault();
      this.keyDown(e.code);
    });
    on(window, "keyup", (e) => this.keyUp(e.code));
    on(window, "blur", () => this.reset());
    const move = /* @__PURE__ */ __name((e) => {
      const p = this.toVirtual(e.clientX, e.clientY);
      this.pointerMove(p.x, p.y);
    }, "move");
    on(target, "pointermove", move);
    on(target, "pointerdown", (e) => {
      move(e);
      target.focus({ preventScroll: true });
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
      }
      this.keyDown(`Mouse${e.button}`);
      e.preventDefault();
    });
    on(target, "pointerup", (e) => {
      move(e);
      this.keyUp(`Mouse${e.button}`);
    });
    on(target, "pointercancel", (e) => this.keyUp(`Mouse${e.button}`));
    on(target, "pointerenter", () => this.pointer.over = true);
    on(target, "pointerleave", () => this.pointer.over = false);
    on(
      target,
      "wheel",
      (e) => {
        this.pointer.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false }
    );
    on(target, "contextmenu", (e) => e.preventDefault());
  }
  detach() {
    for (const fn of this.detachFns) fn();
    this.detachFns = [];
  }
  gesture() {
    if (this.gestured) return;
    this.gestured = true;
    this.onFirstGesture?.();
  }
  isBound(code) {
    for (const codes of this.actions.values()) if (codes.includes(code)) return true;
    return false;
  }
  some(codeOrAction, set) {
    const codes = this.actions.get(codeOrAction);
    if (!codes) return set.has(codeOrAction);
    for (const c of codes) if (set.has(c)) return true;
    return false;
  }
  pollGamepads() {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const now = /* @__PURE__ */ new Set();
    let sx = 0;
    let sy = 0;
    let rx = 0;
    let ry = 0;
    for (const pad of navigator.getGamepads()) {
      if (!pad || !pad.connected) continue;
      pad.buttons.forEach((b, i) => {
        const name = PAD_BUTTONS[i];
        if (name && (b.pressed || b.value > 0.5)) now.add(name);
      });
      const dz2 = this.deadzone;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.abs(ax) > Math.abs(sx)) sx = ax;
      if (Math.abs(ay) > Math.abs(sy)) sy = ay;
      if (Math.abs(pad.axes[2] ?? 0) > Math.abs(rx)) rx = pad.axes[2];
      if (Math.abs(pad.axes[3] ?? 0) > Math.abs(ry)) ry = pad.axes[3];
      if (ax < -dz2) now.add("PadStickLeft");
      if (ax > dz2) now.add("PadStickRight");
      if (ay < -dz2) now.add("PadStickUp");
      if (ay > dz2) now.add("PadStickDown");
    }
    const dz = this.deadzone * 0.5;
    this.stickX = Math.abs(sx) > dz ? sx : 0;
    this.stickY = Math.abs(sy) > dz ? sy : 0;
    this.rightStickX = Math.abs(rx) > dz ? rx : 0;
    this.rightStickY = Math.abs(ry) > dz ? ry : 0;
    if (now.size > 0) this.gesture();
    for (const code of now) if (!this.padDown.has(code)) this.keyDown(code);
    for (const code of this.padDown) if (!now.has(code)) this.keyUp(code);
    this.padDown.clear();
    for (const code of now) this.padDown.add(code);
  }
};

// src/render/Renderer.ts
var Renderer = class {
  static {
    __name(this, "Renderer");
  }
  canvas;
  ctx;
  width;
  height;
  background;
  pixelArt;
  integerScale;
  roundPixels;
  /** Backing-store pixels per virtual pixel. */
  pixelRatio = 1;
  /** CSS pixels per virtual pixel. */
  displayScale = 1;
  /** Draw calls issued this frame (sprites, shapes, text). */
  drawCalls = 0;
  parent;
  maxPixelRatio;
  resizeObserver = null;
  onWindowResize = /* @__PURE__ */ __name(() => this.resize(), "onWindowResize");
  constructor(options) {
    this.width = options.width;
    this.height = options.height;
    this.background = options.background === void 0 ? "#000" : options.background;
    this.pixelArt = options.pixelArt ?? true;
    this.integerScale = options.integerScale ?? false;
    this.roundPixels = options.roundPixels ?? false;
    this.maxPixelRatio = options.maxPixelRatio ?? 2;
    this.canvas = options.canvas ?? document.createElement("canvas");
    this.parent = options.parent ?? this.canvas.parentElement ?? document.body;
    if (!this.canvas.parentElement) this.parent.appendChild(this.canvas);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Renderer: 2D canvas context is not available");
    this.ctx = ctx;
    this.canvas.style.display = "block";
    this.canvas.style.touchAction = "none";
    if (this.pixelArt) this.canvas.style.imageRendering = "pixelated";
    this.canvas.tabIndex = 0;
    this.canvas.style.outline = "none";
    this.resize();
    if (typeof ResizeObserver !== "undefined" && this.parent !== document.body) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.parent);
    } else {
      window.addEventListener("resize", this.onWindowResize);
    }
  }
  /** Re-fits the canvas to its parent. Called automatically on resize. */
  resize() {
    const isBody = this.parent === document.body;
    const availW = isBody ? window.innerWidth : this.parent.clientWidth;
    const availH = isBody ? window.innerHeight : this.parent.clientHeight;
    let scale = Math.min(availW / this.width, availH / this.height);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    if (this.integerScale && scale >= 1) scale = Math.floor(scale);
    this.displayScale = scale;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.pixelRatio = scale * dpr;
    this.canvas.width = Math.max(1, Math.round(this.width * this.pixelRatio));
    this.canvas.height = Math.max(1, Math.round(this.height * this.pixelRatio));
    this.canvas.style.width = `${Math.round(this.width * scale)}px`;
    this.canvas.style.height = `${Math.round(this.height * scale)}px`;
    this.resetTransform();
  }
  /** Converts a client (CSS pixel) coordinate, e.g. from a pointer event, into virtual pixels. */
  clientToVirtual(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) / (r.width || 1) * this.width,
      y: (clientY - r.top) / (r.height || 1) * this.height
    };
  }
  /** Resets the transform to plain virtual-pixel space (no camera). */
  resetTransform() {
    const pr = this.pixelRatio;
    this.ctx.setTransform(pr, 0, 0, pr, 0, 0);
    this.ctx.imageSmoothingEnabled = !this.pixelArt;
    this.ctx.globalAlpha = 1;
  }
  /** Starts a frame: resets state and clears to the background color. */
  beginFrame() {
    this.drawCalls = 0;
    this.resetTransform();
    if (this.background) {
      this.ctx.fillStyle = this.background;
      this.ctx.fillRect(0, 0, this.width, this.height);
    } else {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }
  /** Applies a camera transform until `popCamera()`. */
  pushCamera(camera, alpha) {
    const { x, y } = camera.renderPosition(alpha);
    const pr = this.pixelRatio;
    const z = camera.zoom;
    let tx = this.width / 2 - x * z;
    let ty = this.height / 2 - y * z;
    if (this.roundPixels) {
      tx = Math.round(tx);
      ty = Math.round(ty);
    } else {
      tx = Math.round(tx * pr) / pr;
      ty = Math.round(ty * pr) / pr;
    }
    this.ctx.save();
    this.ctx.setTransform(pr * z, 0, 0, pr * z, tx * pr, ty * pr);
  }
  popCamera() {
    this.ctx.restore();
  }
  /** Runs `draw` with a camera applied. */
  withCamera(camera, alpha, draw) {
    this.pushCamera(camera, alpha);
    try {
      draw();
    } finally {
      this.popCamera();
    }
  }
  /** Draws one frame of a texture. With no options it is centered on (x, y). */
  drawTexture(texture, frameIndex, x, y, opts = {}) {
    const frame = texture.frames[frameIndex] ?? texture.frames[0];
    if (!frame) return;
    const ctx = this.ctx;
    const ax = opts.anchorX ?? 0.5;
    const ay = opts.anchorY ?? 0.5;
    const sx = (opts.scaleX ?? 1) * (opts.flipX ? -1 : 1);
    const sy = (opts.scaleY ?? 1) * (opts.flipY ? -1 : 1);
    const rotation = opts.rotation ?? 0;
    const alpha = opts.alpha ?? 1;
    if (alpha <= 0) return;
    this.drawCalls++;
    if (sx === 1 && sy === 1 && rotation === 0) {
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * alpha;
      ctx.drawImage(texture.source, frame.x, frame.y, frame.w, frame.h, x - frame.w * ax, y - frame.h * ay, frame.w, frame.h);
      ctx.globalAlpha = prevAlpha;
      return;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.scale(sx, sy);
    ctx.drawImage(texture.source, frame.x, frame.y, frame.w, frame.h, -frame.w * ax, -frame.h * ay, frame.w, frame.h);
    ctx.restore();
  }
  fillRect(x, y, w, h, color, alpha = 1) {
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = prev;
  }
  strokeRect(x, y, w, h, color, lineWidth = 1) {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    const o = lineWidth / 2;
    this.ctx.strokeRect(x + o, y + o, w - lineWidth, h - lineWidth);
  }
  fillCircle(x, y, radius, color, alpha = 1) {
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prev;
  }
  strokeCircle(x, y, radius, color, lineWidth = 1) {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.beginPath();
    this.ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
    this.ctx.stroke();
  }
  line(x1, y1, x2, y2, color, lineWidth = 1) {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }
  fillPolygon(points, color, alpha = 1) {
    if (points.length < 3) return;
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = prev;
  }
  text(str, x, y, opts = {}) {
    this.drawCalls++;
    const ctx = this.ctx;
    ctx.font = this.font(opts);
    ctx.textAlign = opts.align ?? "left";
    ctx.textBaseline = opts.baseline ?? "top";
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * (opts.alpha ?? 1);
    if (opts.shadow) {
      ctx.fillStyle = opts.shadow;
      ctx.fillText(str, x + 1, y + 1);
    }
    ctx.fillStyle = opts.color ?? "#fff";
    ctx.fillText(str, x, y);
    ctx.globalAlpha = prev;
  }
  measureText(str, opts = {}) {
    this.ctx.font = this.font(opts);
    return this.ctx.measureText(str).width;
  }
  /** Fills the whole screen (ignores the camera), e.g. for fades and overlays. */
  fillScreen(color, alpha = 1) {
    this.ctx.save();
    this.resetTransform();
    this.fillRect(0, 0, this.width, this.height, color, alpha);
    this.ctx.restore();
  }
  destroy() {
    this.resizeObserver?.disconnect();
    window.removeEventListener("resize", this.onWindowResize);
  }
  font(opts) {
    return `${opts.bold ? "bold " : ""}${opts.size ?? 8}px ${opts.font ?? "monospace"}`;
  }
};

// src/scene/SceneManager.ts
var SceneManager = class {
  constructor(engine2) {
    this.engine = engine2;
  }
  engine;
  static {
    __name(this, "SceneManager");
  }
  stack = [];
  ops = [];
  transition = null;
  /** The scene on top of the stack. */
  get current() {
    return this.stack[this.stack.length - 1]?.scene;
  }
  /** All scenes, bottom first. */
  get all() {
    return this.stack.map((e) => e.scene);
  }
  get transitioning() {
    return this.transition !== null;
  }
  /** Replaces the whole stack with `scene`. */
  start(scene, data, opts) {
    this.request({ kind: "start", scene, data }, opts);
  }
  /** Puts `scene` on top; the current scene is paused. */
  push(scene, data, opts) {
    this.request({ kind: "push", scene, data }, opts);
  }
  /** Removes the top scene and resumes the one below, passing it `data`. */
  pop(data, opts) {
    this.request({ kind: "pop", data }, opts);
  }
  /** Replaces the top scene with `scene`. */
  switch(scene, data, opts) {
    this.request({ kind: "switch", scene, data }, opts);
  }
  /** @internal One fixed step. */
  update(dt) {
    this.applyOps();
    if (this.transition) {
      const tr = this.transition;
      tr.t += dt;
      if (!tr.swapped && tr.t >= tr.duration / 2) {
        tr.swapped = true;
        this.apply(tr.op);
      }
      if (tr.t >= tr.duration) this.transition = null;
    }
    let lowest = this.stack.length - 1;
    while (lowest > 0 && this.stack[lowest].scene.updateBelow) lowest--;
    for (let i = Math.max(0, lowest); i < this.stack.length; i++) {
      const entry = this.stack[i];
      if (entry.ready) entry.scene.step(dt);
    }
  }
  /** @internal */
  render(r, alpha) {
    let lowest = this.stack.length - 1;
    while (lowest > 0 && this.stack[lowest].scene.transparent) lowest--;
    const bottom = this.stack[lowest];
    if (bottom?.scene.background) r.fillScreen(bottom.scene.background);
    for (let i = Math.max(0, lowest); i < this.stack.length; i++) {
      const entry = this.stack[i];
      if (entry.ready) entry.scene.draw(r, alpha);
      else this.renderLoading(r, entry);
    }
    if (this.transition) {
      const tr = this.transition;
      const half = tr.duration / 2;
      const a = tr.t < half ? tr.t / half : 1 - (tr.t - half) / half;
      r.fillScreen(tr.color, Math.min(1, Math.max(0, a)));
    }
  }
  request(op, opts) {
    const fade = opts?.fade ?? 0;
    if (fade > 0 && !this.transition) {
      this.transition = { op, duration: fade, t: 0, color: opts?.color ?? "#000", swapped: false };
      return;
    }
    this.ops.push(op);
    if (!this.engine.loop.running && this.stack.length === 0) this.applyOps();
  }
  applyOps() {
    while (this.ops.length) this.apply(this.ops.shift());
  }
  apply(op) {
    switch (op.kind) {
      case "start":
        while (this.stack.length) this.stack.pop().scene.teardown();
        this.enter(op.scene, op.data);
        break;
      case "push":
        this.current?.onPause();
        this.enter(op.scene, op.data);
        break;
      case "pop": {
        const top = this.stack.pop();
        top?.scene.teardown();
        this.current?.onResume(op.data);
        break;
      }
      case "switch": {
        const top = this.stack.pop();
        top?.scene.teardown();
        this.enter(op.scene, op.data);
        break;
      }
    }
  }
  enter(scene, data) {
    scene.attach(this.engine);
    const entry = { scene, ready: false, error: null };
    this.stack.push(entry);
    const finish = /* @__PURE__ */ __name(() => {
      scene.create(data);
      entry.ready = true;
    }, "finish");
    let result;
    try {
      result = scene.preload();
    } catch (err) {
      entry.error = err;
      console.error(err);
      return;
    }
    if (result instanceof Promise) {
      result.then(finish, (err) => {
        entry.error = err;
        console.error(err);
      });
    } else {
      finish();
    }
  }
  renderLoading(r, entry) {
    const w = r.width;
    const h = r.height;
    if (entry.error) {
      r.text("Failed to load", w / 2, h / 2 - 6, { align: "center", color: "#ff6b6b" });
      r.text(String(entry.error.message ?? entry.error), w / 2, h / 2 + 6, { align: "center", size: 6 });
      return;
    }
    const barW = Math.min(160, w * 0.6);
    r.strokeRect(w / 2 - barW / 2, h / 2 - 4, barW, 8, "#ffffff");
    r.fillRect(w / 2 - barW / 2 + 2, h / 2 - 2, (barW - 4) * this.engine.assets.progress, 4, "#ffffff");
  }
};

// src/core/GameLoop.ts
var GameLoop = class {
  static {
    __name(this, "GameLoop");
  }
  step;
  maxFrameTime;
  /** Multiplies simulated time. 0.5 = slow motion, 0 = frozen (render keeps running). */
  timeScale = 1;
  /** Total simulated time in seconds. */
  elapsed = 0;
  /** Number of fixed steps simulated so far. */
  steps = 0;
  /** Number of frames rendered so far. */
  frames = 0;
  /** Smoothed frames per second, measured from real frame times. */
  fps = 0;
  accumulator = 0;
  rafId = null;
  lastTime = null;
  update;
  render;
  constructor(options) {
    this.step = options.step ?? 1 / 60;
    this.maxFrameTime = options.maxFrameTime ?? 0.25;
    this.update = options.update;
    this.render = options.render;
    if (!(this.step > 0)) throw new Error("GameLoop: step must be positive");
  }
  get running() {
    return this.rafId !== null;
  }
  /**
   * Advances the loop by `frameSeconds` of real time: runs as many fixed updates as fit,
   * then renders once. Returns the number of fixed updates that ran.
   */
  advance(frameSeconds) {
    const frameTime = Math.min(Math.max(frameSeconds, 0), this.maxFrameTime);
    if (frameTime > 0) {
      const instant = 1 / frameTime;
      this.fps = this.fps === 0 ? instant : this.fps + (instant - this.fps) * 0.05;
    }
    this.accumulator += frameTime * this.timeScale;
    let ran = 0;
    while (this.accumulator + 1e-9 >= this.step) {
      this.update(this.step);
      this.accumulator -= this.step;
      this.elapsed += this.step;
      this.steps++;
      ran++;
    }
    if (this.accumulator < 0) this.accumulator = 0;
    this.render(this.accumulator / this.step);
    this.frames++;
    return ran;
  }
  /** Starts driving the loop from `requestAnimationFrame`. */
  start() {
    if (this.running) return;
    const tick = /* @__PURE__ */ __name((now) => {
      const seconds = this.lastTime === null ? 0 : (now - this.lastTime) / 1e3;
      this.lastTime = now;
      this.advance(seconds);
      if (this.rafId !== null) this.rafId = requestAnimationFrame(tick);
    }, "tick");
    this.rafId = requestAnimationFrame(tick);
  }
  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.lastTime = null;
  }
};

// src/core/Engine.ts
var Engine = class {
  static {
    __name(this, "Engine");
  }
  renderer;
  input;
  audio;
  assets;
  scenes;
  loop;
  debug;
  random;
  constructor(options) {
    this.renderer = new Renderer(options);
    this.input = new Input({
      target: this.renderer.canvas,
      toVirtual: /* @__PURE__ */ __name((x, y) => this.renderer.clientToVirtual(x, y), "toVirtual")
    });
    this.audio = new AudioManager();
    this.listenForAudioUnlock();
    this.assets = new Assets(this.audio);
    this.scenes = new SceneManager(this);
    this.debug = new DebugOverlay(this, options.debug ?? false);
    this.random = new Random(options.seed);
    this.loop = new GameLoop({
      step: 1 / (options.stepsPerSecond ?? 60),
      maxFrameTime: options.maxFrameTime,
      update: /* @__PURE__ */ __name((dt) => this.fixedUpdate(dt), "update"),
      render: /* @__PURE__ */ __name((alpha) => this.render(alpha), "render")
    });
  }
  /** Starts the loop, optionally with a first scene. */
  start(scene, data) {
    if (scene) this.scenes.start(scene, data);
    this.loop.start();
    this.renderer.canvas.focus({ preventScroll: true });
    return this;
  }
  /** Stops the loop. Call `start()` to continue. */
  stop() {
    this.loop.stop();
  }
  /** Slow motion / fast forward. 1 = normal speed. */
  get timeScale() {
    return this.loop.timeScale;
  }
  set timeScale(v) {
    this.loop.timeScale = Math.max(0, v);
  }
  /** Releases DOM listeners and audio. */
  destroy() {
    this.stop();
    this.input.detach();
    this.audio.stopMusic();
    void this.audio.ctx?.close();
    this.renderer.destroy();
  }
  /**
   * Browsers only start audio inside a user gesture, and which events count differs
   * (touch devices only accept pointerup/touchend). Try on each until audio is running.
   */
  listenForAudioUnlock() {
    const events = ["pointerdown", "pointerup", "touchend", "keydown"];
    const unlock = /* @__PURE__ */ __name(() => {
      this.audio.unlock();
      if (this.audio.unlocked) for (const type of events) window.removeEventListener(type, unlock, true);
    }, "unlock");
    for (const type of events) window.addEventListener(type, unlock, true);
  }
  fixedUpdate(dt) {
    this.input.beginStep();
    this.debug.update();
    this.scenes.update(dt);
    this.input.endStep();
  }
  render(alpha) {
    this.renderer.beginFrame();
    this.scenes.render(this.renderer, alpha);
    this.debug.render(this.renderer, alpha);
  }
};

// src/core/EventEmitter.ts
var EventEmitter = class {
  static {
    __name(this, "EventEmitter");
  }
  listeners = /* @__PURE__ */ new Map();
  /** Subscribes to an event. Returns a function that unsubscribes. */
  on(event, listener) {
    let set = this.listeners.get(event);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    return () => this.off(event, listener);
  }
  /** Subscribes to the next occurrence of an event only. */
  once(event, listener) {
    const off = this.on(event, (payload) => {
      off();
      listener(payload);
    });
    return off;
  }
  off(event, listener) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener);
    if (set.size === 0) this.listeners.delete(event);
  }
  emit(event, ...args) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of [...set]) listener(args[0]);
  }
  listenerCount(event) {
    return this.listeners.get(event)?.size ?? 0;
  }
  clear() {
    this.listeners.clear();
  }
};

// src/math/Vec2.ts
var Vec2 = class _Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  x;
  y;
  static {
    __name(this, "Vec2");
  }
  static from(v) {
    return new _Vec2(v.x, v.y);
  }
  static fromAngle(radians, length = 1) {
    return new _Vec2(Math.cos(radians) * length, Math.sin(radians) * length);
  }
  static distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  clone() {
    return new _Vec2(this.x, this.y);
  }
  set(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    return this;
  }
  add(v) {
    this.x += v.x;
    this.y += v.y;
    return this;
  }
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }
  scale(s) {
    this.x *= s;
    this.y *= s;
    return this;
  }
  /** Adds `v * s` (a fused multiply-add, handy for integration). */
  addScaled(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    return this;
  }
  dot(v) {
    return this.x * v.x + this.y * v.y;
  }
  /** The z component of the 3D cross product. */
  cross(v) {
    return this.x * v.y - this.y * v.x;
  }
  get length() {
    return Math.hypot(this.x, this.y);
  }
  get lengthSq() {
    return this.x * this.x + this.y * this.y;
  }
  get angle() {
    return Math.atan2(this.y, this.x);
  }
  normalize() {
    const len = this.length;
    if (len > 0) {
      this.x /= len;
      this.y /= len;
    }
    return this;
  }
  /** Clamps the vector's length to at most `max`. */
  limit(max) {
    const lenSq = this.lengthSq;
    if (lenSq > max * max) {
      const s = max / Math.sqrt(lenSq);
      this.x *= s;
      this.y *= s;
    }
    return this;
  }
  rotate(radians) {
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    const x = this.x * c - this.y * s;
    this.y = this.x * s + this.y * c;
    this.x = x;
    return this;
  }
  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    return this;
  }
  equals(v, epsilon = 1e-9) {
    return Math.abs(this.x - v.x) <= epsilon && Math.abs(this.y - v.y) <= epsilon;
  }
  toString() {
    return `Vec2(${this.x}, ${this.y})`;
  }
};

// src/math/Rect.ts
var Rect = class _Rect {
  constructor(x = 0, y = 0, w = 0, h = 0) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }
  x;
  y;
  w;
  h;
  static {
    __name(this, "Rect");
  }
  /** Builds a rect from its center point and full size. */
  static fromCenter(cx, cy, w, h) {
    return new _Rect(cx - w / 2, cy - h / 2, w, h);
  }
  get left() {
    return this.x;
  }
  get right() {
    return this.x + this.w;
  }
  get top() {
    return this.y;
  }
  get bottom() {
    return this.y + this.h;
  }
  get centerX() {
    return this.x + this.w / 2;
  }
  get centerY() {
    return this.y + this.h / 2;
  }
  set(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    return this;
  }
  clone() {
    return new _Rect(this.x, this.y, this.w, this.h);
  }
  contains(px, py) {
    return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
  }
  /** True when the two rects overlap by a non-zero area (touching edges do not count). */
  intersects(o) {
    return this.x < o.x + o.w && this.x + this.w > o.x && this.y < o.y + o.h && this.y + this.h > o.y;
  }
  /** Grows the rect by `dx`/`dy` on every side (negative values shrink it). */
  inflate(dx, dy = dx) {
    this.x -= dx;
    this.y -= dy;
    this.w += dx * 2;
    this.h += dy * 2;
    return this;
  }
  /** The overlapping region of two rects, or null when they do not intersect. */
  intersection(o) {
    const x = Math.max(this.x, o.x);
    const y = Math.max(this.y, o.y);
    const r = Math.min(this.right, o.right);
    const b = Math.min(this.bottom, o.bottom);
    if (r <= x || b <= y) return null;
    return new _Rect(x, y, r - x, b - y);
  }
  /** The smallest rect containing both rects. */
  union(o) {
    const x = Math.min(this.x, o.x);
    const y = Math.min(this.y, o.y);
    return new _Rect(x, y, Math.max(this.right, o.right) - x, Math.max(this.bottom, o.bottom) - y);
  }
};

// src/math/MathUtils.ts
var TAU = Math.PI * 2;
var DEG_TO_RAD = Math.PI / 180;
var RAD_TO_DEG = 180 / Math.PI;
function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
__name(clamp, "clamp");
function damp(current, target, halfLife, dt) {
  if (halfLife <= 0) return target;
  return target + (current - target) * Math.pow(2, -dt / halfLife);
}
__name(damp, "damp");

// src/ecs/World.ts
var Query = class {
  constructor(world, types) {
    this.world = world;
    this.types = types;
  }
  world;
  types;
  static {
    __name(this, "Query");
  }
  entities = /* @__PURE__ */ new Set();
  get size() {
    return this.entities.size;
  }
  [Symbol.iterator]() {
    return this.entities[Symbol.iterator]();
  }
  /** Calls `fn` for every matching entity with its components, in the query's type order. */
  each(fn) {
    const stores = this.types.map((t) => this.world.storeOf(t));
    const comps = new Array(stores.length);
    for (const e of this.entities) {
      let complete = true;
      for (let i = 0; i < stores.length; i++) {
        const c = stores[i].get(e);
        if (c === void 0) {
          complete = false;
          break;
        }
        comps[i] = c;
      }
      if (complete) fn(e, ...comps);
    }
  }
  /** The first matching entity, if any. */
  first() {
    for (const e of this.entities) return e;
    return void 0;
  }
  toArray() {
    return [...this.entities];
  }
  /** @internal */
  matches(entity) {
    for (const t of this.types) if (!this.world.storeOf(t).has(entity)) return false;
    return true;
  }
};
var World = class {
  static {
    __name(this, "World");
  }
  events = new EventEmitter();
  nextId = 1;
  alive = /* @__PURE__ */ new Set();
  stores = /* @__PURE__ */ new Map();
  queries = /* @__PURE__ */ new Map();
  queriesByType = /* @__PURE__ */ new Map();
  typeIds = /* @__PURE__ */ new Map();
  systems = [];
  systemsDirty = false;
  systemOrder = /* @__PURE__ */ new Map();
  systemCounter = 0;
  /** Number of live entities. */
  get entityCount() {
    return this.alive.size;
  }
  /** Creates an entity with the given component instances. */
  create(...components) {
    const id = this.nextId++;
    this.alive.add(id);
    for (const c of components) this.add(id, c);
    this.events.emit("entityCreated", id);
    return id;
  }
  /** Removes an entity and all of its components. Safe to call during iteration or more than once. */
  destroy(entity) {
    if (!this.alive.has(entity)) return;
    this.events.emit("entityDestroyed", entity);
    for (const [type, store] of this.stores) {
      if (store.delete(entity)) this.unindex(entity, type);
    }
    this.alive.delete(entity);
  }
  isAlive(entity) {
    return this.alive.has(entity);
  }
  /** Adds (or replaces) a component. The component's class is its key. */
  add(entity, component) {
    if (!this.alive.has(entity)) throw new Error(`World.add: entity ${entity} is not alive`);
    const type = component.constructor;
    const store = this.storeOf(type);
    const isNew = !store.has(entity);
    store.set(entity, component);
    if (isNew) this.index(entity, type);
    return component;
  }
  remove(entity, type) {
    const store = this.stores.get(type);
    if (!store || !store.delete(entity)) return false;
    this.unindex(entity, type);
    return true;
  }
  get(entity, type) {
    return this.stores.get(type)?.get(entity);
  }
  /** Like `get`, but throws when the component is missing. */
  require(entity, type) {
    const c = this.get(entity, type);
    if (c === void 0) throw new Error(`Entity ${entity} has no ${type.name}`);
    return c;
  }
  has(entity, type) {
    return this.stores.get(type)?.has(entity) ?? false;
  }
  /** Returns a cached live query for entities that have all of `types`. */
  query(...types) {
    if (types.length === 0) throw new Error("World.query needs at least one component type");
    const key = types.map((t) => this.typeId(t)).join(",");
    let q = this.queries.get(key);
    if (q) return q;
    q = new Query(this, types);
    let smallest = types[0];
    for (const t of types) if (this.storeOf(t).size < this.storeOf(smallest).size) smallest = t;
    for (const e of this.storeOf(smallest).keys()) if (q.matches(e)) q.entities.add(e);
    this.register(q, key);
    return q;
  }
  /** All entities that have a component of `type`, with that component. */
  all(type) {
    return this.storeOf(type).entries();
  }
  /** The first entity that has `type`, handy for singletons like the player. */
  first(type) {
    for (const e of this.storeOf(type).keys()) return e;
    return void 0;
  }
  addSystem(system) {
    this.systems.push(system);
    this.systemOrder.set(system, this.systemCounter++);
    this.systemsDirty = true;
    system.init?.(this);
    return system;
  }
  removeSystem(system) {
    const i = this.systems.indexOf(system);
    if (i < 0) return;
    this.systems.splice(i, 1);
    this.systemOrder.delete(system);
    system.dispose?.(this);
  }
  getSystem(type) {
    return this.systems.find((s) => s instanceof type);
  }
  /** Runs every system's `update`, in priority order. */
  update(dt) {
    for (const s of this.sortedSystems()) s.update?.(dt, this);
  }
  /** Runs every system's `render`, in priority order. */
  render(renderer, alpha) {
    for (const s of this.sortedSystems()) s.render?.(renderer, alpha, this);
  }
  /** Destroys every entity and disposes every system. */
  clear() {
    for (const e of [...this.alive]) this.destroy(e);
    for (const s of this.systems) s.dispose?.(this);
    this.systems = [];
    this.systemOrder.clear();
  }
  /** @internal */
  storeOf(type) {
    let store = this.stores.get(type);
    if (!store) {
      store = /* @__PURE__ */ new Map();
      this.stores.set(type, store);
    }
    return store;
  }
  sortedSystems() {
    if (this.systemsDirty) {
      this.systems.sort(
        (a, b) => (a.priority ?? 0) - (b.priority ?? 0) || this.systemOrder.get(a) - this.systemOrder.get(b)
      );
      this.systemsDirty = false;
    }
    return this.systems;
  }
  typeId(type) {
    let id = this.typeIds.get(type);
    if (id === void 0) {
      id = this.typeIds.size;
      this.typeIds.set(type, id);
    }
    return id;
  }
  register(q, key) {
    this.queries.set(key, q);
    for (const t of q.types) {
      let list = this.queriesByType.get(t);
      if (!list) {
        list = [];
        this.queriesByType.set(t, list);
      }
      list.push(q);
    }
  }
  index(entity, type) {
    const list = this.queriesByType.get(type);
    if (!list) return;
    for (const q of list) if (q.matches(entity)) q.entities.add(entity);
  }
  unindex(entity, type) {
    const list = this.queriesByType.get(type);
    if (!list) return;
    for (const q of list) q.entities.delete(entity);
  }
};

// src/anim/Timers.ts
var Timers = class {
  static {
    __name(this, "Timers");
  }
  timers = [];
  /** Total time this timer group has been updated for. */
  time = 0;
  get count() {
    return this.timers.length;
  }
  /** Runs `fn` once after `seconds`. */
  after(seconds, fn) {
    return this.add(seconds, seconds, 0, fn);
  }
  /** Runs `fn` every `seconds`. `times` limits how often (default forever). */
  every(seconds, fn, times = -1) {
    if (!(seconds > 0)) throw new Error("Timers.every: interval must be positive");
    return this.add(seconds, seconds, times === -1 ? -1 : times - 1, fn);
  }
  /** A promise that resolves after `seconds` of game time. */
  wait(seconds) {
    return new Promise((resolve) => this.after(seconds, resolve));
  }
  update(dt) {
    this.time += dt;
    for (const timer of [...this.timers]) {
      if (!timer.active) continue;
      timer.remaining -= dt;
      while (timer.active && timer.remaining <= 1e-9) {
        timer.fn();
        if (timer.repeats === 0) {
          timer.active = false;
        } else {
          if (timer.repeats > 0) timer.repeats--;
          timer.remaining += timer.interval;
        }
      }
    }
    this.timers = this.timers.filter((t) => t.active);
  }
  clear() {
    for (const t of this.timers) t.active = false;
    this.timers = [];
  }
  add(delay, interval, repeats, fn) {
    const timer = { remaining: delay, interval, repeats, fn, active: true };
    this.timers.push(timer);
    return {
      cancel: /* @__PURE__ */ __name(() => {
        timer.active = false;
      }, "cancel"),
      get active() {
        return timer.active;
      }
    };
  }
};

// src/anim/Easing.ts
var c1 = 1.70158;
var c3 = c1 + 1;
var c4 = 2 * Math.PI / 3;
function bounceOut(t) {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
}
__name(bounceOut, "bounceOut");
var Ease = {
  linear: /* @__PURE__ */ __name((t) => t, "linear"),
  quadIn: /* @__PURE__ */ __name((t) => t * t, "quadIn"),
  quadOut: /* @__PURE__ */ __name((t) => 1 - (1 - t) * (1 - t), "quadOut"),
  quadInOut: /* @__PURE__ */ __name((t) => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, "quadInOut"),
  cubicIn: /* @__PURE__ */ __name((t) => t * t * t, "cubicIn"),
  cubicOut: /* @__PURE__ */ __name((t) => 1 - (1 - t) ** 3, "cubicOut"),
  cubicInOut: /* @__PURE__ */ __name((t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, "cubicInOut"),
  sineIn: /* @__PURE__ */ __name((t) => 1 - Math.cos(t * Math.PI / 2), "sineIn"),
  sineOut: /* @__PURE__ */ __name((t) => Math.sin(t * Math.PI / 2), "sineOut"),
  sineInOut: /* @__PURE__ */ __name((t) => -(Math.cos(Math.PI * t) - 1) / 2, "sineInOut"),
  expoOut: /* @__PURE__ */ __name((t) => t === 1 ? 1 : 1 - 2 ** (-10 * t), "expoOut"),
  backIn: /* @__PURE__ */ __name((t) => c3 * t * t * t - c1 * t * t, "backIn"),
  backOut: /* @__PURE__ */ __name((t) => 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2, "backOut"),
  elasticOut: /* @__PURE__ */ __name((t) => t === 0 ? 0 : t === 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1, "elasticOut"),
  bounceOut,
  bounceIn: /* @__PURE__ */ __name((t) => 1 - bounceOut(1 - t), "bounceIn")
};

// src/anim/Tween.ts
var Tween = class {
  constructor(target, to, duration, opts = {}) {
    this.target = target;
    this.to = to;
    this.duration = duration;
    this.opts = opts;
    this.promise = new Promise((r) => this.resolve = r);
    this.elapsed = -(opts.delay ?? 0);
  }
  target;
  to;
  duration;
  opts;
  static {
    __name(this, "Tween");
  }
  elapsed = 0;
  done = false;
  from = {};
  started = false;
  iteration = 0;
  resolve;
  promise;
  /** Advances the tween. Returns true once it has finished. */
  tick(dt) {
    if (this.done) return true;
    this.elapsed += dt;
    if (this.elapsed < 0) return false;
    if (!this.started) {
      this.started = true;
      for (const key of Object.keys(this.to)) this.from[key] = this.target[key];
    }
    const duration = Math.max(this.duration, 1e-9);
    const t = Math.min(this.elapsed / duration, 1);
    const backwards = this.opts.yoyo && this.iteration % 2 === 1;
    const eased = (this.opts.ease ?? Ease.linear)(backwards ? 1 - t : t);
    const target = this.target;
    for (const key of Object.keys(this.to)) {
      const a = this.from[key];
      const b = this.to[key];
      target[key] = a + (b - a) * eased;
    }
    this.opts.onUpdate?.(t);
    if (t >= 1) {
      const repeat = this.opts.repeat ?? 0;
      if (repeat === -1 || this.iteration < repeat) {
        this.iteration++;
        this.elapsed -= duration;
        return false;
      }
      this.finish();
      return true;
    }
    return false;
  }
  /**
   * Stops the tween where it is. With `complete`, jumps to the end values and resolves;
   * without it the tween is abandoned and code awaiting it never resumes (so nothing runs
   * after its scene has gone away).
   */
  stop(complete = false) {
    if (this.done) return;
    if (complete) {
      const target = this.target;
      const backwards = this.opts.yoyo && (this.opts.repeat ?? 0) % 2 === 1;
      for (const key of Object.keys(this.to)) {
        if (!backwards) target[key] = this.to[key];
        else if (key in this.from) target[key] = this.from[key];
      }
      this.finish();
    } else {
      this.done = true;
    }
  }
  then(onfulfilled, onrejected) {
    return this.promise.then(onfulfilled, onrejected);
  }
  finish() {
    this.done = true;
    this.opts.onComplete?.();
    this.resolve();
  }
};
var TweenManager = class {
  static {
    __name(this, "TweenManager");
  }
  tweens = [];
  get count() {
    return this.tweens.length;
  }
  to(target, props, duration, opts) {
    const tween = new Tween(target, props, duration, opts);
    this.tweens.push(tween);
    return tween;
  }
  update(dt) {
    for (const tween of [...this.tweens]) tween.tick(dt);
    this.tweens = this.tweens.filter((t) => !t.done);
  }
  /** Stops every tween on `target`. */
  killTweensOf(target, complete = false) {
    for (const t of this.tweens) if (t.target === target) t.stop(complete);
    this.tweens = this.tweens.filter((t) => !t.done);
  }
  clear() {
    for (const t of this.tweens) t.stop();
    this.tweens = [];
  }
};

// src/render/Camera.ts
var Camera = class {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }
  width;
  height;
  static {
    __name(this, "Camera");
  }
  x = 0;
  y = 0;
  zoom = 1;
  /** World-space rect the view is kept inside, or null for no limit. */
  bounds = null;
  /** Maximum shake offset in pixels at full trauma. */
  maxShake = 6;
  /** Trauma lost per second. */
  shakeDecay = 1.6;
  prevX = 0;
  prevY = 0;
  target = null;
  follow_ = {
    halfLife: 0.1,
    deadzone: null,
    offsetX: 0,
    offsetY: 0
  };
  trauma = 0;
  shakeX = 0;
  shakeY = 0;
  rng = new Random(24301);
  /** Width of the visible world area. */
  get viewWidth() {
    return this.width / this.zoom;
  }
  get viewHeight() {
    return this.height / this.zoom;
  }
  /** The visible world rectangle (ignoring shake). */
  get view() {
    return Rect.fromCenter(this.x, this.y, this.viewWidth, this.viewHeight);
  }
  /** Current shake amount in [0, 1]. */
  get shakeAmount() {
    return this.trauma;
  }
  /** Follows anything with `x`/`y` (such as a Transform). Pass null to stop. */
  follow(target, options = {}) {
    this.target = target;
    this.follow_ = {
      halfLife: options.halfLife ?? 0.1,
      deadzone: options.deadzone ?? null,
      offsetX: options.offsetX ?? 0,
      offsetY: options.offsetY ?? 0
    };
  }
  /** Centers the camera on a point immediately (no smoothing, no interpolation). */
  lookAt(x, y) {
    this.x = x;
    this.y = y;
    this.clampToBounds();
    this.prevX = this.x;
    this.prevY = this.y;
  }
  /** Jumps straight to the follow target, e.g. after a level loads or the player respawns. */
  snapToTarget() {
    if (this.target) this.lookAt(this.target.x + this.follow_.offsetX, this.target.y + this.follow_.offsetY);
  }
  /** Adds trauma in [0, 1]. Shake strength grows with trauma squared, so small hits stay subtle. */
  shake(amount) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }
  /** Advances follow, bounds and shake by one fixed step. */
  update(dt) {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.target) {
      const f = this.follow_;
      const tx = this.target.x + f.offsetX;
      const ty = this.target.y + f.offsetY;
      let goalX = this.x;
      let goalY = this.y;
      if (f.deadzone) {
        const hw = f.deadzone.w / 2;
        const hh = f.deadzone.h / 2;
        if (tx > this.x + hw) goalX = tx - hw;
        else if (tx < this.x - hw) goalX = tx + hw;
        if (ty > this.y + hh) goalY = ty - hh;
        else if (ty < this.y - hh) goalY = ty + hh;
      } else {
        goalX = tx;
        goalY = ty;
      }
      this.x = damp(this.x, goalX, f.halfLife, dt);
      this.y = damp(this.y, goalY, f.halfLife, dt);
    }
    this.clampToBounds();
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.shakeDecay * dt);
      const s = this.trauma * this.trauma * this.maxShake;
      this.shakeX = this.rng.range(-1, 1) * s;
      this.shakeY = this.rng.range(-1, 1) * s;
    } else {
      this.shakeX = this.shakeY = 0;
    }
  }
  /** Interpolated position including shake, used for drawing. */
  renderPosition(alpha) {
    return {
      x: this.prevX + (this.x - this.prevX) * alpha + this.shakeX,
      y: this.prevY + (this.y - this.prevY) * alpha + this.shakeY
    };
  }
  /** Converts a world point to a point in virtual screen pixels. */
  worldToScreen(wx, wy) {
    return {
      x: (wx - this.x) * this.zoom + this.width / 2,
      y: (wy - this.y) * this.zoom + this.height / 2
    };
  }
  /** Converts a point in virtual screen pixels (e.g. the mouse) to world space. */
  screenToWorld(sx, sy) {
    return {
      x: (sx - this.width / 2) / this.zoom + this.x,
      y: (sy - this.height / 2) / this.zoom + this.y
    };
  }
  clampToBounds() {
    const b = this.bounds;
    if (!b) return;
    const hw = this.viewWidth / 2;
    const hh = this.viewHeight / 2;
    this.x = b.w <= hw * 2 ? b.centerX : clamp(this.x, b.x + hw, b.right - hw);
    this.y = b.h <= hh * 2 ? b.centerY : clamp(this.y, b.y + hh, b.bottom - hh);
  }
};

// src/scene/Scene.ts
var Scene = class {
  static {
    __name(this, "Scene");
  }
  world = new World();
  tweens = new TweenManager();
  timers = new Timers();
  camera = new Camera(0, 0);
  /** Draw the scenes underneath this one (overlays, pause menus). */
  transparent = false;
  /** Keep updating the scenes underneath while this one is on top. */
  updateBelow = false;
  /** Clear color for this scene; falls back to the renderer's background. */
  background = null;
  /** Seconds since this scene was created (scaled game time). */
  time = 0;
  engine_ = null;
  /** The engine this scene runs in. Available from `preload`/`create` onwards. */
  get engine() {
    if (!this.engine_) throw new Error(`${this.constructor.name} is not attached to an engine yet`);
    return this.engine_;
  }
  get input() {
    return this.engine.input;
  }
  get audio() {
    return this.engine.audio;
  }
  get assets() {
    return this.engine.assets;
  }
  get scenes() {
    return this.engine.scenes;
  }
  get renderer() {
    return this.engine.renderer;
  }
  /** Virtual screen width. */
  get width() {
    return this.engine.renderer.width;
  }
  get height() {
    return this.engine.renderer.height;
  }
  // ------------------------------------------------------------------ hooks
  /** Queue and await assets here. The scene shows a loading bar until it resolves. */
  preload() {
  }
  /** Build the scene. `data` is whatever was passed to `start`/`push`/`switch`. */
  create(_data) {
  }
  /** Game logic, once per fixed step, before the world's systems run. */
  update(_dt) {
  }
  /** Drawn in screen space before the camera is applied (skies, parallax). */
  renderBackground(_r, _alpha) {
  }
  /** Drawn in world space before the world's systems (tilemaps, level art). */
  renderWorld(_r, _alpha) {
  }
  /** Drawn in screen space after everything else (HUD, menus). */
  renderUI(_r, _alpha) {
  }
  /** Another scene was pushed on top of this one. */
  onPause() {
  }
  /** The scene on top was popped. `data` is what was passed to `pop`. */
  onResume(_data) {
  }
  /** The scene is being removed. The world, tweens and timers are cleared right after. */
  destroy() {
  }
  // ------------------------------------------------------------------ internals
  /** @internal */
  attach(engine2) {
    this.engine_ = engine2;
    this.camera = new Camera(engine2.renderer.width, engine2.renderer.height);
  }
  /** @internal One fixed step. */
  step(dt) {
    for (const [, t] of this.world.all(Transform)) t.snapshot();
    this.time += dt;
    this.update(dt);
    this.world.update(dt);
    this.tweens.update(dt);
    this.timers.update(dt);
    this.camera.update(dt);
  }
  /** @internal */
  draw(r, alpha) {
    this.renderBackground(r, alpha);
    r.withCamera(this.camera, alpha, () => {
      this.renderWorld(r, alpha);
      this.world.render(r, alpha);
    });
    this.renderUI(r, alpha);
  }
  /** @internal */
  teardown() {
    this.destroy();
    this.world.clear();
    this.tweens.clear();
    this.timers.clear();
  }
};

// src/render/components.ts
var Sprite = class {
  constructor(texture, opts = {}) {
    this.texture = texture;
    this.frame = opts.frame ?? 0;
    this.anchorX = opts.anchorX ?? 0.5;
    this.anchorY = opts.anchorY ?? 0.5;
    this.flipX = opts.flipX ?? false;
    this.flipY = opts.flipY ?? false;
    this.alpha = opts.alpha ?? 1;
    this.layer = opts.layer ?? 0;
    this.visible = opts.visible ?? true;
    this.offsetX = opts.offsetX ?? 0;
    this.offsetY = opts.offsetY ?? 0;
  }
  texture;
  static {
    __name(this, "Sprite");
  }
  frame;
  anchorX;
  anchorY;
  flipX;
  flipY;
  alpha;
  layer;
  visible;
  offsetX;
  offsetY;
  /** When set, the sprite is drawn as a flat silhouette of this color (hit flashes). */
  flashColor = null;
};
var Shape = class _Shape {
  constructor(kind, width, height, color, opts = {}) {
    this.kind = kind;
    this.width = width;
    this.height = height;
    this.color = color;
    this.layer = opts.layer ?? 0;
    this.alpha = opts.alpha ?? 1;
    this.visible = opts.visible ?? true;
    this.stroke = opts.stroke ?? null;
    this.lineWidth = opts.lineWidth ?? 1;
  }
  kind;
  width;
  height;
  color;
  static {
    __name(this, "Shape");
  }
  layer;
  alpha;
  visible;
  stroke;
  lineWidth;
  static rect(width, height, color, opts) {
    return new _Shape("rect", width, height, color, opts);
  }
  static circle(radius, color, opts) {
    return new _Shape("circle", radius * 2, radius * 2, color, opts);
  }
};

// src/render/RenderSystem.ts
var RenderSystem = class {
  static {
    __name(this, "RenderSystem");
  }
  priority = 100;
  camera;
  ySort;
  cullMargin;
  /** Entities drawn last frame (after culling). */
  drawn = 0;
  items = [];
  constructor(options = {}) {
    this.camera = options.camera ?? null;
    this.ySort = options.ySort ?? false;
    this.cullMargin = options.cullMargin ?? 32;
  }
  render(renderer, alpha, world) {
    const items = this.items;
    items.length = 0;
    const view = this.camera?.view.inflate(this.cullMargin) ?? null;
    world.query(Transform, Sprite).each((entity, t, sprite) => {
      if (!sprite.visible || sprite.alpha <= 0) return;
      const x = t.renderX(alpha);
      const y = t.renderY(alpha);
      if (view) {
        const r = Math.max(sprite.texture.frameWidth, sprite.texture.frameHeight) * Math.max(Math.abs(t.scaleX), Math.abs(t.scaleY));
        if (x + r < view.left || x - r > view.right || y + r < view.top || y - r > view.bottom) return;
      }
      items.push({ entity, layer: sprite.layer, y, sprite, shape: null, transform: t });
    });
    world.query(Transform, Shape).each((entity, t, shape) => {
      if (!shape.visible || shape.alpha <= 0) return;
      const y = t.renderY(alpha);
      if (view) {
        const x = t.renderX(alpha);
        const r = Math.max(shape.width, shape.height);
        if (x + r < view.left || x - r > view.right || y + r < view.top || y - r > view.bottom) return;
      }
      items.push({ entity, layer: shape.layer, y, sprite: null, shape, transform: t });
    });
    items.sort((a, b) => a.layer - b.layer || (this.ySort ? a.y - b.y : 0) || a.entity - b.entity);
    for (const item of items) {
      const t = item.transform;
      const x = t.renderX(alpha);
      const y = t.renderY(alpha);
      if (item.sprite) {
        const s = item.sprite;
        const tex = s.flashColor ? s.texture.silhouette(s.flashColor) : s.texture;
        renderer.drawTexture(tex, s.frame, x + s.offsetX, y + s.offsetY, {
          anchorX: s.anchorX,
          anchorY: s.anchorY,
          flipX: s.flipX,
          flipY: s.flipY,
          rotation: t.renderRotation(alpha),
          scaleX: t.scaleX,
          scaleY: t.scaleY,
          alpha: s.alpha
        });
      } else if (item.shape) {
        drawShape(renderer, item.shape, x, y, t);
      }
    }
    this.drawn = items.length;
  }
};
function drawShape(renderer, shape, x, y, t) {
  const w = shape.width * t.scaleX;
  const h = shape.height * t.scaleY;
  if (shape.kind === "circle") {
    const r = Math.max(w, h) / 2;
    if (shape.color) renderer.fillCircle(x, y, r, shape.color, shape.alpha);
    if (shape.stroke) renderer.strokeCircle(x, y, r, shape.stroke, shape.lineWidth);
    return;
  }
  if (t.rotation !== 0) {
    const ctx = renderer.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t.rotation);
    if (shape.color) renderer.fillRect(-w / 2, -h / 2, w, h, shape.color, shape.alpha);
    if (shape.stroke) renderer.strokeRect(-w / 2, -h / 2, w, h, shape.stroke, shape.lineWidth);
    ctx.restore();
    return;
  }
  if (shape.color) renderer.fillRect(x - w / 2, y - h / 2, w, h, shape.color, shape.alpha);
  if (shape.stroke) renderer.strokeRect(x - w / 2, y - h / 2, w, h, shape.stroke, shape.lineWidth);
}
__name(drawShape, "drawShape");

// src/physics/Collision.ts
function aabbOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
__name(aabbOverlap, "aabbOverlap");
function aabbPenetration(a, b) {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (overlapX <= 0 || overlapY <= 0) return null;
  if (overlapX < overlapY) {
    const nx = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
    return { nx, ny: 0, depth: overlapX };
  }
  const ny = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1;
  return { nx: 0, ny, depth: overlapY };
}
__name(aabbPenetration, "aabbPenetration");

// src/physics/SpatialHash.ts
var SpatialHash = class _SpatialHash {
  constructor(cellSize = 64) {
    this.cellSize = cellSize;
    if (!(cellSize > 0)) throw new Error("SpatialHash: cellSize must be positive");
  }
  cellSize;
  static {
    __name(this, "SpatialHash");
  }
  cells = /* @__PURE__ */ new Map();
  pool = [];
  clear() {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
      this.pool.push(bucket);
    }
    this.cells.clear();
  }
  insert(item, box) {
    const cs = this.cellSize;
    const x0 = Math.floor(box.x / cs);
    const y0 = Math.floor(box.y / cs);
    const x1 = Math.floor((box.x + box.w) / cs);
    const y1 = Math.floor((box.y + box.h) / cs);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const key = _SpatialHash.key(cx, cy);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = this.pool.pop() ?? [];
          this.cells.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  }
  /** Items whose cells overlap `box` (each at most once). Do a precise test on the results. */
  query(box, out = []) {
    const cs = this.cellSize;
    const x0 = Math.floor(box.x / cs);
    const y0 = Math.floor(box.y / cs);
    const x1 = Math.floor((box.x + box.w) / cs);
    const y1 = Math.floor((box.y + box.h) / cs);
    const seen = /* @__PURE__ */ new Set();
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.cells.get(_SpatialHash.key(cx, cy));
        if (!bucket) continue;
        for (const item of bucket) {
          if (!seen.has(item)) {
            seen.add(item);
            out.push(item);
          }
        }
      }
    }
    return out;
  }
  /** Number of occupied cells (for debugging). */
  get cellCount() {
    return this.cells.size;
  }
  // Packs two signed 26-bit cell coordinates into one safe integer key.
  static key(cx, cy) {
    return (cx + 33554432) * 67108864 + (cy + 33554432);
  }
};

// src/physics/PhysicsSystem.ts
var EPSILON = 1e-6;
var PhysicsSystem = class _PhysicsSystem {
  static {
    __name(this, "PhysicsSystem");
  }
  priority = 0;
  gravityX;
  gravityY;
  tilemap;
  worldBounds;
  events = new EventEmitter();
  hash;
  world = null;
  boxes = /* @__PURE__ */ new Map();
  pairs = /* @__PURE__ */ new Map();
  candidates = [];
  constructor(options = {}) {
    this.gravityX = options.gravityX ?? 0;
    this.gravityY = options.gravityY ?? 0;
    this.tilemap = options.tilemap ?? null;
    this.worldBounds = options.worldBounds ?? null;
    this.hash = new SpatialHash(options.cellSize ?? 64);
  }
  init(world) {
    this.world = world;
  }
  /** World-space box of a collider on an entity at its current position. */
  static boxOf(t, c) {
    return { x: t.x + c.offsetX - c.width / 2, y: t.y + c.offsetY - c.height / 2, w: c.width, h: c.height };
  }
  update(dt, world) {
    this.world = world;
    world.query(Transform, Body).each((e, t, body) => {
      body.resetContacts();
      if (body.type === "static") return;
      body.vx += (body.ax + this.gravityX * body.gravityScale) * dt;
      body.vy += (body.ay + this.gravityY * body.gravityScale) * dt;
      if (body.dragX > 0) body.vx *= Math.exp(-body.dragX * dt);
      if (body.dragY > 0) body.vy *= Math.exp(-body.dragY * dt);
      if (Math.abs(body.vx) > body.maxVx) body.vx = Math.sign(body.vx) * body.maxVx;
      if (Math.abs(body.vy) > body.maxVy) body.vy = Math.sign(body.vy) * body.maxVy;
      let carryX = 0;
      let carryY = 0;
      if (body.ground !== null && body.type === "dynamic") {
        const carrier = world.get(body.ground, Body);
        if (carrier && carrier.type === "kinematic") {
          carryX = carrier.vx * dt;
          carryY = carrier.vy * dt;
        }
      }
      body.ground = null;
      const collider = world.get(e, Collider);
      const useTiles = body.type === "dynamic" && !!collider && collider.collidesWithTiles && !!this.tilemap;
      this.moveAxis(t, body, collider, body.vx * dt + carryX, "x", useTiles);
      this.moveAxis(t, body, collider, body.vy * dt + carryY, "y", useTiles);
      if (this.worldBounds && collider && body.type === "dynamic") this.keepInBounds(t, body, collider, this.worldBounds);
    });
    this.hash.clear();
    this.boxes.clear();
    world.query(Transform, Collider).each((e, t, c) => {
      const box = _PhysicsSystem.boxOf(t, c);
      this.boxes.set(e, box);
      this.hash.insert(e, box);
    });
    const current = /* @__PURE__ */ new Map();
    world.query(Transform, Collider, Body).each((a, ta, ca, ba) => {
      if (ba.type === "static") return;
      this.candidates.length = 0;
      for (const b of this.hash.query(this.boxes.get(a), this.candidates)) {
        if (b === a) continue;
        const bb = world.get(b, Body);
        if (bb && bb.type !== "static" && b < a) continue;
        const cb = world.get(b, Collider);
        const tb = world.get(b, Transform);
        if (!cb || !tb || !Collider.canInteract(ca, cb)) continue;
        const boxA = _PhysicsSystem.boxOf(ta, ca);
        const boxB = _PhysicsSystem.boxOf(tb, cb);
        if (ca.trigger || cb.trigger) {
          if (aabbOverlap(boxA, boxB)) {
            const [x, y] = a < b ? [a, b] : [b, a];
            current.set(`${x},${y}`, { a: x, b: y });
          }
          continue;
        }
        this.separate(a, ta, ba, boxA, b, tb, bb ?? null, boxB);
      }
    });
    for (const [key, pair] of current) {
      this.events.emit(this.pairs.has(key) ? "triggerStay" : "triggerEnter", pair);
    }
    for (const [key, pair] of this.pairs) {
      if (!current.has(key)) this.events.emit("triggerExit", pair);
    }
    this.pairs = current;
  }
  /**
   * Calls `fn(a, b)` when an entity with component `typeA` starts overlapping one with `typeB`
   * (at least one of the two colliders must be a trigger). Returns an unsubscribe function.
   */
  onTriggerEnter(typeA, typeB, fn) {
    return this.events.on("triggerEnter", (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }
  /** Like `onTriggerEnter`, but called every step while the two keep overlapping. */
  onTriggerStay(typeA, typeB, fn) {
    return this.events.on("triggerStay", (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }
  onTriggerExit(typeA, typeB, fn) {
    return this.events.on("triggerExit", (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }
  /**
   * Calls `fn(a, b, nx, ny)` when a solid entity with `typeA` touches one with `typeB`.
   * The normal points from b towards a (e.g. `ny === -1` means a landed on top of b).
   */
  onCollision(typeA, typeB, fn) {
    return this.events.on("collision", (ev) => {
      const w = this.world;
      if (!w) return;
      if (w.has(ev.a, typeA) && w.has(ev.b, typeB)) fn(ev.a, ev.b, ev.nx, ev.ny);
      else if (w.has(ev.b, typeA) && w.has(ev.a, typeB)) fn(ev.b, ev.a, -ev.nx, -ev.ny);
    });
  }
  /** Entities whose colliders overlap a world-space box (as of the last step's broadphase). */
  overlapBox(box, mask = 4294967295) {
    const w = this.world;
    if (!w) return [];
    return this.hash.query(box).filter((e) => {
      const c = w.get(e, Collider);
      const t = w.get(e, Transform);
      return !!c && !!t && (c.layer & mask) !== 0 && aabbOverlap(_PhysicsSystem.boxOf(t, c), box);
    });
  }
  /** Raycast against the tilemap. */
  raycast(x, y, dirX, dirY, maxDistance) {
    return this.tilemap?.raycast(x, y, dirX, dirY, maxDistance) ?? null;
  }
  dispatchTyped(typeA, typeB, ev, fn) {
    const w = this.world;
    if (!w) return;
    if (w.has(ev.a, typeA) && w.has(ev.b, typeB)) fn(ev.a, ev.b);
    else if (w.has(ev.b, typeA) && w.has(ev.a, typeB)) fn(ev.b, ev.a);
  }
  /** Moves along one axis in steps no longer than half a tile, stopping at solid tiles. */
  moveAxis(t, body, c, delta, axis, useTiles) {
    if (delta === 0) return;
    if (!useTiles || !c) {
      t[axis] += delta;
      return;
    }
    const map = this.tilemap;
    const maxStep = Math.max(1, Math.min(map.tileSize, axis === "x" ? c.width : c.height) / 2);
    const steps = Math.ceil(Math.abs(delta) / maxStep);
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      t[axis] += step;
      if (this.resolveTiles(t, body, c, axis, step, map)) break;
    }
  }
  /** Pushes the collider out of solid tiles it moved into. Returns true if it hit something. */
  resolveTiles(t, body, c, axis, step, map) {
    const box = _PhysicsSystem.boxOf(t, c);
    const ts = map.tileSize;
    const x0 = map.toTileX(box.x);
    const x1 = map.toTileX(box.x + box.w - EPSILON);
    const y0 = map.toTileY(box.y);
    const y1 = map.toTileY(box.y + box.h - EPSILON);
    if (axis === "x") {
      const tx = step > 0 ? x1 : x0;
      for (let ty2 = y0; ty2 <= y1; ty2++) {
        if (!map.isSolid(tx, ty2)) continue;
        if (step > 0) {
          t.x -= box.x + box.w - map.toWorldX(tx);
          body.touching.right = true;
        } else {
          t.x += map.toWorldX(tx) + ts - box.x;
          body.touching.left = true;
        }
        body.vx = rebound(body.vx, body.bounce);
        return true;
      }
      return false;
    }
    const ty = step > 0 ? y1 : y0;
    for (let tx = x0; tx <= x1; tx++) {
      let blocks = map.isSolid(tx, ty);
      if (!blocks && step > 0 && map.isOneWay(tx, ty)) {
        blocks = box.y + box.h - step <= map.toWorldY(ty) + EPSILON;
      }
      if (!blocks) continue;
      if (step > 0) {
        t.y -= box.y + box.h - map.toWorldY(ty);
        body.touching.down = true;
      } else {
        t.y += map.toWorldY(ty) + ts - box.y;
        body.touching.up = true;
      }
      body.vy = rebound(body.vy, body.bounce);
      return true;
    }
    return false;
  }
  keepInBounds(t, body, c, bounds) {
    const box = _PhysicsSystem.boxOf(t, c);
    if (box.x < bounds.x) {
      t.x += bounds.x - box.x;
      body.touching.left = true;
      if (body.vx < 0) body.vx = rebound(body.vx, body.bounce);
    } else if (box.x + box.w > bounds.right) {
      t.x -= box.x + box.w - bounds.right;
      body.touching.right = true;
      if (body.vx > 0) body.vx = rebound(body.vx, body.bounce);
    }
    if (box.y < bounds.y) {
      t.y += bounds.y - box.y;
      body.touching.up = true;
      if (body.vy < 0) body.vy = rebound(body.vy, body.bounce);
    } else if (box.y + box.h > bounds.bottom) {
      t.y -= box.y + box.h - bounds.bottom;
      body.touching.down = true;
      if (body.vy > 0) body.vy = rebound(body.vy, body.bounce);
    }
  }
  /** Pushes two solid colliders apart along the axis of least penetration. */
  separate(a, ta, ba, boxA, b, tb, bb, boxB) {
    const pen = aabbPenetration(boxA, boxB);
    if (!pen) return;
    const invA = ba.type === "dynamic" ? 1 / ba.mass : 0;
    const invB = bb && bb.type === "dynamic" ? 1 / bb.mass : 0;
    const total = invA + invB;
    if (total === 0) return;
    const { nx, ny, depth } = pen;
    const shareA = invA / total;
    const shareB = invB / total;
    ta.x += nx * depth * shareA;
    ta.y += ny * depth * shareA;
    tb.x -= nx * depth * shareB;
    tb.y -= ny * depth * shareB;
    if (invA > 0) {
      applyContact(ba, nx, ny, bb);
      if (ny < 0) ba.ground = b;
    }
    if (bb && invB > 0) {
      applyContact(bb, -nx, -ny, ba);
      if (ny > 0) bb.ground = a;
    } else if (bb) {
      markTouching(bb, -nx, -ny);
    }
    this.events.emit("collision", { a, b, nx, ny });
  }
};
function rebound(v, bounce) {
  return bounce > 0 ? -v * bounce : 0;
}
__name(rebound, "rebound");
function markTouching(body, nx, ny) {
  if (ny < 0) body.touching.down = true;
  else if (ny > 0) body.touching.up = true;
  if (nx < 0) body.touching.right = true;
  else if (nx > 0) body.touching.left = true;
}
__name(markTouching, "markTouching");
function applyContact(body, nx, ny, other) {
  markTouching(body, nx, ny);
  const ovx = other ? other.vx : 0;
  const ovy = other ? other.vy : 0;
  if (nx !== 0 && (body.vx - ovx) * nx < 0) body.vx = ovx - (body.vx - ovx) * body.bounce;
  if (ny !== 0 && (body.vy - ovy) * ny < 0) body.vy = ovy - (body.vy - ovy) * body.bounce;
}
__name(applyContact, "applyContact");

// src/particles/Particles.ts
var ParticleSystem = class {
  static {
    __name(this, "ParticleSystem");
  }
  /** Draws after the RenderSystem (100) by default, so effects sit on top of sprites. */
  priority = 110;
  /** Upper bound on live particles; the oldest effects simply stop spawning past it. */
  maxParticles;
  rng;
  live = [];
  pool = [];
  constructor(options = {}) {
    this.maxParticles = options.maxParticles ?? 2e3;
    this.rng = new Random(options.seed);
  }
  get count() {
    return this.live.length;
  }
  emit(x, y, o = {}) {
    const rng = this.rng;
    const pick = /* @__PURE__ */ __name((r, fallback) => r === void 0 ? fallback : typeof r === "number" ? r : rng.range(r[0], r[1]), "pick");
    const count = o.count ?? 10;
    for (let i = 0; i < count && this.live.length < this.maxParticles; i++) {
      const p = this.pool.pop() ?? {};
      const angle = pick(o.angle, rng.range(0, Math.PI * 2));
      const speed = pick(o.speed, 60);
      p.x = x + (o.spreadX ? rng.range(-o.spreadX, o.spreadX) : 0);
      p.y = y + (o.spreadY ? rng.range(-o.spreadY, o.spreadY) : 0);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = p.life = Math.max(1e-3, pick(o.life, 0.5));
      p.size = pick(o.size, 2);
      p.endSize = o.endSize ?? p.size;
      const color = o.color ?? "#ffffff";
      p.color = typeof color === "string" ? color : rng.pick(color);
      p.gravity = o.gravity ?? 0;
      p.drag = o.drag ?? 0;
      p.circle = o.shape === "circle";
      p.fade = o.fade ?? true;
      this.live.push(p);
    }
  }
  update(dt) {
    const live = this.live;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.life -= dt;
      if (p.life <= 0) {
        live[i] = live[live.length - 1];
        live.pop();
        this.pool.push(p);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag > 0) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  render(renderer) {
    for (const p of this.live) {
      const t = 1 - p.life / p.maxLife;
      const size = p.size + (p.endSize - p.size) * t;
      if (size <= 0) continue;
      const alpha = p.fade ? 1 - t : 1;
      if (p.circle) renderer.fillCircle(p.x, p.y, size / 2, p.color, alpha);
      else renderer.fillRect(p.x - size / 2, p.y - size / 2, size, size, p.color, alpha);
    }
  }
  clear() {
    this.pool.push(...this.live);
    this.live.length = 0;
  }
};

// examples/arena/main.ts
var ARENA = new Rect(0, 0, 960, 640);
var COLORS = { floor: "#0d1321", grid: "#18223a", edge: "#3bd6c6", ship: "#3bd6c6", bullet: "#ffe66d", text: "#e8f1ff", dim: "#7d8bb0" };
var Layer = { ship: 1, enemy: 2, bullet: 4 };
var Ship = class {
  static {
    __name(this, "Ship");
  }
  cooldown = 0;
  hp = 5;
  invulnerable = 0;
  aim = new Vec2(1, 0);
};
var KINDS = {
  chaser: { size: 14, speed: 70, hp: 2, color: "#ff5d73", shape: "rect", score: 10 },
  swarm: { size: 8, speed: 115, hp: 1, color: "#ffa552", shape: "circle", score: 5 },
  brute: { size: 26, speed: 38, hp: 8, color: "#b48cff", shape: "rect", score: 40 }
};
var Enemy = class {
  constructor(kind, hp) {
    this.kind = kind;
    this.hp = hp;
  }
  kind;
  hp;
  static {
    __name(this, "Enemy");
  }
};
var Bullet = class {
  static {
    __name(this, "Bullet");
  }
  life = 0.9;
};
var Arena = class _Arena extends Scene {
  static {
    __name(this, "Arena");
  }
  physics;
  particles;
  ship;
  score = 0;
  wave = 0;
  best = 0;
  over = false;
  telegraphs = [];
  create() {
    this.background = COLORS.floor;
    this.physics = this.world.addSystem(new PhysicsSystem({ worldBounds: ARENA, cellSize: 48 }));
    this.world.addSystem(new RenderSystem({ camera: this.camera }));
    this.particles = this.world.addSystem(new ParticleSystem({ maxParticles: 3e3 }));
    try {
      this.best = Number(localStorage.getItem("kiln-arena-best") ?? 0);
    } catch {
      this.best = 0;
    }
    this.ship = this.world.create(
      new Ship(),
      new Transform(ARENA.centerX, ARENA.centerY),
      new Body({ dragX: 8, dragY: 8, maxVx: 220, maxVy: 220 }),
      new Collider(14, 14, { layer: Layer.ship, mask: Layer.enemy }),
      Shape.circle(8, COLORS.ship, { layer: 10 })
    );
    this.physics.onTriggerEnter(Bullet, Enemy, (bullet, enemy) => this.hitEnemy(bullet, enemy));
    this.physics.onCollision(Ship, Enemy, (_s, enemy) => this.hitShip(enemy));
    this.camera.bounds = ARENA.clone().inflate(40);
    this.camera.follow(this.world.require(this.ship, Transform), { halfLife: 0.15 });
    this.camera.snapToTarget();
    this.nextWave();
  }
  update(dt) {
    const input = this.input;
    if (this.over) {
      if (input.isPressed("fire") || input.isPressed("confirm")) this.scenes.start(new _Arena(), void 0, { fade: 0.4 });
      return;
    }
    const ship = this.world.require(this.ship, Ship);
    const t = this.world.require(this.ship, Transform);
    const body = this.world.require(this.ship, Body);
    const move = new Vec2(input.axis("left", "right") + input.stick.x, input.axis("up", "down") + input.stick.y).limit(1);
    body.ax = move.x * 1400;
    body.ay = move.y * 1400;
    const stick = input.rightStick;
    if (Math.hypot(stick.x, stick.y) > 0.3) ship.aim.set(stick.x, stick.y).normalize();
    else {
      const m = this.camera.screenToWorld(input.pointer.x, input.pointer.y);
      ship.aim.set(m.x - t.x, m.y - t.y).normalize();
    }
    t.rotation = ship.aim.angle;
    ship.cooldown -= dt;
    const firing = input.isDown("fire") || Math.hypot(stick.x, stick.y) > 0.3;
    if (firing && ship.cooldown <= 0) {
      ship.cooldown = 0.11;
      this.fire(t, ship.aim);
    }
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    const shape = this.world.require(this.ship, Shape);
    shape.alpha = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 20) % 2 ? 0.3 : 1;
    this.world.query(Enemy, Transform, Body).each((_e, enemy, et, eb) => {
      const k = KINDS[enemy.kind];
      const dir = new Vec2(t.x - et.x, t.y - et.y).normalize();
      eb.vx += (dir.x * k.speed - eb.vx) * Math.min(1, dt * 4);
      eb.vy += (dir.y * k.speed - eb.vy) * Math.min(1, dt * 4);
    });
    this.world.query(Bullet, Transform).each((e, b, bt) => {
      b.life -= dt;
      if (b.life <= 0 || !ARENA.contains(bt.x, bt.y)) this.world.destroy(e);
    });
    if (this.world.query(Enemy).size === 0 && this.telegraphs.length === 0 && !this.timers.count) {
      this.timers.after(1.2, () => this.nextWave());
    }
  }
  fire(t, aim) {
    const spread = (this.engine.random.next() - 0.5) * 0.08;
    const dir = aim.clone().rotate(spread);
    this.world.create(
      new Bullet(),
      new Transform(t.x + dir.x * 12, t.y + dir.y * 12),
      new Body({ vx: dir.x * 520, vy: dir.y * 520, type: "kinematic" }),
      new Collider(6, 6, { trigger: true, layer: Layer.bullet, mask: Layer.enemy }),
      Shape.circle(2.5, COLORS.bullet, { layer: 5 })
    );
    this.audio.play("laser", { volume: 0.35, rateVariance: 0.08 });
  }
  nextWave() {
    this.wave++;
    const rng = this.engine.random;
    const count = 4 + this.wave * 3;
    for (let i = 0; i < count; i++) {
      const kind = this.wave >= 3 && rng.chance(0.12) ? "brute" : rng.chance(0.4) ? "swarm" : "chaser";
      const ship = this.world.require(this.ship, Transform);
      let x = 0;
      let y = 0;
      do {
        x = rng.range(ARENA.x + 30, ARENA.right - 30);
        y = rng.range(ARENA.y + 30, ARENA.bottom - 30);
      } while (Math.hypot(x - ship.x, y - ship.y) < 160);
      this.telegraph(x, y, kind, rng.range(0, 0.8));
    }
  }
  /** Shows a shrinking ring, then spawns the enemy inside it. */
  telegraph(x, y, kind, delay) {
    const ring = { x, y, r: 30, alpha: 0 };
    this.telegraphs.push(ring);
    this.tweens.to(ring, { r: KINDS[kind].size / 2, alpha: 1 }, 0.6, { delay, ease: Ease.quadIn }).then(() => {
      this.telegraphs.splice(this.telegraphs.indexOf(ring), 1);
      if (this.over) return;
      const k = KINDS[kind];
      const e = this.world.create(
        new Enemy(kind, k.hp),
        new Transform(x, y, 0, 0.2, 0.2),
        new Body({ mass: k.size / 10 }),
        new Collider(k.size, k.size, { layer: Layer.enemy, mask: Layer.enemy | Layer.ship | Layer.bullet }),
        k.shape === "rect" ? Shape.rect(k.size, k.size, k.color, { layer: 6 }) : Shape.circle(k.size / 2, k.color, { layer: 6 })
      );
      this.tweens.to(this.world.require(e, Transform), { scaleX: 1, scaleY: 1 }, 0.25, { ease: Ease.backOut });
    });
  }
  hitEnemy(bullet, enemy) {
    const e = this.world.get(enemy, Enemy);
    const bt = this.world.get(bullet, Transform);
    if (!e || !bt) return;
    this.world.destroy(bullet);
    e.hp--;
    const et = this.world.require(enemy, Transform);
    const k = KINDS[e.kind];
    this.particles.emit(bt.x, bt.y, { count: 4, speed: [40, 120], life: [0.1, 0.3], color: [COLORS.bullet, "#ffffff"], size: 2 });
    if (e.hp > 0) {
      const eb = this.world.require(enemy, Body);
      const push = new Vec2(et.x - bt.x, et.y - bt.y).normalize().scale(120 / (k.size / 10));
      eb.vx += push.x;
      eb.vy += push.y;
      et.scaleX = et.scaleY = 1.25;
      this.tweens.to(et, { scaleX: 1, scaleY: 1 }, 0.12);
      this.audio.play("blip", { volume: 0.3, rate: 1.6 });
      return;
    }
    this.world.destroy(enemy);
    this.score += k.score;
    this.camera.shake(e.kind === "brute" ? 0.45 : 0.15);
    this.audio.play(e.kind === "brute" ? "explosion" : "pop", { volume: 0.5, rateVariance: 0.1 });
    this.particles.emit(et.x, et.y, {
      count: e.kind === "brute" ? 60 : 18,
      speed: [40, e.kind === "brute" ? 260 : 160],
      life: [0.3, 0.8],
      size: [2, 4],
      endSize: 0,
      color: [k.color, "#ffffff"],
      drag: 3
    });
  }
  hitShip(enemy) {
    const ship = this.world.require(this.ship, Ship);
    if (ship.invulnerable > 0 || this.over) return;
    ship.hp--;
    ship.invulnerable = 1.2;
    const t = this.world.require(this.ship, Transform);
    const et = this.world.require(enemy, Transform);
    const b = this.world.require(this.ship, Body);
    const away = new Vec2(t.x - et.x, t.y - et.y).normalize().scale(380);
    b.vx = away.x;
    b.vy = away.y;
    this.camera.shake(0.6);
    this.audio.play("hurt");
    this.particles.emit(t.x, t.y, { count: 24, speed: [60, 200], life: [0.3, 0.7], color: [COLORS.ship, "#ffffff"], size: 3, drag: 2 });
    if (ship.hp <= 0) this.gameOver();
  }
  gameOver() {
    this.over = true;
    const t = this.world.require(this.ship, Transform);
    this.particles.emit(t.x, t.y, { count: 120, speed: [40, 320], life: [0.5, 1.4], color: [COLORS.ship, "#ffffff", COLORS.bullet], size: [2, 5], endSize: 0, drag: 2 });
    this.world.destroy(this.ship);
    this.audio.play("explosion");
    this.camera.follow(null);
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem("kiln-arena-best", String(this.best));
      } catch {
      }
    }
  }
  renderWorld(r) {
    const view = this.camera.view;
    const step = 40;
    for (let x = Math.ceil(view.left / step) * step; x < view.right; x += step) {
      if (x >= ARENA.x && x <= ARENA.right) r.line(x, Math.max(ARENA.y, view.top), x, Math.min(ARENA.bottom, view.bottom), COLORS.grid);
    }
    for (let y = Math.ceil(view.top / step) * step; y < view.bottom; y += step) {
      if (y >= ARENA.y && y <= ARENA.bottom) r.line(Math.max(ARENA.x, view.left), y, Math.min(ARENA.right, view.right), y, COLORS.grid);
    }
    r.strokeRect(ARENA.x - 2, ARENA.y - 2, ARENA.w + 4, ARENA.h + 4, COLORS.edge, 2);
    for (const ring of this.telegraphs) {
      r.ctx.globalAlpha = ring.alpha;
      r.strokeCircle(ring.x, ring.y, ring.r, "#ff5d73", 1.5);
      r.ctx.globalAlpha = 1;
    }
    if (!this.over && this.world.isAlive(this.ship)) {
      const t = this.world.require(this.ship, Transform);
      const aim = this.world.require(this.ship, Ship).aim;
      r.line(t.x + aim.x * 11, t.y + aim.y * 11, t.x + aim.x * 20, t.y + aim.y * 20, "#ffffff", 2);
    }
  }
  renderUI(r) {
    const text = { font: "ui-monospace, monospace", size: 12, color: COLORS.text, bold: true };
    r.text(`score ${this.score}`, 12, 10, text);
    r.text(`wave ${this.wave}`, this.width / 2, 10, { ...text, align: "center" });
    r.text(`best ${Math.max(this.best, this.score)}`, this.width - 12, 10, { ...text, align: "right", color: COLORS.dim });
    const hp = this.world.get(this.ship, Ship)?.hp ?? 0;
    for (let i = 0; i < 5; i++) r.fillRect(12 + i * 12, 28, 9, 5, i < hp ? COLORS.ship : "#26324d");
    if (this.over) {
      r.fillScreen("#000000", 0.5);
      r.text("game over", this.width / 2, this.height / 2 - 20, { ...text, size: 28, align: "center" });
      r.text("click or press space to play again", this.width / 2, this.height / 2 + 18, { ...text, color: COLORS.dim, align: "center" });
    } else if (this.time < 4) {
      r.text("wasd move \xB7 mouse aim \xB7 hold click to fire", this.width / 2, this.height - 22, {
        ...text,
        color: COLORS.dim,
        align: "center",
        alpha: Math.min(1, 4 - this.time)
      });
    }
  }
};
var engine = new Engine({
  width: 480,
  height: 270,
  parent: document.getElementById("game"),
  pixelArt: false,
  background: "#070b14"
});
engine.input.bindAll({
  left: ["KeyA", "ArrowLeft", "PadLeft"],
  right: ["KeyD", "ArrowRight", "PadRight"],
  up: ["KeyW", "ArrowUp", "PadUp"],
  down: ["KeyS", "ArrowDown", "PadDown"],
  fire: ["Mouse0", "Space", "PadRT"],
  confirm: ["Enter", "PadA", "PadStart"]
});
engine.audio.defineAll({
  laser: Sfx.laser,
  blip: Sfx.blip,
  hurt: Sfx.hurt,
  explosion: Sfx.explosion,
  pop: { wave: "noise", freq: [900, 200], duration: 0.15, volume: 0.25 }
});
engine.start(new Arena());
window.engine = engine;
//# sourceMappingURL=main.js.map
