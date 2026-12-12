export type RGB = [r: number, g: number, b: number];

const cache = new Map<string, RGB>();

/** Parses `#rgb`, `#rrggbb` (and `#rrggbbaa`, ignoring alpha) into 0-255 channels. */
export function parseHex(hex: string): RGB {
  const cached = cache.get(hex);
  if (cached) return cached;
  let h = hex.startsWith('#') ? hex.slice(1) : hex;
  if (h.length === 3) h = h[0]! + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length !== 6 && h.length !== 8) throw new Error(`Invalid hex color: ${hex}`);
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) throw new Error(`Invalid hex color: ${hex}`);
  const rgb: RGB = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  cache.set(hex, rgb);
  return rgb;
}

export function toHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Linearly blends two hex colors. */
export function lerpColor(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex([ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]);
}

/** A CSS `rgba()` string from a hex color and an alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
