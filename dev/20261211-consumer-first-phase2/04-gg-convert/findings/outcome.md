# GG kit Phase 2 conversion: outcome

Steps 1-3 done on `itch-io-game-gear-kit`. Nothing committed. No SDK gap.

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

Scripts unchanged. All five whitelist paths exist. **mastersystem lives at `src/vendor/mastersystem/` (`mastersystem.mjs`, `LICENSE`, `VERSION`) and the adapter at `src/emulator/mastersystem-adapter.mjs`, all under `src/`, so it ships.** Only `scripts/vendor-mastersystem.mjs` (dev-only, never run by builds) falls outside `files`. `npm pack --dry-run` not run (unverified).

## Step 2: tests

`src/tests/unit/kit.test.mjs`: GG had devDependencies assertions here (old lines 90-95): a `deepEqual(Object.keys(pkg.dependencies), [SDK_PACKAGE])` and three `pkg.devDependencies[...]` pins plus esbuild/mastersystem-undefined checks. Removed the deepEqual and three pins; the esbuild/mastersystem checks now loop over both sections, null-safe. Added test "package.json carries the build tooling in dependencies, pinned, and ships only the five-entry files whitelist": three pins in `dependencies`, dependencies keys equal SDK plus the three, none in `devDependencies`, `files` deepEquals the five entries, each exists, vendored `mastersystem.mjs` exists. `package.test.mjs` (completeness list, itch-zip list, SDK dep :94), game-folder reserved names and config-cli `kit.vendor is null` untouched. Unit count 129 -> 130.

## Step 3: docs

- `README.md`: Installation rewritten: primary "Install the kit into your ROM project" (npm init, install --save-dev git+https, playwright install chromium, `.gg` into game/, `npx gg-itch doctor/config walk/build all`, outputs in `./dist/`, `--project`/`CONSOLE_KIT_PROJECT`, no example fallback when installed). Clone-and-build demoted to "Demo and kit development". Installed claims marked (to verify). Note that `.sms` is refused by doctor (brief said .gg/.sms; GG rejects Master System ROMs). Tagline uses `npx gg-itch build all`; Commands intro says npm aliases are clone-only.
- `docs/technical.md`: new "Three roots" section (unverified marker); "Development dependencies" became "Build tooling and dependencies" (deps vs empty devDeps, files whitelist, mastersystem under src/).
- `docs/source-layout.md`: package.json tree line; new "Three roots and `--project`" section; npm-scripts intro notes clone-only. Table unchanged.
- `game/README.md` line 3: installed vs clone fallback. Pickup table and ignored/reserved line untouched.
- `docs/testing.md`: 129 -> 130.
- Not touched: `docs/config-guide.md` (generated). No PRD JSON block seen.

## Self-check

`npm run build`: success. `npm test`: 130 tests, 130 pass, 0 fail. Browser/electron/smoke not run.

## Flags

- `package-lock.json` still lists the three tools as devDependencies; a verifier `npm install` (not `npm ci`) regenerates it.
- Installed-mode behaviour not run on this kit.
