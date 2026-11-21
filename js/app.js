/* =============================================================================
   app.js: page navigation, transitions, Encore lock, keyboard and the Soundcheck tour.

   Pages are <section class="page" data-route="..."> in index.html. The route lives
   in the URL hash (#landing, #track-1 ... #track-5, #encore, #credits), so the
   browser's Back/Forward buttons work and every page can be linked directly.
   Each chart file registers SS.views[route] = {init(), enter()}; init runs the
   first time a page is shown (so hidden charts are measured correctly), and enter
   runs every time.
   ============================================================================= */
(function(){
  "use strict";
  const ORDER = ["landing", "track-1", "track-2", "track-3", "track-4", "track-5", "encore", "credits"];
  const pages = new Map([...document.querySelectorAll(".page")].map(p => [p.dataset.route, p]));
  const topbar = document.getElementById("topbar"), progress = document.getElementById("progress");
  const encoreChip = document.getElementById("encoreChip");
  const started = new Set();
  let current = null;

  /* ---------- Encore unlocks after Track 05 (remembered for this browser session) ---------- */
  let encoreOpen = false;
  try { encoreOpen = sessionStorage.getItem("ss-encore") === "1"; } catch (e) { /* storage blocked: stays locked until Track 05 */ }
  function unlockEncore() {
    encoreOpen = true;
    try { sessionStorage.setItem("ss-encore", "1"); } catch (e) {}
    encoreChip.classList.remove("locked");
    encoreChip.title = "Explore the data";
  }
  if (encoreOpen) unlockEncore();

  function routeFromHash() {
    const r = location.hash.replace("#", "");
    return pages.has(r) ? r : "landing";
  }

  function show(route) {
    if (route === "encore" && !encoreOpen) { location.replace("#track-5"); return; }   // locked: go to Track 05 first
    if (route === current) return;
    const prev = current, page = pages.get(route);
    const forward = ORDER.indexOf(route) >= ORDER.indexOf(prev);

    // Landing exit: layers fly up at different speeds (parallax) before the story appears
    if (prev === "landing" && !SS.reduceMotion) {
      const land = pages.get("landing");
      land.classList.add("leaving");
      land.querySelectorAll(".layer").forEach(l => { l.style.transform = `translateY(${-140 * +l.dataset.depth}px)`; l.style.opacity = 0; });
      setTimeout(() => { land.classList.remove("leaving"); land.querySelectorAll(".layer").forEach(l => { l.style.transform = ""; l.style.opacity = ""; }); swap(); }, 420);
    } else swap();

    function swap() {
      pages.forEach(p => p.classList.remove("active", "enter", "enter-back"));
      page.classList.add("active");
      if (prev && !SS.reduceMotion) { void page.offsetWidth; page.classList.add(forward ? "enter" : "enter-back"); }
      current = route;

      const inApp = route !== "landing";
      topbar.hidden = !inApp; progress.hidden = !inApp;
      document.body.classList.toggle("in-app", inApp);
      document.querySelectorAll(".topbar [data-route]").forEach(a => {
        const on = a.dataset.route === route;
        a.classList.toggle("on", on);
        on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
      });
      const t = +(page.dataset.track || (route === "encore" ? 6 : 0));
      progress.querySelector("i").style.width = (t ? Math.min(100, t / 5 * 100) : 0) + "%";
      if (route === "track-5") unlockEncore();
      window.scrollTo(0, 0);

      // Charts: build on first visit, then replay their entrance
      const view = SS.views[route];
      if (view) {
        if (!started.has(route)) { started.add(route); view.init && view.init(); }
        view.enter && view.enter();
      }
      SS.hideTip();
      endTour();
      // Move focus to the new page heading for keyboard and screen-reader users
      const h = page.querySelector(".headline, h1, h2");
      if (h && prev) h.focus({preventScroll: true});
      document.title = (route === "landing" ? "" : (h ? h.textContent + " · " : "")) + "The Shrinking Stage";
    }
  }

  window.addEventListener("hashchange", () => show(routeFromHash()));

  /* ---------- Segmented toggles: mirror the visual "on" state for screen readers ---------- */
  const syncSegs = () => document.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", b.classList.contains("on")));
  document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest(".seg, .median, #fReset, .trow")) setTimeout(syncSegs, 0); });
  syncSegs();

  /* ---------- Keyboard: ← → move between tracks (not while typing or using a control) ---------- */
  document.addEventListener("keydown", ev => {
    const t = ev.target;
    if ((t.closest && t.closest("input, select, textarea")) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key === "Escape") { endTour(); return; }
    const i = ORDER.indexOf(current);
    if (ev.key === "ArrowRight" && i < 6) location.hash = ORDER[i + 1];
    if (ev.key === "ArrowLeft" && i > 0 && i <= 6) location.hash = ORDER[i - 1];
  });

  /* ---------- Landing: mouse parallax (three layers move by their data-depth) ---------- */
  const land = pages.get("landing");
  if (!SS.reduceMotion) land.addEventListener("mousemove", ev => {
    if (land.classList.contains("leaving")) return;
    const dx = ev.clientX / innerWidth - .5, dy = ev.clientY / innerHeight - .5;
    land.querySelectorAll(".layer").forEach(l => { const k = +l.dataset.depth * 14; l.style.transform = `translate(${-dx * k}px, ${-dy * k}px)`; });
  });

  /* =============================================================================
     Soundcheck tour: a spotlight steps through the controls of the current page.
     Steps are skipped if their element isn't on this page.
     ============================================================================= */
  const STEPS = [
    {sel: ".setlist", h: "These are the tracks", b: "Five short tracks tell the story in order. Click any track to jump, or use Next and the ← → keys."},
    {sel: ".vis .chart", h: "One chart per track", b: "Hover any mark for exact values and venue details."},
    {sel: ".legend", h: "Light up a group", b: "Click a colour to highlight that group. Click it again to reset."},
    {sel: "details.read", h: "Stuck? Read the chart guide", b: "Open “How to read this” for a plain-English guide to the chart."},
    {sel: "#fFind", h: "Find your venue", b: "Type a venue's name to pin it on every chart and zoom the map to it."},
    {sel: "#eMap", h: "Zoom and click the map", b: "Scroll or use + / − to zoom. Click an area to filter by location."},
    {sel: ".cell.context", h: "Fixed context", b: "Victoria-wide figures. Your filters never change this panel."},
    {sel: "#encoreChip", h: "Then the Encore", b: "After Track 05 the Encore unlocks: filter the venues and every view updates together."}
  ];
  let tour = null;
  function endTour() { if (!tour) return; clearInterval(tour.timer); tour.layer.remove(); tour = null; }
  function startTour() {
    endTour();
    const page = pages.get(current);
    const inScope = sel => (sel === ".setlist" || sel === "#encoreChip") ? document.querySelector(sel) : page.querySelector(sel);
    const steps = STEPS.filter(s => { const el = inScope(s.sel); return el && el.getClientRects().length; });
    if (!steps.length) return;
    const layer = document.createElement("div");
    layer.className = "tour-layer";
    layer.innerHTML = `<div class="spot"></div><div class="tour-card" role="dialog" aria-label="Soundcheck tour">
      <p class="kicker"></p><h4></h4><p class="tb"></p>
      <div class="tour-row"><span class="tour-dots">${steps.map(() => "<i></i>").join("")}</span>
      <button class="btn" type="button" data-a="close">Close</button><button class="btn primary" type="button" data-a="next">Next ▸</button></div></div>`;
    document.body.appendChild(layer);
    tour = {layer, steps, i: 0, timer: null};
    layer.querySelector('[data-a="close"]').onclick = endTour;
    layer.querySelector('[data-a="next"]').onclick = () => { step(tour.i + 1); auto(); };
    step(0); auto();
    layer.querySelector('[data-a="next"]').focus();
  }
  function auto() { if (!tour) return; clearInterval(tour.timer); if (!SS.reduceMotion) tour.timer = setInterval(() => step(tour.i + 1), 5000); }
  function step(k) {
    if (!tour) return;
    if (k >= tour.steps.length) return endTour();
    tour.i = k;
    const s = tour.steps[k], page = pages.get(current);
    const el = (s.sel === ".setlist" || s.sel === "#encoreChip") ? document.querySelector(s.sel) : page.querySelector(s.sel);
    el.scrollIntoView({block: "nearest"});
    const r = el.getBoundingClientRect(), pad = 6, spot = tour.layer.querySelector(".spot"), card = tour.layer.querySelector(".tour-card");
    Object.assign(spot.style, {left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px"});
    const below = r.bottom + pad + 14, fits = below + 200 < innerHeight;
    Object.assign(card.style, {left: Math.min(Math.max(16, r.left), innerWidth - 336) + "px", top: (fits ? below : Math.max(16, r.top - 214)) + "px"});
    card.querySelector(".kicker").textContent = `Soundcheck ${k + 1} of ${tour.steps.length}`;
    card.querySelector("h4").textContent = s.h;
    card.querySelector(".tb").textContent = s.b;
    card.querySelectorAll(".tour-dots i").forEach((d, j) => d.classList.toggle("on", j === k));
    card.querySelector('[data-a="next"]').textContent = k === tour.steps.length - 1 ? "Done ✓" : "Next ▸";
  }
  document.getElementById("tourBtn").addEventListener("click", startTour);
  // On the landing page, "Soundcheck" opens Track 1 and runs the tour there
  document.querySelectorAll("[data-tour-start]").forEach(b => b.addEventListener("click", () => {
    location.hash = "track-1";
    setTimeout(startTour, SS.reduceMotion ? 0 : 700);
  }));
  window.addEventListener("resize", () => tour && step(tour.i));

  show(routeFromHash());
})();
