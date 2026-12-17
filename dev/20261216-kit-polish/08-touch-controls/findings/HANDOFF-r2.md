# Phase 08 r2 — auto-show touch controls (D6)

One change: the default visibility policy.

- `src/shell/boot.mjs`: the gate's feature check is `features.touchControls !== false` (was `=== true`). The Electron/UA/protocol/`maxTouchPoints` conditions are unchanged. Toggle (`touchLabel`) exists exactly when `touchWanted`, so dev-off has no pad and no toggle; otherwise `ui.touch === false` hides, anything else shows.
- Fixture schema default `features.touchControls` is now `true`; the example build-config no longer sets it (auto-show proven with no config).
- Comments: `touch-controls.mjs` header. Docs: `kit-contract.md` §5, `technical.md` "Touch controls", `testing.md`.
- Tests: `touch.spec.mjs` gains a dev-off test (built page copied to scratch with config `touchControls:false`: no pad, no toggle, empty layer); the existing tests now run with no config setting it. Electron test message updated; the absence assertion is unchanged and green.

Suites: unit 608 pass / 0 fail; browser 50 pass / 0 fail; electron 7 pass / 0 fail (+3 skipped zips).

Stage-B contract: each kit defaults `features.touchControls` true in its schema, or omits it. The shell treats unset as on; only explicit `false` turns it off.
