"use strict";

(function (root) {
  const model = "behringer-2600";
  const ports = Object.create(null);
  const controls = Object.create(null);
  const processors = Object.create(null);
  const groups = [
    ["v1", "VCO 1"], ["v2", "VCO 2"], ["v3", "VCO 3"], ["f", "VCF / Resonator"],
    ["env", "AR / ADSR"], ["amp", "VCA"], ["mix", "Mixer / Reverb"],
    ["key", "Keyboard / Portamento"], ["lfo", "LFO"], ["follow", "Preamp / Follower"],
    ["ring", "Ring Modulator"], ["noise", "Noise Generator"], ["vp", "Voltage Processor"],
    ["sh", "Sample & Hold / Elec Switch"]
  ];
  const modules = Object.fromEntries(groups);
  function port(id, label, direction, role, detail = {}) {
    const group = id.split(".")[0];
    ports[id] = { id, group, label, direction, role, ...detail };
  }
  function slider(id, label, options = {}) {
    controls[id] = { label, kind: "slider", ...options };
  }
  function select(id, label, choices) {
    controls[id] = { label, kind: "select", choices };
  }
  function input(id, label, role, detail = {}) {
    port(id, label, "in", role, detail);
    if (detail.slider) slider(id, label + " level");
  }
  function output(id, label, type, detail) { port(id, label, "out", type, detail); }
  function process(id, mode, inputs, extra = {}) {
    processors[id] = { mode, inputs, ...extra };
  }
  function normalized(id, label, role, normal, detail = {}) {
    input(id, label, role, { normal, slider: true, ...detail });
  }

  const cvRange = [-10, 10];
  const vcoFM = [
    [["sh", "S/H OUT", "sh.out"], ["adsr", "ADSR", "env.adsr"], ["lfo", "LFO", "lfo.ramp"]],
    [["sh", "S/H OUT", "sh.out"], ["adsr", "ADSR", "env.adsr"], ["v1", "VCO 1 ▔▁", "v1.pulse"]],
    [["adsr", "ADSR", "env.adsr"], ["v2", "VCO 2 ∿", "v2.sine"]]
  ];
  for (let i = 1; i <= 3; i++) {
    const v = "v" + i;
    select(v + ".mode", "AUDIO / LF", { audio: "AUDIO · KYBD ON", lf: "LF · KYBD OFF" });
    slider(v + ".coarse", "Initial oscillator frequency");
    slider(v + ".fine", "Fine tune");
    slider(v + ".width", "Pulse width", { min: 10, max: 90, unit: "% duty" });
    if (i > 1) select(v + ".sync", "Sync to VCO 1", { off: "OFF", on: "ON" });
    for (const [wave, label] of [["tri", "TRI"], ["saw", "SAW"], ["sine", "SINE"], ["pulse", "PULSE"]]) {
      if (i > 1 || wave === "saw" || wave === "pulse") output(v + "." + wave, label, "osc", { wave });
    }
    input(v + ".pitch", "FM CONTROL · KYBD CV", "pitch", { normal: "key.cv", range: cvRange, tracking: true });
    for (const [suffix, label, source] of vcoFM[i - 1]) {
      normalized(v + ".fm_" + suffix, "FM CONTROL · " + label, "pitch", source, { range: cvRange });
    }
    if (i > 1) normalized(v + ".pwm", "PWM · " + (i === 2 ? "NOISE GEN" : "ADSR"), "pwm",
      i === 2 ? "noise.out" : "env.adsr", { range: [-5, 5] });
  }

  slider("f.cutoff", "Initial filter frequency");
  slider("f.fine", "Filter fine tune");
  slider("f.res", "Resonance");
  select("f.mode", "Mode", { "4012": "4012 low-pass", "4072": "4072 low-pass" });
  const filterAudio = ["f.ring", "f.v1", "f.v2", "f.v3", "f.noise"];
  normalized("f.ring", "AUDIO · RING MOD", "audio", "ring.out");
  normalized("f.v1", "AUDIO · VCO 1 ▔▁", "audio", "v1.pulse");
  normalized("f.v2", "AUDIO · VCO 2 ▔▁", "audio", "v2.pulse");
  normalized("f.v3", "AUDIO · VCO 3 /|", "audio", "v3.saw");
  normalized("f.noise", "AUDIO · NOISE GEN", "audio", "noise.out");
  normalized("f.kbd", "CONTROL · KYBD CV", "cutoff", "key.cv", { range: cvRange });
  normalized("f.adsr", "CONTROL · ADSR", "cutoff", "env.adsr", { range: cvRange });
  normalized("f.v2cv", "CONTROL · VCO 2 ∿", "cutoff", "v2.sine", { range: cvRange });
  output("f.out", "OUTPUT", "audio");
  process("f.out", "sum", filterAudio, { modulation: ["f.kbd", "f.adsr", "f.v2cv"] });

  output("env.adsr", "ADSR OUTPUT", "envelope", { range: [0, 10] });
  output("env.ar", "AR OUTPUT", "envelope", { range: [0, 10] });
  input("env.adsr_gate", "ADSR GATE IN (upper)", "gate", { uncertain: "Independent ADSR gate behavior and trigger pairing need hardware verification." });
  input("env.sh", "S/H CLOCK (lower)", "clock", { normal: "@clock", threshold: 6, strict: true });
  input("env.gate", "GATE IN (lower)", "gate", { normal: "key.gate", threshold: 4 });
  input("env.trig", "TRIG IN (lower)", "trigger", { normal: "key.trig", threshold: 5 });
  select("env.route", "Switch below MANUAL", { keyboard: "UP · keyboard gate / trigger", clock: "DOWN · S/H CLOCK" });
  for (const env of ["ar", "adsr"]) {
    slider("env." + env + "_a", env.toUpperCase() + " attack time");
    slider("env." + env + "_r", env.toUpperCase() + " release time");
    select("env." + env + "_time", env.toUpperCase() + " time factor", { "0.5": "×0.5", "1": "×1", "2": "×2" });
  }
  slider("env.adsr_d", "ADSR decay time");
  slider("env.adsr_s", "ADSR SUS LEVEL");

  slider("amp.gain", "Initial gain");
  normalized("amp.f", "AUDIO · VCF", "audio", "f.out");
  normalized("amp.ring", "AUDIO · RING MOD", "audio", "ring.out");
  normalized("amp.lin", "CNTRL LIN · AR", "vca", "env.ar", { range: cvRange });
  normalized("amp.exp", "CNTRL EXPL · ADSR", "vca", "env.adsr", { range: cvRange });
  output("amp.out", "OUTPUT", "audio");
  process("amp.out", "vca", ["amp.f", "amp.ring"], { modulation: ["amp.lin", "amp.exp"] });

  normalized("mix.f", "AUDIO · VCF", "signal", "f.out");
  normalized("mix.a", "AUDIO · VCA", "signal", "amp.out");
  output("mix.f_tap", "Above VCF fader · post-attenuator", "signal");
  output("mix.a_tap", "Above VCA fader · post-attenuator", "signal");
  input("mix.pan_in", "AUDIO INPUT by PAN", "audio", { normal: "mix.sum" });
  input("mix.left", "LEFT INPUT", "audio");
  input("mix.right", "RIGHT INPUT", "audio");
  output("mix.sum", "MIXER OUT", "audio");
  output("mix.verb", "REVERB OUT", "audio");
  output("mix.l", "L OUTPUT · 3.5 mm", "audio");
  output("mix.r", "R OUTPUT · 3.5 mm", "audio");
  slider("mix.pan", "PAN", { unit: "% left → right" });
  slider("mix.verb_l", "Reverb left");
  slider("mix.verb_r", "Reverb right");
  process("mix.f_tap", "copy", ["mix.f"]);
  process("mix.a_tap", "copy", ["mix.a"]);
  process("mix.sum", "mixer", ["mix.f", "mix.a"]);
  process("mix.verb", "copy", ["mix.sum"]);
  process("mix.l", "stereo", ["mix.pan_in", "mix.left", "mix.sum"]);
  process("mix.r", "stereo", ["mix.pan_in", "mix.right", "mix.verb"]);

  output("key.cv", "KYBD CV", "cv", { high: 7 });
  output("key.upper", "UPPER VOICE", "cv", { high: 10 });
  output("key.gate", "GATE OUT", "gate", { range: [0, 10], high: 10 });
  output("key.trig", "TRIG OUT", "trigger", { range: [0, 14], high: 14 });
  select("key.voice", "Voice mode", { mono: "MONO", duo: "DUO" });
  select("key.repeat", "Repeat", { off: "OFF", keyboard: "KYBD", auto: "AUTO" });
  select("key.trigger", "Trig mode", { single: "SINGLE", multi: "MULT" });
  select("key.port", "Portamento", { off: "OFF", on: "ON" });
  slider("key.glide", "Portamento amount");

  output("lfo.ramp", "LFO · ramp symbol", "lfo");
  output("lfo.square", "LFO · square symbol", "pulse");
  input("lfo.ext", "EXT VIB IN", "signal");
  output("lfo.delay", "LFO · sine DELAYED", "lfo");
  slider("lfo.speed", "LFO speed");
  slider("lfo.delay_time", "VIB DELAY");
  slider("lfo.depth", "VIB DEPTH");
  process("lfo.delay", "osc", [], { modulation: ["lfo.ext"] });

  input("follow.pre_in", "PREAMP INPUT", "audio");
  output("follow.pre", "PREAMP OUTPUT", "audio");
  input("follow.in", "ENVELOPE FOLLOWER input", "audio", { normal: "follow.pre", insert: "sum" });
  output("follow.out", "ENVELOPE FOLLOWER OUTPUT", "envelope", { high: 14 });
  slider("follow.gain", "Preamp gain");
  slider("follow.sense", "Sensitivity");
  select("follow.range", "Preamp range", { "10": "×10", "100": "×100", "1000": "×1000" });
  process("follow.pre", "copy", ["follow.pre_in"]);
  process("follow.out", "copy", ["follow.in"]);

  normalized("ring.x", "VCO 1 /| input", "signal", "v1.saw", { insert: "uncertain",
    uncertain: "Behringer describes blending an external signal with this normal. Whether insertion opens the normal needs verification." });
  normalized("ring.y", "VCO 2 ∿ input", "signal", "v2.sine", { insert: "uncertain",
    uncertain: "Behringer describes blending an external signal with this normal. Whether insertion opens the normal needs verification." });
  select("ring.mode", "Audio / DC", { audio: "AUDIO", dc: "DC" });
  output("ring.out", "OUTPUT", "ring", { range: cvRange });
  process("ring.out", "product", ["ring.x", "ring.y"]);

  output("noise.out", "OUTPUT", "noise", { range: cvRange });
  slider("noise.level", "Noise level");
  slider("noise.color", "Color", { unit: "% low-frequency → white" });

  for (let i = 1; i <= 4; i++) port("vp.m" + i, "MULT " + i + " · left to right", "io", "signal", { bus: "mult" });
  input("vp.in1", "Input 1 · Inverter 1", "signal", { ceiling: 10 });
  normalized("vp.in2", "Input 2 · −10 V", "signal", "@minus", { ceiling: 10 });
  input("vp.in3", "Input 3 · Inverter 1", "signal", { ceiling: 10 });
  normalized("vp.in4", "Input 4 · KYBD CV", "signal", "key.cv", { ceiling: 10 });
  output("vp.inv1", "Top INVERTER output", "signal", { range: cvRange });
  input("vp.in5", "Input 5 · Inverter 2", "signal", { ceiling: 10 });
  normalized("vp.in6", "Input 6 · +10 V", "signal", "@plus", { ceiling: 10 });
  output("vp.inv2", "Lower INVERTER output", "signal", { range: cvRange });
  input("vp.in7", "Input 7 · ENV FOLL", "signal", { normal: "follow.out", ceiling: 10 });
  output("vp.lag", "LAG output", "signal", { range: cvRange });
  slider("vp.lag_time", "Increase lag time");
  process("vp.inv1", "invert", ["vp.in1", "vp.in2", "vp.in3", "vp.in4"]);
  process("vp.inv2", "invert", ["vp.in5", "vp.in6"]);
  process("vp.lag", "copy", ["vp.in7"]);

  input("sh.in", "NOISE GEN input", "signal", { normal: "noise.out", slider: true });
  controls["sh.in"].label = "LEVEL";
  output("sh.int", "INT CLK OUT", "clock", { high: 10 });
  output("sh.out", "S/H OUT", "stepped", { high: 14 });
  input("sh.ext", "EXT CLK IN", "clock", { normal: "sh.int", threshold: 3, strict: true });
  slider("sh.rate", "RATE");
  for (const jack of ["a", "b", "c"]) port("sh." + jack, "ELEC SWITCH " + jack.toUpperCase(), "io", "signal", { bus: "switch" });
  process("sh.out", "sample", ["sh.in", "sh.ext"]);

  function name(id, external = {}) {
    const p = ports[id];
    const virtual = { "@minus": "−10 V reference", "@plus": "+10 V reference",
      "@clock": "S/H section clock", "@manual": "MANUAL button" };
    const c = controls[id];
    return p ? modules[p.group] + " · " + p.label : (c ? modules[id.split(".")[0]] + " · " + c.label : (virtual[id] ?? external[id]?.label ?? id));
  }

  function defaultSettings() {
    return Object.fromEntries(Object.entries(controls).map(([id, control]) =>
      [id, control.kind === "slider" ? control.min ?? 0 : Object.keys(control.choices)[0]]
    ));
  }

  const api = { model, groups, modules, ports, controls, processors, filterAudio, name, defaultSettings };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Hardware2600 = api;
})(globalThis);
