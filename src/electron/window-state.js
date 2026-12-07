// window-state.js: the desktop window's size and place, kept between launches (conventions electron.md E6).
//
// Saved as { x, y, width, height } in <userData>/window-state.json: x and y are the window's outer position, width and
// height its content size (the window is made with useContentSize, so the picture's shape is the content's shape).
//
//   place({ saved, size, min, aspect, primary, displays }) -> { width, height, x?, y? }   pure, the maths only
//     saved     what the file held ({} when nothing)            size, min  { width, height } content sizes
//     aspect    width / height of the picture                   primary    the primary display's workArea { x, y, width, height }
//     displays  every connected display's workArea
//     The size is the saved one (or `size`), kept to `aspect`, no smaller than `min` and no bigger than the primary
//     display. The position is used only while the window would sit at least half on one connected display; otherwise
//     it is left out and Electron centres the window.
//   restore(dir, opts, screen) -> place(...) for new BrowserWindow, reading the file and Electron's `screen` (the primary
//     work area less FRAME pixels for the title bar, since place() sizes the content)
//   track(win, dir)  saves 300 ms after a move or resize stops, and on close; never while minimised or full screen
//
// Imports nothing from Electron, so the maths is tested under plain Node (src/tests/unit/electron-window-state.test.mjs).

import fs from 'node:fs';
import path from 'node:path';

export const FILE = 'window-state.json';
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export function load(dir) {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8'));
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}

// The share of rect r that lies inside area a, 0..1.
export function overlap(r, a) {
  const w = Math.min(r.x + r.width, a.x + a.width) - Math.max(r.x, a.x);
  const h = Math.min(r.y + r.height, a.y + a.height) - Math.max(r.y, a.y);
  return w > 0 && h > 0 ? (w * h) / (r.width * r.height) : 0;
}

export function place({ saved = {}, size, min, aspect, primary, displays = [primary] }) {
  const maxW = Math.max(min.width, primary.width);
  const maxH = Math.max(min.height, primary.height);
  let width = isNum(saved.width) && saved.width > 0 ? saved.width : size.width;
  width = Math.min(Math.max(width, min.width), maxW);
  let height = width / aspect;                                     // the shape follows the width
  if (height > maxH) { height = maxH; width = height * aspect; }   // too tall for the display: shrink both
  if (height < min.height) { height = min.height; width = Math.min(maxW, height * aspect); }
  const out = { width: Math.round(width), height: Math.round(height) };
  if (isNum(saved.x) && isNum(saved.y)) {
    const rect = { x: Math.round(saved.x), y: Math.round(saved.y), width: out.width, height: out.height };
    if (displays.some((a) => overlap(rect, a) >= 0.5)) Object.assign(out, { x: rect.x, y: rect.y });
  }
  return out;
}

// room left for the title bar: the sizes here are the content's, the work area holds the whole window
export const FRAME = 40;

export function restore(dir, opts, screen) {
  const area = screen.getPrimaryDisplay().workArea;
  return place({
    saved: load(dir), size: opts.size, min: opts.min, aspect: opts.aspect,
    primary: { ...area, height: area.height - FRAME },
    displays: screen.getAllDisplays().map((d) => d.workArea),
  });
}

export function track(win, dir) {
  let timer = null;
  const save = () => {
    timer = null;
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    const { x, y } = win.getBounds();
    const [width, height] = win.getContentSize();
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, FILE), JSON.stringify({ x, y, width, height }));
    } catch { /* a lost window position is not worth failing over */ }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(save, 300); };
  win.on('resize', later);
  win.on('move', later);
  win.on('close', () => { clearTimeout(timer); save(); });
}
