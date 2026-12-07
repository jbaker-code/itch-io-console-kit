/**
 * audio.mjs — the emulator's samples to the speakers: a resampler, a stereo ring buffer, and the output node.
 *
 * createResampler({ from, to }) → { process(left, right) → { left, right } }
 *   Linear interpolation from one sample rate to another, keeping its position and last sample between
 *   calls, so chunks of any length join without a click. n input samples give about n × to / from out.
 *
 * createRing(capacity) → { push(left, right), pull(outLeft, outRight), clear(), size, capacity, dropped, underruns }
 *   A fixed stereo ring. push() past capacity drops the OLDEST samples (latency stays capped, the newest
 *   sound wins); pull() fills the outputs, and what the ring cannot supply is silence (an underrun, counted).
 *
 * createHighPass({ rate, cutoffHz = 90 }) → { process(left, right) }   (in place)
 *   A one-pole DC blocker (a console's own first high-pass is about 90 Hz). Some emulators' output starts with an offset of
 *   about -0.76 that decays over 30 frames and its square waves are not centred on zero; with a gain on top
 *   that offset would clip. The first sample it sees is taken as the starting level, so the decaying offset
 *   comes out as near-silence instead of a click.
 *
 * createAudio({ createContext, bufferSize = 1024, maxLatencyMs = 120, volume = 1, highPassHz = 90 }) → {
 *     start(), feed({ left, right, sampleRate }), setPaused(bool), setVolume(gain), stats(reset?), state }
 *   createContext()  makes the AudioContext; boot.mjs passes `() => new AudioContext()` (C5). Browsers only
 *                    let sound start after a user gesture, so boot.mjs calls start() from the first key press
 *                    or click. start() creates the context, resumes it, and connects a ScriptProcessorNode
 *                    (an AudioWorklet would need a module URL, which a file:// single file cannot load).
 *   feed(samples)    takes the adapter's audioSamples() after each batch of frames: resampled to the
 *                    context's rate and pushed into the ring. Before start() (or when audio failed) the
 *                    samples are dropped, so nothing piles up.
 *   setPaused(true)  the output plays silence and the ring is emptied, so resuming does not replay stale sound.
 *   highPassHz       the DC blocker's cutoff; 0 turns it off (the unit tests feed constant levels).
 *   setVolume(gain)  multiplies what is fed from then on (after the high-pass), clamped to -1…1; 0 is silent.
 *                    boot.mjs passes the config's `shell.volume` times the player's own level (the volume key).
 *   stats(reset)     { state, contextRate, sourceRate, buffered, capacity, fed, played, underruns, dropped,
 *                    peak, callbacks }; peak is the largest |sample| sent to the speakers since the last
 *                    reset. stats(true) zeroes the counters after reading them. For the test hooks.
 *   state            'idle' (not started), 'running', 'unsupported' (createContext threw), 'failed'.
 * Never throws out of start() or feed(): a page with no audio still plays.
 */

export { createResampler, createRing, createHighPass, createAudio };

function createResampler({ from, to }) {
  if (!(from > 0 && to > 0)) throw new RangeError(`sample rates must be positive, got ${from} → ${to}`);
  const step = from / to;
  let t = 1;            // position in [prev, ...chunk], 1 = the chunk's first sample
  let prevL = 0;
  let prevR = 0;
  return {
    step,
    process(left, right) {
      const n = left.length;
      const outCount = Math.max(0, Math.floor((n - t) / step) + 1);
      const outL = new Float32Array(outCount);
      const outR = new Float32Array(outCount);
      let k = 0;
      const at = (arr, prev, i) => (i === 0 ? prev : arr[i - 1]);
      while (k < outCount) {
        const i = Math.floor(t);
        if (i > n) break;
        const f = t - i;
        if (f > 0 && i + 1 > n) break;
        const l0 = at(left, prevL, i);
        const r0 = at(right, prevR, i);
        outL[k] = f > 0 ? l0 + (left[i] - l0) * f : l0;
        outR[k] = f > 0 ? r0 + (right[i] - r0) * f : r0;
        k++;
        t += step;
      }
      if (n > 0) { prevL = left[n - 1]; prevR = right[n - 1]; }
      t -= n;
      return k === outCount ? { left: outL, right: outR } : { left: outL.subarray(0, k), right: outR.subarray(0, k) };
    },
  };
}

function createRing(capacity) {
  if (!(Number.isInteger(capacity) && capacity > 0)) throw new RangeError(`ring capacity must be a positive integer, got ${capacity}`);
  const L = new Float32Array(capacity);
  const R = new Float32Array(capacity);
  let head = 0;     // oldest
  let size = 0;
  let dropped = 0;
  let underruns = 0;
  return {
    get size() { return size; },
    get capacity() { return capacity; },
    get dropped() { return dropped; },
    get underruns() { return underruns; },
    resetCounters() { dropped = 0; underruns = 0; },
    clear() { head = 0; size = 0; },
    push(left, right) {
      for (let i = 0; i < left.length; i++) {
        const at = (head + size) % capacity;
        L[at] = left[i];
        R[at] = right[i];
        if (size < capacity) size++;
        else { head = (head + 1) % capacity; dropped++; }
      }
    },
    pull(outL, outR) {
      const n = outL.length;
      const take = Math.min(n, size);
      for (let i = 0; i < take; i++) {
        outL[i] = L[head];
        outR[i] = R[head];
        head = (head + 1) % capacity;
      }
      size -= take;
      if (take < n) {
        outL.fill(0, take);
        outR.fill(0, take);
        underruns++;
      }
      return take;
    },
  };
}

function createHighPass({ rate, cutoffHz = 90 }) {
  if (!(rate > 0)) throw new RangeError(`sample rate must be positive, got ${rate}`);
  const r = Math.exp((-2 * Math.PI * cutoffHz) / rate);
  let primed = false;
  let xl = 0; let xr = 0; let yl = 0; let yr = 0;
  return {
    r,
    process(left, right) {
      if (left.length && !primed) { xl = left[0]; xr = right[0]; primed = true; }
      for (let i = 0; i < left.length; i++) {
        const l = left[i];
        const rr = right[i];
        yl = l - xl + r * yl;
        yr = rr - xr + r * yr;
        xl = l; xr = rr;
        left[i] = yl;
        right[i] = yr;
      }
    },
  };
}

function createAudio({ createContext, bufferSize = 1024, maxLatencyMs = 120, volume = 1, highPassHz = 90 }) {
  let state = 'idle';
  let ctx = null;
  let ring = null;
  let resampler = null;
  let sourceRate = 0;
  let paused = false;
  let gain = Number.isFinite(volume) && volume >= 0 ? volume : 1;
  let highPass = null;
  const counts = { fed: 0, played: 0, peak: 0, callbacks: 0 };

  function onProcess(event) {
    const out = event.outputBuffer;
    const l = out.getChannelData(0);
    const r = out.numberOfChannels > 1 ? out.getChannelData(1) : new Float32Array(l.length);
    counts.callbacks++;
    if (paused) { l.fill(0); r.fill(0); return; }
    const got = ring.pull(l, r);
    counts.played += got;
    for (let i = 0; i < got; i++) {
      const a = Math.abs(l[i]);
      const b = Math.abs(r[i]);
      if (a > counts.peak) counts.peak = a;
      if (b > counts.peak) counts.peak = b;
    }
  }

  function start() {
    if (state !== 'idle') return state;
    try {
      ctx = createContext();
    } catch {
      state = 'unsupported';
      return state;
    }
    try {
      const capacity = Math.max(bufferSize * 3, Math.round((ctx.sampleRate * maxLatencyMs) / 1000));
      ring = createRing(capacity);
      const node = ctx.createScriptProcessor(bufferSize, 0, 2);
      node.onaudioprocess = onProcess;
      node.connect(ctx.destination);
      if (typeof ctx.resume === 'function') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      state = 'running';
    } catch {
      state = 'failed';
    }
    return state;
  }

  function feed(samples) {
    if (state !== 'running' || paused || !samples || !samples.left || samples.left.length === 0) return;
    if (!resampler || samples.sampleRate !== sourceRate) {
      sourceRate = samples.sampleRate;
      resampler = createResampler({ from: sourceRate, to: ctx.sampleRate });
    }
    const out = resampler.process(samples.left, samples.right);
    if (highPassHz > 0) {
      if (!highPass) highPass = createHighPass({ rate: ctx.sampleRate, cutoffHz: highPassHz });
      highPass.process(out.left, out.right);
    }
    for (let i = 0; i < out.left.length; i++) {
      out.left[i] = Math.max(-1, Math.min(1, out.left[i] * gain));
      out.right[i] = Math.max(-1, Math.min(1, out.right[i] * gain));
    }
    counts.fed += out.left.length;
    ring.push(out.left, out.right);
  }

  function setPaused(on) {
    paused = Boolean(on);
    if (paused && ring) ring.clear();
  }

  function setVolume(v) {
    gain = Number.isFinite(v) && v >= 0 ? v : gain;
    return gain;
  }

  function stats(reset = false) {
    const s = {
      state,
      paused,
      volume: gain,
      contextRate: ctx ? ctx.sampleRate : 0,
      sourceRate,
      buffered: ring ? ring.size : 0,
      capacity: ring ? ring.capacity : 0,
      fed: counts.fed,
      played: counts.played,
      underruns: ring ? ring.underruns : 0,
      dropped: ring ? ring.dropped : 0,
      peak: counts.peak,
      callbacks: counts.callbacks,
    };
    if (reset) {
      counts.fed = 0; counts.played = 0; counts.peak = 0; counts.callbacks = 0;
      if (ring) ring.resetCounters();
    }
    return s;
  }

  return { start, feed, setPaused, setVolume, stats, get state() { return state; } };
}
