/**
 * itch-zip.test.mjs — src/build/itch-zip.mjs and src/build/itch-listing.mjs: the zip's contents and limits, the
 * listing's images and sizes, and the AI statement being one paragraph everywhere (L11, I7).
 *
 * The zip tests run on example/ (the real thing) into a scratch folder under os.tmpdir(); the limits are tested on
 * hand-made file lists. Images are real PNGs made with the project's own encoder.
 * Run: node --test src/tests/unit/itch-zip.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planItchZip, checkLimits, writeItchZip, listZip, unzipTo, LIMITS } from '../../build/itch-zip.mjs';
import { namedImages, expectedSize, checkImages, renderPage } from '../../build/itch-listing.mjs';
import { parseAiStatement, readAiStatement, collectTexts, LISTING_FILE } from '../../build/shell-texts.mjs';
import { parseEmbedSize } from '../../build/itch-verify.mjs';
import { buildNotices } from '../../build/notices.mjs';
import { renderAbout } from '../../shell/screens/about-screen.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { encodePng } from '../../build/png.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const kit = await fixtureKit();
const { loadConfig } = configFor(kit);
const ROOT = FIXTURE_DIR;
const KIT_AI_STATEMENT = kit.texts.aiStatement;
const EXAMPLE = path.join(ROOT, 'example');
const base = path.join(scratchRoot(SDK_ROOT), 't3-02', `unit-${process.pid}`);
let n = 0;
const scratch = () => { const d = path.join(base, String(++n)); fs.mkdirSync(d, { recursive: true }); return d; };
after(() => { if (base.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(base, { recursive: true, force: true }); });   // our own per-pid folder

// the plan needs the built single file on disk: build the fixture's into scratch, once
const SINGLE = (() => {
  const d = path.join(base, 'single'); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, 'fixture-demo.html'); fs.writeFileSync(f, buildSingleFile({ root: ROOT, gameDir: EXAMPLE, kit }).html); return f;
})();
const plan0 = () => planItchZip({ root: ROOT, gameDir: EXAMPLE, kit, singleFile: SINGLE });

const flat = (t) => t.replace(/\s+/g, ' ').trim();
const png = (width, height) => encodePng({ width, height, data: new Uint8Array(width * height * 4) });

test('limits: each of itch\'s four limits and the kit\'s two rules is refused, naming the limit', () => {
  const ok = [{ name: 'index.html', size: 10 }, { name: 'README.txt', size: 10 }];
  assert.deepEqual(checkLimits(ok), []);
  const many = Array.from({ length: LIMITS.files + 1 }, (_, i) => ({ name: `f${i}.txt`, size: 1 }));
  assert.match(checkLimits(many).join('\n'), /at most 1000 files.*1001/);
  assert.match(checkLimits([{ name: 'a.bin', size: 200 * 1024 * 1024 + 1 }]).join('\n'), /200 MB for one file, a\.bin/);
  const big = Array.from({ length: 6 }, (_, i) => ({ name: `b${i}.bin`, size: 100 * 1024 * 1024 }));
  assert.match(checkLimits(big).join('\n'), /500 MB extracted/);
  assert.match(checkLimits([{ name: `${'x'.repeat(241)}.txt`, size: 1 }]).join('\n'), /240 characters/);
  assert.deepEqual(checkLimits([{ name: 'x'.repeat(240), size: 1 }]), []);   // the limit itself is allowed
  assert.match(checkLimits([{ name: 'sub/a.txt', size: 1 }]).join('\n'), /flat/);
  assert.deepEqual(checkLimits([{ name: 'licenses/a.txt', size: 1 }]), [], 'licenses/ is the one folder allowed');
  assert.match(checkLimits([{ name: 'licenses/sub/a.txt', size: 1 }, { name: 'other/a.txt', size: 1 }]).join('\n'), /flat apart from licenses\/[\s\S]*flat apart from licenses\//);
  assert.match(checkLimits([{ name: 'ünï.txt', size: 1 }]).join('\n'), /ASCII/);
  assert.match(checkLimits([{ name: 'A.txt', size: 1 }, { name: 'a.txt', size: 1 }]).join('\n'), /differ only by case/);
});

test('limits count the files the kit adds: the plan for example/ includes README and the licences, and fits', () => {
  const plan = plan0();
  assert.deepEqual(plan.entries.map((e) => e.name), ['index.html', 'README.txt', ...['LICENSE.txt', 'NOTICE.txt', 'NOTICE.console-kit.txt', 'LICENSE.fakecore.txt', 'OFL.txt'].map((n) => `licenses/${n}`), 'privacy-policy.txt']);
  const sizes = plan.entries.map((e) => ({ name: e.name, size: e.bytes ? e.bytes.length : fs.statSync(e.source).size }));
  assert.deepEqual(checkLimits(sizes), []);
  // a limit broken only because of the README and licences the kit adds is still counted: pad the list to the edge
  const edge = Array.from({ length: LIMITS.files - 3 }, (_, i) => ({ name: `g${i}.txt`, size: 1 }));
  assert.deepEqual(checkLimits(edge), []);
  assert.equal(checkLimits([...edge, ...sizes]).length > 0, true);
});

test('writeItchZip on example/: flat, index.html byte-identical to the single file, lowercase-safe names, twice identical', () => {
  const plan = plan0();
  const out = scratch();
  const asides = [];
  const r = writeItchZip({ root: ROOT, plan, outDir: out, moveAside: (f) => { asides.push(f); return `${f}.old`; } });
  assert.equal(path.basename(r.zipFile), 'fixture-demo-html5.zip');
  assert.deepEqual(r.names, plan.entries.map((e) => e.name));
  assert.ok(r.names.every((x) => !x.includes('/') || /^licenses\/[^/]+$/.test(x)), 'flat apart from licenses/');
  assert.ok(r.names.includes('licenses/NOTICE.console-kit.txt'), 'the SDK notice ships, under licenses/');
  assert.ok(!r.names.some((x) => /^(LICENSE|NOTICE|OFL)[^/]*$/.test(x)), 'no licence file loose in the root');
  assert.equal(r.unchanged, false);
  const dir = scratch();
  unzipTo(r.zipFile, dir);
  assert.ok(fs.readFileSync(path.join(dir, 'index.html')).equals(fs.readFileSync(plan.singleFile)), 'index.html is the single file');
  assert.equal(fs.readFileSync(path.join(dir, 'README.txt'), 'utf8'), plan.notices.readme);
  assert.deepEqual(listZip(r.zipFile), r.names);
  const again = writeItchZip({ root: ROOT, plan, outDir: out, moveAside: (f) => { asides.push(f); return `${f}.old`; } });
  assert.equal(again.unchanged, true, 'the same inputs give the same zip bytes');
  assert.deepEqual(asides, []);
  // a different older zip is moved aside, not deleted
  fs.writeFileSync(r.zipFile, 'not a zip');
  const third = writeItchZip({ root: ROOT, plan, outDir: out, moveAside: (f) => { asides.push(f); const to = `${f}.old`; fs.renameSync(f, to); return to; } });
  assert.deepEqual(asides, [r.zipFile]);
  assert.equal(fs.readFileSync(`${r.zipFile}.old`, 'utf8'), 'not a zip');
  assert.equal(third.aside, `${r.zipFile}.old`);
});

test('writeItchZip refuses a plan over the limits before writing anything', () => {
  const out = scratch();
  const plan = { zipRel: 'itch-io-kit/dist/itch-io/x-html5.zip', entries: [{ name: 'index.html', bytes: Buffer.from('x') }, { name: 'sub/a.txt', bytes: Buffer.from('y') }] };
  assert.throws(() => writeItchZip({ root: ROOT, plan, outDir: out, moveAside: () => null }), /over itch's limits[\s\S]*flat apart from licenses/);
  assert.deepEqual(fs.readdirSync(out), []);
});

test('listing: namedImages, expectedSize and checkImages read the sizes from the file on disk', () => {
  const text = 'a `cover.png` and `screenshot-1-start.png`, again `cover.png`, `favicon-512.png`, `promo-social-1200x630.png`, `notes.txt`, `odd.png`';
  assert.deepEqual(namedImages(text), ['cover.png', 'screenshot-1-start.png', 'favicon-512.png', 'promo-social-1200x630.png', 'odd.png']);
  assert.deepEqual(expectedSize('cover.png'), { width: 1260, height: 1000 });
  assert.deepEqual(expectedSize('screenshot-2-fun-board.png'), { width: 1920, height: 1080 });
  assert.deepEqual(expectedSize('promo-social-1200x630.png'), { width: 1200, height: 630 });
  assert.deepEqual(expectedSize('promo-logo-1600x480-transparent.png'), { width: 1600, height: 480 });
  assert.deepEqual(expectedSize('favicon-512.png'), { width: 512, height: 512 });
  assert.equal(expectedSize('odd.png'), null);
  const dir = scratch();
  fs.writeFileSync(path.join(dir, 'cover.png'), png(1260, 1000));
  fs.writeFileSync(path.join(dir, 'favicon-512.png'), png(256, 256));   // the wrong size
  fs.writeFileSync(path.join(dir, 'screenshot-1-start.png'), 'not a png');
  const res = Object.fromEntries(checkImages({ names: namedImages(text), dir }).map((r) => [r.name, r]));
  assert.equal(res['cover.png'].ok, true);
  assert.match(res['favicon-512.png'].message, /256 x 256.*512 x 512/);
  assert.equal(res['screenshot-1-start.png'].ok, false);
  assert.match(res['promo-social-1200x630.png'].message, /missing/);
  assert.match(res['odd.png'].message, /no size/);
});

test('example/itch-listing.md follows the template order, names images the kit makes, and records the chosen embed size', () => {
  const text = fs.readFileSync(path.join(EXAMPLE, LISTING_FILE), 'utf8');
  const heads = ['## Title', '## Project URL (slug)', '## Short description or tagline', '## Classification', '## Kind of project', '## Release status', '## Pricing',
    '## Uploads', '## Embed options', '## Cover image', '## Screenshots', '## Promotional images', '## Details - Description', '## Genre', '## Tags',
    '## Visibility & access', '## Metadata', '## AI generation disclosure', '## Theme'];
  let at = -1;
  for (const h of heads) { const i = text.indexOf(`\n${h}\n`); assert.ok(i > at, `"${h}" is missing or out of order`); at = i; }
  assert.deepEqual(parseEmbedSize(text), { width: 288, height: 192 }, '3x the fixture picture');
  assert.match(text, /Mobile friendly \| \*\*off\*\*/);
  const names = namedImages(text);
  assert.ok(names.length >= 6 && names.every((x) => expectedSize(x)), `every named image has a size: ${names}`);
  assert.deepEqual(names.filter((x) => /^screenshot-/.test(x)).length, 3);
  assert.doesNotMatch(text.replace(/<!--[\s\S]*?-->/g, ''), /<[a-z-]+>/i, 'no template placeholders are left');
});

test('the AI statement is one text: the kit paragraph then the game\'s own, the same in the page, the about screen and every README.txt', () => {
  const listingText = fs.readFileSync(path.join(EXAMPLE, LISTING_FILE), 'utf8');
  const own = parseAiStatement(listingText);
  assert.ok(own && own.length > 40);
  assert.ok(!own.includes(KIT_AI_STATEMENT), 'the listing holds only the game\'s paragraph; the kit paragraph is the kit\'s');
  const statement = `${KIT_AI_STATEMENT} ${own}`;
  assert.equal(readAiStatement(EXAMPLE, kit), statement);
  assert.ok(flat(renderPage(listingText, kit)).includes(flat(statement)), 'itch-page.md carries both paragraphs');
  const listing = listGameFolder(EXAMPLE, { kit });
  const { config, harnessVersion } = loadConfig(EXAMPLE, { harnessRoot: ROOT });
  const texts = collectTexts({ root: ROOT, gameDir: EXAMPLE, listing, config, kit });
  assert.equal(texts.ai, statement, 'the texts the about screen gets');
  const about = flat(renderAbout({ config, texts }).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
  assert.ok(about.includes(flat(statement)), 'the about screen shows it');
  for (const target of ['itch']) {
    const { readme } = buildNotices({ root: ROOT, gameDir: EXAMPLE, listing, config, harnessVersion, target, kit });
    assert.ok(flat(readme).includes(flat(statement)), `the ${target} README.txt shows it`);
  }
  const mac = buildNotices({ root: ROOT, gameDir: EXAMPLE, listing, config, harnessVersion, target: 'electron', os: 'mac', arch: 'arm64', kit }).readme;
  assert.ok(flat(mac).includes(flat(statement)), 'the electron README.txt shows it');
  // the single file carries the same texts block
  const html = fs.readFileSync(SINGLE, 'utf8');
  const block = JSON.parse(html.match(/<script type="application\/json" id="console-kit-texts">([\s\S]*?)<\/script>/)[1]);
  assert.equal(block.ai, statement, 'the built single file');
});

test('parseAiStatement: the paragraph under the heading, nothing past the next heading or rule, null for none or a placeholder', () => {
  assert.equal(parseAiStatement('### Statement of AI usage *(x)*\n\nOne.\nTwo.\n\n---\n\n## Theme\nno'), 'One. Two.');
  assert.equal(parseAiStatement('### Statement of AI usage\nA\n## Next\nB'), 'A');
  assert.equal(parseAiStatement('# nothing here'), null);
  assert.equal(parseAiStatement('### Statement of AI usage\n\nThe code for <Product Name> was written.\n'), null);
  assert.deepEqual(parseEmbedSize('| Viewport dimensions | **Width 640 px × Height 600 px** |'), { width: 640, height: 600 });
  assert.equal(parseEmbedSize('nothing'), null);
});
