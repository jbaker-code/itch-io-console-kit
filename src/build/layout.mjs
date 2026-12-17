/**
 * layout.mjs — where the SDK's own files are, for the build engines. Every function that used to take one `root`
 * for both its own files and the kit's now takes the kit root as `root` and reaches the SDK's files here.
 * Kit-owned files (game/, example/, dist/, tmp/, LICENSE, NOTICE, package.json, the vendored emulator, kit
 * stylesheets, the entry module) are always under the kit's `root`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SDK_ROOT, sdkPath } from '../kit/sdk-paths.mjs';

// The kit's shipped sample game folder: <kitRoot>/example when it exists, else <kitRoot>/src/example (where a kit that ships the
// sample in its npm tarball keeps it), else <kitRoot>/example, which only phrases the "does not exist" error. Core-internal: not in the exports map.
function resolveSampleDir(kitRoot) {
  const top = path.join(kitRoot, 'example');
  if (fs.existsSync(top)) return top;
  const nested = path.join(kitRoot, 'src', 'example');
  return fs.existsSync(nested) ? nested : top;
}

export { resolveSampleDir, SDK_ROOT, sdkPath, SHELL_TEMPLATE, SHELL_STYLES_DIR, FONT_DIR, FONT_FILE, FONT_LICENCE, FALLBACK_ICON, ITCH_FRAME, ITCH_LISTING_TEMPLATE, ELECTRON_SHELL_DIR, SDK_SRC };

const SDK_SRC = sdkPath('src');
const SHELL_TEMPLATE = sdkPath('src/shell/index.template.html');
const SHELL_STYLES_DIR = sdkPath('src/shell/styles');
const FONT_DIR = sdkPath('src/assets/fonts');
const FONT_FILE = path.join(FONT_DIR, 'PressStart2P-Regular.ttf');
const FONT_LICENCE = path.join(FONT_DIR, 'OFL.txt');
const FALLBACK_ICON = sdkPath('src/assets/icon/cartridge.svg');
const ITCH_FRAME = sdkPath('src/itch/frame.html');
const ITCH_LISTING_TEMPLATE = sdkPath('src/itch/listing.template.md');
const ELECTRON_SHELL_DIR = sdkPath('src/electron');
