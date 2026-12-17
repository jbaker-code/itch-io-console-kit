# HANDOFF — 11-sdk-gaps (core patch)

State: PLANNING DONE (round 1). Every site below was read in the LIVE `src/` of this repo on 2026-12-17; nothing was run, no source changed. Items marked (unverified) name the check that settles them.

## Calls up front

- **GAP-1: NO-GO. Defer.** Document `--game <dir>` as legacy-`build-config.json`-only for per-game settings; add a punchlist note. Why: (1) `resolveRawConfig` (`src/build/kit-config.mjs:125`) has no game-dir input today; the game dir arrives only as the `legacyFiles` array from `config.mjs:177`. A new rung needs a new argument threaded through `config.mjs`, `config get/set/where` (`whereResolves`, `setLayer`, `rungFiles` have no game dir either), the doctor's `config-legacy-file` check and the `RUNG` table (rungs are numbered 1-5, D3/D3a). (2) Chicken-and-egg: `paths.game` is itself a config value, so reading `<gameDir>/itch-io-kit.cfg` needs a two-pass resolve, and the default game dir (`itch-io-kit/game/`) would silently become a new rung for every existing consumer. (3) Interaction with the "both files is an error" rule at `kit-config.mjs:141`. That is a precedence redesign touching D3/D3a/D3b, not an additive patch, and the NES kit has a workaround (legacy file in `example/`). Needs a Jason decision and its own round if wanted.
- **GAP-2 about-screen "site" does not exist.** `licenceSentence` is used in ONE place: `src/build/notices.mjs:167`. The about screen (`about-screen.mjs:95`) only prints "Built with <link>" from `config.harness`; it never calls the sentence. So GAP-2 is `define-kit.mjs` + `notices.mjs` only.
- **CHANGELOG cause found:** root `package.json` `"files"` is `["src","docs","LICENSE","NOTICE","README.md"]`; `CHANGELOG.md` is not listed, so it does not ship. Fix: add `"CHANGELOG.md"` (see item 7).

## Build order (builder does them in this order; run `npm test` after each of 1-4)

### 1. GAP-6: accept `romCheck.presses: null` (smallest, first)
- Site: `src/kit/define-kit.mjs` the `spec.romCheck` guard (~line 136, the `need(spec.romCheck === undefined || ...)` line; the task text says :133). Change `spec.romCheck.presses === undefined || typeof ... === 'string'` to also accept `null`. Message: `presses?: string | null`.
- Fallback: the frozen default is already `{ presses: null, ... }` and `{ presses: null, ...spec.romCheck }` keeps an explicit null, so `rom-check.mjs` already sees null. (unverified: `grep -n presses src/build/rom-check.mjs` to confirm it treats null as "SDK default".) Additive.
- Test: `src/tests/unit/define-kit.test.mjs` (extend): `romCheck: { presses: null }` is accepted and resolves to `kit.romCheck.presses === null`; a number is still rejected.

### 2. GAP-2: split licence sentence (M9/#1009)
- `define-kit.mjs` ~114-117: keep `licenceSentence` function required ONLY when the split pair is absent. New rule: valid if `typeof t.licenceSentence === 'function'` OR both `licenceSentenceKit` and `licenceSentenceEmulator` are functions; if one of the pair is given without the other, error; each present must be a function. Update the `texts must be {...}` message. (Decision point for builder: keep `licenceSentence` required for Stage-A consumers = simplest and safest; recommended: require it only when the pair is absent, still fine for all existing kits.)
- `src/build/notices.mjs:164-169` (`noticesBlock`): when the pair exists, build `sentence` from the halves, each gated by its own credit: kit half if `credit.kit`, emulator half if `credit.emulator`, joined by a space; when absent, behave exactly as today (combined sentence under `credit.kit`, neutral emulator line when only `credit.emulator`). Pass `{ harnessVersion }` to the kit half and `{ emulatorLabel }` to the emulator half. Also fix the `where` wording line 163 only if it reads wrong with both flags (it keys off `credit.kit || credit.emulator`, fine).
- Behaviour gain to note in the docs: with the split, `credits.emulator` finally works on its own (today it only names the emulator when `credits.kit` is also off; kit-contract §8 line ~251 says "cannot be split").
- Fixture: do NOT change `fixtures/console/src/kit.mjs` licenceSentence (keeps the fallback path proven). Add the split pair in the TEST as a spread override of `fixtureKit()`/spec, not in the fixture.
- Tests: `define-kit.test.mjs` (pair valid, half-pair rejected, non-function rejected, combined-only still valid); the notices unit test (find via `grep -ln noticesBlock\\|buildNotices src/tests/unit`) both paths x the credit flags (kit on/emulator off, kit off/emulator on, both on, both off).
- Console-neutral: pure mechanism, no console words.

### 3. GAP-3: `verifyKit` checks `pad.touch`, `init`, `init.icon`
- `src/kit/verify-kit.mjs` (append to `verifyKit` before `return out`). Also update the header comment list. Rules, all only when the field is present:
  - `pad.touch` must be an object; each of `dpad`, `actions`, `center` (when present) an array of strings; every name must be in `adapter.constants.buttons` (note: the shell DROPS unknown names silently, `touch-controls.mjs:45-47`, so this is a new strictness: a problem line, not a build error, and it only runs in a kit's own test).
  - `init`, when present, must be an object; `about`/`privacy` strings or null; `icon` string or null, ending `.png` or `.svg`, and `fs.existsSync(path.resolve(kit.root, init.icon))` (same resolution as `init.mjs:114`).
- Where to check shape: do the type checks in `verifyKit` (behavioural, per the doc) NOT `defineKit`, so existing kits cannot start failing at load. Do NOT add them to `defineKit` this round (kit-contract line 520 says "Stage B should add a check"; this satisfies it via verifyKit).
- Tests in `verify-kit.test.mjs` (extend the "each kind of mismatch" test): bad `pad.touch` shape, unknown button name, `init.icon` pointing nowhere, `init.about: 5`; and a green case (fixture has no `pad.touch`/`init` today, so build a valid one with `init.icon` set to a real file under the fixture root, e.g. an existing asset: `grep -rn "icon" src/tests/fixtures/console` to pick one) (unverified: whether the fixture has an `init`).

### 4. GAP-7: `electron test` defaults to the real game; `--sample` for example
- Evidence: `src/tests/electron/electron.spec.mjs:51-52`: `GAME = resolveGameFolder({... game: process.env.CONSOLE_KIT_GAME || (PROJECT_ROOT === KIT_ROOT ? OWN_EXAMPLE : null) })`. In a kit repo PROJECT_ROOT === KIT_ROOT, so the sample is silently the default.
- Router `src/tools/electron/electron-router.mjs:261-277` (`electronTest`): add a `--sample` flag (parse like `--game`; `--sample` and `--game` together = usage error, exit 2) that sets env `CONSOLE_KIT_SAMPLE=1`. Update `TEST_USAGE` (line 283) and the header comment (line 31).
- Spec: replace the line-52 expression by: `CONSOLE_KIT_GAME` if set; else `OWN_EXAMPLE` if `CONSOLE_KIT_SAMPLE === '1'` OR `CONSOLE_KIT_ROOT` is unset (SDK's own fixture run via `pretest:electron`, which builds zips from `example/` with `--game example`); else `null` so `resolveGameFolder` uses `paths.game`. Update the doc comment lines 22-23, 49-50.
- Watch: the stranger step 3d (`electron test` in a bare project, game folder with the neutral ROM) goes through the non-kit-repo path and is unchanged. The risky case is a kit repo that relied on the default `example/` (NES/GB/GG): they must now pass `--sample` or fill `paths.game`. That is the intended behaviour and goes in the CHANGELOG "Breaking" list.
- Test: `src/tests/unit/electron.test.mjs` exists; add router-level tests for `--sample` parsing and the env passed (check how the existing tests exercise `electronTest`; if they cannot, extract the arg parse to a small exported function and test it). The spec's default selection is also best extracted to a pure function (e.g. in `src/build/game-folder.mjs` or inline-exported from a lib file) so it is unit-testable without launching Electron (the spec itself cannot be unit-tested). (unverified: electron suite counts stay 7+3, run `npm run test:electron`.)

### 5. GAP-4: shared `strangerEnv({ kitDir, command, filesList })`
- Site: `src/tests/stranger/lib/stranger-env.mjs`. Today `makeRun/packKit/installKit/cli` hard-code `FIXTURE_DIR`, the bin name `fixture-itch`, the package name and the `files` array (lines in `packKit` and `cli`).
- Add `strangerEnv({ kitDir, command, filesList, scratchRootDir = SDK_ROOT })` returning `{ makeRun, packSdk, packKit, installKit, cli, ... }` closing over those; keep the existing named exports as thin wrappers around `strangerEnv({ kitDir: FIXTURE_DIR, command: 'fixture-itch', filesList: [...] })` so `stranger.test.mjs` needs only a one-line change (or none). Keep `freeBytes/diskGate/snapshot/walkFiles/zipEntries/zipRead/moveAsideRun` exported unchanged.
- Parameterise: the bin path `node_modules/.bin/<command>`; `packKit` copies `kitDir` (a real kit's working tree, so exclude `node_modules`/`dist`/`itch-io-kit` in the `cpSync` filter, builder's call) and REWRITES the kit copy's `package.json` so its dependency on the SDK is `file:<sdkTgz>` (a real kit has a git+https or `file:` dep; offline install needs the tarball) and keeps the kit's real `name`, `bin`, `version`; `filesList` defaults to the kit's own `package.json` `files`.
- Scratch: a kit using it from its own repo must land under ITS folder name; the helper currently uses `scratchDir(SDK_ROOT, ...)`, which names the SDK folder. Add a `projectRoot` option (the kit passes its root) so scratch is `<tmp>/<kit-folder>/stranger/...`. Keep the SDK default.
- Refactor the SDK's fixture stranger test onto `strangerEnv(...)` and confirm 11/11 still pass (`npm run test:stranger`, ~66 s, ~480 MB; check `df -h /System/Volumes/Data` first, >3 GB).
- Reachability: `./tests/*` is in the `exports` map, so a kit imports `@jbaker-code/itch-io-console-kit/tests/stranger/lib/stranger-env.mjs`. Test-writer adds a small unit test for the pure parts (bin path, package.json rewrite) without running npm.
- (unverified) how the SDK tarball's own `files: ["src"]` also ships `src/tests/` (yes, `src` includes it), so the helper is in the installed package. Settle: `npm pack --dry-run | grep stranger-env`.

### 6. GAP-5 (CHANGELOG) + "track main, no tag" docs
- `package.json` `files`: add `"CHANGELOG.md"`. Settle: `npm pack --dry-run` lists it. Add a small test (extend an existing packaging/unit test, or `cleanup-guards`-style) that parses `package.json` and asserts `CHANGELOG.md` is in `files` and exists.
- `CHANGELOG.md` (51 lines now, one "Unreleased: kit polish (2026-12-16)" section whose intro (line 3) says "pins by tag... v0.2.0"): rewrite intro: kits track `main` HEAD, no tags (Jason's call; M7 reinterpreted), `package-lock.json` pins the commit for each consumer, read the newest entry before `npm update`. Rename entries by date, not by tag: keep "Unreleased: kit polish (2026-12-16)" as the Stage-A entry (rename the heading to a dated one, no `v` tag) and add a new "Core patch for the first kit (2026-12-17)" entry, newest first, listing: split licence sentence (new optional `texts.licenceSentenceKit`/`licenceSentenceEmulator`), `verifyKit` pad.touch/init/init.icon checks, `romCheck.presses: null` accepted, `strangerEnv` in the test lib, `electron test` defaults to `paths.game` and `--sample` (Breaking for kits that leaned on the `example/` default), CHANGELOG now ships. Voice: jason-voice, one-line paragraphs.
- `docs/kit-contract.md` §14 (the line starting "**Pin the SDK by tag:**", ~408): replace by: depend on `git+https://github.com/jbaker-code/itch-io-console-kit.git` (no `#ref`): npm takes `main`'s HEAD, and `package-lock.json` pins that commit until the next `npm update`; read the newest CHANGELOG entry first. Keep the `file:` local-co-development sentence.
- `README.md` lines ~45-61: same change ("Pin a version" section: remove "pinned to a tag", the `#vX.Y.Z` examples, "Depend on a tag, never on the bare repo URL", "I cut the tags by hand"; line 87 "What changed in each tag" becomes "What changed, newest first"). Check the README "Try it" commands still run as written (CLAUDE.md rule).
- Console-neutral and tag-neutral wording; no tag named anywhere afterwards. (unverified: `grep -rn "vX.Y.Z\|#v0" README.md docs CHANGELOG.md` is empty after.)

### 7. Docs (documentarian, after tests)
- `kit-contract.md`: §1 note on `presses: null`; §8 texts (the `{ aiStatement, licenceSentence, ...}` table row line 57 and the split pair, plus line ~251 which says the sentence "cannot be split": now it can, and `credits.emulator` works alone when the pair is supplied); §10-ish verifyKit paragraph and line 184 ("`verifyKit` does not check `pad.touch`") and line 520 (init "unverified"): flip to checked; §17 `strangerEnv`; the electron default + `--sample`. Update the `SDK_REQUIRED_KEYS`/`SCHEMA_EXPORTS`/`ROM_EXPORTS` quotes only if those arrays change (they should not).
- `docs/testing.md`: strangerEnv, new unit counts (record the real numbers from the verifier's run; do not invent), line 131 ("a kit copies the shape, not the file") becomes "a kit imports `strangerEnv`".
- `docs/source-layout.md`: only if a file is added (none planned unless the electron game-pick is extracted).
- `src/tools/README.md`: `electron test` gains `--sample`.
- `docs/technical.md`: nothing planned.
- GAP-1: add the deferral to `dev/20261216-kit-polish/00-epic-plan/punchlist.md` and document `--game <dir>` as legacy-`build-config.json`-only in `kit-contract.md` (where `--game` is described).

## Risks / questions
1. GAP-1 deferred (above). Question for Jason only if he wants the cfg rung after all: it needs its own plan round.
2. GAP-4 is the largest build. Real kits' `package.json` carry a `file:` or git SDK dependency; `packKit` must rewrite it to the tarball or the offline install fails. The NES kit is the first consumer, so a dry run there is the real test (out of this round's scope: do not touch kit repos).
3. GAP-7 is a behaviour break for kits that used `electron test` as a sample check. Say so in CHANGELOG "Breaking".
4. GAP-3 strictness: a kit whose `pad.touch` names a button the adapter lacks (silently dropped today) will fail its own `verifyKit` test. Intended; none of the three kits supply `pad.touch` except NES (check passes if the names are real).
5. GAP-2: decision for orchestrator/Jason, default chosen: `licenceSentence` stays REQUIRED unless both halves are given.
6. Counts to not regress (Stage-A close): unit 616 / browser 50 / electron 7+3 / stranger 11/11. Browser and Electron suites need Chromium/Electron on this VM (unverified: `npm run test:browser`, `npm run test:electron`).
7. New gap found: none beyond the above. Observation (NES Q4, not planned): `init` seeds dead `(v1.1)` keys into the starter cfg; out of scope here.
8. Sequence for the test-writer: tests are written by the builder inline for items 1-5 where trivial; test-writer then fills the matrix (credit flags x split/combined; touch/init negative cases; `--sample` parsing; package `files` assertion).

---

# BUILDER ROUND 1 (2026-12-17): what landed

Everything above was built in the planner's order. Deviations from the plan are called out.

## Built (files)
1. GAP-6: `src/kit/define-kit.mjs` romCheck guard accepts `presses: null`; message says `presses?: ... string | null`. `rom-check.mjs` already took null as default.
2. GAP-2: `define-kit.mjs` texts rule (`licenceSentence` required only when the split pair is absent; half a pair is an error; non-function is an error); `src/build/notices.mjs` `noticesBlock` renders the split halves each under its own credit flag, falls back to the old combined behaviour. Fixture kit NOT edited; the tests spread the pair on.
3. GAP-3: `src/kit/verify-kit.mjs` checks `pad.touch`, `init`, `init.about/privacy`, `init.icon` (png/svg + exists under kit.root), only when present. Not in `defineKit`.
4. GAP-7: NEW `src/tools/electron/test-options.mjs` (`parseTestArgs`, `pickTestGame`, pure); router `electron-router.mjs` uses it, `--sample` sets `CONSOLE_KIT_SAMPLE=1`, `--game`+`--sample` = exit 2; spec `electron.spec.mjs` uses `pickTestGame(process.env, OWN_EXAMPLE)`. Deviation: a new file (so docs/source-layout.md and src/tools/README.md ledger got entries; the ledger test requires it).
5. GAP-4: `src/tests/stranger/lib/stranger-env.mjs` gains `strangerEnv({ kitDir, command, filesList, projectRoot, packageJson })` and `kitPackageJson`; the old fixture exports are wrappers over `strangerEnv` (fixture passes a synthetic `packageJson`). `stranger.test.mjs` is UNCHANGED (the wrappers keep its imports working). `projectRoot` (must exist) names the scratch folder; packagers are linked from projectRoot's node_modules first, then the SDK's.
6. CHANGELOG/docs: `package.json` files += `CHANGELOG.md` (`npm pack --dry-run` lists it, and lists `stranger-env.mjs`); CHANGELOG intro rewritten (track `main`, no tags), Stage-A entry renamed "Kit polish, Stage A (2026-12-16)", new "Core patch for the first kit (2026-12-17)" entry with Breaking/Added/Fixed/Not done; README "Pin a version" -> "Track `main`"; kit-contract section 14 and technical.md; `grep -rn "vX.Y.Z\|#v0\|by tag\|a tag\|each tag\|its tag" README.md docs CHANGELOG.md` is empty.
7. GAP-1: deferred, noted in CHANGELOG "Not done" and kit-contract (`--game <dir>` is legacy build-config.json only). NOT yet added to `dev/20261216-kit-polish/00-epic-plan/punchlist.md` (documentarian).

Docs touched in step with code: kit-contract (texts split, credits.emulator, verifyKit pad.touch/init, romCheck null, --game legacy), source-layout, tools README, testing.md NOT touched (documentarian: strangerEnv, new counts, line ~131 "a kit copies the shape").

## Inline tests added (test-writer: fill the matrix)
- define-kit.test.mjs: +2 (presses null/number; split pair valid/half/non-function/combined-only).
- verify-kit.test.mjs: +1 (pad.touch bad shape/unknown button/ init.icon missing/non-svg/ init.about 5/ init not object / nulls pass). NOTE: no green case with a real `pad.touch` from a fixture; a synthetic one is used.
- notices.test.mjs: +1 (split: both/kit-only/emu-only/neither; fallback path with the unmodified fixture).
- electron.test.mjs: +2 (parseTestArgs, pickTestGame) and the router fake-playwright test gained the `--game`+`--sample` exit-2 assertion; the old source-grep test updated to the new `pickTestGame(...)` call.
- stranger-env.test.mjs (NEW): +3 (kitPackageJson, strangerEnv helper set and scratch naming, CHANGELOG ships in files).
LEFT for the test-writer: the credit flags x split/combined full matrix incl. electron target; `--sample` env actually reaching the fake Playwright cli (`CONSOLE_KIT_SAMPLE=1`); packKit copy-filter test; docs-vs-code checks.

## Commands and results (this VM, 2026-12-17)
- `npm test` -> tests 625, pass 625, fail 0 (was 616: +9 new).
- `npm run test:stranger` -> 11/11 pass (~120 s wall, 617 MB used; disk 14 GB free before).
- `npm run test:browser` -> 50 passed.
- `npm run test:electron` -> 7 passed, 3 skipped (the not-built Windows/other-arch zips, as at Stage A close).
- `npm pack --dry-run` lists CHANGELOG.md.

## Caveats
- The real consumer test of `strangerEnv` (a kit's package.json with a git/file SDK dep, `bin`, `files`) was not run (kits are off limits); only the pure package.json logic is unit-tested and the fixture path is proven by 11/11.
- The kit's own `copy filter` skips top-level node_modules, dist, itch-io-kit, tmp, .git.

---

# TEST-WRITER ROUND 1 (2026-12-17)

Deliverable tree: `src/tests/` only. No `src/` production code changed (probes below were reverted byte-identical; backups in `tmp/test-writer-r1/`).

## Tests added
- NEW `src/tests/unit/credits-matrix.test.mjs` (7 tests): credit flags (kit/emulator: on-on, on-off, off-on, off-off) x split pair and x combined sentence, on each README target (itch, electron mac, electron win). Split: each half shows iff its own flag (so `credits.emulator` works alone); combined: sentence iff `credits.kit`, neutral "This game runs on ..." iff emulator-only; licence pointer wording ("Their"/"The") follows the flags; claude flag independent.
- `electron.test.mjs` +1: `electron test --sample` makes `CONSOLE_KIT_SAMPLE=1` reach the fake Playwright cli (and `--sample` is not forwarded; unset without it).
- `stranger-env.test.mjs` +1: `packKit` with a fake `npm` on PATH: top-level `node_modules`/`dist`/`itch-io-kit`/`tmp` not copied, nested `sub/node_modules` kept, SDK dep rewritten to `file:<tgz>`, name/bin/version kept, scratch under projectRoot.
- `verify-kit.test.mjs` +1: green `verifyKit` with a pad.touch built from the adapter's real `constants.buttons` in all three groups and the fixture's real `init.icon` (`example/icon.svg`); one wrong name in `center` = exactly one problem. (Negative cases bad shape / unknown button / missing icon / non-string about were already in the builder's test and are re-probed below.)

## Mutation probes (each reverted, `cmp` confirmed restored)
- A: `notices.mjs` emulator half gated on `credit.kit` -> 3 matrix tests red (split x 3 targets).
- A2: combined sentence made unconditional -> 3 matrix tests red.
- B: `electron-router.mjs` drop `CONSOLE_KIT_SAMPLE` from env -> the new --sample test red.
- C: `COPY_SKIP` without `node_modules` -> packKit test red.
- C2: SDK dependency not rewritten -> kitPackageJson + packKit tests red.
- D: `verify-kit.mjs` unknown-button check disabled -> 2 verify-kit tests red.
- D2: `init.icon` existence check disabled -> builder's negative test red.

## Commands and results
- `node --test` on the four touched files: tests 49, pass 49, fail 0.
- `npm test`: see the line recorded below.
- `npm run test:stranger` NOT run: strangerEnv's fixture path is unchanged; the new test uses a stubbed npm, no runtime stranger coverage changed.

## Caveats / bugs
- No production bug found. The packKit test relies on a `#!/bin/sh` fake `npm` on PATH (POSIX only; this VM is macOS).
- `npm test` (final, after fixing the delete-audit guard on my packKit test's cleanup): tests 635, pass 635, fail 0 (was 625: +10 = 7 matrix + 1 sample + 1 packKit + 1 verifyKit).

---

# DOCUMENTARIAN ROUND 1 (2026-12-17)

Deliverable tree: docs only. No `src/` or test changes.

## Edited
- `docs/testing.md`: unit 635 / 58 files / 84 s (my own run); browser 50, electron 7+3, stranger 11/11 marked as the builder's runs, not re-run by me; `strangerEnv` documented (replaces "a kit copies the shape, not the file"); `electron test` default (`paths.game`) and `--sample` added to the Electron suite section; stale `tests 616` code block updated.
- `dev/20261216-kit-polish/00-epic-plan/punchlist.md`: GAP-1 deferral section.
- `docs/kit-contract.md` line 62: `romCheck.presses?: string | null` (the table still said string only).
- `README.md`: "Go back to the tag" -> "git URL" (stale tag wording the builder's grep pattern missed).
- `docs/technical.md`: "put the tag back first" -> "put the git URL back first"; Try-it byte count 301279 -> 301263 (observed today).

## Verification (this VM, 2026-12-17)
- `npm test`: tests 635, pass 635, fail 0, 84 s.
- `npm pack --dry-run | grep CHANGELOG` lists CHANGELOG.md; `stranger-env.mjs` is listed too.
- `grep -rniE "vX.Y.Z|#v0|by tag|pinned to a tag|a tag|each tag|its tag" README.md docs CHANGELOG.md`: only "There are no tags" statements and HTML `<script>` tags remain.
- Technical.md "Try it" fixture commands run in a scratch copy (TMPDIR/itch-io-console-kit/documentarian-r1): doctor 34 ok/0/0, build single, build check fresh, itch zip, rom check "ran 240 frames", `--help` exit 0; all exit 0. `electron test --game example --sample` exits 2 with the usage error as documented.
- Voice scan of the new CHANGELOG entry and README section: no em dashes, no hard wraps found.
- NOT re-run: browser, electron, stranger suites.

## Discrepancies
- Builder said README "Pin a version" grep was empty; one "Go back to the tag" in README and one in technical.md survived (fixed).
- technical.md Try-it byte count was stale (301279; now 301263).
