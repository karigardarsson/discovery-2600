/* UNO Synth PRO X activities. Rear labels and limits follow IK's user manual. */
"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const C = cli ? require("./compiler.js") : root.Compiler2600;

  const ports = {
    "ext.sq1-midi": { device: "Korg SQ-1", label: "MIDI OUT", signal: "midi", direction: "out" },
    "ext.sq1-b": { device: "Korg SQ-1", label: "CV-B OUT", signal: "cv", direction: "out", high: 1, note: "Set CV B RANGE to 1V and CV B BEHAVIOR to LINEAR for these recipes." },
    "ext.sq1-gate-a": { device: "Korg SQ-1", label: "CV-A GATE", signal: "gate", direction: "out", high: 10 },
    "uno-midi-in": { device: "UNO Synth PRO X", label: "MIDI IN", signal: "midi", direction: "in" },
    "uno-midi-out": { device: "UNO Synth PRO X", label: "MIDI OUT", signal: "midi", direction: "out" },
    "uno-cv1-in": { device: "UNO Synth PRO X", label: "CV/GATE IN 1", signal: ["cv", "gate"], direction: "in", max: 5 },
    "uno-cv2-in": { device: "UNO Synth PRO X", label: "CV/GATE IN 2", signal: ["cv", "gate"], direction: "in", max: 5 },
    "ext.uno-cv1": { device: "UNO Synth PRO X", label: "CV/GATE OUT 1", signal: "cv", direction: "out", high: 5 },
    "ext.uno-cv2": { device: "UNO Synth PRO X", label: "CV/GATE OUT 2", signal: "cv", direction: "out", high: 5 },
    "uno-audio-in": { device: "UNO Synth PRO X", label: "AUDIO IN · mono", signal: "audio", direction: "in" },
    "ext.uno-audio-l": { device: "UNO Synth PRO X", label: "OUT L · ¼″", signal: "audio", direction: "out" },
    "sq1-2600-midi": { device: "Behringer 2600", label: "MIDI IN · rear", signal: "midi", direction: "in" },
    "uno-2600-audio-l": { device: "Behringer 2600", label: "L OUTPUT · 3.5 mm", signal: "audio", direction: "out" },
    "key.gate": { signal: "gate", direction: "out", high: 10 },
    "f.v2cv": { signal: "cv", direction: "in", max: 10 },
    "f.ring": { signal: "audio", direction: "in" }
  };

  const name = id => ports[id]?.device ? ports[id].device + " · " + ports[id].label : H.name(id);
  const wire = (from, to, caption) => ({ from, to, caption });
  const seqNotes = wire("ext.sq1-midi", "uno-midi-in", "MIDI · Korg adapter + 5-pin DIN cable");
  const thruNotes = wire("uno-midi-out", "sq1-2600-midi", "MIDI · 5-pin DIN cable");

  const recipes = [
    {
      id: "sq-riff", group: "MIDI", title: "One riff, a new voice",
      intro: "Play the UNO from SQ-1 and hear the same notes through two different filter types.",
      gear: ["SQ-1", "UNO"], wires: [seqNotes],
      setup: [["SQ-1", "Set SEQUENCER MODE to Parallel Order (→). Set CV A BEHAVIOR to CHROMA, range 1V, and try an eight-step bass line on row A."],
        ["UNO", "In SETUP → MIDI, set CHANNEL IN to match SQ-1 row A. Pick a bass preset. Open Filter 2 far enough to hear Filter 1 clearly, and set Filter 1 CUTOFF near the middle."]],
      states: [["A · Low-pass", "Set Filter 1 to LPF.", "Listen for a rounded bass with its upper edge softened."],
        ["B · High-pass", "Switch Filter 1 to HPF and leave the notes and cutoff where they are.", "Listen for the bottom thinning while the upper part of the riff keeps playing."]],
      why: "The SQ-1 sends the phrase. The UNO supplies the oscillator and filter sound. Filter 1 can pass either the frequencies below cutoff or those above it."
    },
    {
      id: "sq-filter", group: "CV", title: "Let B paint the accents",
      intro: "Use SQ-1 row A for UNO notes and row B as a sequenced filter control.",
      gear: ["SQ-1", "UNO"], wires: [seqNotes, wire("ext.sq1-b", "uno-cv1-in", "CV · 3.5 mm TS cable")],
      matrix: [["CV 1 IN", "Filter 1 Cutoff"]],
      setup: [["SQ-1", "Use Parallel Order (→). Keep B gates enabled, set CV B RANGE to 1V and CV B BEHAVIOR to LINEAR. Try B knob positions low, high, low, medium, high, low, medium, low."],
        ["UNO", "Match CHANNEL IN to SQ-1 row A. For this input use MIDI or Internal clock reception, with CV SYNC receive disengaged. Put Filter 1 in LPF, turn its cutoff down until the riff sounds mellow, and leave Filter 2 open."]],
      states: [["A · Keep the notes", "Add the matrix route shown and start with AMOUNT at zero.", "Hear the note pattern with a mostly fixed brightness."],
        ["B · Add the other row", "Raise matrix AMOUNT gradually. Leave row A unchanged.", "The bright spots should follow the B pattern. Swap two B knob positions to shift the accents."]],
      why: "In Parallel Order the two rows run together. The UNO receives MIDI for pitch and a separate control voltage for Filter 1. The SQ-1's MIDI row B uses the next channel."
    },
    {
      id: "sq-echo", group: "CV", title: "Put echoes on the offbeats",
      intro: "Keep the bass itself steady and let SQ-1 row B move the UNO's delay amount.",
      gear: ["SQ-1", "UNO"], wires: [seqNotes, wire("ext.sq1-b", "uno-cv1-in", "CV · 3.5 mm TS cable")],
      matrix: [["CV 1 IN", "Delay Amount"]],
      setup: [["SQ-1", "Use Parallel Order (→), CV B RANGE 1V and LINEAR. Leave B gates active. Make a sparse riff on A and raise a few of the B knobs."],
        ["UNO", "Match CHANNEL IN to SQ-1 A. Keep CV SYNC receive disengaged. Select a delay and use low feedback. Start with a modest delay amount."]],
      states: [["A · Steady echoes", "Keep the matrix AMOUNT at zero and listen to the repeat level.", "The effect stays at the base amount."],
        ["B · Patterned echoes", "Raise the route's AMOUNT gradually. Try high B steps just before gaps in row A.", "Listen for where the repeats stand out. Adjust feedback and leave enough space to hear the tails."]],
      why: "The delay receives the same note pattern in both setups. Row B changes the delay amount over time. The result depends on delay time, feedback and how the effect handles its amount."
    },
    {
      id: "layers", group: "MIDI", title: "Two synths, one phrase",
      intro: "Send one SQ-1 riff through the UNO's DIN Soft Thru and layer the UNO and 2600.",
      gear: ["SQ-1", "UNO", "2600"], wires: [seqNotes, thruNotes], patch: "bass",
      setup: [["SQ-1", "Run a riff on A in Parallel Order. Use row A's channel and lower or mute the notes on any other MIDI channels at the destination."],
        ["UNO", "Set CHANNEL IN to row A and temporarily enable SOFT THRU in SETUP → MIDI. Pick a contrasting preset. Mute monitoring while you add the cable. Use one MIDI path to the 2600."],
        ["2600", "Set its MIDI receive channel to row A. Match the faders in Panel setup. Monitor the two synths on separate mixer channels."]],
      states: [["A · Hear the anchor", "Listen to the UNO alone at the mixer first.", "Get the pitch and rhythm as a reference."],
        ["B · Bring up the 2600", "Raise the separate 2600 mixer channel. Use VCO tuning to put the two sounds in the same register or an octave apart.", "Listen for which layer adds a body, an edge or space around the same notes."]],
      why: "Soft Thru copies the DIN input messages to DIN OUT. Each synth separately makes its own audio from the same notes."
    },
    {
      id: "uno-lfo", group: "CV", title: "Borrow the UNO's LFO",
      intro: "Turn the UNO into a control source for the 2600's filter while the 2600 makes the sound.",
      gear: ["UNO", "2600"], wires: [wire("ext.uno-cv1", "f.v2cv", "CV · 3.5 mm TS cable")], patch: "drone",
      matrix: [["LFO 1", "CV OUT 1"]],
      setup: [["UNO", "Set LFO 1 to Triangle, SYNC off and a slow rate. Use a free matrix slot and keep SETUP → SYNC SEND away from CV SYNC while using this CV output."],
        ["2600", "Match the drone faders and tune the saw. Patch into the VCF CONTROL jack marked VCO 2 sine. Start with that receiving fader low."]],
      states: [["A · Slow triangle", "Raise the UNO matrix AMOUNT from zero, then adjust the 2600 receiving fader.", "Hear the brightness rise and fall around the drone."],
        ["B · A switch in color", "Switch LFO 1 WAVE from Triangle to Square. Keep the receiving fader where it is.", "The gradual sweep should become a back-and-forth change in brightness."]],
      why: "The matrix sends the LFO to a rear CV output. A cable at VCF CONTROL replaces the factory VCO 2 sine feed on that fader."
    },
    {
      id: "uno-env", group: "CV", title: "One note opens two filters",
      intro: "Play the UNO and give a free-running 2600 a separate filter envelope from the UNO.",
      gear: ["UNO", "2600"], wires: [wire("ext.uno-cv2", "f.v2cv", "CV · 3.5 mm TS cable")], patch: "drone",
      matrix: [["Filter Env", "CV OUT 2"]],
      setup: [["UNO", "Choose a playable patch. Use a free matrix slot and a low starting AMOUNT. Keep SETUP → SYNC SEND away from CV SYNC. Select the FILTER envelope and start with fast attack, short decay and low sustain."],
        ["2600", "Leave the drone running. Route the CV to the cutoff control shown. Start with the 2600 filter fairly closed and raise the receiving fader a little."]],
      states: [["A · A quick opening", "Play single notes on the UNO, allowing a gap between them.", "Listen for a short opening in the drone from each note."],
        ["B · A longer opening", "Turn up DECAY on the UNO FILTER envelope, leaving the pitches and gates alone.", "The bright part of the drone should linger. Change the 2600 fader for depth."]],
      why: "The UNO envelope shapes cutoff on the 2600. The 2600 voice can keep running even after the UNO note has ended."
    },
    {
      id: "uno-to-2600", group: "Audio", title: "UNO through the 2600",
      intro: "Hear the UNO as the oscillator source for the 2600 filter.",
      gear: ["UNO", "2600"], wires: [wire("ext.uno-audio-l", "f.ring", "Mono audio · ¼″ TS to 3.5 mm TS")], patch: "audio",
      setup: [["UNO", "Play an open, dry preset. Begin with the UNO output volume at minimum, then bring it up slowly with the 2600 monitoring low."],
        ["2600", "Patch into the VCF AUDIO jack marked RING MOD. The cable replaces the ring output at that input. Monitor the 2600 only for this comparison and keep the reverse audio route disconnected."]],
      states: [["A · Open path", "Start with the 2600 filter fairly open and resonance low.", "Hear the UNO voice through the 2600's VCF path."],
        ["B · Sweep the 2600 filter", "Lower 2600 INITIAL FILTER FREQUENCY during a held UNO note.", "The upper edge should recede. If the input sounds harsh at open cutoff, lower the UNO output."]],
      why: "The UNO provides audio here, so its own notes and envelopes still matter. The 2600 shapes that audio in its filter and passes it through the direct VCF mixer path."
    },
    {
      id: "2600-to-uno", group: "Audio", title: "A 2600 voice through UNO",
      intro: "Compare an external signal passed through the UNO with the same signal fed into its filters.",
      gear: ["UNO", "2600"], wires: [wire("uno-2600-audio-l", "uno-audio-in", "Mono audio · 3.5 mm TS cable")], patch: "audioSend",
      setup: [["2600", "Use the drone in Panel setup. Begin with both mixer audio faders down and turn up the shown Mixer VCF fader slowly. Keep the reverse audio route disconnected."],
        ["UNO", "Select SETUP → AUDIO → PRESET, then locate the external input routing in EDIT PRESET → MIXER. Lower the UNO oscillator levels to isolate the input. Monitor the UNO. Use a held UNO key if the processed path needs its amp envelope open."]],
      states: [["A · POST", "Set external audio routing to POST. Keep monitor volume low during the comparison.", "Hear the 2600 tone through the clean input path."],
        ["B · PRE", "Set the routing to PRE and sweep UNO Filter 1 CUTOFF. Keep Filter 2 open and try a held UNO note.", "Listen for the UNO filters reshaping the external drone. Match the perceived levels before comparing."]],
      why: "POST makes AUDIO IN part of a daisy chain. PRE puts it before the UNO filters so it can be shaped by the synth engine."
    },
    {
      id: "filters", group: "UNO", title: "Build a moving band",
      intro: "Use both UNO filters on a held note, then reroute them with one button.",
      gear: ["UNO"], wires: [],
      setup: [["UNO", "Choose a sustained bright patch, keep resonance low, and turn LINK off for separate cutoff controls. Select HPF on Filter 1 and a low-pass slope on Filter 2. Set the high-pass cutoff below the low-pass cutoff."]],
      states: [["A · Series", "Use PAR to select series routing. Move Cutoff 1 a little as a note holds.", "Listen for a band of frequencies between the high-pass and low-pass cutoffs."],
        ["B · Parallel", "Switch PAR to parallel with the cutoffs in the same places.", "Listen for the two filter branches being heard together. Lower the output as needed when comparing."]],
      why: "In series the tone crosses both filters. In parallel each filter receives a branch of the signal. The routing changes the way their responses combine."
    },
    {
      id: "uno-seq", group: "UNO", title: "Draw a second melody with cutoff",
      intro: "Keep the pitches in the UNO's sequencer and record a different contour on the filter.",
      gear: ["UNO"], wires: [],
      setup: [["UNO", "Use a scratch preset or unsaved copy of a sequence you are happy to edit. Record a simple repeated figure. Keep Filter 2 sufficiently open so you can hear Filter 1."]],
      states: [["A · Notes alone", "Play the pattern and hold the same Cutoff 1 for a loop.", "Hear which beats already have rhythmic emphasis."],
        ["B · Capture the contour", "Hold REC and press PLAY to enter real-time recording, then sweep Cutoff 1 over the loop. Compare on playback.", "Listen for the cutoff pattern repeating independently of the notes."]],
      why: "The UNO sequencer records synth parameters as well as notes. A filter pass can change the shape of a phrase even with identical pitches."
    }
  ];

  const byId = Object.fromEntries(recipes.map(recipe => [recipe.id, recipe]));
  const preset = id => ({ version: 1, id, variant: "a", channel: 1, preset: "" });
  const valid = state => state?.version === 1 && Object.hasOwn(byId, state.id) && ["a", "b"].includes(state.variant) &&
    Number.isInteger(state.channel) && state.channel >= 1 && state.channel <= 16 &&
    typeof state.preset === "string" && state.preset.length <= 80;

  function createPatch(state, previous) {
    if (!valid(state)) throw new Error("Choose a valid UNO setup.");
    const recipe = byId[state.id];
    if (valid(previous?.uno) && previous.uno.id === state.id) {
      const patch = structuredClone(previous);
      if (recipe.patch === "audio" && previous.uno.variant !== state.variant) {
        patch.settings["f.cutoff"] = state.variant === "a" ? 66 : 35;
      }
      patch.uno = structuredClone(state);
      return patch;
    }
    let patch = { version: 1, model: H.model, settings: {}, cables: [], drive: "unknown" };
    if (recipe.patch) {
      if (recipe.patch === "audio") {
        patch.settings = { ...H.defaultSettings(), "f.ring": 40, "f.cutoff": state.variant === "a" ? 66 : 35,
          "f.fine": 50, "f.res": 14, "mix.f": 42, "mix.pan": 50 };
        patch.drive = "unknown";
      } else {
        [patch] = C.compile(recipe.patch === "bass" ? "gentle saw bass with filter envelope" : "gentle saw drone");
        if (recipe.patch === "audioSend") {
          Object.assign(patch.settings, { "mix.f": 32, "mix.a": 0, "amp.gain": 0 });
          patch.monitor = "mix.l";
        }
      }
      for (const route of recipe.wires) {
        if (!route.from.startsWith("ext.uno-") || !H.ports[route.to]) continue;
        const source = ports[route.from];
        patch.external ??= {};
        patch.external[route.from] = { label: name(route.from), type: source.signal, ...(source.high ? { range: [0, source.high] } : {}) };
        patch.cables.push({ from: route.from, to: route.to });
        if (route.to === "f.v2cv") patch.settings[route.to] = 22;
      }
    }
    patch.name = recipe.title;
    patch.uno = structuredClone(state);
    return patch;
  }

  function checkRoute(from, to) {
    const source = ports[from];
    const input = ports[to];
    if (source?.direction !== "out" || input?.direction !== "in") return { level: "choose", text: "Choose an output and an input." };
    if (source.device && source.device === input.device) {
      return { level: "stop", text: "These jacks are on the same instrument. Use the internal routing shown in the experiment." };
    }
    if (input.max !== undefined && source.high > input.max) {
      return { level: "stop", text: source.high + " V exceeds this input's documented " + input.max + " V ceiling. Choose a lower-voltage signal or use MIDI." };
    }
    if (![input.signal].flat().includes(source.signal)) {
      return { level: "stop", text: "These jacks use different signal types. Pick an input meant for this signal." };
    }
    if (source.signal === "audio") return { level: "check", text: "Mono audio route. Start with the sending level and monitoring low. Use only one direction between the two synths." };
    if (source.signal === "midi") return { level: "check", text: "DIN MIDI. Match channels and use the Korg adapter on SQ-1 MIDI OUT." };
    return { level: "check", text: "The documented levels fit in this direction. " + (source.note ?? "Check the matrix assignment and start with a low modulation amount.") };
  }

  function cardLines(state, t = value => value) {
    if (!valid(state)) return [];
    const recipe = byId[state.id];
    const [title, change, listen] = recipe.states[Number(state.variant === "b")];
    const lines = ["", "## UNO Synth PRO X · " + recipe.title, title, change];
    if (state.preset.trim()) lines.push(t("UNO preset reference:") + " " + state.preset.trim());
    if (recipe.wires.some(port => ports[port.from].signal === "midi")) lines.push("MIDI channel: " + state.channel);
    for (const route of recipe.wires) lines.push("- " + t(name(route.from)) + " → " + t(name(route.to)) + " · " + t(route.caption));
    for (const [from, to] of recipe.matrix ?? []) lines.push("- " + t("Matrix") + " · " + from + " → " + to);
    for (const [device, action] of recipe.setup) lines.push("- " + device + " · " + t(action));
    lines.push("Listen for: " + listen);
    return lines.map(t);
  }

  const api = { ports, recipes, byId, name, preset, valid, createPatch, checkRoute, cardLines };
  if (cli) module.exports = api;
  else root.UNODiscovery = api;
})(globalThis);
