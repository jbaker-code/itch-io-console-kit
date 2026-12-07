/**
 * cross-origin.mjs — the itch.io situation in two local servers: a "parent" page on one origin that frames the
 * single file served from another.
 *
 * startCrossOrigin({ file, sandbox, gameHeaders }) → { parentUrl, gameUrl, parentOrigin, gameOrigin, requests, close() }
 *   Two node:http servers on port 0 (127.0.0.1, so their origins differ by port). The game server serves `file`
 *   byte for byte at /game.html; the parent server serves / with an <iframe src=gameUrl allow="autoplay; fullscreen;
 *   gamepad" allowfullscreen> sized 768 × 720, as itch's embed is. `requests` lists "<origin> <path>" for every request
 *   either server saw, so a test can say the game asked for nothing but its own page. close() stops both.
 *   sandbox      optional string: written as the iframe's `sandbox` attribute (itch frames games with one; '' is the strictest
 *                sandbox, every flag off). Default null: no attribute at all, as before.
 *   gameHeaders  optional object of extra response headers for the game's page (for example a Content-Security-Policy).
 */

import fs from 'node:fs';
import http from 'node:http';

export { startCrossOrigin };

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function startCrossOrigin({ file, sandbox = null, gameHeaders = {} }) {
  const requests = [];
  let gameOrigin = '';
  const game = await listen((req, res) => {
    requests.push(`game ${req.url}`);
    if (req.url === '/game.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...gameHeaders });
      res.end(fs.readFileSync(file));
    } else { res.writeHead(404); res.end('not found'); }
  });
  gameOrigin = `http://127.0.0.1:${game.address().port}`;
  const parent = await listen((req, res) => {
    requests.push(`parent ${req.url}`);
    if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><meta charset="utf-8"><title>embedding page</title><body style="margin:0;background:#222">`
        + `<iframe id="game" src="${gameOrigin}/game.html" width="768" height="720" style="border:0"${sandbox === null ? '' : ` sandbox="${sandbox}"`} allow="autoplay; fullscreen; gamepad" allowfullscreen></iframe>`);
    } else { res.writeHead(404); res.end('not found'); }
  });
  const parentOrigin = `http://127.0.0.1:${parent.address().port}`;
  const stop = (s) => new Promise((resolve) => { s.close(() => resolve()); s.closeAllConnections?.(); });
  return {
    parentUrl: `${parentOrigin}/`, gameUrl: `${gameOrigin}/game.html`, parentOrigin, gameOrigin, requests,
    close: () => Promise.all([stop(game), stop(parent)]),
  };
}
