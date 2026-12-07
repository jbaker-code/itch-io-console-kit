/**
 * nes-pad.mjs — the NES controller as a pad object (the shape docs/kit-contract.md calls `pad`), kept as test data
 * only: the SDK ships no console's pad. It exists to prove the generic diagram code draws the original NES controller
 * byte for byte (screens.test.mjs compares against GOLDEN_SVG, captured from the NES kit's own controller-diagram.mjs
 * before the geometry became data). This is the one fixture where the console's name may appear in src/.
 */
export { NES_PAD, NES_PLAYER1, GOLDEN_SVG, GOLDEN_LIST };

const C = { body: '#c8c8c8', plate: '#1e1e1e', dpad: '#3b3b3b', edge: '#777777', bar: '#9a9a9a', pill: '#2a2a2a', red: '#c4001d', light: '#e4e4e4' };
const caption = (x, y, s, size = 8) => `<text class="pad-caption" x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${C.red}">${s}</text>`;

const NES_PAD = Object.freeze({
  className: 'nes-pad',
  title: 'NES controller',
  viewBox: '0 0 400 200',
  colors: Object.freeze({ light: C.light, edge: C.edge }),
  bodyMarkup: [
    `<rect class="pad-body" x="40" y="10" width="320" height="120" rx="10" fill="${C.body}" stroke="#111111" stroke-width="2"/>`,
    `<rect class="pad-plate" x="52" y="22" width="296" height="96" rx="4" fill="${C.plate}"/>`,
    `<rect class="pad-dpad" x="78" y="61" width="48" height="18" fill="${C.dpad}" stroke="${C.edge}"/>`,
    `<rect class="pad-dpad" x="93" y="46" width="18" height="48" fill="${C.dpad}" stroke="${C.edge}"/>`,
    `<rect class="pad-dpad" x="94" y="62" width="16" height="16" fill="${C.dpad}"/>`,
    `<rect class="pad-bar" x="150" y="32" width="100" height="6" fill="${C.bar}"/>`,
    `<rect class="pad-bar" x="150" y="44" width="100" height="6" fill="${C.bar}"/>`,
    `<rect class="pad-bar" x="150" y="56" width="100" height="6" fill="${C.bar}"/>`,
    caption(172, 82, 'SELECT', 6),
    caption(228, 82, 'START', 6),
    `<rect class="pad-pill" x="158" y="88" width="28" height="10" rx="5" fill="${C.pill}" stroke="${C.edge}"/>`,
    `<rect class="pad-pill" x="214" y="88" width="28" height="10" rx="5" fill="${C.pill}" stroke="${C.edge}"/>`,
    `<rect class="pad-body" x="262" y="58" width="36" height="36" rx="4" fill="${C.body}"/>`,
    `<rect class="pad-body" x="306" y="58" width="36" height="36" rx="4" fill="${C.body}"/>`,
    `<circle class="pad-button" cx="280" cy="76" r="13" fill="${C.red}" stroke="#111111"/>`,
    `<circle class="pad-button" cx="324" cy="76" r="13" fill="${C.red}" stroke="#111111"/>`,
    caption(280, 110, 'B'),
    caption(324, 110, 'A'),
    `<path class="pad-dpad-icon" d="M99 158h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="${C.edge}"/>`,
  ].join(''),
  leads: Object.freeze([[172, 100, 139], [280, 116, 139], [228, 100, 161], [324, 116, 161]]),
  keys: Object.freeze([
    Object.freeze({ button: 'up', x: 102, y: 146, anchor: 'middle' }),
    Object.freeze({ button: 'down', x: 102, y: 186, anchor: 'middle' }),
    Object.freeze({ button: 'left', x: 92, y: 166, anchor: 'end' }),
    Object.freeze({ button: 'right', x: 114, y: 166, anchor: 'start' }),
    Object.freeze({ button: 'select', x: 172, y: 146, anchor: 'middle' }),
    Object.freeze({ button: 'b', x: 280, y: 146, anchor: 'middle' }),
    Object.freeze({ button: 'start', x: 228, y: 168, anchor: 'middle' }),
    Object.freeze({ button: 'a', x: 324, y: 168, anchor: 'middle' }),
  ]),
  names: Object.freeze({ up: 'Up', down: 'Down', left: 'Left', right: 'Right', select: 'Select', start: 'Start', b: 'B', a: 'A' }),
  readmeOrder: Object.freeze(['a', 'b', 'start', 'select']),
});

const NES_PLAYER1 = Object.freeze({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyX', b: 'KeyZ', start: 'Enter', select: 'ShiftRight' });

// captured from the original controllerSvg(NES_PLAYER1) / controlsList(NES_PLAYER1)
const GOLDEN_SVG = "<svg class=\"nes-pad\" viewBox=\"0 0 400 200\" role=\"img\" aria-label=\"NES controller keys. Up: ↑, Down: ↓, Left: ←, Right: →, Select: R Shift, Start: Enter, B: Z, A: X.\" xmlns=\"http://www.w3.org/2000/svg\"><rect class=\"pad-body\" x=\"40\" y=\"10\" width=\"320\" height=\"120\" rx=\"10\" fill=\"#c8c8c8\" stroke=\"#111111\" stroke-width=\"2\"/><rect class=\"pad-plate\" x=\"52\" y=\"22\" width=\"296\" height=\"96\" rx=\"4\" fill=\"#1e1e1e\"/><rect class=\"pad-dpad\" x=\"78\" y=\"61\" width=\"48\" height=\"18\" fill=\"#3b3b3b\" stroke=\"#777777\"/><rect class=\"pad-dpad\" x=\"93\" y=\"46\" width=\"18\" height=\"48\" fill=\"#3b3b3b\" stroke=\"#777777\"/><rect class=\"pad-dpad\" x=\"94\" y=\"62\" width=\"16\" height=\"16\" fill=\"#3b3b3b\"/><rect class=\"pad-bar\" x=\"150\" y=\"32\" width=\"100\" height=\"6\" fill=\"#9a9a9a\"/><rect class=\"pad-bar\" x=\"150\" y=\"44\" width=\"100\" height=\"6\" fill=\"#9a9a9a\"/><rect class=\"pad-bar\" x=\"150\" y=\"56\" width=\"100\" height=\"6\" fill=\"#9a9a9a\"/><text class=\"pad-caption\" x=\"172\" y=\"82\" text-anchor=\"middle\" font-size=\"6\" fill=\"#c4001d\">SELECT</text><text class=\"pad-caption\" x=\"228\" y=\"82\" text-anchor=\"middle\" font-size=\"6\" fill=\"#c4001d\">START</text><rect class=\"pad-pill\" x=\"158\" y=\"88\" width=\"28\" height=\"10\" rx=\"5\" fill=\"#2a2a2a\" stroke=\"#777777\"/><rect class=\"pad-pill\" x=\"214\" y=\"88\" width=\"28\" height=\"10\" rx=\"5\" fill=\"#2a2a2a\" stroke=\"#777777\"/><rect class=\"pad-body\" x=\"262\" y=\"58\" width=\"36\" height=\"36\" rx=\"4\" fill=\"#c8c8c8\"/><rect class=\"pad-body\" x=\"306\" y=\"58\" width=\"36\" height=\"36\" rx=\"4\" fill=\"#c8c8c8\"/><circle class=\"pad-button\" cx=\"280\" cy=\"76\" r=\"13\" fill=\"#c4001d\" stroke=\"#111111\"/><circle class=\"pad-button\" cx=\"324\" cy=\"76\" r=\"13\" fill=\"#c4001d\" stroke=\"#111111\"/><text class=\"pad-caption\" x=\"280\" y=\"110\" text-anchor=\"middle\" font-size=\"8\" fill=\"#c4001d\">B</text><text class=\"pad-caption\" x=\"324\" y=\"110\" text-anchor=\"middle\" font-size=\"8\" fill=\"#c4001d\">A</text><path class=\"pad-dpad-icon\" d=\"M99 158h6v5h5v6h-5v5h-6v-5h-5v-6h5z\" fill=\"#777777\"/><line class=\"pad-lead\" x1=\"172\" y1=\"100\" x2=\"172\" y2=\"139\" stroke=\"#777777\" stroke-width=\"2\"/><line class=\"pad-lead\" x1=\"280\" y1=\"116\" x2=\"280\" y2=\"139\" stroke=\"#777777\" stroke-width=\"2\"/><line class=\"pad-lead\" x1=\"228\" y1=\"100\" x2=\"228\" y2=\"161\" stroke=\"#777777\" stroke-width=\"2\"/><line class=\"pad-lead\" x1=\"324\" y1=\"116\" x2=\"324\" y2=\"161\" stroke=\"#777777\" stroke-width=\"2\"/><g class=\"pad-key\"><rect x=\"94\" y=\"139\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"102\" y=\"150\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">↑</text></g><g class=\"pad-key\"><rect x=\"94\" y=\"179\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"102\" y=\"190\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">↓</text></g><g class=\"pad-key\"><rect x=\"76\" y=\"159\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"84\" y=\"170\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">←</text></g><g class=\"pad-key\"><rect x=\"114\" y=\"159\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"122\" y=\"170\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">→</text></g><g class=\"pad-key\"><rect x=\"140\" y=\"139\" width=\"64\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"172\" y=\"150\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">R Shift</text></g><g class=\"pad-key\"><rect x=\"272\" y=\"139\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"280\" y=\"150\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">Z</text></g><g class=\"pad-key\"><rect x=\"204\" y=\"161\" width=\"48\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"228\" y=\"172\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">Enter</text></g><g class=\"pad-key\"><rect x=\"316\" y=\"161\" width=\"16\" height=\"14\" fill=\"#e4e4e4\"/><text x=\"324\" y=\"172\" text-anchor=\"middle\" font-size=\"8\" fill=\"#000000\">X</text></g></svg>";
const GOLDEN_LIST = "<dl class=\"controls-list\"><div><dt>Up</dt><dd><kbd>↑</kbd></dd></div><div><dt>Down</dt><dd><kbd>↓</kbd></dd></div><div><dt>Left</dt><dd><kbd>←</kbd></dd></div><div><dt>Right</dt><dd><kbd>→</kbd></dd></div><div><dt>Select</dt><dd><kbd>R Shift</kbd></dd></div><div><dt>Start</dt><dd><kbd>Enter</kbd></dd></div><div><dt>B</dt><dd><kbd>Z</kbd></dd></div><div><dt>A</dt><dd><kbd>X</kbd></dd></div></dl>";
