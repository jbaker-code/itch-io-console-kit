/**
 * release.mjs — `<command> release snapshot`: copy a finished build into releases/<version>/ and list it.
 *
 * planSnapshot({ root, config, kit, hasListing }) → { version, dir, files: [{ rel, source, bytes }] }
 *   dir is <root>/releases/<config.version>/ (names.releaseDir); files are everything under <root>/dist/ (the single file,
 *   the itch zip and page kit, the desktop zips) except dist/electron/build/ (the icon sizes), at the same relative path.
 *   Only this game's single file, itch zip and desktop zips (by name: slug, version) go in; the same kinds of file left in dist/ by
 *   another game or another version are listed in `otherGames` and not copied.
 * writeSnapshot({ root, plan, now, game }) → { dir, manifest, entries }
 *   Refuses (ReleaseError, naming the folder) when releases/<version>/ exists: a release is never overwritten. Copies into
 *   releases/<version>.partial first (a leftover one is moved aside through move-aside.mjs), writes MANIFEST.txt there
 *   (sha256, size and path of every file), then renames the folder into place. Deletes nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { namesFor, DESKTOP_TARGETS } from './names.mjs';
import { listOutputs } from './build-all.mjs';
import { moveAside } from './move-aside.mjs';
import { sceneNames } from './itch-scenes.mjs';

export { planSnapshot, writeSnapshot, ReleaseError, MANIFEST };

const MANIFEST = 'MANIFEST.txt';
class ReleaseError extends Error {}

// dist/ keeps the outputs of every game built in this folder. A release is one game's: the single file, the itch zip and the desktop
// zips that are not this game's names (another slug, another version) are left out. The page kit has no slug in its names, so the
// files it is made of are known by name (the images `itch images` writes for this slug, and itch-page.md when the game has an
// itch-listing.md); any other file in dist/itch-io/ is another game's.
function planSnapshot({ root, config, kit, hasListing = true }) {
  const { outputNames } = namesFor(kit);
  const names = outputNames(config);
  const dir = path.join(root, names.releaseDir);
  const dist = path.join(root, 'dist');
  const own = new Set([names.singleFile, names.itchZip, ...DESKTOP_TARGETS.map((t) => outputNames(config, t).desktopZip)].map((f) => f.replace(/^dist\//, '')));
  // the page kit's names for this game: itch images writes exactly these, itch listing writes itch-page.md from the game's own itch-listing.md
  const pageKit = new Set(['cover.png', 'screenshot-1-start.png', ...sceneNames(config.slug, { scenes: kit.itch.scenes }), 'promo-social-1200x630.png', 'favicon-512.png', ...(hasListing ? ['itch-page.md'] : [])]);
  const isOutput = (rel) => /^single-file\/.+\.html$/.test(rel) || /^(itch-io|electron)\/[^/]+\.zip$/.test(rel) || (/^itch-io\/[^/]+$/.test(rel) && !pageKit.has(rel.slice('itch-io/'.length)));
  const all = listOutputs(dist).filter((o) => !o.file.startsWith('electron/build/'));
  const files = all.filter((o) => !isOutput(o.file) || own.has(o.file)).map((o) => ({ rel: o.file, source: path.join(dist, o.file), bytes: o.bytes }));
  const otherGames = all.filter((o) => isOutput(o.file) && !own.has(o.file)).map((o) => o.file);
  return { version: config.version, dir, files, otherGames };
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
  if (plan.files.length === 0) throw new ReleaseError('dist/ holds nothing to release; build first (npm run build)');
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
    `release ${plan.version}${game ? ` of ${game}` : ''}, snapshot of dist/ at ${now().toISOString()}`,
    'sha256  bytes  file',
    ...entries.map((e) => `${e.sha256}  ${e.bytes}  ${e.rel}`),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(partial, MANIFEST), manifest);
  fs.renameSync(partial, plan.dir);
  return { dir: plan.dir, manifest, entries };
}
