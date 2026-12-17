/**
 * test-options.mjs — the pure parts of `<command> electron test`: the argument parse and the choice of game folder for the suite.
 * The router and the Electron spec both import it, so the choice can be unit-tested without launching Electron.
 *
 *   parseTestArgs(args) → { rest, game, sample, error }   --game <dir> / --game=<dir> and --sample are ours, the rest goes to Playwright;
 *                                                         error is a message when --game has no folder or both flags are given
 *   pickTestGame(env, ownExample) → string | null          the game folder the suite checks: CONSOLE_KIT_GAME, else ownExample under
 *                                                         --sample (CONSOLE_KIT_SAMPLE=1) or the SDK's own fixture run (no CONSOLE_KIT_ROOT),
 *                                                         else null, which means paths.game (what a build uses)
 */
export { parseTestArgs, pickTestGame };

function parseTestArgs(args) {
  const rest = [];
  let game = null;
  let sample = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--sample') { sample = true; continue; }
    const m = /^--game(?:=(.*))?$/.exec(args[i]);
    if (!m) { rest.push(args[i]); continue; }
    game = m[1] ?? args[++i];
    if (!game) return { rest, game: null, sample, error: '--game needs a folder' };
  }
  if (game && sample) return { rest, game, sample, error: '--game and --sample cannot be used together' };
  return { rest, game, sample, error: null };
}

function pickTestGame(env, ownExample) {
  if (env.CONSOLE_KIT_GAME) return env.CONSOLE_KIT_GAME;
  if (env.CONSOLE_KIT_SAMPLE === '1' || !env.CONSOLE_KIT_ROOT) return ownExample;
  return null;
}
