// check-nothing-deleted.mjs: verifier-r1 one-off. For every file in a pre-port sha256 manifest
// (lines "<sha256>  <relpath>"), outside the excluded top folders, report whether it is still in the
// kit with the same bytes, in the kit with new bytes (then its old bytes must be in one of the
// --saved folders at the same relative path), or gone (then it must be in one of the --saved folders,
// same relative path, same sha256). Exit 1 if any file's old bytes cannot be found.
// Usage: node check-nothing-deleted.mjs --manifest <file> --kit <dir> --saved <dir>[,<dir>...] [--exclude a,b]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
if (!args.manifest || !args.kit || !args.saved) {
  console.error('usage: --manifest <file> --kit <dir> --saved <dir>[,<dir>] [--exclude a,b]');
  process.exit(2);
}
const exclude = new Set((args.exclude ?? 'node_modules,tmp,dev,dist,.git,.claude').split(','));
const saved = args.saved.split(',');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const counts = { same: 0, changedSaved: 0, goneSaved: 0, missing: 0 };
const where = {};
for (const line of fs.readFileSync(args.manifest, 'utf8').split('\n')) {
  const m = line.match(/^([0-9a-f]{64})\s+(.+)$/);
  if (!m) continue;
  const [, hash, rel] = m;
  if (exclude.has(rel.split('/')[0])) continue;
  const live = path.join(args.kit, rel);
  if (fs.existsSync(live) && sha(live) === hash) { counts.same++; continue; }
  const hit = saved.find((d) => { const p = path.join(d, rel); return fs.existsSync(p) && sha(p) === hash; });
  const kind = fs.existsSync(live) ? 'changedSaved' : 'goneSaved';
  if (hit) { counts[kind]++; where[path.basename(hit)] = (where[path.basename(hit)] ?? 0) + 1; }
  else { counts.missing++; console.log(`MISSING ${fs.existsSync(live) ? 'changed' : 'gone'} ${rel}`); }
}
console.log(JSON.stringify({ counts, savedIn: where }));
process.exit(counts.missing ? 1 : 0);
