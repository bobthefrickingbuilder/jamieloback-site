/* Jamie Loback: renders data.json into [data-render] hosts and runs the page behaviour.
   Effects adapted from the webassets library: 001 reveal, 015 path draw, 049 blur-in words,
   112 bokeh lights, 130 view-transition lightbox, 137 hover image list, 141 page transitions, 153 smart header. */
(function () {
  'use strict';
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
    film: function (d) {
      return '<div class="film__track"><div class="film__unit">' + d.home.film.map(function (k) {
        var p = d.photos.items[k], land = p.w > p.h;
        return '<a href="photos.html" tabindex="-1"><img src="' + img(k) + '" srcset="' + img(k) + ' 760w, ' + img(k, 'full') + ' 1800w" sizes="' + (land ? '(min-width:901px) 780px, 520px' : '(min-width:901px) 420px, 280px') +
          '" width="' + p.w + '" height="' + p.h + '" alt="' + esc(p.alt) + '"' + '></a>';
      }).join('') + '</div></div>';
    },
    heroNext: function (d) {
      var g = split(d).upcoming[0];
      if (!g) return '';
      return '<a href="season.html"><span class="label">Next performance</span><b>' + md(g.title) + '</b><span>' + dateLong(g) + ' · ' + esc(g.venue) + '</span></a>';
    },
    quotes: function (d) {
      return d.press.quotes.map(function (q) {
        return '<blockquote class="quote"><p>“' + esc(q.text) + '”</p><footer>' + esc(q.source) + ', ' + esc(q.date) + '</footer></blockquote>';
      }).join('');
    },
    ensembles: function (d) {
      return '<ul class="ens">' + d.ensembles.items.map(function (e, i) {
        return '<li data-reveal><a href="' + esc(e.url) + '" target="_blank" rel="noopener" data-photo="' + esc(e.photo) + '">' +
          '<div><h3>' + esc(e.name) + '</h3><span class="ens__meta label">' + esc(e.title) + ' · since ' + esc(e.since) + '</span></div>' +
          '<p>' + esc(e.text) + '</p><span class="ens__go">Visit</span></a></li>';
      }).join('') + '</ul>';
    },
    premieres: function (d) {
      return '<ol class="plist" data-stagger>' + d.premieres.items.map(function (p) {
        return '<li><span class="plist__year">' + esc(p.year) + '</span><span class="plist__work"><cite>' + esc(p.work) + '</cite></span>' +
          '<span class="plist__who"><b>' + esc(p.composer) + '</b> · ' + esc(p.detail) + '</span></li>';
      }).join('') + '</ol>';
    },
    recording: function (d) {
      return d.recording.items.map(function (r) {
        return '<div class="album" data-reveal><span class="label">Recording · ' + esc(r.year) + '</span><h3><cite>' + esc(r.title) + '</cite></h3>' +
          '<p class="album__by">' + esc(r.artist) + ', conducted by Jamie Loback</p><p>' + esc(r.detail) + '</p>' +
          '<div class="album__links">' + r.links.map(function (l) { return ext(l.url, esc(l.label)); }).join('') + '</div></div>';
      }).join('');
    },
    recognition: function (d) {
      return '<ul class="recog" data-stagger>' + d.recognition.items.map(function (r) {
        return '<li><div class="recog__year">' + esc(r.year) + '</div><div class="recog__text">' + esc(r.text) + '</div><div class="recog__detail">' + esc(r.detail) + '</div></li>';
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
        return '<li><a href="#set-' + (i + 1) + '"><span>' + String(i + 1).padStart(2, '0') + '</span><b>' + esc(g.title) + '</b><em>' + esc(g.date) + '</em></a></li>';
      }).join('') + '<li><a href="#press"><span>' + String(d.photos.groups.length + 1).padStart(2, '0') + '</span><b>Press photos</b><em>Download</em></a></li></ol>';
    },
    photoGroups: function (d) {
      var n = 0;
      return d.photos.groups.map(function (g, i) {
        return '<section class="ph-group" id="set-' + (i + 1) + '"><div class="ph-group__head" data-reveal><span>' + String(i + 1).padStart(2, '0') + '</span><h2>' + esc(g.title) + '</h2><em>' + esc(g.date) + '</em></div>' +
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
  function revealAll() {
    var els = $all('[data-reveal],[data-stagger],[data-beat-draw],.sec-head');
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (e) {
      if (e.hasAttribute('data-stagger')) Array.prototype.forEach.call(e.children, function (c, i) { c.style.transitionDelay = (i * 90) + 'ms'; });
      io.observe(e);
    });
  }
  function beatLengths() {
    $all('[data-beat-draw] path').forEach(function (p) { try { p.style.setProperty('--len', Math.ceil(p.getTotalLength() + 2)); } catch (e) {} });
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
    if (btn) btn.addEventListener('click', function () {
      var o = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', o); nav.classList.toggle('is-open', o);
    });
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

  /* Candle bokeh in the landing panel (asset 112, warm hues only, slow) */
  function bokeh() {
    var cv = $('[data-bokeh]'); if (!cv || reduced) return;
    var ctx = cv.getContext('2d'), W, H, dpr = Math.min(2, devicePixelRatio || 1), orbs = [], run = true;
    function sprite(r, a, blur) {
      var pad = Math.ceil(blur * 2) + 2, c = document.createElement('canvas'); c.width = c.height = (r + pad) * 2;
      var g = c.getContext('2d'), cx = r + pad; g.filter = 'blur(' + blur + 'px)';
      var gr = g.createRadialGradient(cx, cx, 0, cx, cx, r);
      gr.addColorStop(0, 'rgba(240,196,130,' + (a * .35) + ')'); gr.addColorStop(.8, 'rgba(232,180,112,' + (a * .5) + ')'); gr.addColorStop(1, 'rgba(250,214,160,' + (a * .8) + ')');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cx, r, 0, 6.283); g.fill(); return c;
    }
    function size() {
      var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      orbs = []; var n = Math.round(Math.min(20, W * H / 32000));
      for (var i = 0; i < n; i++) { var z = Math.random(), r = 8 + z * 46; orbs.push({ x: Math.random() * W, y: Math.random() * H, r: r, z: z, img: sprite(r * dpr, .55 + z * .45, (1 - z) * 7 * dpr), vy: -.05 - z * .16, ph: Math.random() * 6.28 }); }
      orbs.sort(function (a, b) { return a.z - b.z; });
    }
    size(); addEventListener('resize', size);
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(f); });
    function f(t) {
      if (!run) return;
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      orbs.forEach(function (o) {
        o.y += o.vy; if (o.y < -o.r * 2) { o.y = H + o.r; o.x = Math.random() * W; }
        ctx.globalAlpha = .22 + .2 * Math.sin(t / 1600 + o.ph);
        var s = o.img.width / dpr; ctx.drawImage(o.img, o.x - s / 2, o.y - s / 2, s, s);
      });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }

  function parallax() {
    var im = $('[data-parallax]'); if (!im || reduced) return;
    var tick = false;
    function u() { var y = Math.min(scrollY, innerHeight); im.style.transform = 'translate3d(0,' + (y * 0.12) + 'px,0)'; tick = false; }
    addEventListener('scroll', function () { if (!tick) { requestAnimationFrame(u); tick = true; } }, { passive: true });
  }

  function cue() {
    var c = $('.jl-cue'); if (!c) return;
    var t = setTimeout(function () { if (scrollY < 40) c.classList.add('is-on'); }, 3000);
    addEventListener('scroll', function () { if (scrollY > 40) { clearTimeout(t); c.classList.remove('is-on'); } }, { passive: true });
  }

  /* Ensemble hover preview (asset 137) */
  function hoverList() {
    var list = $('.ens'); if (!list || !matchMedia('(hover:hover) and (min-width:901px)').matches) return;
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

  /* Filmstrip (asset 011 scroll marquee): the unit is cloned until it covers the screen twice;
     it drifts left, speeds up with scroll, and eases to a stop under the pointer. */
  function film() {
    var f = $('[data-film]'); if (!f || reduced) return;
    var track = $('.film__track', f), unit = $('.film__unit', track);
    if (!unit) return;
    var imgs = $all('img', unit), w = 0, x = 0, last = scrollY, boost = 0, speed = 1, target = 1, run = true;
    function measure() {
      w = unit.offsetWidth + parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || 0);
      while (track.scrollWidth < innerWidth * 2 + w) { var c = unit.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); }
    }
    Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); })).then(measure);
    measure(); addEventListener('resize', measure);
    f.addEventListener('mouseenter', function () { target = 0; });
    f.addEventListener('mouseleave', function () { target = 1; });
    new IntersectionObserver(function (e) { run = e[0].isIntersecting; if (run) requestAnimationFrame(frame); }).observe(f);
    function frame() {
      if (!run) return;
      var v = scrollY - last; last = scrollY;
      boost += (Math.min(40, Math.abs(v)) * 0.5 - boost) * 0.1;
      speed += (target - speed) * 0.06;
      x -= (0.45 + boost) * speed;
      if (w) x = ((x % w) - w) % w;
      track.style.transform = 'translate3d(' + x + 'px,0,0)';
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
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
    st.textContent = '[data-reveal],[data-stagger]>*{opacity:1!important;transform:none!important;transition:none!important}.blur-in .w,.jl-land__fade,.mosaic figure,.mosaic img{clip-path:none!important;animation:none!important;opacity:1!important;filter:none!important;transform:none!important}' + (innerHeight > 1300 ? '.jl-land{min-height:820px!important;height:820px}.film{height:440px!important}' : '') + '.jl-bar{position:absolute}';
    document.head.appendChild(st);
  }

  /* ---------- Boot ---------- */
  blurIn(); beatLengths(); header(); bokeh(); parallax(); cue(); smoothLinks(); bindCalendar();
  var hosts = $all('[data-render]');
  if (!hosts.length) { revealAll(); arriveHash(); return; }
  fetch('data.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    hosts.forEach(function (h) { var fn = T[h.getAttribute('data-render')]; if (fn) h.innerHTML = fn(d); });
    $all('[data-hide-empty]').forEach(function (s) { var h = $('[data-render]', s); if (h && !h.innerHTML.trim()) s.hidden = true; });
    beatLengths(); revealAll(); film(); hoverList(); timeline(); lightbox(d); jumpButton(); bindCopy(d); arriveHash();
  }).catch(function () { revealAll(); arriveHash(); });
})();
