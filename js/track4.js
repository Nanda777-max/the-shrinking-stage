/* =============================================================================
   track4.js: "Spending". Two views in one SVG:
   Over time: licences opened (up) and closed (down) per interval, as yearly rates
     (count x 12 / months, so the 15-month last interval compares fairly), aligned
     above hospitality spending on the same time axis. Hovering an interval lights
     it up in both panels (linked views).
   See them together: one dot per interval, annualised spending growth (x) against
     annualised licence turnover (y); the Jan-Jul 2022 rebound can be hidden.
   ============================================================================= */
(function(){
  "use strict";
  const {I} = SS;

  function init(){
    const svg = d3.select("#t4"), W = 780, H = 540, L = 64, R = 24;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const parse = d3.utcParse("%Y-%m-%d"), mon = d3.utcFormat("%b %Y"), short = d3.utcFormat("%b %y");
    // One object per licence interval: parsed dates (s, e) and opened/closed counts
    // converted to yearly rates (newY, goneY) so the 15-month last interval compares fairly
    const iv = I.map((d, i) => ({...d, i, s: parse(d.start), e: parse(d.end), newY: d.new * 12 / d.months, goneY: d.gone * 12 / d.months}));
    let view = "time", hideRebound = false;               // current view, and whether the Jan–Jul 2022 outlier is hidden
    const signed = v => (v > 0 ? "+" : "") + SS.fmt(v);   // "+123" / "-45"
    const grid = g => g.selectAll(".tick line").attr("stroke", "var(--rule)");

    // "Over time" view: diverging bars (opened up, closed down) above the spending line,
    // both on one shared time axis so an interval lines up vertically across panels
    function drawTime(){
      svg.selectAll("*").remove();
      const x = d3.scaleUtc([parse("2022-01-01"), parse("2026-04-01")], [L, W - R]);

      // Panel A: licences opened and closed (per year)
      // Signed scale: positive = opened, negative = closed; axis labels show absolute values
      const yA = d3.scaleLinear([-4400, 3900], [280, 34]);
      svg.append("text").attr("x", L).attr("y", 16).attr("font-size", 13).attr("font-weight", 600).style("fill", "var(--ink)").text("Licences opened and closed, per year");
      const key = svg.append("g").attr("transform", `translate(${W - R},16)`).attr("text-anchor", "end").attr("font-size", 11.5);
      key.append("text").text("closed (down)");
      key.append("rect").attr("x", -100).attr("y", -9).attr("width", 10).attr("height", 10).attr("fill", "var(--area-else)");
      key.append("text").attr("x", -112).text("opened (up)");
      key.append("rect").attr("x", -190).attr("y", -9).attr("width", 10).attr("height", 10).attr("fill", "var(--area-cbd)");
      svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`)
        .call(d3.axisLeft(yA).ticks(5).tickFormat(d => SS.fmt(Math.abs(d))).tickSize(-(W - L - R))).call(grid).select(".domain").remove();
      svg.append("line").attr("x1", L).attr("x2", W - R).attr("y1", yA(0)).attr("y2", yA(0)).attr("stroke", "var(--muted)");
      // Bar width follows the interval's real length on the time axis (minus a 6px gap)
      const bw = d => Math.max(4, x(d.e) - x(d.s) - 6);
      svg.selectAll(".in").data(iv).join("rect").attr("class", "bar").attr("x", d => x(d.s) + 3).attr("width", bw)
        .attr("y", d => yA(d.newY)).attr("height", d => yA(0) - yA(d.newY)).attr("fill", "var(--area-cbd)");
      svg.selectAll(".out").data(iv).join("rect").attr("class", "bar").attr("x", d => x(d.s) + 3).attr("width", bw)
        .attr("y", yA(0)).attr("height", d => yA(-d.goneY) - yA(0)).attr("fill", "var(--area-else)");
      svg.selectAll(".net").data(iv).join("text").attr("x", d => x(d.s) + 3 + bw(d) / 2).attr("y", d => yA(-d.goneY) + 15)
        .attr("text-anchor", "middle").attr("font-size", 11).style("fill", "var(--ink)").text(d => `net ${signed(d.net)}`);

      // Panel B: hospitality spending at each snapshot date
      const pts = [{t: iv[0].s, v: iv[0].spend_start}, ...iv.map(d => ({t: d.e, v: d.spend_end}))];
      const yB = d3.scaleLinear([1100, 2150], [500, 330]);
      svg.append("text").attr("x", L).attr("y", 318).attr("font-size", 13).attr("font-weight", 600).style("fill", "var(--ink)").text("Hospitality spending, Victoria ($ millions a month)");
      svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`)
        .call(d3.axisLeft(yB).ticks(4).tickFormat(d => "$" + SS.fmt(d)).tickSize(-(W - L - R))).call(grid).select(".domain").remove();
      svg.append("path").datum(pts).attr("fill", "none").attr("stroke", "var(--spend)").attr("stroke-width", 2.5).attr("d", d3.line(d => x(d.t), d => yB(d.v)));
      svg.selectAll(".sp").data(pts).join("circle").attr("cx", d => x(d.t)).attr("cy", d => yB(d.v)).attr("r", 3.5).attr("fill", "var(--spend)");
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`)
        .call(d3.axisBottom(x).tickValues(pts.map(d => d.t)).tickFormat(mon).tickSize(0).tickPadding(6))
        .call(g => g.select(".tick:last-of-type text").attr("text-anchor", "end")).select(".domain").remove();

      // Linked hover band spanning both panels
      svg.append("g").selectAll("rect").data(iv).join("rect").attr("x", d => x(d.s)).attr("width", d => x(d.e) - x(d.s))
        .attr("y", 26).attr("height", H - 50).attr("fill", "var(--ink)").attr("opacity", 0).style("cursor", "crosshair")
        .on("mousemove", (ev, d) => {
          d3.select(ev.currentTarget).attr("opacity", .07);
          svg.selectAll(".bar").attr("opacity", b => b === d ? 1 : .35);
          SS.showTip(ev, `${mon(d.s)} → ${mon(d.e)}`, [
            ["Licences opened", `${SS.fmt(d.new)} (${SS.fmt(Math.round(d.newY))}/yr)`],
            ["Licences closed", `${SS.fmt(d.gone)} (${SS.fmt(Math.round(d.goneY))}/yr)`],
            ["Net change", signed(d.net)],
            ["Turnover (a year)", d.turnover.toFixed(1) + "%"],
            ["Spending growth (a year)", d.spend_growth.toFixed(1) + "%"],
            ["Interval length", d.months + " months"]]);
        })
        .on("mouseleave", ev => { d3.select(ev.currentTarget).attr("opacity", 0); svg.selectAll(".bar").attr("opacity", 1); SS.hideTip(); });
    }

    // "See them together" view: one dot per interval, spending growth (x) vs licence
    // turnover (y). Hiding the rebound interval (i = 0) rescales x to the other six.
    function drawRel(){
      svg.selectAll("*").remove();
      const data = hideRebound ? iv.filter(d => d.i !== 0) : iv;
      const x = d3.scaleLinear([-4, d3.max(data, d => d.spend_growth) * 1.08], [L, W - R]).nice();
      const y = d3.scaleLinear([0, 30], [H - 60, 30]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 60})`)
        .call(d3.axisBottom(x).ticks(6).tickFormat(d => d + "%").tickSize(-(H - 90))).call(grid).select(".domain").remove();
      svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`)
        .call(d3.axisLeft(y).ticks(6).tickFormat(d => d + "%").tickSize(-(W - L - R))).call(grid).select(".domain").remove();
      svg.append("text").attr("x", (L + W - R) / 2).attr("y", H - 22).attr("text-anchor", "middle").attr("font-size", 12.5).text("Hospitality spending growth, per year");
      svg.append("text").attr("transform", `translate(18,${(H - 30) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 12.5).text("Licences opened + closed, % of all licences per year");
      const g = svg.selectAll(".pt").data(data).join("g").attr("class", "pt").attr("transform", d => `translate(${x(d.spend_growth)},${y(d.turnover)})`);
      g.append("circle").attr("r", 7).attr("fill", "var(--ink)").attr("stroke", "var(--stage)").attr("stroke-width", 2);
      // Two near-identical low points get labels above/below to avoid overlap
      g.append("text").attr("x", 11).attr("y", d => d.i === 3 ? 16 : d.i === 5 ? -8 : 4).attr("font-size", 11.5).style("fill", "var(--ink)").text(d => `${short(d.s)} – ${short(d.e)}`);
      g.on("mousemove", (ev, d) => SS.showTip(ev, `${mon(d.s)} → ${mon(d.e)}`, [["Spending growth", d.spend_growth.toFixed(1) + "%"], ["Turnover", d.turnover.toFixed(1) + "%"]])).on("mouseleave", SS.hideTip);
      if (!hideRebound) {
        const r = iv[0];
        svg.append("text").attr("x", x(r.spend_growth) - 10).attr("y", y(r.turnover) - 16).attr("text-anchor", "end").attr("font-size", 12).style("fill", "var(--warn)").text("Post-lockdown reopening rebound");
      }
      // The toggle is a real HTML button (inside foreignObject) so it is keyboard-focusable
      const fo = svg.append("foreignObject").attr("x", L + 10).attr("y", 34).attr("width", 300).attr("height", 40);
      fo.append("xhtml:button").attr("class", "btn").attr("type", "button").style("padding", "6px 10px").style("font-size", "12px")
        .text(hideRebound ? "Show the early-2022 rebound" : "Hide the early-2022 rebound")
        .on("click", () => { hideRebound = !hideRebound; drawRel(); });
    }

    // Title and subtitle for each view, swapped when the view toggle changes
    const titles = {
      time: ["Victorian liquor licences in and out, and hospitality spending", "All Victorian liquor licences, Jan 2022 – Apr 2026. Hover an interval to light it up in both charts."],
      rel:  ["Do they move together? One dot per interval", "Both measures are put on a yearly basis so intervals of different lengths compare fairly."]
    };
    d3.selectAll("#viewSeg button").on("click", function(){
      view = this.dataset.k;
      d3.selectAll("#viewSeg button").classed("on", function(){ return this.dataset.k === view; });
      d3.select("#t4title").text(titles[view][0]); d3.select("#t4sub").text(titles[view][1]);
      view === "time" ? drawTime() : drawRel();
    });
    drawTime();
  }

  SS.views["track-4"] = { init };
})();
