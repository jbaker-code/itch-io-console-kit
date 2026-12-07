/**
 * index.mjs — the Node-side barrel: what a kit's tooling imports from '@jbaker-code/itch-io-console-kit'.
 * The browser side is `@jbaker-code/itch-io-console-kit/shell/boot.mjs`; the page never imports this file.
 */
export { defineKit, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS } from './kit/define-kit.mjs';
export { loadKit } from './kit/load-kit.mjs';
export { verifyKit } from './kit/verify-kit.mjs';
export { importFromKit, resolveFromKit, requireFromKit, importAsar } from './kit/kit-require.mjs';
export { SDK_ROOT, SDK_NAME, sdkPath, sdkVersion } from './kit/sdk-paths.mjs';
export { validateAdapter, ADAPTER_METHODS, ADAPTER_CONSTANTS } from './emulator/adapter.mjs';
export { createDispatcher, SUITE_TABLE } from './tools/dispatcher.mjs';
