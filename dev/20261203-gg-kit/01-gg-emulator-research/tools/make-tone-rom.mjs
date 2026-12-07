/**
 * make-tone-rom.mjs: writes a 32 KB Game Gear ROM that plays one steady PSG tone, so an emulator's audio path can be
 * checked when the real ROMs are silent. The squares ROMs make no sound (README of squares-game-gear: "No sound").
 *
 * The program (Z80, at $0000): di; ld sp,$DFF0; Game Gear stereo port $06 <- $10 (tone channel 0 on the LEFT speaker
 * only); PSG channel 0 period $0FE (3579545 / 32 / 254 = 440.4 Hz), volume 0 (loudest); channels 1 to 3 silenced;
 * then jr $ forever. The display stays off, so the picture is the backdrop.
 * The header at $7FF0 is "TMR SEGA", a correct checksum over $0000-$7FEF, region/size byte $7C (Game Gear
 * international, 32 KB), so an emulator that reads the header picks Game Gear mode by itself.
 *
 * Usage:   node make-tone-rom.mjs --out <file.gg>
 * Output:  the ROM, and one JSON line { out, bytes, sha256 }
 * A right-channel peak of 0 and a left-channel tone near 440 Hz is the expected result.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const outIndex = process.argv.indexOf('--out');
if (outIndex < 0 || !process.argv[outIndex + 1]) throw new Error('missing --out <file.gg>');
const out = process.argv[outIndex + 1];

const rom = new Uint8Array(0x8000);
const ldA = (n) => [0x3e, n];
const outA = (port) => [0xd3, port];
const psg = (byte) => [...ldA(byte), ...outA(0x7f)];
const program = [
  0xf3, // di
  0x31, 0xf0, 0xdf, // ld sp,$dff0
  ...ldA(0x10), ...outA(0x06), // stereo: channel 0 left only
  ...psg(0x80 | 0x0e), // latch channel 0 tone, low 4 bits of $0FE
  ...psg(0x0f), // high 6 bits of $0FE
  ...psg(0x90), // channel 0 volume 0 = loudest
  ...psg(0xbf), ...psg(0xdf), ...psg(0xff), // channels 1, 2 and noise off
  0x18, 0xfe, // jr $
];
rom.set(program, 0);

const header = 0x7ff0;
rom.set([...'TMR SEGA'].map((c) => c.charCodeAt(0)), header);
let sum = 0;
for (let i = 0; i < header; i++) sum = (sum + rom[i]) & 0xffff;
rom[header + 10] = sum & 0xff;
rom[header + 11] = sum >> 8;
rom[header + 15] = 0x7c;

writeFileSync(out, rom);
console.log(JSON.stringify({ out, bytes: rom.length, sha256: createHash('sha256').update(rom).digest('hex') }));
