# NES kit Phase 2 conversion: outcome

Steps 1-3 of handoff section 3 are done on `itch-io-nes-kit`. Nothing committed. No SDK gap hit.

## Step 1: package.json

`/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/package.json` (end of file). Whitelist paths verified: `bin/nes-itch`, `src/`, `LICENSE`, `NOTICE`, `README.md` all exist.

```json
"files": ["bin", "src", "LICENSE", "NOTICE", "README.md"],
"dependencies": {
  "@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git",
  "@playwright/test": "1.65.0",
  "electron": "45.0.0",
  "electron-builder": "25.1.8"
},
"devDependencies": { "jsnes": "2.1.0" }
```

Scripts unchanged (dev:tools kept).

## Step 2: tests

`src/tests/unit/kit.test.mjs`: one new test after the SDK-dependency test ("package.json carries the build tooling in dependencies, pinned, and ships only the five-entry files whitelist"). It asserts the three pins in `pkg.dependencies`, that none of the three remain in `devDependencies`, and `pkg.files` deepEquals the five entries. The existing jsnes assertions (kit.test.mjs line 82, vendor.test.mjs lines 26, 48-49) are untouched and pass. No other assertion in `src/tests/` referenced the three packages or `pkg.files` (grep'd), so nothing needed reconciling. Unit count 109 -> 110.

## Step 3: docs

- `README.md`: Overview now frames install-into-your-project as the normal use. "Install and setup" rewritten: primary "Install the kit into your ROM project" (npm init, type=module, npm install --save-dev git+https, playwright install chromium, game/ assets, `npx nes-itch doctor` / `config walk` / `build all`, outputs in `./dist/`, `--project <dir>` / `CONSOLE_KIT_PROJECT`, no example fallback when installed). Clone-and-build-One-Hundred-Squares demoted to "Demo and kit development". Quick start switched to `npx nes-itch` forms. Commands intro mentions npm scripts exist in the clone only and `--project`. Test count 109 -> 110.
- `docs/technical.md`: new "## Three roots" section (SDK_ROOT, kit.root, projectRoot, --project, CONSOLE_KIT_PROJECT, tooling lookup order), written from the SDK's technical.md; marked **(to verify)** end to end pending the smoke test. "Build-time dev dependencies" section rewritten as "Build tooling and dev dependencies" (deps vs devDeps, files whitelist); jsnes row marks devDependencies.
- `docs/source-layout.md`: package.json tree line updated; new "## Three roots and `--project`" section (table plus files whitelist); npm-scripts table intro notes scripts exist in a clone only. The table itself is unchanged.
- `game/README.md`: lines 3 and 19 mention `npx nes-itch` and the no-fallback rule when installed. Pickup table and ignored/reserved line untouched.
- `CLAUDE.md`: Preferences dependency sentence updated. `docs/prd.md` line 5: 109 -> 110 unit tests (section 7 JSON block untouched).
- Not touched: `docs/config-guide.md` (generated), `docs/publishing.md`, `example/README.md` (no needed change found; their npm-run/nes-itch mentions are still valid).

Voice docs: `jbc` is not runnable via npx in the NES kit (no bin), so I read them from `/Volumes/My Shared Files/claude/jason-code/jason-voice/`. Prose avoids em-dash asides, rhetorical questions and reframes (the pre-existing "—" in the Quick start dist bullets were left).

## Self-check

`npm run build`: success (all stages, dist rebuilt). `npm test` (pretest build:check + unit): 110 tests, 110 pass, 0 fail. Browser and electron suites and the external-consumer smoke test not run.

## Surprises / flags

- `package-lock.json` root entry still lists the three tooling packages under `devDependencies` and `dev: true` flags on their trees. I did not hand-edit or reinstall. The verifier's clean reinstall (with `npm install`, not `npm ci`) will regenerate it; commit the regenerated lock.
- Claims about installed-mode behavior (no example fallback, cwd default, `--project`) are from the SDK's docs and dispatcher source, not run on this kit: marked (to verify) in technical.md.
