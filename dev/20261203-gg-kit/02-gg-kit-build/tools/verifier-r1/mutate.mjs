// usage: node mutate.mjs <cleanKitCopy> <mutantDir> <name>
// Copies the clean scratch copy of the kit to <mutantDir>/<name>/itch-io-game-gear-kit (node_modules symlinked),
// applies the named text mutation, and prints the copy's path. Never touches the real kit.
import fs from 'node:fs';
import path from 'node:path';
const [clean, base, name] = process.argv.slice(2);
const M = {
  M3: ['src/tests/unit/cli.test.mjs', "path.join(scratchDir(ROOT, 'gg-cli'),", "path.join(os.tmpdir(), 'gg-cli',"],
  M4: ['src/tests/unit/game-folder.test.mjs', 'd.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)', 'd.startsWith(path.resolve(os.tmpdir()) + path.sep)'],
  M5vendor: ['scripts/vendor-mastersystem.mjs', "const scratch = scratchDir(ROOT, 'gg-vendor', runId);", "const scratch = require('node:os').tmpdir() + '/gg-vendor/' + runId;"],
  M6concat: ['scripts/vendor-mastersystem.mjs', "const scratch = scratchDir(ROOT, 'gg-vendor', runId);", "const scratch = os.tmpdir().concat('/gg-vendor/', runId);"],
  M7alias: ['scripts/vendor-mastersystem.mjs', "const scratch = scratchDir(ROOT, 'gg-vendor', runId);", "const T = os.tmpdir; const scratch = path.join(T(), 'gg-vendor', runId);"],
  M8destructure: ['scripts/vendor-mastersystem.mjs', "const scratch = scratchDir(ROOT, 'gg-vendor', runId);", "const { tmpdir: td } = os; const scratch = path.join(td(), 'gg-vendor', runId);"],
  M9realjoin: ['scripts/vendor-mastersystem.mjs', "const scratch = scratchDir(ROOT, 'gg-vendor', runId);", "const scratch = path.join(fs.realpathSync(os.tmpdir()), 'gg-vendor', runId);"],
  prefix: ['src/shell/entry.mjs', "storagePrefix: 'gg-itch'", "storagePrefix: 'gb-itch'"],
  checksumRefuse: ['src/build/rom.mjs', "if (!checksumOk) warnings.push(", "if (!checksumOk) throw new RomError("],
  smsAccept: ['src/build/rom.mjs', "if (region && !region.gameGear) throw", "if (false) throw"],
  copierAccept: ['src/build/rom.mjs', "if (fileSize % BANK === COPIER_HEADER) throw", "if (false) throw"],
  titleFrame100: ['src/kit.mjs', 'titleFrame: 80', 'titleFrame: 100'],
  stereoSwap: ['src/emulator/mastersystem-adapter.mjs', 'left[i] = s[2 * i]; right[i] = s[2 * i + 1];', 'left[i] = s[2 * i + 1]; right[i] = s[2 * i];'],
  windowOff: ['src/emulator/mastersystem-adapter.mjs', 'const s = (top + y) * SCREEN_WIDTH + GG_LEFT;', 'const s = (top + y) * SCREEN_WIDTH + GG_LEFT + 1;'],
};
const [file, from, to] = M[name];
const dir = path.join(base, name, 'itch-io-game-gear-kit');
fs.mkdirSync(path.dirname(dir), { recursive: true });
fs.cpSync(clean, dir, { recursive: true, verbatimSymlinks: true, filter: (s) => !s.endsWith('/node_modules') });
fs.symlinkSync(fs.realpathSync(path.join(clean, 'node_modules')), path.join(dir, 'node_modules'));
const f = path.join(dir, file);
let t = fs.readFileSync(f, 'utf8');
if (!t.includes(from)) throw new Error(`${name}: anchor not found in ${file}`);
t = t.replace(from, to);
if (name.startsWith('M6') || name.startsWith('M7') || name.startsWith('M8') || name.startsWith('M9')) t = t.replace("import path from 'node:path';", "import path from 'node:path';\nimport os from 'node:os';");
fs.writeFileSync(f, t);
console.log(dir);
