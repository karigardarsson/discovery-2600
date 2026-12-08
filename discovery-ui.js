"use strict";

(() => {
  const { is, t, staticText } = globalThis.LabLanguage;
  const H = globalThis.Hardware2600;
  const A = globalThis.Analysis2600;
  const S = globalThis.Safari2600;
  const D = globalThis.Discovery2600;
  const G = globalThis.PatchGuide2600;
  const Q = globalThis.SQ1Discovery;
  const U = globalThis.UNODiscovery;
  const storageKey = "2600-discovery.checkpoints.v1";
  const at = id => document.getElementById(id);
  const panelRows = [
    [["v1", "VCO 1"], ["v2", "VCO 2"], ["v3", "VCO 3"], ["f", "VCF"], ["env", "AR / ADSR"], ["amp", "VCA"], ["mix", "Mixer / Reverb"]],
    [["key", "Keyboard"], ["lfo", "LFO"], ["follow", "Preamp / Follower"], ["ring", "Ring Mod"], ["noise", "Noise"], ["vp", "Voltage Processor"], ["sh", "S/H / Switch"]]
  ];
  const topics = {
    v1: ["VCO 1’s pulse is already at the filter. Its saw feeds Ring Mod. VCO 2 and 3 can sync to VCO 1.",
      "With the VCF VCO 1 pulse audio fader up, sweep VCO 1 PULSE WIDTH and listen to the hollow center of the sound."],
    v2: ["VCO 2 has separate pulse and sine feeds. A pulse can be audio while the sine is used to move another circuit.",
      "In a single-VCO-3 patch, leave VCO 2’s VCF AUDIO fader down. Put VCO 2 in LF and raise only the VCO 2 sine fader in VCF CONTROL."],
    v3: ["VCO 3’s saw feeds the VCF by default. Its other waveforms share tuning and have separate output jacks.",
      "Play the same note before and after patching VCO 3 TRI into the VCF AUDIO jack normally fed by its saw.", 1],
    f: ["The lower AUDIO row mixes sources. The CONTROL row changes cutoff. A plug in one of those jacks replaces the labeled factory feed.",
      "Keep one oscillator audible. Sweep INITIAL FILTER FREQUENCY, then repeat with a little more RESONANCE.", 1],
    env: ["AR shapes the rise and fall around the gate. ADSR adds a decay into a separate sustain level. Their output jacks can send those shapes elsewhere.",
      "With VCA CNTRL LIN · AR open, shorten AR RELEASE and compare two short notes. The ADSR controls can stay where they are.", 0],
    amp: ["The VCA applies a gain control to its audio mix. AR feeds CNTRL LIN and ADSR feeds CNTRL EXPL when those jacks are empty.",
      "Listen on a patch with only the Mixer’s VCA path open. Lift INITIAL GAIN slightly, release the note, then return INITIAL GAIN to minimum.", 0],
    mix: ["Mixer VCF takes the filter directly. Mixer VCA takes the level-shaped output. Both paths can be open at once.",
      "Open Mixer VCF a little during a short MIDI note, then listen after you release it.", 0],
    key: ["KYBD CV follows note pitch. GATE stays high through a held note. TRIG is a short event at a note onset.",
      "On an already audible MIDI patch with VCF KYBD CV unpatched, alternate notes an octave apart with that cutoff-control fader down and then slightly up."],
    lfo: ["The dedicated LFO has separate shape outputs and a delayed sine for vibrato. The three VCOs have their own LF modes.",
      "Use an LF VCO to move the filter, then listen to how the motion changes as you move the VCO’s INITIAL OSCILLATOR FREQUENCY.", 2],
    follow: ["The follower produces a control voltage from the amplitude of incoming audio. The preamp gives you a way to set the level that drives it.",
      "If you have a meter or scope, feed a short hit and a held sound into the preamp at ×10 and low gain. Compare the changing voltage at ENV FOLLOWER OUTPUT."],
    ring: ["Ring Mod multiplies its two inputs. The default sources are VCO 1 saw and VCO 2 sine.",
      "With only the filter’s RING MOD audio fader up and both ring inputs turned up, slowly move VCO 2 FINE TUNE to hear tones move against each other."],
    noise: ["NOISE GEN is a factory source for the VCF and S/H. COLOR changes the balance from slow fluctuations toward brighter noise.",
      "With VCF NOISE GEN audio up and all other VCF audio faders down, move COLOR slowly and compare the two ends."],
    vp: ["The two inverters flip polarity. LAG slows changes in voltage. The four MULT jacks share one passive connection.",
      "Open Modulation Playground’s ‘The light arrives late’ for a two-cable comparison between stepped and smoothed cutoff."],
    sh: ["S/H captures a voltage on each clock edge. The nearby electronic switch uses that clock to alternate contacts between A, B and C.",
      "Crosscurrent routes two slow waves through A/B and takes C to the filter. Move RATE while holding a note.", 2]
  };

  const inputUses = {
    audio: "The audio fader above the jack sets this source’s mix level.",
    pitch: "The signal here moves oscillator pitch. If there’s a fader, start low and raise it to hear how far the pitch moves.",
    pwm: "Moves the shape of the pulse. Turn up the receiving fader while listening to that oscillator’s PULSE output.",
    cutoff: "The fader sets how far the signal moves brightness. Start with a note that has some buzz so there’s something to hear.",
    vca: "The control voltage opens the amplifier.",
    gate: "A gate can hold an envelope open while it stays high.",
    trigger: "A short pulse marks an event, such as the start of a note.",
    clock: "Clock edges determine the timing of this circuit."
  };

  const controlTips = {
    "f.cutoff": "Sets the starting brightness. Lower it to round off the high end, then raise it to hear the edge return.",
    "f.fine": "Makes a smaller adjustment to the filter cutoff. Useful when the cutoff is close to the spot you want.",
    "f.res": "Makes the area around the cutoff stand out. Try a little, then sweep the cutoff to hear the emphasis move.",
    "f.mode": "Selects the 4012 or 4072 low-pass filter circuit. Compare them at the same cutoff and resonance.",
    "env.adsr_d": "How long it takes to fall from the peak to SUS LEVEL while you hold the note.",
    "env.adsr_s": "The level the ADSR settles at while a note is held. Lower it for a pluck that fades even with the key down.",
    "env.route": "Choose what fires the envelopes. UP uses the gate and trigger inputs. DOWN uses S/H CLOCK.",
    "amp.gain": "Opens the VCA even without an envelope. Leave it down to hear notes close completely, or raise it a little for continuous sound.",
    "amp.lin": "Applies the signal at CNTRL LIN to loudness. With the jack empty, this fader sets how much AR shapes the volume.",
    "amp.exp": "Applies the signal at CNTRL EXPL to loudness. With the jack empty, this fader sets how much ADSR shapes the volume.",
    "mix.f": "Lets the filter through directly, bypassing the VCA. Lower it if you want to hear the VCA close after every note.",
    "mix.a": "Brings up the sound after the VCA. Use this to hear the volume envelope.",
    "mix.verb_l": "Sets the reverb return on the left. Lower both REVERB faders to compare the dry note.",
    "mix.verb_r": "Sets the reverb return on the right. Play a short note and listen to what remains after you let go.",
    "key.glide": "Controls how slowly the pitch slides between notes with Portamento turned on.",
    "key.port": "Turns pitch glide between keyboard notes on or off. Use the Portamento amount to change the glide.",
    "key.trigger": "Controls whether a new note retriggers when you play overlapping notes. Try it with a short decay so each new attack is easy to hear.",
    "key.repeat": "Controls trigger repeats. Useful for repeated envelope hits while you listen to one pitch.",
    "key.voice": "Chooses one-note or two-note keyboard control. DUO provides a separate UPPER VOICE output for a second pitch route.",
    "lfo.speed": "Changes how often the built-in LFO repeats. A VCO in LF gets its speed from its own frequency fader.",
    "lfo.delay_time": "Controls how long the delayed vibrato takes to come in. Hold a note long enough to hear it arrive.",
    "lfo.depth": "Controls how far the delayed vibrato moves. Start low if you want only a little pitch movement.",
    "follow.sense": "Sets how strongly the envelope follower responds to the incoming audio. Compare a quiet hit with a louder one.",
    "follow.gain": "Sets the level of the signal coming out of the preamp. Begin low when using an external source.",
    "follow.range": "Sets the preamp’s gain range. Start at ×10 to find a usable level before trying more gain.",
    "ring.mode": "AUDIO is for combining sound signals. DC also lets slow changes in voltage act on the result.",
    "noise.level": "Sets the noise generator’s output. With noise feeding S/H, it also affects how far apart the random steps can land.",
    "noise.color": "Changes which parts of the noise stand out. Compare the slow, low-heavy end with the brighter end.",
    "vp.lag_time": "Makes changes in voltage catch up more slowly. With steps at the input, turn it up to turn jumps into slides.",
    "sh.in": "Sets how much of the input is sampled. With the factory noise feed, more level gives a wider spread of random steps.",
    "sh.rate": "Sets the speed of the internal S/H clock. Raise it for more steps or envelope hits per second."
  };

  function controlTip(id) {
    if (controlTips[id]) return controlTips[id];
    const suffix = id.split(".")[1];
    if (id.startsWith("env.")) {
      if (suffix.endsWith("_a")) return "How long the envelope takes to rise after you play a note. Turn it up to hear a swell.";
      if (suffix.endsWith("_r")) return "How long the envelope takes to fade after you let go. Raise it to leave more sound between notes.";
      if (suffix.endsWith("_time")) return "Scales the envelope times together. ×0.5 is shorter, ×2 is longer. SUS LEVEL stays where it is.";
    }
    if (/^v[123]$/.test(id.split(".")[0])) {
      if (suffix === "mode") return "AUDIO plays as a note. LF turns the oscillator into a slower source for moving other controls and turns off keyboard tracking.";
      if (suffix === "coarse") return "Sets the oscillator’s basic pitch. In LF mode this sets the rate of its movement.";
      if (suffix === "fine") return "Makes a small tuning change. Move it a little while two oscillators play to hear the beat speed change.";
      if (suffix === "width") return "Sets the starting shape of the PULSE output. Near the middle it sounds hollow. Toward either end it gets thinner.";
      if (suffix === "sync") return "Makes VCO 1 restart this oscillator’s wave each cycle. Sweep this oscillator’s tuning to hear the tone change.";
    }
    return inputUses[H.ports[id]?.role];
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = t(text);
    if (className) node.className = className;
    return node;
  }

  function button(label, action, className) {
    const node = el("button", label, className);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  // Sketches show relationships on an uncalibrated time axis.
  const releasePoint = .56;

  function sketchValue(kind, changed, time) {
    if (kind === "release") {
      const attack = Math.max(0, Math.min(1, (time - .08) / .075));
      const tail = Math.max(0, 1 - (time - releasePoint) / .28);
      return .7 * attack * Math.min(1, tail ** 2) + (changed ? .23 : 0);
    }
    if (kind === "waveform") {
      const phase = (time * 3.8 + .1) % 1;
      return changed ? .76 * (1 - 4 * Math.abs(phase - .5)) : .76 * (2 * phase - 1);
    }
    if (changed) return 0;
    const contact = Math.floor(time * 5) % 2;
    return contact ? .57 * (1 - 4 * Math.abs((time * 5.1) % 1 - .5))
      : .55 * Math.sin(2 * Math.PI * time * 1.6 + .65);
  }

  // Relative positions in the 0718-AAI control diagrams (Quick Start,
  // callouts 5, 14, 15 and 38). Each drawing crops to one bank.
  const locatorBanks = [
    { title: "Mixer", row: "AUDIO", columns: 2, ids: ["mix.f", "mix.a"] },
    { title: "VCF", row: "CONTROL", columns: 3, ids: ["f.kbd", "f.adsr", "f.v2cv"] },
    { title: "VCO 3", row: "OUTPUTS", columns: 2, ids: ["v3.tri", "v3.saw", "v3.sine", "v3.pulse"] },
    { title: "VCF", row: "AUDIO", columns: 5, ids: H.filterAudio }
  ];

  function drawPanelBank(bank, highlightedId, target) {
    const panel = el("div", undefined, "lab-panel-bank");
    panel.setAttribute("aria-hidden", "true");
    panel.append(el("strong", bank.title + " · " + bank.row));
    const grid = el("div", undefined, "lab-panel-bank-grid");
    grid.style.setProperty("--columns", bank.columns);
    for (const id of bank.ids) {
      const marked = id === highlightedId;
      const slot = el("div", undefined, "lab-panel-slot");
      slot.dataset.jack = id;
      if (marked) slot.classList.add("is-target");

      if (target !== undefined) {
        const track = el("span", undefined, "lab-panel-track");
        if (marked) {
          const cap = el("span", undefined, "lab-panel-cap");
          cap.style.bottom = target + "%";
          track.append(cap);
        }
        slot.append(track);
      }
      const socket = el("span", undefined, "lab-panel-socket");
      slot.append(socket, el("small", H.ports[id].label.split(" · ").at(-1)));
      grid.append(slot);
    }
    panel.append(grid);
    return panel;
  }

  function drawPanelCable(cable, external, caption = "", includesSQ1 = false, includesUNO = false) {
    const frame = el("div", undefined, "lab-panel-cable-frame");
    if (caption) frame.append(el("strong", caption, "lab-panel-cable-caption"));
    const route = el("div", undefined, "lab-panel-cable");
    for (const [index, id] of [cable.from, cable.to].entries()) {
      if (index === 1) {
        const arrow = el("span", "→", "lab-panel-direction");
        arrow.setAttribute("aria-hidden", "true");
        route.append(arrow);
      }
      const port = H.ports[id];
      const sq1Port = includesSQ1 ? Q.ports[id] : null;
      const unoPort = includesUNO ? U.ports[id] : null;
      const midiIn = includesSQ1 && id === "sq1-2600-midi";
      const bank = locatorBanks.find(entry => entry.ids.includes(id));
      const end = el("div", undefined, "lab-panel-end");
      end.dataset.endpoint = id;
      const role = index === 0 ? "From" : "To";
      end.append(el("span", role, "lab-panel-end-role"));
      end.append(el("strong", unoPort?.device ?? (sq1Port ? "Korg SQ-1 · " + sq1Port.group
        : midiIn ? "Behringer 2600 · rear panel" : port ? H.modules[port.group] : "External source")));
      end.append(el("span", unoPort?.label ?? sq1Port?.label ?? (midiIn ? "MIDI IN" : port?.label ?? H.name(id, external)), "lab-panel-end-label"));
      if (bank) end.append(drawPanelBank(bank, id));
      route.append(end);
    }
    frame.append(route);
    return frame;
  }

  function displayPatchName(patch) {
    return is && patch.intent && patch.name === patch.intent.replace(/[.!?]+$/, "").slice(0, 100)
      ? "Tillaga að patchi" : t(patch.name || "Untitled patch");
  }

  function mount(bridge) {
    const root = at("lab");
    staticText(root);
    root.querySelector('.lab-languages a[lang="' + (is ? "is" : "en") + '"]').setAttribute("aria-current", "true");
    let undoChrome = [];
    const workspace = root.parentElement;
    const cableMap = at("patch-cables");
    const setup = at("lab-setup");
    const checkpointForm = at("lab-save-form");
    const saveSetup = checkpointForm.querySelector('button[type="submit"]');
    const copyCard = at("lab-copy-card");
    const note = at("lab-note");
    const copyFeedback = at("lab-copied");
    const copyFallback = at("lab-copy-fallback");
    const cardText = at("lab-card-text");
    const nav = [...root.querySelectorAll("[data-lab-view]")];
    const trace = at("lab-trace");
    const overlay = at("lab-show-a");
    let mode = "continue";
    let opened = false;
    let index = 0;
    let changed = false;
    let showA = false;
    let module = "mix";
    let selectedJack = "";
    let jackReturn = null;
    let current;
    let report;
    let relevant;
    let targetIds = null;
    let trialBase = null;
    let trialDetails = null;
    let previousPatch = null;
    let experimentActive = false;
    let guidePatch = null;
    let checkpoints = [];
    let recalledNote = null;

    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(data)) checkpoints = data.filter(entry => typeof entry?.note === "string" && D.validPatch(entry.patch));
    } catch {
      // A browser that disables file storage can still keep session checkpoints.
    }

    const cards = D.experiments.map((card, pick) => {
      const item = button(undefined, () => {
        showExperiment(pick);
        at("lab-experiment-title").focus();
      }, "lab-experiment-button");
      item.append(el("strong", card.title), el("small", card.topic));
      item.setAttribute("aria-controls", "lab-surprise");
      at("lab-experiments").append(item);
      return item;
    });
    const resizeSketch = new ResizeObserver(drawSketch);
    resizeSketch.observe(trace);

    const tooltip = el("div", undefined, "lab-tooltip");
    tooltip.id = "lab-tooltip";
    tooltip.hidden = true;
    tooltip.setAttribute("aria-hidden", "true");
    root.append(tooltip);
    let tipAnchor = null;
    let tipTimer;
    let hideTimer;
    let helpId = 0;

    function hideTip() {
      clearTimeout(tipTimer);
      clearTimeout(hideTimer);
      tipAnchor = null;
      tooltip.hidden = true;
    }

    function positionTip() {
      if (!tipAnchor) return;
      const rect = tipAnchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      if (!rect.width || rect.bottom < 0 || rect.top > height) {
        hideTip();
        return;
      }
      const left = Math.max(8, Math.min(rect.left, width - tooltip.offsetWidth - 8));
      const bottom = rect.bottom + 7;
      tooltip.style.left = left + "px";
      tooltip.style.top = (bottom + tooltip.offsetHeight <= height - 8
        ? bottom : Math.max(8, rect.top - tooltip.offsetHeight - 7)) + "px";
    }

    function addHelp(anchor, description) {
      if (!description) return;
      const entry = el("span", description);
      entry.id = "lab-help-" + ++helpId;
      entry.hidden = true;
      anchor.insertAdjacentElement("afterend", entry);
      anchor.setAttribute("aria-describedby", entry.id);
      function showTip() {
        hideTip();
        tipAnchor = anchor;
        tooltip.textContent = t(description);
        tooltip.hidden = false;
        positionTip();
      }
      anchor.addEventListener("pointerenter", event => {
        if (event.pointerType !== "mouse") return;
        clearTimeout(hideTimer);
        if (tipAnchor !== anchor) tipTimer = setTimeout(showTip, 110);
      });
      anchor.addEventListener("pointerleave", () => {
        clearTimeout(tipTimer);
        if (tipAnchor === anchor && !anchor.matches(":focus-visible")) hideTimer = setTimeout(hideTip, 120);
      });
      anchor.addEventListener("focus", () => { if (anchor.matches(":focus-visible")) showTip(); });
      anchor.addEventListener("blur", () => { if (tipAnchor === anchor) hideTip(); });
      anchor.addEventListener("click", event => {
        if (event.pointerType === "touch" || event.pointerType === "pen" || anchor.classList.contains("lab-help-button")) showTip();
      });
    }

    tooltip.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    tooltip.addEventListener("pointerleave", () => { hideTimer = setTimeout(hideTip, 120); });
    root.addEventListener("keydown", event => {
      if (event.key === "Escape") hideTip();
    });
    document.addEventListener("pointerdown", event => {
      if (tipAnchor && !tipAnchor.contains(event.target) && !tooltip.contains(event.target)) hideTip();
    });
    window.addEventListener("resize", positionTip);
    window.addEventListener("scroll", positionTip, { passive: true, capture: true });

    function helpButton(host, name, description) {
      if (!description) return;
      const trigger = el("button", "?", "lab-help-button");
      trigger.type = "button";
      trigger.setAttribute("aria-label", t("About " + name));
      host.append(trigger);
      addHelp(trigger, description);
    }

    const sq1 = globalThis.SQ1DiscoveryUI.mount(at("lab-sq1"), {
      el, button, helpButton, drawPanelCable,
      applyPatch(patch) {
        if (patch) {
          if (!Q.valid(current?.sq1) && !previousPatch) previousPatch = { patch: current, targets: targetIds };
          experimentActive = false;
          targetIds = trialBase = trialDetails = null;
          bridge.load(patch);
          switchTo("sq1");
        }
        setup.open = true;
        setup.querySelector("summary").focus();
      },
      reportDraft(ready, matchesPatch) {
        if (mode !== "sq1") return;
        setup.hidden = at("lab-path").hidden = !matchesPatch;
        saveSetup.disabled = copyCard.disabled = !ready || report.issues.some(issue => issue.level === "error");
      }
    });

    const uno = globalThis.UNODiscoveryUI.mount(at("lab-uno"), {
      el, button, drawPanelCable,
      applyPatch(patch) {
        if (!U.valid(current?.uno) && !previousPatch) previousPatch = { patch: current, targets: targetIds };
        experimentActive = false;
        targetIds = trialBase = trialDetails = null;
        bridge.load(patch);
        switchTo("uno");
        if (!setup.hidden) setup.open = true;
      },
      reportDraft(ready, shows2600) {
        if (mode !== "uno") return;
        setup.hidden = at("lab-path").hidden = !shows2600;
        saveSetup.disabled = copyCard.disabled = !ready || report.issues.some(issue => issue.level === "error");
      }
    });

    helpButton(root.querySelector(".lab-monitor-tools"), "the sketch",
      "Read left to right as time passes. The height shows the change named above the sketch. The curves are drawn to explain what to listen for.");
    addHelp(overlay, "Lay the starting shape over B as a dashed line. Compare the two to see what the one change did.");

    function drawSketch() {
      if (!opened || mode !== "surprise") return;
      const sketch = D.experiments[index].sketch;
      const withA = changed && showA;
      overlay.hidden = !changed;
      overlay.setAttribute("aria-pressed", String(withA));
      const description = "Conceptual sketch. " + sketch.descriptions[Number(changed)];
      trace.setAttribute("aria-label", withA ? t(description) + " " + t("Dashed A trace.") + " " + t(sketch.descriptions[0]) : t(description));
      const { width, height } = trace.getBoundingClientRect();
      const ctx = trace.getContext("2d");
      if (!ctx || !width || !height) return;
      const scale = Math.min(devicePixelRatio || 1, 2);
      trace.width = Math.round(width * scale);
      trace.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const { kind } = sketch;
      const left = 13;
      const span = width - 2 * left;
      const center = height * (kind === "release" ? .79 : .57);
      const amplitude = height * (kind === "release" ? .55 : .34);

      ctx.strokeStyle = "#b9ca7460";
      ctx.beginPath();
      ctx.moveTo(left, center);
      ctx.lineTo(left + span, center);
      if (kind === "release") {
        const mark = left + span * releasePoint;
        ctx.moveTo(mark, height * .19);
        ctx.lineTo(mark, height * .83);
      }
      ctx.stroke();

      function strokeTrace(stage) {
        ctx.beginPath();
        let previous;
        const steps = Math.ceil(span);
        for (let sample = 0; sample <= steps; sample++) {
          const time = sample / steps;
          const x = left + span * time;
          const value = sketchValue(kind, stage, time);
          const y = center - amplitude * value;
          if (sample === 0) ctx.moveTo(x, y);
          else {
            if (kind !== "release" && Math.abs(value - previous) > .5) {
              ctx.lineTo(x, center - amplitude * previous);
            }
            ctx.lineTo(x, y);
          }
          previous = value;
        }
        ctx.stroke();
      }

      ctx.strokeStyle = getComputedStyle(trace).color;
      ctx.lineWidth = 2.25;
      ctx.lineJoin = "round";
      strokeTrace(changed);
      if (withA) {
        ctx.strokeStyle = "rgba(216, 248, 135, .54)";
        ctx.lineWidth = 1.65;
        ctx.setLineDash([5, 5]);
        strokeTrace(false);
      }
    }

    function renderExperimentRoutes() {
      const chips = at("lab-route-chips");
      chips.replaceChildren();
      for (const [input, shortLabel] of D.experiments[index].routes) {
        const link = report.links.find(route => route.to === input && route.active) ??
          report.links.find(route => route.to === input);
        if (!link) continue;
        const routeName = H.name(link.from, report.external) + " → " + H.name(link.to, report.external);
        const chip = jackButton(shortLabel ?? routeName, input);
        chip.id = "lab-experiment-route-" + input;
        const origin = (link.kind === "normal" ? "Factory" : "Cable") + (link.active ? "" : " · muted");
        chip.setAttribute("aria-label", t(routeName + " · " + origin));
        chip.append(el("small", origin));
        chips.append(chip);
      }
    }

    function switchTo(view) {
      hideTip();
      if (view !== "understand") jackReturn = null;
      mode = view;
      for (const [i, card] of cards.entries()) card.setAttribute("aria-pressed", String(mode === "surprise" && i === index));
      for (const tab of nav) tab.setAttribute("aria-pressed", String(tab.dataset.labView === mode));
      for (const name of ["surprise", "continue", "understand", "guide", "sq1", "uno"]) at("lab-" + name).hidden = name !== mode;
      setup.hidden = at("lab-path").hidden = mode === "understand" ||
        (mode === "guide" && guidePatch !== current) || (mode === "sq1" && !Q.valid(current?.sq1));
      saveSetup.disabled = copyCard.disabled = report.issues.some(issue => issue.level === "error");
      if (mode === "understand") renderPanel();
      else {
        if (mode === "sq1") sq1.show(current);
        if (mode === "uno") uno.show(current);
        redrawPatch();
      }
    }

    function open(first = false) {
      opened = true;
      root.hidden = false;
      workspace.classList.add("lab-open");
      if (is) {
        undoChrome = [document.querySelector("header.top"), cableMap, document.querySelector("footer")].map(staticText);
        document.documentElement.lang = "is";
        document.title = "2600 Tilraunastofa";
      }
      at("lab-toggle").setAttribute("aria-expanded", "true");
      at("lab-toggle").textContent = t("Patch Compiler");
      at("lab-cable-slot").append(cableMap);
      bridge.refreshWiring();
      switchTo("continue");
      if (first) {
        showExperiment(0);
        previousPatch = null;
      }
      if (!first) at("lab-title").focus({ preventScroll: true });
      window.scrollTo(0, 0);
      requestAnimationFrame(bridge.redraw);
    }

    function close() {
      hideTip();
      cableMap.querySelectorAll(".lab-cable-jacks, .lab-cable-preview").forEach(row => row.remove());
      at("patch-setup").insertBefore(cableMap, at("safari-faders"));
      opened = false;
      root.hidden = true;
      for (const undo of undoChrome) undo();
      undoChrome = [];
      document.documentElement.lang = "en";
      document.title = "2600 Patch Compiler";
      bridge.refreshWiring();
      targetIds = trialBase = trialDetails = previousPatch = guidePatch = null;
      experimentActive = false;
      workspace.classList.remove("lab-open");
      at("lab-toggle").setAttribute("aria-expanded", "false");
      at("lab-toggle").textContent = t("Discovery Lab");
      requestAnimationFrame(bridge.redraw);
    }

    function showExperiment(pick, apply = false) {
      if (!experimentActive) previousPatch = { patch: structuredClone(current), targets: targetIds };
      experimentActive = true;
      const newCard = mode !== "surprise" || index !== pick;
      const restoring = !newCard && changed && !apply;
      index = pick;
      changed = apply;
      trialBase = trialDetails = null;
      const card = D.experiments[index];
      const { patch, targets } = D.experiment(index, changed);
      const other = D.experiment(index, !changed).patch;
      targetIds = Object.keys(targets);
      const stage = Number(changed);
      at("lab-surprise").dataset.stage = changed ? "b" : "a";
      at("lab-topic").textContent = t(card.topic);
      at("lab-scope-title").textContent = t(card.sketch.title);
      at("lab-scope-caption").textContent = t(card.sketch.states[stage]);
      at("lab-scope-marker").textContent = t(card.sketch.kind === "release" ? "Note released" : "");
      at("lab-experiment-title").textContent = t(card.title);
      at("lab-goal").textContent = t(card.goal);
      at("lab-play").textContent = t(card.play);
      at("lab-listen").textContent = t(card.listen);
      at("lab-fact").textContent = t(card.fact);
      at("lab-change-label").textContent = t(card.change);
      at("lab-a").setAttribute("aria-pressed", String(!changed));
      at("lab-b").setAttribute("aria-pressed", String(changed));
      at("lab-move-title").textContent = t(restoring ? "To restore the starting setup" : "For the comparison");
      const [before, after] = !changed && !restoring ? [patch, other] : [other, patch];
      const diff = A.compare(before, after);
      at("lab-switch-list").replaceChildren(...describeDiff(before, after, diff));
      renderPanelMove(changed || restoring ? diff : null, after);
      at("lab-next").textContent = t(D.experiments[card.next].title);
      if (newCard) {
        at("lab-why").open = false;
        at("lab-path").open = false;
        setup.open = true;
      }
      bridge.load(patch);
      switchTo("surprise");
      drawSketch();
    }

    function renderPanelMove(diff, after) {
      const locator = at("lab-panel-move");
      locator.replaceChildren();
      locator.hidden = true;
      if (!diff) return;

      const control = diff.controls[0];
      if (control) {
        const ribbon = el("div", undefined, "lab-panel-banks");
        const bank = locatorBanks.find(entry => entry.ids.includes(control.id));
        if (!bank) return;
        ribbon.append(drawPanelBank(bank, control.id, control.to));
        const position = el("div", undefined, "lab-panel-position");
        const label = H.ports[control.id].label.split(" · ").at(-1);
        position.append(el("span", label), el("strong", bridge.formatSetting(control.id, control.to)),
          el("small", control.to === 0 ? "All the way down" : "From the bottom"));
        const attached = after.cables.find(cable => cable.to === control.id);
        if (attached) {
          position.append(el("small", "Keep " + H.ports[attached.from].label + " connected."));
        }
        ribbon.append(position);
        locator.append(ribbon);
      } else {
        const cable = diff.add[0] ?? diff.remove[0];
        if (!cable) return;
        locator.append(drawPanelCable(cable, after.external, diff.add.length ? "Connect this cable" : "Unplug this cable"));
      }
      locator.hidden = false;
    }

    function describeDiff(before, after, diff = A.compare(before, after)) {
      return [
        ...diff.remove.map(c => el("li", "Unplug " + H.name(c.from, before.external) + " → " + H.name(c.to, before.external))),
        ...diff.add.map(c => el("li", "Connect " + H.name(c.from, after.external) + " → " + H.name(c.to, after.external))),
        ...diff.controls.map(({ id, from, to }) =>
          el("li", bridge.controlName(id) + " · " + bridge.formatSetting(id, from) + " → " + bridge.formatSetting(id, to)))
      ];
    }

    function snapshotView(patch) {
      if (U.valid(patch?.uno)) return "uno";
      if (Q.valid(patch?.sq1)) return "sq1";
      return "continue";
    }

    function openSnapshot(patch, targets = null) {
      targetIds = targets;
      experimentActive = false;
      previousPatch = null;
      trialBase = trialDetails = null;
      bridge.load(patch);
      const view = snapshotView(current);
      switchTo(view);
      at("lab-path").open = true;
      setup.open = true;
      if (view === "sq1") sq1.focus();
      else if (view === "uno") uno.focus();
      else at("lab-current").focus({ preventScroll: true });
      requestAnimationFrame(bridge.redraw);
    }

    function loadGuidePatch(patch) {
      experimentActive = false;
      targetIds = trialBase = trialDetails = previousPatch = null;
      bridge.load(patch);
      guidePatch = current;
      targetIds = [...relevant, "amp.gain", "mix.f", "key.voice", "key.trigger", "key.repeat", "key.port", "lfo.depth"];
      switchTo("guide");
      setup.open = true;
      setup.querySelector("summary").focus();
      setup.scrollIntoView({ block: "start" });
    }

    function askGuide(query) {
      const answer = G.suggest(query);
      const result = at("lab-guide-result");
      result.replaceChildren();
      result.hidden = false;
      if (answer.options) {
        result.append(el("h3", answer.message));
        const options = el("div", undefined, "lab-guide-choices");
        for (const choice of answer.options) options.append(guideChoice(choice));
        result.append(options);
      } else {
        const { patch, layers, tryText, alerts } = answer;
        const cables = patch.cables.length;
        result.append(el("h3", is ? "Tillaga að patchi" : patch.name), el("p", cables + (cables === 1 ? " cable" : " cables") +
          " · " + (bridge.driveLabel[patch.drive] ?? bridge.driveLabel.unknown)));
        if (layers.length) {
          const list = el("ul", undefined, "lab-guide-layers");
          for (const layer of layers) {
            const item = el("li");
            if (layer.from) item.append(el("strong", layer.from + " → " + layer.to));
            item.append(el("span", layer.effect));
            list.append(item);
          }
          result.append(list);
        }
        for (const alert of alerts) result.append(el("p", alert, "lab-guide-alert"));
        const tip = el("p", undefined, "lab-guide-tip");
        tip.append(el("strong", "Try one change"), " " + t(tryText));
        result.append(tip, button("Use patch and show setup", () => loadGuidePatch(patch), "lab-guide-load"));
      }
      result.focus();
    }

    function guideChoice(choice) {
      const item = button(undefined, () => {
        at("lab-guide-input").value = is ? "" : choice.query;
        askGuide(choice.query);
      });
      item.append(el("strong", choice.label));
      if (choice.detail) item.append(el("small", choice.detail));
      return item;
    }

    function setupRequestBuilder() {
      const builder = at("lab-request");
      const form = at("lab-request-form");
      const preview = at("lab-request-text");
      const ask = at("lab-request-ask");
      const more = at("lab-request-extra").parentElement;
      const hints = at("lab-request-hints");
      builder.addEventListener("toggle", () => { if (!builder.open) hideTip(); });
      more.addEventListener("toggle", () => { if (!more.open && more.contains(tipAnchor)) hideTip(); });
      let parts = {};

      function updatePreview() {
        const query = G.composeRequest(parts);
        preview.value = !query ? t("Choose a sound or effect.") : is
          ? G.requestFields.flatMap(field => field.options.filter(([token]) =>
            field.multiple ? (parts[field.id] ?? []).includes(token) : parts[field.id] === token)
            .map(([, label]) => t(label))).join(" · ")
          : query;
        ask.disabled = !query;
        hints.replaceChildren(...G.requestHints(parts).map(hint => {
          const item = el("div", undefined, "lab-request-hint");
          item.append(el("p", hint.text));
          for (const action of hint.actions) item.append(button(action.label, () => {
            const values = new Set(parts[action.field] ?? []);
            if (action.remove) values.delete(action.token);
            else values.add(action.token);
            const field = fields.find(entry => entry.id === action.field);
            const value = field.select ? action.token : action.replace ? [action.token] : [...values];
            replaceParts({ ...parts, [action.field]: value });
            field.focus(action.token);
          }));
          return item;
        }));
      }

      const fields = G.requestFields.map(field => {
        const host = at(field.more ? "lab-request-extra" : "lab-request-basic");
        if (field.multiple) {
          const group = el("fieldset", undefined, "lab-request-multiple");
          const chips = el("div", undefined, "lab-request-chips");
          const buttons = field.options.map(([token, label]) => {
            const chip = button(label, () => {
              const selected = new Set(parts[field.id] ?? []);
              if (!selected.delete(token)) selected.add(token);
              parts[field.id] = [...selected];
              chip.setAttribute("aria-pressed", String(selected.has(token)));
              updatePreview();
            });
            chip.setAttribute("aria-pressed", "false");
            chips.append(chip);
            addHelp(chip, G.optionHelp[token]);
            return [token, chip];
          });
          group.append(el("legend", field.label), chips);
          host.append(group);
          return {
            id: field.id,
            focus: token => buttons.find(([key]) => key === token)[1].focus(),
            sync: () => buttons.forEach(([token, chip]) =>
              chip.setAttribute("aria-pressed", String((parts[field.id] ?? []).includes(token))))
          };
        }

        const wrapper = el("div", undefined, "lab-request-select");
        const label = el("label", field.label);
        const select = el("select");
        select.id = "lab-request-" + field.id;
        label.htmlFor = select.id;
        select.append(new Option(t("Any"), ""), ...field.options.map(([token, name]) => new Option(t(name), token)));
        const glossary = el("details", undefined, "lab-request-glossary");
        const summary = el("summary", "?");
        summary.setAttribute("aria-label", t("Options for") + " " + t(field.label));
        const terms = el("dl");
        for (const [token, name] of field.options) {
          terms.append(el("dt", name), el("dd", G.optionHelp[token]));
        }
        glossary.append(summary, terms);
        select.addEventListener("change", () => {
          parts[field.id] = select.value;
          updatePreview();
        });
        wrapper.append(label, select, glossary);
        host.append(wrapper);
        return { id: field.id, select, focus: () => select.focus(), sync: () => { select.value = parts[field.id] ?? ""; } };
      });

      function replaceParts(values) {
        parts = structuredClone(values);
        for (const field of fields) field.sync();
        updatePreview();
      }

      for (const example of G.requestExamples) {
        at("lab-request-examples").append(button(example.label, () => {
          replaceParts(example.parts);
          if (G.requestFields.some(field => field.more && example.parts[field.id])) more.open = true;
        }));
      }

      form.addEventListener("reset", event => {
        event.preventDefault();
        hideTip();
        replaceParts({});
      });
      form.addEventListener("submit", event => {
        event.preventDefault();
        const query = G.composeRequest(parts);
        if (!query) return;
        builder.open = false;
        switchTo("guide");
        at("lab-guide-input").value = is ? "" : query;
        askGuide(query);
      });
    }

    function renderContinue() {
      at("lab-current").textContent = displayPatchName(current);
      const cards = at("lab-directions");
      cards.replaceChildren();
      if (trialDetails) {
        const body = el("div", undefined, "lab-direction lab-trial");
        const steps = el("ul");
        steps.append(...describeDiff(trialBase, current));
        body.append(el("h3", trialDetails.title), steps, el("p", trialDetails.listen),
          button("Restore the starting settings", () => openSnapshot(trialBase, targetIds)));
        cards.append(body);
        return;
      }
      for (const direction of D.directions(current, report)) {
        const body = el("div", undefined, "lab-direction");
        body.append(el("span", direction.type, "lab-kicker"), el("h3", direction.title),
          el("p", bridge.controlName(direction.id) + " · " + bridge.formatSetting(direction.id, direction.to)), el("p", direction.listen),
          button("Show this change", () => {
            trialBase = structuredClone(current);
            trialDetails = direction;
            const next = direction.patch;
            next.name = (current.name + " · " + direction.title).slice(0, 100);
            bridge.load(next);
            cards.querySelector("button")?.focus({ preventScroll: true });
          }));
        cards.append(body);
      }
      if (!cards.children.length) {
        cards.append(el("p", "Record the open audio faders and the path to your listen point to get a specific change. The panel explorer is available now."));
      }
    }

    function openJack(jack, opener) {
      if (mode !== "understand") jackReturn = { view: mode, focusId: opener.id };
      showModule(H.ports[jack].group, jack);
      at("lab-jack").focus();
    }

    function jackButton(label, jack, id) {
      const port = H.ports[jack];
      if (!port) return el("span", label);
      const link = button(label, () => openJack(jack, link), "lab-jack-link");
      if (id) link.id = id;
      return link;
    }

    function renderCableLinks() {
      const rows = cableMap.querySelectorAll("#cables > li");
      current.cables.forEach((cable, index) => {
        if (!cable || !rows[index]) return;
        const body = rows[index].firstElementChild;
        if (body.querySelector(".lab-cable-jacks")) return;
        const links = el("div", undefined, "lab-cable-jacks");
        for (const [end, label] of [["from", "Find source"], ["to", "Find destination"]]) {
          if (!H.ports[cable[end]]) continue;
          const link = jackButton(label, cable[end], "lab-wire-" + index + "-" + end);
          link.setAttribute("aria-label", t(label + " · " + H.name(cable[end], report.external)));
          links.append(link);
        }
        if (links.childElementCount) body.append(links);
        if ((H.ports[cable.from] || Object.hasOwn(report.external, cable.from)) && H.ports[cable.to]) {
          const preview = el("details", undefined, "lab-cable-preview");
          preview.append(el("summary", "Show both ends"), drawPanelCable(cable, report.external, "", Q.valid(current.sq1), U.valid(current.uno)));
          body.append(preview);
        }
      });
    }

    function redrawPatch() {
      if (!opened || !current || mode === "understand" ||
          (mode === "guide" && guidePatch !== current) || (mode === "sq1" && !Q.valid(current.sq1)) ||
          (mode === "uno" && setup.hidden)) return;
      if (mode === "continue") renderContinue();
      if (mode === "surprise") renderExperimentRoutes();
      const paths = D.audioPaths(report);
      const rows = paths.slice(0, 3).map(route => {
        const li = el("li");
        route.forEach(label => li.append(el("span", label)));
        return li;
      });
      at("lab-paths").replaceChildren(...rows);
      at("lab-path-summary").textContent = t(report.issues.some(issue => issue.level === "error") ? "Check the recorded connections"
        : report.output === 2 ? "Modeled path to " + A.monitorPoints[current.monitor ?? "main"]
          : report.output === 1 ? "The path depends on settings or timing that need checking" : "No active path to the selected listen point in this snapshot");
      at("lab-route-alerts").replaceChildren(...report.issues.filter(i => i.level !== "note")
        .slice(0, 3).map(issue => el("li", issue.message)));
      const modulation = report.links.filter(link => link.audible && ["cutoff", "pwm", "pitch", "vca"].includes(link.role) &&
        !H.ports[link.to]?.tracking).slice(0, 3);
      at("lab-modulation").replaceChildren(...modulation.map((link, index) => {
        const row = el("li");
        row.append(jackButton(H.name(link.from, report.external), link.from, "lab-mod-from-" + index),
          el("span", " → "), jackButton(H.name(link.to, report.external), link.to, "lab-mod-to-" + index),
          el("span", link.kind === "normal" ? " · factory connection" : " · cable"));
        return row;
      }));
      renderCableLinks();
      const affected = trialDetails ? [trialDetails.id] : [];
      const ids = new Set([...(targetIds ?? relevant), ...affected]);
      const targets = Object.fromEntries(Object.entries(current.settings).filter(([id]) => ids.has(id) && H.controls[id]));
      at("lab-tune").textContent = t(targetIds && typeof current.instructions?.[0] === "string" ? current.instructions[0] : "");
      at("lab-setting-note").textContent = t(targetIds
        ? "For a fresh setup, mute monitoring, clear old patch cables and lower the faders to minimum. Connect the cables shown, set the targets, then bring monitoring up slowly. Fader travel runs from minimum toward maximum."
        : "Known settings along the recorded path. Enter more positions in the compiler if you want a fuller recall.");
      const deck = at("lab-fader-deck");
      if (deck.contains(tipAnchor)) hideTip();
      S.renderFaders(deck, targets, new Set(affected), (id, value) => t(bridge.formatSetting(id, value)),
        (row, id) => helpButton(row, H.controls[id].label, controlTip(id)));
      staticText(deck);
      if (!deck.children.length) deck.append(el("p", "No fader positions recorded along this path yet."));
      at("lab-patch-label").textContent = t(displayPatchName(current) + " · " + current.cables.length + (current.cables.length === 1 ? " cable" : " cables"));
      at("lab-drive").textContent = t(bridge.driveLabel[current.drive] ?? bridge.driveLabel.unknown);
      requestAnimationFrame(bridge.redraw);
    }

    function showModule(id, jack = "") {
      module = id;
      selectedJack = jack;
      switchTo("understand");
    }

    function renderPanel() {
      for (const tile of root.querySelectorAll("[data-lab-module]")) {
        tile.setAttribute("aria-pressed", String(tile.dataset.labModule === module));
      }
      const [fact, hear, card] = topics[module];
      const back = at("lab-back-to-patch");
      back.hidden = !jackReturn;
      if (jackReturn) back.textContent = t("← Back to " + ({ surprise: "experiment", continue: "patch", guide: "guide", sq1: "SQ-1", uno: "UNO" })[jackReturn.view]);
      at("lab-module-name").textContent = t(H.modules[module]);
      at("lab-module-fact").textContent = t(fact);
      at("lab-module-hear").textContent = t(hear);
      at("lab-module-experiment").hidden = card === undefined;
      if (card !== undefined) at("lab-module-experiment").textContent = t("Try " + D.experiments[card].title);
      const jacks = Object.values(H.ports).filter(port => port.group === module);
      const controls = Object.entries(H.controls).filter(([id]) => id.startsWith(module + "."));
      const info = at("lab-jack-info");
      const select = at("lab-jack");
      select.replaceChildren(...jacks.map(port => new Option(port.label, port.id)));
      if (!jacks.some(port => port.id === selectedJack)) selectedJack = jacks[0]?.id ?? "";
      select.value = selectedJack;
      select.disabled = !selectedJack;
      info.replaceChildren();
      const port = H.ports[selectedJack];
      if (port) {
        const direction = { in: "Input", out: "Output", io: "Bidirectional jack" }[port.direction];
        info.append(el("strong", direction + " · " + port.label));
        const wires = (report?.cables ?? []).filter(wire => wire.from === port.id || wire.to === port.id);
        if (wires.length) {
          for (const wire of wires) {
            const other = port.id === wire.from ? wire.to : wire.from;
            const path = drawPanelCable(wire, report.external, "Recorded cable", Q.valid(current?.sq1), U.valid(current?.uno));
            if (H.ports[other]) path.append(jackButton("Find other end", other));
            info.append(path);
          }
        } else {
          const bank = locatorBanks.find(entry => entry.ids.includes(port.id));
          if (bank) info.append(drawPanelBank(bank, port.id));
        }
        if (port.direction === "in" && inputUses[port.role]) info.append(el("p", inputUses[port.role]));
        if (port.bus === "switch") info.append(el("p", "C alternates contact with A and B at the S/H clock rate."));
        if (port.bus === "mult") info.append(el("p", "One input can be sent to several destinations through these linked jacks."));
        if (port.normal) {
          const source = selectedJack === "v1.fm_lfo" ? "the dedicated LFO" : H.name(port.normal);
          info.append(el("p", "Factory feed · " + source));
          const supplier = H.ports[port.normal]?.group;
          if (supplier && supplier !== module) info.append(button("Find " + H.modules[supplier], () => {
            showModule(supplier, port.normal);
            at("lab-jack").focus();
          }));
          if (port.insert === "uncertain" || port.uncertain) info.append(el("p", port.uncertain));
          else if (port.insert === "sum") info.append(el("p", "The external signal adds to the factory feed."));
          else if (port.id === "vp.in7") info.append(el("p", "The panel labels this input ENV FOLL. The guide’s text is ambiguous about the factory feed here."));
          else info.append(el("p", "A plug opens this factory connection."));
          if (port.id === "env.sh") info.append(el("p", "Select S/H CLOCK with the switch below MANUAL to use this route."));
          if (["env.gate", "env.trig"].includes(port.id)) info.append(el("p", "Use the keyboard position of the switch below MANUAL for this route."));
        }
        const destinations = Object.values(H.ports).filter(input => input.normal === selectedJack &&
          (selectedJack !== "lfo.ramp" || input.id !== "v1.fm_lfo"));
        for (const input of destinations) info.append(button("Factory route → " + H.name(input.id), () => {
          showModule(input.group, input.id);
          at("lab-jack").focus();
        }));
      }
      const controlList = at("lab-module-controls");
      if (controlList.contains(tipAnchor)) hideTip();
      controlList.replaceChildren(...controls.map(([id, control]) => {
        const row = el("li", control.label + (current?.settings[id] === undefined ? "" : " · Recorded " + bridge.formatSetting(id, current.settings[id])));
        helpButton(row, control.label, controlTip(id));
        return row;
      }));
    }

    async function copyPatchCard() {
      if (!D.validPatch(current)) return;
      const snapshot = current;
      const text = D.patchCard(snapshot, {
        translate: t, titleOverride: displayPatchName(snapshot),
        targetIds: targetIds ?? [],
        note: note.value.trim() || (recalledNote?.patch === snapshot ? recalledNote.note : ""),
        drive: bridge.driveLabel[snapshot.drive] ?? bridge.driveLabel.unknown,
        formatSetting: bridge.formatSetting,
        listen: mode === "surprise" ? D.experiments[index].listen
          : Q.valid(snapshot.sq1) ? Q.listeningCue(snapshot.sq1) : "",
        include2600: !U.valid(snapshot.uno) || Boolean(U.byId[snapshot.uno.id].patch),
        companion: [...Q.cardLines(snapshot.sq1, t), ...U.cardLines(snapshot.uno, t)]
      });
      copyFallback.hidden = true;
      copyFeedback.textContent = t("");
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        if (current !== snapshot || !opened) return;
        copyFallback.hidden = false;
        cardText.value = text;
        cardText.focus();
        cardText.select();
        try {
          if (document.execCommand("copy")) {
            copyFallback.hidden = true;
            copyCard.focus();
          }
        } catch {
          // The selected card remains available for manual copying.
        }
        if (!copyFallback.hidden) {
          copyFeedback.textContent = t("Press Ctrl+C to copy the selected card.");
          return;
        }
      }
      if (current === snapshot && opened) copyFeedback.textContent = t("Patch card copied.");
    }

    function renderJournal() {
      const list = at("lab-checkpoints");
      list.replaceChildren();
      for (const entry of [...checkpoints].reverse()) {
        const row = el("div", undefined, "lab-checkpoint");
        const title = displayPatchName(entry.patch);
        const variant = { start: "Start", change: "Change", guide: "Guide" };
        const saved = U.valid(entry.patch.uno) ? title + " · UNO " + entry.patch.uno.variant.toUpperCase()
          : Q.valid(entry.patch.sq1) ? title + " · " + variant[entry.patch.sq1.variant] : title;
        row.append(button(saved, () => {
          openSnapshot(entry.patch, Array.isArray(entry.targets) ? entry.targets : null);
          recalledNote = { patch: current, note: entry.note };
        }));
        if (entry.note) {
          const listeningNote = el("p");
          listeningNote.textContent = entry.note;
          row.append(listeningNote);
        }
        list.append(row);
      }
    }

    setupRequestBuilder();
    at("lab-guide-starters").append(...G.starters.map(guideChoice));
    at("lab-guide-form").addEventListener("submit", event => {
      event.preventDefault();
      askGuide(at("lab-guide-input").value);
    });

    nav.forEach(tab => tab.addEventListener("click", () => {
      const view = tab.dataset.labView;
      if (view === "surprise") showExperiment((index + 1 + Math.floor(Math.random() * (D.experiments.length - 1))) % D.experiments.length);
      else if (view === "continue" && previousPatch) openSnapshot(previousPatch.patch, previousPatch.targets);
      else {
        switchTo(view);
        if (view === "continue") at("lab-path").open = true;
        if (view === "guide") at("lab-guide-title").focus();
        if (view === "sq1") sq1.focus();
        if (view === "uno") uno.focus();
      }
    }));
    overlay.addEventListener("click", () => {
      showA = !showA;
      drawSketch();
    });
    at("lab-a").addEventListener("click", () => showExperiment(index));
    at("lab-b").addEventListener("click", () => showExperiment(index, true));
    at("lab-next").addEventListener("click", () => {
      showExperiment(D.experiments[index].next);
      at("lab-experiment-title").focus();
    });
    at("lab-keep-exploring").addEventListener("click", () => openSnapshot(current, targetIds));
    at("lab-go-setup").addEventListener("click", () => {
      setup.open = true;
      setup.querySelector("summary").focus();
      setup.scrollIntoView({ block: "start" });
    });
    at("lab-find").addEventListener("click", () => {
      const card = D.experiments[index];
      openJack(card.jack, at("lab-find"));
    });
    at("lab-back-to-patch").addEventListener("click", () => {
      if (!jackReturn) return;
      const { view, focusId } = jackReturn;
      switchTo(view);
      at(focusId)?.focus();
    });
    at("lab-edit-request").addEventListener("click", () => {
      const builder = at("lab-request");
      builder.open = true;
      builder.querySelector("summary").focus();
    });
    at("lab-module-experiment").addEventListener("click", () => showExperiment(topics[module][2]));
    at("lab-jack").addEventListener("change", event => { selectedJack = event.target.value; renderPanel(); });
    at("lab-edit-current").addEventListener("click", () => { close(); bridge.edit(false); });
    at("lab-record-new").addEventListener("click", () => { close(); bridge.edit(true); });
    at("lab-safari").addEventListener("change", event => {
      if (!event.target.value) return;
      const { patch, targets } = S.createPatch(Number(event.target.value));
      event.target.value = "";
      openSnapshot(patch, Object.keys(targets));
    });
    for (const [i, recipe] of S.recipes.entries()) at("lab-safari").append(new Option(t(recipe.name), i));
    for (const row of panelRows) {
      const rail = el("div", undefined, "lab-panel-row");
      for (const [id, name] of row) {
        const tile = button(name, () => showModule(id), "lab-module");
        tile.dataset.labModule = id;
        rail.append(tile);
      }
      at("lab-panel").append(rail);
    }
    setup.addEventListener("toggle", () => requestAnimationFrame(bridge.redraw));
    copyCard.addEventListener("click", copyPatchCard);
    checkpointForm.addEventListener("submit", event => {
      event.preventDefault();
      if (!D.validPatch(current)) return;
      const entry = { patch: structuredClone(current), note: note.value.trim(), targets: targetIds };
      checkpoints.push(entry);
      recalledNote = { patch: current, note: entry.note };
      try {
        localStorage.setItem(storageKey, JSON.stringify(checkpoints));
        at("lab-saved").textContent = t("Checkpoint saved on this browser.");
      } catch {
        at("lab-saved").textContent = t("Checkpoint kept for this session. Use Export JSON for a copy of the patch.");
      }
      note.value = "";
      renderJournal();
    });
    renderJournal();

    return {
      open, close,
      get opened() { return opened; },
      acceptImport(incoming) {
        if (opened) {
          targetIds = trialBase = trialDetails = previousPatch = null;
          experimentActive = false;
          switchTo(snapshotView(incoming));
          at("lab-path").open = true;
        }
      },
      update(patch, analysis, settings) {
        if (current !== patch) {
          recalledNote = null;
          copyFallback.hidden = true;
          copyFeedback.textContent = t("");
        }
        current = patch;
        report = analysis;
        relevant = settings;
        saveSetup.disabled = copyCard.disabled = analysis.issues.some(issue => issue.level === "error");
        if (!opened) return;
        if (mode === "understand") renderPanel();
        else {
          if (mode === "sq1") {
            setup.hidden = at("lab-path").hidden = !Q.valid(current.sq1);
            sq1.show(current);
          }
          if (mode === "uno") uno.show(current);
          redrawPatch();
        }
      }
    };
  }

  globalThis.DiscoveryUI2600 = { mount };
})();
