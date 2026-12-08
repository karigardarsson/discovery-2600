"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const A = cli ? require("./analysis.js") : root.Analysis2600;
  const S = cli ? require("./safari.js") : root.Safari2600;

  const sawSettings = {
    "v3.mode": "audio", "v3.sync": "off", "v3.coarse": 38, "v3.fine": 50,
    "f.v3": 48, "f.mode": "4012", "f.cutoff": 58, "f.fine": 50,
    "env.route": "keyboard", "env.ar_time": "1", "env.ar_a": 4, "env.ar_r": 16,
    "amp.f": 62, "amp.lin": 65, "amp.gain": 0,
    "mix.a": 62, "mix.f": 0, "mix.pan": 50,
    "key.voice": "mono", "key.repeat": "off", "key.trigger": "multi", "key.port": "off"
  };

  const experiments = [
    {
      title: "A note that won’t let go",
      topic: "Mixer · VCA bypass",
      sketch: {
        kind: "release", title: "Output level",
        states: ["AR tail to silence", "A steady tone remains"],
        descriptions: ["The AR-shaped signal falls to silence after release.", "The AR-shaped signal falls to a steady level from the direct filter path."]
      },
      routes: [["amp.f", "VCF → VCA"], ["amp.lin", "AR → VCA gain"], ["mix.f", "VCF → Mixer direct"]],
      goal: "Find the two routes from the filter to the output.",
      change: "Open the direct filter path",
      play: "Play a short note and leave a gap. Repeat with the direct path open, then close it again as the note rings.",
      listen: "The direct path should leave a steady tone after the AR envelope has closed.",
      fact: "The VCF feeds both the VCA input and a separate Mixer input. Only the VCA branch follows the AR envelope.",
      tune: "Use MIDI on your 2600’s channel. Hold a note and tune VCO 3 to a comfortable register.",
      module: "mix", jack: "mix.f", settings: { "mix.f": 18 }, next: 1
    },
    {
      title: "Borrow another waveform",
      topic: "VCF · Factory connection",
      sketch: {
        kind: "waveform", title: "Source waveform",
        states: ["Saw", "Triangle"],
        descriptions: ["A sawtooth waveshape at the filter input.", "A triangle waveshape at the same pitch at the filter input."]
      },
      routes: [["f.v3"], ["amp.f", "VCF → VCA"]],
      goal: "Replace a factory connection with one cable and hear what the plug changes.",
      change: "Replace the saw with triangle",
      play: "Repeat the same note with the cable out and in. Keep INITIAL FILTER FREQUENCY and the VCF audio fader where they are.",
      listen: "The triangle should sound rounder, with less upper-harmonic edge.",
      fact: "The VCF AUDIO jack marked VCO 3 saw has a factory feed from VCO 3’s saw. Inserting a plug opens that feed. Removing it restores the saw.",
      tune: "Tune VCO 3 with a held MIDI note. Both waveforms come from that oscillator and share its pitch.",
      module: "f", jack: "f.v3", cable: { from: "v3.tri", to: "f.v3" }, next: 2
    },
    {
      title: "Take the motion out",
      topic: "S/H · Electronic switch",
      sketch: {
        kind: "cutoff", title: "Cutoff modulation",
        states: ["Two LFOs alternate", "Modulation fader at minimum"],
        descriptions: ["The cutoff receives alternating slices of two LFO shapes.", "There is no cutoff movement from this input when its fader is at minimum."]
      },
      routes: [["sh.a", "VCO 2 → Switch A"], ["sh.b", "VCO 3 → Switch B"], ["f.v2cv", "Switch C → VCF control"]],
      goal: "Hear a moving filter by taking one layer away from Safari’s Crosscurrent.",
      change: "Mute the two LFOs at the filter",
      play: "Hold one low MIDI note through several handoffs. Close the patched VCF CONTROL fader, then reopen it while holding the same pitch.",
      listen: "The back-and-forth movement should drop away. The pulse voice and its envelope should still play.",
      fact: "The S/H clock switches between A and B at C. Both LFOs reach cutoff through the same VCF CONTROL fader, so one fader removes both.",
      tune: "Tune VCO 1 to your playing register. VCO 2 and 3 stay in LF with SYNC off. Leave EXT CLK IN empty.",
      module: "sh", jack: "sh.c", safari: "crosscurrent", settings: { "f.v2cv": 0 }, next: 0
    }
  ];

  function experiment(index, changed = false) {
    const card = experiments[index];
    const safari = card.safari ? S.createPatch(S.recipes.findIndex(recipe => recipe.id === card.safari)) : null;
    const targets = { ...(safari?.targets ?? sawSettings), ...(changed ? card.settings : {}) };
    const patch = {
      version: 1, model: H.model, name: card.title + (changed ? " · " + card.change : ""),
      drive: "midi", cables: safari?.patch.cables ?? [], settings: { ...H.defaultSettings(), ...targets },
      instructions: [card.tune, card.play]
    };
    if (changed && card.cable) patch.cables.push({ ...card.cable });
    return { patch, targets };
  }

  function directions(patch, report = A.analyze(patch)) {
    if (report.output !== 2 || report.cycles.length || report.issues.some(issue => issue.level === "error")) return [];
    const audible = report.links.filter(link => link.audible);
    const direct = audible.some(link => link.kind === "normal" && link.to === "mix.f");
    const throughVCA = audible.some(link => link.kind === "normal" && link.to === "mix.a");
    const depth = audible.find(link => ["cutoff", "pitch", "pwm"].includes(link.role) &&
      link.from !== "key.cv" && Number.isFinite(patch.settings[link.to]) && patch.settings[link.to] > 0 &&
      H.controls[link.to]?.kind === "slider");
    const proposals = [];
    if (direct && throughVCA) {
      proposals.push({ id: "mix.f", to: 0, title: "Keep just the VCA path", type: "Simplify",
        listen: "Play a short note. Hear how much of the sound now follows its envelope." });
    } else if (depth) {
      proposals.push({ id: depth.to, to: 0, title: "Take one modulation out", type: "Simplify",
        listen: "Repeat your phrase with this input at minimum. Focus on what movement disappears." });
    }
    const cutoff = patch.settings["f.cutoff"];
    if (report.reached.includes("f.out") && Number.isFinite(cutoff)) {
      const lower = cutoff >= 20;
      proposals.push({ id: "f.cutoff", to: cutoff + (lower ? -10 : 10),
        title: lower ? "Pull the filter back" : "Let some harmonics through", type: "Vary",
        listen: "Repeat the same note. Listen to its brightness and the edge near cutoff." });
    }
    return proposals.flatMap(({ id, to, ...details }) => {
      if (patch.settings[id] === to) return [];
      const next = structuredClone(patch);
      next.settings[id] = to;
      const checked = A.analyze(next);
      if (checked.output !== 2 || checked.cycles.length || checked.issues.some(issue => issue.level === "error")) return [];
      return [{ ...details, id, to, patch: next }];
    });
  }

  const audioNames = {
    "f.out": "VCF", "amp.out": "VCA", "ring.out": "Ring modulator",
    "mix.f": "Mixer · VCF direct", "mix.a": "Mixer · VCA",
    "mix.sum": "Mixer", "mix.verb": "Reverb", "mix.l": "Main L/R", "mix.r": "Main L/R"
  };

  function audioPaths(report) {
    const seen = new Set();
    return report.audioPaths.flatMap(path => {
      const labels = path.flatMap((id, index) => {
        if (Object.hasOwn(audioNames, id)) return [audioNames[id]];
        if (index === 0 || H.ports[id]?.direction === "out") return [H.name(id, report.external)];
        return [];
      });
      const route = labels.filter((label, i) => label !== labels[i - 1]);
      const key = route.join(" → ");
      if (seen.has(key)) return [];
      seen.add(key);
      return [route];
    });
  }

  function patchCard(patch, { note = "", targetIds = [], drive, formatSetting, listen = "", companion = [], include2600 = true, translate = value => value, titleOverride }) {
    const t = translate;
    const title = (titleOverride ?? patch.name)?.replace(/\s+/g, " ").trim() || t("Untitled patch");
    const lines = ["# " + title];
    if (include2600) {
      const monitor = A.monitorPoints[patch.monitor ?? "main"];
      lines.push("", ["Behringer 2600", t(drive), t(monitor)].filter(Boolean).join(" · "), "", t("## Patch cables"));
      if (patch.cables.length) {
        for (const [index, cable] of patch.cables.entries()) {
          lines.push((index + 1) + ". " + t(H.name(cable.from, patch.external)) + " → " + t(H.name(cable.to, patch.external)));
        }
      } else lines.push(t("No patch cables recorded."));

      const controls = Object.entries(H.controls);
      const recorded = controls.filter(([id]) => patch.settings[id] !== undefined);
      const complete = recorded.length === controls.length;
      const shown = new Set(targetIds);
      const settings = recorded.filter(([id, control]) =>
        !complete || shown.has(id) || control.kind !== "slider" || patch.settings[id] !== (control.min ?? 0)
      );
      lines.push("", t("## Panel settings"));
      if (complete) lines.push(t("Unlisted faders are at minimum. Set the listed switches as shown."));
      else lines.push(recorded.length ? t("Only recorded positions are shown.") : t("No panel positions recorded."));
      if (settings.length) lines.push(t("Fader percentages are travel from minimum. Pulse width uses its duty scale."));
      for (const [group, label] of H.groups) {
        const entries = settings.filter(([id]) => id.startsWith(group + "."));
        if (!entries.length) continue;
        lines.push("", "### " + t(label));
        for (const [id, control] of entries) {
          lines.push("- " + t(control.label) + " · " + t(formatSetting(id, patch.settings[id])));
        }
      }
    }
    lines.push(...companion);
    if (listen.trim()) lines.push("", t("## Listen for"), t(listen.trim()));
    if (note.trim()) {
      lines.push("", t("## Listening note"), ...note.trim().split(/\r?\n/).map(line => "> " + line));
    }
    return lines.join("\n") + "\n";
  }

  function validPatch(patch) {
    return patch?.model === H.model && !A.analyze(patch).issues.some(i => i.level === "error");
  }

  const api = { experiments, experiment, directions, audioPaths, patchCard, validPatch };
  if (cli) module.exports = api;
  else root.Discovery2600 = api;
})(globalThis);
