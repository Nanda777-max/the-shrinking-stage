/* =============================================================================
   encore.js: "Encore", the reader-driven exploration (Sheet 5 zone 2).
   One `state` object drives every linked view through update():
     type  (dropdown, or click a row in the Type view)
     loc   (toggle, map area click, or a "typical venue" card)
     group (legend highlight)     pin (dot click or "Find a venue")
   The economic panel is fixed context: statewide data, never filtered.
   Map: style B (areas shaded by venue count, glowing lights), opens zoomed in on
   the venues, zooms with d3.zoom, and picks the nearest venue with d3.Delaunay so
   overlapping CBD dots can still be selected.
   ============================================================================= */
(function(){
  "use strict";
  const {V, I, COL, TYPES, DATA, areaPath, isCBD, shortArea} = SS;

  function init(){
    const state = {type: "All", loc: "all", group: null, pin: null, view: "size"};
    const pass = d => (state.type === "All" || d.type === state.type) && (state.loc === "all" || (state.loc === "cbd") === d.cbd);
    const typical = a => a.length ? d3.median(a, d => d.n_years) : null;
    const yrs = SS.yrs;
    const ease = sel => sel.transition().duration(SS.reduceMotion ? 0 : 650);

    d3.select("#fType").selectAll("option").data(["All", ...TYPES]).join("option").attr("value", d => d).text(d => d === "All" ? "All types" : d);
    d3.select("#venueNames").selectAll("option").data(V.map(d => d.name).sort()).join("option").attr("value", d => d);

    /* ---------- Map ---------- */
    const mapSvg = d3.select("#eMap"), mw = 560, mh = 215;
    mapSvg.attr("viewBox", `0 0 ${mw} ${mh}`);
    // Opens zoomed in on the venues themselves; the outer areas are cropped
    const proj = d3.geoMercator().fitExtent([[24, 18], [mw - 24, mh - 18]], {type: "MultiPoint", coordinates: V.map(d => [d.lon, d.lat])});
    const P = new Map(V.map(d => [d.id, proj([d.lon, d.lat])]));
    const defs = mapSvg.append("defs");
    defs.append("filter").attr("id", "eGlow").attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%")
      .append("feGaussianBlur").attr("stdDeviation", 5);
    const viewG = mapSvg.append("g");
    const shade = d3.scaleSqrt([0, 70], [0.03, 0.3]);
    const areaRings = DATA.areas.features.map(f => ({f, rings: f.geometry.coordinates.flatMap(poly => poly.map(r => r.map(c => proj(c))))}));
    const mAreas = viewG.append("g").selectAll("path").data(DATA.areas.features).join("path")
      .attr("d", f => areaPath(f, proj)).attr("fill-rule", "evenodd").attr("vector-effect", "non-scaling-stroke");
    const mHalo = viewG.append("g").selectAll("circle").data(V).join("circle")
      .attr("cx", d => P.get(d.id)[0]).attr("cy", d => P.get(d.id)[1]).attr("fill", d => COL[d.group]).attr("filter", "url(#eGlow)").style("pointer-events", "none");
    const mDots = viewG.append("g").selectAll("circle").data(V).join("circle")
      .attr("cx", d => P.get(d.id)[0]).attr("cy", d => P.get(d.id)[1]).attr("fill", d => d3.color(COL[d.group]).brighter(.4));
    const mLabels = viewG.append("g").selectAll("text").data(DATA.areas.features.filter(f => f.properties.venues)).join("text")
      .attr("x", f => proj(f.properties.label)[0]).attr("y", f => proj(f.properties.label)[1]).attr("text-anchor", "middle")
      .attr("font-weight", 600).attr("paint-order", "stroke").attr("stroke", "#0d0c11")
      .style("pointer-events", "none").style("fill", "rgba(242,238,230,.8)").text(f => `${shortArea(f.properties.name)} · ${f.properties.venues}`);

    let k = 1;   // zoom scale; marks shrink as k grows so crowded venues pull apart
    const zoom = d3.zoom().scaleExtent([1, 10]).translateExtent([[-mw * .5, -mh * .5], [mw * 1.5, mh * 1.5]])
      .on("zoom", ev => { k = ev.transform.k; viewG.attr("transform", ev.transform); sizeMarks(); });
    mapSvg.call(zoom).on("dblclick.zoom", null);
    // Zoom-to-bounding-box calculation follows Mike Bostock's "Zoom to bounding box" example
    // (https://observablehq.com/@d3/zoom-to-bounding-box), adapted to fit a box of venue points.
    function zoomToBox([[x0, y0], [x1, y1]], pad = 30){
      const s = Math.min(10, .9 / Math.max((x1 - x0) / (mw - pad), (y1 - y0) / (mh - pad)));
      ease(mapSvg).call(zoom.transform, d3.zoomIdentity.translate(mw / 2, mh / 2).scale(s).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    }
    const cbdBox = () => { const pts = V.filter(d => d.cbd).map(d => P.get(d.id));
      return [[d3.min(pts, p => p[0]), d3.min(pts, p => p[1])], [d3.max(pts, p => p[0]), d3.max(pts, p => p[1])]]; };
    d3.selectAll(".zoom-ctrls button").on("click", function(){
      const z = this.dataset.z;
      if (z === "in") ease(mapSvg).call(zoom.scaleBy, 1.8);
      else if (z === "out") ease(mapSvg).call(zoom.scaleBy, 1 / 1.8);
      else if (z === "cbd") zoomToBox(cbdBox());
      else ease(mapSvg).call(zoom.transform, d3.zoomIdentity);
    });
    function sizeMarks(){
      const s = Math.pow(k, .75);   // on screen, dots grow only by k^0.25 while distances grow by k
      mDots.attr("r", d => (d.id === state.pin ? 8 : 4.5) / s).attr("stroke-width", d => (d.id === state.pin ? 2.5 : 1) / s);
      mHalo.attr("r", 8 / s);
      mLabels.attr("font-size", 11.5 / k).attr("dy", -7 / k).attr("stroke-width", 3 / k);
    }

    // Nearest-venue picking within 18 screen px (works even where dots overlap), using
    // Delaunay.find as documented at https://d3js.org/d3-delaunay/delaunay
    const delaunay = d3.Delaunay.from(V, d => P.get(d.id)[0], d => P.get(d.id)[1]);
    function nearest(ev){
      const t = d3.zoomTransform(mapSvg.node()), [mx, my] = t.invert(d3.pointer(ev, mapSvg.node()));
      const d = V[delaunay.find(mx, my)], [px, py] = P.get(d.id);
      return (Math.hypot(px - mx, py - my) * t.k <= 18 && pass(d)) ? d : null;
    }
    const areaAt = ev => { const pt = d3.zoomTransform(mapSvg.node()).invert(d3.pointer(ev, mapSvg.node()));
      const hit = areaRings.find(a => a.rings.some(r => d3.polygonContains(r, pt))); return hit ? hit.f : null; };
    mapSvg.on("mousemove", ev => {
      const d = nearest(ev);
      mDots.attr("stroke", v => v === d || v.id === state.pin ? "#f2eee6" : "rgba(0,0,0,.5)");
      if (d) { SS.showTip(ev, d.name, SS.venueRows(d)); mapSvg.style("cursor", "pointer"); return; }
      const f = areaAt(ev);
      if (f) {
        SS.showTip(ev, f.properties.name, [["Matched venues", f.properties.venues],
          ...(f.properties.venues ? [["Click", "filter to " + (isCBD(f.properties.name) ? "CBD" : "Elsewhere")]] : [])]);
        mapSvg.style("cursor", f.properties.venues ? "pointer" : "grab");
      } else { SS.hideTip(); mapSvg.style("cursor", "grab"); }
    }).on("mouseleave", () => { SS.hideTip(); update(); })
      .on("click", ev => {
        const d = nearest(ev);
        if (d) { state.pin = state.pin === d.id ? null : d.id; return update(); }
        const f = areaAt(ev);
        if (f && f.properties.venues) { const kk = isCBD(f.properties.name) ? "cbd" : "else"; state.loc = state.loc === kk ? "all" : kk; update(); }
      });

    /* ---------- Years-on-record strip ---------- */
    const sSvg = d3.select("#eStrip"), sw = 440, sh = 120;
    sSvg.attr("viewBox", `0 0 ${sw} ${sh}`);
    const sx = d3.scaleLinear([0, 25], [78, sw - 14]);
    sSvg.append("g").attr("class", "axis").attr("transform", `translate(0,${sh - 26})`).call(d3.axisBottom(sx).tickValues([0, 5, 10, 15, 20, 25]).tickSize(0).tickPadding(6)).select(".domain").remove();
    sSvg.append("text").attr("x", (78 + sw) / 2).attr("y", sh - 2).attr("text-anchor", "middle").attr("font-size", 11).text("Years recorded in the census");
    [["CBD", 30], ["Elsewhere", 76]].forEach(([t, y]) => sSvg.append("text").attr("x", 70).attr("y", y + 4).attr("text-anchor", "end").attr("font-size", 12).style("fill", "var(--ink)").text(t));
    const jitter = d3.randomLcg(7), jv = new Map(V.map(d => [d.id, jitter()]));
    const sDots = sSvg.append("g").selectAll("circle").data(V).join("circle")
      .attr("cx", d => sx(d.n_years)).attr("cy", d => (d.cbd ? 30 : 76) + (jv.get(d.id) - .5) * 20).attr("fill", d => COL[d.group]).style("cursor", "pointer");
    const sTyp = sSvg.append("g").selectAll("g").data([true, false]).join("g");
    sTyp.append("line").attr("stroke", "var(--ink)").attr("stroke-width", 2).attr("y1", d => d ? 14 : 60).attr("y2", d => d ? 46 : 92);
    sTyp.append("text").attr("font-size", 11).style("fill", "var(--ink)").attr("y", d => d ? 10 : 56).attr("text-anchor", "middle");

    /* ---------- Venue panel: Size scatter or Type rows ---------- */
    const vSvg = d3.select("#eVenue"), vw = 560, vh = 200, vL = 104, vR = 14, vT = 10, vB = 34;
    vSvg.attr("viewBox", `0 0 ${vw} ${vh}`);
    let vDots = d3.select(null), typeScales = null;
    function drawVenue(){
      vSvg.selectAll("*").remove();
      typeScales = null;
      if (state.view === "size") {
        const x = d3.scaleLog([40, 1200], [vL - 50, vw - vR]), y = d3.scaleLinear([0, 25], [vh - vB, vT]);
        vSvg.append("g").attr("class", "axis").attr("transform", `translate(0,${vh - vB})`).call(d3.axisBottom(x).tickValues([50, 100, 200, 500, 1000]).tickFormat(SS.fmt).tickSize(0).tickPadding(6)).select(".domain").remove();
        vSvg.append("g").attr("class", "axis").attr("transform", `translate(${vL - 50},0)`).call(d3.axisLeft(y).tickValues([0, 5, 10, 15, 20, 25]).tickSize(-(vw - vL + 50 - vR))).call(g => g.selectAll(".tick line").attr("stroke", "var(--rule)")).select(".domain").remove();
        vSvg.append("text").attr("x", (vL - 50 + vw) / 2).attr("y", vh - 4).attr("text-anchor", "middle").attr("font-size", 11.5).text("Room size: people the venue is licensed to hold (log scale)");
        vSvg.append("text").attr("transform", `translate(16,${(vh - vB) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 11.5).text("Years recorded");
        const lx = V.map(d => Math.log10(d.capacity)), ly = V.map(d => d.n_years), mx = d3.mean(lx), my = d3.mean(ly);
        const b = d3.sum(lx.map((v, i) => (v - mx) * (ly[i] - my))) / d3.sum(lx.map(v => (v - mx) ** 2)), a = my - b * mx;
        vSvg.append("line").attr("x1", x(50)).attr("x2", x(1000)).attr("y1", y(a + b * Math.log10(50))).attr("y2", y(a + b * 3)).attr("stroke", "var(--ink)").attr("stroke-dasharray", "6 4").attr("opacity", .7);
        vDots = vSvg.append("g").selectAll("circle").data(V).join("circle").attr("cx", d => x(d.capacity)).attr("cy", d => y(d.n_years)).attr("fill", d => COL[d.group]);
      } else {
        const x = d3.scaleLinear([0, 25], [vL, vw - vR]), y = d3.scaleBand(TYPES, [vT, vh - vB]).padding(.2);
        vSvg.append("g").attr("class", "axis").attr("transform", `translate(0,${vh - vB})`).call(d3.axisBottom(x).tickValues([0, 5, 10, 15, 20, 25]).tickSize(-(vh - vB - vT))).call(g => g.selectAll(".tick line").attr("stroke", "var(--rule)")).select(".domain").remove();
        vSvg.append("text").attr("x", (vL + vw) / 2).attr("y", vh - 4).attr("text-anchor", "middle").attr("font-size", 11.5).text("Years recorded in the census");
        TYPES.forEach(t => vSvg.append("text").attr("class", "trow").attr("data-t", t).attr("x", vL - 10).attr("y", y(t) + y.bandwidth() / 2 + 4)
          .attr("text-anchor", "end").attr("font-size", 12).style("fill", "var(--ink)").style("cursor", "pointer").text(t)
          .on("click", () => { state.type = state.type === t ? "All" : t; update(); }));
        vSvg.append("g").attr("class", "ttick");
        vDots = vSvg.append("g").selectAll("circle").data(V).join("circle").attr("cx", d => x(d.n_years))
          .attr("cy", d => y(d.type) + y.bandwidth() / 2 + (jv.get(d.id) - .5) * y.bandwidth() * .6).attr("fill", d => COL[d.group]);
        typeScales = {x, y};
      }
      vDots.style("cursor", "pointer").on("mousemove", (ev, d) => SS.showTip(ev, d.name, SS.venueRows(d))).on("mouseleave", SS.hideTip)
        .on("click", (ev, d) => { state.pin = state.pin === d.id ? null : d.id; update(); });
      d3.select("#eVenueSub").text(state.view === "size" ? "Room size (log scale) against years on record · dashed line = overall trend"
                                                         : "One row per venue type · white tick = the typical venue · click a type to filter");
      update();
    }
    d3.selectAll("#eVenueSeg button").on("click", function(){
      state.view = this.dataset.k;
      d3.selectAll("#eVenueSeg button").classed("on", function(){ return this.dataset.k === state.view; });
      drawVenue();
    });
    sDots.on("mousemove", (ev, d) => SS.showTip(ev, d.name, SS.venueRows(d))).on("mouseleave", SS.hideTip)
      .on("click", (ev, d) => { state.pin = state.pin === d.id ? null : d.id; update(); });

    /* ---------- Fixed context: Victoria-wide hospitality spending (never filtered) ---------- */
    (function econ(){
      const svg = d3.select("#eEcon"), w = 440, h = 180, L = 56, R = 14;
      svg.attr("viewBox", `0 0 ${w} ${h}`);
      const parse = d3.utcParse("%Y-%m-%d");
      const pts = [{t: parse(I[0].start), v: I[0].spend_start}, ...I.map(d => ({t: parse(d.end), v: d.spend_end}))];
      const x = d3.scaleUtc(d3.extent(pts, d => d.t), [L, w - R]), y = d3.scaleLinear([1100, 2150], [h - 28, 12]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - 28})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.utcFormat("%Y")).tickSize(0).tickPadding(6)).select(".domain").remove();
      svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d => "$" + SS.fmt(d)).tickSize(-(w - L - R))).call(g => g.selectAll(".tick line").attr("stroke", "var(--rule)")).select(".domain").remove();
      svg.append("path").datum(pts).attr("fill", "none").attr("stroke", "var(--spend)").attr("stroke-width", 2.5).attr("d", d3.line(d => x(d.t), d => y(d.v)));
      svg.selectAll("circle").data(pts).join("circle").attr("cx", d => x(d.t)).attr("cy", d => y(d.v)).attr("r", 4).attr("fill", "var(--spend)")
        .on("mousemove", (ev, d) => SS.showTip(ev, d3.utcFormat("%B %Y")(d.t), [["Hospitality spending", "$" + SS.fmt(d.v) + "m"]])).on("mouseleave", SS.hideTip);
    })();

    /* ---------- One update for every linked view ---------- */
    function update(){
      const f = V.filter(pass), fc = f.filter(d => d.cbd), fe = f.filter(d => !d.cbd);
      const lit = d => pass(d) && (!state.group || d.group === state.group);
      const op = d => pass(d) ? (lit(d) ? 1 : .2) : .06;
      const pinned = d => d.id === state.pin;

      mDots.attr("opacity", op).attr("stroke", d => pinned(d) ? "#f2eee6" : "rgba(0,0,0,.5)");
      mHalo.attr("opacity", d => pass(d) && lit(d) ? .45 : 0);
      sizeMarks();
      mAreas.attr("fill", a => {
          const c = isCBD(a.properties.name), chosen = (state.loc === "cbd" && c) || (state.loc === "else" && !c && a.properties.venues);
          return chosen ? "rgba(242,238,230,.24)" : `rgba(242,226,196,${shade(a.properties.venues)})`; })
        .attr("stroke", a => isCBD(a.properties.name) ? "rgba(242,238,230,.65)" : "rgba(255,255,255,.16)")
        .attr("stroke-width", a => isCBD(a.properties.name) ? 1.6 : 1);
      sDots.attr("opacity", op).attr("r", d => pinned(d) ? 7 : 3.8).attr("stroke-width", d => pinned(d) ? 2.5 : 1).attr("stroke", d => pinned(d) ? "#f2eee6" : "var(--stage)");
      vDots.attr("opacity", op).attr("r", d => pinned(d) ? 8 : 4.4).attr("stroke-width", d => pinned(d) ? 2.5 : 1).attr("stroke", d => pinned(d) ? "#f2eee6" : "var(--stage)");

      // "Typical venue" cards in plain words
      const card = (vEl, nEl, arr, off) => {
        const m = typical(arr);
        d3.select(vEl).text(off || m === null ? "—" : yrs(m));
        d3.select(nEl).text(off ? "Filtered out: switch Location to see these"
          : arr.length ? `${arr.length} venue${arr.length === 1 ? "" : "s"}${arr.length < 5 ? " · too few to compare" : ""}` : "No venues match");
      };
      card("#mC", "#nC", fc, state.loc === "else");
      card("#mE", "#nE", fe, state.loc === "cbd");
      sTyp.each(function(isC){
        const arr = isC ? fc : fe, m = typical(arr), g = d3.select(this);
        g.attr("opacity", m === null ? 0 : 1);
        if (m !== null) { g.select("line").attr("x1", sx(m)).attr("x2", sx(m)); g.select("text").attr("x", sx(m)).text(`typical: ${yrs(m)}`); }
      });
      d3.selectAll(".median").classed("on", function(){ return state.loc === this.dataset.k; });

      if (state.view === "type" && typeScales) {
        const sc = typeScales;
        const rows = TYPES.map(t => ({t, m: typical(f.filter(d => d.type === t))})).filter(r => r.m !== null);
        vSvg.select(".ttick").selectAll("line").data(rows, r => r.t).join("line").attr("stroke", "var(--ink)").attr("stroke-width", 2.5)
          .attr("x1", r => sc.x(r.m)).attr("x2", r => sc.x(r.m)).attr("y1", r => sc.y(r.t) + 2).attr("y2", r => sc.y(r.t) + sc.y.bandwidth() - 2);
        vSvg.selectAll(".trow").attr("opacity", function(){ const t = this.dataset.t; return state.type === "All" || state.type === t ? 1 : .35; });
      }

      d3.select("#fCount").text(`${f.length} of ${V.length} venues shown`);
      d3.selectAll("#fLoc button").classed("on", function(){ return this.dataset.k === state.loc; });
      d3.select("#fType").property("value", state.type);
    }

    /* ---------- Controls ---------- */
    d3.select("#fType").on("change", function(){ state.type = this.value; update(); });
    d3.selectAll("#fLoc button").on("click", function(){ state.loc = this.dataset.k; update(); });
    d3.selectAll(".median").on("click", function(){ state.loc = state.loc === this.dataset.k ? "all" : this.dataset.k; update(); });
    d3.select("#fFind").on("change", function(){
      const d = V.find(v => v.name.toLowerCase() === this.value.trim().toLowerCase());
      if (!d) return;
      state.pin = d.id;
      if (!pass(d)) { state.type = "All"; state.loc = "all"; }
      const [px, py] = P.get(d.id);
      ease(mapSvg).call(zoom.transform, d3.zoomIdentity.translate(mw / 2, mh / 2).scale(4).translate(-px, -py));
      update();
    });
    const leg = SS.legend("legend4", g => { state.group = g; update(); });
    d3.select("#fReset").on("click", () => {
      Object.assign(state, {type: "All", loc: "all", group: null, pin: null});
      d3.select("#fFind").property("value", "");
      leg.reset();
      ease(mapSvg).call(zoom.transform, d3.zoomIdentity);
      update();
    });
    drawVenue();
  }

  SS.views["encore"] = { init };
})();
