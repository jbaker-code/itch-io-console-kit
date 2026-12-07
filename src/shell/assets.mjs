/**
 * assets.mjs — the page's reader for the non-module assets a kit embeds (see kit.shell.assets): binary blobs
 * (a .wasm, a data file) and classic scripts.
 *
 * createAssets({ doc, prefix = 'console-kit-asset-', decodeBase64 }) → { has(name), bytes(name), text(name), names() }
 *   Each asset is a `<script type="text/plain" id="<prefix><name>">` block in the page. A binary block holds
 *   base64 (`data-encoding="base64"`, 76-character lines, like the ROM); a script block is a classic <script>
 *   that has already run by the time boot() is called (it may have set globals the adapter reads).
 *   has(name)    true when the block exists.
 *   bytes(name)  a Uint8Array of the decoded base64 (cached: the same array every call). Throws an Error naming
 *                the asset when it is missing or is not a base64 block.
 *   text(name)   the block's text, or null when the block is missing.
 *   names()      the asset names present.
 * `doc` and `decodeBase64` (text → Uint8Array) are handed in: only boot.mjs touches the real document and atob (the
 * shell-boundary test holds that line); anything with getElementById and querySelectorAll works as a doc.
 */

export { createAssets, DEFAULT_ASSET_PREFIX };

const DEFAULT_ASSET_PREFIX = 'console-kit-asset-';

function createAssets({ doc, prefix = DEFAULT_ASSET_PREFIX, decodeBase64 }) {
  const cache = new Map();
  const block = (name) => doc.getElementById(`${prefix}${name}`);
  return Object.freeze({
    has: (name) => block(name) !== null && block(name) !== undefined,
    bytes(name) {
      if (cache.has(name)) return cache.get(name);
      const el = block(name);
      if (!el) throw new Error(`asset "${name}" is not in this page (no #${prefix}${name} block)`);
      if (el.getAttribute?.('data-encoding') !== 'base64') throw new Error(`asset "${name}" is not a base64 block, so it has no bytes (it is a script asset: use text())`);
      if (typeof decodeBase64 !== 'function') throw new TypeError('createAssets needs decodeBase64 to read binary assets');
      const bytes = decodeBase64(el.textContent);
      cache.set(name, bytes);
      return bytes;
    },
    text(name) {
      const el = block(name);
      return el ? el.textContent : null;
    },
    names() {
      return [...doc.querySelectorAll(`[id^="${prefix}"]`)].map((el) => el.id.slice(prefix.length));
    },
  });
}
