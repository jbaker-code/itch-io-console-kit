/**
 * sdk-paths.mjs — where the SDK's own files live, found from this module's real path (never by walking
 * node_modules). Node reports the real directory for a `file:`-linked dependency, so SDK_ROOT is right for a
 * link, a registry install or this repo itself.
 *
 *   SDK_ROOT         absolute path of the package root (the folder holding package.json, src/, docs/).
 *   sdkPath(...parts)  path.join(SDK_ROOT, ...parts).
 *   sdkVersion()     the package.json version string.
 */
import fs from 'node:fs';
import path from 'node:path';

export { SDK_ROOT, SDK_NAME, sdkPath, sdkVersion };

const SDK_ROOT = path.resolve(import.meta.dirname, '../..');
const SDK_NAME = '@jbaker-code/itch-io-console-kit';
const sdkPath = (...parts) => path.join(SDK_ROOT, ...parts);
const sdkVersion = () => JSON.parse(fs.readFileSync(sdkPath('package.json'), 'utf8')).version;
