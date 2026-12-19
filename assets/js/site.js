(function () {
  'use strict';
  var root = document.documentElement;
  var base = document.body.getAttribute('data-baseurl') || '';
  var copyIcon = '<svg viewBox="0 0 16 16" aria-hidden="true" class="icon"><rect x="5" y="5" width="9" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path fill="none" stroke="currentColor" stroke-width="1.4" d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg>';
  var checkIcon = '<svg viewBox="0 0 16 16" aria-hidden="true" class="icon"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="m3 8.5 3 3 7-7"/></svg>';

  // Theme
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dark = root.classList.toggle('dark');
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
    });
  });

  // Mobile docs nav
  document.querySelectorAll('[data-nav-toggle]').forEach(function (el) {
    el.addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
  });
  var current = document.querySelector('.docs-sidebar a[aria-current]');
  if (current) current.scrollIntoView({ block: 'center' });

  // Copy buttons
  function flash(btn) {
    btn.innerHTML = checkIcon; btn.classList.add('done');
    setTimeout(function () { btn.innerHTML = copyIcon; btn.classList.remove('done'); }, 1400);
  }
  function addCopy(container, getText) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'copy-btn'; btn.setAttribute('aria-label', 'Copy code'); btn.innerHTML = copyIcon;
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(getText()).then(function () { flash(btn); });
    });
    container.appendChild(btn);
  }
  document.querySelectorAll('.prose div.highlight').forEach(function (block) {
    var pre = block.querySelector('pre');
    var wrap = block.closest('[class*="language-"]');
    var m = wrap && wrap.className.match(/language-(\w+)/);
    if (m && m[1] !== 'plaintext') {
      var tag = document.createElement('span'); tag.className = 'code-lang'; tag.textContent = m[1];
      block.appendChild(tag);
    }
    addCopy(block, function () { return pre.innerText.replace(/\n$/, ''); });
  });
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(function () { flash(btn); });
    });
  });

  // Tabs (home page code window)
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    var tabs = group.querySelectorAll('[role="tab"]');
    var panels = group.querySelectorAll('[role="tabpanel"]');
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
        panels.forEach(function (p, j) { p.hidden = i !== j; });
      });
      tab.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus(); tabs[next].click();
      });
    });
    group.querySelectorAll('[role="tabpanel"] div.highlight').forEach(function (block) {
      addCopy(block, function () { return block.querySelector('pre').innerText.replace(/\n$/, ''); });
    });
  });

  // Heading anchors and "On this page"
  var prose = document.querySelector('[data-prose]');
  var toc = document.querySelector('[data-toc]');
  if (prose) {
    var heads = prose.querySelectorAll('h2[id], h3[id]');
    heads.forEach(function (h) {
      var a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#';
      a.setAttribute('aria-label', 'Link to this section');
      h.insertBefore(a, h.firstChild);
    });
    if (toc && heads.length > 1) {
      var list = toc.querySelector('[data-toc-list]');
      var links = [];
      heads.forEach(function (h) {
        var li = document.createElement('li'); if (h.tagName === 'H3') li.className = 'sub';
        var a = document.createElement('a'); a.href = '#' + h.id;
        a.textContent = h.textContent.replace(/^#/, '').trim();
        li.appendChild(a); list.appendChild(li); links.push(a);
      });
      toc.hidden = false;
      var spy = function () {
        var idx = 0;
        heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < 120) idx = i; });
        if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) idx = heads.length - 1;
        links.forEach(function (a, i) { a.classList.toggle('active', i === idx); });
      };
      document.addEventListener('scroll', spy, { passive: true }); spy();
    }
  }

  // Search
  var modal = document.querySelector('[data-search-modal]');
  if (!modal) return;
  var input = modal.querySelector('[data-search-input]');
  var results = modal.querySelector('[data-search-results]');
  var empty = modal.querySelector('[data-search-empty]');
  var index = null, selected = 0, lastFocus = null, loadFailed = false;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', 'search-results');
  input.setAttribute('aria-autocomplete', 'list');
  results.id = 'search-results';

  var pending = null;
  function load() {
    if (index) return Promise.resolve(index);
    // open() and typing share one request, so a failed and a successful load can't race.
    if (pending) return pending;
    pending = fetch(base + '/search.json').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      var t = document.createElement('textarea');
      d.forEach(function (r) { t.innerHTML = r.text || ''; r.text = t.value; t.innerHTML = r.title; r.title = t.value; });
      index = d; loadFailed = false; empty.hidden = true;
      return d;
    }).catch(function () {
      loadFailed = true;
      empty.textContent = 'Search is unavailable right now. Check your connection and try again.';
      empty.hidden = false;
      return null;
    }).then(function (d) { pending = null; return d; });
    return pending;
  }
  // Everything outside the dialog is inert while it is open, so focus can't reach it.
  function setInert(on) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === modal || el.tagName === 'SCRIPT') return;
      if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function open() {
    lastFocus = document.activeElement;
    modal.hidden = false; document.body.style.overflow = 'hidden';
    setInert(true);
    input.value = ''; render([]); input.focus(); load();
  }
  function close() {
    setInert(false);
    modal.hidden = true; document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mark(text, terms) {
    // One pass over the original text, so a later term can't match inside an earlier <mark>.
    var re = new RegExp(terms.slice().sort(function (a, b) { return b.length - a.length; })
      .map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'ig');
    var out = '', last = 0, m;
    while ((m = re.exec(text))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  function snippet(text, terms) {
    var lower = text.toLowerCase(), at = -1;
    terms.forEach(function (t) { var i = lower.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; });
    var start = Math.max(0, at - 40);
    return (start > 0 ? '…' : '') + text.slice(start, start + 160);
  }
  function search(q) {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length || !index) return [];
    return index.map(function (r) {
      var title = r.title.toLowerCase(), page = r.page.toLowerCase(), text = (r.text || '').toLowerCase(), score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], s = 0;
        if (title.indexOf(t) === 0) s += 12; else if (title.indexOf(t) > 0) s += 8;
        if (page.indexOf(t) >= 0) s += 3;
        if (text.indexOf(t) >= 0) s += 2;
        if (!s) return null;
        score += s;
      }
      if (r.url.indexOf('#') < 0) score += 1;
      return { r: r, score: score, terms: terms };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 12);
  }
  function render(list) {
    selected = 0;
    results.innerHTML = list.map(function (x, i) {
      var r = x.r;
      var crumbs = [r.section, r.url.indexOf('#') >= 0 ? r.page : ''].filter(Boolean).join(' › ');
      return '<li role="option" id="search-opt-' + i + '" aria-selected="' + (i === 0) + '"><a tabindex="-1" href="' + esc(r.url) + '">' +
        (crumbs ? '<small>' + esc(crumbs) + '</small>' : '') +
        '<strong>' + mark(r.title, x.terms) + '</strong>' +
        (r.text ? '<span>' + mark(snippet(r.text, x.terms), x.terms) + '</span>' : '') + '</a></li>';
    }).join('');
    if (!loadFailed) {
      empty.textContent = 'No results. Try another word.';
      empty.hidden = !(input.value.trim() && !list.length && index);
    }
    input.setAttribute('aria-expanded', String(list.length > 0));
    if (list.length) input.setAttribute('aria-activedescendant', 'search-opt-0');
    else input.removeAttribute('aria-activedescendant');
  }
  function move(d) {
    var items = results.querySelectorAll('li'); if (!items.length) return;
    items[selected].setAttribute('aria-selected', 'false');
    selected = (selected + d + items.length) % items.length;
    items[selected].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', items[selected].id);
    items[selected].scrollIntoView({ block: 'nearest' });
  }
  input.addEventListener('input', function () { load().then(function () { render(search(input.value)); }); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { var a = results.querySelector('li[aria-selected="true"] a'); if (a) { e.preventDefault(); close(); location.href = a.href; } }
  });
  results.addEventListener('click', function (e) { if (e.target.closest('a')) close(); });
  document.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', open); });
  modal.querySelectorAll('[data-search-close]').forEach(function (b) { b.addEventListener('click', close); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && modal.hidden)) {
      e.preventDefault(); modal.hidden ? open() : close();
    } else if (e.key === 'Escape' && !modal.hidden) close();
    else if (e.key === 'Tab' && !modal.hidden) {
      // Keep focus inside the dialog: the input is the only tab stop.
      e.preventDefault(); input.focus();
    }
  });
  if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    document.querySelectorAll('.search-btn kbd').forEach(function (k) { k.textContent = 'Ctrl K'; });
  }
})();
