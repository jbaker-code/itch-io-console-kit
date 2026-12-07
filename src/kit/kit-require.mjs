/**
 * kit-require.mjs — resolve optional tooling (@playwright/test, electron-builder, @electron/asar, electron) from
 * the user project's or KIT's node_modules first, then the SDK's. A `file:`-linked SDK lives at its own real path,
 * so a bare import from SDK code would find the SDK repo's copy and not the project's or kit's: two versions could
 * run side by side.
 *
 * importFromKit(kit, specifier, { from, projectRoot }) → Promise<module>
 *   Order: `from` when given (a path to start from; used for @electron/asar, a transitive dependency of electron-builder),
 *   then `projectRoot` when given and distinct from `kit.root` (finds hoisted dependencies in an external ROM repo),
 *   then the kit (createRequire at <kit.root>/package.json), then the SDK itself. Throws the last
 *   not-found error when none has it.
 * resolveFromKit(kit, specifier, { from, projectRoot }) → { path, via: 'from' | 'project' | 'kit' | 'sdk' } | null     (no import)
 * requireFromKit(kit, specifier, { from, projectRoot }) → the CommonJS exports (for the few packages that are not ESM)
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export { importFromKit, resolveFromKit, requireFromKit, importAsar };

function attempts(kit, { from = null, projectRoot = null } = {}) {
  const list = [];
  if (from) list.push(['from', from]);
  if (projectRoot && (!kit?.root || path.resolve(projectRoot) !== path.resolve(kit.root))) {
    list.push(['project', path.join(projectRoot, 'package.json')]);
  }
  if (kit?.root) list.push(['kit', path.join(kit.root, 'package.json')]);
  list.push(['sdk', import.meta.filename]);
  return list;
}

function resolveFromKit(kit, specifier, { from, projectRoot } = {}) {
  for (const [via, base] of attempts(kit, { from, projectRoot })) {
    try { return { path: createRequire(base).resolve(specifier), via }; } catch (err) { if (err.code !== 'MODULE_NOT_FOUND' && err.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw err; }
  }
  return null;
}

async function importFromKit(kit, specifier, opts = {}) {
  const hit = resolveFromKit(kit, specifier, opts);
  if (!hit) throw Object.assign(new Error(`Cannot find package '${specifier}' from the project (${opts.projectRoot ?? kit?.root}), the kit (${kit?.root}) or the SDK`), { code: 'MODULE_NOT_FOUND' });
  const ns = await import(pathToFileURL(hit.path).href);
  // a CommonJS entry (the usual form of these tools) comes back as { default: module.exports }: lift its members so callers
  // can read `chromium` or `build` the way they would from an ES import by name
  const d = ns.default;
  return d && (typeof d === 'object' || typeof d === 'function') ? Object.assign(Object.create(null), d, ns) : ns;
}

// @electron/asar is not a dependency of anyone's package.json: it comes with electron-builder, so look from there first
async function importAsar(kit, opts = {}) {
  const builder = resolveFromKit(kit, 'electron-builder', opts);
  return importFromKit(kit, '@electron/asar', { ...opts, from: builder?.path });
}

function requireFromKit(kit, specifier, opts = {}) {
  for (const [, base] of attempts(kit, opts)) {
    try { return createRequire(base)(specifier); } catch (err) { if (err.code !== 'MODULE_NOT_FOUND') throw err; }
  }
  throw Object.assign(new Error(`Cannot find module '${specifier}' from the project, the kit or the SDK`), { code: 'MODULE_NOT_FOUND' });
}
