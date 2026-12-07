/**
 * built-file-links.test.mjs — the built single file's links (the fixture console's page, built in memory), read the way the
 * built file really emits them.
 *
 * Phase 03 verifier C4: single-file.test.mjs allows one http(s) href (an <a> that opens a new tab), but in the built
 * file the about screen's link is a runtime template (`<a href="${esc(url)}" …>`), so the scan's regex never matches
 * it and its allowance was never what let the file pass. These tests look at the template as it is emitted:
 *   - every `<a …>` start tag in the built file is the one `link()` helper's, and it carries target="_blank" and
 *     rel="noopener" (nothing navigates the frame, I5);
 *   - the helper is called with exactly three things: the kit's repository link (config.harness.repoUrl, which the build
 *     takes from the kit manifest), and the two links the game's own config supplies (privacyUrl, shareUrl): a new link
 *     has to be added here on purpose;
 *   - the shell carries no repository address of its own: the SDK is kit-neutral, so no literal repo URL is in the page's code;
 *   - the scan helper itself refuses a template that lost its target or rel (so the check can fail).
 * The scan that forbids every other external resource is the test above, in single-file.test.mjs.
 *
 * Run: node --test src/tests/unit/built-file-links.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSingleFile } from '../../build/single-file.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';

const kit = await fixtureKit();
const BUILT = buildSingleFile({ root: FIXTURE_DIR, gameDir: 'example', kit }).html;
const REPO = 'https://example.invalid/itch-io-fixture-kit';   // the fixture manifest's repoUrl

// the start tags of every <a …> in a text (a template literal's `${…}` included, which is the point)
const anchorTags = (text) => [...text.matchAll(/<a\s[^>]*>/gi)].map((m) => m[0]);
const opensNewTab = (tag) => /\btarget="_blank"/.test(tag) && /\brel="[^"]*\bnoopener\b[^"]*"/.test(tag);

test('the scan helper refuses an anchor that lost its target or rel', () => {
  assert.equal(opensNewTab('<a href="${esc(url)}" target="_blank" rel="noopener">'), true);
  assert.equal(opensNewTab('<a href="${esc(url)}" rel="noopener">'), false, 'no target');
  assert.equal(opensNewTab('<a href="${esc(url)}" target="_blank">'), false, 'no rel');
  assert.equal(opensNewTab('<a href="${esc(url)}" target="_blank" rel="nofollow">'), false, 'rel without noopener');
  assert.deepEqual(anchorTags('x <a href="${esc(url)}" target="_blank" rel="noopener">y</a> <abbr title="z">'), ['<a href="${esc(url)}" target="_blank" rel="noopener">']);
});

test('every <a> the built file emits opens a new tab with rel=noopener, and there is the one link() template', () => {
  const html = BUILT;
  const tags = anchorTags(html);
  assert.ok(tags.length >= 1, 'the built file contains the about screen\'s link template (a scan that finds nothing proves nothing)');
  const bad = tags.filter((t) => !opensNewTab(t));
  assert.deepEqual(bad, [], 'an <a> without target="_blank" rel="noopener"');
  assert.equal(tags.length, 1, 'one template: link()');
  assert.match(tags[0], /^<a href="\$\{esc\(url\)\}"/, 'the href is the escaped url argument, never a literal');
});

test('link() is called with the repository address and the two config links, nothing else', () => {
  const html = BUILT;
  const calls = [...html.matchAll(/\$\{link\(([^,()]+(?:\([^()]*\))?[^,()]*),/g)].map((m) => m[1].trim());
  assert.deepEqual([...new Set(calls)].sort(), ['config.harness.repoUrl', 'config.privacyUrl', 'config.shareUrl']);
  const code = html.match(/<script type="module">\n([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(code, /github\.com|const REPO_URL/, 'the shell holds no repository address of its own');
  assert.ok(REPO.startsWith('https://'));
  const config = JSON.parse(html.match(/id="console-kit-config">(.*?)<\/script>/s)[1]);
  assert.equal(config.harness.repoUrl, REPO, 'the one repository address in the page is the kit\'s, in the inline config');
});
