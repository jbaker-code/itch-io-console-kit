/**
 * image.mjs — read what the doctor needs to know about an icon file, with no dependency.
 *
 * readImage(name, bytes) → { kind: 'png', width, height } | { kind: 'svg' } | { kind: null, problem }
 *   The file name's extension picks the reader. A .png is read from its signature and its IHDR chunk
 *   (the first chunk, width and height as big-endian 32-bit numbers at bytes 16 and 20); nothing is
 *   decoded, so a PNG with a good header and broken pixels still reads fine here. A .svg is accepted
 *   when the first element, after a BOM, an XML declaration, comments and a doctype, is `<svg`.
 *   Anything else, or a file that says one thing and is another, returns kind null and a `problem`
 *   in plain words.
 *
 * Pure: takes bytes, returns a value, reads no file.
 */

export { readImage, PNG_MAGIC };

const PNG_MAGIC = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPng(bytes) {
  if (bytes.length < 24 || !PNG_MAGIC.every((b, i) => bytes[i] === b)) {
    return { kind: null, problem: 'the file is named .png but does not start with the PNG signature' };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (view.getUint32(8) !== 13 || type !== 'IHDR') {
    return { kind: null, problem: 'the first PNG chunk is not a 13-byte IHDR, so the size cannot be read' };
  }
  return { kind: 'png', width: view.getUint32(16), height: view.getUint32(20) };
}

function readSvg(bytes) {
  let text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('utf8').replace(/^﻿/, '');
  // skip the prolog: whitespace, <?xml …?>, <!-- … -->, <!DOCTYPE …>
  for (;;) {
    const t = text.trimStart();
    if (t.startsWith('<?')) { const e = t.indexOf('?>'); if (e < 0) { text = t; break; } text = t.slice(e + 2); continue; }
    if (t.startsWith('<!--')) { const e = t.indexOf('-->'); if (e < 0) { text = t; break; } text = t.slice(e + 3); continue; }
    if (/^<!doctype/i.test(t)) { const e = t.indexOf('>'); if (e < 0) { text = t; break; } text = t.slice(e + 1); continue; }
    text = t;
    break;
  }
  return /^<svg[\s>/]/.test(text)
    ? { kind: 'svg' }
    : { kind: null, problem: 'the file is named .svg but its root element is not <svg>' };
}

function readImage(name, bytes) {
  const ext = String(name).toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (ext === 'png') return readPng(bytes);
  if (ext === 'svg') return readSvg(bytes);
  return { kind: null, problem: `${name} is not a .png or .svg` };
}
