#!/usr/bin/env node
/**
 * check-links.mjs — resolve every relative markdown link of some .md files and say which do not point at a file.
 *
 * PURPOSE
 *   The SDK's docs/testing.md had a link that resolved to docs/docs/technical.md (verifier concern C5 of 02-sdk-extract).
 *   This checks every `[text](target)` whose target is not an http(s)/mailto URL or a bare `#anchor`, relative to the file that
 *   holds it (a `#fragment` is stripped, and its heading is checked for .md targets).
 *
 * USAGE
 *   node check-links.mjs <file.md> [<file.md> ...]
 *   e.g. from the project root: node dev/.../tools/check-links.mjs README.md CLAUDE.md docs/*.md
 *
 * OUTPUT
 *   One line per link: `ok <file> -> <target>` or `BROKEN <file>:<line> -> <target> (resolves to <path>)`, then
 *   `links N, broken M`. Exit 0 when none are broken, 1 otherwise, 2 on bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';

const files = process.argv.slice(2);
if (files.length === 0) { console.error('usage: check-links.mjs <file.md> [...]'); process.exit(2); }

const slug = (h) => h.toLowerCase().replace(/[`*_]/g, '').replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');
let total = 0;
let broken = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  let fence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    if (fence) return;
    for (const m of line.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      total++;
      const [rel, frag] = target.split('#');
      const abs = path.resolve(path.dirname(file), rel);
      let problem = null;
      if (!fs.existsSync(abs)) problem = 'no such file';
      else if (frag && abs.endsWith('.md')) {
        const heads = fs.readFileSync(abs, 'utf8').split('\n').filter((l) => /^#{1,6} /.test(l)).map((l) => slug(l.replace(/^#+ /, '')));
        if (!heads.includes(frag)) problem = `no heading #${frag}`;
      }
      if (problem) { broken++; console.log(`BROKEN ${file}:${i + 1} -> ${target} (${problem}; resolves to ${abs})`); } else console.log(`ok ${file} -> ${target}`);
    }
  });
}
console.log(`links ${total}, broken ${broken}`);
process.exit(broken === 0 ? 0 : 1);
