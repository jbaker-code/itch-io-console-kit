/**
 * source-audit.mjs — test helper: two audits of a project's own JavaScript sources, as text, for the rules the SDK and every
 * kit keep (CLAUDE.md "No rm" and "Scratch goes to the OS temp dir"). The SDK's cleanup-guards.test.mjs runs both over its
 * src/; a kit's own test runs them over its src/, scripts/ and bin/ (import it from
 * `@jbaker-code/itch-io-console-kit/tests/lib/source-audit.mjs`). Pure: reads nothing, deletes nothing; listSources only lists.
 *
 *   deleteAudit(rel, text, { isTest = false, exempt = [] }) → problems[]
 *       What a file may delete. Source files: rmSync(V) only where V is assigned from fs.mkdtempSync earlier in the same file
 *       and the same line checks fs.realpathSync(V).startsWith(fs.realpathSync(os.tmpdir()) + path.sep). Test files: the
 *       same, or V is the per-pid folder the file made under os.tmpdir() (its declaration names process.pid), or a loop
 *       variable over an array the file pushes such a folder into; the line checks V.startsWith(<tmpdir-based folder> +
 *       path.sep). Never: unlinkSync / rmdirSync, rm / rmdir / unlink by any name or import (fs, fs/promises, fs.promises,
 *       an alias), rimraf, and a child process whose argv starts with rm. `exempt` lists the rel paths of files whose
 *       deletes are pinned by their own test (the SDK passes src/build/move-aside.mjs).
 *   scratchAudit(rel, text, { exempt = [] }) → problems[]
 *       Where a file's scratch may go. Scratch paths come from scratchRoot(root) / scratchDir(root, ...parts)
 *       (build/scratch-root.mjs), so every project's scratch sits under <real tmpdir>/<its own folder name>/. Allowed uses of
 *       os.tmpdir() (or a bare tmpdir() imported from node:os): `fs.realpathSync(os.tmpdir()) + path.sep` (the guard a
 *       cleanup compares against) and any other fs.realpathSync(os.tmpdir()), alone or held in a name, that is compared
 *       against rather than built on. Built on means: the first argument of path.join / path.resolve / mkdtempSync /
 *       mkdirSync, an interpolation in a template, or the left side of `+ 'text'`. Flagged: `path.resolve(os.tmpdir())` (it
 *       does not follow the macOS /var -> /private/var link, so a guard built on it never matches), an os.tmpdir() not inside
 *       fs.realpathSync, a path built on the real tmpdir (path.join(fs.realpathSync(os.tmpdir()), ...)), and
 *       process.env.TMPDIR / TMP / TEMP.
 *       Comments and the insides of strings are not code and are not read. A line that carries the comment
 *       `source-audit: allow` is a reviewed exception (say why on the same line); `exempt` lists files that are the one
 *       place the temp dir is named (the SDK passes src/build/scratch-root.mjs).
 *   listSources(root, dirs, { skip }) → rel paths ('/'-separated) of every .mjs / .js file under root/<dir> for each dir, and
 *       of every extensionless file directly in a `bin` dir; folders named in `skip` (default vendor, trailer, fixtures,
 *       node_modules) are not entered.
 *
 * Tests: src/tests/unit/source-audit.test.mjs (both audits on good and bad text, a kit verifier's mutations M3 and M4
 * among them) and src/tests/unit/cleanup-guards.test.mjs (the SDK's own tree).
 */
import fs from 'node:fs';
import path from 'node:path';
import { tokenize } from '../../build/inline.mjs';

export { deleteAudit, scratchAudit, listSources };

// ---- the delete audit (moved from cleanup-guards.test.mjs unchanged, the move-aside.mjs exemption made an option)
const IDENT = /^[A-Za-z_$][\w$]*$/;
const declBefore = (text, name, at) => {   // the right-hand side of the last `name = ...` before position `at`
  let rhs = null; const re = new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}\\s*=(?!=)([^\n]*)`, 'g'); let m;
  while ((m = re.exec(text)) && m.index < at) rhs = m[1];
  return rhs;
};
const fromTmpdir = (text, expr, at, depth = 0) => /\b(?:tmpdir|scratchRoot|scratchDir)\(/.test(expr) || (depth < 3 && (expr.match(/[A-Za-z_$][\w$]*/g) ?? []).some((id) => { const r = declBefore(text, id, at); return r !== null && fromTmpdir(text, r, at, depth + 1); }));
const ownFolder = (text, v, at, isTest) => {   // v was made by this file: mkdtemp, or (tests) a per-pid folder under tmpdir
  const rhs = declBefore(text, v, at);
  if (rhs === null) return false;
  return /\bmkdtempSync\(/.test(rhs) || (isTest && /\bprocess\.pid\b/.test(rhs) && fromTmpdir(text, rhs, at));
};

function deleteAudit(rel, text, { isTest = false, exempt = [] } = {}) {
  const problems = [];
  const noRegex = (l) => l.replace(/(?<=[(,=:!&|?]\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\n])*\]|[^/\n\\])+\/[a-z]*/g, '/RX/');   // a regex literal describes, it does not call
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n').map((l) => (/^\s*(\/\/|\*)/.test(l) ? '' : noRegex(l.replace(/\s\/\/.*$/, ''))));
  const flat = code.join('\n');
  const starts = []; let pos = 0; for (const l of code) { starts.push(pos); pos += l.length + 1; }
  const bad = (i, why) => problems.push(`${rel}:${i + 1}: ${why}: ${code[i].trim()}`);
  if (exempt.includes(rel)) return problems;   // its own test pins what it deletes
  for (const m of flat.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"](?:node:)?fs(?:\/promises)?['"]|\{([^}]*)\}\s*=\s*(?:require\(|await import\()\s*['"](?:node:)?fs(?:\/promises)?['"]/g)) {
    if ((m[1] ?? m[2]).split(',').some((n) => /^(rm|rmdir|unlink|rmSync|rmdirSync|unlinkSync)$/.test(n.trim().split(/\s+as\s+/)[0]))) bad(flat.slice(0, m.index).split('\n').length - 1, 'imports a delete function from fs');
  }
  code.forEach((line, i) => {
    if (/\b(unlinkSync|rmdirSync)\s*\(/.test(line)) bad(i, 'a file or folder delete outside move-aside.mjs');
    if (/\.\s*(rm|rmdir|unlink)\s*\(|(?<![\w$.])(rm|rmdir|unlink|rimraf)\s*\(|\brimraf\b/.test(line)) bad(i, 'a delete by another name');
    if (/['"`]\s*(?:\/(?:usr\/)?bin\/)?rm(?:\s[^'"`]*)?\s*['"`]/.test(line)) bad(i, 'a shell rm');
    for (const m of line.matchAll(/\brmSync\s*\(\s*([^,)]*)/g)) {
      const v = m[1].trim();
      if (!IDENT.test(v)) { bad(i, `the remove call gets ${v || 'nothing'}: its argument must be a variable`); continue; }
      const at = starts[i];
      let own = ownFolder(flat, v, at, isTest);
      if (!own && isTest) {   // for (const v of arr) ... where arr.push(x) pushes a folder this file made
        const arr = line.match(new RegExp(`for\\s*\\(\\s*(?:const|let)\\s+${v}\\s+of\\s+([A-Za-z_$][\\w$]*)\\s*\\)`))?.[1];
        const pushes = arr ? [...flat.matchAll(new RegExp(`\\b${arr}\\.push\\(\\s*([A-Za-z_$][\\w$]*)\\s*\\)`, 'g'))] : [];
        own = pushes.length > 0 && pushes.every((p) => ownFolder(flat, p[1], p.index, true));
      }
      if (!own) { bad(i, `remove of ${v}: ${v} is not assigned from mkdtempSync${isTest ? ' or a per-pid folder under os.tmpdir()' : ''} in this file`); continue; }
      const head = line.slice(0, m.index);
      const check = isTest
        ? head.match(new RegExp(`(?<![\\w$])${v}\\)?\\.startsWith\\(([^;]*?)\\+\\s*(?:path\\.sep|'/')\\)`))
        : head.match(new RegExp(`fs\\.realpathSync\\(${v}\\)\\.startsWith\\(fs\\.realpathSync\\(os\\.tmpdir\\(\\)\\) \\+ path\\.sep\\)`));
      if (!check || (isTest && !fromTmpdir(flat, check[1], at))) bad(i, `remove of ${v} without its os.tmpdir() check on the same line`);
    }
    if (/\b(spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(/.test(line) && /\brm\b/.test(line)) bad(i, 'a child process that runs rm');
  });
  return problems;
}

// ---- the scratch audit
const USE_SCRATCH = 'use scratchRoot(root) / scratchDir(root, ...parts) from build/scratch-root.mjs';
const BUILDERS = new Set(['join', 'resolve', 'mkdtempSync', 'mkdirSync']);

function scratchAudit(rel, text, { exempt = [] } = {}) {
  if (exempt.includes(rel)) return [];
  let toks;
  try { toks = tokenize(text, rel); } catch (e) { return [`${rel}: could not be read as JavaScript (${e.message}), so its scratch could not be checked`]; }
  const lines = text.split('\n');
  const lineOf = (pos) => text.slice(0, pos).split('\n').length;
  const problems = [];
  const bad = (pos, why) => {
    const n = lineOf(pos);
    if (/\/\/.*\bsource-audit: allow\b/.test(lines[n - 1])) return;
    problems.push(`${rel}:${n}: ${why}: ${lines[n - 1].trim()}`);
  };
  const is = (i, value) => toks[i] && toks[i].value === value && (toks[i].type === 'punct' || toks[i].type === 'id');
  const tmpNames = new Set();
  // the expression from token `first` up to (not including) token `next` is a path being built: the first argument of path.join,
  // path.resolve, mkdtempSync or mkdirSync, an interpolation in a template, or the left side of `+ 'text'`
  const builtOn = (first, next) => (is(first - 1, '(') && BUILDERS.has(toks[first - 2]?.value))
    || (toks[first - 1]?.type === 'tmpl' && toks[first - 1].value.endsWith('${'))
    || (is(next, '+') && (toks[next + 1]?.type === 'str' || toks[next + 1]?.type === 'tmpl'));

  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    // process.env.TMPDIR / TMP / TEMP
    if (t.type === 'id' && /^(TMPDIR|TMP|TEMP)$/.test(t.value) && is(k - 1, '.') && is(k - 2, 'env') && is(k - 3, '.') && is(k - 4, 'process')) {
      bad(t.start, `reads the temp dir from process.env.${t.value}: ${USE_SCRATCH}`);
      continue;
    }
    // os.tmpdir() or a bare tmpdir() (imported from node:os); a method of something else (x.y.tmpdir()) is not the OS call
    if (t.type !== 'id' || t.value !== 'tmpdir' || !is(k + 1, '(') || !is(k + 2, ')')) continue;
    if (is(k - 1, '.') && !(toks[k - 2]?.type === 'id' && !is(k - 3, '.'))) continue;
    const s = is(k - 1, '.') ? k - 2 : k;       // first token of the call
    const after = k + 3;                          // first token after `tmpdir()`
    const wrappedBy = (name) => is(s - 1, '(') && toks[s - 2]?.value === name && is(after, ')');
    if (wrappedBy('resolve') || wrappedBy('normalize')) {
      bad(t.start, 'path.resolve(os.tmpdir()) does not follow the temp dir\'s symlink (macOS /var is /private/var), so a guard built on it never matches: compare against fs.realpathSync(os.tmpdir())');
      continue;
    }
    if (wrappedBy('realpathSync')) {
      const n = after + 1;                        // first token after `realpathSync(os.tmpdir())`
      const rs = is(s - 3, '.') ? s - 4 : s - 2;  // `fs` of fs.realpathSync, or a bare realpathSync
      // const NAME = fs.realpathSync(os.tmpdir()): NAME is checked below
      if (is(rs - 1, '=') && toks[rs - 2]?.type === 'id' && ['const', 'let', 'var'].includes(toks[rs - 3]?.value)) tmpNames.add(toks[rs - 2].value);
      // compared against (a guard, an assertion) is fine; built on is not
      if (builtOn(rs, n)) bad(t.start, `a path built straight from the temp dir: ${USE_SCRATCH}`);
      continue;
    }
    bad(t.start, `os.tmpdir() outside a fs.realpathSync(os.tmpdir()) guard: ${USE_SCRATCH}`);
  }
  // a name that holds the real temp dir may be compared against, never built on
  if (tmpNames.size) {
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (t.type !== 'id' || !tmpNames.has(t.value) || is(k - 1, '.')) continue;
      if (['const', 'let', 'var'].includes(toks[k - 1]?.value)) continue;   // its declaration
      if (builtOn(k, k + 1)) {
        bad(t.start, `a path built on ${t.value}, the real temp dir: ${USE_SCRATCH}`);
      }
    }
  }
  return problems;
}

// ---- the file list
function listSources(root, dirs, { skip = ['vendor', 'trailer', 'fixtures', 'node_modules'] } = {}) {
  const out = [];
  const walk = (abs, rel) => {
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (!skip.includes(e.name)) walk(path.join(abs, e.name), r); } else if (/\.(mjs|js)$/.test(e.name) || (path.basename(rel) === 'bin' && !e.name.includes('.'))) out.push(r);
    }
  };
  for (const dir of dirs) if (fs.existsSync(path.join(root, dir))) walk(path.join(root, dir), dir);
  return out.sort();
}
