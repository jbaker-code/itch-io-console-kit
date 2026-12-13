# Punchlist — Consumer-First Phase 2

Open items for this epic. The authoritative plan is `epic-plan.md` beside this file; the work recipe is the Gemini handoff `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md` section 3.

- [ ] **P2-00** Scaffold the train (this folder). DONE 2026-12-11.
- [x] **P2-01** NES state research (read-only). DONE 2026-12-11. Verdict: all four Phase 2 steps NOT STARTED on NES; README has a secondary "add to existing ROM project" section (Option 2) but clone-and-build is still primary and no doc mentions Three Roots. NES cannot see the Three Roots SDK — package.json points at `git+https://...console-kit.git` and the lockfile pins old commit `4d8cebea`; `node_modules/@jbaker-code/itch-io-console-kit` is a real dir (not a symlink) with no `--project`/`projectRoot`/`external-project.test.mjs`. No partial Gemini work in NES. Detail: `01-nes-state-research/findings/outcome.md`. (Subagent could not run `git`; used `.git/logs/HEAD` + mtimes instead — git state unverified.)
- [x] **P2-02** NES conversion. DONE 2026-12-11, verifier PASS, no kit defects. Builder did steps 1-3 (deps move + files whitelist, +1 test assertion = 110 unit tests, README/docs reframed to consumer-install in Jason's voice). Verifier confirmed: lockfile resynced (3 tooling pkgs now root deps, zero author-local entries, SDK pins e347b26), build + 110 tests green, 76 md links 0 broken, external-consumer smoke test PASS via `npm pack` tarball (all 4 deps brought along, files whitelist held, doctor/build single/build check/itch zip all exit 0, outputs isolated to consumer dir), bare-dir `--project` built with 0 ENOENT, installed-mode behaviors held. Orchestrator narrowed one `(to verify)` marker in docs/technical.md. All NES changes uncommitted (await Jason). Detail: 02-nes-convert/findings/{outcome.md, verifier-verdict.md}.
- [x] **P2-03** Game Boy conversion. DONE 2026-12-12, verifier PASS, no defects. 151 unit tests; devDependencies set to {}; files whitelist added; binjgb.js/.wasm confirmed shipping via `npm pack --dry-run` + installed copy; tarball smoke test green (535KB wasm HTML). Orchestrator narrowed 4 `(to verify)` markers. Uncommitted. Detail: 03-gb-convert/findings/{outcome.md,verifier-verdict.md}.
- [x] **P2-04** Game Gear conversion. DONE 2026-12-12, verifier PASS, no defects. 130 unit tests (flipped the three devDependencies pins in kit.test.mjs, added deps/files/mastersystem assertion); devDependencies {}; files whitelist; mastersystem.mjs + LICENSE + VERSION + emulator adapter confirmed shipping via `npm pack --dry-run` + installed copy; tarball smoke test green (489KB HTML). README says .gg only (doctor rejects .sms). Orchestrator narrowed 4 `(to verify)` markers. Uncommitted. Detail: 04-gg-convert/findings/{outcome.md,verifier-verdict.md}.

## EPIC COMPLETE (code side) — 2026-12-12

All three kits converted and verifier-PASS with no defects. Remaining is Jason-only: commits + per-kit `git+https` real-install verification (push-gated). Smoke-test scratch dirs (ephemeral, under OS tmpdir) for later cleanup: `$TMPDIR/itch-io-nes-kit/smoke-20261212-162232/`, `$TMPDIR/itch-io-gameboy-kit/smoke-20261212-163129/`, `$TMPDIR/itch-io-game-gear-kit/smoke-20261212-163942/`.

## Lessons from NES (apply to GB/GG)

- **`file:` install only symlinks** the kit and does NOT pull its `dependencies`, so the smoke test must install via `npm pack` tarball (or a real `git+https` after push) to prove the three tooling deps are brought along automatically. Not a kit bug — npm behavior.
- **Bare-dir CLI order:** `--game` must come AFTER the verb. Use `<cmd> --project <bare> build single --game <path>`, not `--project <dir> --game ./game build single` (the latter errors "unknown suite '--game'"). The handoff's step-4 recipe had the wrong order.
- **Real `git+https` consumer install stays untested until Jason pushes each kit** (Claude forbidden from git). Flag it as the one push-gated check per kit.
- **Version string stays 0.1.0** across the SDK change — the commit SHA is the tell, not the version.

## Blocking / Jason actions

- [ ] **J-1** Commit + push `@jbaker-code/itch-io-console-kit` (Three Roots, Phase 1) to GitHub so downstream kits can install the new SDK via `git+https`. Claude is forbidden from git. Until then the train tests the SDK via `file:` locally. (Handoff section 2 + gotcha 1.)
- [ ] **J-2** Sign off to ungate each conversion phase (jbc-train-auto-run grant covers subsequent phases once given).
