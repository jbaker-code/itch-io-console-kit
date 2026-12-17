// An inliner entry whose adapter factory is asynchronous (a Promise after 600 ms), as a WebAssembly core's would be.
// Used only by browser/boot-async.spec.mjs, through lib/variants.mjs `entry`.
import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/fixture-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT, STORAGE_PREFIX } from '../console.mjs';

boot({ createAdapter: (opts) => createAdapter({ ...opts, delayMs: 600 }), aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT, storagePrefix: STORAGE_PREFIX });
