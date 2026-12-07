#!/usr/bin/env node
// Usage: node manifest.mjs <rootDir> [outFile]   Read-only walk; sha256 + path per file.
// Skips .git, node_modules, tmp. Prints to stdout if no outFile.
import { readdirSync, readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const [root, out] = process.argv.slice(2);
if (!root) { console.error('usage: manifest.mjs <root> [out]'); process.exit(2); }
const SKIP = new Set(['.git', 'node_modules', 'tmp']);
const lines = [];
(function walk(d, rel) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(p, r);
    else if (e.isFile()) lines.push(createHash('sha256').update(readFileSync(p)).digest('hex') + '  ' + r);
    else if (lstatSync(p).isSymbolicLink()) lines.push('SYMLINK  ' + r);
  }
})(root, '');
lines.sort((a, b) => (a.slice(66) < b.slice(66) ? -1 : 1));
const text = lines.join('\n') + '\n';
if (out) writeFileSync(out, text); else process.stdout.write(text);
