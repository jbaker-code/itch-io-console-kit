/**
 * icon.mjs — choose the icon source and rasterise it into every size a target needs (conventions L12).
 *
 * planIcons({ root, projectRoot, gameDir, kit, listing, config }) → { source: { kind: 'svg' | 'png' | 'fallback', file }, outputs }
 *   source   the game's icon.svg or icon.png (listing.icon), else the kit's src/assets/icon/cartridge.svg.
 *            `file` is absolute. A PNG that is not 1024 × 1024 still works, it is scaled by the browser.
 *   outputs  [{ key: 'master' | 'favicon' | 'electron', file (relative to root, from names.mjs), size }]
 *
 * renderIcon({ bytes, kind, size, browser }) → Promise<Buffer>   (browser: a launched Playwright browser)
 *   A PNG, size × size, with a transparent background where the source has none. `kind` is 'svg' or 'png'.
 *   Chromium (Playwright) draws the image at exactly size × size on a blank page and screenshots it, so there is
 *   no image library. An SVG with a width and height but no viewBox gets the viewBox they imply. A PNG that is already 1024 × 1024 and asked for 1024 comes
 *   back byte for byte, with no re-encoding.
 *
 * renderAll({ plan, chromium, root }) → Promise<[{ key, file, size, bytes }]>; writes nothing (the verb writes).
 * The same source gives the same bytes on the same Chromium: the verb's test runs it twice and compares.
 */
import fs from 'node:fs';
import path from 'node:path';
import { iconNames } from './names.mjs';
import { FALLBACK_ICON } from './layout.mjs';
import { readImage } from './image.mjs';

export { planIcons, renderIcon, renderAll, withViewBox };

function planIcons({ root, projectRoot = null, gameDir, kit, listing, config }) {
  let source;
  if (listing?.icon) {
    source = { kind: /\.svg$/i.test(listing.icon) ? 'svg' : 'png', file: path.join(gameDir, listing.icon) };
  } else {
    source = { kind: 'fallback', file: kit.shell.fallbackIcon ? path.join(root, kit.shell.fallbackIcon) : FALLBACK_ICON };
  }
  const outputs = Object.entries(iconNames(config, { projectRoot })).map(([key, v]) => ({ key, file: v.file, size: v.size }));
  return { source, outputs };
}

// An SVG with a width and height but no viewBox would not scale: draw it at its own size in the corner. Add the
// viewBox it implies so it fills the square like any other.
function withViewBox(svgText) {
  return svgText.replace(/<svg\b([^>]*)>/i, (whole, attrs) => {
    if (/\sviewBox\s*=/.test(attrs)) return whole;
    const w = attrs.match(/\swidth\s*=\s*["']?([\d.]+)(?:px)?["']?/i);
    const h = attrs.match(/\sheight\s*=\s*["']?([\d.]+)(?:px)?["']?/i);
    return w && h ? `<svg${attrs} viewBox="0 0 ${w[1]} ${h[1]}">` : whole;
  });
}

async function renderIcon({ bytes, kind, size, browser }) {
  let buf = Buffer.from(bytes);
  if (kind === 'svg') buf = Buffer.from(withViewBox(buf.toString('utf8')), 'utf8');
  if (kind === 'png') {
    const info = readImage('icon.png', new Uint8Array(buf));
    if (info.kind === 'png' && info.width === size && info.height === size) return buf;
  }
  const mime = kind === 'png' ? 'image/png' : 'image/svg+xml';
  const src = `data:${mime};base64,${buf.toString('base64')}`;
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  try {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}img{display:block;width:${size}px;height:${size}px}</style><img id="i" src="${src}">`);
    await page.waitForFunction(() => { const i = document.getElementById('i'); return i.complete && i.naturalWidth > 0; });
    return await page.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  } finally {
    await page.close();
  }
}

async function renderAll({ plan, chromium }) {
  const bytes = fs.readFileSync(plan.source.file);
  const kind = plan.source.kind === 'png' ? 'png' : 'svg';
  const out = [];
  const browser = await chromium.launch();
  try {
    for (const o of plan.outputs) out.push({ ...o, bytes: await renderIcon({ bytes, kind, size: o.size, browser }) });
  } finally {
    await browser.close();
  }
  return out;
}
