# Verifier r1 v1 — 08-touch-controls verdict

## Overall: PASS (no FAIL; concerns listed below)

Re-ran all three suites myself (raw tails in `tmp/verifier-r1-v1/{unit,browser,electron}.txt`). Commands: `npm run test:unit`, `npm run test:browser`, `npm run test:electron` from the project root.

## Per-row

- DoD1 touch drives the adapter: PASS. `touch.spec.mjs` tests 37-42 all green in my browser run (49 passed). They use real CDP `Input.dispatchTouchEvent`: finger targets are at least 44px wide and tall (asserted for up/down/left/right/a/b/start), computed `touch-action` is `none` on the root and the buttons, a Start touch changes the frame and no touch does not, two fingers hold two buttons that lift independently, blur/hidden/overlay release, no pad without touch points. I read the factory: pointer events with per-pointer finger map and a ref-count per button, so a button two fingers hold is released only when the last lets go.
- DoD2 absent in Electron: PASS (see the gate ruling). Electron `touch` test (test 2) is green in my run: touch emulated at 5 points in the packaged app, `screen().touch` is null, layer empty and hidden, zero `[data-touch]`, no console errors. The test asserts the control (`maxTouchPoints > 0`), so only the gate can be what hides the pad.
- DoD3 toggle and persistence: PASS. Browser test 41 covers hide, survive reload, come back. Code: `ui.touch` is stored in `ui:v1` through `storage.setJSON`; `touchLabel` is passed to the overlay only when `touchWanted`, so no pad means no toggle (test 42 asserts no toggle on a desktop context). `features.touchControls` now gates the whole feature, so it is no longer a no-op.
- DoD4 purity and N4: PASS. `touch-controls.mjs` has one import (`./markup.mjs`) and reads only `pad`/`buttons`; shell-boundary tests are inside unit 608/608. `doctor.test.mjs:234-245` covers touchControls on with no warning, a stale `(v1.1)` schema tag still no warning, and `gamepad`/`runtimeRemap`/`saveStates` still warned in the mixed case (and `touchControls` absent from the message).
- DoD5 no regression: PASS. Unit 608 pass / 0 fail; browser 49 passed; electron 7 passed, 3 skipped (the non-mac-arm64 zips).

## Electron-gate ruling (deviation 1)

Gate in `boot.mjs`: `!platform.provided && !/\bElectron\//.test(navigator.userAgent) && protocol in {http:, https:, file:}`, then `features.touchControls === true`, `#console-kit-touch` present and `maxTouchPoints > 0`.

Acceptable as shipped. Three independent checks must all pass to show the pad, and the Electron test proves the combination hides it in the real packaged app. The default Electron UA always contains `Electron/<ver>` and the app's own scheme is `<scheme>://app`, so either signal alone would suffice.

False-positive (pad wrongly shown in Electron) routes: a future wrapper that overrides `setUserAgent` to drop the `Electron/` token AND serves over http/https/file. The app today uses a custom scheme, so the protocol check still hides it. Both would have to change at once.

False-negative (pad wrongly hidden in a real browser): a browser whose UA contains `Electron/` (an Electron-based browser or an embedded webview such as some Electron-shell wrappers) is correctly treated as Electron-like and loses the pad; that is rare and arguably right. A browser on another scheme (`blob:`, `data:`, `about:`, `chrome-extension:`) is hidden; the shipped single file runs over http(s)/file, so no real path is hit. A real iPhone/Android browser has no `Electron/` token, so it shows the pad.

Heuristic UA sniffing is the weak design point, though. Recommend a tracked follow-up: the desktop app advertises itself explicitly (a preload that fills `window.ConsoleKitPlatform`, or a `CONSOLE_KIT_DESKTOP` flag), after which the UA and protocol checks can go and `platform.provided` becomes the single gate, as the build-plan R4 intended. Not a blocker.

## Notes at true severity (not FAIL)

- Deviation 2 (current behaviour): the pad and the toggle exist only when `features.touchControls === true` AND browser AND touch device. With the build default off there is no pad and no toggle on a phone; the page toggle can only turn a default-on pad off (`ui.touch === false` = off), never turn on a default-off build. The fixture example is set to `true` for the spec. This is a product decision for Jason; it is a behavioural gap against the plan text ("page toggle overrides the default"), which is ambiguous.
- Deviation 3 / scope-outs: sliding a finger between d-pad directions is not supported (pointer capture pins a finger to the button it landed on), size/handedness deferred (N2), `verifyKit` does not validate `pad.touch` (documented unverified). The extra `releaseAll()`/`held()`/`screen().touch` hooks are additive. Accepted as scoped.
- Real iOS Safari over http is genuinely unverified: CI has only Chromium with CDP touch, so the pointer-event/`touch-action` behaviour on WebKit (page scroll, double-tap zoom, long-press callout) is untested. Manual check: serve the built single file over LAN http, open on an iPhone, Start, hold d-pad plus an action together, rotate, confirm no scroll/zoom/text-selection/callout and the toggle persists after reload.
- Test-adequacy: the builder reports a mutation (removed press call turned the Start-touch test red). I did not re-mutate (write boundary: no product source mutation). The Electron test is a sound adequacy case since it asserts the touch-points control, so a broken gate cannot pass by accident.
- Side effect to know: `npm run test:electron` rebuilt the fixture zip and moved the older zip into `tmp/safe-to-delete/electron/` (the build tool's own move-aside behaviour). No product source touched by me.
