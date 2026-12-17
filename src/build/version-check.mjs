/**
 * version-check.mjs — `config sync-version`: is every built artifact the game's current version? Read only.
 *
 * checkVersions({ root, config, kit }) → { version, found: [{ artifact, version, ok, note }], stale: [artifact…] }
 *   version  config.version, the one place the game's version is set (build-config.json)
 *   It looks, under <root>/dist/, at
 *     single-file/<slug>.html          the version in its inline config (the about screen's data)
 *     itch-io/<itchZip>                the zip's name and the version in its index.html's inline config
 *     electron/<desktopZip> per target the zip's name, and the version in package.json inside its app.asar
 *   and at any zip of this game with the name of another version (a stale name). An artifact that is not built is not
 *   a finding; nothing built at all is (found is empty). It writes and deletes nothing.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { namesFor, nameVars, DESKTOP_TARGETS } from './names.mjs';
import { resolvePaths, projectRelative } from './kit-config.mjs';
import { importAsar as importAsarFromKit } from '../kit/kit-require.mjs';
import { scratchDir } from './scratch-root.mjs';
import { listZip, readFromZip } from './electron-package.mjs';

export { checkVersions, configVersionIn, namesOfAnyVersion };

const CONFIG_RE = /<script type="application\/json" id="console-kit-config">(.*?)<\/script>/s;

// the "version" in the inline config of an HTML page (string), or null
function configVersionIn(html) {
  const m = String(html).match(CONFIG_RE);
  if (!m) return null;
  try { return JSON.parse(m[1]).version ?? null; } catch { return null; }
}

// files in dir named like `template` filled in for this game at any version: [{ file, version }]
function namesOfAnyVersion(dir, template, vars, renderName) {
  if (!fs.existsSync(dir)) return [];
  const ANY = '\u0001';
  const tpl = renderName(template, { ...vars, version: ANY });
  const re = new RegExp(`^${tpl.split(ANY).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`);
  return fs.readdirSync(dir).map((f) => ({ f, m: f.match(re) })).filter((x) => x.m).map((x) => ({ file: x.f, version: x.m[1] }));
}

const importAsar = (kit, opts) => importAsarFromKit(kit, opts);

async function asarVersion(zipFile, kit, projectRoot = kit.root) {
  const asarEntry = listZip(zipFile).find((n) => /(^|\/)app\.asar$/.test(n));
  if (!asarEntry) return { error: 'no app.asar in the zip' };
  const asar = await importAsar(kit, { projectRoot });
  const tmp = fs.mkdtempSync(path.join(scratchDir(projectRoot, 'version-check'), 'run-'));
  try {
    const file = path.join(tmp, 'app.asar');
    fs.writeFileSync(file, readFromZip(zipFile, asarEntry));
    return { version: JSON.parse(asar.extractFile(file, 'package.json').toString('utf8')).version ?? null };
  } catch (e) {
    return { error: e.message };
  } finally {
    if (fs.realpathSync(tmp).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(tmp, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

async function checkVersions({ root, config, kit }) {   // root: the project root; dist comes from config.paths
  const { outputNames, renderName } = namesFor(kit);
  const version = config.version;
  const found = [];
  const add = (artifact, v, note = '') => found.push({ artifact, version: v, ok: v === version, note });
  const { dist } = resolvePaths({ projectRoot: root, raw: config });
  const names = outputNames(config, { projectRoot: root });
  const vars = nameVars({ slug: config.slug, version, title: config.title });

  const single = path.resolve(root, names.singleFile);
  if (fs.existsSync(single)) add(names.singleFile, configVersionIn(fs.readFileSync(single, 'utf8')), 'inline config');

  const itchDir = path.resolve(root, path.dirname(names.itchZip));
  for (const { file, version: nameV } of namesOfAnyVersion(itchDir, config.names.itchZip, vars, renderName)) {
    const rel = `${path.dirname(names.itchZip)}/${file}`;
    if (!/\{version\}/.test(config.names.itchZip) || nameV === version) {
      let v = null;
      try { v = configVersionIn(readFromZip(path.join(itchDir, file), 'index.html').toString('utf8')); } catch { /* not a readable zip: reported as no version */ }
      add(rel, v, 'index.html inline config');
    } else add(rel, nameV, 'the zip name');
  }

  const electronDir = path.join(dist, 'electron');
  for (const t of DESKTOP_TARGETS) {
    const tvars = nameVars({ slug: config.slug, version, title: config.title, os: t.os, arch: t.arch });
    for (const { file, version: nameV } of namesOfAnyVersion(electronDir, config.names.desktopZip, tvars, renderName)) {
      const rel = `${projectRelative(electronDir, root)}/${file}`;
      if (nameV !== version) { add(rel, nameV, 'the zip name'); continue; }
      const r = await asarVersion(path.join(electronDir, file), kit, root);
      add(rel, r.version ?? null, r.error ? `app.asar: ${r.error}` : 'app.asar package.json');
    }
  }
  return { version, found, stale: found.filter((f) => !f.ok).map((f) => f.artifact) };
}
