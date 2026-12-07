# 20261202 — initial research

Investigation of the NES kit to decide what the `itch-io-console-kit` SDK should contain and how it splits from a per-console kit. No code written; this folder is findings only.

- [notes.md](notes.md) — how the NES kit is built and where the four seams are, with `path:line` citations.
- [carve-map.md](carve-map.md) — every NES-kit source file and its destination (SDK / SDK-generalise / Kit / New).

The plan these findings feed: [`../20261202-initial-version/`](../20261202-initial-version/).

**Decisions locked this session (2026-12-02):** inline the SDK from `node_modules` (a true npm dependency); scope to Game Boy (DMG + Color) and Game Gear, Nintendo DS dropped; the SDK is Apache-2.0 and bundles no emulator.
