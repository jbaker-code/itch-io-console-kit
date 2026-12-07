/**
 * input.mjs — the keyboard: KeyboardEvent.code → pad buttons, from the config's key map.
 *
 * keyTable({ keymap, buttons }) → Map code → { player, button }
 *   keymap is the config's `keymap` section: `player1` (button → code), `player2` (the same, or null for one
 *   player). buttons is the adapter's button list; key-map entries for other names are ignored. Codes are
 *   KeyboardEvent.code names (key positions, so the keyboard layout does not matter).
 *
 * createInput({ keymap, buttons, setButton, hotkeys }) → { keydown(event), keyup(event), releaseAll(), held() }
 *   setButton(player, button, down)   the adapter's button(); called once per press and once per release.
 *   hotkeys                           { [code]: () => void }, e.g. the fullscreen and pause keys; run on a
 *                                     fresh key press. A code that is both a hotkey and a pad button is a
 *                                     pad button (the config check refuses that pairing anyway).
 *   keydown/keyup take KeyboardEvent-shaped objects ({ code, repeat, target, ctrlKey, metaKey, altKey,
 *   preventDefault }) and return true when the event was used (and its default prevented, so arrows don't
 *   scroll the page and Space doesn't click).
 *
 * Rules:
 *   - key repeat is ignored: a held key presses its button once (the event's `repeat`, and a code already down);
 *   - while a text field has focus (input, textarea, select, contenteditable) keys are left to it;
 *   - with Ctrl, Cmd or Alt down a key press is left to the browser (Cmd+R still reloads); a key-up always
 *     releases, so a button can never stick;
 *   - releaseAll() lets go of everything; boot.mjs calls it on blur and when the tab is hidden, because a key
 *     released while the page has no focus sends no keyup.
 * Reads no globals (C5): boot.mjs adds the listeners and hands the events in.
 */

export { keyTable, createInput, isTextTarget };

function keyTable({ keymap, buttons }) {
  const table = new Map();
  const add = (player, map) => {
    if (!map || typeof map !== 'object') return;
    for (const button of buttons) {
      const code = map[button];
      if (typeof code === 'string' && code && !table.has(code)) table.set(code, { player, button });
    }
  };
  add(1, keymap?.player1);
  add(2, keymap?.player2);
  return table;
}

function isTextTarget(target) {
  if (!target || typeof target !== 'object') return false;
  if (target.isContentEditable) return true;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = typeof target.type === 'string' ? target.type.toLowerCase() : 'text';
  return !['button', 'checkbox', 'radio', 'range', 'reset', 'submit', 'image', 'color', 'file'].includes(type);
}

function createInput({ keymap, buttons, setButton, hotkeys = {} }) {
  const table = keyTable({ keymap, buttons });
  const down = new Map();                 // code → { player, button } (null for a hotkey), keys currently held
  const prevent = (e) => { if (typeof e.preventDefault === 'function') e.preventDefault(); };

  function keydown(e) {
    if (!e || isTextTarget(e.target)) return false;
    const mapped = table.get(e.code);
    const hotkey = Object.hasOwn(hotkeys, e.code) ? hotkeys[e.code] : null;
    if (!mapped && !hotkey) return false;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    prevent(e);
    if (e.repeat || down.has(e.code)) return true;
    if (mapped) {
      down.set(e.code, mapped);
      setButton(mapped.player, mapped.button, true);
    } else {
      down.set(e.code, null);
      hotkey();
    }
    return true;
  }

  function keyup(e) {
    if (!e || !down.has(e.code)) return false;
    const mapped = down.get(e.code);
    down.delete(e.code);
    if (mapped) setButton(mapped.player, mapped.button, false);
    prevent(e);
    return true;
  }

  function releaseAll() {
    const held = [...down.values()];
    down.clear();
    for (const m of held) if (m) setButton(m.player, m.button, false);
  }

  return { keydown, keyup, releaseAll, held: () => [...down.keys()].sort() };
}
