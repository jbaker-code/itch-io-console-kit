/**
 * scratch-root.mjs — the one place that names where this kit's scratch folders go.
 *
 *   scratchRoot(projectRoot, { tmp? }) → string
 *       <realpath of os.tmpdir()>/<folder name of realpath(projectRoot)>. A kit running its tools passes kit.root, the SDK's own
 *       tests pass the SDK root, so every project's scratch sits under a folder named after that project and nothing is written
 *       directly into the OS temp dir. A project that itself lives under the temp dir (a test's scratch copy of a kit) shares
 *       the scratch root of the top folder it lives in, so its scratch does not escape to the temp dir either. Pure: makes nothing.
 *   scratchDir(projectRoot, ...parts) → string
 *       scratchRoot joined with parts, created (mkdir -p), the folder a caller then mkdtemps inside.
 *
 * Never remove the scratch root itself: a script removes only its own run folder inside it (src/tests/unit/cleanup-guards.test.mjs).
 * Test: src/tests/unit/scratch-root.test.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export { scratchRoot, scratchDir };

function scratchRoot(projectRoot, { tmp = os.tmpdir() } = {}) {
  const base = fs.realpathSync(tmp);
  const real = fs.realpathSync(projectRoot);
  const rel = path.relative(base, real);
  const inside = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
  const name = inside ? rel.split(path.sep)[0] : path.basename(real);
  return path.join(base, name || 'project');
}

function scratchDir(projectRoot, ...parts) {
  const dir = path.join(scratchRoot(projectRoot), ...parts);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
