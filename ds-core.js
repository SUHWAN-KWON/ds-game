/* DS GAMES · 공통 도우미 (신규 게임 28종 공용)
   - 버전 확인(캐시된 옛 페이지 자동 새로고침)
   - 저장(localStorage), 토스트, 사운드(Web Audio 자체 합성), 캔버스 화면 맞춤 */
(function () {
  'use strict';
  var scr = document.currentScript;
  var vm = scr && /[?&]v=([^&]+)/.exec(scr.src || '');
  var BUILD = vm ? decodeURIComponent(vm[1]) : null;

  /* ---------- version guard ----------
     A page counts as up to date when EITHER the script tag (?v=) or the page URL
     (?v=) already carries the version in version.json. Checking only the script tag
     made a cached page bounce forever (old ?v in the tag, new v in version.json),
     so the page URL is honoured too and the reload happens at most once per build. */
  function pageBuild() {
    var m = /[?&]v=([^&]+)/.exec(location.search || '');
    return m ? decodeURIComponent(m[1]) : null;
  }
  function withBuild(v) {
    var q = (location.search || '').replace(/^\?/, '').split('&').filter(function (s) {
      return s && !/^v=/.test(s);
    });
    q.unshift('v=' + encodeURIComponent(v));
    return location.pathname + '?' + q.join('&') + (location.hash || '');
  }
  if (BUILD) {
    var tried = null;
    try { tried = sessionStorage.getItem('dsBuildTried'); } catch (e) {}
    try {
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var v = String(j.v);
          if (v === BUILD || pageBuild() === v) {         /* already on this build */
            try { sessionStorage.removeItem('dsBuildTried'); } catch (e) {}
            return;
          }
          if (tried === v) return;                        /* reloaded once already — never loop */
          try { sessionStorage.setItem('dsBuildTried', v); } catch (e) {}
          location.replace(withBuild(v));
        }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- tiny helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function ri(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function best(key, val) {
    var b = +(store.get(key, 0) || 0);
    if (val == null) return b;
    if (val > b) { store.set(key, val); return val; }
    return b;
  }

  /* ---------- audio ---------- */
  var AC = null, MASTER = null;
  function ctx() {
    if (AC) return AC;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try {
      AC = new C();
      MASTER = AC.createGain(); MASTER.gain.value = 0.45; MASTER.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }
  function wake() { var a = ctx(); if (a && a.state === 'suspended') { try { a.resume(); } catch (e) {} } }
  document.addEventListener('pointerdown', wake, { passive: true });
  document.addEventListener('keydown', wake, { passive: true });

  function tone(o) {
    o = o || {};
    var a = ctx(); if (!a) return;
    var t = a.currentTime + (o.delay || 0), d = o.d || 0.12, f = o.f || 440, v = o.v == null ? 0.25 : o.v;
    var osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(MASTER);
    osc.start(t); osc.stop(t + d + 0.04);
  }
  function noise(o) {
    o = o || {};
    var a = ctx(); if (!a) return;
    var t = a.currentTime + (o.delay || 0), d = o.d || 0.15, v = o.v == null ? 0.2 : o.v;
    var n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = o.lp ? 'lowpass' : 'highpass'; f.frequency.value = o.f || 900;
    var g = a.createGain(); g.gain.value = v;
    src.connect(f); f.connect(g); g.connect(MASTER); src.start(t);
  }
  var sfx = {
    tap: function () { tone({ f: 720, d: 0.05, type: 'square', v: 0.12 }); },
    click: function () { tone({ f: 520, f2: 880, d: 0.07, type: 'triangle', v: 0.2 }); },
    coin: function () { tone({ f: 988, d: 0.08, type: 'square', v: 0.16 }); tone({ f: 1319, d: 0.12, type: 'square', v: 0.14, delay: 0.07 }); },
    ok: function () { tone({ f: 660, d: 0.1, type: 'triangle', v: 0.2 }); tone({ f: 990, d: 0.16, type: 'triangle', v: 0.18, delay: 0.08 }); },
    bad: function () { tone({ f: 200, f2: 90, d: 0.24, type: 'sawtooth', v: 0.18 }); },
    pop: function () { tone({ f: 900, f2: 1500, d: 0.07, type: 'sine', v: 0.18 }); },
    boom: function () { noise({ d: 0.3, v: 0.28, f: 220, lp: true }); tone({ f: 120, f2: 50, d: 0.3, type: 'sine', v: 0.3 }); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone({ f: f, d: 0.18, type: 'triangle', v: 0.2, delay: i * 0.09 }); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone({ f: f, d: 0.2, type: 'triangle', v: 0.18, delay: i * 0.12 }); }); }
  };

  /* ---------- toast ---------- */
  var toastEl = null, toastTimer = 0;
  function toast(msg, ms) {
    if (!toastEl) { toastEl = el('div', 'ds-toast'); document.body.appendChild(toastEl); }
    toastEl.innerHTML = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 1200);
  }

  /* ---------- canvas view (letterbox logical coords) ---------- */
  function view(cv, LW, LH) {
    var c = cv.getContext('2d'), w = 300, h = 400, s = 1, ox = 0, oy = 0, dpr = 1;
    function resize() {
      var r = cv.getBoundingClientRect();
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      s = Math.min(w / LW, h / LH); ox = (w - LW * s) / 2; oy = (h - LH * s) / 2;
    }
    resize();
    window.addEventListener('resize', function(){ resize(); if (o && o.onresize) o.onresize(); });
    if (window.ResizeObserver) new ResizeObserver(function(){ resize(); if (o && o.onresize) o.onresize(); }).observe(cv);
    var o = {
      lw: LW, lh: LH, ctx: c,
      get w() { return w; }, get h() { return h; }, get scale() { return s; },
      begin: function (bg) {
        // paint the whole canvas first so the letterbox around the playfield
        // matches the game's own background instead of showing dark pillars
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); }
        else c.clearRect(0, 0, cv.width, cv.height);
        c.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
      },
      pt: function (e) {
        var r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
      },
      resize: resize, onresize: null
    };
    return o;
  }

  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 15); } catch (e) {} }

  /* ---------- pinch zoom guard ----------
     iOS ignores user-scalable=no, so a two-finger zoom has to be cancelled here:
     the Safari gesture events plus multi-touch move defaults. Single-finger taps,
     drags and page scrolling are left alone. */
  function installZoomGuard() {
    if (window.__dsZoomGuard) return;
    window.__dsZoomGuard = true;
    function block(e) { if (e.cancelable !== false) e.preventDefault(); }
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
      document.addEventListener(t, block, { passive: false });
    });
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) block(e);
    }, { passive: false });
  }
  installZoomGuard();

  window.DS = {
    $: $, $$: $$, el: el, clamp: clamp, rand: rand, ri: ri, pick: pick, shuffle: shuffle, fmt: fmt,
    store: store, best: best, sfx: sfx, tone: tone, noise: noise, toast: toast, view: view,
    vibrate: vibrate, build: BUILD, ac: ctx, zoomGuard: installZoomGuard,
    home: function () { location.href = 'index.html' + location.search; }
  };
})();
