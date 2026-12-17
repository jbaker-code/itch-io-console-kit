# HANDOFF — 01-design (kit-polish Stage A)

## Where it stands

The Stage-A build-plan is complete: `findings/build-plan.md`. It covers every in-scope Stage-A item (M2–M10, M12, N4, N5, N8 docs, M7 docs, TOUCH, stranger test), the locked layered-config implementation, the config-key surface with per-key SDK-vs-kit ownership, concrete `init`/`sample`/touch-controls specs, the enumerated kit-contract additions, and an ordered 8-phase build map (02–09) with acceptance triples and dependencies. Every claim is cited against real `src/` paths read on 2026-12-16; unverifiable claims are marked **(unverified)**.

No source was modified (plan-only round). Everything was read read-only.

## The one thing that gates the rest

**Phase 02 (config foundation + `paths.root`) is the keystone.** The new resolver `src/build/kit-config.mjs` (modelled on `node_modules/@codercowboy/claude-tpm/tools/lib/tpm-config-overlay.js`), the `paths.*` default (`./itch-io-kit/`), and the `build-config.json → itch-io-kit.cfg` migration thread through `loadConfig` (`src/build/config.mjs`), `routerKit()` (`src/tools/lib/router-kit.mjs`), `game-folder.mjs`, `names.mjs`, `build-all.mjs`, `release.mjs`, `doctor.mjs`. 03/04/05/07 depend on it; 06 and 08 are nearly independent and can run in parallel; 09 (stranger test + docs) runs last.

## Config-key placement, in brief

SDK owns the generic, console-neutral keys and their neutral defaults: `paths.*`, `romBuild`, `icon`/`electron.icon`, the metadata (`title/version/shareUrl/copyright/contactEmail/itchUser/privacyUrl/about`) now **null + placeholder-aware** (this is the M4 fix), `credits.{kit,emulator,claude}` (default true), `verify.{titleFrame,romCheck.presses}`, `itch.screenshots[]`, `shell.storagePrefix` (default `console-kit`), `display.scaling/background`, `features.*`, `names.*`, `targets`. The kit keeps the console facts: `display.aspect` enum, `shell.theme` enum, `shell.volume` default, `desktop.scheme` fallback, the button set / `keymap`, the `rom` extension validator, and its rung-5 `configDefaults`. This split honours CLAUDE.md (schema stays kit-owned); the SDK only adds a base schema/defaults for the NEW keys. See the §config-keys table.

## What needs Jason / the orchestrator to decide (open questions)

- **Q1 (Jason, scope):** full schema split vs the minimal cut (SDK owns only the new keys). Recommendation: minimal cut — bounds Phase 02 and keeps the schema kit-owned per CLAUDE.md.
- **Q2 (Jason, already queued):** `itch-io-kit.cfg` vs `.config.json`. Recommendation `.cfg` with comment-key tolerance.
- **Q3 (Jason):** keep `CONSOLE_KIT_*` (root/process plumbing) alongside the new per-key `ITCH_IO_KIT_*` (config values), or unify. Recommendation: keep both; different jobs.
- **Q4 (Jason):** legacy `build-config.json` precedence — same rung as the new cfg (error if both) or strictly below. Recommendation: same rung, error if both.
- **Q5 (Jason):** `sample` output folder name and whether it is its own suite or `build sample`.
- **Q6 (orchestrator):** M12 `rom`-accepts-a-path is a kit-schema (tier B) validator relaxation — confirm allowed; the copy mechanism itself is SDK/neutral.
- **Q7 (orchestrator):** scope of TOUCH on-page configurability for round 1 (recommend on/off + good default; defer size/handedness if Phase 08 runs long — it edges deferred N2).

## Risks the build rounds must not walk into

- **R1:** the config migration touches `loadConfig` + every router + every build lib; a wrong move breaks all three kits at Stage-B `npm update`. The legacy-read + `config-legacy-file` doctor warning is the mitigation; land it behind the green fixture suite first.
- **R3:** the stranger test (pack+install+full Electron build) is heavy; keep it a separate `test:stranger` script, NOT in `npm test`; **(unverified)** it fits the VM budget — dry-run it in Phase 09 after `df -h /System/Volumes/Data`.
- **M5 subtlety:** `release.mjs` `planSnapshot` currently copies arbitrary non-recognised files in `dist/` (ROMs, prototypes, a trailer) because its filter only excludes OTHER games' recognised outputs. The `paths.dist`=kit-folder default is the structural fix; the filter-inversion is the defence. Both are in Phase 04.

## Pointers for the next agent

- Build-plan: `dev/20261216-kit-polish/01-design/findings/build-plan.md` (the authoritative design; §config-system, §config-keys, §per-item, §commands, §touch, §kit-contract, §phase-map, §risks).
- The resolver model to copy: `node_modules/@codercowboy/claude-tpm/tools/lib/tpm-config-overlay.js` (`deepMerge`, `resolveLayers`, `setLayer`, `getAtPath`) and its porcelain `tools/config/tpm-config-router.js`.
- Key SDK files cited throughout: `src/build/config.mjs`, `src/kit/load-kit.mjs`, `src/build/game-folder.mjs`, `src/build/names.mjs`, `src/build/build-all.mjs`, `src/build/release.mjs`, `src/build/doctor.mjs`, `src/build/notices.mjs`, `src/build/shell-texts.mjs`, `src/shell/screens/about-screen.mjs`, `src/shell/boot.mjs`, `src/shell/runtime/input.mjs`, `src/build/itch-scenes.mjs`, `src/build/itch-verify.mjs`, `src/tests/electron/electron.spec.mjs:58`, `src/itch/listing.template.md`, and the kit schema shape in `src/tests/fixtures/console/src/build/schema.mjs`.
