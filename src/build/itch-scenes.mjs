/**
 * itch-scenes.mjs — how each game's itch screenshots are reached (taps through the test hooks) and what they are called.
 *
 * A kit may supply a per-game table, kit.itch.scenes[slug] = { play: { name, steps }, mode: { name, steps } }; a game
 * without an entry gets Start pressed and then 300 and 1200 frames of play (screenshot-2-play.png, screenshot-3-later.png).
 * sceneFor(slug, { scenes }) → the scene; sceneNames(slug, { scenes }) → the two screenshot names after the start screen
 * (the listing template is filled with them, so the page and `itch images` agree). Pure data; no browser. The SDK holds
 * no per-game scenes: they are game data, and arrive with the kit.
 */

export { TAP, sceneFor, sceneNames };

// A step is [button, holdFrames, framesAfter] (a press and release) or ['hold', button] / ['release', button] or ['wait', frames].
// TAP(button, hold, after) builds a step for a kit's table
const TAP = (button, hold = 6, after = 30) => ['tap', button, hold, after];
const DEFAULT_SCENE = (slug) => ({
  play: { name: 'screenshot-2-play.png', steps: [['wait', 500], TAP('start', 6, 300)] },
  mode: { name: 'screenshot-3-later.png', steps: [['wait', 500], TAP('start', 6, 1200)] },
});
const sceneFor = (slug, { scenes = {} } = {}) => (Object.hasOwn(scenes, slug) ? scenes[slug] : DEFAULT_SCENE(slug));
const sceneNames = (slug, opts) => [sceneFor(slug, opts).play.name, sceneFor(slug, opts).mode.name];
