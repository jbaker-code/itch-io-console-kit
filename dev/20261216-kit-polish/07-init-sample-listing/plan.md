# Plan — 07-init-sample-listing

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

The consumer-setup phase. M10: there is no one-command setup today, only `config init` and `itch listing --init`. Add `npx <kit> init` that scaffolds a working project. M8: an empty `game/` inside a cloned kit silently built the sample; make the sample an explicit `sample` verb in the kit's own repo, writing to its own folder, never a consumer's project. N5: the starter listing template still carries Jason's habits, a pre-answered AI-disclosure question, wrong commands, private conventions paths, and an always-listed privacy file. Authoritative spec: `../01-design/findings/build-plan.md` §commands (init, sample) and §per-item M8, N5. Builds on the Phase 02 resolver + `paths` seam (init writes `itch-io-kit.cfg` + the `./itch-io-kit/` skeleton). Decisions: D1 (per-console bin, config verb `npx nes-itch ...`), D2 (init npx-only, `--with-scripts`).

Phase 07 ONLY. Do not touch the config resolver core, placeholders/credits, build/release ownership, itch-scenes/verify internals, touch, ROM-zip/licenses, or any kit repo (the kit supplies starter templates + a placeholder icon in Stage B — for THIS phase use the Fixture Pocket kit / the SDK fallback cartridge to prove it).

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| `npx <kit> init` scaffolds a working project, npx-only | new `src/tools/init/init-router.mjs` + `src/build/init.mjs`, wired in `src/tools/dispatcher.mjs` `SUITE_TABLE` | In an empty temp project (via the fixture bin), `init` writes `itch-io-kit.cfg`, the `./itch-io-kit/` skeleton (`game/` with a ROM-goes-here note, starter about + privacy + listing texts, a placeholder icon), and appends `.gitignore` lines; it does NOT edit `package.json`; it prints the ROM-missing note + the `npx <command> <verb>` suite. |
| init is safe: idempotent, never-overwrite, --dry-run, --with-scripts | same | Re-running `init` changes nothing already present (skips + says so); `--dry-run` writes nothing; `--with-scripts` adds the npm scripts (creating `package.json` if needed) without overwriting an existing file/command; init never runs during `npm install` (it is a CLI verb, no install hook). |
| `sample` is an explicit verb; no silent fallback | `sample` verb (new `src/tools/.../sample` or `build sample`) + `src/build/game-folder.mjs` | `sample` builds the kit's `example/` into a sample output folder (e.g. `<kit.root>/sample/dist/`), never the consumer `paths.dist`; an empty consumer `game/` does NOT silently build the sample (confirm the Phase 02 state already prevents the `example/` auto-fallback; if any path remains, close it). |
| The starter listing is clean and consumer-correct | `src/itch/listing.template.md` + `src/build/itch-listing.mjs` | `itch listing --init` output has no "Mine usually…"/"build I'd hand to anyone", does not pre-answer itch's AI question, uses `npx <command> itch listing` not `npm run build:itch`, cites no private conventions paths, and does not list `privacy-policy.txt` when there is none. |
| No regression | the suites | unit + browser + electron stay green at the Phase 06 baseline (unit 587, browser 43, electron 6+3), plus new tests. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §commands + §per-item M8/N5 (cited files/lines). Read `../02-config-foundation/findings/HANDOFF.md` (the `paths`, the resolver, how `config init` wrote the cfg) and check the current `resolveGameFolder` behavior (Phase 02 already removed the `example/` auto-fallback — confirm, do not re-add it). Read the cited source + the dispatcher `SUITE_TABLE` + the existing `config init` and `itch listing --init`.
2. M10: build `src/build/init.mjs` (the pure scaffolder) + `src/tools/init/init-router.mjs`, wired into `dispatcher.mjs`. Reuse the Phase 02 resolver to seed the cfg and the N5-cleaned listing template for the starter listing. The kit supplies the starter about/privacy/listing + placeholder icon via the kit-contract (for this phase, the Fixture Pocket kit provides them, or the SDK fallback cartridge icon); record the kit-contract addition for Stage B.
3. M8: add the explicit `sample` verb; ensure no silent empty-`game/`→`example/` fallback remains (gate it if any path does). The sample writes to its own folder under the kit root, never the consumer `paths.dist`.
4. N5: clean `listing.template.md` per the spec; thread the real command name (`kit.command`) so the run commands are correct per kit; reword the doctor's private-conventions-path hint (`doctor.mjs` ~line 427) to a neutral instruction.
5. Add tests on the Fixture Pocket kit for each DoD row (init idempotency + dry-run + with-scripts; sample folder; listing content). Re-run the suites; `df -h` before heavy builds; scratch under `$TMPDIR`.
6. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run ...`, the fixture bin, `df -h`, grep), Read, Edit, Write, Grep.

## Context — folders to read

- `../01-design/findings/build-plan.md` §commands + §per-item M8/N5 — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — resolver, `paths`, `config init`, the `resolveGameFolder` fallback state.
- `../00-epic-plan/{epic-plan.md,decisions.md}` (D1, D2).
- This repo: `CLAUDE.md`, `docs/kit-contract.md`, `docs/source-layout.md`, `src/tools/README.md` (verb ledger — add `init`/`sample`), and the cited source: `src/tools/dispatcher.mjs`, `src/tools/config/config-router.mjs`, `src/build/game-folder.mjs`, `src/build/itch-listing.mjs`, `src/itch/listing.template.md`, `src/build/doctor.mjs`, `src/assets/` (fallback icon), and the Fixture Pocket kit under `src/tests/fixtures/console/`.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `repo-layout.md` (new tool/file placement), `conventions/build-and-ship/itch-io.md` (listing), `conventions/build-and-ship/templates/` (listing/privacy/build-config templates), `test-design.md`.

## Deliverables

- `src/build/init.mjs` + `src/tools/init/init-router.mjs` (wired in the dispatcher), the `sample` verb, the cleaned `listing.template.md`, the doctor hint reword.
- Tests covering the DoD rows on the fixture.
- Doc touch: `src/tools/README.md` (new verbs), `docs/kit-contract.md` (the init starter-templates + placeholder-icon kit-contract addition), `docs/source-layout.md` (new files). Full sweep is Phase 09.
- `findings/HANDOFF.md`: what changed, the DoD checks with output, deviations, and the Stage-B kit-contract note (the kit supplies the init starter `about`/`privacy`/`listing` + placeholder icon; its bin name).

## Constraints

- Phase 07 ONLY (M10 + M8 + N5). Touch no config resolver core, placeholders/credits, build/release ownership, itch-scenes/verify internals, touch, ROM-zip/licenses, or any kit repo.
- init NEVER edits `package.json` by default (D2), NEVER overwrites, is idempotent, has `--dry-run`, and never runs on install. The sample never writes into a consumer project.
- Console-neutral (no console facts in `src/` outside tests; the starter templates/icon are kit-supplied — use the fixture/SDK-fallback here and record the kit-contract addition).
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; `df -h` before heavy builds, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified.

## Time budget

Up to 2.5 hours (larger phase: three items).

## When done

Write `findings/HANDOFF.md` and return a terse report: files added/changed, the DoD checks each with command output proving pass/fail, deviations with justification, and the Stage-B kit-contract note.
