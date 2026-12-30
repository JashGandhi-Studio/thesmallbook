/* Listen modes: four ways to play audio.html.
   Quiet Page · On Air · Cover Stage · Listening Room.
   The chosen mode is saved on the device. The play buttons drive the real player. */
(function () {
  "use strict";
  var page = (location.pathname.split("/").pop() || "").toLowerCase();
  if (page !== "audio.html") return;
  if (document.getElementById("lmShell")) return;

  var MODES = [
    ["quiet", "Quiet Page"],
    ["onair", "On Air"],
    ["stage", "Cover Stage"],
    ["room", "Listening Room"]
  ];
  var KEY = "tsb_listen_mode";
  var PLAY = '<svg class="lm-play-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var PAUSE = '<svg class="lm-play-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>';
  var PREV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h2.4v14H7zM19 5.5v13L10 12z"/></svg>';
  var NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.6 5H17v14h-2.4zM5 5.5v13L14 12z"/></svg>';
  var FALLBACK = [
    { key: "meditations", title: "Meditations", author: "Marcus Aurelius", art: "", ch: 12 },
    { key: "art-of-war", title: "The Art of War", author: "Sun Tzu", art: "", ch: 13 },
    { key: "the-republic", title: "The Republic", author: "Plato", art: "", ch: 10 }
  ];
  var AUTHORS = { meditations: "Marcus Aurelius", "the-prince": "Niccolò Machiavelli", "art-of-war": "Sun Tzu", "tao-te-ching": "Lao Tzu", siddhartha: "Hermann Hesse", "as-a-man-thinketh": "James Allen", "science-of-getting-rich": "Wallace D. Wattles", "autobiography-of-a-yogi": "Paramahansa Yogananda" };
  var books = [], idx = 0, shell = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function artUrl(a) {
    if (!a) return "";
    return /^(https?:|\/)/.test(a) ? a : "/" + String(a).replace(/^\.?\//, "");
  }
  function collect() {
    var AB = window.TSB_AUDIOBOOKS || {}, list = [];
    Object.keys(AB).forEach(function (k) {
      var b = AB[k];
      if (!b || !b.title) return;
      list.push({ key: k, title: b.title, author: b.author || AUTHORS[k] || "LibriVox volunteers", art: artUrl(b.art || ("assets/covers/" + k + ".jpg")), ch: b.ch || 0, lang: b.lang || "" });
    });
    list.sort(function (a, b) { return (a.lang === "hi" ? 1 : 0) - (b.lang === "hi" ? 1 : 0); });
    var pick = list.slice(0, 12);
    if (pick.length < 3) pick = pick.concat(FALLBACK).slice(0, 3);
    return pick.length ? pick : FALLBACK;
  }
  function img(b, cls) {
    if (!b.art) return '<span class="' + cls + ' lm-art--fallback" role="img" aria-label="' + esc(b.title) + '">' + esc(b.title) + "</span>";
    return '<img class="' + cls + '" src="' + esc(b.art) + '" alt="Cover of ' + esc(b.title) + '" loading="lazy" data-lm-title="' + esc(b.title) + '">';
  }
  function cur() { return books[idx] || books[0] || FALLBACK[0]; }
  function chapterLine(b) { return b.ch ? "Chapter 1 of " + b.ch : "Full audiobook"; }

  function panelQuiet() {
    return '<article class="lm-panel lm-card" role="tabpanel" id="lmPanelQuiet" aria-labelledby="lmTabQuiet" data-mode="quiet">' +
      "<div>" +
        '<p class="lm-kick">Quiet Page</p>' +
        '<h3 id="lmQTitle"></h3><p class="lm-by" id="lmQBy"></p>' +
        '<p class="lm-ex">One title, one progress line, one play control. A full public-domain audiobook, read by LibriVox volunteers, with no feed and no noise around it.</p>' +
        '<div class="lm-row"><button type="button" class="lm-cta" data-lm-play aria-label="Play audiobook">' + PLAY + '<span data-lm-play-label>Play audiobook</span></button>' +
        '<a class="lm-link" href="#shelf-books">Browse all audiobooks</a></div>' +
        '<div class="lm-rule" aria-hidden="true"><i></i></div>' +
        '<div class="lm-times"><span>Start</span><span id="lmQCh"></span></div>' +
      "</div>" +
      '<div class="lm-up"><h4>Up next in the room</h4><ol id="lmUp"></ol></div>' +
    "</article>";
  }
  function panelOnAir() {
    var bars = "";
    for (var i = 0; i < 14; i++) bars += '<i style="height:' + (30 + ((i * 29 + 17) % 68)) + "%;animation-delay:" + (i * 70) + 'ms"></i>';
    return '<article class="lm-panel lm-card" role="tabpanel" id="lmPanelOnAir" aria-labelledby="lmTabOnAir" data-mode="onair">' +
      '<div><span class="lm-lamp"><i></i>ON AIR</span><p class="lm-freq">TSB RADIO · 98.4</p></div>' +
      '<div style="display:flex;gap:20px;align-items:center;min-width:0">' +
        '<div class="lm-cover" id="lmOArt"></div>' +
        '<div style="min-width:0"><h3 id="lmOTitle"></h3><p class="lm-by" id="lmOBy"></p>' +
        '<div class="lm-vu" aria-hidden="true">' + bars + "</div></div>" +
      "</div>" +
      '<div class="lm-ctl"><div class="lm-btns">' +
        '<button type="button" class="lm-small" data-lm-prev aria-label="Previous audiobook">' + PREV + "</button>" +
        '<button type="button" class="lm-knob" data-lm-play aria-label="Play audiobook">' + PLAY + "</button>" +
        '<button type="button" class="lm-small" data-lm-next aria-label="Next audiobook">' + NEXT + "</button>" +
      '</div><p class="lm-now">Turn it up. Lean back.</p></div>' +
      '<div class="lm-ticker"><span>Full audiobooks, shows and deep dives in one room.</span><span>Playback keeps going with the screen off.</span></div>' +
    "</article>";
  }
  function panelStage() {
    return '<article class="lm-panel lm-card" role="tabpanel" id="lmPanelStage" aria-labelledby="lmTabStage" data-mode="stage">' +
      '<p class="lm-kick">Cover Stage</p>' +
      '<div class="lm-deck3d"><div class="lm-floor" aria-hidden="true"></div><div class="lm-book" id="lmSBook"></div></div>' +
      '<h3 id="lmSTitle"></h3><p class="lm-by" id="lmSBy"></p>' +
      '<div class="lm-row"><button type="button" class="lm-orb" data-lm-play aria-label="Play audiobook">' + PLAY + "</button>" +
      '<a class="lm-link" style="color:#e8d9bd;border-color:rgba(232,217,189,.35)" href="#shelf-books">All audiobooks</a></div>' +
      '<div class="lm-picks" id="lmPicks" role="group" aria-label="Choose a cover"></div>' +
      '<p class="lm-note">Tap a cover to turn the stage. Play starts the real audiobook.</p>' +
    "</article>";
  }
  function panelRoom() {
    var notes = [
      ["M", "", "Meera", "Chapter 1", "Listening and reading together made the first chapter land better."],
      ["A", " lm-ava--b", "Arjun", "Highlight", "Saved one line to my notes so I can come back to it later."],
      ["Y", "", "You", "Note", "Add a note while you listen. It stays with this book in your notes."]
    ].map(function (n) {
      return '<div class="lm-note-row"><span class="lm-ava' + n[1] + '" aria-hidden="true">' + n[0] + "</span><div><b>" + n[2] + "</b><small>" + n[3] + "</small><p>" + n[4] + "</p></div></div>";
    }).join("");
    return '<article class="lm-panel lm-card" role="tabpanel" id="lmPanelRoom" aria-labelledby="lmTabRoom" data-mode="room">' +
      '<div class="lm-now-card"><div class="lm-thumb" id="lmRArt"></div><p class="lm-kick">Listening Room</p><h3 id="lmRTitle"></h3><p class="lm-by" id="lmRBy"></p>' +
        '<div class="lm-rule" aria-hidden="true"><i></i></div>' +
        '<div class="lm-row"><button type="button" class="lm-cta" data-lm-play aria-label="Play audiobook">' + PLAY + '<span data-lm-play-label>Play</span></button>' +
        '<a class="lm-link" href="commons.html">Open the Reading Room</a></div></div>' +
      '<div class="lm-feed"><h4>Room notes <span>Preview</span></h4>' + notes + "</div>" +
    "</article>";
  }

  function fill() {
    books = collect();
    if (idx >= books.length) idx = 0;
    var b = cur();
    var set = function (id, text) { var n = document.getElementById(id); if (n) n.textContent = text; };
    set("lmQTitle", b.title); set("lmQBy", b.author); set("lmQCh", chapterLine(b));
    set("lmOTitle", b.title); set("lmOBy", b.author);
    set("lmSTitle", b.title); set("lmSBy", b.author);
    set("lmRTitle", b.title); set("lmRBy", b.author);
    var h = function (id, html) { var n = document.getElementById(id); if (n) n.innerHTML = html; };
    h("lmOArt", img(b, "lm-art")); h("lmRArt", img(b, "lm-art")); h("lmSBook", img(b, "lm-art"));
    /* queue: the current title first, then what plays after it (Spotify style) */
    var ordered = books.slice(idx).concat(books.slice(0, idx));
    var up = ordered.map(function (x, n) {
      var i = books.indexOf(x);
      return '<li class="lm-qitem' + (i === idx ? " is-now" : "") + '"><button type="button" class="lm-qbtn" data-lm-q="' + i + '" aria-label="Play ' + esc(x.title) + ' by ' + esc(x.author) + '">' +
        '<em>' + (i === idx ? '<span class="lm-bars" aria-hidden="true"><i></i><i></i><i></i></span>' : String(n + 1).padStart(2, "0")) + '</em>' +
        '<span class="lm-qt"><b>' + esc(x.title) + '</b><small>' + esc(x.author) + ' · ' + esc(chapterLine(x)) + '</small></span>' +
        '<span class="lm-qplay" aria-hidden="true">' + (i === idx ? "Now playing" : "Play") + '</span></button></li>';
    }).join("");
    h("lmUp", up);
    var picks = books.slice(0, 6).map(function (x, i) {
      return '<button type="button" class="lm-pick" data-lm-pick="' + i + '" aria-pressed="' + (i === idx) + '">' + esc(x.title) + "</button>";
    }).join("");
    h("lmPicks", picks);
    h("lmDockT", b.title); h("lmDockS", b.author + " · " + chapterLine(b));
    h("lmDockQ", ordered.map(function (x) {
      var i = books.indexOf(x);
      return '<button type="button" class="lm-chip' + (i === idx ? " is-now" : "") + '" data-lm-q="' + i + '" aria-label="Play ' + esc(x.title) + '"><span class="lm-chip__art">' + (x.art ? '<img src="' + esc(x.art) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "") + '</span><span class="lm-chip__t"><b>' + esc(x.title) + '</b><small>' + esc(x.author) + '</small></span></button>';
    }).join(""));
    swapBrokenArt();
    syncPlay();
  }
  function swapBrokenArt() {
    Array.prototype.forEach.call(document.querySelectorAll(".lm-art"), function (im) {
      if (im.tagName !== "IMG" || im.getAttribute("data-lm-bound")) return;
      im.setAttribute("data-lm-bound", "1");
      im.addEventListener("error", function () {
        var s = document.createElement("span");
        s.className = im.className + " lm-art--fallback";
        s.setAttribute("role", "img");
        s.setAttribute("aria-label", im.getAttribute("data-lm-title") || "Audiobook cover");
        s.textContent = im.getAttribute("data-lm-title") || "TheSmallBook";
        if (im.parentNode) im.parentNode.replaceChild(s, im);
      });
    });
  }

  function api() { return window.TSB_AUDIO || null; }
  function isPlaying() {
    try { var st = api() && api().state && api().state(); return !!(st && st.playing); } catch (e) { return false; }
  }
  function select(i, autoplay) {
    if (!books.length) return;
    idx = ((Number(i) || 0) % books.length + books.length) % books.length;
    fill();
    if (autoplay) {
      var A = api();
      try { if (A && A.playAudiobook) A.playAudiobook(cur().key, { open: false }); } catch (e) {}
      setTimeout(syncPlay, 200); setTimeout(syncPlay, 900);
    }
  }
  function step(d) {
    if (!books.length) return;
    select(idx + d, isPlaying());
  }
  function syncPlay() {
    var on = isPlaying();
    var dock = document.getElementById("lmDock");
    if (dock) dock.classList.toggle("is-playing", on);
    Array.prototype.forEach.call(document.querySelectorAll("#lmShell [data-lm-play]"), function (b) {
      b.setAttribute("aria-label", on ? "Pause audiobook" : "Play audiobook");
      if (b.classList.contains("lm-knob") || b.classList.contains("lm-orb")) b.innerHTML = on ? PAUSE : PLAY;
    });
    Array.prototype.forEach.call(document.querySelectorAll("#lmShell [data-lm-play-label]"), function (s) {
      s.textContent = on ? "Pause" : "Play audiobook";
    });
  }
  function playClick() {
    var A = api(); if (!A) return;
    try {
      var st = A.state && A.state();
      if (st) A.toggle();
      else if (A.playAudiobook) A.playAudiobook(cur().key);
      else if (A.resume) A.resume({ open: false });
    } catch (e) {}
    setTimeout(syncPlay, 180);
    setTimeout(syncPlay, 900);
  }
  function setMode(m) {
    MODES.forEach(function (x) {
      var on = x[0] === m;
      if (shell) {
        var btn = shell.querySelector('[data-lm-mode="' + x[0] + '"]');
        if (btn) btn.setAttribute("aria-selected", on ? "true" : "false");
        var panel = shell.querySelector('[data-mode="' + x[0] + '"].lm-card');
        if (panel) panel.hidden = !on;
      }
    });
    document.body.classList.remove("lm-quiet", "lm-onair", "lm-stage", "lm-room");
    document.body.classList.add("lm-on", "lm-" + m);
    try { localStorage.setItem(KEY, m); } catch (e) {}
  }

  function build() {
    if (document.getElementById("lmShell")) return;
    var hero = document.querySelector(".pc-hero");
    if (!hero) return;
    shell = document.createElement("section");
    shell.className = "lm-shell";
    shell.id = "lmShell";
    shell.setAttribute("aria-label", "Listen player views");
    shell.innerHTML = '<div class="lm-modes" role="tablist" aria-label="Player view">' +
      MODES.map(function (x) {
        return '<button type="button" role="tab" id="lmTab' + x[0][0].toUpperCase() + x[0].slice(1) + '" data-lm-mode="' + x[0] + '" aria-controls="lmPanel' + x[0][0].toUpperCase() + x[0].slice(1) + '" aria-selected="false">' + esc(x[1]) + "</button>";
      }).join("") + "</div>" +
      panelQuiet() + panelOnAir() + panelStage() + panelRoom() +
      '<div class="lm-dock" id="lmDock" role="region" aria-label="Playback queue">' +
        '<div class="lm-dock__now"><span class="lm-bars lm-bars--lg" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
          '<div class="lm-dock__meta"><b id="lmDockT"></b><small id="lmDockS"></small></div>' +
          '<div class="lm-dock__ctl"><button type="button" class="lm-small" data-lm-prev aria-label="Previous audiobook">' + PREV + '</button>' +
          '<button type="button" class="lm-knob" data-lm-play aria-label="Play audiobook">' + PLAY + '</button>' +
          '<button type="button" class="lm-small" data-lm-next aria-label="Next audiobook">' + NEXT + '</button></div></div>' +
        '<div class="lm-dock__queue"><span class="lm-kick">Up next</span><div class="lm-dock__q" id="lmDockQ"></div></div>' +
      '</div>';
    if (hero.parentNode) hero.parentNode.insertBefore(shell, hero.nextSibling);

    shell.addEventListener("click", function (e) {
      var m = e.target.closest ? e.target.closest("[data-lm-mode]") : null;
      if (m) { setMode(m.getAttribute("data-lm-mode")); return; }
      var p = e.target.closest ? e.target.closest("[data-lm-pick]") : null;
      if (p) { idx = Number(p.getAttribute("data-lm-pick")) || 0; fill(); return; }
      var q = e.target.closest ? e.target.closest("[data-lm-q]") : null;
      if (q) { select(Number(q.getAttribute("data-lm-q")) || 0, true); return; }
      var pl = e.target.closest ? e.target.closest("[data-lm-play]") : null;
      if (pl) { playClick(); return; }
      if (e.target.closest && e.target.closest("[data-lm-prev]")) { step(-1); return; }
      if (e.target.closest && e.target.closest("[data-lm-next]")) { step(1); return; }
    });
    /* Spotify-like auto advance: when one audiobook ends, queue the next one */
    document.addEventListener("ended", function (ev) {
      var t = ev.target;
      if (!t || !/^(AUDIO|VIDEO)$/.test(t.tagName || "")) return;
      if (!document.getElementById("lmShell")) return;
      step(1);
    }, true);
    /* keep the dock in step when the main player changes title outside the shell */
    window.addEventListener("tsb:player", function () {
      try {
        var st = api() && api().state && api().state();
        if (!st) return;
        var id = st.bookId || (st.key && /^ab:/.test(st.key) ? st.key.slice(3) : "");
        var k = books.findIndex(function (x) { return x.key === id; });
        if (k >= 0 && k !== idx) { idx = k; fill(); }
      } catch (e) {}
    });

    if (window.TSB_AUDIOBOOKS && Object.keys(window.TSB_AUDIOBOOKS).length) { fill(); }
    var saved = "quiet";
    try { saved = localStorage.getItem(KEY) || "quiet"; } catch (e) {}
    if (!MODES.some(function (x) { return x[0] === saved; })) saved = "quiet";
    setMode(saved);
    fill();
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (window.TSB_AUDIOBOOKS && Object.keys(window.TSB_AUDIOBOOKS).length) { fill(); clearInterval(t); }
      else if (tries > 12) { clearInterval(t); }
    }, 350);
    window.addEventListener("tsb:player", syncPlay);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
