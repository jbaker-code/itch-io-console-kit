/**
 * itch-verify.mjs — the five checks of itch-io.md I8, run against the zip itself (not dist/single-file/).
 *
 * runVerify({ root, gameDir, kit, listing, config, zip, imagesDir, only, chromium }) → Promise<[{ n, name, ok, lines }]>
 *   zip        the HTML5 zip to check (it is extracted under os.tmpdir(); the scratch folder is removed at the end)
 *   imagesDir  the folder holding itch-page.md and the images it names (dist/itch-io)
 *   only       null for all five, or a list of check numbers
 *   Checks, each independent (one failing does not stop the rest, a check that throws is a failed check):
 *     1  the zip lists exactly what the build writes (index.html, README.txt, the licence files, the privacy text,
 *        the pass-through files), flat, inside itch's limits, and index.html is byte-identical to dist/single-file/
 *     2  the extracted index.html boots to the start screen from file:// with the network blocked, no console or page error
 *     3  the same file served from one origin and framed by a page on another, storage throwing on every call, boots,
 *        starts from a real key press and plays (the picture changes after Start; a picture that does not change is a note, not a FAIL:
 *        only a boot failure, a console error or a page error fails the check). Presses at config.verify.titleFrame ?? kit.itch.titleFrame ?? 64
 *     4  at the embed size itch-page.md chooses and at a phone viewport with touch, nothing overflows and a key press
 *        starts the game
 *     5  every image itch-page.md names exists in imagesDir at the size the asset table gives
 *   The browser checks reuse src/tests/browser/lib (openGame, watch, startCrossOrigin) rather than repeating them.
 *
 * formatVerify(results) → text, one PASS/FAIL line per check with its details, then a count.
 * parseEmbedSize(text) → { width, height } | null   from the listing's "Width W px × Height H px" row.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scratchDir } from './scratch-root.mjs';
import { planItchZip, checkLimits, listZip, unzipTo } from './itch-zip.mjs';
import { namedImages, checkImages } from './itch-listing.mjs';
import { openGame, watch, screen, TITLE_FRAME, LOOP_WAIT_MS } from '../tests/browser/lib/page.mjs';
import { startCrossOrigin } from '../tests/browser/lib/cross-origin.mjs';
import { isOneColour } from './rom-check.mjs';

export { runVerify, formatVerify, parseEmbedSize, CHECK_NAMES };

const CHECK_NAMES = Object.freeze({
  1: 'the zip lists exactly the files the build writes, flat',
  2: 'the extracted index.html boots from file:// with no network and no errors',
  3: 'framed from another origin with storage throwing, it boots and plays',
  4: 'at the embed size and a phone viewport nothing overflows and a key starts the game',
  5: 'every image itch-page.md names exists at its size',
});
const PHONE = { width: 390, height: 844 };
// the suggested embed size: 3x the console's picture, per kit.display (itch-io.md I3)
const defaultEmbed = (kit) => Object.freeze({ width: kit.display.width * 3, height: kit.display.height * 3 });

function parseEmbedSize(text) {
  const m = String(text).match(/Width\s+(\d+)\s*px\s*[×x]\s*Height\s+(\d+)\s*px/i);
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
}

const fail = (lines) => ({ ok: false, lines });
const pass = (lines) => ({ ok: true, lines });

function check1({ zip, expected, singleFile, extracted, kit }) {
  const lines = [];
  if (!fs.existsSync(zip)) return fail([`${zip} does not exist (run ${kit.command} itch zip)`]);
  const names = listZip(zip);
  const want = expected.map((e) => e.name);
  const extra = names.filter((n) => !want.includes(n));
  const missing = want.filter((n) => !names.includes(n));
  for (const n of extra) lines.push(`unexpected file in the zip: ${n}`);
  for (const n of missing) lines.push(`missing from the zip: ${n}`);
  for (const n of names) if (n.replace(/^licenses\//, '').includes('/')) lines.push(`not flat (only licenses/ is a folder): ${n}`);
  if (names.length !== new Set(names).size) lines.push('the zip lists a name twice');
  if (names.join('\n') !== want.join('\n') && !extra.length && !missing.length) lines.push(`order differs from the build's (${want.join(', ')})`);
  if (extracted) {
    lines.push(...checkLimits(names.map((n) => ({ name: n, size: fs.existsSync(path.join(extracted, n)) ? fs.statSync(path.join(extracted, n)).size : 0 }))));
    const idx = path.join(extracted, 'index.html');
    if (fs.existsSync(idx) && !fs.readFileSync(idx).equals(fs.readFileSync(singleFile))) lines.push('index.html is not byte-identical to dist/single-file/ (the single file)');
    for (const e of expected) {
      const f = path.join(extracted, e.name);
      if (!fs.existsSync(f)) continue;
      const bytes = e.bytes ?? fs.readFileSync(e.source);
      if (!fs.readFileSync(f).equals(bytes)) lines.push(`${e.name} differs from what the build writes`);
    }
  }
  return lines.length ? fail(lines) : pass([`${names.length} files, flat apart from licenses/: ${names.join(', ')}`]);
}

async function check2({ browser, indexFile }) {
  const ctx = await browser.newContext();
  try {
    const page = await ctx.newPage();
    const problems = await openGame(page, `file://${indexFile}`);
    const s = await screen(page);
    if (s.name !== 'start') return fail([`booted to the "${s.name}" screen, not the start screen`]);
    await page.getByTestId('start-title').waitFor({ state: 'visible', timeout: 10000 });
    await page.evaluate(() => window.__consoleKit.startGame());
    await page.waitForFunction(() => window.__consoleKit.screen().name === 'game', null, { timeout: 10000 });
    return problems.length ? fail(problems) : pass(['booted to the start screen, then started, with the network blocked and no console or page error']);
  } catch (err) {
    return fail([err.message.split('\n')[0]]);
  } finally { await ctx.close(); }
}

// True when the ROM draws one flat colour for its first 240 frames (kit.romCheck.skipColumns left of the picture ignored) (the doctor's rom-picture warning). Such a game cannot
// show "the picture changes after Start", so check 3 cannot use that as its proof that the game plays.
async function romIsFlat({ gameDir, listing, kit }) {
  try {
    const adapter = await kit.createAdapter();
    await adapter.load(new Uint8Array(fs.readFileSync(path.join(gameDir, listing.rom))));
    for (let i = 0; i < 240; i++) {
      adapter.frame();
      adapter.audioSamples();
      if (!isOneColour(adapter.pixels(), adapter.constants.width, kit.romCheck.skipColumns)) return false;
    }
    return true;
  } catch { return false; }
}

async function check3({ browser, indexFile, flat = false, titleFrame = TITLE_FRAME }) {
  const pair = await startCrossOrigin({ file: indexFile });
  const ctx = await browser.newContext();
  try {
    const page = await ctx.newPage();
    const problems = watch(page, { allowOrigins: [pair.parentOrigin, pair.gameOrigin] });
    await page.addInitScript(() => {
      if (window === window.top) return;
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
    });
    await page.goto(pair.parentUrl);
    await page.waitForFunction(() => document.getElementById('game'));
    const lines = [];
    const frame = page.frames().find((f) => f !== page.mainFrame());
    if (!frame) return fail(['the game frame never appeared']);
    await frame.waitForFunction(() => typeof window.__consoleKit === 'object', null, { timeout: 15000 });
    if (new URL(frame.url()).origin === new URL(page.url()).origin) lines.push('the frame is on the same origin as its parent');
    const trap = await frame.evaluate(() => { try { return typeof window.localStorage; } catch (e) { return e.name; } });
    if (trap !== 'SecurityError') lines.push(`the storage trap is not in place (localStorage gave ${trap})`);
    const before = await frame.evaluate(() => window.__consoleKit.screen());
    if (before.name !== 'start') lines.push(`booted to "${before.name}", not the start screen`);
    if (before.storage !== 'memory') lines.push(`storage did not fall back to memory (it says "${before.storage}")`);
    await page.locator('#game').focus();
    await page.keyboard.press('Enter');
    await frame.waitForFunction(() => window.__consoleKit.screen().name === 'game', null, { timeout: 10000 });
    // the first frames can be late by several seconds on a locked screen (page.mjs LOOP_WAIT_MS); the key press above is not
    await frame.waitForFunction(() => window.__consoleKit.screen().frames > 30, null, { timeout: LOOP_WAIT_MS });
    // it plays: from the title screen, a Start press changes the picture
    const title = await frame.evaluate((n) => { window.__consoleKit.advanceFrame(n); return window.__consoleKit.frameHash(); }, titleFrame);
    await page.keyboard.down('Enter');
    await frame.evaluate(() => window.__consoleKit.advanceFrame(6));
    await page.keyboard.up('Enter');
    const after = await frame.evaluate(() => { window.__consoleKit.advanceFrame(54); return window.__consoleKit.frameHash(); });
    let note = null;
    if (after === title && flat) note = 'the ROM draws one flat colour (the doctor warns about it), so the picture cannot change after Start: it booted and started from a key press with no error, but "plays" is not proven';
    else if (after === title) note = `the picture did not change after a Start press at frame ${titleFrame}: the game booted and started from a key press with no error, but "plays" is not proven (a title that ignores Start this early, or a game that shows the same picture, looks like this; set verify.titleFrame in itch-io-kit.cfg to press later)`;
    lines.push(...problems);
    if (lines.length) return fail(lines);
    return pass([note ?? 'framed from another origin, localStorage throwing: booted, started from a key press and played; no console or page error']);
  } catch (err) {
    return fail([err.message.split('\n')[0]]);
  } finally { await ctx.close(); await pair.close(); }
}

async function check4({ browser, indexFile, embed, assumed = false }) {
  if (!embed) return fail(['itch-page.md has no "Width W px × Height H px" embed size row']);
  const lines = [];
  const views = [
    { label: `the embed size ${embed.width} x ${embed.height}`, viewport: embed, touch: false },
    { label: `a phone ${PHONE.width} x ${PHONE.height} with touch`, viewport: PHONE, touch: true },
  ];
  for (const v of views) {
    const ctx = await browser.newContext({ viewport: v.viewport, ...(v.touch ? { isMobile: true, hasTouch: true } : {}) });
    try {
      const page = await ctx.newPage();
      const problems = await openGame(page, `file://${indexFile}`);
      const overflow = (when) => page.evaluate(({ w, h }) => {
        const c = document.querySelector('#console-kit-screen').getBoundingClientRect();
        const out = [];
        if (document.documentElement.scrollWidth > w) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${w})`);
        if (document.documentElement.scrollHeight > h) out.push(`the page scrolls down (${document.documentElement.scrollHeight} > ${h})`);
        if (c.left < -0.5 || c.top < -0.5 || c.right > w + 0.5 || c.bottom > h + 0.5) out.push('the canvas is not inside the viewport');
        return out;
      }, { w: v.viewport.width, h: v.viewport.height }).then((o) => o.map((m) => `${v.label}, ${when}: ${m}`));
      lines.push(...await overflow('start screen'));
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.__consoleKit.screen().name === 'game', null, { timeout: 10000 }).catch(() => lines.push(`${v.label}: a key press did not start the game`));
      lines.push(...await overflow('in the game'));
      lines.push(...problems);
    } catch (err) {
      lines.push(`${v.label}: ${err.message.split('\n')[0]}`);
    } finally { await ctx.close(); }
  }
  return lines.length ? fail(lines) : pass([`no overflow and a key press starts the game at ${embed.width} x ${embed.height}${assumed ? ' (the suggested size: the game has no itch-listing.md to choose one)' : ''} and at ${PHONE.width} x ${PHONE.height} with touch`]);
}

function check5({ imagesDir, kit }) {
  const page = path.join(imagesDir, 'itch-page.md');
  if (!fs.existsSync(page)) return fail([`${page} does not exist (run ${kit.command} itch listing)`]);
  const names = namedImages(fs.readFileSync(page, 'utf8'));
  if (!names.length) return fail(['itch-page.md names no image']);
  const res = checkImages({ names, dir: imagesDir });
  const bad = res.filter((r) => !r.ok);
  return bad.length ? fail(bad.map((r) => `${r.name}: ${r.message}`)) : pass(res.map((r) => `${r.name} ${r.message}`));
}

async function runVerify({ root, projectRoot = root, gameDir, kit, listing, config, zip, imagesDir, only = null, chromium }) {
  const want = (n) => !only || only.includes(n);
  const results = [];
  const record = (n, r) => results.push({ n, name: CHECK_NAMES[n], ...r });
  const scratch = fs.mkdtempSync(path.join(scratchDir(projectRoot, 'itch-verify'), 'run-'));
  let browser = null;
  try {
    let plan = null;
    try { plan = planItchZip({ root, projectRoot, gameDir, kit, listing, config }); } catch (err) { plan = { error: err.message }; }
    let extracted = null;
    let extractError = null;
    if (fs.existsSync(zip)) {
      try { extracted = path.join(scratch, 'zip'); fs.mkdirSync(extracted); unzipTo(zip, extracted); } catch (err) { extracted = null; extractError = err.message; }
    }
    const indexFile = extracted ? path.join(extracted, 'index.html') : null;
    const noIndex = () => fail([extractError ? `the zip could not be read: ${extractError}` : !fs.existsSync(zip) ? `${zip} does not exist (run ${kit.command} itch zip)` : 'the zip has no index.html to run']);

    if (want(1)) record(1, plan.error ? fail([plan.error]) : check1({ zip, expected: plan.entries, singleFile: plan.singleFile, extracted, kit }));
    const needBrowser = [2, 3, 4].some(want);
    if (needBrowser && indexFile && fs.existsSync(indexFile)) browser = await chromium.launch();
    const runBrowser = async (n, fn) => { if (!want(n)) return; record(n, browser ? await fn() : noIndex()); };
    await runBrowser(2, () => check2({ browser, indexFile }));
    await runBrowser(3, async () => check3({ browser, indexFile, titleFrame: config?.verify?.titleFrame ?? kit.itch.titleFrame ?? TITLE_FRAME, flat: want(3) && listing?.rom ? await romIsFlat({ gameDir, listing, kit }) : false }));
    let embed = null;
    const pageFile = path.join(imagesDir, 'itch-page.md');
    // a game with no itch-listing.md has no page of its own: a dist/itch-io/itch-page.md in the folder is another game's,
    // so check 4 uses the kit's suggested embed size and check 5 has no page to check
    const noListing = Boolean(listing) && !listing.itchListing;
    if (noListing) embed = defaultEmbed(kit);
    else if (fs.existsSync(pageFile)) embed = parseEmbedSize(fs.readFileSync(pageFile, 'utf8'));
    await runBrowser(4, () => check4({ browser, indexFile, embed, assumed: noListing }));
    if (want(5)) record(5, noListing ? pass([`the game has no itch-listing.md, so there is no itch-page.md of its own to check (${kit.command} itch listing --init writes a first draft)`]) : check5({ imagesDir, kit }));
  } finally {
    if (browser) await browser.close();
    if (fs.realpathSync(scratch).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true });   // our own mkdtemp folder
  }
  return results.sort((a, b) => a.n - b.n);
}

function formatVerify(results) {
  const out = [];
  for (const r of results) {
    out.push(`${r.ok ? 'PASS' : 'FAIL'} ${r.n}  ${r.name}`);
    for (const l of r.lines) out.push(`       ${l}`);
  }
  const ok = results.filter((r) => r.ok).length;
  out.push(`${ok} of ${results.length} checks passed`);
  return `${out.join('\n')}\n`;
}
