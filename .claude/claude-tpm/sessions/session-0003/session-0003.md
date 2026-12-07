# Session 0003 · 2026-12-02

> _Generated from `session-0003.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0003 · **closed** · schema 1.0.0 · id 35590b1e…bf37 (generated from: 33f7948adc19)_

## Handoff

**Where we are:**
The one-off scratch move (dev/20261202-scratch-under-project-tmpdir) is done and checked. Every scratch path in src/ now goes through src/build/scratch-root.mjs (scratchRoot(projectRoot), scratchDir(projectRoot, ...parts)), which names the folder after the project root's folder, so this project's scratch is <tmpdir>/itch-io-console-kit/ and a kit using the SDK tools gets <tmpdir>/<kit folder>/. Unit 520/520, browser 43/43, Electron 6 pass + 3 skipped. Plan dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/plan.md, builder notes dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/{inventory,HANDOFF}.md. Nothing is running. Prior epic dev/20261202-sdk-extract-gb-kit is complete and untouched.

**Next:**
Ask Jason which follow-up to take: confirm names and GB repo URL; port tmp/nes-kit-copy back to the real NES kit; Game Gear kit train; apply the scratch-root rule to ../itch-io-gb-kit and tmp/nes-kit-copy (#3.6); fix the own-playwright-<pid> leak (#3.7).

**Must not redo:**
- GB emulator research (binjgb approved)
- SDK extraction and the phase 01 baseline
- The scratch-root move in this SDK (done, all three suites green)

## Punchlist

**Open (6)**
1. `#3.1` ⤴ _carried from 0002_ — Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(9h ago)_
2. `#3.2` ⤴ _carried from 0002_ — Game Gear kit (../itch-io-game-gear-kit, empty folder created; ROM ../../squares-workspace/squares-game-gear/dist/100-squares.gg) — later train _(9h ago)_
3. `#3.3` ⤴ _carried from 0002_ — [epic-followups] SDK extract + GB kit epic done; follow-ups and Jason decisions listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md (names, port NES copy back, Game Gear kit, itch verify check 3, vendor menu, battery saves) _(9h ago)_
4. `#3.4` ⤴ _carried from 0002_ — [trash] Jason to run the rm commands for staged trash: project tmp/safe-to-delete (238 MB), tmp/nes-kit-copy/tmp/safe-to-delete (1.0 GB), ../itch-io-gb-kit/tmp/safe-to-delete (472 MB), and <os tmpdir>/safe-to-delete/itch-io-console-kit (4.6 GB). SDK concerns from phase 02 (second pad test, mappers wording, conformance suite) remain listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md _(9h ago)_
5. `#3.6` Follow-up: ../itch-io-gb-kit and tmp/nes-kit-copy still make scratch under their old temp paths; apply the same rule there once the SDK helper lands _(9h ago)_
6. `#3.7` itch-own-playwright.test.mjs never removes its own-playwright-<pid> --out folder, so those pile up under <tmpdir>/itch-io-console-kit/ (pre-existing; see dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/HANDOFF.md) _(9h ago)_

**Done (1)**
- ~~`#3.5` One-off builder: move all scratch to <tmpdir>/<project folder name>/ via one scratchRoot helper. Plan dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/plan.md, handoff lands at dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/HANDOFF.md~~ _(closed 22:37)_

## Log
_Newest first._

2026-12-03 08:01: INFO — Close: reap found no strays from this session (builder r1 finished; running node processes belong to gb-sounds, an asset-lab session and the gearsystem MCP proxy). Scratch is 116 MB under <tmpdir>/itch-io-console-kit/; disk 13 GB free.

2026-12-02 22:37: DONE — Scratch move landed: helper src/build/scratch-root.mjs (scratchRoot, scratchDir). Builder r1 plus two orchestrator fixes (cross-origin-helper.test.mjs still mkdtemp'd directly in tmpdir; two stale lines in src/tools/README.md). Unit 520/520 (one run had a Chromium screenshot flake in icon.test.mjs, passed alone and on rerun), browser 43/43 (builder), Electron 6 pass + 3 skipped (orchestrator). HANDOFF at dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/HANDOFF.md

2026-12-02 22:06:
🔹 DECISION — Ran the scratch move as a one-phase epic with a single sonnet builder and no separate verifier; pre-task receipt records that no roster was shown, quoting Jason's direct instruction
why: Jason asked for 'a subagent'; the unit and browser suites plus an orchestrator grep are the check

2026-12-02 22:06:
🔹 DECISION — Scratch folder name is derived from the project root's folder name by one SDK helper (scratchRoot(projectRoot)), not typed as a literal
why: Keeps a project name out of src/ (SDK neutral-names rule) and makes each kit land under its own <tmpdir>/<kit folder>/ without a kit change. Made on Jason's behalf under auto-run rule 3; reversible
