import { Engine } from '../../src/index';
import { Title } from './scenes/Title';
import { defineSounds } from './sounds';

const engine = new Engine({
  width: 320,
  height: 180,
  parent: document.getElementById('game')!,
  pixelArt: true,
  background: '#140b17',
});

engine.input.bindAll({
  left: ['ArrowLeft', 'KeyA', 'PadLeft', 'PadStickLeft'],
  right: ['ArrowRight', 'KeyD', 'PadRight', 'PadStickRight'],
  jump: ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'PadA'],
  pause: ['Escape', 'KeyP', 'PadStart'],
  mute: ['KeyM', 'PadSelect'],
  restart: ['KeyR', 'PadY'],
  confirm: ['Space', 'Enter', 'KeyZ', 'PadA', 'PadStart', 'Mouse0'],
});

defineSounds(engine.audio);

// On-screen buttons (handy on touch screens) feed the same input codes as the keyboard.
for (const el of document.querySelectorAll<HTMLElement>('[data-code]')) {
  const code = el.dataset.code!;
  const release = () => {
    el.classList.remove('down');
    engine.input.keyUp(code);
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('down');
    engine.input.keyDown(code);
  });
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Make sure the pixel font is in before the title draws (it falls back to monospace meanwhile).
void document.fonts?.load('8px "Silkscreen"');

engine.start(new Title());

// Handy for poking at the engine from the browser console.
(window as unknown as { engine: Engine }).engine = engine;
