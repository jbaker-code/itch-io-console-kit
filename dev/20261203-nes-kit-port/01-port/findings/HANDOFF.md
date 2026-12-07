# HANDOFF, 01-port (builder r1, 2026-12-03)

## TLDR

The real NES kit (`../itch-io-nes-kit`) now stands on `@codercowboy/console-kit` by `file:../itch-io-console-kit`, and builds the same game as the rewired copy: the single file is byte-identical to a fresh build of `tmp/nes-kit-copy` (sha256 `12157315…a217`, 1057734 bytes, 58 modules), and the frame hash matches at 24 of 24 checkpoints against both the copy's build and the kit's own pre-rewire build. 78 entries (172 files) moved to the kit's `tmp/safe-to-delete/port-removed/`, 6 new entries and 37 changed files came over from the copy (each old file saved in `port-replaced/`), nothing deleted. All four leftovers are fixed: the dependency path, the docs, the test helpers (3 now imported from the SDK, 3 kept for a stated reason) and the scratch rule (11 files, everything under `<tmpdir>/itch-io-nes-kit/`). Suites: unit 109 of 109, browser 37 of 37, Electron 9 of 9 on all four freshly built zips, the last runs after `npm run build`.

## Definition of Done, row by row

| Claim | Artifact | Check, and what it gave |
| --- | --- | --- |
| The kit stands on the SDK | `../itch-io-nes-kit/package.json`, `node_modules/@codercowboy/console-kit` | `"@codercowboy/console-kit": "file:../itch-io-console-kit"`; `npm install` exit 0 (twice, the second as the README's install step); `node_modules/@codercowboy/console-kit -> ../../../itch-io-console-kit`, `readlink -f` gives `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit`; `npm ls --depth=0` lists `@codercowboy/console-kit@0.1.0 -> ./../itch-io-console-kit`. `kit.test.mjs` pins both |
| Source matches the copy apart from explained differences | `findings/port-diff.md`, `diff-before.txt`, `diff-after.txt` | before: 123 lines; after: 30 lines, every one explained in `port-diff.md` |
| Nothing deleted | kit's `tmp/safe-to-delete/port-removed/` | 172 files, same relative paths (`port-moved-files.txt`); with `bin/nes-itch`'s old bash shim (in `port-replaced/`) that is phase 03's 173. Also kept: `port-replaced/` (37), `port-helpers/` (3 helper copies + the emptied `src/tests/lib`), `port-lock/` (the copy's lock), `stale-zips/` (the 4 pre-rewire zips), `single-file/`, `itch-io/`, `electron/` (outputs the builds moved aside), `mutation-check/` (the png-decode copy used to see the new guard go red). No `rm` |
| Leftovers 2 to 4 fixed | the kit's docs, test helpers, scratch paths | docs: `check-links.mjs` 69 links, 0 broken; the paths no file backs are listed and explained in `port-diff.md`. Helpers: below. Scratch: `findings/inventory.md`, every grep hit is a comment or a cleanup guard |
| Same game | `dist/single-file/one-hundred-squares.html`, `dist/itch-io/one-hundred-squares-html5.zip` | `npm run build:single` exit 0 (1057734 bytes, 58 modules), `build:check` fresh, `build:itch` exit 0, `node bin/nes-itch itch verify` 5 of 5. ROM byte-identical (349548 base64 chars), 37 jsnes modules identical. Against the copy: `cmp` identical, `frame-parity` 24 of 24 and DOM identical. Against the pre-rewire build: `output-diff` 13 "other" segments, 0 unexplained (same as phase 03), `frame-parity` 24 of 24, DOM identical. Itch zip sha256 `b866682a…d802`, the same after `npm run build` rebuilt it |
| Unit suite | `npm test` | 109 tests, 109 pass, 0 fail, 0 skipped (the copy's 108 plus the new helper guard) |
| Browser suite | `npm run test:browser` | 37 passed, twice (1.5 min, then 1.1 min after `npm run build`) |
| Electron suite | `npm run test:electron` | first full run 8 of 9 (`folder` timed out launching Electron, see Caveats); `folder` alone passed; full re-run 9 of 9 (2.9 min); after `npm run build` rebuilt the mac zips, 9 of 9 again (2.3 min) |
| Scratch lands where it should | `$TMPDIR` listings | no new `console-kit*`, `nes-harness*` or `nes-*` entry after any run; everything under `$TMPDIR/itch-io-nes-kit/` (`inventory.md`) |
| The kit's docs are current | `README.md`, `CLAUDE.md`, `docs/*.md` | links 0 broken; the README install block run as written (below); `CLAUDE.md` describes the SDK-based kit, the port and the scratch rule |

## Leftover 3, the test helpers

| Helper | Decision |
| --- | --- |
| `src/tests/lib/png-decode.mjs` | byte copy of the SDK's: `rom-check.test.mjs` imports `@codercowboy/console-kit/tests/lib/png-decode.mjs`, the copy moved aside |
| `src/tests/browser/lib/check-chromium.mjs` | byte copy: `pretest:browser` runs `node node_modules/@codercowboy/console-kit/src/tests/browser/lib/check-chromium.mjs` (what the GB kit does; a script path, not an import, so it goes through the link rather than the exports map) |
| `src/tests/browser/lib/cross-origin.mjs` | an older copy; the SDK's has since gained `sandbox` and `gameHeaders` (S7) with the old behaviour as the default. `itch.spec.mjs` imports the SDK's, as the GB kit does |
| `src/tests/browser/lib/env.mjs` | kept: names this kit's root, slug and built file (the SDK's defaults to its fixture kit) |
| `src/tests/browser/lib/page.mjs` | kept: `TITLE_FRAME` is 500 for this game (the SDK's 64 suits its fixture), and it imports this kit's `env.mjs` |
| `src/tests/browser/lib/variants.mjs` | kept: builds variants of this kit's example through this kit's manifest and `env.mjs` |
| the two `playwright.config.mjs` | kept: `testDir` is this kit's specs |

A new test in `kit.test.mjs` fails when any test helper (not a spec, since specs bind to this kit's `lib/` by relative import, and `keyboard.spec.mjs` is word for word the SDK's) is a byte copy of the SDK's. Seen red with `png-decode.mjs` put back, green without.

## Commands and results (all 2026-12-03, in order)

From the SDK project root unless it says the kit (`cd ../itch-io-nes-kit`):

1. `node dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/tools/manifest.mjs ../itch-io-nes-kit <scratch>` → 1095 lines, identical to phase 01's manifest (the kit had not changed).
2. `diff -rq ../itch-io-nes-kit tmp/nes-kit-copy -x node_modules -x tmp -x dev -x dist -x .git -x .claude` → 123 lines.
3. `node dev/20261203-nes-kit-port/01-port/tools/port.mjs --kit ../itch-io-nes-kit --copy tmp/nes-kit-copy --aside tmp/safe-to-delete/port-removed --replaced tmp/safe-to-delete/port-replaced --keep releases,.DS_Store` (dry run, then `--apply`) → 78 move, 6 new, 37 copy, exit 0.
4. Kit: edit `package.json`, `npm install` → exit 0 but a stale `"../.."` entry from the copy's lock; moved that lock aside, restored the kit's own pre-port lock, `npm install` → exit 0, clean lock.
5. Kit: old zips moved to `tmp/safe-to-delete/stale-zips/`; `npm run build:single` → exit 0.
6. `node dev/20261203-nes-kit-port/01-port/tools/build-single-to.mjs --sdk . --kit tmp/nes-kit-copy --game example --out <scratch>/copy-build.html` → 1057734 bytes, same sha256 as the kit's; `cmp` identical.
7. `node dev/20261203-nes-kit-port/01-port/tools/frame-parity.mjs <copy-build> <kit build>` → exit 0, 24 of 24, DOM identical; same against the pre-rewire build (copied to a `.html` name, Chromium will not open the move-aside name as a page) → exit 0, 24 of 24. `output-diff.mjs` (03's) against both: see `output-diff-vs-*.txt`.
8. Kit: `npm run build:check` → fresh; `npm run build:itch` → exit 0; `node bin/nes-itch itch verify` → 5 of 5, exit 0.
9. Kit: `npm test` → first run 108 of 109 (the new guard caught `keyboard.spec.mjs`, a spec identical to the SDK's; the guard was narrowed to helpers, with the reason in the test), then 109 of 109; again after the doc edits, 109 of 109.
10. Kit: `npm run test:browser` → 37 passed.
11. Kit: `npm run build:electron:mac` → exit 0 (115.1 MB, 119.3 MB); `npm run build:electron:win` → exit 0 (151.1 MB, 149.0 MB), with the build's own warning that the Windows zips were built on macOS and not run.
12. Kit: `npm run test:electron` → 8 passed, 1 failed (`folder`, `electron.launch` timeout); `npx playwright test --config src/tests/electron/playwright.config.mjs -g folder` → 6 passed (it also matched the `save` test and the four zip tests); full `npm run test:electron` → 9 passed (2.9 min).
13. Kit: `node bin/nes-itch doctor --game <scratch folder with only squares.nes>` → 22 ok, 6 warnings, 1 skip (README said 20 ok, fixed); `node bin/nes-itch build single --game <same> --out <scratch>` → exit 0.
14. Kit, the README install block: `npm install` → exit 0; `npx playwright install chromium` → exit 0; `npm run build` → exit 0, 54.8 s, every output listed, log in `tmp/builds/build-20261203-115409/`. (`git clone` not run: no `git`, and the folder exists.)
15. `node dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs README.md CLAUDE.md docs/*.md game/README.md src/tests/browser/TESTS.md` (in the kit) → 69 links, 0 broken.
16. Kit, after `npm run build`: `npm run test:electron` → 9 passed (2.3 min); `npm run test:browser` → 37 passed (1.1 min).

`df -h /System/Volumes/Data` was checked before every browser run, Electron build and Electron run: never under 9.0 GB free.

## Caveats and what is not claimed

- **The Windows zips were built on macOS and never run.** The Electron suite reads them (structure, `app.asar`, README, licences), it does not launch them.
- **The Electron `folder` test failed once** on its first full run: `electron.launch` timed out at 60 s with GPU init errors (`GLDisplayEGL::Initialize failed`, "Network service crashed"), on the locked-screen VM. It passed alone and in the next two full runs. Phase 01 named `links` as the known flake; this one is new but looks like the same family (a slow first launch), not the scratch change: the run before it and after it used the same scratch paths.
- **The scratch change in the SDK's own `electron.spec.mjs` was never run** (its phase 01 handoff says so). This round ran the kit's copy of that pattern for real (9 of 9), which is evidence for the pattern, not a run of the SDK's file.
- `output-diff.mjs` (03's tool) reports one "changed" segment (`texts`, the licences key) for two byte-identical files, because it applies the old-to-neutral rename to the baseline side. That is the tool, not the build: `cmp` says identical.
- A stranger's fresh clone cannot `npm install` without the SDK beside it, and the two tooling `file:` links were already there before this round (`questions.md` 1).
- Not done, outside the boundary: the GB kit's unit-test scratch cleanup guards (`inventory.md`, `questions.md` 2).
- The README's "about 85 seconds with `--os all`" and "~75 seconds for all four zips" timings were not re-measured (the mac-only `npm run build` took 54.8 s).

## Anything left

Jason commits the kit. `tmp/safe-to-delete/` in the kit holds everything moved aside (about 770 MB: 535 MB of pre-rewire zips in `stale-zips/` and 234 MB of the two mac zips `npm run build` replaced, in `electron/`); clear it when happy.
