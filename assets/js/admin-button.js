/* ============================================================================
   Admin button, top right of every page (germany.html, index.html, dashboard).
     signed out  ->  "Admin"     opens admin.html, then comes back to this page
     signed in   ->  "Sign out"  ends the session (DELETE api/session) and reloads
   The role comes from assets/js/access.js when the page loads it, otherwise
   from GET api/session. Any failure means "signed out".
   Mount point: any element with id="admin-slot".
   ============================================================================ */
(function () {
  var slot = document.getElementById('admin-slot');
  if (!slot) return;

  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';

  function here() {
    var p = location.pathname.split('/').pop() || 'germany.html';
    return p + location.search;
  }

  function paint(role) {
    if (role === 'admin') {
      slot.innerHTML = '<button type="button" class="admin-btn is-in" title="You are signed in to the internal view">' +
        ICON + '<span>Sign out</span></button>';
      slot.firstChild.addEventListener('click', function () {
        var b = slot.firstChild; b.disabled = true; b.lastChild.textContent = 'Signing out…';
        var go = function () {
          /* drop a local ?view=admin preview too */
          var u = new URL(location.href); u.searchParams.delete('view'); location.replace(u.toString());
        };
        fetch('api/session', { method: 'DELETE', credentials: 'same-origin' }).then(go, go);
      });
    } else {
      slot.innerHTML = '<a class="admin-btn" href="admin.html?next=' + encodeURIComponent(here()) + '" title="Sign in to the internal view (GATI team)">' +
        ICON + '<span>Admin</span></a>';
    }
  }

  paint('public');
  if (typeof GATI_ACCESS !== 'undefined') { GATI_ACCESS.ready.then(paint, function () {}); return; }
  if (location.protocol === 'file:') return;
  fetch('api/session', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.role) paint(j.role); })
    .catch(function () {});
})();
