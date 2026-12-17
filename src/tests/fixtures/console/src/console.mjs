/**
 * console.mjs — the fixture console's browser-safe facts, imported by both the kit manifest (Node side) and the
 * inliner entry (browser side), so there is one source for each.
 *
 * Fixture Pocket is a made-up console used only by the SDK's own tests. Every fact differs from the NES on
 * purpose: a 96 x 64 picture, 50 fps, seven buttons (no Select), a 3:2 and a 16:9 shape, a `.fix` ROM.
 * Pure data: no I/O, nothing at import.
 */

export { DISPLAY, PAD, THEME_DEFAULT, STORAGE_PREFIX };

const THEME_DEFAULT = 'fixture';
// the page's localStorage prefix: the manifest (kit.mjs) and the page entry both read it from here
const STORAGE_PREFIX = 'fixture-itch';

// aspects: { [name]: null | number }. null = as drawn (width x height); a number = the shown width / height ratio.
const DISPLAY = Object.freeze({
  width: 96,
  height: 64,
  aspects: Object.freeze({ '3:2': null, '16:9': 16 / 9 }),
  defaultAspect: '3:2',
});

const C = { body: '#2c3e66', plate: '#101828', dpad: '#4a5d8f', edge: '#8da2d0', btn: '#e0a030' };

const PAD = Object.freeze({
  className: 'console-pad',
  title: 'Fixture Pocket pad',
  viewBox: '0 0 300 150',
  colors: Object.freeze({ light: '#e4e4e4', edge: '#777777' }),
  bodyMarkup: [
    `<rect class="pad-body" x="10" y="8" width="280" height="76" rx="10" fill="${C.body}" stroke="#000000" stroke-width="2"/>`,
    `<rect class="pad-plate" x="20" y="16" width="260" height="60" rx="4" fill="${C.plate}"/>`,
    `<rect class="pad-dpad" x="34" y="40" width="48" height="18" fill="${C.dpad}" stroke="${C.edge}"/>`,
    `<rect class="pad-dpad" x="49" y="25" width="18" height="48" fill="${C.dpad}" stroke="${C.edge}"/>`,
    `<circle class="pad-button" cx="190" cy="52" r="12" fill="${C.btn}" stroke="#000000"/>`,
    `<circle class="pad-button" cx="240" cy="52" r="12" fill="${C.btn}" stroke="#000000"/>`,
    `<rect class="pad-pill" x="130" y="46" width="28" height="10" rx="5" fill="${C.plate}" stroke="${C.edge}"/>`,
    `<path class="pad-dpad-icon" d="M55 104h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="${C.edge}"/>`,
  ].join(''),
  leads: Object.freeze([[190, 64, 99], [240, 64, 99], [144, 56, 121]]),
  keys: Object.freeze([
    Object.freeze({ button: 'up', x: 58, y: 92, anchor: 'middle' }),
    Object.freeze({ button: 'down', x: 58, y: 138, anchor: 'middle' }),
    Object.freeze({ button: 'left', x: 48, y: 115, anchor: 'end' }),
    Object.freeze({ button: 'right', x: 70, y: 115, anchor: 'start' }),
    Object.freeze({ button: 'b', x: 190, y: 106, anchor: 'middle' }),
    Object.freeze({ button: 'a', x: 240, y: 106, anchor: 'middle' }),
    Object.freeze({ button: 'start', x: 144, y: 128, anchor: 'middle' }),
  ]),
  names: Object.freeze({ up: 'Up', down: 'Down', left: 'Left', right: 'Right', start: 'Start', b: 'B', a: 'A' }),
  readmeOrder: Object.freeze(['a', 'b', 'start']),
});
