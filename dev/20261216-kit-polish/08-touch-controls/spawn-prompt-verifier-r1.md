You are a VERIFIER subagent — 08-touch-controls, round r1, verifier v1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/08-touch-controls" role="verifier" -->

HARD RULE: you report a VERDICT, you do NOT fix or build. Name problems precisely and hand them back; never leave product source mutated.

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/08-touch-controls`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/08-touch-controls/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — adversarial posture.
2. Your plan: `plan.md` — the five-row Definition of Done.
3. The spec + the builder's claims: `../01-design/findings/build-plan.md` §touch (+ risk R4), and the builder's `findings/HANDOFF.md` here (the build, the 3 deviations, the Stage-B note, the unverified iOS item).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Adversarially verify TOUCH + N4. Re-run, do not trust the numbers.
- DoD1 (touch drives the adapter on a phone viewport): run the Playwright touch spec yourself; confirm taps call `setButton` and change frame state, multi-touch holds two buttons independently, `touch-action: none` and ≥44px targets hold.
- DoD2 (web-only; ABSENT in Electron) — THE KEY ONE: the builder changed the gate (deviation 1) because `platform.provided` is false in Electron too (no preload). The gate is now: not `platform.provided`, UA has no `Electron/`, protocol is http/https/file. STRESS THIS: run the electron `touch` test (it emulates touch points in the packaged app and asserts no layer) and confirm it passes; then reason about false-positives/negatives — is UA-sniffing `Electron/` robust (it is present in the Electron UA regardless of protocol)? Does a real touch BROWSER still show the pad (no `Electron/` in UA)? Name any way the gate could wrongly show in Electron or wrongly hide in a browser. Say whether the heuristic is acceptable or whether a cleaner signal (the Electron app advertising itself via preload/flag) should be a tracked follow-up.
- DoD3 (on-page toggle, persisted; `features.touchControls` real): confirm the toggle appears only when the pad exists, stores `ui.touch` in `ui:v1`, and persists across reload.
- DoD4 (purity + N4): confirm `shell-boundary.test.mjs` still passes (the new module is pure); confirm `doctor` no longer warns on `touchControls` (even with a stale `(v1.1)` schema tag) but STILL warns on `gamepad`/`runtimeRemap`/`saveStates`.
- DoD5 (no regression): re-run unit + browser + electron; confirm unit 608, browser 49, electron 7 (+3 skipped).

Also assess at true severity, but do NOT treat as FAIL (orchestrator is handling them): deviation 2 (feature-gate-only: with the build default off there is no pad AND no toggle on a phone — a PRODUCT decision the orchestrator is putting to Jason; just confirm precisely what the current behavior is so the orchestrator can act on his answer); deviation 3 (slide-between-dpad, size/handedness, `pad.touch` `verifyKit` validation all deferred/out of scope); and the unverified real-iOS-Safari-over-http item (CI only has Chromium CDP touch — confirm that is the genuine limit and name the manual check). Console-neutrality: `src/shell/touch-controls.mjs` reads only the kit's `pad`/`buttons` and imports no emulator/adapter; the `src/shell/` boundary holds.

Write boundary: verdict + evidence ONLY inside your working folder; verdict → `findings/verifier-r1-v1-verdict.md`; scratch → `tmp/verifier-r1-v1/` and `$TMPDIR/itch-io-console-kit/kit-polish-08-verify/`. Touch NO product source and no other phase folder.

Hard rules: no `git`; no `rm`; Markdown one unwrapped line per paragraph; `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; capture the exact command + output behind every PASS/FAIL; never leave product source mutated; use Playwright not a browser MCP; never name a file report/summary/analysis/findings (the verdict file name above is correct).

Return-shape: your deliverable = `findings/verifier-r1-v1-verdict.md` — overall PASS/FAIL, per-DoD-row result with command+output evidence, the Electron-gate robustness ruling, and the notes on deviation 2 / deviation 3 / the iOS-unverified item. Return a terse report: overall verdict, each row, the Electron-gate assessment, and any FAIL/concern.

(Model for this spawn: sonnet — set it on the Agent call.)
