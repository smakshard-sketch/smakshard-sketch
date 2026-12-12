/* ÉCHÉANCE : page de téléchargement. Sans bibliothèque. Tout ce qui est lu en ligne échoue en silence :
   la page reste complète avec ses textes d'origine. Aucune donnée personnelle n'est envoyée. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, EN = root.lang === 'en';
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SB = 'https://oydwnxpejqwdngkylgwc.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_u6bfuVBc5gkXHJ0XUTkqYQ_kB6DzzIH';
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };

  /* ---------- 1. Carrousel : une « pile » d'écrans par mode ---------- */
  function Deck(panel) {
    var track = $('.track', panel), slides = $$('.slide', track), dots = $$('.dot', panel);
    var prev = $('.prev', panel), next = $('.next', panel), active = 0, queued = false;
    function paint() {
      queued = false;
      var mid = track.scrollLeft + track.clientWidth / 2, best = 0, bestD = 1e9;
      slides.forEach(function (s, i) {
        var d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid);
        s.style.setProperty('--d', Math.min(1, d / (s.offsetWidth + 20)).toFixed(3));   // 0 = au centre, 1 = loin
        if (d < bestD) { bestD = d; best = i; }
      });
      active = best;
      dots.forEach(function (b, i) { if (i === best) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      var s = slides[i], left = s.offsetLeft + s.offsetWidth / 2 - track.clientWidth / 2;
      if (track.scrollTo) track.scrollTo({ left: left, behavior: calm ? 'auto' : 'smooth' }); else track.scrollLeft = left;
    }
    track.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    track.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowRight') go(active + 1); else if (k === 'ArrowLeft') go(active - 1);
      else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1); else return;
      e.preventDefault();
    });
    dots.forEach(function (b, i) { b.addEventListener('click', function () { go(i); }); });
    if (prev) prev.addEventListener('click', function () { go(active - 1); });
    if (next) next.addEventListener('click', function () { go(active + 1); });
    return { refresh: function () { track.scrollLeft = 0; paint(); } };
  }

  /* ---------- 2. Onglets « Échéances | Commerce » (comme le sélecteur de l'application) ---------- */
  var stage = $('.stage'), tabs = $$('.tab'), panels = $$('.panel'), decks = {};
  panels.forEach(function (p) { decks[p.getAttribute('data-mode')] = Deck(p); });
  function select(mode, focus) {
    if (!decks[mode]) mode = 'echeances';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-mode') === mode;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(function (p) { p.hidden = p.getAttribute('data-mode') !== mode; });
    stage.setAttribute('data-mode', mode);
    decks[mode].refresh();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () {
      var m = t.getAttribute('data-mode'); select(m);
      try { history.replaceState(null, '', '#' + m); } catch (e) {}
    });
    t.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault(); j = (j + tabs.length) % tabs.length; select(tabs[j].getAttribute('data-mode'), true);
    });
  });
  var h = (location.hash || '').replace('#', '');
  select(h === 'commerce' ? 'commerce' : 'echeances');
  if (h === 'commerce' || h === 'echeances') { var st = $('#apercu'); if (st && st.scrollIntoView) st.scrollIntoView(); }

  /* ---------- 3. Le bouton Télécharger de l'en-tête apparaît quand celui du haut de page a défilé ---------- */
  var hdr = $('.hdr'), cta = $('#hero-cta');
  if (hdr && cta && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { hdr.classList.toggle('is-stuck', !en[0].isIntersecting && en[0].boundingClientRect.top < 0); }).observe(cta);
  }

  /* ---------- 4. Thème clair / sombre ---------- */
  var tb = $('#theme');
  if (tb) tb.addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var nxt = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', nxt);
    try { localStorage.setItem('ech_page_theme', nxt); } catch (e) {}
  });

  /* ---------- 5. Données en ligne : version, lien APK, nouveautés, prix ---------- */
  function rpc(name) {
    return fetch(SB + name, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); });
  }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : ''; }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function pick(o, k) { return (EN && typeof o[k + '_en'] === 'string' && o[k + '_en']) ? o[k + '_en'] : o[k]; }

  var ver = $('#dl-ver'), news = $('#news');
  rpc('app_updates').catch(function () { return fetch('updates.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); })
    .then(function (j) {
      if (!j || typeof j !== 'object') return;
      var hasVer = typeof j.version === 'string' && /^\d+(\.\d+){1,3}$/.test(j.version);
      if (hasVer && ver) ver.textContent = ver.getAttribute('data-pre') + j.version + ver.getAttribute('data-suf');
      var apk = safeUrl(j.apk);
      if (apk) $$('[data-dl]').forEach(function (a) { a.setAttribute('href', apk); });
      if (!news) return;
      var items = [], notes = pick(j, 'notes');
      if (hasVer && typeof notes === 'string' && notes) { var v = el('div', 'news-item'); v.appendChild(el('strong', '', 'Version ' + j.version)); v.appendChild(el('span', '', notes.slice(0, 400))); items.push(v); }
      (Array.isArray(j.announcements) ? j.announcements.slice(0, 6) : []).forEach(function (a) {
        var title = a && pick(a, 'title'); if (typeof title !== 'string' || !title) return;
        var d = el('div', 'news-item'); d.appendChild(el('strong', '', title.slice(0, 120)));
        var body = pick(a, 'body'); if (typeof body === 'string' && body) d.appendChild(el('span', '', body.slice(0, 400)));
        var u = safeUrl(a.url);
        if (u) { var act = pick(a, 'action'); var l = el('a', '', ' ' + (typeof act === 'string' && act ? act.slice(0, 30) : (EN ? 'Learn more' : 'En savoir plus'))); l.href = u; l.rel = 'noopener'; d.appendChild(l); }
        items.push(d);
      });
      if (items.length) { news.textContent = ''; items.forEach(function (n) { news.appendChild(n); }); }
    }).catch(function () {});

  function money(n, cur) {
    var s;
    if (cur === 'usd') s = EN ? '$' + n.toFixed(2) : n.toFixed(2).replace('.', ',') + ' $';
    else { s = new Intl.NumberFormat(EN ? 'en-US' : 'fr-FR', { maximumFractionDigits: 0 }).format(n) + ' FC'; }
    return s.replace(/ /g, ' ');
  }
  rpc('app_prices').then(function (j) {
    if (!j || j.ok !== true || !Array.isArray(j.offers)) return;
    var ok = {};
    for (var i = 0; i < j.offers.length; i++) {
      var o = j.offers[i], usd = Number(o && o.usd), cdf = Number(o && o.cdf);
      if (!o || !/^(1m|3m|1y)$/.test(o.id) || !isFinite(usd) || !isFinite(cdf) || usd < 0.5 || usd > 500 || cdf < 500 || cdf > 1000000) return;   // tout ou rien
      ok[o.id] = { usd: Math.round(usd * 100) / 100, cdf: Math.round(cdf) };
    }
    if (!ok['1m'] || !ok['3m'] || !ok['1y']) return;
    $$('[data-price]').forEach(function (n) { var p = ok[n.getAttribute('data-price')]; if (p) n.textContent = money(p[n.getAttribute('data-cur')], n.getAttribute('data-cur')); });
  }).catch(function () {});
})();
