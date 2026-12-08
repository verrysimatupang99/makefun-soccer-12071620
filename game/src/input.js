const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'KeyJ', 'KeyK', 'KeyL', 'KeyX', 'KeyC', 'KeyV', 'KeyQ', 'KeyE', 'KeyF', 'KeyR',
  'KeyT', 'KeyG', 'KeyU', 'Digit4', 'Digit5', 'Digit6',
  'ShiftLeft', 'ShiftRight', 'Digit1', 'Digit2', 'Digit3', 'Enter', 'Escape', 'Space', 'KeyM',
]);

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      clicked: false,
      moved: false,
      rightDown: false,
      rightClicked: false,
      rightReleased: false,
    };
    this.anyActivity = false;
    this.trustedActivity = false;

    window.addEventListener('keydown', (event) => {
      if (GAME_KEYS.has(event.code)) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
      this.anyActivity = true;
      if (event.isTrusted) this.trustedActivity = true;
    });
    window.addEventListener('keyup', (event) => {
      if (GAME_KEYS.has(event.code)) event.preventDefault();
      this.keys.delete(event.code);
      this.released.add(event.code);
      this.anyActivity = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointermove', (event) => {
      this.updateMouse(event);
      this.mouse.moved = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.updateMouse(event);
      this.mouse.moved = true;
      if (event.button === 2) {
        this.mouse.rightDown = true;
        this.mouse.rightClicked = true;
      } else {
        this.mouse.down = true;
        this.mouse.clicked = true;
      }
      this.anyActivity = true;
      if (event.isTrusted) this.trustedActivity = true;
      canvas.focus();
      event.preventDefault();
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 2) {
        this.mouse.rightDown = false;
        this.mouse.rightReleased = true;
      } else {
        this.mouse.down = false;
      }
    });
  }

  updateMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
    this.mouse.y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
  }

  down(code) {
    return this.keys.has(code);
  }

  anyDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  justPressed(code) {
    return this.pressed.has(code);
  }

  anyPressed(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  anyReleased(...codes) {
    return codes.some((code) => this.released.has(code));
  }

  movementAxis() {
    const x = (this.anyDown('ArrowRight', 'KeyD') ? 1 : 0) - (this.anyDown('ArrowLeft', 'KeyA') ? 1 : 0);
    const y = (this.anyDown('ArrowDown', 'KeyS') ? 1 : 0) - (this.anyDown('ArrowUp', 'KeyW') ? 1 : 0);
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len, active: true } : { x: 0, y: 0, active: false };
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
    this.mouse.rightReleased = false;
  }
}
