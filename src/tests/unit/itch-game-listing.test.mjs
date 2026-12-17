/**
 * itch-game-listing.test.mjs — the itch page text belongs to the game (itch-listing.md in the game folder), and the
 * kit never lends one game's words to another; plus the zip's limits through a real game folder.
 *
 *   - a retitled game in a scratch folder: `itch listing --init` fills a first draft from its config and refuses to
 *     overwrite, the doctor warns before the draft exists and while it has placeholders, and once it is filled its README,
 *     about screen and itch-page.md hold nothing from the example game; the screenshots itch-page.md names are the
 *     files `renderImages` made for that slug
 *   - 992 and 993 pass-through files: the zip builds at 1000 files and refuses at 1001, and the doctor says the same
 * Everything is built under os.tmpdir() and removed afterwards. The browser part drives real Chromium (Playwright).
 * Run: node --test src/tests/unit/itch-game-listing.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { planItchZip, writeItchZip, ItchZipError } from '../../build/itch-zip.mjs';
import { namedImages, renderPage, fillTemplate } from '../../build/itch-listing.mjs';
import { renderImages } from '../../build/itch-images.mjs';
import { sceneNames } from '../../build/itch-scenes.mjs';
import { collectTexts } from '../../build/shell-texts.mjs';
import { renderAbout } from '../../shell/screens/about-screen.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { doctorReport, findPlaceholders } from '../../build/doctor.mjs';
import { encodePng } from '../../build/png.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

// the fixture kit, copied (a few KB) so the CLI can run in it and nothing is written to the repo
const copy = await copyFixtureKit();
const kit = copy.kit;
const ROOT = copy.dir;
const { loadConfig } = configFor(kit);
const KIT_AI_STATEMENT = kit.texts.aiStatement;
after(() => copy.cleanup());
const EXAMPLE = path.join(ROOT, 'example');
const CLI = path.join(ROOT, 'bin/fixture-itch');
const base = path.join(scratchRoot(SDK_ROOT), 't3-02', `game-${process.pid}`);
let n = 0;
const scratch = () => { const d = path.join(base, String(++n)); fs.mkdirSync(d, { recursive: true }); return d; };
after(() => { if (base.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(base, { recursive: true, force: true }); });   // our own per-pid folder
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: ROOT });

// a game folder: the example's ROM, icon and a config retitled; its own about and privacy texts, nothing of the example in them
function otherGame({ title = 'Other Game', slug = 'other-game' } = {}) {
  const dir = scratch();
  for (const f of ['game.fix', 'icon.svg']) fs.copyFileSync(path.join(EXAMPLE, f), path.join(dir, f));
  const cfg = JSON.parse(fs.readFileSync(path.join(EXAMPLE, 'build-config.json'), 'utf8'));
  Object.assign(cfg, { title, slug, version: '2.3.4', shareUrl: null, copyright: 'Copyright 2026, Sam Other.', contactEmail: 'sam@example.org' });
  fs.writeFileSync(path.join(dir, 'build-config.json'), `${JSON.stringify(cfg, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, 'about.md'), `${title} is a small test game made by Sam Other.\n`);
  fs.writeFileSync(path.join(dir, 'privacy-policy.txt'), 'This game collects nothing.\n');
  return dir;
}
const readConfig = (dir) => loadConfig(dir, { harnessRoot: ROOT });
const gone = (text) => assert.doesNotMatch(text, /Fixture Demo|fixture-demo/i);

test('the doctor warns when the game has no itch-listing.md, and again while placeholders are left in the draft', async () => {
  const dir = otherGame();
  const warned = (r) => r.outcome.results.find((x) => x.id === 'itch-listing');
  const before = warned(await doctorReport({ kit, root: ROOT, cwd: ROOT, game: dir }));
  assert.equal(before.status, 'warn');
  assert.match(before.message, /no itch-listing\.md/);
  const init = cli('itch', 'listing', '--init', '--game', dir);
  assert.equal(init.status, 0, init.stderr);
  const after1 = warned(await doctorReport({ kit, root: ROOT, cwd: ROOT, game: dir }));
  assert.equal(after1.status, 'warn');
  assert.match(after1.message, /placeholders? left in itch-listing\.md/);
});

test('itch listing --init writes the template filled from the config, and never overwrites', () => {
  const dir = otherGame();
  const r = cli('itch', 'listing', '--init', '--game', dir);
  assert.equal(r.status, 0, r.stderr);
  const file = path.join(dir, 'itch-listing.md');
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /^## Title\n\nOther Game$/m);
  assert.match(text, /^other-game$/m);
  assert.match(text, /`other-game-html5\.zip`/);
  assert.match(text, /© 2012 The Press Start 2P Project Authors, SIL Open Font License 1\.1\. Copyright 2026, Sam Other\./);
  assert.match(text, /Contact: sam@example\.org/);
  assert.doesNotMatch(text, /<Product Name>|<slug>|<contact>|<copyright>|<screenshot-/);
  const [two, three] = sceneNames('other-game', { scenes: kit.itch.scenes });
  assert.ok(text.includes(`\`${two}\``) && text.includes(`\`${three}\``), 'the screenshot names are the ones itch images makes for this slug');
  assert.ok(findPlaceholders(text).length > 5, 'the fields only the game knows stay placeholders');
  assert.doesNotMatch(text, /<!--/, 'the template\'s own notes are dropped');
  gone(text);
  // a second --init is refused and leaves the file as it was
  fs.appendFileSync(file, '\nMY EDIT\n');
  const again = cli('itch', 'listing', '--init', '--game', dir);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /already exists/);
  assert.ok(fs.readFileSync(file, 'utf8').endsWith('MY EDIT\n'));
});

test('itch listing without an itch-listing.md exits 1 and says how to start one', () => {
  const dir = otherGame();
  const r = cli('itch', 'listing', '--game', dir, '--out', path.join(scratch(), 'out'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no itch-listing\.md.*--init/);
});

test('a retitled game carries nothing from the example game: README.txt, the about screen and itch-page.md', async () => {
  const dir = otherGame();
  assert.equal(cli('itch', 'listing', '--init', '--game', dir).status, 0);
  // the game fills its draft: every placeholder gets text, and the AI paragraph is the game's own
  const listingFile = path.join(dir, 'itch-listing.md');
  const own = 'Other Game was made by Sam Other, by hand, with no generative tools.';
  fs.writeFileSync(listingFile, fs.readFileSync(listingFile, 'utf8')
    .replace(/(### Statement of AI usage[^\n]*\n\n)<[^<>\n]+>/, `$1${own}`)
    .replace(/<[^<>\n]+>/g, 'filled'));
  assert.deepEqual(findPlaceholders(fs.readFileSync(listingFile, 'utf8')), []);
  assert.equal((await doctorReport({ kit, root: ROOT, cwd: ROOT, game: dir })).outcome.results.find((x) => x.id === 'itch-listing').status, 'ok');

  const listing = listGameFolder(dir, { kit });
  assert.equal(listing.itchListing, 'itch-listing.md');
  assert.deepEqual(listing.passThrough, [], 'the listing is not a pass-through file: it ships in no zip');
  const { config, harnessVersion } = readConfig(dir);
  const singleFile = path.join(scratch(), 'single.html');
  fs.writeFileSync(singleFile, buildSingleFile({ root: ROOT, gameDir: dir, kit }).html);

  // the zip's README.txt, and the zip holds no listing
  const plan = planItchZip({ root: ROOT, gameDir: dir, kit, listing, config, singleFile });
  assert.ok(!plan.entries.some((e) => /listing/i.test(e.name)));
  gone(plan.notices.readme);
  assert.ok(plan.notices.readme.replace(/\s+/g, ' ').includes(`${KIT_AI_STATEMENT} ${own}`.replace(/\s+/g, ' ')), 'kit paragraph, then the game\'s');

  // the about screen
  const texts = collectTexts({ root: ROOT, gameDir: dir, listing, config, kit });
  assert.equal(texts.ai, `${KIT_AI_STATEMENT} ${own}`);
  // (the kit's own NOTICE, listed among the licences, names the example ROM: that is the kit's text, not the game's)
  gone(renderAbout({ config, texts: { ...texts, licences: [] } }).replace(/<[^>]+>/g, ' '));
  assert.ok(renderAbout({ config, texts }).includes('Other Game was made by Sam Other'));

  // itch-page.md, beside the images itch images makes for this game
  const out = path.join(scratch(), 'out');
  fs.mkdirSync(out);
  const favicon = path.join(scratch(), 'favicon-512.png');
  fs.writeFileSync(favicon, encodePng({ width: 512, height: 512, data: new Uint8Array(512 * 512 * 4) }));
  const { images, problems } = await renderImages({ root: ROOT, config, kit, chromium, singleFile, faviconFile: favicon });
  assert.deepEqual(problems, []);
  for (const img of images) fs.writeFileSync(path.join(out, img.name), img.bytes);
  const r = cli('itch', 'listing', '--game', dir, '--out', out);
  assert.equal(r.status, 0, r.stderr);
  const page = fs.readFileSync(path.join(out, 'itch-page.md'), 'utf8');
  gone(page);
  assert.equal(page, renderPage(fs.readFileSync(listingFile, 'utf8'), kit));
  assert.ok(page.replace(/\s+/g, ' ').includes(`${KIT_AI_STATEMENT} ${own}`.replace(/\s+/g, ' ')));
  // the screenshots the page lists are the ones `itch images` produced, no more and no fewer
  assert.deepEqual(namedImages(page).sort(), images.map((i) => i.name).sort());
  assert.deepEqual(fs.readdirSync(out).filter((f) => f.endsWith('.png')).sort(), namedImages(page).sort());
});

test('with no paragraph of its own a game still shows the kit paragraph, and nothing else about authorship', () => {
  const dir = otherGame();
  const listing = listGameFolder(dir, { kit });
  const { config } = readConfig(dir);
  const texts = collectTexts({ root: ROOT, gameDir: dir, listing, config, kit });
  assert.equal(texts.ai, KIT_AI_STATEMENT);
});

// ---- the limits, through a real game folder

function manyFiles(dir, from, to) {
  fs.mkdirSync(path.join(dir, 'extras'), { recursive: true });
  for (let i = from; i < to; i++) fs.writeFileSync(path.join(dir, 'extras', `f${String(i).padStart(4, '0')}.txt`), 'x');
}

test('992 pass-through files make a 1000-file zip and pass; 993 make 1001 and are refused; the doctor counts the same', async () => {
  const dir = otherGame({ title: 'Many', slug: 'many' });
  const singleFile = path.join(scratch(), 'single.html');
  fs.writeFileSync(singleFile, buildSingleFile({ root: ROOT, gameDir: dir, kit }).html);
  const limits = async () => (await doctorReport({ kit, root: ROOT, cwd: ROOT, game: dir })).outcome.results.find((x) => x.id === 'passthrough-limits');
  const plan = () => planItchZip({ root: ROOT, gameDir: dir, kit, singleFile });
  const outDir = scratch();

  manyFiles(dir, 0, 992);
  const p993 = plan();
  assert.equal(p993.entries.length, 1000, 'index.html, README.txt, 5 licence files (the SDK NOTICE is the fifth), the privacy text and 992 files');
  const written = writeItchZip({ root: ROOT, plan: p993, outDir, moveAside: () => assert.fail('nothing to move aside') });
  assert.equal(written.names.length, 1000);
  let l = await limits();
  assert.equal(l.status, 'ok', l.message);
  assert.match(l.message, /^1000 files/);

  manyFiles(dir, 992, 993);
  const p994 = plan();
  assert.equal(p994.entries.length, 1001);
  assert.throws(() => writeItchZip({ root: ROOT, plan: p994, outDir: scratch(), moveAside: () => null }), (e) => e instanceof ItchZipError && /at most 1000 files.*has 1001/s.test(e.message));
  l = await limits();
  assert.equal(l.status, 'error');
  assert.match(l.message, /1001 files, itch allows 1000/);
});

const TEMPLATE = fs.readFileSync(path.join(SDK_ROOT, 'src/itch/listing.template.md'), 'utf8');
const shotCfg = (screenshots) => ({ slug: 'one-game', title: 'One Game', version: '1.0.0', itch: { screenshots } });
const shot = (name, caption) => ({ name, steps: [['wait', 10]], ...(caption ? { caption } : {}) });

test('a game with one configured shot gets one picture row after the start screen, naming only that file', () => {
  const text = fillTemplate(TEMPLATE, shotCfg([shot('play', 'the play')]), kit);
  assert.ok(text.includes('`screenshot-2-play.png`'));
  assert.doesNotMatch(text, /^\| 3 \|/m, 'no row 3');
  assert.doesNotMatch(text, /screenshot-3-|<screenshot-3-file>|third picture/);
  assert.match(text, /^\| 2 \| `screenshot-2-play\.png` \| the play \|$/m);
});

test('a caption for shot 4 with <...> text is kept as written, not substituted', () => {
  const text = fillTemplate(TEMPLATE, shotCfg([shot('a'), shot('b'), shot('c'), shot('d', 'the <slug> and <version> screen')]), kit);
  assert.match(text, /^\| 5 \| `screenshot-5-d\.png` \| the <slug> and <version> screen \|$/m);
  assert.match(text, /^\| 3 \| `screenshot-3-b\.png` \|/m);
});
