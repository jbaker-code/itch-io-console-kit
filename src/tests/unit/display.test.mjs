/**
 * display.test.mjs — the size maths of src/shell/runtime/display.mjs: integer and fit scaling, 8:7 and 4:3.
 *
 * Guards: for a handful of real window sizes (itch's 768 × 720 and 512 × 480 embeds, 1280 × 720, 1920 × 1080,
 * a portrait phone, a tiny window) the CSS size never overflows the window (fit) and keeps the aspect; integer
 * sizes are whole multiples of 256 × 240 (8:7) or 320 × 240 (4:3) and never below 1×; createDisplay takes the
 * options from the config and refuses an unknown one by name.
 *
 * Added for the SDK: a second table (the fixture console's 96 x 64, '3:2' and '16:9'), an unknown-aspect error that
 * lists the table's own names, and a refusal when no table is given at all.
 *
 * Run: node --test src/tests/unit/display.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitScale, shownSize, createDisplay } from '../../shell/runtime/display.mjs';
import { DISPLAY as FIXTURE } from '../fixtures/console/src/console.mjs';

// The same maths the first kit's tests pinned: a 256 x 240 picture with the table { '8:7': as drawn, '4:3': 4/3 }.
// The table is the kit's now (the SDK has no aspect names of its own); the numbers below are unchanged.
const W = 256;
const H = 240;
const ASPECTS = { '8:7': null, '4:3': 4 / 3 };
const size = (aspect, scaling, availWidth, availHeight) => fitScale({ width: W, height: H, aspect, aspects: ASPECTS, scaling, availWidth, availHeight });

test('shownSize: 8:7 is square pixels, 4:3 is 320 × 240', () => {
  assert.deepEqual(shownSize({ width: W, height: H, aspect: '8:7', aspects: ASPECTS }), { width: 256, height: 240 });
  assert.deepEqual(shownSize({ width: W, height: H, aspect: '4:3', aspects: ASPECTS }), { width: 320, height: 240 });
});

test('integer, 8:7 and 4:3: whole multiples that fit', () => {
  const cases = [
    // aspect, window, expected css
    ['8:7', [768, 720], [768, 720]],
    ['8:7', [1280, 720], [768, 720]],
    ['8:7', [1920, 1080], [1024, 960]],
    ['8:7', [390, 844], [256, 240]],
    ['8:7', [100, 100], [256, 240]],       // never below 1×
    ['4:3', [768, 720], [640, 480]],
    ['4:3', [1280, 720], [960, 720]],
    ['4:3', [1920, 1080], [1280, 960]],
    ['4:3', [512, 480], [320, 240]],
  ];
  for (const [aspect, [w, h], [cw, ch]] of cases) {
    const s = size(aspect, 'integer', w, h);
    assert.deepEqual([s.cssWidth, s.cssHeight], [cw, ch], `integer ${aspect} in ${w} × ${h}`);
    assert.ok(Number.isInteger(s.scale) && s.scale >= 1);
  }
});

test('fit, 8:7 and 4:3: fills one side, never overflows, keeps the aspect within a pixel', () => {
  const windows = [[768, 720], [512, 480], [1280, 720], [1920, 1080], [390, 844], [800, 600], [1000, 333], [100, 100]];
  for (const aspect of ['8:7', '4:3']) {
    const shown = shownSize({ width: W, height: H, aspect, aspects: ASPECTS });
    for (const [w, h] of windows) {
      const s = size(aspect, 'fit', w, h);
      const label = `fit ${aspect} in ${w} × ${h} → ${s.cssWidth} × ${s.cssHeight}`;
      assert.ok(s.cssWidth <= w && s.cssHeight <= h, `${label}: overflows`);
      assert.ok(w - s.cssWidth <= 1 || h - s.cssHeight <= 1, `${label}: fills neither side`);
      assert.ok(Math.abs(s.cssWidth / s.cssHeight - shown.width / shown.height) < 2 / s.cssHeight + 0.01, `${label}: aspect off`);
    }
  }
  assert.deepEqual(size('8:7', 'fit', 1280, 720), { scale: 3, cssWidth: 768, cssHeight: 720 });
  assert.deepEqual(size('4:3', 'fit', 1280, 720), { scale: 3, cssWidth: 960, cssHeight: 720 });
  const phone = size('8:7', 'fit', 390, 844);
  assert.deepEqual([phone.cssWidth, phone.cssHeight], [390, 366], 'a portrait phone fits to width (390 × 240 / 256 = 365.6, rounded)');
});

test('createDisplay: options from the config, CSS size from the maths, unknown options refused by name', () => {
  const canvas = { style: {}, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) };
  const d = createDisplay({ canvas, width: W, height: H, aspect: '4:3', aspects: ASPECTS, scaling: 'fit' });
  assert.equal(canvas.width, 256, 'the backing store stays native');
  d.resize(1000, 600);
  assert.equal(canvas.style.width, '800px');
  assert.equal(canvas.style.height, '600px');
  assert.throws(() => createDisplay({ canvas, width: W, height: H, aspect: '16:9', aspects: ASPECTS }), /display\.aspect must be one of 8:7, 4:3, got "16:9"/);
  assert.throws(() => createDisplay({ canvas, width: W, height: H, aspect: '8:7', aspects: ASPECTS, scaling: 'stretch' }), /display\.scaling must be one of integer, fit, got "stretch"/);
});

test('another console: the fixture table gives its own shapes, and the error lists its own names', () => {
  const { width, height, aspects } = FIXTURE;
  assert.deepEqual(shownSize({ width, height, aspect: '3:2', aspects }), { width: 96, height: 64 });
  assert.deepEqual(shownSize({ width, height, aspect: '16:9', aspects }), { width: 114, height: 64 }, 'round(64 * 16 / 9)');
  const s = fitScale({ width, height, aspect: '16:9', aspects, scaling: 'integer', availWidth: 700, availHeight: 400 });
  assert.deepEqual([s.scale, s.cssWidth, s.cssHeight], [6, 684, 384]);
  assert.throws(() => shownSize({ width, height, aspect: '8:7', aspects }), /display\.aspect must be one of 3:2, 16:9, got "8:7"/);
});

test('a missing aspects table is an error, not a silent default', () => {
  assert.throws(() => shownSize({ width: 4, height: 4, aspect: '1:1' }), RangeError);
  assert.throws(() => shownSize({ width: 4, height: 4, aspect: '1:1', aspects: null }), RangeError);
});
