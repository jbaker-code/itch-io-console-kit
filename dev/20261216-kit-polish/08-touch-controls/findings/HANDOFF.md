# Phase 08 — touch controls + N4: HANDOFF

Status: built, all three suites green (see the table). Round r1.

## Files

Added: `src/shell/screens/touch-controls.mjs`, `src/shell/styles/touch.css`, `src/tests/unit/touch-controls.test.mjs`, `src/tests/browser/touch.spec.mjs`.
Changed: `src/shell/boot.mjs` (wiring, `screen().touch`, release on blur/hidden/screen open), `src/shell/screens/controls-overlay.mjs` (the Touch controls toggle, `touchLabel`/`onTouch`/`setTouchLabel`), `src/shell/index.template.html` (`#console-kit-touch` in the stage), `src/build/doctor.mjs` (N4: `READ_FEATURES`), `src/tests/unit/doctor.test.mjs`, `src/tests/electron/electron.spec.mjs` (`touch` test), fixture `schema.mjs` (dropped `(v1.1)` on touchControls), fixture `example/build-config.json` (`touchControls: true`), docs: `kit-contract.md` §5, `source-layout.md`, `technical.md` ("Touch controls"), `testing.md`.
`touch.css` needed no builder change: the single-file builder merges every `src/shell/styles/*.css`. `storage.mjs` unchanged (`ui:v1` is a free-form object; `ui.touch` is a boolean).

## Definition of done

| Claim | Artifact | Check / result |
|---|---|---|
| Pure factory, mount/unmount/isActive, drives `setButton(1,name,down)` | `touch-controls.mjs` | `touch-controls.test.mjs` 8 pass; `shell-boundary.test.mjs` green (in unit 608/608) |
| Wired only when feature on + browser + touch; released on blur/hidden/screen open; on/off toggle via `ui:v1` | `boot.mjs`, `controls-overlay.mjs` | `touch.spec.mjs` 6 pass (real CDP touch input; layout ≥44px and `touch-action: none`; Start touch changes the frame hash, control without touch does not; 2-finger hold; blur/hidden/overlay release; toggle persists over reload; no pad without touch). Mutation: removing the press call turned the Start-touch test red, restored → green |
| Electron shows no touch layer | `electron.spec.mjs` `touch` test | red before the gate fix (pad drawn), green after; electron 7 passed (6 + new), 3 zips skipped "not built" as before |
| N4: doctor stops warning on touchControls, still warns gamepad/runtimeRemap/saveStates | `doctor.mjs`, `doctor.test.mjs` | doctor.test 76→77 pass incl. a case where the schema still tags `(v1.1)` |
| Baseline held + new tests | | unit 599→608 pass / 0 fail; browser 43→49 pass; electron 6→7 pass (+3 skipped zips) |

## Deviations (with justification)

1. **Electron gate is not `platform.provided`.** The build-plan (R4) assumed the Electron wrapper fills `window.ConsoleKitPlatform`. It does not: `main.js` has no preload (E5), so `platform.provided` is false in the app too. The Electron spec proved it (pad was drawn with touch emulated). The gate in `boot.mjs` is `!platform.provided && no "Electron/" in the user agent && location.protocol in http/https/file`. `platform.provided` is kept for a future wrapper that does fill it. Recorded in `docs/technical.md`.
2. **Gate = feature true**, as instructed, so a build with `features.touchControls` false has no pad and no toggle even on a phone; the page toggle only overrides a build default of "on" (`ui.touch === false` = off). The build-plan's wording ("page toggle overrides the default") could also be read as letting a player turn it on when the build default is off; not done, say if wanted.
3. Factory returns two extras (`releaseAll()`, `held()`), and `screen()` gains `touch: { active, held } | null` for the browser specs.
4. Fixture example `touchControls` is now `true` (needed for the spec); touchControls cannot show on desktop (no touch points), so other specs are unaffected.
5. Not done (scoped out): finger sliding between d-pad directions; size/handedness (deferred N2); `verifyKit` validation of `pad.touch` (docs mark it unverified; define-kit.mjs is outside the write boundary).

## Unverified

Real iOS Safari over plain http: only Chromium with CDP touch is in the suite. Settle it by opening the built single file from an iPhone over the LAN (`fixture-itch dev`/any http server), start, tap/hold the pad, rotate, check no page scroll/zoom.

## Stage-B kit-contract note

Each kit: drop the `(v1.1)` tag from `features.touchControls` in its schema description (the SDK no longer warns either way); optionally add `pad.touch = { dpad, actions, center }` (kit-contract §5) if the generic layout from `pad.readmeOrder` is wrong for the console (e.g. a Game Boy: `actions: ['b','a']`, `center: ['select','start']`; the default would place Select/Start in the action cluster). Test hooks `screen().touch` is new, additive.
