/* ============================================================
   THESMALLBOOK, 🌊 DEEP DIVE READER (deepdive.js) · v300
   The Gold reader: one chapter's idea, taken all the way.
   • Reader mode: a real paper page, progress bar, TTS listen.
   • Entitlement, not the wall: the sample dive is free for
     everyone; the rest ask for Gold even while the wall is off,
     because this is what Gold IS. Founder sees everything.
   ============================================================ */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var DIVES = window.TSB_DEEPDIVES || [];
  function byId(id) { for (var i = 0; i < DIVES.length; i++) if (DIVES[i].id === id) return DIVES[i]; return null; }
  function bookOf(bookId) { var B = window.BOOKS || []; for (var i = 0; i < B.length; i++) if (B[i].id === bookId) return B[i]; return null; }
  function isGold() {
    try { if (window.TSB_PAYWALL && TSB_PAYWALL.isGold && TSB_PAYWALL.isGold()) return true; } catch (e) {}
    try { if (window.TSB_GOLD && TSB_GOLD.isGold && TSB_GOLD.isGold()) return true; } catch (e) {}
    return false;
  }

  var current = null, listenOn = false;

  function gateCard(d) {
    var gate = $("ddGate");
    gate.hidden = false;
    gate.innerHTML =
      '<div class="dd-gate"><div class="dd-gate__emoji">🌊</div>' +
      '<h2>This one is a Gold read</h2>' +
      '<p class="dd-gate__p">' + esc(d.hook) + '</p>' +
      '<div class="dd-gate__row">' +
        '<a class="dd-gate__go" href="gold.html">👑 UNLOCK WITH GOLD</a>' +
        '<a class="dd-gate__try" href="deepdive.html?id=dd-atomic-identity">READ THE SAMPLE FIRST</a>' +
      '</div>' +
      '<small class="dd-gate__tiny">The books stay open, every lesson. Gold is this: the layer underneath, one chapter at a time.</small></div>';
    document.title = "A Gold deep dive | TheSmallBook";
  }

  var narr = [];   /* v439: one narrated part per paragraph, so the yellow pill follows the spoken paragraph */
  function clearSpeaking() {
    var old = document.querySelectorAll(".dd-p.is-reading");
    for (var i = 0; i < old.length; i++) old[i].classList.remove("is-reading");
  }
  window.addEventListener("tsb:ap-line", function (ev) {
    if (!current) return;
    var det = (ev && ev.detail) || {};
    var live = !!det.playing || (det.total > 0 && livePlayerOn());
    clearSpeaking();
    if (!det.total || det.idx < 0) return;
    /* docQueue parts: 0 title, then for each paragraph a label part and a text part */
    var k = Math.max(0, Math.floor((det.idx - 2) / 2));
    if (k >= narr.length) return;
    var el = document.querySelector('.dd-p[data-dd-k="' + k + '"]');
    if (!el) return;
    if (live || det.playing) {
      el.classList.add("is-reading");
      try {
        var r = el.getBoundingClientRect();
        if (r.top < 80 || r.bottom > (window.innerHeight || 800) - 130) el.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (e) {}
    }
  });
  function livePlayerOn() {
    try { if (window.TSB_AUDIO && TSB_AUDIO.state) { var st = TSB_AUDIO.state(); return !!(st && st.playing); } } catch (e) {}
    return false;
  }
  function playCurrent(opt) {
    var A = window.TSB_AUDIO, d = current;
    if (!A || !d || !narr.length) return false;
    A.playDoc(d.id, d.title, (d.chapterLabel || "") + " · narrated by your app", narr, opt || {});
    return true;
  }
  /* v439: restore mid-dive after a page change or tab switch, at the saved paragraph */
  function resumeDive(l, auto) {
    if (!current) return false;
    return playCurrent({ startPart: Math.max(0, (l && l.part) || 0), restored: !auto, autoResume: !!auto });
  }

  function paint(d) {
    var b = bookOf(d.bookId);
    $("ddGate").hidden = true;
    narr = [];
    var parts = ['<header class="dd-head">',
      '<a class="dd-crumb" href="book.html?id=' + esc(d.bookId) + '">📖 ' + esc((b && b.title) || d.bookId) + '</a>',
      '<span class="dd-chip">' + esc(d.chapterLabel) + '</span>',
      '<span class="dd-chip dd-chip--min">' + d.minutes + ' min read</span>',
      d.sample ? '<span class="dd-chip dd-chip--free">Sample</span>' : '<span class="dd-chip dd-chip--gold">Gold</span>',
      '</header>',
      '<h1 class="dd-h1">' + esc(d.title) + '</h1>',
      '<p class="dd-hook">' + esc(d.hook) + '</p>'];
    d.sections.forEach(function (s, i) {
      parts.push('<h2 class="dd-h2" data-dd-s="' + i + '">' + esc(s.h) + '</h2>');
      s.p.forEach(function (par) {
        var k = narr.length;
        narr.push({ label: s.h, text: par });
        parts.push('<p class="dd-p" data-dd-k="' + k + '" data-dd-s="' + i + '">' + esc(par) + '</p>');
      });
    });
    parts.push('<div class="dd-take"><b>THE ONE THING TO KEEP</b><p>' + esc(d.sections[d.sections.length - 1].p[d.sections[d.sections.length - 1].p.length - 1]) + '</p></div>');
    parts.push('<div class="dd-foot">' +
      '<p class="dd-note">An original TheSmallBook essay around the chapter: our analysis, the evidence, the holes, the practice. The chapter itself stays in the book, where it belongs. <a href="book.html?id=' + esc(d.bookId) + '">Read the full breakdown &rarr;</a></p>' +
      '<div class="dd-actions">' +
        '<button id="ddListen" class="dd-btn">🎧 LISTEN TO THIS DIVE</button>' +
        '<a class="dd-btn dd-btn--ghost" href="gold.html">👑 ALL DEEP DIVES WITH GOLD</a>' +
      '</div></div>');
    $("ddPaper").innerHTML = parts.join("");
    document.title = d.title + " | TheSmallBook Deep Dive";
    $("ddBar").style.width = "4%";
    $("ddListen").addEventListener("click", function () {
      if (!playCurrent()) return;
      this.textContent = "🎧 PLAYING · FOLLOW THE YELLOW HIGHLIGHT";
    });
    window.scrollTo({ top: 0 });
  }

  function progress() {
    var h = document.documentElement;
    var pct = Math.min(100, Math.round((window.scrollY / Math.max(1, h.scrollHeight - h.clientHeight)) * 100));
    $("ddBar").style.width = pct + "%";
  }
  window.addEventListener("scroll", progress, { passive: true });

  function boot() {
    var m = location.search.match(/[?&]id=([a-z0-9-]+)/);
    var d = m ? byId(m[1]) : null;
    if (!d) { $("ddPaper").innerHTML = '<div class="dd-head"><h1 class="dd-h1">Deep dive not found.</h1><p class="dd-hook"><a href="home.html">Back to the library</a></p></div>'; return; }
    current = d;
    if (!d.sample && !isGold()) {
      /* v346 · A PAYING READER IS NEVER TOLD "BUY THIS".
         The answer arrives a few hundred milliseconds after the page paints.
         While it is on its way we say "checking your membership", not "this
         is a Gold read" - and we keep listening for the answer instead of
         giving up after five seconds. */
      if (window.TSB_GOLD && TSB_GOLD.pending && TSB_GOLD.pending()) {
        var g0 = $("ddGate"); if (g0) { g0.hidden = false; g0.innerHTML = '<div class="dd-gate dd-gate--wait"><div class="dd-gate__emoji">💛</div><h2>Checking your membership…</h2><p class="dd-gate__p">One moment. Your Gold is being confirmed with the server.</p></div>'; }
      } else {
        gateCard(d);
      }
      var done = false;
      var unlock = function () {
        if (done || !isGold()) return false;
        done = true;
        clearInterval(iv);
        window.removeEventListener("tsbgold", unlock);
        paint(d); afterPaint();
        return true;
      };
      var waited = 0;
      var iv = setInterval(function () {
        waited++;
        if (unlock()) return;
        if (waited === 6) gateCard(d);           /* after ~2s, show the real gate */
        if (waited > 90) clearInterval(iv);      /* ~30s, then stop asking */
      }, 350);
      window.addEventListener("tsbgold", unlock);
      return;
    }
    paint(d);
    afterPaint();
  }
  /* stories rail deep link: deepdive.html?id=…&listen=1 starts the narration */
  function afterPaint() {
    if (!/[?&]listen=1/.test(location.search)) return;
    setTimeout(function () {
      var b = document.getElementById("ddListen");
      if (b) b.click();
    }, 500);
  }
  boot();

  window.TSB_DEEPDIVE = { open: boot, byId: byId, resume: resumeDive, play: function () { return playCurrent(); }, all: function () { return DIVES; } };
})();
