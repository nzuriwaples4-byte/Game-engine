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
  static fromPixels(art2, palette, scale = 1) {
    const frames = parsePixelArt(art2);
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
function parsePixelArt(art2) {
  if (typeof art2 === "string") {
    const frames = [];
    let current = [];
    for (const raw of art2.split("\n")) {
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
  if (art2.length === 0) throw new Error("Texture.fromPixels: empty art");
  return typeof art2[0] === "string" ? [art2] : art2;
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
          const body2 = scene.world.get(e, Body);
          const color = c.trigger ? "#ffd84a" : !body2 || body2.type === "static" ? "#4aa8ff" : body2.type === "kinematic" ? "#c77dff" : "#5dff8a";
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
function approach(current, target, maxDelta) {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}
__name(approach, "approach");
function wrap(value, min, max) {
  const range = max - min;
  return ((value - min) % range + range) % range + min;
}
__name(wrap, "wrap");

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
    world.query(Transform, Body).each((e, t, body2) => {
      body2.resetContacts();
      if (body2.type === "static") return;
      body2.vx += (body2.ax + this.gravityX * body2.gravityScale) * dt;
      body2.vy += (body2.ay + this.gravityY * body2.gravityScale) * dt;
      if (body2.dragX > 0) body2.vx *= Math.exp(-body2.dragX * dt);
      if (body2.dragY > 0) body2.vy *= Math.exp(-body2.dragY * dt);
      if (Math.abs(body2.vx) > body2.maxVx) body2.vx = Math.sign(body2.vx) * body2.maxVx;
      if (Math.abs(body2.vy) > body2.maxVy) body2.vy = Math.sign(body2.vy) * body2.maxVy;
      let carryX = 0;
      let carryY = 0;
      if (body2.ground !== null && body2.type === "dynamic") {
        const carrier = world.get(body2.ground, Body);
        if (carrier && carrier.type === "kinematic") {
          carryX = carrier.vx * dt;
          carryY = carrier.vy * dt;
        }
      }
      body2.ground = null;
      const collider = world.get(e, Collider);
      const useTiles = body2.type === "dynamic" && !!collider && collider.collidesWithTiles && !!this.tilemap;
      this.moveAxis(t, body2, collider, body2.vx * dt + carryX, "x", useTiles);
      this.moveAxis(t, body2, collider, body2.vy * dt + carryY, "y", useTiles);
      if (this.worldBounds && collider && body2.type === "dynamic") this.keepInBounds(t, body2, collider, this.worldBounds);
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
  moveAxis(t, body2, c, delta, axis, useTiles) {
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
      if (this.resolveTiles(t, body2, c, axis, step, map)) break;
    }
  }
  /** Pushes the collider out of solid tiles it moved into. Returns true if it hit something. */
  resolveTiles(t, body2, c, axis, step, map) {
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
          body2.touching.right = true;
        } else {
          t.x += map.toWorldX(tx) + ts - box.x;
          body2.touching.left = true;
        }
        body2.vx = rebound(body2.vx, body2.bounce);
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
        body2.touching.down = true;
      } else {
        t.y += map.toWorldY(ty) + ts - box.y;
        body2.touching.up = true;
      }
      body2.vy = rebound(body2.vy, body2.bounce);
      return true;
    }
    return false;
  }
  keepInBounds(t, body2, c, bounds) {
    const box = _PhysicsSystem.boxOf(t, c);
    if (box.x < bounds.x) {
      t.x += bounds.x - box.x;
      body2.touching.left = true;
      if (body2.vx < 0) body2.vx = rebound(body2.vx, body2.bounce);
    } else if (box.x + box.w > bounds.right) {
      t.x -= box.x + box.w - bounds.right;
      body2.touching.right = true;
      if (body2.vx > 0) body2.vx = rebound(body2.vx, body2.bounce);
    }
    if (box.y < bounds.y) {
      t.y += bounds.y - box.y;
      body2.touching.up = true;
      if (body2.vy < 0) body2.vy = rebound(body2.vy, body2.bounce);
    } else if (box.y + box.h > bounds.bottom) {
      t.y -= box.y + box.h - bounds.bottom;
      body2.touching.down = true;
      if (body2.vy > 0) body2.vy = rebound(body2.vy, body2.bounce);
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
function markTouching(body2, nx, ny) {
  if (ny < 0) body2.touching.down = true;
  else if (ny > 0) body2.touching.up = true;
  if (nx < 0) body2.touching.right = true;
  else if (nx > 0) body2.touching.left = true;
}
__name(markTouching, "markTouching");
function applyContact(body2, nx, ny, other) {
  markTouching(body2, nx, ny);
  const ovx = other ? other.vx : 0;
  const ovy = other ? other.vy : 0;
  if (nx !== 0 && (body2.vx - ovx) * nx < 0) body2.vx = ovx - (body2.vx - ovx) * body2.bounce;
  if (ny !== 0 && (body2.vy - ovy) * ny < 0) body2.vy = ovy - (body2.vy - ovy) * body2.bounce;
}
__name(applyContact, "applyContact");

// src/tilemap/Tilemap.ts
var Tilemap = class _Tilemap {
  static {
    __name(this, "Tilemap");
  }
  width;
  height;
  tileSize;
  data;
  solid;
  oneWay;
  tileset;
  colors;
  x;
  y;
  /** When true, everything outside the map counts as solid. Default false. */
  boundsSolid = false;
  constructor(options) {
    this.width = options.width;
    this.height = options.height;
    this.tileSize = options.tileSize;
    this.data = options.data ? [...options.data] : new Array(this.width * this.height).fill(0);
    if (this.data.length !== this.width * this.height) {
      throw new Error(`Tilemap: data has ${this.data.length} entries, expected ${this.width * this.height}`);
    }
    this.solid = new Set(options.solid ?? []);
    this.oneWay = new Set(options.oneWay ?? []);
    this.tileset = options.tileset ?? null;
    this.colors = options.colors ?? {};
    this.x = options.x ?? 0;
    this.y = options.y ?? 0;
  }
  /**
   * Builds a map from ASCII rows. `legend` maps characters to tile ids; characters
   * not in the legend (such as spawn markers) become empty tiles and can be found
   * with the returned `markers`.
   *
   * ```ts
   * const { map, markers } = Tilemap.fromStrings([
   *   '#........#',
   *   '#..P...C.#',
   *   '##########',
   * ], { '#': 1 }, { tileSize: 16, solid: [1] });
   * markers.P; // [{ tx: 3, ty: 1, x: 56, y: 24, id: 0 }]
   * ```
   */
  static fromStrings(rows, legend, options) {
    const height = rows.length;
    const width = Math.max(0, ...rows.map((r) => r.length));
    const data = new Array(width * height).fill(0);
    const markers = {};
    const ts = options.tileSize;
    const ox = options.x ?? 0;
    const oy = options.y ?? 0;
    rows.forEach((row, ty) => {
      for (let tx = 0; tx < width; tx++) {
        const ch = row[tx] ?? " ";
        const id = legend[ch];
        if (id !== void 0) {
          data[ty * width + tx] = id;
        } else if (ch !== "." && ch !== " ") {
          (markers[ch] ??= []).push({ tx, ty, id: 0, x: ox + (tx + 0.5) * ts, y: oy + (ty + 0.5) * ts });
        }
      }
    });
    return { map: new _Tilemap({ ...options, width, height, data }), markers };
  }
  /** Width of the map in world pixels. */
  get pixelWidth() {
    return this.width * this.tileSize;
  }
  get pixelHeight() {
    return this.height * this.tileSize;
  }
  get bounds() {
    return new Rect(this.x, this.y, this.pixelWidth, this.pixelHeight);
  }
  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }
  /** Tile id at a tile coordinate (0 outside the map). */
  get(tx, ty) {
    return this.inBounds(tx, ty) ? this.data[ty * this.width + tx] : 0;
  }
  set(tx, ty, id) {
    if (this.inBounds(tx, ty)) this.data[ty * this.width + tx] = id;
  }
  /** Converts a world x to a tile column. */
  toTileX(worldX) {
    return Math.floor((worldX - this.x) / this.tileSize);
  }
  toTileY(worldY) {
    return Math.floor((worldY - this.y) / this.tileSize);
  }
  /** World x of a tile column's left edge. */
  toWorldX(tx) {
    return this.x + tx * this.tileSize;
  }
  toWorldY(ty) {
    return this.y + ty * this.tileSize;
  }
  isSolid(tx, ty) {
    if (!this.inBounds(tx, ty)) return this.boundsSolid;
    return this.solid.has(this.data[ty * this.width + tx]);
  }
  isOneWay(tx, ty) {
    return this.inBounds(tx, ty) && this.oneWay.has(this.data[ty * this.width + tx]);
  }
  /** Tile id at a world position. */
  getAt(worldX, worldY) {
    return this.get(this.toTileX(worldX), this.toTileY(worldY));
  }
  isSolidAt(worldX, worldY) {
    return this.isSolid(this.toTileX(worldX), this.toTileY(worldY));
  }
  /** Calls `fn` for every tile coordinate touched by a world-space rect. */
  forEachIn(rect, fn) {
    const x0 = this.toTileX(rect.x);
    const y0 = this.toTileY(rect.y);
    const x1 = this.toTileX(rect.right - 1e-6);
    const y1 = this.toTileY(rect.bottom - 1e-6);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) fn(tx, ty, this.get(tx, ty));
  }
  /** True when any solid tile overlaps the rect. */
  overlapsSolid(rect) {
    let hit = false;
    this.forEachIn(rect, (tx, ty) => {
      if (!hit && this.isSolid(tx, ty)) hit = true;
    });
    return hit;
  }
  /** Every tile with the given id. */
  findAll(id) {
    const out = [];
    for (let ty = 0; ty < this.height; ty++) {
      for (let tx = 0; tx < this.width; tx++) {
        if (this.data[ty * this.width + tx] === id) {
          out.push({ tx, ty, id, x: this.toWorldX(tx) + this.tileSize / 2, y: this.toWorldY(ty) + this.tileSize / 2 });
        }
      }
    }
    return out;
  }
  /**
   * Casts a ray against solid tiles (DDA grid traversal). Returns the first solid tile hit
   * within `maxDistance`, or null. Handy for line of sight, lasers and ground checks.
   */
  raycast(x, y, dirX, dirY, maxDistance) {
    const len = Math.hypot(dirX, dirY);
    if (len === 0) return null;
    const dx = dirX / len;
    const dy = dirY / len;
    const ts = this.tileSize;
    let tx = this.toTileX(x);
    let ty = this.toTileY(y);
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? ts / Math.abs(dx) : Infinity;
    const tDeltaY = stepY !== 0 ? ts / Math.abs(dy) : Infinity;
    const nextEdgeX = this.toWorldX(tx + (stepX > 0 ? 1 : 0));
    const nextEdgeY = this.toWorldY(ty + (stepY > 0 ? 1 : 0));
    let tMaxX = stepX !== 0 ? (nextEdgeX - x) / dx : Infinity;
    let tMaxY = stepY !== 0 ? (nextEdgeY - y) / dy : Infinity;
    let distance = 0;
    let normalX = 0;
    let normalY = 0;
    while (distance <= maxDistance) {
      if (this.isSolid(tx, ty)) {
        return {
          tx,
          ty,
          id: this.get(tx, ty),
          x: this.toWorldX(tx) + ts / 2,
          y: this.toWorldY(ty) + ts / 2,
          distance,
          normalX,
          normalY
        };
      }
      if (tMaxX < tMaxY) {
        distance = tMaxX;
        tMaxX += tDeltaX;
        tx += stepX;
        normalX = -stepX;
        normalY = 0;
      } else {
        distance = tMaxY;
        tMaxY += tDeltaY;
        ty += stepY;
        normalX = 0;
        normalY = -stepY;
      }
      if (!this.boundsSolid && (stepX > 0 && tx >= this.width || stepX < 0 && tx < 0 || stepY > 0 && ty >= this.height || stepY < 0 && ty < 0)) {
        return null;
      }
    }
    return null;
  }
  /** Draws the tiles visible in `view` (world space; usually `camera.view`). */
  render(renderer, view) {
    const ts = this.tileSize;
    const x0 = Math.max(0, view ? this.toTileX(view.left) : 0);
    const y0 = Math.max(0, view ? this.toTileY(view.top) : 0);
    const x1 = Math.min(this.width - 1, view ? this.toTileX(view.right) : this.width - 1);
    const y1 = Math.min(this.height - 1, view ? this.toTileY(view.bottom) : this.height - 1);
    const tileset = this.tileset;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const id = this.data[ty * this.width + tx];
        if (id === 0) continue;
        const wx = this.x + tx * ts;
        const wy = this.y + ty * ts;
        if (tileset && tileset.frames[id - 1]) {
          renderer.drawTexture(tileset, id - 1, wx, wy, { anchorX: 0, anchorY: 0 });
        } else {
          const color = this.colors[id];
          if (color) renderer.fillRect(wx, wy, ts, ts, color);
        }
      }
    }
  }
};

// src/anim/Animator.ts
var Animator = class {
  constructor(clips, initial) {
    this.clips = clips;
    const first = initial ?? Object.keys(clips)[0];
    if (!first || !clips[first]) throw new Error("Animator: needs at least one clip");
    this.current = first;
  }
  clips;
  static {
    __name(this, "Animator");
  }
  current;
  frameIndex = 0;
  time = 0;
  playing = true;
  /** Playback speed multiplier. */
  speed = 1;
  /** Called when a non-looping clip reaches its last frame. */
  onComplete = null;
  get clip() {
    return this.clips[this.current];
  }
  /** The texture frame to show right now. */
  get frame() {
    const frames = this.clip.frames;
    return frames[Math.min(this.frameIndex, frames.length - 1)] ?? 0;
  }
  /** True when a non-looping clip has played to the end. */
  get finished() {
    const clip = this.clip;
    return clip.loop === false && this.frameIndex >= clip.frames.length - 1 && !this.playing;
  }
  /** Switches clips. Does nothing if `name` is already playing, unless `restart` is set. */
  play(name, restart = false) {
    if (!this.clips[name]) throw new Error(`Animator: unknown clip "${name}"`);
    if (name === this.current && !restart && (this.playing || this.clip.loop === false)) return;
    this.current = name;
    this.frameIndex = 0;
    this.time = 0;
    this.playing = true;
  }
  update(dt) {
    if (!this.playing) return;
    const clip = this.clip;
    const fps = clip.fps ?? 10;
    if (fps <= 0 || clip.frames.length <= 1) return;
    this.time += dt * this.speed;
    const frameTime = 1 / fps;
    while (this.time >= frameTime) {
      this.time -= frameTime;
      if (this.frameIndex < clip.frames.length - 1) {
        this.frameIndex++;
      } else if (clip.loop === false) {
        this.playing = false;
        this.time = 0;
        this.onComplete?.(this.current);
        return;
      } else {
        this.frameIndex = 0;
      }
    }
  }
};
var AnimationSystem = class {
  static {
    __name(this, "AnimationSystem");
  }
  priority = 50;
  update(dt, world) {
    world.query(Animator, Sprite).each((_e, animator, sprite) => {
      animator.update(dt);
      sprite.frame = animator.frame;
    });
  }
};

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

// examples/platformer/art.ts
var C = {
  sky0: "#140b17",
  sky1: "#2a1322",
  glow: "#5c2229",
  farRock: "#26142a",
  midRock: "#1b0e1d",
  stone: "#4a2c3d",
  stoneLight: "#61394f",
  stoneDark: "#2c1825",
  moss: "#ff8a3d",
  mossLight: "#ffc94a",
  ember: "#ff6a2a",
  gold: "#ffd25a",
  white: "#fff4d6",
  ink: "#1a0d14",
  teal: "#3bd6c6",
  heart: "#ff4f5e"
};
var P = { o: "#5a1a0e", r: C.ember, y: "#ffb43a", w: C.white, e: "#2a0e08" };
var tipIdleA = [".....o......", ".....oo.....", "....oro.....", "....oryo....", "...orryo...."];
var tipIdleB = ["......o.....", ".....oo.....", ".....oro....", "....oyro....", "....oyrro..."];
var tipRun = ["...o........", "...oo.......", "...oro......", "...oryo.....", "...orryo...."];
var tipJump = [".....o......", ".....o......", "....oro.....", "....oryo....", "...orryo...."];
var body = [
  "..orryyro...",
  "..oryyyyro..",
  ".orryywyyro.",
  ".oryewweyro.",
  ".oryewweyro.",
  ".orryyyyyro.",
  "..orryyyro.."
];
var feetStand = ["...oooooo...", "...oo..oo..."];
var feetRunA = ["...oooooo...", "..oo....oo.."];
var feetRunB = ["...oooooo...", "....oooo...."];
var feetJump = ["...oooooo...", "....o..o...."];
var feetFall = ["...oooooo...", "..o......o.."];
function playerTexture() {
  return Texture.fromPixels(
    [
      [...tipIdleA, ...body, ...feetStand],
      [...tipIdleB, ...body, ...feetStand],
      [...tipRun, ...body, ...feetRunA],
      [...tipRun, ...body, ...feetRunB],
      [...tipRun, ...body, ...feetStand],
      [...tipJump, ...body, ...feetJump],
      [...tipIdleA, ...body, ...feetFall]
    ],
    P
  );
}
__name(playerTexture, "playerTexture");
function blobTexture() {
  return Texture.fromPixels(
    `
    .....dddd.....
    ...ddsshhdd...
    ..dsssshhsssd.
    .dsswwsssswwsd
    .dsswpsssswpsd
    dssssssssssssd
    dssssssmmssssd
    dssssssssssssd
    .dssssssssssd.
    ..dddddddddd..

    ..............
    .....dddd.....
    ..dddsshhddd..
    .dsswwsssswwsd
    .dsswpsssswpsd
    dssssssssssssd
    dssssssmmssssd
    dssssssssssssd
    dssssssssssssd
    .dddddddddddd.
    `,
    { d: "#120c17", s: "#2f2838", h: "#4a4157", w: "#f4eee8", p: "#120c17", m: "#120c17" }
  );
}
__name(blobTexture, "blobTexture");
function sparkTexture() {
  return Texture.fromPixels(
    `
    ....w....
    ...wyw...
    ..wyyyw..
    .wyyoyyw.
    ..wyyyw..
    ...wyw...
    ....w....

    ....w....
    ....w....
    ...wyw...
    ...yoy...
    ...wyw...
    ....w....
    ....w....

    ....w....
    ....w....
    ....y....
    ....o....
    ....y....
    ....w....
    ....w....
    `,
    { w: "#fff8d8", y: C.gold, o: "#ff9a3a" }
  );
}
__name(sparkTexture, "sparkTexture");
function heartTexture() {
  return Texture.fromPixels(
    `
    .hh.hh.
    hwhhhhh
    hhhhhhh
    .hhhhh.
    ..hhh..
    ...h...

    .kk.kk.
    k..k..k
    k.....k
    .k...k.
    ..k.k..
    ...k...
    `,
    { h: C.heart, w: "#ffc2c7", k: "#7a4a5a" }
  );
}
__name(heartTexture, "heartTexture");
function padTexture() {
  return Texture.fromPixels(
    `
    .....cccccc.....
    ...ccccddcccc...
    ..ccdccccccdccc.
    .cccccccccccccc.
    cccccccccccccccc
    .uuuuuuuuuuuuuu.
    ......ssss......
    ......ssss......
    .....ssssss.....
    .....ssssss.....

    ................
    ................
    ................
    ....cccccccc....
    .cccddcccccddccc
    cccccccccccccccc
    .uuuuuuuuuuuuuu.
    ......ssss......
    .....ssssss.....
    .....ssssss.....
    `,
    { c: C.teal, d: "#c4fff7", u: "#1d6f78", s: "#d9c9b6" }
  );
}
__name(padTexture, "padTexture");
function lanternTexture() {
  const post = ["...pp...", "...pp...", "...pp...", "...pp...", "...pp...", "...pp...", "...pp...", "..pppp.."];
  return Texture.fromPixels(
    [
      ["...kk...", "..kkkk..", ".kggggk.", ".kggggk.", ".kggggk.", "..kkkk..", "...kk...", "...pp...", ...post],
      ["...kk...", "..kkkk..", ".kllllk.", ".klwwlk.", ".kllllk.", "..kkkk..", "...kk...", "...pp...", ...post]
    ],
    { k: "#20151f", g: "#3a3346", l: C.gold, w: C.white, p: "#5a4a5e" }
  );
}
__name(lanternTexture, "lanternTexture");
function hearthTexture() {
  return Texture.fromCanvas(32, 32, (ctx) => {
    const rng = new Random(9);
    ctx.fillStyle = "#3a1c1c";
    ctx.beginPath();
    ctx.moveTo(1, 32);
    ctx.lineTo(1, 14);
    ctx.quadraticCurveTo(1, 1, 16, 1);
    ctx.quadraticCurveTo(31, 1, 31, 14);
    ctx.lineTo(31, 32);
    ctx.fill();
    for (let y = 3; y < 32; y += 4) {
      for (let x = y / 4 % 2 ? 1 : 4; x < 31; x += 6) {
        ctx.fillStyle = rng.pick(["#7a3b2e", "#8a4636", "#6a3127"]);
        ctx.fillRect(x, y, 5, 3);
      }
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    ctx.moveTo(1, 32);
    ctx.lineTo(1, 14);
    ctx.quadraticCurveTo(1, 1, 16, 1);
    ctx.quadraticCurveTo(31, 1, 31, 14);
    ctx.lineTo(31, 32);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#2a0c0a";
    ctx.fillRect(9, 16, 14, 16);
    ctx.beginPath();
    ctx.arc(16, 16, 7, Math.PI, 0);
    ctx.fill();
    const g = ctx.createLinearGradient(0, 10, 0, 32);
    g.addColorStop(0, "#ff6a2a");
    g.addColorStop(1, "#ffd25a");
    ctx.fillStyle = g;
    ctx.fillRect(11, 22, 10, 10);
    ctx.beginPath();
    ctx.arc(16, 22, 5, Math.PI, 0);
    ctx.fill();
  });
}
__name(hearthTexture, "hearthTexture");
function plankTexture(width) {
  return Texture.fromCanvas(width, 8, (ctx) => {
    ctx.fillStyle = "#2a1a1c";
    ctx.fillRect(0, 0, width, 8);
    ctx.fillStyle = "#8a5a3c";
    ctx.fillRect(1, 1, width - 2, 5);
    ctx.fillStyle = "#b07a4e";
    ctx.fillRect(1, 1, width - 2, 1);
    ctx.fillStyle = "#5a3a2a";
    for (let x = 12; x < width - 4; x += 12) ctx.fillRect(x, 1, 1, 5);
    ctx.fillStyle = C.teal;
    ctx.fillRect(2, 6, 2, 1);
    ctx.fillRect(width - 4, 6, 2, 1);
  });
}
__name(plankTexture, "plankTexture");
var TILE = { top: 1, fill: 2, oneWay: 3, spikes: 4 };
function tilesetTexture() {
  const rng = new Random(42);
  const tex = Texture.fromCanvas(16 * 4, 16, (ctx) => {
    const stone = /* @__PURE__ */ __name((ox) => {
      ctx.fillStyle = C.stone;
      ctx.fillRect(ox, 0, 16, 16);
      ctx.fillStyle = C.stoneDark;
      ctx.fillRect(ox, 7, 16, 1);
      ctx.fillRect(ox, 15, 16, 1);
      ctx.fillRect(ox + 5, 0, 1, 7);
      ctx.fillRect(ox + 11, 8, 1, 7);
      ctx.fillStyle = C.stoneLight;
      ctx.fillRect(ox, 0, 5, 1);
      ctx.fillRect(ox + 6, 0, 10, 1);
      ctx.fillRect(ox, 8, 11, 1);
      ctx.fillRect(ox + 12, 8, 4, 1);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = rng.pick([C.stoneDark, C.stoneLight]);
        ctx.fillRect(ox + rng.int(0, 15), rng.int(0, 15), 1, 1);
      }
    }, "stone");
    stone(0);
    ctx.fillStyle = "#7a2a1c";
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillStyle = C.moss;
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillStyle = C.mossLight;
    for (let x = 0; x < 16; x += rng.int(2, 4)) ctx.fillRect(x, 0, 1, 1);
    ctx.fillStyle = C.moss;
    for (let x = 1; x < 16; x += rng.int(3, 5)) ctx.fillRect(x, 2, 1, rng.int(1, 3));
    stone(16);
    ctx.fillStyle = "#2a1a1c";
    ctx.fillRect(32, 0, 16, 6);
    ctx.fillStyle = "#8a5a3c";
    ctx.fillRect(32, 1, 16, 3);
    ctx.fillStyle = "#b07a4e";
    ctx.fillRect(32, 1, 16, 1);
    ctx.fillStyle = "#5a3a2a";
    ctx.fillRect(39, 1, 1, 3);
    ctx.fillRect(34, 6, 1, 3);
    ctx.fillRect(45, 6, 1, 3);
    for (let i = 0; i < 4; i++) {
      const x = 48 + i * 4;
      ctx.fillStyle = "#3c3350";
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 2, 8);
      ctx.lineTo(x + 4, 16);
      ctx.fill();
      ctx.fillStyle = "#9b8fc0";
      ctx.fillRect(x + 2, 9, 1, 3);
    }
  });
  return Texture.grid(tex, 16, 16);
}
__name(tilesetTexture, "tilesetTexture");
function skyTexture(w, h) {
  return Texture.fromCanvas(w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.sky0);
    g.addColorStop(0.65, C.sky1);
    g.addColorStop(1, C.glow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}
__name(skyTexture, "skyTexture");
function ridgeTexture(w, h, color, seed, floorY, spikes) {
  const rng = new Random(seed);
  const waves = [1, 2, 3, 5].map((k) => ({ k, phase: rng.range(0, Math.PI * 2), amp: rng.range(0.5, 1) / k }));
  const wave = /* @__PURE__ */ __name((x, shift) => waves.reduce((s, v) => s + Math.sin(x / w * Math.PI * 2 * v.k + v.phase + shift) * v.amp, 0), "wave");
  const floor = /* @__PURE__ */ __name((x) => floorY + wave(x, 0) * 14, "floor");
  const ceiling = /* @__PURE__ */ __name((x) => 38 + wave(x, 2) * 6, "ceiling");
  return Texture.fromCanvas(w, h, (ctx) => {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const f = Math.round(floor(x));
      ctx.fillRect(x, f, 1, h - f);
      ctx.fillRect(x, 0, 1, Math.round(ceiling(x)));
    }
    const triangle = /* @__PURE__ */ __name((x, baseY, half, tipY) => {
      for (const dx of [-w, 0, w]) {
        ctx.beginPath();
        ctx.moveTo(x + dx - half, baseY);
        ctx.lineTo(x + dx, tipY);
        ctx.lineTo(x + dx + half, baseY);
        ctx.fill();
      }
    }, "triangle");
    for (let i = 0; i < spikes; i++) {
      const x = rng.range(0, w);
      const half = rng.range(3, 8);
      const up = floor(x) + 2;
      triangle(x, up, half, up - rng.range(8, 26));
      const cx = rng.range(0, w);
      const down = ceiling(cx) - 2;
      triangle(cx, down, rng.range(2, 6), down + rng.range(6, 22));
    }
  });
}
__name(ridgeTexture, "ridgeTexture");

// examples/platformer/backdrop.ts
var Backdrop = class {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.sky = skyTexture(width, height);
    this.far = ridgeTexture(width, height + 80, C.farRock, 3, 150, 14);
    this.mid = ridgeTexture(width, height + 80, C.midRock, 11, 178, 9);
    const rng = new Random(77);
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: rng.range(0, width),
        y: rng.range(0, height),
        speed: rng.range(6, 22),
        phase: rng.range(0, Math.PI * 2),
        size: rng.chance(0.2) ? 2 : 1,
        color: rng.pick([C.ember, C.gold, "#ff9a3a"])
      });
    }
  }
  width;
  height;
  static {
    __name(this, "Backdrop");
  }
  sky;
  far;
  mid;
  motes = [];
  time = 0;
  update(dt) {
    this.time += dt;
    for (const m of this.motes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(this.time * 1.3 + m.phase) * 4 * dt;
      if (m.y < -4) m.y += this.height + 8;
    }
  }
  /** `scrollX`/`scrollY` is the camera position (or any value that grows as the view moves). */
  render(r, scrollX, scrollY) {
    r.drawTexture(this.sky, 0, 0, 0, { anchorX: 0, anchorY: 0 });
    this.layer(r, this.far, scrollX * 0.15, -32 - scrollY * 0.05);
    this.layer(r, this.mid, scrollX * 0.35, -20 - scrollY * 0.12);
    for (const m of this.motes) {
      const x = wrap(m.x - scrollX * 0.6, 0, this.width);
      const flicker = 0.45 + 0.55 * Math.abs(Math.sin(this.time * 3 + m.phase));
      r.fillRect(Math.round(x), Math.round(m.y), m.size, m.size, m.color, flicker);
    }
  }
  layer(r, tex, scroll, y) {
    const w = tex.width;
    for (let x = -wrap(scroll, 0, w); x < this.width; x += w) {
      r.drawTexture(tex, 0, Math.round(x), Math.round(y), { anchorX: 0, anchorY: 0 });
    }
  }
};

// examples/platformer/shared.ts
var FONT = '"Silkscreen", ui-monospace, monospace';
var art = null;
function getArt() {
  art ??= {
    player: playerTexture(),
    blob: blobTexture(),
    spark: sparkTexture(),
    heart: heartTexture(),
    pad: padTexture(),
    lantern: lanternTexture(),
    hearth: hearthTexture(),
    plank: plankTexture(48),
    tiles: tilesetTexture()
  };
  return art;
}
__name(getArt, "getArt");

// examples/platformer/sounds.ts
function defineSounds(audio) {
  audio.defineAll({
    jump: Sfx.jump,
    coin: Sfx.coin,
    hurt: Sfx.hurt,
    stomp: Sfx.stomp,
    land: Sfx.land,
    blip: Sfx.blip,
    boing: { wave: "sine", freq: [180, 720], duration: 0.3, vibratoRate: 30, vibratoDepth: 0.08, volume: 0.35 },
    checkpoint: { wave: "square", freq: 523, duration: 0.4, arpeggio: [1, 1.26, 1.5, 2], arpeggioStep: 0.07, volume: 0.15 },
    win: { wave: "square", freq: 392, duration: 1.1, arpeggio: [1, 1.26, 1.5, 2, 1.5, 2, 2.52, 3], arpeggioStep: 0.11, volume: 0.15 },
    lose: { wave: "triangle", freq: [330, 70], duration: 0.9, vibratoRate: 6, vibratoDepth: 0.04, volume: 0.4 }
  });
}
__name(defineSounds, "defineSounds");
var THEME = {
  bpm: 112,
  stepsPerBeat: 2,
  tracks: [
    {
      wave: "square",
      volume: 0.05,
      notes: "A4 - C5 - E5 - D5 C5 B4 - G4 - A4 - - - E4 - A4 - C5 - B4 A4 G4 - E4 - G4 - - - F4 - A4 - C5 - D5 C5 E5 - D5 - C5 - B4 - A4 - E4 - A4 B4 C5 B4 A4 - - - . . . . "
    },
    {
      wave: "triangle",
      volume: 0.16,
      notes: "A2 - - - A2 - E3 - F2 - - - F2 - C3 - C3 - - - C3 - G3 - G2 - - - G2 - D3 - F2 - - - F2 - C3 - D3 - - - E3 - - - A2 - - - E3 - - - A2 - - - A2 - - - "
    }
  ]
};

// examples/platformer/game-components.ts
var Player = class {
  static {
    __name(this, "Player");
  }
  facing = 1;
  /** Seconds left in which a jump still counts after walking off a ledge. */
  coyote = 0;
  /** Seconds left in which an early jump press is remembered until landing. */
  jumpBuffer = 0;
  /** True while rising from a jump that can still be cut short by releasing the button. */
  jumping = false;
  invulnerable = 0;
  flash = 0;
  /** No control: dead or celebrating. */
  frozen = false;
};
var Blob = class {
  constructor(dir = -1, speed = 28) {
    this.dir = dir;
    this.speed = speed;
  }
  dir;
  speed;
  static {
    __name(this, "Blob");
  }
};
var Spark = class {
  static {
    __name(this, "Spark");
  }
};
var JumpPad = class {
  static {
    __name(this, "JumpPad");
  }
};
var Checkpoint = class {
  static {
    __name(this, "Checkpoint");
  }
  lit = false;
};
var Hearth = class {
  static {
    __name(this, "Hearth");
  }
};
var Mover = class {
  constructor(minX, maxX, speed) {
    this.minX = minX;
    this.maxX = maxX;
    this.speed = speed;
  }
  minX;
  maxX;
  speed;
  static {
    __name(this, "Mover");
  }
};
var Layer = {
  player: 1,
  enemy: 2,
  item: 4,
  solid: 8
};

// examples/platformer/level.ts
var LEVEL = [
  "#..............................................................................................................................#",
  "#..............................................................................................................................#",
  "#..............................................................................................................................#",
  "#.........................................................s.s.s...C............................................................#",
  "#........................................................############..........................................................#",
  "#.........................s..............................############.................s.s......................................#",
  "#........................===.........................................................======....................................#",
  "#..............................................................................................................................#",
  "#.........s.s.......s.....................s.s............................s..........................s.....s....................#",
  "#........====......===......s............#####.......................M.......m..###................===...===...................#",
  "#.......................=======.................................................###......b.....................................#",
  "#..P......s.s.s....................b.....s....b...^^^.J.........................###.....#####....b....^^^^^^......C......H.....#",
  "##################..............####################################............################################################",
  "##################^^^^^^^^^^^^^^####################################^^^^^^^^^^^^################################################",
  "################################################################################################################################"
];

// examples/platformer/scenes/End.ts
var End = class extends Scene {
  static {
    __name(this, "End");
  }
  result = { won: false, sparks: 0, total: 0, time: 0 };
  backdrop;
  particles;
  ready = false;
  create(data) {
    this.result = data;
    this.backdrop = new Backdrop(this.width, this.height);
    this.particles = this.world.addSystem(new ParticleSystem());
    this.camera.lookAt(this.width / 2, this.height / 2);
    this.timers.after(0.6, () => this.ready = true);
  }
  update(dt) {
    this.backdrop.update(dt);
    if (this.result.won && this.time % 0.25 < dt) {
      this.particles.emit(this.engine.random.range(40, this.width - 40), this.height + 4, {
        count: 6,
        speed: [60, 120],
        angle: [-Math.PI * 0.6, -Math.PI * 0.4],
        life: [1, 1.8],
        color: [C.ember, C.gold, C.white, C.teal],
        size: [1, 3],
        gravity: 30
      });
    }
    if (this.ready && this.input.isPressed("confirm")) {
      this.audio.play("blip");
      this.scenes.switch(new Game(), void 0, { fade: 0.6 });
    }
  }
  renderBackground(r) {
    this.backdrop.render(r, this.time * 12, 0);
  }
  renderUI(r) {
    const { won, sparks, total, time } = this.result;
    const cx = this.width / 2;
    const t = { font: FONT, shadow: C.ink, align: "center" };
    r.text(won ? "home at last" : "the ember went out", cx, 40, { ...t, size: 16, color: won ? C.gold : "#ff8a8a" });
    r.text(won ? "cinder reached the hearth" : "rest, and try the cave again", cx, 62, { ...t, size: 8, color: C.white });
    const secs = Math.floor(time);
    const rows = [
      ["sparks", `${sparks} / ${total}`],
      ["time", `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`]
    ];
    rows.forEach(([label, value], i) => {
      const y = 88 + i * 14;
      r.text(label, cx - 6, y, { ...t, size: 8, align: "right", color: "#b5a0aa" });
      r.text(value, cx + 6, y, { ...t, size: 8, align: "left", color: C.white });
    });
    if (won && sparks === total) r.text("every spark found!", cx, 120, { ...t, size: 8, color: C.teal });
    const blink = Math.floor(this.time * 2) % 2 === 0;
    if (this.ready && blink) r.text("press space to play again", cx, 146, { ...t, size: 8, color: C.white });
  }
};

// examples/platformer/scenes/Pause.ts
var Pause = class extends Scene {
  static {
    __name(this, "Pause");
  }
  transparent = true;
  create() {
    this.audio.play("blip");
  }
  update() {
    if (this.input.isPressed("pause")) {
      this.audio.play("blip");
      this.scenes.pop();
    } else if (this.input.isPressed("restart")) {
      this.scenes.start(new Game(), void 0, { fade: 0.6 });
    } else if (this.input.isPressed("mute")) {
      this.audio.muted = !this.audio.muted;
    }
  }
  renderUI(r) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    r.fillScreen(C.sky0, 0.72);
    const t = { font: FONT, color: C.white, shadow: C.ink, align: "center" };
    r.text("paused", cx, cy - 28, { ...t, size: 16, color: C.gold });
    r.text("esc  resume", cx, cy - 2, { ...t, size: 8 });
    r.text("r  restart level", cx, cy + 10, { ...t, size: 8 });
    r.text(`m  sound ${this.audio.muted ? "off" : "on"}`, cx, cy + 22, { ...t, size: 8 });
  }
};

// examples/platformer/scenes/Game.ts
var RUN_SPEED = 100;
var GROUND_ACCEL = 900;
var GROUND_DECEL = 1100;
var AIR_ACCEL = 620;
var GRAVITY = 900;
var FALL_GRAVITY_SCALE = 1.5;
var JUMP_SPEED = 330;
var STOMP_BOUNCE = 260;
var PAD_LAUNCH = 560;
var COYOTE_TIME = 0.09;
var JUMP_BUFFER = 0.12;
var MAX_FALL_SPEED = 380;
var MAX_HEARTS = 3;
var Game = class extends Scene {
  static {
    __name(this, "Game");
  }
  map;
  physics;
  particles;
  backdrop;
  player;
  spawn = { x: 0, y: 0 };
  hearthPos = { x: 0, y: 0 };
  hearts = MAX_HEARTS;
  sparks = 0;
  totalSparks = 0;
  playTime = 0;
  finished = false;
  hintTime = 6;
  create() {
    const art2 = getArt();
    this.backdrop = new Backdrop(this.width, this.height);
    const { map, markers } = Tilemap.fromStrings(
      LEVEL,
      { "#": TILE.fill, "=": TILE.oneWay, "^": TILE.spikes },
      { tileSize: 16, solid: [TILE.top, TILE.fill], oneWay: [TILE.oneWay], tileset: art2.tiles }
    );
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        if (map.get(tx, ty) === TILE.fill && !map.isSolid(tx, ty - 1) && ty > 0) map.set(tx, ty, TILE.top);
      }
    }
    this.map = map;
    this.physics = this.world.addSystem(new PhysicsSystem({ gravityY: GRAVITY, tilemap: map }));
    this.world.addSystem(new AnimationSystem());
    this.world.addSystem(new RenderSystem({ camera: this.camera }));
    this.particles = this.world.addSystem(new ParticleSystem());
    const start = markers.P[0];
    this.spawn = { x: start.x, y: start.y };
    this.player = this.world.create(
      new Player(),
      new Transform(start.x, start.y),
      // No maxVy here: it caps both directions and would clip the mushroom launch. Falls are capped in updatePlayer.
      new Body(),
      new Collider(8, 12, { offsetY: 1, layer: Layer.player }),
      new Sprite(art2.player, { anchorY: 1, offsetY: 7, layer: 10 }),
      new Animator(
        {
          idle: { frames: [0, 1], fps: 4 },
          run: { frames: [2, 3, 4, 3], fps: 12 },
          jump: { frames: [5] },
          fall: { frames: [6] }
        },
        "idle"
      )
    );
    for (const m of markers.s ?? []) {
      const e = this.world.create(
        new Spark(),
        new Transform(m.x, m.y),
        new Collider(8, 8, { trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art2.spark, { layer: 5 }),
        new Animator({ spin: { frames: [0, 1, 2, 1], fps: 8 } })
      );
      this.world.require(e, Animator).frameIndex = m.tx % 4;
      const sprite = this.world.require(e, Sprite);
      sprite.offsetY = -1.5;
      this.tweens.to(sprite, { offsetY: 1.5 }, 0.8, { ease: Ease.sineInOut, yoyo: true, repeat: -1, delay: m.tx % 5 * 0.15 });
      this.totalSparks++;
    }
    for (const m of markers.b ?? []) {
      this.world.create(
        new Blob(m.tx % 2 ? 1 : -1),
        new Transform(m.x, m.y),
        new Body({ maxVy: 380 }),
        new Collider(12, 9, { offsetY: 0.5, trigger: true, layer: Layer.enemy, mask: Layer.player }),
        new Sprite(art2.blob, { anchorY: 1, offsetY: 5, layer: 8 }),
        new Animator({ walk: { frames: [0, 1], fps: 4 } })
      );
    }
    for (const m of markers.J ?? []) {
      this.world.create(
        new JumpPad(),
        new Transform(m.x, m.y),
        new Collider(14, 6, { offsetY: 4, trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art2.pad, { anchorY: 1, offsetY: 8, layer: 4 }),
        new Animator({ rest: { frames: [0] }, boing: { frames: [1, 0], fps: 8, loop: false } }, "rest")
      );
    }
    for (const m of markers.C ?? []) {
      this.world.create(
        new Checkpoint(),
        new Transform(m.x, m.y),
        new Collider(10, 16, { trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art2.lantern, { layer: 3 })
      );
    }
    for (const m of markers.H ?? []) {
      this.hearthPos = { x: m.x, y: m.y - 8 };
      this.world.create(
        new Hearth(),
        new Transform(m.x, m.y - 8),
        new Collider(18, 24, { offsetY: 4, trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art2.hearth, { layer: 3 })
      );
    }
    const left = markers.M?.[0];
    const right = markers.m?.[0];
    if (left && right) {
      const width = 48;
      this.world.create(
        new Mover(left.x, right.x, 42),
        new Transform(left.x, left.y - 4),
        new Body({ type: "kinematic", vx: 42 }),
        new Collider(width, 8, { layer: Layer.solid, mask: Layer.player }),
        new Sprite(art2.plank, { layer: 2 })
      );
    }
    this.physics.onTriggerEnter(Player, Spark, (_p, spark) => this.collectSpark(spark));
    this.physics.onTriggerEnter(Player, Blob, (_p, blob) => this.touchBlob(blob));
    this.physics.onTriggerStay(Player, Blob, (_p, blob) => this.touchBlob(blob));
    this.physics.onTriggerEnter(Player, JumpPad, (_p, pad) => this.bounceOnPad(pad));
    this.physics.onTriggerEnter(Player, Checkpoint, (_p, cp) => this.lightCheckpoint(cp));
    this.physics.onTriggerEnter(Player, Hearth, () => this.reachHearth());
    this.camera.bounds = map.bounds;
    this.camera.follow(this.world.get(this.player, Transform), { halfLife: 0.12, deadzone: { w: 24, h: 48 }, offsetY: -8 });
    this.camera.snapToTarget();
  }
  update(dt) {
    this.backdrop.update(dt);
    if (!this.finished) this.playTime += dt;
    this.hintTime -= dt;
    if (this.input.isPressed("pause")) this.scenes.push(new Pause());
    if (this.input.isPressed("mute")) this.audio.muted = !this.audio.muted;
    this.updatePlayer(dt);
    this.updateBlobs();
    this.updateMovers();
    if (this.time % 0.05 < dt) {
      this.particles.emit(this.hearthPos.x, this.hearthPos.y + 6, {
        count: 1,
        speed: [10, 30],
        angle: [-Math.PI * 0.65, -Math.PI * 0.35],
        life: [0.4, 0.8],
        size: [2, 3],
        endSize: 0,
        color: [C.ember, C.gold, "#ff9a3a"],
        gravity: -40,
        spreadX: 4
      });
    }
  }
  // ------------------------------------------------------------------ player
  updatePlayer(dt) {
    const w = this.world;
    const p = w.require(this.player, Player);
    const t = w.require(this.player, Transform);
    const b = w.require(this.player, Body);
    const sprite = w.require(this.player, Sprite);
    const anim = w.require(this.player, Animator);
    const grounded = b.touching.down;
    const dir = p.frozen ? 0 : this.input.axis("left", "right");
    if (dir !== 0) {
      p.facing = dir > 0 ? 1 : -1;
      this.hintTime = Math.min(this.hintTime, 1.5);
    }
    const accel = grounded ? dir !== 0 ? GROUND_ACCEL : GROUND_DECEL : AIR_ACCEL;
    b.vx = approach(b.vx, dir * RUN_SPEED, accel * dt);
    p.coyote = grounded ? COYOTE_TIME : p.coyote - dt;
    p.jumpBuffer = !p.frozen && this.input.isPressed("jump") ? JUMP_BUFFER : p.jumpBuffer - dt;
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      b.vy = -JUMP_SPEED;
      p.jumpBuffer = 0;
      p.coyote = 0;
      p.jumping = true;
      this.squash(t, 0.7, 1.3);
      this.dust(t.x, t.y + 7, 6);
      this.audio.play("jump", { rateVariance: 0.05 });
    }
    if (p.jumping && b.vy < 0 && !this.input.isDown("jump")) {
      b.vy *= 0.5;
      p.jumping = false;
    }
    if (b.vy >= 0) p.jumping = false;
    b.gravityScale = b.vy > 0 ? FALL_GRAVITY_SCALE : 1;
    if (b.vy > MAX_FALL_SPEED) b.vy = MAX_FALL_SPEED;
    if (b.justLanded) {
      this.squash(t, 1.3, 0.72);
      this.dust(t.x, t.y + 7, 4);
      this.audio.play("land", { volume: 0.6 });
    }
    t.scaleX = damp(t.scaleX, 1, 0.06, dt);
    t.scaleY = damp(t.scaleY, 1, 0.06, dt);
    if (!grounded) anim.play(b.vy < 0 ? "jump" : "fall");
    else anim.play(Math.abs(b.vx) > 12 ? "run" : "idle");
    sprite.flipX = p.facing < 0;
    if (grounded && Math.abs(b.vx) > 60 && this.time % 0.12 < dt) {
      this.particles.emit(t.x - p.facing * 4, t.y - 4, {
        count: 1,
        speed: [5, 15],
        angle: [-Math.PI * 0.75, -Math.PI * 0.25],
        life: [0.3, 0.5],
        size: 1,
        color: [C.ember, C.gold],
        gravity: -30
      });
    }
    if (p.invulnerable > 0) {
      p.invulnerable -= dt;
      sprite.alpha = Math.floor(p.invulnerable * 16) % 2 === 0 ? 1 : 0.25;
    } else {
      sprite.alpha = 1;
    }
    p.flash -= dt;
    sprite.flashColor = p.flash > 0 ? "#ffffff" : null;
    this.camera.follow(t, { halfLife: 0.12, deadzone: { w: 24, h: 48 }, offsetX: p.facing * 24, offsetY: -8 });
    if (!p.frozen && this.touchingSpikes(t)) this.hurt(t.x - p.facing, true);
    if (t.y > this.map.pixelHeight + 32) {
      this.hurt(t.x, false);
      this.respawn();
    }
  }
  touchingSpikes(t) {
    const feet = new Rect(t.x - 3, t.y - 4, 6, 11);
    let hit = false;
    this.map.forEachIn(feet, (tx, ty, id) => {
      if (id === TILE.spikes && feet.bottom > this.map.toWorldY(ty) + 9 && feet.right > this.map.toWorldX(tx)) hit = true;
    });
    return hit;
  }
  squash(t, sx, sy) {
    t.scaleX = sx;
    t.scaleY = sy;
  }
  dust(x, y, count) {
    this.particles.emit(x, y, {
      count,
      speed: [15, 45],
      angle: [Math.PI, Math.PI * 2],
      life: [0.25, 0.45],
      size: [2, 3],
      endSize: 0,
      color: ["#8a6a7a", "#b5a0aa"],
      gravity: 60,
      drag: 3
    });
  }
  hurt(fromX, knockUp) {
    const p = this.world.require(this.player, Player);
    if (p.invulnerable > 0 || p.frozen) return;
    const t = this.world.require(this.player, Transform);
    const b = this.world.require(this.player, Body);
    this.hearts--;
    p.invulnerable = 1.4;
    p.flash = 0.12;
    p.jumping = false;
    b.vx = (t.x < fromX ? -1 : 1) * 160;
    if (knockUp) b.vy = -280;
    this.camera.shake(0.5);
    this.audio.play("hurt");
    this.particles.emit(t.x, t.y, { count: 14, speed: [40, 110], life: [0.3, 0.6], color: [C.ember, C.white, C.heart], size: 2 });
    if (this.hearts <= 0) this.lose();
  }
  respawn() {
    const t = this.world.require(this.player, Transform);
    const b = this.world.require(this.player, Body);
    t.teleport(this.spawn.x, this.spawn.y);
    b.vx = b.vy = 0;
    this.camera.snapToTarget();
  }
  // ------------------------------------------------------------------ the rest of the cast
  updateBlobs() {
    this.world.query(Blob, Transform, Body, Sprite).each((_e, blob, t, b, sprite) => {
      if (b.touching.left) blob.dir = 1;
      else if (b.touching.right) blob.dir = -1;
      else if (b.touching.down) {
        const aheadX = t.x + blob.dir * 8;
        const ahead = this.map.getAt(aheadX, t.y);
        const below = this.map.toTileY(t.y + 8);
        const tx = this.map.toTileX(aheadX);
        if (!this.map.isSolid(tx, below) || ahead === TILE.spikes) blob.dir = blob.dir === 1 ? -1 : 1;
      }
      b.vx = blob.dir * blob.speed;
      sprite.flipX = blob.dir < 0;
    });
  }
  updateMovers() {
    this.world.query(Mover, Transform, Body).each((_e, m, t, b) => {
      if (t.x <= m.minX) b.vx = m.speed;
      else if (t.x >= m.maxX) b.vx = -m.speed;
    });
  }
  collectSpark(spark) {
    const t = this.world.get(spark, Transform);
    if (!t) return;
    this.particles.emit(t.x, t.y, { count: 10, speed: [30, 80], life: [0.3, 0.6], color: [C.gold, C.white], size: [1, 2], drag: 2 });
    this.world.destroy(spark);
    this.sparks++;
    this.audio.play("coin", { rateVariance: 0.03 });
  }
  touchBlob(blob) {
    const p = this.world.require(this.player, Player);
    const pt = this.world.require(this.player, Transform);
    const pb = this.world.require(this.player, Body);
    const bt = this.world.get(blob, Transform);
    if (!bt || p.frozen) return;
    const playerFeet = pt.y + 7;
    const blobTop = bt.y - 4;
    if (pb.vy > 0 && playerFeet - blobTop < 8) {
      this.world.destroy(blob);
      const held = this.input.isDown("jump");
      pb.vy = held ? -JUMP_SPEED * 1.15 : -STOMP_BOUNCE;
      p.jumping = held;
      this.squash(pt, 1.25, 0.8);
      this.camera.shake(0.3);
      this.audio.play("stomp");
      this.particles.emit(bt.x, bt.y, { count: 18, speed: [30, 120], life: [0.3, 0.7], color: ["#2f2838", "#4a4157", "#120c17"], size: [2, 4], gravity: 200 });
    } else {
      this.hurt(bt.x, true);
    }
  }
  bounceOnPad(pad) {
    const pb = this.world.require(this.player, Body);
    const pt = this.world.require(this.player, Transform);
    const p = this.world.require(this.player, Player);
    if (pb.vy < 0) return;
    pb.vy = -PAD_LAUNCH;
    p.jumping = false;
    this.squash(pt, 0.6, 1.45);
    this.world.get(pad, Animator)?.play("boing", true);
    this.audio.play("boing");
    const t = this.world.require(pad, Transform);
    this.particles.emit(t.x, t.y, { count: 12, speed: [40, 90], angle: [-Math.PI, 0], life: [0.3, 0.5], color: [C.teal, "#c4fff7"], size: 2 });
  }
  lightCheckpoint(cp) {
    const c = this.world.require(cp, Checkpoint);
    if (c.lit) return;
    c.lit = true;
    this.world.require(cp, Sprite).frame = 1;
    const t = this.world.require(cp, Transform);
    this.spawn = { x: t.x, y: t.y };
    this.audio.play("checkpoint");
    this.particles.emit(t.x, t.y - 4, { count: 16, speed: [20, 70], life: [0.4, 0.8], color: [C.gold, C.white], size: [1, 2], gravity: -20 });
  }
  reachHearth() {
    if (this.finished) return;
    this.finished = true;
    const p = this.world.require(this.player, Player);
    p.frozen = true;
    this.audio.play("win");
    const { x, y } = this.hearthPos;
    this.timers.every(0.1, () => this.particles.emit(x, y, { count: 8, speed: [40, 140], life: [0.5, 1], color: [C.ember, C.gold, C.white], size: [2, 3], endSize: 0, gravity: -30 }), 8);
    this.timers.after(1.6, () => this.scenes.switch(new End(), this.result(true), { fade: 1 }));
  }
  lose() {
    this.finished = true;
    this.world.require(this.player, Player).frozen = true;
    this.audio.play("lose");
    this.timers.after(1.2, () => this.scenes.switch(new End(), this.result(false), { fade: 1 }));
  }
  result(won) {
    return { won, sparks: this.sparks, total: this.totalSparks, time: this.playTime };
  }
  // ------------------------------------------------------------------ drawing
  renderBackground(r, alpha) {
    const cam = this.camera.renderPosition(alpha);
    this.backdrop.render(r, cam.x, cam.y);
  }
  renderWorld(r) {
    this.map.render(r, this.camera.view);
  }
  renderUI(r) {
    const art2 = getArt();
    const text = { font: FONT, size: 8, color: C.white, shadow: C.ink };
    for (let i = 0; i < MAX_HEARTS; i++) r.drawTexture(art2.heart, i < this.hearts ? 0 : 1, 8 + i * 10, 8, { anchorX: 0, anchorY: 0 });
    const label = `${this.sparks}/${this.totalSparks}`;
    const lw = r.measureText(label, text);
    r.text(label, this.width - 8, 7, { ...text, align: "right" });
    r.drawTexture(art2.spark, 0, this.width - 14 - lw, 11);
    const secs = Math.floor(this.playTime);
    r.text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, this.width / 2, 7, { ...text, align: "center" });
    if (this.audio.muted) r.text("muted", this.width - 8, 18, { ...text, size: 8, align: "right", color: "#b5a0aa" });
    if (this.hintTime > 0) {
      const a = Math.min(1, this.hintTime);
      r.text("arrows move  \xB7  space jump  \xB7  esc pause", this.width / 2, this.height - 14, { ...text, align: "center", alpha: a });
    }
  }
};

// examples/platformer/scenes/Title.ts
var Title = class extends Scene {
  static {
    __name(this, "Title");
  }
  backdrop;
  blob = 0;
  create() {
    const art2 = getArt();
    this.backdrop = new Backdrop(this.width, this.height);
    this.camera.lookAt(this.width / 2, this.height / 2);
    this.world.addSystem(new AnimationSystem());
    this.world.addSystem(new RenderSystem());
    this.world.create(
      new Transform(this.width / 2, 112),
      new Sprite(art2.player, { anchorY: 1, offsetY: 7 }),
      new Animator({ idle: { frames: [0, 1], fps: 4 } })
    );
    this.blob = this.world.create(
      new Transform(-20, 150),
      new Sprite(art2.blob, { anchorY: 1, offsetY: 5 }),
      new Animator({ walk: { frames: [0, 1], fps: 4 } })
    );
    this.audio.playTune(THEME);
  }
  update(dt) {
    this.backdrop.update(dt);
    const t = this.world.require(this.blob, Transform);
    t.x += 18 * dt;
    if (t.x > this.width + 20) t.teleport(-20, t.y);
    if (this.input.isPressed("mute")) this.audio.muted = !this.audio.muted;
    if (this.input.isPressed("confirm") && !this.scenes.transitioning) {
      this.audio.play("blip");
      this.scenes.switch(new Game(), void 0, { fade: 0.6 });
    }
  }
  renderBackground(r) {
    this.backdrop.render(r, this.time * 14, 0);
    r.fillRect(0, 155, this.width, 25, C.stoneDark);
    r.fillRect(0, 155, this.width, 2, C.moss);
    const pulse = 0.18 + Math.sin(this.time * 3) * 0.05;
    r.fillCircle(this.width / 2, 104, 18, C.ember, pulse);
    r.fillCircle(this.width / 2, 104, 10, C.gold, pulse);
  }
  renderUI(r) {
    const cx = this.width / 2;
    const t = { font: FONT, align: "center", shadow: C.ink };
    r.text("cinder", cx + 2, 30, { ...t, size: 32, color: C.ink, shadow: void 0 });
    r.text("cinder", cx, 28, { ...t, size: 32, color: C.gold, shadow: void 0 });
    r.text("a tiny ember's way home", cx, 66, { ...t, size: 8, color: C.white });
    if (Math.floor(this.time * 2) % 2 === 0) r.text("press space or tap to start", cx, 128, { ...t, size: 8, color: C.white });
    r.text("made with the kiln engine", cx, 166, { ...t, size: 8, color: "#b5a0aa", shadow: void 0 });
  }
};

// examples/platformer/main.ts
var engine = new Engine({
  width: 320,
  height: 180,
  parent: document.getElementById("game"),
  pixelArt: true,
  background: "#140b17"
});
engine.input.bindAll({
  left: ["ArrowLeft", "KeyA", "PadLeft", "PadStickLeft"],
  right: ["ArrowRight", "KeyD", "PadRight", "PadStickRight"],
  jump: ["Space", "KeyZ", "ArrowUp", "KeyW", "PadA"],
  pause: ["Escape", "KeyP", "PadStart"],
  mute: ["KeyM", "PadSelect"],
  restart: ["KeyR", "PadY"],
  confirm: ["Space", "Enter", "KeyZ", "PadA", "PadStart", "Mouse0"]
});
defineSounds(engine.audio);
for (const el of document.querySelectorAll("[data-code]")) {
  const code = el.dataset.code;
  const release = /* @__PURE__ */ __name(() => {
    el.classList.remove("down");
    engine.input.keyUp(code);
  }, "release");
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("down");
    engine.input.keyDown(code);
  });
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
void document.fonts?.load('8px "Silkscreen"');
engine.start(new Title());
window.engine = engine;
//# sourceMappingURL=main.js.map
