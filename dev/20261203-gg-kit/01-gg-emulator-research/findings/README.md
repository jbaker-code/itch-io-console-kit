# findings/ index

- [TLDR.md](TLDR.md): the result in plain prose, and what is left to decide.
- [emulator-survey.md](emulator-survey.md): recommendation first (mohrt/mastersystem, MIT; runner-up Sandopolis, MIT), the ranked field, adapter fit, inlining, licence evidence for 20 emulators.
- [probe-log.md](probe-log.md): the headless runs: ROMs and hashes, exact commands, the checkpoint table for three emulators, audio from a tone ROM, adapter checks, the core's own tests.
- `probe-output/`: raw JSON per emulator and run, `comparison.json`, `adapter-fit.json`, ten PNGs.
- [HANDOFF.md](HANDOFF.md): what the build phase must know, and what is unverified with the procedure for each.
- [questions.md](questions.md): three optional questions for Jason, none blocking.

Tools (in `../tools/`, all with a usage header, all paths as flags): `build-mastersystem-bundle.mjs`, `make-tone-rom.mjs`, `probe-lib.mjs`, `driver-mastersystem.mjs`, `driver-sandopolis.mjs`, `driver-gpgx.mjs`, `probe.mjs`, `run-probes.mjs`, `check-adapter-fit.mjs`, `phase-compare.mjs`. They are probe tools for this round, not ship-intended.

Reproduce: `probe-log.md`, section "Commands (exact)".
