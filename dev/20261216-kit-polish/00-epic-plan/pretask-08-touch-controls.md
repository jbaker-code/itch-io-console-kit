# Pre-task acceptance — 08-touch-controls round

**Round:** 08-touch-controls (epic kit-polish, Stage A / console-kit).

**Roster:** team `ship` — builder then verifier on Sonnet, verify↔bug-fixer loop on FAIL.

**Definition of done:** the Phase 08 acceptance triples from `01-design/findings/build-plan.md` §touch and §phase-map — on-screen touch controls in the web shell (a new pure `src/shell/screens/touch-controls.mjs`, boot wiring web-only and touch-gated, `touch.css`, an on-page on/off toggle persisted via `ui:v1`), drive the adapter on a phone viewport, ABSENT in the Electron app, `features.touchControls` made real, `shell-boundary.test.mjs` still green; N4 keeps warning on `gamepad`/`runtimeRemap`/`saveStates`.

**Scope (D5-Q7):** on/off + a sensible default layout THIS epic; fine size/handedness deferred (edges N2).

**Accepted:** standing autonomous-train grant (jbc-train-auto-run, Jason 2026-12-16); the epic's Gate-B spawn sign-off covers subsequent Stage-A phases. TOUCH is Jason's added item (#1016), the top consumer need for phone play over itch.
