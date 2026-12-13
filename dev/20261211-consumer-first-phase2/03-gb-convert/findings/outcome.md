# GB kit Phase 2 conversion: outcome

Steps 1-3 done on `itch-io-gameboy-kit`. Nothing committed. No SDK gap.

## Step 1: package.json

```json
"files": ["bin", "src", "LICENSE", "NOTICE", "README.md"],
"dependencies": {
  "@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git",
  "@playwright/test": "1.65.0",
  "electron": "45.0.0",
  "electron-builder": "25.1.8"
},
"devDependencies": {}
```

Scripts unchanged. All five whitelist paths exist. **binjgb lives at `src/vendor/binjgb/` (`binjgb.js`, `binjgb.wasm`, LICENSE, VERSION) and the adapter at `src/emulator/binjgb-*.mjs`, all under `src/`, so it ships.** Only `scripts/vendor-binjgb.mjs` (dev-only, not used by builds) falls outside `files`. `npm pack --dry-run` not run (to verify).

## Step 2: tests

`src/tests/unit/kit.test.mjs`: removed the three `pkg.devDependencies[...]` asserts (old 87-89); the binjgb contract (old line 90) is now null-safe (`devDependencies?.binjgb`) plus the same check on `dependencies`. New test "package.json carries the build tooling in dependencies, pinned, and ships only the five-entry files whitelist": three pins in `dependencies`, none in `devDependencies`, `files` deepEquals the five entries, each exists, `src/vendor/binjgb/binjgb.wasm` exists. `package.test.mjs:94` (SDK dep) still holds, unchanged. No other assertions touched these. Unit count 150 -> 151 (kit.test 9 -> 10).

## Step 3: docs

- `README.md`: Getting started rewritten: primary "Install the kit into your ROM project" (npm init, install --save-dev git+https, playwright install chromium, .gb/.gbc into game/, `npx gb-itch doctor/config walk/build all`, outputs in `./dist/`, `--project`/`CONSOLE_KIT_PROJECT`, no example fallback). Clone-and-build demoted to "Demo and kit development". Installed-mode claims marked (to verify). Commands intro notes npm aliases are clone-only. Tagline uses `npx gb-itch build all`.
- `docs/technical.md`: new "Three roots" section (marked to verify); "Build-time dev dependencies" became "Build tooling and dependencies" (deps vs empty devDeps, files whitelist, binjgb ships under src/).
- `docs/source-layout.md`: package.json tree line; new "Three roots and `--project`" section; npm-scripts intro notes clone-only. Table unchanged.
- `game/README.md` line 3: installed vs clone fallback. Pickup table and ignored/reserved line untouched.
- `docs/testing.md`: 150 -> 151, kit (9) -> (10).
- Not touched: `docs/config-guide.md` (generated). No PRD JSON block in GB docs.

## Self-check

`npm run build`: success. `npm test`: 151 tests, 151 pass, 0 fail (pretest build:check ok). Browser/electron/smoke not run.

## Flags

- `package-lock.json` still lists the three tooling packages as devDependencies; a verifier `npm install` (not `npm ci`) regenerates it.
- Installed-mode behaviour not run on this kit.
