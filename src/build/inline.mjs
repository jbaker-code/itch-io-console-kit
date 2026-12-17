/**
 * inline.mjs — the import-graph inliner: folds an ES-module graph into one module script, and expands the
 * page template's two tokens.
 *
 * foldModules({ entry, roots, packages?, root?, read? }) → { code, modules }
 *   Starts at `entry`, follows every static relative `import … from` and `export … from` (and bare imports of the
 *   named `packages`, resolved through their package.json `exports`), and returns one
 *   script body (no <script> tags) in which each module appears exactly once, dependencies first. Each module
 *   becomes an arrow-function scope that returns a frozen namespace object of getters; imports are rewritten
 *   into `const` bindings read from those namespaces. Nothing is loaded at runtime. `modules` lists the
 *   folded files, labelled (root-relative, or `<package>/<path>` for a package's files), in emission order.
 *
 * expandTemplate({ template, css, app, banner, title, notice }) → html
 *   Replaces `<<console-kit:css>>`, `<<console-kit:app>>` and `<<console-kit:title>>` (each exactly once; the title is
 *   HTML-escaped, so the page has its name before any script runs) and puts the banner comment right after the
 *   doctype, then `notice` (an optional HTML comment, the licence texts) on the lines after it.
 *
 * SUPPORTED FORMS
 *   import X from './a.js'                 import { a, b as c, default as d } from './a.js'
 *   import * as ns from './a.js'           import X, { a } from './a.js'      import X, * as ns from './a.js'
 *   import './side-effect.js'
 *   export function f / function* g / async function h / class C
 *   export const x = …                     (one declarator per statement)
 *   export default <expression>            export default function / class (named or anonymous)
 *   export { a, b as c, d as default }     export { a, b as c } from './a.js'
 *   export * from './a.js'                 export * as ns from './a.js'
 *
 * SEMANTICS (where the fold differs from native modules)
 *   - A named or default import is bound once, when the importing module starts, after its dependencies have
 *     run. A namespace import (`import * as ns`) reads live through getters. That is why `export let` and
 *     `export var` are refused: a later reassignment would not reach a named import.
 *   - The same hazard through `export { x }`: when the module assigns to `x` anywhere (`x = …`, `x += …`,
 *     `x++`; also via re-exports and `export *`), a NAMED import of it is refused, naming the importer, the
 *     exporting file and line, and the binding. A namespace import of it is allowed and reads the live value,
 *     as native modules do. Destructuring assignments (`[x] = …`, `({ x } = …)`) and `for (x of|in …)` count too.
 *   - Top-level `await` is not supported (each module is a plain arrow function); it is refused with a message naming
 *     the file and line (inside an async function it is fine).
 *
 * REFUSED (InlineError naming the file and the specifier or form)
 *   dynamic import(), bare specifiers that are not in `packages`, specifiers a package does not export, absolute
 *   specifiers, files outside `roots`, files that
 *   are not .js/.mjs, missing files, import cycles (the error prints the cycle), import attributes
 *   (`with { … }`), an imported name the target does not export (an ambiguous `export *` name says which two
 *   sources provide it), a named import of a reassigned binding, duplicate export names, `export let|var`,
 *   destructuring or multi-declarator `export const`, `<!--` in a module, and identifiers starting with
 *   `__consoleKit` (reserved for the fold; a property such as `window.__consoleKit` is fine).
 *
 * Pure apart from reading the module files (`read` defaults to fs.readFileSync). Prints nothing. Line endings
 * are normalised to \n so a Windows checkout builds the same bytes.
 */

import fs from 'node:fs';
import path from 'node:path';

export { InlineError, tokenize, stripJsComments, foldModules, expandTemplate, splitBare, resolveExport, CSS_TOKEN, APP_TOKEN, TITLE_TOKEN };

const CSS_TOKEN = '<<console-kit:css>>';
const APP_TOKEN = '<<console-kit:app>>';
const TITLE_TOKEN = '<<console-kit:title>>';
const RESERVED_PREFIX = '__consoleKit';
const NS_HELPER = `${RESERVED_PREFIX}Ns`;
const DEFAULT_LOCAL = `${RESERVED_PREFIX}Default`;

class InlineError extends Error {
  constructor(message, { file = null, specifier = null } = {}) {
    super(message);
    this.name = 'InlineError';
    this.file = file;
    this.specifier = specifier;
  }
}

// ── the scanner ───────────────────────────────────────────────────────────────────────────────────────────
// Tokens: { type: 'id'|'num'|'str'|'tmpl'|'regex'|'punct', value, start, end, depth, nl }.
// depth counts open ( [ { and template ${ … } around the token; nl is true when a line break precedes it.
// Comments and whitespace are skipped. A regex literal is told from division by the previous token.

const REGEX_AFTER_PUNCT = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '=>']);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const ID_START = /[A-Za-z_$\u0080-￿]/;
const ID_PART = /[A-Za-z0-9_$\u0080-￿]/;

function tokenize(src, file = '<source>') {
  const tokens = [];
  const stack = [];                       // '(' '[' '{' or 'tmpl'
  let i = 0;
  let nl = false;
  const lineAt = (pos) => src.slice(0, pos).split('\n').length;
  const fail = (msg, pos) => { throw new InlineError(`${file}:${lineAt(pos)}: ${msg}`, { file }); };
  const push = (type, value, start, end) => { tokens.push({ type, value, start, end, depth: stack.length, nl }); nl = false; };
  const regexAllowed = () => {
    const prev = tokens[tokens.length - 1];
    if (!prev) return true;
    if (prev.type === 'punct') return REGEX_AFTER_PUNCT.has(prev.value);
    if (prev.type === 'id') return REGEX_AFTER_WORD.has(prev.value);
    return false;
  };

  // Scans template characters from i (just after ` or a closing } of ${ }); pushes a tmpl token.
  const scanTemplate = (start) => {
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { i++; push('tmpl', src.slice(start, i), start, i); return; }
      if (c === '$' && src[i + 1] === '{') { i += 2; push('tmpl', src.slice(start, i), start, i); stack.push('tmpl'); return; }
      i++;
    }
    fail('unterminated template literal', start);
  };

  if (src.startsWith('#!')) { while (i < src.length && src[i] !== '\n') i++; }
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { nl = true; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === ' ' || c === '﻿' || c === ' ' || c === ' ') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      if (close < 0) fail('unterminated comment', i);
      if (src.slice(i, close).includes('\n')) nl = true;
      i = close + 2;
      continue;
    }
    const start = i;
    if (c === '"' || c === "'") {
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') i++;
        else if (src[i] === '\n') fail('unterminated string', start);
        i++;
      }
      if (i >= src.length) fail('unterminated string', start);
      i++;
      push('str', src.slice(start, i), start, i);
      continue;
    }
    if (c === '`') { i++; scanTemplate(start); continue; }
    if (c === '/' && regexAllowed()) {
      i++;
      let inClass = false;
      while (i < src.length) {
        const r = src[i];
        if (r === '\n') fail('could not scan a regular expression (or a division the scanner took for one)', start);
        if (r === '\\') { i += 2; continue; }
        if (r === '[') inClass = true;
        else if (r === ']') inClass = false;
        else if (r === '/' && !inClass) break;
        i++;
      }
      i++;
      while (i < src.length && ID_PART.test(src[i])) i++;   // flags
      push('regex', src.slice(start, i), start, i);
      continue;
    }
    if (ID_START.test(c) || c === '\\' || c === '#') {
      i++;
      while (i < src.length && (ID_PART.test(src[i]) || src[i] === '\\')) i++;
      push('id', src.slice(start, i), start, i);
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      i++;
      while (i < src.length && /[0-9A-Za-z_.]/.test(src[i])) {
        if ((src[i] === 'e' || src[i] === 'E') && (src[i + 1] === '+' || src[i + 1] === '-') && !/^0[xX]/.test(src.slice(start, i))) i++;
        i++;
      }
      push('num', src.slice(start, i), start, i);
      continue;
    }
    // punctuators: the few multi-character ones that matter to the scanner, the rest one character at a time
    if (src.startsWith('?.', i) && !/[0-9]/.test(src[i + 2] ?? '')) { i += 2; push('punct', '?.', start, i); continue; }
    if (src.startsWith('=>', i)) { i += 2; push('punct', '=>', start, i); continue; }
    if (src.startsWith('++', i) || src.startsWith('--', i)) { i += 2; push('punct', src.slice(start, i), start, i); continue; }
    if (src.startsWith('...', i)) { i += 3; push('punct', '...', start, i); continue; }
    if (c === '(' || c === '[' || c === '{') { i++; push('punct', c, start, i); stack.push(c); continue; }
    if (c === ')' || c === ']' || c === '}') {
      const open = stack.pop();
      if (c === '}' && open === 'tmpl') { scanTemplate(start); continue; }
      const want = { ')': '(', ']': '[', '}': '{' }[c];
      if (open !== want) fail(`unbalanced ${c}`, start);
      i++;
      push('punct', c, start, i);
      continue;
    }
    i++;
    push('punct', c, start, i);
  }
  if (stack.length) fail(`unclosed ${stack[stack.length - 1]}`, src.length);
  return tokens;
}

// ── one module: find its imports and exports ──────────────────────────────────────────────────────────────

const STATEMENT_WORDS = new Set(['import', 'export', 'const', 'let', 'var', 'function', 'class', 'async', 'if', 'for', 'while', 'do', 'switch', 'try', 'return', 'throw']);
const isIdent = (t) => t && t.type === 'id' && /^[A-Za-z_$][\w$]*$/.test(t.value);
const strValue = (t) => t.value.slice(1, -1);

// Parses `{ a, b as c, default as d }` starting at tokens[k] === '{'. Returns { items: [{ name, alias }], next }.
function parseBraces(tokens, k, fail) {
  const items = [];
  let j = k + 1;
  while (j < tokens.length && tokens[j].value !== '}') {
    const name = tokens[j];
    if (!(name.type === 'id')) fail(`expected a name in { … }, got ${name.value}`);
    let alias = name.value;
    j++;
    if (tokens[j]?.value === 'as') { alias = tokens[j + 1]?.value; if (!isIdent(tokens[j + 1])) fail(`expected a name after "as", got ${tokens[j + 1]?.value}`); j += 2; }
    items.push({ name: name.value, alias });
    if (tokens[j]?.value === ',') j++;
    else if (tokens[j]?.value !== '}') fail(`expected , or } in { … }, got ${tokens[j]?.value}`);
  }
  if (j >= tokens.length) fail('unclosed { in an import or export');
  return { items, next: j + 1 };
}

// Returns { imports, exports, edits } for one module's source. Relative specifiers are not resolved here.
//   imports: [{ specifier, kind: 'side'|'bindings'|'reexport'|'star'|'star-as', bindings: [{ imported, local }], names: [{ name, alias }], alias }]
//   exports: [{ exported, local }]   (local exports; re-exports are in imports)
//   edits:   [{ start, end, text }]  (applied to the source to strip import/export syntax)
function scanModule(src, file) {
  const tokens = tokenize(src, file);
  const imports = [];
  const exports = [];
  const edits = [];
  const fail = (msg, tok) => { throw new InlineError(`${file}:${tok ? src.slice(0, tok.start).split('\n').length : '?'}: ${msg}`, { file }); };
  const endOfStatement = (j) => (tokens[j]?.value === ';' && tokens[j].depth === 0 ? tokens[j].end : tokens[j - 1].end);
  const afterSemi = (j) => (tokens[j]?.value === ';' && tokens[j].depth === 0 ? j + 1 : j);
  const specAt = (j, tok) => {
    const s = tokens[j];
    if (!s || s.type !== 'str') fail('expected a module specifier string', tok);
    if (tokens[j + 1] && !tokens[j + 1].nl && (tokens[j + 1].value === 'with' || tokens[j + 1].value === 'assert')) {
      fail(`import attributes (${tokens[j + 1].value} { … }) are not supported: ${s.value}`, tok);
    }
    return strValue(s);
  };

  // a depth-0 `await` is legal only inside an async arrow function whose body has no braces (`const f = async () => await g()`):
  // look back along the statement for `async`
  const inAsyncStatement = (k) => {
    for (let j = k - 1; j >= 0; j--) {
      const u = tokens[j];
      if (u.depth === 0 && (u.value === ';' || u.value === '}')) return false;
      if (u.depth === 0 && u.type === 'id' && u.value === 'async') return true;
    }
    return false;
  };

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    // a binding named __consoleKit… could collide with the fold's own consts; a property (window.__consoleKit) cannot
    if (t.type === 'id' && t.value.startsWith(RESERVED_PREFIX) && tokens[k - 1]?.value !== '.' && tokens[k - 1]?.value !== '?.') fail(`the name ${t.value} is reserved for the inliner`, t);
    if (t.type === 'id' && t.value === 'await' && t.depth === 0 && tokens[k - 1]?.value !== '.' && tokens[k - 1]?.value !== '?.' && !inAsyncStatement(k)) {
      fail('top-level await is not supported in the single file (each module is folded into a plain function); await inside an async function, or start the work from the adapter factory', t);
    }
    if (t.type !== 'id' || (t.value !== 'import' && t.value !== 'export')) continue;
    const prev = tokens[k - 1];
    if (prev && (prev.value === '.' || prev.value === '?.')) continue;   // obj.import, obj.export
    const next = tokens[k + 1];

    if (t.value === 'import') {
      if (next?.value === '(') {
        const arg = tokens[k + 2];
        const what = arg?.type === 'str' && tokens[k + 3]?.value === ')' ? `import(${arg.value})` : 'import(<a computed specifier>)';
        fail(`dynamic ${what} is not allowed in the single file (file:// blocks it); use a static import`, t);
      }
      if (next?.value === '.') continue;   // import.meta
      if (t.depth !== 0) continue;
      // import 'x'
      if (next?.type === 'str') {
        const specifier = specAt(k + 1, t);
        imports.push({ specifier, kind: 'side', bindings: [] });
        edits.push({ start: t.start, end: endOfStatement(k + 2), text: '' });
        k = afterSemi(k + 2) - 1;
        continue;
      }
      const bindings = [];
      let j = k + 1;
      let nsLocal = null;
      if (isIdent(tokens[j]) && tokens[j].value !== 'from') {
        bindings.push({ imported: 'default', local: tokens[j].value });
        j++;
        if (tokens[j]?.value === ',') j++;
      }
      if (tokens[j]?.value === '*') {
        if (tokens[j + 1]?.value !== 'as' || !isIdent(tokens[j + 2])) fail('expected "* as name"', t);
        nsLocal = tokens[j + 2].value;
        j += 3;
      } else if (tokens[j]?.value === '{') {
        const b = parseBraces(tokens, j, (m) => fail(m, t));
        for (const it of b.items) bindings.push({ imported: it.name, local: it.alias });
        j = b.next;
      }
      if (tokens[j]?.value !== 'from') fail(`could not read this import (expected "from" before ${tokens[j]?.value})`, t);
      const specifier = specAt(j + 1, t);
      imports.push({ specifier, kind: 'bindings', bindings, nsLocal });
      edits.push({ start: t.start, end: endOfStatement(j + 2), text: '' });
      k = afterSemi(j + 2) - 1;
      continue;
    }

    // export
    if (t.depth !== 0) continue;
    if (next?.value === 'default') {
      const d = tokens[k + 2];
      let fn = d;
      let isAsync = false;
      if (d?.value === 'async' && tokens[k + 3]?.value === 'function' && !tokens[k + 3].nl) { fn = tokens[k + 3]; isAsync = true; }
      if (fn?.value === 'function' || fn?.value === 'class') {
        const fi = tokens.indexOf(fn);
        const star = fn.value === 'function' && tokens[fi + 1]?.value === '*';
        const nameTok = tokens[fi + (star ? 2 : 1)];
        const named = isIdent(nameTok) && !(fn.value === 'class' && nameTok.value === 'extends');
        if (named) {
          edits.push({ start: t.start, end: d.start, text: '' });
          exports.push({ exported: 'default', local: nameTok.value });
        } else {
          const kw = `${isAsync ? 'async ' : ''}${fn.value}${star ? '*' : ''}`;
          const end = star ? tokens[fi + 1].end : fn.end;
          edits.push({ start: t.start, end, text: `${kw} ${DEFAULT_LOCAL}` });
          exports.push({ exported: 'default', local: DEFAULT_LOCAL });
        }
        continue;
      }
      edits.push({ start: t.start, end: next.end, text: `const ${DEFAULT_LOCAL} =` });
      exports.push({ exported: 'default', local: DEFAULT_LOCAL });
      continue;
    }
    if (next?.value === '{') {
      const b = parseBraces(tokens, k + 1, (m) => fail(m, t));
      let j = b.next;
      if (tokens[j]?.value === 'from') {
        const specifier = specAt(j + 1, t);
        imports.push({ specifier, kind: 'reexport', names: b.items });
        j += 2;
      } else {
        for (const it of b.items) exports.push({ exported: it.alias, local: it.name });
      }
      edits.push({ start: t.start, end: endOfStatement(j), text: '' });
      k = afterSemi(j) - 1;
      continue;
    }
    if (next?.value === '*') {
      let j = k + 2;
      let alias = null;
      if (tokens[j]?.value === 'as') {
        if (!isIdent(tokens[j + 1])) fail('expected a name after "export * as"', t);
        alias = tokens[j + 1].value;
        j += 2;
      }
      if (tokens[j]?.value !== 'from') fail('expected "from" in export * … from', t);
      const specifier = specAt(j + 1, t);
      imports.push({ specifier, kind: alias ? 'star-as' : 'star', alias });
      edits.push({ start: t.start, end: endOfStatement(j + 2), text: '' });
      k = afterSemi(j + 2) - 1;
      continue;
    }
    if (next?.value === 'let' || next?.value === 'var') {
      fail(`export ${next.value} is not supported: the inliner binds named imports once, so export a const or a function`, t);
    }
    if (next?.value === 'function' || next?.value === 'class' || (next?.value === 'async' && tokens[k + 2]?.value === 'function')) {
      const fi = next.value === 'async' ? k + 2 : k + 1;
      const star = tokens[fi].value === 'function' && tokens[fi + 1]?.value === '*';
      const nameTok = tokens[fi + (star ? 2 : 1)];
      if (!isIdent(nameTok)) fail(`export ${tokens[fi].value} needs a name`, t);
      edits.push({ start: t.start, end: next.start, text: '' });
      exports.push({ exported: nameTok.value, local: nameTok.value });
      continue;
    }
    if (next?.value === 'const') {
      const nameTok = tokens[k + 2];
      if (!isIdent(nameTok)) fail('export const with destructuring is not supported; export each name', t);
      for (let j = k + 3; j < tokens.length; j++) {
        const u = tokens[j];
        if (u.depth === 0 && u.value === ';') break;
        if (u.depth === 0 && u.nl && u.type === 'id' && STATEMENT_WORDS.has(u.value)) break;
        if (u.depth === 0 && u.value === ',') fail(`export const with several declarators is not supported (${nameTok.value}, …); one per statement`, t);
      }
      edits.push({ start: t.start, end: next.start, text: '' });
      exports.push({ exported: nameTok.value, local: nameTok.value });
      continue;
    }
    fail(`unsupported export form: export ${next?.value ?? ''}`, t);
  }
  return { imports, exports, edits, assigned: assignedNames(tokens, src) };
}

// Names the module assigns to after declaring them: `x = …`, `x += …` (every compound form), `x++`, `--x`,
// destructuring assignment (`[x] = …`, `({ x } = …)`, `[x = 1, [y]] = …`) and `for (x of …)` / `for (x in …)`.
// An identifier right after `let`/`const`/`var` is a declaration, after `.`/`?.` a property; neither counts, and
// neither does a later declarator of a `const a = 1, b = 2` list nor a parameter default (`function g(x = 1)`).
// Still over-approximates (a shadowing local of the same name counts, a name inside a destructuring default's
// expression is skipped but a name used as a computed key is not): the only use is to refuse a named import that
// could go stale, and a false alarm there is loud, never silent.
// Returns Map name → line of the first assignment.
const ASSIGN_OPS = ['>>>=', '**=', '<<=', '>>=', '&&=', '||=', '??=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '='];
const DECL_WORDS = new Set(['let', 'const', 'var']);
const NOT_A_MEMBER_BASE = new Set(['return', 'typeof', 'void', 'delete', 'in', 'of', 'yield', 'await', 'case', 'else', 'do', 'new']);
const CONTROL_PARENS = new Set(['if', 'while', 'for', 'switch', 'with', 'catch']);
function assignedNames(tokens, src) {
  const found = new Map();
  const note = (tok) => { if (!found.has(tok.value)) found.set(tok.value, src.slice(0, tok.start).split('\n').length); };
  // the operator written at tokens[k]: adjacent punctuation tokens with nothing between them
  const opAt = (k) => {
    let op = '';
    for (let j = k; j < tokens.length && tokens[j].type === 'punct' && (j === k || tokens[j].start === tokens[j - 1].end); j++) op += tokens[j].value;
    return op;
  };
  const isPlainAssign = (k) => opAt(k) === '=' || (opAt(k).startsWith('=') && !'=>'.includes(opAt(k)[1]));
  const closerOf = (k) => { for (let j = k + 1; j < tokens.length; j++) if (tokens[j].depth === tokens[k].depth) return j; return -1; };
  const openerOf = (k) => { for (let j = k - 1; j >= 0; j--) if (tokens[j].depth === tokens[k].depth && tokens[j].type === 'punct' && '([{'.includes(tokens[j].value)) return j; return -1; };
  const enclosing = (k) => { for (let j = k - 1; j >= 0; j--) if (tokens[j].depth < tokens[k].depth) return j; return -1; };
  // is token k (at its own level) directly inside the parameter list of a function or arrow?
  const inParams = (k) => {
    const o = enclosing(k);
    if (o < 0 || tokens[o].value !== '(' || tokens[o].depth !== tokens[k].depth - 1) return false;
    if (CONTROL_PARENS.has(tokens[o - 1]?.value)) return false;
    const c = closerOf(o);
    return c > 0 && (tokens[c + 1]?.value === '{' || tokens[c + 1]?.value === '=>');
  };
  // is the identifier at k a declarator after the first one, in a `let|const|var a = 1, b = 2` list?
  const laterDeclarator = (k) => {
    if (tokens[k - 1]?.value !== ',') return false;
    for (let j = k - 1; j >= 0; j--) {
      const u = tokens[j];
      if (u.depth < tokens[k].depth) return false;
      if (u.depth > tokens[k].depth) continue;
      if (u.value === ';') return false;
      if (u.type === 'id' && DECL_WORDS.has(u.value)) return true;
    }
    return false;
  };
  // every binding target inside the pattern tokens[open]…tokens[close]: skips property keys, `.member` names
  // and default-value expressions
  const noteTargets = (open, close) => {
    for (let i = open + 1; i < close; i++) {
      const u = tokens[i];
      if (u.type === 'punct' && u.value === '=' && isPlainAssign(i) && tokens[i + 1]?.start !== u.end) {
        let j = i + 1;
        while (j < close && !(tokens[j].depth < u.depth || (tokens[j].depth === u.depth && tokens[j].value === ','))) j++;
        i = j - 1;
        continue;
      }
      if (!isIdent(u) || u.value === 'undefined') continue;
      const before = tokens[i - 1];
      if (before && (before.value === '.' || before.value === '?.')) continue;
      if (tokens[i + 1]?.value === ':' && before && (before.value === '{' || before.value === ',')) continue;   // { key: target }
      note(u);
    }
  };

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    // destructuring assignment: the closer of a pattern followed by `=`
    if (t.type === 'punct' && (t.value === ']' || t.value === '}') && tokens[k + 1]?.value === '=' && isPlainAssign(k + 1)) {
      const o = openerOf(k);
      const before = tokens[o - 1];
      const declared = before && before.type === 'id' && DECL_WORDS.has(before.value);
      const member = t.value === ']' && before && ((before.type === 'id' && !NOT_A_MEMBER_BASE.has(before.value)) || before.value === ')' || before.value === ']' || before.type === 'str' || before.type === 'tmpl');
      const isBlock = t.value === '}' && before && (before.value === ')' || before.value === '=>' || before.type === 'id');
      if (o >= 0 && !declared && !member && !isBlock && !(inParams(o) && (before?.value === '(' || before?.value === ','))) noteTargets(o, k);
      continue;
    }
    // for (x of …) / for (x in …) / for ([x] of …) / for await (…)
    if (t.type === 'id' && t.value === 'for' && tokens[k - 1]?.value !== '.') {
      let p = k + 1;
      if (tokens[p]?.value === 'await') p++;
      if (tokens[p]?.value !== '(') continue;
      const s = p + 1;
      if (tokens[s]?.type === 'id' && DECL_WORDS.has(tokens[s].value)) continue;
      if (isIdent(tokens[s]) && (tokens[s + 1]?.value === 'of' || tokens[s + 1]?.value === 'in')) note(tokens[s]);
      else if (tokens[s]?.value === '[' || tokens[s]?.value === '{') {
        const c = closerOf(s);
        if (c > 0 && (tokens[c + 1]?.value === 'of' || tokens[c + 1]?.value === 'in')) noteTargets(s, c);
      }
      continue;
    }
    if (!isIdent(t)) continue;
    const prev = tokens[k - 1];
    if (prev && (prev.value === '.' || prev.value === '?.' || prev.value === 'let' || prev.value === 'const' || prev.value === 'var')) continue;
    if (prev && (prev.value === '++' || prev.value === '--') && !t.nl) { note(t); continue; }
    const n1 = tokens[k + 1];
    if (!n1 || n1.type !== 'punct') continue;
    if ((n1.value === '++' || n1.value === '--') && !n1.nl) { note(t); continue; }
    const op = opAt(k + 1);
    if (op.startsWith('=>')) continue;
    const a = ASSIGN_OPS.find((x) => op.startsWith(x) && op[x.length] !== '=');
    if (!a) continue;
    if (a === '=' && (laterDeclarator(k) || ((prev?.value === '(' || prev?.value === ',') && inParams(k)))) continue;
    note(t);
  }
  return found;
}

// ── the graph ─────────────────────────────────────────────────────────────────────────────────────────────

const toPosix = (p) => p.split(path.sep).join('/');

// the package name of a bare specifier ("@scope/name/sub/path" → "@scope/name"), and the subpath ("./sub/path")
function splitBare(specifier) {
  const parts = specifier.split('/');
  const nameLen = specifier.startsWith('@') ? 2 : 1;
  return { name: parts.slice(0, nameLen).join('/'), subpath: parts.length > nameLen ? `./${parts.slice(nameLen).join('/')}` : '.' };
}

// a package.json `exports` map, string targets only: an exact key, or a `*` pattern key ("./shell/*": "./src/shell/*")
function resolveExport(pkgName, exportsMap, subpath, ctx) {
  const notExported = () => new InlineError(`${ctx.file}: import "${ctx.specifier}" is not exported by ${pkgName}`, ctx);
  if (exportsMap === null || typeof exportsMap !== 'object' || Array.isArray(exportsMap)) throw new InlineError(`${ctx.file}: ${pkgName}'s exports must be an object of string targets`, ctx);
  const use = (target) => {
    if (typeof target !== 'string') throw new InlineError(`${ctx.file}: import "${ctx.specifier}": ${pkgName}'s export for ${subpath} is not a plain string target (the inliner reads no conditions or arrays)`, ctx);
    return target;
  };
  if (Object.hasOwn(exportsMap, subpath)) return use(exportsMap[subpath]);
  for (const [key, target] of Object.entries(exportsMap)) {
    const star = key.indexOf('*');
    if (star < 0) continue;
    const prefix = key.slice(0, star);
    const suffix = key.slice(star + 1);
    if (subpath.length >= prefix.length + suffix.length && subpath.startsWith(prefix) && subpath.endsWith(suffix)) {
      return use(target).split('*').join(subpath.slice(prefix.length, subpath.length - suffix.length));
    }
  }
  throw notExported();
}

function resolveSpecifier(specifier, fromFile, { roots, packages, rel }) {
  const ctx = { file: rel(fromFile), specifier };
  const where = roots.map((r) => `${rel(r) || '.'}/`).join(', ');
  const inside = (p) => roots.some((r) => p === r || p.startsWith(r + path.sep));
  let target;
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    target = path.resolve(path.dirname(fromFile), specifier);
    if (!inside(target)) throw new InlineError(`${ctx.file}: import "${specifier}" resolves outside ${where} (${rel(target)})`, ctx);
  } else if (specifier.startsWith('/') || /^[A-Za-z]:/.test(specifier) || /^[a-z]+:/.test(specifier)) {
    throw new InlineError(`${ctx.file}: import "${specifier}" is an absolute path or URL; the single file can only fold relative imports of files under ${where}${packageHint(packages)}`, ctx);
  } else {
    const { name, subpath } = splitBare(specifier);
    if (!Object.hasOwn(packages, name)) {
      throw new InlineError(`${ctx.file}: import "${specifier}" is a bare specifier; the single file can only fold relative imports of files under ${where}${packageHint(packages)}`, ctx);
    }
    const pkg = packages[name];
    target = path.join(pkg.dir, resolveExport(name, pkg.exports, subpath, ctx));
    if (!inside(target)) throw new InlineError(`${ctx.file}: import "${specifier}" resolves outside ${where} (${rel(target)})`, ctx);
  }
  if (!/\.m?js$/.test(target)) throw new InlineError(`${ctx.file}: import "${specifier}" is not a .js or .mjs file`, ctx);
  if (!fs.existsSync(target)) throw new InlineError(`${ctx.file}: import "${specifier}": no such file (${rel(target)})`, ctx);
  const real = fs.realpathSync(target);
  if (!inside(real)) throw new InlineError(`${ctx.file}: import "${specifier}" is a link to a file outside ${where}`, ctx);
  return target;
}

const packageHint = (packages) => (Object.keys(packages).length ? `, or the packages ${Object.keys(packages).join(', ')}` : '');

/**
 * foldModules({ entry, roots, packages = {}, root = roots[0], read }) — see the header. `roots`: absolute folders a
 * folded file may live under (the kit's src and the SDK's src). `packages`: { name: { dir, exports } }, the bare
 * specifiers that may be folded and where they resolve (the package folder and its package.json `exports` map).
 * Labels are relative to `root` for files under it and `<package>/<path under dir>` for files under a package's dir
 * (the longer match wins), so the output never depends on where node_modules is.
 */
function foldModules({ entry, roots, packages = {}, root, read = (f) => fs.readFileSync(f, 'utf8') }) {
  if (!Array.isArray(roots) || roots.length === 0) throw new InlineError('foldModules needs roots: the folders a folded file may live under');
  const absRoots = roots.map((r) => fs.realpathSync(path.resolve(r)));
  const absRoot = fs.realpathSync(path.resolve(root ?? roots[0]));
  const pkgs = Object.entries(packages).map(([name, p]) => ({ name, dir: fs.realpathSync(path.resolve(p.dir)), exports: p.exports }));
  const pkgByName = Object.fromEntries(pkgs.map((p) => [p.name, { dir: p.dir, exports: p.exports }]));
  const under = (p, dir) => p === dir || p.startsWith(dir + path.sep);
  const rel = (p) => {
    const abs = path.resolve(p);
    let best = { len: -1, label: null };
    if (under(abs, absRoot)) best = { len: absRoot.length, label: toPosix(path.relative(absRoot, abs)) };
    for (const pk of pkgs) if (under(abs, pk.dir) && pk.dir.length > best.len) best = { len: pk.dir.length, label: `${pk.name}/${toPosix(path.relative(pk.dir, abs))}` };
    return best.label ?? toPosix(path.relative(absRoot, abs));
  };
  let absEntry = path.resolve(entry);
  if (!fs.existsSync(absEntry)) throw new InlineError(`entry ${rel(absEntry)}: no such file`, { file: rel(absEntry) });
  absEntry = fs.realpathSync(absEntry);
  if (!absRoots.some((r) => under(absEntry, r) && absEntry !== r)) throw new InlineError(`entry ${rel(absEntry)} is outside ${absRoots.map((r) => rel(r) || '.').join(', ')}`, { file: rel(absEntry) });
  const resolveCtx = { roots: absRoots, packages: pkgByName, rel };

  const info = new Map();     // abs file → { src, scan, deps: [abs], index, exportNames: Set, getters }
  const order = [];
  const visiting = [];

  const visit = (file) => {
    if (info.has(file) && info.get(file).done) return;
    const at = visiting.indexOf(file);
    if (at >= 0) {
      const cycle = [...visiting.slice(at), file].map(rel).join(' → ');
      throw new InlineError(`import cycle: ${cycle} (the inliner orders modules dependencies-first and cannot order a cycle; break it by moving the shared part into its own module)`, { file: rel(file) });
    }
    visiting.push(file);
    const src = read(file).replace(/\r\n?/g, '\n');
    if (src.includes('<!--')) throw new InlineError(`${rel(file)}:${src.slice(0, src.indexOf('<!--')).split('\n').length}: "<!--" cannot appear inside an inline <script>; split the string`, { file: rel(file) });
    const scan = scanModule(src, rel(file));
    const deps = [];
    for (const imp of scan.imports) {
      imp.target = resolveSpecifier(imp.specifier, file, resolveCtx);
      // compare real paths so a module reached by two spellings is folded once
      imp.target = fs.realpathSync(imp.target);
      deps.push(imp.target);
      visit(imp.target);
    }
    visiting.pop();
    const entryInfo = { src, scan, deps, done: true, index: order.length };
    info.set(file, entryInfo);
    order.push(file);
    Object.assign(entryInfo, exportGetters(file, entryInfo, info, rel));
  };
  visit(absEntry);

  const lines = [
    `// Folded by console-kit (src/build/inline.mjs): ${order.length} modules from ${rel(absEntry)}, dependencies first.`,
    `const ${NS_HELPER} = (getters) => { const ns = Object.create(null); for (const [k, get] of getters) Object.defineProperty(ns, k, { get, enumerable: true }); return Object.freeze(ns); };`,
  ];
  for (const file of order) {
    const m = info.get(file);
    const nsVar = (f) => `${RESERVED_PREFIX}M${info.get(f).index}`;
    const decls = [];
    for (const imp of m.scan.imports) {
      if (imp.kind !== 'bindings') continue;
      const dep = info.get(imp.target);
      for (const b of imp.bindings) {
        if (!dep.getters.has(b.imported)) {
          throw new InlineError(`${rel(file)}: imports "${b.imported}" from "${imp.specifier}", which ${missingWhy(dep, b.imported)}`, { file: rel(file), specifier: imp.specifier });
        }
        const live = dep.live.get(b.imported);
        if (live) {
          throw new InlineError(`${rel(file)}: imports "${b.imported}" by name from "${imp.specifier}", but ${live.file}:${live.line} reassigns the binding "${live.local}" it is exported from; a folded named import is bound once and would keep the old value. Read it through a namespace (import * as ns, then ns.${b.imported}) or export a function that returns it`, { file: rel(file), specifier: imp.specifier });
        }
        decls.push(`${b.local} = ${nsVar(imp.target)}.${b.imported}`);
      }
      if (imp.nsLocal) decls.push(`${imp.nsLocal} = ${nsVar(imp.target)}`);
    }
    let body = m.src;
    for (const e of [...m.scan.edits].sort((a, b) => b.start - a.start)) body = body.slice(0, e.start) + e.text + body.slice(e.end);
    if (body.startsWith('#!')) body = body.replace(/^#![^\n]*/, '');
    body = stripJsComments(body, rel(file));
    const getterList = [...m.getters.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, expr]) => `[${JSON.stringify(name)}, () => ${expr(nsVar)}]`);
    lines.push(
      '',
      `// ── module ${m.index}: ${rel(file)}`,
      `const ${nsVar(file)} = (() => {`,
      ...(decls.length ? [`const ${decls.join(', ')};`] : []),
      body.replace(/\n+$/, ''),
      `return ${NS_HELPER}([${getterList.join(', ')}]);`,
      '})();',
    );
  }
  const code = `${lines.join('\n')}\n`.replace(/<\/(script)/gi, '<\\/$1');
  return { code, modules: order.map(rel) };
}

// ── the comment strip ─────────────────────────────────────────────────────────────────────────────────────
// Comments are source, not shipped code: a docblock in a module would otherwise land in every built page. The
// strip walks only the gaps between tokens, so a string, template or regex literal is never touched (the tokenizer
// already decided what is one). `/*!`, `@license` and `@preserve` block comments are kept. A line comment goes to
// its newline; a block comment becomes a newline when it held one (ASI) else a space. Comment-only lines vanish
// and at most one blank line survives. After the strip the token values are compared with the original's.

const KEEP_COMMENT = /^\/\*!|@license|@preserve/;

function stripGap(gap) {
  const pieces = [];                      // alternating whitespace runs and kept comments
  let ws = '';
  let i = 0;
  while (i < gap.length) {
    if (gap.startsWith('//', i)) {
      const j = gap.indexOf('\n', i);
      i = j < 0 ? gap.length : j;
    } else if (gap.startsWith('/*', i)) {
      const end = gap.indexOf('*/', i + 2);
      const j = end < 0 ? gap.length : end + 2;
      const c = gap.slice(i, j);
      if (KEEP_COMMENT.test(c)) { pieces.push(ws, c); ws = ''; } else ws += c.includes('\n') ? '\n' : ' ';
      i = j;
    } else ws += gap[i++];
  }
  pieces.push(ws);
  return pieces.map((w, k) => {
    if (k % 2 === 1 || !w.includes('\n')) return w;
    const lines = w.split('\n');
    return '\n'.repeat(Math.min(lines.length - 1, 2)) + lines[lines.length - 1];
  }).join('');
}

function stripJsComments(src, file = '<source>') {
  const tokens = tokenize(src, file);
  let out = '';
  let pos = 0;
  for (const t of tokens) {
    out += stripGap(src.slice(pos, t.start)) + src.slice(t.start, t.end);
    pos = t.end;
  }
  out += stripGap(src.slice(pos));
  const before = tokens.map((t) => t.value);
  const after = tokenize(out, file).map((t) => t.value);
  const same = before.length === after.length && before.every((v, k) => v === after[k]);
  if (!same) throw new InlineError(`${file}: comment strip changed the code; the inliner refuses to ship it`, { file });
  return out;
}

// What an importer is told when a name is missing: either the module does not export it, or two `export *`
// provide it (ambiguous, so ES leaves it out), naming the name and both sources.
function missingWhy(dep, name) {
  const amb = dep.ambiguous.get(name);
  if (amb) return `does not export it: "${name}" is ambiguous there, provided by both export * from "${amb[0]}" and export * from "${amb[1]}" (ES leaves such a name out; export it explicitly to pick one)`;
  return `does not export it (it exports: ${[...dep.getters.keys()].join(', ') || 'nothing'})`;
}

// The module's export names → (nsVar) => expression, including re-exports. Checks for duplicates and for
// re-exported names the source module lacks. Also returns
//   live:      Map name → { file, line, local } for exports whose binding is reassigned in the module that
//              declares it (followed through re-exports); a namespace getter sees the change, a folded named
//              import would not, so a named import of one is refused;
//   ambiguous: Map name → [specifier, specifier] for names two `export *` both provide.
function exportGetters(file, m, info, rel) {
  const getters = new Map();
  const live = new Map();
  const ambiguous = new Map();
  const add = (name, expr, what) => {
    if (getters.has(name)) throw new InlineError(`${rel(file)}: "${name}" is exported twice (${what})`, { file: rel(file) });
    getters.set(name, expr);
  };
  for (const e of m.scan.exports) {
    add(e.exported, () => e.local, 'local export');
    if (m.scan.assigned.has(e.local)) live.set(e.exported, { file: rel(file), line: m.scan.assigned.get(e.local), local: e.local });
  }
  const starNames = new Map();
  for (const imp of m.scan.imports) {
    const dep = info.get(imp.target);
    if (imp.kind === 'reexport') {
      for (const n of imp.names) {
        if (!dep.getters.has(n.name)) throw new InlineError(`${rel(file)}: re-exports "${n.name}" from "${imp.specifier}", which ${missingWhy(dep, n.name)}`, { file: rel(file), specifier: imp.specifier });
        add(n.alias, (nsVar) => `${nsVar(imp.target)}.${n.name}`, `export { … } from "${imp.specifier}"`);
        if (dep.live.has(n.name)) live.set(n.alias, dep.live.get(n.name));
      }
    } else if (imp.kind === 'star-as') {
      add(imp.alias, (nsVar) => nsVar(imp.target), `export * as from "${imp.specifier}"`);
    } else if (imp.kind === 'star') {
      for (const name of dep.getters.keys()) {
        if (name === 'default') continue;
        if (!starNames.has(name)) starNames.set(name, []);
        starNames.get(name).push(imp);
      }
    }
  }
  // export * never overrides an explicit export; a name two stars both provide is ambiguous and left out (as in ES)
  for (const [name, imps] of starNames) {
    if (getters.has(name)) continue;
    if (imps.length > 1) { ambiguous.set(name, [imps[0].specifier, imps[1].specifier]); continue; }
    const dep = info.get(imps[0].target);
    getters.set(name, (nsVar) => `${nsVar(imps[0].target)}.${name}`);
    if (dep.live.has(name)) live.set(name, dep.live.get(name));
  }
  return { getters, live, ambiguous };
}

// ── the page ──────────────────────────────────────────────────────────────────────────────────────────────

function expandTemplate({ template, css, app, banner, title = 'Game', notice = null }) {
  const t = template.replace(/\r\n?/g, '\n');
  for (const token of [CSS_TOKEN, APP_TOKEN, TITLE_TOKEN]) {
    const n = t.split(token).length - 1;
    if (n !== 1) throw new InlineError(`index.template.html: ${token} must appear exactly once, found ${n}`);
  }
  const unknown = t.match(/<<console-kit:(?!css>>|app>>|title>>)[^>]*>>/);
  if (unknown) throw new InlineError(`index.template.html: unknown token ${unknown[0]}`);
  const doctype = t.match(/^<!doctype html>\n/i);
  if (!doctype) throw new InlineError('index.template.html: must start with <!doctype html> on its own line');
  if (!/^<!-- [^\n]* -->$/.test(banner) || banner.slice(4, -3).includes('--')) throw new InlineError(`banner must be one HTML comment line without "--" inside: ${banner}`);
  if (notice !== null && (!/^<!--\n[\s\S]*\n-->$/.test(notice) || notice.slice(4, -3).includes('--'))) throw new InlineError('notice must be one HTML comment, "<!--" and "-->" on their own lines, without "--" inside');
  const safeTitle = String(title).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // split/join, not replace: a "$&" in the CSS or code must not be read as a replacement pattern
  const body = t.slice(doctype[0].length).split(TITLE_TOKEN).join(safeTitle).split(CSS_TOKEN).join(css).split(APP_TOKEN).join(app);
  // the notice goes right after <meta charset> (inside <head>) so the charset stays in the first 1,024 bytes;
  // a template without one gets it after the banner
  const noticeBlock = notice === null ? '' : `${notice}\n`;
  const charset = body.match(/<meta charset="utf-8">\n/i);
  if (notice !== null && charset) {
    const at = charset.index + charset[0].length;
    return `${doctype[0]}${banner}\n${body.slice(0, at)}${noticeBlock}${body.slice(at)}`;
  }
  return `${doctype[0]}${banner}\n${noticeBlock}${body}`;
}
