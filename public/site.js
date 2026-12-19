(function () {
  var root = document.documentElement;

  // Theme: system -> light -> dark
  var order = ['system', 'light', 'dark'];
  function applyTheme(pref) {
    var dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themePref = pref;
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', 'Theme: ' + pref + '. Change theme');
      b.querySelectorAll('[data-icon]').forEach(function (i) { i.hidden = i.dataset.icon !== pref; });
    });
  }
  applyTheme(root.dataset.themePref || 'system');
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = order[(order.indexOf(root.dataset.themePref || 'system') + 1) % order.length];
      try { if (next === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', next); } catch (e) {}
      applyTheme(next);
    });
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
    if ((root.dataset.themePref || 'system') === 'system') applyTheme('system');
  });

  // Home header gains a rule once the page scrolls
  var header = document.querySelector('[data-header]');
  if (header && header.classList.contains('home')) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 8); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Mobile docs navigation
  var navToggle = document.querySelector('[data-nav-toggle]');
  if (navToggle) {
    navToggle.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    });
  }

  // Code blocks: copy button
  function copyText(text, btn) {
    var done = function () {
      btn.classList.add('done');
      var label = btn.getAttribute('aria-label');
      btn.setAttribute('aria-label', 'Copied');
      setTimeout(function () { btn.classList.remove('done'); btn.setAttribute('aria-label', label); }, 1500);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
  }
  var copyIcon = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/></svg>';
  document.querySelectorAll('pre.astro-code').forEach(function (pre) {
    var wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.setAttribute('aria-label', 'Copy code'); b.innerHTML = copyIcon;
    b.addEventListener('click', function () { copyText(pre.innerText.replace(/\n$/, ''), b); });
    wrap.appendChild(b);
  });
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () { copyText(b.getAttribute('data-copy'), b); });
  });
  var md = document.querySelector('[data-copy-md]');
  if (md) md.addEventListener('click', function () {
    fetch(md.getAttribute('data-copy-md')).then(function (r) { return r.ok ? r.text() : Promise.reject(); })
      .then(function (t) { copyText(t, md); md.querySelector('span').textContent = 'Copied'; setTimeout(function () { md.querySelector('span').textContent = 'Copy as markdown'; }, 1500); })
      .catch(function () {});
  });

  // Tabs
  document.querySelectorAll('[role="tablist"]').forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(t) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (j === null) return;
        e.preventDefault(); var n = tabs[(j + tabs.length) % tabs.length]; select(n); n.focus();
      });
    });
  });

  // Heading anchors and the "On this page" scroll spy
  var prose = document.querySelector('.prose');
  if (prose) {
    prose.querySelectorAll('h2[id], h3[id]').forEach(function (h) {
      var a = document.createElement('a');
      a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#';
      a.setAttribute('aria-label', 'Link to ' + h.textContent);
      h.prepend(a);
    });
  }
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[decodeURIComponent(a.getAttribute('href').slice(1))] = a; });
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var heads = Object.keys(map), current = null;
      for (var i = 0; i < heads.length; i++) if (visible[heads[i]]) { current = heads[i]; break; }
      if (!current) return;
      tocLinks.forEach(function (a) { a.classList.toggle('active', a === map[current]); });
    }, { rootMargin: '-110px 0px -60% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  // Home side index highlights the section in view
  var sideLinks = Array.prototype.slice.call(document.querySelectorAll('.side-index a'));
  if (sideLinks.length && 'IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        sideLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    sideLinks.forEach(function (a) { var el = document.querySelector(a.getAttribute('href')); if (el) sio.observe(el); });
  }

  // Search (Pagefind)
  var dialog = document.querySelector('[data-search]');
  if (!dialog) return;
  var input = dialog.querySelector('[data-search-input]');
  var list = dialog.querySelector('[data-search-results]');
  var status = dialog.querySelector('[data-search-status]');
  var pagefind = null, loading = null, selected = 0, items = [], seq = 0;

  function load() {
    if (pagefind) return Promise.resolve(pagefind);
    if (loading) return loading;
    loading = import('/pagefind/pagefind.js').then(function (pf) {
      pagefind = pf; loading = null; return pf;
    }, function (err) { loading = null; throw err; });
    return loading;
  }
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    input.value = ''; render([]); setStatus('');
    input.focus();
    load().catch(function () { setStatus('Search is unavailable right now. Check your connection and try again.'); });
  }
  function setStatus(t) { status.textContent = t; status.hidden = !t; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render(rows) {
    items = rows; selected = 0;
    list.innerHTML = rows.map(function (r, i) {
      return '<li role="option" id="sr-' + i + '" aria-selected="' + (i === 0) + '"><a tabindex="-1" href="' + esc(r.url) + '">' +
        (r.crumb ? '<small>' + esc(r.crumb) + '</small>' : '') + '<strong>' + esc(r.title) + '</strong>' +
        (r.excerpt ? '<span>' + r.excerpt + '</span>' : '') + '</a></li>';
    }).join('');
    input.setAttribute('aria-expanded', String(rows.length > 0));
    if (rows.length) input.setAttribute('aria-activedescendant', 'sr-0'); else input.removeAttribute('aria-activedescendant');
  }
  function move(d) {
    var li = list.querySelectorAll('li'); if (!li.length) return;
    li[selected].setAttribute('aria-selected', 'false');
    selected = (selected + d + li.length) % li.length;
    li[selected].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', li[selected].id);
    li[selected].scrollIntoView({ block: 'nearest' });
  }
  function run() {
    var q = input.value.trim(), mine = ++seq;
    if (!q) { render([]); setStatus(''); return; }
    load().then(function (pf) { return pf.debouncedSearch(q, {}, 120); }).then(function (res) {
      if (mine !== seq || !res) return;
      return Promise.all(res.results.slice(0, 8).map(function (r) { return r.data(); })).then(function (pages) {
        if (mine !== seq) return;
        var rows = [];
        pages.forEach(function (p) {
          var section = (p.meta && p.meta.section) || '';
          var subs = (p.sub_results || []).filter(function (s) { return s.url.indexOf('#') > 0; }).slice(0, 2);
          rows.push({ url: p.url, title: p.meta.title, crumb: section, excerpt: p.excerpt });
          subs.forEach(function (s) { rows.push({ url: s.url, title: s.title, crumb: p.meta.title, excerpt: s.excerpt }); });
        });
        render(rows.slice(0, 14));
        setStatus(rows.length ? '' : 'No results for “' + q + '”.');
      });
    }).catch(function () { if (mine === seq) setStatus('Search is unavailable right now. Check your connection and try again.'); });
  }
  input.addEventListener('input', run);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { var a = list.querySelectorAll('li a')[selected]; if (a) { e.preventDefault(); location.href = a.href; } }
  });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  document.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', open); });
  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open(); }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    document.querySelectorAll('.search-btn kbd').forEach(function (k) { k.textContent = '⌘K'; });
  }
})();
