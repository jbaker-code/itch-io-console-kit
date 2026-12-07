# Session 0001 · 2026-12-02

> _Generated from `session-0001.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0001 · **closed** · schema 1.0.0 · id 3ac23b98…4cac (generated from: 081a344043f8)_

## Handoff

**Where we are:**
Scoped the itch-io-console-kit SDK: the console-agnostic core carved out of the NES kit (../itch-io-nes-kit) so Game Boy (DMG+Color) and Game Gear kits can depend on it as an npm package. This session was scoping only, by Jason's instruction — no developer work, no code, no trains.

Deliverables, all under dev/ (Jason redirected plans there, not docs/):
- dev/20261202-initial-research/notes.md — how the NES kit is built and where the 4 seams are (with path:line citations).
- dev/20261202-initial-research/carve-map.md — every NES-kit source file and its destination (SDK / SDK-generalise / Kit / New).
- dev/20261202-initial-version/plan.md — the SDK build plan: owner table, the 4 boundary seams, licensing posture, revised per-console recipe, phased rollout, open/locked decisions.
- Each dev folder has a README.md index.

Key finding: ~5/6 of the NES kit is console-agnostic and the seams already exist in code. The shell couples to the console through ONE line (nes-kit src/shell/app.mjs:31). The inliner (src/build/inline.mjs:498) already takes a `boundary` param. The CLI (src/tools/nes-itch.js) is already a copy-ready dumb dispatcher. So Phase 1 is extraction, not rewrite.

The one unsettled design point is seam 3e: ROM-header facts via a new adapter.describe(bytes) vs a per-kit header module the SDK doctor imports. Recommend describe(); settle in Phase 1 against the NES kit's existing green tests.

Note: an empty docs/ dir was retired to tmp/safe-to-delete/empty-docs-dir (I moved the first draft out of docs/ into dev/ after Jason's redirect). Jason can clear tmp/safe-to-delete when he likes.

**Next:**
Phase 0 (design) is complete and awaiting Jason's sign-off on the plan (dev/20261202-initial-version/plan.md) + carve map (dev/20261202-initial-research/carve-map.md). On his go-ahead, run Phase 1 as tpm-workflow trains: extract the SDK (tier-C code + the four seams) and refactor the NES kit to consume it with zero behaviour change, using the NES kit's green suite as the acceptance gate. Design/scoping only so far — no code written.

**In flight:**
- Phase 0 design review — plan at dev/20261202-initial-version/plan.md, carve map + portability tiers at dev/20261202-initial-research/ (carve-map.md, notes.md)

**Must not redo:**
- Re-exploring the NES kit from scratch (captured in dev/20261202-initial-research/notes.md with path:line citations)
- Widening scope to Nintendo DS (dropped 2026-12-02)
- Vendoring/sync-copying the SDK into kits (decided: npm dependency + inline from node_modules)
- Generalising tier-B items into the SDK — config schema, rom.mjs, mapper vocabulary, jsnes audio tuning stay PER-KIT (decided 2026-12-02); no adapter describe() seam

## Punchlist

**Open (3)**
1. `#1.1` Phase 0 gate: Jason reviews/approves the carve plan (dev/20261202-initial-version/plan.md) and carve map (dev/20261202-initial-research/carve-map.md) _(1h ago)_
2. `#1.2` Phase 1 (future session, tpm trains): extract SDK from NES kit + refactor NES kit to consume it with ZERO behaviour change; NES kit green suite (488 unit/37 browser/9 electron) is the acceptance gate _(1h ago)_
3. `#1.4` Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(1h ago)_

**Done (1)**
- ~~`#1.3` Settle seam 3e in Phase 1: adapter.describe(bytes) vs per-kit ROM-header module for the doctor (recommend describe())~~ _(closed 12:56)_

## Log
_Newest first._

2026-12-02 12:56:
🔹 DECISION — Tier B NES specifics (config schema, ROM-header module, 'mapper' vocabulary, jsnes audio tuning) stay per-kit; only already-portable (tier C) code moves to the SDK
why: Jason's call 2026-12-02; avoids the heavy schema-parameterisation and retires the seam-3e adapter describe(). SDK config/doctor engines consume kit-provided schema+rom by injection

2026-12-02 11:33: SCOPE — Scoping-only session (no code/trains per Jason). Produced dev/20261202-initial-research (notes.md, carve-map.md) and dev/20261202-initial-version (plan.md)

2026-12-02 11:33:
🔹 DECISION — Used folder name dev/20261202-initial-version, correcting Jason's typed '20161202' (year 2016)
why: today is 2026-12-02; a 2016 folder sorts wrong. Flagged to Jason to correct if he meant otherwise

2026-12-02 11:33:
🔹 DECISION — SDK is Apache-2.0 and bundles no emulator
why: a permissive emulator-free SDK can be consumed by a Tier B (GPL) kit; the kit's bundle takes its own emulator's tier

2026-12-02 11:33:
🔹 DECISION — Scope to Game Boy (DMG+Color) and Game Gear; drop Nintendo DS
why: DS breaks the shared model: dual screens vs single-canvas shell, touch input, ROMs over itch's 200MB/file limit, heavy GPL WASM core

2026-12-02 11:33:
🔹 DECISION — Consume the SDK as a real npm dependency and inline its modules out of node_modules (not a vendor/sync copy into each kit)
why: Jason asked for a true npm dependency; the inliner's boundary param already supports generalising to multiple roots
