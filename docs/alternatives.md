# Alternatives and design trade-offs

Back to [README](../README.md).

`@jbaker-code/itch-io-console-kit` provides the console-agnostic infrastructure for itch.io emulator kits: the browser shell, single-file HTML builder, itch.io zip packager, unsigned Electron apps, doctor checks, and CLI factory. It bundles no emulator and does not play ROMs on its own. Depending on your requirements, one of the tools below may be a better fit.

> Researched and verified on 2026-12-02. Each external page listed below was loaded directly on that date, and descriptions reflect what those pages stated. Star counts and download numbers are omitted, and unreachable pages were excluded. Verify current names and licenses upstream before relying on these summaries.

## 1. Closest alternatives

- **[EmulatorJS](https://emulatorjs.org/):** Open-source browser emulator frontend built on RetroArch's libretro cores. Its homepage describes embedding via a few lines of code, but does not list supported consoles or its license there (check its repository before adopting).
  - **Choose it instead when:** You want a multi-console browser player and are satisfied with its UI and ROM-loading flow. Console-kit targets single-console kits that inline the ROM into a standalone HTML file with a console-specific configuration walkthrough.
- **[RetroArch](https://github.com/libretro/RetroArch):** Reference frontend for the libretro API, loading emulators as dynamic libraries ("cores"). Its repository lists an Emscripten (WebAssembly and JavaScript) target and a GPL v3 license.
  - **Choose it instead when:** You want a full desktop or web multi-console frontend and do not need a compact single-file HTML build for itch.io.

## 2. Single-file bundlers

- **[vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile):** Inlines all JavaScript and CSS from a Vite application into a single `index.html`. Its README notes three limitations: single entry points only, non-inlined lazy-loaded chunks may fail under `file://`, and `public/` assets are not inlined.
  - **Choose it instead when:** You already have a Vite project and want single-file output. Console-kit's inliner is a minimal custom bundler that rejects constructs it cannot fold deterministically (unmapped bare imports, dynamic `import()`, top-level `await`) so the package can maintain zero runtime dependencies.

## 3. Direct itch.io HTML5 uploads

itch.io hosts HTML5 games natively. According to the [itch.io HTML5 documentation](https://itch.io/docs/creators/html5), multi-file games upload as a ZIP containing `index.html`, and single-file games upload as plain HTML. The platform limits that console-kit validates against are:

- 1,000 files maximum
- 500 MB maximum extracted size
- 200 MB maximum for any single extracted file

If you already have a preferred web emulator, zipping it alongside your ROM is a straightforward way to publish. Console-kit is useful specifically when you want a single-file HTML build, matching itch.io zips and Electron desktop apps from one command, and automated pre-publish validation (`doctor`).

## 4. Internal design trade-offs

The decisions below come from the initial planning notes (`dev/20261202-initial-version/plan.md`) and reflect engineering judgment rather than formal benchmarks.

- **npm dependency vs. vendored copy:** Sharing the shell by copying or syncing files into each kit risks drift across repositories. Using a standard npm dependency lets the inliner fold SDK modules directly out of `node_modules`. The trade-off is that the inliner must resolve package names through the `exports` map, and kit test suites must link the SDK into `node_modules`.
- **Per-kit ROM header parsing:** Abstracting ROM header parsing behind an adapter interface was considered and ruled out on 2026-12-02. iNES, Game Boy, and Game Gear headers differ enough that parameterizing them would have required rewriting working code for only three consumers. Each kit supplies its own `rom.mjs` and `schema.mjs` for the SDK's doctor and config engines, at the cost of roughly one screen of header-parsing code per kit.
- **No bundled emulator:** Keeping the SDK Apache-2.0 with no bundled emulator lets kits with GPL emulators (such as Game Boy or Game Gear cores) depend on it without license conflicts; the reverse would not be compatible. Each kit owns its emulator, license, and adapter. The trade-off is that SDK tests require a synthetic console ("Fixture Pocket").
- **Excluding the Nintendo DS:** Supporting the DS would conflict with the single-canvas shell and inlined-ROM architecture due to dual screens, touch input, a heavy GPL WebAssembly core, and ROM sizes that exceed itch.io's per-file limit once base64-encoded. For browser-based DS emulation, use one of the projects in section 1.

## Sources

External pages loaded and checked on 2026-12-02 (no search-derived items; community links such as subreddits or Discords were omitted because none were independently verified):

- [emulatorjs.org](https://emulatorjs.org/)
- [github.com/libretro/RetroArch](https://github.com/libretro/RetroArch)
- [github.com/richardtallent/vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)
- [itch.io/docs/creators/html5](https://itch.io/docs/creators/html5)

Section 4 is drawn from the project's planning notes rather than external sources.

— Coder Cowboy
