/* ============================================================
   THESMALLBOOK · pSEO ENGINE · shared library (v438)
   ------------------------------------------------------------
   Static, Node-only helpers for the programmatic SEO build:
   - loadBooks(): all 950 books with full lesson text
     (js/data.js + data/lessons/*.js + js/books-435*.js
      + js/books-438.js)
   - loadGraveyard(): every existing failure case file
   - pageShell(): the shared <head> + nav + footer template
   - JSON-LD builders (Book, Article, Breadcrumb, FAQ, ItemList)
   No database, no framework, no build step beyond `node`.
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..", "..");
const BASE = "https://thesmallbook.in/";
const BUILD = "438";
const TODAY = new Date().toISOString().slice(0, 10);

const CAT_TOPIC = {
  "Self-Improvement": "habits",
  "Power & Strategy": "power-and-strategy",
  "Money & Finance": "money",
  "Finance": "money",
  "Psychology & People": "psychology",
  "Psychology": "psychology",
  "Psychology & Mind": "psychology",
  "Business & Startups": "startups-and-business",
  "Business": "startups-and-business",
  "Creativity": "creativity",
  "Productivity": "productivity",
  "Work": "productivity",
  "History": "learning",
  "Leadership": "leadership",
  "Philosophy": "purpose-and-meaning",
  "Life & Meaning": "purpose-and-meaning",
  "Mind & Spirit": "stoicism-and-calm",
  "Future & Technology": "learning",
  "Technology": "learning",
  "Science": "learning",
  "Health": "discipline",
  "Health & Body": "discipline",
  "Economics": "money",
  "Investing": "investing",
  "Reading & Learning": "learning",
  "Language": "learning",
  "Writing": "creativity",
  "Relationships": "psychology",
  "Love & Relationships": "psychology",
  "Family & Parenting": "psychology",
  "Politics": "leadership",
  "Society": "psychology",
  "Nature & Planet": "purpose-and-meaning",
  "Environment": "purpose-and-meaning",
  "Culture": "learning",
  "Biography": "leadership",
  "Mindset": "habits",
  "Mathematics": "learning",
  "Statistics": "learning",
  "Religion": "purpose-and-meaning",
};

/* ---------- tiny helpers ---------- */
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function jsonAttr(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}
function stripTags(s) {
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function words(s) {
  return stripTags(s).split(/\s+/).filter(Boolean).length;
}
function clip(s, n) {
  s = stripTags(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}
function slugTitle(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function bookUrl(slug) { return BASE + "book/" + slug + "/"; }
function graveUrl(slug) { return BASE + "graveyard/" + slug + "/"; }
function topicUrl(slug) { return BASE + "topics/" + slug + "/"; }
function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }
function writeFile(rel, content) {
  const fp = path.join(ROOT, rel);
  ensureDir(path.dirname(fp));
  fs.writeFileSync(fp, content, "utf8");
}
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }

/* ---------- book loader ---------- */
function loadBooks() {
  if (loadBooks._cache) return loadBooks._cache;
  const ctx = { window: {}, console: { log() {}, warn() {}, error() {} } };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(read("js/data.js"), ctx, { filename: "js/data.js" });
  const books = (ctx.window.BOOKS || []).map((b) => JSON.parse(JSON.stringify(b)));

  /* full lesson files for the 853 base books */
  ctx.TSB_LFILL = function (id, body, ext) {
    ctx.__L = ctx.__L || {};
    ctx.__L[id] = { body: body || [], ext: ext || {} };
  };
  ctx.window.TSB_LFILL = ctx.TSB_LFILL;
  const ldir = path.join(ROOT, "data/lessons");
  for (const f of fs.readdirSync(ldir)) {
    if (!f.endsWith(".js")) continue;
    try { vm.runInContext(fs.readFileSync(path.join(ldir, f), "utf8"), ctx, { filename: f }); } catch (e) {}
  }
  const L = ctx.__L || {};
  for (const b of books) {
    const l = L[b.id];
    if (!l) continue;
    b.lessons = (b.lessons || []).map((x, i) => {
      const a = l.body[i] || [];
      return Object.assign({}, x, { summary: a[0] || "", example: a[1] || "", action: a[2] || "" });
    });
    const ex = l.ext || {};
    if (!b.actionPlan && ex.actionPlan) b.actionPlan = ex.actionPlan;
    if (!b.caveat && ex.caveat) b.caveat = ex.caveat;
    if (!b.graveLink && ex.grave && ex.grave.id) b.graveLink = ex.grave.id;
    if (ex.grave && !b.grave) b.grave = ex.grave;
  }

  /* extra catalogues (v435 = 51 books, v438 = 46 books) */
  for (const extra of ["js/books-435.js", "js/books-435-more.js", "js/books-438.js"]) {
    if (!exists(extra)) continue;
    const c = { window: { BOOKS: books, TSB_LESSONS: { register() {} } }, console: { log() {}, warn() {}, error() {} } };
    c.window.window = c.window;
    vm.createContext(c);
    try { vm.runInContext(read(extra), c, { filename: extra }); } catch (e) { console.error("load fail", extra, e.message); }
  }

  /* normalise */
  for (const b of books) {
    b.lessons = b.lessons || [];
    b.actionPlan = b.actionPlan || [];
    b.quotes = b.quotes || [];
    if (!b.cover) b.cover = "assets/og-image.png";
  }
  loadBooks._cache = books;
  return books;
}

/* ---------- graveyard loader (reads the existing rich case pages) ---------- */
function loadGraveyard() {
  if (loadGraveyard._cache) return loadGraveyard._cache;
  const dir = path.join(ROOT, "graveyard");
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".html") || f === "index.html") continue;
    const slug = f.replace(/.html$/, "");
    let t = fs.readFileSync(path.join(dir, f), "utf8");
    if (/http-equiv="refresh"/.test(t)) { try { t = fs.readFileSync(path.join(dir, slug, "index.html"), "utf8"); } catch (e) {} }
    const h1 = (t.match(/<h1>([^<]+)<\/h1>/) || [])[1] || "";
    const gt = (t.match(/class="ghero__title">([^<]+)<\/p>/) || [])[1] || "";
    const em = (t.match(/class="ghero__em">([^<]+)</) || [])[1] || "";
    const badge = (t.match(/class="ghero__badge">([^<]+)</) || [])[1] || "";
    const loss = (t.match(/ghero__stat--loss"><b>([^<]+)</) || [])[1] || "";
    let name = h1.replace(/^Why Did\s+/i, "").replace(/\s+Fail\??$/i, "").replace(/^Why\s+/i, "").trim() || slug;
    let antidote = "";
    const sec = t.match(/<section class="seoblock gantidote">[\s\S]*?<\/section>/);
    if (sec) {
      const m = sec[0].match(/href="\.\.\/books\/([a-z0-9-]+)\.html"/);
      if (m && m[1] !== "index") antidote = m[1];
    }
    out.push({ slug, file: f, h1, title: gt, emoji: em, badge: badge.replace(/^💀\s*CASE STUDY\s*·\s*/i, "").trim(), loss: loss.replace(/^💸\s*/, "").trim(), name, antidote, html: t });
  }
  loadGraveyard._cache = out;
  return out;
}

/* ---------- shared page shell ---------- */
const FONTS = "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Newsreader:opsz,wght@6..72,500;6..72,600;6..72,700&family=Space+Grotesk:wght@400;500;600;700&display=swap";

function themeScript() {
  return '<script>try{var d=localStorage.getItem("tsb_theme")===\'"dark"\';if(d)document.documentElement.classList.add("dark");var t=document.querySelector(\'meta[name="theme-color"]\');if(t)t.content=d?"#15120E":"#FBF8F1";}catch(e){}</script>';
}

function navHtml() {
  return '<nav class="nav">' +
    '<a class="logo" href="/" aria-label="TheSmallBook home">' +
    '<span class="logo__mark"><svg class="tsb-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path class="tsb-mark__a" d="M32 18c-6-5-13-6-20-6v34c7 0 14 1 20 6V18z"/><path class="tsb-mark__b" d="M32 18c6-5 13-6 20-6v34c-7 0-14 1-20 6V18z"/><path class="tsb-mark__sp" d="M32 18v34"/></svg></span>' +
    '<span>The<span class="logo__small">Small</span>Book</span></a>' +
    '<div class="nav__links pseo-navlinks">' +
    '<a href="/books/">Books</a><a href="/topics/">Topics</a><a href="/graveyard/">Graveyard</a><a href="/directory/">Directory</a>' +
    '<a class="btn btn--yellow pseo-navlinks__cta" href="/login.html?next=home.html">Start free</a>' +
    '</div></nav>';
}

function footerHtml() {
  return '<footer class="pseo-foot">' +
    '<p><b>TheSmallBook</b> · Big books. Small reads. Original educational analyses; no book text is reproduced. Support the authors: buy the full books.</p>' +
    '<p><a href="/books/">All 950 book summaries</a> · <a href="/topics/">Topics</a> · <a href="/pseo/">Reading lists</a> · <a href="/authors/">Authors</a> · <a href="/learn/">Learn</a> · <a href="/ask/">Ask the Library</a> · <a href="/graveyard/">Graveyard</a> · <a href="/directory/">Directory</a> · <a href="/about.html">About</a></p>' +
    '<p>Made by Jash Gandhi · Mumbai, India · <a href="/legal.html">Legal</a></p>' +
    '</footer>';
}

/* head(): keeps critical CSS order identical everywhere to avoid CLS */
function head(opts) {
  const depth = opts.depth == null ? 2 : opts.depth; /* /book/<slug>/ = 2 */
  const r = "../".repeat(depth);
  const robots = opts.robots || "index,follow,max-image-preview:large,max-snippet:-1";
  const ogImage = opts.image || (BASE + "assets/og-image.png");
  const ld = (opts.jsonld || []).filter(Boolean);
  return '<!DOCTYPE html>\n<html lang="' + (opts.lang || "en") + '"' + (opts.dir ? ' dir="' + opts.dir + '"' : "") + '>\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n' +
    '<title>' + esc(opts.title) + '</title>\n' +
    '<meta name="description" content="' + esc(opts.desc) + '">\n' +
    '<meta name="robots" content="' + robots + '">\n' +
    '<meta name="author" content="Jash Gandhi">\n' +
    '<link rel="canonical" href="' + esc(opts.canonical) + '">\n' +
    (opts.alternates || []).map((a) => '<link rel="alternate" hreflang="' + a.hreflang + '" href="' + esc(a.href) + '">').join("\n") + (opts.alternates && opts.alternates.length ? "\n" : "") +
    '<meta property="og:title" content="' + esc(opts.title) + '">\n' +
    '<meta property="og:description" content="' + esc(opts.desc) + '">\n' +
    '<meta property="og:type" content="' + (opts.ogType || "article") + '">\n' +
    '<meta property="og:url" content="' + esc(opts.canonical) + '">\n' +
    '<meta property="og:site_name" content="TheSmallBook">\n' +
    '<meta property="og:image" content="' + esc(ogImage) + '">\n' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:title" content="' + esc(opts.title) + '">\n' +
    '<meta name="twitter:description" content="' + esc(opts.desc) + '">\n' +
    '<meta name="twitter:image" content="' + esc(ogImage) + '">\n' +
    '<meta name="theme-color" content="#FBF8F1">\n' +
    themeScript() + '\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="' + FONTS + '" media="print" onload="this.media=\'all\'">\n' +
    '<noscript><link rel="stylesheet" href="' + FONTS + '"></noscript>\n' +
    '<link rel="stylesheet" href="' + r + 'css/style.css?v=' + BUILD + '">\n' +
    '<link rel="stylesheet" href="' + r + 'css/seo.css?v=' + BUILD + '">\n' +
    '<link rel="stylesheet" href="' + r + 'css/pseo.css?v=' + BUILD + '">\n' +
    '<link rel="icon" href="' + r + 'favicon.ico" sizes="32x32">\n' +
    '<link rel="icon" type="image/png" sizes="512x512" href="' + r + 'favicon.png">\n' +
    '<link rel="apple-touch-icon" href="' + r + 'apple-touch-icon.png">\n' +
    ld.map((x) => '<script type="application/ld+json">' + jsonAttr(x) + '</script>').join("\n") +
    '\n</head>\n<body>\n' + navHtml() + '\n<main class="seopage"><div class="pseo-wrap">\n';
}

function foot() {
  return '</div></main>\n' + footerHtml() + '\n' + hapticScript() + '\n</body>\n</html>\n';
}

/* v438: short tactile pulse on tap for phones (links, buttons, checklists) */
function hapticScript() {
  return '<script>(function(){var l=0;document.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse"||!e.target||!e.target.closest)return;var t=e.target.closest("button,.pseo-cta,.pseo-card,.l10n-check,[data-lang-open]");if(!t)return;try{var n=Date.now();if(n-l<45||!navigator.vibrate)return;l=n;navigator.vibrate(8);}catch(_){}},{passive:true});})();</script>';
}

/* tiny language-pill behaviour: remember the chosen language, then open the app */
function langScript() {
  return '<script>document.addEventListener("click",function(e){var a=e.target.closest?e.target.closest("[data-lang-open]"):null;if(!a)return;try{localStorage.setItem("tsb_lang",JSON.stringify(a.getAttribute("data-lang-open")));}catch(_){}});</script>';
}

/* ---------- JSON-LD builders ---------- */
function ldBook(b, url) {
  return {
    "@context": "https://schema.org", "@type": "Book",
    name: b.title, author: { "@type": "Person", name: b.author },
    datePublished: String(b.year || ""), inLanguage: "en", url,
    image: BASE + (b.cover || "assets/og-image.png"),
    description: b.oneLiner || b.tagline || "",
    bookFormat: "https://schema.org/EBook",
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "TheSmallBook", url: BASE },
  };
}
function ldArticle(opts) {
  return {
    "@context": "https://schema.org", "@type": "Article",
    headline: opts.headline, description: opts.desc, inLanguage: opts.lang || "en",
    author: { "@type": "Person", name: "Jash Gandhi", url: BASE + "about.html" },
    publisher: { "@type": "Organization", name: "TheSmallBook", url: BASE, logo: { "@type": "ImageObject", url: BASE + "favicon.png" } },
    mainEntityOfPage: opts.url, image: opts.image || (BASE + "assets/og-image.png"),
    datePublished: "2026-12-23", dateModified: TODAY, wordCount: opts.wordCount || undefined,
  };
}
function ldBreadcrumb(items) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}
function ldFaq(qas) {
  return {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: qas.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })),
  };
}

/* ---------- rich graveyard metadata for book pages ---------- */
function graveBySlug() {
  if (graveBySlug._c) return graveBySlug._c;
  const m = {};
  for (const g of loadGraveyard()) m[g.slug] = g;
  graveBySlug._c = m;
  return m;
}

/* pick a case file for a book: explicit graveLink -> antidote match -> category match */
function pickGrave(b, books) {
  const map = graveBySlug();
  if (b.graveLink && map[b.graveLink] && map[b.graveLink].slug !== "index") return map[b.graveLink];
  if (b.grave && b.grave.id && map[b.grave.id] && b.grave.id !== "index") return map[b.grave.id];
  const all = loadGraveyard();
  for (const g of all) if (g.antidote === b.id) return g;
  const cat = String(b.category || "").toUpperCase();
  const hit = all.find((g) => g.badge && g.badge.toUpperCase().indexOf(cat.split(" ")[0]) === 0);
  return hit || all[0];
}

/* internal link helpers */
function topicFor(b) {
  const t = CAT_TOPIC[b.category];
  return t || null;
}

module.exports = {
  ROOT, BASE, BUILD, TODAY, CAT_TOPIC,
  esc, jsonAttr, stripTags, words, clip, slugTitle,
  bookUrl, graveUrl, topicUrl,
  ensureDir, writeFile, exists, read,
  loadBooks, loadGraveyard, graveBySlug, pickGrave,
  head, foot, navHtml, footerHtml, langScript,
  ldBook, ldArticle, ldBreadcrumb, ldFaq, topicFor,
};
