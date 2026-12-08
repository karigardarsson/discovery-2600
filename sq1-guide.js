/* A small vocabulary for patterns that the existing SQ-1 workbench can show. */
"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const Q = cli ? require("./sq1.js") : root.SQ1Discovery;
  const accentWord = "(?:accentar|ahersl(?:a|u(?:r|m)?))";
  const fields = [
    { id: "target", label: "What should move?", options: [
      ["riff", "Bass riff", "MIDI on row A plays the 2600. Change the timing or tune the steps by ear.", "bass(?: riff)?|riff|notes|midi|bassi|bassa|bassalina|notur|laglina"],
      ["color", "Riff with filter accents", "Row A plays notes. Row B sends CV to the 2600 filter.", "riff with filter accents|filter accents?|filter|cutoff|brightness|siuhreyfing|sian|siu(?:na|nni)?|filterinn|birtu"],
      ["clock", "Clock the 2600 switch", "SYNC OUT sets the pace of the electronic switch on the 2600.", "clock the 2600 switch|clock the switch|clock|sync|klukka[n]?|klukku(?:na)?|taktskipti"]
    ] },
    { id: "shape", label: "Notes", options: [
      ["pedal", "One note", "Hear the rhythm or the filter clearly while pitch stays put.", "one note|same note|pedal tone|eina notu|ein nota|sama notan?"],
      ["climb", "Climbing notes", "Move upward in small steps and let the last notes turn back down.", "climbing notes|climb(?:ing)?|ascending|haekkandi|upp a vid"],
      ["leaps", "Wide jumps", "Jump across most of an octave and back to the lowest note.", "wide jumps|wide leaps|octave jumps|stor(?:um|ar)? hoppum?|stor(?:um|ar)? stok[k]um?"]
    ] },
    { id: "rhythm", label: "Space between notes", options: [
      ["rests", "Leave rests", "A dark gate step stays in the loop and leaves a gap.", "leave rests|rests?|gaps?|pasur|pausur|pasum|thagnir|thogn"],
      ["skip", "Skip a step", "The active-step switch takes time out of the loop.", "skip a step|skip(?: step 4)?|shorter loop|sleppa skrefi|sleppa skrefum|styttri lykkju"],
      ["steady", "Play every step", "Every step has a gate and takes its turn.", "play every step|no rests|every step|oll skref|an pasa"]
    ] },
    { id: "speed", label: "Pace", options: [
      ["slow", "Slow", "A lower starting point on SPEED, with more time to hear each move.", "slow(?:er|ly)?|haegt|haeg(?:ur|an|t)?|rolega"],
      ["fast", "Fast", "A higher SPEED setting. Listen for what changes when there is less time between steps.", "fast(?:er)?|quick(?:er|ly)?|hratt|hrad(?:ur|an|a|t)?"]
    ] },
    { id: "gate", label: "Gate length", options: [
      ["short", "Short gates", "Lower DUTY. It gives the envelope less time before release.", "short gates?|short notes?|stutt(?:ar)? (?:got|notur)|stutt gate"],
      ["long", "Long gates", "Raise DUTY. The envelope has more time to rise or sustain.", "long gates?|long notes?|long(?:ar|um)? (?:got|notur)|langt gate"]
    ] },
    { id: "accent", label: "Filter accents", options: [
      ["soft", "Gentle accents", "Keep the B knobs close together for a smaller swing in cutoff.", `gentle accents?|soft accents?|subtle accents?|(?:mjuk|vaeg)(?:a|ar|ir|um)? ${accentWord}`],
      ["bold", "Strong accents", "Spread the B knobs apart to make some notes noticeably brighter.", `strong accents?|bold accents?|deep accents?|(?:sterk(?:a|ar|ir|um)?|mik(?:il|la|lar|lum)) ${accentWord}`]
    ] }
  ];
  const examples = [
    { label: "A bass line with room to breathe", parts: { target: "riff", rhythm: "rests", speed: "slow", gate: "short" } },
    { label: "One note, shifting colors", parts: { target: "color", shape: "pedal", rhythm: "steady", accent: "bold" } },
    { label: "A loop that turns around early", parts: { target: "riff", shape: "leaps", rhythm: "skip" } },
    { label: "Faster switch handoffs", parts: { target: "clock", speed: "fast" } }
  ];

  function describe(parts) {
    return fields.map(field => field.options.find(([token]) => token === parts[field.id])?.[1]).filter(Boolean).join(" · ");
  }

  function build(parts) {
    if (!describe(parts)) return { message: "Pick a direction or start with an example." };
    const id = parts.target === "clock" ? "clock" : parts.target === "color" || parts.accent ? "color" : "riff";
    if (id === "clock" && (parts.shape || parts.rhythm || parts.gate || parts.accent)) {
      return { message: "Switch handoffs use SYNC OUT. Try changing Pace here, or choose a riff to change its notes, gates and accents." };
    }
    const state = Q.preset(id);
    const notes = {
      pedal: [0, 0, 0, 0, 0, 0, 0, 0],
      climb: [0, 2, 3, 5, 7, 10, 12, 7],
      leaps: [0, 12, 3, 10, 0, 7, 12, 5]
    }[parts.shape];
    const accents = {
      soft: [40, 32, 38, 49, 41, 34, 46, 37],
      bold: [25, 93, 22, 58, 92, 18, 70, 27]
    }[parts.accent];
    if (parts.speed) state.speed = parts.speed === "slow" ? 22 : 68;
    if (parts.gate) state.duty = parts.gate === "short" ? 25 : 70;
    for (const [index, step] of state.lanes.A.entries()) {
      if (notes) step.value = Math.round(notes[index] * 100 / 12);
      if (parts.rhythm) step.gate = parts.rhythm === "steady" || (parts.rhythm === "skip" ? index !== 3 : ![2, 5].includes(index));
      if (parts.rhythm === "skip" && index === 3) step.active = false;
    }
    if (accents) state.lanes.B.forEach((step, index) => { step.value = accents[index]; });

    const title = { riff: "Shape the bass line", color: "Give the filter a rhythm", clock: "Set the pace of the handoffs" }[id];
    const why = {
      clock: "SQ-1 SYNC OUT takes over the 2600's S/H clock. The Electronic Switch moves between its two inputs on successive clock pulses.",
      color: "Parallel Order lets row A send MIDI notes while row B sends a separate voltage to the VCF cutoff. Moving row B changes the accents across the same notes.",
      riff: "A rest keeps its place in the loop. A skipped step takes no time. DUTY changes how long each sounding step holds its gate."
    }[id];
    const listen = {
      clock: "Keep the two LF oscillator rates where they are. Try the SPEED setting and listen to how often the filter switches between them.",
      color: "Listen for where the brighter notes land. Try turning the receiving VCF CONTROL fader down and listen to the same line without row B.",
      riff: parts.rhythm === "skip" ? "Listen for the note after A4 arriving early. Compare it with the Starting setup, where the loop leaves time for A4."
        : "Listen for how the notes and gaps share the loop. Try raising or lowering DUTY a little to hear how the envelope follows the gate."
    }[id];
    state.variant = "guide";
    state.guide = { title, request: describe(parts), why, listen };
    return { state };
  }

  const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/æ/g, "ae").replace(/ð/g, "d").replace(/þ/g, "th").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

  function suggest(input) {
    let text = normalize(input);
    const explorations = [
      [/\b(?:cv slide|slide|glide|rennsli)\b/, "slide", "Try CV Slide in the mode explorer. This guide's note patterns play over MIDI, where slide does not carry across."],
      [/\b(?:cv duty random|duty random)\b/, "duty-random", "In CV Duty Random, row B shapes the gate length. Compare it with the separate A/B lanes in Parallel Order."],
      [/\b(?:cv duty)\b/, "duty", "CV Duty gives row B the job of shaping the gate length on A. Open the mode explorer to see the difference."],
      [/\b(?:random|slembi[an]?|tilviljanakennt)\b/, "random", "Random changes which steps play. The mode explorer shows what happens to each row."],
      [/\b(?:16 steps?|16 skref|alternate|parallel turn|reverse)\b/, /\b(?:parallel turn|reverse)\b/.test(text) ? "turn" : /\balternate\b/.test(text) ? "alternate" : "order",
        "Explore how the SQ-1 modes change step order. The guide's editable patterns use Parallel Order."]
    ];
    for (const [pattern, mode, message] of explorations) {
      if (pattern.test(text)) return { mode, message };
    }

    const parts = {};
    for (const field of [...fields.slice(1), fields[0]]) {
      const matches = [];
      for (const [token, label, help, aliases] of field.options) {
        const pattern = new RegExp("\\b(?:" + aliases + ")\\b", "g");
        if (pattern.test(text)) {
          matches.push(token);
          text = text.replace(pattern, " ");
        }
      }
      if (field.id === "target" && matches.length === 2 && matches.includes("color") && matches.includes("riff")) {
        parts.target = "color";
      } else if (matches.length > 1) return { message: "Choose one option for " + field.label.toLowerCase().replace(/\?$/, "") + "." };
      else if (matches.length === 1) parts[field.id] = matches[0];
    }
    const leftover = text.replace(/\b(?:sq 1|sq1|2600|a|an|the|with|and|on|for|to|i|want|make|me|try|row|b|please|eg|vil|mig|langar|i|med|og|a|fyrir|profadu|gerdu)\b/g, " ").trim();
    if (leftover) return { message: "I could not place “" + leftover.replace(/\s+/g, " ") + "”. Try the choices below to show me what should change." };
    return build(parts);
  }

  const api = { build, suggest, describe, fields, examples };
  if (cli) module.exports = api;
  else root.SQ1Guide = api;
})(globalThis);
