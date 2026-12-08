// Keyboard + pointer input, starter pattern: held keys give a direction, one-shot presses
// (pass, tackle, pause, start) are edge flags that the consumer clears after handling, so a
// press between two frames is never lost and never counted twice.
//
// Controls: WASD/arrows move, X/click pass, Space shoot (hold to charge), Shift sprint,
// C slide tackle, P/Esc pause, Enter/click start/restart.
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const PASS = new Set(['KeyX']);
const SHOOT = new Set(['Space']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const TACKLE = new Set(['KeyC']);
const PAUSE = new Set(['KeyP', 'Escape']);
const START = new Set(['Enter', 'NumpadEnter']);
/** Difficulty keys: Digit1/2/3 → one-shot `input.difficulty`, cleared by the consumer. */
const DIFFICULTY_KEYS = { Digit1: 'amateur', Digit2: 'pro', Digit3: 'legend' };

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    /** Edge flag: set on X / click, cleared by the consumer after the pass. */
    pass: false,
    /** Held: Space, held to charge a shot. */
    shoot: false,
    /** Held: Shift. */
    sprint: false,
    /** Edge flag: set on C, cleared by the consumer after the tackle. */
    tackle: false,
    /** Edge flag: set on P / Esc, cleared by the consumer after toggling pause. */
    pause: false,
    /** Edge flag: set on Enter / click, cleared by the consumer after starting. */
    start: false,
    /** One-shot difficulty pick ('amateur' | 'pro' | 'legend'), set on Digit1/2/3. */
    difficulty: null,
    /** Click edge flag + logical 1280x720 coords of the last pointerdown. */
    click: false,
    clickX: 0,
    clickY: 0,
    /** Normalised movement vector from the held direction keys. */
    direction() {
      const x = (this.right ? 1 : 0) - (this.left ? 1 : 0);
      const y = (this.down ? 1 : 0) - (this.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Clear every edge flag (used when changing phase). */
    clearEdges() {
      this.pass = false;
      this.tackle = false;
      this.pause = false;
      this.start = false;
      this.difficulty = null;
      this.click = false;
    },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) input.up = true;
    else if (DOWN.has(event.code)) input.down = true;
    else if (LEFT.has(event.code)) input.left = true;
    else if (RIGHT.has(event.code)) input.right = true;
    else if (PASS.has(event.code)) {
      if (!event.repeat) input.pass = true;
    } else if (SHOOT.has(event.code)) input.shoot = true;
    else if (SPRINT.has(event.code)) input.sprint = true;
    else if (TACKLE.has(event.code)) {
      if (!event.repeat) input.tackle = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) input.pause = true;
    } else if (START.has(event.code)) {
      if (!event.repeat) input.start = true;
    } else if (DIFFICULTY_KEYS[event.code]) {
      if (!event.repeat) input.difficulty = DIFFICULTY_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) input.up = false;
    else if (DOWN.has(event.code)) input.down = false;
    else if (LEFT.has(event.code)) input.left = false;
    else if (RIGHT.has(event.code)) input.right = false;
    else if (SHOOT.has(event.code)) input.shoot = false;
    else if (SPRINT.has(event.code)) input.sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.shoot = false;
    input.sprint = false;
  });
  // Click = start on the title / full-time screens, pass during play. The consumer decides
  // which meaning applies and clears the other flag. Also records the click in logical
  // 1280x720 coords (same letterbox math as render.js) so the title screen can hit-test
  // the difficulty buttons; start+pass are still set as before — match.js sorts it out.
  if (canvas) {
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(canvas.width / 1280, canvas.height / 720);
      const ox = (canvas.width - 1280 * scale) / 2;
      const oy = (canvas.height - 720 * scale) / 2;
      const devX = (event.clientX - rect.left) * (canvas.width / rect.width);
      const devY = (event.clientY - rect.top) * (canvas.height / rect.height);
      input.clickX = (devX - ox) / scale;
      input.clickY = (devY - oy) / scale;
      input.click = true;
      input.start = true;
      input.pass = true;
    });
  }
  return input;
}
