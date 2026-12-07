# SDK changes in the Game Gear kit's build phase

One SDK change this round (builder r1, 2026-12-03): S1. S2 was skipped as the rulings say. S3 was not needed: `itch.titleFrame: 100` passes `itch verify` check 3 in the page (evidence below). Every change is console-neutral: no Game Gear fact went into the SDK.

## S1. The source audits, exported (approved and required)

**What.** The delete audit moved out of `src/tests/unit/cleanup-guards.test.mjs` into a new exported helper, `src/tests/lib/source-audit.mjs` (reachable as `@codercowboy/console-kit/tests/lib/source-audit.mjs` through the existing `./tests/*` export), with a second audit beside it and a file lister:

- `deleteAudit(rel, text, { isTest, exempt })`: the old `audit()` unchanged, except its hard-coded `move-aside.mjs` exemption is now the `exempt` option, which the SDK's test passes.
- `scratchAudit(rel, text, { exempt })`: new. Reads the code through the inliner's own tokenizer (`tokenize` from `build/inline.mjs`), so comments and string insides are never read as code. Flags `path.resolve(os.tmpdir())` (the NES port verifier's M4: it does not follow macOS's `/var` to `/private/var` link), an `os.tmpdir()` (or bare imported `tmpdir()`) not inside `fs.realpathSync(...)`, a path built on the real temp dir (first argument of `path.join` / `path.resolve` / `mkdtempSync` / `mkdirSync`, a template interpolation, or `+ 'text'`, directly or through a name holding it: the verifier's M3), and `process.env.TMPDIR` / `TMP` / `TEMP`. Comparing against `fs.realpathSync(os.tmpdir())` is fine. A line carrying `// source-audit: allow (reason)` is a reviewed exception.
- `listSources(root, dirs, { skip })`: the `.mjs` / `.js` files under the folders named, plus the extensionless scripts directly in a `bin` folder, skipping `vendor`, `trailer`, `fixtures`, `node_modules`.

**Why.** The NES port's verifier showed that no kit test catches a scratch path written straight to the temp dir (M3) or a `path.resolve(os.tmpdir())` cleanup guard (M4) (`dev/20261203-nes-kit-port/01-port/findings/verifier-r1-verdict.md`, concern 1). One helper in the SDK keeps the rule in one place instead of each kit copying about 100 lines of audit.

**Files changed in the SDK.**

| File | Change |
| --- | --- |
| `src/tests/lib/source-audit.mjs` | new: `deleteAudit`, `scratchAudit`, `listSources` |
| `src/tests/unit/cleanup-guards.test.mjs` | the audit code removed and imported from the helper (`audit` is now a three-line wrapper passing `exempt: ['src/build/move-aside.mjs']`); a new test runs `scratchAudit` over every file under `src/` with `src/build/scratch-root.mjs` exempt; its own `after()` guard lost a second clause `|| copy.dir.startsWith(os.tmpdir() + path.sep)`, which the new audit flags (an unresolved temp dir never matches on macOS; the first, realpath clause is the one that fires). Old text kept at `tmp/safe-to-delete/builder-gg-r1/cleanup-guards.test.mjs.before-S1` |
| `src/tests/unit/source-audit.test.mjs` | new, 7 tests: the shapes the SDK and kits use pass; M3 in five spellings and M4 in two are caught; a bare `tmpdir()`, `process.env.TMPDIR/TMP/TEMP` and `os.tmpdir()` as a `cwd` are caught; comments, strings, another object's `tmpdir()` method, an allowed line and an exempt file pass, a mis-spelt marker does not; an unreadable file says so; `deleteAudit`'s `exempt` option; `listSources` |
| `src/build/doctor.mjs`, `src/build/electron-package.mjs`, `src/build/move-aside.mjs`, `src/tools/build/build-router.mjs`, `src/tests/unit/scratch-root.test.mjs` | one `// source-audit: allow (reason)` comment each, no code change: the doctor's and the build's free-disk reads of the temp dir, `createRun`'s `tmp` default (it goes through `scratchRoot`), the folders `moveAside` refuses, an expected value in a test |
| `docs/kit-contract.md` | new section 17 (the audits a kit runs on itself), section 15's `./tests/*` line names the helper, section 16's table gains a row |
| `docs/testing.md` | the unit-suite seam list and "Running a kit's own tests" name the helper |
| `docs/source-layout.md` | `src/tests/lib/` lists `source-audit.mjs`; the unit folder count is 49 |

**Tests and evidence.**

- SDK `npm test`: `ℹ tests 528`, `ℹ pass 528`, `ℹ fail 0`, `ℹ skipped 0` (was 520: +7 in `source-audit.test.mjs`, +1 scratch test in `cleanup-guards.test.mjs`). `cleanup-guards.test.mjs`'s probe test ("the audit itself: every way past the old line pattern is caught") still passes through the wrapper, so the moved delete audit catches what it caught before.
- SDK `npm run test:browser`: `43 passed (59.8s)`. SDK `npm run test:electron`: `6 passed, 3 skipped (2.4m)` (S1 touches no file the app ships; run anyway because the plan's DoD row asks for it).
- M3 and M4 in scratch copies (`tools/s1-mutations.mjs`, log `findings/builder-r1-evidence/s1-mut.log`): the NES kit's own `cli.test.mjs` with M3 and `rom-check.test.mjs` with M4, audited as text, give one problem each (none unmutated); the Game Gear kit's `scratch-rule.test.mjs` on a copy of the kit is green unmutated and red (exit 1, 1 of 3 failing) with M3 in `cli.test.mjs` and with M4 in `game-folder.test.mjs`. Rerun: `node dev/20261203-gg-kit/02-gg-kit-build/tools/s1-mutations.mjs --sdk itch-io-console-kit --nes itch-io-nes-kit --kit itch-io-game-gear-kit --scratch <a folder under $TMPDIR>` from the console-workspace folder.
- The kit side: `src/tests/unit/scratch-rule.test.mjs` in the Game Gear kit runs both audits over its `src/`, `scripts/` and `bin/`.

**What the other kits would see** (run, not changed, as the rulings say): over its own tree the NES kit has no finding; the Game Boy kit has one, `src/tests/unit/schema.test.mjs:92` passing `cwd: os.tmpdir()` to a child process. Adopting the helper there is a one-line fix in that test (use the kit root as the `cwd`, as the Game Gear kit's `schema.test.mjs` does).

**After the last SDK change** the other kits were run, not edited: NES kit `npm test` `ℹ tests 109 / pass 109 / fail 0`, `npm run test:browser` `37 passed (1.2m)`; Game Boy kit `npm test` `ℹ tests 150 / pass 150 / fail 0`, `npm run test:browser` `54 passed (1.5m)`.

## S2. Skipped

`verifyKit` naming a default `romCheck.presses` button the adapter lacks: skipped by the rulings (the Game Gear kit sets its own presses).

## S3. Not needed: `itch.titleFrame: 100` passes check 3

`itch verify` passed 5 of 5 three times running on the example's zip. Where the press lands, measured with `tools/r1-check3-window.mjs` (output `findings/builder-r1-evidence/r1.json`): in Chromium on the built single file, check 3 starts advancing at frame 31 in 5 of 5 runs, so its Start press lands at frame 131. In Node, a Start press at 131 changes the picture at 191, and without a press the picture at 131 and 191 is the same, so check 3 there sees the press itself, not the intro's own animation. The margin is thin: from about frame 136 the intro animates by itself, so a run that reached frame 36 before check 3 starts would still pass but no longer prove the press did anything. That is recorded in `questions.md` (a lower `titleFrame`, about 80, would widen the margin; D11 says 100, so 100 stays).
