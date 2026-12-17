/**
 * itch-listing.mjs — the itch page text (the game's itch-listing.md) and the images it names (itch-io.md I7, I8 check 5).
 *
 * namedImages(text) → [string]   every `file.png` in backticks, in order of first appearance, once each.
 * expectedSize(name) → { width, height } | null   the pixel size the asset table gives that file name:
 *   cover.png 1260 × 1000 (630 × 500 at 2×), screenshot-<n>-<what>.png 1920 × 1080, a name with -<W>x<H> in it
 *   (promo-social-1200x630.png) that size, favicon-<N>.png N × N. null for any other name.
 * checkImages({ names, dir }) → [{ name, ok, message }]   each name exists in `dir` at its size.
 * IMAGE_SIZES   the sizes the kit renders, for the images verb.
 *
 * The page text belongs to the game: <game folder>/itch-listing.md.
 * initListing({ root, gameDir, config, kit }) → { file }   writes the SDK's template (src/itch/listing.template.md) into the
 *   game folder, filled from the config (title, slug, version, copyright, contact, the screenshot names itch images makes
 *   for that slug, the emulator's name, the picture size); throws ListingError when itch-listing.md is already there (it never overwrites). Everything the config
 *   cannot know stays a <placeholder> for the game to fill, the embed table included.
 * renderPage(text, kit) → string   the text as itch-page.md carries it: the kit's AI paragraph (kit.texts.aiStatement) is put in front of the game's own
 *   under "Statement of AI usage" (both when the game has one, the kit's followed by the game's placeholder when not).
 */
import fs from 'node:fs';
import path from 'node:path';
import { readImage } from './image.mjs';
import { shotsFor, sourceFor } from './itch-scenes.mjs';
import { LISTING_FILE, parseAiStatement } from './shell-texts.mjs';
import { ITCH_LISTING_TEMPLATE } from './layout.mjs';

export { namedImages, expectedSize, checkImages, IMAGE_SIZES, ListingError, initListing, renderPage, fillTemplate };

class ListingError extends Error {}

const IMAGE_SIZES = Object.freeze({
  cover: { width: 1260, height: 1000, scale: 2 },
  screenshot: { width: 1920, height: 1080 },
  social: { width: 1200, height: 630 },
  favicon: { width: 512, height: 512 },
});

function namedImages(text) {
  const out = [];
  for (const m of String(text).matchAll(/`([A-Za-z0-9][\w.-]*\.png)`/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

function expectedSize(name) {
  if (name === 'cover.png') return { width: IMAGE_SIZES.cover.width, height: IMAGE_SIZES.cover.height };
  if (/^screenshot-\d+-[a-z0-9-]+\.png$/.test(name)) return { width: IMAGE_SIZES.screenshot.width, height: IMAGE_SIZES.screenshot.height };
  const wh = name.match(/-(\d+)x(\d+)(?:-[a-z]+)?\.png$/);
  if (wh) return { width: Number(wh[1]), height: Number(wh[2]) };
  const sq = name.match(/^favicon-(\d+)\.png$/);
  if (sq) return { width: Number(sq[1]), height: Number(sq[1]) };
  return null;
}

function checkImages({ names, dir }) {
  return names.map((name) => {
    const want = expectedSize(name);
    if (!want) return { name, ok: false, message: 'the kit has no size for this file name' };
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) return { name, ok: false, message: `missing from ${dir}` };
    const info = readImage(name, new Uint8Array(fs.readFileSync(file)));
    if (info.kind !== 'png') return { name, ok: false, message: info.problem ?? 'not a PNG' };
    if (info.width !== want.width || info.height !== want.height) return { name, ok: false, message: `is ${info.width} x ${info.height}, the asset table says ${want.width} x ${want.height}` };
    return { name, ok: true, message: `${info.width} x ${info.height}` };
  });
}

// the template with the values the config knows put in; the leading comment (the template's own notes) is dropped
function fillTemplate(template, config, kit) {
  const [shot2, shot3, ...more] = shotsFor(config.slug, sourceFor(config, kit));
  const user = typeof config.shareUrl === 'string' ? config.shareUrl.match(/^https?:\/\/([^./]+)\.itch\.io\//i)?.[1] : null;
  const values = {
    'Product Name': config.title, slug: config.slug, version: config.version,
    'screenshot-2-file': shot2.name, ...(shot3 ? { 'screenshot-3-file': shot3.name } : {}),
    ...(shot2.caption ? { 'what the second picture shows': shot2.caption } : {}),
    ...(shot3?.caption ? { 'what the third picture shows': shot3.caption } : {}),
    command: kit.command, emulator: kit.emulator.name, 'picture-size': `${kit.display.width} × ${kit.display.height}`,
    ...(user ? { 'itch-user': user } : {}),
    ...(config.copyright && !/<[^<>\s][^<>]*>/.test(config.copyright) ? { copyright: config.copyright } : {}),
    ...(config.contactEmail && !/<[^<>\s][^<>]*>/.test(config.contactEmail) ? { contact: config.contactEmail } : {}),
  };
  // a game gets one picture row per shot it configures: row 3 is dropped for a one-shot game, and a game with more than two shots after the start screen gets a row for each extra one, under the third
  // the extra rows go in after the placeholder pass, so a caption such as <slug> is kept as the author wrote it
  const MARK = '@@console-kit-extra-rows@@';
  const rows = [...more.map((shot, i) => `| ${i + 4} | \`${shot.name}\` | ${shot.caption || `<what picture ${i + 4} shows>`} |`)].join('\n');
  const row3 = /(\| 3 \| `<screenshot-3-file>` \|[^\n]*)/;
  const text = template
    .replace(row3, (row) => (shot3 ? `${row}\n${MARK}` : MARK))
    .replace(/<!--[\s\S]*?-->\n*/, '')
    .replace(/<([^<>\n]+)>/g, (all, name) => (Object.hasOwn(values, name) ? String(values[name]) : all));
  return text.replace(new RegExp(`\\n?${MARK}`), () => (shot3 && rows ? `\n${rows}` : ''));
}

function initListing({ root, gameDir, config, kit }) {
  const file = path.join(gameDir, LISTING_FILE);
  if (fs.existsSync(file)) throw new ListingError(`${file} already exists; edit it, or move it aside to start again`);
  const template = fs.readFileSync(ITCH_LISTING_TEMPLATE, 'utf8');
  fs.writeFileSync(file, fillTemplate(template, config, kit), { flag: 'wx' });
  return { file };
}

// the paragraph under "### Statement of AI usage": [firstBodyLine, endLine) in lines, or null
function statementBounds(lines) {
  const at = lines.findIndex((l) => /^###\s+Statement of AI usage\b/.test(l));
  if (at < 0) return null;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) if (/^#{1,6}\s/.test(lines[i]) || /^---+\s*$/.test(lines[i])) { end = i; break; }
  return { at, end };
}

function renderPage(text, kit) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const b = statementBounds(lines);
  if (!b) return `${lines.join('\n').trimEnd()}\n\n### Statement of AI usage\n\n${kit.texts.aiStatement}\n`;
  const own = parseAiStatement(text);
  const original = lines.slice(b.at + 1, b.end).join('\n').trim();
  const body = own ? `${kit.texts.aiStatement} ${own}` : `${kit.texts.aiStatement}${original ? `\n\n${original}` : ''}`;
  return [...lines.slice(0, b.at + 1), '', body, '', ...lines.slice(b.end)].join('\n');
}
