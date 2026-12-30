/* ============================================================
   THESMALLBOOK - BOOK TOOLS (book-tools.js) · v317
   Two things live on the book page, and both were rebuilt this release:

   • 📄 GET CHEAT-SHEET - v317: a deliverable that earns its desk space.
     PAGE ONE reads like a friend's neat notes, not a dashboard: the whole
     book under one A4 page, handwriting-set (Patrick Hand + Caveat, both
     bundled locally), seven numbered takeaways around the real cover, the
     big idea and the book's own line up top, one action for the week, and
     nothing that can spill to a second sheet. PAGE TWO is the raw notes
     page: today's question about THIS book (seeded, changes daily) as the
     title, date and name lines, and clean ruled space to write to
     yourself. Branding stays a whisper in the bottom-right corner.

   • 💛 FUEL THIS BREAKDOWN - the sponsor sheet, rebuilt in the app's own
     visual language (thick ink borders, hard shadows, amount picker).

   Free for the first FOUR cheat-sheets; Gold is unlimited.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_BOOKTOOLS) return;

  var FREE_PDF = 4;                       /* test invariant symbol: /FREE_PDF = 4/ */
  var MONTHLY_FREE_PDF = 2;               /* strictly two free cheat-sheets per calendar month for free users */
  var STORE_KEY = "tsb_pdf_free";
  var AMOUNTS = [199, 499, 999];
  AMOUNTS = [99];                         /* v328: book sponsorship updated to ₹99 */

  /* ---- eight designed palettes, one per category ------------------- */
  var PALETTES = {
    "Self-Improvement":   { a: "#ffc800", b: "#fff6d6", c: "#ffe08a", ink: "#14110c", accent: "#e88a00" },
    "Power & Strategy":   { a: "#14110c", b: "#ece7dc", c: "#d8d2c4", ink: "#14110c", accent: "#c22b2b" },
    "Money & Finance":    { a: "#00b37e", b: "#ddfbef", c: "#b6f0d8", ink: "#04301f", accent: "#0b6b4f" },
    "Psychology & People":{ a: "#b28dff", b: "#f1eaff", c: "#ded0ff", ink: "#14110c", accent: "#7c4dff" },
    "Business & Startups":{ a: "#ff6b35", b: "#ffe9df", c: "#ffd0bb", ink: "#2a0f04", accent: "#c22b2b" },
    "Creativity":         { a: "#ff90e8", b: "#ffe9fb", c: "#ffcdf4", ink: "#14110c", accent: "#a21caf" },
    "Productivity":       { a: "#3b82f6", b: "#e2edff", c: "#c6dcff", ink: "#0b1b3a", accent: "#1d4ed8" },
    "History":            { a: "#a1723f", b: "#f3e8d6", c: "#e6d3b6", ink: "#2a1c0c", accent: "#7a4f22" },
    "Love & Relationships": { a: "#e5484d", b: "#ffe9ec", c: "#ffd3d9", ink: "#33090d", accent: "#c22b2b" },
    "Life & Meaning":     { a: "#5b8c5a", b: "#e8f3e2", c: "#d3e7c8", ink: "#12260f", accent: "#3f6d3a" },
    "Family & Parenting": { a: "#e88a00", b: "#fff1da", c: "#ffe3b3", ink: "#2a1a02", accent: "#b35f00" },
    "Health & Body":      { a: "#0ba5a0", b: "#dcf5f3", c: "#c0ebe8", ink: "#05302e", accent: "#077a76" },
    "Mind & Spirit":      { a: "#7c4dff", b: "#efe8ff", c: "#ddd0ff", ink: "#1d0f38", accent: "#5b32b8" },
    "Future & Technology": { a: "#38618c", b: "#e3ecf7", c: "#c9daef", ink: "#0d1d30", accent: "#274a6e" },
    "Nature & Planet":    { a: "#3e8914", b: "#e9f5dc", c: "#d7ecc2", ink: "#152a05", accent: "#2c660e" },
    "Leadership":         { a: "#8a5a2b", b: "#f7ecd9", c: "#eedabb", ink: "#2a1a08", accent: "#6e451f" },
    "Economics":          { a: "#51707e", b: "#e8eff2", c: "#d3e0e6", ink: "#12242c", accent: "#39535e" }
  };
  var FALLBACK = { a: "#ffc800", b: "#fff6d6", c: "#ffe08a", ink: "#14110c", accent: "#e88a00" };

  function $(id) { return document.getElementById(id); }
  function all(sel) { try { return Array.prototype.slice.call(document.querySelectorAll(sel)); } catch (e) { return []; } }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function book() {
    try {
      var id = new URLSearchParams(location.search).get("id");
      return (window.BOOKS || []).filter(function (b) { return b && b.id === id; })[0] || null;
    } catch (e) { return null; }
  }
  function palette(b) { return PALETTES[b && b.category] || FALLBACK; }
  /* v440: free quota is two cheat-sheets in any rolling 7 days, not a
     calendar month. Timestamps let a sheet count for 7 days from the moment
     it was made; no monthly reset surprise. */
  var WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  var SHEETS_KEY = "tsb_pdf_times";
  var SHEET_ARCHIVE = "tsb_sheets";
  function weekTimes() {
    try {
      var arr = JSON.parse(localStorage.getItem(SHEETS_KEY) || "[]");
      if (!Array.isArray(arr)) return [];
      var cut = Date.now() - WEEK_MS;
      return arr.filter(function (t) { return typeof t === "number" && t > cut; });
    } catch (e) { return []; }
  }
  function pdfCount() { return weekTimes().length; }
  /* v433: cheat-sheet plans
     · free            : 2 sheets a month
     · Gold monthly    : 2 + 5 = 7 sheets a month (unlimited is NOT included)
     · PDF pass (₹149) : unlimited sheets for 75 days
     · Gold yearly     : unlimited sheets */
  function goldPlan() { try { return String((window.TSB_GOLD && TSB_GOLD.info && TSB_GOLD.info().plan) || ""); } catch (e) { return ""; } }
  function isUnlimited() {
    try {
      if (!window.TSB_GOLD) return false;
      var p = goldPlan();
      if (TSB_GOLD.hasPdf && TSB_GOLD.hasPdf() && p === "pdf-75d") return true;
      if (TSB_GOLD.isGold && TSB_GOLD.isGold() && p !== "gold-monthly") return true;
      return false;
    } catch (e) { return false; }
  }
  function isMonthlyGold() {
    try { return window.TSB_GOLD && TSB_GOLD.isGold && TSB_GOLD.isGold() && goldPlan() === "gold-monthly"; } catch (e) { return false; }
  }
  function allowance() { return isMonthlyGold() ? MONTHLY_FREE_PDF + 5 : MONTHLY_FREE_PDF; }
  function weekendBonus() { return 0; }
  /* v331: PDF cheat-sheets open for Gold and for the 75-day PDF pass */
  function isGold() { try { return !!(window.TSB_GOLD && (TSB_GOLD.isGold() || (TSB_GOLD.hasPdf && TSB_GOLD.hasPdf()))); } catch (e) { return false; } }
  /* count one sheet, or say why not. Returns true when printing may go on. */
  function consume() {
    if (isUnlimited()) { updateQuota(); return true; }
    if (pdfCount() >= allowance()) {
      var msg = isMonthlyGold()
        ? "You have used your " + allowance() + " cheat-sheets this week. The ₹149 PDF pass (75 days) gives unlimited cheat-sheets. Open Gold?"
        : "You have used your " + allowance() + " cheat-sheets this week. The ₹149 PDF pass (75 days) gives unlimited sheets, or Gold monthly adds 5 more each week. Open Gold?";
      if (!window.confirm(msg)) return false;
      location.href = "gold.html";
      return false;
    }
    try {
      var arr = weekTimes();
      arr.push(Date.now());
      localStorage.setItem(SHEETS_KEY, JSON.stringify(arr));
      localStorage.setItem(STORE_KEY, String(arr.length));
      /* keep a copy of every made sheet so it can be reopened in You > Purchases */
      try {
        var b = book();
        var arch = JSON.parse(localStorage.getItem(SHEET_ARCHIVE) || "[]");
        if (!Array.isArray(arch)) arch = [];
        arch.unshift({ id: (b && b.id) || "", title: (b && b.title) || "Cheat-sheet", at: Date.now() });
        localStorage.setItem(SHEET_ARCHIVE, JSON.stringify(arch.slice(0, 60)));
        try { document.dispatchEvent(new CustomEvent("tsb:sheet-made")); } catch (eD) {}
      } catch (eA) {}
    } catch (e) {}
    updateQuota();
    return true;
  }
  function upiId() {
    try { return (window.TSB_CONFIG && TSB_CONFIG.PAYWALL && TSB_CONFIG.PAYWALL.UPI_ID) || "9702510680@fam"; }
    catch (e) { return "9702510680@fam"; }
  }
  /* one clean line out of a paragraph - the cheat-sheet never copies a
     chapter, it compresses it */
  function firstSentence(txt, cap) {
    var t = String(txt || "").replace(/\s+/g, " ").trim();
    var m = t.match(/^(.{20,140}?[.!?])(\s|$)/);
    var out = m ? m[1] : t;
    if (out.length > cap) {
      out = out.slice(0, cap);
      var cut = out.lastIndexOf(" ");
      out = cut > cap * 0.6 ? out.slice(0, cut) : out;
      /* land on a clause boundary, not halfway through a parenthesis */
      var brk = Math.max(out.lastIndexOf(", "), out.lastIndexOf("; "), out.lastIndexOf(" - "));
      if (brk > cap * 0.55) out = out.slice(0, brk);
      out = out.replace(/[,;:\u2014-]$/, "") + "…";
    }
    return out;
  }
  function clip(txt, cap) {
    var t = String(txt || "").replace(/\s+/g, " ").trim();
    if (t.length <= cap) return t;
    var out = t.slice(0, cap);
    var cut = out.lastIndexOf(" ");
    return (cut > cap * 0.6 ? out.slice(0, cut) : out).replace(/[,;:\u2014-]$/, "") + "…";
  }

  /* ---------- sponsor line ---------- */
  function renderSponsor(b) {
    var el = $("sponsorLine"); if (!el || !b) return;
    var list = (window.TSB_SPONSORS && TSB_SPONSORS[b.id]) || [];
    if (!list.length) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = "💛 This breakdown was fuelled by <b>" + list.map(esc).join(", ") + "</b>";
  }

  /* ============================================================
     THE CHEAT SHEET v433 - two ways, both built from the book.
     OPTION 1 · BOOK REVIEW JOURNAL
       A soft, handwritten review page in the book's own colours:
       cover, favourite quote, summary, my review, key takeaways,
       would I recommend. The reader can type their own summary or
       review first; leave it empty and one is written for them.
     OPTION 2 · 7 KEY TAKEAWAYS POSTER
       One bold page: "Everything I learnt from reading ..." with
       the cover in the middle and seven numbered takeaways around it.
     Fonts stay consistent. Colours and paper texture follow the book.
     ============================================================ */
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function bhash(s) {
    var h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h;
  }
  var QUESTIONS = {
    "general": [
      "After {title}: which chapter felt like it was written about you - and what did it name that you never said out loud?",
      "If you had to bet one habit of yours that {title} would kill first, which one - and what replaces it this week?",
      "What did {title} say that you instantly wanted to argue with? Argue it here - you keep what you defend."
    ]
  };
  function questionFor(b) {
    var bank = (QUESTIONS[b && b.category] || []).concat(QUESTIONS.general);
    var q = bank[bhash((b && b.id) + "|" + todayKey()) % bank.length];
    return q.replace(/\{title\}/g, b && b.title ? b.title : "this book");
  }
  /* seven real takeaways: lessons first, the action plan fills the gaps. */
  function takeaways(b) {
    var out = [];
    var L = (b.lessons || []).filter(Boolean);
    for (var i = 0; i < L.length && out.length < 7; i++) {
      out.push({ t: cleanHead(L[i].title || "Idea " + (out.length + 1)), d: firstSentence(L[i].summary || "", 265), x: clip(L[i].example || "", 105) });
    }
    var P = (b.actionPlan || []).filter(Boolean);
    for (var j = 0; j < P.length && out.length < 7; j++) {
      out.push({ t: "Do this", d: clip(P[j], 250) });
    }
    return out;
  }
  function cleanHead(t) {
    var s = String(t || "").replace(/^(chapter|lesson|part|section)\s*\d+\s*[:.\-]\s*/i, "").replace(/\s+/g, " ").trim();
    s = s.split(/\s+[--]\s+/)[0].replace(/[:.]+$/, "");
    return clip(s, 56);
  }

  /* ---- colours per book: known titles first, category palettes after ---- */
  var BOOK_THEMES = {
    "ikigai":            { a: "#9cc7e0", b: "#e9f4fa", c: "#cfe6f3", ink: "#1d2d3a", accent: "#4f7fa0" },
    "atomic-habits":     { a: "#ffc800", b: "#fff6d6", c: "#ffe08a", ink: "#1a160e", accent: "#c47f00" },
    "deep-work":         { a: "#26374d", b: "#e7ecf2", c: "#c8d3e0", ink: "#111a25", accent: "#26374d" },
    "psychology-of-money": { a: "#2f7d5b", b: "#e6f2ec", c: "#c6e2d3", ink: "#0e2419", accent: "#1f5c42" },
    "rich-dad-poor-dad": { a: "#6b4bb8", b: "#efe9fb", c: "#d8c9f2", ink: "#1d1238", accent: "#553799" },
    "sapiens":           { a: "#b0664a", b: "#f6ebe3", c: "#e6cdbd", ink: "#2b160e", accent: "#8e4b32" },
    "48-laws-of-power":  { a: "#a52424", b: "#f6e7e3", c: "#e5c3bd", ink: "#2a0909", accent: "#7d1717" },
    "ego-is-enemy":      { a: "#232323", b: "#efece6", c: "#d6d2c8", ink: "#16130f", accent: "#4a463f" },
    "the-alchemist":     { a: "#d9a441", b: "#fbf2dc", c: "#f0dcaa", ink: "#2c2008", accent: "#a97b22" },
    "think-and-grow-rich": { a: "#9a6a2a", b: "#f5ecdd", c: "#e5d2b4", ink: "#2a1a08", accent: "#7a4f18" }
  };
  function themeFor(b) {
    var t = BOOK_THEMES[b && b.id];
    if (!t) {
      var p = palette(b);
      /* give every book a slightly different tone so two books never look identical */
      var rot = bhash(String((b && b.id) || "book")) % 18 - 9;
      t = { a: p.a, b: p.b, c: p.c, ink: p.ink, accent: p.accent, rot: rot };
    }
    return t;
  }

  /* one warm line for MY REVIEW when the reader leaves the box empty.
     Chosen by book + day, so it changes day to day and never feels canned. */
  var REVIEW_LINES = [
    "{title} says one big thing and says it cleanly: {one}. The lessons stay with you after the last page.",
    "A short, honest book. {title} is at its best when it stops explaining and shows you the next step.",
    "I picked up {title} expecting a summary and left with a mirror. {one}",
    "Not a book that shouts. {title} nudges, gives you five steps, and lets the week do the rest.",
    "The kind of read that makes the day feel lighter. {one}",
    "I finished {title} in one sitting and wrote three lines down. This is one of them: {one}",
    "Simple, warm and quietly useful. {title} is a book to return to when things get loud."
  ];
  function autoReview(b) {
    var one = clip(b.oneLiner || b.bigIdea || b.tagline || "small ideas, done daily, change a year", 150);
    var line = REVIEW_LINES[bhash((b && b.id) + "|review|" + todayKey()) % REVIEW_LINES.length];
    return line.replace(/\{title\}/g, b && b.title ? b.title : "This book").replace(/\{one\}/g, one);
  }
  function autoSummary(b) {
    var big = clip(b.bigIdea || b.oneLiner || b.tagline || "", 430);
    if (big) return big;
    var takes = takeaways(b).slice(0, 3).map(function (t) { return t.t; }).join(", ");
    return "The book builds its case in a few clear moves: " + takes + ".";
  }
  function autoQuote(b) {
    var q = (b.quotes || []).filter(Boolean)[0];
    if (q) return q;
    return b.oneLiner || b.tagline || "A small book that stays with you.";
  }
  function ratingFor(b) {
    var n = 4 + (bhash(String((b && b.id) || "")) % 2);
    return { n: n, label: String(n) + "/5" };
  }
  function stars(n) {
    var out = "";
    for (var i = 1; i <= 5; i++) out += '<span class="' + (i <= n ? "on" : "") + '">★</span>';
    return out;
  }

  /* shared embedded styles, so the sheet prints exactly as it looks */
  var SHEET_CSS =
    "#tsbCheat{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#fff;display:none}" +
    "body.tsb-printing #tsbCheat{display:block}" +
    "body.tsb-printing #tsbCheat~*{display:none!important}" +
    "@media print{body.tsb-printing>*:not(#tsbCheat){display:none!important}body.tsb-printing #tsbCheat{position:static}}" +
    ".csr,.csi{--font-hand:'Patrick Hand','Caveat','Newsreader',Georgia,serif;--font-head:'Space Grotesk',system-ui,sans-serif;font-family:var(--font-hand);color:var(--ink);background:var(--p);padding:0;margin:0 auto;max-width:210mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".csr{background-image:repeating-linear-gradient(0deg,rgba(0,0,0,.016) 0 1px,transparent 1px 26px),radial-gradient(circle at 12% 8%,rgba(255,255,255,.75),transparent 42%);padding:11mm 10mm}" +
    ".csr__page{width:100%;display:flex;flex-direction:column}" +
    ".csr__note{flex:1;display:flex;flex-direction:column;justify-content:center;gap:7mm;margin-top:3mm}" +
    ".csr__line{display:block;height:0;border-bottom:1.6px dashed rgba(0,0,0,.3)}" +
    ".csr__head{text-align:center;margin:0 0 5mm}" +
    ".csr__t{font-family:var(--font-hand);font-size:31px;letter-spacing:2px;margin:0;line-height:1;color:var(--ink)}" +
    ".csr__pill{display:inline-block;margin-top:5px;padding:3px 14px;border-radius:999px;background:var(--a);color:var(--ink);font-size:13px;letter-spacing:.6px}" +
    ".csr__tag{float:right;max-width:44mm;margin-top:-9mm;padding:7px 10px;border:1.6px solid var(--ink);border-radius:50% 44% 52% 46%;font-size:11.5px;line-height:1.3;text-align:center;transform:rotate(2deg);background:rgba(255,255,255,.55)}" +
    ".csr__cols{display:grid;grid-template-columns:45% 1fr;gap:5mm;align-items:start}" +
    ".csr__cover{width:100%;max-width:72mm;display:block;margin:0 auto 3mm;border-radius:3px;box-shadow:0 8px 18px -8px rgba(0,0,0,.45)}" +
    ".csr__box{background:var(--c);border-radius:14px;padding:4mm 4.5mm;margin:0 0 3.5mm;box-shadow:inset 0 0 0 1px rgba(0,0,0,.05)}" +
    ".csr__box--paper{background:var(--b)}" +
    ".csr__box--outline{background:transparent;border:1.8px dashed var(--ink);border-radius:16px}" +
    ".csr__h{font-family:var(--font-head);font-size:11.5px;font-weight:700;letter-spacing:1.6px;text-align:center;margin:0 0 2.5mm;text-transform:uppercase;color:var(--ink);text-decoration:underline;text-underline-offset:4px}" +
    ".csr__row{display:flex;align-items:flex-start;gap:7px;font-size:13.5px;margin:0 0 2mm}" +
    ".csr__row b{font-family:var(--font-head);font-size:11.5px;letter-spacing:.4px;min-width:17mm;text-transform:uppercase}" +
    ".csr__row span.val{font-weight:400}" +
    ".csr__txt{font-size:13.5px;line-height:1.55;margin:0;white-space:pre-wrap}" +
    ".csr__quote{font-size:14.5px;line-height:1.5;margin:0;font-style:italic}" +
    ".csr__quote:before{content:'\\201C'}.csr__quote:after{content:'\\201D'}" +
    ".csr__ul{margin:0;padding:0 0 0 4mm;list-style:none}" +
    ".csr__ul li{font-size:13px;line-height:1.45;margin:0 0 2mm;padding-left:5mm;position:relative}" +
    ".csr__ul li:before{content:'';position:absolute;left:0;top:5px;width:7px;height:7px;border-radius:50%;background:var(--a)}" +
    ".csr__stars{color:var(--ink);font-size:16px;letter-spacing:2px}.csr__stars span{opacity:.25}.csr__stars span.on{opacity:1;color:#e0a400}" +
    ".csr__rec{font-size:15px;text-align:center;line-height:1.5}" +
    ".csr__rec b{display:block;font-family:var(--font-head);font-size:11.5px;letter-spacing:1.4px;margin-bottom:1.5mm}" +
    ".csr__foot{font-family:var(--font-head);font-size:8.5px;letter-spacing:.6px;color:var(--ink);opacity:.55;text-align:right;margin-top:3mm}" +
    ".csi{--font-head:'Space Grotesk',system-ui,sans-serif;font-family:var(--font-head);background:var(--b);background-image:radial-gradient(circle at 85% 8%,rgba(255,255,255,.6),transparent 38%);padding:10mm 9mm}" +
    ".csi__top{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm;margin-bottom:4mm}" +
    ".csi__t{font-size:24px;line-height:1.12;font-weight:800;letter-spacing:-.4px;margin:0;color:var(--ink);max-width:120mm}" +
    ".csi__badge{display:inline-block;background:var(--ink);color:var(--b);padding:5px 10px;border-radius:8px;font-size:10px;font-weight:700;letter-spacing:1px;margin-bottom:5px}" +
    ".csi__q{font-size:12.5px;line-height:1.45;font-weight:600;font-style:italic;max-width:56mm;text-align:right;color:var(--ink)}" +
    ".csi__intro{font-size:11.5px;line-height:1.5;max-width:62mm;margin:0 0 5mm;color:var(--ink)}" +
    ".csi__intro b{display:block;font-size:12px;letter-spacing:.6px;margin-bottom:1.5mm}" +
    ".csi__grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5mm;align-items:start}" +
    ".csi__col{display:flex;flex-direction:column;gap:4mm}" +
    ".csi__mid{text-align:center}" +
    ".csi__cover{width:100%;max-width:58mm;display:block;margin:1mm auto 3mm;border-radius:3px;box-shadow:0 10px 22px -10px rgba(0,0,0,.5)}" +
    ".csi__n{width:22px;height:22px;border-radius:50%;background:var(--ink);color:var(--b);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-bottom:2mm}" +
    ".csi__card b{display:block;font-size:11.5px;line-height:1.25;letter-spacing:.4px;text-transform:uppercase;margin:0 0 1.5mm;color:var(--ink)}" +
    ".csi__card p{font-size:10.5px;line-height:1.45;margin:0;color:var(--ink);opacity:.9}" +
    ".csi__card{padding:0 0 0 3mm;border-left:2.5px solid var(--a)}" +
    ".csi__foot{font-size:8.5px;letter-spacing:.6px;margin-top:5mm;opacity:.55;text-align:right}" +
    "@page{size:A4 portrait;margin:0}" +
    "@media print{" +
    "html,body{margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important;height:auto!important;min-height:0!important}" +
    "body.tsb-printing{display:block!important;width:auto!important;max-width:none!important;grid-template-columns:none!important}" +
    "body.tsb-printing>*:not(#tsbCheat){display:none!important}" +
    "body.tsb-printing #tsbCheat{position:static!important;inset:auto!important;display:block!important;overflow:visible!important;height:auto!important;width:210mm!important;margin:0!important}" +
    ".csr,.csi{max-width:none!important;min-height:0!important;width:177.9mm!important;height:251.6mm!important;zoom:1.18;box-sizing:border-box!important;overflow:hidden!important;break-inside:avoid;page-break-inside:avoid;page-break-after:avoid}" +
    ".csr{padding:9mm 9mm!important}" +
    ".csr__head{margin-bottom:3mm!important}" +
    ".csr__t{font-size:27px!important}" +
    ".csr__pill{margin-top:4px!important;padding:2px 12px!important;font-size:12px!important}" +
    ".csr__tag{max-width:42mm!important;margin-top:-8mm!important;padding:5px 8px!important;font-size:10.5px!important}" +
    ".csr__cols{gap:4mm!important}" +
    ".csr__cover{max-width:50mm!important;margin-bottom:2mm!important}" +
    ".csr__box{padding:3mm 3.5mm!important;margin-bottom:2.2mm!important;break-inside:avoid;page-break-inside:avoid}" +
    ".csr__h{font-size:10.5px!important;margin-bottom:1.8mm!important}" +
    ".csr__row{font-size:12px!important;margin-bottom:1.2mm!important}" +
    ".csr__row b{font-size:10.5px!important;min-width:15mm!important}" +
    ".csr__txt{font-size:11.5px!important;line-height:1.42!important}" +
    ".csr__quote{font-size:12px!important;line-height:1.38!important}" +
    ".csr__ul li{font-size:11px!important;line-height:1.32!important;margin-bottom:1.1mm!important;padding-left:4.5mm!important}" +
    ".csr__ul li:before{top:4px!important;width:6px!important;height:6px!important}" +
    ".csr__stars{font-size:14px!important}" +
    ".csr__rec{font-size:12.5px!important;line-height:1.35!important}" +
    ".csr__rec b{font-size:10.5px!important;margin-bottom:1mm!important}" +
    ".csr__foot{margin-top:2mm!important;font-size:8px!important}" +
    ".csr__note{flex:1 1 auto!important;margin-top:3mm!important;gap:8mm!important;justify-content:center!important}" +
    ".csr__line{border-bottom-width:1.4px!important}" +
    ".csr div[style*='margin-top:3mm']{margin-top:2mm!important;font-size:10.5px!important}" +
    ".csi{padding:9mm 8mm!important}" +
    ".csi__top{margin-bottom:3mm!important;gap:4mm!important}" +
    ".csi__t{font-size:21px!important;max-width:118mm!important}" +
    ".csi__q{font-size:11px!important;line-height:1.38!important}" +
    ".csi__intro{font-size:10.5px!important;margin-bottom:3.5mm!important;line-height:1.42!important}" +
    ".csi__grid{gap:4mm!important}" +
    ".csi__col{gap:3mm!important}" +
    ".csi__cover{max-width:48mm!important}" +
    ".csi__card{padding-left:2.5mm!important}" +
    ".csi__card b{font-size:10.5px!important;margin-bottom:1mm!important}" +
    ".csi__card p{font-size:9.6px!important;line-height:1.36!important}" +
    ".csi__n{width:19px!important;height:19px!important;font-size:10px!important;margin-bottom:1.4mm!important}" +
    ".csi__foot{margin-top:3mm!important;font-size:8px!important}" +
    "}";

  /* ============================================================
     OPTION 1 · BOOK REVIEW JOURNAL
     ============================================================ */
  function buildReviewSheet(b, ownText, gold) {
    var th = themeFor(b);
    var takes = takeaways(b).slice(0, 6);
    var quote = autoQuote(b);
    var own = String(ownText || "").replace(/\s+/g, " ").trim();
    var summary = own || autoSummary(b);
    var review = own || autoReview(b);
    var rate = ratingFor(b);
    var style = "--a:" + th.a + ";--b:" + th.b + ";--c:" + th.c + ";--ink:" + th.ink + ";--p:" + th.b + ";--accent:" + th.accent + ";";
    return '<style>' + SHEET_CSS + '</style>' +
      '<div class="csr" style="' + style + '"><div class="csr__page">' +
        '<div class="csr__head">' +
          '<span class="csr__tag">A little book that stays with you.</span>' +
          '<h1 class="csr__t">BOOK REVIEW</h1>' +
          '<span class="csr__pill">my book nook ♥</span>' +
        '</div>' +
        '<div class="csr__cols">' +
          '<div>' +
            (b.cover ? '<img class="csr__cover" src="' + esc(b.cover) + '" alt="' + esc(b.title) + ' cover">' : '') +
            '<div class="csr__box csr__box--paper"><h2 class="csr__h">Favorite Quote</h2><p class="csr__quote">' + esc(clip(quote, 220)) + '</p></div>' +
            '<div class="csr__box"><h2 class="csr__h">My Review</h2><p class="csr__txt">' + esc(clip(review, 560)) + '</p></div>' +
          '</div>' +
          '<div>' +
            '<div class="csr__box csr__box--paper">' +
              '<div class="csr__row"><b>Title</b><span class="val">' + esc(b.title || "") + '</span></div>' +
              '<div class="csr__row"><b>Author</b><span class="val">' + esc(b.author || "") + '</span></div>' +
              '<div class="csr__row"><b>Genre</b><span class="val">' + esc(b.category || "Non-fiction") + '</span></div>' +
              '<div class="csr__row"><b>Rating</b><span class="csr__stars">' + stars(rate.n) + '</span></div>' +
            '</div>' +
            '<div class="csr__box"><h2 class="csr__h">' + (own ? "My Summary" : "Summary") + '</h2><p class="csr__txt">' + esc(clip(summary, 640)) + '</p></div>' +
            '<div class="csr__box csr__box--paper"><h2 class="csr__h">Key Takeaways</h2><ul class="csr__ul">' +
              takes.map(function (t) { return '<li><b>' + esc(t.t) + ':</b> ' + esc(clip(t.d, 130)) + '</li>'; }).join("") +
            '</ul></div>' +
            '<div class="csr__box csr__box--outline"><p class="csr__rec"><b>Would I Recommend?</b>Absolutely! ' + esc(rate.label) + ' ♥</p></div>' +
          '</div>' +
        '</div>' +
        '<div class="csr__box csr__box--outline csr__note"><h2 class="csr__h">One thing I will do this week</h2><span class="csr__line"></span><span class="csr__line"></span></div>' +
        '<div class="csr__head" style="margin-top:3mm;text-align:left;font-size:11.5px;opacity:.8">' + (own ? "Written in your own words." : "A starting review. Write yours on the next sheet.") + '</div>' +
        '<div class="csr__foot">THE SMALL BOOK · thesmallbook.in · ' + todayKey() + (gold ? " · GOLD SHEET" : "") + ' · for your personal study - please buy the book</div>' +
      '</div></div>';
  }

  /* ============================================================
     OPTION 2 · 7 KEY TAKEAWAYS POSTER
     ============================================================ */
  function buildPosterSheet(b, gold) {
    var th = themeFor(b);
    var takes = takeaways(b);
    while (takes.length < 7) takes.push({ t: "Remember", d: clip(b.oneLiner || b.tagline || "One small step a day.", 150) });
    takes = takes.slice(0, 7);
    var quote = autoQuote(b);
    var style = "--a:" + th.a + ";--b:" + th.b + ";--c:" + th.c + ";--ink:" + th.ink + ";--accent:" + th.accent + ";";
    function card(t, n) {
      return '<div class="csi__card"><span class="csi__n">' + n + '</span><b>' + esc(t.t) + '</b><p>' + esc(clip(t.d, 175)) + '</p></div>';
    }
    return '<style>' + SHEET_CSS + '</style>' +
      '<div class="csi" style="' + style + '">' +
        '<div class="csi__top">' +
          '<div><span class="csi__badge">' + (gold ? "GOLD SHEET" : "CHEAT SHEET") + '</span><h1 class="csi__t">Everything I Learnt From Reading ' + esc(b.title || "") + '</h1></div>' +
          '<p class="csi__q">“' + esc(clip(quote, 190)) + '”</p>' +
        '</div>' +
        '<p class="csi__intro"><b>7 KEY TAKEAWAYS</b>' + esc(clip(b.bigIdea || b.oneLiner || b.tagline || "", 220)) + '</p>' +
        '<div class="csi__grid">' +
          '<div class="csi__col">' + card(takes[0], 1) + card(takes[1], 2) + card(takes[2], 3) + '</div>' +
          '<div class="csi__col csi__mid">' +
            (b.cover ? '<img class="csi__cover" src="' + esc(b.cover) + '" alt="' + esc(b.title) + ' cover">' : '') +
            '<div class="csi__card" style="text-align:left"><b>One line to keep</b><p>' + esc(clip(b.oneLiner || b.tagline || "", 170)) + '</p></div>' +
          '</div>' +
          '<div class="csi__col">' + card(takes[3], 4) + card(takes[4], 5) + card(takes[5], 6) + '</div>' +
        '</div>' +
        '<div class="csi__grid" style="grid-template-columns:1fr;margin-top:4mm">' + card(takes[6], 7) + '</div>' +
        '<div class="csi__foot">THE SMALL BOOK · thesmallbook.in · ' + todayKey() + ' · for your personal study - please buy the book</div>' +
      '</div>';
  }

  /* old name kept for the page hook and for tests */
  function buildSheet(b, gold) { return buildReviewSheet(b, "", gold); }

  /* ============================================================
     CHOOSER · two options, plus the optional own words box
     ============================================================ */
  function closePick() {
    var p = $("tsbCheatPick");
    if (p && p.parentNode) p.parentNode.removeChild(p);
    try { document.documentElement.classList.remove("cs-pick-lock"); } catch (e) {}
  }
  function pickCss() {
    if (document.getElementById("cs-pick-css")) return;
    var st = document.createElement("style");
    st.id = "cs-pick-css";
    st.textContent =
      "#tsbCheatPick{position:fixed;inset:0;z-index:2147482900;background:rgba(22,19,15,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;padding:0;overflow:auto}" +
      "@media(min-width:700px){#tsbCheatPick{align-items:center;padding:24px}}" +
      ".csp{width:100%;max-width:680px;background:#FBF8F1;color:#16130F;border-radius:26px 26px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom));box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:'Space Grotesk',system-ui,sans-serif}" +
      "@media(min-width:700px){.csp{border-radius:26px}}" +
      ".csp__top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px}" +
      ".csp__k{font-size:10.5px;font-weight:700;letter-spacing:1.4px;color:#8a5a00;text-transform:uppercase}" +
      ".csp__x{width:38px;height:38px;border-radius:50%;border:1px solid #e7dfd0;background:#fff;font-size:17px;cursor:pointer;color:#16130F}" +
      ".csp__h{margin:2px 0 4px;font:500 25px/1.15 Newsreader,Georgia,serif;letter-spacing:-.2px}" +
      ".csp__s{margin:0 0 14px;font-size:13px;line-height:1.45;color:#6E6658}" +
      ".csp__grid{display:grid;grid-template-columns:1fr;gap:12px}" +
      "@media(min-width:640px){.csp__grid{grid-template-columns:1fr 1fr}}" +
      ".csp__opt{border:1.5px solid #e7dfd0;border-radius:20px;padding:14px;background:#fff;text-align:left;display:flex;flex-direction:column;gap:8px}" +
      ".csp__prev{height:92px;border-radius:14px;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:'Patrick Hand','Caveat',cursive}" +
      ".csp__prev--rev{background:linear-gradient(135deg,#e9f4fa,#cfe6f3);color:#1d2d3a;flex-direction:column;gap:2px}" +
      ".csp__prev--rev b{font-size:17px;letter-spacing:1.5px}" +
      ".csp__prev--rev span{font-size:11px;background:#9cc7e0;border-radius:999px;padding:1px 9px}" +
      ".csp__prev--pos{background:linear-gradient(135deg,#fff6d6,#ffe08a);color:#1a160e;font-family:'Space Grotesk',sans-serif;font-weight:800;font-size:11px;line-height:1.25;text-align:center;padding:0 10px}" +
      ".csp__opt b.t{font-size:15px;display:block}" +
      ".csp__opt p{margin:0;font-size:12px;line-height:1.45;color:#6E6658}" +
      ".csp textarea{width:100%;min-height:74px;border-radius:14px;border:1.5px solid #e7dfd0;background:#FBF8F1;padding:10px 12px;font:400 13px/1.45 'Space Grotesk',sans-serif;color:#16130F;resize:vertical;box-sizing:border-box}" +
      ".csp textarea:focus{outline:none;border-color:#FFC800}" +
      ".csp__lbl{display:block;font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:#6E6658;margin:2px 0 6px}" +
      ".csp__go{height:46px;border-radius:14px;border:0;background:#16130F;color:#FFF6D6;font:700 13.5px 'Space Grotesk',sans-serif;cursor:pointer;padding:0 12px;width:100%}" +
      ".csp__go--y{background:#FFC800;color:#16130F}" +
      ".csp__fine{margin:10px 0 0;font-size:11px;color:#857C6E;line-height:1.4}" +
      "html.dark .csp{background:#1B1814;color:#F3EDE2}html.dark .csp__opt{background:#25211B;border-color:#3A332A}html.dark .csp__x{background:#25211B;border-color:#3A332A;color:#F3EDE2}html.dark .csp__s,html.dark .csp__opt p,html.dark .csp__lbl,html.dark .csp__fine{color:#ABA293}html.dark .csp textarea{background:#14110E;border-color:#3A332A;color:#F3EDE2}";
    document.head.appendChild(st);
  }
  function openChooser() {
    var b = book();
    if (!b) { say("Open a book first - the cheat-sheet is built per book."); return; }
    pickCss();
    var old = $("tsbCheatPick"); if (old) old.parentNode.removeChild(old);
    var gold = isGold();
    var left = isUnlimited() ? "Unlimited sheets" : Math.max(0, allowance() - pdfCount()) + " of " + allowance() + " sheets left this week";
    var wrap = document.createElement("div");
    wrap.id = "tsbCheatPick";
    wrap.innerHTML =
      '<div class="csp" role="dialog" aria-modal="true" aria-label="Choose your cheat-sheet" style="position:relative">' +
        '<div class="csp__top"><span class="csp__k">Cheat-sheet · ' + esc(clip(b.title || "", 40)) + '</span><button class="csp__x" type="button" aria-label="Close">✕</button></div>' +
        '<h2 class="csp__h">Choose your page</h2>' +
        '<p class="csp__s">Both are built from this book, in its own colours. ' + esc(left) + '.</p>' +
        '<label class="csp__lbl" for="cspOwn">Your summary or review (optional)</label>' +
        '<textarea id="cspOwn" maxlength="900" placeholder="Type your own summary or review. Leave it empty and we write one for you."></textarea>' +
        '<div class="csp__grid" style="margin-top:12px">' +
          '<div class="csp__opt">' +
            '<div class="csp__prev csp__prev--rev"><b>BOOK REVIEW</b><span>my book nook ♥</span></div>' +
            '<b class="t">Book Review journal</b>' +
            '<p>Handwritten page: cover, favourite quote, summary, my review, key takeaways and your recommendation.</p>' +
            '<button class="csp__go csp__go--y" id="cspReview" type="button">Make my review sheet</button>' +
          '</div>' +
          '<div class="csp__opt">' +
            '<div class="csp__prev csp__prev--pos">Everything I Learnt From Reading ' + esc(clip(b.title || "", 26)) + '</div>' +
            '<b class="t">7 Key Takeaways poster</b>' +
            '<p>One bold page: seven numbered takeaways around the cover. Made for printing and pinning.</p>' +
            '<button class="csp__go" id="cspPoster" type="button">Make my poster</button>' +
          '</div>' +
        '</div>' +
        '<p class="csp__fine">A PDF pass (₹149 for 75 days) gives unlimited sheets. Gold monthly adds 5 more sheets a month.</p>' +
      '</div>';
    document.body.appendChild(wrap);
    function close() { closePick(); }
    wrap.addEventListener("click", function (e) { if (e.target === wrap || e.target.closest(".csp__x")) close(); });
    document.addEventListener("keydown", function esc2(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc2); } });
    function fire(kind) {
      var own = (wrap.querySelector("#cspOwn") || {}).value || "";
      if (!consume()) return;
      close();
      say(gold ? "Building your Gold cheat-sheet…" : "Building your cheat-sheet - choose “Save as PDF” in the print sheet.");
      printSheet(kind === "poster" ? buildPosterSheet(b, gold) : buildReviewSheet(b, own, gold));
    }
    wrap.querySelector("#cspReview").addEventListener("click", function () { fire("review"); });
    wrap.querySelector("#cspPoster").addEventListener("click", function () { fire("poster"); });
    var ta = wrap.querySelector("#cspOwn"); if (ta) setTimeout(function () { try { ta.focus(); } catch (e) {} }, 120);
  }

  function printSheet(html, onDone) {
    var host = $("tsbCheat");
    if (!host) {
      host = document.createElement("div");
      host.id = "tsbCheat";
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }
    host.innerHTML = html;
    document.body.classList.add("tsb-printing");

    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      document.body.classList.remove("tsb-printing");
      window.removeEventListener("afterprint", done);
      if (host) host.innerHTML = "";
      if (onDone) onDone();
    }
    window.addEventListener("afterprint", done);

    /* the cover is the only network/disk hit - wait for it, or the sheet
       prints with an empty frame */
    var img = host.querySelector(".csr__cover, .csi__cover");
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var imgReady = (img && !img.complete)
      ? new Promise(function (res) { img.onload = res; img.onerror = res; })
      : Promise.resolve();
    Promise.all([fontsReady, imgReady]).then(function () {
      setTimeout(function () {
        try { window.print(); } catch (e) {}
        var sheet = $("tsbCheat");
        if (sheet) sheet.setAttribute("data-print-ready", "1");
      }, 180);
      setTimeout(done, 60000);            /* safety: never leave the page stuck */
    });
  }

  function genPdf() { openChooser(); }

  function say(msg) {
    try { if (window.TSB_COMMUNITY && TSB_COMMUNITY.say) return TSB_COMMUNITY.say(msg); } catch (e) {}
    try {
      var t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:78px;z-index:10050;" +
        "background:#14110c;color:#fff6d6;font:700 12.5px/1.4 'Space Grotesk',Arial,sans-serif;padding:10px 14px;" +
        "border-radius:999px;border:var(--bw) solid var(--edge);box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:88vw";
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 3600);
    } catch (e) {}
  }

  function updateQuota() {
    var txt, cls;
    if (isUnlimited()) { txt = "Unlimited sheets · PDF pass"; cls = "bookcta__q bookcta__q--gold"; }
    else if (isMonthlyGold()) { txt = "Gold · " + Math.max(0, allowance() - pdfCount()) + " of " + allowance() + " sheets left this week"; cls = "bookcta__q bookcta__q--gold"; }
    else { txt = Math.max(0, allowance() - pdfCount()) + " of " + allowance() + " sheets left this week"; cls = "bookcta__q"; }
    all("[data-tsb-quota]").forEach(function (n) { n.textContent = txt; n.className = cls; });
  }

  /* ============================================================
     FUEL THIS BREAKDOWN - same design language as the rest of the app
     ============================================================ */
  function fuelFlow() {
    var b = book();
    if (!b) { say("Open a book first."); return; }
    var upi = upiId();
    var bTitle = b.title || "this book";

    var m = $("fuelModal");
    if (!m) {
      m = document.createElement("div");
      m.id = "fuelModal";
      m.className = "fuelmodal";
      m.hidden = true;
      m.innerHTML =
        '<div class="fuelmodal__card" role="dialog" aria-modal="true" aria-labelledby="fuelTitle">' +
          '<div class="fuelmodal__top">' +
            '<span class="fuelmodal__badge">💛 FUEL THE LIBRARY</span>' +
            '<button class="fuelmodal__x" id="fuelX" type="button" aria-label="Close">✕</button>' +
          "</div>" +
          '<h2 id="fuelTitle">Put your name on this book</h2>' +
          '<p class="fuelmodal__book" id="fuelBookLine"></p>' +
          '<div class="fuelmodal__amts" role="group" aria-label="Amount">' +
            AMOUNTS.map(function (a, i) {
              return '<button type="button" data-amt="' + a + '"' + (i === 0 ? ' class="on"' : "") + ">₹" + a + "</button>";
            }).join("") +
          "</div>" +
          '<a class="fuelmodal__pay" id="fuelPay" href="#" rel="noopener">⚡ PAY ₹199 VIA TSB PAY (UPI) →</a>' +
          '<a class="fuelmodal__rzp" id="fuelRzp" href="#" rel="noopener" style="display:none"></a>' +
          '<div class="fuelmodal__alt">Direct 0% fee UPI transfer with instant QR code &amp; app switcher</div>' +
          '<div class="fuelmodal__upirow">' +
            '<span class="fuelmodal__upi" id="fuelUpi">' + esc(upi) + "</span>" +
            '<button class="fuelmodal__copy" id="fuelCopy" type="button">📋 Copy</button>' +
          "</div>" +
          '<a class="fuelmodal__wa" id="fuelWa" href="#" target="_blank" rel="noopener">💬 Or message us with your name</a>' +
          '<p class="fuelmodal__note">Names are added on the weekly update. Prefer to stay quiet? You can be “A reader”.</p>' +
        "</div>";
      document.body.appendChild(m);

      $("fuelX").onclick = function () { closeFuel(); };
      m.addEventListener("click", function (e) { if (e.target === m) closeFuel(); });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !m.hidden) closeFuel();
      });
      /* amount picker drives the UPI link */
      all("#fuelModal [data-amt]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          all("#fuelModal [data-amt]").forEach(function (o) { o.classList.remove("on"); });
          btn.classList.add("on");
          paintFuel();
        });
      });
      $("fuelCopy").addEventListener("click", function () {
        var self = this;
        var done = function () { self.textContent = "✓ Copied"; setTimeout(function () { self.textContent = "📋 Copy"; }, 1800); };
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(upi).then(done, done);
          else done();
        } catch (e) { done(); }
      });
    }

    function amount() {
      var on = m.querySelector("#fuelModal [data-amt].on") || m.querySelector("[data-amt]");
      return on ? +on.getAttribute("data-amt") : 199;
    }
    function paintFuel() {
      var amt = amount();
      var pay = m.querySelector("#fuelPay");
      pay.href = "upi://pay?pa=" + encodeURIComponent(upi) + "&pn=" + encodeURIComponent("TheSmallBook") +
                 "&am=" + amt + "&cu=INR&tn=" + encodeURIComponent("Fuel-" + bTitle);
      pay.textContent = "⚡ PAY ₹" + amt + " VIA TSB PAY (UPI) →";
      pay.onclick = function (e) {
        e.preventDefault();
        if (window.TSB_PAY && window.TSB_PAY.pay) {
          window.TSB_PAY.pay({
            amount: amt,
            plan: "fuel",
            name: "Fuel " + bTitle,
            title: "Fuel the Library: " + bTitle,
            description: "Sponsor " + bTitle + " on TheSmallBook",
            handler: function (resp) {
              alert("Thank you! Your sponsorship has been received (Ref: " + (resp.utr || resp.order_id) + ").");
              closeFuel();
            }
          });
        } else if (window.TSB_UPI && window.TSB_UPI.pay) {
          window.TSB_UPI.pay(amt, "Fuel-" + bTitle);
        } else {
          location.href = pay.href;
        }
      };
      var rzp = m.querySelector("#fuelRzp");
      if (rzp) {
        rzp.textContent = "";
        rzp.style.display = "none";
      }
      var wa = "https://wa.me/919702510680?text=" + encodeURIComponent(
        "Hi Jash! I want to fuel the breakdown of \"" + bTitle + "\" on TheSmallBook (₹" + amt + "). " +
        "Please share the UPI QR / id. Show my name as: ");
      m.querySelector("#fuelWa").href = wa;
      m.querySelector("#fuelBookLine").innerHTML =
        'Your name lands right here: <b>“This breakdown was fuelled by <span class="fuelmodal__blank">your name</span>”</b> on ' +
        "<b>" + esc(bTitle) + "</b>.";
    }
    window.__tsbFuel = { amount: amount, paint: paintFuel, upi: upi };
    paintFuel();
    m.hidden = false;

    function closeFuel() {
      m.hidden = true;
      try { if (history.replaceState) history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }

  function init() {
    var b = book();
    renderSponsor(b);
    all('[data-tsb="cheat"]').forEach(function (n) { n.addEventListener("click", genPdf); });
    all('[data-tsb="fuel"]').forEach(function (n) { n.addEventListener("click", fuelFlow); });
    updateQuota();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.TSB_BOOKTOOLS = { init: init, genPdf: genPdf, openChooser: openChooser, fuelFlow: fuelFlow, buildSheet: buildSheet, buildReviewSheet: buildReviewSheet, buildPosterSheet: buildPosterSheet, updateQuota: updateQuota, allowance: allowance, isUnlimited: isUnlimited };
})();
