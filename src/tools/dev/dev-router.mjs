#!/usr/bin/env node
/**
 * dev-router.mjs — the `dev` suite router for the CLI dispatcher: authoring helpers for the shell.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, usage, run(args) → exit code | Promise<exit code> }.
 *   A bare `<command> dev` prints the help. Neither verb touches dist/.
 *
 * USAGE
 *   <command> dev serve [--game <dir>] [--port <n>]
 *       Serves src/shell/ unbundled (src/build/dev-server.mjs) with the game's ROM and config, on 127.0.0.1.
 *       Prints the URL; Ctrl-C stops it. Without --game: the game folder (paths.game, itch-io-kit/game/ by default); there is no fallback to example/, pass --game <kit>/example in a kit's own repo. Port 8080 by
 *       default, 0 picks a free one.
 *   <command> dev shots [--game <dir>] [--out <dir>]
 *       Builds the single file in memory into os.tmpdir()/<project folder>/dev-shots/, opens it in Playwright's
 *       Chromium (960 × 720, network blocked) and writes one PNG per screen: 01-start.png, 02-game.png (the
 *       game started and run 500 frames through the test hooks), 03-overlay.png, 04-about.png. Default --out is
 *       tmp/shots/ in the project. PNGs already there move to <out>/previous-<time>/ first; nothing is deleted.
 *       Needs the @playwright/test dev dependency and its Chromium.
 *   <command> dev --help
 *
 * EXIT CODES
 *   0 ok or help (serve: after Ctrl-C); 1 the server or the shots failed (stderr says why); 2 unknown verb or
 *   bad usage.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveGameFolder } from '../../build/game-folder.mjs';
import { createDevServer } from '../../build/dev-server.mjs';
import { moveAside as moveAsideTo } from '../../build/move-aside.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { importFromKit } from '../../kit/kit-require.mjs';
import { routerKit } from '../lib/router-kit.mjs';

const SUITE = "dev";
const DEFAULT_VERB = null;
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, paths: PATHS } = await routerKit();
const SHOT_SIZE = { width: 960, height: 720 };
const SHOT_NAMES = ['01-start.png', '02-game.png', '03-overlay.png', '04-about.png'];

// --name <v> / --name=<v> for the allowed names → { opts } or { error }
function parseOpts(args, allowed) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const m = args[i].match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m || !allowed.includes(m[1])) return { error: `unknown option ${args[i]}` };
    const v = m[2] ?? args[++i];
    if (v === undefined || v === '') return { error: `--${m[1]} needs a value` };
    opts[m[1]] = v;
  }
  return { opts };
}

function usageError(verb, message) {
  process.stderr.write(`${command} ${SUITE} ${verb}: ${message}\nusage:\n${VERBS[verb].usage}\n`);
  return 2;
}

function gameFolder(verb, game) {
  try {
    return resolveGameFolder({ cwd: process.cwd(), game: game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS }).dir;
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} ${verb}: ${err.message}\n`);
    return null;
  }
}

async function serve(args) {
  const { opts, error } = parseOpts(args, ['game', 'port']);
  if (error) return usageError('serve', error);
  const port = opts.port === undefined ? 8080 : Number(opts.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) return usageError('serve', `--port must be a whole number from 0 to 65535, got ${opts.port}`);
  const dir = gameFolder('serve', opts.game);
  if (!dir) return 1;
  let server;
  try {
    server = await createDevServer({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit, port });
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} serve: could not listen on port ${port}: ${err.message}\n`);
    return 1;
  }
  console.log(`${command} dev serve: ${server.url}  (game folder ${path.relative(PROJECT_ROOT, dir) || '.'}, Ctrl-C stops)`);
  return new Promise((resolve) => {
    const stop = () => { server.close().then(() => resolve(0)); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

async function shots(args) {
  const { opts, error } = parseOpts(args, ['game', 'out']);
  if (error) return usageError('shots', error);
  const dir = gameFolder('shots', opts.game);
  if (!dir) return 1;
  const out = path.resolve(process.cwd(), opts.out ?? path.join(PROJECT_ROOT, 'tmp', 'shots'));
  let built;
  try {
    built = buildSingleFile({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit });
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} shots: the build failed: ${err.message}\n`);
    return 1;
  }
  let chromium;
  try {
    ({ chromium } = await importFromKit(kit, '@playwright/test', { projectRoot: PROJECT_ROOT }));
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} shots: needs the @playwright/test dev dependency (npm install): ${err.message}\n`);
    return 1;
  }
  const tmpBase = scratchDir(PROJECT_ROOT, 'dev-shots');
  const scratch = fs.mkdtempSync(path.join(tmpBase, 'run-'));
  const page = path.join(scratch, `${built.slug}.html`);
  fs.writeFileSync(page, built.html);
  let browser;
  try {
    // older shots move aside, never deleted
    fs.mkdirSync(out, { recursive: true });
    const old = fs.readdirSync(out).filter((f) => f.endsWith('.png'));
    if (old.length) {
      const at = stamp();
      for (const f of old) moveAsideTo(path.join(out, f), `shots/${at}`, { root: PROJECT_ROOT, stamp: at });
    }
    const config = JSON.parse(built.html.match(/<script type="application\/json" id="console-kit-config">(.*?)<\/script>/s)[1]);
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: SHOT_SIZE });
    await context.route((u) => u.protocol !== 'file:', (route) => route.abort());
    const tab = await context.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(pathToFileURL(page).href);
    await tab.waitForFunction(() => typeof window.__consoleKit === 'object');
    await tab.evaluate(() => document.fonts.ready);
    const snap = async (name) => { await tab.screenshot({ path: path.join(out, name) }); };
    await snap(SHOT_NAMES[0]);
    await tab.keyboard.press('Space');
    await tab.evaluate(() => window.__consoleKit.advanceFrame(500));
    await snap(SHOT_NAMES[1]);
    await tab.keyboard.press(config.keymap.overlay);
    await tab.waitForFunction(() => window.__consoleKit.screen().name === 'overlay');
    await snap(SHOT_NAMES[2]);
    await tab.keyboard.press('Escape');
    await tab.keyboard.press(config.keymap.about);
    await tab.waitForFunction(() => window.__consoleKit.screen().name === 'about');
    await snap(SHOT_NAMES[3]);
    if (errors.length) throw new Error(`the page reported errors: ${errors.join('; ')}`);
    for (const f of SHOT_NAMES) console.log(`wrote ${path.join(out, f)}`);
    return 0;
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} shots: ${err.message}\n`);
    return 1;
  } finally {
    if (browser) await browser.close();
    if (fs.realpathSync(scratch).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

const VERBS = {
  "serve"        : { summary: "serve the shell unbundled with the game's ROM, edit and reload", usage: `  ${command} dev serve [--game <dir>] [--port <n>]   (port 8080 by default, 0 picks a free one)`, run: serve },
  "shots"        : { summary: "a Playwright screenshot of each screen into tmp/shots/", usage: `  ${command} dev shots [--game <dir>] [--out <dir>]   (default out: tmp/shots/)`, run: shots },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — authoring helpers

Usage:
  ${command} ${SUITE} <verb> [args…]

Verbs:
${lines.join('\n')}${DEFAULT_VERB ? `\n\nWith no verb, runs '${DEFAULT_VERB}'.` : ''}`);
}

// `the CLI <suite> <verb> --help`: that verb's usage, exit 0.
function verbHelp(verb) {
  const v = VERBS[verb];
  console.log(`${command} ${SUITE} ${verb} — ${v.summary}${v.usage ? `\n\nUsage:\n${v.usage}` : ''}`);
  return 0;
}

function main(argv) {
  let args = argv.slice(2);
  if (args[0] === '--help' || args[0] === '-h' || (args.length === 0 && !DEFAULT_VERB)) {
    help();
    return 0;
  }
  if (DEFAULT_VERB && (args.length === 0 || args[0].startsWith('-'))) args = [DEFAULT_VERB, ...args];
  const [verb, ...rest] = args;
  if (!Object.hasOwn(VERBS, verb)) {
    process.stderr.write(`${command} ${SUITE}: unknown verb '${verb}' (try ${command} ${SUITE} --help)\n`);
    return 2;
  }
  if (rest.includes('--help') || rest.includes('-h')) return verbHelp(verb);
  return VERBS[verb].run(rest);
}

Promise.resolve(main(process.argv)).then((code) => { process.exitCode = code; });
