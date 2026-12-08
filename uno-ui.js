/* The UNO workbench reuses Discovery Lab's cable view and patch checkpoints. */
"use strict";

(() => {
  const { t } = globalThis.LabLanguage;
  const U = globalThis.UNODiscovery;

  function mount(root, { el, button, drawPanelCable, applyPatch, reportDraft }) {
    const at = id => root.querySelector("#uno-" + id);
    const drafts = new Map();
    let state;
    let observed;
    let group = "All";

    function choose(id) {
      if (!drafts.has(id)) drafts.set(id, U.preset(id));
      state = drafts.get(id);
      const recipe = U.byId[id];
      at("title").textContent = t(recipe.title);
      at("gear").textContent = t(recipe.gear.join(" · "));
      at("intro").textContent = t(recipe.intro);
      at("why").textContent = t(recipe.why);
      at("wires").hidden = !recipe.wires.length;
      at("wires").replaceChildren(...recipe.wires.map(route => drawPanelCable(route, null, route.caption, false, true)));
      const matrix = recipe.matrix ?? [];
      at("matrix").hidden = !matrix.length;
      at("matrix-rows").replaceChildren(...matrix.map(([from, to]) => {
        const row = el("div", undefined, "uno-matrix-row");
        row.append(el("strong", from), el("span", "→"), el("strong", to));
        return row;
      }));
      at("steps").replaceChildren(...recipe.setup.map(([device, action]) => {
        const row = el("li");
        row.append(el("strong", device), el("span", action));
        return row;
      }));
      at("midi-setting").hidden = !recipe.wires.some(route => U.ports[route.from].signal === "midi");
      at("preset").value = state.preset;
      at("channel").value = state.channel;
      at("a").textContent = t(recipe.states[0][0]);
      at("b").textContent = t(recipe.states[1][0]);
      update();
      renderPicks();
    }

    function update() {
      const recipe = U.byId[state.id];
      const index = Number(state.variant === "b");
      const [, change, listen] = recipe.states[index];
      at("stage").dataset.stage = state.variant;
      at("a").setAttribute("aria-pressed", String(!index));
      at("b").setAttribute("aria-pressed", String(Boolean(index)));
      at("change").textContent = t(change);
      at("listen").textContent = t(listen);
      const ready = Boolean(observed?.uno) && JSON.stringify(observed.uno) === JSON.stringify(state);
      at("apply").disabled = ready;
      at("apply").textContent = t(ready ? "Setup loaded" : "Use this setup");
      at("status").textContent = t(ready ? "Ready to save in Patch checkpoints."
        : "Preview · use this setup to save the selected comparison.");
      reportDraft(ready, ready && Boolean(recipe.patch));
    }

    function renderPicks() {
      for (const item of at("filters").children) item.setAttribute("aria-pressed", String(item.dataset.group === group));
      for (const item of at("recipes").children) {
        item.hidden = group !== "All" && item.dataset.group !== group;
        item.setAttribute("aria-pressed", String(item.dataset.recipe === state.id));
      }
    }

    const groups = [["All", "All"], ["MIDI", "Play notes"], ["CV", "Modulate"], ["Audio", "Route audio"], ["UNO", "UNO on its own"]];
    for (const [id, label] of groups) {
      const pick = button(label, () => {
        group = id;
        if (id !== "All" && U.byId[state.id].group !== id) choose(U.recipes.find(recipe => recipe.group === id).id);
        else renderPicks();
      });
      pick.dataset.group = id;
      at("filters").append(pick);
    }
    for (const recipe of U.recipes) {
      const pick = button(undefined, () => {
        choose(recipe.id);
        at("title").focus({ preventScroll: true });
      }, "uno-pick");
      pick.dataset.recipe = recipe.id;
      pick.dataset.group = recipe.group;
      const label = recipe.group === "UNO" ? "Sound design" : recipe.group;
      pick.append(el("strong", recipe.title), el("small", label + " · " + recipe.gear.join(" + ")));
      at("recipes").append(pick);
    }

    for (const variant of ["a", "b"]) {
      at(variant).addEventListener("click", () => {
        state.variant = variant;
        update();
      });
    }
    at("preset").addEventListener("input", () => {
      state.preset = at("preset").value.slice(0, 80);
      update();
    });
    at("channel").addEventListener("change", () => {
      const field = at("channel");
      if (Number.isInteger(field.valueAsNumber) && field.valueAsNumber >= 1 && field.valueAsNumber <= 16) state.channel = field.valueAsNumber;
      else field.value = state.channel;
      update();
    });
    at("apply").addEventListener("click", () => {
      if (!U.valid(state)) return;
      applyPatch(U.createPatch(state, observed));
    });

    for (const [id, port] of Object.entries(U.ports)) {
      at(port.direction === "out" ? "from" : "to").append(new Option(t(U.name(id)), id));
    }
    at("from").value = "ext.sq1-b";
    at("to").value = "uno-cv1-in";
    function reportCable() {
      const from = at("from").value;
      const to = at("to").value;
      const answer = U.checkRoute(from, to);
      at("check-result").textContent = t(answer.text);
      at("check-result").dataset.level = answer.level;
    }
    for (const end of ["from", "to"]) at(end).addEventListener("change", reportCable);
    reportCable();
    choose("sq-riff");

    return {
      focus: () => at("title").focus({ preventScroll: true }),
      show(patch) {
        if (patch !== observed) {
          observed = patch;
          if (U.valid(patch?.uno)) {
            if (group !== "All" && group !== U.byId[patch.uno.id].group) group = "All";
            drafts.set(patch.uno.id, structuredClone(patch.uno));
            choose(patch.uno.id);
            return;
          }
        }
        update();
      }
    };
  }

  globalThis.UNODiscoveryUI = { mount };
})();
