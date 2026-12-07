import { x, y as why, aNs, shared } from './hub.mjs';
import * as hub from './hub.mjs';
globalThis.result = { x, why: why(), nsX: aNs.x, nsDefault: aNs.default, shared, hubKeys: Object.keys(hub).join(','), hubHasDefault: 'default' in hub };
