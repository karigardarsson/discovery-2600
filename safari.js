"use strict";

(function (root) {
  const cli = typeof module !== "undefined" && module.exports;
  const H = cli ? require("./hardware.js") : root.Hardware2600;
  const A = cli ? require("./analysis.js") : root.Analysis2600;

  const common = {
    "f.fine": 50,
    "f.mode": "4012",
    "env.route": "keyboard",
    "amp.gain": 0,
    "amp.f": 62,
    "mix.f": 0,
    "mix.a": 65,
    "mix.pan": 50,
    "key.voice": "mono",
    "key.repeat": "off",
    "key.trigger": "multi",
    "key.port": "off"
  };

  // These are starting positions for the standard Behringer 2600. A recipe
  // sets its jacks explicitly so a compiler search cannot change its character.
  const recipes = [
    {
      name: "Afterglow", role: "Evolving pad",
      description: "A soft pulse and triangle with two slow movements.",
      voice: ["v1.pulse", "v3.tri"],
      cables: [["v3.tri", "f.v3"]],
      settings: {
        "v1.mode": "audio", "v1.coarse": 39, "v1.fine": 50, "v1.width": 42,
        "v2.mode": "lf", "v2.coarse": 26, "v2.fine": 50, "v2.sync": "off",
        "v3.mode": "audio", "v3.coarse": 39, "v3.fine": 50, "v3.sync": "off",
        "f.v1": 40, "f.v3": 58, "f.cutoff": 46, "f.res": 28, "f.v2cv": 23, "f.adsr": 23,
        "env.ar_a": 42, "env.ar_r": 52, "env.ar_time": "2",
        "env.adsr_a": 54, "env.adsr_d": 62, "env.adsr_s": 40, "env.adsr_r": 52, "env.adsr_time": "2",
        "amp.lin": 64, "mix.verb_l": 19, "mix.verb_r": 24
      },
      play: "Hold one middle-register note for several seconds, then leave space for the tail. Listen for the pulse and triangle beating against the slow filter sweep.",
      tune: "At one held reference note, solo each voice with the two VCF AUDIO faders. Tune VCO 1 and 3 to the same pitch, then restore the mix. Nudge VCO 3 FINE TUNE until you hear a gentle beat. Leave VCO 2 in LF.",
      variations: [
        { name: "Open sky", cue: "The triangle recedes and the bright layer moves through a wider filter sweep.",
          settings: { "f.v3": 34, "f.cutoff": 52, "f.v2cv": 35 } },
        { name: "Blue hour", cue: "Darker and slower, with a longer tail between notes.",
          settings: { "f.cutoff": 40, "v2.coarse": 18, "env.ar_r": 65 } }
      ]
    },
    {
      name: "Copper Tongue", role: "Expressive lead",
      description: "Hard sync gives each note a bright, vocal bend.",
      voice: ["v1.pulse", "v2.saw"],
      cables: [["v2.saw", "f.v2"]],
      settings: {
        "v1.mode": "audio", "v1.coarse": 40, "v1.fine": 50, "v1.width": 48,
        "v2.mode": "audio", "v2.coarse": 46, "v2.fine": 50, "v2.sync": "on", "v2.fm_adsr": 22,
        "f.v1": 21, "f.v2": 56, "f.cutoff": 60, "f.res": 32,
        "env.ar_a": 3, "env.ar_r": 17, "env.ar_time": "1",
        "env.adsr_a": 18, "env.adsr_d": 34, "env.adsr_s": 24, "env.adsr_r": 20, "env.adsr_time": "1",
        "amp.lin": 66
      },
      play: "Alternate short stabs with held notes. On the long notes, ride the ADSR fader in VCO 2’s FM CONTROL row to change the vowel.",
      tune: "With VCO 2’s VCF AUDIO fader down, tune VCO 1 to your reference note. Restore VCO 2’s level, leave SYNC on, and sweep its INITIAL OSCILLATOR FREQUENCY around the shown position to find a strong change in color.",
      variations: [
        { name: "Soft speech", cue: "Give the sweep more time and a narrower range.",
          settings: { "v2.fm_adsr": 13, "env.adsr_a": 32, "f.res": 42 } },
        { name: "Glissando", cue: "Play wide intervals so the pitch slides between the sync vowels.",
          settings: { "key.port": "on", "key.glide": 26 } }
      ]
    },
    {
      name: "Glass Seed", role: "Pluck",
      description: "Ring-modulated overtones strike over a clear triangle fundamental.",
      voice: ["ring.out", "v3.tri"],
      cables: [["v3.tri", "f.v3"]],
      settings: {
        "v1.mode": "audio", "v1.coarse": 40, "v1.fine": 50, "v1.width": 50,
        "v2.mode": "audio", "v2.coarse": 44, "v2.fine": 50, "v2.sync": "off",
        "v3.mode": "audio", "v3.coarse": 40, "v3.fine": 50, "v3.sync": "off",
        "f.ring": 36, "f.v3": 52, "f.cutoff": 49, "f.res": 30, "f.adsr": 34,
        "env.adsr_a": 1, "env.adsr_d": 29, "env.adsr_s": 0, "env.adsr_r": 21, "env.adsr_time": "1",
        "amp.exp": 72, "ring.x": 56, "ring.y": 59, "ring.mode": "audio",
        "mix.verb_l": 14, "mix.verb_r": 18
      },
      play: "Play a broken chord one note at a time. Hold each note through the little decay, then repeat the phrase an octave up.",
      tune: "Temporarily raise ADSR SUS LEVEL and lower the VCF RING MOD fader. Solo VCO 1 and then VCO 2 using their VCF AUDIO pulse faders. Tune VCO 1 and the VCO 3 triangle to the same pitch. Tune VCO 2 a fifth above them (C to G). Restore sustain and the ring mix, with both pulse faders back down.",
      variations: [
        { name: "Porcelain click", cue: "A shorter decay and a greater share of the struck overtones.",
          settings: { "env.adsr_d": 17, "f.ring": 46, "env.adsr_r": 12 } },
        { name: "Glass chime", cue: "Hold each gate longer to let the slower decay speak.",
          settings: { "env.adsr_d": 43, "env.adsr_r": 31, "mix.verb_l": 26, "mix.verb_r": 29 } }
      ]
    },
    {
      name: "Undertow", role: "Bass",
      description: "An octave-down pulse under a saw, with a filter that opens into the note.",
      voice: ["v1.pulse", "v3.saw"],
      cables: [["env.adsr", "vp.in5"], ["vp.inv2", "f.kbd"]],
      settings: {
        "v1.mode": "audio", "v1.coarse": 28, "v1.fine": 50, "v1.width": 50,
        "v3.mode": "audio", "v3.coarse": 36, "v3.fine": 50, "v3.sync": "off",
        "f.v1": 58, "f.v3": 34, "f.cutoff": 47, "f.res": 24, "f.kbd": 18,
        "env.ar_a": 2, "env.ar_r": 12, "env.ar_time": "0.5",
        "env.adsr_a": 0, "env.adsr_d": 34, "env.adsr_s": 0, "env.adsr_r": 8, "env.adsr_time": "1",
        "amp.lin": 69, "vp.in6": 0
      },
      play: "Play a pattern with short notes and one held accent. The filter should start darker and recover as the inverted ADSR decays.",
      tune: "Temporarily turn the patched VCF KYBD CV fader down and solo each VCF AUDIO fader. Tune VCO 3 to the played note and VCO 1 one octave below it. Restore the levels. If the attack disappears, back off the patched KYBD CV fader or raise INITIAL FILTER FREQUENCY a little.",
      variations: [
        { name: "Quick return", cue: "The filter recovers sooner for shorter gates.",
          settings: { "env.adsr_d": 18, "f.kbd": 13 } },
        { name: "Rubber heel", cue: "A small falling pitch accent on the saw over the fixed sub.",
          settings: { "v3.fm_adsr": 2, "env.adsr_d": 26 } }
      ]
    },
    {
      id: "crosscurrent", name: "Crosscurrent", role: "Unusual modulation",
      description: "The electronic switch hands filter control from one LFO to another.",
      voice: ["v1.pulse"],
      cables: [["v2.sine", "sh.a"], ["v3.tri", "sh.b"], ["sh.c", "f.v2cv"]],
      settings: {
        "v1.mode": "audio", "v1.coarse": 35, "v1.fine": 50, "v1.width": 33,
        "v2.mode": "lf", "v2.coarse": 20, "v2.fine": 50, "v2.sync": "off",
        "v3.mode": "lf", "v3.coarse": 43, "v3.fine": 50, "v3.sync": "off",
        "f.v1": 56, "f.cutoff": 50, "f.res": 48, "f.v2cv": 27,
        "env.ar_a": 6, "env.ar_r": 19, "env.ar_time": "1", "amp.lin": 66,
        "sh.rate": 33
      },
      play: "Hold a low note. Move S/H RATE until you can hear the handoffs. Then move only VCO 3’s frequency to change the faster motion between handoffs.",
      tune: "Tune VCO 1 to your reference note. VCO 2 and 3 stay in LF with SYNC off. Leave EXT CLK IN empty so the internal clock runs the switch. The S/H LEVEL fader can stay down because this patch uses the switch contacts.",
      variations: [
        { name: "Slow crossings", cue: "Give each motion more time before the next handoff.",
          settings: { "sh.rate": 19, "v2.coarse": 16, "v3.coarse": 34 } },
        { name: "Chatter", cue: "Faster handoffs and a stronger filter accent.",
          settings: { "sh.rate": 60, "f.v2cv": 39, "f.res": 52 } }
      ]
    }
  ];

  function createPatch(index, variationIndex = 0) {
    const recipe = recipes[index];
    const variation = recipe.variations[variationIndex - 1];
    const targets = { ...common, ...recipe.settings, ...variation?.settings };
    const patch = {
      version: 1, model: H.model,
      name: variation ? recipe.name + " · " + variation.name : recipe.name,
      drive: "midi",
      voice: recipe.voice.map(id => H.name(id)),
      instructions: [recipe.tune, recipe.play, ...(variation ? [variation.cue] : [])],
      settings: { ...H.defaultSettings(), ...targets },
      cables: recipe.cables.map(([from, to]) => ({ from, to }))
    };
    return { patch, targets };
  }

  function element(tag, value, className) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (className) el.className = className;
    return el;
  }


  function renderFaders(deck, targets, changed, formatSetting, decorate) {
    deck.replaceChildren();
    for (const [group, title] of H.groups) {
      const entries = Object.entries(targets).filter(([id]) => id.startsWith(group + "."));
      if (!entries.length) continue;
      const bank = element("section", undefined, "safari-bank");
      const rows = element("div", undefined, "safari-controls");
      bank.append(element("h3", title), rows);
      for (const [id, value] of entries) {
        const control = H.controls[id];
        const row = element("div", undefined, "safari-control");
        if (changed.has(id)) row.classList.add("safari-changed");
        if (control.kind === "slider") {
          const rail = element("span", undefined, "safari-track");
          const min = control.min ?? 0;
          const max = control.max ?? 100;
          rail.style.setProperty("--travel", (value - min) / (max - min) * 100 + "%");
          rail.setAttribute("aria-hidden", "true");
          row.append(rail);
        }
        const label = element("div");
        label.append(element("span", control.label), element("strong", formatSetting(id, value)));
        row.append(label);
        decorate?.(row, id);
        rows.append(row);
      }
      deck.append(bank);
    }
  }


  function mount({ open, formatSetting }) {
    const at = id => document.getElementById(id);
    const catalog = at("safari-catalog");
    const guide = at("safari-guide");
    const variants = at("safari-variations");
    const faders = at("safari-faders");
    const deck = at("safari-deck");
    const workspace = document.querySelector(".workspace");
    const status = at("safari-changes");
    let active = null;

    function select(index, variation = 0) {
      const { patch, targets } = createPatch(index, variation);
      open(patch, { index, variation, targets });
    }

    const cards = recipes.map((recipe, index) => {
      const card = element("button", undefined, "safari-card");
      card.type = "button";
      card.append(element("span", recipe.role), element("strong", recipe.name),
        element("small", recipe.cables.length + (recipe.cables.length === 1 ? " cable" : " cables")));
      card.setAttribute("aria-controls", "safari-guide patch-setup");
      card.addEventListener("click", () => select(index));
      catalog.append(card);
      return card;
    });

    function render(selection, patch) {
      for (const [i, card] of cards.entries()) card.setAttribute("aria-pressed", String(selection?.index === i));
      guide.hidden = faders.hidden = !selection;
      workspace.classList.toggle("safari-active", Boolean(selection));
      if (!selection) {
        active = null;
        return;
      }
      const { index, variation, targets } = selection;
      const recipe = recipes[index];
      const trial = recipe.variations[variation - 1];
      const sameRecipe = active?.index === index;
      const changes = sameRecipe && active.variation !== variation
        ? A.compare(active.patch, patch).controls : [];
      const changeText = changes.map(({ id, from, to }) =>
        H.modules[id.split(".")[0]] + " · " + H.controls[id].label + " " + formatSetting(id, from) + " → " + formatSetting(id, to)
      );
      at("safari-description").textContent = recipe.description;
      at("safari-play").textContent = recipe.play;
      at("safari-tune").textContent = recipe.tune;
      at("safari-cue").textContent = trial?.cue ?? "";
      if (!sameRecipe) {
        variants.replaceChildren();
        for (const [i, name] of ["Base", ...recipe.variations.map(entry => entry.name)].entries()) {
          const tab = element("button", name);
          tab.type = "button";
          tab.addEventListener("click", () => select(index, i));
          variants.append(tab);
        }
        at("safari-tuning").open = false;
      }
      for (const [i, tab] of [...variants.children].entries()) tab.setAttribute("aria-pressed", String(i === variation));
      if (!sameRecipe || active.variation !== variation) {
        status.replaceChildren();
        status.hidden = !changes.length;
        if (changes.length) {
          const list = element("ul");
          list.append(...changeText.map(text => element("li", text)));
          status.append(element("strong", "Move these faders and switches"), list);
        }
        // A control removed by a change (for example glide when returning to
        // Base) still needs a visible target until the next recipe or variation.
        const shown = { ...targets };
        for (const { id, to } of changes) shown[id] = to;
        renderFaders(deck, shown, new Set(changes.map(change => change.id)), formatSetting);
      }
      active = { index, variation, patch: structuredClone(patch) };
    }

    return { select, render };
  }

  const api = { recipes, createPatch, renderFaders, mount };
  if (cli) module.exports = api;
  else root.Safari2600 = api;
})(globalThis);
