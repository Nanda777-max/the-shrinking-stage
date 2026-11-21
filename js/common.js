/* =============================================================================
   common.js: shared constants and helpers used by every view.
   Exposes one global namespace, SS ("Shrinking Stage"), to keep the global scope clean.
   ============================================================================= */
window.SS = (function(){
  "use strict";

  // Load check: say plainly what is missing instead of showing empty charts
  const missing = [];
  if (!window.STAGE_DATA) missing.push("data/stage_data.js (the data file)");
  if (!window.d3) missing.push("lib/d3.v7.min.js (the chart library)");
  if (missing.length) {
    document.addEventListener("DOMContentLoaded", () => {
      const b = document.createElement("div");
      b.className = "load-error";
      b.setAttribute("role", "alert");
      b.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:99;background:#b3261e;color:#fff;padding:12px 18px;font:14px/1.5 system-ui";
      b.textContent = "Some files could not be loaded: " + missing.join(", ") +
        ". Keep the folder structure unchanged and open index.html from inside it.";
      document.body.appendChild(b);
    });
  }

  const DATA = window.STAGE_DATA || {venues: [], intervals: [], areas: {features: []}, stats: {}};

  // Persistence groups: the same three colours on every chart, used for nothing else
  const COL = {Long: "#009E73", Medium: "#E69F00", Short: "#0072B2"};
  const GROUPS = ["Long", "Medium", "Short"];
  const LABEL = {Long: "Long run (15+ yrs)", Medium: "Medium (8–14)", Short: "Short (1–7)"};
  const TYPES = ["Bar", "Nightclub", "Hotel", "Other", "Not recorded"];
  const YEARS = Array.from({length: 23}, (_, i) => 2002 + i);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nf = new Intl.NumberFormat("en-AU");
  const fmt = v => nf.format(v);
  const yrs = v => `${v} ${v === 1 ? "year" : "years"}`;

  /* ---------- Tooltip (one shared element, glass style) ---------- */
  const tipEl = document.getElementById("tip");
  function showTip(ev, title, rows) {
    if (!tipEl) return;
    tipEl.innerHTML = `<div class="t">${title}</div>` +
      rows.map(([k, v]) => `<div class="r"><span>${k}</span><b>${v}</b></div>`).join("");
    tipEl.style.opacity = 1;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const x = ev.clientX + 16 + w > innerWidth ? ev.clientX - w - 16 : ev.clientX + 16;
    const y = ev.clientY + 14 + h > innerHeight ? ev.clientY - h - 14 : ev.clientY + 14;
    tipEl.style.left = x + "px";
    tipEl.style.top = y + "px";
  }
  function hideTip() { if (tipEl) tipEl.style.opacity = 0; }
  const venueRows = d => [
    ["Area", d.area.replace(" (Residential)", "")], ["Type", d.type], ["Capacity", fmt(d.capacity)],
    ["In census", `${d.first}–${d.last}`], ["Years recorded", d.n_years], ["Still recorded 2024", d.still ? "Yes" : "No"]
  ];

  /* ---------- Legend with click-to-highlight (same behaviour on every page) ---------- */
  function legend(containerId, onChange) {
    const box = document.getElementById(containerId);
    if (!box) return { reset() {} };
    let active = null;
    const buttons = GROUPS.map(g => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = `<i style="background:${COL[g]}"></i>${LABEL[g]}`;
      b.addEventListener("click", () => {
        active = active === g ? null : g;
        buttons.forEach((x, i) => { x.classList.toggle("dim", !!active && GROUPS[i] !== active);
                                    x.setAttribute("aria-pressed", GROUPS[i] === active); });
        onChange(active);
      });
      box.appendChild(b);
      return b;
    });
    return { reset() { active = null; buttons.forEach(x => { x.classList.remove("dim"); x.setAttribute("aria-pressed", "false"); }); } };
  }

  /* ---------- Map helpers: CLUE outlines projected point by point (winding order never matters) ---------- */
  const venueAreas = {type: "FeatureCollection", features: DATA.areas.features.filter(f => f.properties.venues > 0)};
  const isCBD = name => name === "Melbourne (CBD)";
  const areaPath = (f, proj) => f.geometry.coordinates.map(poly => poly.map(ring =>
    "M" + ring.map(c => proj(c).map(v => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
  const shortArea = n => isCBD(n) ? "CBD" : n.replace(" (Residential)", "");

  return { DATA, V: DATA.venues, I: DATA.intervals, STATS: DATA.stats, COL, GROUPS, LABEL, TYPES, YEARS,
           reduceMotion, fmt, yrs, showTip, hideTip, venueRows, legend, venueAreas, isCBD, areaPath, shortArea,
           views: {} };   // views: each chart file registers {init, enter} here
})();
