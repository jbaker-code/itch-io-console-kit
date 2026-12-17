/**
 * screens.test.mjs — the shell's screens as markup, in plain Node: src/shell/screens/markup.mjs,
 * controller-diagram.mjs, start-screen.mjs, controls-overlay.mjs and about-screen.mjs.
 *
 * Guards: key codes read as players name them; every text is escaped (a title or key name can't inject markup);
 * the controller SVG carries each configured key name under its button and reads the whole map out in its
 * aria-label; the text-only list when the diagram is off; the start screen shows the title, the prompt from the
 * config and only the buttons whose features are on; the start screen's key rules (Tab and modifiers pass, Enter
 * on About is the button's, any other key starts, once); the overlay's close keys; the about screen shows every
 * item of docs/prd.md § 9 (about text, versions, privacy, credits, licences, built-with) and says so plainly
 * when a text is missing, renders Markdown as plain escaped paragraphs, leaves placeholders out, and opens every
 * link in a new tab with rel="noopener". The screens' DOM behaviour in a real browser is screens.spec.mjs.
 *
 * Run: node --test src/tests/unit/screens.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, keyLabel, hotkeyList, hotkeysHtml } from '../../shell/screens/markup.mjs';
import { controllerSvg, controlsList } from '../../shell/screens/controller-diagram.mjs';
import { renderStartScreen, createStartScreen } from '../../shell/screens/start-screen.mjs';
import { renderOverlay } from '../../shell/screens/controls-overlay.mjs';
import { renderAbout, textToParagraphs } from '../../shell/screens/about-screen.mjs';
import { isCloseKey } from '../../shell/screens/dialog.mjs';
import { fixtureKit } from '../lib/fixture-kit.mjs';
import { NES_PAD, NES_PLAYER1, GOLDEN_SVG, GOLDEN_LIST } from '../fixtures/nes-pad.mjs';

const kit = await fixtureKit();
const { defaultsObject } = kit.schema;
const PAD = kit.pad;
const REPO = 'https://example.invalid/itch-io-fixture-kit';

const CONFIG = { ...defaultsObject(), title: 'One Hundred Squares', version: '1.0.0', harness: { version: '0.1.0', name: 'itch-io-fixture-kit', repoUrl: REPO } };
const PLAYER1 = CONFIG.keymap.player1;

// ── markup.mjs ──

test('esc escapes the five HTML specials; keyLabel names keys the way a player does', () => {
  assert.equal(esc(`<a href="x">Tom & 'J'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;J&#39;&lt;/a&gt;');
  assert.equal(esc(null), '');
  const cases = { KeyX: 'X', Digit1: '1', Numpad4: 'Num 4', ArrowUp: '↑', ArrowLeft: '←', ShiftRight: 'R Shift', Enter: 'Enter', Space: 'Space', Escape: 'Esc', F1: 'F1', Slash: '/', NumpadEnter: 'Num Enter' };
  for (const [code, want] of Object.entries(cases)) assert.equal(keyLabel(code), want, code);
  assert.equal(keyLabel(undefined), '?');
});

test('hotkeyList follows the key map and drops the overlay and about keys when their features are off', () => {
  assert.deepEqual(hotkeyList(CONFIG).map((h) => `${h.action}:${h.label}`), ['overlay:H', 'pause:P', 'volume:M', 'fullscreen:F', 'about:I']);
  const off = { ...CONFIG, features: { ...CONFIG.features, controlsOverlay: false, aboutScreen: false } };
  assert.deepEqual(hotkeyList(off).map((h) => h.action), ['pause', 'volume', 'fullscreen']);
  assert.equal(hotkeysHtml({ keymap: {} }), '');
  assert.match(hotkeysHtml(CONFIG, { skip: ['pause'], cls: 'x' }), /^<ul class="hotkeys x"><li><kbd>H<\/kbd> Controls<\/li>/);
});

// ── controller-diagram.mjs ──

const keycaps = (svg) => [...svg.matchAll(/<g class="pad-key">.*?<text[^>]*>(.*?)<\/text><\/g>/g)].map((m) => m[1]);

test('controllerSvg: one keycap per button, each with the configured key name, in a labelled role="img" SVG', () => {
  const svg = controllerSvg(PLAYER1, PAD);
  assert.match(svg, /^<svg class="console-pad" viewBox="0 0 300 150" role="img" aria-label="Fixture Pocket pad keys\. Up: ↑, Down: ↓, Left: ←, Right: →, Start: Enter, B: Z, A: X\."/);
  assert.deepEqual(keycaps(svg).sort(), ['Enter', 'X', 'Z', '←', '↑', '→', '↓'].sort());
  assert.ok(svg.endsWith('</svg>'));
});

test('controllerSvg: a different key map changes the labels, and a hostile name is escaped, not markup', () => {
  const wasd = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyK', b: 'KeyJ', start: 'Digit1' };
  assert.deepEqual(keycaps(controllerSvg(wasd, PAD)).sort(), ['1', 'A', 'D', 'J', 'K', 'S', 'W']);
  const svg = controllerSvg({ ...PLAYER1, a: '<script>x</script>' }, PAD);
  assert.ok(!svg.includes('<script>'), 'no raw markup from a key name');
  assert.ok(svg.includes('&lt;script&gt;x&lt;/script&gt;'));
  assert.ok(keycaps(controllerSvg({}, PAD)).every((k) => k === '?'), 'a missing key shows ?');
});

test('controlsList: the same map as a definition list, every button in order', () => {
  const html = controlsList(PLAYER1, PAD);
  const rows = [...html.matchAll(/<dt>(.*?)<\/dt><dd><kbd>(.*?)<\/kbd><\/dd>/g)].map((m) => `${m[1]}=${m[2]}`);
  assert.deepEqual(rows, ['Up=↑', 'Down=↓', 'Left=←', 'Right=→', 'Start=Enter', 'B=Z', 'A=X']);
  assert.equal(Object.keys(PAD.names).length, 7);
});

// ── start-screen.mjs ──

test('renderStartScreen: title, pad, the configured prompt, hotkeys, and only the buttons whose features are on', () => {
  const html = renderStartScreen({ config: { ...CONFIG, shell: { ...CONFIG.shell, startPrompt: 'Press <Start> & go' } }, pad: PAD, canFullscreen: true });
  assert.match(html, /<h1 class="start-title" data-testid="start-title">One Hundred Squares<\/h1>/);
  assert.match(html, /<svg class="console-pad"/);
  assert.match(html, /data-testid="start-prompt">Press &lt;Start&gt; &amp; go</);
  assert.match(html, /<kbd>F<\/kbd> Fullscreen/);
  for (const b of ['start-button', 'start-about', 'start-fullscreen']) assert.match(html, new RegExp(`data-testid="${b}"`));
  const bare = renderStartScreen({ config: { ...CONFIG, features: { ...CONFIG.features, aboutScreen: false, fullscreenButton: true }, shell: { ...CONFIG.shell, controllerDiagram: false } }, pad: PAD, canFullscreen: false });
  assert.doesNotMatch(bare, /start-about|start-fullscreen|<svg/);
  assert.match(bare, /<dl class="controls-list">/);
});

// a stand-in for the one element the start screen owns
function fakeRoot() {
  const listeners = {};
  const buttons = new Map();
  const root = {
    hidden: false, innerHTML: '',
    addEventListener: (t, f) => { listeners[t] = f; },
    querySelector: (sel) => buttons.get(sel) ?? null,
    contains: (el) => [...buttons.values()].includes(el),
    click: (target) => listeners.click({ target }),
  };
  const button = (action) => {
    const b = { dataset: { action }, focused: 0, focus() { this.focused++; }, closest() { return b; } };
    buttons.set(`[data-action="${action}"]`, b);
    return b;
  };
  return { root, button };
}

test('createStartScreen: Start is focused when the page is the top window or has had user activation, and not in a frame that has had none (Chromium logs a permissions-policy error for that focus)', () => {
  const framed = (hasBeenActive) => {
    const { root, button } = fakeRoot();
    const startB = button('start');
    const win = { navigator: { userActivation: { hasBeenActive } } };
    win.top = {};   // not the window itself: the page is framed
    root.ownerDocument = { defaultView: win };
    createStartScreen({ root, config: CONFIG, pad: PAD }).show();
    return startB.focused;
  };
  assert.equal(framed(false), 0, 'framed, no activation yet: no focus call');
  assert.equal(framed(true), 1, 'framed, after a click or key: focused');
  const { root, button } = fakeRoot();
  const startB = button('start');
  const win = { navigator: { userActivation: { hasBeenActive: false } } };
  win.top = win;
  root.ownerDocument = { defaultView: win };
  createStartScreen({ root, config: CONFIG, pad: PAD }).show();
  assert.equal(startB.focused, 1, 'the top window is always focused');
});

test('createStartScreen: shows with Start focused; Tab and modifiers pass, Enter on About is the button\'s, any other key starts once', () => {
  const { root, button } = fakeRoot();
  const startB = button('start');
  const aboutB = button('about');
  const calls = [];
  const s = createStartScreen({ root, config: CONFIG, pad: PAD, onStart: () => calls.push('start'), onAbout: (from) => calls.push(`about:${from === aboutB}`), onFullscreen: () => calls.push('full') });
  assert.equal(root.hidden, true, 'hidden until shown');
  assert.equal(s.handleKey({ code: 'KeyA' }), false, 'a closed screen ignores keys');
  s.show();
  assert.equal(s.isOpen(), true);
  assert.equal(startB.focused, 1, 'Start has focus');
  const key = (code, extra = {}) => ({ code, prevented: false, preventDefault() { this.prevented = true; }, ...extra });
  for (const code of ['Tab', 'ShiftLeft', 'MetaLeft', 'CapsLock']) assert.equal(s.handleKey(key(code)), false, code);
  assert.equal(s.handleKey(key('KeyR', { metaKey: true })), false, 'Cmd+R stays the browser\'s');
  assert.equal(s.handleKey(key('Enter', { target: aboutB })), false, 'Enter on About is About\'s');
  assert.deepEqual(calls, []);
  const e = key('Enter', { target: startB });
  assert.equal(s.handleKey(e), true);
  assert.equal(e.prevented, true, 'the key is swallowed, so it does not also press Start in the game');
  assert.equal(s.handleKey(key('KeyX', { repeat: true })), true, 'a held key is used but starts nothing more');
  assert.deepEqual(calls, ['start']);
  root.click({ closest: () => null });
  root.click(aboutB);
  assert.deepEqual(calls, ['start', 'start', 'about:true'], 'a click anywhere starts; About opens about');
  s.hide();
  root.click({ closest: () => null });
  assert.equal(calls.length, 3, 'a hidden screen ignores clicks');
});

// ── controls-overlay.mjs ──

test('renderOverlay: Menu button, a labelled modal dialog with × first, the pad, the sound level, and its buttons', () => {
  const html = renderOverlay({ config: CONFIG, pad: PAD, canFullscreen: true, soundLabel: 'Sound: half' });
  assert.match(html, /^<button type="button" class="ui-button overlay-menu" data-action="open"/);
  assert.match(html, /<div class="overlay-panel ui-dialog" role="dialog" aria-modal="true" aria-labelledby="console-kit-overlay-title" data-testid="overlay-panel" hidden><button [^>]*data-action="close" data-testid="modal-close-x" aria-label="Close"/);
  assert.match(html, /<h2 id="console-kit-overlay-title" class="dialog-title">Paused<\/h2>/);
  assert.match(html, /<svg class="console-pad"/);
  assert.match(html, /data-testid="overlay-sound">Sound: half</);
  assert.match(html, /overlay-fullscreen/);
  assert.doesNotMatch(renderOverlay({ config: CONFIG, pad: PAD, canFullscreen: false }), /overlay-fullscreen/, 'no fullscreen button where fullscreen is not available');
});

test('isCloseKey: Escape, or the screen\'s own key, never with Ctrl, Cmd or Alt', () => {
  assert.equal(isCloseKey({ code: 'Escape' }, 'KeyH'), true);
  assert.equal(isCloseKey({ code: 'KeyH' }, 'KeyH'), true);
  assert.equal(isCloseKey({ code: 'KeyH', ctrlKey: true }, 'KeyH'), false);
  assert.equal(isCloseKey({ code: 'KeyI' }, 'KeyH'), false);
  assert.equal(isCloseKey({ code: 'KeyH' }, undefined), false);
});

// ── about-screen.mjs ──

const TEXTS = {
  about: '# One Hundred Squares\n\nA puzzle about\nsquares. <b>bold?</b>\n\n\n## Credits\nMade by me.',
  privacy: 'This game collects nothing.\r\n\r\nIt stores your sound setting on this device.',
  licences: [
    { id: 'harness', name: 'itch-io-fixture-kit', licence: 'Apache-2.0', text: 'NOTICE\n\nApache text' },
    { id: 'fakecore', name: 'fakecore 0.0.1', licence: 'Apache-2.0', text: 'Apache text' },
    { id: 'font', name: 'Press Start 2P font', licence: 'SIL Open Font License 1.1', text: 'OFL <text>' },
  ],
};
const item = (html, name) => (html.match(new RegExp(`<section class="about-section" data-item="${name}">([\\s\\S]*?)</section>`))
  ?? html.match(new RegExp(`<p class="about-[a-z-]+" data-item="${name}">([\\s\\S]*?)</p>`)))?.[1];

test('renderAbout: every item from docs/prd.md § 9 is there, in order', () => {
  const html = renderAbout({ config: { ...CONFIG, copyright: 'Copyright 2026, Jason Baker.', contactEmail: 'me@example.com', privacyUpdated: '2026-11-30' }, texts: TEXTS });
  const order = [...html.matchAll(/data-item="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['about-text', 'versions', 'privacy', 'credits', 'licences', 'built-with']);
  assert.match(item(html, 'about-text'), /<p>One Hundred Squares<\/p><p>A puzzle about squares\. &lt;b&gt;bold\?&lt;\/b&gt;<\/p><p>Credits Made by me\.<\/p>/);
  assert.match(item(html, 'versions'), /Game version 1\.0\.0<\/p><p data-testid="about-harness-version">Kit version 0\.1\.0/);
  assert.match(item(html, 'privacy'), /<p>This game collects nothing\.<\/p><p>It stores your sound setting on this device\.<\/p><p class="about-note">Last updated 2026-11-30\.<\/p>/);
  assert.match(item(html, 'credits'), /Copyright 2026, Jason Baker\.<\/p><p>Contact: me@example\.com<\/p>/);
  const licences = [...html.matchAll(/<details class="licence" data-licence="(\w+)"><summary>(.*?)<\/summary><pre class="licence-text">([\s\S]*?)<\/pre><\/details>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(licences, [
    ['harness', 'itch-io-fixture-kit: Apache-2.0', 'NOTICE\n\nApache text'],
    ['fakecore', 'fakecore 0.0.1: Apache-2.0', 'Apache text'],
    ['font', 'Press Start 2P font: SIL Open Font License 1.1', 'OFL &lt;text&gt;'],
  ]);
  assert.equal(item(html, 'built-with'), `Built with <a href="${REPO}" target="_blank" rel="noopener">itch-io-fixture-kit</a>`);
});

test('renderAbout: unset things are omitted, not apologised for; placeholders count as unset; an empty section has no heading', () => {
  const html = renderAbout({ config: { ...CONFIG, copyright: null, contactEmail: '<contact-email>', shareUrl: 'https://<itch-user>.itch.io/<game>' }, texts: { about: null, privacy: '  ', ai: null, licences: [{ id: 'game', name: 'My Game', licence: 'LICENSE.txt', text: null }] } });
  assert.doesNotMatch(html, /No about text|No privacy policy|No copyright|No contact|came with this game|is set\./);
  assert.doesNotMatch(html, /data-item="(about-text|privacy|credits)"/, 'a section with nothing to say renders no heading');
  assert.doesNotMatch(html, /<h3>(About|Privacy|Credits)<\/h3>/);
  assert.match(html, /data-item="versions"/);
  assert.doesNotMatch(html, /contact-email|itch-user/, 'placeholders are not shown');
  assert.match(item(html, 'licences'), /data-licence="game"><summary>My Game: LICENSE\.txt<\/summary><p class="about-missing">The licence text is missing from this build\.<\/p>/);
  const none = renderAbout({ config: {}, texts: {} });
  assert.match(item(none, 'licences'), /No licence texts came with this build\./);
  assert.match(item(none, 'versions'), /Game version unknown/);
});

test('renderAbout: every link opens in a new tab with rel="noopener"', () => {
  const html = renderAbout({ config: { ...CONFIG, shareUrl: 'https://me.itch.io/squares', privacyUrl: 'https://example.com/privacy' }, texts: TEXTS });
  const links = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(links.length, 3, 'privacy page, game page, built with');
  for (const a of links) assert.match(a, /^<a href="https:\/\/[^"]+" target="_blank" rel="noopener">$/);
});

test('textToParagraphs: blank lines split, lines join, Markdown headings lose their #, nothing is HTML', () => {
  assert.equal(textToParagraphs('### Hi\nthere\n\n<i>x</i>'), '<p>Hi there</p><p>&lt;i&gt;x&lt;/i&gt;</p>');
  assert.equal(textToParagraphs(''), '');
  assert.equal(textToParagraphs(null), '');
});

// ── the pad is data: the original NES controller, drawn from a pad object, is byte for byte what the NES kit drew ──

test('controllerSvg and controlsList draw the NES pad object exactly as the NES kit\'s own function did (golden captured before the geometry became data)', () => {
  assert.equal(controllerSvg(NES_PLAYER1, NES_PAD), GOLDEN_SVG);
  assert.equal(controlsList(NES_PLAYER1, NES_PAD), GOLDEN_LIST);
});

test('about screen: no repo link when the page carries no harness.repoUrl (a kit that sets none)', () => {
  const html = renderAbout({ config: { ...CONFIG, harness: { version: '1' } }, texts: TEXTS });
  assert.doesNotMatch(html, /built-with/);
});

test('start screen: an untitled game is "Game", not a console name', () => {
  assert.match(renderStartScreen({ config: { ...CONFIG, title: null }, pad: PAD }), /data-testid="start-title">Game<\/h1>/);
});
