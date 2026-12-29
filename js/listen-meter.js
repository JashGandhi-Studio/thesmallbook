/* ============================================================
   THESMALLBOOK · LISTEN METER (listen-meter.js) · v431
   The deal, in plain words:
   • Reading is free. Listening asks you to sign in, so your
     listens belong to your account, not to one phone.
   • A signed-in reader gets 3 free listens every week, plus
     one more they can claim on us (4 a week, resets Monday).
     A "listen" is a title: it counts when a new book or show
     actually starts playing. Re-listening to the same title
     is free all week; press play and walk away from a paused
     player and nothing is counted.
   • Gold (₹99 for 30 days) listens without a limit, on every
     device. Checkout is goldpay.js - UPI with the 12-digit
     reference (UTR) claim, verified on the server.
   Locking, honestly: the ledger is keyed to the account,
   signed so casual edits read as tampering (a tampered
   ledger counts as spent), and mirrored into the account's
   Supabase metadata whenever the network allows - clearing
   this phone's storage no longer resets the week. Gold
   itself stays server-verified; nothing here can mint Gold.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_METER) return;

  var FREE_TITLES = 3;       /* kept for old callers: 3 free days of listening */
  var TRIAL_DAYS = 3;        /* v432: free listening runs for 3 days, then Gold */
  var KEY = "tsb_listen_meter_v431";

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------------- who is listening ---------------- */
  function authUser() {
    try { if (window.TSB_AUTH && TSB_AUTH.user) { var u = TSB_AUTH.user(); if (u) return u; } } catch (e) {}
    try {
      var s = lsGet("tsb_auth_session", null);
      if (s && s.user && (s.user.id || s.user.email)) return s.user;
    } catch (e) {}
    return null;
  }
  function signedIn() { return !!authUser(); }
  function uid() {
    var u = authUser();
    return u ? String(u.id || u.email || "user").slice(0, 48) : "anon";
  }

  /* ---------------- Gold, asked politely ----------------
     gold.js is not on every page. When a signed-in reader is
     here and Gold is unknown, load it once and wait for its
     answer before the meter counts a single second. */
  var goldState = "unknown";   /* unknown | gold | free */
  function goldScriptUrl() {
    var s = document.querySelector('script[src*="js/audioplayer.js"]');
    if (!s) return null;
    return s.getAttribute("src").replace(/audioplayer\.js/, "gold.js");
  }
  function resolveGold() {
    if (!signedIn()) { goldState = "free"; return; }
    if (window.TSB_GOLD && TSB_GOLD.isGold) {
      if (TSB_GOLD.pending && TSB_GOLD.pending()) {
        if (TSB_GOLD.ready) TSB_GOLD.ready(3000).then(function () { goldState = (TSB_GOLD.isGold() ? "gold" : "free"); });
        return;
      }
      goldState = TSB_GOLD.isGold() ? "gold" : "free";
      return;
    }
    if (resolveGold._loading) return;
    var url = goldScriptUrl(); if (!url) { goldState = "free"; return; }
    resolveGold._loading = true;
    var sc = document.createElement("script");
    sc.src = url;
    sc.onload = function () { resolveGold._loading = false; resolveGold(); };
    sc.onerror = function () { resolveGold._loading = false; goldState = "free"; };
    document.head.appendChild(sc);
  }

  /* ---------------- the weekly ledger ---------------- */
  function weekId(d) {
    d = d ? new Date(d) : new Date();
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = (t.getUTCDay() + 6) % 7;               /* Monday = 0 */
    t.setUTCDate(t.getUTCDate() - day + 3);          /* Thursday of this week */
    var first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    var fday = (first.getUTCDay() + 6) % 7;
    first.setUTCDate(first.getUTCDate() - fday + 3);
    var wk = 1 + Math.round((t - first) / (7 * 864e5));
    return t.getUTCFullYear() + "-W" + (wk < 10 ? "0" : "") + wk;
  }
  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function sigOf(L) {
    return fnv(uid() + "|" + L.w + "|" + Object.keys(L.titles).sort().join(",") + "|" + (L.ext ? 1 : 0) + "|t" + (L.t0 || 0) + "|tsb431");
  }
  function ledger() {
    var w = weekId();
    var L = lsGet(KEY + "::" + uid(), null);
    if (!L || !L.titles || typeof L.titles !== "object") {
      L = { w: w, titles: {}, ext: false, t0: 0 };
      L.sig = sigOf(L); lsSet(KEY + "::" + uid(), L);
      return L;
    }
    if (typeof L.t0 !== "number") L.t0 = 0;
    if (L.sig !== sigOf(L)) L.tampered = true;   /* edited by hand: counts as spent */
    return L;
  }
  function saveLedger(L) {
    delete L.tampered;
    L.sig = sigOf(L);
    lsSet(KEY + "::" + uid(), L);
    pushRemote(L);
  }
  /* v432: the free listen window is a simple 3-day trial that starts the
     first time a signed-in reader actually presses play. During those 3 days
     every book and show is open. After that Gold unlocks listening. */
  function trialLeftMs(L) {
    if (!L || !L.t0) return Infinity;
    return Math.max(0, TRIAL_DAYS * 864e5 - (Date.now() - L.t0));
  }
  function trialActive(L) { return trialLeftMs(L) > 0; }
  function trialDaysLeft(L) {
    if (!L || !L.t0) return TRIAL_DAYS;
    return Math.max(0, Math.ceil(trialLeftMs(L) / 864e5));
  }
  function capOf(L) { return FREE_TITLES; }
  function usedOf(L) { return L.tampered ? FREE_TITLES : Object.keys(L.titles).length; }
  function remainingTitles() {
    if (goldState === "gold") return Infinity;
    var L = ledger();
    if (!L.t0) return Infinity;         /* trial not started yet */
    return trialActive(L) ? Infinity : 0;
  }
  function titleKey(st) {
    if (!st) return null;
    return st.key || (st.type ? st.type + ":" + (st.bookId || st.title || "") : null);
  }

  /* -------- the account mirror (Supabase user metadata) --------
     Best-effort and offline-safe: pushes are debounced, pulls
     merge restrictively (union of spent titles), and a failure
     anywhere simply leaves the on-device ledger in charge. */
  function sbBase() {
    var C = window.TSB_CONFIG || {};
    return C.SUPABASE_URL && C.SUPABASE_ANON_KEY ? { u: C.SUPABASE_URL, k: C.SUPABASE_ANON_KEY } : null;
  }
  function sbToken() {
    var s = lsGet("tsb_auth_session", null);
    return s && s.access_token ? s.access_token : null;
  }
  var pushT = null;
  function pushRemote(L) {
    var b = sbBase(), t = sbToken();
    if (!b || !t) return;
    clearTimeout(pushT);
    pushT = setTimeout(function () {
      try {
        fetch(b.u + "/auth/v1/user", {
          method: "PUT",
          headers: { apikey: b.k, Authorization: "Bearer " + t, "Content-Type": "application/json" },
          body: JSON.stringify({ data: { tsb_meter431: { w: L.w, titles: L.titles, ext: !!L.ext, t0: L.t0 || 0 } } })
        }).catch(function () {});
      } catch (e) {}
    }, 700);
  }
  var pulled = false;
  function pullRemote() {
    var b = sbBase(), t = sbToken();
    if (!b || !t || pulled) return;
    pulled = true;
    try {
      fetch(b.u + "/auth/v1/user", { headers: { apikey: b.k, Authorization: "Bearer " + t } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var m = j && j.user_metadata && j.user_metadata.tsb_meter431;
          if (!m || !m.titles) return;
          var L = ledger();
          if (m.w !== L.w) return;
          var changed = false;
          Object.keys(m.titles).forEach(function (k2) {
            if (!(k2 in L.titles)) { L.titles[k2] = m.titles[k2]; changed = true; }
          });
          if (m.ext && !L.ext) { L.ext = true; changed = true; }
          if (m.t0 && !L.t0) { L.t0 = Number(m.t0) || 0; changed = true; }
          else if (m.t0 && L.t0 && Number(m.t0) < L.t0) { L.t0 = Number(m.t0); changed = true; }
          if (changed || L.tampered) saveLedger(L);
        }).catch(function () {});
    } catch (e) {}
  }

  /* ---------------- the wall sheet ---------------- */
  var sheet = null;
  function css() {
    if (document.getElementById("lm-css")) return;
    var st = document.createElement("style");
    st.id = "lm-css";
    st.textContent =
      ".lm{position:fixed;inset:0;z-index:100003;display:flex;align-items:flex-end;justify-content:center;background:rgba(22,19,15,.42);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:0;transition:opacity .25s}" +
      ".lm.on{opacity:1}.lm__card{position:relative;width:100%;max-width:460px;max-height:92dvh;overflow-y:auto;background:#FBF8F1;color:#16130F;border-radius:28px 28px 0 0;padding:26px 22px calc(24px + env(safe-area-inset-bottom));transform:translateY(40px);transition:transform .45s cubic-bezier(.16,1,.3,1);text-align:center;font-family:'Space Grotesk',system-ui,sans-serif;box-sizing:border-box}" +
      ".lm.on .lm__card{transform:none}.lm__k{margin:0 0 6px;font:700 11px/1.2 'Space Grotesk',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8A5A00}" +
      ".lm__h{margin:0;font:500 27px/1.15 Newsreader,Georgia,serif;letter-spacing:-.01em}.lm__p{margin:9px auto 0;max-width:340px;font:400 14.5px/1.5 'Space Grotesk',system-ui,sans-serif;color:#6E6658}" +
      ".lm__meter{margin:18px auto 0;max-width:340px}.lm__bar{height:8px;border-radius:99px;background:#ECE5D6;overflow:hidden}.lm__bar i{display:block;height:100%;background:#FFC800;border-radius:99px}" +
      ".lm__lab{display:flex;justify-content:space-between;margin-top:7px;font:600 11.5px 'Space Grotesk',sans-serif;color:#857C6E}" +
      ".lm__row{display:flex;gap:10px;margin-top:20px}.lm__b{flex:1;min-height:52px;padding:10px 12px;border-radius:16px;border:0;font:700 15px 'Space Grotesk',sans-serif;cursor:pointer;background:#FFC800;color:#16130F}" +
      ".lm__b--ghost{background:transparent;border:1.5px solid #ECE5D6}.lm__stack{display:grid;gap:10px;margin-top:20px}.lm__stack .lm__b{width:100%}" +
      ".lm-x{position:absolute;right:14px;top:14px;width:40px;height:40px;border-radius:50%;border:1px solid #ECE5D6;background:#fff;color:#16130F;display:grid;place-items:center;cursor:pointer;font-size:16px}" +
      ".lm-kit{margin-top:18px;padding:13px 14px;border-radius:18px;background:#16130F;color:#F4EFE6;text-align:left;display:flex;gap:12px;align-items:center;text-decoration:none}" +
      ".lm-kit b{display:block;font:700 14px 'Space Grotesk',sans-serif}.lm-kit span{font:400 12.5px/1.4 'Space Grotesk',sans-serif;color:#C9C2B2}.lm-kit i{font-style:normal;font-size:22px}" +
      "html.dark .lm__card{background:#1B1814;color:#F3EDE2}html.dark .lm__p{color:#ABA293}html.dark .lm__b--ghost{color:#F3EDE2;border-color:#3A332A}html.dark .lm-x{background:#25211B;border-color:#3A332A;color:#F3EDE2}html.dark .lm__bar{background:#3A332A}";
    document.head.appendChild(st);
  }
  function closeWall() {
    if (!sheet) return;
    var s = sheet; sheet = null;
    s.classList.remove("on");
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 280);
  }
  function toast(msg) {
    try { if (window.TSB && TSB.toast) { TSB.toast(msg); return; } } catch (e) {}
    try {
      var t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:100004;background:#16130F;color:#F4EFE6;padding:12px 18px;border-radius:14px;font:600 13.5px 'Space Grotesk',system-ui,sans-serif;max-width:88vw;text-align:center;box-shadow:0 18px 34px -16px rgba(0,0,0,.5)";
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3600);
    } catch (e) {}
  }
  function rootHref(file) {
    var s = document.querySelector('script[src*="js/audioplayer.js"]');
    if (!s) return file;
    return s.getAttribute("src").replace(/js\/audioplayer\.js.*$/, file);
  }

  /* v434: one quiet, always-visible bar for the free listening window.
     It replaces the black toasts that shouted "3 days left" over the player. */
  var barEl = null, barSig = "";
  function barCss() {
    if (document.getElementById("lmb-css")) return;
    var st = document.createElement("style");
    st.id = "lmb-css";
    st.textContent =
      ".lmb{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(10px);z-index:100002;display:flex;align-items:center;gap:10px;max-width:min(520px,calc(100vw - 20px));padding:8px 9px 8px 14px;border-radius:999px;background:#16130F;color:#F4EFE6;box-shadow:0 10px 26px -12px rgba(0,0,0,.45);font:600 12.5px 'Space Grotesk',system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}" +
      ".lmb.on{opacity:1;pointer-events:auto;transform:translateX(-50%)}" +
      ".lmb__t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".lmb__p{flex:none;width:42px;height:5px;border-radius:99px;background:#3A332A;overflow:hidden}" +
      ".lmb__p i{display:block;height:100%;background:#FFC800;border-radius:99px}" +
      ".lmb button{flex:none;border:0;border-radius:999px;background:#FFC800;color:#16130F;font:700 12px 'Space Grotesk',sans-serif;padding:7px 12px;cursor:pointer}" +
      "html.dark .lmb{background:#FBF8F1;color:#16130F}html.dark .lmb__p{background:#E3DACB}";
    document.head.appendChild(st);
  }
  function onListenSurface() {
    /* v439: the free-listening countdown belongs only where listening lives,
       not on reading, settings, random or profile pages. */
    var p = (location.pathname.split("/").pop() || "").toLowerCase();
    if (/^(book|reader|audio|podcasts|deepdive|casefile)\.html$/.test(p)) return true;
    return !!(document.getElementById("tsbAp") || document.querySelector(".frd-dock,.ap-dock,.tsb-ap-dock,#apDock"));
  }
  function paintBar() {
    var show = signedIn() && goldState === "free" && onListenSurface();
    var L = show ? ledger() : null;
    if (!show) {
      if (barEl) barEl.classList.remove("on");
      barSig = "off";
      return;
    }
    var started = !!(L && L.t0), left = trialDaysLeft(L), ended = started && left <= 0;
    /* v434: stay quiet until the free trial has actually started, so the bar
       never sits on pages where nobody is listening yet. */
    if (!started) { if (barEl) barEl.classList.remove("on"); barSig = "pre"; return; }
    var sig = goldState + "|" + (started ? 1 : 0) + "|" + left;
    if (sig === barSig && barEl) return;
    barSig = sig;
    if (!barEl) {
      barCss();
      barEl = document.createElement("div");
      barEl.id = "lmBar";
      barEl.className = "lmb";
      barEl.setAttribute("role", "status");
      barEl.innerHTML = '<span class="lmb__t"></span><span class="lmb__p" aria-hidden="true"><i></i></span><button type="button" class="lmb__go">See Gold</button>';
      barEl.querySelector(".lmb__go").addEventListener("click", function () { showWall("pay"); });
      document.body.appendChild(barEl);
      setTimeout(function () { if (barEl) barEl.classList.add("on"); }, 30);
    }
    var txt, pct;
    if (!started) { txt = "Free listening: 3 days, starts on your first play"; pct = 0; }
    else if (ended) { txt = "Free listening ended · Gold keeps every book open"; pct = 100; }
    else {
      txt = "Free listening: " + left + (left === 1 ? " day left" : " days left");
      pct = Math.max(4, Math.min(100, Math.round(((TRIAL_DAYS - left) / TRIAL_DAYS) * 100)));
    }
    barEl.querySelector(".lmb__t").textContent = txt;
    barEl.querySelector(".lmb__p i").style.width = pct + "%";
    barEl.querySelector(".lmb__go").textContent = ended ? "Open Gold" : "See Gold";
    barEl.classList.add("on");
  }

  function showWall(kind) {
    if (sheet) return;
    css();
    var L = ledger();
    sheet = document.createElement("div");
    sheet.className = "lm";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    var kit = '<a class="lm-kit" href="' + esc(rootHref("kit.html")) + '"><i aria-hidden="true">🕵️</i><span><b>Prefer clues on paper?</b><span>The Case File Kits - two sealed investigations at your door, from ₹129. The PDF lands the same night.</span></span></a>';
    var html = '<button type="button" class="lm-x" data-lm="close" aria-label="Close">✕</button>';
    if (kind === "signin") {
      html += '<p class="lm__k">Listen</p><h2 class="lm__h">Sign in to press play</h2>' +
        '<p class="lm__p">Reading every book here is free, signed in or not. Listening asks for a sign-in so your 3 free listens a week - and Gold, if you ever take it - belong to <b>you</b>, on every phone you use. Signing in is free and takes a minute; no card, nothing hidden.</p>' +
        '<div class="lm__stack"><button type="button" class="lm__b" data-lm="signin">Sign in - it takes a minute</button>' +
        '<button type="button" class="lm__b lm__b--ghost" data-lm="close">Keep reading instead</button></div>' + kit;
    } else {
      var cap = capOf(L), used = usedOf(L);
      var leftDays = trialDaysLeft(L), started = !!L.t0;
      var pct = started ? Math.min(100, Math.round(((TRIAL_DAYS - leftDays) / TRIAL_DAYS) * 100)) : 0;
      html += '<p class="lm__k">Your free listening</p><h2 class="lm__h">' + (started ? "Your 3 free days of listening are over" : "Start your 3 free days of listening") + '</h2>' +
        '<p class="lm__p">Listening is free for 3 days from your first play - every audiobook, show and deep dive. After that, Gold (₹99 for 30 days) keeps listening open on every device. Reading stays free, always.</p>' +
        '<div class="lm__meter"><div class="lm__bar"><i style="width:' + pct + '%"></i></div><div class="lm__lab"><span>' + (started ? "Free listening ended" : "3 free days on first play") + '</span><span>Then Gold</span></div></div>' +
        '<div class="lm__stack"><button type="button" class="lm__b" data-lm="gold">Go Gold - ₹99 for 30 days</button>' +
        '<button type="button" class="lm__b lm__b--ghost" data-lm="close">Keep reading instead</button></div>' +
        '<p class="lm__p" style="font-size:12.5px">Pay by UPI on the next screen and paste the 12-digit reference - Gold switches on by itself once it matches. No card, nothing renews.</p>' + kit;
    }
    sheet.innerHTML = '<div class="lm__card">' + html + "</div>";
    document.body.appendChild(sheet);
    requestAnimationFrame(function () { sheet.classList.add("on"); });
    sheet.addEventListener("click", function (e) {
      var t = e.target.closest("[data-lm]");
      if (e.target === sheet) { closeWall(); return; }
      if (!t) return;
      var act = t.getAttribute("data-lm");
      if (act === "close") closeWall();
      else if (act === "signin") {
        try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search + location.hash); } catch (e2) {}
        location.href = rootHref("login.html");
      } else if (act === "gold") {
        closeWall();
        if (window.TSB_GOLDPAY && TSB_GOLDPAY.start) TSB_GOLDPAY.start("gold_monthly");
        else location.href = rootHref("gold.html") + "#buy-gold_monthly";
      } else if (act === "ext") {
        claimExtension();
        closeWall();
        toast("One more listen, on us. It is yours until Monday.");
      }
    });
  }
  function claimExtension() {
    var L = ledger();
    if (!L.ext) { L.ext = true; saveLedger(L); }
    return remainingTitles();
  }

  /* ---------------- the gate ---------------- */
  /* v431 hardening: the gate judges the title you are ABOUT to
     play, never the one still parked in the player. Judging the
     parked title let a spent week start one more book "as a
     resume" and get caught a second later - a leak and a jolt.
     Now the fourth new title is stopped before it makes a sound. */
  function targetKeyFor(name, args) {
    try {
      if (name === "playBook" && args[0]) return "book:" + args[0];
      if (name === "playAudiobook" && args[0]) return "ab:" + args[0];
      if (name === "playDoc" && args[0]) return String(args[0]);
      if (name === "playFeed" && args[0]) return "pod:" + (args[0].id || args[0].title || "");
      /* playOriginal takes an episode INDEX but keys by episode
         id - not derivable here, so it falls back to the state
         check and the tick. Books and shows are exact. */
    } catch (e) {}
    return null;
  }
  function gate(targetKey) {
    /* returns true when playback may start */
    if (!signedIn()) { showWall("signin"); return false; }
    if (goldState === "gold") return true;
    var key = targetKey || null;
    if (!key) {
      var st = null;
      try { st = window.TSB_AUDIO && TSB_AUDIO.state(); } catch (e) {}
      key = titleKey(st);
    }
    var L = ledger();
    if (remainingTitles() <= 0) {
      /* the 3 free days are over and this reader is not Gold */
      if (goldState === "unknown") { resolveGold(); return false; }
      showWall("pay");
      return false;
    }
    if (goldState === "unknown") { resolveGold(); return true; }  /* benefit of the doubt; the tick resolves Gold */
    return true;
  }
  /* when a tap was held only because Gold was still checking, watch
     for the answer and honour the tap if it lands on Gold */
  function retryWhenGold(orig, self, args) {
    var tries = 0;
    var iv = setInterval(function () {
      resolveGold();
      if (goldState === "gold") { clearInterval(iv); try { orig.apply(self, args); } catch (e) {} }
      else if (goldState === "free") { clearInterval(iv); showWall("pay"); }
      else if (++tries > 24) { clearInterval(iv); showWall("pay"); }
    }, 150);
  }

  /* ---------------- wrap the player ---------------- */
  var wrapped = false;
  function wrapPlayer() {
    var A = window.TSB_AUDIO;
    if (!A || wrapped) return;
    wrapped = true;
    ["playBook", "playDoc", "playFeed", "playOriginal", "playAudiobook", "resume"].forEach(function (name) {
      var orig = A[name];
      if (typeof orig !== "function") return;
      A[name] = function () {
        if (gate(targetKeyFor(name, arguments))) return orig.apply(A, arguments);
        if (goldState === "unknown" && signedIn()) retryWhenGold(orig, A, arguments);
        return;
      };
    });
    var origToggle = A.toggle;
    if (typeof origToggle === "function") {
      A.toggle = function () {
        var st = null;
        try { st = A.state(); } catch (e) {}
        if (st && st.playing) return origToggle.apply(A, arguments);   /* pausing is always allowed */
        if (gate()) return origToggle.apply(A, arguments);
        if (goldState === "unknown" && signedIn()) retryWhenGold(origToggle, A, arguments);
        return;
      };
    }
    /* buttons inside the player that call the engine directly are
       covered by the tick below: sound that starts without passing
       the gate is paused within a second and the wall explains. */
  }

  /* ------------- the tick: count a title when it sounds ------------- */
  function tick() {
    var A = window.TSB_AUDIO;
    if (!A) return;
    var st = null;
    try { st = A.state(); } catch (e) {}
    if (!st || !st.playing) return;
    if (!signedIn()) {
      try { A.toggle(); } catch (e) {}
      showWall("signin");
      return;
    }
    if (goldState !== "free") return;   /* gold or still checking: never count */
    var key = titleKey(st);
    if (!key) return;
    var L = ledger();
    if (!L.t0) {
      /* the 3-day trial starts the first time sound actually plays */
      L.t0 = Date.now();
      L.titles[key] = L.t0;
      saveLedger(L);
      paintBar();
      return;
    }
    if (L.titles[key]) return;
    L.titles[key] = Date.now();
    saveLedger(L);
    if (!trialActive(L)) {
      try { A.toggle(); } catch (e2) {}
      showWall("pay");
      return;
    }
    paintBar();
  }

  function boot() {
    resolveGold();
    pullRemote();
    var tries = 0;
    var iv = setInterval(function () {
      wrapPlayer();
      if (wrapped || ++tries > 40) clearInterval(iv);
    }, 250);
    setInterval(tick, 1000);
    setInterval(function () { paintBar(); }, 30000);
    setInterval(resolveGold, 60000);
    paintBar();
    try { window.addEventListener("tsb:auth", function () { pulled = false; pullRemote(); resolveGold(); paintBar(); }); } catch (e) {}
    try { window.addEventListener("tsb:gold-on", function () { goldState = "gold"; paintBar(); }); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.TSB_METER = {
    signedIn: signedIn,
    isGold: function () { return goldState === "gold"; },
    goldState: function () { return goldState; },
    remainingTitles: remainingTitles,
    trialDaysLeft: function () { return trialDaysLeft(ledger()); },
    trialActive: function () { return trialActive(ledger()); },
    titlesUsed: function () { return usedOf(ledger()); },
    cap: function () { return capOf(ledger()); },
    /* title-based since 431; kept names answer in titles now */
    remaining: remainingTitles,
    used: function () { return usedOf(ledger()); },
    allowance: function () { return capOf(ledger()); },
    claimExtension: claimExtension,
    paintBar: paintBar,
    gate: gate,
    showWall: showWall,
    weekId: weekId,
    _ledger: ledger
  };
})();
