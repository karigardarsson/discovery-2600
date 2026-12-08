"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./audio-features");
const I = require("./inverse");
const A = require("./analysis");

const rate = 16000;
const TAU = 2 * Math.PI;

function render(seconds, fn, fs = rate) {
  return Float32Array.from({ length: Math.round(seconds * fs) }, (_, i) => fn(i / fs, i));
}
function signal(fn, seconds = 2.4, fs = rate) {
  return F.analyze(render(seconds, fn, fs), fs);
}

function wav(samples, { bits = 16, rate = 16000, channels = 1, encoding = 1, ext = false } = {}) {
  const fmt = ext ? 40 : 16;
  const sampleSize = bits / 8;
  const size = samples.length * sampleSize;
  const dataStart = 28 + fmt;
  const end = dataStart + size + (size & 1);
  const bytes = new ArrayBuffer(end);
  const v = new DataView(bytes);
  const str = (offset, text) => [...text].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, end - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, fmt, true);
  v.setUint16(20, ext ? 65534 : encoding, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * channels * sampleSize, true);
  v.setUint16(32, channels * sampleSize, true);
  v.setUint16(34, bits, true);
  if (ext) {
    v.setUint16(36, 22, true);
    v.setUint16(38, bits, true);
    v.setUint32(44, encoding, true);
    [0, 0, 16, 0, 128, 0, 0, 170, 0, 56, 155, 113].forEach((x, i) => v.setUint8(48 + i, x));
  }
  str(20 + fmt, "data");
  v.setUint32(24 + fmt, size, true);
  for (const [index, s] of samples.entries()) {
    const p = dataStart + index * sampleSize;
    if (encoding === 3) {
      if (bits === 32) v.setFloat32(p, s, true);
      else v.setFloat64(p, s, true);
    } else if (bits === 8) v.setUint8(p, Math.round(s * 128 + 128));
    else if (bits === 16) v.setInt16(p, Math.round(s * 32768), true);
    else if (bits === 24) {
      const n = Math.round(s * 8388608);
      for (let b = 0; b < 3; b++) v.setUint8(p + b, n >> (8 * b));
    } else v.setInt32(p, Math.round(s * 2147483648), true);
  }
  return bytes;
}

test("decodes PCM and floating point WAV with independent channel and region selection", () => {
  for (const format of [{ bits: 8 }, { bits: 16 }, { bits: 24 }, { bits: 32 },
    { bits: 24, ext: true }, { encoding: 3, bits: 32, ext: true }, { encoding: 3, bits: 64 }]) {
    const samples = Float32Array.from({ length: 48000 }, (_, i) => i % 2 === 1 ? .55 * Math.sin(i / 11) : -.25 * Math.sin((i + 1) / 11));
    const w = F.inspectWave(wav(samples, { ...format, channels: 2, rate: 24000 }));
    const chosen = F.region(w, .1, .5);
    assert.equal(chosen.channel, 2);
    assert.equal(chosen.samples.length, 12000);
    assert.ok(chosen.stereo.correlation < -.99);
    assert.equal(F.region(w, 0, .5, 1).channel, 1);
    assert.ok(Math.abs(chosen.samples[1] - samples[(2400 + 1) * 2 + 1]) < .007);
  }
});

test("rejects invalid containers, truncated sample data, bad selections and silence", () => {
  assert.throws(() => F.inspectWave(new ArrayBuffer(8)), /too short/);
  const file = wav(render(.4, () => 0));
  assert.throws(() => F.inspectWave(file.slice(0,-10)), /truncated/);
  const w = F.inspectWave(file);
  assert.throws(() => F.analyzeWave(w, { start: .5 }), /start/);
  assert.throws(() => F.analyzeWave(w), /No usable signal/);
});

test("pitched WAV yields an accurate note and a high-ranked simple waveform", () => {
  const f = F.analyzeWave(F.inspectWave(wav(render(1.8, t => .6 * Math.sin(TAU * 220 * t), 44100), { rate: 44100, bits: 24 })));
  assert.ok(Math.abs(f.pitch - 220) < 1);
  assert.equal(F.noteName(f.pitch), "A3");
  assert.ok(f.periodShare > .96);
  assert.ok(f.harmonics[0] > .98);
  assert.equal(f.attack, null);
  const ranked = I.search(f, 2);
  assert.ok(ranked.candidates.length >= 4);
  assert.equal(ranked.candidates[0].family, "sine/plain");
  assert.ok(ranked.candidates.some(x => x.patch.drive === "midi") && ranked.candidates.some(x => x.patch.drive === "none"));
  for (const p of ranked.candidates) {
    const validation = A.analyze(p.patch);
    assert.equal(validation.output, 2);
    assert.ok(!validation.issues.some(i => i.level === "error"));
    assert.ok(p.patch.cables.length <= 2);
  }
});

test("finds vibrato separately from level motion and ranks a physical FM-control route", () => {
  const f = signal(t => .55 * Math.sin(TAU * 220 * t + .88 * Math.sin(TAU * 5.1 * t)));
  assert.ok(Math.abs(f.motion.pitch.rate - 5.1) < .25);
  assert.ok(f.motion.pitch.spread > 40);
  assert.ok(f.motion.amplitude.spread < 1);
  const [best] = I.search(f).candidates;
  assert.equal(best.motion, "pitch");
  assert.ok(A.analyze(best.patch).links.some(e => e.audible && e.role === "pitch" && best.patch.settings[e.from.split(".")[0] + ".mode"] === "lf"));
});

test("measures sharp pitch plateaus independently of the amplitude envelope", () => {
  const jumps = [196, 220, 207, 247, 233, 196, 220, 207, 233, 247];
  const step = .36;
  let phase = 0;
  const f = signal(t => {
    const hz = jumps[Math.min(jumps.length - 1, Math.floor(t / step))];
    phase += TAU * hz / rate;
    return .55 * Math.sin(phase);
  }, step * jumps.length);
  assert.ok(f.motion.pitch.steps >= 4);
  assert.ok(f.motion.pitch.spread > 200);
  assert.ok(f.motion.amplitude.spread < 1);
  assert.ok(I.search(f).candidates.some(p => p.motion.includes("pitchStep")));
});

test("detects periodic harmonic movement and differentiates it from vibrato", () => {
  const f = signal(t => {
    const width = .32 + .16 * Math.sin(TAU * 2.25 * t);
    let output = 0;
    for (let n = 1; n <= 16; n++) output += Math.sin(Math.PI * n * width) / n * Math.cos(TAU * n * 170 * t);
    return .40 * output;
  }, 3.6);
  assert.ok(Math.abs(f.motion.duty.rate - 2.25) < .3);
  assert.ok(f.motion.duty.spread > .08);
  assert.ok(f.motion.pitch.spread < 22);
  assert.ok(I.search(f).candidates.some(p => p.motion.includes("duty") && p.patch.cables.some(c => c.to.endsWith(".pwm"))));
});

test("uses attack and decay information from repeated noise events", () => {
  let state = 89;
  const f = signal(t => {
    const p = t % .66 - .16;
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    const noise = state / 2147483648;
    return p >= 0 && p < .40 ? .5 * Math.min(1, p / .027) * Math.exp(-p * 14) * noise : 0;
  }, 2.62);
  assert.equal(f.notes.length, 4);
  assert.ok(f.periodShare < .15);
  assert.ok(f.attack >= .01 && f.attack < .14);
  assert.equal(I.search(f).candidates[0].family, "noise/plain");
});

test("warns about significant left/right differences and possible recording overload", () => {
  const stereo = render(2, (t, i) => i % 2 ? .7 * Math.sin(TAU * 200 * t) : .7 * Math.sin(TAU * 320 * t), rate * 2);
  const f = F.analyzeWave(F.inspectWave(wav(stereo, { channels: 2 })));
  assert.ok(I.feasibility(f).some(n => n.title.includes("stereo") && n.level === "limit"));
  const clipped = signal(t => Math.max(-1, Math.min(1, 2 * Math.sin(TAU * 207 * t))));
  assert.equal(clipped.clipped, true);
  assert.ok(I.feasibility(clipped).some(n => n.title.includes("overload")));
});

test("compares recordings rather than proxy scores and gives a reversible fader trial", () => {
  const ref = signal(t => .45 * Math.sin(TAU * 220 * t) + .17 * Math.sin(TAU * 440 * t) + .10 * Math.sin(TAU * 660 * t));
  const dark = signal(t => .45 * Math.sin(TAU * 220 * t));
  const outOfTune = signal(t => .45 * Math.sin(TAU * 247 * t));
  const patch = I.search(ref).candidates[0].patch;
  assert.equal(I.compareRecordings(ref, ref).loss, 0);
  assert.ok(I.compareRecordings(ref, dark).loss > 0);
  assert.equal(I.nextTrial(ref, dark, patch).id, "f.cutoff");
  assert.match(I.nextTrial(ref, outOfTune, patch).message, /tune first/);
  const budget = I.search(ref, 0);
  assert.ok(budget.candidates.every(x => x.patch.cables.length === 0));
});

test("two independent harmonic stacks expose the subharmonic ambiguity and a fixed-interval option", () => {
  const f = signal(t => {
    const stack = (hz, a, b, c) => a * Math.sin(TAU * hz * t) + b * Math.sin(TAU * hz * 2 * t) + c * Math.sin(TAU * hz * 3 * t);
    return stack(233, .4, .15, .12) + stack(319, .22, .16, .13);
  });
  assert.ok(f.competing > .75);
  assert.ok(Math.abs(f.coincident[0] - 233) < 1 && Math.abs(f.coincident[1] - 319) < 1);
  const results = I.search(f);
  assert.ok(results.notices.some(n => n.title.includes("Overlapping")));
  const pair = results.candidates.find(row => row.spec.mechanism === "interval");
  assert.ok(pair);
  assert.ok(pair.patch.instructions[0].includes("232."));
  assert.ok(!pair.patch.name.includes("around"));
});

test("positive pitch transient ranks the ADSR-to-FM normal on a played oscillator", () => {
  let phase = 0;
  const f = signal(t => {
    const event = t % 1.4 - .17;
    if (event < 0 || event >= .95) return 0;
    phase += TAU * 230 * (1 + .27 * Math.exp(-event * 10)) / rate;
    return .6 * Math.sin(phase) * Math.min(1, event / .024) * Math.exp(-event * 2.8);
  }, 4.2);
  assert.ok(f.pitchAttack > 100);
  const [first] = I.search(f).candidates;
  assert.match(first.motion, /pitchEnv/);
  const e = A.analyze(first.patch).links.find(e => e.audible && e.role === "pitch" && e.from === "env.adsr");
  assert.equal(e.kind, "normal");
});
