# 20261202 — initial version plan

The plan for building the first version of the `itch-io-console-kit` SDK: carving the console-agnostic core out of the NES kit, publishing it as an npm package, and having the per-console kits depend on it. No code written this session; this folder is the plan only.

- [plan.md](plan.md) — the SDK plan: what the SDK owns vs a kit owns, the four boundary seams, licensing posture, the revised per-console recipe, the phased rollout, and the open/locked decisions.

Grounded in the research folder [`../20261202-initial-research/`](../20261202-initial-research/).

## The rollout in one glance

- **Phase 0 — design (this folder).** Done when Jason signs off on the boundary and the carve map.
- **Phase 1 — extract the SDK, make the NES kit consume it with zero behaviour change.** The NES kit's existing green suite is the acceptance gate.
- **Phase 2 — the Game Boy kit (DMG + Color).**
- **Phase 3 — the Game Gear kit.**

Each later phase runs as claude-tpm workflow trains under `dev/`. Nothing here starts a train; the build begins in a future session on Jason's go-ahead.
