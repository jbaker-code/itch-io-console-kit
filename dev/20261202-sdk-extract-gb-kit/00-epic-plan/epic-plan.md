# Epic — 20261202-sdk-extract-gb-kit

> The ONE mutable cross-phase home. ORCHESTRATOR-WRITE-ONLY; all subagents are READ-ONLY here.

## Goal / deliverable

Extract the console-agnostic core of the NES itch.io kit into this repo as the npm package `@codercowboy/console-kit` (working name), prove it did not drift by making a copy of the NES kit consume it, then build the Game Boy kit (`../itch-io-gb-kit`, DMG and Color) as the first new consumer, playing the squares ROMs. The design this epic implements is `dev/20261202-initial-version/plan.md` with the file-by-file map in `dev/20261202-initial-research/carve-map.md` and the seam analysis in `dev/20261202-initial-research/notes.md`.

Standing rules for every phase:

- `../itch-io-nes-kit` (the real NES kit) is READ-ONLY. Never write, build, install or run tests inside it. All NES-side work happens in the copy at `<project root>/tmp/nes-kit-copy`.
- `../../squares-workspace/**` is READ-ONLY. Copy a ROM out; never build there.
- No `git` commands at all, and no `rm`. To delete something, move it to `<project root>/tmp/safe-to-delete/`.
- Test and build scratch goes under `os.tmpdir()` (the VM's own disk), not on this shared volume, and stays small (the VM has about 11 GB free). Nothing a test or build depends on may live only in a `tmp/` folder, with the one exception of `tmp/nes-kit-copy` itself.
- Never name a file `findings.md` or `results.md` (the harness blocks both). The `findings/` directory is fine.
- Markdown is written without hard line wraps inside paragraphs.
- Read Jason's conventions before designing code or tests: `npx --no-install jbc doc conventions/project-structure/code-design.md` and `npx --no-install jbc doc conventions/project-structure/test-design.md` (run from this project root).
- The Game Gear kit (`../itch-io-game-gear-kit`) is out of scope for this epic. Leave the empty folder alone.

## Phase map

| NN | Phase | Team | Parallelism | Status |
|----|-------|------|-------------|--------|
| 00 | epic-plan (this) | — | — | living |
| 01 | nes-copy-baseline: a runnable copy of the NES kit at tmp/nes-kit-copy with its suite results and build-output hashes recorded | ship | first; alongside 04 | DONE 2026-12-02, verifier PASS with concerns (unit 505 = 504 pass + 1 skip; browser 37; Electron 9 with the `links` test intermittent in this VM) |
| 02 | sdk-extract: the generic code and the four seams in this repo's src/, with the SDK's own test suite and docs | full | after 01 | DONE 2026-12-02, verifier PASS with concerns (unit 502/502, browser 41, Electron 6 pass 3 skipped). Concerns C1 (shell boundary test) and C5 (docs/testing.md counts) carried into 03 |
| 03 | nes-copy-consume: tmp/nes-kit-copy depends on the SDK and passes its suite; diffs against the 01 baseline explained | ship | after 02 | DONE 2026-12-02, verifier PASS with concerns (copy: unit 108, browser 37, Electron 9; SDK: 508 / 41 / 6 + 3 skipped; same single-file sha256 twice; frame parity 24 of 24). Concerns V1 to V5 in 03 findings/verifier-r1-v1-verdict.md |
| 04 | gb-emulator-research: a ranked, licence-verified survey of Game Boy emulators usable behind the adapter | research | alongside 01 and 02 | done 2026-12-02; recommendation binjgb (MIT), runner-up boytacean (Apache-2.0); Jason approved binjgb |
| 05 | gb-kit-build: ../itch-io-gb-kit builds and plays squares.gbc and squares.gb on the SDK | full | after 03 and after Jason approves the 04 emulator choice | DONE 2026-12-02, verifier PASS with minor concerns (kit: unit 150, browser 54, Electron 8 + 2 skipped; SDK: 514 / 43 / 6 + 3 skipped; NES copy 108 / 37; both ROMs play from file:// with page-versus-Node frame parity; vendored files match upstream 666cb0c). Concerns in 05 findings/verifier-r1-v1-verdict.md |

_Numbered ≠ serial: NN is a stable creation-order id, not an execution order._

## Deliverable acceptance

| Claim | Artifact | Check |
|---|---|---|
| NES copy is a faithful baseline | tmp/nes-kit-copy, 01 findings/baseline.md | unit, browser and Electron suites green in the copy (505 / 37 / 9; 488 was an older count) |
| SDK holds the generic code and no NES specifics | src/ in this repo | SDK suite green; no jsnes, nes-itch or iNES references in src/ outside test fixtures that need them |
| SDK did not drift from NES | tmp/nes-kit-copy consuming the SDK | same suites green; build-output diffs limited to the neutral rename |
| Real NES kit untouched | ../itch-io-nes-kit | file-hash manifest taken in 01 matches at the end of 03 |
| GB emulator chosen on evidence | 04 findings, Jason's approval | every licence quoted from its source file |
| GB kit plays squares | ../itch-io-gb-kit | single file and itch zip build from both ROMs; Playwright sees non-blank frames and input; doctor passes |
