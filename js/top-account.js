/* ============================================================
   THESMALLBOOK · TOP ACCOUNT ORB (top-account.js) · v439
   One profile icon in the top-right corner of every app page.
   Signed out: a person icon that opens login.html.
   Signed in: the reader's avatar (or initial) that opens you.html.
   It replaces the old text chip so the corner is always clear.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_ACCOUNT_ORB) return;
  window.TSB_ACCOUNT_ORB = true;
  var path = (location.pathname.split("/").pop() || "").toLowerCase();
  if (path === "login.html") return;
  /* v440: the floating profile ball lives on the Listen tab and on static
     pages only. App tabs that already carry their own header controls hide it,
     so it never blocks notifications or page actions. Stories is excluded
     because the bell lives in that corner. */
  var ORB_HIDE = { "index.html":1,"home.html":1,"stories.html":1,"story.html":1,"you.html":1,"notes.html":1,"chat.html":1,"dm.html":1,"profile.html":1,"notifications.html":1,"commons.html":1,"write.html":1,"settings.html":1,"reader.html":1,"random.html":1,"gold.html":1,"store.html":1,"404.html":1 };
  if (ORB_HIDE[path]) return;
  /* works on root pages and on nested static pages (script src starts with /) */
  var ROOT = (function () {
    try {
      var sc = document.querySelector('script[src*="js/top-account.js"]');
      var src = (sc && sc.getAttribute("src")) || "";
      var i = src.indexOf("js/top-account.js");
      return i > 0 ? src.slice(0, i) : (i === 0 ? "/" : "");
    } catch (e) { return ""; }
  })();

  var PERSON = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4.5 21a7.5 7.5 0 0 1 15 0"></path></svg>';

  function css() {
    if (document.getElementById("tsb-orb-css")) return;
    var st = document.createElement("style");
    st.id = "tsb-orb-css";
    st.textContent =
      ".tsb-orb{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));right:12px;z-index:940;" +
      "width:44px;height:44px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;" +
      "background:#FFFDF8;color:#16130F;border:2px solid #16130F;box-shadow:0 3px 0 #16130F;" +
      "text-decoration:none;overflow:hidden;font:800 16px 'Space Grotesk',system-ui,sans-serif;" +
      "transition:transform .14s cubic-bezier(.2,.8,.2,1),box-shadow .14s cubic-bezier(.2,.8,.2,1);" +
      "-webkit-tap-highlight-color:transparent}" +
      ".tsb-orb:hover{transform:translate(-1px,-1px);box-shadow:0 4px 0 #16130F}" +
      ".tsb-orb:active{transform:translate(2px,2px);box-shadow:0 1px 0 #16130F}" +
      ".tsb-orb img{width:100%;height:100%;object-fit:cover;display:block}" +
      ".tsb-orb__dot{position:absolute;right:3px;bottom:3px;width:10px;height:10px;border-radius:50%;" +
      "background:#22a35a;border:2px solid #FFFDF8}" +
      "html.dark .tsb-orb{background:#1D1A15;color:#F4EFE6;border-color:#F4EFE6;box-shadow:0 3px 0 #F4EFE6}" +
      "html.dark .tsb-orb__dot{border-color:#1D1A15}" +
      "@media (min-width:900px){.tsb-orb{top:14px;right:16px;width:46px;height:46px}}" +
      /* v439: on static pages the orb lives inside the sticky header instead of
         floating over it. The header becomes a 3-column grid so the orb always
         has its own space and never covers the logo or the Start free button. */
      /* app pages keep the fixed orb, so the nav reserves a right-hand lane for it */
      "html.tsb-has-orb body:not(:has(> .seopage)) .nav{padding-right:max(64px,calc(env(safe-area-inset-right,0px) + 64px)) !important;}" +
      /* top bars with their own right-side control: reserve the same lane */
      "html.tsb-has-orb .cf-top{padding-right:64px;}" +
      "html.tsb-has-orb .qw-head{padding-right:70px;}" +
      "html.tsb-has-orb .rm-header{padding-right:70px;}" +
      "html.tsb-has-orb .k-exit{margin-right:56px;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .logo{grid-column:1;grid-row:1;min-width:0;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .pseo-navlinks{grid-column:2;grid-row:1;justify-self:end;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .tsb-orb{position:static;grid-column:3;grid-row:1;justify-self:end;margin:0;flex:none;}" +
      "@media (max-width:760px){" +
      "html.tsb-has-orb body:has(> .seopage) .nav{grid-template-columns:minmax(0,1fr) auto;gap:10px 12px;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .pseo-navlinks{grid-column:1 / -1;grid-row:2;justify-self:stretch;margin-left:0;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .tsb-orb{grid-column:2;grid-row:1;}" +
      "}" +
      "@media (max-width:380px){" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .logo{font-size:1.05rem;gap:8px;}" +
      "html.tsb-has-orb body:has(> .seopage) .nav > .logo .logo__mark{width:38px;height:38px;}" +
      "}";
    document.head.appendChild(st);
  }

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("tsb_auth_session") || "null");
      if (s && s.user) return s.user;
    } catch (e) {}
    try { if (window.TSB_AUTH && TSB_AUTH.user && TSB_AUTH.user()) return TSB_AUTH.user(); } catch (e2) {}
    return null;
  }
  function nameOf(u) {
    try {
      var md = (u && u.user_metadata) || {};
      return String(md.full_name || md.name || md.username || (u && u.email ? u.email.split("@")[0] : "") || "").trim();
    } catch (e) { return ""; }
  }
  function avatarOf(u) {
    var md = (u && u.user_metadata) || {};
    var av = md.avatar_url || "";
    if (!av) {
      try {
        var raw = localStorage.getItem("tsb_avatar_url") || "";
        if (raw) { try { av = JSON.parse(raw); } catch (eP) { av = raw; } }
      } catch (e) {}
    }
    return String(av || "");
  }
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]); }); }

  /* Skip the orb when the page already has an account/profile control. */
  function hasAccountControl() {
    try {
      var slots = document.querySelectorAll("#tsb-nav-auth, [data-nav-auth]");
      for (var s = 0; s < slots.length; s++) {
        var cs = getComputedStyle(slots[s]);
        if (cs.display !== "none" && cs.visibility !== "hidden" && slots[s].getClientRects().length) return true;
      }
      var links = document.querySelectorAll("header a, nav a, header button, nav button, .site-head a, .accbar a, .accbar button");
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        var r = a.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.bottom < 0 || r.top > 130) continue;
        var href = (a.getAttribute("href") || "").toLowerCase();
        var tag = ((a.className && String(a.className)) || "") + " " + (a.id || "") + " " + (a.getAttribute("aria-label") || "") + " " + (a.getAttribute("title") || "");
        var isAcct = /(^|[\/?#])(login|you|profile|account)(\.html)?($|[?#])/.test(href);
        if (isAcct && /login|log in|you|profile|account|avatar|auth|icon/i.test(tag)) return true;
      }
    } catch (e) {}
    return false;
  }

  function render() {
    css();
    if (path === "you.html" || path === "profile.html") return;
    /* v442: if the page carries a login/profile slot at all, the floating ball
       never renders. That covers login.html, app pages, static pages with
       #tsb-nav-auth or [data-nav-auth], even when the slot is empty or hidden.
       The ball shows only on pages with no profile or login slot at all. */
    var slot = document.getElementById("tsb-nav-auth") || document.querySelector("[data-nav-auth]");
    if (slot || hasAccountControl()) {
      var stale = document.getElementById("tsbOrb");
      if (stale) stale.remove();
      try { document.documentElement.classList.remove("tsb-has-orb"); } catch (eC) {}
      return;
    }
    try { document.documentElement.classList.add("tsb-has-orb"); } catch (e) {}
    var el = document.getElementById("tsbOrb");
    if (!el) {
      el = document.createElement("a");
      el.id = "tsbOrb";
      el.className = "tsb-orb";
      var staticNav = document.querySelector(".seopage") ? document.querySelector(".nav") : null;
      if (staticNav && !staticNav.getClientRects().length) staticNav = null;
      if (staticNav) staticNav.appendChild(el);
      else document.body.appendChild(el);
    }
    var u = session();
    var nm = nameOf(u);
    var av = avatarOf(u);
    var initial = (nm || "U").trim().slice(0, 1).toUpperCase();
    if (u) {
      el.href = ROOT + "you.html";
      el.title = nm ? ("Your profile · " + nm) : "Your profile";
      el.setAttribute("aria-label", nm ? ("Open your profile, " + nm) : "Open your profile");
      var inner = "";
      if (av) {
        inner = '<img src="' + esc(av) + '" alt="" onerror="this.style.display=\'none\';this.parentNode.insertAdjacentHTML(\'afterbegin\',\'' + initial + '\')">';
      } else inner = "<span>" + esc(initial) + "</span>";
      el.innerHTML = inner + '<i class="tsb-orb__dot" aria-hidden="true"></i>';
    } else {
      el.href = ROOT + "login.html";
      el.title = "Log in";
      el.setAttribute("aria-label", "Log in");
      el.innerHTML = PERSON;
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
  /* auth.js can paint its LOG IN chip after this script runs; check once more
     after load so the ball is removed when a real account control appears. */
  try { window.addEventListener("load", function () { setTimeout(render, 350); }); } catch (eL) {}
  try { window.addEventListener("tsb:auth", render); } catch (e) {}
  try { window.addEventListener("storage", function (ev) { if (!ev.key || ev.key === "tsb_auth_session" || ev.key === "tsb_avatar_url") render(); }); } catch (e2) {}
})();
