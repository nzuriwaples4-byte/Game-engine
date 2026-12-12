import { Random, Texture } from '../../src/index';

/** Shared palette: a warm forge glow against cool cave stone. */
export const C = {
  sky0: '#140b17',
  sky1: '#2a1322',
  glow: '#5c2229',
  farRock: '#26142a',
  midRock: '#1b0e1d',
  stone: '#4a2c3d',
  stoneLight: '#61394f',
  stoneDark: '#2c1825',
  moss: '#ff8a3d',
  mossLight: '#ffc94a',
  ember: '#ff6a2a',
  gold: '#ffd25a',
  white: '#fff4d6',
  ink: '#1a0d14',
  teal: '#3bd6c6',
  heart: '#ff4f5e',
};

// ------------------------------------------------------------------ player: Cinder, a small ember

const P = { o: '#5a1a0e', r: C.ember, y: '#ffb43a', w: C.white, e: '#2a0e08' };

const tipIdleA = ['.....o......', '.....oo.....', '....oro.....', '....oryo....', '...orryo....'];
const tipIdleB = ['......o.....', '.....oo.....', '.....oro....', '....oyro....', '....oyrro...'];
const tipRun = ['...o........', '...oo.......', '...oro......', '...oryo.....', '...orryo....'];
const tipJump = ['.....o......', '.....o......', '....oro.....', '....oryo....', '...orryo....'];
const body = [
  '..orryyro...',
  '..oryyyyro..',
  '.orryywyyro.',
  '.oryewweyro.',
  '.oryewweyro.',
  '.orryyyyyro.',
  '..orryyyro..',
];
const feetStand = ['...oooooo...', '...oo..oo...'];
const feetRunA = ['...oooooo...', '..oo....oo..'];
const feetRunB = ['...oooooo...', '....oooo....'];
const feetJump = ['...oooooo...', '....o..o....'];
const feetFall = ['...oooooo...', '..o......o..'];

/** Frames: 0-1 idle, 2-4 run, 5 jump, 6 fall. */
export function playerTexture(): Texture {
  return Texture.fromPixels(
    [
      [...tipIdleA, ...body, ...feetStand],
      [...tipIdleB, ...body, ...feetStand],
      [...tipRun, ...body, ...feetRunA],
      [...tipRun, ...body, ...feetRunB],
      [...tipRun, ...body, ...feetStand],
      [...tipJump, ...body, ...feetJump],
      [...tipIdleA, ...body, ...feetFall],
    ],
    P,
  );
}

// ------------------------------------------------------------------ soot blob enemy

export function blobTexture(): Texture {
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
    { d: '#120c17', s: '#2f2838', h: '#4a4157', w: '#f4eee8', p: '#120c17', m: '#120c17' },
  );
}

// ------------------------------------------------------------------ collectible spark

export function sparkTexture(): Texture {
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
    { w: '#fff8d8', y: C.gold, o: '#ff9a3a' },
  );
}

// ------------------------------------------------------------------ HUD icons

export function heartTexture(): Texture {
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
    { h: C.heart, w: '#ffc2c7', k: '#7a4a5a' },
  );
}

// ------------------------------------------------------------------ jump pad mushroom

export function padTexture(): Texture {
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
    { c: C.teal, d: '#c4fff7', u: '#1d6f78', s: '#d9c9b6' },
  );
}

// ------------------------------------------------------------------ checkpoint lantern

export function lanternTexture(): Texture {
  const post = ['...pp...', '...pp...', '...pp...', '...pp...', '...pp...', '...pp...', '...pp...', '..pppp..'];
  return Texture.fromPixels(
    [
      ['...kk...', '..kkkk..', '.kggggk.', '.kggggk.', '.kggggk.', '..kkkk..', '...kk...', '...pp...', ...post],
      ['...kk...', '..kkkk..', '.kllllk.', '.klwwlk.', '.kllllk.', '..kkkk..', '...kk...', '...pp...', ...post],
    ],
    { k: '#20151f', g: '#3a3346', l: C.gold, w: C.white, p: '#5a4a5e' },
  );
}

// ------------------------------------------------------------------ the hearth (goal)

export function hearthTexture(): Texture {
  return Texture.fromCanvas(32, 32, (ctx) => {
    const rng = new Random(9);
    // Dome of bricks.
    ctx.fillStyle = '#3a1c1c';
    ctx.beginPath();
    ctx.moveTo(1, 32);
    ctx.lineTo(1, 14);
    ctx.quadraticCurveTo(1, 1, 16, 1);
    ctx.quadraticCurveTo(31, 1, 31, 14);
    ctx.lineTo(31, 32);
    ctx.fill();
    for (let y = 3; y < 32; y += 4) {
      for (let x = (y / 4) % 2 ? 1 : 4; x < 31; x += 6) {
        ctx.fillStyle = rng.pick(['#7a3b2e', '#8a4636', '#6a3127']);
        ctx.fillRect(x, y, 5, 3);
      }
    }
    // Mask the bricks back to the dome shape.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath();
    ctx.moveTo(1, 32);
    ctx.lineTo(1, 14);
    ctx.quadraticCurveTo(1, 1, 16, 1);
    ctx.quadraticCurveTo(31, 1, 31, 14);
    ctx.lineTo(31, 32);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // Glowing mouth.
    ctx.fillStyle = '#2a0c0a';
    ctx.fillRect(9, 16, 14, 16);
    ctx.beginPath();
    ctx.arc(16, 16, 7, Math.PI, 0);
    ctx.fill();
    const g = ctx.createLinearGradient(0, 10, 0, 32);
    g.addColorStop(0, '#ff6a2a');
    g.addColorStop(1, '#ffd25a');
    ctx.fillStyle = g;
    ctx.fillRect(11, 22, 10, 10);
    ctx.beginPath();
    ctx.arc(16, 22, 5, Math.PI, 0);
    ctx.fill();
  });
}

// ------------------------------------------------------------------ moving platform plank

export function plankTexture(width: number): Texture {
  return Texture.fromCanvas(width, 8, (ctx) => {
    ctx.fillStyle = '#2a1a1c';
    ctx.fillRect(0, 0, width, 8);
    ctx.fillStyle = '#8a5a3c';
    ctx.fillRect(1, 1, width - 2, 5);
    ctx.fillStyle = '#b07a4e';
    ctx.fillRect(1, 1, width - 2, 1);
    ctx.fillStyle = '#5a3a2a';
    for (let x = 12; x < width - 4; x += 12) ctx.fillRect(x, 1, 1, 5);
    ctx.fillStyle = C.teal;
    ctx.fillRect(2, 6, 2, 1);
    ctx.fillRect(width - 4, 6, 2, 1);
  });
}

// ------------------------------------------------------------------ tileset

export const TILE = { top: 1, fill: 2, oneWay: 3, spikes: 4 } as const;

/** A procedural 16px tileset: ember-moss topped stone, stone fill, a plank ledge and spikes. */
export function tilesetTexture(): Texture {
  const rng = new Random(42);
  const tex = Texture.fromCanvas(16 * 4, 16, (ctx) => {
    const stone = (ox: number) => {
      ctx.fillStyle = C.stone;
      ctx.fillRect(ox, 0, 16, 16);
      // Irregular blocks.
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
    };
    // 1: top tile with glowing moss.
    stone(0);
    ctx.fillStyle = '#7a2a1c';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillStyle = C.moss;
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillStyle = C.mossLight;
    for (let x = 0; x < 16; x += rng.int(2, 4)) ctx.fillRect(x, 0, 1, 1);
    ctx.fillStyle = C.moss;
    for (let x = 1; x < 16; x += rng.int(3, 5)) ctx.fillRect(x, 2, 1, rng.int(1, 3));
    // 2: fill.
    stone(16);
    // 3: one-way plank ledge.
    ctx.fillStyle = '#2a1a1c';
    ctx.fillRect(32, 0, 16, 6);
    ctx.fillStyle = '#8a5a3c';
    ctx.fillRect(32, 1, 16, 3);
    ctx.fillStyle = '#b07a4e';
    ctx.fillRect(32, 1, 16, 1);
    ctx.fillStyle = '#5a3a2a';
    ctx.fillRect(39, 1, 1, 3);
    ctx.fillRect(34, 6, 1, 3);
    ctx.fillRect(45, 6, 1, 3);
    // 4: obsidian spikes.
    for (let i = 0; i < 4; i++) {
      const x = 48 + i * 4;
      ctx.fillStyle = '#3c3350';
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 2, 8);
      ctx.lineTo(x + 4, 16);
      ctx.fill();
      ctx.fillStyle = '#9b8fc0';
      ctx.fillRect(x + 2, 9, 1, 3);
    }
  });
  return Texture.grid(tex, 16, 16);
}

// ------------------------------------------------------------------ backgrounds

/** A vertical gradient the size of the screen. */
export function skyTexture(w: number, h: number): Texture {
  return Texture.fromCanvas(w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.sky0);
    g.addColorStop(0.65, C.sky1);
    g.addColorStop(1, C.glow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * A horizontally tileable layer of cave rock: a rolling floor with stalagmites and a ceiling
 * with stalactites. Built from sines whose periods divide the width, and triangles drawn on
 * both sides of the seam, so it wraps without a visible join. It is taller than the screen so
 * it can slide up and down for vertical parallax without uncovering an edge.
 */
export function ridgeTexture(w: number, h: number, color: string, seed: number, floorY: number, spikes: number): Texture {
  const rng = new Random(seed);
  const waves = [1, 2, 3, 5].map((k) => ({ k, phase: rng.range(0, Math.PI * 2), amp: rng.range(0.5, 1) / k }));
  const wave = (x: number, shift: number) => waves.reduce((s, v) => s + Math.sin((x / w) * Math.PI * 2 * v.k + v.phase + shift) * v.amp, 0);
  const floor = (x: number) => floorY + wave(x, 0) * 14;
  const ceiling = (x: number) => 38 + wave(x, 2) * 6;
  return Texture.fromCanvas(w, h, (ctx) => {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const f = Math.round(floor(x));
      ctx.fillRect(x, f, 1, h - f);
      ctx.fillRect(x, 0, 1, Math.round(ceiling(x)));
    }
    const triangle = (x: number, baseY: number, half: number, tipY: number) => {
      for (const dx of [-w, 0, w]) {
        ctx.beginPath();
        ctx.moveTo(x + dx - half, baseY);
        ctx.lineTo(x + dx, tipY);
        ctx.lineTo(x + dx + half, baseY);
        ctx.fill();
      }
    };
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
