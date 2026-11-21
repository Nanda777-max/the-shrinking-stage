/* =============================================================================
   track1.js: "Where they play", a pseudo-3D map built with D3 only (no 3D library).
   The CLUE areas are projected to a flat ground plane (Mercator), then rotated by
   `turn` and tilted by `tilt` by hand; each venue is a tower whose height is its
   years on record. Towers are drawn far-to-near (painter's algorithm).
   Ground areas are shaded by how many venues they hold (style B).
   ============================================================================= */
(function(){
  "use strict";
  const {V, COL, DATA, venueAreas, isCBD, shortArea} = SS;

  function init(){
    const svg = d3.select("#map3d"), W = 780, H = 520, S = 640;   // S: size of the fitted ground area
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    // Fit to the six areas that hold matched venues; other CLUE areas extend beyond as context
    const proj = d3.geoMercator().fitExtent([[-S/2, -S/2], [S/2, S/2]], venueAreas);
    // Each venue's position on the flat ground plane (gx, gy), before turning and tilting
    const pts = V.map(d => { const [gx, gy] = proj([d.lon, d.lat]); return {...d, gx, gy}; });
    // Area outlines projected once to ground coordinates; only the rotation is redone on each draw
    const rings = DATA.areas.features.map(f => ({
      name: f.properties.name, venues: f.properties.venues, cbd: isCBD(f.properties.name), label: proj(f.properties.label),
      polys: f.geometry.coordinates.map(poly => poly.map(ring => ring.map(c => proj(c))))
    }));
    const shade = d3.scaleSqrt([0, 70], [0.03, 0.28]);
    const cx = W/2, cy = H/2 + 50, perYear = 9.5;   // screen centre of the map; tower height per census year (px)
    // View state: turn = rotation around the vertical axis (radians), tilt = camera
    // angle (0 = top-down flat map), rise = tower growth 0..1 for the entrance animation,
    // active = highlighted legend group, mode = "3d" | "flat", spot = CBD spotlight on/off
    let turn = -0.35, tilt = 1.0, rise = 0, active = null, mode = "3d", spot = false;

    // Ground point (gx, gy) at height h -> screen [x, y, depth].
    // 1. rotate the ground point by `turn` (standard 2D rotation)
    // 2. tilt: squash the ground's depth axis by cos(tilt) and lift by h * sin(tilt)
    // depth (the rotated y) is returned so towers can be drawn far-to-near.
    function screen(gx, gy, h){
      const c = Math.cos(turn), s = Math.sin(turn);
      const rx = gx*c - gy*s, ry = gx*s + gy*c;
      return [cx + rx, cy + ry*Math.cos(tilt) - h*Math.sin(tilt), ry];
    }
    const ringPath = ring => "M" + ring.map(([x, y]) => screen(x, y, 0).slice(0, 2).map(v => v.toFixed(1)).join(",")).join("L") + "Z";

    svg.append("defs").append("marker").attr("id", "nArrowHead").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5)
      .attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto").append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", "#f2eee6");
    const ground = svg.append("g"), labels = svg.append("g"), towers = svg.append("g"), note = svg.append("g");

    // Full redraw, called on every drag frame, tween step and toggle. Cheap enough
    // at 92 towers and ~10 areas that no incremental update is needed.
    function draw(){
      ground.selectAll("*").remove(); labels.selectAll("*").remove();
      rings.forEach(r => ground.append("path")
        .attr("d", r.polys.map(poly => poly.map(ringPath).join("")).join("")).attr("fill-rule", "evenodd")
        .attr("fill", r.cbd && spot ? "rgba(242,238,230,.22)" : `rgba(242,226,196,${shade(r.venues)})`)
        .attr("opacity", spot && !r.cbd ? .45 : 1)
        .attr("stroke", r.cbd ? (spot ? "#f2eee6" : "rgba(242,238,230,.5)") : "rgba(255,255,255,.14)")
        .attr("stroke-width", r.cbd && spot ? 2.5 : 1)
        .on("mousemove", ev => SS.showTip(ev, r.name, [["Matched venues", r.venues]])).on("mouseleave", SS.hideTip));
      rings.filter(r => r.venues).forEach(r => {
        const [x, y] = screen(r.label[0], r.label[1], 0);
        const t = labels.append("text").attr("x", x).attr("y", y).attr("text-anchor", "middle").attr("font-size", 11)
          .attr("opacity", spot && !r.cbd ? .35 : .9).style("fill", "#f2eee6").style("pointer-events", "none")
          .attr("paint-order", "stroke").attr("stroke", "#0d0c11").attr("stroke-width", 3);
        t.append("tspan").attr("font-weight", 600).text(shortArea(r.name));
        t.append("tspan").attr("dx", 5).style("fill", "#a8a298").text(r.venues);
      });
      // North arrow drawn on the ground, so it turns with the map
      const nBase = screen(-S/2 + 30, -S/2 + 70, 0), nTip = screen(-S/2 + 30, -S/2 + 30, 0);
      labels.append("line").attr("x1", nBase[0]).attr("y1", nBase[1]).attr("x2", nTip[0]).attr("y2", nTip[1])
        .attr("stroke", "#f2eee6").attr("stroke-width", 1.5).attr("marker-end", "url(#nArrowHead)");
      labels.append("text").attr("x", nTip[0] + (nTip[0] - nBase[0]) * .45).attr("y", nTip[1] + (nTip[1] - nBase[1]) * .45 + 4)
        .attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600).style("fill", "#f2eee6").text("N");

      // Tower height encodes years on record (0 in flat mode). Sorting by depth and
      // calling .order() re-stacks the SVG groups so nearer towers cover farther ones.
      const h = d => mode === "flat" ? 0 : d.n_years * perYear * rise;
      const data = pts.map(d => { const b = screen(d.gx, d.gy, 0), t = screen(d.gx, d.gy, h(d)); return {...d, b, t, depth: b[2]}; })
                      .sort((a, b) => a.depth - b.depth);
      const g = towers.selectAll("g.tw").data(data, d => d.id).join(enter => {
        const e = enter.append("g").attr("class", "tw").style("cursor", "pointer");
        e.append("ellipse").attr("class", "shadow").attr("rx", 5).attr("ry", 2.4).attr("fill", "rgba(0,0,0,.6)");
        e.append("line").attr("class", "stem");
        e.append("circle").attr("class", "cap");
        e.on("mousemove", (ev, d) => SS.showTip(ev, d.name, SS.venueRows(d))).on("mouseleave", SS.hideTip);
        return e;
      }).order();
      g.attr("opacity", d => (spot && !d.cbd) ? .12 : (!active || d.group === active ? 1 : .12));
      g.select(".shadow").attr("cx", d => d.b[0]).attr("cy", d => d.b[1]);
      g.select(".stem").attr("x1", d => d.b[0]).attr("y1", d => d.b[1]).attr("x2", d => d.t[0]).attr("y2", d => d.t[1])
        .attr("stroke", d => COL[d.group]).attr("stroke-width", mode === "flat" ? 0 : 5.5);
      g.select(".cap").attr("cx", d => d.t[0]).attr("cy", d => d.t[1]).attr("r", mode === "flat" ? 5 : 3.4)
        .attr("fill", d => mode === "flat" ? COL[d.group] : d3.color(COL[d.group]).brighter(.8));

      // Spotlight annotation: the headline number for the CBD
      note.selectAll("*").remove();
      if (spot){
        note.append("text").attr("x", W - 16).attr("y", 26).attr("text-anchor", "end").attr("font-size", 30).attr("font-weight", 800)
          .style("font-family", "var(--display)").style("fill", "#f2eee6").text(`${SS.STATS.venues_cbd} of ${SS.STATS.venues_matched}`);
        note.append("text").attr("x", W - 16).attr("y", 46).attr("text-anchor", "end").attr("font-size", 12.5).text("traced venues stand in the CBD");
      }
    }

    // Controls: drag to turn/tilt, Turn button, 3D/Flat, CBD spotlight, legend
    // Horizontal drag turns the map; vertical drag tilts it (limited to a readable range, 3D only)
    svg.call(d3.drag().on("drag", ev => { turn += ev.dx * 0.008; if (mode === "3d") tilt = Math.max(.55, Math.min(1.25, tilt - ev.dy * 0.004)); draw(); }));
    // "Turn" button: animate a quarter turn (tween redraws the map each frame)
    d3.select("#spin").on("click", () => { const from = turn;
      d3.transition().duration(SS.reduceMotion ? 0 : 1400).ease(d3.easeCubicInOut).tween("turn", () => t => { turn = from + t * Math.PI / 2; draw(); }); });
    // 3D / Flat toggle: animate the tilt down to 0 (top-down map) or back up to 1.0
    d3.selectAll("#viewMode button").on("click", function(){
      const target = this.dataset.k, from = tilt, to = target === "flat" ? 0 : 1.0;
      mode = target; d3.selectAll("#viewMode button").classed("on", function(){ return this.dataset.k === target; });
      d3.transition().duration(SS.reduceMotion ? 0 : 700).tween("tilt", () => t => { tilt = from + (to - from) * t; draw(); });
    });
    d3.select("#spotCBD").on("click", function(){
      spot = !spot;
      d3.select(this).classed("on", spot).attr("aria-pressed", spot).text(spot ? "✕ Show all areas" : "◎ Spotlight the CBD");
      draw();
    });
    SS.legend("legend1", gr => { active = gr; draw(); });

    // Towers rise each time the track is entered (instant when reduced motion is set)
    view.enter = () => {
      if (SS.reduceMotion) { rise = 1; draw(); return; }
      rise = 0; draw();
      d3.transition().duration(1600).ease(d3.easeCubicOut).tween("rise", () => t => { rise = t; draw(); });
    };
  }

  const view = { init, enter(){} };
  SS.views["track-1"] = view;
})();
