# NES kit Phase 2: verifier verdict

Overall: **PASS** (no defects in the kit; two doc/brief notes below). Kit source not modified. `npm install` in the kit root did regenerate `package-lock.json` (expected, to be committed).

Smoke-test scratch (clean up later): `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-nes-kit/smoke-20261212-162232/` (contains `my-nes-game/`, `bare/`, `tgz/`, `tgz-game/`). Free disk before install: 15 GiB.

## 1. Lockfile resync: PASS
- Root `packages[""]`: `dependencies` = SDK (`git+https://github.com/jbaker-code/itch-io-console-kit.git`), `@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8. `devDependencies` = `{ jsnes: 2.1.0 }` only.
- `node_modules/@playwright/test`, `electron`, `electron-builder` have no `dev` flag; `jsnes` has `dev: true`.
- Zero lockfile entries (key or resolved) matching claude-tpm / jason-code / @codercowboy.
- SDK resolved: `git+ssh://git@github.com/jbaker-code/itch-io-console-kit.git#e347b26c6bafd98275c64f716df60b9b500fc52a`.

## 2. Build + unit tests: PASS
`npm run build` succeeded (all stages, dist rebuilt). `npm test`: tests 110, pass 110, fail 0, cancelled 0, skipped 0. (Browser/electron suites not run; out of scope.)

## 3. Markdown link check: PASS (no tool)
No link-check tool in the SDK or kit scripts. Lightweight scan of relative links in README.md, docs/*.md, game/README.md: 76 relative links, 0 broken targets (file existence only; anchors not checked, external URLs not fetched).

## 4. External-consumer smoke test: PASS (with one install-mode caveat)

**Variant A, exactly as briefed (`npm install --save-dev file:<kit>`):** `node_modules/.bin/nes-itch` exists. But npm symlinks a `file:` directory dependency and does NOT install its dependencies into the consumer: `@playwright/test`, `electron`, `electron-builder`, `@jbaker-code/itch-io-console-kit` were all absent from the consumer's `node_modules/` (`added 1 package`). Commands still ran because the symlinked kit resolves them from the kit repo's own `node_modules`. That is a `file:`-directory behaviour, not a kit defect, so variant A does not prove the "deps come along" claim.

**Variant B (added by me, true clean-room): `npm pack` the kit to a tarball under the smoke dir, then `npm install --save-dev <tgz>` in `tgz-game/`.** Consumer `node_modules/` contains `@playwright/test`, `electron`, `electron-builder`, `@jbaker-code/itch-io-console-kit` (installed from git, lock resolved `#e347b26c...`) and `@jbaker-code/itch-io-nes-kit`; `.bin/nes-itch` present. The packed kit has only `bin, LICENSE, NOTICE, package.json, README.md, src` (the `files` whitelist works; 97 files). The `devDependency` jsnes is not needed (vendored). Recommend the orchestrator also run a real `git+https` install after commit/push, since the git install path was not exercisable pre-push.

SDK copy is Three Roots: `src/tests/unit/external-project.test.mjs` present; `--project` appears in `src/tools/dispatcher.mjs` (9 hits in the consumer copy; usage line "default: cwd when installed in node_modules").

Commands (run from the consumer root, both variants), all exit 0:
- `npx nes-itch doctor`: "22 ok, 6 warnings, 0 errors, 1 skipped" (ROM `game/squares.nes` only).
- `npx nes-itch build single`: `wrote dist/single-file/squares.html (1054464 bytes, 58 modules, ROM squares.nes)`.
- `npx nes-itch build check`: `fresh dist/single-file/squares.html: matches a rebuild from game/`.
- `npx nes-itch itch zip`: `dist/itch-io/squares-html5.zip 288989 bytes (7 files)`.
- Outputs only in the consumer's `dist/` (`single-file/squares.html`, `itch-io/squares-html5.zip`). The kit repo's `dist/` contains only the pre-existing `one-hundred-squares*` files (no `squares.html`/`squares-html5.zip` written there).

**Bare-dir variant:** the brief's order `--project <bare> --game ./game build single` fails with `unknown suite '--game'`: `--game` must follow the suite/verb (the README documents `[--game <dir>]` after the verb). Brief error, not a kit defect. Corrected: `npx nes-itch --project <bare> build single --game <abs>/game` exit 0, wrote `<bare>/dist/single-file/squares.html`; `--game ./game` (relative, resolved against cwd) also exit 0. Zero ENOENT in any run.

**Installed-mode behaviours marked (to verify) in docs/technical.md (all HELD, markers can be cleared):**
- cwd default `projectRoot`: HELD. Outputs landed in the consumer's `dist/`, `tmp/` (moved-aside file under `tmp/safe-to-delete/single-file/`), nothing in the kit repo or `node_modules/`.
- No `example/` fallback: HELD. With no `game/` in the project (`--project <bare>` and no `--game`, or cwd = bare dir) the doctor errors `game-listing ... bare/game: no such folder (put a ROM in game/, or pass --game <dir>)`, "nothing was built", exit 1. Clean error, no ENOENT stack, no example built.
- `--project <dir>`: HELD (builds into the bare dir, which had no package.json). `CONSOLE_KIT_PROJECT` env var and `build all` env propagation NOT exercised (build all would build Electron; skipped).
- Tooling lookup order (projectRoot, then kit.root, then SDK): not separately exercised.
- Marker locations: docs/technical.md line 196 ("(to verify)... Phase 2 step 4"). Unrelated `(to verify)` on Node 20.11 floor (README.md:44, technical.md:236, source-layout.md:80) is still genuinely unverified; leave it.

## 5. Voice remit: minor flags only
Builder's new prose is mostly clean: no em-dashes in new text, no rhetorical questions, no sincerity adverbs. Flags, none blocking:
- docs/technical.md:188 "keeps three roots apart so the kit works from a clone and as a dependency..." leans on antipattern #8 (justifying the design); consider "Three roots: ..." and state what each is.
- docs/technical.md:223 "Only jsnes stays in `devDependencies`, because it is vendored and a consumer never needs it." mild #8 justification; fine to keep as a gotcha.
- README.md:60 "...which is why the second command is there." mild #8 / explanatory aside; could be "`npm install` does not download Playwright's Chromium, so run the second command."
- README.md:42 "The main way to use this kit is to install it..." and README.md:74 "Use this to see the kit work before you commit to it..." are fine; the first-sentence cadence in the Overview ("The normal way to use it is...") repeats README.md:42 (mild redundancy, not a voice tell).
- Pre-existing, not builder-written (left alone per builder): em-dash bullets README.md:93-95, :157-159, :181-183, :203; semicolon README.md:91 and technical.md:62 ("Warnings ... ; errors stop it").
- docs/technical.md:196 is a "(to verify)" paragraph that should now be deleted or turned into a statement of fact (see check 4).

## Defects
None in the kit. Notes for the orchestrator: (a) clear the technical.md:196 marker; (b) the brief's bare-dir command had `--game` before the suite, which the CLI rejects; (c) the regenerated `package-lock.json` is uncommitted; (d) `file:` dir installs don't hoist the kit's dependencies, use the tarball or git install to demonstrate "deps come along".
