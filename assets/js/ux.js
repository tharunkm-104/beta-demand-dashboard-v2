/* UX layer: a skip link and screen-reader labels for charts. Long notes are
   folded behind the "i" buttons by dashboard.js (initCardNotes/initBoxNotes). */
(function(){
  if (!document.getElementById('tab-nav')) return;
  var sk = document.createElement('a'); sk.className = 'ux-skip'; sk.href = '#tab-overview'; sk.textContent = 'Skip to content';
  document.body.insertBefore(sk, document.body.firstChild);
  function label(){
    document.querySelectorAll('.card .card-body > div[id], #geo-map').forEach(function(el){
      if (el.getAttribute('role') || el.querySelector('table')) return;
      var card = el.closest('.card'), h = card && card.querySelector('.card-head');
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', h ? h.textContent.trim() : 'Chart');
    });
  }
  var t; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(label, 300); }).observe(document.body, { childList:true, subtree:true });
  label();
})();
