# Test ledger

One line per NES-kit test file: `file | home | what changed | assertion weakened`. Written by the builder, 2026-12-02; the test-writer extends it. "SDK" = a file of the same name under `src/tests/unit/`. Counts at hand-off: `npm test` 493 tests, 493 pass, 0 fail, 0 skipped (about 300 s on this VM; most of the time is CLI tests spawning child processes and Chromium).

| NES file | Home | What changed | Weakened |
| --- | --- | --- | --- |
| audio | SDK | Prose only (jsnes wording to "an emulator"). | none |
| display | SDK | Same numbers through an injected aspects table; added the fixture table and a no-table refusal. | none |
| fullscreen, loop, platform, png, storage | SDK | `loop` uses an inline FPS constant instead of `nes.mjs`; `storage` prefix literal neutral. | none |
| input | SDK | Key map inlined (no example config on disk). | none |
| move-aside | SDK | Already took a fake root; the default-root path is gone, one added refusal. | none |
| names, config, game-folder | SDK | Bound to the fixture schema via `namesFor/configFor(kit)`, `.nes` -> `.fix`, `4:3` -> `16:9`, example is the fixture's; `loadConfig` without `harnessRoot` is now an error (added). The README-table and `.gitignore` tests of game-folder are kit-owned and left for the kit; a role-landing test replaces the table parse. | none (two kit-file checks moved to the kit, see the line) |
| testhooks | SDK | In-file fake adapter instead of jsnes + the squares ROM. | none: the Start-changes-the-picture claim is kept on the fake |
| emulator | split | `validateAdapter` cases -> SDK `adapter.test`; `nes.mjs` constants, the jsnes adapter and mapper cases stay with the NES kit. | none for the moved cases |
| schema | kit | The NES schema's own key list; the SDK checks the key set the code reads (`define-kit.test`, `SDK_REQUIRED_KEYS`). | n/a |
| rom, apu-probe | kit | iNES header and the jsnes probe. | n/a |
| rom-check | split | SDK part (press parser, defaults, colour counts, `runRomCheck` on fake sync and async adapters, CLI on the fixture) ported; the jsnes gate schedule and mapper 30 case stay with the kit. | default press list now the SDK's `start@60,a@60`; `isOneColour` skips 0 columns unless `kit.romCheck.skipColumns` says otherwise (D7) |
| inline | SDK | `boundary` -> `roots`; the jsnes-boot fixture left with the kit (moved to `tmp/safe-to-delete/builder-r1/`); added the cross-package cases (rules 1-7 of plan 2.6), the exports-map forms, and byte-identical output through a symlinked node_modules. | none |
| single-file | SDK | Built from the fixture; committed-file scan runs on the fresh fixture build; fake browser runs the fixture (96x64, 50 fps); CSS tests cover SDK + kit sheets. | none (the `integerScale` test now uses `fitScale`, same numbers) |
| screens | SDK | Fixture pad; added the NES-pad golden (byte for byte), no-repo-link and untitled-game cases. | none |
| shell-boundary | SDK | `app.mjs` -> `boot.mjs`; added no-adapter/schema/vendor imports and boot-only-touches-the-world checks. | none |
| notices | SDK | Fixture kit; `kitFiles`/`buildNames`; added no-Select controls and the SDK NOTICE file. | none |
| dev-server | SDK (library part) | Two trees, rewrite, assets; CLI-spawn tests moved into `cli.test`/`dev` routes. The `dev serve` SIGTERM spawn test is kept in the pending note below. | none |
| doctor | SDK | Async context, `ctx.kit`, `ctx.boot`; `runBoot` on sync and async fake factories. | see `fork-a` list in `HANDOFF.md`: rom-size cut-short and no-Playwright cases are injected; `npm run doctor` dropped (kit script) |
| cleanup-guards, build-all, build-check, built-file-links, release, icon | SDK | Fixture kit copy; CLI through the fixture bin; slug/title from the fixture. | none (`built-file-links`: the repo constant became `config.harness.repoUrl`) |
| itch-zip, itch-game-listing, itch-cli | SDK | Fixture kit; per-game scene assertions now run on a table the test supplies; frame-size test added; zip lists `NOTICE.console-kit.txt` and `LICENSE.fakecore.txt`. | none |
| electron | SDK | Fixture kit; window sizes from `kit.display` with the 720/480 floors (added a 256x240 case giving the old 768x720 / 512x480); `a/an` description. | none |
| cli | SDK (rewritten) | The dispatcher factory, fixture bin, env hand-off, suite table, ledger. The npm-scripts-vs-doc checks are kit concerns and left for the kit. | n/a |
| config-cli | SDK | Fixture bin; `rom info` rows are the kit's; the committed `docs/config-guide.md` freshness check is kit-owned. | none |
| vendor | split | Generic engine tests on a fake npm package through a patched fixture kit (10 tests); the jsnes tree tests stay with the kit. | none |
| (new, SDK) | SDK | `define-kit`, `load-kit`, `verify-kit`, `fixture-adapter`, `adapter`, `boot`, `assets`, `package-exports`. | n/a |

## Test-writer part (2026-12-02)

Browser suite: the ten NES specs are carried over and run against the single file built from the fixture console (`npm run test:browser`, its `pretest` builds the fixture and checks Chromium). Added: `boot-async.spec` (2 tests), `fold.spec` (2 tests). Every `window.__nesItch`, `#nes-itch-*`, `.nes-pad`, and storage-key literal is now the neutral name. Adaptations, each a change of fact and not of claim unless a line says "narrowed":

| NES spec | Home | What changed | Narrowed |
| --- | --- | --- | --- |
| boot | SDK | 96 x 64, no 8-column skip (the fixture has no blanked edge), title "Fixture Demo" | none |
| runtime | SDK | `TITLE_FRAME` is 64 (a whole number of the title's 16-frame stripe cycle, so "no press leaves the hash alone" is still tested) | none |
| audio | SDK | The APU probe ROM and the silent example ROM do not exist for the fixture. Test 1 is now the fixture's own tone (peak above 0.02 and below 0.5). The silent control is the volume key twice (peak under 0.001, no underrun once warm). The 96 kHz ring-capacity test is unchanged | narrowed: no "ROM that makes no sound" control; the volume-off control proves the peak measures the gain |
| screens | SDK | Fixture texts; licences list has 4 entries (kit, SDK, fakecore, font); volume steps are 1, 0.5, 0 (`shell.volume` 1). The licence-text Tab stop `PRE` is gone: the fixture's licence text is short, so Chromium does not make it focusable | narrowed: the "scrolling licence text takes focus" detail is not pinned (it is Chromium behaviour on a long text) |
| keyboard | SDK | Unchanged apart from the names | none |
| layout | SDK | 3:2 picture: integer scales are 8x, 5x and 4x at 768 x 720, 512 x 480, 390 x 844 | none |
| wiring | SDK | Held key is the right arrow (the square moves, so the hash differs); fullscreenchange test 11x then 6x; the player-2 test is rewritten (the fixture has one pad): `press('start', 2)` must reach `adapter.button(2, ...)` and be refused there by name, player 1 Start leaves the title | narrowed: player 2 reaching a working second pad is not testable on a one-pad console (left for a kit with two pads) |
| config | SDK | Aspect `16:9` + `fit` at 1200 x 500 (891 x 500: `round(64 * 16/9)` = 114 per 64 high); the key-map variant is player 1 only, because the fixture adapter throws on player 2 and a map for it would raise page errors | narrowed: `keymap.player2` from the config is not exercised (left for the kit); the 7 caps replace 8 |
| itch | SDK | 4 licence expanders, repo link from the kit; the AI statement is built with `readAiStatement(dir, kit)` | none |
| dev | SDK | Routes `/__console-kit/dev-boot.mjs`, `/kit/...`, `/sdk/...`; the `dev shots` run goes through `bin/fixture-itch`; the pixel font check is now "the SDK's Press Start 2P face is declared and `load()` fetches it from the server" (the fixture theme uses a system font) | none |
| (new) boot-async | SDK | A built file whose `createAdapter` returns a Promise (600 ms): no hooks while pending, then boots, runs, picture changes; and one that rejects: the message is shown in `#console-kit-error`, no hooks | n/a |
| (new) fold | SDK | `import.meta` in a folded module runs in Chromium and its `url` is the page's; a native module script with top-level `await` runs but the fold refuses it | n/a |

Waits on the first frames after a fresh page now carry `{ timeout: LOOP_WAIT_MS }` in every spec (30 s). The NES copy set it only on some: with the macOS screen locked (see the Electron note) Chromium holds back the first animation frame for up to about 30 s, and the default 5 s poll failed `screens` "about key" in this VM. Nothing else about those polls changed.

Electron suite (`src/tests/electron/electron.spec.mjs`, 9 tests: boot, save, links, folder, single instance, and a zip check per target: mac-arm64, mac-x64, win-x64, win-arm64). Only the host's zip (mac-arm64) is built by `pretest:electron` (about 35 s, from the fixture); the other three zip checks skip by name ("not built"). Result: 6 passed, 3 skipped, 0 failed (3.9 m; each launch waits about 30 s for the first animation frame in this VM).

**Electron `links` (was intermittent in the NES copy, failed twice in the builder's run).** Cause isolated, it is the machine. `ioreg -n Root -d1` reports `CGSSessionScreenIsLocked = Yes` in this VM. A probe (`tmp/test-writer-r1/raf-probe.mjs`) launched the fixture app and counted `requestAnimationFrame` callbacks per second: the first callback arrives about 30 s after the window opens, then exactly 61 per second. Playwright's `locator.click()` waits for the target to be "stable" (same box on two consecutive animation frames), so a click made right after launch waits out its own 30 s timeout with "waiting for element to be visible, enabled and stable" although the page is fine; whether it passes depends on how long the earlier steps happened to take. What changed: before the click `links` calls `animationFramesFlowing(page)`, which waits (up to 90 s) for two animation frames and fails with a message naming the cause if none come; the click itself is unchanged (no `force`, actionability checks stay on) and the test still has to see the click reach the stubbed `shell.openExternal` with the repository URL, a second `https:` navigation reach it, `file:` reach nothing, no second window, and the window stay on the game. The Playwright test timeout went from 120 s to 180 s to cover the wait. Nothing the test asserts was weakened. Result: 3 of 3 passes in isolation after the change (before: failed twice in the builder's run).

Seam and contract tests added by the test-writer (unit, `src/tests/unit/`):

| File | What it pins |
| --- | --- |
| theme-contract | Every `--ui-*` the SDK reads is on the contract list; the fixture theme sets all 16 with values; removing any one is reported by name; the SDK ships no theme and sets no `--ui-*` itself |
| inline (extended) | Top-level `await` refused (five forms) and allowed where legal (four forms); the folded code of a top-level await does not parse (why) |
| doctor (extended) | `config-keymap` ok line uses the kit's button count |

Not carried or not testable here: a docs-contract test (the documentarian's `docs/` was being written at the same time; once `docs/kit-contract.md` is final, a test can check that every key of `define-kit`'s required shape appears in it); the kit-side tests listed as "left for the kit" above.
