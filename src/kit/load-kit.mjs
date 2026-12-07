/**
 * load-kit.mjs — find and load the kit manifest in a process the dispatcher spawned (a suite router), or in a
 * test.
 *
 * loadKit({ env = process.env, kitFile, command, root, projectRoot, bin }) → Promise<{ kit, command, root, projectRoot, bin }>
 *   kitFile      absolute path of the manifest; default env.CONSOLE_KIT_KIT. Throws a readable error when neither is set.
 *   command      the CLI's name; default env.CONSOLE_KIT_COMMAND, else kit.command.
 *   root         the kit package folder; default env.CONSOLE_KIT_ROOT (resolved), else kit.root.
 *                CONSOLE_KIT_ROOT is how a test aims a router at a scratch copy of a kit.
 *   projectRoot  the user's game project folder (owns game/, dist/, tmp/, releases/). Resolves in order:
 *                1. explicit projectRoot argument (resolved)
 *                2. env.CONSOLE_KIT_PROJECT (resolved)
 *                3. if env.CONSOLE_KIT_ROOT is set: kit.root (preserves scratch-copy test overrides)
 *                4. if kit.root is inside node_modules: process.cwd()
 *                5. otherwise: kit.root
 *   bin          absolute path of the kit's bin file, for routers that re-invoke the CLI; default env.CONSOLE_KIT_BIN or null.
 * The returned kit is defineKit()'s frozen object with `command` set to the real command and, when `root` was
 * overridden, `root` set to it, so every engine that reads kit.root agrees with the router's `root`.
 * There is no search of the working directory and no walking up for a package.json.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineKit } from './define-kit.mjs';

export { loadKit };

async function loadKit({ env = process.env, kitFile, command, root, projectRoot, bin } = {}) {
  const file = kitFile ?? env.CONSOLE_KIT_KIT;
  if (!file) throw new Error('no kit manifest: CONSOLE_KIT_KIT is not set. Run this through your kit\'s CLI (the dispatcher sets it), or pass kitFile.');
  if (!path.isAbsolute(file)) throw new Error(`the kit manifest path must be absolute, got ${JSON.stringify(file)}`);
  let mod;
  try { mod = await import(pathToFileURL(file).href); } catch (err) { throw new Error(`could not load the kit manifest ${file}: ${err.message}`, { cause: err }); }
  if (!mod.default) throw new Error(`${file} has no default export (the kit manifest object)`);
  const spec = mod.default;
  const useRoot = root ?? (env.CONSOLE_KIT_ROOT ? path.resolve(env.CONSOLE_KIT_ROOT) : undefined);
  const cmd = command ?? env.CONSOLE_KIT_COMMAND ?? undefined;
  const kit = defineKit({ ...spec, ...(cmd ? { command: cmd } : {}), ...(useRoot ? { root: useRoot } : {}) });
  let resolvedProjectRoot;
  if (projectRoot) resolvedProjectRoot = path.resolve(projectRoot);
  else if (env.CONSOLE_KIT_PROJECT) resolvedProjectRoot = path.resolve(env.CONSOLE_KIT_PROJECT);
  else if (env.CONSOLE_KIT_ROOT) resolvedProjectRoot = kit.root;
  else if (kit.root.split(path.sep).includes('node_modules')) resolvedProjectRoot = process.cwd();
  else resolvedProjectRoot = kit.root;
  return { kit, command: kit.command, root: kit.root, projectRoot: resolvedProjectRoot, bin: bin ?? env.CONSOLE_KIT_BIN ?? null };
}
