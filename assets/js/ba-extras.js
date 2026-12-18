/* ============================================================================
   BA extras: the Validation tab's comparisons with official BA statistics and
   the visa and language signals (drawn as charts on the Insights tab). Every view is built from the sector's counted
   postings (DATA.rows, after the publication rules), so the filters at the top
   of the page do not change them. Official figures come from
   data/official/ba-official-2025.json (scripts/build-official.py).
   Loaded after dashboard.js. Tabs that hold [data-ba-build] hosts are filled
   the first time they are opened.
   ============================================================================ */
var BA_OFFICIAL_URL = 'data/official/ba-official-2025.json?v=20261216-3';
var BA_ACCURACY_URL = 'data/germany/visa-accuracy.json?v=20261216-3';
var _baOfficial = null, _baAccuracy = null;
function baOfficial(){
  if (!_baOfficial) _baOfficial = fetch(BA_OFFICIAL_URL).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); });
  return _baOfficial;
}
function baAccuracy(){
  if (!_baAccuracy) _baAccuracy = fetch(BA_ACCURACY_URL).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  return _baAccuracy;
}

/* ---- small helpers -------------------------------------------------------- */
function baPct(n, d, dp){ return d > 0 ? (n / d * 100).toFixed(dp == null ? 1 : dp) + '%' : '-'; }
function baTable(head, rows, foot){
  return '<div class="ba-tbl-wrap"><table class="data-tbl ba-tbl"><thead><tr>' +
    head.map(function(h){ return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function(r){ return '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' +
      r.cells.map(function(c){ return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
    (foot ? '<tr class="ba-total">' + foot.map(function(c){ return '<td>' + c + '</td>'; }).join('') + '</tr>' : '') +
    '</tbody></table></div>';
}
function baCount(keys){
  var out = {};
  keys.forEach(function(k){ if (k) out[k] = (out[k] || 0) + 1; });
  return out;
}
/* Match score over the categories in `keys`: 100 x (1 - index of dissimilarity) */
function baMatch(dash, off, keys){
  var sd = 0, so = 0;
  keys.forEach(function(k){ sd += dash[k] || 0; so += off[k] || 0; });
  if (!sd || !so || keys.length < 3) return null;
  var diff = 0;
  keys.forEach(function(k){ diff += Math.abs((dash[k] || 0) / sd - (off[k] || 0) / so); });
  return { score: Math.round(100 * (1 - diff / 2)), rho: keys.length < 5 ? null : baSpearman(keys.map(function(k){ return dash[k] || 0; }),
                                                                     keys.map(function(k){ return off[k] || 0; })),
           n: keys.length };
}
function baRanks(v){
  var idx = v.map(function(x, i){ return i; }).sort(function(a, b){ return v[b] - v[a]; });
  var r = new Array(v.length), i = 0;
  while (i < idx.length){
    var j = i; while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++;
    for (var k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}
function baSpearman(a, b){
  var ra = baRanks(a), rb = baRanks(b), n = a.length;
  var ma = ra.reduce(function(s, x){ return s + x; }, 0) / n, mb = rb.reduce(function(s, x){ return s + x; }, 0) / n;
  var c = 0, va = 0, vb = 0;
  for (var i = 0; i < n; i++){ c += (ra[i] - ma) * (rb[i] - mb); va += (ra[i] - ma) * (ra[i] - ma); vb += (rb[i] - mb) * (rb[i] - mb); }
  return (va && vb) ? c / Math.sqrt(va * vb) : null;
}
function baBand(score){
  if (score == null) return '<span class="ba-band ba-na">Not enough data</span>';
  if (score >= 80) return '<span class="ba-band ba-close">Close</span>';
  if (score >= 60) return '<span class="ba-band ba-part">Partial</span>';
  return '<span class="ba-band ba-weak">Weak</span>';
}
function baStateOf(i){ var r = DATA.rows[i]; return r[0] >= 0 ? DATA.lookup.states[r[0]] : ''; }
function baIsco4Of(i){ return DATA.isco4CodeByName[DATA.lookup.isco4[DATA.rows[i][4]]]; }
function baKldb3Of(i){ var k = String(DATA.raw.kldb5[i] || ''); return /^\d{5}$/.test(k) ? k.slice(0, 3) : ''; }

/* ---- Validation: match score ----------------------------------------------- */
function baRenderScore(host, off){
  var n = DATA.rows.length, i, rows = [];
  var isco4 = {}, kldb3 = {}, state = {}, isic2 = {};
  for (i = 0; i < n; i++){
    var c4 = baIsco4Of(i); if (c4) isco4[c4] = (isco4[c4] || 0) + 1;
    var k3 = baKldb3Of(i); if (k3) kldb3[k3] = (kldb3[k3] || 0) + 1;
    var st = baStateOf(i); if (st) state[st] = (state[st] || 0) + 1;
    var w2 = String(DATA.raw.isic2[i] || '').trim(); if (/^\d{2}$/.test(w2)) isic2[w2] = (isic2[w2] || 0) + 1;
  }
  var stock = (off.vacancyStock || {})[APP.sector.id] || {};
  var stockN = {}; Object.keys(stock).forEach(function(k){ stockN[k] = stock[k].n; });
  var apK = {}; Object.keys(off.approvals.byKldb3).forEach(function(k){ apK[k] = off.approvals.byKldb3[k].n; });
  var apW = {}; Object.keys(off.approvals.byWz2).forEach(function(k){ apW[k] = off.approvals.byWz2[k].n; });
  /* Categories that matter in this sector: those holding at least 1% of its counted postings */
  function major(map){ var t = 0; Object.keys(map).forEach(function(k){ t += map[k]; });
    return Object.keys(map).filter(function(k){ return map[k] / t >= 0.01; }); }
  var dims = [
    { what: 'Occupations (ISCO-08, 4 digits)', vs: 'Registered vacancies, June 2026, for the sector\u2019s largest occupations',
      m: baMatch(isco4, stockN, Object.keys(stockN)) },
    { what: 'Occupation groups (KldB 2010, 3 digits)', vs: 'Approvals for non-EU workers, 2025',
      m: baMatch(kldb3, apK, major(kldb3)) },
    { what: 'States', vs: 'Approvals for non-EU workers, 2025 (all occupations)',
      m: baMatch(state, off.approvals.byState, Object.keys(off.approvals.byState)) },
    { what: 'Employer industries (ISIC Rev.4 / WZ 2008, 2 digits)', vs: 'Approvals for non-EU workers, 2025 (all occupations in the industry)',
      m: baMatch(isic2, apW, major(isic2)) }
  ];
  dims.forEach(function(d){
    rows.push({ cells: [ '<b>' + d.what + '</b>', esc(d.vs),
      d.m ? '<b class="ba-score">' + d.m.score + '</b>' : '-',
      d.m && d.m.rho != null ? d.m.rho.toFixed(2) : '-',
      d.m ? d.m.n : '-', baBand(d.m ? d.m.score : null) ] });
  });
  host.innerHTML = baTable(['This dashboard’s mix of', 'Compared with (BA statistics)', 'Match score (0 to 100)',
                            'Rank correlation', 'Categories compared', 'Reading (proposed)'], rows);
}

/* ---- Validation: shortage occupations by state ------------------------------ */
function baRenderShortage(host, off){
  var sh = off.shortage, groups = sh.groups, alias = sh.alias || {};
  var stateToG = {}; groups.forEach(function(g, gi){ g.states.forEach(function(s){ stateToG[s] = gi; }); });
  var acc = groups.map(function(){ return { n: 0, sh: 0, watch: 0, nr: 0, top: {} }; });
  var de = { n: 0, sh: 0, watch: 0, nr: 0, top: {} };
  function score(k3, lvl, gi){
    var t = (sh.byLevel[lvl] || {})[alias[k3] || k3];
    if (!t) return null;
    return gi == null ? t.de : t.groups[gi];
  }
  function add(a, s, k3){
    a.n++;
    if (s == null) a.nr++;
    else if (s >= sh.threshold){ a.sh++; var key = alias[k3] || k3; a.top[key] = (a.top[key] || 0) + 1; }
    else if (s >= sh.watch) a.watch++;
  }
  for (var i = 0; i < DATA.rows.length; i++){
    var k5 = String(DATA.raw.kldb5[i] || ''), k3 = baKldb3Of(i), lvl = k5.charAt(4);
    add(de, k3 ? score(k3, lvl, null) : null, k3);
    var gi = stateToG[baStateOf(i)];
    if (gi != null) add(acc[gi], k3 ? score(k3, lvl, gi) : null, k3);
  }
  function topName(a){
    var k = Object.keys(a.top).sort(function(x, y){ return a.top[y] - a.top[x]; })[0];
    if (!k) return '-';
    var nm = ((sh.byLevel['2'][k] || sh.byLevel['3'][k] || sh.byLevel['4'][k] || {}).name) || '';
    return esc((k === 'Pfl' ? '' : k + ' ') + nm);
  }
  var order = groups.map(function(g, gi){ return gi; }).sort(function(x, y){
    var a = acc[x], b = acc[y];
    return (b.n ? b.sh / b.n : -1) - (a.n ? a.sh / a.n : -1);
  });
  var rows = order.map(function(gi){
    var a = acc[gi];
    return { cells: [esc(groups[gi].name), fmt(a.n), '<b>' + baPct(a.sh, a.n) + '</b>', baPct(a.watch, a.n), baPct(a.nr, a.n), topName(a)] };
  });
  host.innerHTML = baTable(['BA state group', 'Counted postings', 'In a shortage occupation there', 'Under watch', 'Not rated', 'Largest shortage group'],
    rows, ['<b>Germany</b>', fmt(de.n), '<b>' + baPct(de.sh, de.n) + '</b>', baPct(de.watch, de.n), baPct(de.nr, de.n), topName(de)]);
}

/* ---- Validation: approvals for non-EU workers ------------------------------- */
function baRenderApprovals(host, off){
  var ap = off.approvals, n = DATA.rows.length, i;
  var st = {}, k3 = {};
  for (i = 0; i < n; i++){
    var s = baStateOf(i); if (s) st[s] = (st[s] || 0) + 1;
    var k = baKldb3Of(i); if (k) k3[k] = (k3[k] || 0) + 1;
  }
  var stT = 0; Object.keys(st).forEach(function(s){ stT += st[s]; });
  var states = Object.keys(ap.byState).sort(function(a, b){ return ap.byState[b] - ap.byState[a]; });
  var stRows = states.map(function(s){
    var dp = stT ? st[s] / stT * 100 : 0, op = ap.byState[s] / ap.total * 100;
    return { cells: [esc(s), fmt(st[s] || 0), dp.toFixed(1) + '%', fmt(ap.byState[s]), op.toFixed(1) + '%',
                     (dp - op >= 0 ? '+' : '') + (dp - op).toFixed(1)] };
  });
  var kT = 0; Object.keys(k3).forEach(function(k){ kT += k3[k]; });
  /* the sector's 10 largest groups, leaving out any below 1% of its postings */
  var top = Object.keys(k3).filter(function(k){ return k3[k] / kT >= 0.01; })
                           .sort(function(a, b){ return k3[b] - k3[a]; }).slice(0, 10);
  var apTop = 0; top.forEach(function(k){ apTop += (ap.byKldb3[k] || {}).n || 0; });
  var dTop = 0; top.forEach(function(k){ dTop += k3[k]; });
  var kRows = top.map(function(k){
    var o = ap.byKldb3[k] || { name: '', n: 0 };
    return { cells: [esc(k + ' ' + o.name), fmt(k3[k]), baPct(k3[k], dTop), fmt(o.n), baPct(o.n, apTop)] };
  });
  host.innerHTML =
    '<div class="ba-sub">By state: share of this sector’s postings and share of all approvals in Germany (' + fmt(ap.total) + ' in 2025)</div>' +
    baTable(['State', 'Counted postings', 'Share of postings', 'Approvals 2025', 'Share of approvals', 'Gap (points)'], stRows) +
    '<div class="ba-sub">By occupation group: the sector’s largest KldB groups (up to 10, each at least 1% of its postings), with shares taken within those groups</div>' +
    baTable(['Occupation group (KldB 2010)', 'Counted postings', 'Share of postings', 'Approvals 2025', 'Share of approvals'], kRows);
}

/* ---- Visa & Language: signals by occupation -------------------------------- */
function baRenderSignals(host){
  var by = {}, tot = { n: 0, s: 0, v: 0, r: 0, g: 0, lv: {} };
  for (var i = 0; i < DATA.rows.length; i++){
    var c = baIsco4Of(i); if (!c) continue;
    var name = DATA.lookup.isco4[DATA.rows[i][4]];
    var o = by[c] || (by[c] = { name: name, n: 0, s: 0, v: 0, r: 0, g: 0, lv: {} });
    var sampled = DATA.raw.visaFlag[i] !== '';
    [o, tot].forEach(function(a){
      a.n++;
      if (!sampled) return;
      a.s++;
      if (DATA.raw.visaFlag[i] === 'True') a.v++;
      if (DATA.raw.relocFlag[i] === 'True') a.r++;
      var lv = DATA.raw.cefr[i];
      if (lv){ a.g++; var m = /^(A1|A2|B1|B2|C1|C2)/.exec(lv); if (m) a.lv[m[1]] = (a.lv[m[1]] || 0) + 1; }
    });
  }
  function mode(lv){ var k = Object.keys(lv).sort(function(x, y){ return lv[y] - lv[x]; })[0]; return k || '-'; }
  var codes = Object.keys(by).sort(function(a, b){ return by[b].n - by[a].n; }).slice(0, 15);
  var rows = codes.map(function(c){
    var o = by[c], few = o.s < 30;
    return { cls: few ? 'ba-few' : '', cells: [ esc(c + ' ' + o.name), fmt(o.n), fmt(o.s) + (few ? ' <span class="ba-flag">too few</span>' : ''),
      baPct(o.v, o.s), baPct(o.r, o.s), baPct(o.g, o.s), mode(o.lv) ] };
  });
  host.innerHTML = baTable(['Occupation (ISCO-08)', 'Counted postings', 'Sampled (full text)', 'Visa, permit or recognition support',
                            'Relocation help', 'Asks for German', 'Most common level'],
    rows, ['<b>All occupations</b>', fmt(tot.n), fmt(tot.s), baPct(tot.v, tot.s), baPct(tot.r, tot.s), baPct(tot.g, tot.s), mode(tot.lv)]);
}
function baRenderAccuracy(panel){
  var line = panel.querySelector('#ba-acc-line'); if (!line) return;
  baAccuracy().then(function(a){
    if (!a){ line.textContent = 'Not yet measured.'; return; }
    if (a.status !== 'measured'){
      line.textContent = 'Not yet measured. A random sample of ' + fmt(a.sample || 0) + ' postings was drawn on ' + (a.drawn || '-') +
        ' for hand-labelling. Accuracy will be published here once the labels are in.';
      return;
    }
    var parts = (a.signals || []).map(function(s){
      return s.label + ': precision ' + (s.precision * 100).toFixed(0) + '%, recall ' + (s.recall * 100).toFixed(0) + '%';
    });
    if (a.germanLevelAgreement != null) parts.push('German level agrees with the label in ' + (a.germanLevelAgreement * 100).toFixed(0) + '% of postings');
    line.textContent = 'Checked against ' + fmt(a.labelled) + ' hand-labelled postings (' + (a.labelledOn || '') + '). ' + parts.join('. ') + '.';
  });
}

/* ---- entry point: called by showTab() the first time a tab opens ---------- */
function populateBaExtras(panel){
  if (!panel || !DATA) return;
  fitValViz(panel);
  /* GATI x BA labour-market embed: open it on this dashboard's sector */
  panel.querySelectorAll('.val-embed-frame[data-src]').forEach(function(f){
    var q = 'sector=' + encodeURIComponent(APP.sector.id);
    f.src = f.getAttribute('data-src') + '&' + q;
    f.removeAttribute('data-src');
    var open = panel.querySelector('.val-embed-open'); if (open) open.href = 'embeds/ba-labour-market.html?' + q;
  });
  var hosts = panel.querySelectorAll('[data-ba-build]');
  if (!hosts.length) return;
  var needOff = false;
  hosts.forEach(function(h){ if (h.getAttribute('data-ba-build') !== 'signals') needOff = true; });
  hosts.forEach(function(h){ if (h.getAttribute('data-ba-build') === 'signals'){ baRenderSignals(h); baRenderAccuracy(panel); } });
  if (!needOff) return;
  baOfficial().then(function(off){
    hosts.forEach(function(h){
      var kind = h.getAttribute('data-ba-build');
      try {
        if (kind === 'score') baRenderScore(h, off);
        else if (kind === 'shortage') baRenderShortage(h, off);
        else if (kind === 'approvals') baRenderApprovals(h, off);
      } catch (e){ h.innerHTML = '<div class="alert-box">Could not build this view: ' + esc(e.message) + '</div>'; }
    });
  }).catch(function(){
    hosts.forEach(function(h){ if (h.getAttribute('data-ba-build') !== 'signals')
      h.innerHTML = '<div class="alert-box">Could not load the official BA figures.</div>'; });
  });
}

/* ---- Validation: fit the EURES views to the card, and the section jumps ---- */
var VAL_W = 1366, VAL_H = 822, VAL_MAX = 0.82, VAL_MIN = 0.55;
function fitValViz(scope){
  (scope || document).querySelectorAll('.val-stage').forEach(function(stage){
    var body = stage.parentNode, w = body.clientWidth - 36;      /* card padding */
    if (w <= 0) return;                                           /* tab hidden */
    var k = Math.min(VAL_MAX, w / VAL_W), narrow = k < VAL_MIN;
    if (narrow) k = VAL_MIN;
    body.classList.toggle('val-narrow', narrow);
    stage.style.width = Math.round(VAL_W * k) + 'px';
    stage.style.height = Math.round(VAL_H * k) + 'px';
    var f = stage.querySelector('.val-viz'); if (f) f.style.transform = 'scale(' + k.toFixed(4) + ')';
  });
}
var _valFitT;
window.addEventListener('resize', function(){ clearTimeout(_valFitT); _valFitT = setTimeout(function(){ fitValViz(); }, 120); });
document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('.val-jump [data-jump]');
  if (!b) return;
  var t = document.getElementById(b.getAttribute('data-jump'));
  if (!t) return;
  /* land below the sticky header and tab bar, whatever their height */
  var off = 12;
  document.querySelectorAll('header, .tab-nav, #tab-nav').forEach(function(h){
    var cs = getComputedStyle(h);
    if (cs.position === 'sticky' || cs.position === 'fixed') off += h.getBoundingClientRect().height;
  });
  window.scrollTo({ top: window.scrollY + t.getBoundingClientRect().top - off, behavior: 'smooth' });
});

/* The embed reports its height, so its frame never needs an inner scroll bar */
window.addEventListener('message', function(e){
  var d = e.data;
  if (!d || d.type !== 'gati-embed-height' || e.origin !== location.origin) return;
  document.querySelectorAll('.val-embed-frame').forEach(function(f){
    if (f.contentWindow !== e.source) return;
    var h = Math.max(400, Math.ceil(d.height));
    if (Math.abs(h - (parseInt(f.style.height, 10) || 0)) > 2) f.style.height = h + 'px';
  });
});
