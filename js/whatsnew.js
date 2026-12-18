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
    "433": {
      title: "What's new in Build 433",
      points: [
        ["\ud83d\udcda", "Library reaches 803 books", "803 books distilled into 6,180 lessons, 7,527 minutes of reading. 39 new books added with full content and covers."],
        ["\ud83d\udc80", "Graveyard grows to 634", "36 new autopsies: Tyco, Steinhoff, RBS, Cafe Coffee Day, PMC Bank, Manpasand and more."],
        ["\udcdd", "Notebook rebuilt", "A calmer, simpler paper-first notebook. Storage, export, share and publish stay."],
        ["\ud83d\udcb0", "\u20b9149 cheat-sheet pass", "75 days of PDF cheat-sheets for \u20b9149. The \u20b949 pass copy is removed."],
        ["\u2728", "About and account refresh", "Film-style About, profile and settings. Gold Lock on the Home Originals rail. Login script fixed."]
      ]
    },
    "431": {
      title: "What's new in Build 431",
      points: [
        ["❓", "Ask the Library, everywhere", "A big Ask button now sits on the home page, on every book, and in Learn. Ask answers from all 705 books, the 362 unspoken rules, the 51 principles, 5,395 lessons and 598 graves - and its suggested questions are picked for you, fresh every day."],
        ["🌍", "The library in 23 languages", "Book summaries now exist in Hindi, Bengali, Tamil, Telugu, Marathi, Urdu and 17 more languages. Tap one and the book opens right here, in that language."],
        ["🎧", "Listening: 3 books a week, free", "Free listening is now simple: 3 books or shows every week, counted only when a new title actually starts. One more is on us if you ask. Gold (₹99) lifts the limit completely."],
        ["🧠", "A shelf that learns your taste", "The app now remembers what you read, search and listen to - on this device, and in your account when you sign in - so your daily quote, suggestions and shelf fit you. It is never sold, and there are no third-party trackers."],
        ["🚪", "Found us on Google? The first book is on us", "Land on a book from search and read it fully, free. Wander further and we will ask you to sign in - free, a minute, nothing hidden."],
        ["⚡", "Faster, and it answers instantly", "The old loading screen is gone for good. Post a story or a comment and it appears the moment you tap - the library catches up behind it."],
        ["🌧️", "Books for the season you're in", "Heartbroken? Burnt out? Starting over after a failure? A new shelf picks the right books for the weather you're in, and five new shelves joined the library - including When Things Fall Apart, Option B and Burnout."],
        ["📚", "Every page is now a real read", "Book and shelf pages grew into full articles: the psychology under the book, the rule of life it teaches, and doors to keep reading - not just a summary and a list."],
        ["📦", "The kits, up close", "Kit One and Kit Two now show themselves as real cases you can open - tap a pack and it bursts open. Order a physical case file of printed documents, delivered to your door (COD available)."]
      ]
    },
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
        ["🎧", "Listening got a fair meter", "Sign in once and listen free for 10 minutes a week - counted only while sound is actually playing - plus a free 5-minute weekly top-up. Gold (₹99) removes the meter. Reading stays free."],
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
      '<a class="wn-cta" href="home.html#library" data-wnx>START READING →</a>' +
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
    /* v432: never auto-open the update sheet again. Readers asked for zero
       update popups, so the sheet is now opt-in only (About -> What's new,
       or window.TSB_WHATSNEW_OPEN()). We still stamp the build so a stale
       build number can never trigger it later. */
    mark();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
