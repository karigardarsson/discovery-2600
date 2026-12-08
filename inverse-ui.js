"use strict";

(function (root) {
  function init(bridge) {
    const F = root.Audio2600;
    const I = root.Inverse2600;
    const A = root.Analysis2600;
    const H = root.Hardware2600;
    const at = id => document.getElementById(id);
    const target = { reference: {}, take: {} };
    let reference = null;
    let referenceKey = null;
    let history = [];
    let shownTake = null;
    let ranked = null;
    let running = false;
    const node = (tag, text, className) => {
      const e = document.createElement(tag);
      if (text !== undefined) e.textContent = text;
      if (className) e.className = className;
      return e;
    };
    const button = (title, click) => {
      const b = node("button", title);
      b.type = "button";
      b.addEventListener("click", click);
      return b;
    };
    const number = (x, places = 1) => Number.isFinite(x) ? x.toFixed(places) : "—";
    const sec = x => Number.isFinite(x) ? Math.round(x * 1000) + " ms" : "edge outside selection";
    const waitForPaint = () => new Promise(resolve => setTimeout(resolve, 34));
    const setStatus = (key, text) => { at("wav-" + key + "-status").textContent = text; };

    async function choose(key, file) {
      if (!file) return;
      const state = target[key];
      const generation = (state.generation ?? 0) + 1;
      state.generation = generation;
      state.wave = undefined;
      const player = at("wav-" + key + "-player");
      player.pause();
      if (state.url) URL.revokeObjectURL(state.url);
      player.removeAttribute("src");
      player.hidden = true;
      at("wav-" + key + "-run").disabled = true;
      setStatus(key, "Reading WAV header…");
      try {
        if (file.size > F.maxBytes) throw new Error("Choose a WAV under 128 MiB or export a short clip.");
        const wave = F.inspectWave(await file.arrayBuffer());
        if (state.generation !== generation) return;
        state.wave = wave;
        state.name = file.name;
        state.url = URL.createObjectURL(file);
        player.src = state.url;
        player.hidden = false;
        at("wav-" + key + "-start").value = 0;
        at("wav-" + key + "-start").max = Math.max(0, wave.duration - .01).toFixed(3);
        at("wav-" + key + "-length").value = Math.min(F.maxSeconds, Math.ceil(wave.duration * 100) / 100);
        const chooseChannel = at("wav-" + key + "-channel");
        chooseChannel.replaceChildren();
        const auto = node("option", "Auto · strongest");
        auto.value = "auto";
        chooseChannel.append(auto);
        for (let i = 1; i <= wave.channels; i++) {
          const o = node("option", "Channel " + i);
          o.value = String(i);
          chooseChannel.append(o);
        }
        at("wav-" + key + "-run").disabled = key === "take" && !reference;
        setStatus(key, file.name + " · " + number(wave.duration, 2) + " s · " + wave.sampleRate.toLocaleString() + " Hz · " +
          wave.channels + (wave.channels === 1 ? " channel" : " channels") + " · " + wave.bits + "-bit " + (wave.encoding === 3 ? "float" : "PCM"));
      } catch (error) {
        if (state.generation === generation) setStatus(key, error.message);
      }
    }

    function getRegion(key) {
      const id = suffix => at("wav-" + key + "-" + suffix);
      const channel = id("channel").value;
      return { start: id("start").valueAsNumber, seconds: id("length").valueAsNumber, channel: channel === "auto" ? "auto" : Number(channel) };
    }

    function metric(name, value) {
      const cell = node("div", undefined, "wav-metric");
      cell.append(node("dt", name), node("dd", value));
      return cell;
    }

    function motionLabel(m, unit) {
      if (m.rate) return number(m.rate, 2) + " Hz periodic · " + number(m.spread) + " " + unit + " spread";
      if (m.steps >= 3) return m.steps + " abrupt changes" + (m.stepRate ? " · about " + number(m.stepRate) + "/s" : "");
      return number(m.spread) + " " + unit + " spread · no stable period";
    }

    function renderFeatures() {
      const f = reference;
      const host = at("wav-features");
      host.replaceChildren();
      if (!f) return;
      host.append(node("h3", "Reference measurements"));
      const summary = node("p", f.name + " · channel " + f.selection.channel + " · " + number(f.selection.start, 2) + "–" +
        number(f.selection.start + f.duration, 2) + " s");
      const cards = node("dl", undefined, "wav-metrics");
      const clearPitch = f.pitch && f.competing < .22 && f.harmonics[0] > .055;
      cards.append(
        metric(clearPitch ? "Dominant pitch" : "Period estimate", clearPitch ? number(f.pitch) + " Hz · " + F.noteName(f.pitch) :
          f.pitch ? number(f.pitch) + " Hz · verify the fundamental" : "No reliable period"),
        metric("Periodic frames", number(f.periodShare * 100, 0) + "% of louder frames"),
        metric("Detected events", f.notes.length + (f.notes.length === 1 ? " event" : " events")),
        metric("Attack and tail", sec(f.attack) + " / " + sec(f.release)),
        metric("Dominant pitch span", number(f.pitchSpan, 0) + " cents · 10th–90th pct"),
        metric("Brightness", number(f.centroid, 0) + " Hz median centroid"),
        metric("Strongest partial", f.dominantPartial ? number(f.dominantPartial) + " Hz" : "Unresolved"),
        metric("Off-harmonic peak energy", f.offGrid === null ? "Unresolved pitch grid" : number(f.offGrid * 100, 0) + "%"),
        metric("Harmonic movement", number(f.colorSpan, 2) + " octaves in spectral shape"),
        metric("Spectral flux", number(f.flux, 2) + " · 90th percentile"),
        metric("Peak / RMS", number(f.crestDb) + " dB crest factor")
      );
      const motion = node("details", undefined, "wav-signatures");
      const motionList = node("ul");
      for (const [name, key, unit] of [["Pitch", "pitch", "cents"], ["Timbre", "color", "oct"], ["Level", "amplitude", "dB"],
        ["Even harmonic share", "duty", "fractional"]]) {
        const l = node("li");
        l.append(node("strong", name + " · "), document.createTextNode(motionLabel(f.motion[key], unit)));
        motionList.append(l);
      }
      motion.append(node("summary", "Modulation signatures"), motionList);
      const events = node("details");
      const list = node("ul");
      for (const n of f.notes.slice(0, 24)) list.append(node("li", number(n.start, 2) + "–" + number(n.end, 2) + " s into excerpt" +
        (n.pitch ? " · " + F.noteName(n.pitch) + " · " + number(n.pitch) + " Hz" : " · pitch unresolved")));
      if (f.notes.length > 24) list.append(node("li", "Showing the first 24 events."));
      events.append(node("summary", "Note and gate landmarks"), list);
      host.append(summary, cards, motion, events);
      const partials = f.harmonics.slice(0, 8).map((power, i) => ({ power, i })).filter(row => row.power !== null);
      if (partials.length) {
        const balance = node("details", undefined, "wav-partial-details");
        const chart = node("ol", undefined, "wav-partials");
        for (const { power, i } of partials) {
          const row = node("li");
          const bin = node("meter");
          bin.max = 1;
          bin.value = power;
          bin.setAttribute("aria-label", "Harmonic " + (i + 1) + " median relative energy");
          row.append(node("span", "H" + (i + 1)), bin, node("span", number(power * 100) + "%"));
          chart.append(row);
        }
        balance.append(node("summary", "Harmonic balance"), chart,
          node("p", "Median relative energy in voiced frames. The medians need not add to 100%."));
        host.append(balance);
      }
    }

    function renderRank() {
      const dest = at("wav-ranked");
      at("wav-results").hidden = !ranked;
      dest.replaceChildren();
      at("wav-notices").replaceChildren();
      if (!ranked) return;
      if (!ranked.candidates.length) dest.append(node("p", "No checked topology fit this cable budget. Increase the budget and search again."));
      else dest.append(node("p", ranked.evaluated + " graph-valid variants evaluated. Lower proxy penalty ranks higher for this excerpt."));
      ranked.candidates.forEach((choice, i) => {
        const row = node("article", undefined, "wav-candidate");
        const main = node("div");
        main.append(node("h4", (i + 1) + ". " + choice.patch.name),
          node("p", choice.patch.cables.length + (choice.patch.cables.length === 1 ? " cable" : " cables") +
            " · proxy penalty " + number(choice.score.loss) + " · " + choice.patch.voice.join(" + "),
          ));
        const reasons = node("ul");
        for (const why of choice.why) reasons.append(node("li", why));
        main.append(reasons);
        const detail = node("details");
        const decomposition = node("ul");
        for (const [label, key] of [["Timbre", "harmonic"], ["Envelope", "envelope"], ["Pitch motion", "pitchMotion"], ["Timbre and level motion", "timbreMotion"]]) {
          decomposition.append(node("li", label + " · " + number(choice.score[key], 2)));
        }
        detail.append(node("summary", "Feature penalties"), decomposition);
        main.append(detail);
        row.append(main, button("Open patch", () => bridge.open(choice.patch)));
        dest.append(row);
      });
      for (const n of ranked.notices) {
        const box = node("div", undefined, "wav-notice " + n.level);
        box.append(node("strong", n.title), node("p", n.text));
        at("wav-notices").append(box);
      }
    }

    function drawTracks() {
      const canvas = at("wav-chart");
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!reference || !w || !h) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const c = canvas.getContext("2d");
      if (!c) return;
      c.scale(dpr, dpr);
      const left = w < 400 ? 56 : 75;
      const plotWidth = w - left - 12;
      const rows = [["Level", "level"], ["Pitch", "pitch"], ["Timbre", "color"]];
      const col = ["#c4f083", "#b9a7ff"];
      const duration = Math.max(reference.duration, shownTake?.analysis.duration ?? 0);
      const field = features => !features ? [] : features.trajectory;
      const traces = [field(reference), field(shownTake?.analysis)];
      const yPx = (v, lo, hi, offset, height) => offset + height - height * (v - lo) / (hi - lo || 1);
      c.font = "12px Segoe UI, sans-serif";
      rows.forEach(([label, key], i) => {
        const offset = 11 + i * (h - 28) / 3;
        const height = (h - 28) / 3 - 10;
        const comparable = key === "color" && shownTake && shownTake.analysis.colorBasis !== reference.colorBasis ?
          [traces[0], []] : traces;
        const readings = comparable.flat().map(f => f[key]).filter(v => v !== null);
        const lo = key === "level" || !readings.length ? 0 : Math.min(...readings);
        const hi = key === "level" || !readings.length ? 1 : Math.max(...readings);
        c.fillStyle = "#a8acc6";
        c.fillText(label, 8, offset + 11);
        if (key === "pitch" && readings.length) c.fillText(number(hi, 0) + " Hz", 8, offset + 28);
        c.strokeStyle = "#343748";
        c.strokeRect(left, offset, plotWidth, height);
        comparable.forEach((trace, ix) => {
          c.beginPath();
          let connected = false;
          for (const frame of trace) {
            const v = frame[key];
            if (v === null) { connected = false; continue; }
            const x = left + frame.time / duration * plotWidth;
            const y = yPx(v, lo, hi, offset, height);
            if (!connected) c.moveTo(x, y);
            else c.lineTo(x, y);
            connected = true;
          }
          c.strokeStyle = col[ix];
          c.lineWidth = 1.35;
          c.stroke();
        });
      });
      c.fillStyle = "#a8acc6";
      c.fillText("0 s", left, h - 7);
      c.textAlign = "right";
      c.fillText(number(duration, 2) + " s", w - 12, h - 7);
    }

    function renderTakes() {
      const list = at("wav-takes");
      list.replaceChildren();
      if (!history.length) {
        list.append(node("p", "Open a candidate below, set the patch on the 2600, and record the same note or phrase. Import that recording here."));
        return;
      }
      const sorted = [...history].sort((a, b) => a.comparison.loss - b.comparison.loss);
      for (const row of sorted) {
        const line = node("div", undefined, "wav-take-row");
        const info = node("div");
        info.append(node("strong", "Take " + row.id + " · " + row.name),
          node("p", row.patch.name + " · measured penalty " + number(row.comparison.loss) +
            (row === sorted[0] ? " · lowest among imported takes" : "")));
        const inspect = button("Inspect take", () => {
          shownTake = row;
          renderTakes();
          drawTracks();
        });
        inspect.setAttribute("aria-pressed", String(shownTake === row));
        line.append(info, inspect);
        list.append(line);
      }
      if (!shownTake) return;
      const row = shownTake;
      const comp = row.comparison;
      const panel = node("div", undefined, "wav-take-detail");
      const delta = row.id > 1 ? comp.loss - history.find(x => x.id === row.id - 1).comparison.loss : null;
      panel.append(node("h4", "Take " + row.id + " · " + row.name),
        node("p", "Measured features · timbre " + number(comp.tone, 2) + " · envelope " + number(comp.envelope, 2) + " · motion " +
          number(comp.motion, 2) + (comp.pitchDelta === null ? "" : " · pitch deviation " + number(comp.pitchDelta, 0) + " cents")),
        node("p", "Compared channel " + row.analysis.selection.channel + " · " + number(row.analysis.duration, 2) + " s · excerpt start " +
          number(row.analysis.selection.start, 2) + " s in take file."),
        button("Restore recorded patch", () => bridge.open(row.patch)));
      if (row.analysis.colorBasis !== reference.colorBasis) {
        panel.append(node("p", "The pitch-period evidence differs between recordings, so the take’s timbre trace uses a different basis and is omitted from the overlay."));
      }
      if (delta !== null) panel.append(node("p", Math.abs(delta) < .05 ? "Measured penalty is unchanged from the previous take."
        : "Measured penalty " + (delta < 0 ? "fell" : "rose") + " by " + number(Math.abs(delta)) + " from the previous take."));
      const trial = row.trial;
      if (trial.id) {
        const group = H.modules[trial.id.split(".")[0]];
        panel.append(node("p", group + " · " + H.controls[trial.id].label + " · " + trial.before + "% → " + trial.after + "%. " + trial.reason));
        panel.append(button("Open one-control trial", () => {
          const patch = structuredClone(row.patch);
          patch.settings[trial.id] = trial.after;
          patch.name = (patch.name + " · " + H.controls[trial.id].label + " trial").slice(0, 100);
          delete patch.instructions;
          bridge.open(patch);
        }));
      } else panel.append(node("p", trial.message));
      list.append(panel);
    }

    async function run(key) {
      const state = target[key];
      if (running || !state.wave || (key === "take" && !reference)) return;
      const wave = state.wave;
      const name = state.name;
      const selection = getRegion(key);
      const generation = state.generation;
      const budget = at("wav-budget").valueAsNumber;
      const patch = key === "take" ? bridge.snapshot() : null;
      if (patch) {
        const report = A.analyze(patch);
        if (report.issues.some(i => i.level === "error") || !report.output) {
          setStatus(key, "Open or fix the patch used for this take before comparing it.");
          return;
        }
      }
      running = true;
      for (const k of ["reference", "take"]) at("wav-" + k + "-run").disabled = true;
      setStatus(key, key === "reference" ? "Measuring the excerpt and searching patch routes…" : "Measuring the take…");
      try {
        await waitForPaint();
        if (generation !== state.generation) return;
        const data = { ...F.analyzeWave(wave, selection), name };
        if (key === "reference") {
          ranked = I.search(data, budget);
          const same = referenceKey?.wave === wave && Object.keys(selection).every(k => referenceKey.selection[k] === selection[k]);
          if (!same) {
            history = [];
            shownTake = null;
            setStatus("take", target.take.wave ? target.take.name + " · ready to compare with the new reference." : "");
          }
          reference = data;
          referenceKey = { wave, selection };
          renderFeatures();
          renderRank();
          setStatus(key, "Analyzed " + name + " · " + ranked.candidates.length + " ranked patch" + (ranked.candidates.length === 1 ? "" : "es"));
        } else {
          const comparison = I.compareRecordings(reference, data);
          const trial = I.nextTrial(reference, data, patch, comparison);
          shownTake = { id: history.length + 1, name, patch, analysis: data, comparison, trial };
          history.push(shownTake);
          setStatus(key, "Compared " + name + " against " + reference.name + ".");
        }
        renderTakes();
        drawTracks();
      } catch (e) {
        setStatus(key, e.message);
      } finally {
        running = false;
        at("wav-reference-run").disabled = !target.reference.wave;
        at("wav-take-run").disabled = !target.take.wave || !reference;
      }
    }

    for (const key of ["reference", "take"]) {
      const base = "wav-" + key + "-";
      at(base + "file").addEventListener("change", e => choose(key, e.target.files[0]));
      at(base + "form").addEventListener("submit", e => { e.preventDefault(); run(key); });
      const player = at(base + "player");
      at(base + "play").addEventListener("click", async () => {
        if (!target[key].wave) return;
        const region = getRegion(key);
        if (!Number.isFinite(region.start) || !Number.isFinite(region.seconds) || region.seconds <= 0 ||
            region.start < 0 || region.start >= target[key].wave.duration) {
          setStatus(key, "Choose a valid excerpt to play.");
          return;
        }
        try {
          player.currentTime = region.start;
          target[key].stop = region.start + region.seconds;
          await player.play();
        } catch {
          setStatus(key, "The browser could not play this WAV encoding. Analysis is available for supported PCM and float WAV files.");
        }
      });
      player.addEventListener("timeupdate", () => {
        const last = target[key].stop;
        if (last !== undefined && player.currentTime >= last) {
          player.pause();
          target[key].stop = undefined;
        }
      });
    }
    at("wav-open").addEventListener("click", () => {
      at("wav-workbench").open = true;
      at("wav-workbench").scrollIntoView({ block: "start" });
      at("wav-reference-file").focus({ preventScroll: true });
    });
    window.addEventListener("resize", drawTracks);
    at("wav-workbench").addEventListener("toggle", drawTracks);
    renderTakes();
  }

  root.InverseWorkbench2600 = { init };
})(globalThis);
