export function createInputState(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: {
      x: canvas.width / 2,
      y: canvas.height / 2,
      down: false,
      clicked: false,
      rightClicked: false,
    },
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    if (event.button === 0) {
      input.mouse.down = true;
      input.mouse.clicked = true;
    }
    if (event.button === 2) input.mouse.rightClicked = true;
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

export function readMovement(input) {
  const keys = input.keys;
  return {
    moveX: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
    moveY: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
  };
}

export function consumePressed(input, key) {
  const normalized = key.toLowerCase();
  if (!input.pressed.has(normalized)) return false;
  input.pressed.delete(normalized);
  return true;
}

export function clearFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.mouse.rightClicked = false;
}
