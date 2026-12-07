import * as direct from './counter.mjs';
import * as viaStar from './hub.mjs';
const before = direct.count;
direct.inc();
viaStar.inc();
globalThis.result = { before, after: direct.count, star: viaStar.count, name: direct.name };
