import * as counter from './counter.mjs';
counter.bump(); counter.bump();
let threw = false;
try { counter.extra = 1; } catch { threw = true; }
globalThis.result = { n: counter.box.n, frozen: threw && !('extra' in counter), keys: Object.keys(counter).join(',') };
