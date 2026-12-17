/**
 * about-screen.mjs — the about screen (docs/prd.md § 9, conventions privacy-and-about.md P5): the game's about
 * text, its privacy policy, the game and harness versions, credits and contact, every licence as an expander,
 * and a "built with" line linking this project. The game is paused while it shows (pause reason 'about').
 *
 * renderAbout({ config, texts }) → string
 *   config  the inline config: title, version, copyright, contactEmail, shareUrl, privacyUrl, privacyUpdated,
 *           harness.version.
 *   texts   the inline texts block the build makes (src/build/shell-texts.mjs):
 *           { about: string|null, privacy: string|null, ai: string|null (the AI-usage statement, shown in Credits), licences: [{ id, name, licence, text: string|null }] }
 *   Sections, in order, each with data-item for the tests: about-text, versions, privacy, credits, licences,
 *   built-with. Text is shown as text: about.md and the privacy policy become plain paragraphs (blank lines
 *   split them, a leading Markdown "#" is dropped, nothing is read as HTML), licences go in <pre> inside
 *   <details>. Something not set is left out, never apologised for: no about text, no privacy
 *   policy, a null or <placeholder> copyright, contactEmail or shareUrl (src/shell/placeholder.mjs isSet) render nothing,
 *   and a section whose body ends up empty renders no heading. (A licence whose file could not be read still says so.)
 *   config.credits.{kit,emulator,claude} (default true): `kit` hides the "Built with" line, `claude` hides the "How this
 *   was made" paragraph; `emulator` hides nothing here (the emulator is named only inside its licence expander, which
 *   always stays: the licence must remain reachable). The licence list is never gated.
 *   Every link opens in a new tab: target="_blank" rel="noopener".
 *
 * textToParagraphs(text) → string   the paragraph rule above, exported for the tests.
 *
 * createAboutScreen({ root, config, texts, activeElement, onOpen, onClose })
 *   → { show(from?), hide(), isOpen(), handleKey(e) }
 *   root  the element this screen owns (#console-kit-about). show(from) remembers `from` (or the focused element)
 *   and gives focus back to it on hide(). Initial focus is the × button. handleKey: Escape or `keymap.about`
 *   closes; Tab stays inside the dialog; anything else is left to the browser (Enter and Space open an
 *   expander or follow a link, the game gets nothing while the screen is open).
 */

import { esc } from './markup.mjs';
import { trapTab, isCloseKey } from './dialog.mjs';
import { isSet } from '../placeholder.mjs';

export { renderAbout, textToParagraphs, createAboutScreen };

const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const missing = (what) => `<p class="about-missing">${esc(what)}</p>`;

function textToParagraphs(text) {
  if (typeof text !== 'string' || text.trim() === '') return '';
  return text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)
    .map((p) => p.split('\n').map((line) => line.trim().replace(/^#{1,6}\s+/, '')).filter(Boolean).join(' '))
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
}

// a section whose body is empty renders nothing, not a lone heading
function section(item, title, body) {
  if (!body) return '';
  return `<section class="about-section" data-item="${item}"><h3>${esc(title)}</h3>${body}</section>`;
}

function renderAbout({ config = {}, texts = {} }) {
  const title = config.title || 'This game';
  const aboutBody = textToParagraphs(texts.about);
  const credit = { kit: config.credits?.kit !== false, claude: config.credits?.claude !== false };

  const versions = [
    `<p data-testid="about-game-version">Game version ${esc(config.version || 'unknown')}</p>`,
    `<p data-testid="about-harness-version">Kit version ${esc(config.harness?.version || 'unknown')}</p>`,
  ].join('');

  let privacy = textToParagraphs(texts.privacy);
  if (isSet(config.privacyUpdated)) privacy += `<p class="about-note">Last updated ${esc(config.privacyUpdated)}.</p>`;
  if (isSet(config.privacyUrl)) privacy += `<p class="about-note">Online: ${link(config.privacyUrl, config.privacyUrl)}</p>`;

  const credits = [
    isSet(config.copyright) ? `<p>${esc(config.copyright)}</p>` : '',
    isSet(config.contactEmail) ? `<p>Contact: ${esc(config.contactEmail)}</p>` : '',
    isSet(config.shareUrl) ? `<p>Game page: ${link(config.shareUrl, config.shareUrl)}</p>` : '',
    credit.claude && typeof texts.ai === 'string' && texts.ai.trim() !== '' ? `<p class="about-ai" data-testid="about-ai"><strong>How this was made.</strong> ${esc(texts.ai.trim())}</p>` : '',
  ].join('');

  const licences = (Array.isArray(texts.licences) ? texts.licences : []).map((l) => {
    const summary = `${esc(l.name)}${l.licence ? `: ${esc(l.licence)}` : ''}`;
    const body = typeof l.text === 'string' && l.text.trim() !== ''
      ? `<pre class="licence-text">${esc(l.text.replace(/\r\n?/g, '\n').trim())}</pre>`
      : missing('The licence text is missing from this build.');
    return `<details class="licence" data-licence="${esc(l.id)}"><summary>${summary}</summary>${body}</details>`;
  }).join('') || missing('No licence texts came with this build.');

  return [
    '<div class="about-panel ui-dialog" role="dialog" aria-modal="true" aria-labelledby="console-kit-about-title" data-testid="about-panel">',
    '<button type="button" class="dialog-close" data-action="close" data-testid="modal-close-x" aria-label="Close" title="Close">×</button>',
    `<h2 id="console-kit-about-title" class="dialog-title">${esc(title)}</h2>`,
    '<div class="about-body">',
    section('about-text', 'About', aboutBody),
    section('versions', 'Versions', versions),
    section('privacy', 'Privacy', privacy),
    section('credits', 'Credits', credits),
    section('licences', 'Licences', licences),
    credit.kit && isSet(config.harness?.repoUrl) ? `<p class="about-built-with" data-item="built-with">Built with ${link(config.harness.repoUrl, config.harness.name || config.harness.repoUrl)}</p>` : '',
    '</div>',
    '</div>',
  ].join('');
}

function createAboutScreen({ root, config, texts, activeElement = () => null, onOpen = () => {}, onClose = () => {} }) {
  let open = false;
  let returnTo = null;
  root.innerHTML = renderAbout({ config, texts });
  root.hidden = true;
  const panel = root.querySelector('.about-panel');
  const hotkey = config?.keymap?.about;

  function show(from) {
    if (open) return;
    open = true;
    returnTo = from || activeElement();
    root.hidden = false;
    onOpen();
    const body = root.querySelector('.about-body');
    if (body) body.scrollTop = 0;
    const close = root.querySelector('[data-action="close"]');
    if (close) close.focus();
  }

  function hide() {
    if (!open) return;
    open = false;
    root.hidden = true;
    onClose();
    const back = returnTo;
    returnTo = null;
    if (back && typeof back.focus === 'function') back.focus();
  }

  root.addEventListener('click', (e) => {
    if (!open) return;
    const button = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-action="close"]') : null;
    if (button) hide();
    else if (e.target === root) hide();   // the backdrop
  });

  function handleKey(e) {
    if (!open || !e) return false;
    if (isCloseKey(e, hotkey)) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (!e.repeat) hide();
      return true;
    }
    return trapTab(e, panel, activeElement());
  }

  return { show, hide, isOpen: () => open, handleKey };
}
