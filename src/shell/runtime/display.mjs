/**
 * display.mjs — the canvas: native resolution, scaled by CSS to the window, crisp.
 *
 * The shapes a kit offers come in as an `aspects` table: { [name]: null | number }. null means "as drawn"
 * (width x height, square pixels); a number is the displayed width / height ratio, so the width becomes
 * round(height * ratio) at the same height. The names are the kit's `display.aspect` enum values.
 *
 * shownSize({ width, height, aspect, aspects }) → { width, height }
 *   The picture's shape before scaling. Throws RangeError naming the aspect and the allowed names.
 *
 * fitScale({ width, height, aspect, aspects, scaling = 'integer', availWidth, availHeight })
 *   → { scale, cssWidth, cssHeight }
 *   "integer": the largest whole multiple of the shown size that fits, never below 1, so every pixel is the
 *   same size. "fit": the largest size that fits, any scale, aspect kept; may make pixels uneven by one
 *   screen pixel. CSS sizes are whole pixels.
 *
 * createDisplay({ canvas, width, height, aspect, aspects, scaling = 'integer' }) → { draw(rgba), resize(availWidth, availHeight) }
 *   The canvas is handed in (only boot.mjs touches the document). Its backing store stays at the native
 *   width × height; resize() sets its CSS size and returns the fitScale result. base.css draws it with
 *   nearest-neighbour (image-rendering: pixelated), so it stays sharp at any scale. aspect and scaling come
 *   from the config (`display.aspect`, `display.scaling`); an unknown value throws, naming it. There is no
 *   default aspect here: boot supplies the kit's.
 */

export { SCALINGS, shownSize, fitScale, createDisplay };

const SCALINGS = Object.freeze(['integer', 'fit']);

function shownSize({ width, height, aspect, aspects }) {
  if (aspects === null || typeof aspects !== 'object' || !Object.hasOwn(aspects, aspect)) {
    throw new RangeError(`display.aspect must be one of ${Object.keys(aspects ?? {}).join(', ')}, got ${JSON.stringify(aspect)}`);
  }
  const ratio = aspects[aspect];
  return ratio === null ? { width, height } : { width: Math.round(height * ratio), height };
}

function fitScale({ width, height, aspect, aspects, scaling = 'integer', availWidth, availHeight }) {
  if (!SCALINGS.includes(scaling)) throw new RangeError(`display.scaling must be one of ${SCALINGS.join(', ')}, got ${JSON.stringify(scaling)}`);
  const shown = shownSize({ width, height, aspect, aspects });
  const room = Math.min(Math.max(0, availWidth) / shown.width, Math.max(0, availHeight) / shown.height);
  if (scaling === 'integer') {
    const scale = Math.max(1, Math.floor(room));
    return { scale, cssWidth: shown.width * scale, cssHeight: shown.height * scale };
  }
  if (!(room > 0)) return { scale: 1, cssWidth: shown.width, cssHeight: shown.height };
  // whole CSS pixels: the tighter side fills the room exactly, the other follows the aspect, never past it
  const ratio = shown.width / shown.height;
  if (availWidth / availHeight <= ratio) {
    const cssWidth = Math.max(1, Math.floor(availWidth));
    return { scale: room, cssWidth, cssHeight: Math.max(1, Math.min(Math.floor(availHeight), Math.round(cssWidth / ratio))) };
  }
  const cssHeight = Math.max(1, Math.floor(availHeight));
  return { scale: room, cssWidth: Math.max(1, Math.min(Math.floor(availWidth), Math.round(cssHeight * ratio))), cssHeight };
}

function createDisplay({ canvas, width, height, aspect, aspects, scaling = 'integer' }) {
  shownSize({ width, height, aspect, aspects });   // fail now on a bad option, not on the first resize
  fitScale({ width, height, aspect, aspects, scaling, availWidth: width, availHeight: height });
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  const image = ctx.createImageData(width, height);
  return {
    draw(rgba) {
      image.data.set(rgba);
      ctx.putImageData(image, 0, 0);
    },
    resize(availWidth, availHeight) {
      const fit = fitScale({ width, height, aspect, aspects, scaling, availWidth, availHeight });
      canvas.style.width = `${fit.cssWidth}px`;
      canvas.style.height = `${fit.cssHeight}px`;
      return fit;
    },
  };
}
