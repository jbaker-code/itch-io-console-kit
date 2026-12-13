# GG kit Phase 2: verifier verdict

Overall: **PASS**. No kit defects. Kit source not modified. `npm install` regenerated `package-lock.json` (uncommitted). No tarball left in the kit repo.

Smoke scratch (clean up later): `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T//itch-io-game-gear-kit/smoke-20261212-163942/` (my-gg-game/, bare/, empty/, pack/ tarball, out-*.log). Free disk before install: 14 GiB.

## 1. Lockfile resync: PASS
- Root deps: SDK (git+https), @playwright/test 1.65.0, electron 45.0.0, electron-builder 25.1.8. devDependencies = {}.
- The three tooling packages carry no dev flag. Zero claude-tpm / jason-code / codercowboy matches.
- SDK resolved: git+ssh://git@github.com/jbaker-code/itch-io-console-kit.git#e347b26c6bafd98275c64f716df60b9b500fc52a

## 2. Build + tests: PASS
`npm run build` ok (dist/single-file/one-hundred-squares.html 481.2 KB). `npm test`: tests 130, pass 130, fail 0, cancelled 0, skipped 0.

## 3. Markdown links: PASS (no tool)
No link-check tool used. Scan of README.md, docs/*.md, game/README.md: 79 relative links, 0 broken (file existence only).

## 4. External-consumer smoke: PASS
- `npm pack --dry-run` (58 files, 170.7 kB). Vendor list: src/vendor/mastersystem/mastersystem.mjs (85.8 kB), LICENSE (1.1 kB), VERSION (2.7 kB). Adapter shipped: src/emulator/mastersystem-adapter.mjs, src/emulator/gg.mjs. **mastersystem ships: YES.** The installed consumer copy has all three vendor files.
- Tarball (`npm pack --pack-destination` scratch; none landed in the repo), then `npm install --save-dev <tgz>` in a fresh type=module project: `.bin/gg-itch` present; @playwright/test, electron, electron-builder, @jbaker-code/itch-io-console-kit all installed. SDK has src/tests/unit/external-project.test.mjs and `--project` appears 9 times in dispatcher.mjs (Three Roots).
- With example/100-squares.gg in game/, all exit 0: doctor (22 ok, 6 warnings, 0 errors, 1 skipped); build single (dist/single-file/100-squares.html, 489375 bytes, 23 modules); build check; itch zip (dist/itch-io/100-squares-html5.zip, 172196 bytes). Outputs only in the consumer dist/. Kit repo dist/ has no 100-squares.* files.
- Bare dir (empty, no package.json): `npx gg-itch --project <bare> build single --game ./game` exit 0, wrote <bare>/dist/single-file/100-squares.html (489510 bytes). Zero ENOENT in any log.
- Not exercised: git+https install, CONSOLE_KIT_PROJECT, build all, browser/electron suites, playing the HTML.

### (to verify) claims
- cwd default projectRoot: HELD (outputs in consumer dist/).
- --project: HELD.
- No example/ fallback: HELD. From an empty cwd (no game/) doctor gave "12 ok, 2 warnings, 1 error ... Fix the errors before building", nothing built. (Ran the consumer's bin via `npx --prefix`; the exit code I saw was tail's, but the message is unambiguous.)
- npm pack ships vendored mastersystem: HELD.
- Clearable: README.md:62 (no-fallback sentence, `--project` part; CONSOLE_KIT_PROJECT in the same sentence stays unexercised), game/README.md:3 marker, docs/source-layout.md:63 "None of this has been run" marker, docs/technical.md:187 marker (cwd default, no fallback, `--project` held; the "tools looked up from projectRoot, then kit.root, then SDK" order was not discriminated, since everything was in the consumer's own node_modules), docs/technical.md:212 mastersystem-ships claim if it carries a marker.
- Still unverified: README.md:52 Chromium/`npx playwright install chromium` on a clean git+https install (git+https not run; unit tests plus tarball only). Node 20.11 and hardware-pixel-aspect markers unrelated.

## 5. Voice remit: minor flags
Mostly clean new prose; no sincerity adverbs or rhetorical questions in the rewritten text. Flags:
- README.md:52 "which is why the second command is there" (explanatory aside), plus a stale-after-this-verdict bold "(to verify)" tail.
- README.md:62 dense paragraph, ends in a "(to verify)" instruction block (stale).
- docs/source-layout.md:63 long single paragraph; closing "None of this has been run ... (unverified ...)" is stale.
- docs/technical.md:187 same shape: "This is read from the SDK's docs and has not been run on this kit (unverified ...)" stale.
- docs/technical.md:204, 210 mix dependency facts, rationale and files list in long paragraphs.
- Pre-existing, not builder-written: em-dash bullets technical.md:206-208, README.md:95/142-144/176, em-dash link blurbs source-layout.md:7-9, "—" table cell technical.md:58, semicolons.

## Defects
None. Orchestrator should clear/narrow the markers above and note the regenerated package-lock.json is uncommitted.
