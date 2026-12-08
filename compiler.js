"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const A = cli ? require("./analysis.js") : root.Analysis2600;
  const profiles = {
    bass:    { cutoff: 28, res: 28, attack: 2, decay: 22, sustain: 48, release: 12, envelope: 18 },
    lead:    { cutoff: 57, res: 32, attack: 3, decay: 24, sustain: 72, release: 20, envelope: 8 },
    pluck:   { cutoff: 35, res: 48, attack: 0, decay: 20, sustain: 5, release: 13, envelope: 35 },
    pad:     { cutoff: 44, res: 25, attack: 41, decay: 42, sustain: 64, release: 45, envelope: 12 },
    drone:   { cutoff: 47, res: 32, attack: 0, decay: 0, sustain: 0, release: 0, envelope: 0 },
    percussion: { cutoff: 35, res: 52, attack: 0, decay: 13, sustain: 0, release: 9, envelope: 25 }
  };
  const examples = [
    ["Pluck", "Dark resonant saw bass pluck with a filter envelope."],
    ["PWM", "Slow gentle PWM pulse pad with reverb."],
    ["Stepped", "Bright saw drone with stepped random cutoff."],
    ["FM", "Metallic sine lead with gentle audio-rate FM."],
    ["Slew", "Ring mod lead with smoothed random pitch blended with square LFO."],
    ["Clock", "Noise percussion with steep filter envelope and S/H clock envelopes."]
  ];
  const waveLabels = { saw: "saw", pulse: "pulse", sine: "sine", tri: "triangle", noise: "noise", ring: "ring-modulated" };

  function parse(description) {
    if (typeof description !== "string" || !description.trim()) throw new Error("Describe a sound or choose an example.");
    let remaining = description.toLowerCase().replace(/[‐‑–—]/g, "-");
    const has = pattern => {
      const re = new RegExp("\\b(?:" + pattern + ")\\b", "g");
      const matched = re.test(remaining);
      remaining = remaining.replace(re, " ");
      return matched;
    };
    const vocabulary = [
        ["manual", "manual(?: button| gate)?"],
        ["keyboard", "midi(?: keyboard)?|keyboard played|keyed|play(?:ed)? from digitakt"],
        ["clockEnv", "(?:(?:s/h|sample.and.hold) )?clock(?:ed)? envelopes?|self.trigger(?:ed|ing)"],
        ["noteClock", "sample on notes?|clock(?:ed)? on notes?|note.clocked"],
        ["smoothed", "smoothed|slewed|rounded|gliding steps|lagged"],
        ["stepped", "sample.and.hold|s/h|stepped|random"],
        ["blend", "blended with square lfo|blend with square lfo|mixed with square lfo"],
        ["audioFM", "audio.rate fm|audio.rate pitch modulation|metallic fm"],
        ["sync", "hard.?sync|oscillator sync|sync"],
        ["vibrato", "vibrato"],
        ["tremolo", "tremolo|amplitude modulation"],
        ["pwm", "pwm|pulse.width modulation"],
        ["filterEnv", "filter envelope|envelope on (?:cutoff|filter)"],
        ["filterSweep", "(?:filter|cutoff) sweep|sweep(?:ing)? (?:filter|cutoff)"],
        ["pitchEnv", "pitch envelope|envelope on pitch"],
        ["pitch", "pitch|fm"],
        ["cutoff", "cutoff|filter"],
        ["altFilter", "4072"],
        ["reverb", "reverb|roomy|spacey"],
        ["detune", "detuned|detune|beating"],
        ["dark", "dark|warm|muted|mellow"],
        ["bright", "bright|open|buzzy"],
        ["resonant", "resonant|acid|ringing"],
        ["strong", "strong|deep|steep|pronounced"],
        ["gentle", "gentle|subtle|shallow"],
        ["slow", "slow|slowly"],
        ["fast", "fast|quick"]
    ];
    // Recognize meaningful negatives before positives so the compiler never inverts a request.
    const dry = has("no reverb|without reverb|dry");
    const metallic = has("metallic(?![- ]fm)");
    const voiceTypes = [];
    const waveTypes = [];
    const modifiers = Object.fromEntries(vocabulary.map(([key, pattern]) => [key, has(pattern)]));
    for (const [wave, pattern] of [
      ["ring", "ring.mod(?:ulation|ulated|ulator)?"], ["saw", "sawtooth|saw"],
      ["pulse", "pulse|square"], ["sine", "sine"], ["tri", "triangle|tri"], ["noise", "noise|noisy"]
    ]) if (has(pattern)) waveTypes.push(wave);
    for (const [profile, pattern] of [
      ["pluck", "pluck(?:y|ed)?|stab"], ["bass", "bass(?:line)?"], ["lead", "lead|solo"],
      ["pad", "pad|swelling"], ["drone", "drone|continuous"], ["percussion", "percussion|percussive|drum|hit"]
    ]) if (has(pattern)) voiceTypes.push(profile);
    has("a|an|the|please|make|create|design|me|patch|sound|with|and|for|on|by|using|into|to|of|in|very|behringer|2600|4012");
    const leftover = [...new Set(remaining.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [])];
    if (leftover.length) throw new Error("Unsupported words or instructions: " + leftover.join(", ") + ". Use a voice, waveform and supported modulation terms. See the examples and syntax.");
    const { pwm, detune, audioFM, sync, stepped, smoothed, blend, slow, fast, dark, bright, gentle, strong,
      clockEnv, noteClock, manual, keyboard, pitch, cutoff } = modifiers;
    if (!voiceTypes.length && !waveTypes.length && !metallic && !Object.values(modifiers).some(Boolean)) throw new Error("Describe a sound or choose an example.");
    if ([slow && fast, dark && bright, gentle && strong, dry && modifiers.reverb,
      manual && keyboard, clockEnv && manual, clockEnv && keyboard, manual && noteClock, smoothed && !stepped, blend && !stepped,
      noteClock && (!stepped || clockEnv), (pitch || cutoff) && !stepped].some(Boolean)) {
      throw new Error("Some instructions conflict or need a companion instruction. Use stepped pitch/cutoff for random motion, smoothed or blended only with stepped motion, and note clock only with a MIDI-played stepped patch.");
    }
    if (voiceTypes.length > 1 && !(voiceTypes.length === 2 && voiceTypes.includes("bass") && voiceTypes.includes("pluck"))) {
      throw new Error("Choose a single voice type. Bass pluck is also supported.");
    }
    if (waveTypes.length > 3 || (waveTypes.includes("ring") && (waveTypes.length !== 1 || pwm || detune || audioFM || sync))) {
      throw new Error("Ring-mod voice uses the oscillator pair internally. Use it as the main voice, or patch a separate dry layer in the editor.");
    }
    const profile = voiceTypes[0] ?? (waveTypes.includes("noise") ? "percussion" : "lead");
    const voices = waveTypes.length ? waveTypes : [pwm ? "pulse" : profile === "percussion" ? "noise" : "saw"];
    if (pwm && !voices.includes("pulse")) throw new Error("PWM needs an audible pulse waveform. Add pulse or remove the explicit non-pulse waveform.");
    if (detune) {
      const first = voices.find(w => w !== "noise");
      if (!first) throw new Error("Detune requires an oscillator waveform.");
      if (voices.filter(w => w !== "noise").length < 2) voices.push(first);
    }
    if ((audioFM || sync || modifiers.vibrato || modifiers.pitchEnv || (stepped && pitch)) && !voices.some(w => w !== "noise")) {
      throw new Error("This motion needs an audible oscillator. Noise alone cannot track pitch or hard sync.");
    }
    if (profile === "drone" && (modifiers.pitchEnv && !clockEnv && !keyboard && !manual || modifiers.filterEnv === false && !modifiers.pitchEnv && clockEnv)) {
      throw new Error("A drone envelope needs a gate source and a destination. For a clocked drone, add a filter or pitch envelope.");
    }
    return { description: description.trim(), profile, metallic, bassRegister: voiceTypes.includes("bass"), waves: voices, ...modifiers, dry };
  }

  function init(intent) {
    const s = H.defaultSettings();
    const k = { ...profiles[intent.profile] };
    if (intent.slow && !intent.stepped && !intent.pwm && !intent.vibrato && !intent.tremolo && !intent.filterSweep && !intent.clockEnv) {
      k.attack = Math.max(k.attack, 35);
      k.release = Math.max(k.release, 36);
    }
    if (intent.fast && !intent.stepped && !intent.pwm && !intent.vibrato && !intent.tremolo && !intent.filterSweep && !intent.clockEnv) {
      k.attack = Math.min(k.attack, 5);
      k.release = Math.min(k.release, 15);
    }
    Object.assign(s, {
      "f.mode": intent.altFilter ? "4072" : "4012",
      "f.cutoff": Math.max(5, Math.min(90, k.cutoff + (intent.dark ? -12 : intent.bright || intent.metallic ? 15 : 0))),
      "f.fine": 50, "f.res": intent.resonant ? 65 : k.res,
      "env.route": intent.clockEnv ? "clock" : "keyboard",
      "env.ar_time": "1", "env.adsr_time": "1",
      "env.ar_a": k.attack, "env.ar_r": k.release,
      "env.adsr_a": k.attack, "env.adsr_d": k.decay, "env.adsr_s": k.sustain, "env.adsr_r": k.release,
      "amp.f": 65, "amp.exp": intent.profile === "drone" ? 0 : 68,
      "amp.gain": intent.profile === "drone" ? 40 : 0,
      "mix.a": 66, "mix.pan": 50, "mix.verb_l": intent.reverb ? 22 : 0, "mix.verb_r": intent.reverb ? 22 : 0,
      "key.voice": "mono", "key.repeat": "off", "key.trigger": "multi", "key.port": "off",
      "lfo.speed": intent.fast ? 57 : intent.slow ? 10 : 24, "lfo.depth": 0,
      "noise.color": intent.dark ? 48 : 100,
      "ring.mode": "audio", "follow.range": "10",
      "sh.rate": intent.fast ? 65 : intent.slow ? 18 : 35
    });
    for (const group of ["v1", "v2", "v3"]) {
      s[group + ".coarse"] = intent.profile === "bass" || intent.bassRegister ? 26 : 38;
      s[group + ".fine"] = 50;
      s[group + ".width"] = 50;
    }
    return {
      version: 1, model: H.model,
      name: intent.description.replace(/[.!?]+$/, "").slice(0, 100),
      intent: intent.description, drive: intent.manual ? "manual" : intent.noteClock || intent.keyboard || (!intent.clockEnv && intent.profile !== "drone") ? "midi" : "none",
      settings: s, cables: []
    };
  }

  function assignVoices(waves, used = new Set(), assignments = []) {
    const index = assignments.length;
    if (index === waves.length) return [assignments];
    const wave = waves[index];
    if (wave === "noise" || wave === "ring") return assignVoices(waves, used, [...assignments, wave + ".out"]);
    const choices = ["v1", "v2", "v3"].filter(group => !used.has(group) && H.ports[group + "." + wave]);
    return choices.flatMap(group => assignVoices(waves, new Set([...used, group]), [...assignments, group + "." + wave]));
  }

  function matchRoutes(requirements, limit, scoreLimit = Infinity) {
    const results = [];
    function visit(index, reservations, picked, score) {
      if (score > scoreLimit || score > limit) return;
      if (index === requirements.length) {
        const bySource = new Map();
        for (const item of picked.filter(item => !item.normal)) {
          if (!bySource.has(item.from)) bySource.set(item.from, []);
          bySource.get(item.from).push(item.to);
        }
        const fanouts = [...bySource].filter(([, targets]) => targets.length > 1);
        if (fanouts.length > 1 || fanouts.some(([, targets]) => targets.length > 3) || (fanouts.length && score === limit)) return;
        const cables = [];
        for (const [from, targets] of bySource) {
          if (targets.length === 1) cables.push({ from, to: targets[0] });
          else {
            cables.push({ from, to: "vp.m1" });
            targets.forEach((to, i) => cables.push({ from: "vp.m" + (i + 2), to }));
          }
        }
        if (cables.length <= limit) results.push({ cables, picked });
        return;
      }
      const req = requirements[index];
      const choices = req.to.filter(id => !reservations.has(id)).sort((a, b) => Number(H.ports[b].normal === req.from) - Number(H.ports[a].normal === req.from));
      for (const to of choices) {
        const normal = H.ports[to].normal === req.from;
        if (!normal && !H.ports[req.from]) continue;
        const next = new Set(reservations);
        next.add(to);
        visit(index + 1, next, [...picked, { ...req, to, normal }], score + Number(!normal));
      }
    }
    visit(0, new Set(), [], 0);
    return results.sort((a, b) => a.cables.length - b.cables.length);
  }

  function build(intent, sources, budget) {
    const voice = sources[0];
    const ring = voice === "ring.out";
    const lead = voice === "noise.out" ? sources.find(i => i !== voice)?.split(".")[0] : ring ? "v2" : voice.split(".")[0];
    const pulse = sources.find(id => id.endsWith(".pulse"));
    const oscillators = sources.filter(id => /^v[123]\./.test(id)).map(id => id.split(".")[0]);
    if (intent.pwm && !H.ports[pulse?.split(".")[0] + ".pwm"]) return [];
    if (intent.sync && !["v2", "v3"].includes(lead)) return [];
    const patch = init(intent);
    const s = patch.settings;
    const requirements = [];
    const add = (from, to, level) => requirements.push({ from, to: Array.isArray(to) ? to : [to], level });
    const low = intent.strong ? 25 : intent.gentle ? 5 : 12;
    const pitchDepth = intent.strong ? 12 : intent.gentle ? 2 : 5;
    const cutDepth = intent.strong ? 40 : intent.gentle ? 10 : 23;
    const cutoffCV = ["f.v2cv", "f.kbd", "f.adsr"];
    const fmIds = id => Object.values(H.ports).filter(p => p.group === id && p.id.includes(".fm_")).map(p => p.id);
    const instructions = [];

    for (const [index, source] of sources.entries()) {
      add(source, H.filterAudio, index === 0 ? 65 : 29);
    }
    if (sources.includes("noise.out") || intent.stepped) s["noise.level"] = 48;
    if (ring) {
      s["ring.x"] = 68;
      s["ring.y"] = 68;
      s["v2.coarse"] = Math.min(s["v1.coarse"] + 4, 100);
      instructions.push("Tune VCO 1 by ear. Sweep VCO 2 against it and listen for the shifting difference tones.");
    }
    if (intent.detune && oscillators.length > 1) {
      s[oscillators[1] + ".fine"] = 52;
      instructions.push("Tune the two voice oscillators close together, then move the second FINE TUNE just far enough to hear beating.");
    }
    if (intent.sync) {
      s[lead + ".sync"] = "on";
      instructions.push("Tune VCO 1 as the sync master. Sweep the synced oscillator frequency to change the reset pattern and timbre.");
    }
    if (intent.audioFM) {
      const fmSources = lead === "v2" ? ["v1.pulse"] : lead === "v3" ? ["v2.sine"] : ["v2.sine"];
      add(fmSources[0], fmIds(lead), pitchDepth);
      instructions.push("Tune the carrier with the FM slider at minimum, then bring it up slowly. Move the modulator tuning to change the sidebands.");
    }
    if (intent.pitchEnv) add("env.adsr", fmIds(lead), Math.max(2, pitchDepth));
    if (intent.filterEnv || profiles[intent.profile].envelope > 0) {
      add("env.adsr", "f.adsr", intent.filterEnv ? cutDepth + 8 : profiles[intent.profile].envelope);
    }
    if (intent.filterSweep) add("lfo.ramp", cutoffCV, cutDepth);
    if (intent.vibrato) {
      // Use a separate oscillator for smooth continuous modulation when one is free.
      const reserve = new Set([...oscillators, ...(intent.sync ? ["v1"] : []),
        ...(intent.audioFM ? [lead === "v2" ? "v1" : "v2"] : []), ...(ring ? ["v1", "v2"] : [])]);
      const mod = ["v3", "v2"].find(id => !reserve.has(id));
      if (mod) {
        s[mod + ".mode"] = "lf";
        s[mod + ".coarse"] = intent.fast ? 68 : intent.slow ? 38 : 53;
        add(mod + ".sine", fmIds(lead), Math.max(1, Math.floor(pitchDepth / 2)));
      } else {
        add("lfo.ramp", fmIds(lead), Math.max(1, Math.floor(pitchDepth / 2)));
        instructions.push("All sine-capable oscillators are occupied. The dedicated LFO ramp gives a sloping pitch movement.");
      }
    }
    if (intent.pwm) add("lfo.delay", pulse.split(".")[0] + ".pwm", low);
    if (intent.tremolo) add("lfo.delay", "amp.lin", low);
    if (intent.pwm || intent.tremolo) {
      // A note-controlled delayed LFO relies on keyboard activity. For a
      // free-running patch choose a verified, spare oscillator instead.
      const inUse = new Set([...oscillators, ...(ring ? ["v1", "v2"] : []),
        ...(intent.sync ? ["v1"] : []), ...(intent.audioFM ? [lead === "v2" ? "v1" : "v2"] : []),
        ...["v2", "v3"].filter(id => s[id + ".mode"] === "lf")]);
      const free = ["v2", "v3"].find(id => !inUse.has(id));
      if (free) {
        s[free + ".mode"] = "lf";
        s[free + ".coarse"] = intent.slow ? 30 : intent.fast ? 65 : 44;
        for (const r of requirements.filter(r => r.from === "lfo.delay")) r.from = free + ".sine";
      } else {
        for (const r of requirements.filter(r => r.from === "lfo.delay")) r.from = "lfo.ramp";
        instructions.push("The dedicated LFO ramp supplies modulation because both sine-capable oscillators are in use.");
      }
      if (intent.tremolo) {
        s["amp.gain"] = 18;
        instructions.push("INITIAL GAIN biases the VCA open enough for tremolo. A continuous bed underneath MIDI notes is possible at this setting.");
      }
    }
    if (intent.stepped) {
      s["sh.in"] = intent.strong ? 40 : 18;
      let source = "sh.out";
      if (intent.noteClock) add("key.gate", "sh.ext");
      if (intent.blend) {
        add("sh.out", "vp.in1");
        add("lfo.square", "vp.in4", low);
        source = "vp.inv1";
      }
      if (intent.smoothed) {
        add(source, "vp.in7");
        s["vp.lag_time"] = intent.strong ? 57 : 31;
        source = "vp.lag";
      }
      if (intent.pitch) {
        const choices = fmIds(lead);
        if (ring && intent.blend) choices.sort((a, b) => Number(b === "v2.fm_v1") - Number(a === "v2.fm_v1"));
        add(source, choices, pitchDepth);
      }
      if (intent.cutoff || !intent.pitch) add(source, cutoffCV, cutDepth);
      instructions.push("Find the step depth with the destination fader, then change S/H LEVEL for the voltage swing and " +
        (intent.noteClock ? "play notes for new samples." : "RATE for the time between steps."));
    }
    if (intent.clockEnv) instructions.push("Set the switch below MANUAL down to S/H CLOCK. Begin with RATE low enough for the envelopes to fall between pulses.");
    if (patch.drive === "midi") instructions.push("Play notes into the 2600 over MIDI on its configured receive channel. Tweak coarse and fine tuning while holding a reference note.");
    if (patch.drive === "manual") instructions.push("Hold MANUAL to fire the envelopes and release it for the tail.");
    if (patch.drive === "none" && !intent.clockEnv) instructions.push("The voice runs continuously. Tune the active oscillators and open the output monitoring level gradually.");
    instructions.push("Fader numbers are starting positions. Set the unused audio, FM and control input faders to minimum to isolate these routes.");

    const proposals = [];
    for (const solution of matchRoutes(requirements, budget)) {
      const settings = { ...s };
      for (const r of solution.picked) if (r.level !== undefined) settings[r.to] = r.level;
      const proposal = {
        ...patch, settings, cables: solution.cables, instructions,
        voice: sources.map(id => H.name(id)), synthesis: intent.profile
      };
      const report = A.analyze(proposal);
      if (report.output !== 2 || report.cycles.length || report.issues.some(i => i.level === "error")) continue;
      if (solution.picked.some(r => !report.links.some(line => line.to === r.to && line.audible))) continue;
      proposals.push(proposal);
      // Keep one allocation for each oscillator assignment. The stable order favors normals.
      break;
    }
    return proposals;
  }

  function compile(description, budget = 8) {
    if (!Number.isInteger(budget) || budget < 0 || budget > 20) throw new Error("Cable budget must be a whole number from 0 to 20.");
    const intent = parse(description);
    const choices = assignVoices(intent.waves).flatMap(sources => build(intent, sources, budget));
    choices.sort((a, b) => a.cables.length - b.cables.length);
    if (!choices.length) throw new Error("No modeled topology satisfies this combination within " + budget + " patch cable(s). Increase the cable budget or release an oscillator, FM input, or control input.");
    const unique = new Map();
    for (const p of choices) {
      const key = JSON.stringify([p.voice, p.cables]);
      if (!unique.has(key)) unique.set(key, p);
    }
    return [...unique.values()].slice(0, 4);
  }

  const api = { compile, parse, examples, waveLabels };
  if (cli) module.exports = api;
  else root.Compiler2600 = api;
})(globalThis);
