# Plan — 01-port

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names, never in this file.

## Scope / motivation

The NES kit (`../itch-io-nes-kit`, the real one, a git repo Jason has just committed) was the original single-console harness. The SDK (`@codercowboy/console-kit`, this project) was carved out of it. In the `dev/20261202-sdk-extract-gb-kit/` epic, phase 03 (`03-nes-copy-consume`) rewired a COPY of the NES kit, `tmp/nes-kit-copy`, to stand on the SDK: its source shrank to 8 files plus the vendored jsnes tree, 173 files were removed (they went to a safe-to-delete folder that Jason has since cleared, so the list of removed files is now the diff itself: files in the real kit that the copy does not have), and every suite was reconciled against the pre-rewire baseline (505 unit, 37 browser, 9 Electron, all accounted for). The real kit has not changed since the copy was taken (no file newer than the copy outside `node_modules`, `tmp`, `dev`, `dist`; 125 entries differ, which is the rewire).

This phase carries that rewire into the real kit, fixes what the copy left open, and applies the scratch rule. Readers of the real kit must end up with a kit that works exactly like the copy did, on the real SDK path.

Leftovers the copy left open (from the epic punchlist and the 03 handoff):

1. `package.json` in the copy depends on `"@codercowboy/console-kit": "file:../.."`; in the real kit it must be `file:../itch-io-console-kit`. Then `npm install` in the real kit.
2. `docs/technical.md` and `docs/prd.md` still describe the old tree in places.
3. The copy carries copies of some SDK test helpers; import them from the SDK (`@codercowboy/console-kit/tests/...`, the `./tests/*` export) where they are the same, keep a kit copy only where there is a kit-specific reason, and state it.
4. The scratch rule (Jason's jbc-prefs B3): the kit's tests, scripts and Playwright configs build scratch paths from `os.tmpdir()` directly, mostly `<tmpdir>/console-kit/...` (for example `src/tests/browser/lib/env.mjs` line 23). Route every one through `scratchRoot(KIT_ROOT)` / `scratchDir(KIT_ROOT, ...)` from `@codercowboy/console-kit/build/scratch-root.mjs`, so its scratch lands under `<tmpdir>/itch-io-nes-kit/`. The pattern: the SDK's phase 01 (`dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/`) and the GB kit's phase 02 (`dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/findings/`, including `orchestrator-notes.md`: the GB builder missed a script under `scripts/`, so check `scripts/` and `bin/` too).
5. The Windows Electron zips in the copy were rebuilt after SDK change S8; the real kit's zips are pre-rewire. Rebuild all four (`build:electron:mac`, `build:electron:win`). Windows zips are built on macOS and not run; say so.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The real kit stands on the SDK | `../itch-io-nes-kit/package.json`, `node_modules/@codercowboy/console-kit` | the dependency is `file:../itch-io-console-kit`; `npm install` exit 0; `node_modules/@codercowboy/console-kit` resolves to this SDK folder |
| Its source matches the copy apart from listed, explained differences | `findings/port-diff.md` | `diff -rq ../itch-io-nes-kit tmp/nes-kit-copy -x node_modules -x tmp -x dev -x dist -x .git -x .claude` after the port; every remaining line explained in `port-diff.md` (dependency path, leftovers fixed here, kit-only files such as `dev/` or `.git`) |
| Nothing deleted | the kit's `tmp/safe-to-delete/port-removed/` | every file the copy no longer has but the real kit had is in that folder, same relative path; `findings/port-diff.md` lists the count; no `rm` used |
| Leftovers 2 to 4 fixed | the kit's `docs/technical.md`, `docs/prd.md`, test helpers, scratch paths | docs describe the SDK-based tree (no path in them that does not exist); helper decisions listed in the handoff; `grep -rnE "os\.tmpdir\(\)\|'console-kit'" src scripts bin` in the kit reviewed line by line, every hit is a guard, a comment or not scratch, listed in `findings/inventory.md` |
| Same game | the kit's `dist/` single file and itch zip | `npm run build:single`, `npm run build:check` fresh, `npm run build:itch`, `node bin/nes-itch itch verify` passes; the embedded ROM is byte-identical to the copy's build and the frame hash matches it (reuse `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/output-diff.mjs` and `frame-parity.mjs` against a build from `tmp/nes-kit-copy`) |
| Unit suite | `npm test` in the kit | 108 or more pass, 0 fail (the copy had 108) |
| Browser suite | `npm run test:browser` | 37 or more pass, 0 fail |
| Electron suite | `npm run test:electron` after all four zips are built | 9 of 9 pass; one retry of the `links` test before calling it a regression (known flake from phase 01) |
| Scratch lands where it should | temp dir listings after the runs | no new `console-kit*` entry in `$TMPDIR` from these runs; scratch under `$TMPDIR/itch-io-nes-kit/` |
| The kit's docs are current | `README.md`, `CLAUDE.md`, `docs/*.md` | links resolve (`03-nes-copy-consume/tools/check-links.mjs README.md CLAUDE.md docs/*.md`); the "Try it" commands in `README.md` run as written; `CLAUDE.md` describes the SDK-based kit and the scratch rule |

## Task / method

1. Read the conventions named in the spawn prompt, the SDK's `CLAUDE.md`, `docs/kit-contract.md`, the real kit's `CLAUDE.md`, and the 03 phase findings: `HANDOFF.md`, `sdk-changes.md`, `test-reconciliation.md`, `build-plan.md`.
2. Diff first: `diff -rq` the real kit against the copy (excluding `node_modules`, `tmp`, `dev`, `dist`, `.git`, `.claude`) and write the plan of moves into `findings/port-diff.md` before touching anything. If a file in the real kit is newer than the copy or differs in a way the rewire does not explain, stop and record it in `findings/questions.md`.
3. Move every file the real kit has and the copy does not (outside `node_modules`, `tmp`, `dev`, `dist`, `.git`, `.claude`) into the kit's `tmp/safe-to-delete/port-removed/<same relative path>`. Copy every changed or new file from the copy into the kit. Do not copy the copy's `tmp/`, `node_modules/`, `dist/` or any scratch.
4. Fix leftovers 1 to 4 (Scope). Then `npm install`.
5. Builds and the same-game checks. Rebuild all four Electron zips (the real kit's `dist/electron/` has only three today: mac-arm64, mac-x64, win-arm64); move the old zips in `dist/electron/` aside to the kit's `tmp/safe-to-delete/stale-zips/` first.
6. Suites: unit, browser, Electron, one at a time. Check `df -h /System/Volumes/Data` before each browser or Electron run and each Electron build; stop under 3 GB free.
7. Docs: `README.md`, `CLAUDE.md`, `docs/*.md` in the kit; link check; run the "Try it" commands.
8. Write `findings/HANDOFF.md`.

## Tools & MCP

- `npm install`, `npm test`, `npm run test:browser`, `npm run test:electron`, `npm run build:single`, `npm run build:check`, `npm run build:itch`, `npm run build:electron:mac`, `npm run build:electron:win`, `node bin/nes-itch ...` in the kit.
- The 03 phase tools in `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/` (`output-diff.mjs`, `frame-parity.mjs`, `check-links.mjs`): copy into this phase's `tools/` if you need to change one.
- Playwright (installed). No Chrome or Safari MCP.
- `npx --no-install jbc doc <path>` from the SDK root.

## Context — folders to read

- SDK: `CLAUDE.md`, `docs/kit-contract.md`, `src/build/scratch-root.mjs`.
- `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/findings/` (HANDOFF, sdk-changes, test-reconciliation, build-plan) and `dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md`.
- `dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/` and `02-kits-scratch/findings/` for the scratch pattern.
- `tmp/nes-kit-copy` (read-only source of the port). The rewire's removed-files folder no longer exists; derive the removals from the diff.
- `../itch-io-nes-kit` as it stands, including its `CLAUDE.md`.

## Deliverables

- The ported kit in place in `../itch-io-nes-kit`, built, with its suites passing.
- `findings/port-diff.md`: the diff before and after, every move, every remaining difference explained.
- `findings/inventory.md`: the scratch-path table.
- `findings/HANDOFF.md`: what changed, every command and its result, suite numbers, anything unverified (marked **(unverified)** with the command that settles it), anything left.
- `findings/questions.md` only if a decision needs Jason.

## Constraints

- Write only in `../itch-io-nes-kit` (outside `node_modules/` except through `npm install`, never inside `.git/`) and this phase folder. `tmp/nes-kit-copy` and the SDK are read-only. If the port needs an SDK source change, stop and write the gap in `findings/questions.md` (the SDK rule: the fix goes in the SDK with a test, never a workaround in the kit, and that is a separate task).
- No `git` (Jason runs it). No `rm`: to get rid of something, move it into the kit's `tmp/safe-to-delete/`. A script removing its own scratch run folder under the OS temp dir is fine.
- Your own scratch goes in `$TMPDIR/itch-io-console-kit/builder-r1/` (the project folders are a VirtioFS share and give EIO under load). Electron packaging scratch goes where the SDK tools put it. Keep it small: no copies of whole projects.
- No new dependencies beyond what the copy has. Pinned dev dependency versions stay exact.
- Markdown paragraphs are one unwrapped line each. Avoid the file names `findings.md` and `results.md`, and `report`, `summary`, `analysis`, `findings` in a file name.
- Never run two Playwright suites at once. Do not spawn subagents.

## Time budget

3 hours. Retries: 5 on a failing suite before recording the failure and stopping.

## When done

Return a short message: what moved and changed (counts), every suite's numbers, the same-game check results, anything unverified, anything in `findings/questions.md`, and the path to `findings/HANDOFF.md`.
