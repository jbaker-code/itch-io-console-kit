/**
 * config-walk.mjs — the question-and-answer loop behind `config walk` (`npm run config`).
 *
 * walkConfig({ raw, keys, ask, say, ctx }) → Promise<{ raw, changes[], quit, eof, answered }>
 *   Goes through `keys` (schema entries, in walk order), one section header at a time, showing each as
 *   `name  [current]  (default)  description`, and awaits ask(prompt) for an answer:
 *     Enter keeps the current value · `?` prints the longer help and asks again · `q` stops (the caller
 *     saves) · anything else is parsed for the key's type and checked with the schema's validate; a bad
 *     answer (or one that clashes with another key, e.g. a key already in the key map) prints what was
 *     expected and asks again. `answered` counts the accepted typed answers.
 *   ask() resolving null means the input ended: the walk stops as if `q` was typed.
 *   Returns the new raw config (schema order) and the changed keys.
 * flaggedKeys(raw, ctx) → the schema entries the walk should ask about by default: a value that fails its
 *   check (or a cross-key check) or still holds a <placeholder>.
 *
 * The schema is the kit's: createConfigWalk(kit) → { walkConfig, flaggedKeys } bound to it (walkFor memoises);
 * formatValue does not read it and is a plain export.
 * Pure: the router owns the terminal (readline, TTY or piped stdin) and the file.
 */
import { configFor } from './config.mjs';

export { createConfigWalk, walkFor, formatValue };

function formatValue(v) {
  if (v === undefined) return 'unset';
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

function createConfigWalk(kit) {
  const { KEYS, SECTIONS, hasPlaceholder, defaultsObject } = kit.schema;
  const { getKey, setKey, parseValue, validateConfig, crossProblems, orderLikeSchema, diffConfigs } = configFor(kit);
  function flaggedKeys(raw, ctx = {}) {
    const merged = { ...defaultsObject() };
    const problems = validateConfig(raw, ctx);
    const bad = new Set(problems.map((p) => p.key.replace(/^(keymap\.player2)\..*$/, '$1')));
    return KEYS.filter((e) => {
      if (bad.has(e.key)) return true;
      const v = getKey(raw, e.key) ?? getKey(merged, e.key);
      return hasPlaceholder(typeof v === 'string' ? v : JSON.stringify(v));
    });
  }

  async function walkConfig({ raw, keys = KEYS, ask, say, ctx = {} }) {
    const defaults = defaultsObject();
    let out = structuredClone(raw);
    let section = null;
    let quit = false;
    let eof = false;
    let answered = 0;
    outer: for (const e of keys) {
      if (e.section !== section) {
        section = e.section;
        const s = SECTIONS.find((x) => x.id === section);
        say(`\n== ${s.title} ==  ${s.blurb}`);
      }
      for (;;) {
        const current = getKey(out, e.key);
        say(`${e.key}  [${formatValue(current === undefined ? getKey(defaults, e.key) : current)}]  (${formatValue(e.default)})  ${e.description}`);
        const answer = await ask('> ');
        if (answer === null) { eof = true; break outer; }
        const text = answer.trim();
        if (text === '') break;
        if (text === '?') { say(`  ${e.help ?? e.description}  Type: ${e.type}. Enter keeps the value, q saves and quits.`); continue; }
        if (text === 'q') { quit = true; break outer; }
        try {
          const value = parseValue(e.key, text);
          const next = setKey(out, e.key, value, ctx);
          const had = new Set(crossProblems(out).map((p) => p.message));
          const clash = crossProblems(next).find((p) => !had.has(p.message));
          if (clash) { say(`  ${clash.message}`); continue; }
          out = next;
          answered++;
          break;
        } catch (err) {
          say(`  ${err.message}`);
        }
      }
    }
    out = orderLikeSchema(out);
    return { raw: out, changes: diffConfigs(raw, out), quit, eof, answered };
  }

  return Object.freeze({ walkConfig, flaggedKeys });
}

const bound = new WeakMap();
const walkFor = (kit) => { if (!bound.has(kit.schema)) bound.set(kit.schema, createConfigWalk(kit)); return bound.get(kit.schema); };
