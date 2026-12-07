/**
 * build-mastersystem-bundle.mjs: compiles the DOM-free core of mohrt/mastersystem (TypeScript) into one ES module, the
 * shape a kit would vendor and the SDK's inliner could fold. Only the console is bundled (src/sms.ts and what it imports,
 * plus the cartridge detection and the pad's button bits); the page code (main.ts, ui/, render/, audio/) is left out.
 *
 * Inputs:  --src <dir>      the repo's src/ folder (from a source tarball)
 *          --esbuild <file> the esbuild binary (installed into scratch with npm)
 *          --out <file>     the bundle to write (an .mjs); the generated entry is written beside it as <out>.entry.ts
 * Output:  the bundle, then one JSON line on stdout: { out, bytes, gzipBytes, sha256 }
 *
 * Example: node build-mastersystem-bundle.mjs --src $S/src/mohrt_mastersystem/mastersystem-f283b3c/src \
 *            --esbuild $S/tooling/node_modules/.bin/esbuild --out $S/build/mastersystem.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const args = parseArgs(process.argv.slice(2), ['src', 'esbuild', 'out']);
const src = resolve(args.src);
const out = resolve(args.out);
mkdirSync(dirname(out), { recursive: true });

const entry = `${out}.entry.ts`;
writeFileSync(entry, [
  `export { MasterSystem, CPU_HZ, CYCLES_PER_LINE } from ${JSON.stringify(join(src, 'sms.ts'))};`,
  `export { Cartridge } from ${JSON.stringify(join(src, 'cart/cartridge.ts'))};`,
  `export { detectRom } from ${JSON.stringify(join(src, 'cart/detect.ts'))};`,
  `export { Button } from ${JSON.stringify(join(src, 'io/controllers.ts'))};`,
  `export { GG_WIDTH, GG_HEIGHT, GG_LEFT, GG_TOP, SCREEN_WIDTH, LINES_PER_FRAME } from ${JSON.stringify(join(src, 'vdp/vdp.ts'))};`,
  '',
].join('\n'));

execFileSync(args.esbuild, [entry, '--bundle', '--format=esm', '--platform=neutral', '--target=es2022', `--outfile=${out}`, '--log-level=warning'], { stdio: 'inherit' });

const bytes = readFileSync(out);
console.log(JSON.stringify({ out, bytes: bytes.length, gzipBytes: gzipSync(bytes).length, sha256: createHash('sha256').update(bytes).digest('hex') }));

function parseArgs(argv, required) {
  const found = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--')) throw new Error(`unexpected argument ${argv[i]}`);
    found[argv[i].slice(2)] = argv[i + 1];
  }
  for (const name of required) if (!found[name]) throw new Error(`missing --${name} (usage: see the header of ${import.meta.filename})`);
  return found;
}
