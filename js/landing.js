/* ============================================================
   TheSmallBook v432 · LANDING
   Small behaviour for the first screen:
   - reveal sections as they scroll into view
   - Enter the app buttons remember the choice and start the app
   - deep links (#library) skip straight into the app
   - the fixed bottom bar stays hidden while the landing is on screen
   ============================================================ */
(function () {
  "use strict";
  var root = document.documentElement;
  var landing = document.getElementById("tsbLanding");
  if (!landing) return;

  var reduce = false;
  try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}

  /* ---------- reveal on scroll ---------- */
  var items = landing.querySelectorAll(".ld-reveal");
  if (reduce || typeof IntersectionObserver === "undefined") {
    for (var i = 0; i < items.length; i++) items[i].classList.add("in");
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    for (var j = 0; j < items.length; j++) io.observe(items[j]);
  }

  /* ---------- hide the app bar while the landing is visible ---------- */
  function setTop(on) {
    root.classList.toggle("tsb-home-top", !!on);
    var bar = document.getElementById("tsbBar");
    if (bar) { bar.style.visibility = on ? "hidden" : ""; bar.style.pointerEvents = on ? "none" : ""; }
    var pr = document.getElementById("ldProgress");
    if (pr && !on) pr.style.width = "0%";
  }
  setTop(true);

  /* ---------- reading progress line across the landing ---------- */
  var progEl = document.getElementById("ldProgress");
  var progRaf = 0;
  function paintProgress() {
    progRaf = 0;
    if (!progEl) return;
    var r = landing.getBoundingClientRect();
    var total = Math.max(1, r.height - window.innerHeight);
    var done = Math.min(1, Math.max(0, -r.top / total));
    progEl.style.width = (done * 100).toFixed(1) + "%";
  }
  if (progEl) {
    window.addEventListener("scroll", function () {
      if (!progRaf) progRaf = requestAnimationFrame(paintProgress);
    }, { passive: true });
    window.addEventListener("resize", paintProgress, { passive: true });
    paintProgress();
  }
  if (typeof IntersectionObserver !== "undefined") {
    var barIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { setTop(en.isIntersecting); });
    }, { threshold: 0.04 });
    barIo.observe(landing);
  } else {
    window.addEventListener("scroll", function () {
      var r = landing.getBoundingClientRect();
      setTop(r.bottom > window.innerHeight * 0.25);
    }, { passive: true });
  }

  /* ---------- enter the app ---------- */
  function alreadySetUp() {
    try {
      if (JSON.parse(localStorage.getItem("tsb_onboarded") || "false") === true) return true;
      if (localStorage.getItem("tsb_starter_shelf") || localStorage.getItem("tsb_read_minutes") || localStorage.getItem("tsb_mind")) return true;
    } catch (e) {}
    return false;
  }

  function enterApp(ev) {
    if (ev) ev.preventDefault();
    try { sessionStorage.setItem("tsb_entered_app", "1"); } catch (e) {}
    setTop(false);
    var app = document.getElementById("app");
    var target = document.getElementById("library") || app;
    if (target && target.scrollIntoView) {
      try { target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); } catch (e2) { target.scrollIntoView(); }
    }
    if (!alreadySetUp()) {
      setTimeout(function () {
        try { if (window.TSB_ONBOARD && window.TSB_ONBOARD.start) window.TSB_ONBOARD.start(); } catch (e3) {}
      }, 520);
    }
  }

  landing.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-enter-app]") : null;
    if (!btn) return;
    enterApp(e);
  });

  /* deep link to the library skips the landing */
  if (/^#(library|shelf|continue|today)/.test(location.hash || "")) {
    try { sessionStorage.setItem("tsb_entered_app", "1"); } catch (e4) {}
    setTop(false);
    setTimeout(function () {
      var t = document.getElementById(location.hash.slice(1));
      if (t && t.scrollIntoView) t.scrollIntoView();
    }, 60);
  }
  /* returning through login: never show the marketing page again this visit */
  try {
    if (sessionStorage.getItem("tsb_entered_app") === "1" && !/[?&]home=1/.test(location.search)) {
      setTop(false);
      setTimeout(function () {
        var app = document.getElementById("app");
        if (app && app.scrollIntoView) app.scrollIntoView();
      }, 30);
    }
  } catch (e5) {}

  window.TSB_LANDING = { enter: enterApp };
})();
