You are a BUILDER subagent — 08-touch-controls, round r2 (a scoped behavior change from Jason, NOT a defect fix).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/08-touch-controls" role="builder" -->

HARD RULE: make EXACTLY the one behavior change below, nothing beyond it. Round r1 built and verified (PASS) the touch-controls mechanism; you are changing only the DEFAULT visibility policy per Jason's decision D6. Do not redesign the factory, the Electron gate, or the layout.

Working folder (notes/scratch ONLY inside here; you also edit the Phase-08 product source named below):
`dev/20261216-kit-polish/08-touch-controls`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/08-touch-controls/tmp/subagent.env' && set +a
```

Read, in order:
1. The decision: `../00-epic-plan/decisions.md` D6 (auto-show on touch devices by default).
2. Your charter: `charter-builder.md`.
3. The r1 build + verdict: `findings/HANDOFF.md` (what r1 built — the factory, the gate, the toggle, `ui.touch`) and `findings/verifier-r1-v1-verdict.md` (PASS; the Electron-gate ruling). The spec: `../01-design/findings/build-plan.md` §touch.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

The one change — auto-show on touch devices by default (D6):
Today the pad and the toggle require `features.touchControls === true`, so with the default off a phone player gets nothing. Change the DEFAULT policy to: on a touch-capable browser (the r1 Electron/UA/protocol/`maxTouchPoints` gate UNCHANGED — keep it exactly), the pad is SHOWN by default; the developer opts OUT with `features.touchControls: false`; the player can hide/show via the on-page toggle (persisted as `ui.touch`), default visible. Precisely:
- The boot gate's feature check changes from "show iff `features.touchControls === true`" to "show unless the developer explicitly disabled it" — i.e. treat an unset/true value as ENABLED and only an explicit `false` as disabled. Make the SDK default for `features.touchControls` effectively TRUE so a kit/consumer that sets nothing auto-shows; set the FIXTURE schema default (and remove the explicit `touchControls: true` r1 put in the fixture example build-config, so the fixture proves AUTO-show with NO config setting it). Keep all the other gate conditions (not Electron, touch present, browser protocol) exactly as r1 left them.
- The on-page toggle must be present on any touch device where the feature is not developer-disabled, so the player can hide the pad and bring it back; `ui.touch === false` hides, otherwise shows. (Do NOT let the player re-enable when the developer set `features.touchControls: false` — dev-off is fully off: no pad, no toggle.)
- Electron and desktop: unchanged — never shown.

Prove it with tests (extend the existing specs; do not weaken them):
- Browser touch spec: a touch viewport with NO `features.touchControls` in config now SHOWS the pad (auto-show); `features.touchControls: false` shows NO pad and NO toggle; the player toggle hides then re-shows and persists across reload; a desktop/no-touch context still has no pad.
- Electron absence test: still passes (pad absent in the packaged app even with touch emulated) — this is the safety property, it must stay green.
- The N4 doctor behavior and `shell-boundary` purity: unchanged and green.
Re-run unit + browser + electron and report the new counts (baseline was unit 608 / browser 49 / electron 7 (+3 skip); yours may differ by the assertions you add — report the numbers and that 0 fail). `df -h /System/Volumes/Data` before the electron build; stop under 3 GB.

Write boundary: product source — ONLY `src/shell/boot.mjs` (the feature-default/gate logic), `src/shell/screens/controls-overlay.mjs` (toggle presence), `src/shell/screens/touch-controls.mjs` only if the default lives there, wherever the SDK `features.touchControls` default is set so an unset value resolves to enabled (the SDK base surface / boot — do NOT relocate the whole features block; the smallest change), the Fixture Pocket kit under `src/tests/fixtures/console/` (schema default + remove the example-config `touchControls:true`), the touch/doctor/shell test files under `src/tests/`, and the Phase-08 doc sections (`docs/kit-contract.md`, `docs/technical.md`) to state the auto-show default + the Stage-B contract. Do NOT touch the config resolver core semantics, placeholders/credits, build/release, itch-scenes/verify, init/sample, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-08-r2/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/html-single-file/web-craft.md`; `test-design.md`. Read the SDK `CLAUDE.md` in full (console-neutrality; the `src/shell/` boundary).

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; console-neutral (no console facts in `src/` outside tests); use Playwright not a browser MCP; do not present an unchecked claim as verified.

Constraints: ONE change (auto-show default per D6); keep the r1 Electron/UA/protocol gate exactly; dev-off is fully off (no pad, no toggle); the Electron-absence test must stay green; never name a file report/summary/analysis/findings.

Return-shape: your deliverable = auto-show-by-default implemented and tested, suites green. Write `findings/HANDOFF-r2.md` and return a terse report: the files changed, how the default now resolves (and how dev-off and the player toggle interact), the test evidence (auto-show with no config; dev-off suppresses; Electron still absent), the suite counts (0 fail), and the restated Stage-B contract (each kit defaults `features.touchControls` true or omits it).

(Model for this spawn: sonnet — set it on the Agent call.)
