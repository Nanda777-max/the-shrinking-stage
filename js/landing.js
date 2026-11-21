/* =============================================================================
   landing.js: the gig-poster hero. The 92 venues light up on the CLUE map, year
   by year from 2002 to 2024 (a venue is lit in the years the census records it).
   Each area's shading follows how many of its venues are recorded that year
   ("style B": shaded areas + glowing lights).
   ============================================================================= */
(function(){
  "use strict";
  const {V, YEARS, COL, DATA, venueAreas, areaPath, isCBD, shortArea} = SS;
  let setYear = null, timer = null, delay = null;

  function init(){
    const svg = d3.select("#lights"), box = svg.node().getBoundingClientRect();
    const W = Math.max(400, box.width), H = Math.max(300, box.height);
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const proj = d3.geoMercator().fitExtent([[30, 30], [W - 30, H - 30]], venueAreas);

    // Glow filter for the venue "lights" and a soft spotlight gradient over the CBD
    const defs = svg.append("defs");
    defs.append("filter").attr("id", "glow").attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%")
      .append("feGaussianBlur").attr("stdDeviation", 6);
    const rg = defs.append("radialGradient").attr("id", "landSpot");
    rg.append("stop").attr("offset", "0%").attr("stop-color", "rgba(255,236,200,.14)");
    rg.append("stop").attr("offset", "100%").attr("stop-color", "rgba(255,236,200,0)");

    // Areas: shading = venues recorded in that area in the current year (sequential, warm neutral)
    const shade = d3.scaleSqrt([0, 60], [0.02, 0.34]);
    const areas = svg.append("g").selectAll("path").data(DATA.areas.features).join("path")
      .attr("d", f => areaPath(f, proj)).attr("fill-rule", "evenodd")
      .attr("stroke", f => isCBD(f.properties.name) ? "rgba(242,238,230,.5)" : "rgba(255,255,255,.10)")
      .attr("stroke-width", f => isCBD(f.properties.name) ? 1.4 : .8);
    const c = proj(DATA.areas.features.find(f => isCBD(f.properties.name)).properties.label);
    svg.append("circle").attr("cx", c[0]).attr("cy", c[1]).attr("r", Math.min(W, H) * .32).attr("fill", "url(#landSpot)").style("pointer-events", "none");

    const pos = d => proj([d.lon, d.lat]);
    const halo = svg.append("g").selectAll("circle").data(V).join("circle")
      .attr("cx", d => pos(d)[0]).attr("cy", d => pos(d)[1]).attr("r", 9)
      .attr("fill", d => COL[d.group]).attr("filter", "url(#glow)").attr("opacity", 0).style("pointer-events", "none");
    const bulb = svg.append("g").selectAll("circle").data(V).join("circle")
      .attr("cx", d => pos(d)[0]).attr("cy", d => pos(d)[1]).attr("r", 3.6).attr("stroke", "rgba(0,0,0,.45)")
      .on("mousemove", (ev, d) => SS.showTip(ev, d.name, SS.venueRows(d))).on("mouseleave", SS.hideTip);
    const labels = svg.append("g").selectAll("text").data(venueAreas.features).join("text")
      .attr("x", f => proj(f.properties.label)[0]).attr("y", f => proj(f.properties.label)[1] - 12).attr("text-anchor", "middle")
      .attr("font-size", 11.5).attr("font-weight", 600).attr("paint-order", "stroke").attr("stroke", "#0d0c11").attr("stroke-width", 3)
      .style("fill", "rgba(242,238,230,.75)").style("pointer-events", "none");

    setYear = y => {
      const on = d => d.years.includes(y);
      const perArea = d3.rollup(V.filter(on), v => v.length, d => d.area);
      areas.attr("fill", f => `rgba(242,226,196,${shade(perArea.get(f.properties.name) || 0)})`);
      bulb.attr("fill", d => on(d) ? d3.color(COL[d.group]).brighter(.5) : (y > d.first ? "#2c2a31" : "#1c1b21"));
      halo.attr("opacity", d => on(d) ? .55 : 0);
      labels.text(f => `${shortArea(f.properties.name)} · ${perArea.get(f.properties.name) || 0}`);
      d3.select("#yr").text(y);
      d3.select("#cnt").text(V.filter(on).length);
    };
    setYear(YEARS[0]);
    d3.select("#replay").on("click", play);
  }

  // 2002 -> 2024 in about 9 s, pausing on 2002 so the start is seen.
  // Plain setTimeout/setInterval (not d3.timer) so the count keeps going even where
  // animation frames are throttled.
  function play(){
    clearInterval(timer); clearTimeout(delay);
    if (SS.reduceMotion) { setYear(2024); d3.select("#replay").text("↻ Replay 2002–2024"); return; }
    let i = 0; setYear(YEARS[0]);
    d3.select("#replay").text("Playing…");
    delay = setTimeout(() => {
      timer = setInterval(() => {
        i++;
        if (i >= YEARS.length) { clearInterval(timer); d3.select("#replay").text("↻ Replay 2002–2024"); return; }
        setYear(YEARS[i]);
      }, 380);
    }, 700);
  }

  SS.views["landing"] = { init, enter: play };
})();
