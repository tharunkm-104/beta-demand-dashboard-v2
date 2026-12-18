/* ============================================================================
   ACCESS LAYER - public view vs internal (admin) view.
   ----------------------------------------------------------------------------
   Every audience-dependent part of the dashboard is declared as a FEATURE
   below and tagged in the HTML with data-feature="<name>". At start-up the
   viewer's role is resolved once, then every element whose feature that role
   may not see is removed from the page (not just hidden), and the code asks
   GATI_ACCESS.can('<feature>') before doing role-specific work.

   Moving something between audiences is therefore a one-line change in
   FEATURES; no page or chart code needs to be touched.

   HOW THE ROLE IS RESOLVED (first match wins)
     1. ?view=public           always shows the public view (handy for admins
                               checking what visitors see).
     2. ?view=admin            only on localhost / file:// - a developer preview
                               that needs no server.
     3. GET /api/session       the server's answer ({ role: "admin" | "public" }).
                               See api/session.js: it reads a signed, HttpOnly
                               cookie set after signing in on admin.html.
     4. otherwise              "public". No server, a slow server, or any error
                               all fall back to the public view.

   IMPORTANT: this decides what the page SHOWS. It is not data protection: the
   CSV files under /data are static files anyone can download. To keep data
   internal, serve it from an API route that checks the same session cookie
   (see README, "Public vs internal view").
   ============================================================================ */

var GATI_ACCESS = (function () {
  var ROLES = ['public', 'admin'];

  /* feature -> roles allowed to see it */
  var FEATURES = {
    /* core tabs: everyone */
    'tab.overview':      ['public', 'admin'],
    'tab.analysis':      ['public', 'admin'],
    'tab.regional':      ['public', 'admin'],
    'tab.classify':      ['public', 'admin'],
    'tab.skills':        ['public', 'admin'],
    'tab.insights':      ['public', 'admin'],

    /* internal only */
    'tab.validation':    ['admin'],   /* EURES embeds and the BA statistics comparisons */
    'tab.explorer':      ['admin'],   /* posting-level Data Explorer */
    'tab.requirements':  ['admin'],   /* India-Germany qualification guides */
    'notes.methods':     ['admin'],   /* Methods fold in the Data notes */
    'diagnostics.setup': ['admin'],   /* developer error details, build instructions */
    'badge.internal':    ['admin']    /* "Internal view" marker in the header */
  };

  var role = 'public';
  var SESSION_URL = 'api/session';
  var TIMEOUT_MS = 2000;

  function isLocal() {
    var h = location.hostname;
    return location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '';
  }

  function fetchRole() {
    if (location.protocol === 'file:' || typeof fetch !== 'function') return Promise.resolve('public');
    var timer;
    var timeout = new Promise(function (res) { timer = setTimeout(function () { res('public'); }, TIMEOUT_MS); });
    var ask = fetch(SESSION_URL, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : { role: 'public' }; })
      .then(function (j) { return (j && ROLES.indexOf(j.role) >= 0) ? j.role : 'public'; })
      .catch(function () { return 'public'; });
    return Promise.race([ask, timeout]).then(function (r) { clearTimeout(timer); return r; });
  }

  function resolveRole() {
    var view = null;
    try { view = new URLSearchParams(location.search).get('view'); } catch (e) {}
    if (view === 'public') return Promise.resolve('public');
    if (view === 'admin' && isLocal()) return Promise.resolve('admin');
    return fetchRole();
  }

  function can(feature) {
    var allowed = FEATURES[feature];
    if (!allowed) { if (window.console) console.warn('[access] unknown feature', feature); return false; }
    return allowed.indexOf(role) >= 0;
  }

  /* Remove every element the current role may not see. Safe to call again
     after content is injected (e.g. per-sector tabs loaded from /content). */
  function apply(scope) {
    (scope || document).querySelectorAll('[data-feature]').forEach(function (el) {
      if (!can(el.getAttribute('data-feature'))) el.remove();
    });
  }

  var ready = resolveRole().then(function (r) {
    role = r;
    document.documentElement.setAttribute('data-role', role);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { apply(); });
    else apply();
    try { window.dispatchEvent(new CustomEvent('gati:role', { detail: role })); } catch (e) {}
    return role;
  });

  return {
    ready: ready,                       /* Promise<role> */
    role: function () { return role; },
    isAdmin: function () { return role === 'admin'; },
    can: can,
    apply: apply,
    FEATURES: FEATURES,
    ROLES: ROLES
  };
})();
