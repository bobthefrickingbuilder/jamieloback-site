/* Jamie Loback: renders data.json into [data-render] hosts and runs the page behaviour.
   Effects adapted from the webassets library: 001 reveal, 015 path draw, 049 blur-in words,
   130 view-transition lightbox, 137 hover image list, 141 page transitions, 153 smart header,
   007 text fill, 048 drawn mark, 052 odometer, 076 stateful button, 088 floating labels, 091 morphing icon,
   136 block reveal, 239 smooth accordion. */
(function () {
  'use strict';
  /* Pages are built after load, so the browser's own scroll restore lands mid-page on a refresh
     or a reopened tab. Always start at the top unless the address has a #section. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* *Title* → <cite>Title</cite> */
  function md(s) { return esc(s).replace(/\*([^*]+)\*/g, '<cite>$1</cite>'); }
  function plain(s) { return String(s || '').replace(/\*/g, ''); }
  function ext(url, label, cls) { return '<a class="' + (cls || 'btn btn--quiet') + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + label + '</a>'; }
  /* Recording player: our own controls over a Spotify embed (see player()) */
  function listen(l) {
    var t = l.tracks[0], id = esc(t.spotify);
    return '<div class="lp" data-player data-uri="spotify:track:' + id + '" data-title="' + esc(t.title) + '">' +
      '<img class="lp__art" src="' + esc(l.art) + '" alt="" width="72" height="72" loading="lazy">' +
      '<div class="lp__meta" aria-live="polite"><span class="lp__label">' + esc(t.label) + '</span><p class="lp__title"><cite>' + esc(t.title) + '</cite></p><p class="lp__sub">' + esc(t.sub) + '</p></div>' +
      '<button class="lp__play" type="button" aria-label="Play ' + esc(t.title) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON_PLAY + '"/></svg></button>' +
      '<div class="lp__bar"><span class="lp__t" data-pos>0:00</span>' +
        '<input type="range" min="0" max="' + secs(t.length) + '" step="1" value="0" aria-label="Position in ' + esc(t.title) + '">' +
        '<span class="lp__t" data-dur>' + esc(t.length) + '</span></div>' +
      '<a class="lp__src" href="https://open.spotify.com/track/' + id + '" target="_blank" rel="noopener">Spotify</a>' +
      '<div class="lp__embed" aria-hidden="true"><div></div></div></div>';
  }
  /* 091 morphing icon: play and pause drawn with the same points, so every number can tween */
  var ICON_PLAY = 'M8 5.5L13 8.6L13 15.4L8 18.5ZM13 8.6L18.5 12L18.5 12L13 15.4Z';
  var ICON_PAUSE = 'M7 5L10.6 5L10.6 19L7 19ZM13.4 5L17 5L17 19L13.4 19Z';
  function morph(path, from, to) {
    var NUM = /-?\d*\.?\d+/g, a = from.match(NUM).map(Number), b = to.match(NUM).map(Number), tpl = to.split(NUM);
    var start = performance.now(), dur = reduced ? 1 : 340;
    cancelAnimationFrame(path._raf);
    (function tick(now) {
      var t = Math.min(1, (now - start) / dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, d = '';
      for (var i = 0; i < tpl.length; i++) d += tpl[i] + (i < b.length ? +(a[i] + (b[i] - a[i]) * e).toFixed(3) : '');
      path.setAttribute('d', d);
      if (t < 1) path._raf = requestAnimationFrame(tick);
    })(start);
  }
  /* 052 odometer: each digit is a reel that spins one full turn and settles on itself */
  function odo(v) {
    v = String(v || '');
    if (!/^\d+$/.test(v)) return esc(v);
    return '<span class="visually-hidden">' + v + '</span><span class="odo" aria-hidden="true">' + v.split('').map(function (c, i) {
      var cells = ''; for (var k = 0; k < 20; k++) cells += '<span>' + (k % 10) + '</span>';
      return '<span class="reel" style="--d:' + c + ';--i:' + i + '"><span class="reel__sz">' + c + '</span><span class="reel__strip">' + cells + '</span></span>';
    }).join('') + '</span>';
  }
  function secs(t) { var p = String(t || '0').split(':'); return p.length > 1 ? +p[0] * 60 + +p[1] : +p[0]; }
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function img(key, size) { return 'images/' + key + '-' + (size || 'thumb') + '.jpg'; }

  /* ---------- Season helpers ---------- */
  function day(g) { var p = g.date.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function split(d) {
    var all = (d.season.items || []).filter(function (g) { return g && g.date && g.title; }).sort(function (a, b) { return (day(a) - day(b)) || String(a.time).localeCompare(String(b.time)); });
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return { upcoming: all.filter(function (g) { return day(g) >= t; }), past: all.filter(function (g) { return day(g) < t; }).reverse() };
  }
  function clock(t) {
    if (!t) return '';
    var p = t.split(':'), h = +p[0], m = p[1];
    return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' a.m.' : ' p.m.');
  }
  function dateLong(g) { var x = day(g); return DAYS[x.getDay()] + ' ' + MONTHS[x.getMonth()] + ' ' + x.getDate() + ', ' + x.getFullYear(); }
  function calBtn(g) {
    return '<button class="btn btn--quiet" type="button" data-ics="' + esc(JSON.stringify(g)) + '">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="12" fill="none" stroke="currentColor"/><path d="M1.5 6h13M5 1v3M11 1v3" stroke="currentColor"/></svg>Add to calendar</button>';
  }
  function gig(g, past) {
    var x = day(g);
    return '<article class="gig' + (past ? ' gig--past' : '') + '">' +
      '<div class="gig__date"><b>' + x.getDate() + '</b><span>' + DAYS[x.getDay()] + (g.time ? '<br>' + clock(g.time) : '') + '</span></div>' +
      '<div class="gig__body"><span class="label">' + esc(g.ensemble) + '</span>' + (g.role ? '<span class="gig__role">' + esc(g.role) + '</span>' : '') +
      '<h3>' + md(g.title) + '</h3>' +
      (g.programme ? '<p class="gig__prog">' + md(g.programme) + '</p>' : '') +
      '<p class="gig__venue">' + esc(g.venue) + (g.address ? ', ' + esc(g.address) : '') + '</p></div>' +
      (past ? '' : '<div class="gig__actions">' + (g.tickets ? ext(g.tickets, 'Tickets', 'btn') : '') + calBtn(g) + '</div>') +
      '</article>';
  }
  function byMonth(list, past) {
    var groups = [], cur = null;
    list.forEach(function (g) {
      var x = day(g), k = x.getFullYear() + '-' + x.getMonth();
      if (!cur || cur.k !== k) { cur = { k: k, name: MONTHS[x.getMonth()] + ' ' + x.getFullYear(), items: [] }; groups.push(cur); }
      cur.items.push(g);
    });
    return groups.map(function (m) {
      return '<section class="month" data-reveal><h2 class="month__name">' + m.name + '</h2>' + m.items.map(function (g) { return gig(g, past); }).join('') + '</section>';
    }).join('');
  }

  /* ---------- Templates ---------- */
  var T = {
    next: function (d) {
      var g = split(d).upcoming[0];
      if (!g) return '';
      var x = day(g);
      return '<div class="wrap"><div class="sec-head" data-reveal><span class="label">Next performance</span></div>' +
        '<div class="next" data-reveal><div class="next__date"><b>' + x.getDate() + '</b><span>' + MONTHS[x.getMonth()].slice(0, 3) + ' ' + x.getFullYear() + '</span></div>' +
        '<div class="next__body"><span class="label">' + esc(g.ensemble) + (g.role ? ' · ' + esc(g.role) : '') + '</span><h3>' + md(g.title) + '</h3>' +
        '<p>' + dateLong(g) + (g.time ? ', ' + clock(g.time) : '') + ' · ' + esc(g.venue) + '</p></div>' +
        '<div class="next__actions">' + (g.tickets ? ext(g.tickets, 'Tickets', 'btn') : '') + '<a class="btn btn--quiet" href="season.html">Full season</a></div></div></div>';
    },
    collage: function (d) {
      return d.home.collage.slice(0, 4).map(function (k, i) {
        var p = d.photos.items[k];
        return '<div class="cl cl--' + (i + 1) + '" style="--ar:' + p.w + '/' + p.h + '"><img src="' + img(k) + '" srcset="' + img(k) + ' 760w, ' + img(k, 'full') + ' 1800w" sizes="' + (i ? '(min-width:901px) 340px, 50vw' : '(min-width:901px) 400px, 60vw') +
          '" width="' + p.w + '" height="' + p.h + '" alt="' + esc(p.alt) + '"></div>';
      }).join('');
    },
    heroNext: function (d) {
      var g = split(d).upcoming[0];
      if (!g) return '';
      return '<a href="season.html"><span class="label">Next performance</span><b>' + md(g.title) + '</b><span>' + dateLong(g) + ' · ' + esc(g.venue) + '</span></a>';
    },
    pressBand: function (d) {
      var q = d.press.quotes;
      return '<span class="label pq__label">In the press</span>' +
        '<ul class="visually-hidden">' + q.map(function (x) { return '<li><blockquote><p>' + esc(x.text) + '</p><footer>' + esc(x.source) + ', ' + esc(x.date) + '</footer></blockquote></li>'; }).join('') + '</ul>' +
        '<div class="pq__stage" aria-hidden="true">' +
          q.map(function (x) { return '<div class="pq__size"><p class="pq__text">“' + esc(x.text) + '”</p><p class="pq__src">' + esc(x.source) + ' · ' + esc(x.date) + '</p></div>'; }).join('') +
          '<div class="pq__live"><p class="pq__text"><span class="pq__typed"></span><span class="pq__caret"></span><span class="pq__rest"></span></p><p class="pq__src"></p></div>' +
        '</div>' +
        '<div class="pq__nav"><div class="pq__nums" role="group" aria-label="Choose a quote">' + q.map(function (x, i) {
          return '<button type="button" data-q="' + i + '" aria-label="Quote ' + (i + 1) + ': ' + esc(x.source) + '">' + String(i + 1).padStart(2, '0') + '</button>';
        }).join('') + '<span class="pq__bar" aria-hidden="true"><i></i></span></div>' +
        '<button type="button" class="pq__pause" aria-label="Pause the quotes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON_PAUSE + '"/></svg></button></div>';
    },
    band: function (d) {
      return '<ul>' + d.ensembles.items.map(function (e) { return '<li>' + esc(e.name) + '</li>'; }).join('') + '</ul>';
    },
    ensembles: function (d) {
      return '<ul class="ens">' + d.ensembles.items.map(function (e, i) {
        return '<li data-reveal><a href="' + esc(e.url) + '" target="_blank" rel="noopener" data-photo="' + esc(e.photo) + '">' +
          '<div><h3>' + esc(e.name) + '</h3><span class="ens__meta label">' + esc(e.title) + ' · since ' + esc(e.since) + '</span></div>' +
          '<p>' + esc(e.text) + '</p><span class="ens__go">Visit</span></a></li>';
      }).join('') + '</ul>';
    },
    composers: function (d) {
      var c = d.premieres.composers || [];
      if (!c.length) return '';
      return '<div class="cwall"><p class="cwall__head label" data-reveal>Premiered under his baton</p>' +
        '<ul class="cwall__names" data-stagger>' + c.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
    },
    tracks: function (d) {
      var r = d.recording.items[0], l = r && r.listen;
      if (!l || !l.tracks) return '';
      return '<span class="label plist__head">Listen · <cite>' + esc(r.title) + '</cite></span><ol class="tlist" data-stagger>' + l.tracks.map(function (t, i) {
        return '<li><button type="button" class="tlist__btn' + (i ? '' : ' is-current') + '" data-track="' + i + '"' + (i ? '' : ' aria-current="true"') + '>' +
          '<span class="tlist__n">' + esc(t.n) + '</span><span class="tlist__title"><cite>' + esc(t.title) + '</cite></span>' +
          '<span class="tlist__len">' + esc(t.length) + '</span><span class="tlist__sub">' + esc(t.sub) + '</span></button></li>';
      }).join('') + '</ol>';
    },
    recording: function (d) {
      return d.recording.items.map(function (r) {
        return '<div class="album" data-reveal><span class="label">Recording · ' + esc(r.year) + '</span><h3><cite>' + esc(r.title) + '</cite></h3>' +
          '<p class="album__by">' + esc(r.artist) + ', conducted by Jamie Loback</p><p>' + esc(r.detail) + '</p>' +
          (r.listen ? listen(r.listen) : '') +
          '<div class="album__links">' + r.links.map(function (l) { return ext(l.url, esc(l.label)); }).join('') + '</div></div>';
      }).join('');
    },
    recognition: function (d) {
      return '<ul class="recog" data-stagger>' + d.recognition.items.map(function (r) {
        return '<li style="--n:' + d.recognition.items.indexOf(r) + '"><div class="recog__year">' + odo(r.year) + '</div><div class="recog__text">' + esc(r.text) + '</div><div class="recog__detail">' + esc(r.detail) + '</div></li>';
      }).join('') + '</ul>';
    },
    strip: function (d) {
      return ['3684', '7691', '6813', '7397'].map(function (k) {
        var p = d.photos.items[k];
        return '<a href="photos.html" data-reveal><img src="' + img(k) + '" alt="' + esc(p.alt) + '" loading="lazy" style="object-position:' + esc(p.focal) + '"></a>';
      }).join('');
    },
    season: function (d) {
      var u = split(d).upcoming;
      return u.length ? byMonth(u) : '<p class="empty">New dates will be posted here soon.</p>';
    },
    seasonPast: function (d) {
      var p = split(d).past;
      if (!p.length) return '';
      return '<details class="past"><summary><i></i><span>Earlier this season</span></summary>' + byMonth(p, true) + '</details>';
    },
    bio: function (d) { return d.bio.long.map(function (p) { return '<p>' + md(p) + '</p>'; }).join(''); },
    bios: function (d) {
      return [['Short biography', [d.bio.short], 'short'], ['Long biography', d.bio.long, 'long']].map(function (b) {
        return '<div class="bio-card" data-reveal><div class="bio-card__head"><span class="label">' + b[0] + '</span>' +
          '<span><span class="copied" aria-live="polite"></span> <button class="btn btn--quiet" type="button" data-copy-bio="' + b[2] + '">Copy</button></span></div>' +
          '<div class="bio-card__text" data-bio-text="' + b[2] + '">' + b[1].map(function (p) { return '<p>' + md(p) + '</p>'; }).join('') + '</div></div>';
      }).join('');
    },
    positions: function (d) {
      return '<ol class="tl" data-timeline><span class="tl__line" aria-hidden="true"><i></i></span>' + d.positions.items.map(function (p) {
        return '<li><span class="tl__years">' + esc(p.years) + '</span><span><span class="tl__title">' + esc(p.title) + '</span><span class="tl__org">' + esc(p.org) + '</span></span></li>';
      }).join('') + '</ol>';
    },
    photoIndex: function (d) {
      return '<ol class="ph-index">' + d.photos.groups.map(function (g, i) {
        return '<li><a href="#set-' + (i + 1) + '"><span>' + String(i + 1).padStart(2, '0') + '</span><b>' + esc(g.title) + '</b>' + (g.date ? '<em>' + esc(g.date) + '</em>' : '') + '</a></li>';
      }).join('') + '<li><a href="#press"><span>' + String(d.photos.groups.length + 1).padStart(2, '0') + '</span><b>Press photos</b><em>Download</em></a></li></ol>';
    },
    photoGroups: function (d) {
      var n = 0;
      return d.photos.groups.map(function (g, i) {
        return '<section class="ph-group" id="set-' + (i + 1) + '"><div class="ph-group__head" data-reveal><span>' + String(i + 1).padStart(2, '0') + '</span><h2>' + esc(g.title) + '</h2>' + (g.date ? '<em>' + esc(g.date) + '</em>' : '') + '</div>' +
          '<div class="ph-grid">' + g.keys.map(function (k) {
            var p = d.photos.items[k], idx = n++;
            return '<button type="button" data-lb="' + idx + '" data-key="' + k + '" aria-label="View larger: ' + esc(p.alt) + '"><img src="' + img(k) + '" alt="' + esc(p.alt) + '" width="760" height="' + Math.round(760 * p.h / p.w) + '" loading="lazy"></button>';
          }).join('') + '</div></section>';
      }).join('');
    },
    press: function (d) {
      return d.photos.press.map(function (k) {
        var p = d.photos.items[k];
        return '<figure data-reveal><a class="press__img" href="' + img(k, 'full') + '" target="_blank" rel="noopener"><img src="' + img(k) + '" alt="' + esc(p.alt) + '" loading="lazy" style="object-position:' + esc(p.focal) + '"></a>' +
          '<figcaption><a class="btn btn--quiet" href="' + img(k, 'full') + '" download="Jamie-Loback-' + k + '-Curtis-Perry.jpg">Download</a>' +
          '<button class="btn btn--quiet" type="button" data-copy-link="' + img(k, 'full') + '">Copy link</button></figcaption></figure>';
      }).join('');
    },
    contacts: function (d) {
      return '<ul class="contacts">' + d.contacts.items.map(function (c) {
        return '<li data-reveal><h3>' + esc(c.label) + '</h3><p>' + esc(c.detail) + '</p><div class="links">' +
          (c.email ? '<a class="btn" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '') +
          ext(c.url, c.email ? 'Website' : 'Contact page') + '</div></li>';
      }).join('') + '</ul>';
    },
    footerLinks: function (d) {
      return d.links.items.map(function (l) { return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>'; }).join('');
    }
  };

  /* ---------- Behaviour ---------- */
  /* 007 text fill: words go from faint to full ink as the passage moves up the screen. Each
     [data-fill] block (the whole bio, or one quote) is one run of words with a single reading
     line at 75% of the screen height, so only one place is ever part-lit. */
  function fillText() {
    var els = $all('.quote p, [data-fill]');
    if (!els.length || reduced || /[?&]shot/.test(location.search)) return;
    function split(node, words) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var f = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part.trim()) { f.appendChild(document.createTextNode(part)); return; }
            var w = document.createElement('span'); w.className = 'fw'; w.textContent = part; words.push(w); f.appendChild(w);
          });
          n.parentNode.replaceChild(f, n);
        } else if (n.nodeType === 1) split(n, words);
      });
    }
    var items = els.map(function (el) { var words = []; split(el, words); el.classList.add('fill'); return { el: el, words: words }; });
    var queued = false;
    function update() {
      queued = false;
      var line = innerHeight * .75;
      items.forEach(function (it) {
        var r = it.el.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (line - r.top) / r.height));
        var lit = Math.round(p * it.words.length);
        it.words.forEach(function (w, i) { w.classList.toggle('lit', i < lit); });
      });
    }
    addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
  }

  function revealAll() {
    var els = $all('[data-reveal],[data-stagger],.sec-head,.divider,.ph-grid > button');
    $all('.ph-grid').forEach(function (g) { $all('button', g).forEach(function (b, i) { b.style.setProperty('--delay', (i % 3) * 120 + 'ms'); }); });
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (e) {
      if (e.hasAttribute('data-stagger')) Array.prototype.forEach.call(e.children, function (c, i) { c.style.transitionDelay = (i * 90) + 'ms'; });
      io.observe(e);
    });
  }

  function header() {
    var bar = $('[data-bar]'); if (!bar) return;
    var btn = $('.jl-bar__menu', bar), nav = $('#nav');
    var last = scrollY, ticking = false;
    function upd() {
      var y = scrollY;
      bar.classList.toggle('is-scrolled', y > 8);
      var open = btn && btn.getAttribute('aria-expanded') === 'true';
      if (!open) bar.classList.toggle('is-hidden', y > last && y > 240);
      last = y; ticking = false;
    }
    addEventListener('scroll', function () { if (!ticking) { requestAnimationFrame(upd); ticking = true; } }, { passive: true });
    upd();
    /* Phone menu: full screen, links rise in one after another, page scroll locked while open */
    var label = btn && btn.firstChild, shut;
    $all('a', nav).forEach(function (a, i) { a.style.setProperty('--i', i); });
    function menu(o) {
      clearTimeout(shut);
      btn.setAttribute('aria-expanded', o);
      if (label && label.nodeType === 3) label.nodeValue = o ? 'Close' : 'Menu';
      document.documentElement.style.overflow = o ? 'hidden' : '';
      if (o) { bar.classList.remove('is-hidden'); bar.classList.add('is-menu'); requestAnimationFrame(function () { nav.classList.add('is-open'); }); }
      else { nav.classList.remove('is-open'); shut = setTimeout(function () { bar.classList.remove('is-menu'); }, reduced ? 0 : 500); }
    }
    if (btn) {
      btn.addEventListener('click', function () { menu(btn.getAttribute('aria-expanded') !== 'true'); });
      nav.addEventListener('click', function (e) { if (e.target.closest('a') && btn.getAttribute('aria-expanded') === 'true') menu(false); });
      addEventListener('resize', function () { if (innerWidth > 820 && btn.getAttribute('aria-expanded') === 'true') menu(false); });
    }
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn && btn.getAttribute('aria-expanded') === 'true') { btn.click(); btn.focus(); } });
  }

  function smoothLinks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]'); if (!a) return;
      var id = a.getAttribute('href').slice(1); var t = id && document.getElementById(id); if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + id);
    });
  }
  function arriveHash() {
    if (!location.hash) return;
    var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) setTimeout(function () { t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }, 250);
  }

  function blurIn() {
    $all('.blur-in').forEach(function (el) {
      var txt = el.textContent.trim();
      el.setAttribute('aria-label', txt);
      el.innerHTML = txt.split(/\s+/).map(function (w, i) { return '<span class="w" aria-hidden="true" style="--i:' + i + '">' + esc(w) + '</span>'; }).join(' ');
    });
  }

  function parallax() {
    var im = $('[data-parallax]'); if (!im || reduced) return;
    var tick = false;
    function u() { var y = Math.min(scrollY, innerHeight); im.style.transform = 'translate3d(0,' + (y * 0.12) + 'px,0)'; tick = false; }
    addEventListener('scroll', function () { if (!tick) { requestAnimationFrame(u); tick = true; } }, { passive: true });
  }

  /* Ensemble hover preview (asset 137): only where the list's host has data-preview. Off on Home, where photos don't react to the cursor */
  function hoverList() {
    var list = $('[data-preview] .ens'); if (!list || !matchMedia('(hover:hover) and (min-width:901px)').matches) return;
    var prev = document.createElement('div'); prev.className = 'ens-preview'; prev.setAttribute('aria-hidden', 'true'); document.body.appendChild(prev);
    var links = $all('a', list), imgs = links.map(function (a) {
      var d = document.createElement('div'); d.style.backgroundImage = 'url(' + img(a.getAttribute('data-photo')) + ')'; prev.appendChild(d); return d;
    });
    var x = 0, y = 0, tx = 0, ty = 0, rot = 0, cur = -1, live = false;
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; });
    links.forEach(function (a, i) {
      a.addEventListener('mouseenter', function () {
        prev.classList.add('on');
        imgs.forEach(function (im, k) { im.style.zIndex = k === i ? 2 : 1; if (k !== i && k !== cur) im.classList.remove('show'); });
        imgs[i].classList.add('show'); cur = i;
        if (!live) { live = true; x = tx; y = ty; loop(); }
      });
    });
    list.addEventListener('mouseleave', function () { prev.classList.remove('on'); imgs.forEach(function (im) { im.classList.remove('show'); }); cur = -1; setTimeout(function () { live = false; }, 350); });
    function loop() {
      if (!live) return;
      var dx = tx - x; x += dx * .12; y += (ty - y) * .12;
      rot += (Math.max(-8, Math.min(8, dx * .06)) - rot) * .15;
      prev.style.transform = 'translate(' + (x + 36) + 'px,' + (y - 150) + 'px) rotate(' + (reduced ? 0 : rot) + 'deg)';
      requestAnimationFrame(loop);
    }
  }

  /* Collage depth: the overlapping photos drift at different speeds as the page scrolls */
  function collage() {
    var c = $('[data-collage]'); if (!c || reduced || !matchMedia('(min-width:901px)').matches) return;
    var items = $all('.cl', c), rate = [0, -0.1, -0.05, -0.16], tick = false;
    function u() {
      var y = Math.min(scrollY, innerHeight);
      items.forEach(function (a, i) { a.style.translate = '0 ' + (y * (rate[i] || 0)).toFixed(1) + 'px'; });
      tick = false;
    }
    addEventListener('scroll', function () { if (!tick) { requestAnimationFrame(u); tick = true; } }, { passive: true });
  }

  /* Timeline line drawn with scroll progress (asset 015 / 023) */
  function timeline() {
    var tl = $('[data-timeline]'); if (!tl) return;
    var bar = $('.tl__line i', tl), items = $all('li', tl), tick = false;
    function u() {
      var r = tl.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * .6 - r.top) / r.height));
      bar.style.setProperty('--p', reduced ? 1 : p);
      items.forEach(function (li) { var b = li.getBoundingClientRect(); li.classList.toggle('is-past', reduced || b.top < innerHeight * .6); });
      tick = false;
    }
    addEventListener('scroll', function () { if (!tick) { requestAnimationFrame(u); tick = true; } }, { passive: true });
    addEventListener('resize', u); u();
  }

  /* Lightbox with view transitions (asset 130) */
  function lightbox(d) {
    var btns = $all('[data-lb]'); if (!btns.length) return;
    var keys = btns.map(function (b) { return b.getAttribute('data-key'); });
    var lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = '<img alt=""><p class="lb__cap"></p><button class="lb__pv" type="button" aria-label="Previous photo">←</button><button class="lb__nx" type="button" aria-label="Next photo">→</button><button class="lb__x" type="button" aria-label="Close">✕</button>';
    document.body.appendChild(lb);
    var big = $('img', lb), cap = $('.lb__cap', lb), cur = -1, opener = null;
    function vt(fn) { return document.startViewTransition && !reduced ? document.startViewTransition(fn).finished : Promise.resolve(fn()); }
    function set(i) { var k = keys[i], p = d.photos.items[k]; big.src = img(k, 'full'); big.alt = p.alt; cap.textContent = 'Photo: ' + d.photos.credit; cur = i; }
    function open(i) {
      opener = btns[i]; var th = $('img', opener); th.style.viewTransitionName = 'lb-img';
      vt(function () { th.style.viewTransitionName = ''; set(i); big.style.viewTransitionName = 'lb-img'; lb.classList.add('open'); document.documentElement.style.overflow = 'hidden'; })
        .then(function () { $('.lb__x', lb).focus(); });
    }
    function close() {
      var th = $('img', btns[cur]);
      vt(function () { big.style.viewTransitionName = ''; th.style.viewTransitionName = 'lb-img'; lb.classList.remove('open'); document.documentElement.style.overflow = ''; })
        .then(function () { th.style.viewTransitionName = ''; if (opener) opener.focus(); cur = -1; });
    }
    function nav(n) { var i = (cur + n + keys.length) % keys.length; vt(function () { set(i); }); }
    btns.forEach(function (b, i) { b.addEventListener('click', function () { open(i); }); });
    $('.lb__x', lb).onclick = close; $('.lb__pv', lb).onclick = function () { nav(-1); }; $('.lb__nx', lb).onclick = function () { nav(1); };
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    addEventListener('keydown', function (e) {
      if (cur < 0) return;
      if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') nav(-1); if (e.key === 'ArrowRight') nav(1);
      if (e.key === 'Tab') { var f = $all('button', lb), a = document.activeElement, i = f.indexOf(a); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    });
  }

  /* The recording player. Spotify's embed does the playing (full track when signed in to
     Spotify in this browser, a preview otherwise); it sits out of sight under our controls,
     which drive it through Spotify's iFrame API. The API loads when the player comes near
     the screen. If it can't load, Play opens the track on Spotify instead. */
  function player(d) {
    var el = $('[data-player]'); if (!el) return;
    var btn = $('.lp__play', el), range = $('input', el), posEl = $('[data-pos]', el), durEl = $('[data-dur]', el);
    var src = $('.lp__src', el), title = el.getAttribute('data-title'), url = src.href;
    var r = d && d.recording && d.recording.items[0], tracks = (r && r.listen && r.listen.tracks) || [];
    var rows = $all('[data-track]');
    var ctl = null, ready = false, want = false, failed = false, loading = false, dragging = false;
    var dur = +range.max, p = 0;
    function paint() {
      range.style.setProperty('--p', (dur ? Math.min(100, p / dur * 100) : 0) + '%');
      if (!dragging) { range.value = p; posEl.textContent = mmss(p); }
      durEl.textContent = mmss(dur);
    }
    var icon = $('.lp__play path', el);
    function playing(on) {
      if (on !== el.classList.contains('is-playing')) morph(icon, on ? ICON_PLAY : ICON_PAUSE, on ? ICON_PAUSE : ICON_PLAY);
      el.classList.toggle('is-playing', on);
      rows.forEach(function (b) { b.classList.toggle('is-playing', on && b.classList.contains('is-current')); });
      btn.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + title);
    }
    function load() {
      if (loading) return; loading = true;
      window.onSpotifyIframeApiReady = function (API) {
        API.createController($('.lp__embed > div', el), { uri: el.getAttribute('data-uri'), width: 300, height: 80 }, function (c) {
          ctl = c;
          c.addListener('ready', function () { ready = true; el.classList.add('is-ready'); if (want) { want = false; c.play(); } });
          c.addListener('playback_update', function (e) {
            var x = e.data || {};
            if (x.duration) { dur = x.duration / 1000; range.max = Math.round(dur); }
            p = (x.position || 0) / 1000;
            el.classList.toggle('is-loading', !!x.isBuffering);
            playing(!x.isPaused);
            paint();
          });
        });
      };
      var s = document.createElement('script');
      s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.async = true;
      s.onerror = function () { failed = true; el.classList.remove('is-loading'); };
      document.head.appendChild(s);
    }
    function start() {
      if (failed) { window.open(url, '_blank', 'noopener'); return; }
      if (ready) { ctl.play(); return; }
      want = true; el.classList.add('is-loading'); load();
    }
    btn.addEventListener('click', function () {
      if (ready && el.classList.contains('is-playing')) { ctl.pause(); return; }
      start();
    });
    /* Track list: swap the track into the player and play it */
    function pick(i) {
      var t = tracks[i]; if (!t) return;
      var uri = 'spotify:track:' + t.spotify;
      rows.forEach(function (b, k) {
        var on = k === i;
        b.classList.toggle('is-current', on); b.classList.remove('is-playing');
        if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      if (uri === el.getAttribute('data-uri')) { if (!el.classList.contains('is-playing')) start(); return; }
      title = t.title; url = 'https://open.spotify.com/track/' + t.spotify;
      el.setAttribute('data-uri', uri); el.setAttribute('data-title', t.title);
      $('.lp__label', el).textContent = t.label;
      $('.lp__title cite', el).textContent = t.title;
      $('.lp__sub', el).textContent = t.sub;
      src.href = url;
      range.setAttribute('aria-label', 'Position in ' + t.title);
      dur = secs(t.length); range.max = dur; p = 0; paint();
      playing(false);
      el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap');
      if (ready) { el.classList.add('is-loading'); ctl.loadUri(uri); ctl.play(); }
      else start();
    }
    rows.forEach(function (b) { b.addEventListener('click', function () { pick(+b.getAttribute('data-track')); }); });
    range.addEventListener('input', function () {
      dragging = true; posEl.textContent = mmss(+range.value);
      range.style.setProperty('--p', (dur ? range.value / dur * 100 : 0) + '%');
    });
    range.addEventListener('change', function () {
      dragging = false; p = +range.value;
      if (ready) ctl.seek(p);
      paint();
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px 0px' });
      io.observe(el);
    } else load();
  }

  /* Press band on Home: one quote at a time, typed out (asset 028), cleared with a blur
     crossfade (037). The numbers carry a sliding gold line (086) that fills while a quote
     holds (025). Waits until on screen. Hover, keyboard focus, the pause button, scrolling away or a
     hidden tab hold the current quote (typing always finishes). Screen readers get the full list instead. */
  function pressBand(d) {
    var box = $('.pq'); if (!box) return;
    var quotes = d.press.quotes, live = $('.pq__live', box), typed = $('.pq__typed', box), rest = $('.pq__rest', box), src = $('.pq__src', live);
    var nums = $all('[data-q]', box), bar = $('.pq__bar', box), fill = $('.pq__bar i', box), pbtn = $('.pq__pause', box), picon = $('path', pbtn);
    var HOLD = 6500, cur = -1, timer = 0, held = 0, heldAt = 0, paused = false, userPaused = false, visible = false, run = 0;
    var still = reduced || /[?&]shot\b/.test(location.search);
    function slide(i) {
      var b = nums[i]; if (!b) return;
      bar.style.transform = 'translateX(' + b.offsetLeft + 'px)'; bar.style.width = b.offsetWidth + 'px';
      nums.forEach(function (n, k) { if (k === i) n.setAttribute('aria-current', 'true'); else n.removeAttribute('aria-current'); });
    }
    function sleep(ms, id) { return new Promise(function (r) { setTimeout(function () { r(id === run); }, ms); }); }
    function hold(id) {
      /* the line fills over HOLD ms, stopping while paused. Short quotes hold for less time */
      held = 0;
      return new Promise(function (done) {
        (function tick() {
          if (id !== run) return done(false);
          var now = performance.now();
          if (!paused) held += now - (heldAt || now);
          heldAt = now;
          fill.style.transform = 'scaleX(' + Math.min(1, held / HOLD) + ')';
          if (held >= HOLD) return done(true);
          requestAnimationFrame(tick);
        })();
      });
    }
    function show(i) {
      var id = ++run, q = quotes[i], text = '“' + q.text + '”';
      HOLD = Math.max(3200, Math.min(6500, text.length * 24));
      cur = i; slide(i); heldAt = 0; fill.style.transform = 'scaleX(0)';
      live.classList.remove('is-out', 'is-done'); src.textContent = '';
      if (still) {
        typed.textContent = text; rest.textContent = ''; src.textContent = q.source + ' · ' + q.date;
        live.classList.add('is-done'); live.classList.remove('is-fade'); void live.offsetWidth; live.classList.add('is-fade');
        return hold(id).then(function (ok) { if (ok) show((i + 1) % quotes.length); });
      }
      /* the untyped rest is laid out but invisible, so lines never rewrap and the quote can sit centred from the start */
      typed.textContent = ''; rest.textContent = text; live.classList.add('is-typing');
      var step = Math.max(9, Math.min(28, 2600 / text.length)), n = 0;
      (function type() {
        if (id !== run) return;
        n++; typed.textContent = text.slice(0, n); rest.textContent = text.slice(n);
        if (n < text.length) { setTimeout(type, step + Math.random() * step * .7 + (/[,.;]/.test(text[n - 1]) ? step * 4 : 0)); return; }
        live.classList.remove('is-typing'); live.classList.add('is-done');
        src.textContent = q.source + ' · ' + q.date;
        hold(id).then(function (ok) {
          if (!ok) return;
          live.classList.add('is-out');
          sleep(650, id).then(function (ok2) { if (ok2) show((i + 1) % quotes.length); });
        });
      })();
    }
    function setPaused() {
      paused = userPaused || !visible || document.hidden || box.matches(':hover') || !!box.querySelector(':focus-visible');
      box.classList.toggle('is-paused', paused);
    }
    pbtn.addEventListener('click', function () {
      userPaused = !userPaused;
      morph(picon, userPaused ? ICON_PAUSE : ICON_PLAY, userPaused ? ICON_PLAY : ICON_PAUSE);
      pbtn.setAttribute('aria-label', userPaused ? 'Play the quotes' : 'Pause the quotes');
      setPaused();
    });
    nums.forEach(function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-q')); }); });
    box.addEventListener('mouseenter', setPaused); box.addEventListener('mouseleave', setPaused);
    box.addEventListener('focusin', setPaused); box.addEventListener('focusout', function () { setTimeout(setPaused, 0); });
    document.addEventListener('visibilitychange', setPaused);
    addEventListener('resize', function () { slide(cur < 0 ? 0 : cur); });
    slide(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting; setPaused();
        if (visible && cur < 0) show(0);
      }, { threshold: .35 }).observe(box);
    } else { visible = true; show(0); }
  }

  /* Contact form: sends through FormSubmit's AJAX endpoint (address in data.json form.to) */
  function contactForm(d) {
    var f = $('[data-form]'); if (!f) return;
    var cfg = d.form || {}, status = $('.cform__status', f), btn = $('button[type=submit]', f);
    function say(msg, bad) { status.textContent = msg; status.classList.toggle('is-bad', !!bad); }
    f.addEventListener('input', function (e) {
      var fl = e.target.closest('.field');
      if (fl && fl.classList.contains('is-bad') && e.target.checkValidity()) fl.classList.remove('is-bad');
      if (!$('.field.is-bad', f) && status.classList.contains('is-bad')) say('');
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.elements._honey.value) return;
      var bad = $all('[required]', f).filter(function (el) { return !el.checkValidity(); });
      $all('.field', f).forEach(function (x) { x.classList.remove('is-bad'); });
      bad.forEach(function (el) { el.closest('.field').classList.add('is-bad'); });
      if (bad.length) {
        bad[0].focus();
        say(bad[0].type === 'email' && bad[0].value ? 'That email address looks incomplete.' : 'Name, email and message are all needed.', true);
        return;
      }
      if (!cfg.to) { say('The form isn\'t connected yet. Please try again later.', true); return; }
      btn.disabled = true; btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true'); f.classList.add('is-sending'); say('Sending…');
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(cfg.to), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: f.elements['name'].value.trim(), email: f.elements.email.value.trim(), topic: f.elements.topic.value, message: f.elements.message.value.trim(),
          _subject: (cfg.subject || 'Message') + ': ' + f.elements.topic.value, _replyto: f.elements.email.value.trim(), _template: 'table', _captcha: 'false'
        })
      }).then(function (r) { return r.json().then(function (j) { if (!r.ok || String(j.success) !== 'true') throw j; return j; }); })
        .then(function () {
          var who = f.elements['name'].value.trim().split(/\s+/)[0];
          btn.classList.remove('is-loading'); btn.classList.add('is-ok'); btn.removeAttribute('aria-busy'); say('Sent.');
          setTimeout(function () {
            f.classList.remove('is-sending'); f.classList.add('is-sent');
            f.innerHTML = '<div class="cform__done" tabindex="-1"><span class="label">Sent</span><p>Thank you, ' + esc(who) + '. Your message is on its way to Jamie.</p></div>';
            $('.cform__done', f).focus();
          }, reduced ? 0 : 1100);
        })
        .catch(function () {
          btn.disabled = false; btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy'); f.classList.remove('is-sending');
          btn.classList.remove('is-shake'); void btn.offsetWidth; btn.classList.add('is-shake');
          say('That didn\'t go through. Please try again in a moment.', true);
        });
    });
  }

  function jumpButton() {
    var j = $('.jump'), idx = $('.ph-index'); if (!j || !idx) return;
    addEventListener('scroll', function () { j.classList.toggle('on', idx.getBoundingClientRect().bottom < 0); }, { passive: true });
  }

  /* .ics download */
  function bindCalendar() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ics]'); if (!b) return;
      var g = JSON.parse(b.getAttribute('data-ics'));
      function e2(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n'); }
      function two(n) { return (n < 10 ? '0' : '') + n; }
      var dp = g.date.split('-'), tp = (g.time || '19:30').split(':');
      var s = new Date(+dp[0], +dp[1] - 1, +dp[2], +tp[0], +tp[1]), en = new Date(s.getTime() + 2 * 3600e3);
      function st(x) { return x.getFullYear() + two(x.getMonth() + 1) + two(x.getDate()) + 'T' + two(x.getHours()) + two(x.getMinutes()) + '00'; }
      var now = new Date(), stamp = now.getUTCFullYear() + two(now.getUTCMonth() + 1) + two(now.getUTCDate()) + 'T' + two(now.getUTCHours()) + two(now.getUTCMinutes()) + '00Z';
      var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jamie Loback//Season//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
        'UID:' + g.date + '-' + plain(g.title).replace(/\W+/g, '-').toLowerCase() + '@jamieloback',
        'DTSTAMP:' + stamp, 'DTSTART;TZID=America/Toronto:' + st(s), 'DTEND;TZID=America/Toronto:' + st(en),
        'SUMMARY:' + e2(plain(g.title) + ' (' + g.ensemble + ')'), 'LOCATION:' + e2(g.venue + (g.address ? ', ' + g.address : '')),
        'DESCRIPTION:' + e2(plain(g.programme) + (g.tickets ? '\nTickets: ' + g.tickets : '')), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), a = document.createElement('a');
      a.href = url; a.download = plain(g.title).replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-') + '-' + g.date + '.ics';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    });
  }

  /* Copy biography as rich text (titles stay italic), plain-text fallback */
  function bindCopy(d) {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-copy-bio]');
      if (b) {
        var which = b.getAttribute('data-copy-bio'), paras = which === 'short' ? [d.bio.short] : d.bio.long;
        var html = paras.map(function (p) { return '<p>' + esc(p).replace(/\*([^*]+)\*/g, '<i>$1</i>') + '</p>'; }).join('');
        var text = paras.map(plain).join('\n\n');
        done(b, write(html, text));
        return;
      }
      var c = e.target.closest('[data-copy-link]');
      if (c) {
        var url = new URL(c.getAttribute('data-copy-link'), location.href).href;
        var p = navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject();
        p.then(function () { flash(c, 'Copied'); }, function () { flash(c, 'Copy failed'); });
      }
    });
    function write(html, text) {
      if (navigator.clipboard && window.ClipboardItem) {
        return navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
          .catch(function () { return navigator.clipboard.writeText(text); });
      }
      if (navigator.clipboard) return navigator.clipboard.writeText(text);
      return new Promise(function (res, rej) {
        var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
        try { document.execCommand('copy') ? res() : rej(); } catch (x) { rej(); } t.remove();
      });
    }
    function done(b, p) {
      var m = b.parentNode.querySelector('.copied');
      p.then(function () { m.textContent = 'Copied'; }, function () { m.textContent = 'Copy failed'; });
      m.classList.add('on'); setTimeout(function () { m.classList.remove('on'); }, 2200);
    }
    function flash(btn, msg) { var o = btn.textContent; btn.textContent = msg; setTimeout(function () { btn.textContent = o; }, 1800); }
  }

  /* Test captures only (?shot): show everything and keep heroes at a normal height in tall headless windows */
  if (/[?&]shot(&|=|$)/.test(location.search)) {
    reduced = true;
    var st = document.createElement('style');
    st.textContent = '[data-reveal],[data-stagger]>*{opacity:1!important;transform:none!important;transition:none!important}.blur-in .w,.cl,.cl img{clip-path:none!important;animation:none!important;opacity:1!important;filter:none!important;transform:none!important}' + '.jl-bar{position:absolute}.reel__strip{transition:none!important}.ph-grid img{-webkit-mask-image:none!important;mask-image:none!important;animation:none!important}.divider path{stroke-dashoffset:0!important;animation:none!important}.divider::before,.divider::after{transform:none!important}';
    document.head.appendChild(st);
  }

  /* ---------- Boot ---------- */
  blurIn(); header(); parallax(); smoothLinks(); bindCalendar();
  var hosts = $all('[data-render]');
  if (!hosts.length) { revealAll(); arriveHash(); return; }
  fetch('data.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    hosts.forEach(function (h) { var fn = T[h.getAttribute('data-render')]; if (fn) h.innerHTML = fn(d); });
    $all('[data-hide-empty]').forEach(function (s) { var h = $('[data-render]', s); if (h && !h.innerHTML.trim()) s.hidden = true; });
    fillText(); revealAll(); collage(); hoverList(); player(d); pressBand(d); timeline(); lightbox(d); jumpButton(); contactForm(d); bindCopy(d); arriveHash();
  }).catch(function () { revealAll(); arriveHash(); });
})();
