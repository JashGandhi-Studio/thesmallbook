/* v435 Listen landing depth: hero stats, mood hub tiles, calmer shelf styling. */
(function () {
  "use strict";
  var page = (location.pathname.split("/").pop() || "").toLowerCase();
  if (page !== "audio.html" && page !== "podcasts.html") return;
  function $(s, r) { return (r || document).querySelector(s); }
  function count(x) { return Array.isArray(x) ? x.length : (x && typeof x === "object" ? Object.keys(x).length : 0); }
  function go(sel) { var t = typeof sel === "string" ? $(sel) : sel; if (!t) return; var top = t.getBoundingClientRect().top + window.pageYOffset - 74; try { window.scrollTo({ top: top, behavior: "smooth" }); } catch (e) { window.scrollTo(0, top); } }

  function build() {
    document.body.classList.add("ln435");
    var hero = $(".pc-hero");
    if (!hero || hero.getAttribute("data-ln435")) return;
    hero.setAttribute("data-ln435", "1");

    var wave = document.createElement("span");
    wave.className = "ln435-wave";
    wave.setAttribute("aria-hidden", "true");
    var bars = "";
    for (var w = 0; w < 9; w++) bars += '<i style="height:' + (24 + ((w * 17) % 62)) + '%"></i>';
    wave.innerHTML = bars;
    hero.appendChild(wave);

    var meta = document.createElement("div");
    meta.className = "ln435-hero__meta";
    meta.id = "ln435Meta";
    hero.appendChild(meta);
    paintStats();

    var host = document.getElementById("ldDeck");
    var hub = document.createElement("section");
    hub.className = "ln435-hub";
    hub.id = "ln435Hub";
    hub.setAttribute("aria-label", "Browse listening");
    hub.innerHTML =
      '<div class="ln435-hub__hd"><b>Pick your mood</b><span>One tap to the right shelf</span></div>' +
      '<div class="ln435-tiles">' +
        '<button type="button" class="ln435-tile" data-ln-go="shelf-books"><span class="ln435-tile__ico" aria-hidden="true">🎧</span><em id="ln435AbN">—</em><b>Full audiobooks</b><span>Classics and fresh picks, chapter by chapter.</span></button>' +
        '<button type="button" class="ln435-tile" data-ln-go="shelf-shows"><span class="ln435-tile__ico" aria-hidden="true">🎙️</span><em id="ln435ShN">—</em><b>Top shows</b><span>Long-form shows and podcasts in the same player.</span></button>' +
        '<button type="button" class="ln435-tile" data-ln-go="shelf-originals"><span class="ln435-tile__ico" aria-hidden="true">✨</span><em id="ln435DdN">—</em><b>TSB originals</b><span>Our deep dives, read aloud by the app.</span></button>' +
        '<button type="button" class="ln435-tile" data-ln-filter="hi"><span class="ln435-tile__ico" aria-hidden="true">🇮🇳</span><em>हिंदी</em><b>Hindi listens</b><span>Stories and classics in Hindi.</span></button>' +
        '<button type="button" class="ln435-tile" data-ln-go="shelf-mine"><span class="ln435-tile__ico" aria-hidden="true">❤️</span><em id="ln435SaveN">—</em><b>Your shelf</b><span>Everything you saved for later.</span></button>' +
        '<button type="button" class="ln435-tile" data-ln-filter="all"><span class="ln435-tile__ico" aria-hidden="true">🔎</span><em>All</em><b>Search the room</b><span>Find a title, host or topic in one place.</span></button>' +
      '</div>';
    var anchor = host || hero;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(hub, anchor.nextSibling);
    hub.addEventListener("click", function (e) {
      var t = e.target.closest("[data-ln-go],[data-ln-filter]");
      if (!t) return;
      var filterName = t.getAttribute("data-ln-filter");
      if (filterName) {
        var chip = document.querySelector('#abSearchChips [data-abfilter="' + filterName + '"]');
        if (chip) { chip.click(); if (filterName === "all") { var si = document.getElementById("abSearchIn"); if (si) { si.focus(); go("#ln435Hub") && 0; } } }
        if (filterName !== "all") go("#shelf-books");
        return;
      }
      go("#" + t.getAttribute("data-ln-go"));
    });
    paintCounts();
    setTimeout(paintCounts, 1800);
    setTimeout(paintCounts, 4200);
  }

  function paintStats() {
    var meta = document.getElementById("ln435Meta");
    if (!meta) return;
    var ab = count(window.TSB_AUDIOBOOKS || {});
    var sh = count((window.TSB_PODCASTS || {}).shows || []);
    var dd = count(window.TSB_DEEPDIVES || []);
    if (!ab && !sh && !dd) return;
    meta.innerHTML =
      '<span class="ln435-stat"><b>' + ab + '</b>audiobooks</span>' +
      '<span class="ln435-stat"><b>' + sh + '</b>shows</span>' +
      '<span class="ln435-stat"><b>' + dd + '</b>deep dives</span>' +
      '<span class="ln435-stat">Free reading stays open</span>';
  }
  function paintCounts() {
    var ab = count(window.TSB_AUDIOBOOKS || {});
    var sh = count(((window.TSB_PODCASTS || {}).shows || []).concat(window.TSB_SHOWS_EXTRA || []));
    var dd = count(window.TSB_DEEPDIVES || []);
    var saved = 0;
    try { saved = window.TSB && TSB.bookmarks ? TSB.bookmarks.list().filter(function (x) { return x.indexOf("ab:") === 0 || x.indexOf("show:") === 0; }).length : 0; } catch (e) {}
    var set = function (id, v) { var n = document.getElementById(id); if (n && v) { n.textContent = v; n.style.display = ""; } };
    set("ln435AbN", ab);
    set("ln435ShN", sh);
    set("ln435DdN", dd);
    var nSave = document.getElementById("ln435SaveN");
    if (nSave) { nSave.textContent = saved ? String(saved) : "♡"; nSave.style.display = ""; }
    paintStats();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
