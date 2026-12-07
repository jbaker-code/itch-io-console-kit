# Alternatives and the wider world

`@codercowboy/console-kit` is the part of my itch.io emulator kits that does not care which console it is wrapping: the browser shell, the single-file build, the itch.io zip, the unsigned Electron apps, the doctor and the CLI factory. It has no emulator in it, so on its own it plays nothing. This is not the only way to put a retro game on itch.io, and if one of the things below fits your problem better, go use that instead. Back to the [README](../README.md).

> Researched and checked on 2026-12-02. Each external page below was loaded on that date and the one-line descriptions come from what the page said. I left out star counts and download numbers, and I dropped anything I could not load. Projects change names and licences, so look at the page before you rely on a line here.

## 1. The closest analogs

- **[EmulatorJS](https://emulatorjs.org/)** is an open-source way to run emulated games in a web page by embedding an emulator, built on RetroArch's libretro cores. Its front page says it is easy to embed with a few lines of code. It does not say on that page which consoles it covers or under what licence, so read its repository before you commit. **Pick it instead when:** you want a browser player for many consoles and you are happy with its look and its way of loading ROMs. My kits are one console each, with the ROM folded into one HTML file and a settings walk that is written for that console.
- **[RetroArch](https://github.com/libretro/RetroArch)** is the reference frontend for the libretro API, and it loads emulators as dynamic libraries called cores. Its repository lists an Emscripten (WebAssembly and JavaScript) platform among its targets, and says it is GPL v3. **Pick it instead when:** you want a full desktop or web frontend with every console under one roof, and you do not need a single small file you can drop on itch.io.

## 2. Adjacent: single-file bundlers

- **[vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)** inlines all the JavaScript and CSS of a Vite app into one `index.html`. Its README lists limits: single entry points only, lazy-loaded chunks that are not inlined may fail under `file://`, and public-folder assets are not inlined. **Pick it instead when:** you already have a Vite app and want one file out of it. The SDK's inliner is a much smaller thing: a hand-written fold for the SDK's own modules, strict on purpose, and it refuses anything it cannot fold exactly (other bare imports, dynamic `import()`, top-level `await`). It exists because the kit wanted zero runtime dependencies, not because a bundler would be wrong.

## 3. Maybe you don't need this at all

itch.io hosts HTML5 games by itself, and its [HTML5 docs](https://itch.io/docs/creators/html5) say a multi-file game goes up as a ZIP containing an `index.html` and a single-file game can be uploaded as a plain HTML file. The same page lists the limits I build against: 1,000 files, 500 MB extracted, 200 MB for any one extracted file. If you have a web emulator you like, a ZIP of it with your ROM beside it is a legitimate way to ship. You only need this package if you want the one-file build, the identical itch zip and Electron apps from one command, and the doctor that checks them.

## 4. Design choices I weighed

These are alternatives to the way the package itself is built. The reasoning is from the planning notes for the project, `dev/20261202-initial-version/plan.md`, and is my own judgment, not something I measured.

- **An npm dependency versus a vendored copy.** The other way to share the shell between kits is to copy it into each kit, or sync a copy with a script. I picked a real npm dependency instead: the kits depend on the package and the inliner folds the SDK's modules out of `node_modules`, across the package boundary. That means no per-kit copy of the shell to drift. The cost is that the inliner had to learn about package names and the `exports` map, and a kit's own tests must link the SDK into `node_modules`.
- **ROM-header parsing stays in each kit.** I considered a seam on the adapter that would describe a ROM's header, so the doctor could read any console's. I ruled it out on 2026-12-02. The iNES header, the Game Boy header and the Game Gear header differ, and parameterising them would have meant reworking a lot of working code for three consumers. The kit passes in its own `rom.mjs` and `schema.mjs` and the SDK's doctor and config engines call them. The cost is that each kit writes about a screen of header code again.
- **No emulator in the SDK.** The SDK is Apache-2.0 and bundles no emulator, on purpose. A Game Boy or Game Gear kit may have to use a GPL emulator, and a permissive SDK can sit inside a GPL kit without trouble where the reverse would not work. So the emulator, its licence and its adapter are the kit's. The cost is that the SDK's own tests need a stand-in, the fake console called Fixture Pocket.
- **The Nintendo DS is out.** Dual screens against a single-canvas shell, touch input, ROMs larger than itch.io's per-file limit allows a base64 inline to carry, and a heavy GPL WebAssembly core. Keeping the DS out is what lets the single-canvas, inlined-ROM design stand. If you need a DS in a browser, use something in section 1.

## How this list was compiled / Sources

Researched and checked on 2026-12-02. Star counts omitted. Anything I could not load, I dropped. Pages I actually loaded that day:

- [emulatorjs.org](https://emulatorjs.org/)
- [github.com/libretro/RetroArch](https://github.com/libretro/RetroArch)
- [github.com/richardtallent/vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)
- [itch.io/docs/creators/html5](https://itch.io/docs/creators/html5)

No search-derived items. I did not look for communities (subreddits, Discords) because I could not confirm any I would stand behind, so there is no communities section. The design-choice section is from the project's own planning notes, not from the web.

— Coder Cowboy
