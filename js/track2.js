/* =============================================================================
   track2.js: "CBD vs elsewhere", a piano roll. One row per venue, one block per
   census year it appears in, grouped CBD / elsewhere. Equaliser bars on top count
   the venues recorded each year (stacked by area). ▸ marks venues still recorded in 2024.
   ============================================================================= */
(function(){
  "use strict";
  const {V, COL, YEARS} = SS;
  let rollG = null, active = null;

  function init(){
    // Layout (SVG units): rowH = height of one venue row, gap = space between the
    // CBD and Elsewhere groups, eqH = height of the equaliser panel on top
    const svg = d3.select("#roll"), W = 780, rowH = 4.2, gap = 34, eqH = 92, left = 118, right = 22, top = 8;
    const cbd = V.filter(d => d.cbd), oth = V.filter(d => !d.cbd);
    const rollTop = top + eqH + 30;                       // where the piano roll starts
    const H = rollTop + V.length * rowH + gap + 34;       // total height grows with the number of venues
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const x = d3.scaleBand(YEARS, [left, W - right]).paddingInner(.12);
    const ticks = [2002, 2006, 2010, 2014, 2017, 2020, 2024];

    /* ---------- Equaliser: venues recorded per year, stacked CBD / elsewhere ---------- */
    const counts = YEARS.map(y => ({y, cbd: cbd.filter(d => d.years.includes(y)).length, oth: oth.filter(d => d.years.includes(y)).length}));
    const ey = d3.scaleLinear([0, 80], [top + eqH, top]);
    const eq = svg.append("g");
    eq.selectAll(".c").data(counts).join("rect").attr("x", d => x(d.y)).attr("width", x.bandwidth())
      .attr("y", d => ey(d.cbd)).attr("height", d => ey(0) - ey(d.cbd)).attr("fill", "var(--area-cbd)");
    eq.selectAll(".o").data(counts).join("rect").attr("x", d => x(d.y)).attr("width", x.bandwidth())
      .attr("y", d => ey(d.cbd + d.oth)).attr("height", d => ey(0) - ey(d.oth)).attr("fill", "var(--area-else)");
    // Invisible full-height rectangles make each year easy to hover, even where bars are short
    eq.selectAll(".hit").data(counts).join("rect").attr("x", d => x(d.y)).attr("width", x.bandwidth()).attr("y", top).attr("height", eqH).attr("fill", "transparent")
      .on("mousemove", (ev, d) => SS.showTip(ev, `${d.y} census`, [["CBD", d.cbd], ["Elsewhere", d.oth], ["Total", d.cbd + d.oth]])).on("mouseleave", SS.hideTip);
    // Direct labels on the peak year and the latest year, so the decline reads without hovering
    const total = d => d.cbd + d.oth, peak = counts.reduce((a, b) => total(b) > total(a) ? b : a), last = counts[counts.length - 1];
    eq.append("text").attr("x", x(peak.y) + x.bandwidth() / 2).attr("y", ey(total(peak)) - 6).attr("text-anchor", "middle").attr("font-size", 12).style("fill", "var(--ink)").text(`${total(peak)} peak`);
    eq.append("text").attr("x", x(last.y) + x.bandwidth() / 2).attr("y", ey(total(last)) - 6).attr("text-anchor", "middle").attr("font-size", 12).style("fill", "var(--ink)").text(total(last));
    eq.append("text").attr("x", left - 10).attr("y", top + 12).attr("text-anchor", "end").attr("font-size", 11.5).text("Venues");
    eq.append("text").attr("x", left - 10).attr("y", top + 26).attr("text-anchor", "end").attr("font-size", 11.5).text("recorded");
    const key = eq.append("g").attr("transform", `translate(${left + 4},${top + 4})`).attr("font-size", 11.5);
    key.append("rect").attr("width", 10).attr("height", 10).attr("fill", "var(--area-cbd)");
    key.append("text").attr("x", 15).attr("y", 9).text("CBD");
    key.append("rect").attr("x", 52).attr("width", 10).attr("height", 10).attr("fill", "var(--area-else)");
    key.append("text").attr("x", 67).attr("y", 9).text("Elsewhere");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${top + eqH})`)
      .call(d3.axisBottom(x).tickValues(ticks).tickSize(0).tickPadding(6)).select(".domain").remove();

    /* ---------- Rows ---------- */
    rollG = svg.append("g");
    // Sort order inside each group: "first" = by first census year (ties: longest
    // record first); otherwise by years on record (ties: earliest first)
    let order = "first";
    const sorter = (a, b) => order === "first" ? (a.first - b.first || b.n_years - a.n_years) : (b.n_years - a.n_years || a.first - b.first);
    // Place every row; on re-sort, existing rows slide to their new y (keyed by venue id)
    function layout(){
      const rows = [...[...cbd].sort(sorter), ...[...oth].sort(sorter)];
      const yOf = new Map(rows.map((d, i) => [d.id, rollTop + i * rowH + (d.cbd ? 0 : gap)]));
      rollG.selectAll(".row").data(rows, d => d.id).join(enter => {
        const g = enter.append("g").attr("class", "row").attr("transform", d => `translate(0,${yOf.get(d.id)})`);
        g.append("rect").attr("x", left).attr("width", W - right - left + 14).attr("height", rowH).attr("fill", "transparent");
        g.selectAll(".cell").data(d => d.years.map(y => ({y, d}))).join("rect").attr("class", "cell")
          .attr("x", c => x(c.y)).attr("width", x.bandwidth()).attr("height", rowH - 1).attr("fill", c => COL[c.d.group]);
        // ▸ marker at the row end for venues still recorded in 2024
        g.filter(d => d.still).append("path").attr("d", `M${W - right + 4},0 l5,${(rowH - 1) / 2} l-5,${(rowH - 1) / 2}z`).attr("fill", "var(--ink)").attr("opacity", .8);
        // Hovering a row dims all the others so one venue's history stands out
        g.on("mousemove", (ev, d) => { rollG.selectAll(".row").attr("opacity", o => o === d ? 1 : .3); SS.showTip(ev, d.name, SS.venueRows(d)); })
         .on("mouseleave", () => { SS.hideTip(); paint(); });
        return g;
      }).transition().duration(SS.reduceMotion ? 0 : 500).attr("transform", d => `translate(0,${yOf.get(d.id)})`);
    }
    layout();

    // Group labels with the typical (median) years on record
    const med = a => d3.median(a, d => d.n_years);
    const label = (txt, n, m, y) => {
      svg.append("text").attr("x", left - 10).attr("y", y).attr("text-anchor", "end").attr("font-size", 14).attr("font-weight", 600).style("fill", "var(--ink)").text(txt);
      svg.append("text").attr("x", left - 10).attr("y", y + 16).attr("text-anchor", "end").attr("font-size", 11.5).text(`${n} venues`);
      svg.append("text").attr("x", left - 10).attr("y", y + 32).attr("text-anchor", "end").attr("font-size", 11.5).text(`typical: ${m} yrs`);
    };
    const oTop = rollTop + cbd.length * rowH + gap;
    label("CBD", cbd.length, med(cbd), rollTop + 14);
    label("Elsewhere", oth.length, med(oth), oTop + 14);
    svg.append("line").attr("x1", left).attr("x2", W - right).attr("y1", oTop - gap / 2).attr("y2", oTop - gap / 2).attr("stroke", "var(--rule-2)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${oTop + oth.length * rowH + 6})`)
      .call(d3.axisBottom(x).tickValues(ticks).tickSize(0).tickPadding(6)).select(".domain").remove();
    svg.append("text").attr("x", (left + W - right) / 2).attr("y", H - 2).attr("text-anchor", "middle").attr("font-size", 11.5).text("Census year");

    SS.legend("legend2", g => { active = g; paint(); });
    d3.selectAll("#sortSeg button").on("click", function(){
      order = this.dataset.k;
      d3.selectAll("#sortSeg button").classed("on", function(){ return this.dataset.k === order; });
      layout();
    });
  }

  // Apply the legend highlight: rows outside the chosen persistence group fade
  function paint(){ rollG.selectAll(".row").attr("opacity", d => !active || d.group === active ? 1 : .15); }

  // Narrative emphasis on entry: CBD rows light up first, then the other areas
  function enter(){
    if (SS.reduceMotion) return paint();
    rollG.selectAll(".row").interrupt().attr("opacity", .08)
      .transition().delay(d => d.cbd ? 150 : 900).duration(500).attr("opacity", d => !active || d.group === active ? 1 : .15);
  }

  SS.views["track-2"] = { init, enter };
})();
