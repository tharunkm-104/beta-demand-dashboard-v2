/* ============================================================================
   overview.js: "All four sectors together" on germany.html.
   Reads data/germany/overview.json (npm run build:overview), which holds
   aggregate counts only, after the same publication rules as the dashboards.
   ============================================================================ */
(function () {
  var host = document.getElementById("overview-body");
  if (!host) return;
  var fmt = function (n) { return Number(n).toLocaleString("en-US"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var M = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  function day(iso) { var d = new Date(iso + "T00:00:00"); return isNaN(d) ? iso : d.getDate() + " " + M[d.getMonth()] + " " + d.getFullYear(); }

  fetch("data/germany/overview.json?v=20261215-4").then(function (r) {
    if (!r.ok) throw new Error(r.status); return r.json();
  }).then(function (o) {
    var col = {}, lab = {};
    o.sectors.forEach(function (s) { col[s.id] = s.accent; lab[s.id] = s.label; });
    var biggest = o.sectors.slice().sort(function (a, b) { return b.counted - a.counted; })[0];
    var topState = o.states[0];

    var legend = '<div class="ov-legend">' + o.sectors.map(function (s) {
      return '<span><i style="background:' + s.accent + '"></i>' + esc(s.label) + " " + fmt(s.counted) + "</span>";
    }).join("") + "</div>";

    var kpis = '<div class="ov-kpis">' +
      kpi(fmt(o.distinct), "Counted postings", "Four sectors, collected " + day(o.collected)) +
      kpi(Math.round(biggest.counted / o.distinct * 100) + "%", "In " + esc(biggest.label.toLowerCase()), "The largest of the four sectors") +
      kpi(Math.round(o.agencyShare * 100) + "%", "Placed by agencies", "Staffing and recruitment agencies (ISIC 78)") +
      kpi(Math.round(topState.n / o.distinct * 100) + "%", "In " + esc(topState.name), "The state with the most postings") +
      "</div>";

    var occMax = o.occupations[0].n;
    var occ = o.occupations.slice(0, 12).map(function (x) {
      return bar(esc(x.name.replace(/^\d+\s/, "")), x.n, occMax, [{ w: x.n, c: col[x.sector], t: lab[x.sector] }]);
    }).join("");

    var stMax = o.states[0].n;
    var st = o.states.map(function (x) {
      var parts = o.sectors.map(function (s) { var v = (x.bySector || {})[s.id] || 0; return { w: v, c: s.accent, t: s.label + ": " + fmt(v) }; });
      return bar(esc(x.name), x.n, stMax, parts);
    }).join("");

    host.innerHTML = kpis + legend +
      '<div class="ov-grid">' +
        '<div class="card ov-card"><h3>Largest occupations across the four sectors</h3>' + occ + "</div>" +
        '<div class="card ov-card"><h3>Postings by state, by sector</h3>' + st + "</div>" +
      "</div>";
  }).catch(function () {
    host.innerHTML = '<p class="muted">The overview could not be loaded.</p>';
  });

  function kpi(v, l, s) { return '<div class="ov-kpi"><b>' + v + "</b><span>" + l + "</span><small>" + s + "</small></div>"; }
  function bar(label, n, max, parts) {
    var segs = parts.filter(function (p) { return p.w > 0; }).map(function (p) {
      return '<i style="width:' + (p.w / max * 100).toFixed(2) + "%;background:" + p.c + '" title="' + esc(p.t) + '"></i>';
    }).join("");
    return '<div class="ov-row"><span class="ov-lab" title="' + label + '">' + label + '</span><span class="ov-bar">' + segs +
      '</span><span class="ov-n">' + fmt(n) + "</span></div>";
  }
})();
