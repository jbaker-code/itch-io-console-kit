import { count, inc } from './counter.mjs';
inc();
globalThis.result = count;
