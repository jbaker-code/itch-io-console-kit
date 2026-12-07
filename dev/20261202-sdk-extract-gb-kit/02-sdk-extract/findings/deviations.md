# Deviations from the design and the build plan

Written by the builder, 2026-12-02. Each entry: what, why, effect on phase 03 (the NES copy rewire) where there is one. R4 in the build plan listed the intended drift; the entries marked (R4) are those.

**D1. `display.mjs` takes an aspects table (plan 2.3).** As planned. No default aspect inside the module. NES table is `{ '8:7': null, '4:3': 4/3 }`; the numbers the old tests pinned are unchanged (`display.test`). (R4)

**D2. Pad geometry is data (plan 2.4).** As planned. The NES pad object exists only as test data; `controllerSvg(NES_PLAYER1, NES_PAD)` equals the NES kit's old output byte for byte (golden in `src/tests/fixtures/nes-pad.mjs`, test in `screens.test`). The class `nes-pad` becomes whatever `pad.className` says, so the NES kit keeps it and styles it in its theme. (R4)

**D3. `@font-face` moved out of the theme into the SDK's `styles/font.css`.** As planned (D9). The NES `theme-nes.css` must drop its `@font-face` in phase 03 or the font is declared twice; and `inlineCssUrls` accepts a `url()` into the SDK's or the kit's `src/assets/`. (R4)

**D4. `boot` is async-tolerant, not a Promise API.** `boot()` is an `async function` that awaits only a thenable, so a synchronous adapter boots in the same tick (`boot.test` proves it). An optional `win` argument (default `window`) was added so `boot` can run against a fake window; `boot` reads the document through it. The page reads `window.document`, so a fake `window` for the vm tests needs `window.document` set (the NES single-file test's fake did not have it; `single-file.test` now does).

**D5. `move-aside.mjs` has no default root.** As planned. `moveAside(..., { root })` throws without it.

**D6. Config engine is a factory.** `createConfigEngine(schema, { romExtensions })` / `configFor(kit)`; `names.mjs` and `config-walk.mjs` likewise (`namesFor`, `walkFor`). `romExtensions` is needed because `titleFromRom` and the ROM scan stripped `.nes`.

**D7. ROM check knobs come from the kit.** `runRomCheck` is async (adapters may be). `isOneColour(rgba, width, skipColumns = 0)`: the NES skipped 8 columns because the PPU blanks them; that is now `kit.romCheck.skipColumns` (the NES kit must set 8 to keep today's doctor and `rom check` behaviour). The default press list is `kit.romCheck.presses`, falling back to `start@60,a@60`; the NES one was tuned to One Hundred Squares' menus and belongs to the NES kit. New optional manifest field `romCheck: { presses?, skipColumns? }` (not in the plan).

**D8. Doctor.** As R9 planned: `gatherContext` is async and precomputes `ctx.boot`; checks stay synchronous. `describe` of two checks is a function of `ctx` (`describeOf`), so `doctor list` still says "valid iNES header" for a kit whose `rom.headerName` is "iNES". `ctx.boot` missing in a hand-built ctx is a failed boot with a clear message, not a crash. (R4)

**D9. Optional manifest fields added beyond the plan:** `command` (default `<id>-itch`, overridden by the loader with the real command so engines read `kit.command`), `licence` (the kit's own licence name for the about screen, default `Apache-2.0`), `romCheck` (D7), `rom.infoRows(header)` (optional; `rom info` prints a generic header/variant/size listing unless the kit supplies its own rows), `shell.fallbackIcon`, `itch.scenes`, `emulator.versionFile` default null. All have defaults, so the plan's minimal manifest is valid.

**D10. The SDK's own licence travels with every build.** The SDK's code is in every single file and the SDK is Apache-2.0, so: the about screen's licence list is `harness` (the kit), `sdk`, the emulator, `font`; the HTML licence comment carries the SDK NOTICE as well; every zip carries `NOTICE.console-kit.txt` (the SDK's NOTICE) next to the kit's `LICENSE.txt` and `NOTICE.txt`, and the game folder may not use that name. The plan did not mention this; I judged Apache-2.0's NOTICE condition requires it. Phase 03 sees one more licence entry, one more file in each zip, and an extra README sentence naming it. (R4)

**D11. Dev server.** Implemented as planned (R12 fallback not needed): `/kit/<path>` serves `<kit root>/src/<path>` with the kit's `@codercowboy/console-kit/...` imports rewritten to `/sdk/...` through the same exports map the inliner reads; `/sdk/<path>` is the SDK's `src`; `/styles/<f>` merges both style folders; the ROM is `/rom` (was `/rom.nes`); asset routes under `/__console-kit/`.

**D12. Itch frame.** As planned: `frameSize` argument; picture fitted into the 384x360 (cover) and 512x480 (social) boxes by scale. For 256x240 that gives exactly the old sizes. Listing template placeholders `<emulator>` and `<picture-size>` are filled from the kit.

**D13. Vendor suite.** `kit.vendor` spec as planned; with `vendor: null` both verbs refuse politely (exit 1). The licence file is copied under its own base name. Tests use a patched copy of the fixture kit (the fixture ships `vendor: null`) because a pinned fake emulator in the fixture's `package.json` would fail the doctor's `dev-deps` check.

**D14. Storage prefix.** `boot({ storagePrefix })`, default `console-kit`; the NES kit passes `nes-itch` to keep players' saved volume. (R4)

**D15. Optional tooling resolution.** `importFromKit(kit, specifier, { from })` tries `from`, then the kit, then the SDK; `importAsar(kit)` looks from electron-builder first (plan 3.4). Known limit: `src/tests/browser/lib/page.mjs` (used by `itch-images`/`itch-verify`) imports `@playwright/test` statically, so it resolves from the SDK's real path; with a `file:`-linked SDK that is this repo's `node_modules`, with an installed SDK it is the kit's. Not worth a dynamic import now; the doctor prints which Chromium it found.

**D16. `npm` links `file:` dependencies (R5 settled).** Observed with npm 11.20: `npm install file:<repo>` makes a symlink (`package-exports.test`). `import.meta.dirname` resolves through it, so `SDK_ROOT` is right.

**D17. Top-level `await` in folded modules (R3).** Still unsupported by the inliner (each module is a plain arrow function); not changed. A kit that needs a wasm core should use S11 (script and binary assets) and keep the glue out of the fold, or initialise inside the async `createAdapter`.

**D18. Fixture-only additions the plan did not list:** `src/tests/lib/fixture-kit.mjs` (copy a fixture kit to `os.tmpdir()` with a `node_modules/@codercowboy/console-kit` link), `fixtures/nes-pad.mjs` (the one place `NES` appears in `src/`), asset pair `fixtures/console/src/assets/` whose bytes tint the fixture picture.

**D19. Naming grep.** `grep -rniE 'nes-itch|nesitch|jsnes|nes-harness' src/ package.json` and `grep -rnE '\biNES\b|\bNES\b|\.nes\b' src/` print only the files `carve-ledger.md` lists as deliberate; see the end of `HANDOFF.md` for the exact output at hand-off.

## Test-writer additions (2026-12-02)

**D20. Top-level `await` is now refused by the inliner.** Defect found by the documentarian: a module with a top-level `await` folded without error and the emitted single file did not parse (the fold wraps each module in a plain arrow function). Fix, small and local, in `src/build/inline.mjs`: an `await` token at brace/paren depth 0 that is not a property (`o.await`) and has no `async` earlier in the same statement (a braceless `const f = async () => await g()` is legal) is an `InlineError` naming file and line: "top-level await is not supported in the single file ...". Pinned by `inline.test` (`refuses: toplevel-await`, plus a table of five refused forms and four allowed forms) and `fold.spec` (a native module script with top-level `await` does run in Chromium, so the refusal is the fold's limit, and the fold refuses the same code). Supersedes D17's "unsupported" (it now fails loudly instead of at runtime).

**D21. `import.meta` is supported, not refused; build-plan 2.6 and section 10 R3 were wrong.** The app's folded code is emitted in `<script type="module">`, where `import.meta` parses and runs. Observed in Chromium (`fold.spec`): `import.meta.url` is the PAGE's address (a folded module has no file of its own), and `import.meta.dirname` / `import.meta.filename` are undefined. So the fold keeps it verbatim (the unit test `import.meta is allowed ... kept verbatim` already pinned that) and it is a trap rather than an error: a kit must not use it to find files in code that is folded into the page. No source change. Documentation should say "supported, but `url` is the page's".

**D22. The doctor's `config-keymap` ok line said "all eight buttons".** Fix in `src/build/doctor.mjs`: the count is `ctx.kit.schema.BUTTONS.length` (fixture: 7). Pinned by `doctor.test` (`config-keymap: the button count in the ok line is the kit's`).

**D23. Test infrastructure changes (no SDK source).** (a) `src/tests/browser/lib/build-fixture.mjs` refreshes the scratch copy of the fixture kit in place (overwrite, no delete: `cleanup-guards.test` forbids any `rmSync` of a fixed folder under `src/`, and a rename-aside left a whole 230 MB copy per run). The only thing that piles up is the old Electron zip that `electron build` moves aside inside the scratch copy (about 115 MB per Electron run, under `<tmpdir>/console-kit/fixture-kit/tmp/safe-to-delete/`); clear it by hand. (b) `TITLE_FRAME` in `lib/page.mjs` is 64 (a whole number of the fixture title's 16-frame stripe cycle). (c) Waits on the first frames in the specs use `LOOP_WAIT_MS` (see the test ledger, Electron `links` and the browser section).
