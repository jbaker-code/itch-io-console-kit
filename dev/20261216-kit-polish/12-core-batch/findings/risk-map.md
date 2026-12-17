# Risk map — 12-core-batch (planner r1)

[obs] = run or read now; [inf] = inferred; (unverified: cmd) = settle with the command. Item numbers are HANDOFF.md's.

## Headline: blast radius of the inliner comment strip (item 1)

**Verdict: safe, general mechanism, no scoped fallback needed.** Evidence:

| Question | Answer | Evidence |
| --- | --- | --- |
| Does any core test pin the single-file byte count? | No. Only prose pins it: `docs/technical.md:260` (301263) and `:267` (301279 history). | grep of `src/tests` for 5-6 digit lengths and `bytes`: only `build-check.test.mjs:110` which matches `\d+ bytes` by regex [obs] |
| Does any test grep a built page/zip for a COMMENT? | None positively. The whole-page no-network scan (`single-file.test.mjs:226`) and stranger step 4 scan comments too, so removing comments can only remove hits. Stranger step 4 scans only the embedded config block of `.html`, so core never asserted the leak: the new test adds that. | read [obs] |
| Does any test depend on the generated markers? | One: `inline.test.mjs:46` counts `// ── module ` == 5. Markers are added by `foldModules` OUTSIDE the module body, so stripping the body leaves them (item 1 keeps them). | read [obs] |
| Does shipped source rely on a surviving comment (sourceURL, sourceMappingURL, `@license`, `@preserve`, `/*!`, conditional comments)? | No, in core `src/` and in all three kits' `src/` and `vendor/`. The GG/NES vendored JS (jsnes ~900 comments) carries no `@license`/`/*!`; their licences ship via `LICENSE.*.txt` + the HTML licence comment + about screen, none of which is a JS comment. The strip still KEEPS `/*!`, `@license`, `@preserve` blocks so a future vendored file with a banner is safe. | grep [obs] |
| `<<console-kit:css>>`-style markers in JS? | None; those are HTML-template tokens expanded by `expandTemplate`, not JS comments. HTML banner/notice comments and CSS `/* ── label */` headers are not JS and are not touched. | read [obs] |
| Does stripping change behaviour? | Token stream identical before/after on the real built page; syntax check clean; all 50 browser specs pass against a stripped copy of the real fixture page. | probe `tmp/planning-r1/probe-strip2.mjs`, browser run [obs] |
| Size effect | 301263 → ~258367 bytes (-14%, 110493 → 67597 bytes of module script). The builder's real number replaces this. | probe [obs, estimate: the real fold also strips non-banner comment lines in kit code] |
| Other consumers of `foldModules`? | Only `single-file.mjs:184`. The dev server serves modules separately and is unaffected. | grep [obs] |

### What can still go wrong (and the guard)

- **R1. Regex-vs-division misread.** The tokenizer decides regex vs `/` by the previous token (`REGEX_AFTER_PUNCT` heuristic). It is the same heuristic the fold already trusts, but a strip makes a misread silent where the fold made it loud. Guard: token-sequence equality check after the strip, throwing `InlineError` naming the file (item 1). Remaining risk: a kit file with a pattern the heuristic misreads at BOTH passes identically (e.g. `a++ / 2`); then the check passes and the code is correct anyway because the same tokens are kept. Low.
- **R2. Whitespace pass over template literals.** A naive trailing-space / blank-line collapse on the whole body rewrites multi-line template strings (shell screens and notices use them). My first probe did this and only passed by luck. Guard: normalise whitespace ONLY inside gaps between tokens (item 1 spells it out); the test-writer adds a case with a multi-line template holding trailing spaces and a blank-line run, asserting it is byte-identical after the strip.
- **R3. ASI.** `return /*\n*/ x`, `a /*\n*/ ++b`. Guard: a block comment holding a newline becomes `"\n"`, one without becomes a space; unit cases listed.
- **R4. Line numbers in diagnostics.** The strip runs on the post-edit body AFTER `scanModule`, so inline errors keep real `file:line`. Runtime stack traces in a built page now point at stripped lines (before, they pointed at a fold that was already shifted); nothing in the repo parses them. (unverified: `grep -rn "folded.js\|:\\d+:\\d+" src/tests` for any pinned stack line; I saw none.)
- **R5-bis. The kits go red until adapted.** Expected and out of scope (plan.md): kit stranger allow-lists pin exactly 1 line each for GAP-8 and GAP-12 plus `GAP12_LINE`; the GB/GG `kit-build.test.mjs` "page names no URL it could load" test allows one `https://` match; with zero matches the "pins a hit count" assertions fail. Their committed `dist/single-file/*.html`, itch zips and `build check` are stale (one rebuild). Message for the adaptation round: drop the allow-lists, regenerate `docs/config-guide.md`, rebuild committed outputs.
- **R-license.** Stripping vendored source comments is a licence question only if a file carries a notice that must travel in source. None does today; the keep rule covers `/*!` and `@license`/`@preserve`. (unverified for FUTURE vendored emulators: `vendor update` copies the package's files verbatim, so a Apache NOTICE-in-header would be a `/** … */` without those tags; the kit's `LICENSE.*.txt` ships regardless.) Ask Jason if he wants the keep rule widened to any block comment containing "Copyright" (cheap; I did not add it because no source in the three kits needs it).

## Collisions and ordering hazards

- **C1. One file, three items.** GAP-10, 13 (rom half), 14 all edit `rom-router.mjs` and `rom-check.test.mjs`. Do them together (item 2). GAP-13's other half (`build-all.mjs`) and the strings (item 5) touch `build-router.mjs`/`config-router.mjs`/docs: do after item 2.
- **C2. Docs overlap.** `docs/kit-contract.md` §10 (presses) is edited by items 2a and 2b; `technical.md` by items 1 and 5; `testing.md` counts last. Documentarian goes after ALL builds, as planned.
- **C3. `DEFAULT_PRESSES` is public API.** The NES kit imports it. Keep export and value; derive in a new function (call 3).
- **C4. `layeredPaths` placement.** `router-kit.mjs` top-level `await`s nothing but imports `loadKit`; importing it from the spec pulls `child_process` etc. Harmless. Alternative if the builder dislikes it: pass the already-resolved game folder from the router via `CONSOLE_KIT_GAME` when no flag is given. That does NOT fix the spec being run directly by Playwright (`pretest:electron` path), so the helper is the better fix.

## Per-item risks

- **Item 2a (GAP-14).** `readmeOrder` could list `select` before the action button (a console with Select first). The rule "first non-direction, non-start" would pick `select`. Current three kits are fine (NES `a,b,start,select`; GG `one,two,start`; fixture `a,b,start`; GB (unverified: `grep readmeOrder itch-io-gameboy-kit/src/console.mjs`) presumably `a,b,start,select`). Cheap hardening if wanted: skip names the kit pad maps as menu keys, but "select"/"pause" are console words, so I did NOT plan it. The user can always set `romCheck.presses`.
- **Item 2b (GAP-10).** New throw path: a `--game <dir>` with a legacy file plus a project `itch-io-kit.cfg` now fails `rom check` with the both-files error where it ran before. Consistent with the other verbs but a behaviour change: say so in the CHANGELOG.
- **Item 2c / 5a (GAP-13) output location moves.** Anyone (or any kit doc) that looks for `tmp/rom-check/<slug>/` or `tmp/builds/` breaks: the three kits' READMEs say "writes full logs to tmp/builds/" (GG README, [obs] from its gap note) and NES/GB kit tests may read `tmp/rom-check`: (unverified: `grep -rn "tmp/rom-check\|tmp/builds" itch-io-*kit --include=*.mjs --include=*.md` outside `dev/`). Breaking-ish; CHANGELOG entry required. Scratch root is shared by projects with the same folder name and, for projects that LIVE under `os.tmpdir()` (every test and the stranger suite), by the top folder: `scratchRoot(P)` for a stranger project is `<tmp>/itch-io-console-kit/`, so `builds/` is shared across stranger runs and `readdirSync(...).sort().pop()` in `stranger.test.mjs:154` may select another run's folder. Mitigation in the plan: read the log path from `build all`'s output. A second mitigation if wanted: put the project's own folder name in the path (`scratchDir(root,'builds',<basename of root>)`), builder's call.
- **Item 3 (GAP-9).** Low. `layeredPaths` must apply the SAME `legacyFiles` the router passes, or a legacy-config project resolves differently in the spec vs the CLI.
- **Item 4 (GAP-11).** The wrap puts the Select/Start row above the d-pad in portrait; on short viewports (≤ ~560 px tall) the pad covers more of the game. Visual only; kits' `touch.spec` pin "A not left of B, A right-most, 44 px visible" loosely and strict order only in landscape (NES/GB/GG notes), so they should stay green: (unverified: each kit's `touch.spec` after adapting). The SDK's own test must create the synthetic NES-shaped pad itself because the fixture has no `center` group; do not change the fixture adapter (many tests depend on its button set).
- **Item 5b (strings).** Kit tests compare `docs/config-guide.md` byte-for-byte with `config docs` output and pin some strings (NES: `schema.test.mjs`). They go red until regenerated in the adaptation round. In core, `config-cli.test.mjs:136`, `game-folder.test.mjs:70`, `kit-config.test.mjs:67` pin only fragments (checked [obs]); the `where` raw value is pinned, so the resolved path is ADDED as a line, never replaces the value.

## Questions for Jason (planner defaults chosen; builder proceeds with the default unless told)

1. **Q1. Keep the `// Folded by …` / `// ── module N: <path>` marker comments in the page?** Default: keep (test + view-source help; they name kit-relative paths only). Drop = also change `inline.test.mjs:46`.
2. **Q2. Strip CSS comments too?** Default: no (not in the gap list; the generated `/* ── label */` headers are intentional). Saves a few KB; no sentinel text lives in core CSS [obs].
3. **Q3. `rom check --game <dir>` with both a legacy file and a project cfg:** default = throw the both-files error (consistent with `build single`, `doctor`, `config get`). Alternative = fall back silently to project settings.
4. **Q4. Also move `dev shots` (`tmp/shots`) to scratch?** Default: no, it is an output the user opens and has `--out`; the gap list names only `rom check` and `build all`.
5. **Q5. GAP-14 rule:** default = `start` then the first `readmeOrder` name that is not a direction and not `start`. Confirm no console you plan to add lists `select`/`pause` ahead of its action button.
6. **Q6. Wording** for the drifted strings: default = name `itch-io-kit.cfg` first, `build-config.json` only as "legacy, for `--game <dir>`".

## Honest unknowns

- The ~258 KB size is an estimate from the probe on the built fixture page, not from the finished fold; the builder's `build single` output is the number to record.
- I did not run the stripped fold through `npm test` (cannot edit core): I expect no failure from item 1 beyond new tests, based on the grep above. Settle: run `npm test` right after item 1.
- Electron: `npm run test:electron` ran only the mac-arm64 zip (3 skipped, as before). The asar test compares the shipped single file with the one in `dist/`, both from the same build, so the strip cannot desync them.
- GAP-11 numbers (172 + 124 + 140 + padding) are arithmetic from the CSS plus the NES kit's measured 6 px overhang, not my own browser measurement (the fixture has no centre group). The new test measures it.
- Baseline counts above are from my runs today; the stranger and electron suites wrote only under `os.tmpdir()`.
