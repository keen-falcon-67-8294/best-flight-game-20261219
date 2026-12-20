// Keyboard and mouse for the Kestrel.
//
// Stick: arrow keys or WASD pitch and roll (W / Up pushes the nose down like a
// real stick is optional — here Up climbs, the friendly way), Shift / Ctrl or
// R / F work the throttle, and holding the mouse button turns the pointer into
// the stick: offset from screen centre pitches and rolls. Space / Enter / click
// confirms, P pauses, M mutes, H shows help.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_HELP = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseDown = false;
  let mouseX = 0.5;
  let mouseY = 0.5;
  let wheelThrottle = 0;

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyM') actions |= ACTION_MUTE;
    if (code === 'KeyH') actions |= ACTION_HELP;
    if (code === 'KeyR' && event.shiftKey) actions |= ACTION_RESTART;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerDown(event) {
    mouseDown = true;
    mouseX = event.clientX / Math.max(1, window.innerWidth);
    mouseY = event.clientY / Math.max(1, window.innerHeight);
    actions |= ACTION_CONFIRM;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    mouseX = event.clientX / Math.max(1, window.innerWidth);
    mouseY = event.clientY / Math.max(1, window.innerHeight);
  }

  function onPointerUp() {
    mouseDown = false;
  }

  function onWheel(event) {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.14 : -0.14;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function axis(negCodes, posCodes) {
    let v = 0;
    for (const code of negCodes) if (keys.has(code)) v -= 1;
    for (const code of posCodes) if (keys.has(code)) v += 1;
    return v;
  }

  return {
    /** Current stick + throttle request, each -1..1 (throttle is a rate). */
    flight() {
      let pitch = axis(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']);
      let roll = axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']);
      if (mouseDown) {
        // Pointer as stick: above centre climbs, right of centre banks right.
        const mp = Math.max(-1, Math.min(1, (0.5 - mouseY) * 2.6));
        const mr = Math.max(-1, Math.min(1, (mouseX - 0.5) * 2.6));
        if (Math.abs(mp) > Math.abs(pitch)) pitch = mp;
        if (Math.abs(mr) > Math.abs(roll)) roll = mr;
      }
      let throttleDelta = axis(['ControlLeft', 'ControlRight', 'KeyF'], ['ShiftLeft', 'ShiftRight', 'KeyR']);
      if (wheelThrottle !== 0) {
        throttleDelta += Math.sign(wheelThrottle) * 2.2;
        wheelThrottle -= Math.sign(wheelThrottle) * Math.min(Math.abs(wheelThrottle), 0.05);
      }
      return { pitch, roll, throttleDelta: Math.max(-1.6, Math.min(1.6, throttleDelta)) };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    get mouseDown() {
      return mouseDown;
    },
  };
}
