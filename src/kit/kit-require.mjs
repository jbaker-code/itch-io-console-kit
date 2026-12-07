/**
 * kit-require.mjs — resolve optional tooling (@playwright/test, electron-builder, @electron/asar, electron) from
 * the KIT's node_modules first, then the SDK's. A `file:`-linked SDK lives at its own real path, so a bare
 * import from SDK code would find the SDK repo's copy and not the kit's: two versions could run side by side.
 *
 * importFromKit(kit, specifier, { from }) → Promise<module>
 *   Order: `from` when given (a path to start from; used for @electron/asar, a transitive dependency of electron-builder),
 *   then the kit (createRequire at <kit.root>/package.json), then the SDK itself. Throws the last
 *   not-found error when none has it.
 * resolveFromKit(kit, specifier, { from }) → { path, via: 'kit' | 'from' | 'sdk' } | null     (no import)
 * requireFromKit(kit, specifier) → the CommonJS exports (for the few packages that are not ESM)
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export { importFromKit, resolveFromKit, requireFromKit, importAsar };

function attempts(kit, from) {
  const list = [];
  if (from) list.push(['from', from]);
  if (kit?.root) list.push(['kit', path.join(kit.root, 'package.json')]);
  list.push(['sdk', import.meta.filename]);
  return list;
}

function resolveFromKit(kit, specifier, { from } = {}) {
  for (const [via, base] of attempts(kit, from)) {
    try { return { path: createRequire(base).resolve(specifier), via }; } catch (err) { if (err.code !== 'MODULE_NOT_FOUND' && err.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw err; }
  }
  return null;
}

async function importFromKit(kit, specifier, opts = {}) {
  const hit = resolveFromKit(kit, specifier, opts);
  if (!hit) throw Object.assign(new Error(`Cannot find package '${specifier}' from the kit (${kit?.root}) or the SDK`), { code: 'MODULE_NOT_FOUND' });
  const ns = await import(pathToFileURL(hit.path).href);
  // a CommonJS entry (the usual form of these tools) comes back as { default: module.exports }: lift its members so callers
  // can read `chromium` or `build` the way they would from an ES import by name
  const d = ns.default;
  return d && (typeof d === 'object' || typeof d === 'function') ? Object.assign(Object.create(null), d, ns) : ns;
}

// @electron/asar is not a dependency of anyone's package.json: it comes with electron-builder, so look from there first
async function importAsar(kit) {
  const builder = resolveFromKit(kit, 'electron-builder');
  return importFromKit(kit, '@electron/asar', { from: builder?.path });
}

function requireFromKit(kit, specifier) {
  for (const [, base] of attempts(kit, null)) {
    try { return createRequire(base)(specifier); } catch (err) { if (err.code !== 'MODULE_NOT_FOUND') throw err; }
  }
  throw Object.assign(new Error(`Cannot find module '${specifier}' from the kit or the SDK`), { code: 'MODULE_NOT_FOUND' });
}
