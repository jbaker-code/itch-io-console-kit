/**
 * output-set.mjs — which files under dist/ are this game's build outputs.
 *
 * ownOutputs({ root, config, kit, dist, hasListing }) → { own, pageKit, isOutput, isOwn }
 *   own       Set of dist-relative paths ('/'-separated): this game's single file, itch zip, ROM zip and desktop zips, by name (slug, version)
 *   pageKit   Set of dist-relative paths under itch-io/: the images `itch images` writes for this slug, and itch-page.md when the game has an itch-listing.md
 *   isOutput  (rel) → true for any file of a kind the build makes (single-file/*.html, itch-io/ files, electron/*.zip, rom/*.zip), whoever's game it is
 *   isOwn     (rel) → true only for this game's own files (own or pageKit): what `build all` records and what a release may copy
 * Anything else in dist/ (a trailer, a prototype ROM, another tool's file) is not a build output: the build neither lists it nor copies it.
 * structuralOutput(rel) is the config-free check `build all` falls back to: the four known subfolders and their file kinds, never electron/build/.
 */
import path from 'node:path';
import { namesFor, DESKTOP_TARGETS } from './names.mjs';
import { sceneNames, sourceFor } from './itch-scenes.mjs';

export { ownOutputs, structuralOutput };

const structuralOutput = (rel) => /^single-file\/[^/]+\.html$/.test(rel) || /^itch-io\/[^/]+\.(zip|png|md)$/.test(rel) || /^electron\/[^/]+\.zip$/.test(rel) || /^rom\/[^/]+\.zip$/.test(rel);

function ownOutputs({ root, config, kit, dist, hasListing = true }) {
  const { outputNames } = namesFor(kit);
  const names = outputNames(config, { projectRoot: root });
  const rel = (f) => path.relative(dist, path.resolve(root, f)).split(path.sep).join('/');
  const own = new Set([names.singleFile, names.itchZip, names.romZip, ...DESKTOP_TARGETS.map((t) => outputNames(config, { ...t, projectRoot: root }).desktopZip)].map(rel));
  const pageKit = new Set(['cover.png', 'screenshot-1-start.png', ...sceneNames(config.slug, sourceFor(config, kit)), 'promo-social-1200x630.png', 'favicon-512.png', ...(hasListing ? ['itch-page.md'] : [])].map((n) => `itch-io/${n}`));
  const isOutput = (r) => /^single-file\/.+\.html$/.test(r) || /^(itch-io|electron|rom)\/[^/]+\.zip$/.test(r) || (/^itch-io\/[^/]+$/.test(r) && !pageKit.has(r));
  return { own, pageKit, isOutput, isOwn: (r) => own.has(r) || pageKit.has(r) };
}
