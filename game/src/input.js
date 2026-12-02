// Sunpatch Garden — input: mouse position and clicks (scaled to the logical
// 1280x480 canvas) plus the keyboard. Clicks queue up for the main loop to
// interpret against beds, seed cards and buttons; keys raise action bits.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_END_DAY = 1 << 2;
export const ACTION_MUTE = 1 << 3;

/** Create input handling on a canvas. Returns the live state. */
export function createInput(canvas) {
  const mouse = { x: 0, y: 0, inside: false };
  const clicks = [];
  let actions = 0;
  const keys = new Set();

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    clicks.push(p);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    keys.add(key);
    // Space starts the game on the title screen and ends the day while playing;
    // the main loop decides which, by the screen it is on.
    if (key === ' ' || key === 'enter') {
      actions |= ACTION_CONFIRM | ACTION_END_DAY;
      event.preventDefault();
    } else if (key === 'p' || key === 'escape') {
      actions |= ACTION_PAUSE;
    } else if (key === 'm') {
      actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });

  return {
    mouse,
    /** All clicks since the last call, in logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Action bits raised since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Is a key held down right now? */
    isDown(key) {
      return keys.has(key);
    },
  };
}
