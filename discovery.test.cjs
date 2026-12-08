"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const A = require("./analysis");
const D = require("./discovery");

test("Discovery experiments have usable paths with one reversible physical change", () => {
  for (const [index, card] of D.experiments.entries()) {
    const start = D.experiment(index).patch;
    const changed = D.experiment(index, true).patch;
    for (const patch of [start, changed]) {
      const report = A.analyze(patch);
      assert.equal(report.output, 2, patch.name);
      assert.deepEqual(report.cycles, [], patch.name);
      assert.ok(report.issues.every(issue => issue.level === "note"), patch.name);
      assert.ok(D.audioPaths(report).every(path => path.at(-1) === "Main L/R"), patch.name);
    }
    const diff = A.compare(start, changed);
    assert.equal(diff.add.length + diff.controls.length, 1, card.title);
    assert.equal(diff.remove.length, 0, card.title);
    if (card.cable) {
      assert.ok(diff.normals.some(row => row.input === card.cable.to && row.normal === "v3.saw"));
      assert.ok(A.compare(changed, start).restored.some(row => row.input === card.cable.to));
    }
  }
  const starts = D.experiment(0).patch;
  const rings = D.experiment(0, true).patch;
  assert.ok(D.audioPaths(A.analyze(starts)).every(path => !path.includes("Mixer · VCF direct")));
  assert.ok(D.audioPaths(A.analyze(rings)).some(path => path.includes("Mixer · VCF direct")));
  assert.ok(D.audioPaths(A.analyze(rings)).some(path => path.includes("VCA")));
  const moving = A.analyze(D.experiment(2).patch);
  const still = A.analyze(D.experiment(2, true).patch);
  assert.ok(["sh.a", "sh.b", "sh.c", "sh.int"].every(id => moving.reached.includes(id)));
  assert.ok(!still.reached.includes("sh.c"));
  assert.equal(still.cables.length, 3);
});

test("Continuation offers grounded, bounded changes and leaves unknown controls alone", () => {
  const start = D.experiment(0, true).patch;
  const original = structuredClone(start);
  const proposals = D.directions(start);
  assert.deepEqual(proposals.map(direction => direction.type), ["Simplify", "Vary"]);
  for (const { id, to, patch } of proposals) {
    assert.deepEqual(A.compare(start, patch).controls, [{ id, from: start.settings[id], to }]);
    assert.deepEqual(patch.cables, start.cables);
    assert.equal(A.analyze(patch).output, 2);
  }
  assert.deepEqual(start, original);
  assert.equal(proposals[0].patch.settings["mix.f"], 0);
  const moving = D.experiment(2).patch;
  assert.equal(D.directions(moving)[0].id, "f.v2cv");
  delete moving.settings["f.cutoff"];
  assert.ok(D.directions(moving).every(direction => direction.id !== "f.cutoff"));
  moving.cables.push({ from: "v1.pulse", to: "v2.sine" });
  assert.equal(D.validPatch(moving), false);
  assert.deepEqual(D.directions(moving), []);
});

test("patch cards keep cable labels, explicit settings, and the listening note", () => {
  const options = { drive: "MIDI notes", formatSetting: (id, value) => String(value) };
  const { patch, targets } = D.experiment(1, true);
  const card = D.patchCard(patch, {
    ...options, targetIds: Object.keys(targets), listen: "Listen for the rounder triangle.",
    note: "Mýkri tónn.\nLægri nóturnar líka."
  });
  assert.match(card, /1\. VCO 3 · TRI → VCF \/ Resonator · AUDIO · VCO 3 \/\|/);
  assert.match(card, /Unlisted faders are at minimum/);
  assert.match(card, /### Mixer \/ Reverb\n- AUDIO · VCF level · 0/);
  assert.match(card, /## Listen for\nListen for the rounder triangle\./);
  assert.match(card, /## Listening note\n> Mýkri tónn\.\n> Lægri nóturnar líka\./);

  const partial = D.patchCard({ ...patch, name: "Partial", cables: [], settings: { "mix.f": 0 } }, options);
  assert.match(partial, /No patch cables recorded/);
  assert.match(partial, /Only recorded positions are shown/);
  assert.match(partial, /- AUDIO · VCF level · 0/);
  assert.doesNotMatch(partial, /Unlisted faders are at minimum|VCO 3|Listening note/);
});

test("patch guide offers ready-to-play plans from one effect to layered motion", () => {
  const G = require("./patch-guide");
  const answers = G.starters.map(choice => G.suggest(choice.query));
  for (const answer of answers) {
    assert.ok(answer.patch, answer.message);
    assert.equal(A.analyze(answer.patch).output, 2, answer.patch.name);
    assert.ok(answer.tryText);
  }
  const layered = answers.at(-1);
  assert.ok(layered.patch.cables.length >= 2);
  assert.ok(layered.layers.some(layer => layer.effect.includes("pulse changes shape")));
  assert.ok(layered.layers.some(layer => layer.effect.includes("filter changes")));
  assert.ok(layered.layers.some(layer => layer.effect.includes("tuned slightly apart")));
  assert.ok(layered.layers.some(layer => layer.effect.includes("Reverb adds a tail")));
});

test("patch guide clarifies LFO with reverb and names the real patch destinations", () => {
  const G = require("./patch-guide");
  const ambiguous = G.suggest("mig langar í hægan LFO og reverb");
  assert.equal(ambiguous.patch, undefined);
  assert.equal(ambiguous.options.length, 4);
  const [brightness, pitch, level, wet] = ambiguous.options.map(option => G.suggest(option.query));
  for (const answer of [brightness, pitch, level]) {
    assert.ok(answer.patch.settings["mix.verb_r"] > 0);
    assert.ok(answer.layers.some(layer => layer.from && layer.to));
  }
  assert.deepEqual(brightness.patch.cables, [{ from: "lfo.ramp", to: "f.v2cv" }]);
  const normalized = G.suggest("LFO á síuna og reverb");
  assert.deepEqual(normalized.patch.cables, brightness.patch.cables);
  assert.equal(wet.patch, undefined);
  assert.match(wet.message, /two reverb faders/);
  assert.ok(G.suggest("LFO á reverb-magnið").options.length);
  const unsupported = G.suggest("LFO + reverb + delay");
  assert.equal(unsupported.patch, undefined);
  assert.match(unsupported.message, /delay/);
  const warning = G.suggest("Ring mod lead with smoothed random pitch blended with square LFO and reverb.");
  assert.ok(warning.patch);
  assert.ok(warning.alerts.some(alert => alert.includes("input span")));
});

test("request builder composes tested examples and preserves separately selected parts", () => {
  const G = require("./patch-guide");
  for (const example of G.requestExamples) {
    const answer = G.suggest(G.composeRequest(example.parts));
    if (example.label === "LFO + reverb") assert.equal(answer.options.length, 4);
    else {
      assert.ok(answer.patch, answer.message);
      assert.equal(A.analyze(answer.patch).output, 2);
    }
  }
  assert.equal(G.composeRequest({}), "");
  const dry = G.suggest(G.composeRequest({ space: "without reverb" }));
  assert.equal(dry.patch.settings["mix.verb_r"], 0);
  const added = G.suggest(G.composeRequest({
    voice: "pad", waves: ["pulse", "saw"], motion: ["pwm", "filter sweep"], space: "reverb"
  }));
  assert.ok(added.patch, added.message);
  assert.ok(added.layers.some(layer => layer.effect.includes("pulse changes shape")));
  assert.ok(added.layers.some(layer => layer.effect.includes("filter changes")));
  assert.ok(added.patch.settings["mix.verb_r"] > 0);
});

test("the request builder can make a clocked pad with PWM and reverb", () => {
  const G = require("./patch-guide");
  const query = G.composeRequest({
    speed: "slow", depth: "strong", color: "dark", waves: ["triangle", "pulse"], voice: "pad",
    motion: ["pwm"], space: "reverb", performance: "clock envelopes"
  });
  assert.equal(query, "slow strong dark triangle pulse pad with pwm, reverb, clock envelopes");
  for (const spelling of ["clock envelopes", "clocked envelopes", "S/H clock envelopes"]) {
    const answer = G.suggest(query.replace("clock envelopes", spelling));
    assert.ok(answer.patch, answer.message);
    assert.equal(answer.patch.drive, "none");
    assert.equal(answer.patch.settings["env.route"], "clock");
    assert.ok(answer.patch.settings["mix.verb_l"] > 0 && answer.patch.settings["mix.verb_r"] > 0);
    const report = A.analyze(answer.patch);
    assert.equal(report.output, 2);
    assert.ok(report.links.some(link => link.role === "pwm" && link.audible));
    assert.deepEqual(report.issues, []);
  }
});

test("request help covers technical choices and offers changes that the guide accepts", () => {
  const G = require("./patch-guide");
  const familiar = new Set(["saw", "triangle", "sine"]);
  for (const field of G.requestFields) {
    for (const [token] of field.options) {
      assert.equal(Boolean(G.optionHelp[token]), !familiar.has(token), token);
    }
  }

  const incompatible = [
    [{ waves: ["saw"], motion: ["pwm"], space: "reverb" }, "Add Pulse"],
    [{ waves: ["saw", "triangle", "sine"], motion: ["pwm"] }, "Use Pulse only"],
    [{ waves: ["ring mod", "pulse"], motion: ["pwm"] }, "Remove Ring mod"],
    [{ voice: "lead", waves: ["noise"], motion: ["vibrato"] }, "Add Saw"],
    [{ waves: ["saw"], extra: ["smoothed"] }, "Step the filter"],
    [{ waves: ["saw"], extra: ["stepped pitch", "clock on notes"], performance: "manual button" }, "Use MIDI"]
  ];
  for (const [parts, label] of incompatible) {
    const draft = structuredClone(parts);
    const answers = G.requestHints(parts).flatMap(hint => hint.actions);
    assert.deepEqual(parts, draft);
    const fix = answers.find(action => action.label === label);
    assert.ok(fix, label);
    const field = G.requestFields.find(entry => entry.id === fix.field);
    assert.ok(field.options.some(([token]) => token === fix.token));
    const selected = parts[fix.field] ?? [];
    const next = field.multiple
      ? fix.replace ? [fix.token] : fix.remove ? selected.filter(token => token !== fix.token) : [...selected, fix.token]
      : fix.token;
    draft[fix.field] = next;
    const result = G.suggest(G.composeRequest(draft));
    assert.ok(result.patch, result.message);
    assert.deepEqual(G.requestHints(draft), []);
  }
  assert.deepEqual(G.requestHints({ waves: ["pulse"], motion: ["pwm", "detune", "filter sweep"], space: "reverb" }), []);
});

test("SQ-1 starting patterns and comparisons keep the intended 2600 routes", () => {
  const Q = require("./sq1.js");
  for (const card of Q.experiments) {
    for (const variant of ["start", "change"]) {
      const state = Q.preset(card.id, variant);
      assert.ok(Q.valid(state), card.title);
      const patch = Q.createPatch(state);
      const result = A.analyze(patch);
      assert.equal(result.output, 2, card.title);
      assert.deepEqual(result.issues.filter(issue => issue.level !== "note"), []);
      assert.deepEqual(JSON.parse(JSON.stringify(patch)).sq1, state);
    }
  }

  const riff = Q.preset("riff");
  const skip = Q.preset("riff", "change");
  assert.equal(riff.lanes.A[3].gate, false);
  assert.equal(riff.lanes.A[3].active, true);
  riff.lanes.A[3].active = false;
  assert.deepEqual(riff.lanes, skip.lanes);
  const color = Q.preset("color");
  const accent = Q.preset("color", "change");
  assert.deepEqual(color.lanes.A, accent.lanes.A);
  assert.notDeepEqual(color.lanes.B, accent.lanes.B);
  assert.deepEqual(Q.createPatch(color).cables, [{ from: "ext.sq1-b", to: "f.v2cv" }]);
  const clock = Q.createPatch(Q.preset("clock", "change"));
  assert.deepEqual(clock.cables.at(-1), { from: "ext.sq1-sync", to: "sh.ext" });
  assert.ok(A.analyze(clock).issues.some(issue => issue.code === "external-clock"));
});

test("SQ-1 patch cards preserve the settings, routing and musical step state", () => {
  const Q = require("./sq1.js");
  const pattern = Q.preset("color");
  pattern.channel = 16;
  pattern.lanes.A[0].slide = true;
  const patch = Q.createPatch(pattern);
  const text = D.patchCard(patch, {
    companion: Q.cardLines(pattern), formatSetting: (id, value) => String(value)
  });
  assert.match(text, /SQ-1 · CV-B OUT → VCF/);
  assert.match(text, /SQ-1 MIDI OUT → Behringer 2600 MIDI IN.*channel 16/);
  assert.match(text, /Row A · MIDI notes/);
  assert.match(text, /\+0 · gate on · slide on/);
  assert.match(text, /Row B · VCF cutoff/);
  assert.match(text, /1\. 20% · gate on/);

  pattern.lanes.A.pop();
  assert.equal(Q.valid(pattern), false);
  assert.deepEqual(Q.cardLines(pattern), []);
});

test("SQ-1 pattern guide phrases round-trip and create modeled, editable setups", () => {
  const G = require("./sq1-guide.js");
  const Q = require("./sq1.js");
  const picks = G.examples.map(example => example.parts).concat(
    G.fields.flatMap(field => field.options.map(([token]) => ({ [field.id]: token })))
  );
  for (const parts of picks) {
    const composed = G.describe(parts);
    const { state } = G.build(parts);
    assert.ok(Q.valid(state), composed);
    assert.deepEqual(G.suggest(composed).state, state, composed);
    const patch = Q.createPatch(state);
    assert.equal(A.analyze(patch).output, 2, composed);
    assert.deepEqual(JSON.parse(JSON.stringify(patch)).sq1, state, composed);
  }

  const icelandic = G.suggest("hægan bassa með stutt gate og sterkar áherslur").state;
  assert.deepEqual(icelandic, G.suggest("slow bass with short gates and strong accents").state);
  for (const phrase of [
    "hægur bassi með stutt gate og sterkar áherslu",
    "hægur bassi með stutt gate og sterkar áherslur",
    "hægur bassi með stutt gate og sterka áherslu",
    "hægur bassi með stutt gate og sterkum áherslum"
  ]) {
    assert.deepEqual(G.suggest(phrase).state, icelandic, phrase);
  }
  assert.deepEqual(G.suggest("hægur bassi með mjúka áherslu").state,
    G.suggest("slow bass with gentle accents").state);
  assert.equal(icelandic.id, "color");
  assert.equal(icelandic.speed, 22);
  assert.equal(icelandic.duty, 25);
  assert.ok(Q.cardLines(icelandic).some(line => line.includes("Pattern guide")));
  assert.match(Q.listeningCue(icelandic), /brighter notes/);

  const varied = G.suggest("one note, steady").state;
  assert.equal(varied, undefined, "Unknown words must not silently change the request");
  const pedal = G.suggest("one note, play every step").state;
  assert.ok(pedal.lanes.A.every(step => step.value === 0 && step.gate && step.active));
  const shortened = G.suggest("wide jumps, skip a step").state;
  assert.equal(shortened.lanes.A.filter(step => step.active).length, 7);
  assert.equal(shortened.lanes.A[3].active, false);
  assert.equal(G.suggest("CV Slide").mode, "slide");
  assert.equal(G.suggest("CV Duty Random").mode, "duty-random");
  assert.match(G.suggest("clock the 2600 switch with long gates").message, /SYNC OUT/);
  assert.match(G.suggest("a riff with short gates and long gates").message, /one option/);
});

test("UNO experiments keep the physical endpoints and the 2600 model distinct", () => {
  const U = require("./uno.js");
  assert.equal(U.recipes.length, 10);
  for (const recipe of U.recipes) {
    for (const variant of ["a", "b"]) {
      const state = { ...U.preset(recipe.id), variant };
      const patch = U.createPatch(state);
      assert.ok(U.valid(JSON.parse(JSON.stringify(patch)).uno), recipe.id);
      assert.ok(D.validPatch(patch), recipe.id);
      assert.ok(U.cardLines(state).some(line => line.includes(recipe.title)));
      if (recipe.patch) assert.equal(A.analyze(patch).output, 2, recipe.id);
      else assert.deepEqual(patch.cables, [], recipe.id);
      for (const route of recipe.wires) assert.equal(U.checkRoute(route.from, route.to).level, "check", recipe.id);
    }
  }

  const thru = U.createPatch(U.preset("layers"));
  assert.equal(thru.drive, "midi");
  assert.deepEqual(thru.cables, []);
  const lfo = U.createPatch(U.preset("uno-lfo"));
  assert.deepEqual(lfo.cables, [{ from: "ext.uno-cv1", to: "f.v2cv" }]);
  assert.deepEqual(lfo.external["ext.uno-cv1"].range, [0, 5]);
  assert.equal(U.createPatch(U.preset("2600-to-uno")).monitor, "mix.l");

  const incoming = U.createPatch(U.preset("uno-to-2600"));
  incoming.settings["f.res"] = 39;
  const comparison = U.createPatch({ ...incoming.uno, variant: "b" }, incoming);
  assert.equal(comparison.settings["f.res"], 39);
  assert.equal(comparison.settings["f.cutoff"], 35);
  assert.deepEqual(comparison.cables, incoming.cables);
});

test("UNO checker blocks overvoltage, wrong signal type and audio loops", () => {
  const U = require("./uno.js");
  for (const from of ["ext.sq1-gate-a", "key.gate"]) {
    const result = U.checkRoute(from, "uno-cv1-in");
    assert.equal(result.level, "stop");
    assert.match(result.text, /10 V.*5 V/);
  }
  assert.equal(U.checkRoute("ext.sq1-b", "uno-cv1-in").level, "check");
  assert.equal(U.checkRoute("ext.sq1-midi", "uno-audio-in").level, "stop");
  assert.equal(U.checkRoute("ext.uno-audio-l", "uno-audio-in").level, "stop");
  assert.equal(U.checkRoute("ext.uno-audio-l", "f.ring").level, "check");
});

test("UNO-only cards can be copied without a fictitious 2600 panel", () => {
  const U = require("./uno.js");
  const state = { ...U.preset("sq-filter"), variant: "b", channel: 4, preset: "Bass experiment" };
  const text = D.patchCard(U.createPatch(state), { include2600: false, companion: U.cardLines(state), note: "More movement." });
  assert.match(text, /MIDI channel: 4/);
  assert.match(text, /CV-B OUT → UNO Synth PRO X · CV\/GATE IN 1/);
  assert.match(text, /CV 1 IN → Filter 1 Cutoff/);
  assert.match(text, /Bass experiment/);
  assert.match(text, /More movement/);
  assert.doesNotMatch(text, /Behringer 2600|Panel settings/);
});
