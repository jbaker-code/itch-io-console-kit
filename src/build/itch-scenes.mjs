/**
 * itch-scenes.mjs — how a game's itch screenshots are reached (taps through the test hooks) and what they are called.
 *
 * The shots after the start screen (screenshot-1-start.png) come from, in order of precedence:
 *   1. the game's config, itch.screenshots = [{ name, steps, caption }, …] (any number; game data, so it lives with the game);
 *   2. a kit's per-slug table, kit.itch.scenes[slug] = { play: { name, steps }, mode: { name, steps } } (a kit's default for a game it ships);
 *   3. the generic default: Start pressed, then 300 and 1200 frames of play (screenshot-2-play.png, screenshot-3-later.png).
 * A shot's `name` is a file name ending in .png, or a plain word that becomes screenshot-<n>-<word>.png (n counts the start screen as 1).
 * A shot's `caption` is the line the listing shows next to it. A step is ['wait', frames], ['hold', button], ['release', button]
 * or ['tap', button, holdFrames, framesAfter].
 *
 *   shotsFor(slug, { scenes, screenshots, buttons }) → [{ name, steps, caption }]   (throws ScreenshotError on a bad shot)
 *   sceneFor(slug, opts) → { play, mode }                the first two shots, in the older shape
 *   sceneNames(slug, opts) → [name, …]                   the shot names after the start screen (the listing is filled with them, so the page and `itch images` agree)
 *   sourceFor(config, kit) → opts                        what a caller passes: the config's screenshots, the kit's scenes and the kit's button names
 *   validateShots(shots, { buttons }) → [problem]        the step-tuple SHAPE only; button names are checked against `buttons` (the kit's
 *                                                        schema.BUTTONS) when given, so no console fact is in here
 * Pure data; no browser.
 */

export { TAP, ScreenshotError, shotsFor, sceneFor, sceneNames, sourceFor, validateShots };

class ScreenshotError extends Error {
  constructor(problems) {
    super(`itch.screenshots is not valid: ${problems.join('; ')}`);
    this.name = 'ScreenshotError';
    this.problems = problems;
  }
}

// TAP(button, hold, after) builds a step for a kit's table
const TAP = (button, hold = 6, after = 30) => ['tap', button, hold, after];
const DEFAULT_SCENE = () => ({
  play: { name: 'screenshot-2-play.png', steps: [['wait', 500], TAP('start', 6, 300)] },
  mode: { name: 'screenshot-3-later.png', steps: [['wait', 500], TAP('start', 6, 1200)] },
});

const frames = (v) => Number.isInteger(v) && v >= 0;

// The shape of one step; the button name is checked only when the caller knows the kit's buttons.
function stepProblem(step, buttons) {
  if (!Array.isArray(step) || typeof step[0] !== 'string') return 'a step is an array that starts with wait, hold, release or tap';
  const [kind, a, b, c] = step;
  const button = (x) => (typeof x === 'string' && x !== '' ? (buttons && !buttons.includes(x) ? `unknown button "${x}", expected one of ${buttons.join(', ')}` : null) : 'the button must be a name');
  switch (kind) {
    case 'wait': return step.length === 2 && frames(a) ? null : '["wait", frames] takes one whole number of frames';
    case 'hold': case 'release': return step.length === 2 ? button(a) : `["${kind}", button] takes one button name`;
    case 'tap': return step.length === 4 && frames(b) && frames(c) ? button(a) : '["tap", button, holdFrames, framesAfter] takes a button and two whole numbers';
    default: return `unknown step "${kind}", expected wait, hold, release or tap`;
  }
}

function validateShots(shots, { buttons = null } = {}) {
  if (!Array.isArray(shots)) return ['itch.screenshots must be an array'];
  const problems = [];
  const seen = new Set();
  shots.forEach((shot, i) => {
    const at = `shot ${i + 1}`;
    if (shot === null || typeof shot !== 'object' || Array.isArray(shot)) { problems.push(`${at}: must be an object { name, steps, caption }`); return; }
    if (typeof shot.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(shot.name)) problems.push(`${at}: name must be a file name or a plain word (letters, digits, . _ -)`);
    else if (seen.has(shot.name)) problems.push(`${at}: the name "${shot.name}" is used twice`);
    else seen.add(shot.name);
    if (!Array.isArray(shot.steps)) problems.push(`${at}: steps must be an array`);
    else shot.steps.forEach((s, j) => { const p = stepProblem(s, buttons); if (p) problems.push(`${at}, step ${j + 1}: ${p}`); });
    if (shot.caption !== undefined && typeof shot.caption !== 'string') problems.push(`${at}: caption must be text`);
  });
  return problems;
}

// i is the index among the shots after the start screen, so the first is screenshot 2
const shotFile = (name, i) => (/\.png$/i.test(name) ? name : `screenshot-${i + 2}-${name}.png`);

function shotsFor(slug, { scenes = {}, screenshots = [], buttons = null } = {}) {
  if (Array.isArray(screenshots) && screenshots.length) {
    const problems = validateShots(screenshots, { buttons });
    if (problems.length) throw new ScreenshotError(problems);
    return screenshots.map((s, i) => ({ name: shotFile(s.name, i), steps: s.steps, caption: s.caption ?? '' }));
  }
  const scene = Object.hasOwn(scenes, slug) ? scenes[slug] : DEFAULT_SCENE();
  return [scene.play, scene.mode].map((s) => ({ name: s.name, steps: s.steps, caption: s.caption ?? '' }));
}

const sceneFor = (slug, opts) => { const [play, mode] = shotsFor(slug, opts); return { play, mode: mode ?? play }; };
const sceneNames = (slug, opts) => shotsFor(slug, opts).map((s) => s.name);
const sourceFor = (config, kit) => ({ scenes: kit.itch?.scenes ?? {}, screenshots: config.itch?.screenshots ?? [], buttons: kit.schema?.BUTTONS ?? null });
