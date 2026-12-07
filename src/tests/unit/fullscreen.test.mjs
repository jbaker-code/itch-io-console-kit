/**
 * fullscreen.test.mjs — src/shell/runtime/fullscreen.mjs with a fake element and document.
 *
 * Guards: toggle requests fullscreen on the element and exits through the document; state follows the
 * document's fullscreenElement (so Esc is noticed through sync()); onChange fires on changes only; a refused
 * request (no gesture, permissions policy) resolves false with lastError set and nothing thrown; a missing
 * API is unsupported and quiet; Safari's webkit-prefixed names work.
 *
 * Run: node --test src/tests/unit/fullscreen.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFullscreen } from '../../shell/runtime/fullscreen.mjs';

function fakes({ refuse = false, prefixed = false } = {}) {
  const doc = { fullscreenElement: null };
  const element = {};
  const req = async function () { if (refuse) throw new TypeError('Permissions check failed'); doc.fullscreenElement = this; };
  const exit = async function () { doc.fullscreenElement = null; };
  if (prefixed) {
    element.webkitRequestFullscreen = function () { doc.webkitFullscreenElement = this; };
    doc.webkitExitFullscreen = function () { doc.webkitFullscreenElement = null; };
    delete doc.fullscreenElement;
  } else {
    element.requestFullscreen = req;
    doc.exitFullscreen = exit;
  }
  return { doc, element };
}

test('toggle enters and leaves, state and onChange follow the document', async () => {
  const { doc, element } = fakes();
  const fs = createFullscreen({ element, doc });
  const seen = [];
  fs.onChange((on) => seen.push(on));
  assert.equal(fs.supported, true);
  assert.equal(fs.active, false);
  assert.equal(await fs.toggle(), true);
  assert.equal(doc.fullscreenElement, element);
  assert.equal(fs.active, true);
  assert.equal(await fs.toggle(), true);
  assert.equal(doc.fullscreenElement, null);
  assert.equal(fs.active, false);
  assert.deepEqual(seen, [true, false]);
  assert.equal(fs.requests, 2);
});

test('leaving fullscreen outside the module (Esc) is picked up by sync()', async () => {
  const { doc, element } = fakes();
  const fs = createFullscreen({ element, doc });
  await fs.enter();
  doc.fullscreenElement = null;          // the browser's Esc
  assert.equal(fs.sync(), false);
  assert.equal(fs.active, false);
  await fs.toggle();
  assert.equal(fs.active, true, 'the next toggle enters again instead of trying to exit');
});

test('a refused request resolves false quietly, with the reason kept', async () => {
  const { doc, element } = fakes({ refuse: true });
  const fs = createFullscreen({ element, doc });
  assert.equal(await fs.toggle(), false);
  assert.equal(fs.active, false);
  assert.match(fs.lastError, /Permissions check failed/);
});

test('no fullscreen API (an iframe without allowfullscreen, an old browser): unsupported, quiet', async () => {
  const fs = createFullscreen({ element: {}, doc: {} });
  assert.equal(fs.supported, false);
  assert.equal(await fs.toggle(), false);
  assert.equal(fs.active, false);
  assert.match(fs.lastError, /not available/);
  const none = createFullscreen({ element: null, doc: null });
  assert.equal(await none.enter(), false);
});

test('Safari\'s webkit-prefixed API works the same', async () => {
  const { doc, element } = fakes({ prefixed: true });
  const fs = createFullscreen({ element, doc });
  assert.equal(fs.supported, true);
  assert.equal(await fs.toggle(), true);
  assert.equal(fs.active, true);
  assert.equal(await fs.toggle(), true);
  assert.equal(fs.active, false);
});
