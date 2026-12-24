import type { BossId, CharId, EnemyKind } from '../content/types';
import type { Coat } from '../content/activities';
import type { Look } from './rig';

const SKINS = [0x8a5a3c, 0xc08a62, 0x5b3a29, 0xe0ac86, 0xa9744f, 0xf0c8a4];
export const LOOKS: Record<Exclude<CharId, 'narrator'>, Look> = {
  idris: { skin: 0x8a5a3c, hair: 0x1c1412, style: 'short', beard: 0x6a4230, top: 0x3f6d6e, trim: 0xd8a23a, leg: 0x4a4238, scale: 1 },
  sol: { skin: 0xc08a62, hair: 0x2b1a14, style: 'curls', top: 0xb8392e, coat: 0xb8392e, trim: 0xf0d9a8, leg: 0x2c3e50, tail: 1.1, scale: 0.94, bulk: 0.9 },
  kech: { skin: 0x5b3a29, hair: 0x120d0c, style: 'braids', top: 0x27566b, trim: 0xf3efe2, leg: 0x2a3034, scarf: 0xf07a2a, shoe: 0xf3efe2, scale: 0.9, bulk: 0.86 },
  pa: { skin: 0x855539, hair: 0x5a5a52, style: 'cap', beard: 0xd8d4ca, top: 0x27405a, trim: 0x8a6a48, leg: 0x5a5148, scale: 0.95, bulk: 1.1, glasses: true },
  lunt: { skin: 0xf0c8a4, hair: 0xd9d8d6, style: 'bob', top: 0x5e2a52, coat: 0x5e2a52, trim: 0xe0c27a, leg: 0x2a2030, tail: 1, glasses: true, scale: 0.96 },
  dray: { skin: 0xe6b894, hair: 0x4a3a30, style: 'bun', top: 0x2f3338, coat: 0x2f3338, trim: 0x8fb0b8, leg: 0x22262a, tail: 0.7, scale: 0.98 },
  roe: { skin: 0xe0ac86, hair: 0xb8b4aa, style: 'short', beard: 0xb8b4aa, top: 0x7a6a4a, coat: 0x7a6a4a, trim: 0x4a3b2c, leg: 0x3a3f44, headset: true, scale: 1.01, tail: 0.3 },
  gantry: { skin: 0xa9744f, hair: 0x3a2a20, style: 'bald', beard: 0x3a2a20, top: 0xa3522a, trim: 0xe0982a, leg: 0x3b3a36, gear: 'hook', scale: 1.32, bulk: 1.4 },
  choir: { skin: 0xf0c8a4, hair: 0x2a2030, style: 'bald', top: 0x6a5a86, coat: 0x6a5a86, trim: 0xc99a4a, leg: 0x2a2433, tail: 1.9, gear: 'horns', scale: 1.14, glow: 0xb58cff },
  magpie: { skin: 0xc08a62, hair: 0x14161a, style: 'band', top: 0x20262c, trim: 0x58c4d8, leg: 0xe8e6de, scarf: 0xf3efe2, gear: 'wings', headset: true, scale: 0.97, bulk: 0.9 },
  breakwater: { skin: 0xa9744f, hair: 0, style: 'helmet', top: 0x8a7a54, trim: 0xa8623a, leg: 0x6f6244, plate: true, gear: 'tank', glow: 0xffa53a, scale: 1.42, bulk: 1.42 },
  medic: { skin: 0x5b3a29, hair: 0x1c1412, style: 'bun', top: 0xf0ece0, coat: 0xf0ece0, trim: 0xe5533d, leg: 0x3d5f78, tail: 0.6, scale: 0.96 },
  citizen: { skin: 0xc08a62, hair: 0x5a3a24, style: 'bob', top: 0x4a7ab0, trim: 0xf0d9a8, leg: 0x5a4a5a, scarf: 0xe0c27a, scale: 0.95 },
};
export function heroLook(c: Coat, accent: number): Look {
  return { skin: 0x8a5a3c, hair: 0x1c1412, style: c.hood ? 'hood' : 'short', top: c.body, coat: c.body, trim: accent || c.trim, leg: c.leg, tail: c.tail, glow: c.glow, metal: c.metal, plate: c.plate, visor: true, kite: true, scale: 1 };
}
export function foeLook(k: EnemyKind, n: number): Look {
  const skin = SKINS[n % SKINS.length]!;
  switch (k) {
    case 'hauler': return { skin, hair: 0x3a2a20, style: 'cap', beard: 0x3a2a20, top: 0x7a4a3a, trim: 0x9a8a5a, leg: 0x3b3a36, gear: 'apron', scale: 1.18, bulk: 1.38 };
    case 'slinger': return { skin, hair: 0x4a5a3a, style: 'cap', top: 0x5f6f4a, trim: 0xc9a35a, leg: 0x4a4438, gear: 'bolt', scale: 1 };
    case 'greycoat': return { skin, hair: 0x3a3f46, style: 'cap', top: 0x5a636c, coat: 0x5a636c, trim: 0xb8c0c4, leg: 0x2c3036, tail: 1.5, gear: 'baton', scale: 1.04, bulk: 1.05 };
    case 'spark': return { skin, hair: 0x222222, style: 'band', top: 0x34424a, trim: 0x4ac8ff, leg: 0x28343a, gear: 'coil', glow: 0x4ac8ff, scale: 1 };
    default: return { skin, hair: [0x1c1412, 0x5a3a24, 0x8a6a48][n % 3]!, style: 'band', top: [0x8a4632, 0x4f6a5a, 0x6a5a7a, 0x9a7a3a][n % 4]!, trim: [0xd8cdb6, 0xe5533d, 0x2aa7a0][n % 3]!, leg: 0x45413a, scale: 0.98 + (n % 3) * 0.03 };
  }
}
export const bossLook = (b: BossId): Look => (b === 'barometer' ? { ...LOOKS.roe, gear: 'rig', glow: 0x8fe0ff, scale: 1.2, bulk: 1.12, tail: 1, plate: true, headset: false } : LOOKS[b]);
export function civLook(n: number): Look {
  const styles = ['short', 'bob', 'bun', 'cap', 'curls', 'braids'] as const;
  return { skin: SKINS[n % 6]!, hair: [0x1c1412, 0x5a3a24, 0xb8b4aa, 0x8a4a24, 0x2b1a14][n % 5]!, style: styles[(n * 5) % 6]!, top: [0xb4532f, 0x3f6d6e, 0xe0c27a, 0x4a7ab0, 0x8a3b52, 0x6a9a48][(n * 7) % 6]!, trim: 0xf0e6d2, leg: [0x2c3e50, 0x4a4238, 0x5a4a5a][n % 3]!, scale: 0.88 + (n % 5) * 0.03 };
}
