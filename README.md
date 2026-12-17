# itch.io console kit

A console-agnostic core library for itch.io emulator kits (such as [itch-io-nes-kit](https://github.com/jbaker-code/itch-io-nes-kit)) that simplifies packaging and publishing homebrew ROMs on [itch.io](https://itch.io) and as desktop apps.

This package provides the shared code used across the [jbaker-code](https://github.com/jbaker-code/) itch.io console kits: the browser shell, single-file HTML builder, itch.io zip packager, unsigned Electron desktop app builder, diagnostic checks (`doctor`), and CLI factory. It includes no emulator of its own — each console-specific kit depends on this library and supplies only the emulator and console-specific configuration.

- **License:** Apache-2.0
- **Module format:** ESM
- **Runtime:** Node.js 20.11 or newer, zero runtime dependencies
- **Host platform:** macOS (builds web, macOS, and Windows targets)

If you've downloaded this project and forgotten where it's located, here's your link:

[https://github.com/jbaker-code/itch-io-nes-kit](https://github.com/jbaker-code/itch-io-console-kit)

## Downstream console kits

If you want to package a homebrew ROM for a supported console, **use the kit for your console instead of installing this library directly**. You can also simply ask Claude (or another AI coding agent) to add one of these downstream kits to your ROM project and set it up for you:

- [itch-io-nes-kit](https://github.com/jbaker-code/itch-io-nes-kit) — Nintendo Entertainment System (NES) projects
- [itch-io-gameboy-kit](https://github.com/jbaker-code/itch-io-gameboy-kit) — Nintendo Game Boy / Game Boy Color projects
- [itch-io-game-gear-kit](https://github.com/jbaker-code/itch-io-game-gear-kit) — Sega Game Gear projects

## What's included

- **Browser shell (`src/shell/`):** Start screen, controller diagram, controls overlay, about screen, integer-scaled canvas, audio, input, fullscreen, and saved volume.
- **Build and packaging libraries (`src/build/`):** Single-file HTML module inliner, itch.io zip and screenshot generator, unsigned Electron desktop packager, config engine, `doctor` diagnostics, and legal notice generator.
- **CLI framework (`src/tools/`):** Shared `<command> <suite> <verb>` CLI factory and suite routers. Supports running a kit either directly from a cloned kit repo or installed as an npm dependency inside an external ROM repository (Three Roots: SDK, kit, and game project).
- **Kit contract and test suite (`src/kit/`, `src/tests/`):** Manifest validation (`defineKit`/`loadKit`) and automated tests backed by a synthetic console ("Fixture Pocket") that needs no real emulator.
- **Settings and project setup:** One layered config file, `itch-io-kit.cfg`, and `npx <command> init` to start a project (one `itch-io-kit/` folder, nothing else touched). See [docs/kit-contract.md](docs/kit-contract.md) sections 19 and 20.

## Building your own console kit

If you — or an AI agent working in your repository — are building a new console kit on top of `@jbaker-code/itch-io-console-kit` (or integrating it directly into a project), start by adding it as a dev dependency from GitHub.

> **macOS & Homebrew note:** This toolkit currently targets **macOS** as the build host (tested on macOS with Node.js 20.11+). If you are working with downstream console kits or compiling emulators/ROMs, you will likely also want **[Homebrew](https://brew.sh/)** installed for emulators and supporting command-line tools.

Even if your project is not a Node.js project yet (for example, a C or assembly ROM repository), you can initialize a `package.json` and install the library in a few commands:

```sh
# If your project does not have a package.json yet:
npm init -y
npm pkg set type=module

# Install @jbaker-code/itch-io-console-kit as a dev dependency from GitHub, pinned to a tag:
npm install --save-dev git+https://github.com/jbaker-code/itch-io-console-kit.git#vX.Y.Z
```

Replace `vX.Y.Z` with a real tag, the newest one in [CHANGELOG.md](CHANGELOG.md).

## Pin a version

Depend on a tag, never on the bare repo URL. Without `#vX.Y.Z` npm takes whatever the default branch is today, so a kit that built yesterday can break tomorrow when I push, and `package-lock.json` only holds the commit until the next `npm update`. A kit's `package.json` looks like this:

```json
"devDependencies": {
  "@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git#v0.2.0"
}
```

The kits pin it the same way, and a project that installs a kit should pin the kit's tag the same way: `npm install --save-dev git+https://github.com/jbaker-code/itch-io-nes-kit.git#vX.Y.Z`. [CHANGELOG.md](CHANGELOG.md) says what each tag changed, and what a kit has to do about it. I cut the tags by hand, so a change on `main` with no tag yet is not something a kit can depend on.

## Linking a local checkout

When you change this package and a kit together, point the kit at your checkout with a `file:` path (`"@jbaker-code/itch-io-console-kit": "file:../itch-io-console-kit"`, then `npm install`). It works, with three gotchas that cost me an afternoon:

- npm links the folder and nothing else. It does not install the dependencies of the linked package, so the kit needs its own `npm install` (Playwright, Electron and electron-builder come from the kit, not from the checkout).
- `npm ls` can report the link as `invalid`, or complain about the peer dependencies. The first consumer saw it and it worked anyway. I could not make it happen in a bare scratch project (`npm ls` there showed a normal link, **unverified** for a kit with the peers declared), so treat the real check as `npx <command> doctor`, not `npm ls`.
- The link is a symlink, and a symlink in `node_modules` is a different install from a copy. If the kit and the checkout both end up with their own `@playwright/test`, `itch images` can pick the wrong one. Run `npm ls @playwright/test` in the kit and make sure it is one copy.

Go back to the tag before you commit the kit's `package.json`: a `file:` path in a committed `package.json` breaks for everybody else.

A console kit provides seven console-specific pieces: a manifest object (`src/kit.mjs`), an emulator adapter factory, a config schema, a ROM header module, a theme stylesheet, controller diagram pad geometry, and legal/about text strings.

**For developers and AI agents:** Full implementation details, code snippets, caveats, and worked examples live in:

- [docs/kit-contract.md](docs/kit-contract.md) — Exact specification of every interface a console kit supplies, plus reference guides for WebAssembly ([itch-io-gameboy-kit](https://github.com/jbaker-code/itch-io-gameboy-kit)) and pure-JavaScript ([itch-io-game-gear-kit](https://github.com/jbaker-code/itch-io-game-gear-kit)) emulators.
- [docs/technical.md](docs/technical.md) — Technical architecture, minimal kit bootstrap snippets, inliner/runtime caveats, and a walkthrough for running the built-in fixture example.

## Documentation

- [docs/kit-contract.md](docs/kit-contract.md): Full specification of everything a console kit must provide.
- [docs/technical.md](docs/technical.md): Technical details, architecture, caveats, and fixture example walkthrough.
- [docs/source-layout.md](docs/source-layout.md): Directory tree, module responsibilities, and rules for adding files.
- [docs/testing.md](docs/testing.md): Test suites, commands, and current status.
- [docs/alternatives.md](docs/alternatives.md): Neighboring tools and design trade-offs.
- [CHANGELOG.md](CHANGELOG.md): What changed in each tag.
- [src/tools/README.md](src/tools/README.md): CLI tool ledger (every router, verb, and exit code).
- [CLAUDE.md](CLAUDE.md): Working rules for Claude sessions in this repository.

## Credits

Concept and direction by [Jason Baker](https://github.com/jbaker-code/). Code and initial documentation written with Claude (Anthropic), with a final documentation pass by Gemini (Google).

The bundled pixel font is Press Start 2P under the SIL Open Font License (included in every zip as `OFL.txt`).

## License

Apache-2.0 (see `LICENSE` and `NOTICE`), which allows downstream kits to use any license and includes an explicit patent grant. Every build automatically bundles this package's notice as `NOTICE.console-kit.txt` and includes an entry for it in the about screen's license list.

THIS CODE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND.

Questions, comments, and fixes are welcome; contributors will be credited here. — Coder Cowboy
