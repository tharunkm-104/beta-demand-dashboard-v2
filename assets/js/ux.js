/* UX layer: skip link, shorter text ("More" folds), and screen-reader labels for charts.
   Tabs are declared in dashboard.html (and About & Methods by dashboard.js), so
   nothing here re-orders or renames them any more. */
(function(){
  var nav = document.getElementById('tab-nav'); if (!nav) return;
  /* skip link */
  var sk = document.createElement('a'); sk.className='ux-skip'; sk.href='#tab-overview'; sk.textContent='Skip to content';
  document.body.insertBefore(sk, document.body.firstChild);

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
    document.querySelectorAll('[id^="chart-"],[id^="tier-"],[id^="rc-"],[id^="req-"][id$="-chart"],[id^="visa-"][id$="-chart"],#geo-map,#ov-region-pareto').forEach(function(el){
      if (el.getAttribute('role')) return;
      var card = el.closest('.card'), h = card && card.querySelector('.card-head');
      el.setAttribute('role','img'); el.setAttribute('aria-label', h ? h.textContent.trim() : 'Chart');
    });
  }
  var t; new MutationObserver(function(){ clearTimeout(t); t=setTimeout(collapse,200); }).observe(document.body,{childList:true,subtree:true}); collapse();
})();
