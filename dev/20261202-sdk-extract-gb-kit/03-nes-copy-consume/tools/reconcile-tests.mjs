#!/usr/bin/env node
/**
 * reconcile-tests.mjs — account for every test of the phase 01 baseline: kept in the kit, covered by the SDK suite, or dropped.
 *
 * PURPOSE
 *   The 03-nes-copy-consume Definition of Done says every one of the baseline's 505 unit tests (and 37 browser tests) is listed
 *   as: still in the kit and passing, now covered by an SDK test (named), or dropped with a reason. This tool does the matching
 *   from three lists made by list-tests.mjs (or `playwright test --reporter=json`, see --browser) and prints a markdown table.
 *   Matching order for a baseline test (file F, name N):
 *     1. an entry in the overrides file whose `file` is F and whose `match` is a prefix of N        -> that entry (hand-written)
 *     2. a kit test with the same file and the same name                                            -> kept
 *     3. an SDK test in the same-named file (or the override's `sdkFiles`) whose name is the same, or the most similar one
 *        by word overlap of at least 0.55                                                           -> covered by SDK (names it, with the score)
 *     4. otherwise                                                                                  -> UNACCOUNTED (exit 1)
 *   Nothing is dropped silently: a `dropped` entry exists only through an override and carries its reason.
 *
 * USAGE
 *   node reconcile-tests.mjs --baseline b.jsonl --kit k.jsonl --sdk s.jsonl --overrides o.json [--md out.md]
 *   overrides.json: [{ "file": "cli.test.mjs", "match": "every unbuilt", "disposition": "dropped" | "sdk" | "kit", "reason": "...", "sdk": "file :: name" (for sdk), "kit": "file :: name" (for kit, renamed) }]
 *
 * OUTPUT
 *   markdown: totals (kept / covered by SDK / dropped / unaccounted), then one section per baseline file with one row per test.
 *   Exit 0 when nothing is unaccounted and every kept test passes in the kit run and every SDK test cited passes; 1 otherwise.
 */
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
for (const n of ['--baseline', '--kit', '--sdk', '--overrides']) if (!opt(n)) { console.error(`usage: reconcile-tests.mjs --baseline b.jsonl --kit k.jsonl --sdk s.jsonl --overrides o.json [--md out.md] (missing ${n})`); process.exit(2); }
const load = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const baseline = load(opt('--baseline'));
const kit = load(opt('--kit'));
const sdk = load(opt('--sdk'));
const overrides = JSON.parse(fs.readFileSync(opt('--overrides'), 'utf8'));

const words = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 1));
const score = (a, b) => { const x = words(a); const y = words(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.max(x.size, y.size, 1); };
const key = (t) => `${t.file} :: ${t.name}`;
const kitByKey = new Map(kit.map((t) => [key(t), t]));
const sdkByKey = new Map(sdk.map((t) => [key(t), t]));

const rows = [];
for (const b of baseline) {
  const ov = overrides.find((o) => o.file === b.file && b.name.startsWith(o.match));
  let row = { b, kind: null, ref: null, note: '' };
  if (ov) {
    if (ov.disposition === 'dropped') row = { b, kind: 'dropped', ref: null, note: ov.reason };
    else if (ov.disposition === 'kit') row = { b, kind: 'kept', ref: ov.kit, note: ov.reason ?? 'renamed' };
    else if (ov.disposition === 'sdk') row = { b, kind: 'sdk', ref: ov.sdk, note: ov.reason ?? '' };
  } else if (kitByKey.has(key(b))) row = { b, kind: 'kept', ref: key(b), note: '' };
  else {
    const stems = [b.file];
    const pool = sdk.filter((t) => stems.includes(t.file));
    let best = null;
    for (const t of pool) { const s = t.name === b.name ? 1 : score(b.name, t.name); if (!best || s > best.s) best = { t, s }; }
    if (best && best.s >= 0.55) row = { b, kind: 'sdk', ref: key(best.t), note: best.s === 1 ? 'same name' : `similarity ${best.s.toFixed(2)}` };
    else row = { b, kind: 'unaccounted', ref: null, note: 'no match' };
  }
  // verify the claim against the runs
  if (row.kind === 'kept') {
    const t = kitByKey.get(row.ref);
    if (!t) { row.kind = 'unaccounted'; row.note = `kit test ${row.ref} not found`; } else if (t.status !== 'pass') { row.kind = 'unaccounted'; row.note = `kit test ${row.ref} is ${t.status}`; }
  }
  if (row.kind === 'sdk') {
    const t = sdkByKey.get(row.ref);
    if (!t) { row.kind = 'unaccounted'; row.note = `SDK test ${row.ref} not found`; } else if (t.status !== 'pass') { row.kind = 'unaccounted'; row.note = `SDK test ${row.ref} is ${t.status}`; }
  }
  rows.push(row);
}

const count = (k) => rows.filter((r) => r.kind === k).length;
const out = [];
out.push(`Totals over ${rows.length} baseline tests: kept in the kit ${count('kept')}, covered by the SDK ${count('sdk')}, dropped ${count('dropped')}, unaccounted ${count('unaccounted')}.`);
out.push('');
out.push(`Kit run now: ${kit.length} tests (${kit.filter((t) => t.status === 'pass').length} pass, ${kit.filter((t) => t.status === 'fail').length} fail, ${kit.filter((t) => t.status === 'skip').length} skip). SDK run: ${sdk.length} tests (${sdk.filter((t) => t.status === 'pass').length} pass).`);
const baselineKeys = new Set(baseline.map(key));
const kitNew = kit.filter((t) => !baselineKeys.has(key(t)) && !rows.some((r) => r.kind === 'kept' && r.ref === key(t)));
out.push(`Kit tests that are not a baseline test (added in this phase): ${kitNew.length}.`);
out.push('');
const byFile = new Map();
for (const r of rows) { if (!byFile.has(r.b.file)) byFile.set(r.b.file, []); byFile.get(r.b.file).push(r); }
for (const [file, list] of byFile) {
  const c = (k) => list.filter((r) => r.kind === k).length;
  out.push(`### ${file} (${list.length}: kept ${c('kept')}, SDK ${c('sdk')}, dropped ${c('dropped')}${c('unaccounted') ? `, UNACCOUNTED ${c('unaccounted')}` : ''})`);
  out.push('');
  out.push('| Baseline test | Disposition | Where / why |');
  out.push('| --- | --- | --- |');
  for (const r of list) {
    const name = r.b.name.replace(/\|/g, '\\|');
    const where = r.kind === 'kept' ? `kit: ${r.ref.replace(/\|/g, '\\|')}${r.note ? ` (${r.note})` : ''}`
      : r.kind === 'sdk' ? `SDK: ${r.ref.replace(/\|/g, '\\|')}${r.note ? ` (${r.note})` : ''}`
        : r.kind === 'dropped' ? r.note : r.note;
    out.push(`| ${name} | ${r.kind === 'sdk' ? 'covered by SDK' : r.kind} | ${where} |`);
  }
  out.push('');
}
if (opt('--md')) fs.writeFileSync(opt('--md'), out.join('\n') + '\n');
console.log(out.slice(0, 4).join('\n'));
process.exit(count('unaccounted') === 0 ? 0 : 1);
