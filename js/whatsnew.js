/* Build 428: the upgrade screen finally says what changed.
   When TSB_BUILD moves and this reader has onboarded before, show a
   sheet listing the real changes of every build newer than the one
   they last saw (newest first, max 2). First-run readers are marked
   seen silently - onboarding already tells their story.
   Reopen any time: window.TSB_WHATSNEW_OPEN() (About links here). */
(function () {
  "use strict";
  var BUILD = String(window.TSB_BUILD || "430");
  var KEY = "tsb_whatsnew_seen";
  var NEWS = {
    "430": {
      title: "What's new in Build 430",
      points: [
        ["📻", "The player follows you everywhere", "Start a book or a podcast inside the app and the player keeps playing as you browse - even onto the book, author and graveyard shelves. One thumb rules it: swipe up for the full player, swipe down to shrink it, swipe sideways to send it away."],
        ["🚪", "Podcasts that actually open", "Every podcast feed now has four ways in - and remembers the one that worked for you - so shows load fast and reliably. Episode lists now show how long each episode runs."],
        ["🔎", "One search, the whole library", "Search a show name and we answer from three places at once: the shelf we already curate, the podcast directory, and thousands of free LibriVox audiobooks. Your recent searches are kept one tap away."],
        ["📐", "362 new rules of life", "The unspoken rules - zeigarnik effect, Parkinson's law, the Dunning-Kruger trap - each now has its own page in Learn: what it is, where it shows up, and how the great books use it."],
        ["❓", "Answers before you ask", "Book, author and topic shelves now answer the questions people actually search for - what are the key ideas, where should I start, what do readers ask."],
        ["🎁", "Two kits, sealed till you choose", "The Kit page now opens with a sealed investigation. Two mystery cases sit inside - pick one, watch it open properly (characters, the first call, a glance inside), and the full case PDF reaches your WhatsApp the same night. The printed box follows by post."]
      ]
    },
    "429": {
      title: "What's new in Build 429",
      points: [
        ["🎧", "Listening got a fair meter", "Sign in once and listen free for 10 minutes a week - counted only while sound is actually playing - plus a free 5-minute weekly top-up. Gold (₹99) removes the meter. Reading stays free forever."],
        ["⚖️", "Learn the principles", "51 ideas that run through the library - the Purple Cow, the 80/20 rule, Loss Aversion, the Habit Loop - each explained simply and linked to the books that teach it. Find them under Learn."],
        ["📦", "The Kit box, in 3D", "The Case 002 box now hovers on the Kit page and opens to show exactly what ships. Something wrong with an order? We fix it on WhatsApp first; cancelling stays one honest step away."],
        ["🧭", "Onboarding, unstuck", "The topic step no longer buries choices on smaller phones, and every question can be skipped - your shelf gets mixed for you."],
        ["❓", "Every author, one menu", "Author pages now open with a quick menu: the books, the questions they answer, all the lessons, and the principles they teach."]
      ]
    },
    "428": {
      title: "What's new in Build 428",
      points: [
        ["🔍", "Find any book in seconds", "The Books and Authors shelves now search as you type - try an author, a title, even a half-remembered word."],
        ["💀", "24 new autopsies (598 cases)", "Yes Bank, General Motors, PG&E, Tata Nano, Cruise, Brooks Brothers and more - each with where it began and how it fell."],
        ["📚", "Bestsellers, deepened", "$100M Offers, Rework, Never Split the Difference, The Power of Habit and 8 more flagships grew to 8-9 real lessons - no repeats."],
        ["💸", "UPI orders without screenshots", "Paying for the Kit? Save the 12-digit UTR on your bill and we match your payment automatically."],
        ["🧭", "Why do startups fail?", "A new guide answers it with six real autopsies - and every book page now shows its lesson count and minutes before you tap."]
      ]
    },
    "427": {
      title: "What's new in Build 427",
      points: [
        ["🖥️", "A real desktop reading desk", "Book and grave pages now use the full width of big screens in a calm two-column layout."],
        ["💀", "The Graveyard answers search", "Type a dead company's name in the library search and its case study appears beside the books."],
        ["📖", "68 deeper lessons", "Sapiens, Cosmos, Team of Rivals and 15 more flagships grew longer where the books deserved it."],
        ["🔗", "Meet the founder", "Jash Gandhi's LinkedIn is now linked from About and the founder card."]
      ]
    }
  };
  function seen() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function mark() { try { localStorage.setItem(KEY, BUILD); } catch (e) {} }
  function onboarded() { try { return JSON.parse(localStorage.getItem("tsb_onboarded") || "false") === true; } catch (e) { return false; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function buildsToShow() {
    var last = seen();
    if (last === BUILD) return [];
    var all = Object.keys(NEWS).sort(function (a, b) { return Number(b) - Number(a); });
    if (!last) return [BUILD];
    return all.filter(function (b) { return Number(b) > Number(last); }).slice(0, 2);
  }

  function open(force) {
    var list = force ? [BUILD] : buildsToShow();
    if (!list.length) return;
    if (document.getElementById("wnWrap")) return;
    var w = document.createElement("div");
    w.id = "wnWrap"; w.className = "wn";
    var secs = list.map(function (b) {
      var n = NEWS[b]; if (!n) return "";
      return '<div class="wn-kick">' + esc(n.title.toUpperCase()) + '</div>' +
        n.points.map(function (p) {
          return '<div class="wn-row"><span class="wn-ic">' + p[0] + '</span><div><b>' + esc(p[1]) + '</b><p>' + esc(p[2]) + "</p></div></div>";
        }).join("");
    }).join('<div class="wn-div"></div>');
    w.innerHTML = '<div class="wn-bg" data-wnx></div><div class="wn-sh" role="dialog" aria-modal="true" aria-label="What is new">' +
      '<div class="wn-grab" data-wnx></div>' +
      '<div class="wn-hd"><span class="wn-badge">✦ UPDATED</span><button type="button" class="wn-x" data-wnx aria-label="Close">✕</button></div>' +
      secs +
      '<a class="wn-cta" href="index.html#library" data-wnx>START READING →</a>' +
      '<a class="wn-sub" href="about.html" data-wnx>Full changelog on About →</a>' +
      "</div>";
    document.body.appendChild(w);
    requestAnimationFrame(function () { w.classList.add("on"); });
    function close() {
      w.classList.remove("on"); mark();
      document.removeEventListener("keydown", key);
      setTimeout(function () { w.remove(); }, 300);
    }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    w.addEventListener("click", function (e) { if (e.target.closest("[data-wnx]")) close(); });
  }

  window.TSB_WHATSNEW_OPEN = function () { open(true); };

  function boot() {
    if (!/index\.html$|\/$/.test(location.pathname) && location.pathname !== "") return;
    if (!onboarded()) { mark(); return; }       /* first run: onboarding speaks */
    if (!buildsToShow().length) return;
    setTimeout(open, 1400);                      /* let Today settle first */
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
