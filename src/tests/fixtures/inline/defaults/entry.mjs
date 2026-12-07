import double, { triple } from './fn.mjs';
import addHundred from './anon-fn.mjs';
import Anon from './anon-class.mjs';
import Box, { Crate } from './named-class.mjs';
import table from './expr.mjs';
import renamed, { alsoThis } from './renamed.mjs';
import gen, { later } from './gen.mjs';
import { default as dbl } from './fn.mjs';
globalThis.result = {
  double: double(4), triple: triple(4), dbl: dbl(5), addHundred: addHundred(1), anon: new Anon().kind,
  crate: new Crate(7).v, crateIsBox: new Crate(1) instanceof Box, one: table.one, renamed, alsoThis,
  gen: [...gen()].join(','), laterIsPromise: later() instanceof Promise,
};
