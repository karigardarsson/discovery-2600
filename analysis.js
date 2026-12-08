"use strict";

(function (root) {
  const H = typeof module !== "undefined" && module.exports ? require("./hardware.js") : root.Hardware2600;
  const { ports, controls, processors } = H;
  const monitorPoints = {
    main: "Main L / R", "mix.l": "Main L", "mix.r": "Main R",
    "mix.sum": "MIXER OUT", "mix.verb": "REVERB OUT", "f.out": "VCF OUTPUT", "amp.out": "VCA OUTPUT"
  };
  const temporal = new Set(["gate", "trigger", "clock", "pulse"]);
  const modulation = new Set(["pitch", "pwm", "cutoff", "vca"]);
  const upstreamEffects = {
    pitch: "Changes instantaneous pitch. Slow movement is heard as pitch motion, while audio-rate FM can change the spectrum.",
    pwm: "Changes pulse duty cycle and therefore the pulse's harmonic balance. Follow the PULSE route to hear it.",
    cutoff: "Moves the low-pass cutoff. A positive excursion generally exposes more upper harmonics from the signals entering the filter.",
    vca: "Changes VCA gain. The linear and exponential inputs offer different gain responses. INITIAL GAIN adds baseline opening."
  };
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const named = (id, ext) => H.name(id, ext);

  function analyze(patch) {
    const issues = [];
    const issue = (level, code, message) => issues.push({ level, code, message });
    const invalid = message => issue("error", "schema", message);
    if (!isRecord(patch)) patch = {};
    if (patch.version !== 1 || patch.model !== H.model) invalid("Use a version 1 Behringer 2600 patch. Other 2600 models have different jacks and normals.");
    if (patch.name !== undefined && typeof patch.name !== "string") invalid("The patch name must be text.");
    if (!isRecord(patch.settings)) invalid("Settings must be an object.");
    if (!Array.isArray(patch.cables)) invalid("Cables must be an array of from/to pairs.");
    if (patch.external !== undefined && !isRecord(patch.external)) invalid("External sources must be an object.");
    if (!["midi", "manual", "none", "unknown", undefined].includes(patch.drive)) invalid("Unknown performance source.");
    const monitor = patch.monitor ?? "main";
    const validMonitor = typeof monitor === "string" && Object.hasOwn(monitorPoints, monitor);
    if (!validMonitor) invalid("Unknown listen point.");
    const outputIds = !validMonitor || monitor === "main" ? ["mix.l", "mix.r"] : [monitor];
    const s = isRecord(patch.settings) ? patch.settings : {};
    const ext = Object.create(null);
    const describe = id => controls[id] && !ports[id] ? H.modules[id.split(".")[0]] + " · " + controls[id].label : named(id, ext);
    const uses = Array.isArray(patch.cables) ? patch.cables : [];
    const cables = [];
    const occupied = new Set();
    const sourceType = Object.create(null);
    const ranges = Object.create(null);
    const highs = Object.create(null);
    const why = {};
    const edges = [];
    const inputs = Object.create(null);
    const high = id => highs[id] ?? ext[id]?.high;
    const gain = id => s[id] === 0 ? 0 : (s[id] === undefined ? 1 : 2);

    for (const [id, p] of Object.entries(ports)) {
      if (p.direction !== "out") continue;
      sourceType[id] = p.role === "osc" ? (p.wave === "pulse" ? "pulse" : (s[p.group + ".mode"] === "lf" ? "lfo" : "audio")) : p.role;
      if (p.range) ranges[id] = p.range;
      if (p.high !== undefined) highs[id] = p.high;
    }
    for (const [id, x] of Object.entries(isRecord(patch.external) ? patch.external : {})) {
      if (!/^ext\.[a-z0-9_-]+$/i.test(id) || !isRecord(x) || typeof x.label !== "string" || !x.label.trim() ||
        !["audio", "cv", "gate", "trigger", "clock", "pulse", "lfo"].includes(x.type) ||
        (x.high !== undefined && (typeof x.high !== "number" || !Number.isFinite(x.high))) ||
        (x.range !== undefined && (!Array.isArray(x.range) || x.range.length !== 2 || !x.range.every(Number.isFinite) || x.range[0] > x.range[1]))) {
        invalid("Invalid external source " + id + ".");
        continue;
      }
      ext[id] = x;
      sourceType[id] = x.type;
      if (x.range) ranges[id] = x.range;
    }
    for (const [id, value] of Object.entries(s)) {
      const c = controls[id];
      if (!c) invalid("Unknown hardware control " + id + ".");
      else if (c.kind === "select" ? typeof value !== "string" || !Object.hasOwn(c.choices, value)
        : !Number.isFinite(value) || value < (c.min ?? 0) || value > (c.max ?? 100)) {
        invalid("Invalid value for " + describe(id) + ".");
      }
    }
    for (const cable of uses) {
      if (!isRecord(cable) || typeof cable.from !== "string" || typeof cable.to !== "string") {
        invalid("Each cable needs a source jack and a destination jack.");
        continue;
      }
      const { from, to } = cable;
      const a = ports[from];
      const b = ports[to];
      if ((!a && !ext[from]) || !b || from === to || a?.direction === "in" || b?.direction === "out") {
        issue("error", "direction", "Connect a physical output to an input. Check " + describe(from) + " → " + describe(to) + ".");
        continue;
      }
      if (occupied.has(from) || occupied.has(to)) {
        issue("error", "occupied", describe(occupied.has(from) ? from : to) + " has more than one plug. Use MULT for a split.");
        continue;
      }
      if (a?.bus && a.bus === b.bus) {
        issue("error", "passive-patch", "Use separate modules on each side of " + describe(from) + " → " + describe(to) + ".");
        continue;
      }
      occupied.add(from);
      occupied.add(to);
      cables.push({ from, to });
    }

    if (outputIds.length === 1 && !["mix.l", "mix.r"].includes(outputIds[0]) && occupied.has(outputIds[0])) {
      issue("error", "monitor-occupied", describe(outputIds[0]) + " already has a plug. Change the listen point or distribute this signal through a MULT.");
    }
    const src = Object.fromEntries(cables.map(c => [c.to, c.from]));
    const dest = Object.fromEntries(cables.map(c => [c.from, c.to]));
    const add = (from, to, kind, role, state = 2) => {
      edges.push({ from, to, kind, role, state });
    };
    const mult = Object.values(ports).filter(p => p.bus === "mult").map(p => p.id);
    const multInputs = mult.filter(id => src[id]);
    const multOutputs = mult.filter(id => dest[id]);
    if (multInputs.length > 1) issue("error", "mult-drivers", "MULT puts its four jacks in parallel. It can distribute one driver. Use active summing for multiple outputs.");
    if (multInputs.length === 1) {
      for (const target of multOutputs) add(multInputs[0], target, "internal", "signal");
    } else if (multOutputs.length) issue("warning", "mult-empty", "MULT outputs have no usable input driver.");

    const switchUsed = ["sh.a", "sh.b", "sh.c"].some(id => occupied.has(id));
    let switchInputs = [];
    if (switchUsed) {
      const combine = !src["sh.c"] && !dest["sh.a"] && !dest["sh.b"];
      const split = !dest["sh.c"] && !src["sh.a"] && !src["sh.b"];
      if (!combine && !split) issue("error", "switch-directions", "Electronic Switch needs A/B → C or C → A/B. The supplied directions can join driven outputs in a clock state.");
      else {
        switchInputs = combine ? ["sh.a", "sh.b"].filter(id => src[id]) : ["sh.c"].filter(id => src[id]);
        const switchOutputs = combine ? ["sh.c"] : ["sh.a", "sh.b"];
        for (const to of switchOutputs.filter(id => dest[id])) {
          for (const from of switchInputs) add(from, to, "internal", "signal", 1);
          add("sh.ext", to, "internal", "clock", 1);
        }
        if (!switchInputs.length) issue("warning", "switch-empty", "The Electronic Switch has no connected signal source.");
        else issue("note", "switch", combine ? "Electronic Switch alternates A and B into C on the S/H clock. An empty side gives an open interval."
          : "Electronic Switch alternates C to A and B on the S/H clock.");
      }
    }

    const replacements = [];
    for (const p of Object.values(ports).filter(p => p.direction === "in")) {
      const plugged = src[p.id];
      const state = p.slider ? gain(p.id) : 2;
      const normal = p.tracking && s[p.group + ".mode"] === "lf" ? undefined : p.normal;
      const normalState = p.tracking && s[p.group + ".mode"] === undefined ? 1 : 2;
      if (normal && (!plugged || p.insert === "sum" || p.insert === "uncertain")) {
        add(normal, p.id, "normal", p.role, Math.min(state, plugged && p.insert === "uncertain" ? 1 : normalState));
      }
      if (plugged) {
        add(plugged, p.id, "cable", p.role, state);
        if (normal) replacements.push({ input: p.id, normal, source: plugged, mode: p.insert ?? "replace" });
        if (p.uncertain) issue("warning", "ambiguous-jack", describe(p.id) + ". " + p.uncertain);
        if (p.tracking && s[p.group + ".mode"] === "lf") issue("warning", "lf-pitch", describe(p.id) + " is in LF mode. Use an attenuated FM input for a low-frequency oscillator.");
      }
      inputs[p.id] = plugged ?? normal;
    }
    for (const c of cables.filter(c => ports[c.to].direction === "io")) add(c.from, c.to, "cable", "signal");

    // Signal character can pass through a passive mult, switch, inverter, lag or attenuator.
    const passes = new Set(["vp.lag", "vp.inv1", "vp.inv2", "mix.f_tap", "mix.a_tap"]);
    for (let round = 0; round < Object.keys(ports).length; round++) {
      let changed = false;
      for (const id of [...mult, "sh.a", "sh.b", "sh.c", ...passes]) {
        let from = edges.filter(e => e.to === id && e.role !== "clock" && e.state > 0).map(e => e.from);
        if (passes.has(id)) from = processors[id].inputs.filter(p => !controls[p] || gain(p)).map(p => inputs[p]).filter(Boolean);
        const types = new Set(from.map(i => sourceType[i] ?? "signal"));
        let kind = types.size === 1 ? [...types][0] : "signal";
        if (id === "vp.lag" && temporal.has(kind)) kind = "cv";
        if (id.startsWith("vp.inv") && temporal.has(kind)) kind = "cv";
        if (sourceType[id] !== kind) {
          sourceType[id] = kind;
          changed = true;
        }
        if (from.length === 1 && (mult.includes(id) || ports[id]?.bus === "switch") && high(from[0]) !== undefined && highs[id] !== high(from[0])) {
          highs[id] = high(from[0]);
          changed = true;
        }
        if (from.length === 1 && (mult.includes(id) || ports[id]?.bus === "switch") && ranges[from[0]] && ranges[id] !== ranges[from[0]]) {
          ranges[id] = ranges[from[0]];
          changed = true;
        }
      }
      if (!changed) break;
    }
    const badTiming = new Set();
    const unverifiedTiming = new Set();
    for (const { from, to } of cables) {
      const target = ports[to];
      const voltage = ranges[from];
      const peak = high(from) ?? voltage?.[1];
      const type = sourceType[from] ?? "signal";
      const pair = describe(from) + " → " + describe(to);
      if (target.threshold !== undefined) {
        if (peak !== undefined && (target.strict ? peak <= target.threshold : peak < target.threshold)) {
          badTiming.add(to);
          issue("error", "threshold", pair + " cannot reach the documented " + (target.strict ? ">" : "") + target.threshold + " V threshold.");
        } else if (!temporal.has(type) || peak === undefined) {
          unverifiedTiming.add(to);
          issue("warning", "timing", pair + " needs suitable edges and a high " + (target.strict ? "above " : "around or above ") + target.threshold + " V. Verify at the jack.");
        }
      }
      if ((target.range && voltage && (voltage[0] < target.range[0] || voltage[1] > target.range[1])) ||
        (target.range && peak !== undefined && peak > target.range[1]) || (target.ceiling && peak !== undefined && peak > target.ceiling)) {
        issue("warning", "voltage", pair + " may exceed the documented input span. Verify the source excursion and attenuate before this jack as needed.");
      }
      if (target.role === "audio" && (H.ports[from]?.role === "osc" && s[H.ports[from].group + ".mode"] === "lf" || ["cv", "gate", "trigger", "clock", "lfo", "envelope", "stepped"].includes(type))) {
        issue("warning", "control-audio", pair + " carries a control or timing signal. Expect offsets, steps or clicks if it reaches the audio mix.");
      }
    }
    for (const e of edges) {
      if (e.kind !== "cable") continue;
      if (badTiming.has(e.to)) e.state = 0;
      else if (unverifiedTiming.has(e.to)) e.state = Math.min(e.state, 1);
    }

    const envelopeDrive = s["env.route"];
    const knownGate = patch.drive === "midi" ? 2 : patch.drive === "unknown" || patch.drive === undefined ? 1 : 0;
    const base = { "key.cv": knownGate, "key.gate": knownGate,
      "key.trig": s["key.repeat"] === "auto" ? 2 : knownGate,
      "key.upper": s["key.voice"] === "duo" ? knownGate : 0,
      "@manual": patch.drive === "manual" ? 2 : 0,
      "sh.int": src["sh.ext"] ? 0 : 2, "@minus": 2, "@plus": 2,
      "noise.out": gain("noise.level"), "lfo.ramp": 2, "lfo.square": 2,
      "lfo.delay": 1 };
    for (const eid of Object.keys(ext)) base[eid] = 2;
    // The routing switch selects lower S/H CLOCK or keyboard gate and trigger.
    // External lower and upper envelope jacks retain conditional status until bench-checked.
    const gateDeps = envelopeDrive === "clock" ? ["env.sh"] : envelopeDrive === "keyboard" ? ["env.gate", "env.trig"] : ["env.sh", "env.gate", "env.trig"];
    const uncertainEnv = envelopeDrive === undefined || gateDeps.some(id => src[id]) || (envelopeDrive === "clock" && src["sh.ext"]);
    add(src["sh.ext"] ? "sh.ext" : "sh.int", "@clock", "internal", "clock", src["sh.ext"] ? 1 : 2);

    const devices = { ...processors };
    devices["env.ar"] = { mode: "ar", inputs: gateDeps };
    devices["env.adsr"] = { mode: "adsr", inputs: [...gateDeps, "env.adsr_gate"] };
    for (const id of ["env.ar", "env.adsr"]) {
      add("@manual", id, "internal", "gate", base["@manual"]);
      for (const from of devices[id].inputs) {
        add(from, id, "internal", ports[from].role, uncertainEnv || from === "env.adsr_gate" ? 1 : 2);
      }
    }
    for (const p of Object.values(ports).filter(p => p.role === "osc")) {
      base[p.id] = 2;
      const mod = Object.values(ports).filter(q => q.group === p.group && modulation.has(q.role) && (q.role !== "pwm" || p.wave === "pulse"));
      for (const q of mod) add(q.id, p.id, "internal", q.role);
      if (s[p.group + ".sync"] === "on") {
        add("v1.saw", p.id, "internal", "sync");
      }
    }
    if (s["lfo.depth"] > 0 || src["lfo.ext"] || dest["lfo.delay"]) {
      issue("note", "delayed-vibrato", "Verify delayed vibrato with your controller and VIB DELAY/DEPTH settings. The documented delayed sine jack is modeled as a conditional source.");
    }
    for (const [id, d] of Object.entries(processors)) {
      for (const from of d.inputs) {
        let state = 2;
        if (d.mode === "stereo" && (from === "mix.sum" || from === "mix.verb")) state = gain(id === "mix.l" ? "mix.verb_l" : "mix.verb_r");
        if (d.mode === "stereo" && from === "mix.pan_in" && s["mix.pan"] === (id === "mix.l" ? 100 : 0)) state = 0;
        if (d.mode === "mixer" && occupied.has(from + "_tap")) state = 1;
        add(from, id, "internal", from === "sh.ext" ? "clock" : "signal", state);
      }
      for (const from of d.modulation ?? []) add(from, id, "internal", ports[from].role);
    }
    if (occupied.has("mix.f_tap") || occupied.has("mix.a_tap")) issue("warning", "mix-tap",
      "The post-attenuator jacks carry their fader signals. Verify whether the tapped channel also stays in the Mixer sum on your unit.");
    if (src["sh.ext"]) issue("note", "external-clock", "EXT CLK IN replaces the internal S/H clock. RATE no longer sets the sampling or switching rate.");
    if (src["sh.ext"] && envelopeDrive === "clock") issue("warning", "envelope-clock", "The lower envelope S/H CLOCK normal with EXT CLK IN patched requires hardware confirmation.");
    if (gateDeps.some(id => src[id])) issue("warning", "envelope-external",
      "Check both envelopes with your external timing source. In keyboard position, ADSR gate and trigger can have separate roles.");
    if (s["env.route"] === "keyboard" && src["env.sh"]) issue("warning", "ignored-clock", "The lower S/H CLOCK input is bypassed by the UP keyboard setting.");

    const incoming = Object.create(null);
    for (const e of edges) (incoming[e.to] ??= []).push(e);
    const strength = { ...base };
    const present = id => strength[id] ?? 0;
    for (let round = 0; round <= edges.length; round++) {
      let changed = false;
      for (const [id, list] of Object.entries(incoming)) {
        const as = list.map(e => Math.min(e.state, present(e.from)));
        const d = devices[id];
        let value = Math.max(base[id] ?? 0, ...as);
        if (d?.mode === "product" || d?.mode === "sample") value = Math.min(...as);
        if (d?.mode === "sum") value = Math.max(0, ...as.slice(0, d.inputs.length));
        if (d?.mode === "ar" || d?.mode === "adsr") {
          const gate = present("env.gate");
          const trig = present("env.trig");
          const clock = present("env.sh");
          const upper = Math.min(1, present("env.adsr_gate"));
          const keyed = d.mode === "ar" ? gate : Math.min(gate, trig);
          value = Math.max(base["@manual"], d.mode === "adsr" ? upper : 0,
            envelopeDrive === "clock" ? clock : envelopeDrive === "keyboard" ? keyed : Math.min(1, Math.max(clock, keyed)));
          if (uncertainEnv && !base["@manual"]) value = Math.min(value, 1);
        }
        if (d?.mode === "vca") {
          const audio = Math.max(...as.slice(0, d.inputs.length));
          const offset = gain("amp.gain");
          const cv = d.modulation.map(i => {
            const source = inputs[i];
            if (ranges[source]?.[1] <= 0 && !offset) return 0;
            const n = present(i);
            return source && sourceType[source] !== "envelope" && sourceType[source] !== "gate" && !offset ? Math.min(n, 1) : n;
          });
          value = Math.min(audio, Math.max(offset, ...cv));
        }
        if (d?.mode === "copy" && id === "follow.pre" && s["follow.gain"] === undefined) value = Math.min(1, value);
        if (d?.mode === "osc" && id === "lfo.delay") value = Math.min(1, value);
        if (d?.mode === "sum" && id === "f.out" && (s["f.res"] === undefined || s["f.res"] >= 95)) value = Math.max(value, 1);
        if (value > present(id)) {
          strength[id] = value;
          changed = true;
        }
      }
      if (!changed) break;
    }

    const isUsable = e => e.state > 0 && present(e.from) > 0 && present(e.to) > 0;
    const reached = new Set();
    const follow = id => {
      if (reached.has(id)) return;
      reached.add(id);
      for (const e of incoming[id] ?? []) if (isUsable(e)) follow(e.from);
    };
    outputIds.filter(present).forEach(follow);
    const cycles = feedback(edges.filter(e => e.state > 0));
    for (const ids of cycles) issue("warning", "feedback", "Possible feedback through " + ids.map(describe).join(" → ") + ". Gain, phase and stability need hardware observation.");
    const out = Math.max(...outputIds.map(present));
    if (!out) {
      issue("warning", "no-output", "No active path to the selected listen point. Check the VCF input mix, VCA gain or timing, Mixer faders and PAN return.");
      if ((present("amp.f") || present("amp.ring")) && !present("amp.out")) {
        issue("note", "vca-closed", "Signal reaches the VCA audio inputs. Its gain path is closed. Check INITIAL GAIN and the AR or ADSR control fader and timing.");
      }
    }
    else if (out === 1) issue("note", "conditional-output", "The output path depends on unknown settings, uncertain timing, feedback, or filter ringing.");

    const links = edges.filter(e => e.kind === "cable" || e.kind === "normal").map(e => ({
      ...e, active: isUsable(e), audible: isUsable(e) && reached.has(e.to),
      type: sourceType[e.from] ?? "signal", level: controls[e.to]?.kind === "slider" ? s[e.to] : undefined
    }));
    const tweaks = [];
    for (const line of links.filter(e => e.kind === "cable")) {
      if (line.state === 0) why[line.to] = s[line.to] === 0 ? "Cable is installed. Its input fader is at minimum." : "Cable is installed. The timing threshold is unmet.";
      else if (!line.active) why[line.to] = "Cable is installed. This path has no modeled active signal.";
      else if (!line.audible) why[line.to] = "Signal is available here. The current graph has no active downstream path to the selected listen point.";
    }
    const modulationRoutes = links.filter(e => e.audible && modulation.has(e.role));
    for (const e of modulationRoutes) {
      const source = describe(e.from);
      const target = describe(e.to);
      const setting = e.level === undefined ? (controls[e.to] ? "fader position unknown" : "no input attenuator") : e.level + "% of travel";
      let explanation = upstreamEffects[e.role];
      if (e.role === "pitch" && e.from === "key.cv" && ports[e.to]?.tracking) continue;
      if (e.role === "pitch" && (sourceType[e.from] === "audio" || (ports[e.from]?.role === "osc" && s[ports[e.from].group + ".mode"] === "audio"))) {
        explanation = "Audio-rate pitch modulation can add sidebands and move perceived pitch. Start with this FM slider near minimum.";
      }
      if (e.role === "pwm") explanation += " Manufacturer sensitivity is 10 duty points per volt at the PWM input specification. Panel travel does not establish effective volts.";
      if (controls[e.to]) tweaks.push({ label: target, text: "Change this fader first to hear the contribution from " + source + ". " + explanation });
      why[e.to] ??= source + " · " + setting + ". " + explanation;
    }
    if (reached.has("sh.out")) {
      const sampling = inputs["sh.in"];
      why["sh.out"] = sampling === "noise.out" ? "Samples noise and holds each value until the next clock edge. Steps are unquantized." :
        "Samples " + describe(sampling ?? "the input") + " at clock edges. The result depends on the phase and rate relationship.";
      tweaks.push({ label: src["sh.ext"] ? "External clock rate" : "S/H RATE",
        text: "Change step spacing at the clock source. S/H LEVEL changes the input swing before sampling." });
    }
    if (reached.has("vp.lag")) {
      why["vp.lag"] = "Lag rounds voltage transitions from " + describe(inputs["vp.in7"]) + ". Faster modulation softens first.";
      tweaks.push({ label: "Voltage Processor · Increase lag time", text: "Move toward more lag until the edges round off. Shorten lag to recover sharper transitions." });
    }
    if (reached.has("vp.inv1")) why["vp.inv1"] = "The top inverter sums active inputs and flips the polarity of the sum. Input 4's fader controls the plugged signal if a cable replaces KYBD CV.";
    if (reached.has("f.out")) {
      why["f.out"] = "The " + (s["f.mode"] ?? "selected") + " low-pass takes the sum of the five AUDIO faders. Cutoff sets the harmonic ceiling and resonance emphasizes frequencies near it.";
      tweaks.push({ label: "VCF · Initial filter frequency", text: "Lower the cutoff to hear upper harmonics drop away. Raise RESONANCE gradually to hear the cutoff emphasized." });
    }
    if (reached.has("env.adsr")) {
      why["env.adsr"] = "Attack rises to a peak, decay falls toward SUS LEVEL, and release controls the tail after the gate. The same envelope can move the filter and open the exponential VCA input at different depths.";
      tweaks.push({ label: "ADSR · Decay and SUS LEVEL", text: "Shorten decay and lower sustain for a transient. Raise sustain to keep the envelope higher during a held gate." });
    }
    if (reached.has("env.ar")) why["env.ar"] = "AR rises across ATTACK and falls across RELEASE when the gate ends. Its normalled VCA destination is the linear input.";
    if (reached.has("ring.out")) {
      why["ring.out"] = "Multiplies its two inputs. Audio-rate tones create sum and difference components, including combinations of harmonics." +
        (s["ring.mode"] === "dc" ? " DC mode allows a slow or offset control signal on the VCO 1 side to scale the other signal." : " AUDIO is the usual setting for two audio sources.");
      tweaks.push({ label: "Ring Modulator · VCO 2 frequency", text: "Move the second oscillator against VCO 1 and listen to the difference components shift with the tuning." });
    }
    if (reached.has("mix.f") && inputs["mix.f"] === "f.out") {
      issue("note", "vca-bypass", "Mixer AUDIO · VCF is audible independently of the VCA. Lower its fader to hear the shaped VCA path on its own.");
    }
    if (out && reached.has("amp.out") && s["amp.gain"] > 0) issue("note", "vca-offset", "VCA INITIAL GAIN can pass a continuous bed even with envelope controls closed.");
    const audioPaths = [];
    function trace(id, path) {
      if (path.includes(id) || audioPaths.length >= 32) return;
      const chain = [id, ...path];
      const up = (incoming[id] ?? []).filter(e => isUsable(e) && !modulation.has(e.role) && !["clock", "gate", "trigger", "sync"].includes(e.role));
      if (!up.length) audioPaths.push(chain);
      else for (const e of up) trace(e.from, chain);
    }
    for (const id of outputIds.filter(present)) trace(id, []);
    if (audioPaths.length === 32) issue("note", "path-limit", "Showing up to 32 paths to the listen point.");
    return { issues, cables, links, replacements, output: out, reached: [...reached], strength, why,
      tweaks, audioPaths, external: ext, cycles };
  }

  function feedback(edges) {
    const adjacency = new Map();
    for (const { from, to } of edges) {
      if (!adjacency.has(from)) adjacency.set(from, []);
      adjacency.get(from).push(to);
    }
    const found = [];
    const seen = new Set();
    const stack = [];
    const signatures = new Set();
    function visit(id) {
      const index = stack.indexOf(id);
      if (index >= 0) {
        const loop = stack.slice(index);
        const signature = [...loop].sort().join("|");
        if (!signatures.has(signature)) {
          signatures.add(signature);
          found.push([...loop, id]);
        }
        return;
      }
      if (seen.has(id)) return;
      seen.add(id);
      stack.push(id);
      for (const next of adjacency.get(id) ?? []) visit(next);
      stack.pop();
    }
    for (const id of adjacency.keys()) visit(id);
    return found;
  }

  function compare(before, after) {
    const a = analyze(before);
    const b = analyze(after);
    if ([...a.issues, ...b.issues].some(i => i.level === "error")) throw new Error("Both patches must pass structural validation before comparison.");
    const key = e => e.from + " → " + e.to;
    const prior = new Set(a.cables.map(key));
    const next = new Set(b.cables.map(key));
    const from = before.settings;
    const to = after.settings;
    return {
      remove: a.cables.filter(e => !next.has(key(e))), add: b.cables.filter(e => !prior.has(key(e))),
      controls: [...new Set([...Object.keys(from), ...Object.keys(to)])].filter(id => from[id] !== to[id])
        .map(id => ({ id, from: from[id], to: to[id] })),
      drive: before.drive === after.drive ? undefined : [before.drive, after.drive],
      monitor: (before.monitor ?? "main") === (after.monitor ?? "main") ? undefined : [before.monitor ?? "main", after.monitor ?? "main"],
      normals: b.replacements.filter(r => r.mode === "replace" && !a.replacements.some(p => p.input === r.input)),
      restored: a.replacements.filter(r => r.mode === "replace" && !b.replacements.some(p => p.input === r.input)),
      external: [...new Set([...Object.keys(a.external), ...Object.keys(b.external)])].filter(id => {
        const current = a.external[id];
        const next = b.external[id];
        return ["label", "type", "high", "range"].some(key => JSON.stringify(current?.[key]) !== JSON.stringify(next?.[key]));
      }).map(id => ({ id, from: a.external[id], to: b.external[id] }))
    };
  }

  function depth(volts, target, width = 50) {
    if (!Number.isFinite(volts) || volts < 0 || !Number.isFinite(width) || width < 10 || width > 90) throw new Error("Enter a nonnegative excursion in volts and a pulse width from 10 to 90%.");
    if (target === "pwm") {
      return { value: (volts * 10).toFixed(1) + " duty points peak", note: "Nominal change from the documented 1 V/10% sensitivity. If this pushes the duty cycle toward an endpoint, listen for narrowing or loss of pulse. " +
        (volts > 5 ? "The entered excursion exceeds the ±5 V published PWM CV span." :
          (width - volts * 10 < 10 || width + volts * 10 > 90 ? "The estimate extends beyond the panel’s 10–90% width scale." : "Actual excursion depends on the signal and the PWM fader.")) };
    }
    if (target !== "pitch") throw new Error("Unknown modulation-depth target.");
    return { value: (1200 * volts).toFixed(1) + " cents peak", note: "Use this estimate for an effective excursion at a calibrated 1 V/oct pitch summing point. FM fader position alone does not give that voltage." };
  }

  const api = { analyze, compare, depth, monitorPoints };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Analysis2600 = api;
})(globalThis);
