#!/usr/bin/env node
/**
 * port.mjs — carry a rewired kit copy back into the real kit, moving (never deleting) what the copy dropped.
 *
 * Usage:
 *   node port.mjs --kit <real kit dir> --copy <rewired copy dir> --aside <folder under the kit> [--replaced <folder under the kit>]
 *                 [--keep <name>,...] [--apply]
 *
 * Walks both trees, skipping node_modules, tmp, dev, dist, .git and .claude at every level, and the top-level names in
 * --keep (kit-only things the copy never had, such as releases or .DS_Store). Then, for each path:
 *   only in the kit   → MOVE  to <kit>/<aside>/<same relative path> (a whole folder moves as one)
 *   only in the copy  → NEW   copied into the kit (a folder is copied file by file), keeping the file mode
 *   in both, differ   → COPY  the copy's bytes over the kit's file, keeping the copy's mode; with --replaced the kit's old
 *                             bytes are first saved to <kit>/<replaced>/<same relative path>
 * Without --apply it only prints the plan. Prints one line per action and a count line; exit 0, or 2 on bad args.
 * Example:
 *   node port.mjs --kit ../itch-io-nes-kit --copy tmp/nes-kit-copy --aside tmp/safe-to-delete/port-removed --replaced tmp/safe-to-delete/port-replaced --keep releases,.DS_Store
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const kit = flag('--kit');
const copy = flag('--copy');
const aside = flag('--aside');
const replaced = flag('--replaced');
const keep = new Set((flag('--keep') ?? '').split(',').filter(Boolean));
const apply = args.includes('--apply');
if (!kit || !copy || !aside) { console.error('usage: port.mjs --kit <dir> --copy <dir> --aside <rel dir> [--keep a,b] [--apply]'); process.exit(2); }

const SKIP = new Set(['node_modules', 'tmp', 'dev', 'dist', '.git', '.claude']);
const actions = [];

function walk(rel) {
  const a = path.join(kit, rel);
  const b = path.join(copy, rel);
  const names = new Set([...(fs.existsSync(a) ? fs.readdirSync(a) : []), ...(fs.existsSync(b) ? fs.readdirSync(b) : [])]);
  for (const name of [...names].sort()) {
    if (SKIP.has(name)) continue;
    if (rel === '' && keep.has(name)) continue;
    const r = rel ? `${rel}/${name}` : name;
    const inA = fs.existsSync(path.join(kit, r));
    const inB = fs.existsSync(path.join(copy, r));
    if (inA && !inB) { actions.push(['MOVE', r]); continue; }
    if (!inA && inB) { actions.push(['NEW', r]); continue; }
    const sa = fs.statSync(path.join(kit, r));
    const sb = fs.statSync(path.join(copy, r));
    if (sa.isDirectory() && sb.isDirectory()) { walk(r); continue; }
    if (sa.isDirectory() !== sb.isDirectory()) throw new Error(`file/folder mismatch at ${r}`);
    if (!fs.readFileSync(path.join(kit, r)).equals(fs.readFileSync(path.join(copy, r))) || sa.mode !== sb.mode) actions.push(['COPY', r]);
  }
}

function copyInto(r) {
  const src = path.join(copy, r);
  const dst = path.join(kit, r);
  if (fs.statSync(src).isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) copyInto(`${r}/${name}`);
    return;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  fs.chmodSync(dst, fs.statSync(src).mode & 0o7777);
}

walk('');
for (const [what, r] of actions) {
  console.log(`${what.padEnd(4)} ${r}`);
  if (!apply) continue;
  if (what === 'MOVE') {
    const to = path.join(kit, aside, r);
    if (fs.existsSync(to)) throw new Error(`refusing to overwrite ${to}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(path.join(kit, r), to);
  } else {
    if (what === 'COPY' && replaced) {
      const to = path.join(kit, replaced, r);
      if (fs.existsSync(to)) throw new Error(`refusing to overwrite ${to}`);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(kit, r), to);
    }
    copyInto(r);
  }
}
const count = (w) => actions.filter(([x]) => x === w).length;
console.log(`${apply ? 'applied' : 'plan'}: ${count('MOVE')} move, ${count('NEW')} new, ${count('COPY')} copy`);
