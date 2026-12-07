# Questions (builder, 03-nes-copy-consume)

No open questions that block. Decisions I made that the owner may want to reverse:

1. The SDK is a `dependencies` entry (`file:../..`) of the copy, not a dev dependency: the kit's shipped page code imports it at build time and its CLI runs on it. Say if the real NES kit should list it under `devDependencies` instead.
2. `itch.titleFrame` (SDK change G6) is a new optional manifest field. The alternative was deriving the frame from `romCheck.presses`; I kept it explicit because the two answer different questions (when does Start work in the gate versus in the finished title).
3. `bin/nes-itch` is now a node file, not a bash shim, so it needs `node` on PATH (it always did, through the shim).
