# 01-port findings

- `HANDOFF.md`: what landed, every command and its result, the suite numbers, what is unverified.
- `port-diff.md`: the diff before and after, the plan of moves, every remaining difference explained.
- `inventory.md`: the scratch-path table and the grep, hit by hit.
- `questions.md`: two things for Jason, neither blocking.
- `tool-updates.md`: the forked `frame-parity.mjs` and the two new tools.
- Evidence: `diff-before.txt`, `port-plan.txt` (the dry run), `port-moved-files.txt` (the 172 moved files), `nes-kit-before-port-manifest.txt` (the kit before the port, identical to phase 01's), `diff-after.txt`, `frame-parity-vs-copy.{txt,json}`, `frame-parity-vs-prerewire.{txt,json}`, `output-diff-vs-copy.{txt,json}`, `output-diff-vs-prerewire.{txt,json}`.

Reproduce: `node dev/20261203-nes-kit-port/01-port/tools/port.mjs --kit ../itch-io-nes-kit --copy tmp/nes-kit-copy --aside tmp/safe-to-delete/port-removed --replaced tmp/safe-to-delete/port-replaced --keep releases,.DS_Store` (dry run; `--apply` only on an unported kit), then the commands in `HANDOFF.md`.
