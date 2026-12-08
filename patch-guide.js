"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const A = cli ? require("./analysis.js") : root.Analysis2600;
  const C = cli ? require("./compiler.js") : root.Compiler2600;

  const starters = [
    { label: "A tone that slowly brightens", detail: "A held sound with a moving filter and space around it.",
      query: "Slow gentle saw drone with filter sweep and reverb" },
    { label: "A note with a wobble", detail: "Play notes whose pitch moves gently.",
      query: "Slow gentle triangle lead with vibrato and reverb" },
    { label: "A sound with a tail", detail: "Compare a played note with the reverb faders up and down.",
      query: "Gentle saw pad with reverb" },
    { label: "Several layers of movement", detail: "Two slightly detuned oscillators, shifting pulse shape, filter motion and reverb.",
      query: "Slow pulse pad with PWM, detune, filter sweep and reverb" }
  ];

  const requestFields = [
    { id: "voice", label: "Sound", options: [
      ["pad", "Soft sustained sound"], ["lead", "Played lead"], ["drone", "Continuous tone"],
      ["bass", "Bass"], ["bass pluck", "Short bass note"], ["pluck", "Pluck"], ["percussion", "Percussion"]
    ] },
    { id: "space", label: "Space", options: [["reverb", "With reverb"], ["without reverb", "Dry"]] },
    { id: "speed", label: "Speed", options: [["slow", "Slow"], ["fast", "Fast"]] },
    { id: "waves", label: "Waveforms", multiple: true, options: [
      ["saw", "Saw"], ["pulse", "Pulse"], ["triangle", "Triangle"], ["sine", "Sine"],
      ["noise", "Noise"], ["ring mod", "Ring mod"]
    ] },
    { id: "motion", label: "Movement", multiple: true, options: [
      ["lfo", "LFO · choose later"], ["filter sweep", "Brightness sweep"], ["vibrato", "Pitch wobble"],
      ["tremolo", "Volume swell"], ["pwm", "Pulse shape · PWM"], ["detune", "Beating · detune"]
    ] },
    { id: "depth", label: "Depth", more: true, options: [["gentle", "Gentle"], ["strong", "Strong"]] },
    { id: "color", label: "Tone", more: true, options: [
      ["dark", "Dark"], ["bright", "Bright"], ["resonant", "Resonant"]
    ] },
    { id: "performance", label: "Play with", more: true, options: [
      ["midi", "MIDI"], ["manual button", "MANUAL button"], ["clock envelopes", "Clocked envelopes"]
    ] },
    { id: "extra", label: "Envelopes, steps and oscillator tricks", more: true, multiple: true, options: [
      ["filter envelope", "Filter envelope"], ["pitch envelope", "Pitch envelope"],
      ["stepped pitch", "Random pitch steps"], ["stepped cutoff", "Random filter steps"],
      ["smoothed", "Smooth the steps"], ["clock on notes", "New step on each note"],
      ["blended with square lfo", "Blend steps with square LFO"],
      ["audio-rate fm", "Audio-rate FM"], ["hard sync", "Hard sync"], ["4072", "4072 filter"]
    ] }
  ];

  const optionHelp = {
    pad: "The note swells in and fades out after you let go. Hold a note and listen through the release.",
    lead: "A note that speaks quickly and stays clear while you hold it. A good base for hearing pitch or filter movement.",
    drone: "A continuous sound you can shape without playing notes. Useful for hearing slow movement.",
    bass: "A lower starting register with enough sustain for held notes and bass lines.",
    "bass pluck": "A low note with a sharp front that falls away quickly, even if you keep holding it.",
    pluck: "A quick hit followed by a drop in level. Leave a gap between notes to hear the shape.",
    percussion: "Short, hit-like envelopes. Pick Noise for a hiss or an oscillator for a pitched hit.",
    reverb: "Adds a tail after the sound. Play a short note and listen in the gap. The two REVERB faders set how much you hear.",
    "without reverb": "Sets the reverb faders down so you can hear the note and its envelope on their own.",
    slow: "Gives the movement more time between changes. With no repeating movement, it gives the note a longer rise and tail.",
    fast: "Makes supported sweeps, steps or clock pulses come quicker. With no repeating movement, it shortens the rise and tail.",
    pulse: "A hollow, buzzy wave. Change its PULSE WIDTH to hear the tone thin out. Add PWM to move that control with a signal.",
    noise: "A hiss you can shape with the filter and envelope. Try Percussion for short bursts.",
    "ring mod": "Combines two oscillators into bell-like or clangy tones. Sweep the second oscillator’s tuning. Start with Ring mod as the only waveform.",
    lfo: "A slow repeating signal. Pick brightness, pitch, loudness or pulse shape to give it something to move.",
    "filter sweep": "Makes the same note drift from dull to bright and back. The signal goes to a VCF CONTROL input.",
    vibrato: "Moves the pitch a little up and down while you hold a note. The signal goes to an oscillator FM CONTROL input.",
    tremolo: "Makes the volume rise and fall repeatedly. The VCA needs some INITIAL GAIN for this patch, so it can keep sounding between notes.",
    pwm: "Moves the width of a pulse while the note plays. Listen for the tone getting thinner and fuller. Pair it with Pulse.",
    detune: "Two nearby pitches rub against each other, making a slow beat. Nudge FINE TUNE on one oscillator to change the beat speed.",
    gentle: "Keeps the movement close to the original sound. Start here if you want to hear the note clearly through the effect.",
    strong: "Gives supported modulation more travel. Listen for wider jumps or a bigger swing, depending on the destination.",
    dark: "Starts with the filter lower, so less of the sharp high end comes through.",
    bright: "Starts with the filter higher, so more of the waveform’s buzz or edge comes through.",
    resonant: "Emphasizes a narrow band around the filter cutoff. Move cutoff to hear that ringing edge travel.",
    midi: "Play notes from your MIDI device. Pitch follows the note and the envelopes follow its gate.",
    "manual button": "Use MANUAL on the 2600 to fire the envelopes. Play the rhythm with the button and set the pitch on the oscillators.",
    "clock envelopes": "The S/H clock fires the envelopes over and over. Use the switch below MANUAL and turn S/H RATE to set the pace.",
    "filter envelope": "Each hit reshapes brightness. Try a fast attack and short decay for a bright snap that settles into a darker note.",
    "pitch envelope": "Pitch bends along the envelope shape on each hit. Use a small amount for a flick at the start, or more for a drum-like sweep.",
    "stepped pitch": "Sample & Hold gives the oscillator a new random pitch offset on each clock tick. Expect jumps that can land between notes.",
    "stepped cutoff": "Sample & Hold jumps the filter to a new random position on each tick. Hold a note to hear the changing brightness.",
    smoothed: "Runs the steps through LAG so each jump turns into a glide. Pair with random pitch or filter steps.",
    "clock on notes": "Takes a new random sample when the MIDI gate rises. Leave a gap between notes and pair with random pitch or filter steps.",
    "blended with square lfo": "Mixes the random steps with a repeating high/low signal. Listen for a regular back-and-forth underneath the random motion.",
    "audio-rate fm": "One fast oscillator moves another’s pitch. Start with the FM fader low, then raise it for a metallic edge. Try changing the second oscillator’s tuning.",
    "hard sync": "VCO 1 restarts another oscillator’s wave. Sweep the synced oscillator’s frequency to hear the shape change against VCO 1.",
    "4072": "Chooses the 4072 VCF mode. Compare it with 4012 using the same patch, cutoff and resonance."
  };

  function requestHints(parts) {
    const waves = parts.waves ?? [];
    const motion = parts.motion ?? [];
    const extra = parts.extra ?? [];
    const hints = [];
    if (waves.includes("ring mod") && (waves.length > 1 ||
        motion.some(token => ["pwm", "detune"].includes(token)) ||
        extra.some(token => ["audio-rate fm", "hard sync"].includes(token)))) {
      hints.push({ text: "This Ring mod plan uses two oscillators. Try it as the only waveform, with PWM, detune, FM and sync off.",
        actions: [{ field: "waves", token: "ring mod", label: "Remove Ring mod", remove: true }] });
    } else if (motion.includes("pwm") && waves.length && !waves.includes("pulse")) {
      hints.push({ text: "PWM needs a pulse you can hear.", actions: [
        waves.length < 3 ? { field: "waves", token: "pulse", label: "Add Pulse" }
          : { field: "waves", token: "pulse", label: "Use Pulse only", replace: true }
      ] });
    } else if (waves.length > 3) {
      hints.push({ text: "The guide can start with up to three waveforms. Turn off one of the selected waveforms.", actions: [] });
    } else if (waves.length === 1 && waves[0] === "noise" &&
        (motion.some(token => ["vibrato", "detune"].includes(token)) ||
         extra.some(token => ["pitch envelope", "stepped pitch", "audio-rate fm", "hard sync"].includes(token)))) {
      hints.push({ text: "Noise alone has no note pitch to move. Give it an oscillator layer.", actions: [
        { field: "waves", token: "saw", label: "Add Saw" }
      ] });
    }
    if (extra.some(token => ["smoothed", "clock on notes", "blended with square lfo"].includes(token)) &&
        !extra.some(token => ["stepped pitch", "stepped cutoff"].includes(token))) {
      hints.push({ text: "Choose what the steps should move first.", actions: [
        { field: "extra", token: "stepped cutoff", label: "Step the filter" },
        { field: "extra", token: "stepped pitch", label: "Step the pitch" }
      ] });
    }
    if (extra.includes("clock on notes") && ["manual button", "clock envelopes"].includes(parts.performance)) {
      hints.push({ text: "New step on each note uses the MIDI gate. Choose MIDI for this combination.", actions: [
        { field: "performance", token: "midi", label: "Use MIDI", replace: true }
      ] });
    }
    return hints;
  }

  const requestExamples = [
    { label: "A sound with a tail", parts: { voice: "pad", depth: "gentle", waves: ["saw"], space: "reverb" } },
    { label: "A short, dark bass note", parts: { voice: "bass pluck", waves: ["saw"], color: "dark", extra: ["filter envelope"] } },
    { label: "LFO + reverb", parts: { motion: ["lfo"], space: "reverb" } },
    { label: "A new pitch step per note", parts: { voice: "lead", waves: ["saw"], extra: ["stepped pitch", "clock on notes"] } },
    { label: "A metallic FM lead", parts: { voice: "lead", waves: ["sine"], depth: "gentle", extra: ["audio-rate fm"] } },
    { label: "Several layers of movement", parts: {
      voice: "pad", speed: "slow", waves: ["pulse"], motion: ["pwm", "detune", "filter sweep"], space: "reverb"
    } }
  ];

  function composeRequest(parts) {
    const tone = [parts.speed, parts.depth, parts.color, ...(parts.waves ?? []), parts.voice].filter(Boolean);
    const effects = [...(parts.motion ?? []), ...(parts.extra ?? []), parts.space, parts.performance].filter(Boolean);
    if (!tone.length && effects.length === 1 && effects[0] === "without reverb") tone.push("saw lead");
    return [tone.join(" "), effects.join(", ")].filter(Boolean).join(" with ");
  }

  const choices = [
    { label: "Make the tone brighter and darker", description: "filter sweep" },
    { label: "Make the pitch wobble", description: "vibrato" },
    { label: "Make the sound rise and fall", description: "tremolo" }
  ];
  const aliases = [
    ["ég vil|ég vill|mig langar(?: í)?|geturðu gert|gerðu|prófaðu|i want(?: to)?|i would like|can you make|bara", ""],
    ["án reverbs?|ekkert reverb|án óms", "without reverb"],
    ["reverb[- ]?magnið|reverb[- ]?magni|reverb[- ]?magn|reverbið sjálft|ómmagnið", "reverb level"],
    ["reverbið|reverbi|reverbið mitt|ómur|ómi|óminn", "reverb"],
    ["hægt|hægur|hægan|hæg|rólega", "slow"],
    ["hratt|hraður|hraðan|hröð", "fast"],
    ["mjúkt|mjúkur|mjúkan|mjúk", "gentle"],
    ["djúpt|djúpur|djúpan", "deep"],
    ["síusveifla|síusveiflu|síusóp|filter[- ]sóp", "filter sweep"],
    ["síunni|síuna|síu|sía|síufilternum|filternum|filterinn", "filter"],
    ["tónhæðina|tónhæðinni|tónhæð|pitchið", "pitch"],
    ["hljóðstyrkinn|hljóðstyrkur|hljóðstyrk", "volume"],
    ["bassann|bassa|bassi", "bass"],
    ["sagtönn|sagtönninni|sögun", "saw"],
    ["þríhyrningur|þríhyrning|þríhyrningsbylgja", "triangle"],
    ["púls|púlsbylgja", "pulse"],
    ["tónsveiflu|tónsveifla|víbrató", "vibrato"],
    ["hreyfa|sveifla", "modulate"],
    ["með", "with"],
    ["og", "and"],
    ["á|í", "to"]
  ];
  const lfo = /\blfo\b/i;
  const reverbLevel = /\b(?:(?:reverb|wet)[- ](?:amount|level|depth|mix|tail)|(?:amount|level|mix|depth) of (?:the )?reverb)\b/i;
  const directReverb = /\blfo\s*(?:(?:->|→)\s*|(?:to|into|controls?|modulates?)\s+)(?:the\s+)?reverb\b/i;
  const directLfo = [
    [/\blfo\s*(?:(?:->|→)\s*|(?:to|into|on|modulates?)\s+)(?:the\s+)?(?:filter(?: cutoff)?|cutoff)\b/i, "filter sweep"],
    [/\blfo\s*(?:(?:->|→)\s*|(?:to|on|modulates?)\s+)(?:the\s+)?pitch\b/i, "vibrato"],
    [/\blfo\s*(?:(?:->|→)\s*|(?:to|on|modulates?)\s+)(?:the\s+)?(?:volume|level|amplitude)\b/i, "tremolo"],
    [/\blfo\s*(?:(?:->|→)\s*|(?:to|on|modulates?)\s+)(?:the\s+)?(?:pulse width|pwm)\b/i, "pwm"],
    [/\bmodulate\s+(?:the\s+)?(?:filter(?: cutoff)?|cutoff)\s+with\s+(?:an?\s+)?lfo\b/i, "filter sweep"]
  ];

  function translate(query) {
    let result = query.trim().toLowerCase().replace(/[‐‑–—]/g, "-");
    for (const [phrase, word] of aliases) {
      const boundary = new RegExp("(?<![\\p{L}\\p{N}])(?:" + phrase + ")(?![\\p{L}\\p{N}])", "gu");
      result = result.replace(boundary, word);
    }
    return result.replace(/\s+/g, " ").trim();
  }

  function offer(message, options = starters) {
    return { message, options };
  }

  function wetAdvice() {
    return offer(
      "The 2600 sets reverb amount with its two reverb faders. A patch you can try on its panel sends a moving tone into the reverb while the amount stays at the fader setting.",
      [{ label: "Try a moving tone with reverb", query: starters[0].query },
       { label: "Hear just what the reverb adds", query: starters[2].query }]
    );
  }

  function explain(patch, intent) {
    const report = A.analyze(patch);
    const roles = [
      ["cutoff", intent.filterSweep || intent.stepped],
      ["pitch", intent.vibrato || intent.stepped || intent.audioFM],
      ["pwm", intent.pwm],
      ["vca", intent.tremolo]
    ].filter(([, requested]) => requested).map(([role]) => role);
    const routes = report.links.filter(link => link.audible && roles.includes(link.role) &&
      link.from !== "key.cv" && !link.from.startsWith("env.") && H.controls[link.to]?.kind === "slider");
    const meanings = {
      cutoff: "The filter changes how bright the sound is.",
      pitch: "The oscillator’s pitch moves.",
      pwm: "The pulse changes shape, which changes its tone.",
      vca: "The amplifier changes how loud the sound is."
    };
    const layers = routes.map(link => ({
      from: H.name(link.from),
      to: H.name(link.to),
      effect: meanings[link.role]
    }));
    if (intent.detune) layers.push({ effect: "Two oscillators are tuned slightly apart, so their levels beat against each other." });
    if (intent.reverb) layers.push({ effect: "Reverb adds a tail. The reverb faders set its level." });

    const route = routes[0];
    const tryText = route
      ? "Move the fader at " + H.name(route.to) + " toward minimum, listen for the motion fading, then bring it back."
      : intent.reverb
        ? "Play a short note, then compare it with the two reverb faders lowered. Bring them back to the shown marks."
        : "Move VCF INITIAL FILTER FREQUENCY a little lower and compare the brightness.";
    return { message: "", patch, layers, tryText, alerts: report.issues.filter(issue => issue.level === "warning").map(issue => issue.message) };
  }

  function compile(query) {
    const [patch] = C.compile(query);
    return explain(patch, C.parse(query));
  }

  function suggest(request) {
    const query = translate(request);
    if (!query) return offer("Pick a sound to get started.");
    if (reverbLevel.test(query) || directReverb.test(query)) return wetAdvice();
    for (const [pattern, motion] of directLfo) {
      if (pattern.test(query)) return tryCompile(query.replace(pattern, motion));
    }
    try {
      return compile(query);
    } catch (error) {
      if (!lfo.test(query)) return offer(error.message);
    }

    const base = query.replace(/\blfo\b/ig, " ").replace(/[+,&]/g, " ")
      .replace(/\s+/g, " ").trim().replace(/^and\s+|\s+and$/g, "");
    let intent = null;
    if (base) {
      try {
        intent = C.parse(base);
      } catch (error) {
        return offer(error.message);
      }
      if (intent.filterSweep || intent.vibrato || intent.tremolo || intent.pwm) return tryCompile(base);
    }
    const options = choices.map(choice => ({
      label: choice.label,
      query: [base, choice.description].filter(Boolean).join(" ")
    }));
    if (intent?.reverb) options.push({ label: "Move the reverb amount", query: "LFO to reverb" });
    return offer("What do you want the LFO to move?", options);
  }

  function tryCompile(query) {
    try {
      return compile(query);
    } catch (error) {
      return offer(error.message);
    }
  }

  const api = { starters, suggest, requestFields, requestExamples, composeRequest, optionHelp, requestHints };
  if (cli) module.exports = api;
  else root.PatchGuide2600 = api;
})(globalThis);
