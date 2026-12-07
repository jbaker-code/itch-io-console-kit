/**
 * dev-server.mjs — the static server behind `dev serve`: the shell unbundled, so a browser loads the real
 * modules through native `import` and an edit to a screen or a stylesheet is a reload, not a build.
 *
 * createDevServer({ root, gameDir, kit, port = 0, host = '127.0.0.1' }) → Promise<{ url, port, close() → Promise }>
 *   root     the kit's project root; gameDir the game folder (absolute or relative to root); kit the kit manifest.
 *   port 0 picks a free port (the tests use it); close() stops the server and resolves when it has.
 *   Built on node:http, no dependency. GET and HEAD only (405 otherwise), nothing is cached (no-store).
 *
 * What it serves (the SDK's files and the kit's are in two places, so there are two trees):
 *   /, /index.html          the page: the SDK's index.template.html with the title, a <link> per stylesheet
 *                           (the SDK's and the kit's, in the build's order) and one module script, /__console-kit/dev-boot.mjs
 *   /config.json            the game's resolved config plus the kit's version, name and repo, read fresh on every request
 *   /texts.json             the about screen's texts (shell-texts.mjs), fresh on every request
 *   /rom                    the game's ROM
 *   /__console-kit/assets.json, /__console-kit/asset/<name>   the kit's non-module assets (kit.shell.assets)
 *   /__console-kit/dev-boot.mjs  fetches the above, puts them into the same <script> data blocks the single
 *                           file carries (#console-kit-config, #console-kit-texts, #console-kit-rom, the asset blocks), then
 *                           imports the kit's entry module, so it boots the same way served or inlined
 *   /styles/<file>          a stylesheet of the SDK (src/shell/styles/) or of the kit (kit.shell.styleDirs)
 *   /kit/<path>             <kit root>/src/<path> (the kit's entry module and its imports, e.g. /kit/shell/entry.mjs)
 *   /sdk/<path>             <SDK root>/src/<path>: where the kit's `@jbaker-code/itch-io-console-kit/...` imports are sent. The
 *                           server rewrites those specifiers in the kit's .mjs files on the fly (the same exports map
 *                           resolution the inliner uses) and nothing else
 *   /<path>                 the SDK's src/shell/<path> if that file exists, else its src/<path> (that is what makes the
 *                           SDK modules' own relative imports and font.css's `../../assets/fonts/…` resolve), else the
 *                           kit's src/<path> (a kit's own assets). Nothing outside the two src/ trees is reachable (404).
 *   A config or game-folder error answers 500 with the loader's message, and the page shows it.
 *
 * renderDevPage({ root, title, kit }) → string   the page above (exported for the tests).
 * resolveRequest({ root, urlPath, kit }) → { file, rewrite } | null   (exported for the tests)
 * rewriteSdkImports(source) → string   the `@jbaker-code/itch-io-console-kit/…` → `/sdk/…` rewrite (exported for the tests).
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { expandTemplate, splitBare, resolveExport, InlineError } from './inline.mjs';
import { pageData, cssFileOrder, assetBlocks } from './single-file.mjs';
import { SHELL_TEMPLATE, SHELL_STYLES_DIR, SDK_SRC, SDK_ROOT } from './layout.mjs';
import { SDK_NAME } from '../kit/sdk-paths.mjs';

export { createDevServer, renderDevPage, resolveRequest, rewriteSdkImports, DEV_BOOT_PATH };

const DEV_BOOT_PATH = '/__console-kit/dev-boot.mjs';
const TYPES = {
  '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

// the kit's entry as a URL under /kit/ (the entry has to live under <kit root>/src)
function entryUrl(kit) {
  const m = kit.shell.entry.replace(/\\/g, '/').match(/^(?:\.\/)?src\/(.+)$/);
  if (!m) throw new Error(`shell.entry ${kit.shell.entry} is not under src/, so dev serve cannot serve it`);
  return `/kit/${m[1]}`;
}

const devBoot = (kit) => `// dev-boot.mjs, served by ${kit.command} dev serve only (never part of a build): loads the config, the texts, the
// ROM and the kit's assets over HTTP into the data blocks the single file carries inline, then starts the real shell.
const box = () => document.getElementById('console-kit-error');
async function get(url, as) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url + ': ' + r.status + ' ' + (await r.text()));
  return r[as]();
}
function block(id, type, text, attrs = {}) {
  const s = document.createElement('script');
  if (type) s.type = type;
  s.id = id;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  s.textContent = text;
  document.body.append(s);
}
function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
try {
  const [config, texts, rom, assets] = await Promise.all([get('/config.json', 'text'), get('/texts.json', 'text'), get('/rom', 'arrayBuffer'), get('/__console-kit/assets.json', 'json')]);
  block('console-kit-config', 'application/json', config);
  block('console-kit-texts', 'application/json', texts);
  block('console-kit-rom', 'text/plain', base64(rom), { 'data-encoding': 'base64' });
  for (const a of assets.filter((x) => x.kind === 'binary')) block('console-kit-asset-' + a.name, 'text/plain', base64(await get('/__console-kit/asset/' + a.name, 'arrayBuffer')), { 'data-encoding': 'base64' });
  for (const a of assets.filter((x) => x.kind === 'script')) block('console-kit-asset-' + a.name, null, await get('/__console-kit/asset/' + a.name, 'text'));
  await import('${entryUrl(kit)}');
} catch (err) {
  const b = box();
  if (b) { b.textContent = 'dev serve: ' + err.message; b.hidden = false; }
  console.error(err);
}
`;

// every stylesheet name → the file that serves it, SDK first; a kit sheet named like an SDK sheet is an error
function styleFiles(root, kit) {
  const map = new Map();
  const add = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.css'))) {
      if (map.has(f)) throw new InlineError(`stylesheet ${f} exists twice (${map.get(f)} and ${path.join(dir, f)}); a kit file may not share a name with an SDK file`, { file: f });
      map.set(f, path.join(dir, f));
    }
  };
  add(SHELL_STYLES_DIR);
  for (const d of kit.shell.styleDirs) add(path.resolve(root, d));
  return map;
}

function renderDevPage({ root, title, kit }) {
  const template = fs.readFileSync(SHELL_TEMPLATE, 'utf8');
  const sheets = cssFileOrder([...styleFiles(root, kit).keys()]);
  return expandTemplate({
    template,
    banner: `<!-- ${kit.command} dev serve: the shell unbundled, not a build -->`,
    title: `${title} (dev)`,
    css: sheets.map((f) => `<link rel="stylesheet" href="/styles/${f}">`).join('\n'),
    app: `<script type="module" src="${DEV_BOOT_PATH}"></script>`,
  });
}

const sdkExports = () => JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8')).exports;

// `from '@jbaker-code/itch-io-console-kit/shell/boot.mjs'` (and `import '…'`) → `from '/sdk/shell/boot.mjs'`, through the same exports
// map the inliner reads. Only that package; only the quoted specifier of an import or export statement.
function rewriteSdkImports(source) {
  const exportsMap = sdkExports();
  return source.replace(new RegExp(`((?:\\bfrom|\\bimport)\\s*)(["'])(${SDK_NAME.replace(/[/.]/g, '\\$&')}(?:/[^"']*)?)\\2`, 'g'), (whole, lead, quote, specifier) => {
    const { name, subpath } = splitBare(specifier);
    const target = resolveExport(name, exportsMap, subpath, { file: 'dev server', specifier });
    const under = target.replace(/^\.\/src\//, '');
    if (under === target) throw new InlineError(`dev server: ${specifier} resolves to ${target}, outside ${SDK_NAME}/src/`, { specifier });
    return `${lead}${quote}/sdk/${under}${quote}`;
  });
}

// a request path → { file, rewrite } or null. rewrite: the file is the kit's own and its SDK imports are rewritten.
function resolveRequest({ root, urlPath, kit }) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split('?')[0]); } catch { return null; }
  if (rel.includes('\0')) return null;
  const find = (base, sub, limit) => {
    const file = path.resolve(base, `.${path.posix.normalize(`/${sub}`)}`);
    if (!file.startsWith(limit + path.sep)) return null;
    try { return fs.statSync(file).isFile() ? file : null; } catch { return null; }
  };
  const kitSrc = path.resolve(root, 'src');
  let m;
  if ((m = rel.match(/^\/styles\/([^/]+\.css)$/))) {
    const file = styleFiles(root, kit).get(m[1]);
    return file ? { file, rewrite: false } : null;
  }
  if ((m = rel.match(/^\/kit\/(.+)$/))) {
    const file = find(kitSrc, m[1], kitSrc);
    return file ? { file, rewrite: true } : null;
  }
  if ((m = rel.match(/^\/sdk\/(.+)$/))) {
    const file = find(SDK_SRC, m[1], SDK_SRC);
    return file ? { file, rewrite: false } : null;
  }
  for (const base of [path.join(SDK_SRC, 'shell'), SDK_SRC]) {
    const file = find(base, rel, SDK_SRC);
    if (file) return { file, rewrite: false };
  }
  const own = find(kitSrc, rel, kitSrc);
  return own ? { file: own, rewrite: false } : null;
}

function send(res, status, type, body, head) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body) });
  res.end(head ? undefined : body);
}

function createDevServer({ root, projectRoot = root, gameDir, kit, port = 0, host = '127.0.0.1' }) {
  const absRoot = path.resolve(root);
  const absProject = path.resolve(projectRoot);
  const server = http.createServer((req, res) => {
    const head = req.method === 'HEAD';
    if (req.method !== 'GET' && !head) { send(res, 405, 'text/plain; charset=utf-8', 'GET or HEAD only\n', head); return; }
    const urlPath = new URL(req.url, 'http://localhost').pathname;
    try {
      if (urlPath === '/' || urlPath === '/index.html') {
        const { config } = pageData({ root: absRoot, projectRoot: absProject, gameDir, kit });
        send(res, 200, TYPES['.html'], renderDevPage({ root: absRoot, title: config.title, kit }), head);
      } else if (urlPath === '/config.json') {
        send(res, 200, TYPES['.json'], JSON.stringify(pageData({ root: absRoot, projectRoot: absProject, gameDir, kit }).config), head);
      } else if (urlPath === '/texts.json') {
        send(res, 200, TYPES['.json'], JSON.stringify(pageData({ root: absRoot, projectRoot: absProject, gameDir, kit }).texts), head);
      } else if (urlPath === '/rom') {
        send(res, 200, 'application/octet-stream', pageData({ root: absRoot, projectRoot: absProject, gameDir, kit }).romBytes, head);
      } else if (urlPath === '/__console-kit/assets.json') {
        send(res, 200, TYPES['.json'], JSON.stringify(kit.shell.assets.map((a) => ({ name: a.name, kind: a.kind }))), head);
      } else if (urlPath.startsWith('/__console-kit/asset/')) {
        const a = kit.shell.assets.find((x) => x.name === urlPath.slice('/__console-kit/asset/'.length));
        if (!a) { send(res, 404, 'text/plain; charset=utf-8', `no such asset: ${urlPath}\n`, head); return; }
        send(res, 200, a.kind === 'script' ? TYPES['.js'] : 'application/octet-stream', fs.readFileSync(path.resolve(absRoot, a.file)), head);
      } else if (urlPath === DEV_BOOT_PATH) {
        send(res, 200, TYPES['.mjs'], devBoot(kit), head);
      } else {
        const hit = resolveRequest({ root: absRoot, urlPath, kit });
        if (!hit) { send(res, 404, 'text/plain; charset=utf-8', `not found: ${urlPath}\n`, head); return; }
        const type = TYPES[path.extname(hit.file).toLowerCase()] ?? 'application/octet-stream';
        const bytes = fs.readFileSync(hit.file);
        send(res, 200, type, hit.rewrite && /\.m?js$/.test(hit.file) ? rewriteSdkImports(bytes.toString('utf8')) : bytes, head);
      }
    } catch (err) {
      send(res, 500, 'text/plain; charset=utf-8', `${err.message}\n`, head);
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const actual = server.address().port;
      resolve({
        url: `http://${host}:${actual}/`,
        port: actual,
        close: () => new Promise((done) => { server.closeAllConnections?.(); server.close(() => done()); }),
      });
    });
  });
}
