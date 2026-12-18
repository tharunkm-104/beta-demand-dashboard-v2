/* ============================================================================
   INSIGHTS tab: the signals beyond "how many and where".
   ----------------------------------------------------------------------------
   Brings together what used to be BA's "BA Indicators" and "Visa & Language"
   tabs, as charts instead of tables:
     • how long jobs take to fill (BA vacancy statistics) and how long the
       postings in view have been open
     • visa, relocation and German-language signals by occupation
     • the German level asked for and the visa wording employers use
     • stated monthly pay by occupation
   Figures from the postings follow the header filters. BA's official figures
   (data/germany/ba-benchmark.json, June 2026) are for the whole sector.
   Text signals exist only for the random sample of postings collected with
   full text, so every such share is "of sampled postings".
   ============================================================================ */
(function(){
  var BENCH_URL = 'data/germany/ba-benchmark.json?v=20261218';
  var ACC_URL = 'data/germany/visa-accuracy.json?v=20261218';
  var KEY = { healthcare:'Healthcare', hospitality:'Hospitality', construction:'Construction', logistics:'Logistics & Transport' };
  var HARD = '#B23A2E', NOT_HARD = '#A9B6B4', NOT_STATED = '#9AA5A3';
  var SIG = { visa:'#0F5B5A', reloc:'#C98A0B', german:'#7D5A76' };
  var MIN_SAMPLE = 30;
  var bench = null, benchP = null, acc = null;

  function loadBench(){
    if (!benchP) benchP = fetch(BENCH_URL).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(j){ bench = j; return j; }, function(){ bench = false; return null; });
    return benchP;
  }
  fetch(ACC_URL).then(function(r){ return r.ok ? r.json() : null; }).then(function(a){ acc = a; }, function(){});

  function host(){ return document.getElementById('tab-insights'); }
  function median(a){ if (!a.length) return null; a = a.slice().sort(function(x, y){ return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function trunc(t, n){ t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function leg(items){ return '<div class="ux-leg">' + items.map(function(i){ return '<span><i style="background:' + i[0] + '"></i>' + i[1] + '</span>'; }).join('') + '</div>'; }

  function card(id, title, sub, opts){
    opts = opts || {};
    return '<div class="card ' + (opts.cls || 'card-t') + '">' +
      '<div class="card-head"' + (opts.exp ? ' data-experimental' : '') + '>' + title + '</div>' +
      '<div class="card-sub">' + sub + '</div>' + (opts.legend || '') +
      '<div class="card-body"><div id="' + id + '"></div></div></div>';
  }

  /* the shell is built once per sector; charts are redrawn on every filter change */
  function shell(){
    var el = host();
    if (el.getAttribute('data-built') === APP.sector.id) return;
    el.setAttribute('data-built', APP.sector.id);
    el.innerHTML =
      '<div class="kpi-row" id="ins-kpis">' +
        '<div class="kpi-card"><div class="kpi-accent" style="background:#B23A2E"></div><div class="kpi-body" id="ins-k1"></div></div>' +
        '<div class="kpi-card"><div class="kpi-accent" style="background:#1A7B7A"></div><div class="kpi-body" id="ins-k2"></div></div>' +
        '<div class="kpi-card"><div class="kpi-accent" style="background:#0F5B5A"></div><div class="kpi-body" id="ins-k3"></div></div>' +
        '<div class="kpi-card"><div class="kpi-accent" style="background:#C98A0B"></div><div class="kpi-body" id="ins-k4"></div></div>' +
      '</div>' +
      '<div class="bento">' +
        card('ins-fill', 'How Long Does It Take to Fill?',
          'Average days a BA registered vacancy took to fill, for the sector&rsquo;s largest occupations. Red marks a hard-to-fill occupation: 60% or more of vacancies open over three months, or a BA shortage score of 2.0 or higher. ' +
          'Source: BA vacancy statistics, June 2026 (rolling 12 months, skilled levels, temporary agencies excluded). The header filters do not apply.',
          { legend: leg([[HARD, 'Hard to fill'], [NOT_HARD, 'Not hard to fill']]) }) +
        card('ins-open', 'How Long Have These Postings Been Open?',
          'Median days each posting had been open on the collection day, for the ten largest occupations in view. BA postings stay listed until filled, so a long time open signals a job that is hard to fill.',
          { cls: 'card-g' }) +
        card('ins-signals', 'Visa, Relocation and German, by Occupation',
          'Share of sampled postings in each occupation that offer visa, permit or recognition support, offer relocation help, or ask for German. Only occupations with at least ' + MIN_SAMPLE + ' sampled postings are shown. ' +
          '<span id="ins-acc">Accuracy not yet measured.</span>',
          { cls: 'card-b span-2', exp: true, legend: leg([[SIG.visa, 'Visa, permit or recognition support'], [SIG.reloc, 'Relocation help'], [SIG.german, 'Asks for German']]) }) +
        card('ins-cefr', 'German Level Asked For',
          'Sampled postings by the German level they name (CEFR). Implied means the wording implies the level, such as &ldquo;verhandlungssicher&rdquo; read as C1. The rest of the sample names no level.',
          { exp: true }) +
        card('ins-visa', 'Visa and Permit Wording',
          'Share of sampled postings that use each kind of visa or work-permit wording. Most German postings say nothing about visas, so low shares are expected.',
          { cls: 'card-g', exp: true }) +
        card('ins-pay', 'Stated Monthly Pay by Occupation',
          'Median of the pay range stated in the posting, in euros per month, for occupations with at least ' + MIN_SAMPLE + ' postings that state pay. Only a minority of postings state pay, so this describes those postings only.',
          { cls: 'card-b span-2' }) +
      '</div>';
  }

  /* ---- figures from the postings in view ----------------------------------- */
  function collect(rows){
    ensureIdx();
    var R = DATA.raw, by = {}, all = { n:0, s:0, v:0, r:0, g:0, lv:{}, tags:{}, days:[], hard:0, open180:0 };
    rows.forEach(function(row){
      var i = _rowToIdx.get(row), occ = row[4] >= 0 ? DATA.lookup.isco4[row[4]] : null;
      if (!occ || occ === 'Unclassified') return;
      var o = by[occ] || (by[occ] = { n:0, s:0, v:0, r:0, g:0, days:[], pay:[] });
      o.n++; all.n++;
      var d = R.daysOpen[i];
      if (d != null){ o.days.push(d); all.days.push(d); if (d > 180) all.open180++; }
      if (R.hard[i]) all.hard++;
      var lo = R.salMin[i], hi = R.salMax[i];
      if (lo && lo >= 500 && lo <= 20000) o.pay.push(hi && hi >= lo && hi <= 25000 ? (lo + hi) / 2 : lo);
      if (R.visaFlag[i] === '') return;          /* not in the full-text sample */
      o.s++; all.s++;
      if (R.visaFlag[i] === 'True'){ o.v++; all.v++; }
      if (R.relocFlag[i] === 'True'){ o.r++; all.r++; }
      var lv = R.cefr[i];
      if (lv){ o.g++; all.g++; all.lv[lv] = (all.lv[lv] || 0) + 1; }
      (R.visaTags[i] || []).forEach(function(t){ all.tags[t] = (all.tags[t] || 0) + 1; });
    });
    return { by: by, all: all };
  }

  function drawFill(){
    var el = document.getElementById('ins-fill'); if (!el) return;
    var s = bench && bench.sectors && bench.sectors[KEY[APP.sector.id]];
    var o4 = s ? (s.occ4 || []).filter(function(d){ return d.days != null; }).slice(0, 10).reverse() : [];
    if (!o4.length){ el.innerHTML = '<p class="chart-empty">BA vacancy durations are not available for this sector.</p>'; return; }
    el.style.height = Math.max(260, o4.length * 34 + 40) + 'px';
    var mx = Math.max.apply(null, o4.map(function(d){ return d.days; }));
    drawChart('ins-fill', [{
      type:'bar', orientation:'h', y:o4.map(function(d){ return trunc(d.title, 30); }), x:o4.map(function(d){ return d.days; }),
      marker:{ color:o4.map(function(d){ return d.hard ? HARD : NOT_HARD; }) },
      text:o4.map(function(d){ return Math.round(d.days) + ' days'; }), textposition:'outside', cliponaxis:false, textfont:{ size:12, color:PAL.mid },
      customdata:o4.map(function(d){ return [d.title, Math.round(d.gt3), d.upv != null ? d.upv : 'n/a', d.hard ? 'Hard to fill' : 'Not hard to fill']; }),
      hovertemplate:'<b>%{customdata[0]}</b><br>%{x:.0f} days to fill<br>%{customdata[1]}% of vacancies open over 3 months<br>%{customdata[2]} unemployed per vacancy<br>%{customdata[3]}<extra></extra>'
    }], { xaxis:axV({ showticklabels:false, range:[0, mx * 1.3] }), yaxis:axC(), margin:{ l:8, r:20, t:6, b:6 } },
    { title:'Days to fill a BA vacancy', cols:['Occupation','Days to fill','Open over 3 months (%)','Unemployed per vacancy','Hard to fill'],
      rows:o4.slice().reverse().map(function(d){ return [d.title, d.days, d.gt3, d.upv, d.hard ? 'Yes' : 'No']; }) });
  }

  function drawOpen(C){
    var items = Object.keys(C.by).map(function(k){ return { label:k, n:C.by[k].n, med:median(C.by[k].days) }; })
      .filter(function(d){ return d.med != null && d.n >= MIN_SAMPLE; })
      .sort(function(a, b){ return b.n - a.n; }).slice(0, 10)
      .sort(function(a, b){ return a.med - b.med; });
    var el = document.getElementById('ins-open'); if (!el) return;
    if (!items.length){ el.innerHTML = '<p class="chart-empty">There is no data for this selection.</p>'; return; }
    el.style.height = Math.max(260, items.length * 34 + 40) + 'px';
    var mx = Math.max.apply(null, items.map(function(d){ return d.med; }));
    drawChart('ins-open', [{
      type:'bar', orientation:'h', y:items.map(function(d){ return trunc(d.label, 30); }), x:items.map(function(d){ return d.med; }),
      marker:{ color:PAL.teal }, text:items.map(function(d){ return Math.round(d.med) + ' days'; }), textposition:'outside', cliponaxis:false, textfont:{ size:12, color:PAL.mid },
      customdata:items.map(function(d){ return [d.label, d.n]; }),
      hovertemplate:'<b>%{customdata[0]}</b><br>Median %{x:.0f} days open<br>%{customdata[1]:,} postings<extra></extra>'
    }], { xaxis:axV({ showticklabels:false, range:[0, mx * 1.3] }), yaxis:axC(), margin:{ l:8, r:20, t:6, b:6 } },
    { title:'Median days open', cols:['Occupation','Median days open','Postings'], rows:items.slice().reverse().map(function(d){ return [d.label, d.med, d.n]; }) });
  }

  function drawSignals(C){
    var el = document.getElementById('ins-signals'); if (!el) return;
    var occ = Object.keys(C.by).filter(function(k){ return C.by[k].s >= MIN_SAMPLE; })
      .sort(function(a, b){ return C.by[b].s - C.by[a].s; }).slice(0, 10).reverse();
    if (!occ.length){ el.innerHTML = '<p class="chart-empty">Fewer than ' + MIN_SAMPLE + ' sampled postings in every occupation for this selection.</p>'; return; }
    el.style.height = Math.max(300, occ.length * 52 + 50) + 'px';
    var sh = function(k, f){ return occ.map(function(o){ var x = C.by[o]; return x.s ? +(x[f] / x.s * 100).toFixed(1) : 0; }); };
    var labels = occ.map(function(o){ return trunc(o, 32); });
    function tr(name, f, col){
      var v = sh(name, f);
      return { type:'bar', orientation:'h', name:name, y:labels, x:v, marker:{ color:col },
        text:v.map(function(x){ return x ? x.toFixed(1) + '%' : ''; }), textposition:'outside', cliponaxis:false, textfont:{ size:11, color:PAL.mid },
        customdata:occ.map(function(o){ return [o, C.by[o].s]; }),
        hovertemplate:'<b>%{customdata[0]}</b><br>' + name + ': %{x:.1f}% of %{customdata[1]:,} sampled postings<extra></extra>' };
    }
    var traces = [tr('Asks for German', 'g', SIG.german), tr('Relocation help', 'r', SIG.reloc), tr('Visa, permit or recognition support', 'v', SIG.visa)];
    var mx = Math.max.apply(null, traces.reduce(function(a, t){ return a.concat(t.x); }, [1]));
    drawChart('ins-signals', traces, { barmode:'group', bargap:0.25, xaxis:axV({ showticklabels:false, range:[0, mx * 1.2] }), yaxis:axC(), margin:{ l:8, r:30, t:6, b:6 } },
      { title:'Visa, relocation and German by occupation', cols:['Occupation','Sampled postings','Visa support (%)','Relocation help (%)','Asks for German (%)'],
        rows:occ.slice().reverse().map(function(o){ var x = C.by[o]; return [o, x.s, +(x.v / x.s * 100).toFixed(1), +(x.r / x.s * 100).toFixed(1), +(x.g / x.s * 100).toFixed(1)]; }) });
  }

  function drawCefr(C){
    var el = document.getElementById('ins-cefr'); if (!el) return;
    var a = C.all, order = ['A1','A2','B1','B2','C1','C2'], items = [];
    order.forEach(function(l){
      var st = a.lv[l] || 0, im = a.lv[l + ' (implied)'] || 0;
      if (st) items.push({ label:'German ' + l, count:st, color:CEFR_COL[l] });
      if (im) items.push({ label:'German ' + l + ' (implied)', count:im, color:CEFR_COL[l] });
    });
    var ns = a.lv['German required, level not stated'] || 0;
    if (ns) items.push({ label:'German asked, no level', count:ns, color:NOT_STATED });
    if (!a.s){ el.innerHTML = '<p class="chart-empty">No sampled postings in this selection.</p>'; return; }
    /* keep the reading order A1 to C2 from top to bottom */
    var s = items.slice().reverse();
    el.style.height = Math.max(200, s.length * 30 + 40) + 'px';
    var vals = s.map(function(d){ return +(d.count / a.s * 100).toFixed(1); });
    drawChart('ins-cefr', [{
      type:'bar', orientation:'h', y:s.map(function(d){ return d.label; }), x:vals,
      marker:{ color:s.map(function(d){ return d.color; }), pattern:{ shape:s.map(function(d){ return /implied/.test(d.label) ? '/' : ''; }), fgcolor:'rgba(255,255,255,.75)', size:6, solidity:0.35 } },
      text:vals.map(function(v){ return v.toFixed(1) + '%'; }), textposition:'outside', cliponaxis:false, textfont:{ size:12, color:PAL.mid },
      customdata:s.map(function(d){ return [d.label, d.count, a.s]; }),
      hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[1]:,} of %{customdata[2]:,} sampled postings (%{x:.1f}%)<extra></extra>'
    }], { xaxis:axV({ showticklabels:false, range:[0, Math.max.apply(null, vals.concat([1])) * 1.3] }), yaxis:axC(), margin:{ l:8, r:20, t:6, b:6 } },
    { title:'German level asked for', cols:['Level','Sampled postings','Share of sample (%)'], rows:items.map(function(d){ return [d.label, d.count, +(d.count / a.s * 100).toFixed(1)]; }) });
  }

  function drawVisa(C){
    var el = document.getElementById('ins-visa'); if (!el) return;
    var a = C.all;
    var items = Object.keys(a.tags).map(function(k){ return { label:k, count:a.tags[k], color:/support offered/i.test(k) ? SIG.visa : PAL.slate }; })
      .sort(function(x, y){ return y.count - x.count; }).slice(0, 8);
    if (!a.s || !items.length){ el.innerHTML = '<p class="chart-empty">No visa or permit wording in the sampled postings for this selection.</p>'; return; }
    hBar('ins-visa', items, { total:a.s, wrap:34, ofWhat:'sampled postings', title:'Visa and permit wording', minH:180 });
  }

  function drawPay(C){
    var el = document.getElementById('ins-pay'); if (!el) return;
    var items = Object.keys(C.by).map(function(k){ return { label:k, n:C.by[k].pay.length, med:median(C.by[k].pay) }; })
      .filter(function(d){ return d.n >= MIN_SAMPLE; })
      .sort(function(a, b){ return b.n - a.n; }).slice(0, 10)
      .sort(function(a, b){ return a.med - b.med; });
    if (!items.length){ el.innerHTML = '<p class="chart-empty">Too few postings state pay in this selection.</p>'; return; }
    el.style.height = Math.max(260, items.length * 34 + 40) + 'px';
    var mx = Math.max.apply(null, items.map(function(d){ return d.med; }));
    drawChart('ins-pay', [{
      type:'bar', orientation:'h', y:items.map(function(d){ return trunc(d.label, 34); }), x:items.map(function(d){ return Math.round(d.med); }),
      marker:{ color:PAL.gold }, text:items.map(function(d){ return '€' + fmt(Math.round(d.med / 10) * 10); }), textposition:'outside', cliponaxis:false, textfont:{ size:12, color:PAL.mid },
      customdata:items.map(function(d){ return [d.label, d.n]; }),
      hovertemplate:'<b>%{customdata[0]}</b><br>Median €%{x:,} a month<br>%{customdata[1]:,} postings state pay<extra></extra>'
    }], { xaxis:axV({ showticklabels:false, range:[0, mx * 1.25] }), yaxis:axC(), margin:{ l:8, r:20, t:6, b:6 } },
    { title:'Stated monthly pay', cols:['Occupation','Median EUR per month','Postings stating pay'], rows:items.slice().reverse().map(function(d){ return [d.label, Math.round(d.med), d.n]; }) });
  }

  function drawKpis(C){
    var a = C.all, s = bench && bench.sectors && bench.sectors[KEY[APP.sector.id]];
    var med = median(a.days);
    kpi('ins-k1', med != null ? Math.round(med) + ' days' : '-', 'Median Time Open', pct(a.open180, a.n) + '% of postings open over 180 days');
    kpi('ins-k2', pct(a.hard, a.n) + '%', 'In BA Hard-to-Fill Jobs', fmt(a.hard) + ' postings flagged by the BA as hard to fill');
    kpi('ins-k3', a.s ? pct(a.v, a.s) + '%' : '-', 'Offer Visa Support', a.s ? 'Of ' + fmt(a.s) + ' sampled postings; ' + pct(a.r, a.s) + '% offer relocation help' : 'No sampled postings in view');
    kpi('ins-k4', s && s.ba_jun ? (s.unemp / s.ba_jun).toFixed(1) : '-', 'Unemployed per BA Vacancy',
      s && s.ba_jun ? 'June 2026, whole sector. Lower means a tighter market' : 'Not available for this sector');
  }

  function drawAcc(){
    var el = document.getElementById('ins-acc'); if (!el) return;
    if (!acc || acc.status !== 'measured'){
      el.textContent = 'Accuracy is being measured' + (acc && acc.sample ? ' against ' + fmt(acc.sample) + ' hand-labelled postings' : '') + '.';
      return;
    }
    el.textContent = 'Checked against ' + fmt(acc.labelled) + ' hand-labelled postings: ' + (acc.signals || []).map(function(x){
      return x.label + ' precision ' + Math.round(x.precision * 100) + '%, recall ' + Math.round(x.recall * 100) + '%';
    }).join('; ') + '.';
  }

  window.renderInsights = function(rows){
    if (!host() || !DATA) return;
    rows = rows || getRows();
    shell();
    var C = collect(rows);
    drawKpis(C); drawOpen(C); drawSignals(C); drawCefr(C); drawVisa(C); drawPay(C); drawAcc();
    if (bench === null) loadBench().then(function(){ if (APP.activeTab === 'insights'){ drawFill(); drawKpis(C); } });
    else drawFill();
  };
})();
