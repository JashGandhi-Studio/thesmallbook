/* ============================================================
   THESMALLBOOK · THE FRONT DOOR (deepgate.js) · v431
   For readers who arrive from a search engine, the deal is:
   • The book you landed on is yours. Read it fully, free -
     the summary, the interactive breakdown, all of it.
   • Wander further - another book, the shelves, the next
     button - and we ask you to sign in. Signing in is free
     and takes a minute; no card, nothing hidden. Then the
     whole library opens and stays open.
   Signed-in and onboarded readers never see this door, and
   search engines never do either: this is a JavaScript
   overlay, the page underneath stays exactly as published.
   Trust and till pages (About, Legal, the Kit, Gold, Ask)
   are never gated - a reader can always check who we are
   and what things cost before signing anything.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_DEEPGATE) return;
  window.TSB_DEEPGATE = true;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function signedIn() {
    try {
      var s = JSON.parse(lsGet("tsb_auth_session") || "null");
      return !!(s && s.user && (s.user.id || s.user.email));
    } catch (e) { return false; }
  }
  if (signedIn() || lsGet("tsb_onboarded") === "true") {
    try { localStorage.removeItem("tsb_entry431"); } catch (e) {}
    return;
  }

  function slugOf(url) {
    var p = url.pathname;
    var m = p.match(/\/books\/([a-z0-9-]+)\.html$/) || p.match(/\/lang\/[a-z-]+\/books\/([a-z0-9-]+)\.html$/i);
    if (m) return m[1] === "index" ? "__shelf__" : m[1];
    if (/\/(book|reader)\.html$/.test(p)) {
      return url.searchParams.get("id") || url.searchParams.get("book") || "__shelf__";
    }
    return null;
  }
  var EXEMPT = /\/(index|home|login|legal|about|kit|gold|chat|casefile|graveyard|store|you|settings|profile|dm|notifications|stories|story|review|notes|scan|random|deepdive|podcasts|kids|ask|quotes|write|audio|reader)\.html$/;
  function isExempt(pathname) { return EXEMPT.test(pathname); }

  var here = null;
  try { here = slugOf(new URL(location.href)); } catch (e) {}

  var entry = null;
  try { entry = JSON.parse(lsGet("tsb_entry431") || "null"); } catch (e) {}

  /* remember a fresh arrival from outside (search, a shared link):
     even if they land on a shelf index first, the first book they
     open is the free one - the door arms there, not before. */
  var ref = document.referrer || "", sameHost = false;
  try { sameHost = !!ref && new URL(ref).host === location.host; } catch (e) {}
  var fromOutside = false;
  try {
    if (!sameHost) { sessionStorage.setItem("tsb_ext431", "1"); fromOutside = true; }
    else if (sessionStorage.getItem("tsb_ext431")) fromOutside = true;
  } catch (e) { fromOutside = !sameHost; }

  /* arm on a fresh landing from outside (search, a shared link) */
  if (here && here !== "__shelf__" && !entry) {
    if (fromOutside) {
      var title = "";
      try {
        var h1 = document.querySelector("h1");
        title = h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 70) : "";
      } catch (e) {}
      entry = { book: here, title: title, ts: Date.now() };
      try { localStorage.setItem("tsb_entry431", JSON.stringify(entry)); } catch (e) {}
    }
  }
  /* v432: the front door is for books only. The home app, the case files,
     the graveyard and marketing pages are never gated. */
  if (here === null || isExempt(location.pathname)) return;
  if (!entry) return;
  if (here && here === entry.book) return;          /* your free book */

  var shown = false;
  function css() {
    if (document.getElementById("dg-css")) return;
    var st = document.createElement("style");
    st.id = "dg-css";
    st.textContent =
      ".dg{position:fixed;inset:0;z-index:100005;display:flex;align-items:flex-end;justify-content:center;background:rgba(22,19,15,.48);-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px);opacity:0;transition:opacity .25s}" +
      ".dg.on{opacity:1}.dg__card{position:relative;width:100%;max-width:460px;max-height:92dvh;overflow-y:auto;background:#FBF8F1;color:#16130F;border-radius:28px 28px 0 0;padding:26px 22px calc(24px + env(safe-area-inset-bottom));transform:translateY(40px);transition:transform .45s cubic-bezier(.16,1,.3,1);text-align:center;font-family:'Space Grotesk',system-ui,sans-serif;box-sizing:border-box}" +
      ".dg.on .dg__card{transform:none}.dg__k{margin:0 0 6px;font:700 11px/1.2 'Space Grotesk',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8A5A00}" +
      ".dg__h{margin:0;font:500 27px/1.15 Newsreader,Georgia,serif;letter-spacing:-.01em}.dg__p{margin:9px auto 0;max-width:350px;font:400 14.5px/1.55 'Space Grotesk',system-ui,sans-serif;color:#6E6658}" +
      ".dg__stack{display:grid;gap:10px;margin-top:20px}.dg__b{min-height:52px;padding:10px 12px;border-radius:16px;border:0;font:700 15px 'Space Grotesk',sans-serif;cursor:pointer;background:#FFC800;color:#16130F;width:100%}" +
      ".dg__b--ghost{background:transparent;border:1.5px solid #ECE5D6}" +
      ".dg-kit{margin-top:18px;padding:13px 14px;border-radius:18px;background:#16130F;color:#F4EFE6;text-align:left;display:flex;gap:12px;align-items:center;text-decoration:none}" +
      ".dg-kit b{display:block;font:700 14px 'Space Grotesk',sans-serif}.dg-kit span{font:400 12.5px/1.4 'Space Grotesk',sans-serif;color:#C9C2B2}.dg-kit i{font-style:normal;font-size:22px}" +
      "html.dark .dg__card{background:#1B1814;color:#F3EDE2}html.dark .dg__p{color:#ABA293}html.dark .dg__b--ghost{color:#F3EDE2;border-color:#3A332A}";
    document.head.appendChild(st);
  }
  function assetRoot() {
    var s = document.querySelector('script[src*="js/deepgate.js"]');
    var href = s ? s.getAttribute("src") : "";
    try {
      return new URL(href, location.href).pathname.replace(/js\/deepgate\.js.*$/, "");
    } catch (e) {
      return href.replace(/js\/deepgate\.js.*$/, "");
    }
  }
  function rootHref(file) {
    return assetRoot() + file;
  }
  function bookHref(slug) {
    return assetRoot() + "books/" + slug + ".html";
  }
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function showSheet() {
    if (shown) return;
    shown = true;
    css();
    var el = document.createElement("div");
    el.className = "dg";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    var name = entry.title || "that book";
    el.innerHTML = '<div class="dg__card">' +
      '<p class="dg__k">Enjoyed it?</p>' +
      '<h2 class="dg__h">“' + esc(name) + '” is yours. The shelf asks one thing.</h2>' +
      '<p class="dg__p">Sign in — <b>it’s free and takes a minute</b> — and the whole library opens: every book, the rules, the graves, your shelf on every phone. Reading stays free after that; listening has a fair free allowance. No card, nothing hidden.</p>' +
      '<div class="dg__stack">' +
      '<button type="button" class="dg__b" data-dg="signin">Sign in — it’s free</button>' +
      '<button type="button" class="dg__b dg__b--ghost" data-dg="back">← Back to “' + esc(name) + '”</button>' +
      "</div>" +
      '<a class="dg-kit" href="' + esc(rootHref("kit.html")) + '"><i aria-hidden="true">🕵️</i><span><b>Love a mystery?</b><span>The Case File Kits — two sealed investigations on paper, from ₹129. The PDF lands the same night you order.</span></span></a>' +
      "</div>";
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add("on"); });
    el.addEventListener("click", function (e) {
      var t = e.target.closest("[data-dg]");
      if (!t) return;
      var act = t.getAttribute("data-dg");
      if (act === "signin") {
        try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search + location.hash); } catch (e2) {}
        location.href = rootHref("login.html");
      } else if (act === "back") {
        location.href = bookHref(entry.book);
      }
    });
  }

  /* you have wandered onto another book or a shelf: the door */
  if (here !== entry.book) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(showSheet, 350); });
    else setTimeout(showSheet, 350);
  }

  /* and any tap that would take you further meets it first */
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var href = a.getAttribute("href");
    if (!href || /^(#|mailto:|tel:|javascript:)/.test(href)) return;
    var url;
    try { url = new URL(href, location.href); } catch (_) { return; }
    if (url.host !== location.host) return;
    if (!/\.html$/.test(url.pathname) && url.pathname !== "/" && !url.pathname.endsWith("/")) return;
    if (isExempt(url.pathname)) return;
    var target = null;
    try { target = slugOf(url); } catch (_) {}
    if (target === null) return;                     /* never gate non-book links */
    if (target === entry.book) return;
    e.preventDefault();
    e.stopPropagation();
    showSheet();
  }, true);
})();
