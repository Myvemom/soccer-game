// Kickoff Cup — input: keyboard and mouse, read fresh every frame.
// The game never reads a key anywhere else, so a headless test can drive
// the same game by pressing the same keys.

export function makeInput() {
  return {
    keys: new Set(), // currently held, by e.code
    pressed: new Set(), // pressed since the last frame was read
    mouseX: 0,
    mouseY: 0,
    mousePressed: false,
    mouseClicked: false,
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mousePressed = true;
    input.mouseClicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mousePressed = false;
  });
  return input;
}

// The movement direction from WASD / arrow keys, as -1..1 on each axis.
export function moveAxis(input) {
  const keys = input.keys;
  const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  return { x, y };
}

export function isDown(input, ...codes) {
  return codes.some((code) => input.keys.has(code));
}

export function wasPressed(input, ...codes) {
  return codes.some((code) => input.pressed.has(code));
}

// Call once per frame after the game has read the input, so a press is
// only ever seen by one frame.
export function endFrame(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
