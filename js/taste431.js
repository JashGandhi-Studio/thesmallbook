/* ============================================================
   THESMALLBOOK · TASTE (taste431.js) · v431
   The app remembers what you read, search, ask and listen to,
   so your shelf, your daily quote and your Ask suggestions fit
   you instead of fitting everyone. The honest shape of it:
   • The memory lives on this device (localStorage). Nothing
     is sent anywhere for guests.
   • If you sign in, the same memory is mirrored into your
     account (Supabase user metadata) so it follows you to
     your other phone - merged, never overwritten.
   • It is never sold, rented or shared with advertisers.
     There are no third-party trackers here.
   Suggestions pick deterministically per person per day
   (seeded by you + today), so your Tuesday quote is yours,
   not the whole world's.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_TASTE431) return;

  var KEY = "tsb_taste_v431";
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function deviceId() {
    try {
      var id = localStorage.getItem("tsb_device_id");
      if (!id) {
        id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        localStorage.setItem("tsb_device_id", id);
      }
      return id;
    } catch (e) { return "device"; }
  }
  function authUser() {
    var s = lsGet("tsb_auth_session", null);
    return s && s.user && (s.user.id || s.user.email) ? s.user : null;
  }
  function userKey() {
    var u = authUser();
    return u ? "u:" + String(u.id || u.email) : deviceId();
  }

  var T = (function load() {
    var t = lsGet(KEY, null);
    if (!t || typeof t !== "object") t = { searches: [], listens: {}, asks: [], saved: [] };
    if (!Array.isArray(t.searches)) t.searches = [];
    if (!t.listens || typeof t.listens !== "object") t.listens = {};
    if (!Array.isArray(t.asks)) t.asks = [];
    if (!Array.isArray(t.saved)) t.saved = [];
    /* absorb the Listen room's own recent-search memory */
    var rec = lsGet("tsb_search_recent_v430", []);
    if (Array.isArray(rec)) rec.forEach(function (q) {
      if (q && t.searches.indexOf(q) === -1) t.searches.push(q);
    });
    t.searches = t.searches.slice(-20);
    return t;
  })();

  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function dayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  /* deterministic per-person daily pick: same person, same day,
     same answer; different person (or tomorrow), a different one */
  function pickDaily(pool, n, salt) {
    if (!pool || !pool.length) return [];
    var seed = fnv(dayStr() + "|" + userKey() + "|" + (salt || ""));
    var idx = pool.map(function (_, i) { return i; });
    for (var i = idx.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      var j = seed % (i + 1), t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx.slice(0, Math.min(n, pool.length)).map(function (i) { return pool[i]; });
  }

  /* -------- the account mirror (same pattern as the meter) -------- */
  function sbBase() {
    var C = window.TSB_CONFIG || {};
    return C.SUPABASE_URL && C.SUPABASE_ANON_KEY ? { u: C.SUPABASE_URL, k: C.SUPABASE_ANON_KEY } : null;
  }
  function sbToken() {
    var s = lsGet("tsb_auth_session", null);
    return s && s.access_token ? s.access_token : null;
  }
  var pushT = null;
  function persist() {
    lsSet(KEY, T);
    var b = sbBase(), tok = sbToken();
    if (!b || !tok) return;
    clearTimeout(pushT);
    pushT = setTimeout(function () {
      try {
        fetch(b.u + "/auth/v1/user", {
          method: "PUT",
          headers: { apikey: b.k, Authorization: "Bearer " + tok, "Content-Type": "application/json" },
          body: JSON.stringify({ data: { tsb_taste431: T } })
        }).catch(function () {});
      } catch (e) {}
    }, 900);
  }
  var pulled = false;
  function pullRemote() {
    var b = sbBase(), tok = sbToken();
    if (!b || !tok || pulled) return;
    pulled = true;
    try {
      fetch(b.u + "/auth/v1/user", { headers: { apikey: b.k, Authorization: "Bearer " + tok } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var m = j && j.user_metadata && j.user_metadata.tsb_taste431;
          if (!m) return;
          var changed = false;
          (m.searches || []).forEach(function (q) { if (q && T.searches.indexOf(q) === -1) { T.searches.push(q); changed = true; } });
          Object.keys(m.listens || {}).forEach(function (k) {
            if ((m.listens[k] || 0) > (T.listens[k] || 0)) { T.listens[k] = m.listens[k]; changed = true; }
          });
          (m.asks || []).forEach(function (a) { if (a && T.asks.indexOf(a) === -1) { T.asks.push(a); changed = true; } });
          (m.saved || []).forEach(function (a) { if (a && T.saved.indexOf(a) === -1) { T.saved.push(a); changed = true; } });
          T.searches = T.searches.slice(-20); T.asks = T.asks.slice(-30); T.saved = T.saved.slice(-100);
          if (changed) persist();
        }).catch(function () {});
    } catch (e) {}
  }

  function note(kind, val) {
    if (!val) return;
    if (kind === "search") {
      val = String(val).trim().toLowerCase();
      if (!val) return;
      T.searches = T.searches.filter(function (q) { return q !== val; });
      T.searches.push(val); T.searches = T.searches.slice(-20);
    } else if (kind === "listen") {
      T.listens[val] = (T.listens[val] || 0) + 1;
    } else if (kind === "ask") {
      val = String(val).trim();
      if (!val) return;
      T.asks.push(val); T.asks = T.asks.slice(-30);
    } else if (kind === "save") {
      if (T.saved.indexOf(val) === -1) T.saved.push(val);
    } else { return; }
    persist();
  }

  /* categories this reader actually spends time on */
  function topCats(limit) {
    var counts = {};
    try {
      var books = window.BOOKS || [];
      var byId = {};
      books.forEach(function (b) { byId[b.id] = b; });
      Object.keys(T.listens).forEach(function (id) {
        var b = byId[id];
        if (b && b.category) counts[b.category] = (counts[b.category] || 0) + (T.listens[id] || 1);
      });
      T.saved.forEach(function (id) {
        var b = byId[id];
        if (b && b.category) counts[b.category] = (counts[b.category] || 0) + 1;
      });
    } catch (e) {}
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, limit || 3);
  }

  /* count real book listening, only when sound is playing */
  var lastKey = null;
  setInterval(function () {
    var A = window.TSB_AUDIO;
    if (!A || !A.state) return;
    var st = null;
    try { st = A.state(); } catch (e) { return; }
    if (st && st.playing && st.type === "book" && st.bookId && lastKey !== st.bookId) {
      lastKey = st.bookId;
      note("listen", st.bookId);
    }
  }, 4000);

  if (authUser()) pullRemote();
  try {
    window.addEventListener("tsb:auth", function () { pulled = false; pullRemote(); });
  } catch (e) {}

  window.TSB_TASTE431 = {
    note: note,
    data: function () { return T; },
    userKey: userKey,
    deviceId: deviceId,
    topCats: topCats,
    pickDaily: pickDaily,
    dayStr: dayStr,
    hash: fnv
  };
})();
