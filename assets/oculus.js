/* Oculus Supra · shared behaviour. Every block checks that its element exists,
   so a page only needs the elements it uses. */
(function () {
  var root = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function all(sel, el) { return (el || document).querySelectorAll(sel); }

  /* Toast */
  function toast(text) {
    var el = $('os-toast'); if (!el) return;
    $('os-toast-text').textContent = text; el.classList.add('is-visible');
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('is-visible'); }, 1800);
  }
  window.osToast = toast;
  if ($('toastbtn')) $('toastbtn').addEventListener('click', function () { toast('This is the toast component'); });

  /* Theme: Alabaster <-> Obsidian, remembered in this browser */
  function setTheme(dark) {
    root.classList.toggle('dark', dark);
    if ($('theme-label')) $('theme-label').textContent = dark ? 'OBSIDIAN' : 'ALABASTER';
  }
  try { setTheme(localStorage.getItem('os-theme') === 'dark'); } catch (e) {}
  if ($('theme-toggle')) $('theme-toggle').addEventListener('click', function () {
    var dark = !root.classList.contains('dark'); setTheme(dark);
    try { localStorage.setItem('os-theme', dark ? 'dark' : 'light'); } catch (e) {}
  });

  /* Navigation: marks the link whose data-page equals <body data-page="..."> */
  all('.os-route-btn[data-page]').forEach(function (a) {
    a.classList.toggle('is-active', a.dataset.page === document.body.dataset.page);
  });

  /* Helper: one active button per group */
  function group(el, cb) {
    if (!el) return;
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      all('button', el).forEach(function (x) { x.classList.toggle('is-active', x === b); });
      cb(b);
    });
  }

  /* Four transitions filter -> observation log.
     Buttons: #quad .os-quadrant-btn[data-t]; rows: #logrows .os-signal-row[data-t] */
  function filterLog(t) {
    var n = 0;
    all('#logrows .os-signal-row').forEach(function (r) { r.hidden = !!t && r.dataset.t !== t; if (!r.hidden) n++; });
    all('#quad .os-quadrant-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.t === t); });
    if ($('showall')) $('showall').classList.toggle('is-active', !t);
    if ($('logcount')) $('logcount').textContent = 'SHOWING ' + n + (n === 1 ? ' ENTRY' : ' ENTRIES') + (t ? ' · [' + t + ']' : '');
  }
  /* REVISION 2026-12-06: on a page without a log (the home page) a transition
     opens the Signals page already filtered: signals.html#IM */
  if ($('quad')) $('quad').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (!$('logrows')) { location.href = 'signals.html#' + b.dataset.t; return; }
    filterLog(b.classList.contains('is-active') ? null : b.dataset.t);
  });
  if ($('logrows') && /^#(IM|IH|CM|CH)$/.test(location.hash)) filterLog(location.hash.slice(1));
  if ($('showall')) $('showall').addEventListener('click', function () { filterLog(null); });

  /* Strata control: #strata buttons[data-v] dim .os-stratum[data-st] */
  group($('strata'), function (b) {
    all('.os-stratum').forEach(function (s) { s.classList.toggle('is-dim', b.dataset.v !== 'all' && s.dataset.st !== b.dataset.v); });
    var target = document.querySelector('.os-stratum[data-st="' + b.dataset.v + '"]');
    if (target && b.dataset.v !== 'all') target.scrollIntoView({ block: 'center' });
  });

  /* Two readings: #readview buttons[data-s] show panes in #split */
  group($('readview'), function (b) {
    var sp = $('split'); if (!sp) return;
    sp.style.gridTemplateColumns = b.dataset.s === 'both' ? '' : '1fr';
    all('.os-strata-pane', sp).forEach(function (p) { p.hidden = b.dataset.s !== 'both' && p.dataset.pane !== b.dataset.s; });
  });

  /* Ledger tabs: #ltabs buttons[data-v] show #led tr[data-l] */
  group($('ltabs'), function (b) { all('#led tr').forEach(function (r) { r.hidden = r.dataset.l !== b.dataset.v; }); });

  /* Glossary terms: tap to open, Escape to close */
  all('.os-term').forEach(function (t) {
    t.addEventListener('click', function () {
      var open = t.getAttribute('aria-expanded') === 'true';
      all('.os-term').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
      t.setAttribute('aria-expanded', String(!open));
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') all('.os-term').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); x.blur(); });
  });

  /* Reader forecast: set data-observer="30" on #rf to the Observer's probability */
  var rf = $('rf');
  if (rf) rf.addEventListener('input', function () {
    var v = +rf.value, o = +(rf.dataset.observer || 50), d = v - o;
    if ($('rfv')) $('rfv').textContent = v + '%';
    if ($('rfn')) $('rfn').textContent = 'The Observer said ' + o + '%. ' + (d === 0 ? 'You agree.' : 'You are ' + Math.abs(d) + ' points ' + (d < 0 ? 'lower.' : 'higher.'));
  });
})();
