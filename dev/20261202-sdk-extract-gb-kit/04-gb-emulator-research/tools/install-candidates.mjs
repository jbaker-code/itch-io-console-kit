/**
 * install-candidates.mjs — installs npm candidate emulators, one per scratch dir, and prints name, version,
 * licence field, entry fields and size. Usage: node install-candidates.mjs <scratchDir> pkg1 pkg2 ...
 * Uses --ignore-scripts. Scratch only; nothing is written to the repo.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const [scratch, ...pkgs] = process.argv.slice(2);
for (const p of pkgs) {
  const d = join(scratch, 'pk-' + p.replace(/[\/@]/g, '_'));
  mkdirSync(d, { recursive: true });
  try {
    execFileSync('npm', ['init', '-y'], { cwd: d, stdio: 'ignore' });
    execFileSync('npm', ['i', '--ignore-scripts', '--no-audit', '--no-fund', p], { cwd: d, stdio: 'ignore' });
    const f = join(d, 'node_modules', p, 'package.json');
    const j = JSON.parse(readFileSync(f, 'utf8'));
    const du = execFileSync('du', ['-sh', join(d, 'node_modules')]).toString().split('\t')[0];
    console.log(JSON.stringify({ p, version: j.version, license: j.license || j.licenses, main: j.main, module: j.module, exports: j.exports && Object.keys(j.exports).slice(0, 6), deps: Object.keys(j.dependencies || {}), repo: j.repository?.url || j.repository, du }));
  } catch (e) { console.log(p, 'FAILED', String(e.message).slice(0, 150)); }
}
