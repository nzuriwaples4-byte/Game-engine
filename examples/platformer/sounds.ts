import { Sfx, type AudioManager, type Tune } from '../../src/index';

export function defineSounds(audio: AudioManager): void {
  audio.defineAll({
    jump: Sfx.jump,
    coin: Sfx.coin,
    hurt: Sfx.hurt,
    stomp: Sfx.stomp,
    land: Sfx.land,
    blip: Sfx.blip,
    boing: { wave: 'sine', freq: [180, 720], duration: 0.3, vibratoRate: 30, vibratoDepth: 0.08, volume: 0.35 },
    checkpoint: { wave: 'square', freq: 523, duration: 0.4, arpeggio: [1, 1.26, 1.5, 2], arpeggioStep: 0.07, volume: 0.15 },
    win: { wave: 'square', freq: 392, duration: 1.1, arpeggio: [1, 1.26, 1.5, 2, 1.5, 2, 2.52, 3], arpeggioStep: 0.11, volume: 0.15 },
    lose: { wave: 'triangle', freq: [330, 70], duration: 0.9, vibratoRate: 6, vibratoDepth: 0.04, volume: 0.4 },
  });
}

/** An original little loop in A minor: a wandering lead over a walking bass. */
export const THEME: Tune = {
  bpm: 112,
  stepsPerBeat: 2,
  tracks: [
    {
      wave: 'square',
      volume: 0.05,
      notes:
        'A4 - C5 - E5 - D5 C5 B4 - G4 - A4 - - - ' +
        'E4 - A4 - C5 - B4 A4 G4 - E4 - G4 - - - ' +
        'F4 - A4 - C5 - D5 C5 E5 - D5 - C5 - B4 - ' +
        'A4 - E4 - A4 B4 C5 B4 A4 - - - . . . . ',
    },
    {
      wave: 'triangle',
      volume: 0.16,
      notes:
        'A2 - - - A2 - E3 - F2 - - - F2 - C3 - ' +
        'C3 - - - C3 - G3 - G2 - - - G2 - D3 - ' +
        'F2 - - - F2 - C3 - D3 - - - E3 - - - ' +
        'A2 - - - E3 - - - A2 - - - A2 - - - ',
    },
  ],
};
