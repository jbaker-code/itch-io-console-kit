/**
 * router-kit.mjs — the prelude every suite router starts with: find the kit the dispatcher handed across the process
 * boundary and give back what a router needs.
 *
 *   const { kit, command, root, projectRoot, bin, spawnCli, resolved, paths } = await routerKit();
 *
 *   kit          the validated kit manifest (src/kit/load-kit.mjs); kit.command is the real command name.
 *   command      the CLI's name, for USAGE and error text.
 *   root         the kit package folder: CONSOLE_KIT_ROOT when set (how the tests aim a router at a scratch copy), else
 *                kit.root. kit.root agrees with it.
 *   projectRoot  the user's game project folder (owns game/, dist/, tmp/, releases/): CONSOLE_KIT_PROJECT when set,
 *                else cwd when the kit lives under node_modules, else kit.root.
 *   resolved     the layered itch-io-kit.cfg stack for this project (kit-config.mjs resolveRawConfig): { raw, layers, exists, file, legacyFile }.
 *                A bad itch-io-kit.cfg, or both it and a build-config.json, throws here with the file named.
 *   paths        { root, game, dist, releases } as absolute paths, from resolved.raw (default <projectRoot>/itch-io-kit/...). The one place a router learns
 *                where the game is and where builds and releases go.
 *   bin          the kit's bin file, or null. A router that re-invokes the CLI uses spawnCli(args, opts) → spawnSync result,
 *                which runs `node <bin> …args`. With no bin it throws a readable error instead of guessing a path.
 *
 * A bad or missing kit manifest throws (the process ends with exit 1 and the message). Run through the dispatcher the environment is always set; a router run on its own (a test) sets CONSOLE_KIT_KIT.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadKit } from '../../kit/load-kit.mjs';
import { extendSchema } from '../../build/base-schema.mjs';
import { resolveRawConfig, resolvePaths, LEGACY_FILE } from '../../build/kit-config.mjs';

export { routerKit };

async function routerKit({ env = process.env } = {}) {
  let loaded;
  try { loaded = await loadKit({ env }); } catch (err) {
    // no process.exit (a router sets process.exitCode); the uncaught error ends the process with exit 1 and prints just the message
    err.stack = err.message;
    throw err;
  }
  const { kit, command, root, projectRoot, bin } = loaded;
  const projectEnv = process.env.CONSOLE_KIT_PROJECT || projectRoot !== root ? { CONSOLE_KIT_PROJECT: projectRoot } : {};
  const spawnCli = (args, opts = {}) => {
    if (!bin) throw new Error(`${command}: this router was started without CONSOLE_KIT_BIN, so it cannot run the ${command} command again; run it through ${command}`);
    return spawnSync(process.execPath, [bin, ...args], { ...opts, env: { ...process.env, ...projectEnv, ...(opts.env ?? {}) } });
  };
  let resolved;
  try {
    resolved = resolveRawConfig({ projectRoot, env, schema: extendSchema(kit.schema), kitDefaults: kit.configDefaults, legacyFiles: [path.join(projectRoot, LEGACY_FILE)] });
  } catch (err) {
    err.stack = err.message;
    throw err;
  }
  const paths = resolvePaths({ projectRoot, raw: resolved.raw });
  return { kit, command, root, projectRoot, bin, spawnCli, resolved, paths };
}
