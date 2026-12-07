#!/usr/bin/env node
// Usage: node compare-copy.mjs <originalManifest> <copyDir>
// Compares the copy's source files to the original manifest; ignores what the copy deliberately leaves out
// (dist, releases, dev, .claude, .DS_Store) and what installs/builds add (node_modules, tmp, dist).
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const [mf, copy] = process.argv.slice(2);
const left = /^(dist|releases|dev|\.claude)\//; 
const orig = new Map(readFileSync(mf, 'utf8').trim().split('\n').map(l => [l.slice(66), l.slice(0, 64)]));
const cp = new Map();
(function walk(d, rel) { for (const e of readdirSync(d, { withFileTypes: true })) {
  if (['node_modules', 'tmp', 'dist', '.git'].includes(e.name) && !rel) continue;
  const p = join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
  if (e.isDirectory()) walk(p, r); else if (e.isFile()) cp.set(r, createHash('sha256').update(readFileSync(p)).digest('hex'));
} })(copy, '');
const diff = [];
for (const [f, h] of orig) { if (left.test(f) || f.endsWith('.DS_Store')) continue; if (!cp.has(f)) diff.push('MISSING ' + f); else if (cp.get(f) !== h) diff.push('CHANGED ' + f); }
for (const f of cp) if (!orig.has(f[0])) diff.push('EXTRA ' + f[0]);
console.log(diff.length ? diff.join('\n') : 'identical'); console.log(`compared ${[...orig.keys()].filter(f => !left.test(f) && !f.endsWith('.DS_Store')).length} original files`);
process.exit(0);
