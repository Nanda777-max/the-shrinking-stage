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
  // showTip(event, title, [[label, value], ...]): fills the tooltip and places it
  // next to the pointer, flipping left / up when it would run off the window.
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
  // Builds three toggle buttons in #containerId. Clicking one calls onChange(group),
  // clicking it again calls onChange(null). Returns {reset()} for "Reset everything".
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
  // GeoJSON feature -> SVG path string. Projecting every vertex directly (rather than
  // d3.geoPath) avoids d3's spherical winding rules, which can fill the whole globe
  // when a polygon's ring order is reversed in the source file.
  const areaPath = (f, proj) => f.geometry.coordinates.map(poly => poly.map(ring =>
    "M" + ring.map(c => proj(c).map(v => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
  const shortArea = n => isCBD(n) ? "CBD" : n.replace(" (Residential)", "");

  /* ---------- dodge(): collision layout for dot charts (stops overplotting) ----------
     Many venues share a location, a room size or a year count, so plotting them
     at their exact positions hides some dots under others. dodge() nudges dots
     apart just enough to make every venue visible.
       nodes: [{id, x, y}] target positions, in SVG units
       r:     minimum distance between dot centres (dot radius + a small gap)
       sx/sy: how strongly each dot is pulled back to its true x / y. A high sx
              with a low sy gives a beeswarm (exact x, spread vertically).
       clampY: optional, keeps every dot within ±clampY of its target y (lanes)
     d3.forceSimulation runs synchronously for a fixed number of ticks, starting
     from the true positions, so the layout is identical on every load (no
     animation, no randomness). Returns Map(id -> [x, y]). */
  function dodge(nodes, r, {sx = .6, sy = .6, ticks = 160, clampY = null} = {}){
    const ns = nodes.map(n => ({id: n.id, tx: n.x, ty: n.y, x: n.x, y: n.y}));
    const sim = d3.forceSimulation(ns).stop()
      .force("x", d3.forceX(n => n.tx).strength(sx))
      .force("y", d3.forceY(n => n.ty).strength(sy))
      .force("c", d3.forceCollide(r).iterations(3));
    for (let i = 0; i < ticks; i++) {
      sim.tick();
      if (clampY) ns.forEach(n => { n.y = Math.max(n.ty - clampY, Math.min(n.ty + clampY, n.y)); });
    }
    return new Map(ns.map(n => [n.id, [n.x, n.y]]));
  }

  /* ---------- dodgeX(): horizontal-only collision layout, y stays exact ----------
     For scatters where y is a whole number (years on record) that must stay
     accurate: dots on the same y line are slid sideways just enough to stop
     overlapping. Overlapping dots are merged into a cluster that is centred on
     the mean of their true x positions (so a cluster never drifts to one side),
     and clusters keep merging until none overlap.
       nodes: [{id, x, y}]   gap: minimum centre-to-centre distance
     Returns Map(id -> [x, y]). */
  function dodgeX(nodes, gap){
    const out = new Map();
    d3.groups(nodes, n => n.y).forEach(([y, line]) => {
      const clusters = [];   // each: {items (sorted by x), centre}
      [...line].sort((a, b) => a.x - b.x || d3.ascending(a.id, b.id)).forEach(n => {
        clusters.push({items: [n], centre: n.x});
        // merge with the previous cluster while their extents overlap
        while (clusters.length > 1) {
          const b = clusters[clusters.length - 1], a = clusters[clusters.length - 2];
          const aRight = a.centre + (a.items.length - 1) * gap / 2, bLeft = b.centre - (b.items.length - 1) * gap / 2;
          if (bLeft - aRight >= gap) break;
          const items = a.items.concat(b.items);
          clusters.splice(-2, 2, {items, centre: d3.mean(items, m => m.x)});
        }
      });
      clusters.forEach(c => c.items.forEach((n, i) => out.set(n.id, [c.centre + (i - (c.items.length - 1) / 2) * gap, y])));
    });
    return out;
  }

  return { DATA, V: DATA.venues, I: DATA.intervals, STATS: DATA.stats, COL, GROUPS, LABEL, TYPES, YEARS,
           reduceMotion, fmt, yrs, showTip, hideTip, venueRows, legend, venueAreas, isCBD, areaPath, shortArea, dodge, dodgeX,
           views: {} };   // views: each chart file registers {init, enter} here
})();
