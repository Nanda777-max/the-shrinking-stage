/* =============================================================================
   track3.js: "Size and style". Two views in one SVG:
   Size: capacity (log x) against years recorded, with a least-squares trend line
         on log10(capacity), drawn for context; the reported test is Spearman.
   Type: one row per venue type, a jittered dot per venue and a "typical" (median) tick.
   Dots stay coloured by persistence so the legend highlight works as on every page.
   ============================================================================= */
(function(){
  "use strict";
  const {V, COL, TYPES} = SS;

  function init(){
    const svg = d3.select("#t3"), W = 780, H = 470, L = 120, R = 24, T = 16, B = 46;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    let mode = "size", active = null;
    const jit = d3.randomLcg(11), jv = new Map(V.map(d => [d.id, jit()]));   // fixed seed: dots don't jump between views
    // paint(): legend highlight. dots(): shared look and tooltip for both views.
    const paint = () => svg.selectAll(".v").attr("opacity", d => !active || d.group === active ? .95 : .12);
    const dots = sel => sel.attr("fill", d => COL[d.group]).attr("stroke", "var(--stage)").attr("stroke-width", 1.2)
      .on("mousemove", (ev, d) => SS.showTip(ev, d.name, SS.venueRows(d))).on("mouseleave", SS.hideTip);

    // Size view: scatter of room size (log x) against years on record (y)
    function size(){
      svg.selectAll("*").remove();
      const x = d3.scaleLog([40, 1200], [L, W - R]), y = d3.scaleLinear([0, 25], [H - B, T]);   // y extends past the max (23)
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - B})`)
        .call(d3.axisBottom(x).tickValues([50, 100, 200, 500, 1000]).tickFormat(SS.fmt).tickSize(0).tickPadding(8)).select(".domain").remove();
      svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`)
        .call(d3.axisLeft(y).tickValues([0, 5, 10, 15, 20, 25]).tickSize(-(W - L - R))).call(g => g.selectAll(".tick line").attr("stroke", "var(--rule)")).select(".domain").remove();
      svg.append("text").attr("x", (L + W - R) / 2).attr("y", H - 6).attr("text-anchor", "middle").attr("font-size", 12.5).text("Room size: people the venue is licensed to hold (log scale)");
      svg.append("text").attr("transform", `translate(${L - 44},${(H - B + T) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 12.5).text("Years recorded in the census");
      // Ordinary least squares on log10(capacity): b = slope, a = intercept.
      // Shown as a dashed reference line; its near-zero slope is the visual message.
      const lx = V.map(d => Math.log10(d.capacity)), ly = V.map(d => d.n_years), mx = d3.mean(lx), my = d3.mean(ly);
      const b = d3.sum(lx.map((v, i) => (v - mx) * (ly[i] - my))) / d3.sum(lx.map(v => (v - mx) ** 2)), a = my - b * mx;
      svg.append("line").attr("x1", x(50)).attr("x2", x(1000)).attr("y1", y(a + b * Math.log10(50))).attr("y2", y(a + b * 3))
        .attr("stroke", "var(--ink)").attr("stroke-width", 2).attr("stroke-dasharray", "7 5");
      svg.append("text").attr("x", x(1000)).attr("y", y(25) + 14).attr("text-anchor", "end").attr("font-size", 12.5).style("fill", "var(--ink)").text("Dashed line almost flat: no clear link");
      // Venues often share both a room size and a year count; dodge() separates
      // them (radius 5 + 0.8 gap) while keeping each dot close to its true point.
      const pos = SS.dodge(V.map(d => ({id: d.id, x: x(d.capacity), y: y(d.n_years)})), 5.8, {sx: .5, sy: .5, ticks: 200});
      svg.selectAll(".v").data(V, d => d.id).join("circle").attr("class", "v")
        .attr("cx", d => pos.get(d.id)[0]).attr("cy", d => pos.get(d.id)[1]).attr("r", 5).call(dots);
      paint();
    }
    // Type view: one row per venue type, years on record along x, median tick per row
    function type(){
      svg.selectAll("*").remove();
      const x = d3.scaleLinear([0, 25], [L, W - R]), y = d3.scaleBand(TYPES, [T, H - B]).padding(.18);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - B})`)
        .call(d3.axisBottom(x).tickValues([0, 5, 10, 15, 20, 25]).tickSize(-(H - B - T))).call(g => g.selectAll(".tick line").attr("stroke", "var(--rule)")).select(".domain").remove();
      svg.append("text").attr("x", (L + W - R) / 2).attr("y", H - 6).attr("text-anchor", "middle").attr("font-size", 12.5).text("Years recorded in the census");
      TYPES.forEach(t => {
        const rows = V.filter(d => d.type === t), m = d3.median(rows, d => d.n_years), cy = y(t) + y.bandwidth() / 2;
        svg.append("text").attr("x", L - 12).attr("y", cy - 2).attr("text-anchor", "end").attr("font-size", 13.5).attr("font-weight", 600).style("fill", "var(--ink)").text(t);
        svg.append("text").attr("x", L - 12).attr("y", cy + 14).attr("text-anchor", "end").attr("font-size", 11.5).text(`${rows.length} venues`);
        svg.append("line").attr("x1", x(m)).attr("x2", x(m)).attr("y1", y(t) + 2).attr("y2", y(t) + y.bandwidth() - 2).attr("stroke", "var(--ink)").attr("stroke-width", 2.5);
        svg.append("text").attr("x", x(m) + 6).attr("y", y(t) + 11).attr("font-size", 11.5).style("fill", "var(--ink)").text(`typical: ${m} yrs`);
      });
      // Fixed-seed vertical jitter inside each row so dots with the same year stay distinguishable
      svg.selectAll(".v").data(V, d => d.id).join("circle").attr("class", "v")
        .attr("cx", d => x(d.n_years)).attr("cy", d => y(d.type) + y.bandwidth() / 2 + (jv.get(d.id) - .5) * y.bandwidth() * .62).attr("r", 4.6).call(dots);
      paint();
    }

    // Copy that changes with the view: t = chart title, s = subtitle,
    // l = "what to look for" line, r = "How to read this" guide text
    const copy = {
      size: {t: "Room size against years on record: one dot per venue", s: "Patron capacity on a log scale, so small and large rooms both get space",
             l: "The dashed trend line: it runs almost flat across the whole range of room sizes.",
             r: "Each dot is one venue. Further right means a bigger room (licensed patrons); higher means more years in the census. The log scale spaces 50, 100, 200, 500 and 1,000 evenly so the many small rooms don't bunch up on the left."},
      type: {t: "Years on record by venue type: one dot per venue", s: "The white tick marks the typical venue: half of each type sit on either side",
             l: "The white ticks sit fairly close together, and every type has both short and long records.",
             r: "Each row is a venue type and each dot is one venue. Further right means more years in the census. The white tick is the typical venue (statisticians call it the median): half the venues of that type sit on either side. The number under each type is how many venues the row holds, so small rows deserve less weight."}
    };
    d3.selectAll("#t3Seg button").on("click", function(){
      mode = this.dataset.k;
      d3.selectAll("#t3Seg button").classed("on", function(){ return this.dataset.k === mode; });
      const c = copy[mode];
      d3.select("#t3title").text(c.t); d3.select("#t3sub").text(c.s); d3.select("#t3look").text(c.l); d3.select("#t3read").text(c.r);
      mode === "size" ? size() : type();
    });
    SS.legend("legend3", g => { active = g; paint(); });
    size();
  }

  SS.views["track-3"] = { init };
})();
