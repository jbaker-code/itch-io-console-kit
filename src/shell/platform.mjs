/**
 * platform.mjs — the one seam a wrapper (the Electron preload, later maybe others) uses to give the game a
 * native feature (layout-and-artifact L13). The wrapper fills a global object; the game only reads it, once.
 *
 * readPlatform({ host, name }) → frozen { provided, name, quit, openExternal, share }
 *   host   the global object to look on (boot.mjs passes `window`; a test passes a plain object).
 *   name   the global's name. The harness uses PLATFORM_NAME, "ConsoleKitPlatform": the harness, not the game,
 *          owns the wrapper, so one name serves every game built with it.
 *   Each feature is the wrapper's function, or null when the wrapper did not provide it (or there is no
 *   wrapper, as in a browser). A member that is not a function counts as absent. The UI shows a control for
 *   a feature only when it is not null. `provided` is true when the global exists at all.
 *
 * Never throws: a global whose getter throws reads as no wrapper. Reads nothing else from `host`.
 */

export { readPlatform, PLATFORM_NAME, PLATFORM_FEATURES };

const PLATFORM_NAME = 'ConsoleKitPlatform';
const PLATFORM_FEATURES = Object.freeze(['quit', 'openExternal', 'share']);

function readPlatform({ host, name = PLATFORM_NAME }) {
  let source = null;
  try { source = host ? host[name] : null; } catch { source = null; }
  const provided = source !== null && typeof source === 'object';
  const out = { provided, name };
  for (const feature of PLATFORM_FEATURES) {
    let fn = null;
    if (provided) {
      try { fn = typeof source[feature] === 'function' ? source[feature].bind(source) : null; } catch { fn = null; }
    }
    out[feature] = fn;
  }
  return Object.freeze(out);
}
