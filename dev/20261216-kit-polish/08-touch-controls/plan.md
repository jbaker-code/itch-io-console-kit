# Plan — 08-touch-controls

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

TOUCH (Jason's added item #1016): these are console games people will open on a phone over itch, but the shell has no on-screen controls, so a stranger's game is unplayable on a touch device. Add comfortable on-screen touch controls in the WEB shell (itch + single-file builds) — NOT in the Electron desktop app — sized for a small screen, configurable on the page (on/off this epic). This also makes the dead `features.touchControls` switch real (N4). Authoritative spec: `../01-design/findings/build-plan.md` §touch (it cites the exact shell seams) and the N4 tie-in. Scope per D5-Q7: on/off + a good default layout; defer fine size/handedness (that edges deferred N2).

Console-neutral: the control surface reads the kit's `pad`/`buttons` (already passed into the shell via the adapter); it bakes in NO NES/GB/GG facts. The per-console button LAYOUT is a kit-contract addition (`pad.touch`), defaulting to a generic d-pad + action row derived from `pad.readmeOrder` when the kit supplies none — so this phase works on the Fixture Pocket kit with the default.

These run on iOS Safari over plain http on a LAN (how Jason opens them): use pointer events + `touch-action: none` on the pad surface; do not rely on anything unavailable over http.

Phase 08 ONLY. Touch no config resolver, placeholders/credits, build/release, itch-scenes/verify, init/sample, ROM-zip/licenses, or any kit repo (beyond the Fixture Pocket kit under `src/tests/` for a default `pad.touch` if needed).

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| On-screen touch controls drive the adapter on a phone viewport | new pure `src/shell/screens/touch-controls.mjs` + `boot.mjs` wiring + `src/shell/styles/touch.css` | A Playwright browser spec at a touch/phone viewport (touch emulation on): tapping the on-screen d-pad/action buttons calls `setButton(player,name,down)` and the frame/game state changes; multi-touch (a direction + an action together) works; `touch-action: none` stops the page scrolling/zooming on the pad. |
| Absent in Electron; web-only gating | `boot.mjs` wiring + the electron spec | The touch layer mounts only when the platform is a browser (not the Electron wrapper — gate on `platform.provided === false`) AND touch is available (`navigator.maxTouchPoints`/hasTouch); the Electron app shows no touch layer. |
| On-page on/off, persisted; `features.touchControls` real | `controls-overlay.mjs` (toggle) + `ui:v1` storage | A page control toggles the touch pad on/off and the choice persists through the existing `ui:v1` storage; the build-time `features.touchControls` sets the default; `features.touchControls` is no longer a no-op. |
| Purity + N4 | `shell-boundary.test.mjs`, `doctor.mjs` `config-features` | The new module is pure (DOM only via `boot.mjs`), so `shell-boundary.test.mjs` still passes; `doctor` no longer warns on `touchControls` but STILL warns on `gamepad`/`runtimeRemap`/`saveStates`. |
| No regression | the suites | unit + browser + electron stay green at the Phase 07 baseline (unit 599, browser 43, electron 6+3), plus new touch tests. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §touch in full (it names the mount point `#console-kit-stage`, the `setButton` seam = `adapter.button`, the `createInput` parallel, the blur/visibility release, and the `platform.provided` gate). Read `../02-config-foundation/findings/HANDOFF.md` for the `features`/config seam. Read the shell source: `boot.mjs`, `runtime/input.mjs`, `screens/controls-overlay.mjs`, `runtime/storage.mjs`, `platform.mjs`, and `shell-boundary.test.mjs`.
2. Build `src/shell/screens/touch-controls.mjs` as a PURE factory `createTouchControls({ root, pad, buttons, setButton, config, platform })` → `{ mount(), unmount(), isActive() }`, rendering an overlay in `#console-kit-stage`, translating pointer events to `setButton`. No DOM access except through the passed `root`. The d-pad = the directions in `buttons`; the action cluster = the remaining buttons in `pad.readmeOrder` order (or `pad.touch` if the kit supplies it).
3. Wire it in `boot.mjs` `wire()` after `createInput`: construct touch only when `config.features.touchControls === true` AND `platform.provided === false` AND touch is available; release all touch buttons alongside `input.releaseAll()` on blur/visibility. Add `src/shell/styles/touch.css` (44px targets, `touch-action: none` on the pad) merged by the builder; use neutral `--ui-*` variables (kit theme sizes its own pad).
4. On-page on/off: a control in `controls-overlay.mjs` toggling touch, persisted via the `ui:v1` record (new field). The page toggle overrides the build-time default per device. (Defer size/handedness per D5-Q7.)
5. N4: `features.touchControls` is no longer a dead switch — the SDK `config-features` doctor check must stop warning on it while still warning on the other three. (The kit schema `(v1.1)` tag drop is Stage B; the SDK side is the doctor check.)
6. Tests: a Playwright browser spec at a touch viewport (per the project's Playwright convention — NOT Chrome/Safari MCP); confirm Electron absence in the electron spec; a unit test for N4 doctor behavior; keep `shell-boundary.test.mjs` green. Re-run unit + browser + electron; `df -h` before builds; scratch under `$TMPDIR`.
7. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run test:*`, `df -h`, grep), Read, Edit, Write, Grep. Playwright for the touch browser spec (project standard). No Chrome/Safari MCP.

## Context — folders to read

- `../01-design/findings/build-plan.md` §touch (+ N4 tie-in) — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — the `features` config seam.
- `../00-epic-plan/{epic-plan.md,decisions.md}` (D5-Q7 scope).
- This repo: `CLAUDE.md` (the `src/shell/` imports-no-emulator rule + the shell-boundary line), `docs/kit-contract.md` (§5 pad geometry, §9 shell/theme), `docs/technical.md` (boot sequence), and the cited shell source + `src/tests/browser/` + `src/tests/unit/shell-boundary.test.mjs` + the Fixture Pocket kit.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/html-single-file/web-craft.md` (finger targets, touch-action, file:// support) and `ethos.md` BEFORE designing the controls; `conventions/project-structure/code-design.md` (pure factories, DOM only in the entry); `test-design.md` and `testing.md` (Playwright).

## Deliverables

- `src/shell/screens/touch-controls.mjs` (pure), `src/shell/styles/touch.css`, the `boot.mjs` wiring, the `controls-overlay.mjs` toggle + `ui:v1` field, the `doctor.mjs` N4 change.
- A Playwright touch browser spec + the N4 unit test; `shell-boundary.test.mjs` still green.
- Doc touch: `docs/kit-contract.md` §5 (the optional `pad.touch` layout kit-contract addition) + §9, `docs/source-layout.md` (new files), `docs/technical.md` (boot sequence). Full sweep is Phase 09.
- `findings/HANDOFF.md`: what changed, the DoD checks with output, deviations, and the Stage-B kit-contract note (`pad.touch` layout; `features.touchControls` drops its `(v1.1)` tag in the kit schema).

## Constraints

- Phase 08 ONLY (TOUCH + N4). Web-only — the Electron app must show no touch layer. On/off this epic; defer size/handedness (N2).
- Console-neutral: read the kit's `pad`/`buttons`; the per-console layout is a kit-contract addition with a generic default. `src/shell/` imports no emulator/adapter implementation (the boundary test holds this).
- Works on iOS Safari over plain http (pointer events, `touch-action: none`); nothing that needs https/localhost.
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; `df -h` before builds, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified.

## Time budget

Up to 2.5 hours (a new UI feature with a browser spec).

## When done

Write `findings/HANDOFF.md` and return a terse report: files added/changed, the DoD checks each with command output proving pass/fail (incl. the Playwright touch spec and the Electron-absence check), deviations, and the Stage-B kit-contract note.
