/**
 * driver-mastersystem.mjs: drives the mohrt/mastersystem core (the bundle build-mastersystem-bundle.mjs makes) as a probe
 * driver (see probe-lib.mjs). Pure JavaScript, synchronous, no DOM.
 *
 *   createMastersystemDriver({ core, rom, fileName, sampleRate }) -> driver
 *     core      the imported bundle module (MasterSystem, Cartridge, detectRom, Button, GG_* constants)
 *     rom       Uint8Array of the ROM file
 *     fileName  the name detectRom sees ('.gg' makes it a Game Gear when the header does not say)
 *
 * The console is set up the way the project's own tests set it up (tests/games.test.ts machineFor): system, region and
 * mapper from detectRom, NTSC. The picture is the 160 x 144 window at (48, 24) of the 256 x 192 frame, 12-bit colours
 * expanded as n * 17 (render/screen.ts does the same).
 */
export { createMastersystemDriver };

function createMastersystemDriver({ core, rom, fileName, sampleRate = 48000 }) {
  const { MasterSystem, Cartridge, detectRom, Button, GG_WIDTH, GG_HEIGHT, GG_LEFT, SCREEN_WIDTH } = core;
  const info = detectRom(rom, fileName);
  const machine = new MasterSystem();
  machine.setSystem(info.system);
  machine.setRegion(info.region ?? 'export');
  machine.setTv('ntsc');
  machine.setFm(false);
  machine.insertCartridge(new Cartridge(info.rom, info.mapper));
  machine.audio.setRates(machine.clockHz, sampleRate);

  const rgba = new Uint8Array(GG_WIDTH * GG_HEIGHT * 4);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  machine.onFrame = (frame, lines) => {
    const top = (lines - GG_HEIGHT) >> 1;
    let o = 0;
    for (let y = 0; y < GG_HEIGHT; y++) {
      const start = (top + y) * SCREEN_WIDTH + GG_LEFT;
      for (let x = 0; x < GG_WIDTH; x++) {
        const c = frame[start + x];
        rgba[o] = (c & 15) * 17;
        rgba[o + 1] = ((c >> 4) & 15) * 17;
        rgba[o + 2] = ((c >> 8) & 15) * 17;
        o += 4;
      }
    }
  };

  const bits = { up: Button.Up, down: Button.Down, left: Button.Left, right: Button.Right, 1: Button.One, 2: Button.Two, start: Button.Start };
  let held = 0;
  const pad = machine.controllers.inputs[0];

  return {
    system: info.system,
    reset: () => machine.powerOn(),
    frame: () => machine.runFrame(),
    pixels: () => rgba,
    button(name, down) {
      if (!(name in bits)) throw new Error(`unknown button ${name}`);
      held = down ? held | bits[name] : held & ~bits[name];
      pad.set('probe', { buttons: held });
    },
    audio() {
      const s = machine.audio.takeSamples();
      const left = new Array(s.length >> 1);
      const right = new Array(s.length >> 1);
      for (let i = 0, j = 0; i < s.length; i += 2, j++) {
        left[j] = s[i];
        right[j] = s[i + 1];
      }
      return { left, right, sampleRate };
    },
  };
}
