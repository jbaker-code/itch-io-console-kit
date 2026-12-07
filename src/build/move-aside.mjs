/**
 * move-aside.mjs — the one way the build moves an old output out of the way. It MOVES; it never deletes.
 *
 * moveAside(file, bucket, { root?, stamp?, io? }) → the path the file went to
 *   file     an existing file or folder (absolute, or relative to the cwd)
 *   bucket   a relative folder name under tmp/safe-to-delete/ (e.g. 'electron', 'rom-check/<slug>-<stamp>'); no '..'
 *   root     the project root (default: this repo). A file inside root goes to <root>/tmp/safe-to-delete/<bucket>/<name>-<stamp>;
 *            a file outside it goes to <file>.previous-<stamp> beside it
 *   stamp    the time part of the new name (default: now, safe for a file name); pass one stamp to keep a batch together
 *   io       test seam: { renameSync, copyFileSync, unlinkSync } replacing fs's
 *
 * A rename is the normal path. When the rename crosses a disk (EXDEV) a FILE is copied, the copy's size and sha256 are
 * checked against the source, and only then is that one source file unlinked. A failed copy leaves the source where it was
 * and removes nothing. A FOLDER that cannot be renamed is an error: there is no recursive copy and no recursive delete here.
 * It refuses the project root, any folder that holds the project root, and the system's temp and home folders.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export { moveAside, MoveAsideError, stampNow };

class MoveAsideError extends Error {}

const stampNow = () => new Date().toISOString().replace(/[:.]/g, '-');
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (child, parent) => { const r = path.relative(parent, child); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

function moveAside(file, bucket, { root, stamp = stampNow(), io = {} } = {}) {
  if (typeof root !== 'string' || root === '') throw new MoveAsideError('moveAside needs the kit root: pass { root }, it is never guessed');
  const { renameSync = fs.renameSync, copyFileSync = fs.copyFileSync, unlinkSync = fs.unlinkSync } = io;
  if (typeof file !== 'string' || file === '') throw new MoveAsideError('moveAside needs a file path');
  if (typeof bucket !== 'string' || bucket === '' || path.isAbsolute(bucket) || bucket.split(/[\\/]/).includes('..')) {
    throw new MoveAsideError(`bad bucket ${JSON.stringify(bucket)}: a relative folder name under tmp/safe-to-delete/`);
  }
  const from = path.resolve(file);
  const st = fs.lstatSync(from, { throwIfNoEntry: false });
  if (!st) throw new MoveAsideError(`${from} does not exist`);
  const realFrom = real(from);
  for (const never of [root, os.tmpdir(), os.homedir(), path.parse(from).root]) {   // source-audit: allow (folders it refuses to move)
    if (inside(real(never), realFrom)) throw new MoveAsideError(`refusing to move ${from}: it is, or holds, ${never}`);
  }
  const base = path.basename(from);
  const aside = inside(realFrom, real(root))
    ? path.join(path.resolve(root), 'tmp', 'safe-to-delete', bucket, `${base}-${stamp}`)
    : `${from}.previous-${stamp}`;
  if (fs.existsSync(aside)) throw new MoveAsideError(`${aside} already exists`);
  fs.mkdirSync(path.dirname(aside), { recursive: true });
  try {
    renameSync(from, aside);
  } catch (err) {
    if (err.code !== 'EXDEV') throw err;
    if (!st.isFile()) throw new MoveAsideError(`cannot move the folder ${from} across disks (no recursive copy here); move it by hand`);
    copyFileSync(from, aside);
    if (fs.statSync(aside).size !== st.size || sha256(aside) !== sha256(from)) {
      throw new MoveAsideError(`the copy of ${from} at ${aside} does not match; the original was left where it was`);
    }
    unlinkSync(from);   // the one source file just copied and verified
  }
  return aside;
}
