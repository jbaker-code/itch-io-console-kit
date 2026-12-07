# @codercowboy/console-kit

The console-agnostic core of the itch.io emulator kits: the browser shell, the single-file build, the itch.io zip, the unsigned Electron apps, the doctor and a CLI factory. It has no emulator in it. A kit for one console depends on this package and supplies only the console-specific pieces.

Version 0.1.0, Apache-2.0, ESM, Node 20.11 or newer, zero runtime dependencies. Not published to a registry yet, so you consume it by `file:` path (more on that below).

## Who can use this?

Anyone building a "wrap a homebrew ROM in an emulator and ship it on itch.io" kit for a console. The NES kit was the first customer (a copy of it has been rewired onto this package) and the Game Boy kit, `../itch-io-gb-kit`, is the second: a WebAssembly emulator (binjgb), a different picture, one pad, built against this package from the start. The Game Gear kit, `../itch-io-game-gear-kit`, is the third: mastersystem, a plain-JavaScript emulator with no npm package that the kit vendors as one esbuild bundle, two display aspects and a seven-button pad. If you want to play a ROM, or you just want one emulator in a web page, this is the wrong layer, you want the kit for your console.

This was extracted from the NES kit with Claude doing most of the typing. It works on my machine (macOS, Node 26) and it is a 0.1.0 extraction, not a product.

## What?

About five-sixths of the NES kit knew nothing about the NES. That part now lives here:

- `src/shell/`: the page. A start screen, a controls overlay, an about screen, the canvas, audio, input, fullscreen, saved volume. `boot()` takes the emulator adapter by injection and imports no emulator.
- `src/build/`: the library behind the commands. The module inliner that folds the page into one HTML file, the itch.io zip, the Electron app, the doctor, the config engine, notices.
- `src/tools/`: the CLI. `createDispatcher()` makes a `<your-command> <suite> <verb>` tool and the suite routers do the work.
- `src/kit/`: the kit manifest, `defineKit()` and `loadKit()`, which is how everything per-console reaches the SDK.
- `src/tests/`: the SDK's own tests, and a fake console called Fixture Pocket that they run against. Nothing in the SDK's tests needs a real emulator.

A kit supplies seven things: a manifest object, an adapter factory, a config schema module, a ROM header module, a theme stylesheet, pad geometry for the controller drawing, and its own texts. The exact shape of each is in [docs/kit-contract.md](docs/kit-contract.md).

## How a kit consumes it

1. Depend on it by path (the registry is not an option yet). In the kit's `package.json`: `"@codercowboy/console-kit": "file:../itch-io-console-kit"`, then `npm install`. npm 11.20 makes a symlink here, and the SDK finds its own files from its real path, so the link is fine.
2. Write `src/kit.mjs`, the manifest. It default-exports a plain object.
3. Write the page entry, `src/shell/entry.mjs`, which is three lines:

```js
import { boot } from '@codercowboy/console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/my-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT } from '../console.mjs';
boot({ createAdapter, aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT });
```

4. If the emulator is WebAssembly or otherwise more than one file, list its files under `shell.assets` and split the adapter so the page reads them from the embedded assets and Node reads them from disk. [docs/kit-contract.md](docs/kit-contract.md) section 16 is the recipe and the Game Boy kit is the worked example.
5. Write `bin/<command>`, which is also short:

```js
#!/usr/bin/env node
import path from 'node:path';
import { createDispatcher } from '@codercowboy/console-kit/tools/dispatcher.mjs';
const d = createDispatcher({
  command: 'fixture-itch',
  tagline: 'wrap a Fixture Pocket ROM; build the itch.io zip and desktop apps',
  kitFile: path.resolve(import.meta.dirname, '../src/kit.mjs'),
  bin: import.meta.filename,
});
process.exitCode = d.run(process.argv.slice(2));
```

That is the real fixture bin, nearly verbatim. The working example of the steps is `src/tests/fixtures/console/`, for a WebAssembly emulator the Game Boy kit at `../itch-io-gb-kit`, and for a JavaScript emulator with no npm package the Game Gear kit at `../itch-io-game-gear-kit` ([docs/kit-contract.md](docs/kit-contract.md) section 18).

## Try it

The fixture console is the worked example. From a scratch copy, so the repo does not collect output:

```
cp -R src/tests/fixtures/console /tmp/fixture-kit
mkdir -p /tmp/fixture-kit/node_modules/@codercowboy
ln -s "$PWD" /tmp/fixture-kit/node_modules/@codercowboy/console-kit
cd /tmp/fixture-kit
node bin/fixture-itch --help          # the suite menu, exit 0
node bin/fixture-itch doctor          # 29 ok, 0 warnings, 0 errors. All clear.
node bin/fixture-itch build single    # wrote dist/single-file/fixture-demo.html (286606 bytes, 21 modules, ROM game.fix)
node bin/fixture-itch build check     # fresh  dist/single-file/fixture-demo.html: matches a rebuild from example/
node bin/fixture-itch itch zip        # dist/itch-io/fixture-demo-html5.zip: index.html, README.txt, the licence files, privacy-policy.txt
node bin/fixture-itch rom check       # boots game.fix headless, writes PNGs, "ran 240 frames with no emulator error"
```

I ran those exact lines again on 2026-12-02, after the phase 05 changes. The byte count in the build line is the number I got, yours will differ if the fixture or the shell changes (it was 285811 before the start-screen change in phase 05). The built file is deterministic: two builds gave the same sha256 (`19ddf33f...02b0`).

An unknown suite exits 2 (`fixture-itch: unknown suite 'nope' (try fixture-itch --help)`).

## Caveats and gotchas

- **The inliner is strict on purpose.** The single file can only fold relative imports under your kit's `src/` and imports of `@codercowboy/console-kit` through its `exports` map. Any other bare specifier is refused (`import "left-pad" is a bare specifier; ...`). Dynamic `import()` is refused too.
- **Top-level `await` is refused.** The fold stops with `top-level await is not supported in the single file ...` and the file and line (I ran it on 2026-12-02). Do the async setup inside `createAdapter`, which may return a promise, or use the asset embedding for a wasm file (the Game Boy kit does both: an async `createAdapter` and `shell.assets`). See [technical.md](docs/technical.md).
- **`import.meta` folds, but it points at the page.** `import.meta.url` is the address of the HTML page, and `import.meta.dirname` and `import.meta.filename` are undefined in a browser. Do not use it to find files from code that gets folded into the page.
- **Two roots.** SDK-owned files are found from the SDK's own location, kit-owned files from `kit.root`. Never assume they are in the same tree.
- **Output moves, it does not vanish.** Building over an existing file moves the old one to `tmp/safe-to-delete/` in the kit. The tools never delete.
- **Optional tools are peers.** Playwright, electron and electron-builder are optional peer dependencies, pinned to 1.65.0, 45.0.0 and 25.1.8. The doctor tells you when one is missing. With a `file:`-linked SDK the itch images and `itch verify` may load Playwright from the SDK's `node_modules` instead of yours, so you can end up with two copies.
- **A framed page doesn't focus its Start button until the player has interacted.** itch embeds games in a sandboxed iframe, where Chromium refuses script focus without user activation and logs a policy violation. The start screen skips the `focus()` call in that case (a key press still starts the game). Details in [docs/technical.md](docs/technical.md).
- **Test status is in [docs/testing.md](docs/testing.md).** Read it before trusting a green badge I did not give you.

## Docs

- [docs/kit-contract.md](docs/kit-contract.md): everything a kit supplies, exact shapes. Start here.
- [docs/source-layout.md](docs/source-layout.md): the tree, one line per folder and the rules for adding a file.
- [docs/technical.md](docs/technical.md): how it fits together (two roots, the kit across a process boundary, the fold, the async boot) and why.
- [docs/testing.md](docs/testing.md): the suites, the commands and where each stands.
- [docs/alternatives.md](docs/alternatives.md): neighbouring tools, and the design choices I weighed (npm dependency or a copy, no emulator in the SDK, the Nintendo DS left out).
- [CLAUDE.md](CLAUDE.md): the working rules for Claude sessions in this repo.

## Credit

Code and docs by Claude (Anthropic), concept and direction by [Jason Baker](https://github.com/codercowboy), the ideas guy. The pixel font in every build is Press Start 2P under the SIL Open Font License (its licence ships in every zip as `OFL.txt`).

## License

Apache-2.0 (see `LICENSE` and `NOTICE`). It is a great license because it lets you use this in a kit under any licence you like, and the patent grant means nobody has to wonder. The one condition that matters in practice: every build carries this package's NOTICE as `NOTICE.console-kit.txt`, and the about screen's licence list has an entry for it (read from the code, I did not open the screen), so a kit's zips credit this package without you doing anything.

My code should work, but I'm not liable if it goes sideways on you. MY CODE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND.

Questions, comments, kudos, criticisms, all welcome. If you send a fix I'll happily give you credit here. - Coder Cowboy
