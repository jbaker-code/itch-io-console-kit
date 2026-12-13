# GB kit Phase 2: verifier verdict

Overall: **PASS**. No kit defects. Kit source not modified. `npm install` regenerated package-lock.json (expected, uncommitted). No tarball left in the kit repo.

Smoke scratch (clean up later): `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T//itch-io-gameboy-kit/smoke-20261212-163129/` (contains my-gb-game/, bare/, the packed tgz). Free disk before install: 14 GiB.

## 1. Lockfile resync: PASS
- Root deps: SDK (git+https), @playwright/test 1.65.0, electron 45.0.0, electron-builder 25.1.8. devDependencies = {} .
- The three tooling packages carry no dev flag. Zero claude-tpm / jason-code / codercowboy matches in the lock.
- SDK resolved: git+ssh://git@github.com/jbaker-code/itch-io-console-kit.git#e347b26c6bafd98275c64f716df60b9b500fc52a

## 2. Build + tests: PASS
npm run build ok. npm test: tests 151, pass 151, fail 0, cancelled 0, skipped 0.

## 3. Markdown links: PASS (no tool)
No link-check tool found. Scan of README.md, docs/*.md, game/README.md: 67 relative links, 0 broken (file existence only).

## 4. External-consumer smoke: PASS
- npm pack --dry-run (59 files, 165.1 kB) vendor list: src/vendor/binjgb/binjgb.js (13.0 kB), binjgb.wasm (88.7 kB), LICENSE, VERSION. **binjgb ships: YES.** Installed consumer copy has all four under node_modules/@jbaker-code/itch-io-gameboy-kit/src/vendor/binjgb/.
- Tarball install (npm pack to scratch, npm install --save-dev <tgz>): .bin/gb-itch present; @playwright/test, electron, electron-builder, @jbaker-code/itch-io-console-kit all installed in the consumer. SDK has src/tests/unit/external-project.test.mjs; --project appears 9 times in dispatcher.mjs (Three Roots).
- With example/squares.gbc in game/, all exit 0: doctor (22 ok, 6 warnings, 0 errors, 1 skipped); build single (dist/single-file/squares.html, 535500 bytes, 23 modules, contains WebAssembly refs); build check (matches rebuild); itch zip (dist/itch-io/squares-html5.zip 196012 bytes, includes LICENSE.binjgb.txt, NOTICE.console-kit.txt). Outputs only in the consumer dist/. Kit repo dist/ has no squares.* files.
- Bare dir (empty, no package.json): npx gb-itch --project <bare> build single --game ./game: exit 0, wrote <bare>/dist/single-file/squares.html (535633 bytes). Zero ENOENT.
- Not exercised: git+https install (pre-push), CONSOLE_KIT_PROJECT env var, build all, browser/electron suites, playing the HTML in a browser.

### (to verify) claims, all HELD
- cwd default projectRoot: HELD (outputs landed in consumer dist/).
- No example/ fallback: HELD. From an empty cwd (no game/) doctor reports 1 error, "Fix the errors before building", no ENOENT, nothing built.
- --project: HELD.
- npm pack lists the vendored binjgb files: HELD (technical.md:171 marker).
Markers that can now be cleared or turned to fact: README.md:58 (Chromium sentence, partly: install path not run via git+https), README.md:68, docs/source-layout.md:63, docs/technical.md:144, docs/technical.md:171. Unrelated Node 20.11 and audio markers remain genuinely unverified.

## 5. Voice remit: minor flags only
New prose is mostly clean (no em-dashes, rhetorical questions or sincerity adverbs in the new text). Flags:
- README.md:58 "which is why the second command is there" (#8 explanatory aside); the trailing bare "(to verify)" now stale.
- README.md:68 long paragraph ending in a "(to verify)" instruction block; stale after this verdict, and the line is dense.
- docs/technical.md:144 and docs/source-layout.md:63 end in "(to verify)" sentences narrating the SDK docs ("This is read from the SDK's docs and has not been run...") that are now stale.
- docs/technical.md:171 long single paragraph mixing deps, files list and a stale "(to verify)".
- Pre-existing, not builder-written: em-dash link blurbs README.md:7-10 and docs/source-layout.md:7-9, spaced em-dash bullets technical.md:173-175, "—" table cell technical.md:48, semicolons throughout.

## Defects
None. Note: the brief's "(to verify)" markers should be cleared by the orchestrator; the regenerated package-lock.json is uncommitted.
