/* v435 Listen deck: a real control bar with play, previous, next, progress and queue. */
(function () {
  "use strict";
  var host = null, tick = 0;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var I = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h2.4v14H7zM19 5.5v13L10 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.6 5H17v14h-2.4zM5 5.5v13L14 12z"/></svg>'
  };
  function api() { return window.TSB_AUDIO || null; }
  function last() { var A = api(); try { return A && A.last ? A.last() : null; } catch (e) { return null; } }
  function make() {
    if (host) return host;
    var main = document.querySelector("#lnHold") || document.querySelector(".ln-wrap") || document.querySelector("main");
    if (!main) return null;
    host = document.createElement("section");
    host.className = "ld-deck";
    host.id = "ldDeck";
    host.setAttribute("aria-label", "Player controls");
    var hero = document.querySelector(".pc-hero");
    if (hero && hero.parentNode) hero.parentNode.insertBefore(host, hero.nextSibling);
    else main.parentNode.insertBefore(host, main);
    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ld]"); if (!b) return;
      var A = api(), k = b.getAttribute("data-ld");
      if (!A) return;
      if (k === "play") { try { if (A.state && A.state()) A.toggle(); else if (A.resume) A.resume({ open: false }); } catch (e1) {} }
      if (k === "prev") { try { A.prev(); } catch (e2) {} }
      if (k === "next") { try { A.next(); } catch (e3) {} }
      if (k === "open") { try { A.open(); } catch (e4) {} }
      paint();
    });
    return host;
  }
  function paint() {
    var h = make(); if (!h) return;
    var A = api(), st = null;
    try { st = A && A.state ? A.state() : null; } catch (e) {}
    var l = last();
    var title = (st && st.title) || (l && l.title) || "Nothing playing yet";
    var sub = (st && st.label) || (st && st.sub) || (l && l.itemLabel) || (l ? "Tap an audiobook or show to start" : "Your next listen is on this page");
    var art = (st && (st.art || st.showArt)) || (l && l.art) || "";
    var key = title + "|" + sub + "|" + (st && st.playing ? "1" : "0") + "|" + art;
    if (h.getAttribute("data-sig") !== key) {
      h.setAttribute("data-sig", key);
      h.innerHTML = '<div class="ld-art">' + (art ? '<img src="' + esc(art) + '" alt="">' : "TSB") + '</div>' +
        '<div class="ld-meta"><div class="ld-kick">' + (st && st.playing ? "Now playing" : (st ? "Paused" : "Listen")) + '</div>' +
        '<div class="ld-title">' + esc(title) + '</div><div class="ld-sub">' + esc(sub) + '</div>' +
        '<div class="ld-bar"><i id="ldProg"></i></div></div>' +
        '<div class="ld-ctl">' +
          '<button type="button" class="ld-btn" data-ld="prev" aria-label="Previous">' + I.prev + '</button>' +
          '<button type="button" class="ld-btn ld-btn--play" data-ld="play" aria-label="' + (st && st.playing ? "Pause" : "Play") + '">' + (st && st.playing ? I.pause : I.play) + '</button>' +
          '<button type="button" class="ld-btn" data-ld="next" aria-label="Next">' + I.next + '</button>' +
        '</div>' +
        '<button type="button" class="ld-more" data-ld="open">Queue</button>';
    }
    var au = null; try { au = A && A.au ? A.au() : null; } catch (e5) {}
    var bar = document.getElementById("ldProg");
    if (bar && au && isFinite(au.duration) && au.duration > 0) bar.style.width = Math.min(100, (au.currentTime / au.duration) * 100) + "%";
  }
  function boot() {
    if (make()) paint();
    clearInterval(tick); tick = setInterval(paint, 900);
    window.addEventListener("tsb:player", paint);
    document.addEventListener("pointerdown", function once() { paint(); document.removeEventListener("pointerdown", once); }, { once: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
