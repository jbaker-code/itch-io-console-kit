/**
 * markup.mjs — the small text helpers every screen shares: HTML escaping and the player-facing name of a key.
 *
 * esc(text) → string
 *   Escapes & < > " ' so any text (a title, a key name, a licence) can go into HTML or SVG markup as text.
 *   Every screen builds its markup as a string through this one function, so nothing the build reads from a
 *   game folder reaches the page as HTML.
 *
 * keyLabel(code) → string
 *   A KeyboardEvent.code as a player would name the key: KeyX → "X", Digit1 → "1", ArrowUp → "↑",
 *   ShiftRight → "R Shift", Enter → "Enter", Numpad4 → "Num 4", F1 → "F1". Unknown codes come back unchanged.
 *
 * hotkeyList(config) → [{ action, code, label }]
 *   The shell's hotkeys from the config's key map, in the order the screens list them, skipping any whose
 *   feature is off (`features.controlsOverlay`, `features.aboutScreen`). Pure; reads only the object it is given.
 *
 * hotkeysHtml(config, { skip = [], cls = '' }) → string
 *   hotkeyList as `<ul class="hotkeys …"><li><kbd>H</kbd> Controls</li>…</ul>`, leaving out the actions in skip;
 *   '' when nothing is left.
 */

export { esc, keyLabel, hotkeyList, hotkeysHtml };

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const NAMED = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl',
  AltLeft: 'L Alt', AltRight: 'R Alt', MetaLeft: 'L Cmd', MetaRight: 'R Cmd', CapsLock: 'Caps Lock',
  Space: 'Space', Enter: 'Enter', Tab: 'Tab', Escape: 'Esc', Backspace: 'Backspace', Delete: 'Delete',
  Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
  Backquote: '`', Comma: ',', Period: '.', Slash: '/',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter',
};

function keyLabel(code) {
  if (typeof code !== 'string' || code === '') return '?';
  if (Object.hasOwn(NAMED, code)) return NAMED[code];
  let m = code.match(/^Key([A-Z])$/);
  if (m) return m[1];
  m = code.match(/^Digit(\d)$/);
  if (m) return m[1];
  m = code.match(/^Numpad(\d)$/);
  if (m) return `Num ${m[1]}`;
  return code;
}

const HOTKEYS = [
  { action: 'overlay', name: 'Controls', feature: 'controlsOverlay' },
  { action: 'pause', name: 'Pause' },
  { action: 'volume', name: 'Sound' },
  { action: 'fullscreen', name: 'Fullscreen' },
  { action: 'about', name: 'About', feature: 'aboutScreen' },
];

function hotkeyList(config) {
  const keymap = config?.keymap ?? {};
  const features = config?.features ?? {};
  return HOTKEYS
    .filter((h) => typeof keymap[h.action] === 'string' && (!h.feature || features[h.feature] !== false))
    .map((h) => ({ action: h.action, name: h.name, code: keymap[h.action], label: keyLabel(keymap[h.action]) }));
}

function hotkeysHtml(config, { skip = [], cls = '' } = {}) {
  const items = hotkeyList(config).filter((h) => !skip.includes(h.action));
  if (items.length === 0) return '';
  return `<ul class="hotkeys${cls ? ` ${cls}` : ''}">${items.map((h) => `<li><kbd>${esc(h.label)}</kbd> ${esc(h.name)}</li>`).join('')}</ul>`;
}
