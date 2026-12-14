// Keyboard input. Arrow keys, WASD and vi keys (hjkl) all move one turn per press;
// the action keys are one-shot presses queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_INTERACT = 2;
export const ACTION_LURE = 4;
export const ACTION_TORCH = 8;
export const ACTION_BRIBE = 16;
export const ACTION_RATION = 32;
export const ACTION_POTION = 64;
export const ACTION_WAIT = 128;
export const ACTION_NEW = 256;

const MOVE = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
};

export function createInput() {
  let move = null;
  let actions = 0;
  const onKey = (event) => {
    if (MOVE[event.code]) {
      if (!event.repeat) move = MOVE[event.code];
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyE') actions |= ACTION_INTERACT;
    else if (event.code === 'KeyF') actions |= ACTION_LURE;
    else if (event.code === 'KeyT') actions |= ACTION_TORCH;
    else if (event.code === 'KeyB') actions |= ACTION_BRIBE;
    else if (event.code === 'KeyR') actions |= ACTION_RATION;
    else if (event.code === 'KeyQ') actions |= ACTION_POTION;
    else if (event.code === 'Period' || event.code === 'NumpadDecimal') actions |= ACTION_WAIT;
    else if (event.code === 'KeyN') actions |= ACTION_NEW;
    else return;
    event.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('blur', () => { move = null; });
  return {
    /** The next queued step [dx, dy], or null. */
    takeMove() {
      const m = move;
      move = null;
      return m;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
