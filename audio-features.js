"use strict";

(function (root) {
  const maxSeconds = 8;
  const maxBytes = 128 * 1024 * 1024;
  const rate = 16000;
  const hop = .02;
  const bands = [90, 180, 360, 720, 1440, 2880, 5760, 8000];
  const fftSize = 2048;
  const hann = Float64Array.from({ length: fftSize }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (fftSize - 1)));
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const mean = values => values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : 0;
  function percentile(values, position) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const i = position * (sorted.length - 1);
    const k = Math.floor(i);
    return sorted[k] + (sorted[Math.ceil(i)] - sorted[k]) * (i - k);
  }
  const median = values => percentile(values, .5);
  const span = values => values.length ? percentile(values, .9) - percentile(values, .1) : 0;
  const db = value => 20 * Math.log10(Math.max(1e-9, value));

  function inspectWave(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 44) throw new Error("This file is too short to contain WAV audio.");
    if (buffer.byteLength > maxBytes) throw new Error("Choose a WAV under 128 MiB or export a shorter excerpt.");
    const v = new DataView(buffer);
    const tag = i => String.fromCharCode(v.getUint8(i), v.getUint8(i + 1), v.getUint8(i + 2), v.getUint8(i + 3));
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("Use a little-endian RIFF WAV file. Export RF64, RIFX or other containers as standard PCM WAV.");
    const end = 8 + v.getUint32(4, true);
    if (end > v.byteLength || end < 44) throw new Error("The WAV container is truncated or has an invalid size.");
    let fmt;
    let data;
    for (let offset = 12; offset + 8 <= end;) {
      const id = tag(offset);
      const size = v.getUint32(offset + 4, true);
      const start = offset + 8;
      if (start + size > end) throw new Error("The WAV " + id + " chunk is truncated.");
      if (id === "fmt " && !fmt) fmt = { start, size };
      if (id === "data" && !data) data = { start, size };
      offset = start + size + (size & 1);
    }
    if (!fmt || fmt.size < 16 || !data?.size) throw new Error("The WAV needs a format chunk and a nonempty data chunk.");
    const f = fmt.start;
    let encoding = v.getUint16(f, true);
    const channels = v.getUint16(f + 2, true);
    const sampleRate = v.getUint32(f + 4, true);
    const block = v.getUint16(f + 12, true);
    const bits = v.getUint16(f + 14, true);
    let validBits = bits;
    if (encoding === 0xfffe) {
      if (fmt.size < 40 || v.getUint16(f + 16, true) < 22) throw new Error("Incomplete extensible WAV format.");
      encoding = v.getUint32(f + 24, true);
      validBits = v.getUint16(f + 18, true) || bits;
      const guidTail = [0, 0, 16, 0, 128, 0, 0, 170, 0, 56, 155, 113];
      if (guidTail.some((value, i) => v.getUint8(f + 28 + i) !== value)) throw new Error("Unsupported WAV subtype. Export as PCM or IEEE float.");
    }
    if (!(encoding === 1 && [8, 16, 24, 32].includes(bits) || encoding === 3 && [32, 64].includes(bits))) {
      throw new Error("Unsupported WAV encoding. Use integer PCM or IEEE float WAV.");
    }
    if (!channels || channels > 32 || sampleRate < 4000 || sampleRate > 384000 ||
        validBits < 1 || validBits > bits || block !== channels * bits / 8 || data.size % block) {
      throw new Error("Invalid or unsupported WAV channel, alignment, sample rate or precision.");
    }
    const frames = data.size / block;
    return { buffer, encoding, channels, sampleRate, bits, validBits, block, frames, offset: data.start, duration: frames / sampleRate };
  }

  function region(w, start = 0, seconds = maxSeconds, requested = "auto") {
    if (!Number.isFinite(start) || start < 0 || start >= w.duration ||
        !Number.isFinite(seconds) || seconds <= 0 || seconds > maxSeconds) {
      throw new Error("Choose a start inside the file and a length of at most " + maxSeconds + " seconds.");
    }
    if (requested !== "auto" && (!Number.isInteger(requested) || requested < 1 || requested > w.channels)) throw new Error("Choose an available channel.");
    const view = new DataView(w.buffer);
    const first = Math.floor(start * w.sampleRate);
    const count = Math.min(w.frames - first, Math.round(seconds * w.sampleRate));
    const byte = w.bits / 8;
    const at = (i, channel) => {
      const p = w.offset + (first + i) * w.block + channel * byte;
      if (w.encoding === 3) return w.bits === 32 ? view.getFloat32(p, true) : view.getFloat64(p, true);
      if (w.bits === 8) return (view.getUint8(p) - 128) / 128;
      if (w.bits === 16) return view.getInt16(p, true) / 32768;
      if (w.bits === 24) return ((view.getUint8(p) | view.getUint8(p + 1) << 8 | view.getInt8(p + 2) << 16)) / 8388608;
      return view.getInt32(p, true) / 2147483648;
    };
    const energy = new Float64Array(w.channels);
    let cross = 0;
    const stride = Math.max(1, Math.floor(count / 12000));
    for (let i = 0; i < count; i += stride) {
      for (let c = 0; c < w.channels; c++) {
        const value = at(i, c);
        if (Number.isFinite(value)) energy[c] += value * value;
      }
      if (w.channels === 2) {
        const product = at(i, 0) * at(i, 1);
        if (Number.isFinite(product)) cross += product;
      }
    }
    const channel = requested === "auto" ? energy.indexOf(Math.max(...energy)) : requested - 1;
    const samples = new Float32Array(count);
    let bad = 0;
    for (let i = 0; i < count; i++) {
      const value = at(i, channel);
      if (!Number.isFinite(value) || Math.abs(value) > 64) bad++;
      else samples[i] = value;
    }
    if (bad) throw new Error("This selection contains invalid or excessively large float samples. Export the clip again.");
    const stereo = w.channels === 2 && energy[0] && energy[1] ? {
      correlation: clamp(cross / Math.sqrt(energy[0] * energy[1]), -1, 1),
      balanceDb: 10 * Math.log10(energy[0] / energy[1])
    } : null;
    return { samples, channel: channel + 1, stereo, start: first / w.sampleRate, duration: count / w.sampleRate };
  }

  function resample(samples, originalRate) {
    if (originalRate === rate) return samples;
    const ratio = originalRate / rate;
    const cutoff = .91 / Math.max(1, ratio);
    const radius = Math.ceil(14 * Math.max(1, ratio));
    const table = Array.from({ length: 32 }, (_, phase) => {
      let sum = 0;
      const kernel = Float32Array.from({ length: 2 * radius + 1 }, (_, j) => {
        const x = j - radius - phase / 32;
        const y = Math.PI * x * cutoff;
        const weight = cutoff * (y === 0 ? 1 : Math.sin(y) / y) * (.5 + .5 * Math.cos(Math.PI * x / (radius + 1)));
        sum += weight;
        return weight;
      });
      return kernel.map(v => v / sum);
    });
    const out = new Float32Array(Math.floor(samples.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const x = i * ratio;
      const center = Math.floor(x);
      const weights = table[Math.min(31, Math.floor((x - center) * 32))];
      let v = 0;
      for (let j = Math.max(0, radius - center); j < Math.min(weights.length, samples.length + radius - center); j++) {
        v += weights[j] * samples[center + j - radius];
      }
      out[i] = v;
    }
    return out;
  }

  function fftPower(x, center, offset) {
    const re = new Float64Array(fftSize);
    const im = new Float64Array(fftSize);
    for (let i = 0, j = 0; i < fftSize; i++) {
      const sample = center + i - fftSize / 2;
      re[j] = (sample >= 0 && sample < x.length ? x[sample] - offset : 0) * hann[i];
      let bit = fftSize >> 1;
      while (j & bit) { j ^= bit; bit >>= 1; }
      j ^= bit;
    }
    for (let size = 2; size <= fftSize; size *= 2) {
      const half = size / 2;
      const angle = -2 * Math.PI / size;
      for (let j = 0; j < half; j++) {
        const a = Math.cos(angle * j);
        const b = Math.sin(angle * j);
        for (let i = j; i < fftSize; i += size) {
          const k = i + half;
          const pr = a * re[k] - b * im[k];
          const pi = a * im[k] + b * re[k];
          re[k] = re[i] - pr;
          im[k] = im[i] - pi;
          re[i] += pr;
          im[i] += pi;
        }
      }
    }
    return Float64Array.from({ length: fftSize / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2);
  }

  function pitchAt(x, center) {
    const fs = rate / 2;
    const low = Math.floor(fs / 1750);
    const high = Math.ceil(fs / 42);
    const window = 256;
    const start = center / 2 | 0;
    const positions = start - Math.floor((window + high) / 2);
    if (positions < 0 || positions + window + high >= x.length) return null;
    const curve = new Float64Array(high + 1);
    let integral = 0;
    for (let lag = 1; lag <= high; lag++) {
      let distance = 0;
      for (let i = positions; i < positions + window; i++) distance += (x[i] - x[i + lag]) ** 2;
      integral += distance;
      curve[lag] = integral > 1e-14 ? distance * lag / integral : 1;
    }
    let best = low;
    for (let i = low; i < high; i++) {
      if (curve[i] < curve[best]) best = i;
      if (curve[i] < .18) {
        while (i < high && curve[i + 1] < curve[i]) i++;
        best = i;
        break;
      }
    }
    if (curve[best] > .25 || best <= 1 || best >= high) return null;
    const [l, m, r] = curve.subarray(best - 1, best + 2);
    const frac = (l + r - 2 * m) > 1e-10 ? clamp(.5 * (l - r) / (l + r - 2 * m), -.75, .75) : 0;
    const hz = fs / (best + frac);
    return hz >= 42 && hz <= 1750 ? { hz, certainty: clamp(1 - m, 0, 1) } : null;
  }

  function spectralFeatures(power, f0, inputRate) {
    const binHz = rate / fftSize;
    const lastBin = Math.min(power.length - 1, Math.floor(Math.min(.46 * inputRate, 7500) / binHz));
    const bins = new Float64Array(bands.length);
    let total = 0, weighted = 0, logPower = 0, maxPower = 0, band = 0;
    for (let i = 4; i <= lastBin; i++) {
      const hz = i * binHz;
      while (hz > bands[band]) band++;
      const value = power[i];
      bins[band] += value;
      total += value;
      weighted += value * hz;
      logPower += Math.log(Math.max(1e-15, value));
      maxPower = Math.max(maxPower, value);
    }
    const peaks = [];
    const harmonics = new Float64Array(12);
    const count = Math.min(harmonics.length, f0 ? Math.floor(lastBin * binHz / f0) : 0);
    for (let i = 4; i < lastBin; i++) {
      if (power[i] < maxPower * .0025 || power[i] <= power[i - 1] || power[i] < power[i + 1]) continue;
      const [a, b, c] = [power[i - 1], power[i], power[i + 1]].map(v => Math.log(Math.max(1e-20, v)));
      const delta = a + c - 2 * b < -1e-8 ? clamp(.5 * (a - c) / (a + c - 2 * b), -.5, .5) : 0;
      peaks.push({ hz: (i + delta) * binHz, power: a === b && b === c ? 0 : power[i] });
    }
    for (let j = 0; j < count; j++) {
      const hz = f0 * (j + 1);
      const center = Math.round(hz / binHz);
      if (center + 1 >= power.length) break;
      harmonics[j] = power[center - 1] + power[center] + power[center + 1];
    }
    const peakEnergy = peaks.reduce((sum, p) => sum + p.power, 0);
    const off = f0 ? peaks.filter(p => Math.abs(p.hz - Math.max(1, Math.round(p.hz / f0)) * f0) > Math.max(5.5, .012 * p.hz)) : peaks;
    const offEnergy = off.reduce((sum, p) => sum + p.power, 0);
    const hTotal = harmonics.reduce((sum, n) => sum + n, 0);
    const h = [...harmonics].slice(0, count).map(n => n / (hTotal || 1));
    const harmonicCenter = h.reduce((sum, n, i) => sum + n * (i + 1), 0);
    // Two well-supported combs can share a weak or missing subharmonic.
    const strong = peaks.filter(p => p.power > peakEnergy * .017).slice(0, 32);
    const combs = strong.flatMap(p => {
      if (p.hz < 58 || p.hz > 1500 || p.power < peakEnergy * .07) return [];
      const members = strong.filter(q => q.hz >= p.hz && q.hz < p.hz * 8.2 &&
        Math.abs(q.hz - Math.round(q.hz / p.hz) * p.hz) < Math.max(3.3, .009 * q.hz));
      return members.length >= 3 && members.reduce((sum, q) => sum + q.power, 0) > peakEnergy * .19 ? [{ hz: p.hz, members }] : [];
    });
    const rivals = combs.flatMap((p, i) => combs.slice(i + 1).filter(q =>
      Math.abs(q.hz / p.hz - Math.round(q.hz / p.hz)) > .05 &&
      p.members.filter(item => !q.members.includes(item)).length >= 3 &&
      q.members.filter(item => !p.members.includes(item)).length >= 3
    ).map(q => [p.hz, q.hz]));
    const rival = rivals[0] ?? null;
    const tonalEnergy = peaks.reduce((sum, p) => sum + p.power, 0) / (total || 1);
    return { centroid: weighted / (total || 1), bins: [...bins].map(n => n / (total || 1)),
      harmonics: h, harmonicCenter, even: h.reduce((sum, n, i) => sum + (i % 2 === 1 ? n : 0), 0),
      offGrid: peakEnergy ? offEnergy / peakEnergy : 0, peakDensity: peaks.length,
      peakFrequency: peaks.sort((a, b) => b.power - a.power)[0]?.hz ?? null, rival,
      flatness: lastBin > 4 && total > 0 ? clamp(Math.exp(logPower / (lastBin - 3)) / (total / (lastBin - 3)), 0, 1) : 0,
      tonalEnergy };
  }

  function modulation(values, stepFloor) {
    let run = [], longest = [];
    for (const value of values) {
      if (value === null) run = [];
      else {
        run.push(value);
        if (run.length > longest.length) longest = run;
      }
    }
    const result = { spread: span(longest), rate: null, periodicity: 0, cycles: 0, steps: 0, stepRate: null };
    if (longest.length < 11 || result.spread < stepFloor * .2) return result;
    const n = longest.length;
    let jumps = [];
    for (let i = 3; i < n - 3; i++) {
      const jump = longest[i] - longest[i - 1];
      const before = Math.abs(longest[i - 1] - longest[i - 3]);
      const after = Math.abs(longest[i + 2] - longest[i]);
      if (Math.abs(jump) >= stepFloor && Math.abs(jump) > 2.8 * Math.max(before, after, stepFloor * .15) &&
          (jumps.length === 0 || i - jumps.at(-1) > 3)) jumps.push(i);
    }
    result.steps = jumps.length;
    if (jumps.length >= 3) result.stepRate = 1 / (hop * median(jumps.slice(1).map((v, i) => v - jumps[i])));
    if (n * hop < .46) return result;
    const mid = (n - 1) / 2;
    const center = mean(longest);
    const slope = longest.reduce((sum, y, i) => sum + (i - mid) * (y - center), 0) / (n * (n ** 2 - 1) / 12);
    const detrended = longest.map((v, i) => v - center - slope * (i - mid));
    const variance = detrended.reduce((sum, v) => sum + v * v, 0);
    if (variance < n * (stepFloor * .08) ** 2) return result;
    const start = Math.max(.45, 1.9 / (n * hop));
    // A fitted sine/cosine pair detects periodic motion after removing linear drift.
    for (let hz = start; hz <= 13; hz += Math.max(.065, .22 / (n * hop))) {
      let sin = 0, cos = 0;
      const shift = 2 * Math.PI * hz * hop;
      for (let i = 0; i < n; i++) {
        sin += detrended[i] * Math.sin(shift * i);
        cos += detrended[i] * Math.cos(shift * i);
      }
      const strength = clamp(2 * (cos * cos + sin * sin) / (variance * n), 0, 1);
      if (strength > result.periodicity) {
        result.periodicity = strength;
        result.rate = hz;
        result.cycles = hz * hop * n;
      }
    }
    if (result.periodicity < .46) result.rate = null;
    return result;
  }

  function correlate(a, b) {
    if (a.length < 4) return null;
    const ua = mean(a), ub = mean(b);
    let cross = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) {
      cross += (a[i] - ua) * (b[i] - ub);
      aa += (a[i] - ua) ** 2;
      bb += (b[i] - ub) ** 2;
    }
    return aa * bb > 1e-10 ? cross / Math.sqrt(aa * bb) : null;
  }

  function analyze(samples, sampleRate) {
    if (samples.length < sampleRate * .12 || samples.length > sampleRate * (maxSeconds + .01)) {
      throw new Error("Analyze a region between 0.12 and " + maxSeconds + " seconds.");
    }
    const x = resample(samples, sampleRate);
    const p = Float32Array.from({ length: Math.floor(x.length / 2) }, (_, i) => (x[i * 2] + x[i * 2 + 1]) / 2);
    const offset = mean(x);
    let peak = 0, energy = 0, peakPlateau = 0, nearFull = 0;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]);
      peak = Math.max(peak, abs);
      nearFull += Number(abs >= .997);
      peakPlateau += Number(i > 0 && abs >= .98 && Math.abs(samples[i] - samples[i - 1]) < 1e-5);
      energy += (samples[i] - offset) ** 2;
    }
    const frames = [];
    const step = Math.round(rate * hop);
    for (let center = 0; center < x.length; center += step) {
      let power = 0, count = 0;
      for (let i = Math.max(0, center - step / 2); i < Math.min(x.length, center + step / 2); i++) {
        power += (x[i] - offset) ** 2;
        count++;
      }
      frames.push({ time: center / rate, rms: Math.sqrt(power / count) });
    }
    const maxRms = Math.max(...frames.map(f => f.rms));
    if (maxRms < 1e-5) throw new Error("No usable signal in this region. Select a louder section or another channel.");
    const threshold = Math.max(1e-6, maxRms * .055);
    const bounds = frames.map(f => f.rms > threshold);
    const islands = [];
    for (let i = 0; i < frames.length;) {
      if (!bounds[i]) { i++; continue; }
      const first = i++;
      while (i < frames.length && (bounds[i] || (bounds[i + 1] && bounds[i + 2]))) i++;
      if (i - first >= 3) islands.push([first, i - 1]);
    }
    const active = [];
    const fluxes = [];
    let previous;
    for (const [index, frame] of frames.entries()) {
      if (!bounds[index]) { previous = undefined; continue; }
      const center = index * step;
      const f0 = frame.rms >= maxRms * .10 ? pitchAt(p, center) : null;
      const source = fftPower(x, center, offset);
      const spectral = spectralFeatures(source, f0?.hz, sampleRate);
      const bins = spectral.bins.map(v => Math.log1p(v * 100));
      const flux = previous ? bins.reduce((sum, value, i) => sum + Math.max(0, value - previous[i]), 0) / bands.length : 0;
      previous = bins;
      fluxes.push(flux);
      Object.assign(frame, spectral, { pitch: f0?.hz ?? null, certainty: f0?.certainty ?? 0, flux });
      active.push(frame);
    }
    if (active.length < 3 || !islands.length) throw new Error("The signal is too brief to infer a patch. Try a longer note or a few repeated hits.");
    const stable = active.filter(f => f.rms >= maxRms * .16);
    const voiced = stable.filter(f => f.pitch !== null);
    const pitch = median(voiced.map(f => f.pitch));
    const refCents = hz => pitch && hz ? 1200 * Math.log2(hz / pitch) : null;
    const colorBasis = voiced.length > stable.length * .65 ? "relative" : "absolute";
    const colorAt = f => colorBasis === "relative" ? (f.harmonicCenter ? Math.log2(f.harmonicCenter) : null) :
      f.centroid > 0 ? Math.log2(f.centroid / 440) : null;
    const trajectory = frames.map(f => ({ time: f.time, level: f.rms / maxRms,
      pitch: f.pitch ?? null, cents: refCents(f.pitch), color: colorAt(f), even: f.harmonics?.length >= 4 ? f.even : null, flux: f.flux ?? 0 }));
    const filled = k => trajectory.map(f => f.level >= .19 ? f[k] : null);
    const motion = {
      pitch: modulation(filled("cents"), 32), color: modulation(filled("color"), .13),
      amplitude: modulation(trajectory.map(f => f.level >= .17 ? db(f.level) : null), 3.0),
      duty: modulation(filled("even"), .075)
    };
    const notes = islands.map(([first, last]) => {
      const part = frames.slice(first, last + 1);
      const loudest = Math.max(...part.map(f => f.rms));
      const firstAt = level => part.findIndex(f => f.rms >= loudest * level);
      const lastAt = level => part.findLastIndex(f => f.rms >= loudest * level);
      const begin = part[0].time;
      const end = part.at(-1).time;
      const a = firstAt(.85);
      const r = lastAt(.55);
      const middle = part.slice(Math.floor(part.length * .36), Math.max(1, Math.ceil(part.length * .75)));
      return { start: begin, end, attack: a * hop, release: Math.max(0, end - part[r].time),
        duration: end - begin + hop, sustained: (median(middle.map(f => f.rms)) ?? loudest) / loudest,
        pitch: median(middle.filter(f => f.pitch).map(f => f.pitch)) ?? median(part.filter(f => f.pitch).map(f => f.pitch)),
        truncatedStart: first <= 1, truncatedEnd: last >= frames.length - 2 };
    });
    const attack = median(notes.filter(e => !e.truncatedStart).map(e => e.attack));
    const release = median(notes.filter(e => !e.truncatedEnd).map(e => e.release));
    const harmonicProfile = Array.from({ length: 12 }, (_, i) => median(voiced.filter(f => f.harmonics.length > i).map(f => f.harmonics[i])));
    const paired = stable.filter(f => f.harmonics.length >= 3);
    const colorFrames = stable.filter(f => colorAt(f) !== null);
    const color = colorFrames.map(colorAt);
    const amplitudeColor = correlate(colorFrames.map(f => db(f.rms)), color);
    const possiblePairs = stable.map(f => f.rival).filter(Boolean);
    const coincident = possiblePairs.length >= stable.length * .22 ?
      [median(possiblePairs.map(v => v[0])), median(possiblePairs.map(v => v[1]))] : null;
    const attackPitch = notes.filter(n => !n.truncatedStart && n.duration >= .28).map(n => {
      const part = trajectory.filter(f => f.time >= n.start && f.time <= n.end && f.cents !== null && f.level >= .18);
      if (part.length < 9) return null;
      const cut = Math.max(2, Math.floor(part.length * .19));
      return median(part.slice(0, cut).map(f => f.cents)) -
        median(part.slice(Math.floor(part.length * .38), Math.ceil(part.length * .75)).map(f => f.cents));
    }).filter(v => v !== null);
    let positive = 0, negative = 0;
    for (const sample of x) { positive = Math.max(positive, sample - offset); negative = Math.max(negative, offset - sample); }
    return {
      duration: samples.length / sampleRate, bandwidth: Math.min(.46 * sampleRate, 7500), pitch,
      periodShare: voiced.length / Math.max(1, stable.length), pitchCertainty: median(voiced.map(f => f.certainty)),
      pitchSpan: span(voiced.map(f => refCents(f.pitch))), pitchAttack: median(attackPitch), notes,
      attack, release, sustain: median(notes.map(f => f.sustained)), eventDuration: median(notes.map(n => n.duration)), motion,
      centroid: median(stable.map(f => f.centroid)), colorSpan: span(color), colorBasis, amplitudeColor,
      harmonics: harmonicProfile, even: median(paired.map(f => f.even)),
      offGrid: median(voiced.map(f => f.offGrid)), competing: possiblePairs.length / stable.length, coincident,
      dominantPartial: median(stable.map(f => f.peakFrequency).filter(Boolean)),
      flatness: median(stable.map(f => f.flatness)), tonalEnergy: median(stable.map(f => f.tonalEnergy)),
      peakDensity: median(stable.map(f => f.peakDensity)),
      bands: bands.map((_, i) => median(stable.map(f => f.bins[i])) ?? 0), flux: percentile(fluxes, .90),
      peak, rms: Math.sqrt(energy / samples.length), crestDb: db(peak / Math.sqrt(energy / samples.length)),
      clipped: peakPlateau / samples.length > .001 && nearFull / samples.length > .002,
      overFullScale: peak > 1.005, asymmetry: (positive - negative) / (positive + negative || 1),
      trajectory
    };
  }

  function analyzeWave(wave, options = {}) {
    const clip = region(wave, options.start, options.seconds, options.channel);
    const { samples, ...selection } = clip;
    return { ...analyze(samples, wave.sampleRate), selection, sampleRate: wave.sampleRate, channels: wave.channels };
  }

  function noteName(hz) {
    if (!hz) return "";
    const midi = Math.round(69 + 12 * Math.log2(hz / 440));
    const names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
    return names[(midi % 12 + 12) % 12] + (Math.floor(midi / 12) - 1);
  }

  const api = { inspectWave, region, analyze, analyzeWave, noteName, maxSeconds, maxBytes, clamp };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Audio2600 = api;
})(globalThis);
