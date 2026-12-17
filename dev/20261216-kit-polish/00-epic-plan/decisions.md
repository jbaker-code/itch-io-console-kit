# Decisions — kit-polish

Decisions + the raise-to-user queue. Newest first.

## D7 · Phase 10 verdict accepted → Stage A closed (2026-12-16, orchestrator)

The Phase 10 verifier returned PASS on all five DoD rows, with two mutations proving the pinning tests can fail (a `<contact-email>` placeholder in the ROM how-to-run → stranger step 4 red; licences loose in the ROM-zip root → unit contents test red), both restored. No FAIL, so no bug-fixer round was spawned (auto-run grant item 2: bug-fix only on a real finding). Orchestrator accepts the PASS and closes Phase 10, which is the last Stage-A phase, so **Stage A is complete**. Non-blocking caveats carried to the punchlist (Windows Electron layout unverified; `build rom` standalone verb untested; one unexplained itch-cli/images flake; `itch-verify` `licenses/` allowance not mutation-tested) — none gate the push. Next action is the push gate, which is Jason's; the orchestrator holds and does not begin Stage B.

## D5 · 01-design question resolutions (2026-12-16, orchestrator; Q1/Q2 defer to Jason, flagged)

The design round (`01-design/findings/build-plan.md`) surfaced Q1–Q7. Resolutions used by the build phases:

- **Q1 schema split — MINIMAL cut.** The SDK ships a small base schema/defaults for the NEW neutral keys only (paths, romBuild, icon, credits, verify, itch.screenshots, electron.icon, shell.storagePrefix); the existing per-game keys stay in the kit schema (Stage A), with the placeholder→null default flip done kit-side in Stage B. This preserves CLAUDE.md's "schema stays kit-owned" invariant and bounds the Phase 02 keystone. A full relocation of identity/display/features/shell/texts into an SDK base schema would relax that invariant — NOT done this epic; if Jason ever wants it, it is a separate decision. (Orchestrator call; surfaced to Jason.)
- **Q2 file name — `itch-io-kit.cfg`** (JSON with comment-key tolerance, strip `_comment`/`$comment` on read). Jason named `.cfg` in his 2026-12-16 message; build code opens the fixed name and never depends on the extension.
- **Q3 env namespace — keep both.** `CONSOLE_KIT_PROJECT`/`CONSOLE_KIT_ROOT` stay as process/root plumbing (they set `projectRoot`, the anchor); the new per-key `ITCH_IO_KIT_*` are config-value overrides at rung 1. Different jobs; not unified.
- **Q4 legacy `build-config.json` — same rung as `itch-io-kit.cfg` (rung 2), error if both present.** A `config-legacy-file` doctor warning tells the developer to run `init`/rename. Keeps the three kits building through Stage B's `npm update`.
- **Q5 `sample` — its own top-level `sample` verb, output to `sample/dist/` under the kit root** (never the consumer `paths.dist`). Replaces today's silent empty-`game/`→`example/` fallback.
- **Q6 (orchestrator) — APPROVED.** Relaxing the kit schema `vRom` validator to accept an out-of-folder path is an allowed kit-contract change (tier B); the path-copy mechanism itself is SDK and console-neutral.
- **Q7 (orchestrator) — on/off + a sensible default touch layout THIS epic; defer fine size/handedness.** The feedback's "configurability in the page" is met by an on/off toggle this round; finer skinning edges deferred N2 and would bloat Phase 08.

## D6 · Touch controls auto-show on touch devices by default (2026-12-16, Jason, Gate)

Touch controls appear automatically on a touch-capable browser (never desktop/Electron) without the developer setting anything. The developer can force them off with `features.touchControls: false`; the player can hide them with the on-page toggle (persisted per device). Rationale: phone playability is the whole reason TOUCH was added, so a naive consumer's game must be phone-playable out of the box. Implemented as Phase 08 round r2 (change from the as-built opt-in). Stage-B contract: each kit defaults `features.touchControls` to true (or omits it so the SDK default applies); a kit still defaulting it false would suppress auto-show.

Tracked follow-ups from Phase 08 (non-blocking): (a) the Electron gate uses a UA/protocol heuristic because the desktop app has no preload — a cleaner fix is the app advertising itself (preload filling `ConsoleKitPlatform`, or a flag) so `platform.provided` is the single gate as the build-plan intended; (b) real iOS Safari over plain http is unverified in CI (only Chromium CDP touch) — Jason to manually check on an iPhone over the LAN: Start, hold d-pad + action together, rotate, confirm no scroll/zoom/callout and the toggle persists.

## D4 · Two added ship/packaging items (2026-12-16, Jason)

- **ROM zip ship target (#1018).** A second itch download: a zip with the raw ROM plus text docs (license/NOTICE info + a short how-to-run-on-your-own-hardware/emulator note), built like the itch zip. Largely SDK (new build target + text assembly via config paths/metadata); a kit may supply a default how-to-run blurb (kit-contract addition). Lands as Phase 10.
- **licenses/ subfolder (#1019).** The Electron app (and likely the itch zip) dumps many license/NOTICE files in the package root; collect them into a `licenses/` subfolder across the itch zip, the Electron app, and the new ROM zip. The build round first determines the source (electron-builder bundling vs our copying) to confirm it is SDK-fixable. Lands as Phase 10 (packaging). `NOTICE.console-kit.txt` must still ship (CLAUDE.md).

## D3 · Layered `itch-io-kit.cfg` config system (2026-12-16, Jason)

**What.** Consuming projects configure a kit through one standardized JSON file, `itch-io-kit.cfg`, resolved through a layered precedence stack by a shared config resolver, exposed as a `config` verb (getter/setter + "where does this value resolve from"), modelled on claude-tpm's resolver. This subsumes today's per-file `build-config.json`.

**Why.** The consumer feedback showed per-game facts hardcoded in the kit and placeholders leaking into builds; a documented, layered config with sane defaults is the clean fix, and it lets a project override anything without copying a whole file.

**Precedence (highest wins), per-key deep merge (D3a):**
1. Env var (per-key, prefix `ITCH_IO_KIT_` over the uppercased dotted path — to be finalized by the design round; must reconcile with today's `CONSOLE_KIT_PROJECT` / `--project`).
2. `./itch-io-kit.cfg` (project root).
3. `./itch-io-kit/itch-io-kit.cfg` (project subfolder).
4. `~/.itch-io-kit/itch-io-kit.cfg`.
5. Defaults = the kit's declared console-specific defaults deep-merged over the SDK's generic defaults (two sub-layers: `node_modules/itch-io-<console>-kit` over `node_modules/itch-io-console-kit`). This is how console facts stay out of the SDK yet ship a sane default.

**Default root (D3b).** `paths.root` defaults to `./itch-io-kit/`; `game/`, `dist/`, `releases/` hang off it. A fresh consumer gets exactly one new folder, never a bare `game/`/`dist/` in their repo root. Every path independently overridable. This is also the answer to M5's output-folder ask (output = `paths.dist`). Layers on today's `projectRoot` anchor: `projectRoot` stays the consumer repo (cwd, `--project`-overridable); `paths.root` is the kit working subfolder under it.

**Non-configurable fundamentals (D3c).** The internal layout under a resolved path (move `dist`, don't rename `dist/web` vs `dist/electron`), the storage-key scheme, the single-file inliner rules, and scratch always to `$TMPDIR` (never onto the share).

**Key ownership.** SDK-neutral keys live in the SDK default config + schema; the kit owns its config schema extension (tier B rule) and supplies rung-5 console defaults (touch layout, neutral verify presses, theme, save-key prefix).

## D3a · Config layers combine by per-key deep merge (2026-12-16, Jason, Gate)

A project file sets only what it overrides; everything else falls through to kit then SDK defaults. (vs per-file whole-file-wins.)

## D2 · init stays npx-only by default (2026-12-16, Jason, Gate)

`init` writes `itch-io-kit.cfg` + the `./itch-io-kit/` skeleton + `.gitignore` + placeholder icon, and does NOT edit the consumer `package.json`. It prints `npx <kit> <verb>` for the suite. A `--with-scripts` flag adds convenience npm scripts for those who want them. Smallest footprint.

## D1 · Consumer CLI = per-console bin + documented generic (2026-12-16, Jason, Gate; closes session-0005 punchlist #5.1 naming)

Keep the per-console bins (`nes-itch`, `gb-itch`, `gg-itch`) as the real entry points (console is clear at a glance); document `npx <your-kit>` generically. The config verb is `npx nes-itch config get <key>`. (Not a single `itch-io-kit` bin; not both.)

## Scope + model decisions (2026-12-16)

- Scope: all 12 MUST + N4/N5/N8 + TOUCH + stranger test; defer N1/N2/N3/N6; opportunistic N7/N9. All three kits get Stage B; Jason gates each publish.
- 01-design on Opus; build rounds default Sonnet.

## Raise-to-user queue

- RESOLVED: file name/extension → `itch-io-kit.cfg` (D5 Q2, Jason named it). Env-var scheme → keep both namespaces (D5 Q3).
- FOR JASON TO WEIGH (non-blocking; orchestrator proceeding on the minimal cut): Q1 schema split is being done as the MINIMAL cut to preserve the CLAUDE.md "schema stays kit-owned" invariant. If Jason ever wants the full relocation into an SDK base schema, that is a separate, larger decision — flag raised, not acted on.
