/**
 * dialog.mjs — keyboard behaviour shared by the overlay and the about screen: the Tab focus trap and the
 * close-key test. Works only on the elements it is handed (code-design C5).
 *
 * focusables(root) → Element[]
 *   The visible, enabled controls inside root that Tab can reach: buttons, links with an href, <summary>, and
 *   anything with a tabindex of 0 or more, in document order. An element inside a [hidden] ancestor (within
 *   root) or a closed <details> body is left out.
 *
 * trapTab(event, root, active) → boolean
 *   On Tab / Shift+Tab, keeps focus inside root: from the last control Tab wraps to the first, from the first
 *   Shift+Tab wraps to the last, and from outside root either goes to the first. `active` is the currently
 *   focused element (boot.mjs passes document.activeElement). Returns true when it moved focus itself (and
 *   prevented the default); false lets the browser move focus to the next control inside root.
 *
 * isCloseKey(event, hotkey) → boolean
 *   Escape, or the screen's own hotkey without Ctrl, Cmd or Alt.
 */

export { focusables, trapTab, isCloseKey };

const SELECTOR = 'button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])';

function hiddenWithin(el, root) {
  for (let n = el; n && n !== root; n = n.parentElement) {
    if (n.hidden) return true;
    const up = n.parentElement;
    // the body of a closed <details> (everything but its summary) can't take focus
    if (up && up.tagName === 'DETAILS' && !up.open && n.tagName !== 'SUMMARY') return true;
  }
  return false;
}

function focusables(root) {
  return [...root.querySelectorAll(SELECTOR)].filter((el) => !hiddenWithin(el, root));
}

function trapTab(event, root, active) {
  if (event.code !== 'Tab' && event.key !== 'Tab') return false;
  const list = focusables(root);
  if (list.length === 0) { event.preventDefault(); return true; }
  const first = list[0];
  const last = list[list.length - 1];
  const inside = active && root.contains(active);
  let target = null;
  if (!inside) target = event.shiftKey ? last : first;
  else if (event.shiftKey && active === first) target = last;
  else if (!event.shiftKey && active === last) target = first;
  if (!target) return false;
  event.preventDefault();
  target.focus();
  return true;
}

function isCloseKey(event, hotkey) {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return event.code === 'Escape' || event.key === 'Escape' || (Boolean(hotkey) && event.code === hotkey);
}
