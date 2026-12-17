// An inliner entry whose asynchronous adapter factory rejects: the page must show the failure, not hang or throw.
import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';
import { DISPLAY, PAD, THEME_DEFAULT, STORAGE_PREFIX } from '../console.mjs';

boot({ createAdapter: () => new Promise((_, reject) => setTimeout(() => reject(new Error('the fixture core failed to initialise')), 100)), aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT, storagePrefix: STORAGE_PREFIX });
