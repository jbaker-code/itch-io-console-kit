/**
 * rom.mjs — the fixture console's ROM header reader, and the members the SDK's doctor and rom router need.
 *
 * A `.fix` ROM: "FIXT" (4 bytes), cart type (1 byte, 1 to 3 run; others read fine but are not supported), flags
 * (1 byte: bit 0 = the core throws on frame 5, bit 1 = the picture stays flat black, bit 2 = a still title that ignores Start until frame 400), seed (1 byte), then at
 * least 1 byte of payload.
 *
 * readHeader(bytes) → { format, cartType, flags, seed, payloadSize, fileSize, expectedSize, warnings[] }.
 * Throws RomError for a wrong magic, under 8 bytes or an empty payload. Pure: no I/O.
 */

export { RomError, readHeader, formatSize, supportedVariants, isSupportedVariant, variantOf, variantName, variantWord, headerName, describeHeader };

class RomError extends Error {
  constructor(message) { super(message); this.name = 'RomError'; }
}

const HEADER_SIZE = 7;
const MIN_FILE = 8;
const SUPPORTED = Object.freeze([1, 2, 3]);
const NAMES = Object.freeze({ 1: 'Plain', 2: 'Banked', 3: 'Paged' });

const variantWord = 'cart type';
const headerName = 'FIXT';

function readHeader(bytes) {
  if (!bytes || bytes.length < MIN_FILE) throw new RomError(`not a FIXT file: ${bytes?.length ?? 0} bytes, a header and one byte of payload need ${MIN_FILE}`);
  if (bytes[0] !== 0x46 || bytes[1] !== 0x49 || bytes[2] !== 0x58 || bytes[3] !== 0x54) {
    const magic = Array.from(bytes.slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join(' ');
    throw new RomError(`not a FIXT file: the first four bytes are ${magic}, expected 46 49 58 54 ("FIXT")`);
  }
  const warnings = [];
  const payloadSize = bytes.length - HEADER_SIZE;
  if (bytes[5] & 0x80) warnings.push('flag bit 7 is set; the fixture core ignores it');
  return {
    format: 'FIXT',
    cartType: bytes[4], flags: bytes[5], seed: bytes[6],
    payloadSize, fileSize: bytes.length, expectedSize: bytes.length, warnings,
  };
}

function formatSize(n) {
  return n % 1024 === 0 ? `${n / 1024} KB` : `${n} bytes`;
}

const supportedVariants = () => [...SUPPORTED];
const isSupportedVariant = (n) => SUPPORTED.includes(n);
const variantOf = (header) => header.cartType;
const variantName = (n) => (Object.hasOwn(NAMES, n) ? NAMES[n] : `${variantWord} ${n}`);
const describeHeader = (h) => `FIXT, ${formatSize(h.payloadSize)} payload, ${variantName(h.cartType)}, seed ${h.seed}`;
