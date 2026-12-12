/**
 * Unified input: keyboard, mouse/touch (pointer events) and gamepads, with named actions.
 *
 * Every input is identified by a *code* string:
 * - keyboard: `KeyboardEvent.code` values such as `KeyA`, `Space`, `ArrowLeft`, `Escape`
 * - pointer buttons: `Mouse0` (left / touch), `Mouse1` (middle), `Mouse2` (right)
 * - gamepad (any pad, standard mapping): `PadA`, `PadB`, `PadX`, `PadY`, `PadLB`, `PadRB`, `PadLT`, `PadRT`,
 *   `PadSelect`, `PadStart`, `PadL3`, `PadR3`, `PadUp`, `PadDown`, `PadLeft`, `PadRight`,
 *   plus left-stick directions `PadStickLeft`, `PadStickRight`, `PadStickUp`, `PadStickDown`
 *
 * "Pressed" and "released" are edge events that are visible for exactly one fixed update,
 * however many fixed updates run per rendered frame, so no tap is ever missed or doubled.
 */

const PAD_BUTTONS = [
  'PadA',
  'PadB',
  'PadX',
  'PadY',
  'PadLB',
  'PadRB',
  'PadLT',
  'PadRT',
  'PadSelect',
  'PadStart',
  'PadL3',
  'PadR3',
  'PadUp',
  'PadDown',
  'PadLeft',
  'PadRight',
] as const;

/** Keys whose default browser behaviour (scrolling) is suppressed while the game has focus. */
const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

export interface PointerState {
  /** Position in virtual screen pixels. */
  x: number;
  y: number;
  /** Whether the pointer is over the canvas. */
  over: boolean;
  /** Wheel delta accumulated since the last fixed update. */
  wheel: number;
}

export interface InputOptions {
  /** Element that receives pointer events (usually the canvas). */
  target?: HTMLElement;
  /** Maps client coordinates to virtual pixels (usually `renderer.clientToVirtual`). */
  toVirtual?: (clientX: number, clientY: number) => { x: number; y: number };
  /** Stick deflection needed to count as a direction. Default 0.4. */
  deadzone?: number;
}

export class Input {
  readonly pointer: PointerState = { x: 0, y: 0, over: false, wheel: 0 };
  deadzone: number;
  /** Called on the first user gesture (used to unlock audio). */
  onFirstGesture: (() => void) | null = null;

  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly released = new Set<string>();
  private readonly actions = new Map<string, string[]>();
  private readonly padDown = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private rightStickX = 0;
  private rightStickY = 0;
  private gestured = false;
  private detachFns: (() => void)[] = [];
  private readonly toVirtual: (clientX: number, clientY: number) => { x: number; y: number };

  constructor(options: InputOptions = {}) {
    this.deadzone = options.deadzone ?? 0.4;
    this.toVirtual = options.toVirtual ?? ((x, y) => ({ x, y }));
    if (options.target) this.attach(options.target);
  }

  // ---------------------------------------------------------------- queries

  /** True while the code (or any code bound to the action) is held. */
  isDown(codeOrAction: string): boolean {
    return this.some(codeOrAction, this.down);
  }

  /** True during the one fixed update after it was pressed. */
  isPressed(codeOrAction: string): boolean {
    return this.some(codeOrAction, this.pressed);
  }

  /** True during the one fixed update after it was released. */
  isReleased(codeOrAction: string): boolean {
    return this.some(codeOrAction, this.released);
  }

  /** -1, 0 or 1 from two opposing codes/actions, e.g. `input.axis('left', 'right')`. */
  axis(negative: string, positive: string): number {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }

  /** Analog left stick, with the deadzone applied. Each axis is in [-1, 1]. */
  get stick(): { x: number; y: number } {
    return { x: this.stickX, y: this.stickY };
  }

  get rightStick(): { x: number; y: number } {
    return { x: this.rightStickX, y: this.rightStickY };
  }

  /** True if anything at all was pressed this update ("press any key"). */
  get anyPressed(): boolean {
    return this.pressed.size > 0;
  }

  // ---------------------------------------------------------------- actions

  /** Binds an action name to one or more codes, replacing previous bindings. */
  bind(action: string, codes: string[]): this {
    this.actions.set(action, [...codes]);
    return this;
  }

  /** Binds several actions at once: `input.bindAll({ jump: ['Space', 'PadA'], left: ['KeyA'] })`. */
  bindAll(map: Record<string, string[]>): this {
    for (const [action, codes] of Object.entries(map)) this.bind(action, codes);
    return this;
  }

  bindings(action: string): readonly string[] {
    return this.actions.get(action) ?? [];
  }

  // ---------------------------------------------------------------- engine hooks

  /** Polls gamepads. Called by the engine at the start of every fixed update. */
  beginStep(): void {
    this.pollGamepads();
  }

  /** Clears edge events. Called by the engine at the end of every fixed update. */
  endStep(): void {
    this.pressed.clear();
    this.released.clear();
    this.pointer.wheel = 0;
  }

  /** Releases everything (e.g. when the window loses focus) so no key gets stuck. */
  reset(): void {
    for (const code of this.down) this.released.add(code);
    this.down.clear();
    this.padDown.clear();
  }

  // ---------------------------------------------------------------- raw events (public for tests and custom sources)

  keyDown(code: string): void {
    this.gesture();
    if (this.down.has(code)) return; // OS key repeat
    this.down.add(code);
    this.pressed.add(code);
  }

  keyUp(code: string): void {
    if (!this.down.has(code)) return;
    this.down.delete(code);
    this.released.add(code);
  }

  pointerMove(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  // ---------------------------------------------------------------- DOM wiring

  /** Starts listening to keyboard events on the window and pointer events on `target`. */
  attach(target: HTMLElement): void {
    this.detach();
    const on = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Window,
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.detachFns.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };

    on(window, 'keydown', (e) => {
      if (e.isComposing) return;
      if (SCROLL_KEYS.has(e.code) || this.isBound(e.code)) e.preventDefault();
      this.keyDown(e.code);
    });
    on(window, 'keyup', (e) => this.keyUp(e.code));
    on(window, 'blur', () => this.reset());

    const move = (e: PointerEvent) => {
      const p = this.toVirtual(e.clientX, e.clientY);
      this.pointerMove(p.x, p.y);
    };
    on(target, 'pointermove', move);
    on(target, 'pointerdown', (e) => {
      move(e);
      target.focus({ preventScroll: true });
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        /* not supported for this pointer */
      }
      this.keyDown(`Mouse${e.button}`);
      e.preventDefault();
    });
    on(target, 'pointerup', (e) => {
      move(e);
      this.keyUp(`Mouse${e.button}`);
    });
    on(target, 'pointercancel', (e) => this.keyUp(`Mouse${e.button}`));
    on(target, 'pointerenter', () => (this.pointer.over = true));
    on(target, 'pointerleave', () => (this.pointer.over = false));
    on(
      target,
      'wheel',
      (e) => {
        this.pointer.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
    on(target, 'contextmenu', (e) => e.preventDefault());
  }

  detach(): void {
    for (const fn of this.detachFns) fn();
    this.detachFns = [];
  }

  private gesture(): void {
    if (this.gestured) return;
    this.gestured = true;
    this.onFirstGesture?.();
  }

  private isBound(code: string): boolean {
    for (const codes of this.actions.values()) if (codes.includes(code)) return true;
    return false;
  }

  private some(codeOrAction: string, set: Set<string>): boolean {
    const codes = this.actions.get(codeOrAction);
    if (!codes) return set.has(codeOrAction);
    for (const c of codes) if (set.has(c)) return true;
    return false;
  }

  private pollGamepads(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const now = new Set<string>();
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
      const dz = this.deadzone;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.abs(ax) > Math.abs(sx)) sx = ax;
      if (Math.abs(ay) > Math.abs(sy)) sy = ay;
      if (Math.abs(pad.axes[2] ?? 0) > Math.abs(rx)) rx = pad.axes[2]!;
      if (Math.abs(pad.axes[3] ?? 0) > Math.abs(ry)) ry = pad.axes[3]!;
      if (ax < -dz) now.add('PadStickLeft');
      if (ax > dz) now.add('PadStickRight');
      if (ay < -dz) now.add('PadStickUp');
      if (ay > dz) now.add('PadStickDown');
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
}
