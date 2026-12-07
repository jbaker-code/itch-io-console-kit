# HANDOFF, 01-scratch-subdir, builder r1

Landed: all scratch now goes through `scratchRoot` / `scratchDir` in `src/build/scratch-root.mjs` (not `scratch.mjs`: `cleanup-guards.test.mjs` bans a file of that name as "the banned shared delete helper", so I named it differently and left that test alone). Table of changes: `findings/inventory.md`.

Signature: `scratchRoot(projectRoot, { tmp = os.tmpdir() } = {}) -> <realpath tmp>/<folder name of realpath(projectRoot)>`; a project under the temp dir uses the top folder it lives in. `scratchDir(projectRoot, ...parts)` joins and mkdirs. API change: `createRun({ root, tmp?, removeOnSuccess })` and `openRun(dir, { root })` in `electron-package.mjs`; `inspectAsar` lost its unused `tmp` option and uses `kit.root`.

Results:
- `npm test`: tests 520, pass 520, fail 0 (baseline 514, plus 6 in new `src/tests/unit/scratch-root.test.mjs`). Mutation check: breaking the helper turned that file red (1 fail), restored green.
- `npm run test:browser`: 43 passed.
- Temp dir after both runs: no new `console-kit*` entry from this run, scratch under `$TMPDIR/itch-io-console-kit/`.
- Docs updated: CLAUDE.md scratch line, docs/testing.md (paths, counts 520 and 48 files), docs/source-layout.md (file list, count, fixture copy path), src/tools/README.md, header comments.

Left, not mine / not fixed:
- `$TMPDIR/console-kit-shot.png` (Dec 2 15:35) and `$TMPDIR/nes-harness-itch-images-*` predate this run (old dev shot and the NES kit); nothing here writes them. Old `$TMPDIR/console-kit/` content from earlier runs is untouched, Jason can clear it.
- `own-playwright-<pid>` folders in `itch-io-console-kit/` accumulate: `itch-own-playwright.test.mjs` never removes its `--out` folder (pre-existing; its header claims cleanup). Not changed.
- Electron suite not run (**unverified**): `npm run test:electron` settles that its paths (`electron-tests/`, `fixture-kit/`, scratch via `scratchDir(ROOT, 'electron-tests')`) work. `electron.spec.mjs` and `build-fixture-zips.mjs` were edited but only syntax-loaded by the browser build-fixture path, not executed.
- Sibling kits (`../itch-io-gb-kit`, `../itch-io-nes-kit`, `tmp/nes-kit-copy`) not touched; they will get `<tmpdir>/<their folder>/` from the SDK tools automatically but their own test files may still use `<tmpdir>/console-kit/`.
