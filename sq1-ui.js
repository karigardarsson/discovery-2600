/* Optional SQ-1 workbench inside Discovery Lab. Hands-on targets only. */
"use strict";

(() => {
  const { t } = globalThis.LabLanguage;
  const Q = globalThis.SQ1Discovery;
  const G = globalThis.SQ1Guide;
  const lanes = ["A", "B"];

  function mount(root, { el, button, helpButton, drawPanelCable, applyPatch, reportDraft }) {
    const at = id => root.querySelector("#sq1-" + id);
    const drafts = new Map();
    const bases = new Map();
    const examples = new Map();
    let state;
    let observed;
    let selected = { lane: "A", index: 0 };
    const draftKey = (id, variant) => id + "/" + variant;

    function choose(id, variant = "start") {
      const key = draftKey(id, variant);
      if (!drafts.has(key)) drafts.set(key, Q.preset(id, variant));
      state = drafts.get(key);
      const card = Q.byId[id];
      at("title").textContent = t(state.guide?.title ?? card.title);
      at("topic").textContent = t(variant === "guide" ? "Pattern guide · " + card.topic : card.topic);
      at("goal").textContent = t(state.guide?.request ?? card.goal);
      at("setup").textContent = t(card.setup);
      at("why").textContent = t(state.guide?.why ?? card.why);
      at("variant").textContent = t(card.change);
      at("action").textContent = t(card.action);
      at("next").textContent = t(card.next[1]) + " →";
      for (const pick of at("experiments").children) pick.setAttribute("aria-pressed", String(pick.dataset.lesson === id));
      at("guided-pattern").hidden = !drafts.has(draftKey(id, "guide"));
      for (const pick of at("compare").children) pick.setAttribute("aria-pressed", String(pick.dataset.variant === variant));
      at("midi-channel").parentElement.hidden = !card.midi;
      at("duty").parentElement.hidden = !card.midi;
      at("pattern").hidden = at("step-edit").hidden = id === "clock";
      at("clock-sketch").hidden = id !== "clock";
      renderRoutes();
      update();
    }

    function renderRoutes() {
      const card = Q.byId[state.id];
      if (!examples.has(card.id)) examples.set(card.id, Q.createPatch(state));
      const base = bases.get(card.id) ?? examples.get(card.id);
      const routes = [];
      if (card.midi) {
        routes.push(drawPanelCable({ from: "ext.sq1-midi", to: "sq1-2600-midi" }, {}, "MIDI · Korg adapter + DIN cable", true));
      }
      for (const cable of base.cables) {
        if (typeof cable?.from === "string" && typeof cable?.to === "string") {
          routes.push(drawPanelCable(cable, base.external, "", true));
        }
      }
      at("routes").replaceChildren(...routes);
    }

    function update() {
      at("listen").textContent = t(Q.listeningCue(state));
      at("action").hidden = state.variant !== "change";
      at("speed").value = state.speed;
      at("duty").value = state.duty;
      at("midi-channel").value = state.channel;
      at("clock-rate").parentElement.style.setProperty("--sq-pace", (27 - state.speed * .18) + "%");
      at("clock-rate").textContent = t("SPEED · " + state.speed + "%");
      const installed = observed?.sq1 && JSON.stringify(observed.sq1) === JSON.stringify(state);
      at("apply").textContent = t(installed ? "Show 2600 setup" : "Use this setup");
      at("status").textContent = t(installed ? "Loaded with this pattern."
        : "Preview · use this setup to load and save the pattern.");
      reportDraft(installed, observed?.sq1?.id === state.id);
      for (const lane of lanes) {
        const purpose = Q.laneHelp(state.id, lane);
        at("purpose-" + lane).textContent = t(purpose);
        at("lane-" + lane).dataset.used = String(purpose !== "Unpatched");
        for (const [index, step] of state.lanes[lane].entries()) {
          const cell = at("step-" + lane + (index + 1));
          const mark = step.active ? (step.gate ? "•" : "–") : "×";
          cell.dataset.mark = mark;
          cell.dataset.kind = step.active ? step.gate ? "on" : "rest" : "skip";
          cell.style.setProperty("--sq-value", step.value + "%");
          cell.querySelector(".sq1-step-value").textContent = t(Q.stepValue(state, lane, step));
          const playing = step.active ? step.gate ? "gate on" : "rest" : "skipped";
          cell.setAttribute("aria-label", lane + (index + 1) + " · " + Q.stepValue(state, lane, step) + " · " + t(playing));
          cell.setAttribute("aria-pressed", String(selected.lane === lane && selected.index === index));
        }
      }
      const played = state.lanes.A.filter(step => step.active).length;
      at("loop-length").textContent = t("Row A · " + played + (played === 1 ? " step per loop" : " steps per loop"));
      updateInspector();
    }

    function updateInspector() {
      const { lane, index } = selected;
      const step = state.lanes[lane][index];
      at("selected").textContent = t("Step " + lane + (index + 1));
      at("value").value = step.value;
      at("value-readout").value = Q.stepValue(state, lane, step);
      for (const flag of ["gate", "active", "slide"]) at(flag).checked = step[flag];
      at("step-help").textContent = t(!step.active ? "Skipped · this step takes no time."
        : !step.gate ? "Rest · this step still takes time."
        : lane === "A" && Q.byId[state.id].midi ? "The + value is a semitone target relative to the lowest note. Tune it by ear."
        : "Match the approximate knob travel on the SQ-1.");
    }

    function setupPatternGuide() {
      const result = at("guide-result");
      const fields = G.fields.map(field => {
        const group = el("div", undefined, "sq1-guide-field");
        const label = el("label", field.label);
        const select = el("select");
        select.id = "sq1-guide-" + field.id;
        label.htmlFor = select.id;
        select.append(new Option(t("Any"), ""), ...field.options.map(([token, name]) => new Option(t(name), token)));
        group.append(label, select);
        helpButton(group, field.label, field.options.map(([, name, help]) => t(name) + " · " + t(help)).join(" "));
        at("guide-fields").append(group);
        return [field.id, select];
      });
      const parts = () => Object.fromEntries(fields.map(([id, select]) => [id, select.value]));

      function show(answer) {
        result.replaceChildren();
        result.hidden = false;
        if (answer.state) {
          const { state: proposal } = answer;
          result.append(el("h3", proposal.guide.title), el("p", proposal.guide.request), el("p", proposal.guide.listen));
          result.append(button(proposal.id === "clock" ? "Open clock setup" : "Open in step editor", () => {
            drafts.set(draftKey(proposal.id, "guide"), structuredClone(proposal));
            selected = { lane: "A", index: 0 };
            choose(proposal.id, "guide");
            at("guide").open = false;
            at("title").focus();
          }));
        } else {
          result.append(el("p", answer.message));
          if (answer.mode) {
            result.append(button("See the mode", () => {
              at("explore").open = true;
              at("mode").value = answer.mode;
              explainMode();
              at("mode").focus();
            }));
          }
        }
        result.focus();
      }

      for (const example of G.examples) {
        at("guide-examples").append(button(example.label, () => {
          for (const [key, select] of fields) select.value = example.parts[key] ?? "";
          show(G.build(parts()));
        }));
      }
      at("guide-form").addEventListener("submit", event => {
        event.preventDefault();
        show(G.build(parts()));
      });
      at("guide-text-form").addEventListener("submit", event => {
        event.preventDefault();
        show(G.suggest(at("guide-input").value));
      });
    }

    for (const card of Q.experiments) {
      const pick = button(undefined, () => choose(card.id), "sq1-pick");
      pick.dataset.lesson = card.id;
      pick.append(el("strong", card.title), el("small", card.topic));
      at("experiments").append(pick);
    }
    for (const pick of at("compare").children) pick.addEventListener("click", () => choose(state.id, pick.dataset.variant));
    at("next").addEventListener("click", () => {
      choose(Q.byId[state.id].next[0]);
      at("title").focus();
    });
    for (const lane of lanes) {
      for (let index = 0; index < 8; index++) {
        const cell = button(undefined, () => {
          selected = { lane, index };
          at("pattern-controls").open = at("step-edit").open = true;
          update();
        }, "sq1-step");
        cell.id = "sq1-step-" + lane + (index + 1);
        const bar = el("span", undefined, "sq1-step-bar");
        bar.setAttribute("aria-hidden", "true");
        cell.append(el("span", String(index + 1), "sq1-step-index"), bar, el("span", undefined, "sq1-step-value"));
        at("lane-" + lane).append(cell);
      }
    }

    at("value").addEventListener("input", () => {
      state.lanes[selected.lane][selected.index].value = at("value").valueAsNumber;
      update();
    });
    for (const flag of ["gate", "active", "slide"]) {
      at(flag).addEventListener("change", () => {
        state.lanes[selected.lane][selected.index][flag] = at(flag).checked;
        update();
      });
    }
    for (const [field, selector] of [["speed", "speed"], ["duty", "duty"], ["channel", "midi-channel"]]) {
      at(selector).addEventListener("change", () => {
        const input = at(selector);
        input.value = input.value === "" ? state[field] : Math.min(Number(input.max), Math.max(Number(input.min), Math.round(input.valueAsNumber)));
        state[field] = input.valueAsNumber;
        update();
      });
    }
    const help = {
      "gate": "A step can stay in time but play as a rest. On the hardware this is GATE ON/OFF.",
      "active": "An inactive step is skipped, so the phrase takes less time. On the hardware this is ACTIVE STEP.",
      "slide": "Connects CV values smoothly. The SQ-1's MIDI notes still move by semitone.",
      "speed": "Sets the rate of the SQ-1's own clock. With SYNC IN connected, the incoming clock takes over.",
      "duty": "Sets how much of the step a gate is held. CV DUTY and CV DUTY RANDOM use row B to do this instead.",
      "midi-channel": "Set the 2600 to row A's channel. Row B sends on the following channel, wrapping 16 to 1."
    };
    for (const [id, text] of Object.entries(help)) {
      helpButton(at(id).closest("label").parentElement, id.replace("-", " "), text);
    }

    at("apply").addEventListener("click", () => {
      at("connections").open = true;
      if (observed?.sq1 && JSON.stringify(observed.sq1) === JSON.stringify(state)) {
        applyPatch();
        return;
      }
      const base = bases.get(state.id);
      const patch = base ? { ...base, sq1: structuredClone(state) } : Q.createPatch(state);
      applyPatch(patch);
    });

    for (const mode of Q.modes) at("mode").append(new Option(t(mode.label), mode.id));
    at("mode").value = "parallel";
    function explainMode() {
      const mode = Q.modes.find(item => item.id === at("mode").value);
      at("mode-order").textContent = t(mode.order);
      at("mode-why").textContent = t(mode.why);
      at("mode-b").textContent = t("Row B · " + mode.b);
    }
    at("mode").addEventListener("change", explainMode);
    explainMode();

    function describePort(id) {
      const port = Q.ports[id];
      at("port-name").textContent = t(port.group + " · " + port.label);
      at("port-why").textContent = t(port.help);
      for (const item of at("ports").querySelectorAll("button")) item.setAttribute("aria-pressed", String(item.dataset.port === id));
    }
    const groups = new Map();
    for (const [id, port] of Object.entries(Q.ports)) {
      if (!groups.has(port.group)) {
        const group = el("div", undefined, "sq1-port-bank");
        group.append(el("strong", port.group));
        groups.set(port.group, group);
        at("ports").append(group);
      }
      const pick = button(port.label, () => describePort(id));
      pick.dataset.port = id;
      pick.setAttribute("aria-label", port.group + " " + port.label);
      groups.get(port.group).append(pick);
    }
    describePort("ext.sq1-b");
    setupPatternGuide();
    choose("riff");

    return {
      focus: () => at("title").focus(),
      show(patch) {
        if (patch === observed) {
          renderRoutes();
          update();
          return;
        }
        observed = patch;
        if (Q.valid(patch?.sq1)) {
          const { id, variant } = patch.sq1;
          drafts.set(draftKey(id, variant), structuredClone(patch.sq1));
          bases.set(id, patch);
          choose(id, variant);
        } else update();
      }
    };
  }

  globalThis.SQ1DiscoveryUI = { mount };
})();
