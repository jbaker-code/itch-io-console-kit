# Pre-task receipt — one-off: scratch under the project-named OS temp subfolder

One phase, one builder, no train. Recorded in session 0003 on 2026-12-02.

## Roster

- 01 scratch-subdir (build): one builder on sonnet. Move every scratch path the project's scripts, tools and tests make from directly under the OS temp dir (or `<tmpdir>/console-kit/`) to `<tmpdir>/itch-io-console-kit/`, update the docs that quote the old path, run the unit suite.
- Time 2h, retries 5. Disk check (3 GB free or more) before the spawn: 13 GB free.

## Orchestrator calls (made under the jbc-train-auto-run rule 3, no roster was shown to Jason first)

- Role is builder, not a full team: Jason asked for "a subagent".
- Scope is this project only. The Game Boy kit and tmp/nes-kit-copy have their own scratch paths and are listed as a follow-up.
- No separate verifier: the unit suite is the check, and the orchestrator reads the builder's handoff and greps for leftovers.

## Jason's direction (quoted)

> okay go have a subagent look through the scripts we have in this project and have it update them to be under that project-named TMPDIR subdir for the OS vs just right in the TMPDIR

**Accepted:** explicit direction to spawn one subagent on this task; defaults for everything else
