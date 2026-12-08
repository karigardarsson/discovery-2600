/* The SQ-1 panel and modes follow Korg's manual and FAQ. Patch timing is advisory. */
"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const C = cli ? require("./compiler.js") : root.Compiler2600;
  const D = cli ? require("./discovery.js") : root.Discovery2600;
  const ports = {
    "ext.sq1-midi": { group: "MIDI", label: "OUT", help: "Sends notes through the Korg mini-jack to DIN adapter. Set the receiving MIDI channel on the 2600." },
    "ext.sq1-a": { group: "CV-A", label: "OUT", help: "Carries the voltage set by row A. It can move pitch or any suitable control input." },
    "ext.sq1-gate-a": { group: "CV-A", label: "GATE", help: "Marks the length of each played step. Positive GATE OUT reaches 10 V." },
    "ext.sq1-b": { group: "CV-B", label: "OUT", help: "Carries row B's voltage in Parallel Order. It can open the filter while row A plays notes." },
    "ext.sq1-gate-b": { group: "CV-B", label: "GATE", help: "Marks the length of row B's played steps when the mode runs B as a separate sequence." },
    "sq1-sync-in": { group: "SYNC", label: "IN", help: "Takes timing from another device. Start and stop still happen on the SQ-1 or over USB MIDI." },
    "ext.sq1-sync": { group: "SYNC", label: "OUT", help: "Sends short 5 V timing pulses. A clock edge can advance a switch or tell Sample & Hold when to read its input." }
  };

  const modes = [
    { id: "alternate", label: "Alternate", order: "A1 → B1 → A2 → B2 → …", why: "Takes one step from each row in turn. Useful for a call and response.", b: "Separate lane" },
    { id: "order", label: "Order", order: "A1 → … → A8 → B1 → … → B8", why: "Plays the full A row, then the full B row. A longer line can unfold before it repeats.", b: "Second half" },
    { id: "turn", label: "Parallel Turn", order: "A1 + B1 → … → A8 + B8 → back", why: "Runs both rows together and reverses direction at the end. A rise becomes a fall on the return.", b: "Separate lane" },
    { id: "parallel", label: "Parallel Order", order: "A1 + B1 → A2 + B2 → …", why: "Runs both rows together. Try one row for pitch and the other for brightness.", b: "Separate lane" },
    { id: "duty", label: "CV Duty", order: "A1 [B1 length] → A2 [B2 length] → …", why: "B sets how long A's gate stays up on each step. Try short, short, long on one pitch.", b: "Gate length on A" },
    { id: "slide", label: "CV Slide", order: "A1 → A2 → A3  ·  B shapes the transitions", why: "B controls how smoothly A moves between voltages. This is easiest to hear through a CV connection.", b: "Slide on A" },
    { id: "duty-random", label: "CV Duty Random", order: "A step picked at random  ·  B shapes gate length", why: "Shuffles the notes in A and uses B for gate length. A small set of pitches can produce varied phrasing.", b: "Gate length on A" },
    { id: "random", label: "Random", order: "Random steps from A and B", why: "Chooses steps from both rows randomly. Try similar pitches on A and widely spaced values on B.", b: "Separate lane" }
  ];

  const experiments = [
    {
      id: "riff", title: "The missing beat", topic: "MIDI · rests and skips",
      goal: "Hear the difference between leaving a hole in a riff and taking time out of the loop.",
      setup: "Connect SQ-1 MIDI OUT through the Korg adapter to the 2600 MIDI IN. Match the 2600 receive channel to row A. Start with the 2600 tuned to a comfortable bass register.",
      change: "Skip step A4", action: "On the SQ-1, select ACTIVE STEP with MODE/CLEAR and turn off A4. It was already silent in the starting pattern.",
      listen: ["A4 is a rest. The next note still waits its turn.", "A4 is now skipped. Listen for the next note arriving a step earlier."],
      why: "GATE ON/OFF can leave a silent beat in the sequence. ACTIVE STEP removes the beat itself. The notes stay the same in this comparison.",
      next: ["color", "Give the riff a second row"], midi: true
    },
    {
      id: "color", title: "A riff with an accent row", topic: "MIDI + CV · parallel rows",
      goal: "Give the same bass line a different shape by playing the filter from a second row.",
      setup: "Row A plays the 2600 over MIDI. Patch CV-B OUT to the VCF CONTROL jack marked VCO 2 sine. Keep row B's gates on and bring up that VCF CONTROL fader.",
      change: "Change the accent pattern", action: "Leave row A alone. Move the row B knobs to the new positions, keeping CV B RANGE at 1V and CV B BEHAVIOR at LINEAR.",
      listen: ["The brighter notes should pick out a few beats in the bass line.", "Those bright spots move. Listen for a different groove at the same pitches."],
      why: "In Parallel Order, both rows advance together. Row A supplies MIDI notes, and B supplies voltage to the filter. The 2600 listens to A's MIDI channel. SQ-1 sends B MIDI on the next channel.",
      next: ["clock", "Try a row of timing pulses"], midi: true
    },
    {
      id: "clock", title: "Two waves, one clock", topic: "SYNC · electronic switch",
      goal: "Make two slow waves take turns shaping a sustained tone, then change how often they trade places.",
      setup: "Patch SQ-1 SYNC OUT into the 2600 S/H EXT CLK IN. The other three cables send two LF waves through the 2600's Electronic Switch. Tune the audible VCO 1 by ear.",
      change: "Speed up the handoffs", action: "Leave the patch cables in place. Turn up SQ-1 SPEED and leave the 2600 RATE where it is.",
      listen: ["Listen for one slow shape handing the filter off to the other.", "The handoffs speed up. The two LF oscillators still run at their own rates."],
      why: "The incoming clock takes over from the 2600's internal S/H clock. It switches between A and B at jack C. The SQ-1's SYNC resolution can affect how many pulses you hear against its steps.",
      next: ["riff", "Go from moving color to a bass riff"], midi: false
    }
  ];

  const [riff, color, clock] = experiments;
  const byId = Object.fromEntries(experiments.map(card => [card.id, card]));
  const midiNotes = [0, 0, 7, 0, 3, 0, 10, 5];
  const cvStart = [20, 75, 28, 45, 90, 15, 55, 26];
  const cvChange = [85, 22, 68, 30, 22, 40, 95, 50];

  function preset(id, variant = "start") {
    const changed = variant === "change";
    return {
      version: 1, id, variant, channel: 1, duty: 40, speed: id === clock.id && changed ? 68 : 32,
      lanes: {
        A: midiNotes.map((note, i) => ({
          value: id === clock.id ? 40 : Math.round(note / 12 * 100),
          gate: id === clock.id || ![3, 5].includes(i),
          active: !(id === riff.id && changed && i === 3), slide: false
        })),
        B: (id === color.id ? (changed ? cvChange : cvStart) : Array(8).fill(40))
          .map(value => ({ value, gate: true, active: true, slide: false }))
      }
    };
  }

  const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const valid = state => state?.version === 1 && Object.hasOwn(byId, state.id) &&
    (["start", "change"].includes(state.variant) || state.variant === "guide" &&
      ["title", "request", "why", "listen"].every(key => typeof state.guide?.[key] === "string" &&
        state.guide[key].trim().length > 0 && state.guide[key].length <= 420)) &&
    inRange(state.channel, 1, 16) &&
    inRange(state.duty, 0, 100) && inRange(state.speed, 0, 100) && ["A", "B"].every(lane => {
      const steps = state.lanes?.[lane];
      return Array.isArray(steps) && steps.length === 8 && steps.every(step =>
        inRange(step?.value, 0, 100) && ["gate", "active", "slide"].every(key => typeof step[key] === "boolean"));
    });

  function listeningCue(state) {
    return state.variant === "guide" ? state.guide.listen
      : byId[state.id].listen[Number(state.variant === "change")];
  }

  function laneHelp(id, lane) {
    if (id === clock.id) return "Unpatched";
    if (lane === "A") return "MIDI notes";
    return id === color.id ? "VCF cutoff" : "Unpatched";
  }

  function stepValue(state, lane, step) {
    return lane === "A" && byId[state.id].midi ? "+" + Math.round(step.value * 12 / 100) : step.value + "%";
  }

  function createPatch(state) {
    if (!valid(state)) throw new Error("Choose a valid SQ-1 pattern.");
    const card = byId[state.id];
    let patch;
    if (card === clock) {
      patch = D.experiment(2).patch;
      patch.drive = "none";
      Object.assign(patch.settings, { "mix.f": 38, "mix.a": 0, "amp.gain": 0 });
      patch.external = {
        "ext.sq1-sync": { label: "SQ-1 · SYNC OUT", type: "clock", high: 5, range: [0, 5] }
      };
      patch.cables.push({ from: "ext.sq1-sync", to: "sh.ext" });
    } else {
      [patch] = C.compile("dark saw bass with gentle filter envelope");
      if (card === color) {
        patch.external = {
          "ext.sq1-b": { label: "SQ-1 · CV-B OUT", type: "cv", range: [0, 1] }
        };
        patch.cables.push({ from: "ext.sq1-b", to: "f.v2cv" });
        patch.settings["f.v2cv"] = 38;
      }
    }
    patch.name = card.title;
    patch.instructions = ["Match the SQ-1 pattern shown. Tune the audible oscillator while it sounds."];
    patch.sq1 = structuredClone(state);
    return patch;
  }

  function cardLines(state, t = value => value) {
    if (!valid(state)) return [];
    const card = byId[state.id];
    const lines = ["", "## Korg SQ-1", "Mode: Parallel Order (→) · SPEED " + state.speed + "% · DUTY " + state.duty + "%",
      "CV A: 1V / CHROMA. CV B: 1V / LINEAR."];
    if (state.variant === "guide") lines.push("Pattern guide: " + state.guide.request);
    if (card.midi) lines.push("SQ-1 MIDI OUT → Behringer 2600 MIDI IN via Korg adapter and DIN cable. Match the 2600 to row A, channel " + state.channel + ".");
    for (const lane of ["A", "B"]) {
      lines.push("", t("Row " + lane) + " · " + t(laneHelp(card.id, lane)));
      if (lane === "A" && card.midi) lines.push("Values are approximate semitone targets relative to the lowest tuned step.");
      state.lanes[lane].forEach((step, i) => {
        lines.push((i + 1) + ". " + stepValue(state, lane, step) + " · " + (step.active ? step.gate ? t("gate on") : t("rest") : t("skip (" + (step.gate ? "gate on" : "gate off") + ")")) +
          (step.slide ? " · " + t("slide on") : ""));
      });
    }
    return lines.map(t);
  }

  const api = { ports, modes, experiments, byId, preset, valid, listeningCue, laneHelp, stepValue, createPatch, cardLines };
  if (cli) module.exports = api;
  else root.SQ1Discovery = api;
})(globalThis);
