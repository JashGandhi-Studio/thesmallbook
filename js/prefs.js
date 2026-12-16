/* ============================================================
   THESMALLBOOK, PREFS & GAMIFICATION ENGINE
   Theme, bookmarks, progress, streaks, achievements, levels.
   Include on every page BEFORE other scripts.
   ============================================================ */

(function () {
  /* ---------- where the worker lives ----------
     A page nested in a folder (books/, authors/, pseo/books-like/) resolved
     "sw.js" against its own folder, so it asked for /pseo/books-like/sw.js,
     which does not exist: the browser logged a 404 and the app never installed
     offline for anyone whose first visit was an SEO page. The root is taken
     from this file's own address instead, so it is right at every depth and
     still right if the app is served from a subfolder. */
  var SELF_SRC = (document.currentScript && document.currentScript.src) || "";
  function swUrl() {
    if (SELF_SRC) {
      try { return new URL("../sw.js", SELF_SRC).href; } catch (e) {}
    }
    return "sw.js";
  }

  /* ---------- tiny storage helpers ---------- */
  function get(key, def) {
    if (window.TSB && TSB.store) return TSB.store.get(key, def);
    try { const v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? def : v; }
    catch (e) { return def; }
  }
  function set(key, val) {
    if (window.TSB && TSB.store) TSB.store.set(key, val);
    else try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    /* v337: reading work syncs, device appearance never does. */
    if (/^tsb_(progress|bookmarks|plans|streak|days|birthday|read_books|highlights_v1|interests|ob_lead|mind|read_minutes|read_style|read_when|starter_shelf|last_book)$/.test(key)) {
      try { window.dispatchEvent(new CustomEvent("tsb:reading-change", { detail: { key: key } })); } catch (e2) {}
    }
  }

  /* ---------- accent colour (picked in the You window) ---------- */
  try {
    var acc = JSON.parse(localStorage.getItem("tsb_accent"));
    if (acc && /^#[0-9a-f]{6}$/i.test(acc)) {
      /* accent = the action bar's selection pill ONLY, app stays classic */
      document.documentElement.style.setProperty("--tsb-bar-accent", acc);
    }
  } catch (e) {}

  /* ---------- keep the service worker honest: re-check on every load,
     so a deploy can never leave a phone on the previous version ---------- */
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); });
    }
  } catch (e) {}

  /* library display mode (cozy / compact / list), pre-paint, no flash */
  try {
    var lv = JSON.parse(localStorage.getItem("tsb_lib_view"));
    if (lv === "compact") document.documentElement.classList.add("tsb-libview-compact");
    else if (lv === "list") document.documentElement.classList.add("tsb-libview-list");
  } catch (e) {}
  /* 📐 app display size: the app's OWN scale, never the phone's font size.
     default = 663px layout viewport (the locked, proper look);
     big / bigger narrow the layout viewport so everything reads larger. */
  function applyAppSize(v) {
    /* Default = the app's normal responsive size on every phone (the
       phone's own font zoom can't distort layouts, text-size-adjust
       is pinned to 100% in CSS). Big/Bigger scale the app's OWN type. */
    try {
      if (v === "small") document.documentElement.style.fontSize = "14px";
      else if (v === "big") document.documentElement.style.fontSize = "18px";
      else if (v === "bigger") document.documentElement.style.fontSize = "20px";
      else document.documentElement.style.fontSize = "";
    } catch (e) {}
  }
  var appSize = "default";
  try { appSize = JSON.parse(localStorage.getItem("tsb_appsize")) || "default"; } catch (e) {}
  applyAppSize(appSize);
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-appsize]") : null;
    if (!b) return;
    var v = b.getAttribute("data-appsize");
    try { localStorage.setItem("tsb_appsize", JSON.stringify(v)); } catch (e2) {}
    applyAppSize(v);
    document.querySelectorAll("[data-appsize]").forEach(function (x) { x.classList.toggle("on", x === b); });
  });
  document.addEventListener("DOMContentLoaded", function () {
    try {
      var cur = JSON.parse(localStorage.getItem("tsb_appsize")) || "default";
      document.querySelectorAll("[data-appsize]").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-appsize") === cur); });
    } catch (e) {}
  });

  /* font style (modern / serif / clean), pre-paint */
  try {
    var fst = JSON.parse(localStorage.getItem("tsb_fontstyle"));
    if (fst === "serif") document.documentElement.classList.add("tsb-font-serif");
    else if (fst === "clean") document.documentElement.classList.add("tsb-font-clean");
  } catch (e) {}

  /* ---------- theme ---------- */
  const SVG_MOON = '<svg class="nav-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  const SVG_SUN = '<svg class="nav-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';

  const theme = {
    isDark: () => document.documentElement.classList.contains("dark"),
    getMode() {
      const m = get("tsb_theme", "auto");
      return (m === "dark" || m === "light" || m === "auto") ? m : "auto";
    },
    set(mode) {
      const clean = (mode === "dark" || mode === "light" || mode === "auto") ? mode : "auto";
      set("tsb_theme", clean);
      theme.apply();
    },
    apply() {
      const mode = theme.getMode();
      const hr = new Date().getHours();
      const isNight = (hr < 6 || hr >= 18);
      const isExplicitDark = mode === "dark";
      const isExplicitLight = mode === "light";
      const wantDark = isExplicitDark || (!isExplicitLight && isNight);
      document.documentElement.classList.toggle("dark", wantDark);
      /* keep the phone status bar in sync instantly (no flash next load) */
      try {
        var m = document.querySelector('meta[name="theme-color"]');
        if (m) m.content = wantDark ? "#16130e" : "#ffc800";
      } catch (e) {}
      document.querySelectorAll("[data-theme-toggle]").forEach((b) => (b.innerHTML = wantDark ? SVG_SUN : SVG_MOON));
      if (wantDark) achv.award("night-owl");
    },
    toggle() {
      const next = theme.isDark() ? "light" : "dark";
      theme.set(next);
    }
  };

  // Immediate pre-paint theme application
  try { theme.apply(); } catch (e) {}

  // Match system changes dynamically when in auto mode
  try {
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
        if (theme.getMode() === "auto") theme.apply();
      });
    }
  } catch (e) {}

  /* ---------- bookmarks ---------- */
  const bookmarks = {
    list: () => get("tsb_bookmarks", []),
    has: (id) => bookmarks.list().includes(id),
    toggle(id) {
      const l = bookmarks.list();
      const i = l.indexOf(id);
      if (i >= 0) l.splice(i, 1); else l.push(id);
      set("tsb_bookmarks", l);
      if (l.length >= 1) achv.award("bookmark-1");
      if (l.length >= 5) achv.award("bookmark-5");
      if (l.length >= 10) achv.award("bookmark-10");
      return i < 0;
    }
  };

  /* ---------- reading progress ---------- */
  const progress = {
    all: () => get("tsb_progress", {}),
    forBook: (id) => (progress.all()[id] || []),
    markRead(bookId, idx) {
      const all = progress.all();
      const arr = all[bookId] || [];
      if (!arr.includes(idx)) {
        arr.push(idx);
        all[bookId] = arr;
        set("tsb_progress", all);
        // v203: live-sync to cloud so profile "X/3138 lessons" updates the moment a lesson is read
        try { if (window.TSB_COMMUNITY && TSB_COMMUNITY.signedIn && TSB_COMMUNITY.signedIn()) TSB_COMMUNITY.syncProgress(true); } catch (e) {}
        const total = progress.totalRead();
        if (total >= 1) achv.award("first-lesson");
        if (total >= 10) achv.award("lessons-10");
        if (total >= 50) achv.award("lessons-50");
        if (total >= 150) achv.award("lessons-150");
        if (total >= 25) achv.award("lessons-25");
        if (total >= 100) achv.award("lessons-100");
        if (total >= 300) achv.award("lessons-300");
      }
      return arr.length;
    },
    totalRead() {
      const all = progress.all();
      return Object.values(all).reduce((n, a) => n + a.length, 0);
    }
  };

  /* ---------- action plan checklists ---------- */
  const plans = {
    forBook: (id) => (get("tsb_plans", {})[id] || []),
    toggle(bookId, idx, planLength) {
      const all = get("tsb_plans", {});
      const arr = all[bookId] || [];
      const i = arr.indexOf(idx);
      if (i >= 0) arr.splice(i, 1); else arr.push(idx);
      all[bookId] = arr;
      set("tsb_plans", all);
      if (arr.length >= planLength) achv.award("plan-complete");
      return i < 0;
    }
  };

  /* ---------- streak ---------- */
  /* v426: THE STREAK LIVES ON THE READER'S CLOCK, not on UTC. This used
     to take the day from toISOString() (UTC), so in India the streak day
     rolled at 5:30 AM: reading at 1 AM counted as yesterday, and a
     reader who opened the app on two consecutive local days could still
     watch the streak reset. One local-day definition now serves the
     streak, the day log and the reading birthday alike. */
  function localDayNum(t) {
    t = (t == null ? Date.now() : t);
    return Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);
  }
  function localDayKey(t) { return new Date(localDayNum(t) * 864e5).toISOString().slice(0, 10); }
  const streak = {
    touch() {
      const dn = localDayNum();
      const today = localDayKey();
      const s = get("tsb_streak", { last: "", count: 0 });
      if (s.last === today) return s.count;
      const yesterday = new Date((dn - 1) * 864e5).toISOString().slice(0, 10);
      /* v331: Gold's streak freeze. Miss exactly one day and, once a month,
         the streak carries on instead of resetting. */
      const dayBefore = new Date((dn - 2) * 864e5).toISOString().slice(0, 10);
      let frozen = false;
      try {
        const month = today.slice(0, 7);
        if (s.last === dayBefore && s.count > 0 && window.TSB_GOLD && TSB_GOLD.isGold() && get("tsb_streak_freeze", "") !== month) {
          set("tsb_streak_freeze", month);
          frozen = true;
        }
      } catch (e) {}
      s.count = (s.last === yesterday || frozen) ? s.count + 1 : 1;
      s.last = today;
      set("tsb_streak", s);
      /* v281: the day log + reading birthday behind the Year-in-Review card */
      try {
        const days = get("tsb_days", []);
        if (!days.includes(today)) { days.push(today); set("tsb_days", days.slice(-400)); }
        if (!get("tsb_birthday", "")) set("tsb_birthday", today);
      } catch (e) {}
      if (s.count >= 3) achv.award("streak-3");
      if (s.count >= 7) achv.award("streak-7");
      if (s.count >= 30) achv.award("streak-30");
      if (s.count >= 14) achv.award("streak-14");
      if (s.count >= 60) achv.award("streak-60");
      return s.count;
    },
    count: () => get("tsb_streak", { last: "", count: 0 }).count
  };

  /* ---------- levels ---------- */
  const LEVELS = [
    { at: 0, name: "Apprentice", icon: "🐣" },
    { at: 10, name: "Bookworm", icon: "🐛" },
    { at: 30, name: "Deep Reader", icon: "🤓" },
    { at: 75, name: "Scholar", icon: "🎓" },
    { at: 150, name: "Sage", icon: "🧙" },
    { at: 300, name: "Enlightened", icon: "✨" }
  ];
  function levelFor(n) {
    let cur = LEVELS[0], next = null;
    for (let i = 0; i < LEVELS.length; i++) {
      if (n >= LEVELS[i].at) cur = LEVELS[i];
      else { next = LEVELS[i]; break; }
    }
    return { ...cur, next, read: n };
  }

  /* ---------- achievements ---------- */
  const ACHV = {
    "first-open": { icon: "📖", name: "First Steps", desc: "Opened your first book" },
    "first-lesson": { icon: "🧠", name: "Lesson One", desc: "Read your first lesson" },
    "lessons-10": { icon: "⚡", name: "Getting Wiser", desc: "Read 10 lessons" },
    "lessons-50": { icon: "🔥", name: "Knowledge Machine", desc: "Read 50 lessons" },
    "lessons-150": { icon: "🚀", name: "Unstoppable", desc: "Read 150 lessons" },
    "book-complete": { icon: "🏆", name: "Finisher", desc: "Read every lesson of a book" },
    "bookmark-1": { icon: "❤️", name: "Curator", desc: "Bookmarked your first book" },
    "bookmark-5": { icon: "📚", name: "Shelf Builder", desc: "Bookmarked 5 books" },
    "streak-3": { icon: "🔥", name: "On a Roll", desc: "3-day reading streak" },
    "streak-7": { icon: "💪", name: "Habit Formed", desc: "7-day reading streak" },
    "streak-30": { icon: "👑", name: "Atomic Reader", desc: "30-day reading streak" },
    "plan-complete": { icon: "✅", name: "Action Taker", desc: "Completed a 5-step action plan" },
    "story-published": { icon: "✍️", name: "Storyteller", desc: "Published a community story" },
    "night-owl": { icon: "🌙", name: "Night Owl", desc: "Switched to dark mode" },
    "scroller-1": { icon: "✋", name: "Air Touch", desc: "Scrolled a page with your hand" },
    "explorer": { icon: "🎲", name: "Explorer", desc: "Used the Surprise Me button" },
    "lessons-25": { icon: "🧩", name: "Puzzle Solver", desc: "Read 25 lessons" },
    "lessons-100": { icon: "💎", name: "Diamond Mind", desc: "Read 100 lessons" },
    "lessons-300": { icon: "🐉", name: "Dragon Reader", desc: "Read 300 lessons" },
    "book-complete-3": { icon: "📕", name: "Trilogy", desc: "Finished 3 books completely" },
    "book-complete-10": { icon: "🏅", name: "Shelf Master", desc: "Finished 10 books completely" },
    "bookmark-10": { icon: "🛋️", name: "Library Owner", desc: "Bookmarked 10 books" },
    "streak-14": { icon: "⏳", name: "Marathoner", desc: "14-day reading streak" },
    "streak-60": { icon: "🌋", name: "Unstoppable Force", desc: "60-day reading streak" },
    "ask-1": { icon: "💬", name: "Curious Mind", desc: "Asked the library a question" },
    "listener": { icon: "🎧", name: "Listener", desc: "Listened to a book with audio" },
    "ghoul": { icon: "👻", name: "Grave Digger", desc: "Visited the Graveyard" },
    "scanner": { icon: "📷", name: "Cover Scanner", desc: "Scanned a book cover" },
    "polyglot": { icon: "🌏", name: "Polyglot", desc: "Read in a language other than English" },
    "sharer": { icon: "🎴", name: "Card Creator", desc: "Generated a share card" },
    "featured-author": { icon: "🏆", name: "Featured Author", desc: "Your story hit the Story of the Week slot" }
  };

  const achv = {
    list: () => { const v = get("tsb_achv", []); return Array.isArray(v) ? v : []; },
    award(id, silent) {
      if (!ACHV[id]) return;
      const l = achv.list();
      if (l.includes(id)) return;
      l.push(id);
      set("tsb_achv", l);
      if (!silent) achv.popup(ACHV[id]);
    },
    /* one banner at a time, never a pile of them, never on top of the dock */
    _q: [],
    _busy: false,
    popup(a) {
      if (!a) return;
      if (achv._busy) { if (achv._q.length < 3) achv._q.push(a); return; }
      achv._busy = true;
      const el = document.createElement("div");
      el.className = "achvpop";
      el.innerHTML = `<span class="achvpop__icon">${a.icon}</span>
        <div><div class="achvpop__title">Unlocked</div>
        <div class="achvpop__name">${a.name}</div>
        <div class="achvpop__desc">${a.desc}</div></div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add("show"));
      setTimeout(() => {
        el.classList.remove("show");
        setTimeout(() => {
          el.remove();
          achv._busy = false;
          const next = achv._q.shift();
          if (next) achv.popup(next);
        }, 380);
      }, 3600);
    },
    defs: ACHV
  };

  /* ---------- last read ---------- */
  const lastRead = {
    set: (id) => set("tsb_last", { id, ts: Date.now() }),
    get: () => get("tsb_last", null)
  };

  /* ---------- backup & restore (carry progress across devices) ---------- */
  const backup = {
    export() {
      const data = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf("tsb_") === 0) data[k] = localStorage.getItem(k);
      }
      const payload = { app: "thesmallbook", version: 1, saved: new Date().toISOString(), data };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "thesmallbook-backup.json";
      a.click();
      URL.revokeObjectURL(a.href);
    },
    import(file, cb) {
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (!parsed || parsed.app !== "thesmallbook" || !parsed.data) throw new Error("bad file");
          Object.entries(parsed.data).forEach(([k, v]) => {
            if (k.indexOf("tsb_") === 0) localStorage.setItem(k, v);
          });
          cb(true);
        } catch (e) { cb(false); }
      };
      r.onerror = () => cb(false);
      r.readAsText(file);
    }
  };

  /* ---------- expose ---------- */
  /* 🇮🇳 INDIAN BOOKS, filter helper (authors + known Indian-origin books) */
  const INDIAN_AUTHORS = [
    "shiv khera", "a.p.j. abdul kalam", "apj abdul kalam", "gaur gopal das",
    "sadhguru", "devdutt pattanaik", "rashmi bansal", "prakash iyer",
    "sanjeev sanyal", "gurcharan das", "saurabh mukherjea", "ashneer grover",
    "amish tripathi", "ankur warikoo", "raj shamani", "radhakrishnan pillai",
    "raguram rajan", "chetan bhagat", "navi radjou", "amartya sen",
    "r. gopalakrishnan", "nandan nilekani", "harish bhat", "subhash chandra",
    "jay shetty", "om swami", "sudha murty", "n. r. narayana murthy",
    "azim premji", "ravi subramanian", "parag anand", "kiran bedi",
    "paramahansa yogananda", "deepak chopra", "mahatma gandhi", "rujuta diwekar",
    "mohnish pabrai", "abhijit banerjee", "subroto bagchi", "shwetabh gangwar", "ronnie screwvala", "renuka gavrani",
    "sachin tendulkar", "sunil khilnani", "a.l. basham", "suketu mehta", "b.r. ambedkar", "pavan k. varma", "harsha bhogle", "yuvraj singh", "j. krishnamurti", "e. sreedharan", "sudha murty", "sanjaya baru"
  ];
  function isIndianBook(id) {
    try {
      const b = (window.BOOKS || []).find((x) => x.id === id);
      if (!b) return false;
      const a = String(b.author || "").toLowerCase();
      return INDIAN_AUTHORS.some((k) => a.includes(k));
    } catch (e) { return false; }
  }

  /* badges from other pages (scanner, language) via localStorage flags */
  try {
    if (get("tsb_flag_scanned", false)) { achv.award("scanner"); set("tsb_flag_scanned", ""); }
    if (get("tsb_flag_polyglot", false)) { achv.award("polyglot"); set("tsb_flag_polyglot", ""); }
  } catch (e) {}

  function completedCount() {
    const all = progress.all();
    const books = (window.BOOKS || []).filter((b) => all[b.id] && all[b.id].length >= b.lessons.length);
    return books.length;
  }

  /* ---------- v207: interest signals (what you read → smarter pushes) ---------- */
  const interest = {
    ping(cat) {
      if (!cat) return;
      try {
        const all = get("tsb_interests", []);
        all.push(String(cat).toLowerCase().trim());
        set("tsb_interests", all.slice(-80));
      } catch (e) {}
    },
    top(n) {
      const counts = {};
      (get("tsb_interests", [])).forEach(function (c) { counts[c] = (counts[c] || 0) + 1; });
      try {
        const d = get("tsb_onboard_draft", null);
        if (d && Array.isArray(d.shelves)) d.shelves.forEach(function (c) {
          const k = String(c).toLowerCase().trim();
          if (k) counts[k] = (counts[k] || 0) + 2;
        });
      } catch (e) {}
      /* only real library categories count (tag pings like 'habits' are ignored),
         case-insensitive so onboard 'Productivity' == interest 'productivity' */
      const cats = new Set();
      try { (window.BOOKS || []).forEach(function (b) { cats.add(String(b.category).toLowerCase()); }); } catch (e) {}
      const out = [];
      Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })
        .forEach(function (k) { if (cats.has(k.toLowerCase())) out.push(k); });
      return out.slice(0, n || 4);
    }
  };

  /* ---------- v212: notification sounds (choosable in Settings; de). Played on live toasts ---------- */
  var SOUND_KEY = "tsb_sound";
  var SOUND_NAMES = { ding: "Soft ding", chime: "Bright chime", pop: "Pop", off: "Off" };
  var _sndAudio = {};
  function soundGet() {
    try { var v = localStorage.getItem(SOUND_KEY); return SOUND_NAMES[v] ? v : "ding"; } catch (e) { return "ding"; }
  }
  function soundSet(v) { try { localStorage.setItem(SOUND_KEY, SOUND_NAMES[v] ? v : "ding"); } catch (e) {} }
  var _sndLast = 0;
  function soundPlay() {
    try {
      if (typeof Audio === "undefined") return;
      var pick = soundGet();
      if (pick === "off") return;
      /* v432: one crisp sound per event, never a machine-gun burst when two
         listeners fire together, plus a small haptic tap where supported. */
      var t = Date.now();
      if (t - _sndLast < 700) return;
      _sndLast = t;
      try { if (navigator.vibrate) navigator.vibrate(9); } catch (eV) {}
      var lib = window.TSB_SOUNDS || {};
      var src = lib[pick];
      if (!src) return;
      var a = _sndAudio[pick];
      if (!a) { a = new Audio("data:audio/wav;base64," + src); a.preload = "auto"; _sndAudio[pick] = a; }
      try { a.pause(); a.currentTime = 0; } catch (eR) {}
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
  }
  /* v418: merge, never replace. TSB.store, TSB.telemetry and the
     founder identity register on the same object; wiping it here
     used to silently unregister every service loaded earlier. */
  window.TSB = Object.assign(window.TSB || {}, { get, set, theme, bookmarks, progress, plans, streak, levelFor, achv, lastRead, backup, isIndianBook, completedCount, interest, sound: { get: soundGet, set: soundSet, play: soundPlay } });

  /* Amazon affiliate link builder, direct product page when we know the
     ASIN (converts better), search fallback for everything else. */
  window.TSB.amazonLink = function (title, author, bookId) {
    const cfg = window.TSB_CONFIG || {};
    const tag = cfg.AMAZON_TAG || "thesmallbook-21";
    const asin = bookId && cfg.AMAZON_ASINS && cfg.AMAZON_ASINS[bookId];
    if (asin) return "https://www.amazon.in/dp/" + asin + "?tag=" + tag;
    const q = encodeURIComponent(String(title) + " " + String(author || "").split("&")[0].trim() + " book");
    return "https://www.amazon.in/s?k=" + q + "&tag=" + tag;
  };

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    theme.apply();
    // bind theme toggles
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      b.innerHTML = theme.isDark() ? SVG_SUN : SVG_MOON;
      b.addEventListener("click", theme.toggle);
    });
    // streak tick
    streak.touch();
  });

  /* ---------- ✍️ STORIES TRANSITION, every stories.html link, site-wide ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('a[href$="stories.html"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        let ov = document.getElementById("storyTransition");
        if (!ov) {
          ov = document.createElement("div");
          ov.id = "storyTransition";
          ov.className = "story-transition";
          ov.innerHTML =
            '<div class="story-transition__pen">✍️</div>' +
            '<div class="story-transition__line"></div>' +
            '<div class="story-transition__text">Opening the Story Shelf</div>' +
            '<div class="story-transition__sub">real readers · real turning points · your name next?</div>';
          document.body.appendChild(ov);
        }
        requestAnimationFrame(() => ov.classList.add("on"));
        setTimeout(() => { location.href = link.href; }, 950);
      });
    });
  });

  /* ---------- PWA ---------- */
  /* a control that is wired in JS should never also jump the page to the top:
     one delegated rule instead of six different anchors to audit */
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest('a[href="#"]') : null;
    if (a) e.preventDefault();
  }, true);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(swUrl()).then((reg) => {
        try { if (reg && reg.update) reg.update(); } catch (eU) {}
        /* v397: the offline copy fills itself AFTER the screen is up, not
           during the first load. The worker saves only the shell at install
           time; this is the nudge that says "now you may have the rest". It
           waits for idle and for the reader to stop tapping, asks for the
           fill once per open, and the worker skips anything already saved. */
        var nudge = function () {
          try {
            var c = navigator.connection || {};
            if (c.saveData) return;
            if (/^(slow-)?2g$/.test(c.effectiveType || "")) return;
            var sw = navigator.serviceWorker.controller || (reg && reg.active);
            if (sw && sw.postMessage) sw.postMessage({ type: "tsb-warm" });
          } catch (eW) {}
        };
        var later = function () { setTimeout(nudge, 2500); };
        if (document.readyState === "complete") later();
        else window.addEventListener("load", later, { once: true });
      }).catch(() => {});
      /* a deployed update takes over → reload ONCE so signed-in readers
         never sit on a stale build (accounts live in localStorage/Supabase,
         untouched by cache purges) */
      /* a worker handover must NEVER reload the page: the old auto-reload
         raced the new worker's activation and the old cache deletion, and
         phones wedged in an endless loading state. Version freshness is
         handled by the ?v= refs and the cache version bump alone. */
      void 0;
    });
  }
})();

  /* broken cover image → clean branded placeholder (never a torn-img glyph) */
  document.addEventListener("error", function (e) {
    var el = e.target;
    if (!el || el.tagName !== "IMG") return;
    if (!/aq-src__img|ob-book/.test(el.className || "")) return;
    if (el.getAttribute("data-fb")) return;
    el.setAttribute("data-fb", "1");
    el.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 93"><rect width="66" height="93" rx="7" fill="#ffc800"/><rect x="5" y="5" width="56" height="83" rx="5" fill="none" stroke="#14100a" stroke-width="3"/><text x="33" y="60" font-size="34" text-anchor="middle">\u{1F4D5}</text></svg>'
    );
  }, true);

/* v319: reader text size chosen in Settings rides every page from the first paint */
try {
  var tsz = localStorage.getItem("tsb_textsize");
  if (tsz && tsz !== "n") document.documentElement.setAttribute("data-ts", tsz);
} catch (eTs) {}

/* ultra-quick link prefetching: instant page transitions on pointerdown and hover */
(function initUltraQuickLinks() {
  if (typeof window === "undefined" || !window.document) return;
  var prefetched = new Set();

  /* v389 · a link to the reader also warms that book's lesson text.
     Opening book.html fetched the chapter; opening the reader from a card did not,
     so the same book read instantly from one path and wordlessly from another. */
  function warmLesson(url) {
    try {
      var m = /[?&]id=([^&#]+)/.exec(url || "");
      if (!m || !/reader\.html|book\.html/.test(url)) return;
      var id = decodeURIComponent(m[1]);
      var v = window.TSB_BUILD || "388";
      var key = "tsb_warm_" + id;
      if (warmLesson.done && warmLesson.done[key]) return;
      warmLesson.done = warmLesson.done || {}; warmLesson.done[key] = 1;
      if (window.TSB_LESSONS && window.TSB_LESSONS.ensure) { window.TSB_LESSONS.ensure(id, function () {}); return; }
      var l = document.createElement("link");
      l.rel = "prefetch"; l.href = "data/lessons/" + encodeURIComponent(id) + ".js?v=" + v;
      document.head.appendChild(l);
    } catch (e) {}
  }
  function prefetchUrl(url) {
    warmLesson(url);
    if (!url || prefetched.has(url)) return;
    try {
      var u = new URL(url, location.href);
      if (u.origin !== location.origin) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      if (/\.(jpg|png|webp|mp3|zip|pdf)$/i.test(u.pathname)) return;
      prefetched.add(url);
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.href = url;
      link.as = "document";
      document.head.appendChild(link);
    } catch (e) {}
  }

  function onPointer(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var href = a.getAttribute("href");
    if (href && !href.startsWith("#") && !href.startsWith("javascript:") && !href.startsWith("mailto:") && !href.startsWith("tel:")) {
      prefetchUrl(a.href);
    }
  }

  document.addEventListener("pointerenter", onPointer, { capture: true, passive: true });
  document.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
  document.addEventListener("touchstart", onPointer, { capture: true, passive: true });
})();

/* v404: one quiet housekeeping pass. Old Gold code flags, feed caches that
   have gone stale, and shelf or progress rows pointing at books, shows or
   audiobooks the catalogue no longer contains are removed. Anything still
   in the catalogue, and anything the cleanup cannot identify, is left alone. */
(function cleanupStaleData() {
  function parse(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function basicCleanup() {
    if (localStorage.getItem("tsb_cleanup_404") === "1") return;
    ["tsb_gold_active", "tsb_verified_membership", "gold_member_pass", "plan_tier", "ypg_payment_verified"].forEach(function (key) {
      try { localStorage.removeItem(key); } catch (e) {}
    });
    var last = parse("tsb_audio_last");
    var lastKey = last && last.key ? String(last.key) : "";
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k) keys.push(k); }
    keys.forEach(function (key) {
      if (key.indexOf("tsb_feed_") === 0 || key.indexOf("tsb_feed_good_") === 0) {
        var feed = parse(key);
        if (!feed || !feed.at || Date.now() - Number(feed.at) > 30 * 864e5) {
          try { localStorage.removeItem(key); } catch (e) {}
        }
      }
      if (key.indexOf("tsb_audio_pos_") === 0) {
        var pos = parse(key);
        var queueKey = key.slice("tsb_audio_pos_".length);
        if (queueKey !== lastKey && pos && pos.at && Date.now() - Number(pos.at) > 180 * 864e5) {
          try { localStorage.removeItem(key); } catch (e2) {}
        }
      }
      var nowD = new Date();
      var todayKey = nowD.getFullYear() + "-" + String(nowD.getMonth() + 1).padStart(2, "0") + "-" + String(nowD.getDate()).padStart(2, "0");
      if (key.indexOf("tsb_spark_done_") === 0 && key !== "tsb_spark_done_" + todayKey) {
        try { localStorage.removeItem(key); } catch (e3) {}
      }
    });
    try { localStorage.setItem("tsb_cleanup_404", "1"); } catch (e4) {}
  }
  function catalogCleanup() {
    if (localStorage.getItem("tsb_cleanup_catalog_404") === "1") return true;
    var books = window.BOOKS || window.TSB_BOOKS || [];
    if (!books.length) return false;
    var bookIds = {};
    books.forEach(function (b) { if (b && b.id) bookIds[b.id] = 1; });
    var abIds = {};
    var AB = window.TSB_AUDIOBOOKS || {};
    Object.keys(AB).forEach(function (id) { abIds[id] = 1; });
    var gotAb = parse("tsb_ab_got") || {};
    Object.keys(gotAb || {}).forEach(function (id) { abIds[id] = 1; });
    var showIds = {};
    var D = window.TSB_PODCASTS || {};
    (D.shows || []).concat(window.TSB_SHOWS_EXTRA || []).forEach(function (s) { if (s && s.id) showIds[s.id] = 1; });
    if (D.originals && D.originals.id) showIds[D.originals.id] = 1;
    var gotShows = parse("tsb_show_got") || {};
    Object.keys(gotShows || {}).forEach(function (id) { showIds[id] = 1; });

    var marks = parse("tsb_bookmarks");
    if (Array.isArray(marks)) {
      write("tsb_bookmarks", marks.filter(function (id) {
        if (typeof id !== "string") return false;
        if (id.indexOf("ab:") === 0) return !Object.keys(abIds).length || !!abIds[id.slice(3)];
        if (id.indexOf("show:") === 0) return !Object.keys(showIds).length || !!showIds[id.slice(5)];
        if (id.indexOf(":") >= 0) return true;
        return !!bookIds[id];
      }));
    }
    var progress = parse("tsb_progress");
    if (progress && typeof progress === "object" && !Array.isArray(progress)) {
      Object.keys(progress).forEach(function (id) { if (!bookIds[id]) delete progress[id]; });
      write("tsb_progress", progress);
    }
    var readBooks = parse("tsb_read_books");
    if (Array.isArray(readBooks)) write("tsb_read_books", readBooks.filter(function (id) { return !!bookIds[id]; }));
    var highlights = parse("tsb_highlights_v1");
    if (highlights && typeof highlights === "object" && !Array.isArray(highlights)) {
      Object.keys(highlights).forEach(function (id) { if (!bookIds[id]) delete highlights[id]; });
      write("tsb_highlights_v1", highlights);
    }
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i); if (key) keys.push(key); }
    keys.forEach(function (key) {
      var id = "";
      if (key.indexOf("tsb_reader_pos_") === 0 && key.indexOf("tsb_reader_pos_updated_") !== 0) id = key.slice("tsb_reader_pos_".length);
      if (key.indexOf("tsb_reader_pos_updated_") === 0) id = key.slice("tsb_reader_pos_updated_".length);
      if (id && !bookIds[id]) {
        try { localStorage.removeItem(key); } catch (e) {}
      }
    });
    try { localStorage.setItem("tsb_cleanup_catalog_404", "1"); } catch (e2) {}
    return true;
  }
  try {
    basicCleanup();
    if (!catalogCleanup()) {
      document.addEventListener("DOMContentLoaded", function () {
        var tries = 0;
        var timer = setInterval(function () {
          tries++;
          if (catalogCleanup() || tries > 20) clearInterval(timer);
        }, 250);
      });
    }
  } catch (e) {}
})();

/* v275: the page booted, tell the watchdog it can stand down */
window.TSB_BOOT_OK = true;
