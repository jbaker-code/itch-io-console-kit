// usage: node probe-rom.mjs <kitRoot> <romFile>
// verifyKit on the kit, then mutate the ROM one way at a time and report what readHeader and adapter.load say.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, romFile] = process.argv.slice(2);
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { loadKit } = await imp('node_modules/@codercowboy/console-kit/src/kit/load-kit.mjs');
const { verifyKit } = await imp('node_modules/@codercowboy/console-kit/src/kit/verify-kit.mjs');
const { kit } = await loadKit({ kitFile: path.join(root, 'src/kit.mjs') });
console.log('verifyKit:', JSON.stringify(await verifyKit(kit)));
const rom = await imp('src/build/rom.mjs');
const { createMastersystemAdapter } = await imp('src/emulator/mastersystem-adapter.mjs');
const good = new Uint8Array(fs.readFileSync(romFile));
const fixChecksum = (b) => { const h = rom.readHeader(b); if (h.computedChecksum != null) { b[0x7ffa] = h.computedChecksum & 255; b[0x7ffb] = h.computedChecksum >> 8; } return b; };
const cases = {
  good: () => good.slice(),
  empty: () => new Uint8Array(0),
  tiny4k: () => good.slice(0, 4096),
  over4mb: () => { const b = new Uint8Array(4 * 1024 * 1024 + 16384); b.set(good); return b; },
  copierHeader: () => { const b = new Uint8Array(good.length + 512); b.set(good, 512); return b; },
  noSignature: () => { const b = good.slice(); b[0x7ff0] = 0x41; return b; },
  regionSMSexport: () => { const b = good.slice(); b[0x7fff] = (4 << 4) | (b[0x7fff] & 15); return b; },
  regionSMSjapan: () => { const b = good.slice(); b[0x7fff] = (3 << 4) | (b[0x7fff] & 15); return b; },
  regionUnknown0: () => { const b = good.slice(); b[0x7fff] = (0 << 4) | (b[0x7fff] & 15); return b; },
  regionGGjapan5: () => { const b = good.slice(); b[0x7fff] = (5 << 4) | (b[0x7fff] & 15); return b; },
  badChecksum: () => { const b = good.slice(); b[0x7ffa] ^= 0xff; return b; },
  badChecksumByteFlip: () => { const b = good.slice(); b[0x100] ^= 1; return b; },
  unknownSizeCode: () => { const b = good.slice(); b[0x7fff] = (b[0x7fff] & 0xf0) | 0x3; return b; },
  sizeMismatch: () => { const b = new Uint8Array(good.length * 2); b.set(good); return b; },
  notMultiple16k: () => { const b = new Uint8Array(good.length + 1000); b.set(good); return b; },
  over1mb: () => { const b = new Uint8Array(2 * 1024 * 1024); b.set(good); return b; },
  codemasters: () => { const b = good.slice(); b[0x7fe6] = 0x34; b[0x7fe7] = 0x12; const c = (0x10000 - 0x1234) & 0xffff; b[0x7fe8] = c & 255; b[0x7fe9] = c >> 8; return b; },
  headerAt3ff0: () => { const b = good.slice(0, 16384); b.set(good.slice(0x7ff0, 0x8000), 0x3ff0); b[0x3fff] = (b[0x3fff] & 0xf0) | 0xb; return b; },
};
for (const [name, make] of Object.entries(cases)) {
  const bytes = make();
  let hdr; let load;
  try { const h = rom.readHeader(bytes); hdr = `OK warnings=${JSON.stringify(h.warnings)} region=${h.regionName} mapper=${h.variant}`; } catch (e) { hdr = `THROW ${e.name}: ${e.message}`; }
  try { const a = createMastersystemAdapter(); a.load(bytes); for (let i = 0; i < 10; i++) a.frame(); load = 'loaded+10 frames'; } catch (e) { load = `THROW ${e.message}`; }
  console.log(`${name.padEnd(20)} size=${bytes.length}\n   readHeader: ${hdr}\n   load:       ${load}`);
}
