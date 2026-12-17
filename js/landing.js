/* ============================================================
   TheSmallBook · LANDING
   Small, smooth behaviour for the landing page only.
   Links go to real pages (home.html is the app, login.html is
   the sign-in page). No splash, no modal, no old app beneath.
   ============================================================ */
(function () {
  "use strict";
  var root = document.documentElement;
  var landing = document.getElementById("tsbLanding");
  if (!landing) return;

  var reduce = false;
  try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}

  /* ---------- reveal on scroll (content stays visible without JS) ---------- */
  var items = Array.prototype.slice.call(landing.querySelectorAll(".ld-reveal"));
  function reveal(el) { if (el) el.classList.add("in"); }
  if (reduce || typeof IntersectionObserver === "undefined") {
    root.classList.remove("ld-motion");
    items.forEach(reveal);
  } else {
    root.classList.add("ld-motion");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
    /* safety: anything already in view at load is shown at once */
    requestAnimationFrame(function () {
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800) * 0.96 && r.bottom > 0) reveal(el);
      });
    });
    window.addEventListener("load", function () {
      setTimeout(function () {
        items.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.top < (window.innerHeight || 800)) reveal(el);
        });
      }, 200);
    });
  }

  /* ---------- top progress line + hero scroll parallax ---------- */
  var progEl = document.getElementById("ldProgress");
  var art = document.getElementById("ldArt");
  var hero = document.getElementById("ld-hero");
  var ticking = false;
  function onFrame() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    if (progEl) {
      var h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var p = Math.min(1, Math.max(0, y / h));
      progEl.style.width = (p * 100).toFixed(2) + "%";
    }
    if (art && hero && !reduce) {
      var vh = window.innerHeight || 800;
      var hr = hero.getBoundingClientRect();
      var frac = Math.min(1, Math.max(0, -hr.top / Math.max(1, hr.height)));
      art.style.setProperty("--sy", frac.toFixed(3));
    }
  }
  function requestFrame() {
    if (!ticking) { ticking = true; requestAnimationFrame(onFrame); }
  }
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame, { passive: true });
  onFrame();

  /* ---------- gentle pointer tilt on the hero stage (desktop only) ---------- */
  if (art && hero && !reduce) {
    var hoverable = true;
    try { hoverable = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches); } catch (e2) {}
    var tiltRaf = 0, tx = 0, ty = 0;
    function applyTilt() {
      tiltRaf = 0;
      art.style.setProperty("--px", tx.toFixed(3));
      art.style.setProperty("--py", ty.toFixed(3));
    }
    if (hoverable) {
      hero.addEventListener("pointermove", function (ev) {
        var r = art.getBoundingClientRect();
        if (!r.width || !r.height) return;
        tx = Math.min(1, Math.max(-1, ((ev.clientX - (r.left + r.width / 2)) / r.width) * 2));
        ty = Math.min(1, Math.max(-1, ((ev.clientY - (r.top + r.height / 2)) / r.height) * 2));
        if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
      }, { passive: true });
      hero.addEventListener("pointerleave", function () {
        tx = 0; ty = 0;
        if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
      }, { passive: true });
    }
  }

  /* ---------- count-up numbers once they enter view ---------- */
  var nums = Array.prototype.slice.call(landing.querySelectorAll("[data-count]"));
  if (nums.length && !reduce && typeof IntersectionObserver !== "undefined") {
    var countIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        countIo.unobserve(en.target);
        var el = en.target;
        var to = Number(el.getAttribute("data-count")) || 0;
        var suffix = el.getAttribute("data-suffix") || "";
        var t0 = 0, dur = 1000;
        function step(ts) {
          if (!t0) t0 = ts;
          var k = Math.min(1, (ts - t0) / dur);
          var eased = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(to * eased).toLocaleString("en-IN") + suffix;
          if (k < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (el) { countIo.observe(el); });
  }

  /* ---------- highlight the step at the centre of the screen ---------- */
  var steps = Array.prototype.slice.call(landing.querySelectorAll(".ld-step"));
  if (steps.length && typeof IntersectionObserver !== "undefined") {
    var stepIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        steps.forEach(function (s) { s.classList.toggle("on", s === en.target); });
      });
    }, { rootMargin: "-36% 0px -36% 0px", threshold: 0 });
    steps.forEach(function (s) { stepIo.observe(s); });
  }

  /* ---------- smooth anchor links with sticky-header offset ---------- */
  landing.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute("href");
    if (!id || id === "#") return;
    var target = document.querySelector(id);
    if (!target) return;
    ev.preventDefault();
    try { target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); } catch (e3) { target.scrollIntoView(); }
    if (history && history.replaceState) { try { history.replaceState(null, "", id); } catch (e4) {} }
  });

  /* ---------- one-time entry: remember that the reader entered the app ---------- */
  landing.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (/^(home\.html|login\.html|book\.html)/.test(href)) {
      try { localStorage.setItem("tsb_entered", "432"); } catch (eE) {}
    }
  }, true);
  try {
    var st = localStorage.getItem("tsb_auth_session");
    if (st) {
      var sj = JSON.parse(st);
      if (sj && sj.user && (sj.user.id || sj.user.email)) localStorage.setItem("tsb_entered", "432");
    }
  } catch (eS2) {}

  /* ---------- cursor spotlight on the hero ---------- */
  if (hero && !reduce) {
    var spotRaf = 0, spotX = 72, spotY = 32;
    function paintSpot() {
      spotRaf = 0;
      hero.style.setProperty("--mx", spotX.toFixed(1) + "%");
      hero.style.setProperty("--my", spotY.toFixed(1) + "%");
    }
    hero.addEventListener("pointermove", function (ev) {
      var r = hero.getBoundingClientRect();
      if (!r.width || !r.height) return;
      spotX = Math.min(100, Math.max(0, ((ev.clientX - r.left) / r.width) * 100));
      spotY = Math.min(100, Math.max(0, ((ev.clientY - r.top) / r.height) * 100));
      if (!spotRaf) spotRaf = requestAnimationFrame(paintSpot);
    }, { passive: true });
  }

  /* ---------- interactive 5-step plan ---------- */
  var plan = document.getElementById("ldPlan");
  if (plan) {
    var steps = Array.prototype.slice.call(plan.querySelectorAll(".ld-pstep"));
    var bar = document.getElementById("ldPlanBar");
    var count = document.getElementById("ldPlanCount");
    var doneMsg = document.getElementById("ldPlanDone");
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem("tsb_landing_plan") || "[]") || []; } catch (eP) { saved = []; }
    function paintPlan(save) {
      var n = 0;
      steps.forEach(function (b, i) {
        var on = b.classList.contains("done");
        b.setAttribute("aria-pressed", on ? "true" : "false");
        if (on) n++;
      });
      if (bar) bar.style.width = (n / Math.max(1, steps.length) * 100) + "%";
      if (count) count.textContent = n + " / " + steps.length;
      if (doneMsg) {
        doneMsg.classList.toggle("is-all", n === steps.length && n > 0);
        doneMsg.textContent = n === steps.length && n > 0
          ? "Plan complete. That is how a book turns into a habit."
          : n === 0 ? "Tap a step to tick it off." : "Good. " + (steps.length - n) + " step" + (steps.length - n === 1 ? "" : "s") + " left. Keep going.";
      }
      if (save) {
        var arr = [];
        steps.forEach(function (b, i) { if (b.classList.contains("done")) arr.push(i); });
        try { localStorage.setItem("tsb_landing_plan", JSON.stringify(arr)); } catch (eP2) {}
      }
    }
    steps.forEach(function (b, i) {
      if (saved.indexOf(i) >= 0) b.classList.add("done");
      b.addEventListener("click", function () {
        b.classList.toggle("done");
        try { if (navigator.vibrate) navigator.vibrate(6); } catch (eV) {}
        paintPlan(true);
      });
    });
    paintPlan(false);

    /* subtle card tilt on the plan card (fine pointer only) */
    if (!reduce) {
      var fine = false;
      try { fine = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches); } catch (eF) {}
      if (fine) {
        var pRaf = 0, ptx = 0, pty = 0;
        function paintPlanTilt() {
          pRaf = 0;
          plan.style.transform = "perspective(900px) rotateX(" + (pty * -3).toFixed(2) + "deg) rotateY(" + (ptx * 3).toFixed(2) + "deg)";
        }
        plan.addEventListener("pointermove", function (ev) {
          var r = plan.getBoundingClientRect();
          if (!r.width || !r.height) return;
          ptx = Math.min(1, Math.max(-1, ((ev.clientX - (r.left + r.width / 2)) / r.width) * 2));
          pty = Math.min(1, Math.max(-1, ((ev.clientY - (r.top + r.height / 2)) / r.height) * 2));
          if (!pRaf) pRaf = requestAnimationFrame(paintPlanTilt);
        }, { passive: true });
        plan.addEventListener("pointerleave", function () {
          ptx = 0; pty = 0;
          if (!pRaf) pRaf = requestAnimationFrame(paintPlanTilt);
        }, { passive: true });
      }
    }
  }

  /* ---------- live GPS kit distance check ---------- */
  var gpsBtn = document.getElementById("ldGpsBtn");
  var gpsOut = document.getElementById("ldGpsOut");
  var gpsDev = document.getElementById("ldGpsDev");
  var ORIGIN = { lat: 19.076, lng: 72.8777 };
  function kmBetween(a, b, c, d) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (c - a) * rad, dLng = (d - b) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function escHtml(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }
  if (gpsDev) {
    try {
      var ua = navigator.userAgent || "";
      var iphone = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      gpsDev.innerHTML = (iphone ? "iPhone" : "Android") + " detected on this phone · Kit One from <b>" + (iphone ? "₹159" : "₹129") + "</b> · Kit Two from <b>" + (iphone ? "₹229" : "₹199") + "</b>";
    } catch (eD) {}
  }
  if (gpsBtn && gpsOut) {
    gpsBtn.addEventListener("click", function () {
      if (!navigator.geolocation) {
        gpsOut.innerHTML = "This browser cannot check location. Orders use the within 5 km price.";
        return;
      }
      gpsBtn.disabled = true;
      gpsOut.innerHTML = "Checking your distance from our Mumbai dispatch point…";
      var finished = false;
      function end(html, ok) {
        if (finished) return; finished = true;
        gpsBtn.disabled = false;
        gpsOut.innerHTML = html;
        gpsOut.classList.toggle("is-ok", !!ok);
      }
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          var km = kmBetween(pos.coords.latitude, pos.coords.longitude, ORIGIN.lat, ORIGIN.lng);
          var shown = km < 1 ? "under 1 km" : "about " + Math.round(km) + " km";
          var band, fee;
          if (km <= 5) { band = "Within 5 km"; fee = "FREE delivery"; }
          else if (km <= 10) { band = "5 to 10 km"; fee = "+₹30 delivery"; }
          else { band = "Beyond 10 km"; fee = "+₹60 delivery"; }
          end("You are <b>" + shown + "</b> away → <b>" + band + "</b> · " + fee + ". That is the price your bill will show.", true);
        }, function () {
          end("Location is off or blocked. No problem — the bill uses the within 5 km price (free delivery).", false);
        }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
      } catch (eG) {
        end("Location is not available. Orders use the within 5 km price (free delivery).", false);
      }
      setTimeout(function () { end("Location took too long. Orders use the within 5 km price (free delivery).", false); }, 9000);
    });
  }

  /* ---------- scroll-spy for landing nav ---------- */
  if (typeof IntersectionObserver !== "undefined") {
    var navLinks = Array.prototype.slice.call(landing.querySelectorAll(".ld-links a[href^='#']"));
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove("is-on"); });
        var link = byId[en.target.id];
        if (link) link.classList.add("is-on");
      });
    }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
  }
})();
