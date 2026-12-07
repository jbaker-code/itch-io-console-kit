# Pre-task receipt — epic: SDK extraction + GB kit

Covers all five phases of this epic (01 nes-copy-baseline, 02 sdk-extract, 03 nes-copy-consume, 04 gb-emulator-research, 05 gb-kit-build). Presented to Jason in session 0002 on 2026-12-02.

## Roster shown

- 01 nes-copy-baseline (ship): builder, verifier. Copy ../itch-io-nes-kit to tmp/nes-kit-copy (no .git, dist, releases), npm install, run its suite, record baseline results and build-output hashes.
- 02 sdk-extract (full): planner, builder, test-writer, documentarian, verifier. Generic code and the four seams into this repo's src/, with the SDK's own suite.
- 03 nes-copy-consume (ship): builder, verifier. Rewire tmp/nes-kit-copy to depend on the SDK; parity gate against the 01 baseline.
- 04 gb-emulator-research (research): researcher, in parallel with 02. Train stops for Jason's emulator approval before 05.
- 05 gb-kit-build (full): planner, builder, test-writer, documentarian, verifier. ../itch-io-gb-kit against squares.gbc and squares.gb.
- On FAIL only: verify and bug-fixer loop, cap 3, then halt and report.
- All subagents sonnet. Time 2h per agent (02 and 05 builders 3h). Retries builder 5, everyone else 1. Test and build scratch in os.tmpdir. Disk check (3 GB free or more) before every spawn.

## Orchestrator calls flagged alongside the roster

- Sonnet everywhere and loop cap 3 (config says opus and cap 5; Jason's prefs and the auto-run rule applied).
- Parity in phase 03 is a green suite plus build-output diffs limited to the neutral rename, not byte-for-byte.
- Working names @codercowboy/console-kit and gb-itch are used unless Jason says otherwise.
- tmp/nes-kit-copy stays under this project's tmp/ as Jason asked, despite tmp/ being non-durable by his prefs.

## Jason's response (quoted)

> all defaults, kick off the train.

**Accepted:** all defaults
