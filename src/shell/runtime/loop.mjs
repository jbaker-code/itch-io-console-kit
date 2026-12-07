/**
 * loop.mjs — the frame driver: runs emulator frames at the console's rate off a display-rate callback, and
 * pauses for any number of reasons at once.
 *
 * framesDue({ elapsedMs, carryMs, frameMs, maxFrames }) → { frames, carryMs }
 *   How many emulator frames are owed after elapsedMs, given the time carried over from last tick. More than
 *   maxFrames owed (a stalled tab) runs maxFrames and drops the backlog instead of fast-forwarding. The carry
 *   is what keeps the rate at the console's 60.0988 fps on a 60 Hz, 120 Hz or 144 Hz display alike: a tick
 *   runs 0, 1 or 2 frames and the remainder waits for the next tick.
 *
 * createLoop({ frameMs, runFrame, render, afterFrames?, schedule, cancel, now, maxFrames = 4 })
 *   → { start(), stop(), pause(reason), resume(reason), step(n), running, paused, reasons, frames }
 *   schedule(cb)/cancel(handle) are requestAnimationFrame/cancelAnimationFrame in the browser and a fake in a
 *   test; now() is the clock. Each tick runs runFrame() once per frame owed, then afterFrames(count) (the
 *   audio feed) and render() if any ran.
 *   pause(reason) / resume(reason): reasons are names ('blur', 'hidden', 'user', 'hooks'…); the loop runs
 *   only while none is held. While paused nothing is scheduled, and resuming restarts the clock from now, so
 *   the time spent paused is not owed as frames.
 *   step(n) runs n frames at once, whatever the pause state, then afterFrames and render (the test hooks'
 *   advanceFrame). frames counts every frame run.
 *   Nothing here reads a global (code-design C5): boot.mjs hands the real clock and scheduler in.
 */

export { framesDue, createLoop };

function framesDue({ elapsedMs, carryMs, frameMs, maxFrames }) {
  const total = carryMs + Math.max(0, elapsedMs);
  const owed = Math.floor(total / frameMs);
  if (owed > maxFrames) return { frames: maxFrames, carryMs: 0 };
  return { frames: owed, carryMs: total - owed * frameMs };
}

function createLoop({ frameMs, runFrame, render, afterFrames = () => {}, schedule, cancel, now, maxFrames = 4 }) {
  if (!(frameMs > 0)) throw new RangeError(`frameMs must be positive, got ${frameMs}`);
  const state = { started: false, last: 0, carry: 0, frames: 0 };
  const reasons = new Set();
  let handle = null;

  const run = (n) => {
    for (let i = 0; i < n; i++) { runFrame(); state.frames++; }
    if (n > 0) { afterFrames(n); render(); }
  };
  const live = () => state.started && reasons.size === 0;

  function tick() {
    handle = null;
    if (!live()) return;
    const t = now();
    const due = framesDue({ elapsedMs: t - state.last, carryMs: state.carry, frameMs, maxFrames });
    state.last = t;
    state.carry = due.carryMs;
    run(due.frames);
    if (live()) handle = schedule(tick);
  }

  function arm() {
    if (!live() || handle !== null) return;
    state.last = now();
    state.carry = 0;
    handle = schedule(tick);
  }
  function disarm() {
    if (handle !== null) cancel(handle);
    handle = null;
  }

  return {
    start() { if (state.started) return; state.started = true; arm(); },
    stop() { state.started = false; disarm(); },
    pause(reason) { reasons.add(String(reason)); disarm(); },
    resume(reason) { reasons.delete(String(reason)); arm(); },
    step(n = 1) {
      const count = Math.max(0, Math.floor(Number(n) || 0));
      run(count);
      return state.frames;
    },
    get running() { return live(); },
    get paused() { return reasons.size > 0; },
    get reasons() { return [...reasons].sort(); },
    get frames() { return state.frames; },
  };
}
