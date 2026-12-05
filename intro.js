/* Intro (front page only), after the one on matthewmenardmusic.com.
   J and L appear in the centre with the candle rule between them, as on the tab icon.
   The rule swings flat and stretches, the initials glide to their places and the rest of
   each name unfurls out of them into the JAMIE / LOBACK logo. A click (or tap, Enter or
   Space) breaks the screen into flip tiles in a wave from that point, revealing the page.

   The inline script in <head> decides before first paint: never with reduced motion,
   once per browser, never when arriving from another page of the site. Add ?intro to the
   address to see it again. If this file fails to load, the head script and a CSS failsafe
   take the cover away after 3 s. */
(function () {
  'use strict';
  var root = document.documentElement;
  var intro = document.querySelector('[data-intro]');
  var skipBtn = document.querySelector('[data-jli-skip]');
  if (!intro) return;
  if (!root.classList.contains('intro-on') || !intro.animate) { finish(); return; }

  /* Timing in ms. Tune here. */
  var T = {
    APPEAR: 700,          // J | L fade, rise and sharpen in the centre
    HOLD: 350,            // pause on the initials
    MOVE: 1150,           // initials glide, rule swings flat, each letter's own unfurl
    STAGGER: 120,         // between letters, counted out from each initial
    EASE: 'cubic-bezier(.16,1,.3,1)',
    RISE: 34,             // px each letter rises from
    SPREAD: .6,           // how far letters start from their initial (1 = on top of it)
    HINT_DELAY: 450,
    TILE: 110,            // target tile size in px; fitted to the screen exactly
    MIN_COLS: 4,
    FLIP_SPREAD: 650,     // delay from the click point to the farthest tile
    FLIP_JITTER: 90,
    FLIP: 950,
    FLIP_EASE: 'cubic-bezier(.65,0,.35,1)',
    DIP: .92,
    SKIP_FADE: 250
  };

  var stage = intro.querySelector('.jli-stage');
  var tileLayer = intro.querySelector('.jli-tiles');
  var hint = intro.querySelector('.jli-hint');
  var rows = [].slice.call(stage.querySelectorAll('.jli-row'));
  var rule = stage.querySelector('.jli-rule');
  var state = 'revealing', anims = [], tiles = null;

  try { localStorage.setItem('jl-intro-played', '1'); } catch (e) {}
  root.classList.add('intro-run');
  intro.classList.add('is-running');
  if (skipBtn) skipBtn.classList.add('is-running');
  document.body.style.overflow = 'hidden';
  hint.textContent = matchMedia('(hover: none) and (pointer: coarse)').matches ? 'Tap anywhere' : 'Click anywhere';

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function centre(b) { return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }

  function reveal() {
    var font = document.fonts && document.fonts.load ? document.fonts.load('600 60px "Instrument Sans"') : Promise.resolve();
    return Promise.race([font, sleep(1200)]).then(function () {
      if (state !== 'revealing') return;
      var cx = innerWidth / 2, cy = innerHeight / 2;
      var J = rows[0].children[0], L = rows[1].children[0];
      var jb = J.getBoundingClientRect(), lb = L.getBoundingClientRect(), rb = rule.getBoundingClientRect();
      var em = parseFloat(getComputedStyle(stage).fontSize), gap = em * .55;
      /* Where the initials start: side by side, centred, split by the upright rule */
      var off = [
        { x: (cx - gap / 2 - jb.width) - jb.left, y: cy - centre(jb).y },
        { x: (cx + gap / 2) - lb.left, y: cy - centre(lb).y }
      ];
      var moveAt = T.APPEAR + T.HOLD, total = moveAt + T.MOVE, last = total;

      rows.forEach(function (row, w) {
        var o = off[w];
        [].forEach.call(row.children, function (ch, k) {
          if (k === 0) {
            anims.push(ch.animate([
              { opacity: 0, transform: 'translate(' + o.x + 'px,' + (o.y + T.RISE) + 'px) scale(.94)', filter: 'blur(10px)', easing: T.EASE },
              { opacity: 1, transform: 'translate(' + o.x + 'px,' + o.y + 'px) scale(1)', filter: 'blur(0px)', offset: T.APPEAR / total },
              { opacity: 1, transform: 'translate(' + o.x + 'px,' + o.y + 'px) scale(1)', filter: 'blur(0px)', offset: moveAt / total, easing: T.EASE },
              { opacity: 1, transform: 'translate(0px,0px) scale(1)', filter: 'blur(0px)' }
            ], { duration: total, fill: 'both' }));
            return;
          }
          var delay = moveAt + k * T.STAGGER;
          anims.push(ch.animate([
            { opacity: 0, transform: 'translate(' + (o.x * T.SPREAD) + 'px,' + T.RISE + 'px) scale(.94)', filter: 'blur(10px)' },
            { opacity: 1, transform: 'translate(0px,0px) scale(1)', filter: 'blur(0px)' }
          ], { duration: T.MOVE, delay: delay, easing: T.EASE, fill: 'both' }));
          last = Math.max(last, delay + T.MOVE);
        });
      });

      /* The rule: upright between the initials, then it swings flat and stretches to full width */
      var rc = centre(rb), up = Math.min(1, (em * 1.25) / rb.width);
      var rt = 'translate(' + (cx - rc.x) + 'px,' + (cy - rc.y) + 'px) rotate(90deg) scaleX(' + up + ')';
      anims.push(rule.animate([
        { opacity: 0, transform: rt, easing: T.EASE },
        { opacity: 1, transform: rt, offset: T.APPEAR / total },
        { opacity: 1, transform: rt, offset: moveAt / total, easing: T.EASE },
        { opacity: 1, transform: 'translate(0px,0px) rotate(0deg) scaleX(1)' }
      ], { duration: total, fill: 'both' }));

      stage.classList.remove('is-waiting');
      return sleep(last).then(function () {
        if (state !== 'revealing') return;
        state = 'waiting'; anims = [];
        hint.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
          { duration: 900, delay: T.HINT_DELAY, easing: T.EASE, fill: 'both' });
        tiles = buildTiles(); /* ready before the click, so the wave starts on the next frame */
      });
    });
  }

  /* Full-screen grid. Each tile's face holds a copy of the logo, offset so the copies line up
     into one picture. No back face: past 90° the tile is see-through and the page shows. */
  function buildTiles() {
    var W = innerWidth, H = innerHeight;
    var cols = Math.max(T.MIN_COLS, Math.round(W / T.TILE)), cw = W / cols;
    var nrows = Math.max(1, Math.round(H / cw)), ch = H / nrows;
    var slice = stage.cloneNode(true);
    slice.classList.remove('is-waiting'); slice.classList.add('jli-stage--slice');
    slice.style.width = W + 'px'; slice.style.height = H + 'px';
    [].forEach.call(slice.querySelectorAll('*'), function (n) { n.style.cssText = ''; });
    var frag = document.createDocumentFragment(), list = [];
    for (var r = 0; r < nrows; r++) {
      for (var c = 0; c < cols; c++) {
        var tile = document.createElement('div'); tile.className = 'jli-tile';
        tile.style.cssText = 'left:' + c * cw + 'px;top:' + r * ch + 'px;width:' + cw + 'px;height:' + ch + 'px';
        var card = document.createElement('div'); card.className = 'jli-card';
        var face = document.createElement('div'); face.className = 'jli-face';
        var copy = slice.cloneNode(true);
        copy.style.left = (.5 - c * cw) + 'px'; copy.style.top = (.5 - r * ch) + 'px';
        face.appendChild(copy); card.appendChild(face); tile.appendChild(card); frag.appendChild(tile);
        list.push({ card: card, x: c * cw + cw / 2, y: r * ch + ch / 2 });
      }
    }
    tileLayer.textContent = ''; tileLayer.appendChild(frag);
    return { W: W, H: H, list: list };
  }

  function breakApart(x, y) {
    if (state !== 'revealing' && state !== 'waiting') return;
    state = 'breaking';
    anims.forEach(function (a) { a.finish(); });
    if (!tiles || tiles.W !== innerWidth || tiles.H !== innerHeight) tiles = buildTiles();
    hint.getAnimations().forEach(function (a) { a.cancel(); });
    intro.classList.add('is-breaking');
    root.classList.add('intro-out'); /* the page's own entrance starts as the tiles turn */
    var W = tiles.W, H = tiles.H;
    var far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
    var turn = [
      { transform: 'rotateY(0deg) scale(1)' },
      { transform: 'rotateY(90deg) scale(' + T.DIP + ')', offset: .5 },
      { transform: 'rotateY(180deg) scale(1)' }
    ];
    Promise.all(tiles.list.map(function (t) {
      return t.card.animate(turn, {
        duration: T.FLIP, easing: T.FLIP_EASE, fill: 'forwards',
        delay: (Math.hypot(t.x - x, t.y - y) / far) * T.FLIP_SPREAD + Math.random() * T.FLIP_JITTER
      }).finished;
    })).then(finish, finish);
  }

  function skip() {
    if (state === 'done') return;
    var hadFocus = document.activeElement === skipBtn;
    state = 'breaking';
    root.classList.add('intro-out');
    intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.SKIP_FADE, fill: 'forwards' }).finished.then(function () {
      finish();
      if (hadFocus) { var m = document.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }
    });
  }

  function finish() {
    state = 'done';
    if (intro.parentNode) intro.remove();
    if (skipBtn && skipBtn.parentNode) skipBtn.remove();
    root.classList.remove('intro-on', 'intro-run', 'intro-out');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    removeEventListener('resize', onResize);
  }

  function onKey(e) {
    if (e.key === 'Escape') skip();
    else if ((e.key === 'Enter' || e.key === ' ') && !(e.target.closest && e.target.closest('[data-jli-skip]'))) {
      e.preventDefault(); breakApart(innerWidth / 2, innerHeight / 2);
    }
  }
  function onResize() { if (state === 'waiting') tiles = null; }

  intro.addEventListener('pointerup', function (e) { if (e.isPrimary) breakApart(e.clientX, e.clientY); });
  if (skipBtn) skipBtn.addEventListener('click', skip);
  document.addEventListener('keydown', onKey);
  addEventListener('resize', onResize);
  /* A page restored from the back/forward cache never shows the intro */
  addEventListener('pageshow', function (e) { if (e.persisted && state !== 'done') finish(); });

  reveal();
})();
