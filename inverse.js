"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const A = cli ? require("./analysis.js") : root.Analysis2600;
  const C = cli ? require("./compiler.js") : root.Compiler2600;
  const F = cli ? require("./audio-features.js") : root.Audio2600;
  const { clamp } = F;
  const waves = { sine: "sine", tri: "triangle", saw: "saw", pulse: "pulse", noise: "noise", ring: "ring mod" };
  const families = [["sine"], ["tri"], ["saw"], ["pulse"], ["noise"], ["ring"]];
  const terms = {
    pitch: "vibrato", color: "filter sweep", duty: "PWM", amplitude: "tremolo",
    pitchStep: "stepped pitch", colorStep: "stepped cutoff", pitchEnv: "pitch envelope"
  };
  const cents = (a, b) => a && b ? 1200 * Math.log2(a / b) : null;
  const octaves = (a, b) => a > 0 && b > 0 ? Math.abs(Math.log2(a / b)) : null;
  const near = (v, scale) => Math.min(1, Math.abs(v) / scale);
  const average = values => values.length ? values.reduce((sum, x) => sum + x, 0) / values.length : null;
  const balance = parts => {
    const active = parts.filter(x => Number.isFinite(x[0]));
    const weight = active.reduce((sum, x) => sum + x[1], 0);
    return weight ? active.reduce((sum, x) => sum + x[0] * x[1], 0) / weight : 0;
  };
  function distance(a, b) {
    const pairs = a.map((x, i) => [x, b[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    const sx = pairs.reduce((s, [x]) => s + x, 0), sy = pairs.reduce((s, [, y]) => s + y, 0);
    if (sx <= 0 || sy <= 0 || pairs.length < 2) return null;
    return Math.sqrt(.5 * pairs.reduce((s, [x, y]) => s + (Math.sqrt(x / sx) - Math.sqrt(y / sy)) ** 2, 0));
  }

  function performance(f) {
    const continuous = f.notes.length === 1 && f.notes[0].truncatedStart && f.notes[0].truncatedEnd;
    if (continuous) return "drone";
    if (f.periodShare < .28 && f.eventDuration < .7) return "percussion";
    if ((f.attack ?? 0) > .14) return "pad";
    if (f.eventDuration < .52 && (f.sustain < .66 || (f.release ?? 0) < .09)) return "pluck";
    return f.pitch && f.pitch < 150 ? "bass" : "lead";
  }

  function feasibility(f) {
    const notices = [];
    const add = (level, title, text) => notices.push({ level, title, text });
    const stereo = f.selection?.stereo;
    if (stereo && stereo.correlation < .78) add("limit", "Independent stereo information",
      "The two channels differ substantially. The ranking uses channel " + f.selection.channel +
      ". One internal voice, PAN and onboard reverb cannot reproduce independent left/right performances or arbitrary stereo effects.");
    else if (f.channels > 2) add("limit", "Multichannel recording",
      "The ranking uses one channel. The 2600 has a stereo output and cannot reconstruct a multichannel mix.");
    if (f.competing >= .22) add("limit", "Overlapping or inharmonic components",
      "Strong partials fit more than one harmonic pattern. A fixed-interval oscillator layer, ring modulation and an actual chord can be ambiguous here. Independent voices with separate envelopes exceed this single-patch search.");
    if (f.pitch && f.harmonics[0] < .055 && f.dominantPartial > f.pitch * 1.7) add("caution", "Weak or missing fundamental",
      "The dominant period can be a shared subharmonic. Use the strongest partial and the sound by ear when deciding which oscillator to tune.");
    if (f.periodShare < .38 && (f.peakDensity > 10 || f.offGrid > .35)) add("caution", "Pitch is weak or ambiguous",
      "Noise, short transients, FM, multiple notes or a recorded source can all cause this. Treat pitch and oscillator assignments as uncertain.");
    if (f.periodShare < .32 && f.notes.length >= 3 && f.colorSpan > .62) add("limit", "Changing source or layered material",
      "The excerpt contains several events with changing spectral shape and little stable pitch. A single 2600 patch can approximate an isolated event or texture. It cannot replay these changing sources or a recorded mix.");
    if (f.clipped || f.overFullScale) add("caution", "Possible recording overload",
      "Full-scale peaks or plateaus can contribute harmonics and apparent compression. The clip alone cannot identify where that coloration came from. Use an unclipped take for a cleaner inference.");
    if (f.attack === null || f.release === null) add("caution", "Envelope is partly outside the selection",
      "At least one edge cannot be estimated. Include silence before the note and after it if envelope timing matters.");
    if (f.pitchSpan > 260 && f.notes.length > 1) add("caution", "Performance contributes to the pitch changes",
      "Recreate the sequence of notes or gates separately. The patch sheet describes the voice and its modulation.");
    if (f.offGrid > .21 && f.periodShare >= .38) add("caution", "Off-harmonic energy",
      "Ring modulation, FM, a second source and recording processing can produce similar partials. Compare the candidate mechanisms on the synth.");
    if (f.bandwidth < 5400) add("caution", "Limited recording bandwidth", "High-frequency detail outside the measured band is excluded from interpretation.");
    if (!notices.some(x => x.level === "limit")) add("info", "Scope of fidelity",
      "The 2600 can approximate oscillator and noise voices, contours, and modulation. Recorded speech, acoustic attacks, arbitrary delay patterns, and complete productions cannot be recalled as samples or rebuilt faithfully by a single patch.");
    return notices;
  }

  function signatures(f) {
    const m = f.motion;
    return {
      pitch: m.pitch.rate && m.pitch.spread > 19 ? Math.min(.94, m.pitch.periodicity) : 0,
      color: m.color.rate && m.color.spread > .12 ? Math.min(.94, m.color.periodicity) : 0,
      duty: m.duty.rate && m.duty.spread > .06 ? Math.min(.94, m.duty.periodicity) : 0,
      amplitude: m.amplitude.rate && m.amplitude.spread > 2.2 ? Math.min(.94, m.amplitude.periodicity) : 0,
      pitchStep: m.pitch.steps >= 3 && !m.pitch.rate && f.notes.length < 3 ? Math.min(.93, .41 + .12 * m.pitch.steps) : 0,
      pitchEnv: f.pitchAttack >= 42 && !m.pitch.rate && m.pitch.steps < 3 ? Math.min(.90, f.pitchAttack / 180 + .32) : 0,
      colorStep: m.color.steps >= 3 && !m.color.rate && f.notes.length < 3 ? Math.min(.93, .41 + .12 * m.color.steps) : 0
    };
  }

  function proposalSpecs(f) {
    const style = performance(f);
    const evidence = signatures(f);
    const observed = Object.entries(evidence).filter(([, v]) => v > .42).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    const alternatives = [...families];
    if (f.periodShare > .38 && (!f.harmonics[0] || f.offGrid > .035 || f.flatness > .06)) {
      alternatives.push(["saw", "noise"], ["sine", "noise"]);
    }
    const specs = [];
    for (const voice of alternatives) {
      const usable = observed.filter(key => key !== "duty" || voice.includes("pulse"))
        .filter(key => key !== "pitchEnv" || style !== "drone")
        .filter(key => !["pitch", "pitchStep", "pitchEnv"].includes(key) || voice[0] !== "noise");
      const combos = [[], ...usable.map(x => [x])];
      if (usable.length > 1 && !usable.slice(0, 2).every(key => key.endsWith("Step"))) combos.push(usable.slice(0, 2));
      for (const motion of combos) specs.push({ voice, style, motion, mechanism: voice[0] === "ring" ? "ring" : "plain" });
    }
    if (f.competing >= .22 && f.coincident) specs.push({ voice: ["saw", "pulse"], style, motion: [], mechanism: "interval" });
    if (f.periodShare >= .22 || f.tonalEnergy >= .32) {
      specs.push({ voice: ["sine"], style, motion: [], mechanism: "fm" },
        { voice: ["saw"], style, motion: [], mechanism: "fm" },
        { voice: ["saw"], style, motion: [], mechanism: "sync" });
      if (f.offGrid > .025 || evidence.amplitude > .42) specs.push({ voice: ["saw"], style, motion: [], mechanism: "detune" });
    }
    if (style === "drone") {
      // A clip that starts and ends inside a note has no evidence about its gate.
      const held = specs.filter(s => ["plain", "interval"].includes(s.mechanism));
      specs.push(...held.map(s => ({ ...s, style: s.voice[0] === "noise" ? "percussion" : "lead" })));
    }
    const envelopeColor = style !== "drone" && f.colorSpan > .11 && (f.amplitudeColor ?? 0) > .35;
    return specs.map(spec => ({ ...spec, envelopeColor }));
  }

  function description(spec, f) {
    const { voice, style, motion, mechanism, envelopeColor } = spec;
    let suffix = motion.map(m => terms[m]);
    if (mechanism === "fm") suffix.push("audio-rate FM");
    if (mechanism === "sync") suffix.push("hard sync");
    if (mechanism === "detune") suffix.push("detuned");
    if (envelopeColor) suffix.push("filter envelope");
    if (motion.some(m => m.endsWith("Step")) && f.motion[motion.includes("pitchStep") ? "pitch" : "color"].stepRate < 2) {
      suffix = ["slow", ...suffix];
    }
    return voice.map(w => waves[w]).join(" ") + " " + style + (suffix.length ? " with " + suffix.join(" and ") : "");
  }

  function topology(patch, report) {
    const live = report.links.filter(e => e.audible);
    const s = patch.settings;
    const lfo = e => e.from.startsWith("lfo.") || s[e.from.split(".")[0] + ".mode"] === "lf";
    const stepped = e => ["sh.out", "vp.lag"].includes(e.from);
    const audioRate = e => H.ports[e.from]?.role === "osc" && !lfo(e);
    const voice = live.filter(e => H.filterAudio.includes(e.to)).map(e => ({ id: e.from, wave: H.ports[e.from]?.wave ??
      (e.from === "noise.out" ? "noise" : e.from === "ring.out" ? "ring" : "unknown"), control: e.to }));
    return {
      voice,
      pulse: voice.filter(v => v.wave === "pulse").map(v => v.id.split(".")[0]),
      pitchEnv: live.find(e => e.role === "pitch" && e.from === "env.adsr"),
      vibrato: live.find(e => e.role === "pitch" && lfo(e)),
      pwm: live.find(e => e.role === "pwm"),
      tremolo: live.find(e => e.role === "vca" && lfo(e)),
      sweep: live.find(e => e.role === "cutoff" && lfo(e)),
      pitchStep: live.find(e => e.role === "pitch" && stepped(e)),
      colorStep: live.find(e => e.role === "cutoff" && stepped(e)),
      fm: live.find(e => e.role === "pitch" && audioRate(e)),
      hardSync: ["v2", "v3"].some(v => s[v + ".sync"] === "on" && voice.some(x => x.id.startsWith(v + "."))),
      filterEnv: live.find(e => e.role === "cutoff" && e.from === "env.adsr"),
      adsr: live.some(e => e.role === "vca" && e.from === "env.adsr"),
      ar: live.some(e => e.role === "vca" && e.from === "env.ar"),
      filter: report.reached.includes("f.out")
    };
  }

  function harmonicPower(wave, n, width) {
    if (wave === "sine") return n === 1 ? 1 : 0;
    if (wave === "tri") return n % 2 ? 1 / n ** 4 : 0;
    if (wave === "pulse") return Math.sin(Math.PI * n * width) ** 2 / n ** 2;
    return wave === "saw" || wave === "ring" ? 1 / n ** 2 : 0;
  }

  function scoreProxy(f, patch, spec, path) {
    const s = patch.settings;
    const obs = signatures(f);
    // Virtual response in harmonic units. Panel position is only an audition anchor.
    const relativeCutoff = 2 ** (s["f.cutoff"] / 15 - .3);
    const bump = s["f.res"] / 100;
    const spectrum = Array.from({ length: 12 }, (_, i) => {
      const n = i + 1;
      let signal = 0;
      for (const v of path.voice) {
        const group = v.id.split(".")[0];
        const width = (s[group + ".width"] ?? 50) / 100;
        const energy = (s[v.control] / 65) ** 2;
        const travel = path.pwm && path.pwm.to.startsWith(group + ".") ? Math.min(.22, s[path.pwm.to] / 100) : 0;
        const positions = travel ? [width - travel * .7, width, width + travel * .7] : [width];
        let power = average(positions.map(duty => harmonicPower(v.wave, n, clamp(duty, .10, .90))));
        if (path.fm && v.wave !== "noise") power = .68 * power + .32 / (1 + .75 * (n - 2) ** 2);
        if (path.hardSync) power *= n === 1 ? .8 : 1 + .55 * Math.cos(n * Math.PI / 3) ** 2;
        if (v.wave === "noise" && path.voice.length > 1) power = .014;
        signal += energy * power;
      }
      const lowpass = 1 / (1 + (n / relativeCutoff) ** 8);
      const resonance = 1 + bump ** 2 * 2.5 * Math.exp(-.5 * (Math.log2(n / relativeCutoff) / .35) ** 2);
      return signal * lowpass * resonance;
    });
    const harmonic = f.periodShare > .26 ? distance(f.harmonics, spectrum) : null;
    const hasNoise = path.voice.some(v => v.wave === "noise");
    const noiseOnly = path.voice.every(v => v.wave === "noise");
    const predictedPeriod = noiseOnly ? .04 : spec.mechanism === "interval" ? .82 : path.fm || spec.mechanism === "ring" ? .61 :
      spec.mechanism === "detune" ? .78 : hasNoise ? .81 : .97;
    const predictedOffGrid = noiseOnly ? null : spec.mechanism === "ring" ? .38 : path.fm ? .12 + s[path.fm.to] / 75 :
      spec.mechanism === "detune" || spec.mechanism === "interval" ? .13 : hasNoise ? .075 : .016;
    const shapePenalty = balance([[harmonic, spec.mechanism === "interval" ? .35 : (path.fm || spec.mechanism === "ring") ? .9 : 2.3],
      [near(f.periodShare - predictedPeriod, .9), 1.45],
      [f.offGrid === null || predictedOffGrid === null ? null : near(f.offGrid - predictedOffGrid, .55), 1.4],
      [f.competing >= .22 ? (spec.mechanism === "interval" ? 0 : spec.mechanism === "ring" || path.fm ? .32 : .76) : null, 1.75]]);
    const envOn = path.adsr || path.ar;
    const virtualAttack = envOn ? .014 + 1.15 * (s["env.adsr_a"] / 100) ** 2.25 : null;
    const virtualRelease = envOn ? .035 + 1.9 * (s["env.adsr_r"] / 100) ** 2.05 : null;
    const envSustain = envOn ? .19 + .76 * (s["env.adsr_s"] / 100) : .96;
    const attackLoss = f.attack !== null && virtualAttack !== null ? near(octaves(f.attack + .026, virtualAttack + .026), 4) : null;
    const releaseLoss = f.release !== null && virtualRelease !== null ? near(octaves(f.release + .026, virtualRelease + .026), 4) : null;
    const envelope = balance([[attackLoss, 1], [releaseLoss, .9], [near(f.sustain - envSustain, .8), 1], [envOn === (spec.style !== "drone") ? 0 : 1, .8]]);
    const predicted = { pitch: path.vibrato ? .77 : 0, color: path.sweep ? .77 : path.pwm ? .17 : 0,
      duty: path.pwm ? .8 : 0, amplitude: path.tremolo ? .78 : spec.mechanism === "detune" ? .5 : 0,
      pitchStep: path.pitchStep ? .78 : 0, pitchEnv: path.pitchEnv ? .78 : 0, colorStep: path.colorStep ? .78 : 0 };
    const pitchMotion = balance([[near(obs.pitch - predicted.pitch, 1), 1.4], [near(obs.pitchStep - predicted.pitchStep, 1), 1.3], [near(obs.pitchEnv - predicted.pitchEnv, 1), 1.2]]);
    const timbreMotion = balance([
      [near(obs.color - predicted.color, 1), 1.1], [near(obs.duty - predicted.duty, 1), 1.3],
      [near(obs.colorStep - predicted.colorStep, 1), 1.3], [near(obs.amplitude - predicted.amplitude, 1), 1],
      [f.attack === null ? null : near((spec.envelopeColor ? .46 : .11) - (s[path.filterEnv?.to] ?? 0) / 100, .55), .55]
    ]);
    // Missing amplitude envelopes and very short events produce less modulation evidence.
    const activeMotion = Math.max(...Object.values(obs), ...Object.values(predicted));
    const unpitchedTimbre = noiseOnly ? near(octaves(f.centroid, 100 + 2600 * (s["f.cutoff"] / 100) ** 1.55) ?? 0, 4) : null;
    const timbre = balance([[shapePenalty, 2.6], [unpitchedTimbre, 1]]);
    const dataMismatch = balance([[timbre, 4.2], [envelope, 1.4], [pitchMotion, 2.5 * activeMotion], [timbreMotion, 2.75 * activeMotion]]);
    const complexity = patch.cables.length * .40 + (path.fm || path.hardSync || spec.mechanism === "ring" ? 1.25 : 0) +
      (hasNoise && !noiseOnly ? .9 : 0) + spec.motion.length * .38 + Math.max(0, 24 - s["f.cutoff"]) * .04;
    return { loss: dataMismatch * 100 + complexity, harmonic: timbre, envelope, pitchMotion, timbreMotion };
  }

  function bounded(id, value) {
    const c = H.controls[id];
    return clamp(Math.round(value), c.min ?? 0, c.max ?? 100);
  }

  function tuneProxy(f, patch, spec, path) {
    const s = patch.settings;
    if (path.adsr) {
      if (f.attack !== null) s["env.adsr_a"] = bounded("env.adsr_a", 100 * (Math.max(0, f.attack - .014) / 1.15) ** (1 / 2.25));
      if (f.release !== null) s["env.adsr_r"] = bounded("env.adsr_r", 100 * (Math.max(0, f.release - .035) / 1.9) ** (1 / 2.05));
      if (f.eventDuration > .16) s["env.adsr_s"] = bounded("env.adsr_s", (f.sustain - .19) / .76 * 100);
      if (f.eventDuration < .65 && f.sustain < .7) s["env.adsr_d"] = bounded("env.adsr_d", Math.max(6, 65 * Math.sqrt(f.eventDuration) - 7));
    }
    if (path.filterEnv) s[path.filterEnv.to] = spec.envelopeColor ? 43 : f.colorSpan < .1 ? 4 : 15;
    const knobs = new Map([["f.cutoff", [12, 24, 36, 48, 63, 78, 92]], ["f.res", [8, 25, 49, 72]]]);
    for (const module of path.pulse) knobs.set(module + ".width", [19, 27, 35, 43, 50]);
    if (path.fm) knobs.set(path.fm.to, [2, 5, 10, 18, 25]);
    if (path.voice.some(v => v.wave === "noise") && path.voice.length > 1) {
      knobs.set(path.voice.find(v => v.wave === "noise").control, [9, 16, 24, 37]);
    }
    const depth = (link, range, value) => {
      if (link) s[link.to] = bounded(link.to, clamp(value, range[0], range[1]));
    };
    depth(path.pitchEnv, [2, 16], (f.pitchAttack ?? 0) / 24);
    depth(path.vibrato, [2, 18], f.motion.pitch.spread / 9);
    depth(path.pitchStep, [2, 18], f.motion.pitch.spread / 27);
    depth(path.sweep, [7, 43], f.motion.color.spread * 32);
    depth(path.colorStep, [7, 43], f.motion.color.spread * 32);
    depth(path.pwm, [5, 26], f.motion.duty.spread * 110);
    depth(path.tremolo, [3, 24], f.motion.amplitude.spread * 2.1);
    for (const [link, key] of [[path.vibrato, "pitch"], [path.sweep, "color"], [path.pwm, "duty"], [path.tremolo, "amplitude"]]) {
      const hz = f.motion[key].rate;
      if (!link || !hz) continue;
      const knob = link.from.startsWith("lfo.") ? "lfo.speed" : link.from.split(".")[0] + ".coarse";
      if (H.controls[knob]) s[knob] = bounded(knob, 37 + 21 * Math.log10(hz));
    }
    if (path.pitchStep || path.colorStep) {
      const hz = f.motion[path.pitchStep ? "pitch" : "color"].stepRate;
      if (hz) s["sh.rate"] = bounded("sh.rate", 29 + 22 * Math.log10(hz));
    }

    let best = scoreProxy(f, patch, spec, path);
    for (const [id, choices] of knobs) {
      let value = s[id];
      for (const v of choices) {
        s[id] = v;
        const trial = scoreProxy(f, patch, spec, path);
        if (trial.loss < best.loss - .12) {
          best = trial;
          value = v;
        }
      }
      s[id] = value;
    }
    return best;
  }

  function labelFor(spec, f) {
    const base = spec.voice.map(w => waves[w]).join(" + ");
    const names = [...spec.motion.map(key => terms[key])];
    if (spec.mechanism === "fm") names.unshift("audio-rate FM");
    if (spec.mechanism === "sync") names.unshift("hard sync");
    if (spec.mechanism === "detune") names.unshift("detuned pair");
    if (spec.mechanism === "interval") names.unshift("fixed oscillator interval");
    if (spec.envelopeColor) names.push("cutoff envelope");
    const pitch = f.periodShare > .5 && f.pitch && f.competing < .22 && f.harmonics[0] > .055 ? F.noteName(f.pitch) : null;
    return base[0].toUpperCase() + base.slice(1) + " " + spec.style +
      (names.length ? " · " + names.join(", ") : "") + (pitch ? " · around " + pitch : "");
  }

  function explanation(f, spec, path) {
    const why = [];
    if (path.voice[0]?.wave === "noise") why.push("The noise source feeds the filter to shape aperiodic energy.");
    else if (spec.mechanism === "ring") why.push("The normalled saw and sine are multiplied. Their moving sum and difference components can approximate off-harmonic partials.");
    else if (path.fm) why.push("An audio-rate oscillator enters the carrier’s FM input. The depth fader adds sidebands and can shift perceived pitch.");
    else if (path.hardSync) why.push("VCO 1 resets the sounding oscillator. Vary the synced oscillator’s tuning to move the pattern of harmonics.");
    else if (spec.mechanism === "interval") why.push("Two oscillators share the envelope and filter. Tune them to the two measured harmonic families to approximate a fixed-interval layer.");
    else if (spec.mechanism === "detune") why.push("Two tracked oscillators share the filter. Fine tuning sets the beat between them.");
    else why.push("The selected waveform feeds an allocated VCF audio input. Its relative harmonics and the low-pass setting account for the measured spectral shape.");
    if (path.filterEnv && spec.envelopeColor) why.push("ADSR opens the filter as the note attacks, following the measured association between brightness and level.");
    if (path.pitchEnv) why.push("ADSR enters an attenuated FM input. The higher pitch near note onset falls as the envelope decays.");
    if (path.vibrato) why.push("The low-frequency signal enters pitch FM to reproduce periodic pitch motion.");
    if (path.tremolo) why.push("The low-frequency signal feeds linear VCA control to approximate periodic level change.");
    if (path.pwm) why.push("The LF signal varies pulse width, redistributing even and odd harmonics while the note stays near one pitch.");
    if (path.sweep) why.push("An LFO drives a VCF control input to move brightness over time.");
    if (path.pitchStep || path.colorStep) why.push("Sample & Hold supplies unquantized plateaus through its destination fader. The particular step sequence will vary.");
    return why;
  }

  function search(f, budget = 8) {
    if (!Number.isInteger(budget) || budget < 0 || budget > 20) throw new Error("Cable budget must be a whole number from 0 to 20.");
    const results = [];
    let evaluated = 0;
    for (const spec of proposalSpecs(f)) {
      let variants;
      try {
        variants = C.compile(description(spec, f), budget);
      } catch (error) {
        if (error.message.startsWith("No modeled topology")) continue;
        throw error;
      }
      for (const patch of variants) {
        const path = topology(patch, A.analyze(patch));
        const score = tuneProxy(f, patch, spec, path);
        const check = A.analyze(patch);
        if (check.output !== 2 || check.cycles.length || check.issues.some(i => i.level === "error")) continue;
        evaluated++;
        patch.name = labelFor(spec, f);
        const listening = spec.mechanism === "interval" && f.coincident ?
          "At one held reference MIDI note, tune the two sounding oscillators independently to roughly " +
            f.coincident.map(v => v.toFixed(1) + " Hz").join(" and ") + ". Both will then track the same gate and pitch changes." :
          f.pitch && f.periodShare >= .48 && f.competing < .22 && f.harmonics[0] > .055 ?
          "Tune the main voice by ear to about " + f.pitch.toFixed(1) + " Hz (" + F.noteName(f.pitch) + ") during the reference note. For FM, ring modulation or sync, tune the primary oscillator with the other contribution reduced first." :
          "Compare the sound over the same note, gate or hit duration. If the reference is partly unpitched, tune by ear to its strongest stable region.";
        patch.instructions.unshift(listening);
        patch.instructions.push("These fader positions come from a proxy search. Adjust them while comparing a real 2600 take against the reference.");
        results.push({ patch, score, why: explanation(f, spec, path), family: spec.voice.join("+") + "/" + spec.mechanism,
          motion: spec.motion.join("+"), spec });
      }
    }
    results.sort((a, b) => a.score.loss - b.score.loss);
    const unique = new Set();
    const paths = [];
    for (const row of results) {
      const id = row.family + "/" + row.motion + "/" + row.spec.style;
      if (unique.has(id)) continue;
      unique.add(id);
      paths.push(row);
      if (paths.length === 6) break;
    }
    if (performance(f) === "drone") {
      const held = results.find(row => row.spec.style !== "drone");
      if (held && paths.every(row => row.spec.style === "drone")) {
        if (paths.length === 6) paths.pop();
        paths.push(held);
      }
    }
    return { candidates: paths, evaluated, notices: feasibility(f) };
  }

  function contour(features, key) {
    const note = features.notes.reduce((best, n) => n.duration > best.duration ? n : best, features.notes[0]);
    const values = features.trajectory.filter(p => p.time >= note.start && p.time <= note.end);
    return Array.from({ length: 13 }, (_, i) => values[Math.round(i * (values.length - 1) / 12)]?.[key] ?? null);
  }

  function compareRecordings(reference, take) {
    const pitchDelta = reference.periodShare > .4 && take.periodShare > .4 && reference.competing < .22 && take.competing < .22 && reference.harmonics[0] > .055 && take.harmonics[0] > .055 ? cents(take.pitch, reference.pitch) : null;
    const brightness = reference.centroid > 0 && take.centroid > 0 ? Math.log2(take.centroid / reference.centroid) : null;
    const timeLoss = (a, b) => a !== null && b !== null ? near(octaves(a + .025, b + .025), 3.5) : null;
    const trackDistance = key => {
      const a = contour(reference, key), b = contour(take, key);
      return average(a.map((x, i) => x === null || b[i] === null ? null : Math.abs(x - b[i])).filter(v => v !== null));
    };
    const envelope = balance([[timeLoss(reference.attack, take.attack), 1], [timeLoss(reference.release, take.release), 1],
      [near(reference.sustain - take.sustain, .72), 1], [trackDistance("level"), 1.6],
      [near(octaves(reference.eventDuration, take.eventDuration) ?? 0, 4), .45]]);
    const tonal = reference.periodShare > .38 && take.periodShare > .38 ? distance(reference.harmonics, take.harmonics) : null;
    const sameBand = reference.bands.map((v, i) => [90, 180, 360, 720, 1440, 2880, 5760, 7500][i] <= Math.min(reference.bandwidth, take.bandwidth) ? v : null);
    const tone = balance([[tonal, 2], [distance(sameBand, take.bands), 1.2],
      [brightness === null ? null : near(brightness, 3), .85],
      [near(reference.periodShare - take.periodShare, .8), 1],
      [reference.offGrid === null || take.offGrid === null ? null : near(reference.offGrid - take.offGrid, .65), 1]]);
    const motionLoss = [];
    for (const [key, tolerance] of [["pitch", 250], ["color", .82], ["amplitude", 12], ["duty", .38]]) {
      const a = reference.motion[key];
      const b = take.motion[key];
      motionLoss.push([near(a.spread - b.spread, tolerance), 1]);
      if (a.rate || b.rate) motionLoss.push([a.rate && b.rate ? near(octaves(a.rate, b.rate), 2) : .7, .75]);
      if (a.steps >= 3 || b.steps >= 3) motionLoss.push([near(a.steps - b.steps, Math.max(4, a.steps)), .7]);
    }
    const motion = balance([...motionLoss, [reference.colorBasis !== take.colorBasis || trackDistance("color") === null ? null : near(trackDistance("color"), 1.5), .7]]);
    const pitch = pitchDelta === null ? null : near(pitchDelta, 500);
    const loss = 100 * balance([[tone, 3.6], [envelope, 2.2], [motion, 2.6], [pitch, 1.5],
      [near(reference.notes.length - take.notes.length, Math.max(2, reference.notes.length)), .5]]);
    return { loss, tone, envelope, motion, pitchDelta, brightness };
  }

  function nextTrial(reference, take, patch, comparison = compareRecordings(reference, take)) {
    const report = A.analyze(patch);
    const path = topology(patch, report);
    const suggestions = [];
    const add = (id, amount, reason, importance) => {
      const before = patch.settings[id];
      if (!Number.isFinite(before) || !H.controls[id]) return;
      const after = bounded(id, before + amount);
      if (after !== before) suggestions.push({ id, before, after, reason, importance });
    };
    if (comparison.pitchDelta !== null && Math.abs(comparison.pitchDelta) > 55) {
      return { message: "Retake or tune first. The measured pitch is " + Math.abs(comparison.pitchDelta).toFixed(0) + " cents " +
        (comparison.pitchDelta > 0 ? "above" : "below") + " the reference. Use the same MIDI note, then trim the sounding oscillator by ear. A pitch mismatch can also skew the brightness comparison." };
    }
    if (reference.notes.length !== take.notes.length) {
      return { message: "Record the same number of note or hit events, with similar gate lengths. That will make contour comparisons more informative." };
    }
    const adjust = (id, wanted, got, tolerance, label) => {
      if (wanted !== null && got !== null && Math.abs(wanted - got) > tolerance) {
        add(id, wanted > got ? 5 : -5, label + (wanted > got ? " is shorter" : " is longer") + " in the recording. Change only this fader, then record another take.",
          Math.min(1, Math.abs(wanted - got) / .35));
      }
    };
    if (path.adsr || path.ar) {
      const env = path.adsr ? "adsr" : "ar";
      adjust("env." + env + "_a", reference.attack, take.attack, .035, "Attack");
      adjust("env." + env + "_r", reference.release, take.release, .055, "Tail");
      if (path.adsr && Math.abs(reference.sustain - take.sustain) > .13) {
        add("env.adsr_s", reference.sustain > take.sustain ? 6 : -6, "The held level differs. Try one sustain change and keep the gate length the same.", Math.abs(reference.sustain - take.sustain));
      }
    }
    if (path.filter && comparison.brightness !== null && Math.abs(comparison.brightness) > .16) {
      add("f.cutoff", comparison.brightness > 0 ? -6 : 6, "The take is " + (comparison.brightness > 0 ? "brighter" : "darker") +
        " by spectral centroid. Try one cutoff change and listen for lost or added upper harmonics.", Math.min(.9, Math.abs(comparison.brightness) / 1.5));
    }
    for (const [key, link, tolerance] of [["pitch", path.vibrato ?? path.pitchStep, 22], ["color", path.sweep ?? path.colorStep, .16],
      ["duty", path.pwm, .07], ["amplitude", path.tremolo, 2.2]]) {
      if (!link) continue;
      const wanted = reference.motion[key], got = take.motion[key];
      if (Math.abs(wanted.spread - got.spread) > tolerance) {
        add(link.to, wanted.spread > got.spread ? 4 : -4, "The " + key + " variation is " +
          (wanted.spread > got.spread ? "narrower" : "wider") + " in the take. Try a small change to this modulation input.", .62);
      }
      const desiredHz = wanted.rate ?? wanted.stepRate;
      const measuredHz = got.rate ?? got.stepRate;
      if (desiredHz > 0 && measuredHz > 0 && Math.abs(Math.log2(desiredHz / measuredHz)) > .30) {
        const knob = ["sh.out", "vp.lag"].includes(link.from) ? "sh.rate" : link.from.startsWith("lfo.") ?
          "lfo.speed" : link.from.split(".")[0] + ".coarse";
        if (knob !== "sh.rate" || !patch.cables.some(c => c.to === "sh.ext"))
          add(knob, desiredHz > measuredHz ? 5 : -5, "The recorded modulation is " +
            (desiredHz > measuredHz ? "slower" : "faster") + ". Adjust the rate alone and record the same phrase.", .74);
      }
    }
    suggestions.sort((a, b) => b.importance - a.importance);
    return suggestions[0] ?? { message: "The measured differences do not point to one clear fader. Compare by ear or record a different candidate with the same notes and gates." };
  }

  const api = { search, feasibility, compareRecordings, nextTrial };
  if (cli) module.exports = api;
  else root.Inverse2600 = api;
})(globalThis);
