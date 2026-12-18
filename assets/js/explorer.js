/* ============================================================================
   DATA EXPLORER (internal view only: data-feature="tab.explorer")
   ----------------------------------------------------------------------------
   The posting-level rows behind every chart, for quality checks. It reads only
   what the public BA files carry (no posting text, employer names or links):
   title, German title, dates, place, occupation, employer sector, BA skill
   level, days open, stated pay, German level and the visa, relocation and
   hard-to-fill flags. The header filters apply, plus the search box and the
   three selectors here. 50 rows a page; "Download CSV" exports the filtered set.
   ============================================================================ */
var EXP = { page: 0, ps: 50, q: '', occ: '', cat: '', skill: '', sortKey: '', sortDir: 1 };

var EXP_COLS = [
  { k: 'title',  h: 'Job title',             w: 220 },
  { k: 'de',     h: 'German title',          w: 200 },
  { k: 'date',   h: 'First published',       w: 110 },
  { k: 'days',   h: 'Days open',             w: 80,  num: true },
  { k: 'state',  h: 'State',                 w: 130 },
  { k: 'city',   h: 'Town',                  w: 130 },
  { k: 'occ',    h: 'Occupation (ISCO-4)',   w: 190 },
  { k: 'kldb',   h: 'BA occupation (KldB)',  w: 100 },
  { k: 'skill',  h: 'Skill level',           w: 110 },
  { k: 'cat',    h: 'Employer sector',       w: 170 },
  { k: 'adv',    h: 'Placed by',             w: 130 },
  { k: 'emp',    h: 'Working hours',         w: 120 },
  { k: 'pay',    h: 'Stated pay (EUR/month)', w: 130 },
  { k: 'cefr',   h: 'German level',          w: 110 },
  { k: 'visa',   h: 'Visa support',          w: 90 },
  { k: 'reloc',  h: 'Relocation help',       w: 100 },
  { k: 'hard',   h: 'BA hard to fill',       w: 100 }
];

function expRows(){
  ensureIdx();
  var R = DATA.raw, L = DATA.lookup;
  var flag = function(v){ return v === 'True' ? 'Yes' : v === 'False' ? 'No' : ''; };
  return getRows().map(function(r){
    var i = _rowToIdx.get(r);
    var lo = R.salMin[i], hi = R.salMax[i];
    return {
      title: R.title[i] || '', de: R.titleDE[i] || '', date: String(R.date[i] || '').slice(0, 10),
      days: R.daysOpen[i], state: r[0] >= 0 ? L.states[r[0]] : '', city: R.city[i] || '',
      occ: r[4] >= 0 ? L.isco4[r[4]] : '', kldb: R.kldb5[i] || '', skill: R.skill[i] || '',
      cat: r[1] >= 0 ? L.isic[r[1]] : '', adv: advertiserOf(R.empCat[i] || ''), emp: L.empTypes[r[5]] || '',
      pay: lo ? (hi && hi !== lo ? Math.round(lo) + ' to ' + Math.round(hi) : String(Math.round(lo))) : '',
      payN: lo || 0,
      cefr: R.cefr[i] || '', visa: flag(R.visaFlag[i]), reloc: flag(R.relocFlag[i]), hard: R.hard[i] ? 'Yes' : 'No'
    };
  });
}

function expFiltered(){
  var q = EXP.q;
  var out = expRows().filter(function(d){
    if (EXP.occ && d.occ !== EXP.occ) return false;
    if (EXP.cat && d.cat !== EXP.cat) return false;
    if (EXP.skill && d.skill !== EXP.skill) return false;
    if (q && (d.title + ' ' + d.de + ' ' + d.city + ' ' + d.state + ' ' + d.occ + ' ' + d.cat).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  if (EXP.sortKey){
    var k = EXP.sortKey === 'pay' ? 'payN' : EXP.sortKey, dir = EXP.sortDir;
    out.sort(function(a, b){
      var x = a[k], y = b[k];
      if (x == null || x === '') return 1; if (y == null || y === '') return -1;
      return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  return out;
}

function expBuildControls(){
  var host = document.getElementById('exp-controls');
  if (!host || host.getAttribute('data-built') === APP.sector.id) return;
  host.setAttribute('data-built', APP.sector.id);
  function uniq(a){ return Array.from(new Set(a.filter(Boolean))).sort(); }
  function sel(key, label, vals){
    return '<select data-exp="' + key + '" aria-label="' + esc(label) + '"><option value="">' + esc(label) + '</option>' +
      vals.map(function(v){ return '<option>' + esc(v) + '</option>'; }).join('') + '</select>';
  }
  host.innerHTML =
    '<input id="exp-search" type="search" placeholder="Search title, town, state, occupation" aria-label="Search postings">' +
    sel('occ', 'All occupations', uniq(DATA.lookup.isco4).filter(function(x){ return x !== 'Unclassified'; })) +
    sel('cat', 'All employer sectors', uniq(DATA.lookup.isic)) +
    sel('skill', 'All skill levels', uniq(DATA.raw.skill)) +
    '<button type="button" class="ux-clear" id="exp-clear">Clear</button>' +
    '<button type="button" class="ux-clear" id="exp-csv">Download CSV</button>';
  var t;
  host.querySelector('#exp-search').addEventListener('input', function(e){
    clearTimeout(t); var v = e.target.value.toLowerCase();
    t = setTimeout(function(){ EXP.q = v; EXP.page = 0; renderExplorer(); }, 200);
  });
  host.querySelectorAll('select[data-exp]').forEach(function(s){
    s.addEventListener('change', function(){ EXP[s.getAttribute('data-exp')] = s.value; EXP.page = 0; renderExplorer(); });
  });
  host.querySelector('#exp-clear').addEventListener('click', function(){
    EXP.q = EXP.occ = EXP.cat = EXP.skill = ''; EXP.page = 0;
    host.querySelector('#exp-search').value = '';
    host.querySelectorAll('select').forEach(function(s){ s.value = ''; });
    renderExplorer();
  });
  host.querySelector('#exp-csv').addEventListener('click', expDownload);
}

function renderExplorer(){
  var tbl = document.getElementById('explorer-full');
  if (!tbl || !DATA) return;
  expBuildControls();
  var rows = expFiltered(), total = rows.length, pages = Math.max(1, Math.ceil(total / EXP.ps));
  EXP.page = Math.min(EXP.page, pages - 1);
  var page = rows.slice(EXP.page * EXP.ps, (EXP.page + 1) * EXP.ps);
  var h = '<table class="data-tbl exp-tbl"><thead><tr><th class="num">#</th>' +
    EXP_COLS.map(function(c){
      var on = EXP.sortKey === c.k, arrow = on ? (EXP.sortDir > 0 ? ' ▲' : ' ▼') : '';
      return '<th style="min-width:' + c.w + 'px"><button type="button" class="exp-sort" data-k="' + c.k + '">' + esc(c.h) + arrow + '</button></th>';
    }).join('') + '</tr></thead><tbody>';
  page.forEach(function(d, i){
    h += '<tr><td class="num">' + (EXP.page * EXP.ps + i + 1) + '</td>' +
      EXP_COLS.map(function(c){
        var v = d[c.k]; v = (v == null ? '' : v);
        return '<td' + (c.num ? ' class="num"' : '') + '>' + (c.k === 'title' ? '<b>' + esc(v) + '</b>' : esc(v)) + '</td>';
      }).join('') + '</tr>';
  });
  tbl.innerHTML = total ? h + '</tbody></table>' : '<p class="chart-empty">No postings match this selection.</p>';
  tbl.querySelectorAll('.exp-sort').forEach(function(b){
    b.addEventListener('click', function(){
      var k = b.getAttribute('data-k');
      if (EXP.sortKey === k) EXP.sortDir = -EXP.sortDir; else { EXP.sortKey = k; EXP.sortDir = 1; }
      renderExplorer();
    });
  });

  var nav = document.getElementById('explorer-nav');
  nav.innerHTML =
    '<button type="button" class="ux-clear" data-p="-1"' + (EXP.page === 0 ? ' disabled' : '') + '>Previous</button>' +
    '<span>Page <b>' + (EXP.page + 1) + '</b> of ' + fmt(pages) + ' &middot; ' + fmt(total) + ' postings</span>' +
    '<button type="button" class="ux-clear" data-p="1"' + (EXP.page >= pages - 1 ? ' disabled' : '') + '>Next</button>';
  nav.querySelectorAll('[data-p]').forEach(function(b){
    b.addEventListener('click', function(){ EXP.page += +b.getAttribute('data-p'); renderExplorer(); });
  });
}

function expDownload(){
  var rows = expFiltered();
  var q = function(v){ v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var csv = EXP_COLS.map(function(c){ return q(c.h); }).join(',') + '\n' +
    rows.map(function(d){ return EXP_COLS.map(function(c){ return q(d[c.k]); }).join(','); }).join('\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'gati-' + APP.sector.id + '-postings.csv';
  document.body.appendChild(a); a.click(); a.remove();
}
