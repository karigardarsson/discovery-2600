"use strict";

(() => {
  const H = globalThis.Hardware2600;
  const A = globalThis.Analysis2600;
  const C = globalThis.Compiler2600;
  const at = id => document.getElementById(id);
  const wires = ["#c9a4ff", "#9ee3fa", "#d8f18d", "#ffbe95", "#eaa9df", "#b8e1bf", "#fdd879"];
  const wireColor = index => wires[index % wires.length];
  const driveLabel = { midi: "MIDI notes", manual: "MANUAL button", none: "No MIDI / manual", unknown: "Unknown performance source" };
  const blank = () => ({ version: 1, model: H.model, name: "Untitled patch", drive: "unknown", settings: {}, cables: [], external: {} });
  let patch = blank();
  let report = A.analyze(patch);
  let candidates = [];
  let chosen = -1;
  let safariSelection = null;
  let baseline = null;
  let draw = () => {};
  let openForPrint = [];
  const safari = globalThis.Safari2600.mount({ open: (value, selection) => setPatch(value, -1, selection), formatSetting: showSetting });

  const lab = globalThis.DiscoveryUI2600.mount({
    load: value => setPatch(value),
    controlName,
    formatSetting: showSetting,
    driveLabel,
    redraw: () => draw(),
    refreshWiring: () => { renderCables(); renderMap(); },
    edit: fresh => {
      if (fresh) setPatch(blank());
      else {
        safariSelection = null;
        render();
      }
      at("patch-name").focus();
    }
  });

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    if (className) element.className = className;
    return element;
  }
  function button(text, run, className) {
    const b = node("button", text, className);
    b.type = "button";
    b.addEventListener("click", run);
    return b;
  }
  function option(value, label) {
    const o = node("option", label);
    o.value = value;
    return o;
  }
  function item(text) { return node("li", text); }
  function named(id) { return H.name(id, report.external); }
  function controlName(id) { return H.modules[id.split(".")[0]] + " · " + H.controls[id].label; }
  function showSetting(id, v) {
    const c = H.controls[id];
    if (v === undefined) return "unknown";
    return c?.kind === "select" ? (c.choices[v] ?? v) : v + (c?.unit ? " " + c.unit : "%");
  }

  function setPatch(value, selection = -1, guide = null) {
    safariSelection = guide;
    patch = structuredClone(value);
    patch.external ??= {};
    chosen = selection;
    at("edit-message").textContent = "";
    render();
  }
  function doCompile() {
    try {
      candidates = C.compile(at("intent").value, at("budget").valueAsNumber);
      at("compiler-message").textContent = "";
      setPatch(candidates[0], 0);
    } catch (e) {
      at("compiler-message").textContent = e.message;
    }
  }
  function edit() {
    chosen = -1;
    safariSelection = null;
    if (patch.instructions) delete patch.instructions;
    if (patch.voice) delete patch.voice;
    if (patch.intent) delete patch.intent;
  }

  function renderCandidates() {
    const list = at("candidates");
    list.replaceChildren();
    if (!candidates.length) list.append(node("p", "Compile a description to see compatible routings."));
    for (const [i, candidate] of candidates.entries()) {
      const b = button(undefined, () => setPatch(candidate, i), "candidate");
      b.setAttribute("aria-pressed", String(i === chosen));
      const voice = candidate.voice.join(" + ");
      b.append(node("strong", voice), node("span", candidate.cables.length + " cable" + (candidate.cables.length === 1 ? "" : "s") + " · " + candidate.synthesis));
      list.append(b);
    }
  }

  function render() {
    report = A.analyze(patch);
    at("patch-name").value = patch.name ?? "Untitled patch";
    at("drive").value = Object.hasOwn(driveLabel, patch.drive) ? patch.drive : "unknown";
    at("patch-summary").textContent = (patch.voice?.join(" + ") ? patch.voice.join(" + ") + " · " : "") + (driveLabel[patch.drive] ?? driveLabel.unknown);
    at("monitor").value = typeof patch.monitor === "string" && Object.hasOwn(A.monitorPoints, patch.monitor) ? patch.monitor : "main";
    const invalid = report.issues.some(i => i.level === "error");
    const status = at("output-state");
    status.textContent = invalid ? "Check compatibility" : report.output === 2 ? "Output path available" :
      report.output === 1 ? "Conditional output" : "No active output";
    status.className = "status" + (invalid ? " error" : report.output !== 2 ? " warning" : "");
    safari.render(safariSelection, patch);
    renderCandidates();
    renderCables();
    renderMap();
    renderSelectors();
    renderAnalysis();
    const relevant = relevantControls();
    renderControls(relevant);
    renderChangeover();
    lab.update(patch, report, relevant);
  }

  function renderCables() {
    const t = lab.opened ? globalThis.LabLanguage.t : value => value;
    at("wire-count").textContent = t(patch.cables.length + " physical cable" + (patch.cables.length === 1 ? "" : "s"));
    at("cables").replaceChildren();
    for (const [index, cable] of patch.cables.entries()) {
      const li = node("li");
      li.style.setProperty("--wire", wireColor(index));
      const body = node("div");
      body.append(node("span", String(index + 1).padStart(2, "0"), "number"));
      if (typeof cable?.from === "string" && typeof cable?.to === "string") {
        body.append(node("strong", named(cable.from) + " → " + named(cable.to)));
        const replacement = report.replacements.find(r => r.input === cable.to && r.source === cable.from);
        const detail = [];
        if (replacement?.mode === "replace") detail.push("Replaces " + named(replacement.normal) + ".");
        else if (replacement?.mode === "sum") detail.push("Adds to " + named(replacement.normal) + ".");
        else if (replacement) detail.push("Interaction with " + named(replacement.normal) + " needs confirmation.");
        const reason = report.why[cable.to];
        if (reason) detail.push(reason);
        if (detail.length) body.append(node("p", detail.map(t).join(" ")));
      } else body.append(node("strong", t("Invalid cable entry")));
      const remove = button(t("Remove"), () => {
        patch.cables.splice(index, 1);
        edit();
        at("edit-message").textContent = "";
        render();
      }, "remove");
      remove.setAttribute("aria-label", t("Remove cable " + (index + 1)));
      li.append(body, remove);
      at("cables").append(li);
    }
  }

  function renderMap() {
    const t = lab.opened ? globalThis.LabLanguage.t : value => value;
    const map = at("map");
    map.replaceChildren();
    draw = () => {};
    if (!report.cables.length) {
      map.append(node("p", t(patch.cables.length ? "No valid cable connections to display." : "No physical patch cables are recorded."), "map-empty"));
      return;
    }
    const grid = node("div", undefined, "map-grid");
    const canvas = node("canvas");
    canvas.setAttribute("aria-hidden", "true");
    grid.append(canvas);
    const sorted = [...report.cables].sort((a, b) => named(a.to).localeCompare(named(b.to)));
    const left = [];
    const right = [];
    function endpoint(id, i, source) {
      const p = H.ports[id];
      const box = node("div", undefined, "endpoint " + (source ? "source" : "sink"));
      box.style.setProperty("--wire", wireColor(i));
      const jack = node("span", p?.label ?? named(id));
      const number = node("b", String(i + 1).padStart(2, "0"), "map-number");
      if (source) jack.append(number);
      else jack.prepend(number);
      box.append(node("small", t(p ? H.modules[p.group] : "External source")), jack);
      const plug = node("span", undefined, "plug");
      box.append(plug);
      return { box, plug };
    }
    const indexOf = ({ from, to }) => patch.cables.findIndex(c => c?.from === from && c?.to === to);
    for (const [i, c] of report.cables.entries()) {
      const a = endpoint(c.from, indexOf(c), true);
      const target = sorted[i];
      const b = endpoint(target.to, indexOf(target), false);
      left.push(a.plug);
      right.push(b.plug);
      grid.append(a.box, b.box);
    }
    map.append(grid);
    draw = () => {
      const bounds = grid.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      if (!bounds.width || !bounds.height) return;
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(ratio, ratio);
      function pos(plug) {
        const r = plug.getBoundingClientRect();
        return [r.left + r.width / 2 - bounds.left, r.top + r.height / 2 - bounds.top];
      }
      for (const [i, c] of report.cables.entries()) {
        const [x1, y1] = pos(left[i]);
        const [x2, y2] = pos(right[sorted.indexOf(c)]);
        const curl = (x2 - x1) * .54;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(x1 + curl, y1, x2 - curl, y2, x2, y2);
        ctx.strokeStyle = "#10111a";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = wireColor(indexOf(c));
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };
    draw();
  }

  function renderSelectors() {
    const occupied = new Set(report.cables.flatMap(c => [c.from, c.to]));
    const from = at("from");
    const to = at("to");
    const oldFrom = from.value;
    const oldTo = to.value;
    from.replaceChildren(option("", "Select an output"));
    to.replaceChildren(option("", "Select an input"));
    for (const [group, label] of H.groups) {
      for (const [select, skip] of [[from, "in"], [to, "out"]]) {
        const opt = document.createElement("optgroup");
        opt.label = label;
        for (const p of Object.values(H.ports).filter(p => p.group === group && p.direction !== skip && !occupied.has(p.id))) {
          opt.append(option(p.id, p.label));
        }
        if (opt.children.length) select.append(opt);
      }
    }
    const list = at("external-list");
    list.replaceChildren();
    for (const [id, x] of Object.entries(report.external)) {
      if (!occupied.has(id)) from.append(option(id, x.label + " · external"));
      const li = item(x.label + " · " + x.type + " ");
      const wired = occupied.has(id);
      const remove = button("Remove", () => {
        delete patch.external[id];
        render();
      }, "remove");
      remove.disabled = wired;
      remove.title = wired ? "Remove its cable first." : "Remove external source";
      li.append(remove);
      list.append(li);
    }
    if ([...from.options].some(o => o.value === oldFrom)) from.value = oldFrom;
    if ([...to.options].some(o => o.value === oldTo)) to.value = oldTo;
  }

  function renderAnalysis() {
    const alerts = at("alerts");
    alerts.replaceChildren();
    for (const i of report.issues) alerts.append(node("p", i.message, "alert " + i.level));
    const paths = at("paths");
    paths.replaceChildren();
    if (report.audioPaths.length) {
      paths.append(node("h3", "Routes to the listen point"));
      const list = node("ul", undefined, "paths");
      const names = new Set(report.audioPaths.map(chain => chain.map(id => {
        if (id === "mix.l") return "L";
        if (id === "mix.r") return "R";
        if (id === "mix.verb") return "Reverb";
        if (id === "mix.sum") return "Mixer sum";
        if (id === "mix.pan_in") return "PAN";
        return named(id);
      }).filter((_, i) => {
        const id = chain[i];
        const next = chain[i + 1];
        return !H.ports[id] || H.ports[id].direction !== "in" || id.startsWith("mix.") || H.ports[next]?.group !== H.ports[id].group;
      }).join(" → ")));
      for (const route of names) list.append(item(route));
      paths.append(list);
    }
    const normals = report.links.filter(e => e.kind === "normal" && e.audible);
    at("normal-count").textContent = "Active normalled routes (" + normals.length + ")";
    at("normals").replaceChildren(...normals.map(e => item(named(e.from) + " → " + named(e.to) +
      (e.level !== undefined ? " · " + showSetting(e.to, e.level) : ""))));
    const behavior = at("behavior");
    behavior.replaceChildren();
    const effects = Object.entries(report.why).filter(([id, why]) => report.reached.includes(id) && why);
    if (effects.length) {
      behavior.append(node("h3", "What shapes the sound"));
      const list = node("ul");
      for (const [id, why] of effects) {
        const li = item("");
        li.append(node("strong", named(id)), node("div", why));
        list.append(li);
      }
      behavior.append(list);
    }
    if (report.tweaks.length) {
      const suggestions = node("details");
      suggestions.append(node("summary", "What to change while listening"));
      const list = node("ul");
      for (const t of report.tweaks) {
        const li = item("");
        li.append(node("strong", t.label), node("div", t.text));
        list.append(li);
      }
      suggestions.append(list);
      behavior.append(suggestions);
    }
  }

  function relevantControls() {
    const audible = report.links.filter(e => e.audible);
    const relevant = new Set(audible.flatMap(e => [e.from, e.to]));
    for (const id of report.reached) {
      if (/^v[123]\.(?:pulse|saw|sine|tri)$/.test(id)) {
        const module = id.split(".")[0];
        for (const suffix of ["coarse", "fine", "mode", "sync", ...(id.endsWith(".pulse") ? ["width"] : [])]) relevant.add(module + "." + suffix);
      }
    }
    const related = {
      "f.out": ["f.cutoff", "f.fine", "f.res", "f.mode"], "amp.out": ["amp.gain"],
      "env.adsr": ["env.route", "env.adsr_a", "env.adsr_d", "env.adsr_s", "env.adsr_r", "env.adsr_time"],
      "env.ar": ["env.route", "env.ar_a", "env.ar_r", "env.ar_time"], "ring.out": ["ring.mode"],
      "noise.out": ["noise.level", "noise.color"], "sh.out": ["sh.rate", "sh.in"],
      "sh.int": ["sh.rate"], "vp.lag": ["vp.lag_time"], "mix.pan_in": ["mix.pan"],
      "lfo.ramp": ["lfo.speed"], "lfo.square": ["lfo.speed"], "lfo.delay": ["lfo.speed", "lfo.depth", "lfo.delay_time"]
    };
    for (const id of report.reached) for (const control of related[id] ?? []) relevant.add(control);
    if (patch.settings["mix.verb_l"]) relevant.add("mix.verb_l");
    if (patch.settings["mix.verb_r"]) relevant.add("mix.verb_r");
    if (patch.cables.some(c => c?.to === "sh.ext")) relevant.delete("sh.rate");
    return relevant;
  }

  function renderControls(relevant) {
    at("instructions").replaceChildren(...(patch.instructions ?? []).filter(x => typeof x === "string").map(item));
    const quick = at("quick-settings");
    quick.replaceChildren();
    const summary = node("details");
    summary.append(node("summary", "Settings used in this signal path"));
    const rows = node("ul");
    for (const [id] of Object.entries(H.controls)) {
      if (relevant.has(id)) rows.append(item(controlName(id) + " · " + showSetting(id, patch.settings[id])));
    }
    if (rows.childElementCount) {
      summary.open = quick.dataset.open !== "false";
      summary.addEventListener("toggle", () => { quick.dataset.open = String(summary.open); });
      summary.append(rows);
      quick.append(summary);
    }
    const deck = at("controls");
    const opened = new Set([...deck.querySelectorAll("details[open]")].map(d => d.dataset.group));
    deck.replaceChildren();
    for (const [group, title] of H.groups) {
      const settings = Object.entries(H.controls).filter(([id]) => id.startsWith(group + "."));
      if (!settings.length) continue;
      const details = node("details");
      details.dataset.group = group;
      details.open = opened.has(group);
      const activeCount = settings.filter(([id]) => patch.settings[id] !== undefined).length;
      details.append(node("summary", title + " · " + activeCount + "/" + settings.length));
      for (const [id, c] of settings) {
        const label = node("label", undefined, "control-row");
        label.append(node("span", c.label));
        const input = node(c.kind === "slider" ? "input" : "select");
        input.dataset.control = id;
        if (c.kind === "slider") {
          input.type = "number";
          input.min = c.min ?? 0;
          input.max = c.max ?? 100;
          input.step = "any";
          input.placeholder = "—";
        } else {
          input.append(option("", "Unknown"), ...Object.entries(c.choices).map(([v, name]) => option(v, name)));
        }
        input.value = patch.settings[id] ?? "";
        input.addEventListener("change", () => {
          if (!input.reportValidity()) return;
          if (input.value === "") delete patch.settings[id];
          else patch.settings[id] = c.kind === "slider" ? input.valueAsNumber : input.value;
          edit();
          render();
          const replacement = [...deck.querySelectorAll("[data-control]")].find(x => x.dataset.control === id);
          if (replacement && document.activeElement === document.body) replacement.focus({ preventScroll: true });
        });
        label.append(input);
        details.append(label);
      }
      deck.append(details);
    }
  }

  function renderChangeover() {
    const list = at("delta");
    list.replaceChildren();
    at("delta-detail").hidden = baseline === null;
    at("baseline-label").textContent = baseline ? "Baseline · " + (baseline.name ?? "Untitled patch") : "";
    if (!baseline) return;
    try {
      const diff = A.compare(baseline, patch);
      const changes = [
        ...diff.remove.map(e => "Unplug " + H.name(e.from, baseline.external) + " → " + H.name(e.to, baseline.external)),
        ...diff.add.map(e => "Connect " + named(e.from) + " → " + named(e.to)),
        ...diff.controls.map(d => controlName(d.id) + " · " + showSetting(d.id, d.from) + " → " + showSetting(d.id, d.to))
      ];
      changes.push(...diff.normals.map(d => "Normal opens · " + named(d.normal) + " → " + named(d.input)));
      changes.push(...diff.restored.map(d => "Normal returns · " + H.name(d.normal, baseline.external) + " → " + named(d.input)));
      changes.push(...diff.external.map(d => "External source changed · " + (d.to?.label ?? d.from?.label ?? d.id)));
      if (diff.monitor) changes.push("Listen point · " + diff.monitor.map(id => A.monitorPoints[id]).join(" → "));
      if (diff.drive) changes.push("Performance source · " + driveLabel[diff.drive[0] ?? "unknown"] + " → " + driveLabel[diff.drive[1] ?? "unknown"]);
      at("delta-count").textContent = changes.length + " changes from baseline";
      if (!changes.length) list.append(item("Same cable and control settings."));
      list.append(...changes.map(item));
    } catch (e) {
      at("delta-count").textContent = "Comparison unavailable";
      list.append(item(e.message));
    }
  }

  function updateDepth() {
    const target = at("depth-target").value;
    at("width-wrap").hidden = at("width").hidden = target !== "pwm";
    try {
      const d = A.depth(at("volts").valueAsNumber, target, target === "pwm" ? at("width").valueAsNumber : 50);
      at("depth-result").textContent = d.value;
      at("depth-note").textContent = d.note;
    } catch (e) {
      at("depth-result").textContent = "";
      at("depth-note").textContent = e.message;
    }
  }

  at("lab-toggle").addEventListener("click", () => {
    if (lab.opened) lab.close();
    else lab.open();
  });
  at("compile").addEventListener("submit", e => { e.preventDefault(); doCompile(); });
  for (const [label, description] of C.examples) {
    at("examples").append(button(label, () => { at("intent").value = description; doCompile(); }));
  }
  at("patch-name").addEventListener("change", e => { patch.name = e.target.value.trim() || "Untitled patch"; renderChangeover(); });
  for (const [id, label] of Object.entries(A.monitorPoints)) at("monitor").append(option(id, label));
  at("monitor").addEventListener("change", e => { patch.monitor = e.target.value; render(); });
  at("drive").addEventListener("change", e => { patch.drive = e.target.value; edit(); render(); });
  at("safari-edit").addEventListener("click", () => {
    safariSelection = null;
    render();
    at("patch-name").focus({ preventScroll: true });
  });
  at("new").addEventListener("click", () => setPatch(blank()));
  at("baseline").addEventListener("click", () => {
    baseline = structuredClone(patch);
    renderChangeover();
    at("delta-detail").open = true;
  });
  at("add-cable").addEventListener("submit", e => {
    e.preventDefault();
    const c = { from: at("from").value, to: at("to").value };
    const next = { ...patch, cables: [...patch.cables, c] };
    const bad = A.analyze(next).issues.find(row => row.level === "error" &&
      ["occupied", "direction", "passive-patch", "mult-drivers", "switch-directions"].includes(row.code));
    if (bad) { at("edit-message").textContent = bad.message; return; }
    patch = next;
    edit();
    render();
    at("edit-message").textContent = "";
  });
  at("external-form").addEventListener("submit", e => {
    e.preventDefault();
    const label = at("external-name").value.trim();
    const low = at("external-min").valueAsNumber;
    const high = at("external-max").valueAsNumber;
    const x = { label, type: at("external-type").value };
    if (!label || (Number.isFinite(low) && (!Number.isFinite(high) || low > high))) {
      at("edit-message").textContent = "Enter a source name and a maximum voltage at or above the minimum.";
      return;
    }
    if (Number.isFinite(high)) x.high = high;
    if (Number.isFinite(low)) x.range = [low, high];
    let n = 1;
    while (patch.external["ext." + n]) n++;
    patch.external["ext." + n] = x;
    e.target.reset();
    at("edit-message").textContent = "";
    render();
  });
  at("import").addEventListener("change", async e => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 500_000) throw new Error("Patch files must be under 500 KB.");
      const data = JSON.parse(await file.text());
      if (data?.model !== H.model || data.version !== 1 || !data.settings || typeof data.settings !== "object" ||
        Array.isArray(data.settings) || !Array.isArray(data.cables) ||
        (data.external !== undefined && (!data.external || typeof data.external !== "object" || Array.isArray(data.external)))) {
        throw new Error("Choose a version 1 Behringer 2600 Patch Compiler JSON file.");
      }
      const imported = { ...blank(), ...data };
      if (!Array.isArray(imported.instructions)) delete imported.instructions;
      if (!Array.isArray(imported.voice) || !imported.voice.every(x => typeof x === "string")) delete imported.voice;
      lab.acceptImport(imported);
      setPatch(imported);
    } catch (error) {
      at("edit-message").textContent = lab.opened ? globalThis.LabLanguage.t(error.message) : error.message;
    } finally {
      e.target.value = "";
    }
  });
  document.querySelector("label[for=import]").addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    at("import").click();
  });
  at("export").addEventListener("click", () => {
    const a = node("a");
    const url = URL.createObjectURL(new Blob([JSON.stringify(patch, null, 2) + "\n"], { type: "application/json" }));
    a.href = url;
    a.download = (typeof patch.name === "string" && patch.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")) || "2600-patch";
    a.download += ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  at("print").addEventListener("click", () => window.print());
  window.addEventListener("beforeprint", () => {
    openForPrint = [...document.querySelectorAll("#controls details, #safari-tuning, #lab-setup, #lab-why")].filter(d => !d.open);
    for (const detail of openForPrint) detail.open = true;
  });
  window.addEventListener("afterprint", () => {
    for (const detail of openForPrint) detail.open = false;
    openForPrint = [];
  });
  for (const id of ["depth-target", "volts", "width"]) at(id).addEventListener("input", updateDepth);
  window.addEventListener("resize", () => draw());
  globalThis.InverseWorkbench2600.init({
    snapshot: () => structuredClone(patch),
    open: candidate => {
      setPatch(candidate);
      at("patch-editor").scrollIntoView({ block: "start" });
    }
  });
  updateDepth();
  at("intent").value = C.examples[4][1];
  safari.select(0);
  if (new URLSearchParams(window.location.search).has("discovery")) lab.open(true);
})();
