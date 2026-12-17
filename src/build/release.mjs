/**
 * release.mjs — `<command> release snapshot`: copy a finished build into releases/<version>/ and list it.
 *
 * planSnapshot({ root, config, kit, hasListing }) → { version, dir, files: [{ rel, source, bytes }] }
 *   dir is <root>/releases/<config.version>/ (names.releaseDir); files are only this game's recognised build outputs under dist/ (the single file,
 *   the itch zip and page kit, the desktop zips, by name: slug, version; never dist/electron/build/), at the same relative path. `include` names
 *   extra dist-relative files a game wants shipped. The same kinds of file left by another game or version are `otherGames`; any unknown
 *   file is `ignored`. Neither is copied (a stranger's file never lands in a release).
 * writeSnapshot({ root, plan, now, game }) → { dir, manifest, entries }
 *   Refuses (ReleaseError, naming the folder) when releases/<version>/ exists: a release is never overwritten. Copies into
 *   releases/<version>.partial first (a leftover one is moved aside through move-aside.mjs), writes MANIFEST.txt there
 *   (sha256, size and path of every file), then renames the folder into place. Deletes nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { namesFor } from './names.mjs';
import { listOutputs } from './build-all.mjs';
import { moveAside } from './move-aside.mjs';
import { ownOutputs } from './output-set.mjs';
import { resolvePaths } from './kit-config.mjs';

export { planSnapshot, writeSnapshot, ReleaseError, MANIFEST };

const MANIFEST = 'MANIFEST.txt';
class ReleaseError extends Error {}

// dist/ keeps the outputs of every game built in this folder, and may hold files the build never made. A release is one game's and only
// recognised build outputs go in (output-set.mjs): this game's single file, itch zip and desktop zips by name, and the page kit (the
// images `itch images` writes for this slug, itch-page.md when the game has an itch-listing.md). A recognised kind of file that is not this
// game's (another slug or version) is listed in otherGames; any other file (a trailer, a prototype ROM) is listed in `ignored`. Neither is
// copied. A file a game wants in its release that the build does not make is named in `include` (dist-relative paths): it is copied, and
// only when it exists.
function planSnapshot({ root, config, kit, hasListing = true, include = [] }) {
  const { outputNames } = namesFor(kit);
  const names = outputNames(config, { projectRoot: root });
  const dir = path.resolve(root, names.releaseDir);
  const { dist } = resolvePaths({ projectRoot: root, raw: config });   // paths.dist: where the builds are, wherever the project put it
  const { isOutput, isOwn } = ownOutputs({ root, config, kit, dist, hasListing });
  const wanted = new Set(include.map((f) => f.split(path.sep).join('/').replace(/^\.\//, '')));
  const all = listOutputs(dist).filter((o) => !o.file.startsWith('electron/build/'));
  const picked = (o) => isOwn(o.file) || wanted.has(o.file);
  const files = all.filter(picked).map((o) => ({ rel: o.file, source: path.join(dist, o.file), bytes: o.bytes }));
  const otherGames = all.filter((o) => !picked(o) && isOutput(o.file)).map((o) => o.file);
  const ignored = all.filter((o) => !picked(o) && !isOutput(o.file)).map((o) => o.file);
  return { version: config.version, dir, files, otherGames, ignored };
}

const sha256Of = (file) => {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1024 * 1024);
  try { for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
};

function writeSnapshot({ root, plan, now = () => new Date(), game = null }) {
  if (fs.existsSync(plan.dir)) throw new ReleaseError(`${path.relative(root, plan.dir) || plan.dir} already exists: a release is never overwritten (bump the version in build-config.json, or move that folder aside)`);
  if (plan.files.length === 0) throw new ReleaseError('the dist folder holds nothing to release; build first (npm run build)');
  const partial = `${plan.dir.replace(/[\\/]$/, '')}.partial`;
  if (fs.existsSync(partial)) moveAside(partial, 'releases', { root });
  fs.mkdirSync(partial, { recursive: true });
  const entries = [];
  for (const f of plan.files) {
    const dest = path.join(partial, f.rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(f.source, dest);
    const bytes = fs.statSync(dest).size;
    const sha = sha256Of(dest);
    if (bytes !== f.bytes) throw new ReleaseError(`${f.rel} changed while it was copied (${f.bytes} then ${bytes} bytes); run again`);
    entries.push({ rel: f.rel, bytes, sha256: sha });
  }
  const manifest = [
    `release ${plan.version}${game ? ` of ${game}` : ''}, snapshot of the dist folder at ${now().toISOString()}`,
    'sha256  bytes  file',
    ...entries.map((e) => `${e.sha256}  ${e.bytes}  ${e.rel}`),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(partial, MANIFEST), manifest);
  fs.renameSync(partial, plan.dir);
  return { dir: plan.dir, manifest, entries };
}
