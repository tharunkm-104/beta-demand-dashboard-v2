/* ============================================================================
   skills.js: the Skills tab.
   Skills and job conditions come from data/germany/<sector>-skills.json
   (scripts/build-skills.mjs): for each posting in the full-text sample, its
   Posting_Key and the rules it matched. They are joined to the counted postings
   (DATA.rows after the publication rules), so the page filters at the top, the
   occupation and skill-level controls here, and the sector all apply.
   The last card uses fields every posting has (working hours, pay, days open).
   ============================================================================ */
var SK = { data: null, loading: null, occ: 'ALL', level: 'ALL', cat: 'ALL' };
var SK_MIN = 30;          /* fewer sampled postings than this: not shown on their own */
var SK_LEVEL = { '1': 'helper', '2': 'skilled', '3': 'specialist', '4': 'expert' };

function skLoad(){
  if (!SK.loading){
    SK.loading = fetch('data/germany/' + APP.sector.id + '-skills.json?v=20261216-4')
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){ SK.data = d; return d; });
  }
  return SK.loading;
}

function renderSkills(){
  var panel = document.getElementById('tab-skills');
  if (!panel || !panel.querySelector('#sk-skills') || !DATA) return;
  skLoad().then(function(){ skWire(panel); skDraw(panel); })
    .catch(function(e){ panel.querySelector('#sk-scope').innerHTML = '<span class="sk-err">Could not load the skills data (' + esc(String(e.message)) + ').</span>'; });
}

function skWire(panel){
  if (panel._skWired) return;
  panel._skWired = true;
  panel.querySelector('#sk-occ').addEventListener('change', function(e){ SK.occ = e.target.value; skDraw(panel); });
  panel.querySelectorAll('#sk-level button').forEach(function(b){
    b.addEventListener('click', function(){
      panel.querySelectorAll('#sk-level button').forEach(function(x){ x.classList.toggle('on', x === b); });
      SK.level = b.getAttribute('data-l'); skDraw(panel);
    });
  });
  var cats = SK.data.categories.filter(function(c){ return c.kind === 'skill'; });
  var chips = panel.querySelector('#sk-cats');
  chips.innerHTML = '<button type="button" data-c="ALL" class="on">All groups</button>' + cats.map(function(c){
    return '<button type="button" data-c="' + c.id + '"><i style="background:' + c.color + '"></i>' + esc(c.label) + '</button>';
  }).join('');
  chips.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){
      chips.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x === b); });
      SK.cat = b.getAttribute('data-c'); skDrawSkills(panel, skSample().set);
    });
  });
}

/* ---------- the postings in view ------------------------------------------ */
function skRowsInView(ignoreOcc){
  var rows = getRows(), out = [];
  for (var k = 0; k < rows.length; k++){
    var r = rows[k], i = _rowToIdx.get(r);
    if (SK.level !== 'ALL' && String(DATA.raw.kldb5[i] || '').charAt(4) !== SK.level) continue;
    if (!ignoreOcc && SK.occ !== 'ALL' && DATA.lookup.isco4[r[4]] !== SK.occ) continue;
    out.push(i);
  }
  return out;
}
function skSample(ignoreOcc){
  var idx = skRowsInView(ignoreOcc), set = [], P = SK.data.postings;
  idx.forEach(function(i){ var ids = P[DATA.raw.pkey[i]]; if (ids) set.push({ i: i, ids: ids }); });
  return { all: idx, set: set };
}
function skPct(n, d){ return d ? (n / d * 100) : 0; }
function skFmtPct(n, d){ return d ? (n / d * 100).toFixed(0) + '%' : '-'; }
function skRule(k){ return SK.data.rules[k]; }
function skCat(id){ return SK.data.categories.filter(function(c){ return c.id === id; })[0]; }

/* ---------- draw ----------------------------------------------------------- */
function skDraw(panel){
  /* occupations with enough sampled postings for the selector */
  var allSample = skSample(true).set, byOcc = {};
  allSample.forEach(function(p){ var o = DATA.lookup.isco4[DATA.rows[p.i][4]]; byOcc[o] = (byOcc[o] || 0) + 1; });
  var occs = Object.keys(byOcc).filter(function(o){ return byOcc[o] >= SK_MIN; }).sort(function(a, b){ return byOcc[b] - byOcc[a]; });
  var sel = panel.querySelector('#sk-occ');
  if (SK.occ !== 'ALL' && occs.indexOf(SK.occ) < 0) SK.occ = 'ALL';
  sel.innerHTML = '<option value="ALL">All occupations</option>' + occs.map(function(o){
    return '<option value="' + esc(o) + '"' + (o === SK.occ ? ' selected' : '') + '>' + esc(o) + ' (' + byOcc[o] + ' sampled)</option>';
  }).join('');

  var s = skSample(false);
  var lvl = SK.level === 'ALL' ? '' : ', ' + SK_LEVEL[SK.level] + ' level';
  panel.querySelector('#sk-scope').innerHTML = '<b>' + fmt(s.set.length) + '</b> postings with full text, of <b>' + fmt(s.all.length) +
    '</b> counted postings in view' + (SK.occ !== 'ALL' ? ' for ' + esc(SK.occ) : '') + lvl +
    (s.set.length < SK_MIN ? ' <span class="sk-warn">Too few to read on their own</span>' : '');
  skDrawKpis(panel, s);
  skDrawSkills(panel, s.set);
  skDrawHeat(panel);
  skDrawPairs(panel, s.set);
  skDrawConditions(panel, s.set);
  skDrawFacts(panel, s.all);
}

function skHas(p, catOrIds){
  return p.ids.some(function(k){ var r = skRule(k); return typeof catOrIds === 'string' ? r.cat === catOrIds : catOrIds.indexOf(r.id) >= 0; });
}
function skDrawKpis(panel, s){
  var n = s.set.length, sk = 0, qual = 0, odd = 0, pay = 0;
  s.set.forEach(function(p){
    sk += p.ids.filter(function(k){ return skCat(skRule(k).cat).kind === 'skill'; }).length;
    if (skHas(p, 'qual')) qual++;
    if (skHas(p, ['t_shift', 't_night', 't_weekend', 't_oncall'])) odd++;
    if (skHas(p, ['p_tariff', 'p_amount'])) pay++;
  });
  function k(v, l, sub, c){ return '<div class="sk-kpi" style="--c:' + c + '"><b>' + v + '</b><span>' + l + '</span><small>' + sub + '</small></div>'; }
  panel.querySelector('#sk-kpis').innerHTML =
    k(n ? (sk / n).toFixed(1) : '-', 'Skills named per posting', 'Average, out of ' + fmt(n) + ' sampled postings', '#0F5B5A') +
    k(skFmtPct(qual, n), 'Ask for a qualification', 'Training, degree, exam or licence named', '#1A7B7A') +
    k(skFmtPct(odd, n), 'Shifts, nights or weekends', 'Mentioned in the posting', '#3B6E8F') +
    k(skFmtPct(pay, n), 'Collective pay or an amount', 'Named in the posting', '#C98A0B');
}

function skDrawSkills(panel, set){
  var host = panel.querySelector('#sk-skills'), n = set.length;
  if (n < SK_MIN){ host.innerHTML = '<div class="sk-empty">Fewer than ' + SK_MIN + ' sampled postings in this view. Widen the filters.</div>'; Plotly.purge && host.data && Plotly.purge(host); return; }
  var count = {};
  set.forEach(function(p){ p.ids.forEach(function(k){ count[k] = (count[k] || 0) + 1; }); });
  var keys = Object.keys(count).map(Number).filter(function(k){
    var r = skRule(k), c = skCat(r.cat);
    return c.kind === 'skill' && r.inSector && (SK.cat === 'ALL' || r.cat === SK.cat);
  }).sort(function(a, b){ return count[b] - count[a]; }).slice(0, SK.cat === 'ALL' ? 22 : 30).reverse();
  var y = keys.map(function(k){ return skRule(k).label; });
  var x = keys.map(function(k){ return skPct(count[k], n); });
  Plotly.react(host, [{
    type: 'bar', orientation: 'h', y: y, x: x,
    marker: { color: keys.map(function(k){ return skCat(skRule(k).cat).color; }) },
    customdata: keys.map(function(k){ return [count[k], skCat(skRule(k).cat).label]; }),
    text: x.map(function(v){ return v.toFixed(0) + '%'; }), textposition: 'outside', cliponaxis: false,
    hovertemplate: '<b>%{y}</b><br>%{customdata[1]}<br>%{x:.1f}% of sampled postings (%{customdata[0]:,} of ' + fmt(n) + ')<extra></extra>'
  }], {
    height: Math.max(300, 40 + keys.length * 24), margin: { l: 10, r: 40, t: 6, b: 30 },
    font: { family: 'Outfit, sans-serif', size: 12, color: '#40605C' },
    xaxis: { ticksuffix: '%', gridcolor: '#EEF3F2', zeroline: false, rangemode: 'tozero' },
    yaxis: { automargin: true, tickfont: { size: 12 } }, bargap: .25,
    paper_bgcolor: '#fff', plot_bgcolor: '#fff', hoverlabel: { font: { family: 'Outfit' } }
  }, { displayModeBar: false, responsive: true });
}

function skDrawHeat(panel){
  var host = panel.querySelector('#sk-heat');
  var set = skSample(true).set, by = {};
  set.forEach(function(p){ var o = DATA.lookup.isco4[DATA.rows[p.i][4]]; (by[o] = by[o] || []).push(p); });
  var occs = Object.keys(by).filter(function(o){ return by[o].length >= SK_MIN; })
    .sort(function(a, b){ return by[b].length - by[a].length; }).slice(0, 10).reverse();
  if (!occs.length){ host.innerHTML = '<div class="sk-empty">No occupation has ' + SK_MIN + ' or more sampled postings in this view.</div>'; return; }
  var cats = SK.data.categories.filter(function(c){ return c.kind === 'skill'; });
  var z = occs.map(function(o){ return cats.map(function(c){ var m = by[o].filter(function(p){ return skHas(p, c.id); }).length; return skPct(m, by[o].length); }); });
  var short = function(o){ return o.length > 34 ? o.slice(0, 33) + '…' : o; };
  Plotly.react(host, [{
    type: 'heatmap', x: cats.map(function(c){ return c.label.replace(' and ', ' & '); }), y: occs.map(short), z: z,
    colorscale: [[0, '#F4F8F7'], [0.5, '#7FB8B4'], [1, '#0F5B5A']], zmin: 0, zmax: 100, showscale: false,
    text: z.map(function(r){ return r.map(function(v){ return v.toFixed(0) + '%'; }); }), texttemplate: '%{text}',
    textfont: { size: 11 }, customdata: occs.map(function(o){ return cats.map(function(){ return [o, by[o].length]; }); }),
    hovertemplate: '<b>%{customdata[0]}</b><br>%{x}: %{z:.0f}% of %{customdata[1]} sampled postings<extra></extra>', xgap: 2, ygap: 2
  }], {
    height: Math.max(260, 70 + occs.length * 30), margin: { l: 10, r: 10, t: 6, b: 70 },
    font: { family: 'Outfit, sans-serif', size: 11.5, color: '#40605C' },
    xaxis: { tickangle: -25, side: 'bottom' }, yaxis: { automargin: true },
    shapes: SK.occ === 'ALL' || occs.indexOf(SK.occ) < 0 ? [] : [{ type: 'rect', xref: 'paper', x0: 0, x1: 1, yref: 'y',
      y0: occs.indexOf(SK.occ) - 0.5, y1: occs.indexOf(SK.occ) + 0.5, line: { color: '#C98A0B', width: 2 } }],
    paper_bgcolor: '#fff', plot_bgcolor: '#fff', hoverlabel: { font: { family: 'Outfit' } }
  }, { displayModeBar: false, responsive: true });
  if (!host._skClick){
    host._skClick = true;
    host.on('plotly_click', function(ev){
      var o = ev.points[0].customdata[0];
      SK.occ = SK.occ === o ? 'ALL' : o; skDraw(panel);
    });
  }
}

function skDrawPairs(panel, set){
  var host = panel.querySelector('#sk-pairs'), n = set.length;
  if (n < SK_MIN){ host.innerHTML = '<div class="sk-empty">Fewer than ' + SK_MIN + ' sampled postings in this view.</div>'; return; }
  var single = {}, pair = {};
  set.forEach(function(p){
    var ks = p.ids.filter(function(k){ return skCat(skRule(k).cat).kind === 'skill'; });
    ks.forEach(function(a, ai){ single[a] = (single[a] || 0) + 1;
      for (var bi = ai + 1; bi < ks.length; bi++){ var key = a < ks[bi] ? a + '|' + ks[bi] : ks[bi] + '|' + a; pair[key] = (pair[key] || 0) + 1; } });
  });
  /* the strongest packages: pairs in at least 3% of postings (and 10 or more), ranked by how much
     more often they appear together than they would if unrelated */
  var minC = Math.max(10, Math.ceil(n * 0.03));
  var rows = Object.keys(pair).filter(function(k){ return pair[k] >= minC; }).map(function(k){
    var ab = k.split('|').map(Number), c = pair[k];
    return { a: ab[0], b: ab[1], c: c, lift: c * n / (single[ab[0]] * single[ab[1]]) };
  }).sort(function(x, y){ return y.lift - x.lift || y.c - x.c; }).slice(0, 12);
  if (!rows.length){ host.innerHTML = '<div class="sk-empty">No pair appears in 10 or more postings in this view.</div>'; return; }
  var dot = function(k){ return '<i class="sk-dot" style="background:' + skCat(skRule(k).cat).color + '"></i>'; };
  host.innerHTML = '<table class="data-tbl sk-tbl"><thead><tr><th>Skills named together</th><th>Share of postings</th><th>Times more likely</th></tr></thead><tbody>' +
    rows.map(function(r){
      return '<tr><td>' + dot(r.a) + esc(skRule(r.a).label) + ' <span class="sk-plus">+</span> ' + dot(r.b) + esc(skRule(r.b).label) + '</td><td>' +
        skFmtPct(r.c, n) + ' <small>(' + r.c + ')</small></td><td><span class="sk-lift" style="--w:' + Math.min(100, r.lift / 6 * 100).toFixed(0) + '%">' + r.lift.toFixed(1) + '×</span></td></tr>';
    }).join('') + '</tbody></table>';
}

function skDrawConditions(panel, set){
  var host = panel.querySelector('#sk-cond'), n = set.length;
  if (n < SK_MIN){ host.innerHTML = '<div class="sk-empty">Fewer than ' + SK_MIN + ' sampled postings in this view.</div>'; return; }
  var count = {};
  set.forEach(function(p){ p.ids.forEach(function(k){ count[k] = (count[k] || 0) + 1; }); });
  var cats = SK.data.categories.filter(function(c){ return c.kind === 'cond'; });
  host.innerHTML = cats.map(function(c){
    var ks = SK.data.rules.map(function(r, k){ return k; }).filter(function(k){ return skRule(k).cat === c.id && skRule(k).inSector; })
      .sort(function(a, b){ return (count[b] || 0) - (count[a] || 0); });
    return '<div class="sk-cblock"><h4><i style="background:' + c.color + '"></i>' + esc(c.label) + '</h4>' + ks.map(function(k){
      var v = skPct(count[k] || 0, n);
      return '<div class="sk-crow" title="' + (count[k] || 0) + ' of ' + n + ' sampled postings"><span>' + esc(skRule(k).label) +
        '</span><span class="sk-cbar"><i style="width:' + v.toFixed(1) + '%;background:' + c.color + '"></i></span><b>' + v.toFixed(0) + '%</b></div>';
    }).join('') + '</div>';
  }).join('');
}

function skMedian(a){ if (!a.length) return null; a = a.slice().sort(function(x, y){ return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function skDrawFacts(panel, idx){
  var host = panel.querySelector('#sk-facts');
  if (!host) return;   /* pay and days open now sit on the Insights tab */
  if (!idx.length){ host.innerHTML = '<div class="sk-empty">No counted postings in this view.</div>'; return; }
  function agg(list){
    var o = { n: list.length, ft: 0, pt: 0, either: 0, ns: 0, hybrid: 0, sal: 0, mins: [], maxs: [], days: [] };
    list.forEach(function(i){
      var e = DATA.raw.empType[i] || '';
      if (e === 'Full-time') o.ft++; else if (e === 'Part-time') o.pt++; else if (/or/i.test(e)) o.either++; else o.ns++;
      if (/hybrid|remote/i.test(DATA.raw.workType[i] || '')) o.hybrid++;
      var a = DATA.raw.salMin[i], b = DATA.raw.salMax[i];
      if (a || b){ o.sal++; if (a) o.mins.push(a); if (b) o.maxs.push(b); }
      if (DATA.raw.daysOpen[i] != null) o.days.push(DATA.raw.daysOpen[i]);
    });
    return o;
  }
  var byOcc = {};
  idx.forEach(function(i){ var o = DATA.lookup.isco4[DATA.rows[i][4]]; (byOcc[o] = byOcc[o] || []).push(i); });
  var occs = Object.keys(byOcc).sort(function(a, b){ return byOcc[b].length - byOcc[a].length; }).slice(0, 10);
  function pay(o){ var a = skMedian(o.mins), b = skMedian(o.maxs); if (!a && !b) return '-';
    return '€' + fmt(a || b) + (b && a && b !== a ? ' to €' + fmt(b) : ''); }
  function row(label, o, cls){
    var d = skMedian(o.days);
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + fmt(o.n) + '</td>' +
      '<td><span class="sk-split"><i style="width:' + skPct(o.ft, o.n).toFixed(1) + '%;background:#0F5B5A" title="Full-time"></i>' +
      '<i style="width:' + skPct(o.either, o.n).toFixed(1) + '%;background:#7FB8B4" title="Full-time or part-time"></i>' +
      '<i style="width:' + skPct(o.pt, o.n).toFixed(1) + '%;background:#E0A93B" title="Part-time"></i>' +
      '<i style="width:' + skPct(o.ns, o.n).toFixed(1) + '%;background:#D8E2E1" title="Not specified"></i></span>' +
      '<small>' + skFmtPct(o.ft, o.n) + ' full-time, ' + skFmtPct(o.pt, o.n) + ' part-time</small></td>' +
      '<td>' + skFmtPct(o.hybrid, o.n) + '</td><td>' + skFmtPct(o.sal, o.n) + '</td><td>' + pay(o) + '</td><td>' + (d == null ? '-' : fmt(Math.round(d))) + '</td></tr>';
  }
  var all = agg(idx);
  host.innerHTML = '<div class="sk-legend"><span><i style="background:#0F5B5A"></i>Full-time</span><span><i style="background:#7FB8B4"></i>Full-time or part-time</span>' +
    '<span><i style="background:#E0A93B"></i>Part-time</span><span><i style="background:#D8E2E1"></i>Not specified</span></div>' +
    '<div class="ba-tbl-wrap"><table class="data-tbl sk-tbl sk-facts"><thead><tr><th>Occupation</th><th>Counted postings</th><th>Working hours</th><th>Hybrid</th>' +
    '<th>Pay stated</th><th>Median monthly pay, where stated</th><th>Median days open</th></tr></thead><tbody>' +
    occs.map(function(o){ return row(esc(o), agg(byOcc[o]), o === SK.occ ? 'sk-sel' : ''); }).join('') +
    row('<b>All in view</b>', all, 'ba-total') + '</tbody></table></div>';
}
