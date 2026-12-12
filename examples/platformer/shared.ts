import type { Texture } from '../../src/index';
import {
  blobTexture,
  hearthTexture,
  heartTexture,
  lanternTexture,
  padTexture,
  plankTexture,
  playerTexture,
  sparkTexture,
  tilesetTexture,
} from './art';

/** Pixel font loaded by index.html; falls back to monospace until it arrives. */
export const FONT = '"Silkscreen", ui-monospace, monospace';

export interface Art {
  player: Texture;
  blob: Texture;
  spark: Texture;
  heart: Texture;
  pad: Texture;
  lantern: Texture;
  hearth: Texture;
  plank: Texture;
  tiles: Texture;
}

let art: Art | null = null;

/** Builds every texture once and reuses it across scene restarts. */
export function getArt(): Art {
  art ??= {
    player: playerTexture(),
    blob: blobTexture(),
    spark: sparkTexture(),
    heart: heartTexture(),
    pad: padTexture(),
    lantern: lanternTexture(),
    hearth: hearthTexture(),
    plank: plankTexture(48),
    tiles: tilesetTexture(),
  };
  return art;
}
