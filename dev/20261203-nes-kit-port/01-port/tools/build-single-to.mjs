#!/usr/bin/env node
/**
 * build-single-to.mjs — build a kit's single file with the SDK's own buildSingleFile, writing it to a file you name,
 * so a read-only kit folder (the rewired copy) can be built without touching its dist/.
 *
 * Usage:
 *   node build-single-to.mjs --sdk <SDK project root> --kit <kit folder> --game <game folder, relative to the kit> --out <html file>
 * Loads <kit>/src/kit.mjs through the SDK's loadKit, builds <game> exactly as `build single` does (no doctor run), writes
 * the page to --out and prints its size and sha256. Exit 0, 2 on bad args, 1 on a build error.
 * Example:
 *   node build-single-to.mjs --sdk . --kit tmp/nes-kit-copy --game example --out "$TMPDIR/itch-io-console-kit/builder-r1/copy.html"
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const sdk = flag('--sdk');
const kitDir = flag('--kit');
const game = flag('--game');
const out = flag('--out');
if (!sdk || !kitDir || !game || !out) { console.error('usage: build-single-to.mjs --sdk <dir> --kit <dir> --game <dir> --out <file>'); process.exit(2); }

const root = path.resolve(kitDir);
const { loadKit } = await import(pathToFileURL(path.resolve(sdk, 'src/kit/load-kit.mjs')).href);
const { buildSingleFile } = await import(pathToFileURL(path.resolve(sdk, 'src/build/single-file.mjs')).href);
const { kit } = await loadKit({ kitFile: path.join(root, 'src/kit.mjs'), root });
const built = buildSingleFile({ root, gameDir: game, kit });
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, built.html);
console.log(`${out}: ${Buffer.byteLength(built.html)} bytes, sha256 ${createHash('sha256').update(built.html).digest('hex')}, ${built.modules.length} modules`);
