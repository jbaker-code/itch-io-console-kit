# Open questions — 01-design

The full detail (with recommendations) is in `build-plan.md` §open-questions and `HANDOFF.md`. Summary:

- Q1 (Jason): full config schema split vs minimal cut (SDK owns only the new neutral keys). Rec: minimal cut.
- Q2 (Jason, queued): `itch-io-kit.cfg` vs `itch-io-kit.config.json`. Rec: `.cfg` with comment-key tolerance.
- Q3 (Jason): keep `CONSOLE_KIT_*` alongside per-key `ITCH_IO_KIT_*`, or unify. Rec: keep both.
- Q4 (Jason): legacy `build-config.json` precedence (same rung, error if both / strictly below). Rec: same rung.
- Q5 (Jason): `sample` output folder name + own-suite-vs-`build sample`.
- Q6 (orchestrator): confirm M12 `rom`-accepts-a-path kit-schema validator relaxation is an allowed kit-contract change.
- Q7 (orchestrator): scope of TOUCH on-page configurability for round 1. Rec: on/off + good default; defer size/handedness.

No blocker halted the round; all questions are design choices surfaced for review, not gaps that stopped planning.
