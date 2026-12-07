import { log } from './log.mjs';
import { b } from './b.mjs';
import { c } from './c.mjs';
log.push('entry');
globalThis.result = { order: log.join(','), sum: b + c };
