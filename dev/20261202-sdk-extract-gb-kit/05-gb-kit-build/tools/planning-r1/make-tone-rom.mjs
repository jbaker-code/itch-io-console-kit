/** make-tone-rom.mjs — PLANNING EXPERIMENT: a 32 KB Game Boy ROM, generated from bytes, that starts square channel 1 at once and
 *  loops forever. Shows a kit test can make its own sound fixture instead of reading a sibling project's ROM.
 *  Usage: node make-tone-rom.mjs <out.gb> [cgbFlag: 0x00 | 0x80]   Output: the ROM; prints the header checksum. */
import fs from 'node:fs';
const rom = new Uint8Array(0x8000);
rom.set([0x00, 0xc3, 0x50, 0x01], 0x100);                                   // nop; jp $0150
rom.set(new TextEncoder().encode('TONE'), 0x134);                             // title
rom[0x143] = Number(process.argv[3] ?? 0);                                    // CGB flag
rom[0x147] = 0x00; rom[0x148] = 0x00; rom[0x149] = 0x00;                      // ROM only, 32 KB, no RAM
let sum = 0; for (let i = 0x134; i <= 0x14c; i++) sum = (sum - rom[i] - 1) & 0xff; rom[0x14d] = sum;
rom.set([0x3e, 0x80, 0xe0, 0x26,  0x3e, 0x77, 0xe0, 0x24,  0x3e, 0xff, 0xe0, 0x25,   // NR52 on, NR50 vol, NR51 pan
         0x3e, 0x80, 0xe0, 0x11,  0x3e, 0xf0, 0xe0, 0x12,  0x3e, 0x00, 0xe0, 0x13,   // NR11 duty, NR12 vol F, NR13
         0x3e, 0x87, 0xe0, 0x14,  0x18, 0xfe], 0x150);                                // NR14 trigger+freq, jr -2
fs.writeFileSync(process.argv[2], rom); console.log('header checksum', sum.toString(16));
