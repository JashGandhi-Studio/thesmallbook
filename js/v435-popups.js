/* ============================================================
   Build 436 · in-app pop-up (home page, once)
   ONE carousel with every new feature in plain sight:
   51 new books · Listen page + player + search · Reading Room ·
   finder · private messages · fixes · Case File Kit.
   The seen flag is saved the moment it opens, so a refresh,
   back button or closed tab never shows it again.
   ============================================================ */
(function () {
  "use strict";
  if (window.top !== window) return;
  var BUILD = String(window.TSB_BUILD || "438");
  var KEY = "tsb_v435_popups_seen";
  var CKEY = "tsb_v435_popups_seen";
  function cookieSeen() {
    try { return document.cookie.split("; ").some(function (p) { return p.indexOf(CKEY + "=") === 0; }); } catch (e) { return false; }
  }
  /* Once a reader closes the update carousel, it never auto-opens again on this
     device. Any saved value counts, so a build bump or a refresh cannot repeat it. */
  function seen() {
    try { if (localStorage.getItem(KEY)) return "1"; } catch (e) { return "1"; }
    return cookieSeen() ? "1" : null;
  }
  function mark() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    try { document.cookie = CKEY + "=1; max-age=31536000; path=/; SameSite=Lax"; } catch (e) {}
  }
  function onboarded() { try { return JSON.parse(localStorage.getItem("tsb_onboarded") || "false") === true; } catch (e) { return false; } }
  function onboardingOpen() {
    return document.documentElement.classList.contains("fo-lock") || !!document.querySelector(".fo");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- slide content ---------- */
  function communitySlides() {
    return [
      {
        kicker: "Reading Room · now open",
        cta: { href: "commons.html", label: "Open the Reading Room" },
        art: '<div class="v435p__chat">' +
          '<div class="v435p__row"><span class="v435p__ava">M</span><div class="v435p__bub"><i>Meera · just now</i>Reading The 48 Laws of Power — law 1 hit hard today.</div></div>' +
          '<div class="v435p__row v435p__row--me"><span class="v435p__ava v435p__ava--b">J</span><div class="v435p__bub"><i>You · just now</i>Same. That first lesson is a mirror.</div></div>' +
          '<div class="v435p__row"><span class="v435p__ava">A</span><div class="v435p__bub"><i>Arjun · typing…</i>Wait, which chapter are you on?</div></div>' +
          "</div>",
        title: "Now you can talk to readers, live.",
        text: "The Reading Room is open. Join the room, talk about the book you are reading, and meet people who read like you. Share a line, a voice note or a book pick.",
        list: ["One room for every reader, live right now", "Send text, voice notes or a book pick", "Like any message · reply to anyone in one tap"]
      },
      {
        kicker: "Find your people",
        cta: { href: "stories.html?tab=people", label: "Find readers" },
        art: '<div class="v435p__art--paper" style="display:flex;flex-direction:column;gap:9px">' +
          '<div class="v435p__search">🔍 <span>Search Meera or @meera</span></div>' +
          '<div class="v435p__who"><span class="v435p__ava">M</span><span><b>Meera Nair</b><small>@meera · 7 lessons read</small></span><span class="v435p__whobtn">Message</span></div>' +
          '<div class="v435p__who"><span class="v435p__ava v435p__ava--b">A</span><span><b>Arjun Shah</b><small>@arjun · 12 lessons read</small></span><span class="v435p__whobtn">Message</span></div>' +
          "</div>",
        title: "Search a reader by name or @username.",
        text: "Open the finder, search by name or @username, tap a person to open their profile, and send a message in one tap. No codes to copy.",
        list: ["Finder sits at the top of the Reading Room", "Open any profile with the same name, photo and @username you saw", "One tap to start a private chat"]
      },
      {
        kicker: "Private messages",
        cta: { href: "dm.html", label: "Open Messages" },
        art: '<div class="v435p__chat">' +
          '<div class="v435p__row"><span class="v435p__ava">M</span><div class="v435p__bub"><i>Meera</i>Started a 10-page night habit. Slept better all week.</div></div>' +
          '<div class="v435p__row v435p__row--me"><span class="v435p__ava v435p__ava--b">J</span><div class="v435p__bub"><i>You · ✓✓ saved</i>That is a small win. Post it to Stories?</div></div>' +
          "</div>",
        title: "Text privately. Reply in public.",
        text: "Private messages save as you type and send the moment you tap. Your old chats stay on the Messages page, and unread messages never get lost.",
        list: ["Messages save on this phone and sync when you sign in", "Every chat you started stays in Messages", "Drafts and threads stay when you come back"]
      }
    ];
  }
  function updateSlides() {
    var c1 = "assets/covers/438/100m-lost-chapters.svg";
    var c2 = "assets/covers/438/1-page-marketing-plan.svg";
    var c3 = "assets/covers/438/behave.svg";
    return [
      {
        update: true,
        kicker: "What's new · Build " + BUILD,
        cta: { href: "home.html#library", label: "Browse the 46 new books" },
        art: '<span class="v435p__stat">46</span><span class="v435p__statlabel">new books · 950 on the shelf · 7,063 lessons</span>' +
          '<div class="v435p__stack">' +
            '<div class="v435p__cover"><img src="' + c1 + '" alt="$100M Lost Chapters cover" loading="lazy"></div>' +
            '<div class="v435p__cover"><img src="' + c2 + '" alt="The 1-Page Marketing Plan cover" loading="lazy"></div>' +
            '<div class="v435p__cover"><img src="' + c3 + '" alt="Behave cover" loading="lazy"></div>' +
          "</div>" +
          '<div class="v435p__chips" style="margin-top:12px"><span class="v435p__chip">950 titles</span><span class="v435p__chip">756 autopsies</span><span class="v435p__chip">New covers</span></div>',
        title: "46 new books joined the shelf.",
        text: "The library now holds 950 titles. Every new book comes with a full summary, real examples and one action step, plus its own cover.",
        list: ["950 titles and 7,063 lessons", "Fresh covers for all 46 new books", "Graveyard grows to 756 case files"]
      },
      {
        update: true,
        kicker: "Local languages · 16,920 new pages",
        cta: { href: "/book/atomic-habits/hi/", label: "See a Hindi edition" },
        art: '<div class="v435p__art--paper" style="display:flex;flex-direction:column;gap:10px;align-items:center">' +
          '<span style="font:800 11px/1 \'Space Grotesk\',sans-serif;letter-spacing:.5px;text-transform:uppercase">Atomic Habits · summary in</span>' +
          '<div class="v435p__langrow"><span class="v435p__lang">हिन्दी</span><span class="v435p__lang">Hinglish</span><span class="v435p__lang">தமிழ்</span><span class="v435p__lang">తెలుగు</span><span class="v435p__lang">বাংলা</span><span class="v435p__lang">मराठी</span></div>' +
          '<div class="v435p__langrow"><span class="v435p__lang">Español</span><span class="v435p__lang">Português</span><span class="v435p__lang">Français</span><span class="v435p__lang">Deutsch</span><span class="v435p__lang">日本語</span><span class="v435p__lang">中文</span></div>' +
          "</div>",
        title: "Every book now speaks your language.",
        text: "16,920 localized book pages: 23 languages and Hinglish. Each page has the translated summary, key lessons, an interactive 5-step checklist and answers to common questions.",
        list: ["Clean links like /book/atomic-habits/hi/", "5-step checklist saved on your device", "Every edition links to all other languages"]
      },
      {
        update: true,
        kicker: "The Graveyard · now 756 cases",
        cta: { href: "graveyard.html", label: "Open the Graveyard" },
        art: '<span class="v435p__stat">756</span><span class="v435p__statlabel">failure case files · 108 new write-ups</span>' +
          '<div class="v435p__chips" style="margin-top:8px"><span class="v435p__chip">Tyco</span><span class="v435p__chip">WeWork</span><span class="v435p__chip">Quibi</span><span class="v435p__chip">Fortis</span><span class="v435p__chip">Cendant</span><span class="v435p__chip">Kodak</span></div>',
        title: "Why did they fail? 108 new answers.",
        text: "Tyco, WeWork, Quibi, Fortis, Cendant and more. Each case page tells the story, the fatal mistake, the lesson, the warning signs and the antidote book.",
        list: ["756 case files · every page 600+ words", "Answers searches like 'why did Tyco fail'", "Each case links straight to its antidote book"]
      },
      {
        update: true,
        kicker: "Feel · Build " + BUILD,
        art: '<div class="v435p__art--paper" style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif"><span>✓</span><span>Light haptic feedback on buttons, tabs and cards</span></div>' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif"><span>✓</span><span>Book pills on one clean line · Graveyard sort fits the screen</span></div>' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif"><span>✓</span><span>Photo and reading minutes stay saved on weak networks</span></div>' +
          "</div>",
        title: "It answers when you tap.",
        text: "Buttons, tabs and cards now give a short, light vibration. The book pills sit on one line, the Graveyard sort bar no longer cuts off, and your photo and reading time stay safe when the network drops.",
        list: ["Light haptics on buttons, tabs and cards", "Profile photo stays visible in You and the header", "Reading minutes save every 5 seconds and survive weak networks"]
      }
    ];
  }
  function allSlides() {
    var u = updateSlides(), c = communitySlides();
    /* new books, languages, graveyard, community, then the feel fixes */
    return [u[0], u[1], u[2], c[0], c[1], c[2], u[3]];
  }

  /* ---------- carousel engine ---------- */
  function openCarousel(opts) {
    if (document.getElementById("v435p")) return;
    var slides = opts.slides, idx = 0;
    /* seen the moment it is shown: refresh / back / closed tab never repeats it */
    mark();
    var w = document.createElement("div");
    w.id = "v435p"; w.className = "v435p";
    var html = '<div class="v435p__bg" data-done></div><div class="v435p__card" role="dialog" aria-modal="true" aria-label="' + esc(opts.label) + '">' +
      '<div class="v435p__grab" aria-hidden="true"></div>' +
      '<div class="v435p__bar"><span class="v435p__kick" id="v435pKick"></span><button type="button" class="v435p__x" data-close aria-label="Close">✕</button></div>' +
      '<div class="v435p__stage"><div class="v435p__track" id="v435pTrack">';
    slides.forEach(function (s) {
      html += '<section class="v435p__slide">' +
        '<div class="v435p__art' + (s.update ? " " : "") + '">' + s.art + "</div>" +
        '<h2 class="v435p__h">' + esc(s.title) + "</h2>" +
        '<p class="v435p__p">' + esc(s.text) + "</p>" +
        '<ul class="v435p__list">' + s.list.map(function (li) { return "<li>" + esc(li) + "</li>"; }).join("") + "</ul>" +
        "</section>";
    });
    html += '</div></div>' +
      '<div class="v435p__dots" id="v435pDots">' + slides.map(function (s, i) { return '<button type="button" class="v435p__dot" data-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>'; }).join("") + "</div>" +
      '<div class="v435p__foot" id="v435pFoot"></div>' +
      "</div>";
    w.innerHTML = html;
    document.body.appendChild(w);
    document.body.classList.add("v435p-lock");

    var track = w.querySelector("#v435pTrack");
    var dotsEl = w.querySelector("#v435pDots");
    var foot = w.querySelector("#v435pFoot");
    var kick = w.querySelector("#v435pKick");

    function paint() {
      track.style.transform = "translateX(" + (-idx * 100) + "%)";
      var s = slides[idx];
      kick.textContent = (s.kicker || "") + " · " + (idx + 1) + " / " + slides.length;
      dotsEl.querySelectorAll(".v435p__dot").forEach(function (d, i) {
        d.classList.toggle("is-on", i === idx);
        d.setAttribute("aria-current", i === idx ? "true" : "false");
      });
      var f = "";
      if (s.kit) {
        f = '<div class="v435p__ctas">' +
          '<a class="v435p__btn v435p__btn--go" href="kit.html" data-done>Order your Kit <span class="v435p__arrow">→</span></a>' +
          '<button type="button" class="v435p__btn v435p__btn--ghost" data-close>Keep reading</button>' +
          "</div>";
      } else {
        var next = idx < slides.length - 1
          ? '<button type="button" class="v435p__btn v435p__btn--dark" id="v435pNext">Next · ' + (idx + 2) + " of " + slides.length + ' <span class="v435p__arrow">→</span></button>'
          : '<button type="button" class="v435p__btn v435p__btn--dark" data-close>Done</button>';
        var ghost = s.cta
          ? '<a class="v435p__btn v435p__btn--ghost" href="' + esc(s.cta.href) + '" data-done>' + esc(s.cta.label) + "</a>"
          : '<button type="button" class="v435p__btn v435p__btn--ghost" data-close>Skip</button>';
        f = '<div class="v435p__ctas">' + next + ghost + "</div>";
      }
      foot.innerHTML = f;
    }
    function go(i) {
      idx = Math.max(0, Math.min(slides.length - 1, i));
      paint();
    }
    function close(markSeen) {
      if (markSeen !== false) mark();
      w.classList.remove("is-on");
      document.body.classList.remove("v435p-lock");
      document.removeEventListener("keydown", onKey);
      if (w.parentNode) w.parentNode.removeChild(w);
      if (opts.onClosed) opts.onClosed(markSeen !== false);
    }
    function onKey(e) {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowRight" && idx < slides.length - 1) go(idx + 1);
      if (e.key === "ArrowLeft" && idx > 0) go(idx - 1);
    }
    w.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-close],[data-done],#v435pNext,[data-dot]") : null;
      if (!t) return;
      if (t.hasAttribute("data-close")) { close(); return; }
      if (t.hasAttribute("data-done")) { mark(); if (t.classList.contains("v435p__bg")) { close(); return; } return; } /* link navigates */
      if (t.id === "v435pNext") { go(idx + 1); return; }
      if (t.hasAttribute("data-dot")) { go(Number(t.getAttribute("data-dot")) || 0); }
    });
    document.addEventListener("keydown", onKey);
    /* swipe */
    var sx = 0, sy = 0, sw = false;
    w.addEventListener("touchstart", function (e) { if (!e.touches || !e.touches[0]) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; sw = true; }, { passive: true });
    w.addEventListener("touchend", function (e) {
      if (!sw || !e.changedTouches || !e.changedTouches[0]) { sw = false; return; }
      sw = false;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if (dx < 0 && idx < slides.length - 1) go(idx + 1);
      else if (dx > 0 && idx > 0) go(idx - 1);
    }, { passive: true });

    requestAnimationFrame(function () { paint(); requestAnimationFrame(function () { w.classList.add("is-on"); }); });
    try { var x = w.querySelector(".v435p__x"); if (x) x.focus({ preventScroll: true }); } catch (e) {}
  }

  function startSequence() {
    if (document.getElementById("v435p")) return;
    /* v438: seen the moment it opens. A reload, closed tab or killed webview
       can never bring the same update message back. */
    mark();
    openCarousel({
      label: "What is new in Build " + BUILD,
      slides: allSlides(),
      onClosed: function () { mark(); }
    });
  }

  /* a refresh, back press or app switch while it is open still counts as seen */
  try { window.addEventListener("pagehide", mark); } catch (e) {}

  function boot() {
    if (seen()) return;
    var path = (location.pathname.split("/").pop() || "home.html").toLowerCase();
    if (path !== "home.html" && path !== "") return;
    if (/[?&]q=/.test(location.search) || /^#(library|grid|filters|searchWrap|shelf)/.test(location.hash)) return;
    function tryStart(delay) {
      setTimeout(function () {
        if (seen() || onboardingOpen() || document.getElementById("v435p")) return;
        startSequence();
      }, delay || 900);
    }
    if (onboarded()) { tryStart(1000); return; }
    window.addEventListener("tsb:onboarded", function () { tryStart(1100); });
    setTimeout(function () { if (onboarded() && !onboardingOpen()) tryStart(200); }, 2200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
