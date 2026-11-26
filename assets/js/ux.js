/* UX layer: five core tabs, shorter text, progress bars, accessibility hooks, Data Explorer filters. */
(function(){
  var nav = document.getElementById('tab-nav'); if (!nav) return;
  /* skip link */
  var sk = document.createElement('a'); sk.className='ux-skip'; sk.href='#tab-overview'; sk.textContent='Skip to content';
  document.body.insertBefore(sk, document.body.firstChild);

  /* ---- BA Check tab (content drawn by benchmark.js) ---- */
  var host = document.getElementById('static-tabs');
  var ba = document.createElement('section'); ba.id='tab-ba'; ba.className='tab-panel'; ba.hidden=false;
  host.parentNode.insertBefore(ba, host);
  var bab = document.createElement('button'); bab.className='tab-btn'; bab.setAttribute('data-tab','ba'); bab.textContent='BA Check';
  bab.onclick=function(){ showTab('ba', bab); }; nav.appendChild(bab);

  /* ---- tab order, names, About & Methods set apart; Visa folded into Requirements ---- */
  var LABEL = { 'Qualifications & Skills':'Requirements', 'About & Methods':'About & Methods' };
  var ORDER = ['Overview','Analysis','Regional Map','Occupations & Employers','Requirements','BA Check','Data Explorer','About & Methods'];
  function tidyNav(){
    var btns = [].slice.call(nav.querySelectorAll('.tab-btn'));
    btns.forEach(function(b){
      var t = b.textContent.trim();
      if (LABEL[t]) b.textContent = LABEL[t];
      if (/^visa/i.test(t)) { b.hidden = true; b.setAttribute('aria-hidden','true'); }
      if (/^about/i.test(t)) b.classList.add('tab-about');
    });
    var vis = btns.filter(function(b){ return !b.hidden; });
    vis.sort(function(a,c){ return ORDER.indexOf(a.textContent.trim()) - ORDER.indexOf(c.textContent.trim()); });
    var cur = [].slice.call(nav.querySelectorAll('.tab-btn')).filter(function(b){ return !b.hidden; });
    if (vis.some(function(b,i){ return cur[i] !== b; })) vis.forEach(function(b){ nav.appendChild(b); });
    /* start the heavy text scan early: on hover or touch of Requirements */
    btns.forEach(function(b){
      if (b.textContent.trim()==='Requirements' && !b._pf){ b._pf=1;
        ['pointerenter','touchstart','focus'].forEach(function(ev){ b.addEventListener(ev, prefetch, {passive:true, once:true}); }); }
    });
  }
  function prefetch(){
    try { if (window.DATA && window.REQX && !DATA._reqx && !DATA._reqxQ) REQX.run(DATA, ensureIdx, _rowToIdx, function(){}, function(){}); } catch(e){}
  }
  new MutationObserver(tidyNav).observe(nav,{childList:true}); tidyNav();

  /* Visa panel content becomes the second half of Requirements (one tab, fewer clicks) */
  function mergeVisa(){
    var q = document.getElementById('tab-quals'), v = document.getElementById('tab-visa');
    if (!q || !v || q._merged) return;
    if (!q.querySelector('#quals-extract') || !v.querySelector('#visa-extract')) return;   /* not loaded yet */
    q._merged = true;
    var h = document.createElement('h2'); h.id='visa-anchor'; h.textContent='Visa and relocation signals';
    h.style.cssText='font-size:18px;margin:28px 0 8px;color:#08403F';
    q.appendChild(h);
    while (v.firstChild) q.appendChild(v.firstChild);
    if (v.getAttribute('data-needs-visa')==='1'){ v.removeAttribute('data-needs-visa'); q.setAttribute('data-needs-visa','1'); }
    v.remove();
  }
  new MutationObserver(mergeVisa).observe(document.getElementById('static-tabs'),{childList:true,subtree:true});

  /* ---- progress bars for the text scan ---- */
  window.uxProgress = function(host, pct){
    if (!host) return;
    var bar = host.querySelector('.ux-progress');
    if (!bar){
      var first = host.firstElementChild; if (!first || first.classList.contains('data-tbl')) return;
      bar = document.createElement('div'); bar.className='ux-progress det'; bar.setAttribute('role','progressbar'); bar.setAttribute('aria-valuemin','0'); bar.setAttribute('aria-valuemax','100');
      bar.innerHTML='<i></i>'; host.insertBefore(bar, host.firstChild);
      var l = document.createElement('div'); l.className='ux-progress-lbl'; l.id='ux-pl-'+Math.random().toString(36).slice(2,7); host.insertBefore(l, bar.nextSibling);
    }
    bar.setAttribute('aria-valuenow', pct); bar.firstChild.style.width = pct+'%';
    var lbl = bar.nextSibling; if (lbl && lbl.className==='ux-progress-lbl') lbl.textContent = 'Reading postings… '+pct+'%';
  };
  /* data load: animate until the dashboard appears (status card is removed by initDashboard) */

  /* ---- shorter text: keep the first sentence, fold the rest behind "More" ---- */
  function fold(n){
    n.setAttribute('data-ux','1');
    var txt = n.textContent || ''; if (txt.length < 130 || n.querySelector('table,select,input,canvas,.js-plotly-plot')) return;
    /* only fold plain-text nodes: skip when the node has structure we would break */
    if (n.children.length > 2 && !/^(B|STRONG|CODE|EM|I|A)$/.test(n.children[0].tagName)) return;
    var html = n.innerHTML, m = html.match(/^(.*?[.!?])(\s+)(?=[A-Z<])/s);
    if (!m || html.length - m[1].length < 60) return;
    var rest = html.slice(m[0].length);
    n.innerHTML = m[1] + ' <details class="ux-more"><summary>More</summary><div>' + rest + '</div></details>';
  }
  function collapse(){
    document.querySelectorAll('.card-sub:not([data-ux]),.note-box:not([data-ux]),.insight-box:not([data-ux])').forEach(fold);
    document.querySelectorAll('[id^="chart-"],[id^="tier-"],[id^="rc-"],#geo-map,#ov-region-pareto').forEach(function(el){
      if (el.getAttribute('role')) return;
      var card = el.closest('.card'), h = card && card.querySelector('.card-head');
      el.setAttribute('role','img'); el.setAttribute('aria-label', h ? h.textContent.trim() : 'Chart');
    });
  }
  var t; new MutationObserver(function(){ clearTimeout(t); t=setTimeout(collapse,200); }).observe(document.body,{childList:true,subtree:true}); collapse();

  /* ---- Data Explorer filters: occupation, employer category, full time vs part-time ---- */
  window.EXP_F = { occ:'', cat:'', type:'' };
  window.buildExplorerFilters = function(){
    var anchor = document.getElementById('explorer-full'); if (!anchor || document.getElementById('exp-filters') || !window.DATA || !DATA.raw) return;
    function uniq(a){ return Array.from(new Set(a.filter(Boolean))).sort(); }
    function sel(key,label,vals){
      var s = document.createElement('select'); s.setAttribute('aria-label', label);
      s.innerHTML = '<option value="">'+label+'</option>' + vals.map(function(v){ return '<option>'+String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>'; }).join('');
      s.onchange = function(){ EXP_F[key]=s.value; EXP_PAGE=0; renderFullTable(); };
      return s;
    }
    var w = document.createElement('div'); w.className='ux-filters'; w.id='exp-filters';
    w.appendChild(sel('occ','All occupations', uniq(DATA.lookup.isco4||[]).filter(function(x){return x!=='Unclassified';})));
    w.appendChild(sel('cat','All employer categories', uniq(DATA.raw.empCat).filter(function(x){ return !/^not specified$/i.test(x); })));
    w.appendChild(sel('type','Full time vs Part-time', uniq(DATA.lookup.empTypes||[])));
    var reset = document.createElement('button'); reset.type='button'; reset.textContent='Clear filters'; reset.className='ux-clear';
    reset.style.cssText='min-height:40px;padding:4px 12px;border:1px solid #6B8A87;border-radius:6px;background:#fff;cursor:pointer;font-size:13px';
    reset.onclick=function(){ EXP_F.occ=EXP_F.cat=EXP_F.type=''; w.querySelectorAll('select').forEach(function(s){ s.value=''; }); EXP_PAGE=0; renderFullTable(); };
    w.appendChild(reset);
    anchor.parentNode.insertBefore(w, anchor);
  };
})();
