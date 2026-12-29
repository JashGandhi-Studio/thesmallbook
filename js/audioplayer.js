/* ============================================================
   THESMALLBOOK, 🎧 THE LISTENING MACHINE (audioplayer.js) · v302
   One real player for the whole app, two engines under one dock:
   • TTS QUEUE   : lessons or dive sections, spoken by the app
   • AUDIO QUEUE : real audio - podcast episodes from a show's own
                   public RSS feed, public-domain audiobooks from
                   LibriVox on Archive.org. Credited, free, legal.
   • QUEUE       : tap any line to jump
   • SPEED       : 0.75x to 1.5x, remembered
   • SLEEP TIMER : 5/15/30 minutes, pauses politely mid-queue
   • CONTINUE    : remembers what you were listening and where;
                   every entry point offers "continue"
   • LOCKSCREEN  : MediaSession controls so it keeps playing on a
                   commute. The engine's silent keep-alive holds the
                   TTS queue together on the lock screen.
   The engine's own book-page widget is suppressed while this is
   alive: one player, not two.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_AUDIO) return;

  var SPEEDS = [0.75, 1, 1.25, 1.5];
  var SLEEPS = [0, 5, 15, 30];           /* minutes, 0 = off */
  var LASTKEY = "tsb_audio_last";
  var SPEEDKEY = "tsb_audio_speed";
  var PLAYKEY = "tsb_audio_playing";      /* 1 = it was playing when you left, 0 = you paused it */
  var CANCELKEY = "tsb_audio_cancelled";  /* a swipe-away dismissal survives reloads; only an explicit new play or Continue lifts it */
  /* v433: the player keeps moving across pages inside one app session, but a
     fresh launch never starts playing by itself, and the lock-screen state is
     never left as "playing" when nothing is actually playing. */
  /* v439: same-tab navigation keeps sessionStorage; a newly opened tab reads a
     recent localStorage timestamp so playback carries across tabs too. */
  function liveSet(on) {
    try {
      if (on) { sessionStorage.setItem("tsb_ap_live", "1"); localStorage.setItem("tsb_ap_live_at", String(Date.now())); }
      else { sessionStorage.removeItem("tsb_ap_live"); localStorage.removeItem("tsb_ap_live_at"); }
    } catch (e) {}
  }
  function liveTouch() { try { if (sessionStorage.getItem("tsb_ap_live") === "1") localStorage.setItem("tsb_ap_live_at", String(Date.now())); } catch (e) {} }
  function liveGet() {
    try {
      if (sessionStorage.getItem("tsb_ap_live") === "1") return true;
      var at = +(localStorage.getItem("tsb_ap_live_at") || 0);
      return at > 0 && Date.now() - at < 15000;
    } catch (e) { return false; }
  }
  var TAB_ID = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  var AP_CH = null; try { if (window.BroadcastChannel) AP_CH = new BroadcastChannel("tsb_ap_tabs"); } catch (e) {}
  function claimPlayback() { try { liveTouch(); if (AP_CH) AP_CH.postMessage({ type: "play", from: TAB_ID }); } catch (e) {} }
  if (AP_CH) AP_CH.onmessage = function (ev) {
    var m = ev && ev.data || {};
    if (!m.from || m.from === TAB_ID || m.type !== "play") return;
    if (!q || !playing()) return;
    /* another tab just took over: pause here so two voices never talk at once */
    try {
      if (q.type === "audio" && AU) AU.pause();
      else if (T && typeof T.pause === "function") T.pause();
    } catch (e) {}
    jset(PLAYKEY, 0); liveSet(false); mediaState("paused");
    try { paintAll(); paintPlay(); } catch (e2) {}
  };
  function mediaState(s) { try { if ("mediaSession" in navigator) navigator.mediaSession.playbackState = s; } catch (e) {} }
  var FEEDCACHE = "tsb_feed_";
  /* v423 · A DISMISSAL MUST SURVIVE THE DEVICE, NOT JUST THE STORAGE.
     The dismissal used to live only in localStorage. On a phone whose
     storage is full (the same phones that see the storage banner) that
     write silently fails, on some WebViews localStorage is evicted, and
     the account vault can rewind the key - so the swiped-away player
     came back on some phones and not others. The dismissal now lives in
     three stores at once: localStorage, a 30-day cookie (a separate
     quota that stays writable when localStorage is full), and the
     account-sync-proof rule that only an explicit Play, Continue or new
     start clears it. Any one surviving store keeps the player away. */
  var DISMISS_COOKIE = "tsb_ap_dismissed";
  function dismissCookieGet() {
    try {
      var m = document.cookie.match(new RegExp("(?:^|; )" + DISMISS_COOKIE + "=(\\d+)"));
      return m ? +m[1] : 0;
    } catch (e) { return 0; }
  }
  function dismissMark() {
    var now = Date.now();
    jset(CANCELKEY, now);
    try { sessionStorage.setItem(CANCELKEY, String(now)); } catch (e) {}
    try { document.cookie = DISMISS_COOKIE + "=" + now + "; Max-Age=" + (30 * 24 * 3600) + "; Path=/; SameSite=Lax"; } catch (e) {}
  }
  function dismissClear() {
    jset(CANCELKEY, 0);
    try { sessionStorage.removeItem(CANCELKEY); } catch (e) {}
    try { document.cookie = DISMISS_COOKIE + "=; Max-Age=0; Path=/; SameSite=Lax"; } catch (e) {}
  }
  function dismissRead() {
    if (jget(CANCELKEY, 0)) return true;
    try { if (sessionStorage.getItem(CANCELKEY)) return true; } catch (e) {}
    return !!dismissCookieGet();
  }

  function jget(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }

  /* v430 · THE PLAYER NOW LIVES ON EVERY PAGE, INCLUDING THE STATIC
     ONES (books/, authors/, learn/, topics/, graveyard/, ask/). Those
     pages sit one folder down, so every asset this file fetches lazily
     must be addressed from the player's own script tag, never from the
     page: "js/tts-engine.js" asked from /authors/ is a 404, and a 404
     narrator is why a listening session used to die at the first page
     change out of the app. ROOT is "" in the app, "../" one level down. */
  var SELF_TAG = null;
  try { SELF_TAG = document.querySelector('script[src*="audioplayer.js"]'); } catch (eS) {}
  var ROOT = "";
  var SELF_V = "";
  if (SELF_TAG) {
    var selfSrc = SELF_TAG.getAttribute("src") || "";
    var selfAt = selfSrc.indexOf("audioplayer.js");
    if (selfAt > 0) ROOT = selfSrc.slice(0, selfAt).replace(/js\/?$/, "");
    var vm = selfSrc.match(/[?&]v=([^&]+)/);
    if (vm) SELF_V = vm[1];
  }
  function rootUrl(p) { return ROOT + p; }
  /* catalogue covers are stored root-relative ("assets/covers/x.jpg");
     from a static page one level down they need the same prefix or the
     dock shows a broken tile */
  function artUrl(a) { return (a && a.indexOf("assets/") === 0) ? ROOT + a : (a || ""); }

  var T = null;              /* TTS engine */
  var AU = null;             /* HTMLAudio (audio engine) */
  var q = null;              /* active queue */
  var curItem = 0;
  var lastPartIdx = 0;       /* v426: the exact spoken line, for saves that survive a killed app */
  var dock = null, sheet = null;
  var sleepAt = 0, sleepTimer = null;

  /* ================= queue builders ================= */

  function bookQueue(bookId, fromLesson) {
    var B = window.BOOKS || [];
    var b = null;
    for (var i = 0; i < B.length; i++) if (B[i].id === bookId) b = B[i];
    if (!b) return null;
    var parts = [{ text: b.title + ", by " + b.author + ". From TheSmallBook.", pause: 700 }];
    var items = [{ label: "Introduction", sub: b.title, part: 0 }];
    /* v343 · a paid Original narrates exactly as much as it reads. Listen
       used to speak every lesson of every book, which quietly gave away the
       paid Originals. The voice now stops at the same line the page does. */
    var LOCK = window.TSB_LOCK || null;
    var isLocked = !!(LOCK && LOCK.locked(b.id));
    /* v346: "locked" is not the same as "we have not asked the server yet".
       A Gold member whose membership check was still in flight used to get a
       queue of exactly one lesson - reading stopped after lesson one. While
       the answer is unknown we do not truncate anything. */
    if (isLocked && window.TSB_GOLD && TSB_GOLD.pending && TSB_GOLD.pending()) isLocked = false;
    var freeLessons = isLocked ? (LOCK.freeLessons || 1) : b.lessons.length;
    b.lessons.slice(0, freeLessons).forEach(function (l, i) {
      items.push({ label: (i + 1) + ". " + l.title, sub: "Lesson " + (i + 1) + " of " + b.lessons.length, part: parts.length });
      parts.push({ text: "Lesson " + (i + 1) + ". " + l.title + ".", pause: 180 });
      /* v426: if a lesson's text has not arrived (offline, failed load),
         the narrator skips what does not exist - it never reads the word
         "undefined" aloud, and never invents a lesson to fill the gap. */
      if (l.summary) parts.push({ text: l.summary, pause: 260 });
      if (l.example) parts.push({ text: "From the book: " + l.example, pause: 260 });
      if (l.action) parts.push({ text: "Do this: " + l.action, pause: 320 });
    });
    if (isLocked) {
      items.push({ label: "Unlock the rest", sub: "One-time unlock", part: parts.length, gate: true });
      parts.push({ text: "This is where this Original stops for now. The full book, every lesson, is a one-time payment of " + LOCK.bookPrice + " rupees. No subscription, nothing to cancel.", pause: 300, gate: true });
    }
    return {
      type: "book", bookId: b.id, key: "book:" + b.id, art: b.cover ? artUrl(b.cover) : rootUrl("assets/covers/" + b.id + ".jpg"),
      title: b.title, sub: b.author + " · " + b.lessons.length + " lessons, spoken",
      parts: parts, items: items, from: fromLesson || 0
    };
  }

  function docQueue(key, title, sub, sections, opt) {
    var parts = [{ text: title + ". From TheSmallBook.", pause: 700 }];
    var items = [{ label: title, sub: sub || "The listening version", part: 0 }];
    sections.forEach(function (s, i) {
      items.push({ label: s.label || s.title, sub: "Part " + (i + 1) + " of " + sections.length, part: parts.length });
      parts.push({ text: (s.label || s.title) + ". ", pause: 500 });
      parts.push({ text: s.text, pause: 800 });
    });
    var dq = { type: "doc", key: key, title: title, sub: sub || "The listening version", parts: parts, items: items, from: 0 };
    if (opt && opt.art) dq.art = opt.art;          /* v336: the cover rides along to the player */
    if (opt && opt.bookId) dq.bookId = opt.bookId;
    /* v439: a deep dive or other doc can restore mid-way, paused or playing */
    if (opt && typeof opt.startPart === "number") dq.startPart = Math.max(0, opt.startPart);
    if (opt && opt.restored) { dq.restored = true; dq.autoResume = false; }
    if (opt && opt.autoResume) dq.autoResume = true;
    return dq;
  }

  /* real audio queue: podcast episodes or audiobook chapters */
  function audioQueue(spec) {
    return {
      type: "audio", key: spec.key, title: spec.title, sub: spec.sub || "",
      items: spec.items, credit: spec.credit || "", art: spec.art || "", glyph: spec.glyph || "",
      rss: spec.rss || "", ch: spec.ch || 0, seek: spec.seek || 0,
      /* v320: the one the builder forgot. Without this, every restored
         session looked "autoplay" and a PAUSED book started shouting the
         moment you opened any page. Paused stays paused; only a session
         that was truly playing picks up with sound. */
      autoplay: spec.autoplay,
      /* v397: whether this queue is allowed to open the full player. The
         builder dropped every field it did not name, so the flag the room
         passes never arrived and the room kept showing only a dock. */
      open: !!spec.open
    };
  }

  /* ================= dock + sheet ================= */

  /* v314: crisp stroke icons instead of emoji glyphs - the premium pass */
  var IC = {
    play: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M8.4 5.3v13.4L19.4 12z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M8.5 5.5v13M15.5 5.5v13" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>',
    playBig: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M8.6 5.2v13.6L20 12z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    pauseBig: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M8.6 5.4v13.2M15.4 5.4v13.2" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 5.6v12.8" stroke-width="3"/><path d="M18.2 6.4v11.2L9.8 12z" fill="currentColor" stroke-width="1.2"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17.6 5.6v12.8" stroke-width="3"/><path d="M5.8 6.4v11.2L14.2 12z" fill="currentColor" stroke-width="1.2"/></svg>',
    list: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4.5 6.5h15M4.5 12h15M4.5 17.5h9"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    back15: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 5v4.5h4.5"/><path d="M4.6 9.2A8.2 8.2 0 1 1 12 20.3"/></svg>',
    fwd30: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19.8 5v4.5h-4.5"/><path d="M19.4 9.2A8.2 8.2 0 1 0 12 20.3"/></svg>',
    cont: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h13.5"/><path d="M12.5 6.8 17.8 12l-5.3 5.2"/></svg>',
    mark: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h11V21l-5.5-3.8L6.5 21z"/></svg>',
    moment: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
  };
  var EQ = '<span class="ap-eq" aria-hidden="true"><i></i><i></i><i></i></span>';

  function css() {
    if (document.getElementById("tsb-ap-style")) return;
    var st = document.createElement("style");
    st.id = "tsb-ap-style";
    st.textContent =
            /* ---------- the dock ---------- */
      "body.tsb-audio-live #tsb-player{display:none!important}" +
      "#tsbAp{position:fixed;left:10px;right:10px;bottom:74px;z-index:255;background:var(--paper);border:var(--bw) solid var(--edge);border-radius:22px;box-shadow:var(--sh-3);padding:9px 12px 12px;display:flex;align-items:center;gap:9px;animation:apDockIn .42s cubic-bezier(.16, 1, .3, 1)}" +
      "@keyframes apDockIn{from{transform:translateY(120px);opacity:0}to{transform:none;opacity:1}}" +
      "#tsbAp .ap-artwrap{position:relative;flex:0 0 auto}" +
      "#tsbAp .ap-art{width:48px;height:48px;border:var(--bw) solid var(--edge);border-radius:22px;background:var(--yellow);color:var(--on-accent,#111111);display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden;box-shadow:var(--sh-2)}" +
      "#tsbAp.ap-on .ap-art{animation:apArtPulse 2.6s ease-in-out infinite}" +
      "@keyframes apArtPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}" +
      "#tsbAp .ap-art img{width:100%;height:100%;object-fit:cover}" +
      /* equalizer: three ink bars, they dance only while playing */
      ".ap-eq{display:inline-flex;align-items:flex-end;gap:2.5px;height:13px}" +
      ".ap-eq i{width:3px;height:5px;border-radius:2px;background:currentColor;transform-origin:bottom;animation:none}" +
      ".ap-playing .ap-eq i{animation:apEq 1s ease-in-out infinite}" +
      "#tsbAp.ap-on .ap-eq i{animation:apEq 1s ease-in-out infinite}" +
      ".ap-eq i:nth-child(2){animation-delay:.18s}" +
      ".ap-eq i:nth-child(3){animation-delay:.36s}" +
      "@keyframes apEq{0%,100%{height:4px}50%{height:13px}}" +
      "#tsbAp .ap-eq--art{position:absolute;right:-7px;bottom:-7px;background:var(--ink);border:var(--bw) solid var(--edge);border-radius:12px;padding:3.5px 4px;color:var(--yellow);opacity:0;transform:scale(.4);transition:opacity .25s,transform .25s}" +
      "#tsbAp.ap-on .ap-eq--art{opacity:1;transform:none}" +
      "#tsbAp .ap-mid{flex:1;min-width:0;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      "#tsbAp .ap-t{display:block;font:800 12.5px/1.25 'Space Grotesk',sans-serif;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      "#tsbAp .ap-s{display:block;font:600 10px 'Space Grotesk',sans-serif;color:var(--ink);opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}" +
      /* the progress hairline rides the dock's bottom edge, full width */
      "#tsbAp .ap-prog{position:absolute;left:4px;right:4px;bottom:4px;height:5px;border-radius:99px;background:var(--bg);overflow:hidden}" +
      "#tsbAp .ap-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--yellow),#ffb300);border-radius:99px;transition:width .4s}" +
      "#tsbAp .ap-prog.loading i{width:38%;transition:none;animation:apLoad 1.1s ease-in-out infinite}" +
      "@keyframes apLoad{0%{margin-left:-38%}100%{margin-left:100%}}" +
      /* dock buttons: quiet prev/next, one heavy yellow play */
      "#tsbAp .ap-prev,#tsbAp .ap-next{border:none;background:transparent;width:38px;height:44px;color:var(--ink);cursor:pointer;flex:0 0 auto;display:flex;align-items:center;justify-content:center;opacity:.85;transition:transform .12s,opacity .15s}" +
      "#tsbAp .ap-prev:active,#tsbAp .ap-next:active{transform:scale(.85)}" +
      "#tsbAp .ap-play{border:var(--bw) solid var(--edge);background:var(--yellow);border-radius:50%;width:54px;height:54px;color:var(--on-accent,#111111);cursor:pointer;flex:0 0 auto;display:flex;align-items:center;justify-content:center;box-shadow:var(--sh-2);transition:transform .12s,box-shadow .12s}" +
      "#tsbAp .ap-play:active{transform:translate(2px,2.5px);box-shadow:none}" +
      "#tsbAp .ap-list{border:var(--bw) solid var(--edge);background:var(--paper);border-radius:19px;width:40px;height:44px;color:var(--ink);cursor:pointer;flex:0 0 auto;display:flex;align-items:center;justify-content:center;box-shadow:var(--sh-2);transition:transform .12s,box-shadow .12s}" +
      "#tsbAp .ap-list:active{transform:translate(1.5px,1.5px);box-shadow:none}" +
      "#tsbAp svg{display:block}" +
      /* ---------- the now-playing sheet ---------- */
      ".ap-backdrop{position:fixed;inset:0;z-index:258;background:rgba(16,11,2,.55);backdrop-filter:blur(2.5px);-webkit-backdrop-filter:blur(2.5px);display:flex;align-items:flex-end;animation:apDim .26s ease}" +
      "@keyframes apDim{from{opacity:0}to{opacity:1}}" +
      ".ap-backdrop.ap-closing{animation:apDimOut .2s ease forwards;pointer-events:none}" +
      "@keyframes apDimOut{to{opacity:0}}" +
      ".ap-card{width:100%;max-height:90vh;overflow:auto;background:var(--paper);border-top:var(--bw) solid var(--edge);border-radius:28px 28px 0 0;box-shadow:var(--sh-3);padding:8px 18px calc(30px + env(safe-area-inset-bottom, 0px));animation:apCardIn .36s cubic-bezier(.16, 1, .3, 1);transition:transform .24s cubic-bezier(.16, 1, .3, 1);overscroll-behavior:contain;-webkit-overflow-scrolling:touch}" +
      "@keyframes apCardIn{from{transform:translateY(100px)}to{transform:none}}" +
      ".ap-backdrop.ap-closing .ap-card{animation:none;transform:translateY(105%);transition:transform .22s ease}" +
      /* the sticky head: grip + NOW PLAYING ribbon + close */
      ".ap-head{position:sticky;top:0;z-index:3;background:var(--paper);margin:0 -18px 4px;padding:8px 16px 9px;touch-action:none}" +
      ".ap-grip{display:block;width:46px;height:5px;border-radius:99px;background:var(--ink);opacity:.25;margin:0 auto 10px}" +
      ".ap-headrow{display:flex;align-items:center;gap:10px}" +
      ".ap-ribbon{display:inline-flex;align-items:center;gap:9px;background:var(--yellow);border:var(--bw) solid var(--edge);border-radius:999px;padding:8px 14px;font:800 10px 'Space Grotesk','Arial Black',sans-serif;letter-spacing:1.2px;color:var(--on-accent,#111111);box-shadow:var(--sh-2)}" +
      ".ap-ribbon .ap-eq{height:12px}" +
      ".ap-x{margin-left:auto;width:37px;height:37px;border:var(--bw) solid var(--edge);background:var(--red);border-radius:50%;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:var(--sh-2);transition:transform .12s,box-shadow .12s;flex:0 0 auto}" +
      ".ap-x:active{transform:translate(2px,2px);box-shadow:none}" +
      /* continue-where-you-left */
      ".ap-cont{width:100%;border:var(--bw) solid var(--edge);background:var(--green);border-radius:22px;box-shadow:var(--sh-2);padding:13px;font:800 11.5px 'Space Grotesk','Arial Black',sans-serif;color:var(--on-accent,#111111);cursor:pointer;margin:8px 0 6px;display:flex;align-items:center;justify-content:center;gap:9px;text-align:left}" +
      ".ap-cont:active{transform:translate(2px,2px);box-shadow:none}" +
      /* the hero: big tilted art, big type */
      ".ap-hero{display:flex;gap:16px;align-items:center;margin:14px 2px 14px}" +
      ".ap-art--big{flex:0 0 auto;width:148px;height:148px;border:var(--bw) solid var(--edge);border-radius:24px;background:var(--yellow);color:var(--on-accent,#111111);display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:var(--sh-3);transform:rotate(-2.5deg)}" +
      ".ap-art--big img{width:100%;height:100%;object-fit:cover}" +
      ".ap-art--book{width:auto;height:auto;border:0;background:transparent;box-shadow:none;overflow:visible;transform:none}" +
      ".ap-npwrap{flex:1;min-width:0}" +
      ".ap-np-t{display:-webkit-box;font:800 19px/1.22 'Space Grotesk',sans-serif;color:var(--ink);overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-clamp:2}" +
      ".ap-np-s{display:block;font:600 12px 'Space Grotesk',sans-serif;color:var(--ink);opacity:.62;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".ap-np-x{display:inline-block;font:800 9px 'Space Grotesk','Arial Black',sans-serif;letter-spacing:.8px;color:var(--ink);background:var(--bg);border:var(--bw) solid var(--edge);border-radius:999px;padding:4px 9px;margin-top:8px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      /* seek: fat track, yellow fill drawn by the tick */
      ".ap-seekrow{display:flex;align-items:center;gap:11px;margin:4px 0 16px}" +
      ".ap-time{flex:0 0 auto;font:800 11px 'Space Grotesk',sans-serif;color:var(--ink);opacity:.75;min-width:38px;font-variant-numeric:tabular-nums}" +
      ".ap-time--r{text-align:right}" +
      "input.ap-seek{flex:1;appearance:none;-webkit-appearance:none;height:14px;background:var(--bg);border:var(--bw) solid var(--edge);border-radius:99px;cursor:pointer;min-width:0}" +
      "input.ap-seek::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:var(--yellow);border:var(--bw) solid var(--edge);box-shadow:inset 0 0 0 3px var(--paper)}" +
      "input.ap-seek::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--yellow);border:var(--bw) solid var(--edge)}" +
      /* transport: quiet jumps, chunky skips, one big play */
      ".ap-ctl{display:flex;align-items:center;justify-content:center;gap:13px;margin:6px 0 8px}" +
      ".ap-jump{border:none;background:transparent;width:46px;height:48px;color:var(--ink);cursor:pointer;flex:0 0 auto;display:flex;align-items:center;justify-content:center;opacity:.85;transition:transform .12s}" +
      ".ap-jump:active{transform:scale(.85)}" +
      ".ap-skip{border:var(--bw) solid var(--edge);background:var(--paper);border-radius:999px;height:46px;min-width:62px;padding:0 13px;color:var(--ink);font:800 12px 'Space Grotesk',sans-serif;cursor:pointer;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:5px;box-shadow:var(--sh-2);transition:transform .12s,box-shadow .12s}" +
      ".ap-skip:active{transform:translate(1.5px,1.5px);box-shadow:none}" +
      ".ap-playbig{width:80px;height:80px;border-radius:50%;border:var(--bw) solid var(--edge);background:var(--yellow);box-shadow:var(--sh-3);color:var(--on-accent,#111111);cursor:pointer;flex:0 0 auto;display:flex;align-items:center;justify-content:center;transition:transform .12s,box-shadow .12s}" +
      ".ap-playbig:active{transform:translate(2.5px,3px);box-shadow:none}" +
      ".ap-part{display:block;width:max-content;margin:2px auto 14px;border:var(--bw) solid var(--edge);background:var(--bg);border-radius:999px;padding:8px 15px;font:800 10.5px 'Space Grotesk','Arial Black',sans-serif;letter-spacing:1px;color:var(--ink)}" +
      ".ap-sleepnote{text-align:center;font:800 10.5px 'Space Grotesk',sans-serif;color:var(--ink);opacity:.65;margin:0 0 10px}" +
      /* v433: play controls lead, sleep timer sits under the scrubber */
      ".ap-ctl--lead{display:flex;align-items:center;justify-content:center;gap:16px;padding:2px 0 15px}" +
      ".ap-quickrow{margin:10px 0 4px;padding:10px 12px 11px;border-radius:18px;background:var(--bg);border:1px solid rgba(22,19,15,.09)}" +
      ".ap-quickrow .ap-lab{margin:0 0 7px}" +
      ".ap-quickrow .ap-row{gap:6px;flex-wrap:wrap;align-items:center}" +
      "html.dark .ap-quickrow{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12)}" +
      "@media (max-width:400px){.ap-ctl--lead{gap:9px}.ap-ctl--lead .ap-playbig{width:72px;height:72px}}" +
      /* section labels as little ink tags */
      ".ap-lab{display:inline-block;font:800 9px 'Space Grotesk','Arial Black',sans-serif;letter-spacing:1px;color:var(--ink);background:var(--bg);border:var(--bw) solid var(--edge);border-radius:999px;padding:5px 11px;margin:16px 0 9px}" +
      ".ap-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:4px}" +
      ".ap-chip{border:var(--bw) solid var(--edge);background:var(--paper);border-radius:999px;padding:9px 15px;font:800 11px 'Space Grotesk',sans-serif;color:var(--ink);cursor:pointer;transition:transform .12s,box-shadow .12s,background .15s}" +
      ".ap-chip:active{transform:translate(1.5px,1.5px)}" +
      ".ap-chip.on{background:var(--yellow);box-shadow:var(--sh-2)}" +
      /* the queue */
      ".ap-q{display:flex;flex-direction:column;gap:7px;max-height:44vh;overflow:auto;padding:2px 2px 8px}" +
      ".ap-qi{display:flex;gap:11px;align-items:center;border:var(--bw) solid var(--edge);border-radius:22px;padding:10px 12px;cursor:pointer;background:var(--paper);transition:transform .12s,background .15s}" +
      ".ap-qi:active{transform:translate(1.5px,1.5px)}" +
      ".ap-qi b{font:800 12.5px/1.3 'Space Grotesk',sans-serif;color:var(--ink)}" +
      ".ap-qi i{display:block;font:600 10px 'Space Grotesk',sans-serif;font-style:normal;opacity:.6;color:var(--ink)}" +
      ".ap-qi.on{background:var(--yellow);border-width:3px;box-shadow:var(--sh-2)}" +
      ".ap-qi.on b{font-weight:800}" +
      ".ap-num svg{width:14px;height:14px}" +
      ".ap-num{flex:0 0 auto;width:30px;height:30px;border:var(--bw) solid var(--edge);border-radius:14px;display:flex;align-items:center;justify-content:center;font:800 11.5px 'Space Grotesk','Arial Black',sans-serif;color:var(--ink);background:var(--paper)}" +
      ".ap-qi.on .ap-num{background:var(--ink);color:var(--yellow)}" +
      ".ap-qi .ap-eq{margin-left:auto;flex:0 0 auto;color:var(--ink)}" +
      ".ap-credit{font:600 10.5px/1.6 'Space Grotesk',sans-serif;color:var(--ink);opacity:.6;border-top:2.5px dashed var(--ink);margin:16px 0 0;padding:13px 2px 0}" +
      /* v404: one translucent floating player, and places to keep things */
      "#tsbAp{left:12px;right:12px;width:min(680px,calc(100vw - 24px));margin-left:auto;margin-right:auto;background:rgba(255,253,248,.78)!important;border:1px solid rgba(22,19,15,.13)!important;border-radius:27px!important;box-shadow:0 24px 55px -24px rgba(31,22,8,.5)!important;-webkit-backdrop-filter:blur(22px) saturate(1.65);backdrop-filter:blur(22px) saturate(1.65)}" +
      "html.dark #tsbAp{background:rgba(29,25,20,.76)!important;border-color:rgba(244,239,230,.13)!important;box-shadow:0 24px 55px -22px rgba(0,0,0,.75)!important}" +
      "#tsbAp .ap-art{border:0!important;border-radius:16px!important;box-shadow:0 8px 18px -10px rgba(22,19,15,.45)!important}" +
      "#tsbAp .ap-play{border:0!important;box-shadow:0 10px 22px -10px rgba(120,78,0,.65)!important}" +
      "#tsbAp .ap-list{border:0!important;background:rgba(22,19,15,.06)!important;box-shadow:none!important}" +
      "html.dark #tsbAp .ap-list{background:rgba(255,255,255,.08)!important}" +
      ".ap-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:10px 0 4px}" +
      ".ap-actionbtn{min-height:48px;border:1px solid rgba(22,19,15,.12);background:rgba(22,19,15,.045);border-radius:16px;color:var(--ink);font:700 12px 'Space Grotesk',sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 10px;transition:transform .14s ease,background .18s ease,border-color .18s ease}" +
      ".ap-actionbtn:active{transform:scale(.97)}" +
      ".ap-actionbtn.on{background:var(--yellow);border-color:transparent;color:#16130F}" +
      ".ap-actionbtn svg{flex:0 0 auto}" +
      ".ap-actionbtn.on svg path{fill:currentColor}" +
      ".ap-qi__mark{margin-left:auto;flex:0 0 auto;color:#9A7400;display:inline-flex}" +
      "html.dark .ap-actionbtn{border-color:rgba(255,255,255,.12);background:rgba(255,255,255,.06)}" +
      "@media (min-width:700px){#tsbAp{width:min(720px,calc(100vw - 48px));bottom:24px!important}.ap-actions{gap:11px}}" +
      "@media (min-width:1024px){#tsbAp{cursor:grab}#tsbAp.ap-dragging{cursor:grabbing;animation:none!important}}" +
      /* small phones: keep the transport comfortable */
      "@media (max-width:360px){.ap-playbig{width:72px;height:72px}.ap-art--big{width:100px;height:100px}.ap-hero{gap:12px}}" +
      /* dark keeps every colour readable */
      "html.dark .ap-card{box-shadow:var(--sh-3)}" +
      "html.dark .ap-backdrop{background:rgba(0,0,0,.66)}" +
      "html.dark input.ap-seek{background:#16130e}" +
      /* the show browser sheet */
      "#tsbShowSheet{position:fixed;inset:0;z-index:258;background:rgba(20,12,0,.5);display:flex;align-items:flex-end}" +
      "#tsbShowSheet .tsb-showcard{width:100%;max-height:82vh;overflow:auto;background:var(--paper);border-top:var(--bw) solid var(--edge);border-radius:22px 22px 0 0;padding:16px 16px calc(26px + env(safe-area-inset-bottom, 0px));animation:apCardIn .28s cubic-bezier(.22,.9,.35,1)}" +
      "#tsbShowSheet .tss-hero{display:flex;gap:12px;align-items:center;margin:2px 44px 12px 2px}" +
      "#tsbShowSheet .tss-art{flex:0 0 auto;width:74px;height:74px;border:var(--bw) solid var(--edge);border-radius:22px;background:var(--yellow);display:flex;align-items:center;justify-content:center;font-size:30px;overflow:hidden}" +
      "#tsbShowSheet .tss-art img{width:100%;height:100%;object-fit:cover}" +
      "#tsbShowSheet .tss-mid{flex:1;min-width:0}" +
      "#tsbShowSheet .tss-mid b{display:block;font:800 15px/1.3 'Space Grotesk',sans-serif;color:var(--ink)}" +
      "#tsbShowSheet .tss-mid i{display:block;font:600 11px 'Space Grotesk',sans-serif;font-style:normal;color:var(--ink);opacity:.6;margin-top:2px}" +
      "#tsbShowSheet .tss-mid p{display:block;font:600 11.5px/1.5 'Space Grotesk',sans-serif;color:var(--ink);opacity:.75;margin:6px 0 0}" +
      "#tsbShowSheet .tss-acts{display:flex;gap:8px;align-items:center;margin-bottom:12px}" +
      "#tsbShowSheet .tss-playlatest{flex:1;border:var(--bw) solid var(--edge);background:var(--yellow);border-radius:999px;box-shadow:var(--sh-2);padding:12px 16px;font:800 12px 'Space Grotesk',sans-serif;color:var(--ink);cursor:pointer}" +
      "#tsbShowSheet .tss-home{flex:0 0 auto;font:800 11px 'Space Grotesk',sans-serif;color:var(--ink);border-bottom:2px solid var(--yellow);text-decoration:none;padding-bottom:2px}" +
      "#tsbShowSheet .tss-list{display:flex;flex-direction:column;gap:7px}" +
      "#tsbShowSheet .tss-ep{text-align:left;border:var(--bw) solid var(--edge);background:var(--paper);border-radius:20px;padding:10px 12px;cursor:pointer;display:flex;flex-direction:column;gap:2px}" +
      "#tsbShowSheet .tss-ep:active{transform:translate(1.5px,1.5px)}" +
      "#tsbShowSheet .tss-ept{font:800 12.5px/1.35 'Space Grotesk',sans-serif;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      "#tsbShowSheet .tss-ep i{font:600 10px 'Space Grotesk',sans-serif;font-style:normal;color:var(--ink);opacity:.55}" +
      "#tsbShowSheet .tss-ep em{align-self:flex-start;font:800 9px 'Space Grotesk',sans-serif;font-style:normal;letter-spacing:.6px;color:var(--ink);background:var(--yellow);border:var(--bw) solid var(--edge);border-radius:999px;padding:2px 8px;margin-top:5px}" +
      "#tsbShowSheet .tss-more{border:2px dashed var(--ink);background:transparent;border-radius:999px;padding:10px;font:800 11px 'Space Grotesk',sans-serif;color:var(--ink);cursor:pointer;margin-top:4px}" +
      "#tsbShowSheet .tss-note{font:600 11px/1.5 'Space Grotesk',sans-serif;color:var(--ink);opacity:.65;text-align:center;padding:8px 0}" +
      "#tsbShowSheet .tss-note--load{display:flex;align-items:center;justify-content:center;gap:5px;padding:16px 0}" +
      "#tsbShowSheet .tss-dot{width:6px;height:6px;border-radius:50%;background:var(--ink);opacity:.7;animation:tssBounce 1s ease-in-out infinite}" +
      "#tsbShowSheet .tss-dot:nth-child(2){animation-delay:.15s}" +
      "#tsbShowSheet .tss-dot:nth-child(3){animation-delay:.3s}" +
      "@keyframes tssBounce{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-5px);opacity:1}}" +
      /* dock placement rides the bar, tucks smoothly when the bar hides */
      "html.tsb-hasbar #tsbAp{bottom:calc(var(--bar-total) + 22px)}" +
      "#tsbAp{transition:transform .34s cubic-bezier(.16,1,.3,1),bottom .34s cubic-bezier(.16,1,.3,1);touch-action:pan-y;will-change:transform}" +
      /* v432: when the scrolling action bar tucks away, the player glides down
         with it on a spring, and glides back up when the bar returns. It never
         disappears - the dock simply follows the bar's physics. */
      "html.tsb-hasbar.tsb-bar-hidden #tsbAp{transform:translate3d(0,calc(var(--bar-total) + 14px),0)}" +
      "@media (min-width:700px) and (max-width:1023px){#tsbAp.fp-dock{left:118px!important;right:14px!important;width:auto!important;margin:0!important}}" +
      "#tsbAp.fp-dock .ap-close{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.18);color:#F4ECDD}" +
      ".ap-close{flex:0 0 auto;width:36px;height:36px;margin-left:2px;border-radius:50%;border:1px solid rgba(22,19,15,.14);background:rgba(22,19,15,.05);color:var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}" +
      ".ap-close:active{transform:scale(.92)}" +
      "html.dark .ap-close{border-color:rgba(255,255,255,.16);background:rgba(255,255,255,.07)}" +
      ".ap-close svg{width:15px;height:15px}";
    document.head.appendChild(st);
  }

  function mountDock() {
    if (dock) return;
    css();
    dock = document.createElement("div");
    dock.id = "tsbAp";
    dock.setAttribute("translate", "no");
    dock.innerHTML =
      '<span class="ap-artwrap"><span class="ap-art"></span>' + EQ.replace('class="ap-eq"', 'class="ap-eq ap-eq--art"') + '</span>' +
      '<span class="ap-mid" role="button" tabindex="0" aria-label="Open the player"><span class="ap-t"></span><span class="ap-s"></span><span class="ap-prog"><i></i></span></span>' +
      '<button class="ap-prev" aria-label="Previous chapter">' + IC.prev + '</button>' +
      '<button class="ap-play" aria-label="Play or pause">' + IC.pause + '</button>' +
      '<button class="ap-next" aria-label="Next chapter">' + IC.next + '</button>' +
      '<button class="ap-list" aria-label="Queue and settings">' + IC.list + '</button>' +
      '<button class="ap-close" aria-label="Close player">' + IC.x + '</button>';
    document.body.appendChild(dock);
    applyDockPos();
    dock.addEventListener("click", function (e) {
      if (Date.now() < suppressDockClickUntil) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    dock.querySelector(".ap-play").addEventListener("click", function () { toggle(); });
    dock.querySelector(".ap-next").addEventListener("click", function () { nextItem(); });
    dock.querySelector(".ap-prev").addEventListener("click", function () { prevItem(); });
    dock.querySelector(".ap-list").addEventListener("click", function () { openSheet(); });
    dock.querySelector(".ap-close").addEventListener("click", function () { parkSession(); });
    dock.querySelector(".ap-mid").addEventListener("click", function () { openSheet(); });
    dock.querySelector(".ap-artwrap").addEventListener("click", function () { openSheet(); });   /* v314: the whole left side opens the player */
    bindSwipe();
    document.body.classList.add("tsb-audio-live");
  }

  /* swipe the dock sideways - either way - to close it: the finger
     follows, past a third of the screen it flies out and the player
     closes (your spot is kept). The dock also carries an ✕ button
     doing the same job for anyone who does not swipe. */
  /* v404: on a desktop the floating player can live where the listener
     puts it. The spot is remembered per device; phones and tablets keep
     the composed bottom pose. */
  var DOCKPOSKEY = "tsb_ap_dock_pos";
  var suppressDockClickUntil = 0;
  function desktopDock() {
    try { return window.matchMedia("(min-width: 1024px)").matches; } catch (e) { return false; }
  }
  function dockPosClear() {
    if (!dock) return;
    ["left", "top", "right", "bottom", "margin"].forEach(function (prop) {
      try { dock.style.removeProperty(prop); } catch (e) {}
    });
  }
  function dockPosSet(x, y) {
    if (!dock) return;
    try {
      dock.style.setProperty("left", x + "px", "important");
      dock.style.setProperty("top", y + "px", "important");
      dock.style.setProperty("right", "auto", "important");
      dock.style.setProperty("bottom", "auto", "important");
      dock.style.setProperty("margin", "0", "important");
    } catch (e) {}
  }
  function applyDockPos() {
    if (!dock) return;
    if (!desktopDock()) { dockPosClear(); return; }
    var pos = jget(DOCKPOSKEY, null);
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) { dockPosClear(); return; }
    var w = dock.offsetWidth || 680, h = dock.offsetHeight || 76;
    var x = Math.max(8, Math.min(Number(pos.x), Math.max(8, window.innerWidth - w - 8)));
    var y = Math.max(8, Math.min(Number(pos.y), Math.max(8, window.innerHeight - h - 8)));
    dockPosSet(x, y);
  }
  /* v322: the dock's home pose. Whatever happens - drag, sheet, app switch -
     it always returns here, pinned to the bottom, never drifting or
     freezing mid-air. */
  function resetDockPose() {
    if (!dock) return;
    dock.style.transition = "";
    dock.style.transform = "";
    dock.style.opacity = "";
    applyDockPos();
  }
  function bindSwipe() {
    var sx = 0, sy = 0, dx = 0, dy = 0, drag = false, freeDrag = false, startRect = null, gone = false, downTarget = null, captured = false;
    try { dock.style.touchAction = "pan-y"; } catch (eT) {}
    dock.addEventListener("touchstart", function (e) {
      if (e.target.closest("button")) return;
      e.stopPropagation();
    }, { passive: true });
    dock.addEventListener("touchmove", function (e) {
      if (drag) e.stopPropagation();
    }, { passive: true });
    dock.addEventListener("pointerdown", function (e) {
      /* v422: a swipe may begin on ANY part of the dock, including a
         button. The down target is remembered: a still tap reaches that
         button untouched, while real movement becomes a drag and the
         trailing click is suppressed below. */
      drag = true; gone = false; sx = e.clientX; sy = e.clientY; dx = 0; dy = 0; freeDrag = false;
      downTarget = e.target; captured = false;
      startRect = dock.getBoundingClientRect();
      if (!(downTarget && downTarget.closest && downTarget.closest("button"))) {
        try { dock.setPointerCapture(e.pointerId); captured = true; } catch (eC) {}
      }
      try { dock.style.transition = "none"; } catch (e2) {}
    });
    dock.addEventListener("pointermove", function (e) {
      if (!drag || gone) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      if (!captured && Math.sqrt(dx * dx + dy * dy) > 8) {
        try { dock.setPointerCapture(e.pointerId); captured = true; } catch (eC2) {}
      }
      if (desktopDock() && startRect) {
        if (!freeDrag && Math.sqrt(dx * dx + dy * dy) > 8) { freeDrag = true; dock.classList.add("ap-dragging"); try { dock.style.animation = "none"; } catch (eA) {} }
        if (freeDrag) {
          var x = Math.max(8, Math.min(startRect.left + dx, Math.max(8, window.innerWidth - startRect.width - 8)));
          var y = Math.max(8, Math.min(startRect.top + dy, Math.max(8, window.innerHeight - startRect.height - 8)));
          /* v422: film's fp-dock pins left/right/bottom with !important.
             Ordinary inline left/top lost that fight, so the dock stayed
             at x=12 and stretched taller instead of following the mouse.
             Important inline edges are the only way the saved spot can
             actually be the spot. */
          dockPosSet(x, y);
          dock.style.transform = "none"; dock.style.opacity = "1";
          return;
        }
      }
      /* On phones and tablets horizontal is the dock's dismiss axis:
         vertical finger movement never lifts or drops it. v421: the finger
         leads BOTH ways - the old build clamped dx at 0, so a leftward
         flick (the natural one) moved nothing and the dock felt nailed
         down. A firm swipe UP still opens the full player. */
      if (Math.abs(dy) > Math.abs(dx)) return;
      dock.style.transform = "translateX(" + dx + "px) rotate(" + (dx * 0.03) + "deg)";
      dock.style.opacity = Math.max(0.1, 1 - (Math.abs(dx) / (window.innerWidth * 0.6)));
    });
    function springBack() {
      dock.style.transition = "transform 0.24s cubic-bezier(.16, 1, .3, 1), opacity 0.2s ease";
      dock.style.transform = "translateX(0) rotate(0deg)";
      dock.style.opacity = "1";
      setTimeout(function () { resetDockPose(); }, 250);
    }
    function end(e) {
      if (!drag) return;
      drag = false; captured = false;
      if (gone) return;
      if (freeDrag) {
        freeDrag = false;
        /* measure BEFORE the dragging class comes off: its removal used to
           replay the entrance animation and shift this rect by its 120px
           rise, so the remembered spot was never the dropped spot */
        var r = dock.getBoundingClientRect();
        dock.classList.remove("ap-dragging");
        suppressDockClickUntil = Date.now() + 300;
        jset(DOCKPOSKEY, { x: Math.round(r.left), y: Math.round(r.top) });
        try { dock.style.transition = ""; } catch (eD) {}
        return;
      }
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) suppressDockClickUntil = Date.now() + 350;
      /* a tap (not a swipe) on the title or art opens the full player */
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && downTarget && !(downTarget.closest && downTarget.closest("button"))) { openSheet(); return; }
      if (!desktopDock() && dy < -55 && Math.abs(dy) > Math.abs(dx)) { resetDockPose(); openSheet(); return; }
      if (Math.abs(dx) > Math.min(120, window.innerWidth * 0.3)) {
        gone = true;
        var dir = dx > 0 ? 1 : -1;
        dock.style.transition = "transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.18s ease";
        dock.style.transform = "translateX(" + (dir * window.innerWidth) + "px) rotate(" + (dir * 7) + "deg)";
        dock.style.opacity = "0";
        setTimeout(function () { parkSession(); }, 190);
      } else {
        springBack();
      }
    }
    dock.addEventListener("pointerup", end);
    dock.addEventListener("pointercancel", function () {
      if (!drag || gone) return;
      drag = false; freeDrag = false; captured = false; downTarget = null;
      dock.classList.remove("ap-dragging");
      springBack();
    });
    window.addEventListener("pointerup", function () { if (drag && !gone) { drag = false; freeDrag = false; captured = false; downTarget = null; dock.classList.remove("ap-dragging"); resetDockPose(); } });
    window.addEventListener("resize", applyDockPos);
  }

  function unmountDock() {
    if (dock) { dock.remove(); dock = null; }
    closeSheet();
    document.body.classList.remove("tsb-audio-live");
    try { if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch (e) {}
    mediaState("none");
  }

  /* ================= v323: THE ROOM - offline saves, up next, autoplay ================= */

  var SAVEKEY = "tsb_ep_saved";   /* { src: { label, show, at } } - episodes kept on the phone */
  function savedMap() { return jget(SAVEKEY, {}); }
  function isSaved(src) { return !!savedMap()[src]; }
  function savedCount() { return Object.keys(savedMap()).length; }
  /* fetch with a live percentage when the host allows cors (most do);
     otherwise fall back to an opaque copy - no progress, still offline */
  function fetchSaved(src, onProg) {
    return fetch(src).then(function (res) {
      if (!res.ok) throw new Error("http " + res.status);
      var total = Number(res.headers.get("content-length")) || 0;
      if (!res.body || !window.ReadableStream || !total) return res;
      var seen = 0;
      var reader = res.body.getReader();
      var chunks = [];
      function pump() {
        return reader.read().then(function (part) {
          if (part.done) {
            return new Response(new Blob(chunks), { status: 200, headers: { "Content-Type": res.headers.get("Content-Type") || "audio/mpeg", "Content-Length": String(total) } });
          }
          chunks.push(part.value); seen += part.value.length;
          if (onProg) onProg(seen, total);
          return pump();
        });
      }
      return pump();
    });
  }
  function saveEpisode(src, label, show, btn, done) {
    if (btn) { btn.disabled = true; btn.textContent = "SAVING…"; }
    if (!window.caches) {
      if (btn) { btn.disabled = false; btn.textContent = "⤓ SAVE"; }
      if (typeof done === "function") { done(false); return; }
      toast("This browser cannot keep offline copies."); return;
    }
    var t0 = Date.now();
    caches.open("tsb-saved-media").then(function (c) {
      return fetchSaved(src, function (seen, total) {
        if (btn && total > 51200) {
          var pc = Math.min(99, Math.round((seen / total) * 100));
          btn.textContent = pc + "%";
        }
      }).then(function (res) { return c.put(src, res); })
        .catch(function () {
          /* no-cors path: the copy is opaque, no progress, but it still plays */
          return fetch(src, { mode: "no-cors" }).then(function (op) { return c.put(src, op); });
        })
      .then(function () {
        var m = savedMap(); m[src] = { label: label || "", show: show || "", at: Date.now() };
        jset(SAVEKEY, m);
        var secs = Math.round((Date.now() - t0) / 1000);
        if (btn) { btn.textContent = "✓ OFFLINE"; btn.classList.add("on"); btn.disabled = false; }
        if (typeof done === "function") { done(true); return; }   /* a caller keeping a queue does its own talking */
        toast("⤓ Saved for offline" + (secs > 3 ? " (" + secs + "s)" : "") + ". It plays even in airplane mode.");
      });
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = "⤓ SAVE"; }
      if (typeof done === "function") { done(false); return; }
      toast("Could not save this one - try again online.");
    });
  }
  function unsaveEpisode(src, btn) {
    var m = savedMap(); delete m[src]; jset(SAVEKEY, m);
    if (window.caches) caches.open("tsb-saved-media").then(function (c) { c.delete(src); }).catch(function () {});
    if (btn) { btn.classList.remove("on"); btn.textContent = "⤓ SAVE"; }
  }
  /* the shows you keep, for the up-next strip */
  function savedShowIds() {
    try { return (window.TSB && TSB.bookmarks) ? TSB.bookmarks.list().filter(function (x) { return x.indexOf("show:") === 0; }).map(function (x) { return x.slice(5); }) : []; } catch (e) { return []; }
  }
  /* v404: the player can keep the whole thing, or the exact moment. Whole
     books and shows use the app's one bookmark shelf. Moments belong to the
     player, with the queue key, item and second needed to return to them. */
  var MOMENTKEY = "tsb_audio_marks";
  function bookmarkList() {
    try { if (window.TSB && TSB.bookmarks) return TSB.bookmarks.list(); } catch (e) {}
    var l = jget("tsb_bookmarks", []);
    return Array.isArray(l) ? l : [];
  }
  function hasBookmark(key) { return !!key && bookmarkList().indexOf(key) >= 0; }
  function toggleBookmark(key) {
    if (!key) return false;
    var on = false;
    try {
      if (window.TSB && TSB.bookmarks) on = !!TSB.bookmarks.toggle(key);
      else {
        var l = bookmarkList(), i = l.indexOf(key);
        if (i >= 0) l.splice(i, 1); else { l.push(key); on = true; }
        jset("tsb_bookmarks", l);
      }
    } catch (e) { on = hasBookmark(key); }
    try { window.dispatchEvent(new CustomEvent("tsb:bookmark", { detail: { key: key, on: on } })); } catch (e2) {}
    return on;
  }
  function queueBookmarkKey() {
    if (!q) return "";
    if (/^ab:/.test(q.key || "")) return q.key;
    if (/^(pod|orig):/.test(q.key || "")) return "show:" + String(q.key).slice(4);
    if (q.bookId) return q.bookId;
    return "";
  }
  function momentList() {
    var l = jget(MOMENTKEY, []);
    return Array.isArray(l) ? l : [];
  }
  function currentMoment() {
    if (!q) return null;
    var it = q.items[curItem] || {};
    return {
      key: q.key || "", item: curItem, src: it.src || "",
      t: q.type === "audio" && AU ? Math.floor(AU.currentTime || 0) : 0,
      title: q.title || "", label: it.label || "", at: Date.now()
    };
  }
  function momentIndex(list, m) {
    if (!m) return -1;
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (x && x.key === m.key && Number(x.item) === Number(m.item) && Math.abs((Number(x.t) || 0) - (Number(m.t) || 0)) < 15) return i;
    }
    return -1;
  }
  function paintMarkButtons() {
    if (!sheet || !q) return;
    /* v415: cache the two buttons instead of re-querying every tick */
    if (!sheet._apMarkEls || !sheet._apMarkEls.t || !sheet._apMarkEls.t.isConnected) {
      sheet._apMarkEls = { t: sheet.querySelector("#apMarkTitle"), m: sheet.querySelector("#apMarkMoment") };
    }
    var titleBtn = sheet._apMarkEls.t;
    if (titleBtn) {
      var key = queueBookmarkKey(), on = hasBookmark(key);
      titleBtn.classList.toggle("on", on);
      titleBtn.setAttribute("aria-pressed", on ? "true" : "false");
      titleBtn.querySelector("span").textContent = on ? "Bookmarked" : "Bookmark";
      titleBtn.disabled = !key;
      titleBtn.style.opacity = key ? "" : ".45";
    }
    var momentBtn = sheet._apMarkEls.m;
    if (momentBtn) {
      var m = currentMoment(), list = momentList(), savedMoment = momentIndex(list, m) >= 0;
      momentBtn.classList.toggle("on", savedMoment);
      momentBtn.setAttribute("aria-pressed", savedMoment ? "true" : "false");
      momentBtn.querySelector("span").textContent = savedMoment ? "Moment saved" : (q.type === "audio" ? "Save this moment" : "Save this part");
    }
  }
  function upNextHtml() {
    if (!q || q.type !== "audio" || !/^(pod|orig):/.test(q.key)) return "";
    var ids = savedShowIds().filter(function (id) { return id !== q.key.slice(4); }).slice(0, 4);
    if (!ids.length) return "";
    var chips = ids.map(function (id) {
      var show = findShowAnywhere(id);
      return show ? '<button class="ap-chip ap-un" data-un="' + esc(id) + '">▶ ' + esc((show.name || "").slice(0, 22)) + '</button>' : "";
    }).join("");
    return '<div class="ap-lab">UP NEXT · FROM YOUR SHOWS</div><div class="ap-row">' + chips +
      '<button class="ap-chip" data-unfind="1">🔍 FIND NEW</button></div>';
  }
  function autoplayOn() { return jget("tsb_autoplay", 1) === 1; }
  /* when a show's queue ends, flow into another show you keep - the loop */
  function chainToShow() {
    var ids = savedShowIds().filter(function (id) { return id !== (q && q.key ? q.key.slice(4) : ""); });
    if (!ids.length) return;
    var n = +(jget("tsb_chain", 0) || 0) % ids.length;
    jset("tsb_chain", n + 1);
    var show = findShowAnywhere(ids[n]);
    if (!show) return;
    /* the dock already says what is next - no toast */
    if (show.orig) { playOriginal(0); return; }
    if (!show.rss) return;
    playFeed(show);
  }
  function bindRoom(sheet) {
    var offBtn = sheet.querySelector("#apOffline");
    if (offBtn) offBtn.addEventListener("click", function (e) { e.stopPropagation(); keepOffline(offBtn); });
    sheet.addEventListener("click", function (e) {
      var sv = e.target.closest("[data-sv]");
      if (sv) {
        e.stopPropagation();
        var src = sv.getAttribute("data-sv");
        var itSv = (q.items || []).filter(function (x) { return x.src === src; })[0] || {};
        if (isSaved(src)) unsaveEpisode(src, sv);
        else saveEpisode(src, itSv.label, q.title, sv);
        return;
      }
      var un = e.target.closest("[data-un]");
      if (un) {
        var show = findShowAnywhere(un.getAttribute("data-un"));
        closeSheet();
        if (show && show.rss) playFeed(show);
        return;
      }
      if (e.target.closest("[data-unfind]")) { closeSheet(); location.href = "audio.html#shelf-shows"; }
    });
  }

  function openSheet() {
    if (!q) return;
    resetDockPose();   /* v322: the bar sits home while its sheet is up */
    closeSheet();
    var last = jget(LASTKEY, null);
    var cont = "";
    if (q.type === "audio") {
      var pos = audioPos(q.key);
      if (pos && pos.ch < q.items.length - 1 && pos.ch !== curItem)
        cont = '<button class="ap-cont" id="apCont">' + IC.cont + '<span>CONTINUE WHERE YOU LEFT: ' + esc((q.items[pos.ch] || {}).label || "") + '</span></button>';
    } else if (last && last.key === q.key && last.item > 0 && last.item < q.items.length - 1 && curItem !== last.item) {
      cont = '<button class="ap-cont" id="apCont">' + IC.cont + '<span>CONTINUE WHERE YOU LEFT: ' + esc((q.items[last.item] || {}).label || "") + '</span></button>';
    }
    sheet = document.createElement("div");
    sheet.id = "tsbApSheet";
    sheet.className = "ap-backdrop";   /* v315: fixed dim layer + pinned card - without this the sheet painted as stray content at the page bottom */
    sheet.setAttribute("translate", "no");
    var speed = jget(SPEEDKEY, 1);
    var sl = sleepAt ? Math.max(0, Math.round((sleepAt - Date.now()) / 60000)) : 0;
    var isAudio = q.type === "audio";
    sheet.innerHTML =
      '<div class="ap-card">' +
      '<div class="ap-head" id="apHead"><span class="ap-grip"></span><div class="ap-headrow">' +
        '<span class="ap-ribbon">' + EQ + 'NOW PLAYING</span>' +
        '<button class="ap-x" aria-label="Close">' + IC.x + '</button>' +
      '</div></div>' + cont +
      /* v433: the play controls lead the player. Play/pause sits above the
         cover and title, and the sleep timer lives right under the scrubber,
         not three screens down. */
      '<div class="ap-ctl ap-ctl--lead">' +
        '<button class="ap-jump" id="apPrevC" aria-label="Previous chapter">' + IC.prev + '</button>' +
        (isAudio ? '<button class="ap-skip" id="apBack" aria-label="Back 15 seconds">' + IC.back15 + '<b>15</b></button>' : '') +
        '<button class="ap-playbig" id="apBigPlay" aria-label="Play or pause">' + IC.pauseBig + '</button>' +
        (isAudio ? '<button class="ap-skip" id="apFwd" aria-label="Forward 30 seconds"><b>30</b>' + IC.fwd30 + '</button>' : '') +
        '<button class="ap-jump" id="apNextC" aria-label="Next chapter">' + IC.next + '</button>' +
      '</div>' +
      '<div class="ap-hero">' +
        '<span class="ap-art--big"' + (q.glyph ? ' style="font-size:15px;line-height:1.4"' : '') + '>' + (curArt() ? artImg(curArt(), HP_SVG) : (q.glyph && q.glyph.length < 3 ? HP_SVG : (q.glyph ? esc(q.glyph) : HP_SVG))) + '</span>' +
        '<span class="ap-npwrap"><span class="ap-np-t" id="apNpT"></span><span class="ap-np-s" id="apNpS"></span><span class="ap-np-x">' + esc(q.title) + '</span></span>' +
      '</div>' +
      (isAudio
        ? '<div class="ap-seekrow"><span class="ap-time" id="apT0">0:00</span><input class="ap-seek" id="apSeek" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="ap-time ap-time--r" id="apT1">-:--</span></div>' +
          '<div class="ap-chap" id="apChap"></div>'
        : '<div class="ap-part" id="apPart"></div>') +
      '<div class="ap-quickrow">' +
        '<span class="ap-lab ap-lab--in">SLEEP TIMER</span><div class="ap-row ap-row--sleep">' +
          SLEEPS.map(function (m) { return '<button class="ap-chip ap-sl" data-sl="' + m + '">' + (m === 0 ? "OFF" : m + " min") + '</button>'; }).join("") +
          (sl ? '<span class="ap-chip on" id="apSleepLeft">' + sl + ' min left</span>' : '') +
        '</div>' +
      '</div>' +
      (sl ? '<div class="ap-sleepnote" id="apSleepNote">😴 pausing by itself in ' + sl + ' min</div>' : '') +
      '<div class="ap-actions">' +
        '<button class="ap-actionbtn" id="apMarkTitle" type="button" aria-pressed="false">' + IC.mark + '<span>Bookmark</span></button>' +
        '<button class="ap-actionbtn" id="apMarkMoment" type="button" aria-pressed="false">' + IC.moment + '<span>Save this moment</span></button>' +
      '</div>' +
      '<div class="ap-lab">SPEED</div><div class="ap-row">' +
        SPEEDS.map(function (s) { return '<button class="ap-chip ap-sp' + (s === speed ? " on" : "") + '" data-sp="' + s + '">' + s + 'x</button>'; }).join("") +
      '</div>' +
      /* v322: boost lives ONLY on the LibriVox queue - the old recordings run
        quiet and their host allows the clean re-wiring. On podcast streams
        the circuit cannot legally tap the audio (no CORS) and trying mutes
        it, so those rooms get speed and sleep only. */
      (isAudio && /^ab:/.test(q.key) ? '<div class="ap-lab">VOLUME BOOST</div><div class="ap-row">' +
        BOOSTS.map(function (b) { return '<button class="ap-chip ap-bo' + (boostPref() === b.g ? " on" : "") + '" data-bo="' + b.g + '">' + b.l + '</button>'; }).join("") +
      '</div>' : '') +
      /* v321: the narrated engine already had speed - it only lacked BOOST */
      (!isAudio ? '<div class="ap-lab">VOLUME BOOST</div><div class="ap-row">' +
        BOOSTS.map(function (b) { return '<button class="ap-chip ap-bo' + (boostPref() === b.g ? " on" : "") + '" data-bo="' + b.g + '">' + b.l + '</button>'; }).join("") +
      '</div><div class="ap-lab">VOICE</div><div class="ap-row"><button class="ap-chip" id="apVoiceModel">TheSmallBook Voice Model</button></div>' : '') +
      (isAudio && !/^ab:/.test(q.key) ? '<div class="ap-lab">PODCAST 300% VOLUME BOOST</div><div class="ap-row">' +
        '<button class="ap-chip ap-pc-boost' + (podcastBoostOn() ? " on" : "") + '" data-pcboost="' + (podcastBoostOn() ? "0" : "1") + '">' + (podcastBoostOn() ? "⚡ 300% BOOST: ON" : "⚡ 300% BOOST: OFF") + '</button>' +
      '</div>' : '') +
      /* v397 · OFFLINE: what is playing now, kept on the phone.
         One button, in the player, where the reader already is. For real audio
         it saves every episode in the queue; for a narrated book it keeps the
         book text AND makes sure the on-device voice is downloaded, which is
         the pair that makes a book playable with no signal at all. */
      '<div class="ap-lab">OFFLINE</div><div class="ap-row">' +
        '<button class="ap-chip ap-off' + (offlineReady(q) ? " on" : "") + '" id="apOffline">' + (offlineReady(q) ? "✓ READY OFFLINE" : "⤓ KEEP THIS " + (isAudio ? "ON THIS PHONE" : "BOOK OFFLINE")) + '</button>' +
      '</div>' +
      (isAudio ? '<div class="ap-lab">AUTOPLAY · WHEN THE SHOW ENDS</div><div class="ap-row">' +
        '<button class="ap-chip ap-au' + (autoplayOn() ? " on" : "") + '" data-au="1">ON - FLOW INTO YOUR SHOWS</button>' +
        '<button class="ap-chip ap-au' + (!autoplayOn() ? " on" : "") + '" data-au="0">OFF - STOP AFTER</button>' +
      '</div>' : '') +
      '<div class="ap-lab">QUEUE · ' + q.items.length + (savedCount() ? ' · ' + savedCount() + ' SAVED OFFLINE' : '') + '</div>' +
      '<div class="ap-q">' +
        q.items.map(function (it, i) {
          var sv = "";
          if (isAudio && /^(pod|orig):/.test(q.key) && it.src) {
            var on = isSaved(it.src);
            sv = '<button class="ap-qi__sv' + (on ? " on" : "") + '" data-sv="' + esc(it.src) + '" aria-label="Save this episode for offline">' + (on ? "✓ OFFLINE" : "⤓ SAVE") + '</button>';
          }
          var hasMoment = momentList().some(function (x) { return x && x.key === q.key && Number(x.item) === i; });
          return '<div class="ap-qi' + (i === curItem ? " on" : "") + '" data-i="' + i + '"><span class="ap-num">' + (i === curItem ? IC.play : i + 1) + '</span><span style="min-width:0"><b>' + esc(tidyLabel(it.label)) + '</b><i>' + esc(it.sub || "") + '</i>' + sv + '</span>' + (hasMoment ? '<span class="ap-qi__mark" title="A saved moment is here">' + IC.mark + '</span>' : '') + (i === curItem ? EQ : '') + '</div>';
        }).join("") +
      '</div>' +
      upNextHtml() +
      (q.credit ? '<p class="ap-credit">' + q.credit + '</p>' : '') +
      '<div class="ap-lab">PLAYER</div><div class="ap-row">' +
        '<button class="ap-chip" id="apClosePlayer" type="button">✕ CLOSE PLAYER · KEEP MY PLACE</button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(sheet);
    /* v399: the full player gets the whole screen. While it is open the app's
       own bar and dock step aside, so the sheet is not a card with the tab bar
       floating over its controls. */
    try { document.body.classList.add("tsb-ap-open"); } catch (eOpen) {}
    bindRoom(sheet);
    paintMarkButtons();
    /* v396: while a book plays, the player shows the book itself. The hero cover
       was a flat picture in a rounded box; it is now the same 3D book the shelves
       show, standing in the player with its spine, so an audiobook looks like a
       book you are holding rather than a thumbnail of one. */
    (function () {
      var heroImg = sheet.querySelector(".ap-art--big img");
      var heroBox = sheet.querySelector(".ap-art--big");
      if (!heroImg || !heroBox) return;
      function upgrade() {
        if (!window.TSB3D || !window.TSB3D.wrap) return;
        if (heroImg.closest(".bk3")) return;
        try {
          var w = Math.round(Math.max(96, Math.min(150, window.innerWidth * 0.34)));
          window.TSB3D.wrap(heroImg, { w: w });
          heroBox.className += " ap-art--book";
        } catch (e) {}
      }
      if (window.TSB3D) {
        if (heroImg.complete && heroImg.naturalWidth) upgrade();
        else heroImg.addEventListener("load", upgrade, { once: true });
      } else {
        var s3 = document.createElement("script");
        s3.src = rootUrl("js/book3d.js") + "?v=" + (window.TSB_BUILD || SELF_V || "397");
        s3.onload = upgrade;
        document.head.appendChild(s3);
      }
    })();
    /* v323: name where you are immediately - the tick paints it again every second */
    (function () {
      var ch0 = sheet.querySelector("#apChap");
      if (ch0 && q) {
        var it0 = q.items[curItem] || {};
        var kind0 = /^pod:/.test(q.key) ? "EPISODE" : (/^orig:/.test(q.key) ? "PART" : "CHAPTER");
        ch0.innerHTML = "<b>" + kind0 + " " + (curItem + 1) + " OF " + q.items.length + "</b> " + esc(tidyLabel(it0.label).slice(0, 64));
      }
    })();
    sheet.classList.toggle("ap-playing", !!playing());
    /* Butter-smooth swipe down to close the full player */
    (function () {
      var head2 = sheet.querySelector(".ap-head"), card2 = sheet.querySelector(".ap-card");
      if (!head2 || !card2) return;
      var sy2 = 0, dy2 = 0, drag2 = false;

      head2.addEventListener("pointerdown", function (e) {
        if (e.target.closest(".ap-x") || e.target.closest("button") || e.target.closest("input")) return;
        drag2 = true;
        sy2 = e.clientY;
        dy2 = 0;
        try { if (e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId); } catch (eC) {}
        try { card2.style.transition = "none"; sheet.style.transition = "none"; } catch (e3) {}
      });

      head2.addEventListener("pointermove", function (e) {
        if (!drag2) return;
        dy2 = Math.max(0, e.clientY - sy2);
        card2.style.transform = "translateY(" + dy2 + "px)";
        var op = Math.max(0.15, 1 - (dy2 / (window.innerHeight * 0.75)));
        sheet.style.opacity = op;
      });

      function end2() {
        if (!drag2) return;
        drag2 = false;
        if (dy2 > 90) {
          card2.style.transition = "transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1)";
          card2.style.transform = "translateY(105%)";
          sheet.style.transition = "opacity 0.2s ease";
          sheet.style.opacity = "0";
          setTimeout(function () { closeSheet(); }, 210);
          return;
        }
        card2.style.transition = "transform 0.26s cubic-bezier(.16, 1, .3, 1)";
        card2.style.transform = "translateY(0)";
        sheet.style.transition = "opacity 0.2s ease";
        sheet.style.opacity = "1";
        setTimeout(function () {
          try {
            card2.style.transition = "";
            card2.style.transform = "";
            if (sheet) { sheet.style.transition = ""; sheet.style.opacity = ""; }
          } catch (e3) {}
        }, 270);
        if (dy2 > 90) closeSheet();
      }

      head2.addEventListener("pointerup", end2);
      head2.addEventListener("pointercancel", end2);
      var grip2 = head2.querySelector(".ap-grip");
      if (grip2) grip2.style.touchAction = "none";
    })();
    /* v404: on touch screens, a clean sideways swipe across the artwork
       moves through the queue. It is deliberately limited to the hero so
       it never fights the seek slider or the scrolling queue. */
    (function () {
      var hero = sheet.querySelector(".ap-hero");
      if (!hero) return;
      var hx = 0, hy = 0, live = false;
      hero.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button") || e.target.closest("input")) return;
        live = true; hx = e.clientX; hy = e.clientY;
      });
      hero.addEventListener("pointerup", function (e) {
        if (!live) return;
        live = false;
        var dx = e.clientX - hx, dy = e.clientY - hy;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          if (dx < 0) nextItem(); else prevItem();
          try { if (navigator.vibrate) navigator.vibrate(10); } catch (err) {}
        }
      });
      hero.addEventListener("pointercancel", function () { live = false; });
    })();
    /* live repaint: seek slider, times, big play glyph, sleep countdown.
       v415: this used to run about a dozen querySelectors plus innerHTML
       writes every second for as long as the sheet existed, repainting
       values that had not changed (including swapping the big play glyph's
       innerHTML each tick, which forces layout). Nodes are now found once
       and cached on the sheet, every write is guarded by "did it actually
       change", and the glyph only swaps when play state flips. The 1s
       cadence stays: it drives the sleep countdown and seek thumb. */
    var els = null;
    function apEls() {
      if (els && els.npT && els.npT.isConnected) return els;
      els = {
        npT: sheet.querySelector("#apNpT"), npS: sheet.querySelector("#apNpS"),
        big: sheet.querySelector("#apBigPlay"), seek: sheet.querySelector("#apSeek"),
        t0: sheet.querySelector("#apT0"), t1: sheet.querySelector("#apT1"),
        chap: sheet.querySelector("#apChap"), part: sheet.querySelector("#apPart"),
        slL: sheet.querySelector("#apSleepLeft"), slN: sheet.querySelector("#apSleepNote")
      };
      return els;
    }
    var lastPaint = {};
    function setText(node, key, val) { if (node && lastPaint[key] !== val) { lastPaint[key] = val; node.textContent = val; } }
    sheet._apTick = setInterval(function () {
      if (!sheet || !q) return;
      var E = apEls();
      var it2 = q.items[curItem] || {};
      setText(E.npT, "t", tidyLabel(it2.label) || q.title);
      setText(E.npS, "s", q.title + " · " + (curItem + 1) + " of " + q.items.length);
      var isP = !!playing();
      if (lastPaint.playing !== isP) {
        lastPaint.playing = isP;
        sheet.classList.toggle("ap-playing", isP);
        if (E.big) E.big.innerHTML = isP ? IC.pauseBig : IC.playBig;
      }
      paintMarkButtons();
      if (q.type === "audio" && AU) {
        var d = AU.duration, sk = E.seek;
        if (sk && !apSeeking && isFinite(d) && d > 0) {
          var sv = Math.round((AU.currentTime / d) * 1000);
          if (lastPaint.seek !== sv) {
            lastPaint.seek = sv;
            sk.value = sv;
            /* v314: paint the yellow fill up to the thumb, the smooth way */
            sk.style.background = "linear-gradient(90deg, var(--yellow) " + Math.round(sv / 10) + "%, var(--bg) " + Math.round(sv / 10) + "%)";
          }
        }
        setText(E.t0, "t0", fmtTime(AU.currentTime));
        setText(E.t1, "t1", isFinite(d) ? fmtTime(d) : "-:--");
        /* v323: the room names where you are - chapter/episode number and title */
        if (E.chap) {
          var kind3 = /^pod:/.test(q.key) ? "EPISODE" : (/^orig:/.test(q.key) ? "PART" : "CHAPTER");
          var chapHtml = "<b>" + kind3 + " " + (curItem + 1) + " OF " + q.items.length + "</b> " + esc((it2.label || "").slice(0, 64));
          if (lastPaint.chap !== chapHtml) { lastPaint.chap = chapHtml; E.chap.innerHTML = chapHtml; }
        }
      } else {
        setText(E.part, "p", (/^pod:/.test(q.key) ? "EPISODE " : "PART ") + (curItem + 1) + " OF " + q.items.length);
      }
      var slLeft = sleepAt ? Math.max(0, Math.round((sleepAt - Date.now()) / 60000)) : 0;
      setText(E.slL, "sl", slLeft > 0 ? slLeft + " min left" : "any second now");
      setText(E.slN, "sn", slLeft > 0 ? "😴 pausing by itself in " + slLeft + " min" : "");
    }, 1000);
    sheet.querySelector(".ap-x").addEventListener("click", closeSheet);
    var cpBtn = sheet.querySelector("#apClosePlayer");
    if (cpBtn) cpBtn.addEventListener("click", function () { closeSheet(); parkSession(); });
    var bp = sheet.querySelector("#apBigPlay");
    if (bp) bp.addEventListener("click", function () { toggle(); });
    var pc2 = sheet.querySelector("#apPrevC"); if (pc2) pc2.addEventListener("click", function () { prevItem(); });
    var nc2 = sheet.querySelector("#apNextC"); if (nc2) nc2.addEventListener("click", function () { nextItem(); });
    var bk = sheet.querySelector("#apBack"); if (bk) bk.addEventListener("click", function () { skipSec(-15); });
    var fw = sheet.querySelector("#apFwd"); if (fw) fw.addEventListener("click", function () { skipSec(30); });
    var sk2 = sheet.querySelector("#apSeek");
    if (sk2) {
      sk2.addEventListener("input", function () {
        apSeeking = true;
        var d = AU && isFinite(AU.duration) ? AU.duration : 0;
        if (d) sheet.querySelector("#apT0").textContent = fmtTime((sk2.value / 1000) * d);
        sk2.style.background = "linear-gradient(90deg, var(--yellow) " + Math.round(sk2.value / 10) + "%, var(--bg) " + Math.round(sk2.value / 10) + "%)";
      });
      sk2.addEventListener("change", function () {
        var d = AU && isFinite(AU.duration) ? AU.duration : 0;
        if (d && AU) { try { AU.currentTime = (sk2.value / 1000) * d; audioPosSave(q.key, curItem, AU.currentTime); } catch (e) {} }
        apSeeking = false;
      });
    }
    var vm = sheet.querySelector("#apVoiceModel");
    if (vm) vm.addEventListener("click", function () { try { if (T && T.openVoiceModel) T.openVoiceModel(); } catch (e) {} });
    var markTitle = sheet.querySelector("#apMarkTitle");
    if (markTitle) markTitle.addEventListener("click", function () {
      var on = toggleBookmark(queueBookmarkKey());
      paintMarkButtons();
      toast(on ? "Bookmarked. It is on your shelf." : "Bookmark removed.");
    });
    var markMoment = sheet.querySelector("#apMarkMoment");
    if (markMoment) markMoment.addEventListener("click", function () {
      var m = currentMoment(); if (!m) return;
      var list = momentList(), at = momentIndex(list, m);
      if (at >= 0) list.splice(at, 1); else list.push(m);
      list.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      jset(MOMENTKEY, list.slice(0, 200));
      paintMarkButtons();
      toast(at >= 0 ? "Moment removed." : "Moment saved in this player.");
    });
    var c = sheet.querySelector("#apCont");
    if (c) c.addEventListener("click", function () {
      var at = q.type === "audio" ? (audioPos(q.key) || {}).ch : (jget(LASTKEY, {}).item || 0);
      if (q.type === "audio") playChapter(at || 0, (audioPos(q.key) || {}).t || 0);
      else seekItem(at || 0);
      closeSheet();
    });
    sheet.querySelectorAll(".ap-sp").forEach(function (b) {
      b.addEventListener("click", function () { setSpeed(parseFloat(this.getAttribute("data-sp"))); openSheet(); });
    });
    sheet.querySelectorAll(".ap-sl").forEach(function (b) {
      b.addEventListener("click", function () { setSleep(parseInt(this.getAttribute("data-sl"), 10)); openSheet(); });
    });
    sheet.querySelectorAll(".ap-au").forEach(function (b) {
      b.addEventListener("click", function () { jset("tsb_autoplay", parseInt(b.getAttribute("data-au"), 10)); openSheet(); });
    });
    sheet.querySelectorAll(".ap-bo").forEach(function (b) {
      b.addEventListener("click", function () {
        setBoost(parseFloat(this.getAttribute("data-bo")));
        if (q && q.type === "audio" && AU && AU.paused && boostPref() > 1 && actx && actx.resume) actx.resume();
        openSheet();
        /* boost confirmed by the button state, not a toast */
      });
    });
    sheet.querySelectorAll(".ap-pc-boost").forEach(function (b) {
      b.addEventListener("click", function () {
        var turnOn = b.getAttribute("data-pcboost") === "1";
        setPodcastBoost(turnOn);
        openSheet();
        toast(turnOn ? "🔊 Podcast 300% Boost Activated!" : "🔈 Podcast Volume Boost Off.");
      });
    });
    sheet.querySelectorAll(".ap-qi").forEach(function (el) {
      el.addEventListener("click", function (e) {
        /* v323: the save chip lives inside the row - it saves, it never plays */
        if (e.target.closest("[data-sv]")) return;
        var i = parseInt(this.getAttribute("data-i"), 10);
        if (q.type === "audio") playChapter(i, 0); else seekItem(i);
        closeSheet();
      });
    });
  }
  function closeSheet() {
    resetDockPose();
    try { document.body.classList.remove("tsb-ap-open"); } catch (eCl) {}
    if (!sheet) return;
    try { clearInterval(sheet._apTick); } catch (e) {}
    var old = sheet; sheet = null;
    old.removeAttribute("id");            /* a rising sheet never shares the id */
    old.classList.add("ap-closing");
    setTimeout(function () { old.remove(); }, 230);
  }

  /* ================= controls (both engines) ================= */

  function playing() {
    if (q && q.type === "audio") return AU && !AU.paused;
    return T && T.playing && !T.paused;
  }
  /* v426: the narrator is fetched on demand on pages that do not ship it.
     If it is missing when a control is tapped, the tap used to die in
     silence (if (!T) return). Now the tap loads the engine, then acts. */
  function ensureEngine(cb) {
    T = window.TSB_TTS || window.TTS_ENGINE || T;
    if (T && T.playParts) { cb(); return; }
    if (ensureEngine._busy) { (ensureEngine._q = ensureEngine._q || []).push(cb); return; }
    ensureEngine._busy = true; ensureEngine._q = [cb];
    var sc = document.createElement("script");
    sc.src = rootUrl("js/tts-engine.js") + (SELF_V ? "?v=" + SELF_V : "");
    sc.onload = function () {
      T = window.TSB_TTS || window.TTS_ENGINE || null;
      ensureEngine._busy = false;
      var qs = ensureEngine._q || []; ensureEngine._q = [];
      qs.forEach(function (f) { try { f(); } catch (e) {} });
    };
    sc.onerror = function () {
      ensureEngine._busy = false; ensureEngine._q = [];
      toast("This browser cannot speak yet.");
    };
    document.head.appendChild(sc);
  }
  /* v426: a self-resumed book that the browser held mute waits for the
     first ordinary tap - not on a button, link or the player itself,
     whose own handlers own those taps - and starts speaking. One try,
     one minute, then it forgets and the play button is the way. */
  function armTapResume() {
    var fn = function (e) {
      var t = e && e.target;
      if (t && t.closest && t.closest("a,button,input,select,textarea,label,#tsbAp,[data-act]")) return;
      document.removeEventListener("pointerdown", fn, true);
      try { if (q && q.type !== "audio" && T && T.paused) { T.resume(); jset(PLAYKEY, 1); paintPlay(); } } catch (eR) {}
    };
    document.addEventListener("pointerdown", fn, true);
    setTimeout(function () { document.removeEventListener("pointerdown", fn, true); }, 60000);
  }
  function toggle() {
    if (q && q.type === "audio") {
      if (!AU) { try { playChapter(curItem); } catch (e) {} return; }
      if (AU.paused) {
        AU.play().then(function () { try { window.TSB_MEDIA.claim("player"); } catch (e) {} }).catch(function () { parkNote(); });
      } else {
        AU.pause();
        try { window.TSB_MEDIA.release("player"); } catch (e) {}
      }
      setTimeout(paintPlay, 120);
      return;
    }
    /* v426: a tap with no engine loaded yet loads it, then acts - the
       button is never simply dead. */
    if (!T || !T.playParts) { ensureEngine(function () { toggle(); }); return; }
    var wantPlay = !(T.playing && !T.paused);
    if (T.playing && !T.paused) { T.pause(); jset(PLAYKEY, 0); liveSet(false); mediaState("paused"); paintPlay(); }
    else if (T.paused) { T.resume(); jset(PLAYKEY, 1); liveSet(true); mediaState("playing"); paintPlay(); }
    else if (T.loadParts && q && q.parts) {
      /* v425: the engine was never loaded on this page (a restore that
         predates loadParts, or a queue rebuilt by resurface) - load it
         parked at the current lesson, then start it for real. */
      var atPart = (q.items[curItem] || {}).part || 0;
      try { T.loadParts(q.parts, atPart); T.resume(); jset(PLAYKEY, 1); paintPlay(); }
      catch (eT) { seekItem(curItem); }
    }
    else { seekItem(curItem); }
    /* v426: trust, then verify. If a play tap leaves the engine silent
       and unpaused nine hundred milliseconds later, rebuild it parked
       at the reader's line and start it once more, properly. */
    if (wantPlay) setTimeout(function () {
      if (!q || q.type === "audio" || !T) return;
      if (T.playing && !T.paused) return;
      try {
        if (T.loadParts && q.parts) { T.loadParts(q.parts, (q.items[curItem] || {}).part || 0); T.resume(); jset(PLAYKEY, 1); paintPlay(); }
      } catch (eV) {}
    }, 900);
  }
  function nextItem() {
    if (!q || curItem >= q.items.length - 1) return;
    /* v415: skipping away early is a taste signal. Jumping ahead in the
       first third of a chapter says "not this"; the profile hears it.
       A skip near the end is just impatience, and teaches nothing. */
    try {
      var frac = 1;
      if (q.type === "audio" && AU && isFinite(AU.duration) && AU.duration > 0) frac = AU.currentTime / AU.duration;
      if (frac < 0.34 && window.TSB_TASTE && TSB_TASTE.signal) {
        TSB_TASTE.signal({ bookId: q.bookId || "", title: q.title || "", kind: "skip" });
      }
    } catch (eS) {}
    if (q.type === "audio") playChapter(curItem + 1, 0); else seekItem(curItem + 1);
  }
  function skipSec(n) {
    if (!q || q.type !== "audio" || !AU) return;
    try {
      var d = isFinite(AU.duration) ? AU.duration : Number.MAX_VALUE;
      AU.currentTime = Math.max(0, Math.min(d - 0.4, AU.currentTime + n));
      audioPosSave(q.key, curItem, AU.currentTime);
    } catch (e) {}
  }
  /* v399: a LibriVox chapter label arrives as "01 Down the Rabbit Hole" and
     the player already prints "1." in front of it, so the row read "1. 01 Down
     the Rab..." and truncated the only part that matters. The track number is
     stripped where it duplicates the number we print ourselves. */
  function tidyLabel(label) {
    var t = String(label == null ? "" : label).replace(/\s+/g, " ").trim();
    t = t.replace(/^(chapter|part|track)\s*\d+\s*[:.\-]\s*/i, "");
    /* v400: LibriVox labels carry TWO numbers in a row, "1. 00 - Introduction".
       Stripping them one at a time left the bare "- " stranded in front of the
       title, so the dock read "- Introduction". Two passes, then any separator
       that survived at the front is a leftover, not part of the name. */
    for (var i = 0; i < 2; i++) {
      t = t.replace(/^\d{1,3}\s*[.):\-]\s*(?=\S)/, "");
      t = t.replace(/^0\d{1,2}\s+(?=\S)/, "");   /* "01 Down the Rabbit Hole" */
    }
    t = t.replace(/^[\-:.,]\s*/, "");
    return t || String(label || "");
  }

  function fmtTime(t) {
    if (!isFinite(t) || t < 0) return "-:--";
    var m = Math.floor(t / 60), sec = Math.floor(t % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  var apSeeking = false;
  /* volume boost: real gain via WebAudio. Archive.org serves CORS headers,
     so element-source routing is safe there; other hosts get a clean element. */
  var actx = null, gainNode = null, mediaSrc = null;
  var BOOSTKEY = "tsb_ab_boost", SLEEPKEY = "tsb_sleep_until", PCBOOSTKEY = "tsb_pc_boost";
  function podcastBoostOn() { return jget(PCBOOSTKEY, 0) === 1; }
  function setPodcastBoost(on) {
    jset(PCBOOSTKEY, on ? 1 : 0);
    if (!AU) return;
    if (on) {
      /* Safe boost: only route through WebAudio if the stream has confirmed CORS headers.
         External non-CORS podcast streams mute and freeze when wired to createMediaElementSource.
         For non-CORS streams, run cleanly at max native volume without stalling the audio thread. */
      var curSrc = (q && q.items && q.items[curItem] && q.items[curItem].src) || AU.src || "";
      var isCorsSafe = /archive\.org|^blob:|^data:|\/\/localhost|\/\/127\.0\.0\.1/.test(curSrc);
      if (isCorsSafe) {
        try { AU.crossOrigin = "anonymous"; } catch (e) {}
        if (ensureGraph(AU)) {
          gainNode.gain.value = 3.0; /* 300% volume boost */
          if (actx && actx.resume) actx.resume();
        }
      } else {
        /* Non-CORS external stream: keep native audio pipeline alive, never mute */
        AU.volume = 1.0;
        if (mediaSrc) rebuildAU();
      }
    } else {
      if (gainNode) gainNode.gain.value = 1.0;
    }
  }
  /* what the chips say and what they really do: +50% is a true 150%,
     +100% is a true 300% - the compressor keeps 300% loud, not shredded */
  var BOOSTS = [{ g: 1, l: "OFF" }, { g: 1.5, l: "+50%" }, { g: 3, l: "+100%" }, { g: 4.75, l: "150%" }];   /* v321: the 150% chip - honest words outside, the full circuit inside (about 475% of the original signal) */
  function boostLabel(g) { for (var i = 0; i < BOOSTS.length; i++) if (BOOSTS[i].g === g) return BOOSTS[i].l; return g > 1 ? "+" + Math.round((g - 1) * 100) + "%" : "off"; }

  function boostPref() { var v = jget(BOOSTKEY, 1); return v === 2 ? 3 : v; }   /* old 2x becomes the new 300% */
  var comp = null;
  function ensureGraph(el) {
    if (mediaSrc) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !el) return false;
    try {
      actx = new AC();
      mediaSrc = actx.createMediaElementSource(el);
      gainNode = actx.createGain();
      gainNode.gain.value = boostPref();
      /* at 300% raw gain would clip into distortion; the compressor catches
         the peaks so the loudness stays and the voice stays clear */
      comp = actx.createDynamicsCompressor();
      try {
        comp.threshold.value = -20; comp.knee.value = 22; comp.ratio.value = 5;
        comp.attack.value = 0.004; comp.release.value = 0.22;
      } catch (eC) {}
      mediaSrc.connect(gainNode);
      gainNode.connect(comp);
      comp.connect(actx.destination);
      if (actx.state === "suspended" && actx.resume) actx.resume();
      return true;
    } catch (e) { actx = null; mediaSrc = null; gainNode = null; comp = null; return false; }
  }
  function dropGraph() {
    /* a fresh element is the only way to un-route a tainted source */
    mediaSrc = null; gainNode = null; comp = null;
    try { if (actx && actx.close) actx.close(); } catch (e) {}
    actx = null;
  }
  function setBoost(mult) {
    jset(BOOSTKEY, mult);
    /* v321: the narrated summaries share the same knob (their engine has its
       own booster circuit) */
    try { if (T && T.setBoost) T.setBoost(mult); } catch (eT) {}
    if (!AU) return;
    /* v322: the amplifier may only touch the LibriVox element. A podcast
       stream without CORS headers goes SILENT the moment it is wired into
       the graph - so podcast queues keep their honest volume. */
    if (!q || !/^ab:/.test(q.key)) return;
    if (mult > 1) {
      if (ensureGraph(AU)) { gainNode.gain.value = mult; if (actx.resume) actx.resume(); }
    } else if (gainNode) gainNode.gain.value = 1;
  }
  function prevItem() { if (q && curItem > 0) { if (q.type === "audio") playChapter(curItem - 1, 0); else seekItem(curItem - 1); } }
  function seekItem(i) {
    if (!q || !T) return;
    curItem = Math.max(0, Math.min(i, q.items.length - 1));
    try { T.seekTo(q.items[curItem].part); } catch (e) {}
    if (!T.playing) { T.resume(); }
    savePos(); paintAll();
  }
  function setSpeed(v) {
    jset(SPEEDKEY, v);
    try { if (q && q.type === "audio" && AU) AU.playbackRate = v; else T && T.setSpeed(v); } catch (e) {}
  }
  function setSleep(min) {
    clearTimeout(sleepTimer);
    if (!min) { sleepAt = 0; jset(SLEEPKEY, 0); return; }
    sleepAt = Date.now() + min * 60000;
    jset(SLEEPKEY, sleepAt);
    sleepTimer = setTimeout(function () {
      try { if (q && q.type === "audio" && AU) AU.pause(); else if (T) T.pause(); } catch (e) {}
      sleepAt = 0;
      jset(SLEEPKEY, 0);
      toast("😴 Sleep timer done. The player paused; your spot is kept.");
      paintPlay();
    }, min * 60000);
  }
  function rearmSleep() {
    /* the timer outlives the page: if it was set before a reload, keep it */
    var at = jget(SLEEPKEY, 0);
    if (!at) return;
    if (at <= Date.now()) { jset(SLEEPKEY, 0); return; }
    sleepAt = at;
    sleepTimer = setTimeout(function () {
      try { if (q && q.type === "audio" && AU) AU.pause(); else if (T) T.pause(); } catch (e) {}
      sleepAt = 0;
      jset(SLEEPKEY, 0);
      toast("😴 Sleep timer done. The player paused; your spot is kept.");
      paintPlay();
    }, at - Date.now());
  }
  /* ================= v412: SWIPE AWAY MEANS DISMISSED =================
     A swipe is a real dismissal. The place in the book is kept for the
     Continue card, but the player itself stays away across refresh, reload
     and later visits until the reader explicitly plays or continues
     something. That explicit play is the only thing that clears the
     dismissed flag. stopAll() remains the harder Stop action: it also
     forgets the session. */
  function parkSession() {
    var parkedItem = curItem;
    try {
      if (q && q.type === "audio" && AU) audioPosSave(q.key, curItem, AU.currentTime || 0);
      savePos();
    } catch (e) {}
    try { if (T) T.stop(); } catch (e) {}
    try { if (AU) AU.pause(); } catch (e) {}
    /* stopping the narrator reports item zero through its progress
       callback; put the real place back before anything can read it */
    curItem = parkedItem;
    try { savePos(); } catch (e2) {}
    jset(PLAYKEY, 0);           /* dismissed means paused */
    liveSet(false);
    dismissMark(); /* and stays dismissed until a new play */
    keepAliveKeepOffSafe();
    unmountDock();
    try { window.dispatchEvent(new CustomEvent("tsb:ap-parked", { detail: { key: q ? q.key : "" } })); } catch (e3) {}
    toast("Player closed. Your place is kept.");
  }
  function parked() {
    var l = jget(LASTKEY, null);
    return !!(l && l.type === "audio" && l.key);
  }
  function dismissed() {
    return dismissRead();
  }
  /* only an explicit Continue or a new play calls this */
  function resurface() {
    try {
      if (q) { dismissClear(); mountDock(); paintAll(); return true; }
      if (!parked()) return false;
      dismissClear();
      jset(PLAYKEY, 0);
      bootRestore();
      return true;
    } catch (e) { return false; }
  }

  function stopAll() {
    try { window.TSB_MEDIA.release("player"); } catch (e) {}
    dismissMark();   /* cancelled is cancelled: no dock on reload */
    /* v367: a swipe is a decision, and it has to hold on every surface.
       Clearing the last-played record as well means no page can rebuild a
       "continue listening" dock or card from a podcast you swiped away. */
    try { jset(LASTKEY, null); } catch (eL) {}
    try { localStorage.removeItem("tsb_last_played"); } catch (eL2) {}
    clearTimeout(sleepTimer); sleepAt = 0; jset(SLEEPKEY, 0);
    try { if (T) T.stop(); } catch (e) {}
    try { if (AU) { AU.pause(); AU.src = ""; } } catch (e) {}
    q = null; curItem = 0;
    /* the narrator progress callback can rewrite the last-played record
       while it stops, so the erase is repeated after the queue is gone */
    try { jset(LASTKEY, null); } catch (eL3) {}
    try { localStorage.removeItem("tsb_last_played"); } catch (eL4) {}
    jset(PLAYKEY, 0);
    liveSet(false);
    dismissMark();
    unmountDock();
  }

  /* ================= painting ================= */

  function paintPlay() {
    mediaState(playing() ? "playing" : (q ? "paused" : "none"));
    if (!dock) return;
    dock.classList.toggle("ap-on", !!playing());
    dock.querySelector(".ap-play").innerHTML = playing() ? IC.pause : IC.play;
    try { if (sheet) { var bp2 = sheet.querySelector("#apBigPlay"); if (bp2) bp2.innerHTML = playing() ? IC.pauseBig : IC.playBig; } } catch (e) {}
  }
  function paintAll() {
    if (!dock || !q) return;
    var it = q.items[curItem] || {};
    /* v317: repaint the art whenever the QUEUE's art changes. The old check
       ("an img already exists") meant switching book → podcast kept the
       book's cover on the dock for the whole podcast. */
    try {
      var art = dock.querySelector(".ap-art");
      var ca = curArt();
      var artKey = ca || "g:" + (q.glyph || "hp");
      if (art && art.getAttribute("data-ak") !== artKey) {
        art.setAttribute("data-ak", artKey);
        if (ca) { art.innerHTML = artImg(ca, HP_SVG); art.style.fontSize = ""; }
        else if (q.glyph) { art.textContent = q.glyph.length > 3 ? q.glyph.slice(0, 3) + "." : q.glyph; art.style.fontSize = "11px"; }
        else { art.innerHTML = HP_SVG; art.style.fontSize = ""; }
        /* the full sheet, if it is open right now, swaps in the same breath */
        try {
          var big = sheet && sheet.querySelector(".ap-art--big");
          if (big) {
            big.removeAttribute("style");
            big.innerHTML = ca ? artImg(ca, HP_SVG) : (q.glyph ? esc(q.glyph) : HP_SVG);
          }
        } catch (e3) {}
      }
    } catch (e) {}
    dock.querySelector(".ap-t").textContent = tidyLabel(it.label) || q.title;
    dock.querySelector(".ap-s").textContent = q.title + " · " + (curItem + 1) + "/" + q.items.length + (q.glyph ? "" : "");
    paintPlay();
    /* lesson highlight on book pages */
    try {
      if (q.type === "book") {
        document.querySelectorAll(".lesson.speaking-now").forEach(function (el) { el.classList.remove("speaking-now"); });
        if (curItem >= 1) {
          var el = document.getElementById("lesson-" + (curItem - 1));
          if (el) { el.classList.add("speaking-now"); if (el.classList.contains("lesson")) el.classList.add("open"); }
        }
      }
    } catch (e) {}
    mediaSession();
  }
  /* v349 · see tts-engine.js: one owner of the lock screen, so pressing pause
     on the lock screen can only ever pause the thing that is playing */
  window.TSB_MEDIA = window.TSB_MEDIA || {
    owner: null,
    claim: function (w) { this.owner = w; },
    release: function (w) { if (this.owner === w) this.owner = null; },
    free: function (w) { return !this.owner || this.owner === w; }
  };
  function mediaFree(w) { try { return window.TSB_MEDIA.free(w); } catch (e) { return true; } }

  function mediaSession() {
    try {
      if (!("mediaSession" in navigator)) return;
      var it = q.items[curItem] || {};
      var md = { title: tidyLabel(it.label) || q.title, artist: q.title, album: "TheSmallBook" };
      var mca = curArt(); if (mca) md.artwork = [{ src: mca, sizes: "512x512", type: "image/jpeg" }];
      navigator.mediaSession.metadata = new MediaMetadata(md);
      navigator.mediaSession.setActionHandler("play", function () { if (mediaFree("player") && !playing()) { toggle(); } });
      navigator.mediaSession.setActionHandler("pause", function () { if (mediaFree("player") && playing()) { toggle(); } });
      navigator.mediaSession.setActionHandler("nexttrack", function () { if (mediaFree("player")) nextItem(); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { if (mediaFree("player")) prevItem(); });
      navigator.mediaSession.setActionHandler("seekbackward", function () { skipSec(-15); });
      navigator.mediaSession.setActionHandler("seekforward", function () { skipSec(30); });
      navigator.mediaSession.setActionHandler("stop", function () { if (mediaFree("player")) stopAll(); });
    } catch (e) {}
  }
  /* ================= v397: PLAYING THROUGH A DARK SCREEN =================
     A silent, looping, near-zero-volume element. Browsers keep a page that
     owns a playing audio element in the foreground, which is what keeps the
     narrated queue and the lock-screen controls alive when the phone is in a
     pocket. It is deliberately inaudible (volume 0.0001) and tiny. */
  var keepAliveEl = null, keepAliveWatch = null;
  var KEEPALIVE_SRC = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=";
  /* v423 · background supervision: some phones pause a silent loop or drop
     the media session when the screen locks. While the reader is listening,
     check every few seconds and quietly restart whatever the system stopped,
     so a narrated book keeps going in a pocket as far as the platform allows. */
  /* v430: while sound is playing, hold a screen WakeLock when the
     platform grants one - a narrated book should not die because the
     screen slept mid-chapter. It is requested only during playback
     (a user gesture started it) and released the moment playback
     stops or the tab hides; the lockscreen audio path (podcasts,
     audiobooks) already survives via MediaSession. */
  var wakeLock = null;
  function wakeLockSync() {
    try {
      if (!("wakeLock" in navigator)) return;
      if (q && playing() && !document.hidden) {
        if (!wakeLock) {
          navigator.wakeLock.request("screen").then(function (wl) {
            wakeLock = wl;
            try { wl.addEventListener("release", function () { wakeLock = null; }); } catch (eR) {}
          }).catch(function () {});
        }
      } else if (wakeLock) {
        var wl2 = wakeLock; wakeLock = null;
        wl2.release().catch(function () {});
      }
    } catch (e) {}
  }
  function keepAliveSupervise() {
    if (keepAliveWatch) return;
    keepAliveWatch = setInterval(function () {
      try {
        wakeLockSync();
        if (!q || !playing()) return;
        if (keepAliveEl && keepAliveEl.paused) { var p = keepAliveEl.play(); if (p && p.catch) p.catch(function () {}); }
        if ("mediaSession" in navigator && navigator.mediaSession.playbackState !== "playing") navigator.mediaSession.playbackState = "playing";
      } catch (e) {}
    }, 4000);
    try { document.addEventListener("visibilitychange", wakeLockSync); } catch (eV) {}
  }
  function keepAliveOn() {
    try {
      keepAliveSupervise();
      if (keepAliveEl) { if (keepAliveEl.paused) { var pr0 = keepAliveEl.play(); if (pr0 && pr0.catch) pr0.catch(function () {}); } return; }
      keepAliveEl = new Audio(KEEPALIVE_SRC);
      keepAliveEl.loop = true;
      keepAliveEl.volume = 0.0001;
      keepAliveEl.setAttribute("aria-hidden", "true");
      keepAliveEl.setAttribute("playsinline", "");
      /* attached, not detached: a media element that is not in the document
         is treated as a detached object and buys nothing */
      keepAliveEl.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
      if (document.body) document.body.appendChild(keepAliveEl);
      var pr = keepAliveEl.play();
      if (pr && pr.catch) pr.catch(function () {});
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
    } catch (e) { keepAliveEl = null; }
  }
  function keepAliveKeepOffSafe() { try { keepAliveOff(); } catch (e) {} mediaState("none"); }
  function keepAliveOff() {
    if (keepAliveWatch) { clearInterval(keepAliveWatch); keepAliveWatch = null; }
    try {
      if (!keepAliveEl) return;
      keepAliveEl.pause();
      if (keepAliveEl.parentNode) keepAliveEl.parentNode.removeChild(keepAliveEl);
      keepAliveEl = null;
    } catch (e) { keepAliveEl = null; }
  }

  /* ================= v397: OFFLINE, FOR REAL =================
     Two different things wear the same word. Real audio (a podcast episode, a
     LibriVox chapter) is a file: save the bytes and it plays in a tunnel. A
     narrated book is text plus a voice: keep the book's own lesson file and
     make sure the on-device voice model is downloaded, and the phone needs no
     signal at all. This keeps whichever one is playing now, and says honestly
     what it kept. */
  function offlineReady(queue) {
    try {
      if (!queue) return false;
      if (queue.type === "audio") {
        var items = (queue.items || []).filter(function (x) { return x.src; });
        if (!items.length) return false;
        var m = savedMap();
        return items.every(function (x) { return !!m[x.src]; });
      }
      if (!queue.bookId || !window.TSB_LESSONS) return false;
      return !!(window.TSB_LESSONS.ready && window.TSB_LESSONS.ready(queue.bookId));
    } catch (e) { return false; }
  }
  function keepOffline(btn) {
    if (!q) return;
    if (btn) { btn.disabled = true; btn.textContent = "KEEPING THIS…"; }
    var done = function (ok, what) {
      if (btn) {
        btn.disabled = false;
        btn.classList.toggle("on", !!ok);
        btn.textContent = ok ? "✓ READY OFFLINE" : "TRY AGAIN";
      }
      toast(ok ? what : "Could not keep it. Check the signal and try again.");
    };
    if (q.type === "audio") {
      /* A whole audiobook can be a hundred megabytes and an hour of download,
         so this keeps what you are about to hear, not the entire library:
         the part playing now plus the next two. Press it again later and it
         reaches further. The button says how many it holds. */
      var all = (q.items || []).filter(function (x) { return x.src; });
      var start = Math.max(0, curItem || 0);
      var want = all.slice(start, start + 3);
      var i = 0, okCount = 0;
      var one = function () {
        if (i < want.length && btn) btn.textContent = "KEEPING " + (i + 1) + " OF " + want.length + "…";
        if (i >= want.length) {
          done(okCount > 0, okCount > 0
            ? "Kept " + okCount + (okCount === 1 ? " part" : " parts") + " on this phone, starting with the one playing. It plays with no signal."
            : "");
          return;
        }
        var it = want[i]; i += 1;
        if (isSaved(it.src)) { okCount += 1; one(); return; }
        saveEpisode(it.src, it.label || q.title, q.title, null, function (ok) {
          if (ok) okCount += 1;
          one();
        });
      };
      one();
      return;
    }
    /* a narrated book */
    var bid = q.bookId;
    if (!bid) { done(false); return; }
    /* the book's own text, and then the voice that reads it. Both must be on
       the phone or "offline" is a promise the app cannot keep. */
    var step2 = function () {
      var finish = function (said) { done(true, said); };
      var vmDone = function (ok) {
        finish(ok ? "Kept this book and its voice on the phone."
                  : "Kept the book. Your phone's own voice will read it offline.");
      };
      import("./tts-piper.mjs?v=438").then(function (m) {
        if (!m || !m.download || !m.status) { vmDone(false); return; }
        m.status().then(function (all) {
          var here = (all || []).filter(function (x) { return x.lang === "en" && x.stored && x.tier === "basic"; })[0];
          if (here) { vmDone(true); return; }
          m.download("basic", "en").then(function () { vmDone(true); }, function () { vmDone(false); });
        }).catch(function () { vmDone(false); });
      }).catch(function () { vmDone(false); });
    };
    if (window.TSB_LESSONS && TSB_LESSONS.ensure) {
      try { TSB_LESSONS.ensure(bid, function () { step2(); }); return; } catch (eL) {}
    }
    step2();
  }

  function toast(msg) {
    /* above the player dock when it is up, above the bar otherwise - never
       floating mid-screen over the content */
    var bottom = 24;
    if (dock) {
      try { bottom = (window.innerHeight - dock.getBoundingClientRect().top + 12) + "px"; } catch (e) {}
    } else if (document.documentElement.classList.contains("tsb-hasbar")) {
      bottom = "calc(var(--bar-total) + 24px)";
    }
    var t = document.createElement("div");
    t.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:" + bottom + ";z-index:280;background:var(--ink);color:var(--paper);border-radius:999px;padding:10px 16px;font:800 12px 'Space Grotesk',sans-serif;max-width:86vw;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }
  /* v439: playback position, last line and listening time live in localStorage,
     but they were never queued to the account. Every few seconds while
     something plays, hand the state to the sync queue so a new device (or a
     cleared browser) finds the exact place and the recorded time. */
  var listenSyncAt = 0;
  function queueListenSync(force) {
    try {
      var A = window.TSB_AUTH;
      if (!A || !A.queueStateSync) return;
      var now = Date.now();
      if (!force && now - listenSyncAt < 4000) return;
      listenSyncAt = now;
      try { if (playing()) { jset(PLAYKEY, 1); liveTouch(); } } catch (eP) {}
      A.queueStateSync();
    } catch (e) {}
  }
  function savePos() {
    if (!q) return;
    jset(LASTKEY, { key: q.key, item: curItem, type: q.type, bookId: q.bookId || null, title: q.title, part: lastPartIdx || 0, at: Date.now() });
    queueListenSync();
    /* v356: what a reader listens to is taste, not just what they tap.
       One signal per book per session, so a long listen does not flood it. */
    if (q.bookId) {
      try {
        var heard = JSON.parse(sessionStorage.getItem("tsb_heard_ids") || "{}");
        if (!heard[q.bookId]) {
          heard[q.bookId] = 1;
          sessionStorage.setItem("tsb_heard_ids", JSON.stringify(heard));
          if (window.TSB_TASTE && TSB_TASTE.note) TSB_TASTE.note(q.bookId, "listen");
        }
      } catch (e) {}
    }
  }

  /* ================= engine A: TTS ================= */

  function startTTS(queue) {
    dismissClear();   /* an explicit new play lifts a swipe dismissal */
    T = window.TSB_TTS || window.TTS_ENGINE;
    try { if (window.TSB_LISTEN_FEED && TSB_LISTEN_FEED.learnPlay) TSB_LISTEN_FEED.learnPlay(queue); } catch (eL) {}
    try { if (window.TSB_TASTE && TSB_TASTE.signal) TSB_TASTE.signal({ bookId: queue && queue.bookId, title: (queue && queue.title) || "", by: (queue && (queue.by || queue.author)) || "", kind: "listen" }); } catch (eT) {}
    var wantOpen = !!(queue && queue.open);
    /* v328: pages without the narrator (Listen, You) fetch it on demand */
    if ((!T || !T.playParts) && !queue._lazy) {
      queue._lazy = 1;
      var sc = document.createElement("script");
      sc.src = rootUrl("js/tts-engine.js") + (SELF_V ? "?v=" + SELF_V : "");
      sc.onload = function () { startTTS(queue); };
      sc.onerror = function () { toast("This browser cannot speak yet."); };
      document.head.appendChild(sc);
      return true;
    }
    if (!T || !T.playParts) { toast("This browser cannot speak yet."); return false; }
    /* v341 · Listen starts on the first tap, every time. The private voice
       model is an upgrade, not a gate: a reader who keeps one hears it, and a
       reader who does not hears the phone's own voice from the same tap while
       the model is offered quietly later, in the player, never as a wall. */
    if (!queue._voiceReady) {
      queue._voiceReady = true;
      try { if (T.hintVoiceModel) T.hintVoiceModel(25000); } catch (eHint) {}
    }
    try { if (AU) { AU.pause(); AU.src = ""; } } catch (e) {}
    q = queue;
    curItem = 0;
    var speed = jget(SPEEDKEY, 1);
    try { T.setSpeed(speed); } catch (e) {}
    /* v321: the chosen boost rides the narrator too */
    try { var b0 = jget(BOOSTKEY, 1); if (b0 !== 1 && T.setBoost) T.setBoost(b0); } catch (eB) {}
    T.onProgress(function (idx, total, playing2) {
      if (!q) return;
      jset(PLAYKEY, playing2 ? 1 : 0);
      /* v426: the engine's terminal (0, 0, false) signal used to reset
         the reader to lesson zero and SAVE it - so any early voice
         failure quietly wiped the place in the book. A stop signal is
         not a position. Real progress also records the exact line. */
      if (total > 0) {
        var item = 0;
        for (var i = 0; i < q.items.length; i++) if (idx >= q.items[i].part) item = i;
        curItem = item;
        if (idx !== lastPartIdx) { lastPartIdx = idx; savePos(); }
      }
      /* v328: tell the player room which line is being spoken */
      try { window.dispatchEvent(new CustomEvent("tsb:ap-line", { detail: { idx: idx, total: total, playing: !!playing2, text: (q.parts && q.parts[idx]) ? q.parts[idx].text : "" } })); } catch (eL) {}
      if (dock) {
        var frac = total ? Math.min(1, (idx + 1) / total) : 0;
        dock.querySelector(".ap-prog i").style.width = Math.round(frac * 100) + "%";
        if (!playing2) paintPlay(); else paintAll();
      }
    });
    mountDock();
    var from = q.from || 0;
    if (from > 0) { curItem = from; }
    var startAt = (from > 0 && q.items && q.items[from]) ? q.items[from].part : 0;
    /* v426: a restore carries the exact line it stopped on, not just the
       lesson - the book picks up mid-thought, where it actually stopped */
    if (typeof queue.startPart === "number" && queue.startPart > startAt && q.parts && queue.startPart < q.parts.length) startAt = queue.startPart;
    /* v406: a restored spoken book mounts the same player, parked at
       the lesson it stopped on, and waits for the tap. It never
       starts shouting just because a page loaded. */
    if (queue.restored) {
      /* v439: keep the parked spot. savePos() writes lastPartIdx, so set it
         first or a reload wipes the saved paragraph/second back to zero. */
      lastPartIdx = startAt;
      for (var ri = 0; ri < q.items.length; ri++) if (startAt >= q.items[ri].part) curItem = ri;
      jset(PLAYKEY, 0); liveSet(false); mediaState("paused"); savePos(); paintAll(); paintPlay(); try { parkNote(); } catch (eP) {}
      /* v425: park the queue INSIDE the engine too. Without this the
         engine held no lines at all, so the dock's play button - the
         one control the reader is told to tap - did nothing, on every
         page, after every pause-and-move. That was the dead player. */
      try { if (T.loadParts) T.loadParts(q.parts, startAt); } catch (eL) {}
      return true;
    }
    claimPlayback();
    try { T.playParts(q.parts, startAt); } catch (e) { return false; }
    jset(PLAYKEY, 1);
    /* v426: this book resumed itself after a page change. If the browser
       keeps it mute until a real tap, the engine parks it - and the first
       tap anywhere that is not a button or a link brings the voice back,
       the way the podcast player already behaves. */
    if (queue.autoResume) armTapResume();
    try { if (window.TSB && TSB.telemetry) TSB.telemetry.log("listen_start", { type: "tts" }); } catch (e) {}
    savePos(); paintAll();
    /* v397: the room opens the same full player; a book being read does not */
    if (wantOpen) setTimeout(function () { if (q === queue) openSheet(); }, 60);
    /* playing is its own feedback, the dock moves */
    return true;
  }

  /* ================= engine B: real audio ================= */

  function newAU() {
    var a = new Audio();
    a.preload = "auto";
    a.addEventListener("play", function () { claimPlayback(); jset(PLAYKEY, 1); liveSet(true); mediaState("playing"); try { if (actx && actx.state === "suspended" && actx.resume) actx.resume(); } catch (e) {} paintPlay(); });
    a.addEventListener("waiting", function () { var pr = dock && dock.querySelector(".ap-prog"); if (pr) pr.classList.add("loading"); });
    a.addEventListener("stalled", function () { var pr = dock && dock.querySelector(".ap-prog"); if (pr) pr.classList.add("loading"); });
    a.addEventListener("canplay", function () { var pr = dock && dock.querySelector(".ap-prog"); if (pr) pr.classList.remove("loading"); });
    a.addEventListener("playing", function () { var pr = dock && dock.querySelector(".ap-prog"); if (pr) pr.classList.remove("loading"); });
    a.addEventListener("pause", function () { jset(PLAYKEY, 0); liveSet(false); mediaState(q ? "paused" : "none"); paintPlay(); });
    a.addEventListener("ended", function () {
      if (q && curItem < q.items.length - 1) { playChapter(curItem + 1, 0); return; }
      /* v323: the loop - a finished show flows into the next one you keep */
      if (q && q.type === "audio" && /^(pod|orig):/.test(q.key) && autoplayOn()) { chainToShow(); return; }
      paintPlay();
    });
    a.addEventListener("timeupdate", function () {
      if (!q || q.type !== "audio" || !AU) return;
      var d = AU.duration || 0;
      if (d > 0) {
        if (dock) {
          dock.querySelector(".ap-prog i").style.width = Math.min(100, (AU.currentTime / d) * 100) + "%";
          /* how much is left: this chapter plus the ones still queued */
          q._durs = q._durs || {};
          q._durs[curItem] = d;
          var left = d - AU.currentTime;
          var tot = 0, known = 0;
          for (var di = 0; di < q.items.length; di++) {
            if (q._durs[di]) { tot += q._durs[di]; known++; }
          }
          if (known) tot += ((tot / known) * (q.items.length - known));
          var avg = known ? tot / q.items.length : d;
          left = (d - AU.currentTime) + avg * (q.items.length - 1 - curItem);
          var min = Math.max(1, Math.round(left / 60));
          var subEl = dock.querySelector(".ap-s");
          if (subEl) subEl.textContent = q.title + " · " + (curItem + 1) + "/" + q.items.length + " · " + min + " min left";
        }
        audioPosSave(q.key, curItem, AU.currentTime);
        try {
          if ("mediaSession" in navigator && navigator.mediaSession.setPositionState)
            navigator.mediaSession.setPositionState({ duration: d, position: Math.min(AU.currentTime, d), playbackRate: AU.playbackRate || 1 });
        } catch (e) {}
      }
    });
    a.addEventListener("loadedmetadata", function () {
      if (q && q.type === "audio" && q.seek && q.seekCh === curItem) { try { AU.currentTime = q.seek; } catch (e) {} q.seek = 0; }
    });
    a.addEventListener("error", function () {
      if (a.hasAttribute && a.hasAttribute("crossorigin")) {
        try {
          a.removeAttribute("crossorigin");
          if (mediaSrc) rebuildAU();
          var safeAu = ensureAU();
          safeAu.src = cleanAudioUrl((q && q.items && q.items[curItem] && q.items[curItem].src) || a.src);
          safeAu.currentTime = a.currentTime || 0;
          safeAu.play().catch(function () {});
        } catch (errRec) {}
        return;
      }
      /* v426: a stream that simply will not load (a dead episode file, a
         moved feed) used to leave the dock spinning forever with a dead
         play button. Say so, keep the place, and move to the next one. */
      try {
        var prE = dock && dock.querySelector(".ap-prog"); if (prE) prE.classList.remove("loading");
        if (!q || q.type !== "audio") return;
        var itE = q.items[curItem] || {};
        if (!itE.src) return;
        if (!itE._retried) {
          itE._retried = 1;
          var auE = ensureAU();
          auE.src = cleanAudioUrl(itE.src);
          auE.playbackRate = jget(SPEEDKEY, 1);
          auE.play().catch(function () {});
          return;
        }
        toast(curItem < q.items.length - 1 ? "That one would not stream, so we moved to the next." : "That one would not stream. Your place is kept.");
        if (curItem < q.items.length - 1) playChapter(curItem + 1, 0);
        else { paintPlay(); parkNote(); }
      } catch (eE) {}
    });
    return a;
  }
  function ensureAU() { if (!AU) AU = newAU(); return AU; }
  function rebuildAU() {
    try { if (AU) { AU.pause(); AU.src = ""; } } catch (e) {}
    dropGraph();
    AU = newAU();
  }
  function playChapter(i, seekT) {
    if (!q || q.type !== "audio") return;
    curItem = Math.max(0, Math.min(i, q.items.length - 1));
    var it = q.items[curItem];
    it.src = cleanAudioUrl(it.src);
    var isAB = /archive\.org/.test(it.src || "");
    /* the boost graph is permanent per element and needs CORS-clean media,
       so podcasts always get a pristine element */
    if (!isAB && mediaSrc) rebuildAU();
    var au = ensureAU();
    q.seek = seekT || 0; q.seekCh = curItem;
    if (isAB) {
      try { au.crossOrigin = "anonymous"; } catch (e) {}
      if (boostPref() > 1) { if (ensureGraph(au)) gainNode.gain.value = boostPref(); }
      else if (gainNode) gainNode.gain.value = 1;
      /* v322: a podcast stream must never meet the graph at all */
      if (q && !/^ab:/.test(q.key) && gainNode) { try { au.crossOrigin = null; } catch (eX) {} }
    } else {
      var isCorsPodcast = /archive\.org|^blob:|^data:|\/\/localhost|\/\/127\.0\.0\.1/.test(it.src || "");
      if (podcastBoostOn() && isCorsPodcast) {
        try { au.crossOrigin = "anonymous"; } catch (e) {}
        if (ensureGraph(au)) gainNode.gain.value = 3.0;
      } else {
        try { au.removeAttribute && au.removeAttribute("crossorigin"); } catch (e) {}
        if (mediaSrc) rebuildAU();
        au = ensureAU();
        au.volume = 1.0;
        if (gainNode) gainNode.gain.value = 1;
      }
    }
    au.src = it.src;
    au.playbackRate = jget(SPEEDKEY, 1);
    { var pr0 = dock && dock.querySelector(".ap-prog"); if (pr0) pr0.classList.add("loading"); }
    if (q.autoplay === false) {
      /* restored session: load, park at the saved second, stay quiet */
      paintAll(); paintPlay(); savePos();
      parkNote();
      return;
    }
    au.play().then(function () {
      try { window.TSB_MEDIA.claim("player"); } catch (e) {}
      paintAll(); savePos();
    }).catch(function (err) {
      var name = err && err.name ? err.name : "";
      if (name === "NotAllowedError" || name === "AbortError") {
        paintAll(); paintPlay(); parkNote();
        /* paused is its own feedback */
        /* the first tap anywhere brings the sound back: switching pages
           should feel like the audio never stopped */
        var resume = function () {
          document.removeEventListener("pointerdown", resume);
          try { if (q && q.type === "audio" && AU && AU.paused) AU.play().catch(function () {}); } catch (eR) {}
        };
        document.addEventListener("pointerdown", resume);
      } else if (name === "" || /notsupported|media/i.test(name)) {
        toast("Could not stream this one. Check the connection.");
      } else {
        /* paused is its own feedback */
      }
    });
    if (!seekT) { audioPosSave(q.key, curItem, 0); paintAll(); savePos(); }
  }
  function parkNote() {
    try {
      if (!dock || !q) return;
      var t = q.seek || (audioPos(q.key) || {}).t || 0;
      if (t > 0) dock.querySelector(".ap-s").textContent += " · ⏸ " + fmtTime(t);
      else dock.querySelector(".ap-s").textContent += " · ⏸ tap play";
    } catch (e) {}
  }
  function audioPos(key) { return jget("tsb_audio_pos_" + key, null); }
  function audioPosSave(key, ch, t) { jset("tsb_audio_pos_" + key, { ch: ch, t: Math.floor(t || 0), at: Date.now() }); queueListenSync(); }

  function startAudio(queue) {
    try { if (T && T.stop) T.stop(); } catch (e) {}
    /* v409: every play teaches the Listen room, so tomorrow's shelf
       leans toward what you actually listened to today */
    try { if (window.TSB_LISTEN_FEED && TSB_LISTEN_FEED.learnPlay) TSB_LISTEN_FEED.learnPlay(queue); } catch (eL) {}
    try { if (window.TSB_TASTE && TSB_TASTE.signal) TSB_TASTE.signal({ bookId: queue && queue.bookId, title: (queue && queue.title) || "", by: (queue && (queue.by || queue.author)) || "", kind: "listen" }); } catch (eT) {}
    dismissClear();   /* starting anything new lifts an old cancel; PLAYKEY follows the element's own play/pause events */
    q = queue; curItem = queue.ch || 0;
    mountDock();
    playChapter(curItem, queue.seek || 0);
    /* v397: one player, wherever you pressed play. A queue started from the
       Listen room opens the full player over it, because that is where the
       reader pressed play and nothing is being read underneath. A queue
       started from inside a book does not, because covering the page you are
       reading would interrupt the reading. */
    if (queue.open) setTimeout(function () { if (q === queue) openSheet(); }, 60);
    if (queue.autoplay !== false) { /* playing needs no announcement */ }
  }

  /* ================= feeds (podcast RSS) ================= */

  /* feeds are the one thing we do not host, so fetching must survive a
     flaky network: direct fetch, then the rss2json mirror, then the last
     good copy we ever fetched. Only when all three fail does the reader
     see an error. */
  /* v333 ARTWORK FOR EVERY SHOW: built-in art first, then the art we already
     found, then the show's own feed or Apple Podcasts. Found art is kept on the
     phone so it shows instantly next time. */
  var HP_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/></svg>', MIC_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var PODART = "tsb_podart";
  function artKeyOf(show) { return String((show && (show.id || show.name)) || "").toLowerCase().slice(0, 80); }
  function rememberArt(show, u) {
    if (!show || !u || !/^https:\/\//.test(u)) return;
    var c = jget(PODART, {}) || {}, k = artKeyOf(show);
    if (c[k] === u) return;
    c[k] = u; var ks = Object.keys(c); if (ks.length > 300) delete c[ks[0]];
    jset(PODART, c);
  }
  function artFor(show, cb) {
    cb = cb || function () {};
    if (!show) { cb(""); return; }
    if (show.art) { cb(show.art); return; }
    var k = artKeyOf(show), c = jget(PODART, {}) || {};
    if (c[k]) { show.art = c[k]; cb(c[k]); return; }
    var done = function (u) { u = String(u || "").replace(/^http:\/\//, "https://"); if (u) { rememberArt(show, u); show.art = u; } cb(u); };
    var viaApple = function () {
      fetchWithDeadline("https://itunes.apple.com/search?media=podcast&entity=podcast&limit=5&term=" + encodeURIComponent(show.name || ""), 8000)
        .then(function (r) { return r.json(); }).then(function (d) {
          var nm = String(show.name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          var hit = (d.results || []).filter(function (r) { var cn = String(r.collectionName || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); return cn && (cn.indexOf(nm) >= 0 || nm.indexOf(cn) >= 0); })[0];
          done(hit ? (hit.artworkUrl600 || hit.artworkUrl100) : "");
        }).catch(function () { done(""); });
    };
    if (show.rss) fetchFeed(show.rss, function (items, t, st, art) { if (art) done(art); else viaApple(); });
    else viaApple();
  }
  function artImg(u, fallback) { return '<img src="' + esc(u) + '" alt="" onerror="this.parentNode.innerHTML=\'' + fallback.replace(/"/g, "&quot;") + '\'">'; }
  function curArt() { var it = q && q.items ? q.items[curItem] : null; return (it && it.art) || (q && q.art) || ""; }
  function feedKey(url) { return url.split("").reduce(function (a, c) { return ((a << 5) - a + c.charCodeAt(0)) | 0; }, 0); }
  function cleanAudioUrl(value) {
    return String(value || "").replace(/&amp;/gi, "&").replace(/&#0*38;/gi, "&").replace(/&#x0*26;/gi, "&");
  }
  function rememberShow(show) {
    if (!show || !show.id || !show.rss) return;
    var got = jget("tsb_show_got", {}) || {};
    if (typeof got !== "object" || Array.isArray(got)) got = {};
    got[show.id] = { id: show.id, name: show.name || "Podcast", host: show.host || "",
      art: show.art || "", home: show.home || "", rss: show.rss };
    var keys = Object.keys(got);
    while (keys.length > 100) delete got[keys.shift()];
    jset("tsb_show_got", got);
  }
  function cacheFeedList(show, items, feedTitle, art) {
    if (!show || !show.rss || !items || !items.length) return;
    var url = cleanAudioUrl(show.rss);
    if (!/^https?:\/\//.test(url)) return;
    var box = { at: Date.now(), items: items.map(function (e) {
      return { label: e.label || e.title || "Episode", sub: e.sub || e.date || "episode",
        src: cleanAudioUrl(e.src || e.url), art: e.art || show.art || "" };
    }).filter(function (e) { return /^https?:\/\//.test(e.src); }), showTitle: feedTitle || show.name || "", art: art || show.art || "" };
    if (!box.items.length) return;
    jset(FEEDCACHE + feedKey(url), box);
    jset("tsb_feed_good_" + feedKey(url), box);
  }
  /* v322: a stalled connection used to hang the whole chain - now every
     leg gets its own deadline, so fallback and the retry button actually
     arrive while the reader is still looking. */
  function fetchWithDeadline(url, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error("timeout")); } }, ms || 9000);
      fetch(url).then(function (r) {
        if (done) return;
        done = true; clearTimeout(t); resolve(r);
      }, function (e) {
        if (done) return;
        done = true; clearTimeout(t); reject(e);
      });
    });
  }
  /* v385 · the bundles load when they are needed, not on every page.
     435 KB of episode and chapter data used to be parsed on 25 pages before
     the reader had scrolled once. They arrive the first time a show or an
     audiobook is opened, and then never again. */
  var BUNDLE_BUSY = false, BUNDLE_WAIT = [];
  function withBundles(cb) {
    if (window.TSB_EPISODES && window.TSB_AUDIOBOOK_FILES) { cb(); return; }
    BUNDLE_WAIT.push(cb);
    if (BUNDLE_BUSY) return;
    BUNDLE_BUSY = true;
    var left = 2;
    function done() { if (--left > 0) return; var w = BUNDLE_WAIT; BUNDLE_WAIT = []; w.forEach(function (f) { try { f(); } catch (e) {} }); }
    var v = window.TSB_BUILD || "";
    [rootUrl("data/podcast-episodes.js"), rootUrl("data/audiobook-files.js")].forEach(function (src) {
      var el = document.createElement("script");
      el.src = src + (v ? "?v=" + v : "");
      el.onload = done; el.onerror = done;
      (document.head || document.documentElement).appendChild(el);
    });
  }

  /* v383 · THE SHOW OPENS FROM THE APP, NOT FROM A CROSS ORIGIN FETCH.
     A feed that refuses a browser fetch used to be the end of the road, which
     is where "could not fetch" came from. Every curated show ships with its
     latest episodes in data/podcast-episodes.js, so the list is already here
     when the tap arrives. The live feed is only consulted for a show we have
     never heard of, and a failed fetch there is silent, not a dead end. */
  function bundledEpisodes(url) {
    var all = window.TSB_EPISODES || {};
    for (var id in all) {
      if (!Object.prototype.hasOwnProperty.call(all, id)) continue;
      var rec = all[id];
      if (!rec || rec.rss !== url || !rec.episodes || !rec.episodes.length) continue;
      return {
        name: rec.name || "",
        items: rec.episodes.map(function (e) {
          return { label: e.label || "Episode", sub: e.sub || (e.dur ? e.dur : "episode"), src: cleanAudioUrl(e.src), art: e.art || "" };
        }).filter(function (x) { return /^https:/.test(x.src); })
      };
    }
    return null;
  }

  function fetchFeed(url, cb) {
    withBundles(function () { fetchFeedReady(url, cb); });
  }
  function listFeed(urlOrShow, cb) {
    cb = typeof cb === "function" ? cb : function () {};
    var url = typeof urlOrShow === "string" ? urlOrShow : (urlOrShow && urlOrShow.rss) || "";
    url = cleanAudioUrl(url);
    if (!/^https?:\/\//.test(url)) { cb([], "", false, ""); return; }
    fetchFeed(url, function (items, title, stale, art) {
      var out = (items || []).map(function (e) {
        return { title: e.label || e.title || "Episode", url: cleanAudioUrl(e.src || e.url),
          seconds: Number(e.seconds) || 0, date: e.date || e.sub || "" };
      }).filter(function (e) { return /^https?:\/\//.test(e.url); });
      cb(out, title || "", !!stale, art || "");
    });
  }
  /* v430 · ONE READER, FOUR DOORS.
     A podcast feed used to have two ways in (the host itself, then one
     JSON mirror, then one raw mirror), and every show paid the full
     price of the doors that never work for it: Spreaker always failed
     direct, slow hosts always burned nine seconds per door. Now:
       door 0  the feed itself (hosts that allow browsers)
       door 1  the rss2json mirror (answers in JSON)
       door 2  the allorigins raw mirror (answers in XML)
       door 3  the Wayback Machine's latest snapshot of the feed -
               an independent archive, so even a dead host or a dead
               mirror still leaves last week's episodes playable
     Whichever door answered is remembered for that feed and tried
     first next time; the bundled episodes and the 6-hour cache still
     beat every door, and the last good fetch still rescues a total
     outage. One parser reads whatever XML arrives, one normaliser
     dedupes by audio address and by title, and episode durations
     ride along into the row label. */
  function epWhen(dstr, dur) {
    var dd = "";
    try { var d = new Date(dstr); if (!isNaN(d)) dd = d.toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (e) {}
    var du = "";
    if (dur) {
      var secs = 0;
      if (/^\d+$/.test(String(dur).trim())) secs = +dur;
      else { var pp = String(dur).split(":").map(Number); if (pp.length && pp.every(function (x) { return !isNaN(x); })) secs = pp.reduce(function (a, b) { return a * 60 + b; }, 0); }
      if (secs > 0) du = secs >= 3600 ? Math.floor(secs / 3600) + "h " + Math.round((secs % 3600) / 60) + "m" : Math.max(1, Math.round(secs / 60)) + " min";
    }
    return [dd, du].filter(Boolean).join(" · ") || "episode";
  }
  function cleanItems(out) {
    var seenSrc = {}, seenT = {}, clean = [];
    (out || []).forEach(function (e2) {
      if (!e2 || !/^https:/.test(e2.src || "")) return;
      if (seenSrc[e2.src]) return;
      var k = String(e2.label || "").toLowerCase().replace(/\s+/g, " ").trim();
      if (k && seenT[k]) return;
      seenSrc[e2.src] = true; if (k) seenT[k] = true;
      clean.push(e2);
    });
    return clean.slice(0, 40);
  }
  function parseFeedXml(xml) {
    var empty = { items: [], showTitle: "", art: "" };
    if (!xml || typeof xml !== "string") return empty;
    var doc = null;
    try { doc = new DOMParser().parseFromString(xml, "text/xml"); } catch (eP) {}
    var out = [], showTitle = "", artEl = "";
    if (doc && doc.querySelector("channel, feed")) {
      var ch = doc.querySelector("channel") || doc.documentElement;
      try { var t0 = ch.querySelector(":scope > title"); if (t0) showTitle = String(t0.textContent || "").replace(/\s+/g, " ").trim(); } catch (eT) {}
      try {
        var imgs = doc.getElementsByTagName("itunes:image");
        if (imgs && imgs.length) artEl = imgs[0].getAttribute("href") || "";
        if (!artEl) { var im = ch.querySelector("image > url"); if (im) artEl = String(im.textContent || "").trim(); }
      } catch (eArt) {}
      doc.querySelectorAll("item, entry").forEach(function (it) {
        if (out.length >= 60) return;
        var src = "";
        var en = it.querySelector("enclosure");
        if (en) src = en.getAttribute("url") || "";
        if (!/^https:/.test(src)) {
          var lk = it.querySelector('link[rel="enclosure"], link[type^="audio"]');
          if (lk) src = lk.getAttribute("href") || "";
        }
        if (!/^https:/.test(src)) return;
        var t = it.querySelector("title") ? String(it.querySelector("title").textContent || "").replace(/\s+/g, " ").trim() : "Episode";
        var d = "";
        var pd = it.querySelector("pubDate, published, updated");
        if (pd) d = pd.textContent || "";
        var dur = "";
        try { var du = it.getElementsByTagName("itunes:duration")[0]; if (du) dur = du.textContent || ""; } catch (eD) {}
        var ea = ""; try { var eim = it.getElementsByTagName("itunes:image")[0]; ea = eim ? (eim.getAttribute("href") || "") : ""; } catch (eA) {}
        out.push({ label: t || "Episode", sub: epWhen(d, dur), src: src, art: /^https:/.test(ea) ? ea : "" });
      });
    }
    /* some browsers refuse a feed's XML outright (undeclared namespace
       prefixes that Chrome shrugs at). If the polite parse found
       nothing, scan the raw text the same way every reader does -
       the episodes are in there, whatever the mime says. */
    if (!out.length) {
      var re = /<item[\s\S]*?<\/item>/gi, m2;
      while ((m2 = re.exec(xml)) && out.length < 60) {
        var block = m2[0];
        var s2 = (block.match(/<enclosure[^>]*url=["']([^"']+)["']/i) || [])[1] || "";
        if (!/^https:/.test(s2)) s2 = (block.match(/<link[^>]*href=["']([^"']+\.mp3[^"']*)["']/i) || [])[1] || "";
        if (!/^https:/.test(s2)) continue;
        var t2 = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "Episode";
        var d3 = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || "";
        var dur2 = (block.match(/<itunes:duration>([\s\S]*?)<\/itunes:duration>/i) || [])[1] || "";
        var el2 = document.createElement("textarea"); el2.innerHTML = t2;
        var ea2 = (block.match(/<itunes:image[^>]*href=["']([^"']+)["']/i) || [])[1] || "";
        out.push({ label: el2.value.replace(/\s+/g, " ").trim() || "Episode", sub: epWhen(d3, dur2), src: s2, art: /^https:/.test(ea2) ? ea2 : "" });
      }
    }
    return { items: cleanItems(out), showTitle: showTitle, art: /^https:/.test(artEl) ? artEl : "" };
  }
  function fetchFeedReady(url, cb) {
    var bundle = bundledEpisodes(url);
    if (bundle && bundle.items.length) { cb(bundle.items, bundle.name, false, ""); return; }
    var ck = FEEDCACHE + feedKey(url);
    var goodKey = "tsb_feed_good_" + feedKey(url);
    var routeKey = "tsb_feed_route_" + feedKey(url);
    var cached = jget(ck, null);
    var lastGood = jget(goodKey, null);
    if (cached && Date.now() - cached.at < 6 * 36e5 && cached.items.length) { cb(cached.items, cached.showTitle, false, cached.art); return; }
    var noDirect = /(?:spreaker|substack)\.com/i.test(url);   /* v422: hosts that refuse browser CORS skip door 0 */
    function doorDirect(done) {
      fetchWithDeadline(url, 9000).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); })
        .then(function (xml) { var p = parseFeedXml(xml); if (p.items.length) done(p); else done(null); })
        .catch(function () { done(null); });
    }
    function doorRss2json(done) {
      fetchWithDeadline("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(url), 9000)
        .then(function (r) { return r.json(); }).then(function (d) {
          if (!d || d.status !== "ok" || !d.items || !d.items.length) { done(null); return; }
          var out = [];
          d.items.forEach(function (it) {
            var src = (it.enclosure && it.enclosure.link) || "";
            if (!/^https:/.test(src)) return;
            out.push({ label: it.title || "Episode", sub: epWhen(it.pubDate, it.enclosure && it.enclosure.duration), src: src, art: /^https:/.test(it.thumbnail || "") ? it.thumbnail : "" });
          });
          out = cleanItems(out);
          if (!out.length) { done(null); return; }
          done({ items: out, showTitle: (d.feed && d.feed.title) || "", art: (d.feed && d.feed.image) || "" });
        }).catch(function () { done(null); });
    }
    function doorAllorigins(done) {
      fetchWithDeadline("https://api.allorigins.win/raw?url=" + encodeURIComponent(url), 9000)
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); })
        .then(function (xml) { var p = parseFeedXml(xml); done(p.items.length ? p : null); })
        .catch(function () { done(null); });
    }
    function doorWayback(done) {
      fetchWithDeadline("https://web.archive.org/web/2id_/" + url, 12000)
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); })
        .then(function (xml) { var p = parseFeedXml(xml); done(p.items.length ? p : null); })
        .catch(function () { done(null); });
    }
    var DOORS = [doorDirect, doorRss2json, doorAllorigins, doorWayback];
    var remembered = jget(routeKey, -1);
    var order = [];
    if (remembered >= 0 && remembered < DOORS.length && !(remembered === 0 && noDirect)) order.push(remembered);
    for (var di = 0; di < DOORS.length; di++) { if (order.indexOf(di) < 0 && !(di === 0 && noDirect)) order.push(di); }
    (function tryDoor(i) {
      if (i >= order.length) {
        if (lastGood && lastGood.items && lastGood.items.length) { cb(lastGood.items, lastGood.showTitle, true, lastGood.art); return; }
        cb([], "", false, "");
        return;
      }
      DOORS[order[i]](function (p) {
        if (p && p.items.length) {
          var res = { at: Date.now(), items: p.items, showTitle: p.showTitle || "", art: p.art || "" };
          jset(ck, res); jset(goodKey, res); jset(routeKey, order[i]);
          cb(p.items, res.showTitle, false, res.art);
          return;
        }
        tryDoor(i + 1);
      });
    })(0);
  }

  /* ── the show browser: one show, its episodes, play any of them here ── */
  var showSheet = null;
  function showBrowser(show, startAt) {
    closeShowSheet();
    showSheet = document.createElement("div");
    showSheet.id = "tsbShowSheet";
    showSheet.innerHTML =
      '<div class="tsb-showcard">' +
        '<button class="ap-x" aria-label="Close">✕</button>' +
        '<div class="tss-hero"><span class="tss-art">' + (show.art ? artImg(show.art, MIC_SVG) : MIC_SVG) + '</span>' +
          '<span class="tss-mid"><b>' + esc(show.name) + '</b><i>with ' + esc(show.host) + '</i>' +
          '<p>' + esc(show.why) + '</p></span></div>' +
        '<div class="tss-acts"><button class="tss-playlatest" id="tssLatest">▶ PLAY THE LATEST</button>' +
          '</div>' +
        '<div class="ap-lab">EPISODES</div>' +
        '<div class="tss-list" id="tssList"><p class="tss-note tss-note--load"><span class="tss-dot"></span><span class="tss-dot"></span><span class="tss-dot"></span> Fetching the episodes…</p></div>' +
      '</div>';
    document.body.appendChild(showSheet);
    showSheet.querySelector(".ap-x").addEventListener("click", closeShowSheet);
    showSheet.addEventListener("click", function (e) { if (e.target === showSheet) closeShowSheet(); });
    var latestBtn = showSheet.querySelector("#tssLatest");
    if (latestBtn) {
      latestBtn.addEventListener("click", function () {
        closeShowSheet();
        playFeed(show, 0, null, { open: true });
      });
    }
    var st = { all: [], shown: 0, art: "" };
    var STEP = 3;
    function paintList(stale) {
      var list = showSheet.querySelector("#tssList");
      if (!list) return;
      var html = stale ? '<p class="tss-note">Offline, showing the episodes saved from last time.</p>' : "";
      var i0 = 0;
      html += st.all.slice(0, st.shown).map(function (ep, i) {
        return '<button class="tss-ep" data-i="' + i + '"><span class="tss-ept">' + esc(ep.label) + '</span><i>' + esc(ep.sub || "") + '</i><em>▶ PLAY</em></button>';
      }).join("");
      if (st.shown < st.all.length) html += '<button class="tss-more" id="tssMore">+' + Math.min(STEP, st.all.length - st.shown) + ' MORE EPISODES</button>';
      list.innerHTML = html;
      var more = list.querySelector("#tssMore");
      if (more) more.addEventListener("click", function () { st.shown += STEP; paintList(false); });
      list.querySelectorAll(".tss-ep").forEach(function (b) {
        b.addEventListener("click", function () {
          var i = Number(b.getAttribute("data-i"));
          closeShowSheet();
          playFeed(show, i, null, { open: true });
        });
      });
    }
    if (startAt !== undefined) {
      /* opened to play a specific episode */
    }
    var paint2 = function (items, feedTitle, stale, art) {
      if (!showSheet) return;
      if (!items.length) {
        var lst = showSheet.querySelector("#tssList");
        if (!lst) return;
        lst.innerHTML = '<p class="tss-note">Could not reach the feed just now.</p>' +
          '<button class="tss-playlatest" id="tssRetry">↻ TRY AGAIN</button>';
        var rb = lst.querySelector("#tssRetry");
        if (rb) rb.addEventListener("click", function () {
          rb.disabled = true; rb.textContent = "FETCHING…";
          fetchFeed(show.rss || show.url || show.feed || "", paint2);
        });
        return;
      }
      st.all = items; st.art = art || "";
      st.shown = Math.max(6, startAt !== undefined ? startAt + 3 : 6);
      var heroArt = showSheet.querySelector(".tss-art");
      if (st.art) rememberArt(show, st.art);
      if (heroArt && (show.art || st.art)) heroArt.innerHTML = artImg(show.art || st.art, MIC_SVG);
      paintList(stale);
    };
    fetchFeed(show.rss, paint2);
  }
  function closeShowSheet() {
    if (showSheet) { showSheet.remove(); showSheet = null; }
  }

  function playFeed(show, startAt, listOverride, opt) {
    try { if (window.TSB && TSB.telemetry) TSB.telemetry.log("listen_start", { type: "podcast" }); } catch (e) {}
    try { if (window.TSB_SHOWMORE && window.TSB_SHOWS_EXTRA) TSB_SHOWMORE.learn(show, 2); } catch (eL) {}   /* v322: every play teaches the shelf */
    if (show) { show.rss = cleanAudioUrl(show.rss || ""); rememberShow(show); }
    /* v383: a caller that already holds the episode list hands it straight in,
       so playing a podcast does not depend on any request succeeding */
    if (listOverride && listOverride.length) {
      var ov = listOverride.map(function (e, i) {
        return { label: e.label || e.title || ("Episode " + (i + 1)), sub: e.sub || (e.seconds ? fmtTime(e.seconds) : (e.date || "episode")), src: cleanAudioUrl(e.src || e.url), art: e.art || show.art || "" };
      }).filter(function (x) { return /^https?:/.test(x.src || ""); });
      if (ov.length) { onFeedItems(show, ov, show.name, false, "", startAt, opt); return; }
    }
    /* v388 · if the episode list ships with the app, use it. No feed request, no CORS,
       no "updating its shelf" when the reader's signal dips. */
    var shipped = (window.TSB_PODCAST_EPS || {})[show.id];
    if (shipped && shipped.length) {
      var sh = shipped.map(function (e, i) {
        return { label: e.title || ("Episode " + (i + 1)), sub: (e.date ? e.date + " · " : "") + (e.seconds ? fmtTime(e.seconds) : "episode"), src: cleanAudioUrl(e.url) };
      }).filter(function (x) { return /^https?:/.test(x.src); });
      if (sh.length) { onFeedItems(show, sh, show.name, false, "", startAt, opt); return; }
    }
    fetchFeed(show.rss, function (items, feedTitle, stale, art) {
      onFeedItems(show, items, feedTitle, stale, art, startAt, opt);
    });
  }

  function onFeedItems(show, items, feedTitle, stale, art, startAt, opt) {
      if (!items || !items.length) { toast("This show's episodes could not be read on this connection. Try again in a moment."); return; }
      rememberShow(show);
      cacheFeedList(show, items, feedTitle, art);
      if (art) rememberArt(show, art);
      if (!show.art) { var ka = (jget(PODART, {}) || {})[artKeyOf(show)]; if (ka) show.art = ka; }
      var idx = Math.min(startAt !== undefined ? startAt : 0, items.length - 1);
      var pos = audioPos("pod:" + show.id);
      /* a manual episode choice always wins over a remembered position,
         unless the choice IS the same episode */
      var seek = 0, ch = idx;
      if (pos && idx === 0 && pos.t) { ch = pos.ch; seek = pos.t; }
      if (startAt !== undefined) { ch = idx; seek = 0; }
      startAudio(audioQueue({
        open: !!(opt && opt.open),
        key: "pod:" + show.id,
        title: show.name,
        sub: stale ? "Saved episodes from last visit" : "Episodes on your phone, ready to play",
        items: items,
        rss: show.rss || "",
        ch: ch,
        seek: seek,
        credit: "Episodes stream from " + (feedTitle || show.name) + "'s official public feed. All rights with " + (show.host || "the show") + " and their publisher. Show home: " + (show.home || "") +
          " · TheSmallBook does not host or alter this audio.",
        art: show.art || art || ""
      }));
  }

  /* ================= fetched shows follow you like the rest =================
     v318: FIND 3 MORE SHOWS pulls shows that live only on the device, so a
     plain lookup in the curated list misses them - the player would drop a
     fetched show on the next page or reload. One lookup, three shelves:
     the curated list, the discovery module's live set, and tsb_show_got
     (the device store, readable without any module). */
  function findShowAnywhere(id) {
    var all = (window.TSB_PODCASTS && TSB_PODCASTS.shows) || [];
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) return all[i]; }
    var extra = window.TSB_SHOWS_EXTRA || [];
    for (var j = 0; j < extra.length; j++) { if (extra[j].id === id) return extra[j]; }
    try {
      var got = JSON.parse(localStorage.getItem("tsb_show_got") || "{}");
      if (got[id] && got[id].rss) return got[id];
    } catch (e) {}
    /* v323: our own show chains too - it has no feed, it plays from the shelf */
    var O = originals();
    if (O && O.id === id) return { id: O.id, name: O.name, host: O.host, art: O.art, orig: true };
    return null;
  }

  /* ================= TSB ORIGINALS: our own show, real audio =================
     Five recorded episodes, two hosts, local files - no feed, no TTS, no
     network dependency. Plays like everything else: one dock, one sheet,
     resume where you left. */
  function originals() { return (window.TSB_PODCASTS && TSB_PODCASTS.originals) || null; }
  function playOriginal(epIdx, startPart, autoplay, opt) {
    var O = originals();
    if (!O || !O.episodes || !O.episodes.length) { toast("The show is still warming up - try again in a bit."); return; }
    var ep = O.episodes[Math.max(0, Math.min(epIdx || 0, O.episodes.length - 1))];
    var items = ep.parts.map(function (p, i) { return { label: p.label, src: p.url, part: i }; });   /* v320: src, not url - the audio engine reads it.src; the old mapping fed every original episode a 404 */
    var pos = startPart !== undefined ? {} : (audioPos("orig:" + ep.id) || {});
    startAudio(audioQueue({
        open: !!(opt && opt.open),
      key: "orig:" + ep.id,
      title: O.name,
      sub: ep.title,
      items: items,
      ch: startPart !== undefined ? startPart : (pos.ch || 0),
      seek: startPart !== undefined ? 0 : (pos.t || 0),
      autoplay: autoplay !== false,
      credit: "Recorded in-studio for TheSmallBook by " + (O.host || "the library") + ". Original audio, open to all.",
      art: O.art || "",
      glyph: ""
    }));
  }
  function originalBrowser() {
    var O = originals();
    if (!O) { toast("The show is still warming up - try again in a bit."); return; }
    var old = document.getElementById("tsbOrigSheet");
    if (old) old.remove();
    var sh = document.createElement("div");
    sh.id = "tsbOrigSheet";
    sh.className = "ap-backdrop";
    var eps = O.episodes.map(function (ep, i) {
      return '<button class="tss-ep" data-oep="' + i + '"><span class="tss-ep__n">E' + (i + 1) + '</span><span><b>' + esc(ep.title) + "</b><i>" + esc(ep.desc) + '</i><em>' + ep.parts.length + ' parts · ' + (O.host || "the library") + '</em></span><span class="tss-ep__go">▶</span></button>';
    }).join("");
    sh.innerHTML = '<div class="tss-card">' +
        '<button class="ap-x" aria-label="Close">✕</button>' +
        '<div class="tss-hero">' +
          (O.art ? '<span class="tss-art"><img src="' + esc(O.art) + '" alt="" onerror="this.parentNode.innerHTML=\'\'"></span>' : '<span class="tss-art">' + MIC_SVG + '</span>') +
          '<div class="tss-mid"><b>' + esc(O.name) + '</b><i>' + esc(O.host || "") + ' · a TSB ORIGINAL</i></div>' +
        "</div>" +
        '<p class="tss-why">' + esc(O.why || "") + "</p>" +
        '<div class="tss-list" id="tssOrigList">' + eps + "</div>" +
      "</div>";
    document.body.appendChild(sh);
    sh.querySelector(".ap-x").addEventListener("click", function () { sh.remove(); });
    sh.addEventListener("click", function (e) { if (e.target === sh) sh.remove(); });
    sh.querySelectorAll("[data-oep]").forEach(function (b) {
      b.addEventListener("click", function () {
        sh.remove();
        playOriginal(Number(b.getAttribute("data-oep")), undefined, undefined, { open: true });
      });
    });
  }

  /* ================= audiobooks (LibriVox via Archive.org) ================= */

  /* v383 · the chapter list ships with the app for every audiobook on the
     first shelves, so a tap opens the book instead of waiting on a metadata
     request that a weak connection can drop. The network is still used for a
     book we have never seen, and still parsed by the same rules. */
  function parseAudiobookFiles(d, rec) {
    var mp3s = (d.files || []).filter(function (f) { return (f.name || "").toLowerCase().endsWith(".mp3"); });
    /* LibriVox ships every section in up to three bitrates (plain, 128kb,
       64kb). The queue carries ONE chapter per section: group by the file
       name without its bitrate suffix, prefer the light 64kb for streaming,
       then order by the section number. */
    var byIdx = {};
    mp3s.forEach(function (f) {
      var low = (f.name || "").toLowerCase();
      var base = low.replace(/[_-]?(128kb|64kb|96kb|32kb)?\.mp3$/, "");
      var is64 = /_64kb\.mp3$/.test(low);
      if (!byIdx[base] || (is64 && !byIdx[base].is64)) byIdx[base] = { f: f, is64: is64 };
    });
    mp3s = Object.keys(byIdx).map(function (k) { return byIdx[k].f; });
    mp3s.sort(function (a, b) {
      var la = (a.name || "").toLowerCase(), lb = (b.name || "").toLowerCase();
      var ma = la.match(/(\d+)/), mb = lb.match(/(\d+)/);
      return (ma ? parseInt(ma[1], 10) : 999) - (mb ? parseInt(mb[1], 10) : 999);
    });
    return mp3s.map(function (f, i) {
      var label;
      if (f.title) {
        label = String(f.title).replace(/\.mp3$/i, "");
        /* a slug-shaped title like "Premchand-Andher" is still a filename;
           real chapter titles ("Ch 1-2") have spaces and stay untouched */
        if (!/\s/.test(label) && label.indexOf("-") >= 0) label = label.split("-").pop();
      }
      if (!label) label = "Chapter " + (i + 1);
      label = label.charAt(0).toUpperCase() + label.slice(1);
      return { label: (i + 1) + ". " + label, sub: rec.lang === "hi" ? "kahani" : "chapter", src: "https://archive.org/download/" + rec.id + "/" + encodeURIComponent(f.name) };
    });
  }

  function fetchAudiobook(rec, cb) {
    withBundles(function () { fetchAudiobookReady(rec, cb); });
  }
  function fetchAudiobookReady(rec, cb) {
    var ck = FEEDCACHE + "ab3_" + rec.id;   /* ab3: base-name dedupe, every older doubled cache is ignored */
    var cached = jget(ck, null);
    if (cached && Date.now() - cached.at < 30 * 864e5 && cached.items.length) { cb(cached.items); return; }
    var bundled = (window.TSB_AUDIOBOOK_FILES || {})[rec.id];
    if (bundled && bundled.length) {
      var local = parseAudiobookFiles({ files: bundled }, rec);
      if (local.length) { jset(ck, { at: Date.now(), items: local }); cb(local); return; }
    }
    fetch("https://archive.org/metadata/" + rec.id).then(function (r) { return r.json(); }).then(function (d) {
      var items = parseAudiobookFiles(d, rec);
      if (items.length) jset(ck, { at: Date.now(), items: items });
      cb(items);
    }).catch(function () {
      var fallback = [{
        label: "Chapter 1",
        sub: rec.lang === "hi" ? "kahani" : "chapter",
        src: "https://archive.org/download/" + rec.id + "/" + rec.id + "_64kb.mp3"
      }];
      cb(fallback);
    });
  }

  function playAudiobook(bookId, opt) {
    try { if (window.TSB && TSB.telemetry) TSB.telemetry.log("listen_start", { type: "audiobook", id: String(bookId || "") }); } catch (e) {}
    var rec = (window.TSB_AUDIOBOOKS || {})[bookId];
    /* v399: write it down, so the next open can rebuild the dock without
       depending on whichever page started it */
    try {
      if (rec && rec.id) {
        var got0 = JSON.parse(localStorage.getItem("tsb_ab_got") || "{}") || {};
        got0[bookId] = { id: rec.id, title: rec.title || "", author: rec.author || "", dev: rec.dev || "", lang: rec.lang || "" };
        var ks0 = Object.keys(got0);
        while (ks0.length > 60) delete got0[ks0.shift()];
        localStorage.setItem("tsb_ab_got", JSON.stringify(got0));
      }
    } catch (eG0) {}
    if (!rec && window.TSB_ABMORE && window.TSB_ABMORE.get) {
      rec = window.TSB_ABMORE.get(bookId);
    }
    if (!rec) {
      try {
        var got = JSON.parse(localStorage.getItem("tsb_ab_got") || "{}");
        if (got[bookId]) rec = got[bookId];
      } catch (eG) {}
    }
    if (!rec) {
      var pool = (window.TSB_ABMORE && window.TSB_ABMORE.pool) ? window.TSB_ABMORE.pool() : [];
      var found = pool.find(function (p) { return p[0] === bookId || p[1] === bookId; });
      if (found) {
        rec = { id: found[0], title: found[1], author: found[2] };
      }
    }
    if (!rec) {
      rec = { id: bookId, title: String(bookId).replace(/[_-]+/g, " ") };
    }
    if (!rec || !rec.id) { toast("No audiobook for this one yet."); return; }
    fetchAudiobook(rec, function (items) {
      if (!items.length) { toast("Could not reach the audiobook. Try again online."); return; }
      var B = window.BOOKS || [];
      var b = B.filter(function (x) { return x.id === bookId; })[0] || {};
      var pos = audioPos("ab:" + bookId);
      startAudio(audioQueue({
        open: !!(opt && opt.open),
        key: "ab:" + bookId,
        title: (b.title || rec.title || "Audiobook"),
        sub: rec.lang === "hi" ? "Hindi mein poora audiobook · LibriVox" : "full audiobook · LibriVox",
        glyph: rec.dev || "",
        items: items,
        ch: pos ? pos.ch : 0,
        seek: pos ? pos.t : 0,
        credit: "Read by volunteers for LibriVox (public domain), streamed from Archive.org. TheSmallBook hosts nothing; we just point at the public shelves.",
        art: window.TSB_ABART ? TSB_ABART(bookId, rec, b) : ((b && b.cover) ? artUrl(b.cover) : rootUrl("assets/covers/" + (b.id || bookId) + ".jpg"))
      }));
    });
  }

  /* ================= session restore =================
     Whatever was playing (audiobook or podcast) comes back on every page
     and on every revisit, parked at the saved second. If the sleep timer
     ran out while away, it restores quiet instead of blasting sound. */

  function bootRestore() {
    if (q) return;
    /* v412: a session that was never dismissed restores on the next page
       exactly as it was left, paused stays paused and playing resumes.
       A swiped-away player has the dismissed flag set, so this returns
       quietly and the dock stays away until an explicit play. */
    if (dismissRead()) return;
    var l = jget(LASTKEY, null);
    /* v406: a spoken book is a listening session too. It used to die
       silently on every page change because only real audio records
       were rebuilt. Fall back to the narrator's own session record
       when the player record is missing. */
    if (!l || !l.key) {
      var ts = jget("tsb_tts_session", null);
      if (ts && ts.book) l = { type: "book", key: "book:" + ts.book, bookId: ts.book, item: 0, part: ts.item || 0, title: "" };
    }
    if (!l || !l.key) return;
    if (l.type === "book" || (l.type === "doc" && l.bookId)) {
      var sleepHoldB = !!jget(SLEEPKEY, 0);
      var autoB = !sleepHoldB && jget(PLAYKEY, 0) === 1 && liveGet();
      var bidB = l.bookId || String(l.key).replace(/^book:/, "");
      var goB = function () {
        if (q) return;
        var qc = bookQueue(bidB, Math.max(0, (l.item || 1) - 0));
        if (!qc) return;
        qc.restored = !autoB;
        qc.from = l.item || 0;
        qc.startPart = Math.max(0, l.part || 0);   /* v426: the exact line, not just the lesson */
        qc.autoResume = autoB;                     /* v426: it was playing - try to keep it playing */
        startTTS(qc);
      };
      var withCatalogue = function () {
        if (window.TSB_LESSONS && TSB_LESSONS.ensure) TSB_LESSONS.ensure(bidB, goB); else goB();
      };
      /* v430: a static page (an author, topic, learn or grave page) has
         not loaded the catalogue, so a spoken book had nothing to
         rebuild from and the session died at the page edge. When - and
         only when - a session exists to restore, fetch the catalogue
         here, then continue exactly as the app pages do. */
      if (window.BOOKS && window.BOOKS.length) withCatalogue();
      else {
        var ds = document.createElement("script");
        ds.src = rootUrl("js/data.js") + (SELF_V ? "?v=" + SELF_V : "");
        ds.onload = withCatalogue;
        ds.onerror = function () { try { goB(); } catch (eE) {} };
        (document.head || document.documentElement).appendChild(ds);
      }
      return;
    }
    /* v439: deep dives restore too. Their text lives in the deepdive page,
       so ask that page to rebuild the narrated queue at the saved part. */
    if (l.type === "doc" && window.TSB_DEEPDIVE && typeof window.TSB_DEEPDIVE.resume === "function") {
      var autoDoc = !jget(SLEEPKEY, 0) && jget(PLAYKEY, 0) === 1 && liveGet();
      try { window.TSB_DEEPDIVE.resume(l, autoDoc); } catch (eD) {}
      return;
    }
    if (l.type !== "audio") return;
    /* the state you left in is the state you get back: paused stays
       parked at the same second, playing picks up where it was */
    var sleepHold = !!jget(SLEEPKEY, 0);   /* sleep ran out while away → restore silent */
    var auto = !sleepHold && jget(PLAYKEY, 0) === 1 && liveGet();
    if (!auto) mediaState(q ? "paused" : "none");
    if (sleepHold) rearmSleep();
    if (l.key.indexOf("ab:") === 0) {
      var bid = l.key.slice(3);
      var rec = (window.TSB_AUDIOBOOKS || {})[bid];
      /* v399: after a reload the bookmay no longer be in the in-memory
         registry - it was put there by the page that started it. The record
         can be rebuilt from what was saved, which is why the dock used to
         vanish for good after any refresh. */
      if (!rec) {
        var got = {};
        try { got = JSON.parse(localStorage.getItem("tsb_ab_got") || "{}") || {}; } catch (eG) {}
        rec = got[bid] || { id: bid, title: l.title || String(bid).replace(/[_-]+/g, " ") };
        window.TSB_AUDIOBOOKS = window.TSB_AUDIOBOOKS || {};
        window.TSB_AUDIOBOOKS[bid] = rec;
      }
      if (!rec) return;
      fetchAudiobook(rec, function (items) {
        if (q || !items.length) return;
        var pos = audioPos(l.key) || {};
        var B = window.BOOKS || [];
        var b = B.filter(function (x) { return x.id === bid; })[0] || {};
        startAudio(audioQueue({
          key: l.key,
          title: l.title || b.title || rec.title,
          sub: "full audiobook · LibriVox",
          items: items,
          ch: Math.min(pos.ch || 0, items.length - 1),
          seek: pos.t || 0,
          autoplay: auto,
          credit: "Read by volunteers for LibriVox (public domain), streamed from Archive.org.",
          art: (b && b.cover) ? artUrl(b.cover) : rootUrl("assets/covers/" + (b.id || bid) + ".jpg")
        }));
        if (sleepHold) toast("😴 Restored where the sleep timer paused it - tap play.");
      });
    } else if (l.key.indexOf("orig:") === 0) {
      /* v317: our own show restores like everything else - local files, no
         fetch, parked at the saved second unless the browser allows play */
      var O0 = originals(), oid = l.key.slice(5), oi = -1;
      if (O0) for (var oi2 = 0; oi2 < O0.episodes.length; oi2++) { if (O0.episodes[oi2].id === oid) { oi = oi2; break; } }
      if (oi >= 0) playOriginal(oi, undefined, auto);
    } else if (l.key.indexOf("pod:") === 0) {
      var pid = l.key.slice(4);
      var show = findShowAnywhere(pid);   /* curated AND fetched shows restore */
      if (!show || !show.rss) return;
      fetchFeed(show.rss, function (items) {
        if (q || !items.length) return;
        var pos = audioPos(l.key) || {};
        startAudio(audioQueue({
          key: l.key,
          title: l.title || show.name,
          sub: "Latest episodes, streaming from the show's own feed",
          items: items,
          rss: show.rss || "",
          ch: Math.min(pos.ch || 0, items.length - 1),
          seek: pos.t || 0,
          autoplay: auto,
          credit: "Episodes stream from " + show.name + "'s official public feed. All rights with " + (show.host || "the show") + " and their publisher. Show home: " + (show.home || "") + " · TheSmallBook does not host or alter this audio.",
          art: show.art || ""
        }));
        if (sleepHold) toast("😴 Restored where the sleep timer paused it - tap play.");
      });
    }
  }
  function savePlayState() {
    try { if (q) jset(PLAYKEY, playing() ? 1 : 0); } catch (e) {}
    queueListenSync(true);
  }
  window.addEventListener("pagehide", savePlayState);
  /* v320: switching apps or tabs also freezes the honest state, so what you
     come back to is exactly what you left - paused or playing, never a surprise */
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      savePlayState();
      /* v397 · THE SCREEN GOES DARK, THE VOICE DOES NOT
         Locking the phone or switching apps used to end a book: the browser
         suspends the page, the narrated queue loses the beat between
         sentences, and the lock screen shows nothing you can press. While
         anything is playing we now claim the media session deliberately, keep
         a near-silent looping element running so the page is never treated as
         idle, and nudge the element back on the moment the system tries to
         park it. Real audio keeps streaming by itself; the narration keeps
         its place and continues from the sentence it stopped on. */
      /* v433: the keep-alive element and the lock-screen card belong to real
         playback only. Hiding the app while nothing plays used to leave a
         silent looping element and a "playing" card on the phone. */
      if (q && playing()) { keepAliveOn(); needResume = true; }
      else { keepAliveOff(); mediaState(q ? "paused" : "none"); }
    } else {
      keepAliveOff();
      if (needResume) resyncAfterBackground();
      mediaState(playing() ? "playing" : (q ? "paused" : "none"));
    }
  });
  /* a page that the system quietly parked while we were told not to be
     interrupted: pick the thread back up, exactly where it was */
  var needResume = false;
  function resyncAfterBackground() {
    needResume = false;
    try {
      if (!q) return;
      if (q.type === "audio" && AU && jget(PLAYKEY, 0) === 1 && AU.paused) {
        AU.play().catch(function () {});
      }
      if (q.type !== "audio" && T && T.resume && jget(PLAYKEY, 0) === 1 && T.paused) T.resume();
    } catch (e) {}
  }
  setTimeout(bootRestore, 150);
  /* v432: coming back from the back/forward cache, or landing on a page from
     the action bar, always restores the dock: the session only ends on a
     deliberate swipe away or the close button. */
  window.addEventListener("pageshow", function (ev) { if (!q && (ev.persisted || jget(LASTKEY, null))) { try { bootRestore(); } catch (e) {} } });

  /* ================= boot a queue ================= */

  function start(queue) { startTTS(queue); }

  /* ================= public ================= */
  window.TSB_AUDIO = {
    artFor: artFor,
    listFeed: listFeed,
  /* v319: pre-fetch a show's episode list in idle time so the first tap plays, not waits */
  warmShow: function (show) { try { fetchFeed(show.rss || show.url || show.feed || "", function () {}); } catch (e) {} },
    playBook: function (bookId, fromLesson) {
      /* v402: Listen inside a book opens the same full player the Listen room
         opens. Until now the book page left a thin dock and everything else
         (chapter list, speed, sleep timer, voice, offline) lived one tap away
         behind a list button, which read as a stripped down player. One
         player, one shape, wherever it is started from. */
      var go = function () { var qc = bookQueue(bookId, fromLesson); if (qc) { qc.open = true; startTTS(qc); } };
      var run = function () { if (window.TSB_LESSONS) TSB_LESSONS.ensure(bookId, go); else go(); };
      /* v346: give membership a moment to answer before the queue is cut */
      try {
        if (window.TSB_GOLD && TSB_GOLD.pending && TSB_GOLD.pending() && TSB_GOLD.ready) {
          TSB_GOLD.ready(1200).then(run, run);
          return;
        }
      } catch (e) {}
      run();
    },
    playDoc: function (key, title, sub, sections, opt) {
      var qc = docQueue(key, title, sub, sections, opt);
      if (qc) startTTS(qc);
    },
    playFeed: playFeed,
    showBrowser: showBrowser,
    playOriginal: playOriginal,       /* v317: TSB ORIGINALS */
    originalBrowser: originalBrowser,
    playOriginalLatest: function (opt) { playOriginal(0, undefined, undefined, opt); },
    playAudiobook: playAudiobook,
    audiobookFor: function (bookId) { return (window.TSB_AUDIOBOOKS || {})[bookId] || null; },
    fetchAudiobook: fetchAudiobook,   /* v316: the shelf warms its own cache */
    audiobookCache: function (rec) { return jget(FEEDCACHE + "ab3_" + rec.id, null); },
    toggle: toggle, next: nextItem, prev: prevItem, stop: stopAll,
    au: function () { return AU; },
    /* v328: a read-only peek for the player room */
    /* v331: the full text and its chapter marks, for the follow-along page */
    parts: function () { return q && q.parts ? q.parts.map(function (x) { return x.text; }) : null; },
    outline: function () { return q ? q.items.map(function (it) { return { label: it.label || "", part: it.part || 0 }; }) : []; },
    state: function () { return q ? { type: q.type, key: q.key, bookId: q.bookId || (/^ab:/.test(q.key) ? q.key.slice(3) : null), title: q.title, sub: q.sub, art: curArt(), showArt: q.art || "", cur: curItem, items: q.items.length, label: (q.items[curItem] || {}).label || "", playing: !!playing() } : null; },
    open: function () { openSheet(); },   /* v323: the live audio element, for tests and deep links */
    park: parkSession,
    parked: parked,
    dismissed: dismissed,
    resurface: resurface,
    last: function () { return jget(LASTKEY, null); },
    continueCard: function () {
      var l = jget(LASTKEY, null);
      if (!l || Date.now() - (l.at || 0) > 21 * 864e5) return null;
      var it = "";
      try {
        if (l.type === "audio") {
          var pos = audioPos(l.key.replace(/^pod:/, "pod:").replace(/^ab:/, "ab:"));
          if (pos) it = pos.ch === 0 ? "Chapter 1" : "Part " + (pos.ch + 1);
        } else if (l.type === "book") {
          var qc = bookQueue(l.bookId, 0);
          if (qc && qc.items[l.item]) it = qc.items[l.item].label;
        }
      } catch (e) {}
      if (!it) it = "Part " + ((l.item || 0) + 1);
      return { title: l.title, key: l.key, type: l.type, bookId: l.bookId, item: l.item, itemLabel: it, at: l.at };
    },
    resume: function (opt) {
      var l = jget(LASTKEY, null);
      if (!l) return;
      dismissClear();   /* continue is the one key that undoes a cancel */
      if (l.type === "book" && l.bookId) {
        var goR = function () { var qc = bookQueue(l.bookId, l.item || 0); if (qc) { qc.open = !!(opt && opt.open); startTTS(qc); } };
        if (window.TSB_LESSONS) TSB_LESSONS.ensure(l.bookId, goR); else goR();
      } else if (l.type === "audio") {
        if (/^ab:/.test(l.key)) {
          var bid = l.key.slice(3);
          var rec = (window.TSB_AUDIOBOOKS || {})[bid];
          if (rec) {
            fetchAudiobook(rec, function (items) {
              if (!items.length) return;
              var pos = audioPos("ab:" + bid);
              var hiRec = (window.TSB_AUDIOBOOKS || {})[bid] || {};
              startAudio(audioQueue({ open: !!(opt && opt.open), key: "ab:" + bid, title: l.title, sub: hiRec.lang === "hi" ? "Hindi mein poora audiobook · LibriVox" : "full audiobook · LibriVox", glyph: hiRec.dev || "", art: window.TSB_ABART ? TSB_ABART(bid, hiRec, null) : "", items: items, ch: pos ? pos.ch : 0, seek: pos ? pos.t : 0, autoplay: true, credit: "Read by volunteers for LibriVox (public domain), streamed from Archive.org." }));
            });
          }
        } else if (/^pod:/.test(l.key)) {
          /* v321: continue means CONTINUE - the saved episode at the saved
             second, not the latest episode from zero (the old playFeed call
             restarted every podcast from the beginning) */
          var pid = l.key.slice(4);
          var show = findShowAnywhere(pid);
          if (show && show.rss) fetchFeed(show.rss, function (items) {
            if (!items.length) return;
            var pos = audioPos(l.key) || {};
            startAudio(audioQueue({
              open: !!(opt && opt.open),
              key: l.key,
              title: l.title || show.name,
              sub: "Latest episodes, streaming from the show's own feed",
              items: items,
              rss: show.rss || "",
              ch: Math.min(pos.ch || 0, items.length - 1),
              seek: pos.t || 0,
              autoplay: true,
              credit: "Episodes stream from " + show.name + "'s official public feed. All rights with " + (show.host || "the show") + " and their publisher. Show home: " + (show.home || "") + " · TheSmallBook does not host or alter this audio.",
              art: show.art || ""
            }));
          });
        } else if (/^orig:/.test(l.key)) {
          var O1 = originals(), oid1 = l.key.slice(5), oi1 = -1;
          if (O1) for (var oj = 0; oj < O1.episodes.length; oj++) { if (O1.episodes[oj].id === oid1) { oi1 = oj; break; } }
          if (oi1 >= 0) playOriginal(oi1, undefined, true, opt);
        }
      }
    },
    __queueForTest: bookQueue,
    __au: function () { return AU; }
  };
})();
