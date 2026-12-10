/* ============================================================
   THESMALLBOOK · LISTEN METER (listen-meter.js) · v429
   The deal, in plain words:
   • Reading is free forever. Listening asks you to sign in, so
     your minutes belong to your account, not to one phone.
   • A signed-in reader gets 10 free minutes of listening every
     week, plus one 5-minute extension they can claim when the
     10 run out (15 minutes a week, total, resets Monday).
   • The meter counts ONLY seconds when sound is actually
     playing. Pressing play and walking away from a paused
     player costs nothing; a player left open costs nothing.
   • Gold (₹99 for 30 days) listens without a meter, on every
     device. Checkout is goldpay.js - UPI with the 12-digit
     reference (UTR) claim, verified on the server.
   The meter is a fairness gate, not a vault: it lives on the
   device (per account key). Gold itself stays server-verified
   exactly as before; nothing here can mint Gold.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_METER) return;

  var BASE_SEC = 600;        /* 10 free minutes a week */
  var EXT_SEC = 300;         /* one claimable 5-minute extension */
  var KEY = "tsb_listen_meter_v429";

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
  function ledger() {
    var k = KEY + "::" + uid();
    var w = weekId();
    var L = lsGet(k, null);
    if (!L || L.w !== w) { L = { w: w, used: 0, ext: false }; lsSet(k, L); }
    return L;
  }
  function allowance(L) { return BASE_SEC + (L.ext ? EXT_SEC : 0); }
  function remaining() {
    if (goldState === "gold") return Infinity;
    var L = ledger();
    return Math.max(0, allowance(L) - L.used);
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
  function mins(sec) { return Math.max(0, Math.ceil(sec / 60)); }
  function rootHref(file) {
    var s = document.querySelector('script[src*="js/audioplayer.js"]');
    if (!s) return file;
    return s.getAttribute("src").replace(/js\/audioplayer\.js.*$/, file);
  }

  function showWall(kind) {
    if (sheet) return;
    css();
    var L = ledger();
    var left = remaining();
    sheet = document.createElement("div");
    sheet.className = "lm";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    var kit = '<a class="lm-kit" href="' + esc(rootHref("kit.html")) + '"><i aria-hidden="true">🕵️</i><span><b>Prefer clues on paper?</b><span>The Case 002 Kit - the full case in an envelope at your door, ₹129.</span></span></a>';
    var html = '<button type="button" class="lm-x" data-lm="close" aria-label="Close">✕</button>';
    if (kind === "signin") {
      html += '<p class="lm__k">Listen</p><h2 class="lm__h">Sign in to press play</h2>' +
        '<p class="lm__p">Reading every book here stays free, signed in or not. Listening asks for a sign-in so your free minutes - and Gold, if you ever take it - belong to <b>you</b>, on every phone you use.</p>' +
        '<div class="lm__stack"><button type="button" class="lm__b" data-lm="signin">Sign in - it takes a minute</button>' +
        '<button type="button" class="lm__b lm__b--ghost" data-lm="close">Keep reading instead</button></div>' + kit;
    } else {
      var pct = Math.min(100, Math.round((L.used / Math.max(1, allowance(L))) * 100));
      html += '<p class="lm__k">Your free listening</p><h2 class="lm__h">' + (left > 0 ? "That is this week's free listening done" : "That is this week's free listening done") + '</h2>' +
        '<p class="lm__p">You get 10 free minutes of listening a week, counted only while sound is actually playing. Gold removes the meter entirely - every book, every voice, every device.</p>' +
        '<div class="lm__meter"><div class="lm__bar"><i style="width:' + pct + '%"></i></div><div class="lm__lab"><span>' + mins(L.used) + ' of ' + mins(allowance(L)) + ' min used</span><span>Resets Monday</span></div></div>' +
        '<div class="lm__stack"><button type="button" class="lm__b" data-lm="gold">Go Gold - ₹99 for 30 days</button>' +
        (L.ext ? "" : '<button type="button" class="lm__b lm__b--ghost" data-lm="ext">Give me 5 more minutes (free)</button>') +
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
        toast("Five more minutes, on us. They are yours until Monday.");
      }
    });
  }
  function claimExtension() {
    var k = KEY + "::" + uid();
    var L = ledger();
    if (!L.ext) { L.ext = true; lsSet(k, L); }
    return remaining();
  }

  /* ---------------- the gate ---------------- */
  function gate() {
    /* returns true when playback may start */
    if (!signedIn()) { showWall("signin"); return false; }
    if (goldState === "gold") return true;
    if (goldState === "unknown") {
      /* do not punish a Gold member for a slow check: give Gold
         a moment, then decide. Playback callers treat a delayed
         answer as "try again" - the dock tap just works on the
         second press if the answer was still travelling. */
      resolveGold();
      if (goldState === "gold") return true;
      if (goldState === "unknown") return true;   /* benefit of the doubt, once */
    }
    if (remaining() <= 0) { showWall("pay"); return false; }
    return true;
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
        if (!gate()) return;
        return orig.apply(A, arguments);
      };
    });
    var origToggle = A.toggle;
    if (typeof origToggle === "function") {
      A.toggle = function () {
        var st = null;
        try { st = A.state(); } catch (e) {}
        if (st && st.playing) return origToggle.apply(A, arguments);   /* pausing is always allowed */
        if (!gate()) return;
        return origToggle.apply(A, arguments);
      };
    }
    /* buttons inside the player that call the engine directly are
       covered by the tick below: sound that starts without passing
       the gate is paused within a second and the wall explains. */
  }

  /* ---------------- the tick: count only real sound ---------------- */
  var warned = false;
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
    var k = KEY + "::" + uid();
    var L = ledger();
    L.used += 1;
    lsSet(k, L);
    var left = allowance(L) - L.used;
    if (left === 60 && !warned) { warned = true; toast("One minute of free listening left this week. Gold removes the meter - ₹99 for 30 days."); }
    if (left <= 0) {
      try { A.toggle(); } catch (e) {}
      showWall("pay");
    }
  }

  function boot() {
    resolveGold();
    var tries = 0;
    var iv = setInterval(function () {
      wrapPlayer();
      if (wrapped || ++tries > 40) clearInterval(iv);
    }, 250);
    setInterval(tick, 1000);
    setInterval(resolveGold, 60000);
    try { window.addEventListener("tsb:auth", function () { resolveGold(); }); } catch (e) {}
    try { window.addEventListener("tsb:gold-on", function () { goldState = "gold"; }); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.TSB_METER = {
    signedIn: signedIn,
    isGold: function () { return goldState === "gold"; },
    goldState: function () { return goldState; },
    remaining: remaining,
    used: function () { return ledger().used; },
    allowance: function () { return allowance(ledger()); },
    claimExtension: claimExtension,
    gate: gate,
    showWall: showWall,
    weekId: weekId,
    _ledger: ledger
  };
})();
