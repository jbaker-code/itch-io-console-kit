/**
 * controller-diagram.mjs — a pad drawn as inline SVG, labelled with the keys the config maps to each button.
 * Shared by the start screen and the controls overlay. The geometry is the kit's: the SDK draws whatever pad
 * object it is handed (see docs/kit-contract.md, "pad").
 *
 * controllerSvg(player1, pad) → string
 *   player1 is the config's `keymap.player1` (button → KeyboardEvent.code); pad is the kit's pad object:
 *     className   the <svg class>; a theme styles `.stage[data-theme=…] .<className>`
 *     title       the aria-label prefix: `${title} keys. ${spoken}.`
 *     viewBox     the SVG viewBox
 *     bodyMarkup  static SVG drawn first: everything that is not a keycap or a lead
 *     colors      { light, edge }: the keycap fill and the lead stroke
 *     leads       [[x, y1, y2], …]: a short vertical line from a button down to its keycap
 *     keys        [{ button, x, y, anchor: 'start' | 'middle' | 'end' }, …]: keycaps, drawn in this order after the leads
 *     names       { button: label }: the player-facing name of each button, in the order the text list shows them
 *   Under the body, each button's key name (markup.keyLabel) is a light keycap; every key name goes through
 *   markup.esc. The <svg> has role="img" and an aria-label that reads the whole map ("Up: ↑, Down: ↓, …"), so a
 *   screen reader gets it as one sentence. Colours are attributes (so the SVG draws without any stylesheet);
 *   keycaps carry the class `pad-key` and leads `pad-lead` for a theme to restyle. Key names longer than about
 *   8 characters can touch their neighbour's.
 *
 * controlsList(player1, pad) → string
 *   The same map as an HTML definition list (`<dl class="controls-list">`), for `shell.controllerDiagram: false`
 *   and for anyone who reads text more easily than a picture.
 *
 * Pure: returns strings, touches nothing.
 */

import { esc, keyLabel } from './markup.mjs';

export { controllerSvg, controlsList };

const label = (player1, button) => keyLabel(player1?.[button]);

// a key name on a light keycap; anchor says which edge of the cap sits at x. The pixel font is 8 units a character.
function keycap(x, cy, name, anchor, fill) {
  const w = [...name].length * 8 + 8;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return `<g class="pad-key"><rect x="${left}" y="${cy - 7}" width="${w}" height="14" fill="${fill}"/>`
    + `<text x="${left + w / 2}" y="${cy + 4}" text-anchor="middle" font-size="8" fill="#000000">${esc(name)}</text></g>`;
}

const lead = (x, y1, y2, stroke) => `<line class="pad-lead" x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${stroke}" stroke-width="2"/>`;

function controllerSvg(player1, pad) {
  const spoken = Object.entries(pad.names).map(([b, name]) => `${name}: ${label(player1, b)}`).join(', ');
  return [
    `<svg class="${esc(pad.className)}" viewBox="${esc(pad.viewBox)}" role="img" aria-label="${esc(`${pad.title} keys. ${spoken}.`)}" xmlns="http://www.w3.org/2000/svg">`,
    pad.bodyMarkup,
    ...pad.leads.map(([x, y1, y2]) => lead(x, y1, y2, pad.colors.edge)),
    ...pad.keys.map((k) => keycap(k.x, k.y, label(player1, k.button), k.anchor, pad.colors.light)),
    '</svg>',
  ].join('');
}

function controlsList(player1, pad) {
  const rows = Object.entries(pad.names).map(([b, name]) => `<div><dt>${esc(name)}</dt><dd><kbd>${esc(label(player1, b))}</kbd></dd></div>`);
  return `<dl class="controls-list">${rows.join('')}</dl>`;
}
