/**
 * testhooks.mjs — the browser tests' handle on the running game, declared in one place (code-design C11).
 *
 * createTestHooks({ adapter, loop, audio, readScreen, setButton, startGame }) → the object boot.mjs publishes as
 * `window.__consoleKit`. Always present in the built file: every member is inert until a test calls it, the
 * object holds no state of its own, and nothing in the game reads it. (Leaving it in costs a few hundred
 * bytes and means the shipped file is the tested file.)
 *
 *   advanceFrame(n = 1) → frame count   Holds the live loop (pause reason 'hooks', so the test owns time
 *                                       from then on), runs n emulator frames, feeds audio, draws once.
 *   resume()                            Lets the live loop run again after advanceFrame.
 *   startGame()                         Dismisses the start screen the way its Start button does. Not a user
 *                                       gesture, so sound stays off until a real click or key press (the audio
 *                                       tests rely on that to start sound when they choose).
 *   press(name, player = 1)             Presses a pad button ('a', 'b', 'select', 'start', 'up', 'down',
 *   release(name, player = 1)           'left', 'right') through the same path as the keyboard.
 *   screen() → { name, frames, paused, reasons, width, height, cssWidth, cssHeight, aspect, scaling,
 *                fullscreen, storage, volume }   What the player is looking at. name is 'start', 'game',
 *                                       'overlay' or 'about' (the top one showing).
 *   frameHash() → number                FNV-1a over the adapter's last frame (RGB), not the canvas, so it is
 *                                       exact and independent of scaling.
 *   audioStats(reset = false)           The audio module's stats (sample counts, peak, underruns, state).
 *
 * readScreen() is boot.mjs's function that gathers the screen() facts from the live modules. Reads no globals.
 */

export { createTestHooks, frameHashOf };

// FNV-1a over the RGB of an RGBA buffer (alpha skipped: always 255)
function frameHashOf(rgba) {
  let h = 0x811c9dc5;
  for (let i = 0; i < rgba.length; i += 4) {
    h = Math.imul(h ^ rgba[i], 0x01000193);
    h = Math.imul(h ^ rgba[i + 1], 0x01000193);
    h = Math.imul(h ^ rgba[i + 2], 0x01000193);
  }
  return h >>> 0;
}

function createTestHooks({ adapter, loop, audio, readScreen, setButton, startGame = () => {} }) {
  return Object.freeze({
    advanceFrame(n = 1) {
      loop.pause('hooks');
      return loop.step(n);
    },
    resume() { loop.resume('hooks'); },
    startGame() { startGame(); },
    press(name, player = 1) { setButton(player, name, true); },
    release(name, player = 1) { setButton(player, name, false); },
    screen: () => readScreen(),
    frameHash: () => frameHashOf(adapter.pixels()),
    audioStats: (reset = false) => audio.stats(reset),
  });
}
