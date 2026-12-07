# TLDR: which emulator for the Game Gear kit

The job was to find an emulator the Game Gear kit can wrap for `100-squares.gg` and `square-lab.gg`, with a licence that lets the kit carry on without stopping for Jason. It can: two permissive cores ran both ROMs.

The pick is **mohrt/mastersystem**, a Master System and Game Gear emulator written in TypeScript and released under MIT. Its console bundles into one 88 KB JavaScript module with no WebAssembly and no browser globals, and the SDK's own inliner folds it the way it folds jsnes for the NES kit. Headless in Node it played through the squares title, menus and a calm board, ran the lab's fx, played a 440 Hz test tone on the correct speaker, and passed its own test suite plus the ZEXALL Z80 exerciser.

The runner-up is **Sandopolis**, a multi-system Sega emulator written in Zig, also MIT. Its prebuilt WebAssembly drew exactly the same pixels as mastersystem on every frame I compared, but it is 6 MB because it carries Genesis and Sega CD too, so every built game would carry about 8 MB of base64.

Genesis Plus GX served as a reference to check both against. Its licence forbids commercial use, so it can't go in the kit. It showed the same pictures, sometimes one frame earlier, except during the lab's whole-board fx, where it picked a different set of squares to fade.

The catch with mastersystem is the project around it. It is a month old, has one author, hasn't changed since October 31, and looks AI-written (the package is named `cursor-mastersystem`). There is no npm package, so the kit would vendor a bundle built from a pinned commit and own any fixes. It is about 3,200 lines, so that is manageable.

Nothing here was run in a browser or compared against Gearsystem, the emulator the game was tuned in. The HANDOFF lists the procedure for each.

## What Jason might want to weigh in on

- Owning a small frozen core (mastersystem) or depending on a bigger live one (Sandopolis). The survey says mastersystem, and the orchestrator can go ahead on that.
- The Game Gear's pixel aspect for the display setting: square or about 8:7.

## Next steps (pick any)

1. Build the kit on mastersystem, following the HANDOFF's build notes.
2. First do a 30-minute browser check of both cores in a sandboxed frame, then build.
3. Compare against Gearsystem on the Mac first, if timing accuracy matters before shipping.
