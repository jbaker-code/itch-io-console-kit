# Plan — 06-storage-prefix

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

M6: the core Electron save-test (`src/tests/electron/electron.spec.mjs`) hard-codes the storage key `console-kit:<slug>:ui:v1`, but a real kit saves under its own prefix (`nes-itch`/`gb-itch`/`gg-itch`), so the test fails 6/6 for consumers; the NES repo only hides it with its own copy of the test. The fix: the storage prefix is a kit MANIFEST field that both the page (`boot.mjs`) and the core Electron test read, so they always agree. Authoritative spec: `../01-design/findings/build-plan.md` §per-item M6. Note: Phase 02 already added `shell.storagePrefix` to the SDK base defaults / resolved config (default `console-kit`), and `boot.mjs` already takes a `storagePrefix` (default `console-kit`) and builds `${storagePrefix}:${slug}:ui:v1`. FIRST assess what M6 still needs so you do not redo Phase 02 work.

Phase 06 ONLY. Near-independent of the other phases. Do not touch the config resolver core, placeholders/credits, build/release, itch-scenes/verify, init/sample, touch, or any kit repo.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| `shell.storagePrefix` is a kit manifest field with the SDK default | `src/kit/define-kit.mjs` (+ `docs/kit-contract.md` §9/§1) | The manifest shape includes `shell.storagePrefix`, default `console-kit`; `defineKit`/`verifyKit` accept it; a kit that omits it gets `console-kit`. |
| The page and the core Electron test both read the manifest prefix | `src/shell/boot.mjs` (confirm) + `src/tests/electron/electron.spec.mjs` | `electron.spec.mjs` builds its UI key from `kit.shell.storagePrefix` (not a hard-coded `console-kit`), so the key matches whatever the kit saves under. |
| The Electron save test passes with a non-`console-kit` prefix | the electron suite on the fixture | With the Fixture Pocket kit set to a prefix other than `console-kit`, `npm run test:electron` save test passes (not 6/6 fail). |
| No regression | the suites | unit + browser + electron stay green at the Phase 05 baseline (unit 586, browser 43, electron 6+3), plus any new test. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §per-item M6, and `../02-config-foundation/findings/HANDOFF.md` to see exactly what Phase 02 already did with `shell.storagePrefix`. Read `src/kit/define-kit.mjs`, `src/shell/boot.mjs`, `src/tests/electron/electron.spec.mjs`, and the Fixture Pocket kit's manifest/entry.
2. Ensure `shell.storagePrefix` is a first-class kit MANIFEST field in `define-kit.mjs` (default `console-kit`), documented in kit-contract §9 (and §1 manifest table). If Phase 02 already added it to the config schema, reconcile so there is one source of truth the page and test both read from the kit manifest (the design intends the manifest field; do not create a second competing source).
3. Change `electron.spec.mjs` so its UI key is `${kit.shell.storagePrefix}:${config.slug}:ui:v1` (kit is already loaded in that spec). Confirm `boot.mjs` reads the same prefix.
4. Set the Fixture Pocket kit's manifest prefix to a non-`console-kit` value (in the fixture only — that is under `src/tests/`, allowed) if needed to prove the test matches a real kit's key; or add a test variant. Re-run unit + browser + electron; `df -h` before the electron build; scratch under `$TMPDIR`.
5. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run test:*`, `df -h`, grep), Read, Edit, Write, Grep. Electron suite via `npm run test:electron`.

## Context — folders to read

- `../01-design/findings/build-plan.md` §per-item M6 — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — what Phase 02 did with `shell.storagePrefix`.
- `../00-epic-plan/{epic-plan.md,decisions.md}`.
- This repo: `CLAUDE.md`, `docs/kit-contract.md` (§1 manifest, §9 shell), and the cited source + the Fixture Pocket kit under `src/tests/fixtures/console/`.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/electron.md`; `test-design.md`.

## Deliverables

- The `define-kit.mjs` manifest field + the `electron.spec.mjs` read + any `boot.mjs` confirmation.
- A test proving the non-`console-kit` prefix path (fixture).
- Doc touch: `docs/kit-contract.md` §1/§9 for the new manifest field (full sweep is Phase 09).
- `findings/HANDOFF.md`: what M6 needed beyond Phase 02, what changed, the DoD checks with output, deviations, and the Stage-B note (each kit declares its `shell.storagePrefix` in its manifest and its page entry reads it; kits can drop their private electron-test copy).

## Constraints

- Phase 06 ONLY (M6). One source of truth for the prefix (kit manifest); do not leave the page and the test reading different values.
- Console-neutral (default `console-kit` is the SDK default; the real prefix is a kit fact supplied via the manifest — do not bake a kit's prefix into the SDK).
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; `df -h` before the electron build, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified.

## Time budget

Up to 1.5 hours (small phase).

## When done

Write `findings/HANDOFF.md` and return a terse report: what M6 still needed after Phase 02, files changed, the DoD checks with command output, deviations, and the Stage-B note.
