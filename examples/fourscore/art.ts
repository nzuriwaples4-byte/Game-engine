// Portraits and the landscape, drawn as SVG strings. One light: the sun, high on the left.
import type { Life, Look } from './types';
import { countryOf } from './countries';
import { hasHome, inSchool, isPro, living, partnerOf } from './sim';

export const SKIN = ['#f8d3ba', '#eebc98', '#d99f74', '#b87a50', '#8d5836', '#5f3a26'];
export const HAIR = ['#241a1c', '#45291f', '#6d3f25', '#a8562a', '#d9a54a', '#7d2f1c'];
export const SHIRT = ['#e5482d', '#1f7a8c', '#f2b632', '#3f5fa8', '#d9628a', '#4d8a55'];

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

let clip = 0;

/** A head-and-shoulders portrait in a 200x220 box, feet of the box at y=220. */
export function portrait(look: Look, age: number, mood = 60, alive = true): string {
  const id = `f${++clip}`;
  const skin = SKIN[look.skin];
  const shade = mix(skin, '#5a1f3a', 0.24);
  const grey = Math.min(1, Math.max(0, (age - 42) / 26));
  const hair = mix(HAIR[look.hair], '#e9e6e2', grey);
  const hairDark = mix(hair, '#1a1020', 0.28);
  const shirt = SHIRT[look.shirt];
  const ink = '#2a1a22';
  const baby = age < 3;
  const kid = age < 13;
  const style = baby ? -1 : look.style;

  // Younger faces are rounder, with larger, lower eyes.
  const rx = baby ? 45 : kid ? 42 : 38;
  const ry = baby ? 43 : kid ? 44 : 48;
  const cy = baby ? 104 : 96;
  const eyeY = cy + (baby ? 9 : kid ? 5 : 0);
  const eye = baby ? 5.4 : kid ? 5 : 4.2;
  const top = cy - ry;
  const shoulder = baby ? 44 : kid ? 54 : 74;
  const neckW = baby ? 11 : kid ? 12 : 16;

  const back = [
    '',
    `<path d="M${100 - rx - 10} ${cy + 70}C${100 - rx - 20} ${cy} ${100 - rx} ${top - 14} 100 ${top - 14}S${100 + rx + 20} ${cy} ${100 + rx + 10} ${cy + 70}Z" fill="${hairDark}"/>`,
    `<path d="M${100 - rx - 9} ${cy + 34}C${100 - rx - 18} ${cy - 20} ${100 - rx} ${top - 14} 100 ${top - 14}S${100 + rx + 18} ${cy - 20} ${100 + rx + 9} ${cy + 34}Q100 ${cy + 46} ${100 - rx - 9} ${cy + 34}Z" fill="${hairDark}"/>`,
    `<circle cx="100" cy="${cy - 16}" r="${rx + 19}" fill="${hairDark}"/>`,
    `<circle cx="100" cy="${top - 12}" r="19" fill="${hairDark}"/><circle cx="94" cy="${top - 17}" r="8" fill="${hair}"/>`,
    '',
  ][style] ?? '';
  const l = 100 - rx - 3;
  const rr = 100 + rx + 3;
  const fringe = {
    '-1': `<path d="M92 ${top + 3}q4 -15 14 -9q-8 1 -6 10z" fill="${hair}"/>`,
    0: `<path d="M${l} ${cy - 4}C${l - 5} ${top - 4} 82 ${top - 13} 104 ${top - 12}C132 ${top - 12} ${rr + 6} ${top + 8} ${rr} ${cy - 4}C${rr - 5} ${cy - 18} 128 ${top + 20} 118 ${top + 17}C100 ${top + 25} 80 ${top + 21} 72 ${top + 24}C66 ${cy - 22} ${l + 5} ${cy - 16} ${l} ${cy - 4}Z" fill="${hair}"/>`,
    1: `<path d="M${l} ${cy + 14}C${l - 7} ${top} 78 ${top - 13} 102 ${top - 13}C130 ${top - 12} ${rr + 7} ${top} ${rr} ${cy + 14}C${rr - 5} ${cy - 16} 122 ${top + 16} 98 ${top + 6}C90 ${top + 22} ${l + 8} ${cy - 18} ${l} ${cy + 14}Z" fill="${hair}"/>`,
    2: `<path d="M${l - 2} ${cy + 16}C${l - 7} ${top} 78 ${top - 13} 102 ${top - 13}C130 ${top - 12} ${rr + 7} ${top} ${rr + 2} ${cy + 16}C${rr - 3} ${cy - 6} ${rr - 5} ${top + 28} ${rr - 8} ${top + 25}Q100 ${top + 31} ${l + 8} ${top + 25}C${l + 4} ${top + 30} ${l + 3} ${cy - 6} ${l - 2} ${cy + 16}Z" fill="${hair}"/>`,
    3: `<path d="M${l - 4} ${cy - 2}C${l - 12} ${top} 76 ${top - 20} 102 ${top - 19}C132 ${top - 18} ${rr + 12} ${top} ${rr + 4} ${cy - 2}C${rr - 4} ${top + 28} 130 ${top + 14} 120 ${top + 18}S104 ${top + 12} 96 ${top + 17}S78 ${top + 16} 72 ${top + 22}S${l + 2} ${cy - 16} ${l - 4} ${cy - 2}Z" fill="${hair}"/>`,
    4: `<path d="M${l} ${cy - 2}C${l - 5} ${top - 2} 80 ${top - 10} 100 ${top - 10}S${rr + 5} ${top - 2} ${rr} ${cy - 2}C${rr - 6} ${top + 20} 116 ${top + 10} 100 ${top + 10}S${l + 6} ${top + 20} ${l} ${cy - 2}Z" fill="${hair}"/>`,
    5: age > 45
      ? `<path d="M${l} ${cy + 8}q-3 -20 5 -30q2 14 1 30zM${rr} ${cy + 8}q3 -20 -5 -30q-2 14 -1 30z" fill="${hair}"/>`
      : `<path d="M${l + 2} ${cy - 8}C${l} ${top - 2} 82 ${top - 6} 100 ${top - 6}S${rr} ${top - 2} ${rr - 2} ${cy - 8}C${rr - 8} ${top + 20} 118 ${top + 12} 100 ${top + 12}S${l + 8} ${top + 20} ${l + 2} ${cy - 8}Z" fill="${hair}"/>`,
  }[style as -1 | 0 | 1 | 2 | 3 | 4 | 5];

  // What is worn at the neck: a round collar, a shirt collar, or a hood with strings.
  const seam = mix(shirt, '#1a1030', 0.38);
  const bright = mix(shirt, '#ffffff', 0.3);
  const collar = baby || kid
    ? `<path d="M${100 - neckW - 4} 170Q100 192 ${100 + neckW + 4} 170" stroke="${bright}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : [
      `<path d="M${100 - neckW - 3} 169Q100 194 ${100 + neckW + 3} 169" stroke="${seam}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${100 - neckW - 7} 170Q100 201 ${100 + neckW + 7} 170" stroke="${bright}" stroke-width="1.6" fill="none"/>`,
      `<path d="M100 188V224" stroke="${seam}" stroke-width="2"/><path d="M${100 - neckW - 2} 164L100 188L82 200L72 172ZM${100 + neckW + 2} 164L100 188L118 200L128 172Z" fill="#f8f4ea"/><path d="M${100 + neckW + 2} 164L100 188L118 200L128 172Z" fill="#1a1030" opacity=".13"/><circle cx="104" cy="203" r="2" fill="${bright}"/><circle cx="104" cy="215" r="2" fill="${bright}"/>`,
      `<path d="M${100 - neckW - 13} 178Q${100 - neckW - 8} 160 ${100 - neckW} 162Q100 194 ${100 + neckW} 162Q${100 + neckW + 8} 160 ${100 + neckW + 13} 178Q100 208 ${100 - neckW - 13} 178Z" fill="${seam}"/><path d="M90 190V212M110 190V208" stroke="#f8f4ea" stroke-width="2.4" stroke-linecap="round"/>`,
    ][look.shirt % 3];
  const shine = baby || (style === 5 && age > 45) ? '' : `<path d="M${100 - rx * 0.62} ${top + 7}Q${100 - rx * 0.3} ${top - 6} 98 ${top - 6}" stroke="#ffffff" stroke-opacity=".22" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${100 + rx * 0.2} ${top - 5}Q${100 + rx * 0.66} ${top - 1} ${100 + rx * 0.84} ${top + 14}M${100 + rx * 0.05} ${top}Q${100 + rx * 0.5} ${top + 3} ${100 + rx * 0.68} ${top + 14}" stroke="${hairDark}" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const beardY = cy + ry * 0.56;
  const stubble = !kid && age > 24 && style === 5
    ? `<g clip-path="url(#${id})"><path d="M${100 - rx - 2} ${cy + 2}V${cy + ry + 4}H${100 + rx + 2}V${cy + 2}H${100 + rx - 5}Q${100 + rx - 7} ${beardY + 4} 118 ${beardY - 7}Q108 ${beardY - 13} 100 ${beardY - 9}Q92 ${beardY - 13} 82 ${beardY - 7}Q${100 - rx + 7} ${beardY + 4} ${100 - rx + 5} ${cy + 2}Z" fill="${mix(hair, skin, 0.16)}"/><path d="M88 ${beardY - 3}Q100 ${beardY - 7} 112 ${beardY - 3}Q110 ${beardY + 9} 100 ${beardY + 9}T88 ${beardY - 3}Z" fill="${skin}"/></g>` : '';

  const smile = (mood - 45) / 7;
  const mouthY = cy + ry * (baby ? 0.62 : 0.56);
  const eyes = alive
    ? [-1, 1].map((d) => {
        const x = 100 + d * rx * 0.44;
        const iris = look.hair > 2 && look.skin < 2 ? ['#3f7fa8', '#4d8a62', '#7a6a4a'][(look.hair + look.shirt) % 3] : ['#5a3420', '#4a2a1c', '#6b4526'][look.shirt % 3];
        return `<ellipse cx="${x}" cy="${eyeY}" rx="${eye * 1.5}" ry="${eye * 1.12}" fill="#fffaf4"/><circle cx="${x + 0.4}" cy="${eyeY}" r="${eye * 0.96}" fill="${iris}"/><circle cx="${x + 0.4}" cy="${eyeY}" r="${eye * 0.52}" fill="${ink}"/><circle cx="${x - 1.2}" cy="${eyeY - 1.6}" r="1.3" fill="#fff"/><path d="M${x - eye * 1.6} ${eyeY + 0.6}Q${x} ${eyeY - eye * 1.9} ${x + eye * 1.6} ${eyeY + 0.6}" stroke="${ink}" stroke-width="${look.style === 1 || look.style === 2 || look.style === 4 ? 2.3 : 1.7}" fill="none" stroke-linecap="round"/><path d="M${x - eye * 1.2} ${eyeY - eye * 1.7}Q${x} ${eyeY - eye * 2.3} ${x + eye * 1.2} ${eyeY - eye * 1.7}" stroke="${shade}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<path d="M${x - 8} ${eyeY - 12 - (d < 0 ? 0 : 1)}q8 ${mood < 35 ? -1 : -5} 16 ${d < 0 ? 1 : 1}" stroke="${baby ? 'none' : hairDark}" stroke-width="${kid ? 2.4 : 3.2}" fill="none" stroke-linecap="round"/>`;
      }).join('')
    : [-1, 1].map((d) => `<path d="M${100 + d * rx * 0.44 - 6} ${eyeY}q6 5 12 0" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`).join('');
  const lines = age > 52
    ? `<g stroke="${shade}" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M${100 - rx * 0.62} ${eyeY + 11}q7 4 14 0M${100 + rx * 0.26} ${eyeY + 11}q7 4 14 0M80 ${mouthY - 9}q-5 5 -5 11M120 ${mouthY - 9}q5 5 5 11"/>${age > 66 ? `<path d="M84 ${top + 23}q16 -4 32 0M88 ${top + 29}q12 -3 24 0"/>` : ''}</g>` : '';
  const glasses = age > 58
    ? `<g fill="#ffffff30" stroke="${ink}" stroke-width="2.4"><circle cx="${100 - rx * 0.44}" cy="${eyeY}" r="12"/><circle cx="${100 + rx * 0.44}" cy="${eyeY}" r="12"/><path d="M${100 - rx * 0.44 + 12} ${eyeY - 1}q5 -4 ${rx * 0.88 - 24} 0" fill="none"/></g>` : '';

  return `<clipPath id="${id}"><ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath><clipPath id="${id}b"><path d="M${100 - shoulder} 224C${100 - shoulder} 182 ${100 - shoulder * 0.62} 168 100 166S${100 + shoulder} 182 ${100 + shoulder} 224Z"/></clipPath>
${back}
<g clip-path="url(#${id}b)"><rect width="200" height="230" fill="${shirt}"/><path d="M112 160Q150 190 128 230H200V150Z" fill="${mix(shirt, '#2a1030', 0.26)}"/><path d="M${100 - shoulder * 0.7} 230Q${100 - shoulder * 0.62} 205 ${100 - shoulder * 0.7} 190M${100 + shoulder * 0.7} 230Q${100 + shoulder * 0.62} 205 ${100 + shoulder * 0.7} 190" stroke="${mix(shirt, '#1a1030', 0.4)}" stroke-width="2" fill="none"/></g>
<path d="M${100 - neckW} ${cy + ry - 14}V170Q100 188 ${100 + neckW} 170V${cy + ry - 14}Z" fill="${shade}"/><path d="M${100 - neckW} ${cy + ry - 4}Q100 ${cy + ry + 12} ${100 + neckW} ${cy + ry - 4}V${cy + ry - 14}H${100 - neckW}Z" fill="${mix(skin, '#5a1f3a', 0.4)}" opacity=".5"/>${collar}
<circle cx="${100 - rx}" cy="${eyeY + 5}" r="8" fill="${skin}"/><circle cx="${100 + rx}" cy="${eyeY + 5}" r="8" fill="${shade}"/><path d="M${100 - rx - 3} ${eyeY + 1}q-4 5 1 9M${100 + rx + 3} ${eyeY + 1}q4 5 -1 9" stroke="${mix(skin, '#5a1f3a', 0.4)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${age > 15 && (look.style === 1 || look.style === 4) ? `<circle cx="${100 - rx - 3}" cy="${eyeY + 14}" r="2.2" fill="#f2cf6a"/><circle cx="${100 + rx + 3}" cy="${eyeY + 14}" r="2.2" fill="#d9ab3a"/>` : ''}
<g clip-path="url(#${id})"><rect width="200" height="200" fill="${skin}"/><path d="M${100 + rx * 0.52} ${top}Q${100 + rx * 0.95} ${cy + 10} 96 ${cy + ry + 6}H190V${top}Z" fill="${shade}" opacity=".55"/><circle cx="${100 - rx * 0.6}" cy="${eyeY + 17}" r="8.5" fill="#e8596a" opacity="${kid ? 0.32 : 0.18}"/><circle cx="${100 + rx * 0.6}" cy="${eyeY + 17}" r="8.5" fill="#e8596a" opacity="${kid ? 0.32 : 0.18}"/></g>
${eyes}${lines}
<path d="M97 ${eyeY - 2}v9" stroke="#ffffff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/><path d="M95 ${mouthY + 7 + Math.max(0, smile * 0.5)}q5 2 10 0" stroke="${shade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>${stubble}<path d="M100 ${eyeY + 7}q-5 8 1 9" stroke="${shade}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M${100 - 11} ${mouthY - smile / 3}Q100 ${mouthY + smile * 1.7} ${100 + 11} ${mouthY - smile / 3}" stroke="${mix(ink, '#a02a3a', 0.4)}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
${fringe}${shine}${glasses}`;
}

export function avatar(look: Look, age: number, alive = true, mood = 65): string {
  return `<svg viewBox="22 34 156 156" aria-hidden="true">${portrait(look, age, mood, alive)}</svg>`;
}

export function petAvatar(species: 'dog' | 'cat', hue: number): string {
  const fur = ['#c98a4b', '#4b4048', '#e6dccb', '#8c8f99', '#b5562f', '#73503c'][hue % 6];
  const dark = mix(fur, '#1a1020', 0.3);
  const ears = species === 'cat'
    ? `<path d="M50 84L54 38L88 62ZM150 84L146 38L112 62Z" fill="${fur}"/><path d="M58 70L61 52L76 62ZM142 70L139 52L124 62Z" fill="#e79a9a"/>`
    : `<path d="M58 62Q28 60 32 116Q50 128 62 96ZM142 62Q172 60 168 116Q150 128 138 96Z" fill="${dark}"/>`;
  return `<svg viewBox="22 34 156 156" aria-hidden="true">${ears}<ellipse cx="100" cy="106" rx="52" ry="50" fill="${fur}"/><ellipse cx="100" cy="126" rx="26" ry="20" fill="${mix(fur, '#ffffff', 0.55)}"/><circle cx="80" cy="98" r="6" fill="#20151c"/><circle cx="120" cy="98" r="6" fill="#20151c"/><path d="M91 114H109L100 123Z" fill="#20151c"/><path d="M100 123v6q-8 8 -15 2M100 129q8 8 15 2" stroke="#20151c" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

/** The court for the big game. main.ts moves #ball. */
export function court(): string {
  const { top, low } = { top: '#1c3f5e', low: '#e8794f' };
  return `<svg viewBox="0 0 400 230" aria-hidden="true"><defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="400" height="230" fill="url(#dusk)"/>
<path d="M0 178V120H44V96H88V132H130V82H172V140H226V104H262V178Z" fill="#17344d" opacity=".75"/><path d="M0 178H400V230H0Z" fill="#b5532f"/><path d="M0 178H400V184H0Z" fill="#8f3d24"/><path d="M190 230Q236 188 400 192" fill="none" stroke="#ffe3c2" stroke-width="3"/>
<path d="M366 200V64H374V200Z" fill="#12222f"/><path d="M340 78H368V84H340Z" fill="#12222f"/><path d="M336 36H343V100H336Z" fill="#f6f1e4"/>
<path d="M300 92L306 122H328L334 92M308 92L324 122M326 92L310 122" fill="none" stroke="#fff" stroke-width="2"/>
<g id="ball" transform="translate(62 160)"><circle r="14" fill="#ee7d2b"/><path d="M4 -13.400A14 14 0 0 1 4 13.400Q11 0 4 -13.400Z" fill="#c65c1a"/><path d="M-14 0H14M0 -14V14M-10 -10Q-3 0 -10 10M10 -10Q3 0 10 10" fill="none" stroke="#3a1d12" stroke-width="1.6"/></g>
<path d="M298 92H336" stroke="#d63a20" stroke-width="5" stroke-linecap="round"/></svg>`;
}

// A life is one day: dawn at birth, noon around thirty, dusk at seventy-five, then stars.
const SKY: [number, string, string][] = [
  [0, '#f2918a', '#ffdca3'], [10, '#7cc4d8', '#ffe6b0'], [28, '#2f9fd0', '#bfe9ea'], [48, '#3d93bd', '#fbe0a0'],
  [62, '#c9614f', '#ffc56b'], [76, '#5a3560', '#ee7f5c'], [90, '#1b2148', '#6a4a78'], [104, '#0d1230', '#2c3a68'],
];

export function sky(age: number): { top: string; low: string } {
  const i = Math.max(0, SKY.findIndex(([a], n) => age >= a && (n === SKY.length - 1 || age < SKY[n + 1][0])));
  const [a, t0, l0] = SKY[i];
  const next = SKY[i + 1] ?? SKY[i];
  const t = next[0] === a ? 0 : (age - a) / (next[0] - a);
  return { top: mix(t0, next[1], t), low: mix(l0, next[2], t) };
}

/** The picture above the journal: sky for the age, land for the circumstances, family in front. */
export function scene(s: Life): string {
  const { top, low } = sky(s.age);
  const t = Math.min(1, s.age / 84);
  const sun = { x: 50 + t * 390, y: 208 - Math.sin(Math.PI * (0.1 + t * 0.9)) * 168 };
  const night = Math.min(1, Math.max(0, (s.age - 70) / 18));
  const land = (c: string, far: number) => mix(mix(c, '#141a3a', night * 0.62), low, far);
  const lit = night > 0.3 ? '#ffd884' : mix(low, '#ffffff', 0.4);
  const stars = night > 0 ? Array.from({ length: 38 }, (_, i) => `<circle cx="${((Math.sin(i * 12.99) * 4375.85) % 1 + 1) % 1 * 480}" cy="${((Math.sin(i * 78.23) * 2375.31) % 1 + 1) % 1 * 150}" r="${0.7 + (i % 3) * 0.5}"/>`).join('') : '';

  const windows = (x: number, y: number, cols: number, rows: number) =>
    Array.from({ length: cols * rows }, (_, i) => ((i * 7 + cols) % 5 ? `<rect x="${x + (i % cols) * 9}" y="${y + Math.floor(i / cols) * 12}" width="5" height="7"/>` : '')).join('');
  const city = `<g fill="${land('#3d6480', 0.45)}"><path d="M300 210V104H334V80H360V210ZM366 210V122H396V210ZM402 210V92L420 78L438 92V210ZM444 210V134H480V210Z"/></g><g fill="${lit}" opacity=".75">${windows(306, 112, 3, 7)}${windows(339, 90, 2, 9)}${windows(372, 130, 2, 6)}${windows(409, 102, 3, 8)}${windows(450, 142, 3, 5)}</g>`;
  const school = `<g><path d="M318 212V150H384V128L402 114L420 128V150H474V212Z" fill="${land('#b8543c', 0.22)}"/><path d="M420 128V212H474V150H420Z" fill="${land('#7d3230', 0.22)}"/><circle cx="402" cy="136" r="8" fill="${lit}"/><path d="M402 131V136H406" stroke="#3a2030" stroke-width="1.6" fill="none"/><g fill="${lit}">${[328, 346, 364, 432, 450].map((x) => `<rect x="${x}" y="162" width="10" height="16"/>`).join('')}</g><path d="M394 212V188a8 8 0 0 1 16 0V212Z" fill="#3a2030"/></g>`;
  const house = (x: number, y: number, wall: string, roof: string) => `<g transform="translate(${x} ${y})"><path d="M0 0H62V-36H0Z" fill="${land(wall, 0.1)}"/><path d="M38 0H62V-36H38Z" fill="${land(mix(wall, '#5a2040', 0.3), 0.1)}"/><path d="M-7 -34L31 -66L69 -34Z" fill="${land(roof, 0.08)}"/><path d="M48 -66h9v20l-9 -8z" fill="${land(roof, 0.08)}"/><path d="M8 -26h12v12H8z" fill="${lit}"/><path d="M44 -26h11v12H44z" fill="${lit}"/><path d="M25 0V-20h11V0z" fill="${land('#4a2a2a', 0)}"/></g>`;
  const tree = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0h6v-22h-6z" fill="${land('#5a3a30', 0.1)}"/><circle cy="-38" r="21" fill="${land('#2f6b4c', 0.08)}"/><circle cx="-6" cy="-43" r="13" fill="${land('#4f9460', 0.12)}"/></g>`;

  // Far away: what the country looks like. Nearer: what grows there.
  const { region } = countryOf(s.country);
  const peaks = (snow: string, rock: string) => `<path d="M-10 196L58 92L96 140L140 78L204 168L250 118L330 196Z" fill="${land(rock, 0.55)}"/><path d="M140 78L204 168L170 160L150 130Z M58 92L96 140L84 150L66 120Z M250 118L330 196H290L262 150Z" fill="${land(mix(rock, '#1a1a40', 0.3), 0.5)}"/><path d="M58 92L38 122L50 118L58 128L68 116L78 118ZM140 78L118 110L130 106L140 118L150 106L162 110ZM250 118L234 136L246 134L252 142L260 132L270 138Z" fill="${land(snow, 0.25)}"/>`;
  const sea = `<path d="M0 158H480V200H0Z" fill="${land('#2f86a8', 0.36)}"/><path d="M20 168H64M110 176H170M210 166H262M40 184H92M238 182H296" stroke="${land('#ffffff', 0.4)}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/><path d="M128 166L150 166L146 172H132ZM139 164V142L152 162Z" fill="${land('#ffffff', 0.2)}"/>`;
  const far = {
    northern: peaks('#ffffff', '#5f7488'),
    eastasia: peaks('#ffffff', '#5a7f86'),
    temperate: `<path d="M0 176Q60 146 120 166T250 156T400 168T480 158V200H0Z" fill="${land('#7f9fb0', 0.6)}"/>`,
    mediterranean: sea,
    tropical: sea,
    desert: `<path d="M0 186Q70 132 150 166Q210 128 290 170T480 156V200H0Z" fill="${land('#d9a45f', 0.42)}"/><path d="M70 153Q110 150 150 166Q112 178 96 186Q100 164 70 153ZM214 145Q250 146 290 170Q262 172 246 186Q242 160 214 145Z" fill="${land('#a86f3f', 0.4)}"/>`,
  }[region];
  const ground = region === 'desert' ? ['#d9b77f', '#c9a56a', '#a8854f'] : region === 'mediterranean' ? ['#a8b483', '#8f9f5c', '#66794a'] : ['#6fa7a0', '#4f9a72', '#2f7358'];
  const palm = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0Q-6 -30 3 -56L8 -55Q0 -28 4 0Z" fill="${land('#7a583c', 0.08)}"/><g fill="none" stroke-width="5" stroke-linecap="round"><path d="M5 -56Q-12 -70 -26 -52M5 -56Q24 -72 36 -54M5 -56Q-4 -82 -20 -78M5 -56Q16 -82 30 -78" stroke="${land('#2f7a4c', 0.06)}"/><path d="M5 -56Q-10 -56 -18 -38M5 -56Q20 -56 26 -38" stroke="${land('#4f9a55', 0.08)}"/></g><circle cx="3" cy="-53" r="3" fill="${land('#8a5a34', 0)}"/><circle cx="9" cy="-52" r="3" fill="${land('#7a4b2a', 0)}"/></g>`;
  const pine = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0h6v-12h-6z" fill="${land('#5a3a30', 0.1)}"/><path d="M0 -64L14 -40H8L19 -24H11L24 -8H-24L-11 -24H-19L-8 -40H-14Z" fill="${land('#2a5f50', 0.08)}"/><path d="M0 -64L14 -40H8L19 -24H11L24 -8H2Z" fill="${land('#1c4540', 0.08)}"/></g>`;
  const cypress = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-2 0h4v-10h-4z" fill="${land('#5a3a30', 0.1)}"/><path d="M0 -72Q13 -36 8 -8Q0 -3 -8 -8Q-13 -36 0 -72Z" fill="${land('#3f6b45', 0.08)}"/><path d="M0 -72Q13 -36 8 -8Q4 -5 1 -5Q5 -40 0 -72Z" fill="${land('#2a4d38', 0.08)}"/></g>`;
  const plant = { northern: pine, eastasia: tree, temperate: tree, mediterranean: cypress, tropical: palm, desert: palm }[region];
  const flora = `${plant(22, 234, 0.95)}${plant(132, 222, 0.62)}${plant(172, 222, 0.5)}${plant(464, 232, 1)}${plant(296, 222, 0.52)}`;
  const meadow = Array.from({ length: 46 }, (_, i) => {
    const x = (i * 47.3) % 480;
    const y = 252 + ((i * 29.7) % 44);
    return i % 4 ? `<path d="M${x} ${y}l-2 -7M${x} ${y}v-9M${x} ${y}l3 -6" stroke="${land(i % 2 ? '#5fa06a' : '#1f5a44', 0.05)}" stroke-width="1.5" stroke-linecap="round"/>`
      : `<path d="M${x} ${y}v-8" stroke="${land('#1f5a44', 0.05)}" stroke-width="1.4"/><circle cx="${x}" cy="${y - 9}" r="2.8" fill="${land(['#f2b632', '#ffffff', '#e8596a', '#b37fd0'][(i / 4) % 4], 0.05)}"/><circle cx="${x}" cy="${y - 9}" r="1" fill="${land('#7a4b1a', 0)}"/>`;
  }).join('');
  const birds = night < 0.4 ? `<path d="M206 74q5 -6 9 0q5 -6 9 0M232 60q4 -5 7 0q4 -5 7 0M190 94q4 -4 6 0q4 -4 6 0" stroke="${mix(top, '#1a2a3a', 0.55)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` : '';
  const fence = hasHome(s) ? `<g fill="${land('#f6f1e4', 0.08)}">${Array.from({ length: 11 }, (_, i) => `<path d="M${12 + i * 10} 236v-15l2.500 -3l2.500 3v15z"/>`).join('')}<rect x="8" y="224" width="112" height="2.600"/><rect x="8" y="230" width="112" height="2.600"/></g>` : '';
  const ownCar = s.assets.some((a) => a.kind === 'car') ? `<g transform="translate(300 236)"><ellipse cx="24" cy="1" rx="30" ry="3" fill="#00000030"/><path d="M-3 -2V-10Q0 -14 8 -15L16 -23H33L41 -15Q50 -14 51 -9V-2Z" fill="${land('#d63a20', 0.04)}"/><path d="M12 -15L18 -21H24V-15ZM26 -21H32L37 -15H26Z" fill="${lit}"/><circle cx="8" cy="-2" r="5" fill="#1a1f24"/><circle cx="41" cy="-2" r="5" fill="#1a1f24"/><circle cx="8" cy="-2" r="2" fill="#c9d3d8"/><circle cx="41" cy="-2" r="2" fill="#c9d3d8"/></g>` : '';

  const hoop = s.hoops.team || isPro(s) ? `<g transform="translate(338 250)"><path d="M-3 0V-84H3V0Z" fill="${land('#2a3a48', 0.05)}"/><path d="M-26 -112H26V-74H-26Z" fill="${land('#f6f1e4', 0.05)}"/><path d="M-9 -98H9V-82H-9Z" fill="none" stroke="#d63a20" stroke-width="2.4"/><path d="M-11 -79L-6 -60H6L11 -79M-5 -79L2 -60M5 -79L-2 -60" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M-13 -79H13" stroke="#d63a20" stroke-width="4" stroke-linecap="round"/></g>` : '';
  const place = inSchool(s) || s.study ? school : city;
  const homes = hasHome(s) ? house(46, 214, '#f4e3c8', '#d8492f') : s.age < 26 ? house(46, 214, '#e9d6b4', '#2f6f80') : '';

  const spouse = partnerOf(s);
  const kids = living(s, 'child').filter((k) => k.age < 18).slice(0, 2);
  const size = s.age < 3 ? 0.66 : s.age < 13 ? 0.82 : 1;
  const put = (x: number, k: number, body: string) => `<g transform="translate(${x - 100 * k} ${300 - 220 * k}) scale(${k})">${body}</g>`;
  const jail = s.prison > 0;
  const family = jail ? '' : `${spouse ? put(158, 0.76, portrait(spouse.look, spouse.age, spouse.bond)) : ''}${kids.map((k, i) => put(i ? 372 : 324, k.age < 5 ? 0.42 : 0.5, portrait(k.look, k.age, k.bond))).join('')}`;
  const bars = jail ? `<rect width="480" height="300" fill="#3a3f4c"/><path d="M0 0H480V40H0Z" fill="#2b2f3a"/><rect x="318" y="58" width="96" height="70" fill="${top}"/><path d="M342 58v70M366 58v70M390 58v70" stroke="#23262f" stroke-width="6"/><path d="M318 128L200 300H420L414 128Z" fill="#ffffff" opacity=".06"/>` : '';

  return `<svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${s.age}-year-old in ${jail ? 'a prison cell' : 'the hills outside town'}">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".8" stop-color="${low}"/></linearGradient></defs>
${jail ? bars : `<rect width="480" height="300" fill="url(#sky)"/><g fill="#fff" opacity="${night}">${stars}</g>
<circle cx="${sun.x}" cy="${sun.y}" r="44" fill="${mix(low, '#ffffff', 0.5)}" opacity=".35"/><circle cx="${sun.x}" cy="${sun.y}" r="26" fill="${mix('#fff3c4', '#ff7a4a', Math.max(0, (t - 0.55) * 2))}"/>
${night > 0.2 ? `<g opacity="${night}"><circle cx="356" cy="56" r="21" fill="#f6efd6"/><circle cx="363" cy="51" r="5" fill="#ddd3b4"/><circle cx="349" cy="64" r="3.4" fill="#ddd3b4"/></g>` : ''}
<g fill="#fff" opacity="${0.6 * (1 - night)}"><path d="M70 70a13 13 0 0 1 24 -7a16 16 0 0 1 29 4a10 10 0 0 1 3 20H76a9 9 0 0 1 -6 -17zM300 46a9 9 0 0 1 17 -5a12 12 0 0 1 22 3a8 8 0 0 1 2 15H304a7 7 0 0 1 -4 -13z"/></g>
${far}${birds}<path d="M0 182Q70 140 150 172T310 160T480 170V300H0Z" fill="${land(ground[0], 0.42)}"/>
${place}
<path d="M0 214Q110 184 230 210T480 200V300H0Z" fill="${land(ground[1], 0.18)}"/>
${homes}${flora}${fence}
<path d="M0 246Q150 218 280 240T480 232V300H0Z" fill="${land(ground[2], 0.04)}"/>${ownCar}${meadow}${hoop}`}
${family}${put(240, size, portrait(s.look, s.age, s.stats.happy, !s.death))}
</svg>`;
}
