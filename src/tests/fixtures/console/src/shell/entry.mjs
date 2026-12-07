// The fixture kit's inliner entry: the SDK's boot, plus this kit's adapter and console data.
import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/fixture-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT } from '../console.mjs';

boot({ createAdapter, aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT });
