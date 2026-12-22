/* ============================================================
   Build 436 · in-app pop-up sequence (home page, once per build)

   1. Reading Room carousel — "Now you can talk to readers."
      Visit Community / Try texting now / Not now
   2. Build updates — four cards: 51 new books, Listen + search,
      the chapter/reader/Reading Room fixes, and the Case File Kit order card.
   Everything is dismissible. "Not now" moves to the next pop-up;
   the X closes the whole sequence. Never shows during onboarding.
   ============================================================ */
(function () {
  "use strict";
  if (window.top !== window) return;
  var BUILD = String(window.TSB_BUILD || "436");
  var KEY = "tsb_v435_popups_seen";
  function seen() { try { return localStorage.getItem(KEY); } catch (e) { return "1"; } }
  function mark() { try { localStorage.setItem(KEY, BUILD); } catch (e) {} }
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
        art: '<div class="v435p__chat">' +
          '<div class="v435p__row"><span class="v435p__ava">M</span><div class="v435p__bub"><i>Meera · just now</i>Reading The 48 Laws of Power — law 1 hit hard today.</div></div>' +
          '<div class="v435p__row v435p__row--me"><span class="v435p__ava v435p__ava--b">J</span><div class="v435p__bub"><i>You · just now</i>Same. That first lesson is a mirror.</div></div>' +
          '<div class="v435p__row"><span class="v435p__ava">A</span><div class="v435p__bub"><i>Arjun · typing…</i>Wait, which chapter are you on?</div></div>' +
          "</div>",
        title: "Now you can talk to readers, live.",
        text: "The Reading Room is open. Join the room, talk about the book you are reading, and meet people who read like you. Share a line, a voice note or a book pick.",
        list: ["One room for every reader, live right now", "Send text, voice notes or a book pick", "Your name and avatar appear, never your private ID"]
      },
      {
        kicker: "Find your people",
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
        kicker: "Messages & stories",
        art: '<div class="v435p__chat">' +
          '<div class="v435p__row"><span class="v435p__ava">M</span><div class="v435p__bub"><i>Meera</i>Started a 10-page night habit. Slept better all week.</div></div>' +
          '<div class="v435p__row v435p__row--me"><span class="v435p__ava v435p__ava--b">J</span><div class="v435p__bub"><i>You · ✓✓ saved</i>That is a small win. Post it to Stories?</div></div>' +
          "</div>",
        title: "Text privately. Reply in public.",
        text: "Private messages save as you type and send the moment you tap. In the room, reply to any reader and your message starts with their name.",
        list: ["Messages save on this phone and sync when you sign in", "Reply to anyone in the room in one tap", "Drafts and threads stay when you come back"]
      }
    ];
  }
  function updateSlides() {
    var c1 = "assets/covers/435/" + "enlightenment-now.svg";
    var c2 = "assets/covers/435/" + "are-we-smart-enough.svg";
    var c3 = "assets/covers/435/" + "debt-first-5000-years.svg";
    return [
      {
        update: true,
        kicker: "What's new · Build " + BUILD + " · 1 / 4",
        art: '<span class="v435p__stat">51</span><span class="v435p__statlabel">new titles · 904 on the shelf</span>' +
          '<div class="v435p__stack">' +
            '<div class="v435p__cover"><img src="' + c1 + '" alt="" loading="lazy"></div>' +
            '<div class="v435p__cover"><img src="' + c2 + '" alt="" loading="lazy"></div>' +
            '<div class="v435p__cover"><img src="' + c3 + '" alt="" loading="lazy"></div>' +
          "</div>" +
          '<div class="v435p__chips" style="margin-top:12px"><span class="v435p__chip">904 titles</span><span class="v435p__chip">706 autopsies</span><span class="v435p__chip">Full lessons on every new book</span></div>',
        title: "51 new books joined the shelf.",
        text: "The library now holds 904 titles. Every new book comes with a full summary, six or more lessons, examples and one action step. Search finds them even when you type extra words.",
        list: ["904 titles and 706 Graveyard autopsies", "Fresh covers for all 51 new books", "Scanner data updated for every title"]
      },
      {
        update: true,
        kicker: "What's new · Build " + BUILD + " · 2 / 4",
        art: '<div class="v435p__art--paper" style="display:flex;flex-direction:column;gap:9px">' +
          '<div class="v435p__search">🔍 <span>concise 48 Laws of Power</span></div>' +
          '<div class="v435p__wave" aria-hidden="true"><i style="height:35%"></i><i style="height:70%"></i><i style="height:100%"></i><i style="height:55%"></i><i style="height:85%"></i><i style="height:40%"></i><i style="height:65%"></i><i style="height:90%"></i><i style="height:50%"></i><i style="height:30%"></i><i style="height:75%"></i><i style="height:45%"></i></div>' +
          "</div>",
        title: "A calmer Listen page. A search that listens.",
        text: "The Listen page has a new deck and six mood shelves near the top. Search now ignores filler words, so extra words still find the right book. The Reading Room has replies, a finder and saved drafts.",
        list: ["Listen: mood shelves, deck and player at the top", "Search: filler words no longer hide a book", "Reading Room: finder, replies and drafts"]
      },
      {
        update: true,
        kicker: "Fixes · Build " + BUILD + " · 3 / 4",
        art: '<div class="v435p__art--paper" style="display:flex;flex-direction:column;gap:9px">' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif;color:inherit"><span aria-hidden="true">✓</span><span>Every chapter opens with its full lesson text</span></div>' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif;color:inherit"><span aria-hidden="true">✓</span><span>Select text in the reader without turning the page</span></div>' +
          '<div style="display:flex;gap:8px;align-items:flex-start;font:600 12.5px/1.4 \'Space Grotesk\',sans-serif;color:inherit"><span aria-hidden="true">✓</span><span>Like any message in the Reading Room</span></div>' +
          "</div>",
        title: "Small fixes that change the feel.",
        text: "Book pages now show the real lesson text at once, with no waiting note. In the reader you can select and copy text without a page turn. In the Reading Room you can like any message.",
        list: ["Books: full lesson text loads straight away", "Reader: selecting text never flips the page", "Reading Room: tap Like on any message", "Version 436 arrives on your next open"]
      },
      {
        update: true,
        kicker: "Case File Kit · now you can order · 4 / 4",
        art: '<div class="v435p__art--gold">' +
          '<span class="v435p__stat" style="font-size:44px">₹129</span><span class="v435p__statlabel">from · Kit One · Android within 5 km</span>' +
          '<div class="v435p__kits">' +
            '<div class="v435p__kit"><b>Kit One · Who Killed NovaChai?</b><span>₹129 / ₹159</span></div>' +
            '<div class="v435p__kit"><b>Kit Two · Who Killed Loom &amp; Lark?</b><span>₹199 / ₹229</span></div>' +
          "</div>" +
          "</div>",
        title: "Order your Case File Kit.",
        text: "Pick Kit One or Kit Two. The full PDF reaches your WhatsApp tonight, and the printed box follows in 5–10 days. Pay by UPI or cash on delivery.",
        list: ["Phone edition and distance detected for you", "UPI or Cash on Delivery · cancel within 24 hours", "Order updates and support on WhatsApp"],
        kit: true
      }
    ];
  }

  /* ---------- carousel engine ---------- */
  function openCarousel(opts) {
    if (document.getElementById("v435p")) return;
    var slides = opts.slides, idx = 0;
    var w = document.createElement("div");
    w.id = "v435p"; w.className = "v435p";
    var html = '<div class="v435p__bg" data-close></div><div class="v435p__card" role="dialog" aria-modal="true" aria-label="' + esc(opts.label) + '">' +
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
      kick.textContent = slides[idx].kicker || "";
      dotsEl.querySelectorAll(".v435p__dot").forEach(function (d, i) {
        d.classList.toggle("is-on", i === idx);
        d.setAttribute("aria-current", i === idx ? "true" : "false");
      });
      var s = slides[idx];
      var f = "";
      if (opts.mode === "community") {
        f = '<div class="v435p__ctas">' +
          '<a class="v435p__btn v435p__btn--go" href="commons.html" data-done>Visit Community <span class="v435p__arrow">→</span></a>' +
          '<a class="v435p__btn v435p__btn--ghost" href="dm.html" data-done>Try texting now</a>' +
          "</div>";
        if (idx < slides.length - 1) f += '<button type="button" class="v435p__later" id="v435pNext">Next · ' + (idx + 2) + " of " + slides.length + " →</button>";
        else f += '<button type="button" class="v435p__later" id="v435pNotNow">Not now · see what\'s new →</button>';
      } else if (s.kit) {
        f = '<div class="v435p__ctas">' +
          '<a class="v435p__btn v435p__btn--go" href="kit.html" data-done>Order your Kit <span class="v435p__arrow">→</span></a>' +
          '<button type="button" class="v435p__btn v435p__btn--ghost" data-close>Keep reading</button>' +
          "</div>";
      } else {
        f = '<div class="v435p__ctas">' +
          '<button type="button" class="v435p__btn v435p__btn--dark" id="v435pNext">Next <span class="v435p__arrow">→</span></button>' +
          '<button type="button" class="v435p__btn v435p__btn--ghost" data-close>Skip</button>' +
          "</div>";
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
      setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 320);
      if (opts.onClosed) opts.onClosed(markSeen !== false);
    }
    function onKey(e) {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowRight" && idx < slides.length - 1) go(idx + 1);
      if (e.key === "ArrowLeft" && idx > 0) go(idx - 1);
    }
    w.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-close],[data-done],#v435pNext,#v435pNotNow,[data-dot]") : null;
      if (!t) return;
      if (t.hasAttribute("data-close")) { close(); return; }
      if (t.hasAttribute("data-done")) { mark(); return; } /* link navigates */
      if (t.id === "v435pNext") { go(idx + 1); return; }
      if (t.id === "v435pNotNow") { mark(); close(true); if (opts.onSkip) opts.onSkip(); return; }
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
    if (seen() === BUILD || document.getElementById("v435p")) return;
    /* 1 · Reading Room carousel */
    openCarousel({
      mode: "community",
      label: "The Reading Room is now open",
      slides: communitySlides(),
      /* "Not now" continues to the update cards; the X stops the flow. */
      onSkip: function () { setTimeout(showUpdates, 380); }
    });
  }
  function showUpdates() {
    openCarousel({
      mode: "updates",
      label: "What is new in Build " + BUILD,
      slides: updateSlides(),
      onClosed: function () { mark(); }
    });
  }

  function boot() {
    if (seen() === BUILD) return;
    var path = (location.pathname.split("/").pop() || "home.html").toLowerCase();
    if (path !== "home.html" && path !== "") return;
    if (/[?&]q=/.test(location.search) || /^#(library|grid|filters|searchWrap|shelf)/.test(location.hash)) return;
    function tryStart(delay) {
      setTimeout(function () {
        if (seen() === BUILD || onboardingOpen() || document.getElementById("v435p")) return;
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
