// Embervale — keyboard and mouse, translated into canvas coordinates and
// one-frame click events the game loop consumes.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.clicked = null;
    this.pressed = new Set();
    this.wheel = 0;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('mousemove', (event) => {
      const point = this.toCanvas(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
    });
    canvas.addEventListener('mousedown', (event) => {
      const point = this.toCanvas(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.down = true;
      this.clicked = { x: point.x, y: point.y, button: event.button };
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheel += Math.sign(event.deltaY);
    }, { passive: false });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  isDown(...keys) {
    return keys.some((key) => this.keys.has(key));
  }

  /** True once for a key pressed since the last frame; consumed by the caller. */
  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  /** Take the pending click, if any, and clear it so it fires exactly once. */
  takeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  /** Movement vector from WASD or arrows, normalized, in world units. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('a', 'arrowleft')) x -= 1;
    if (this.isDown('d', 'arrowright')) x += 1;
    if (this.isDown('w', 'arrowup')) y -= 1;
    if (this.isDown('s', 'arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const length = Math.hypot(x, y);
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  /** Clear the one-frame events; the game loop calls this at the end of each frame. */
  endFrame() {
    this.clicked = null;
    this.pressed.clear();
    this.wheel = 0;
  }
}
