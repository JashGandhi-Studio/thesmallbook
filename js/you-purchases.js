/* You > Purchases: every cheat-sheet you made is saved here.
   The list lives in localStorage under "tsb_sheets", so it survives
   refreshes and follows the same browser profile across sign-ins.
   (Server-side sync across devices needs a Supabase table; this is local.) */
(function () {
  "use strict";
  var HOST_ID = "tsbPurchases";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function list() {
    try {
      var a = JSON.parse(localStorage.getItem("tsb_sheets") || "[]");
      return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === "object"; }) : [];
    } catch (e) { return []; }
  }
  function when(ts) {
    try { return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
    catch (e) { return ""; }
  }
  function paint() {
    var main = document.getElementById("filmYou") || document.querySelector("main");
    if (!main) return;
    var old = document.getElementById(HOST_ID);
    if (old) old.remove();
    var rows = list();
    if (!rows.length) return;
    var sec = document.createElement("section");
    sec.id = HOST_ID;
    sec.setAttribute("aria-label", "Your cheat-sheets");
    sec.innerHTML =
      '<style>' +
      '#' + HOST_ID + '{max-width:760px;margin:18px auto 26px;padding:0 16px;font-family:"Space Grotesk",system-ui,sans-serif;color:#17110b}' +
      '#' + HOST_ID + ' .yp-card{background:#f7f2e7;border:1.5px solid rgba(23,17,11,.14);border-radius:22px;padding:20px 20px 14px;box-shadow:0 14px 34px -24px rgba(23,17,11,.45)}' +
      '#' + HOST_ID + ' h2{margin:0 0 4px;font:700 11px/1 "Space Grotesk",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a7a5c}' +
      '#' + HOST_ID + ' .yp-sub{margin:0 0 14px;font:400 22px/1.15 "Newsreader",Georgia,serif}' +
      '#' + HOST_ID + ' ul{list-style:none;margin:0;padding:0}' +
      '#' + HOST_ID + ' li{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid rgba(23,17,11,.1)}' +
      '#' + HOST_ID + ' li b{display:block;font:600 14.5px/1.3 "Space Grotesk",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#' + HOST_ID + ' li small{display:block;margin-top:3px;font:500 11.5px/1 "Space Grotesk",sans-serif;color:#6e6658}' +
      '#' + HOST_ID + ' .yp-t{flex:1;min-width:0}' +
      '#' + HOST_ID + ' a{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 16px;border-radius:999px;background:#17110b;color:#fff9ec;text-decoration:none;font:600 12.5px/1 "Space Grotesk",sans-serif}' +
      '#' + HOST_ID + ' a:active{transform:scale(.96)}' +
      '@media (max-width:560px){#' + HOST_ID + '{padding:0 12px}#' + HOST_ID + ' .yp-card{padding:16px 14px 10px;border-radius:18px}}' +
      '@media (prefers-reduced-motion: reduce){#' + HOST_ID + ' a{transition:none}}' +
      '</style>' +
      '<div class="yp-card">' +
        '<h2>You · Purchases</h2>' +
        '<p class="yp-sub">Your cheat-sheets</p>' +
        '<ul>' +
        rows.slice(0, 12).map(function (r, i) {
          var id = esc(r.id || "");
          var href = id ? "book.html?id=" + encodeURIComponent(String(r.id)) : "books.html";
          return '<li><span class="yp-t"><b>' + esc(r.title || "Cheat-sheet") + '</b><small>' + esc(when(r.at)) + '</small></span>' +
            '<a href="' + href + '" aria-label="Open ' + esc(r.title || "cheat-sheet") + '">Open</a></li>';
        }).join("") +
        '</ul>' +
      '</div>';
    main.appendChild(sec);
  }
  function boot() {
    paint();
    /* film view repaints its own children; keep the card alive */
    var main = document.getElementById("filmYou") || document.querySelector("main");
    if (main && "MutationObserver" in window) {
      var queued = false;
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        setTimeout(function () { queued = false; if (!document.getElementById(HOST_ID)) paint(); }, 300);
      }).observe(main, { childList: true });
    }
    window.addEventListener("storage", function (e) { if (e.key === "tsb_sheets") paint(); });
    document.addEventListener("tsb:sheet-made", paint);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
