#!/usr/bin/env node
/**
 * output-diff.mjs — compare two single-file builds segment by segment and classify every difference.
 *
 * PURPOSE
 *   03-nes-copy-consume must show the rewired NES kit builds "the same game" as the phase 01 baseline build. A line diff is
 *   useless here (the SDK folds its modules in another order), so both files are split into named segments and each segment
 *   is compared after the neutral rename is applied to the baseline side:
 *     head      the GENERATED banner
 *     licences  the HTML licence comment, one section per `==== ... ====` line
 *     css       one segment per `/* ── <file> *\/` marker
 *     markup    the <body> markup before the data blocks
 *     config    #<prefix>-config JSON, texts the #<prefix>-texts JSON (compared as parsed objects, key by key)
 *     rom       the base64 ROM block (compared after removing whitespace; must be byte-identical)
 *     module    one segment per `// ── module N: <path>` (wrapper names `__xM<n>` are rewritten to the module's path first)
 *   The neutral rename (applied to the baseline): nes-itch -> console-kit, nesItch -> consoleKit, NesItch -> ConsoleKit,
 *   NES_ITCH -> CONSOLE_KIT, and `src/shell/` paths -> `@codercowboy/console-kit/src/shell/`. In the kit's own segments
 *   (the vendored jsnes tree, emulator/, console.mjs, theme-nes.css) only the fold's generated wrapper names are renamed:
 *   those files keep their own words.
 *   Each differing segment gets a class: neutral rename (rename only, or comments only), font moved, SDK notice and licence
 *   entry, banner or version text, or other (with the reason printed from EXPLAIN below; UNEXPLAINED if there is none).
 *
 * USAGE
 *   node output-diff.mjs <baseline.html> <new.html> [--json out.json] [--show <segment-key>]
 *
 * OUTPUT
 *   A table on stdout: per segment `identical | neutral-rename | changed | only-baseline | only-new` plus +/- line counts for
 *   `changed`; a final tally; and the ROM / jsnes-module identity verdicts. `--json` writes the full result; `--show` prints the
 *   unified-style diff of one segment. Exit 0 always (the verdict is for a human); exit 2 on bad usage.
 */

import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (files.length !== 2) { console.error('usage: output-diff.mjs <baseline.html> <new.html> [--json out.json] [--show key]'); process.exit(2); }

const RENAMES = [[/nes-itch/g, 'console-kit'], [/nesItch/g, 'consoleKit'], [/NesItch/g, 'ConsoleKit'], [/NES_ITCH/g, 'CONSOLE_KIT']];
const rename = (s) => RENAMES.reduce((t, [re, to]) => t.replace(re, to), s);
const WRAPPERS = [[/__nesItch/g, '__consoleKit']];
const renameWrappers = (s) => WRAPPERS.reduce((t, [re, to]) => t.replace(re, to), s);
// the kit's own segments keep their own words; only the fold's wrapper names change
const kitOwned = (key) => /^(module:src\/vendor\/|module:src\/emulator\/(nes|jsnes-adapter)\.mjs|module:src\/console\.mjs|css:src\/shell\/styles\/theme-nes\.css|licences:)/.test(key);
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();
const SDK = '@codercowboy/console-kit/';
const modulePath = (p) => (p.startsWith(SDK) ? p.slice(SDK.length) : p);

function split(text) {
  const lines = text.split('\n');
  const seg = new Map();
  const put = (k, v) => seg.set(k, (seg.get(k) ?? '') + v);
  seg.set('head', lines.slice(0, 2).join('\n'));
  // licence comment
  const lcStart = lines.indexOf('<!--');
  const lcEnd = lines.indexOf('-->', lcStart);
  let cur = 'licences:intro';
  for (const l of lines.slice(lcStart + 1, lcEnd)) {
    const m = /^==== (.*) ====$/.exec(l);
    if (m) cur = `licences:${m[1]}`;
    put(cur, `${l}\n`);
  }
  // css
  const cs = lines.indexOf('<style>');
  const ce = lines.indexOf('</style>');
  cur = 'css:(top)';
  for (const l of lines.slice(cs + 1, ce)) {
    const m = /^\/\* ── (.*) \*\/$/.exec(l);
    if (m) { cur = `css:${modulePath(m[1])}`; continue; }
    put(cur, `${l}\n`);
  }
  // markup and data blocks
  const bodyStart = lines.indexOf('<body>');
  const romStart = lines.findIndex((l) => /^<script type="text\/plain" id="[a-z-]+-rom"/.test(l));
  const romEnd = lines.indexOf('</script>', romStart);
  put('markup', lines.slice(bodyStart + 1, lines.findIndex((l, i) => i > bodyStart && l.startsWith('<script'))).join('\n'));
  for (const l of lines.slice(bodyStart, romStart)) {
    const m = /^<script type="application\/json" id="[a-z-]+?-(config|texts)">(.*)<\/script>$/.exec(l);
    if (m) seg.set(m[1], m[2]);
  }
  seg.set('rom', lines.slice(romStart + 1, romEnd).join('').replace(/\s+/g, ''));
  // modules
  const ms = lines.indexOf('<script type="module">');
  const body = lines.slice(ms + 1, lines.lastIndexOf('</script>'));
  const names = new Map(); // wrapper number -> path
  body.forEach((l) => { const m = /^\/\/ ── module (\d+): (.*)$/.exec(l); if (m) names.set(m[1], modulePath(m[2])); });
  cur = 'module:(prelude)';
  for (const l of body) {
    const m = /^\/\/ ── module (\d+): (.*)$/.exec(l);
    if (m) { cur = `module:${modulePath(m[2])}`; continue; }
    put(cur, `${l.replace(/__(?:nesItch|consoleKit)M(\d+)/g, (_, n) => `@M[${names.get(n) ?? n}]`)}\n`);
  }
  return seg;
}

const baseText = fs.readFileSync(files[0], 'utf8');
const newText = fs.readFileSync(files[1], 'utf8');
const A = split(baseText);
const B = split(newText);

// normalise the baseline's key and text with the neutral rename, then compare
const normKey = (k) => rename(k).replace(/^(css|module):src\/shell\//, '$1:src/shell/');
const normA = new Map([...A].map(([k, v]) => [normKey(k), k === 'rom' ? v : kitOwned(normKey(k)) ? renameWrappers(v) : rename(v)]));

function lineDiff(a, b) {
  const x = a.split('\n'); const y = b.split('\n');
  const bs = new Set(y); const as = new Set(x);
  return { minus: x.filter((l) => !bs.has(l)), plus: y.filter((l) => !as.has(l)) };
}

const rows = [];
for (const k of new Set([...normA.keys(), ...B.keys()])) {
  const a = normA.get(k); const b = B.get(k);
  const rawA = [...A].find(([ka]) => normKey(ka) === k)?.[1];
  let status;
  let diff = null;
  if (a === undefined) status = 'only-new';
  else if (b === undefined) status = 'only-baseline';
  else if (k === 'config' || k === 'texts') {
    const ja = JSON.parse(rename(rawA)); const jb = JSON.parse(b);
    // texts: the SDK's licence entry is new, and the font entry's `file` says OFL.txt now (the font file moved to the SDK); both are
    // taken out here, and the row stays `changed` (classified as the SDK notice and licence entry) so the difference is still counted
    let textsChanged = false;
    if (k === 'texts') {
      textsChanged = jb.licences.some((x) => x.id === 'sdk');
      jb.licences = jb.licences.filter((x) => x.id !== 'sdk');
      for (const l of ja.licences) if (l.id === 'font' && l.file === 'src/assets/fonts/OFL.txt') { l.file = 'OFL.txt'; textsChanged = true; }
    }
    const keys = new Set([...Object.keys(ja), ...Object.keys(jb)]);
    const d = [...keys].filter((q) => JSON.stringify(ja[q]) !== JSON.stringify(jb[q]));
    status = d.length === 0 ? (textsChanged ? 'changed' : rawA === b ? 'identical' : 'neutral-rename') : 'changed';
    diff = { keys: d, note: textsChanged ? 'the sdk licence entry is new; the font entry names OFL.txt (it was src/assets/fonts/OFL.txt)' : undefined };
  } else if (rawA === b) status = 'identical';
  else if (a === b) status = 'neutral-rename';
  else { status = 'changed'; diff = lineDiff(a, b); }
  rows.push({ key: k, status, diff, comments: status === 'changed' && typeof a === 'string' && typeof b === 'string' && a !== b && stripComments(a) === stripComments(b) });
}
rows.sort((p, q) => p.key.localeCompare(q.key));

// why each remaining difference exists (keys or key prefixes), written after reading the diff of each
const EXPLAIN = [
  ['config', 'the page config gains harness.name and harness.repoUrl (from kit.kitName and kit.repoUrl): the about screen used to hard-code the NES kit repo link, the SDK takes it from the kit (docs/kit-contract.md, repoUrl). The values are the old constants'],
  ['markup', '<main data-theme> and <canvas width/height> are no longer baked into the template: the SDK template is console-agnostic and boot() sets them from config.shell.theme (default "nes") and the adapter (256 x 240) before the first frame'],
  ['module:src/console.mjs', 'new kit module: the screen, aspects and pad that boot() used to read from hard-coded NES modules, now one source shared by the manifest and the entry'],
  ['module:src/emulator/adapter.mjs', 'new in the fold: boot() validates the injected adapter with the SDK interface module (validateAdapter), which the old app.mjs did not do'],
  ['module:src/shell/app.mjs', 'replaced by the SDK boot.mjs (which takes createAdapter, aspects, pad, defaultTheme and storagePrefix as arguments) plus the kit entry.mjs'],
  ['module:src/shell/boot.mjs', 'the SDK entry that replaces app.mjs: same wiring, adapter and facts injected (deviation D4)'],
  ['module:src/shell/entry.mjs', 'the kit entry: boot() called with the jsnes adapter, the NES display/pad and storagePrefix "nes-itch"'],
  ['module:src/shell/assets.mjs', 'new SDK module: the page reader for non-module assets (wasm kits); unused by the NES, folded because boot.mjs imports it'],
  ['module:src/shell/runtime/display.mjs', 'aspects table injected instead of the hard-coded "8:7"/"4:3" pair (deviation D1); the NES table gives the same numbers; integerScale and ASPECTS exports dropped (no importer)'],
  ['module:src/shell/screens/controller-diagram.mjs', 'pad geometry is data supplied by the kit (deviation D2): the generic drawer plus the kit PAD produce the same SVG bytes (golden test in the SDK suite, frame/markup check in findings/frame-parity)'],
  ['module:src/shell/screens/controls-overlay.mjs', 'passes the kit pad object through to the diagram (deviation D2)'],
  ['module:src/shell/screens/start-screen.mjs', 'passes the kit pad object through to the diagram (D2); the fallback title is now "Game" instead of "NES" (reached only when the config has no title, which the schema forbids)'],
  ['module:src/shell/screens/about-screen.mjs', 'the "Built with" link reads config.harness.repoUrl and name instead of a hard-coded NES repo constant; REPO_URL export dropped (no importer)'],
];
const explain = (key) => EXPLAIN.find(([p]) => key === p)?.[1] ?? null;
function classify(r) {
  if ((r.key === 'head' || r.key === 'module:(prelude)') && r.status !== 'identical') return 'banner or version text';
  if (r.status === 'identical') return 'identical';
  if (r.status === 'neutral-rename') return 'neutral rename';
  if (r.key === 'css:src/shell/styles/theme-nes.css' || r.key === 'css:src/shell/styles/font.css') return 'font moved';
  if (r.key.startsWith('licences:@codercowboy/console-kit') || r.key === 'texts') return 'SDK notice and licence entry';
  if (r.key === 'head' || r.key === 'module:(prelude)') return 'banner or version text';
  if (r.comments) return 'neutral rename';
  return 'other';
}
for (const r of rows) { r.class = classify(r); r.why = r.class === 'other' ? (explain(r.key) ?? 'UNEXPLAINED') : null; }

const show = flag('--show');
if (show) {
  const r = rows.find((x) => x.key === show);
  if (!r) { console.error(`no segment ${show}`); process.exit(2); }
  console.log(`== ${show}: ${r.status}`);
  if (r.diff?.minus) { for (const l of r.diff.minus) console.log(`- ${l}`); for (const l of r.diff.plus) console.log(`+ ${l}`); }
  else if (r.diff) console.log(JSON.stringify(r.diff));
  process.exit(0);
}

for (const r of rows) {
  const extra = r.diff?.minus ? `  -${r.diff.minus.length} +${r.diff.plus.length}` : r.diff?.keys ? `  keys: ${r.diff.keys.join(', ')}` : '';
  console.log(`${r.class.padEnd(30)} ${r.status.padEnd(14)} ${r.key}${extra}${r.comments ? '  (comments only)' : ''}`);
  if (r.why) console.log(`${' '.repeat(31)}-> ${r.why}`);
}
const tally = {};
for (const r of rows) tally[r.status] = (tally[r.status] ?? 0) + 1;
console.log(`\ntally by status ${JSON.stringify(tally)}`);
const byClass = {};
for (const r of rows) byClass[r.class] = (byClass[r.class] ?? 0) + 1;
console.log(`tally by class ${JSON.stringify(byClass)}`);
console.log(`other: ${byClass.other ?? 0} segments, ${rows.filter((r) => r.why === 'UNEXPLAINED').length} unexplained`);
console.log(`rom: ${A.get('rom') === B.get('rom') ? `byte-identical (${A.get('rom').length} base64 chars)` : 'DIFFERENT'}`);
const jsnes = rows.filter((r) => r.key.startsWith('module:src/vendor/jsnes/'));
console.log(`jsnes modules: ${jsnes.length} segments, ${jsnes.filter((r) => r.status === 'identical' || r.status === 'neutral-rename').length} identical`);
if (flag('--json')) fs.writeFileSync(flag('--json'), JSON.stringify(rows, null, 2));
