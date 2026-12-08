"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const H = require("./hardware");
const A = require("./analysis");
const C = require("./compiler");
const voice = () => C.compile(C.examples[0][1])[0];
const issues = (p, code) => A.analyze(p).issues.filter(i => i.code === code);
const makeCable = (from, to) => ({ from, to });

test("panel inventory and key differences from other 2600s", () => {
  const p = H.ports;
  assert.equal(Object.values(p).filter(j => j.role === "pitch" && j.direction === "in").length, 11);
  assert.equal(Object.values(p).filter(j => j.role === "pwm").length, 2);
  assert.equal(Object.values(p).filter(j => j.bus === "mult").length, 4);
  assert.deepEqual(H.filterAudio.map(id => p[id].normal), ["ring.out", "v1.pulse", "v2.pulse", "v3.saw", "noise.out"]);
  assert.equal(p["v2.fm_v1"].normal, "v1.pulse");
  assert.equal(p["v3.fm_v2"].normal, "v2.sine");
  assert.equal(p["amp.lin"].normal, "env.ar");
  assert.equal(p["amp.exp"].normal, "env.adsr");
  assert.equal(p["v1.sine"], undefined);
  assert.equal(p["v1.pwm"], undefined);
});

test("every example reaches the output with documented endpoints and no cable conflicts", () => {
  for (const [label, description] of C.examples) {
    for (const p of C.compile(description)) {
      const a = A.analyze(p);
      assert.equal(a.output, 2, label);
      assert.deepEqual(a.issues.filter(i => i.level === "error"), [], label);
      assert.equal(a.cycles.length, 0, label);
      assert.ok(p.cables.every(e => a.links.some(x => x.audible && x.from === e.from && x.to === e.to)), label);
    }
  }
});

test("the historic experiment is represented as a four-cable graph with an explicit normal break", () => {
  const patch = C.compile(C.examples[4][1])[0];
  assert.deepEqual(patch.cables, [
    makeCable("sh.out", "vp.in1"),
    makeCable("lfo.square", "vp.in4"),
    makeCable("vp.inv1", "vp.in7"),
    makeCable("vp.lag", "v2.fm_v1")
  ]);
  const a = A.analyze(patch);
  assert.ok(a.why["sh.out"].includes("unquantized"));
  assert.ok(a.why["ring.out"].includes("sum and difference"));
  assert.ok(a.replacements.some(x => x.input === "vp.in4" && x.normal === "key.cv"));
});

test("constraint search reuses normals, respects jack exclusivity and only uses passive splits where needed", () => {
  assert.equal(C.compile(C.examples[0][1], 0)[0].cables.length, 0);
  assert.throws(() => C.compile("Slow PWM pulse pad", 0), /cable/);
  const p = C.compile("Triangle lead with smoothed stepped pitch and cutoff")[0];
  assert.ok(p.cables.some(c => c.to === "vp.m1"));
  assert.equal(p.cables.filter(c => ["vp.m2", "vp.m3"].includes(c.from)).length, 2);
  assert.ok(!A.analyze(p).issues.some(i => i.level === "error"));
  assert.throws(() => C.compile("Pulse lead with vibrato and audio-rate FM. Add a second independent filter."), /Unsupported/);
  assert.throws(() => C.compile("Sine lead with PWM"), /audible pulse/);
  assert.throws(() => C.compile("Dark bright bass"), /conflict/);
  assert.throws(() => C.compile("Drone with clocked envelopes"), /destination/);
});

test("MIDI gate can clock S/H without triggering the separate clock envelope mode", () => {
  const p = C.compile("Saw lead with stepped pitch and clock on notes")[0];
  assert.ok(p.cables.some(c => c.from === "key.gate" && c.to === "sh.ext"));
  assert.equal(p.settings["env.route"], "keyboard");
  assert.equal(A.analyze(p).strength["sh.int"], 0);
  assert.equal(issues(p, "external-clock").length, 1);
});

test("cable overrides its normal even when its fader is at minimum", () => {
  const p = voice();
  p.cables.push(makeCable("lfo.ramp", "f.v3"));
  p.settings["f.v3"] = 0;
  const a = A.analyze(p);
  assert.equal(a.output, 0);
  assert.ok(a.replacements.some(x => x.input === "f.v3" && x.normal === "v3.saw"));
  assert.equal(a.links.some(e => e.kind === "normal" && e.to === "f.v3"), false);
  assert.match(a.why["f.v3"], /minimum/);
});

test("cutoff modulation alone cannot count as filter audio", () => {
  const p = voice();
  H.filterAudio.forEach(id => p.settings[id] = 0);
  assert.ok(p.settings["f.adsr"] > 0);
  assert.equal(A.analyze(p).output, 0);
});

test("VCA silence, direct filter bypass and PAN return are distinct", () => {
  const p = voice();
  p.drive = "none";
  assert.equal(A.analyze(p).output, 0);
  p.settings["mix.f"] = 40;
  assert.equal(A.analyze(p).output, 2);
  assert.equal(issues(p, "vca-bypass").length, 1);
  p.cables.push(makeCable("amp.out", "mix.pan_in"));
  assert.equal(A.analyze(p).output, 0);
  p.settings["mix.verb_l"] = 31;
  assert.equal(A.analyze(p).strength["mix.l"], 2);
  assert.ok(!A.analyze(p).strength["mix.r"]);
});

test("dead ring arm cannot be mistaken for an active oscillator", () => {
  const p = C.compile("Ring mod lead")[0];
  p.settings["ring.y"] = 0;
  assert.equal(A.analyze(p).output, 0);
});

test("direction, occupied jacks, passive driver contention and switch direction are checked", () => {
  const p = voice();
  p.cables = [makeCable("v1.saw", "v2.sine")];
  assert.equal(issues(p, "direction").length, 1);
  p.cables = [makeCable("v1.saw", "f.v1"), makeCable("v1.saw", "f.v2")];
  assert.equal(issues(p, "occupied").length, 1);
  p.cables = [makeCable("v1.saw", "vp.m1"), makeCable("v2.sine", "vp.m2"), makeCable("vp.m3", "f.v1")];
  assert.equal(issues(p, "mult-drivers").length, 1);
  p.cables = [makeCable("v1.saw", "sh.a"), makeCable("v2.sine", "sh.c"), makeCable("sh.b", "f.v1")];
  assert.equal(issues(p, "switch-directions").length, 1);
  p.cables = [makeCable("v1.saw", "sh.a"), makeCable("v2.sine", "sh.b"), makeCable("sh.c", "f.v3")];
  assert.equal(issues(p, "switch").length, 1);
  assert.equal(A.analyze(p).output, 1);
});

test("clock high checks survive the passive MULT and distinguish timing uncertainty", () => {
  const p = C.compile("Stepped pulse lead on MIDI")[0];
  p.external = { "ext.clock": { label: "Measured clock", type: "clock", range: [0, 3] } };
  p.cables.push(makeCable("ext.clock", "vp.m1"), makeCable("vp.m2", "sh.ext"));
  assert.equal(issues(p, "threshold").length, 1);
  p.external["ext.clock"].range[1] = 5;
  assert.equal(issues(p, "threshold").length, 0);
  assert.equal(issues(p, "timing").length, 0);
  delete p.external["ext.clock"].range;
  assert.equal(issues(p, "timing").length, 1);
});

test("zeroed cable paths cannot report feedback", () => {
  const p = voice();
  p.cables.push(makeCable("f.out", "f.v2cv"));
  p.settings["f.v2cv"] = 10;
  assert.ok(issues(p, "feedback").length);
  p.settings["f.v2cv"] = 0;
  assert.equal(issues(p, "feedback").length, 0);
});

test("comparison reports restored normals and does not treat a different model as interchangeable", () => {
  const b = voice();
  const a = structuredClone(b);
  a.cables.push(makeCable("v1.saw", "f.v3"));
  assert.equal(A.compare(b, a).normals[0].normal, "v3.saw");
  assert.equal(A.compare(a, b).restored[0].normal, "v3.saw");
  assert.throws(() => A.compare(b, { ...a, model: "arp-2600" }), /structural/);
});

test("partial settings remain conditional and voltage helpers do not infer volts from faders", () => {
  assert.equal(A.analyze({ version: 1, model: H.model, drive: "unknown", settings: {}, cables: [] }).output, 1);
  assert.equal(A.depth(.02, "pitch").value, "24.0 cents peak");
  assert.equal(A.depth(.5, "pwm").value, "5.0 duty points peak");
  assert.match(A.depth(6, "pwm").note, /exceeds/);
  assert.throws(() => A.depth(-1, "pwm"), /excursion/);
});

test("direct listen points can trace an upstream path independently of the main faders", () => {
  const p = voice();
  p.drive = "none";
  assert.equal(A.analyze(p).output, 0);
  p.monitor = "f.out";
  assert.equal(A.analyze(p).output, 2);
  assert.equal(A.analyze(p).audioPaths[0].at(-1), "f.out");
  p.cables.push(makeCable("f.out", "mix.pan_in"));
  assert.equal(issues(p, "monitor-occupied").length, 1);
});

test("Safari recipes and fader-only variations drive the modeled output", () => {
  const S = require("./safari");
  const expected = [
    ["v2.sine", "f.v2cv"], ["env.adsr", "v2.fm_adsr"], ["ring.out", "f.ring"],
    ["vp.inv2", "f.kbd"], ["sh.c", "f.v2cv"]
  ];
  assert.equal(S.recipes.length, expected.length);
  for (const [i, recipe] of S.recipes.entries()) {
    const { patch: base } = S.createPatch(i);
    for (let j = 0; j <= recipe.variations.length; j++) {
      const { patch, targets } = S.createPatch(i, j);
      const result = A.analyze(patch);
      assert.equal(result.output, 2, patch.name);
      assert.deepEqual(result.issues.filter(issue => issue.level !== "note"), [], patch.name);
      assert.deepEqual(result.cycles, [], patch.name);
      const hasLink = ({ from, to }) => result.links.some(link => link.audible && link.from === from && link.to === to);
      const [from, to] = expected[i];
      assert.ok(hasLink({ from, to }), patch.name);
      assert.ok(patch.cables.every(hasLink), patch.name);
      assert.ok(recipe.voice.every(id => result.reached.includes(id)), patch.name);
      assert.equal(patch.settings["mix.f"], 0, patch.name);
      assert.equal(patch.settings["amp.gain"], 0, patch.name);
      for (const [id, value] of Object.entries(targets)) assert.equal(patch.settings[id], value, id);
      if (j > 0) {
        const diff = A.compare(base, patch);
        assert.deepEqual(diff.add, []);
        assert.deepEqual(diff.remove, []);
        assert.ok(diff.controls.length > 0, patch.name);
      }
    }
  }
});
