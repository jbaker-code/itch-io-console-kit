# HANDOFF — 12-core-batch (planner r1)

State: PLANNING DONE. No core source or test was changed. Every site was read in the live `src/` on 2026-12-17. [obs] = I ran or read it; [inf] = inferred; (unverified: cmd) = the command that settles it. Companion: `risk-map.md` (blast radius is its headline). Probe scripts and logs: `tmp/planning-r1/`.

## Baseline (the builder's before/after) [obs, 2026-12-17, disk 7.3 GB free after the runs]

| Suite | Command | Result before any change |
| --- | --- | --- |
| Unit | `npm test` | `tests 635 / pass 635 / fail 0` (71 s) |
| Browser | `npm run test:browser` | `50 passed (31.7 s)` |
| Electron | `npm run test:electron` | `7 passed, 3 skipped` (mac-x64 / win zips not built) |
| Stranger | `npm run test:stranger` | `tests 11 / pass 11` (73.7 s, ~710 MB) |
| Fixture single file | `node src/tests/browser/lib/build-fixture.mjs` | `301263 bytes, 23 modules` (docs/technical.md:260 quotes this) |

## Calls up front

1. **Strip comments in the inliner (general fix), keep `/*!` and `@license`/`@preserve` block comments.** It is safe: zero uses of `sourceURL`, `sourceMappingURL`, `@license`, `@preserve` or `/*!` in core `src/` or in the three kits' `src/` (grep, [obs]); no test pins the single-file byte count; one test pins the `// ── module ` markers (kept, see item 1). I proved the mechanism on the real built page: stripping every non-banner comment from the module script shrinks the page 301263 → ~258367 bytes (-14%), token stream identical before/after, `node --check` clean, and **all 50 browser specs pass against the stripped page** ([obs], probe in `tmp/planning-r1/probe-strip2.mjs`). No scoped-rewording fallback is needed. Reword the two docblocks too only if Jason wants belt and braces (not planned).
2. **No item is a redesign.** GAP-11 is a CSS point fix (the real overhang is 6 px, NES kit measured it). DO it now.
3. **Do not remove or rename `DEFAULT_PRESSES`** (`rom-check.mjs`): the NES kit's own test imports it from `@jbaker-code/itch-io-console-kit/build/rom-check.mjs` [obs: nes-kit `src/tests/unit/rom-check.test.mjs:17`]. Add a function beside it.
4. **Three items share `src/tools/rom/rom-router.mjs`** (GAP-10, 13, 14) and the docs: do them in ONE pass (item 2) to avoid conflicting edits.

## Build order (builder: run `npm test` after each numbered item; browser + electron after 1, 4; stranger at the end)

### 1. Inliner comment strip (clears GAP-8, GAP-12, GAP-12b)

- **Files:** `src/build/inline.mjs` only (+ `inline.test.mjs`, `single-file.test.mjs`).
- **Seam:** `foldModules`, the `body` assembly at ~line 633-636 (`let body = m.src;` then the edits loop). `scanModule(src, rel(file))` must keep running on the ORIGINAL source so error messages keep their real `file:line`.
- **Change:** add an exported pure `stripJsComments(src, file)` and call it on `body` AFTER the import/export edits are applied (second tokenize pass over plain script text). Algorithm (proven in the probe): `tokenize(body)`; walk the GAPS between consecutive tokens (and before the first / after the last). Only gaps contain comments, so strings, template literals and regex literals are never touched (the tokenizer already decided what they are). In each gap: drop `// …` to end of line (keep the newline); replace `/* … */` by `"\n"` when the comment holds a newline (ASI: `return /*\n*/ x` must stay two lines) else by one space; KEEP a block comment matching `/^\/\*!|@license|@preserve/`. Then normalise only the gap's own whitespace: if the gap still has newlines, emit `min(newlines, 2)` newlines plus the indentation after the last one (comment-only lines vanish, at most one blank line survives). NEVER run a whole-text whitespace/blank-line pass (it would rewrite multi-line template literals; my first probe did and only escaped by luck).
- **Safety net (required):** after stripping, re-tokenize and compare the token `value` sequence with the unstripped body's; on any difference throw `InlineError('<file>: comment strip changed the code (…)')` naming the file. Cheap, and it catches a regex-vs-division misread the stripper might inherit from the tokenizer heuristic.
- **Keep unchanged:** the generated markers (`// Folded by console-kit …`, `// ── module N: <label>`) are added by `foldModules` itself, outside `body`, so they stay. Reason: `inline.test.mjs:46` counts `// ── module ` and the markers help view-source. If Jason would rather drop them too, delete them and change that one assertion to count `__consoleKitM` consts (flagged in risk-map Q1). The `<!--` guard (`visit`, line ~600) runs on the raw source and stays as is. HTML banner/notice comments (`expandTemplate`) and the CSS `/* ── <label> */` headers are NOT JS and stay.
- **Not in scope (note only):** kit `shell.assets` script blocks (binjgb glue) are embedded verbatim, not folded, so their comments (none today) stay; `src/electron/*.js` and CSS source comments still ship (no sentinel text in them: grep [obs]). CSS comment strip is an optional later size win, not planned.
- **Tests to change/add (all console-neutral):**
  - `inline.test.mjs` NEW unit cases for `stripJsComments`: line and block comments removed; `//` and `/*` inside a string, a template (also inside `${ /*x*/ 1 }`) and a regex literal (`/\/\*/`) survive; `a/*x*/b` keeps a separator (`a b`); `return /*\n*/ x` keeps a newline; a `/*! x */` and an `@license` block survive; `<\/script`-escape still applied; token sequence equal before/after on a mixed sample; a deliberately broken input (mock the tokenizer result, or feed a source where stripping would merge tokens) throws the safety-net `InlineError`. Existing test at line 46 (`// ── module ` count == 5) must still pass unchanged.
  - `inline.test.mjs` NEW fold-level case: a fixture module with a docblock containing `<placeholder>`, `https://<itch-user>.itch.io/<game>` and `console-kit:one-hundred-squares:` → `foldModules(...).code` contains none of them but still runs (`vm.runInContext`, as the file's other cases do).
  - `single-file.test.mjs` NEW test beside "the built fixture page has no fetch(…" (line ~226): build the fixture page; take `parts(html).code`; tokenize-free check: `assert.doesNotMatch(code, /^\s*(\/\/(?! Folded by| ── module)|\/\*|\*\s)/m)` is brittle, so instead assert (a) none of `one-hundred-squares`, `<contact-email>`, `<itch-user>`, `<placeholder>` appear ANYWHERE in the page outside the HTML banner/notice comments and the embedded `console-kit-config`/`console-kit-texts` JSON blocks (strip those first with the file's existing `parts()`/regex helpers), and (b) re-run `stripJsComments(code)` and assert it equals `code` (idempotent = the build already stripped, only the kept markers differ: compare after removing the `// Folded by` and `// ── module` lines). (b) is the strong "no comment left" assertion; it fails if `foldModules` stops stripping.
  - `single-file.test.mjs` determinism test (line ~185) must still pass: strip is pure and deterministic.
- **Accept:** `npm test` green; `node src/tests/browser/lib/build-fixture.mjs` prints ~258 KB (re-measure, record in docs); browser 50/50; electron 7+3; stranger 11/11; the built page and a built zip `index.html` contain none of the four sentinel strings (verifier greps both).
- **Expected ripple, NOT this round:** each kit's stranger allow-list pins "exactly 1 line" for GAP-8/12 and a `GAP12_LINE` for its URL test; they go red when a kit adopts the new core. That is the adaptation round's job (plan.md already says so). Also every kit's committed `dist/single-file/*.html` and its `build check` go stale (one-time rebuild).

### 2. rom check: GAP-14 + GAP-10 + GAP-13 (one pass over `src/tools/rom/rom-router.mjs` and `src/build/rom-check.mjs`)

**2a. GAP-14, adapter-derived default**
- `src/build/rom-check.mjs`: add and export `defaultPresses({ buttons, readmeOrder })` → string. Rule: `start@60` when `start` is in `buttons`; then `<first>@60` where `<first>` is the first name of `readmeOrder` (filtered to `buttons`) that is not `up/down/left/right` and not `start`, else the first such name in `buttons` order; no `start` → only the action tap; neither → `''` (parsePresses accepts it; the router then prints `presses none`). Keep `DEFAULT_PRESSES = 'start@60,a@60'` and its export untouched (call 3 above); say in its comment it is the fallback shape, not what a kit gets.
- `rom-router.mjs`: the module-level `PRESSES` (line 52) becomes a function of the adapter: `PRESSES = resolved.raw.verify?.romCheck?.presses ?? kit.romCheck.presses ?? defaultPresses({ buttons: adapter.constants.buttons, readmeOrder: kit.pad.readmeOrder })`. `check()` already creates the adapter before `parsePresses`; compute the default there. The usage line (line 253 and 135) cannot know the adapter: print `--presses "<button>@<frames>,…"` (usage) and say the default is derived in the help text.
- Console-neutral by construction: NES/GB give exactly today's `start@60,a@60` (their `readmeOrder` starts `a`), GG gives `start@60,one@60` (readmeOrder `one,two,start`), the fixture (`a,b,start`) gives `start@60,a@60`.
- **Tests (`rom-check.test.mjs`):** unit cases on `defaultPresses` for: fixture-shaped pad → `start@60,a@60`; a pad whose action buttons are `one`/`two` (no `a`) → `start@60,one@60` and `parsePresses` accepts it against those buttons; no `start` → `one@60`; directions-only → `''`; readmeOrder missing a name the adapter lacks is skipped. A CLI-level test in the same file (fixture kit copy, existing `copyFixtureKit` helper) proves `rom check` with no `--presses` and `romCheck.presses` null runs and prints `presses   start@60, a@120`. The existing line-50 assertion on `DEFAULT_PRESSES` stays.

**2b. GAP-10, `--game <dir>` legacy `verify.romCheck.presses`**
- `rom-router.mjs` `check()`: the project-level `resolved` (routerKit) only knows `<projectRoot>/build-config.json`. When `--game <dir>` is given, re-resolve with `resolveRawConfig({ projectRoot: PROJECT_ROOT, schema: extendSchema(kit.schema), kitDefaults: kit.configDefaults, legacyFiles: [path.join(gameDir,'build-config.json'), path.join(PROJECT_ROOT,'build-config.json')] })` (the same call `config.mjs:177` makes for `loadConfig`) and read `verify.romCheck.presses` from that. Precedence unchanged: `--presses` > that value (env rung 5 still wins inside it) > `kit.romCheck.presses` > derived default. Only do the extra resolve when `--presses` was not passed.
- Decision flagged (risk-map Q3): with a legacy `<game>/build-config.json` AND a project `itch-io-kit.cfg`, `resolveRawConfig` throws the both-files `ConfigError`. `build single --game`, `config get --game` and `doctor --game` already do the same, so recommended = let it propagate as `rom check: <message>` exit 1 (consistent), not swallow it.
- **Tests (`rom-check.test.mjs`):** CLI test on a fixture kit copy: a game folder whose `build-config.json` has `verify.romCheck.presses: "start@90"` → output `presses   start@90`; with `ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES=start@70` env wins; with `--presses` the flag wins; with neither legacy nor cfg the derived default (2a). Include the both-files case asserting exit 1 and the file named.

**2c. GAP-13 (rom check half), scratch under `os.tmpdir()`**
- `rom-router.mjs:180`: `out` default `path.join(PROJECT_ROOT, 'tmp/rom-check', slug)` → `scratchDir(PROJECT_ROOT, 'rom-check', slug)` (already imported; it makes the folder). `moveAsideOld` passes `root: PROJECT_ROOT`; with `out` outside the project `moveAside` already falls back to `<file>.previous-<time>` beside each PNG (documented at `move-aside.mjs:7`), so no change there, but update the comment (line 125) and the usage text (lines 24-27).
- **Tests:** change `rom-check.test.mjs:157-180` (the "without --out" test: it expects `<project>/tmp/rom-check/my-game` and `tmp/safe-to-delete/rom-check`): assert the PNG lands under `scratchRoot(project.dir)/rom-check/my-game`, that `<project>/tmp/rom-check` does NOT exist, and that a second run leaves `frame-0030.png.previous-<time>` beside it. Change `external-project.test.mjs:121-124` the same way (path `<scratchRoot(proj)>/rom-check/game/frame-0015.png`). Printed `wrote` path is absolute when outside cwd (existing logic), so adjust the regex at line 165.

### 3. GAP-9: `electron test` resolves its game folder through the layered config

- **Root cause [obs]:** `src/tests/electron/electron.spec.mjs:53` calls `resolveGameFolder({... kit, game: pickTestGame(...) })` WITHOUT `paths`, so `game-folder.mjs:85` falls back to `resolvePaths({ projectRoot })` with no `raw` = the SDK default, ignoring rungs 1-5. Every router passes `paths: PATHS` from `routerKit` (`router-kit.mjs:50`); the spec has no router, so it never got them. Doctor passes `ctx.paths`. The spec is the only caller without `paths` (grep [obs]).
- **Files:** a new small exported helper `layeredPaths({ kit, projectRoot, env })`. It cannot live in `src/build/kit-config.mjs` (it needs `extendSchema`; kit-config stays schema-agnostic) or `game-folder.mjs` (no schema knowledge), so put it in `src/tools/lib/router-kit.mjs` as an export next to `routerKit`, and have `routerKit` use it (lines 43-50) so there is ONE place that builds `resolveRawConfig({projectRoot, env, schema: extendSchema(kit.schema), kitDefaults, legacyFiles:[<project>/build-config.json]})` + `resolvePaths`. The spec imports it. (`router-kit.mjs` is reachable: `./tools/dispatcher.mjs` only is in `exports`, but the spec is inside the SDK so a relative import is fine; the file is not a kit entry.)
- **Change:** `electron.spec.mjs:53` passes `paths: layeredPaths({ kit, projectRoot: PROJECT_ROOT, env: process.env })`. Update the header comment lines 22-24.
- **Test:** the spec cannot be unit-tested, so test the helper: `src/tests/unit/electron.test.mjs` or a new `layered-paths.test.mjs`: a temp project whose `itch-io-kit/itch-io-kit.cfg` (rung 3) sets `paths.game: "my-games/one"` → `layeredPaths(...).game` ends with `my-games/one`; with no cfg it is the default `itch-io-kit/game`; an env var `ITCH_IO_KIT_PATHS_GAME` wins. Plus assert `routerKit().paths` equals the helper's result (both call it) in an existing router-kit test if one exists (`grep -ln routerKit src/tests/unit`). Mutation to ask the test-writer for: delete the `paths:` argument at the spec's call → a source-text assertion in the unit test (`electron.spec.mjs` text contains `paths: layeredPaths(`) fails.
- **Accept:** `npm run test:electron` still `7 passed, 3 skipped`; in a scratch project with only a rung-3 `paths.game`, `electron test` picks that folder (test-writer proves with the unit test; the full Electron run needs zips, so the stranger 3d step already exercises the no-flag path: stays green).

### 4. GAP-11: touch pad fits at 390 px portrait

- **Cause [obs, arithmetic from `touch.css`]:** `.touch-root` is a single flex row (`space-between`, `gap 12`, `padding 12`): d-pad 3×56+4 = 172, `.touch-center` (two `.touch-small`, min 56 each + gap 12 = 124), `.touch-actions` (`max-width: 50%`, two 64 px buttons + gap 140): 172+124+140+24 gap+24 padding = 484 > 390. NES kit measured the A box at x 332-396 (6 px past 390). The fixture has ONE centre-less pad (`start` goes into actions), so the SDK's own `touch.spec` at 390×780 does not reproduce it.
- **Files:** `src/shell/styles/touch.css` (+ comment at its top), `src/tests/browser/touch.spec.mjs` (new test).
- **Change (smallest that is robust):** in `.touch-root` add `flex-wrap: wrap; align-content: flex-end;` and give `.touch-center` `order: -1` plus, under `@media (max-width: 520px)`, `flex: 1 0 100%; justify-content: center` so the Select/Start pair sits on its own row above the d-pad and action cluster in portrait. Keep `.touch-actions { max-width: 50% }` (it is what wraps B under A) and add `min-width: 0`; the builder verifies by measuring, not by this arithmetic. Landscape (844 px) is untouched because the media query only applies ≤ 520 px, so the kit-side "strict order in landscape" pins keep passing.
- **Test (`touch.spec.mjs`, console-neutral, no fixture change):** a new describe at 390×844 and 360×640 that `page.setContent`s the real markup, `renderTouch({ pad, buttons })` output (imported from `src/shell/screens/touch-controls.mjs` in the Node side of the spec, or read through `page.evaluate` on the built page's module), a synthetic pad `{ buttons: ['up','down','left','right','a','b','select','start'], touch: { dpad: [...], actions: ['a','b'], center: ['select','start'] }, names: {...} }`, plus `src/shell/styles/touch.css` (read from disk, inlined in a `<style>`) inside a `div.stage` sized to the viewport with the `.touch-root` structure. Assert every `.touch-btn` bounding box is inside `[0, viewport.width]` horizontally and `[0, viewport.height]`, every box ≥ 44×44, and no two button boxes overlap. Assert at 844×390 landscape the actions row is still one row (A right of B) so the fix did not regress it. Mutation: revert the CSS → the 390 case fails with a button past 390.
- **Defer-vs-do: DO.** If the builder finds the wrap pushes the pad over the game screen on a very short viewport (≤ 560 px tall), that is an accepted trade-off; flag it in the CHANGELOG. A real responsive rework (container queries, scaling the cluster) is NOT needed and would be the defer-worthy version.

### 5. GAP-13 (build all half) + string/display drift

**5a. `build all` log and pointer under `os.tmpdir()`**
- `src/build/build-all.mjs:89`: `path.join(root, 'tmp', 'builds', 'build-<stamp>')` → `path.join(scratchDir(root, 'builds'), 'build-<stamp>')` (import `scratchDir` from `./scratch-root.mjs`; `root` is the project root). The "already exists" guard and `mkdirSync` stay. Update the header comment (lines 15-19), `build-router.mjs` lines 15-16, 69, 144, and the printed final line (the test at `build-all.test.mjs:64` expects `tmp/builds/build-…` in the output).
- `dev shots` (`dev-router.mjs:104`, default `tmp/shots`) is the same class but NOT in the gap list. Recommend leaving it (it is an output the user opens, and `--out` exists); ask Jason (Q4). Do not touch `move-aside` buckets: those move a user's OUTPUT aside inside the project on purpose.
- **Tests:** `build-all.test.mjs:53,64,112,116`: expect `buildDir` under `scratchRoot(f.root)/builds/` and that `<root>/tmp/builds` does not exist; the `--game no-rom` CLI test counts entries under the scratch `builds` folder instead. `output-rombuild.test.mjs:128` (asserts `<root>/tmp/builds` absent) becomes true trivially: tighten it to the scratch folder. Stranger `step 5` (`stranger.test.mjs:154`) reads `P('tmp/builds')`: change it to find the log path from `build all`'s own output (`full log:` / the last printed folder) because the stranger project lives under `os.tmpdir()`, so `scratchRoot(P)` is the SHARED `<tmp>/itch-io-console-kit/` and `latest = readdirSync(...).sort().pop()` could pick another run's folder (risk-map R5). Step 1's `!fs.existsSync(P('tmp'))` (line 60) stays true and gets stronger.
- Source audit: `cleanup-guards.test.mjs` runs `scratchAudit` over `src/`; `scratchDir(...)` is the allowed form, nothing new to exempt.

**5b. String / display drift (#7.35, #7.40)** (builder lists each site; wording: say `itch-io-kit.cfg` first, mention the legacy `build-config.json` only where `--game` is the subject)
- `src/build/config-guide.mjs:26` (and the header comment line 6, the default `exampleFile`): "Every setting the kit reads from a game's `build-config.json` … (`game/` or `example/` …)" → describe `itch-io-kit.cfg` (project root; `itch-io-kit/` subfolder; `~/.itch-io-kit/`; env vars `ITCH_IO_KIT_*`), the game folder default `itch-io-kit/game/` (`paths.game`), and `build-config.json` as the legacy per-game file for `--game <dir>`. Core test `config-cli.test.mjs:136` only checks banner + byte-identity + every key, so it stays green; add one assertion that the guide no longer opens with the old sentence and names `itch-io-kit.cfg`. Kits' committed `docs/config-guide.md` are byte-compared against this output in their own tests: they regenerate in the adaptation round (expected red there).
- `src/build/game-folder.mjs:144` (two-ROMs: `set "rom" in build-config.json`) and `:140` (rom-missing) → `set "rom" in itch-io-kit.cfg (or build-config.json for --game)`. `game-folder.test.mjs:70` pins only `/first\.fix, second\.fix.*set "rom"/`: still green.
- `src/build/release.mjs:58` and `src/tools/release/release-router.mjs:49` (release-exists: `bump the version in build-config.json`) → `bump the version (itch-io-kit.cfg)`. `release.test.mjs`: grep shows no assertion on that tail [obs]; add one.
- `src/tools/dispatcher.mjs:40` (`'build-config.json: walk, init, get, set, schema, docs'`) and `config-router.mjs:328` (`config — build-config.json`) → `the layered itch-io-kit.cfg: walk, init, get, set, where, schema, docs`.
- `src/build/doctor.mjs:250,327,473`, `version-check.mjs:5`, `config.mjs` messages: only where they are USER-VISIBLE strings that mislead; builder's judgment, but the three doctor `describe`/fail strings are visible and should name `itch-io-kit.cfg`. `doctor.test.mjs` pins check ids not these strings (spot-check: `grep -n "build-config" src/tests/unit/doctor.test.mjs`).
- `config where paths.dist` (#7.40): the printed `{root}/dist` is the raw layer value. Do NOT change `whereResolves` (`kit-config.test.mjs:67` pins the raw `'{root}/dist'`). In `config-router.mjs` `where()` (line ~207) for keys starting `paths.`, after the existing two lines add `  resolves to <rel path>` using `resolvePaths({ projectRoot: PROJECT_ROOT, raw: resolved.raw })[key.slice(6)]` made project-relative, and add `resolved` to the `--json` object. Test in `kit-config.test.mjs` next to the `where` CLI cases (line ~310): `config where paths.dist` stdout contains `resolves to itch-io-kit/dist`; `--json` has `resolved: 'itch-io-kit/dist'`; the existing `^icon = …` regex cases are unchanged (non-path keys print no extra line).
- CHANGELOG 33 vs 34 (documentarian): `CHANGELOG.md:53` says "33 doctor checks now, was 31". Real count 34 [obs: `checks.length === 34`, `doctor.test.mjs:772` pins 34 ok]. Fix the sentence to 34 and say which check was added later if the history is known (`git log` is not available to us: write "34 now").
- The "prd section-7 heading" named in #7.35 is NOT in this repo [obs: no `prd` in `src/` or `docs/`]; it belongs to the NES kit. Leave it; note in the CHANGELOG nothing about it.

### 6. Docs, after tests (documentarian) — and what must be re-measured

- `docs/technical.md:260` byte count: re-run `node bin/fixture-itch build single --game example` the way the section describes (or `build-fixture.mjs`) and record the real number (expect ~258 KB) with the date; line 267 repeats "301279 on 2026-12-16" history: update the sentence. Line 134 (GB "538 KB total HTML") and 161 ("changes the single-file output bytes") are dated observations: add "before the comment strip" rather than rewrite. Add a short paragraph in the fold section: comments are stripped from folded modules, `/*!`, `@license` and `@preserve` kept, generated markers stay, kit asset script blocks are not touched.
- `docs/kit-contract.md`: section 10 `romCheck.presses` (line 338: the default is now derived from the adapter, `DEFAULT_PRESSES` kept for back-compat, state the rule); section 2 or 12 where `--game <dir>` is described: `rom check` reads that folder's legacy `verify.*`; the electron default (line ~27 area / §17): `electron test` honours the layered `paths.game`; the `define-kit.mjs` error text at line 139 mentions `"start@60,a@60"-style`: leave. `SDK_REQUIRED_KEYS` etc. do not change.
- `docs/testing.md`: the status table (line 11) counts: record the real numbers from the verifier's run, do not invent; new browser test count; new tests per file.
- `docs/source-layout.md`: only if a file is added (none planned; `layeredPaths` goes into the existing `router-kit.mjs`).
- `src/tools/README.md`: `rom check` output location and default presses; `build all` log location; `config where` `resolves to`.
- `CHANGELOG.md`: a new top entry "Core batch (2026-12-17)" above "Core patch for the first kit". List: comment strip (Breaking-ish: every built page changes bytes, ~14% smaller; kits rebuild committed single files and drop their GAP-8/12/12b allow-lists), GAP-9, GAP-10, GAP-11, GAP-13 (output location moved: `rom check` PNGs and `build all` logs now under `<tmpdir>/<project folder>/`, not the project's `tmp/`), GAP-14, `config where` resolves line, string drift, 34 checks. Jason's voice, one-line paragraphs.
- README "Try it" commands: re-run as written (CLAUDE.md rule) after item 5; none should change.

## Verifier checks (so the builder knows the bar)

1. Walk the DoD table in `plan.md`; run `npm test` (expect 635 + new, 0 fail), `npm run test:browser` (50 + new), `npm run test:electron` (7 + 3 skipped), `npm run test:stranger` (11/11).
2. Build the fixture single file and the itch zip; `grep -c` for `one-hundred-squares|<contact-email>|<itch-user>|<placeholder>` is 0 in `index.html` of both (outside the HTML banner/notice, which hold none today).
3. `git`-free diff check: `src/` outside `src/tests/` has no NES/GB/GG word added (`grep -rniE "nes|game boy|gameboy|game gear|\bgg\b"` on the changed non-test files).
4. Mutation proofs: revert item 1 (call `stripJsComments` nowhere) → the new single-file test and fold test fail; revert the CSS → the 390 test fails; remove `paths:` in the spec → helper test fails; set `defaultPresses` back to the constant → the `one`/`two` test fails.
5. `cleanup-guards.test.mjs` (delete + scratch audits) stays green; `shell-boundary.test.mjs` stays green (no shell file imports a build file).
6. No `tmp/` created inside a scratch project by `rom check` or `build all` (the stranger step 1 already asserts `!existsSync(P('tmp'))`; extend with a post-3a assertion).

---

# HANDOFF — 12-core-batch (builder r1)

State: BUILD DONE, uncommitted, no git. All five items landed with tests. Core suites: `npm test` 644/644 (was 635), `npm run test:browser` 53 passed (was 50), `npm run test:electron` 7 passed / 3 skipped, `npm run test:stranger` 11/11 (60 s, 486 MB). Disk 7.2 GB before the stranger run.

## What landed
1. **Inliner strip (GAP-8/12/12b).** `stripJsComments(src, file)` exported from `src/build/inline.mjs`, called on the folded body after the import/export edits. Walks only token gaps; keeps `/*!`, `@license`, `@preserve`; the `// Folded by` and `// ── module` markers stay (added outside `body`). Token-equality safety net throws `InlineError` naming the file. Built fixture single file: **260241 bytes, 23 modules** (was 301263; the planner's ~258 KB estimate was a little low). Built page has none of `one-hundred-squares`, `<contact-email>`, `<itch-user>`, `<placeholder>` (grep 0). Tests: `inline.test.mjs` (2 new), `single-file.test.mjs` (1 new: sentinel text absent, re-strip changes nothing).
2. **rom check one pass.** `defaultPresses({ buttons, readmeOrder })` in `src/build/rom-check.mjs` (`DEFAULT_PRESSES` still exported). `rom-router.mjs`: schedule is `--presses` > `configuredPresses(game)` (layered `verify.romCheck.presses`, re-resolved through the `--game` folder's `build-config.json`) > `kit.romCheck.presses` > derived default. A `--game` folder with `build-config.json` plus a project `itch-io-kit.cfg` throws the both-files error (exit 1). Default `--out` is `scratchDir(PROJECT_ROOT, 'rom-check', slug)`; a second run keeps the old PNG beside itself as `.previous-<time>`. Tests in `rom-check.test.mjs` (defaultPresses, legacy presses, env/flag precedence, both-files, scratch output), `external-project.test.mjs` step 6.
3. **GAP-9.** New `layeredConfig` + `layeredPaths` exports in `src/tools/lib/router-kit.mjs` (`routerKit` uses `layeredConfig`); `electron.spec.mjs` passes `paths: layeredPaths(...)`. Tests: new `layered-paths.test.mjs` (default, rung-3, env, spec source check); `electron.test.mjs:548` regex updated.
4. **GAP-11.** `touch.css`: `.touch-root` gets `flex-wrap: wrap; align-content: flex-end`; at `max-width: 520px` `.touch-center` is `order: -1; flex: 1 0 100%; justify-content: center`. New browser describe in `touch.spec.mjs` with a synthetic pad (Select/Start centre group): 390x844 and 360x640 portrait (every box inside the viewport, >= 44 px, no overlaps) and 844x390 landscape (A and B one row). Failed before the CSS change (A past 390, a past 360), passes after.
5. **GAP-13b + drift.** `build all` log/pointer folder is `scratchDir(root, 'builds')/build-<stamp>`; the final line now prints the FULL path (`log and pointer: <abs>/ (build.log, build.json)`); stranger step 3a parses it and step 5 reads that folder (no "newest folder" guess). Strings reworded: config guide intro (`itch-io-kit.cfg` first, `build-config.json` as legacy for `--game`), `game-folder.mjs` rom-missing + two-roms, `release.mjs` + `release-router.mjs`, `dispatcher.mjs` and `config-router.mjs` help, three doctor strings. `config where paths.*` prints `  resolves to <project-relative>` and `--json` gains `resolved`; raw value untouched. Tests: `kit-config.test.mjs` (resolves-to, json, non-path key), `config-cli.test.mjs` (guide opens on itch-io-kit.cfg), `release.test.mjs`.

## Docs touched by the builder (the rest is for the documentarian)
`src/tools/README.md` (the `build all` log location only), header comments in `rom-router.mjs`, `build-all.mjs`, `build-router.mjs`, `router-kit.mjs` (the header still lists the old return shape; `layeredConfig`/`layeredPaths` exports are described in their own comments), `touch.css`.

## For the test-writer
- No test triggers the strip safety-net throw (it needs a tokenizer misread); a mocked-tokenizer or crafted regex-vs-division case would prove it can fail.
- Mutation proofs not run: revert the strip call, revert the CSS (done informally for CSS: it failed first), drop `paths:` from the spec, make `defaultPresses` the constant.
- `build all` scratch: tests leave small `build-<fake-root-name>` folders in the shared scratch root (the delete audit forbids a by-name rmSync in tests); harmless but could be tidied with a per-pid folder.
- `config where` with `--game <dir>` and a legacy file has no resolves-to test.
- `dev shots` default `tmp/shots` left alone (risk-map Q4).

## For the documentarian
- CHANGELOG entry (Jason's voice), fix "33 doctor checks" to 34 (CHANGELOG.md:53).
- `docs/technical.md:260/267`: re-measured single file is **260241 bytes** (23 modules), from `node src/tests/browser/lib/build-fixture.mjs`; add the fold paragraph about the comment strip; the 538 KB GB observation and the 301279 history are pre-strip.
- `docs/kit-contract.md`: section 10 `romCheck.presses` default is derived; `--game` legacy `verify.*` for rom check; `electron test` honours layered `paths.game`.
- `docs/testing.md`: counts above (644 unit, 53 browser, 7+3 electron, 11 stranger); new file `layered-paths.test.mjs` (also `docs/source-layout.md` tests list if it enumerates tests).
- Output moves: `rom check` PNGs and `build all` logs now under `<tmpdir>/<project folder>/`, not the project `tmp/`.

## Behaviour changes worth Jason's eye
- `rom check --game <dir>` where `<dir>` has a `build-config.json` and the project has an `itch-io-kit.cfg` is now exit 1 (both-files), consistent with `build single --game`. One existing test (`itch-screenshots-config.test.mjs`, `--game example`, which carries a legacy file) had to switch to a legacy-free game folder.
- The three kits go red until the adaptation round (allow-list hit counts, committed single files, `docs/config-guide.md`), as expected. Untouched.

---

# HANDOFF — 12-core-batch (test-writer r1)

State: TESTS DONE. Only `src/tests/**` changed (no pinned-string file touched). `npm test` 647/647 (was 644), `npm run test:browser` 55/55 (was 53). Electron/stranger not re-run (no source change; disk 6.8 GB). Mutation runner and log: `tmp/test-writer-r1/mutate.py`, `tmp/test-writer-r1/mutations.log` (each probe backs the file up, mutates, runs, restores, and `cmp`s byte-identical: all "restored identical: True").

## Tests added
- `inline.test.mjs`: (1) safety net: `stripJsComments('#!/*x\n//*/a')` throws `InlineError` ("comment strip changed the code") with `.file` set. Found by fuzzing; a hashbang line holding `/*` makes the gap scan eat past a line the tokenizer read as a `//` comment. The same shape without the hashbang strips fine. (2) positive: `/*!` banner and `@preserve` survive, sentinel docblock / trailing comments / a comment inside `${ }` go; string, template text, regex literal (with `/*` inside) untouched; `a / b / c` stays division; token stream equal.
- `touch.spec.mjs`: portrait Select/Start row sits above the d-pad and actions and is centred; landscape Select/Start stay between d-pad and actions (these two are what pin the `max-width:520px .touch-center` rule).
- `kit-config.test.mjs`: `config where paths.dist --game <dir>` reads that folder's legacy `build-config.json` (rung 2 "project (legacy build-config.json)"), prints `resolves to`, `--json` has `resolved`; without `--game` the legacy file is ignored.

## Mutation proofs (all red as expected, then restored)
| # | Mutation | Red test |
| --- | --- | --- |
| M1 | `if (!same) throw` -> `if (false)` in inline.mjs | new safety-net test (1 fail) |
| M2 | drop the `stripJsComments` call in the fold | fold strip test + built-page no-leak test (2 fail) |
| M3 | `defaultPresses` always picks `a` | defaultPresses test |
| M4 | remove `paths: layeredPaths(...)` from electron.spec | layered-paths spec-source test |
| M5 | `rom check --game` ignores the folder's legacy file | legacy-presses test AND both-files test |
| M6 | `layeredPaths` uses `raw: {}` | rung-3 test |
| M7 | drop `.touch-center` portrait rule | new portrait-row test (was NOT caught before my addition: passed 10/10) |
| M7b | drop `flex-wrap: wrap` on `.touch-root` | 3 touch.spec tests |
| M8 | `rom check` default `--out` into project `tmp/` | scratch-output test |
| M9 | drop the `resolves to` print | kit-config where test |
| M9b | `config where` ignores the `--game` legacy file for resolves-to | new --game test |
| M10 | disable the both-files `ConfigError` | rom-check both-files test |

## Caveats
- M7c: dropping only `align-content: flex-end` is NOT caught (12/12 pass). It only matters when the pad root is taller than its content; it is cosmetic in the synthetic-pad harness. Left uncovered on purpose.
- The Electron GAP-9 guard is a source-regex check (the spec cannot run without Electron); M4 proves the regex catches removal, not a runtime Electron run.
- The safety net is reachable in production only via a shebang that `foldModules` already strips, so the net is defence in depth; the test calls `stripJsComments` directly.

---

# HANDOFF — 12-core-batch (documentarian r1)

State: DOCS DONE. Edited only prose: `CHANGELOG.md` (new entry; "33 doctor checks" corrected to 34, the fixture doctor prints `34 ok`), `docs/technical.md` (comment-strip bullet, byte count, build-record path, touch wrap, rom-check scratch), `docs/kit-contract.md` (derived default presses, `--game` legacy file, both-files rule, `resolves to`, `layeredConfig`/`layeredPaths`), `docs/testing.md` (647 unit across 59 files, 55 browser), `docs/source-layout.md`, `src/tools/README.md`, `CLAUDE.md` (one status sentence).

Verified: `npm test` 647/647 (140 s); `npm run test:browser` 55 passed; fixture commands from technical.md re-run in a scratch copy under `$TMPDIR/itch-io-console-kit/doc-r1/`: doctor 34 ok, `build single` prints `260598 bytes, 23 modules`, `build check` fresh, `rom check` ok.

Discrepancy: the builder recorded 260241 bytes; the real current figure is 260598 (later edits added bytes). The docs use 260598. The `build-fixture.mjs` helper prints the same number.

Not re-run (figures quoted from the builder): `test:electron` 7 passed / 3 skipped, `test:stranger` 11/11 (60 s, 486 MB).

Left for a code change (not a docs problem): the header comment of `src/tools/lib/router-kit.mjs` still lists the old return shape (no `layeredConfig`/`layeredPaths`). Also the `rom check` slug folder under `rom-check/` printed `game` on the fixture run; not verified as the intended `<slug>` (settle: run `rom check --game example` and read the path).
