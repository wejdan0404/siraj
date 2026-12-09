(function () {
  'use strict';
  var NF = new Intl.NumberFormat('ar-u-nu-arab');
  var frame = document.getElementById('frame');
  var box = document.getElementById('phone-box');
  var stageEl = document.querySelector('.stage');
  var els = {
    title: document.getElementById('now-title'), code: document.getElementById('now-code'),
    desc: document.getElementById('now-desc'), back: document.getElementById('btn-back'),
    restart: document.getElementById('btn-restart'), jump: document.getElementById('jump'),
    gallery: document.getElementById('gallery'), total: document.getElementById('n-total')
  };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cat = null, state = { role: 'pilgrim', stack: [], cur: null }, galRole = 'pilgrim';

  /* ---------- fit the phone to the available space ---------- */
  function fit() {
    var availW = Math.min(stageEl.clientWidth || window.innerWidth, window.innerWidth - 24);
    var availH = window.innerHeight - 190;
    var s = Math.min(1, availW / 414, Math.max(0.5, availH / 868));
    if (window.innerWidth <= 980) s = Math.min(1, (window.innerWidth - 32) / 414, Math.max(0.6, (window.innerHeight - 130) / 868));
    document.documentElement.style.setProperty('--s', s.toFixed(3));
  }


  /* ---------- readable description: lead sentence + short points ---------- */
  function splitTop(str, seps) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (ch === '(' || ch === '«') depth++;
      else if ((ch === ')' || ch === '»') && depth > 0) depth--;
      cur += ch;
      if (depth === 0 && seps.indexOf(ch) !== -1 && /\s/.test(str.charAt(i + 1) || ' ')) { out.push(cur.trim()); cur = ''; }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function renderDesc(box, text) {
    box.textContent = '';
    var sents = splitTop(text, '.!؟');
    if (!sents.length) return;
    var lead = document.createElement('p'); lead.className = 'dlead'; lead.textContent = sents[0];
    box.appendChild(lead);
    if (sents.length === 1) return;
    var ul = document.createElement('ul'); ul.className = 'dpts';
    sents.slice(1).forEach(function (sn) {
      var li = document.createElement('li');
      var parts = sn.length > 130 ? splitTop(sn, '،') : [sn];
      /* merge tiny fragments into the previous line so no line is a stub */
      var lines = [];
      parts.forEach(function (pt) {
        if (lines.length && (pt.length < 22 || lines[lines.length - 1].length < 22)) lines[lines.length - 1] += ' ' + pt;
        else lines.push(pt);
      });
      lines.forEach(function (ln) { var sp = document.createElement('span'); sp.textContent = ln; li.appendChild(sp); });
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  /* ---------- helpers ---------- */
  function roleOf(code) { return cat.screens[code] && cat.screens[code].r; }
  function roleData(id) { return cat.roles.filter(function (r) { return r.id === id; })[0]; }
  function valid(code) { return Object.prototype.hasOwnProperty.call(cat.screens, code); }

  function setPressed(group, role) {
    group.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-role') === role));
    });
  }

  function buildJump(role) {
    var r = roleData(role);
    els.jump.textContent = '';
    var first = document.createElement('option');
    first.value = ''; first.textContent = 'اذهب إلى شاشة…';
    els.jump.appendChild(first);
    r.sections.forEach(function (sec) {
      var g = document.createElement('optgroup');
      g.label = sec.t;
      sec.c.forEach(function (c) {
        var o = document.createElement('option');
        o.value = c; o.textContent = cat.screens[c].t;
        g.appendChild(o);
      });
      els.jump.appendChild(g);
    });
  }

  /* ---------- navigation ---------- */
  function show(code, opts) {
    opts = opts || {};
    if (!valid(code)) return;
    var r = roleOf(code);
    if (r !== state.role) {
      state.role = r;
      setPressed(document.getElementById('panel').querySelector('.seg'), r);
      buildJump(r);
    }
    if (opts.reset) state.stack = [];
    else if (state.cur && opts.push !== false && state.cur !== code) state.stack.push(state.cur);
    state.cur = code;
    var sc = cat.screens[code];
    els.title.textContent = sc.t;
    els.code.textContent = code;
    renderDesc(els.desc, sc.d);
    var lv = document.getElementById('now-live'); if (lv) lv.textContent = sc.t;
    els.back.disabled = state.stack.length === 0;
    els.jump.value = '';
    if (!reduce) frame.classList.add('is-loading');
    frame.src = 's/' + code + '.html';
    try { history.replaceState(null, '', '#/' + code); } catch (e) { /* file:// */ }
    document.querySelectorAll('.card[aria-current]').forEach(function (c) { c.removeAttribute('aria-current'); });
    var cur = els.gallery.querySelector('.card[data-code="' + code + '"]');
    if (cur) cur.setAttribute('aria-current', 'true');
  }

  frame.addEventListener('load', function () { frame.classList.remove('is-loading'); });

  window.addEventListener('message', function (e) {
    if (e.source !== frame.contentWindow) return;
    var d = e.data;
    if (d && d.sj === 'go' && typeof d.to === 'string') show(d.to);
  });

  els.back.addEventListener('click', function () {
    var prev = state.stack.pop();
    if (prev) show(prev, { push: false });
  });
  els.restart.addEventListener('click', function () { show(roleData(state.role).start, { reset: true }); });
  els.jump.addEventListener('change', function () { if (els.jump.value) show(els.jump.value); });

  document.getElementById('panel').querySelector('.seg').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    show(roleData(b.getAttribute('data-role')).start, { reset: true });
  });

  /* ---------- gallery ---------- */
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (items) {
    items.forEach(function (it) {
      if (!it.isIntersecting) return;
      var f = it.target; f.src = f.getAttribute('data-src'); io.unobserve(f);
    });
  }, { rootMargin: '500px 0px' }) : null;

  function renderGallery(role) {
    galRole = role;
    setPressed(document.getElementById('gal-tabs'), role);
    els.gallery.textContent = '';
    roleData(role).sections.forEach(function (sec) {
      var s = document.createElement('section'); s.className = 'sec';
      var h = document.createElement('h3'); h.textContent = sec.t;
      var p = document.createElement('p'); p.textContent = sec.n;
      var g = document.createElement('div'); g.className = 'grid';
      sec.c.forEach(function (c) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.setAttribute('data-code', c);
        b.setAttribute('aria-label', cat.screens[c].t + '، افتحها في النموذج');
        var t = document.createElement('span'); t.className = 'thumb'; t.setAttribute('aria-hidden', 'true');
        var f = document.createElement('iframe'); f.tabIndex = -1; f.setAttribute('data-src', 's/' + c + '.html');
        f.setAttribute('title', ''); f.loading = 'lazy';
        t.appendChild(f);
        var n = document.createElement('span'); n.className = 'nm'; n.textContent = cat.screens[c].t;
        var k = document.createElement('span'); k.className = 'cd'; k.textContent = c;
        b.appendChild(t); b.appendChild(n); b.appendChild(k);
        if (c === state.cur) b.setAttribute('aria-current', 'true');
        g.appendChild(b);
        if (io) io.observe(f); else f.src = f.getAttribute('data-src');
      });
      s.appendChild(h); s.appendChild(p); s.appendChild(g);
      els.gallery.appendChild(s);
    });
  }

  document.getElementById('gal-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    renderGallery(b.getAttribute('data-role'));
  });
  els.gallery.addEventListener('click', function (e) {
    var b = e.target.closest('.card'); if (!b) return;
    show(b.getAttribute('data-code'), { reset: true });
    document.getElementById('try').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    frame.focus({ preventScroll: true });
  });

  /* ---------- boot ---------- */
  window.addEventListener('resize', fit);
  fit();
  fetch('catalog.json').then(function (r) { return r.json(); }).then(function (c) {
    cat = c;
    els.total.textContent = NF.format(Object.keys(cat.screens).length);
    var m = /^#\/([A-Za-z]-[A-Za-z0-9]+)$/.exec(location.hash);
    var start = (m && valid(m[1])) ? m[1] : roleData('pilgrim').start;
    buildJump(roleOf(start));
    renderGallery(roleOf(start));
    state.role = roleOf(start);
    setPressed(document.getElementById('panel').querySelector('.seg'), state.role);
    show(start, { reset: true });
    fit();
  }).catch(function () {
    els.desc.textContent = 'تعذّر تحميل قائمة الشاشات. أعد تحميل الصفحة.';
  });

  window.addEventListener('hashchange', function () {
    var m = /^#\/([A-Za-z]-[A-Za-z0-9]+)$/.exec(location.hash);
    if (cat && m && valid(m[1]) && m[1] !== state.cur) show(m[1], { reset: true });
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
