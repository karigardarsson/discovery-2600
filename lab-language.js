/* Translates the Lab's presentation while keeping patch data and command tokens shared. */
"use strict";

(() => {
  const is = new URLSearchParams(location.search).get("lang") === "is";
  const dictionary = globalThis.DiscoveryIS;
  const templates = Object.entries(dictionary).filter(([key]) => key.includes("{0}")).map(([key, value]) => {
    const parts = key.split(/\{(\d+)\}/);
    const escaped = part => part.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
    const pattern = new RegExp("^" + parts.map((part, i) => i % 2 ? "(.+?)" : escaped(part)).join("") + "$");
    return { pattern, value };
  });

  function t(value) {
    if (!is || typeof value !== "string" || !value) return value;
    const source = value.trim();
    if (!source) return value;
    if (Object.hasOwn(dictionary, source)) return value.replace(source, () => dictionary[source]);
    for (const entry of templates) {
      const match = source.match(entry.pattern);
      if (match) return value.replace(source, () => entry.value.replace(/\{(\d+)\}/g, (_, i) => t(match[Number(i) + 1])));
    }
    if (source.includes(" · ")) return value.replace(source, () => source.split(" · ").map(t).join(" · "));
    return value;
  }

  function staticText(root) {
    if (!is || !root) return () => {};
    const changes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const original = node.data;
      const translated = t(original);
      if (translated === original) continue;
      node.data = translated;
      changes.push(() => { if (node.data === translated) node.data = original; });
    }
    for (const node of [root, ...root.querySelectorAll("[aria-label], [title], [placeholder]")]) {
      for (const attr of ["aria-label", "title", "placeholder"]) {
        const original = node.getAttribute(attr);
        const translated = t(original);
        if (translated === original) continue;
        node.setAttribute(attr, translated);
        changes.push(() => { if (node.getAttribute(attr) === translated) node.setAttribute(attr, original); });
      }
    }
    return () => changes.forEach(undo => undo());
  }

  globalThis.LabLanguage = { is, t, staticText };
})();
