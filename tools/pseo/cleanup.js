/* ============================================================
   THESMALLBOOK · v438 cleanup + migration (run once after generators)
   1. noindex,follow all lang/<code>/books/*.html (thin MT pages)
      and point their canonical at the new /book/<slug>/<code>/
   2. rewrite internal links to the new clean URLs
      books/<id>.html -> /book/<id>/
      graveyard/<id>.html -> /graveyard/<id>/
   3. add the 46 new books to books/index.html + refresh counts
   4. wire js/books-438.js into app pages + sw.js
   5. bump 437 -> 438, add Directory link to footer
   Run: node tools/pseo/cleanup.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const L = require("./lib");
const { ROOT } = L;

const SKIP_TOP = new Set(["lang", "book", "directory", "assets", "node_modules", ".git", "supabase", "tools", "tests", "docs", "whatsapp-bot", "_next", "vendor", "fonts", "img", "images"]);
const EXT = /\.(html?|js|json|txt|xml|css)$/;

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.relative(ROOT, path.join(dir, e.name)).replace(/\\/g, "/");
    if (e.isDirectory()) {
      if (dir === ROOT && SKIP_TOP.has(e.name)) continue;
      if (e.name === "node_modules" || e.name === ".git") continue;
      walk(path.join(dir, e.name), out);
    } else if (EXT.test(e.name)) out.push(rel);
  }
}

/* ---------- load the 46 new books ---------- */
function load438() {
  const win = { TSB_LESSONS: { register() {} } };
  win.window = win;
  win.BOOKS = [];
  const code = fs.readFileSync(path.join(ROOT, "js/books-438.js"), "utf8");
  vm.runInNewContext(code, { window: win, TSB_LESSONS: win.TSB_LESSONS, console });
  return win.BOOKS;
}

function escH(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"); }

function main() {
  const newBooks = load438();
  const all = L.loadBooks();
  const totalLessons = all.reduce((n, b) => n + b.lessons.length, 0);
  const fmt = (n) => n.toLocaleString("en-US");
  console.log("books:", all.length, "| lessons:", totalLessons, "| new:", newBooks.length);

  /* ---------- 1. lang/<code>/books/*.html -> noindex ---------- */
  let langN = 0, canonN = 0;
  for (const code of fs.readdirSync(path.join(ROOT, "lang"))) {
    const bd = path.join(ROOT, "lang", code, "books");
    if (!fs.existsSync(bd)) continue;
    for (const f of fs.readdirSync(bd)) {
      if (!f.endsWith(".html")) continue;
      const fp = path.join(bd, f);
      let t = fs.readFileSync(fp, "utf8");
      const t0 = t;
      t = t.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,follow,max-image-preview:large">');
      const slug = f.replace(/\.html$/, "");
      const nc = 'https://thesmallbook.in/book/' + slug + "/" + code + "/";
      const before = t;
      t = t.replace(/(<link rel="canonical" href=")[^"]*(")/, "$1" + nc + "$2");
      if (t !== before) canonN++;
      if (t !== t0) { fs.writeFileSync(fp, t, "utf8"); langN++; }
    }
  }
  console.log("lang book pages noindexed:", langN, "| canonicals updated:", canonN);

  /* ---------- 2 + 3 + 4 + 5. walk root files ---------- */
  const files = [];
  walk(ROOT, files);
  // graveyard: skip stubs (root files) and new /graveyard/<slug>/ pages, keep causes
  const targets = files.filter((f) => {
    if (f.startsWith("graveyard/")) {
      if (f.startsWith("graveyard/causes/")) return true;
      if (f.startsWith("graveyard/index.html")) return true;
      return false;
    }
    if (f.startsWith("books/") && f !== "books/index.html") return false;
    return true;
  });
  console.log("scan files:", targets.length);

  const bookRe = /(<a\b[^>]*?href=")(?:https?:\/\/thesmallbook\.in\/|(?:\.\.\/)+|\.\/|\/)?books\/([a-z0-9-]+)\.html(#[^"]*)?"/g;
  const graveRe = /(<a\b[^>]*?href=")(?:https?:\/\/thesmallbook\.in\/|(?:\.\.\/)+|\.\/|\/)?graveyard\/([a-z0-9-]+)\.html(#[^"]*)?"/g;
  const absBook = /https:\/\/thesmallbook\.in\/books\/([a-z0-9-]+)\.html/g;
  const absGrave = /https:\/\/thesmallbook\.in\/graveyard\/([a-z0-9-]+)\.html/g;
  let rwFiles = 0, rwLinks = 0, scriptAdded = 0, bumped = 0;

  for (const rel of targets) {
    const fp = path.join(ROOT, rel);
    let t = fs.readFileSync(fp, "utf8");
    const t0 = t;
    if (rel.endsWith(".html") || rel.endsWith(".htm")) {
      let c = 0;
      t = t.replace(bookRe, (m, a, id) => { c++; return a + "/book/" + id + '/"'; });
      t = t.replace(graveRe, (m, a, id) => { c++; return a + "/graveyard/" + id + '/"'; });
      t = t.replace(absBook, (m, id) => { c++; return "https://thesmallbook.in/book/" + id + "/"; });
      t = t.replace(absGrave, (m, id) => { c++; return "https://thesmallbook.in/graveyard/" + id + "/"; });
      if (rel === "books/index.html") {
        t = t.replace(/href="([a-z0-9-]+)\.html"/g, (m, id) => { c++; return 'href="/book/' + id + '/"'; });
      }
      rwLinks += c;

      /* 3. books/index.html: add the 46 new books to their category sections */
      if (rel === "books/index.html") {
        const added = [];
        for (const b of newBooks) {
          const cat = String(b.category || b.cat || "").trim();
          // find section whose <h2> matches the category
          const secRe = /<section class="seoblock" id="([^"]+)"><h2>([^<]+)<\/h2><ul class="seo413-list">/g;
          let hit = null, m;
          while ((m = secRe.exec(t))) {
            const h = m[2].replace(/&amp;/g, "&").replace(/\s+book summaries$/i, "").trim();
            if (h.toLowerCase() === cat.toLowerCase()) { hit = m; break; }
          }
          if (!hit) { added.push([cat, b.title, false]); continue; }
          const idx = hit.index + hit[0].length;
          const li = '<li><a href="/book/' + b.id + '/"><b>' + escH(b.title) + '</b></a> <span>' + escH(b.author) + ' · ' + escH(b.year || "") + ' · ' + escH(b.readTime || "8 min") + ' · ' + b.lessons.length + ' lessons</span><p>' + escH(b.oneLiner || b.tagline || "") + '</p></li>';
          t = t.slice(0, idx) + li + t.slice(idx);
          added.push([cat, b.title, true]);
        }
        const miss = added.filter((x) => !x[2]);
        console.log("books/index.html: new books placed:", added.filter((x) => x[2]).length, "| unmapped:", miss.map((x) => x[0] + ":" + x[1]).join("; ") || "none");
        // ItemList JSON-LD
        t = t.replace(/"numberOfItems": [\d,]+/, '"numberOfItems": ' + all.length);
        t = t.replace(/("itemListElement": \[[\s\S]*?)\]\s*}\s*<\/script>/, (m, pre) => {
          const extra = newBooks.map((b, i) => ', {"@type": "ListItem", "position": ' + (854 + i) + ', "url": "https://thesmallbook.in/book/' + b.id + '/", "name": ' + JSON.stringify(b.title) + '}').join("");
          return pre + extra + "]}</script>";
        });
        // counts
        t = t.replace(/950 books/gi, fmt(all.length) + " books").replace(/950 Books/g, fmt(all.length) + " Books").replace(/"numberOfItems": [\d,]+/, '"numberOfItems": ' + all.length);
        t = t.replace(/7,063/g, fmt(totalLessons)).replace(/Search 950/g, "Search " + fmt(all.length)).replace(/— 950 /g, "— " + fmt(all.length) + " ").replace(/>950</g, ">" + fmt(all.length) + "<").replace(/ 950 free /g, " " + fmt(all.length) + " free ");
      }

      /* 4. wire js/books-439.js after books-438.js */
      if (t.includes("books-438.js") && !t.includes("books-439.js")) {
        t = t.replace(/(<script\b[^>]*\bsrc="[^"]*?books-438\.js(\?[^"]*)?"[^>]*><\/script>)/, (m) => m + '\n<script src="js/books-439.js?v=438" defer></script>');
        scriptAdded++;
      }
      /* 4b. wire js/books-438.js after books-435-more.js when missing */
      if (!t.includes("books-438.js")) {
        const re = /(<script\b[^>]*\bsrc="([^"]*?)books-435-more\.js(\?[^"]*)?"[^>]*><\/script>)/;
        const m = t.match(re);
        if (m) {
          const src = m[2] + "books-438.js?v=438";
          t = t.replace(m[1], m[1] + '\n<script src="' + src + '" defer></script>');
          scriptAdded++;
        }
      }

      /* 5b. Directory link in root footer */
      if (rel === "index.html" && !t.includes('href="/directory/">Directory<')) {
        t = t.replace(/(<nav class="foot-nav"[^>]*>)/, '$1<a href="/directory/">Directory</a>');
      }
    }

    /* sw.js + js bumps */
    if (rel === "sw.js") {
      t = t.replace(/(\s*)"\.\/js\/books-435-more\.js",/, '$1"./js/books-435-more.js",$1"./js/books-438.js",');
      if (t.includes("books-438.js") && !t.includes("books-439.js")) t = t.replace(/(\s*)"\.\/js\/books-438\.js",/, '$1"./js/books-438.js",$1"./js/books-439.js",');
      t = t.replace(/tsb-v437/g, "tsb-v438");
    }
    if (rel === "js/bootguard.js") t = t.replace(/var BUILD = "437"/, 'var BUILD = "438"');
    if (rel === "js/v435-popups.js") t = t.replace(/\|\| "437"/, '|| "438"');

    /* 5a. bump cache-busting query */
    t = t.replace(/\?v=437/g, "?v=438");

    if (t !== t0) { fs.writeFileSync(fp, t, "utf8"); rwFiles++; bumped++; }
  }
  console.log("files changed:", rwFiles, "| links rewritten:", rwLinks, "| script tags added:", scriptAdded);

  /* index.html headline stats */
  {
    const fp = path.join(ROOT, "index.html");
    let t = fs.readFileSync(fp, "utf8"); const t0 = t;
    t = t.replace(/<b>904<\/b> books · <b>6,480<\/b> lessons/, "<b>" + all.length + "</b> books · <b>" + fmt(totalLessons) + "</b> lessons");
    t = t.replace(/Open all 853 books/g, "Open all " + all.length + " books");
    t = t.replace(/· 904 titles · 706 case files ·/, "· " + all.length + " titles · 604 case files ·");
    if (t !== t0) fs.writeFileSync(fp, t, "utf8");
    console.log("index stats updated:", t !== t0);
  }
  /* llms.txt counts */
  {
    const fp = path.join(ROOT, "llms.txt");
    if (fs.existsSync(fp)) {
      let t = fs.readFileSync(fp, "utf8");
      t = t.replace(/904 books/g, "950 books").replace(/853 books/g, "950 books").replace(/6,480/g, fmt(totalLessons)).replace(/706 (?:Graveyard )?case files/gi, "604 case files");
      fs.writeFileSync(fp, t, "utf8");
    }
  }

  postPass(all, newBooks);
}

/* ============================================================
   Post-build pass (folded from the one-off v438 scripts):
   original marks, complete books index, noindex redirect stubs,
   author pages for every named writer, page hardening. All idempotent.
   ============================================================ */
function ensureOrigMarks(books) {
  let marked = 0;
  for (const b of books) {
    if (b.author !== "Unknown") continue;
    const fp = path.join(ROOT, "book", b.id, "index.html");
    if (!fs.existsSync(fp)) continue;
    let h = fs.readFileSync(fp, "utf8");
    if (h.includes("tsb-orig-mark")) continue;
    h = h.replace(/(<h1[^>]*>[\s\S]*?<\/h1>)/, '$1\n<p class="tsb-orig-mark"><b>THE SMALLBOOK ORIGINAL</b> · written in-house by TheSmallBook</p>');
    if (!h.includes("tsb-orig-mark")) continue;
    fs.writeFileSync(fp, h, "utf8"); marked++;
  }
  console.log("original marks added:", marked);
}

function fillBooksIndex(books) {
  const fp = path.join(ROOT, "books/index.html");
  if (!fs.existsSync(fp)) return;
  let h = fs.readFileSync(fp, "utf8");
  const missing = books.filter((b) => !h.includes('href="/book/' + b.id + '/"'));
  if (!missing.length) { console.log("books/index.html links:", books.length); return; }
  const items = missing.map((b) =>
    '<li><a href="/book/' + b.id + '/"><b>' + escH(b.title) + '</b></a> <span>' + escH(b.author || "") +
    (b.year ? " · " + escH(String(b.year)) : "") + " · " + (b.lessons ? b.lessons.length : 0) + ' lessons</span></li>'
  ).join("");
  const block = '\n<section class="seoblock" id="more-summaries-439"><h2>More book summaries</h2><ul class="seo413-list">' + items + '</ul></section>\n';
  if (h.includes("</main>")) h = h.replace("</main>", block + "</main>");
  else if (h.includes('<footer class="footer"')) h = h.replace('<footer class="footer"', block + '<footer class="footer"');
  else h = h.replace("</body>", block + "</body>");
  fs.writeFileSync(fp, h, "utf8");
  console.log("books/index.html missing links added:", missing.length);
}

function noindexStubs() {
  let fixed = 0;
  for (const dir of ["books", "graveyard"]) {
    const d = path.join(ROOT, dir);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith(".html")) continue;
      const fp = path.join(d, f);
      let h = fs.readFileSync(fp, "utf8");
      if (!/<meta http-equiv="refresh"/i.test(h)) continue;
      const before = h;
      if (/<meta name="robots" content="[^"]*"/.test(h)) h = h.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex,follow">');
      else if (/<head[^>]*>/i.test(h)) h = h.replace(/<head[^>]*>/i, (m) => m + '<meta name="robots" content="noindex,follow">');
      if (h !== before) { fs.writeFileSync(fp, h, "utf8"); fixed++; }
    }
  }
  console.log("redirect stubs set to noindex:", fixed);
}

function ensureAuthorPages(books, totalLessons) {
  const { BASE, esc, head, foot, ldBreadcrumb, ldFaq } = L;
  const slug = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const byAuthor = new Map();
  for (const b of books) {
    const a = (b.author || "").trim();
    if (!a || /^unknown$/i.test(a)) continue;
    if (!byAuthor.has(a)) byAuthor.set(a, []);
    byAuthor.get(a).push(b);
  }
  fs.mkdirSync(path.join(ROOT, "authors"), { recursive: true });
  let made = 0; const madeList = [];
  const fmtN = (n) => n.toLocaleString("en-US");
  for (const [name, list] of byAuthor) {
    const s = slug(name);
    if (!s) continue;
    const rel = "authors/" + s + ".html";
    if (fs.existsSync(path.join(ROOT, rel))) continue;
    list.sort((a, b) => (a.rank || 99) - (b.rank || 99) || (b.year || 0) - (a.year || 0));
    const n = list.length;
    const titles = list.slice(0, 3).map((b) => b.title);
    const cat = Array.from(new Set(list.map((b) => (b.category || "").trim()).filter(Boolean)))[0] || "big ideas";
    const lessonsTotal = list.reduce((t, b) => t + ((b.lessons && b.lessons.length) || 0), 0);
    const url = BASE + rel;
    const title = "Books by " + name + " — " + n + " Free " + (n === 1 ? "Summary" : "Summaries") + " & Key Lessons | TheSmallBook";
    const desc = ("Read " + name + "'s " + (n === 1 ? "book" : n + " books") + " free, in minutes: " + titles.join(", ") +
      ". " + (lessonsTotal ? lessonsTotal + " lessons" : "Key lessons") + " with examples and 5-step action plans — no sign-up.").slice(0, 158);
    const listLd = {
      "@context": "https://schema.org", "@type": "ItemList", name: "Books by " + name, numberOfItems: n,
      itemListElement: list.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: BASE + "book/" + b.id + "/", name: b.title })),
    };
    const faqs = [
      { q: "What books by " + name + " can I read here?", a: list.map((b) => b.title).join(", ") + " - each one a free summary with every key lesson." },
      { q: "Where should I start with " + name + "?", a: "Start with " + list[0].title + ". " + (list[0].oneLiner || list[0].tagline || "It is the shortest path into their thinking.") },
      { q: "What does " + name + " write about?", a: name + " writes about " + cat + ". This shelf holds " + n + " of their " + (n === 1 ? "book" : "books") + ", summarised lesson by lesson." },
    ];
    const first = list[0];
    const lessons = (first.lessons || []).slice(0, 5);
    const cards = list.map((b) =>
      '<a class="pseo-card" href="/book/' + b.id + '/" style="display:flex;gap:12px;align-items:center;padding:10px;text-decoration:none">' +
      '<img src="/' + esc(b.cover || "assets/og-image.png") + '" alt="' + esc(b.title) + ' cover" width="72" height="108" loading="lazy" decoding="async" style="width:72px;height:108px;object-fit:cover;border-radius:10px;flex:0 0 auto">' +
      '<span><b style="display:block">' + esc(b.title) + '</b><i>' + esc(b.year || "") + (b.category ? " · " + esc(b.category) : "") + '</i>' +
      (b.oneLiner ? '<span style="display:block;margin-top:4px">' + esc(b.oneLiner) + '</span>' : '') + '</span></a>'
    ).join("\n");
    const faqHtml = faqs.map((f) => '<details class="pseo-faq"><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>').join("\n");
    const body =
      '<nav class="pseo-crumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/authors/">Authors</a> › <span>' + esc(name) + '</span></nav>\n' +
      '<h1>Books by ' + esc(name) + '</h1>\n' +
      '<p class="pseo-lede">' + esc(name) + ' writes about ' + esc(cat) + '. Read ' + (n === 1 ? "their book" : "all " + n + " books") + ' free in minutes: every key lesson, real examples and a 5-step action plan.</p>\n' +
      '<h2>Start here: ' + esc(first.title) + '</h2>\n' +
      '<p>' + esc(first.oneLiner || first.tagline || "") + ' <a href="/book/' + first.id + '/">Read the full summary →</a></p>\n' +
      (lessons.length ? '<h2>What you will learn</h2>\n<ul>' + lessons.map((l) => '<li><b>' + esc(l.title || l.name || "") + '</b>' + (l.summary ? " — " + esc(l.summary) : "") + '</li>').join("") + '</ul>\n' : '') +
      '<h2>' + (n === 1 ? "The book" : "All " + n + " books by " + esc(name)) + '</h2>\n<div class="pseo-cards">\n' + cards + '\n</div>\n' +
      '<h2>Common questions</h2>\n' + faqHtml + '\n' +
      '<p><a href="/books/">Browse all ' + fmtN(books.length) + ' book summaries →</a> · <a href="/authors/">All authors →</a></p>\n';
    const html = head({
      depth: 1, title, desc, canonical: url, ogType: "website", robots: "index,follow,max-image-preview:large,max-snippet:-1",
      jsonld: [listLd, ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Authors", url: BASE + "authors/" }, { name: name, url }]), ldFaq(faqs)],
    }) + body + foot();
    fs.writeFileSync(path.join(ROOT, rel), html, "utf8");
    made++; madeList.push({ name, rel });
  }
  if (madeList.length) {
    const hubPath = path.join(ROOT, "authors/index.html");
    if (fs.existsSync(hubPath)) {
      let hub = fs.readFileSync(hubPath, "utf8");
      const missing = madeList.filter((a) => !hub.includes('href="' + slug(a.name) + '.html"') && !hub.includes('href="/' + a.rel + '"'));
      if (missing.length && !hub.includes("more-authors-439")) {
        const links = missing.map((a) => '<a href="' + slug(a.name) + '.html">' + esc(a.name) + '</a>').join(" · ");
        const block = '\n<section id="more-authors-439" style="max-width:860px;margin:0 auto;padding:18px 16px 36px;font:600 13px/1.9 \'Space Grotesk\',sans-serif">' +
          '<h2 style="font:800 16px \'Space Grotesk\',sans-serif;margin:0 0 8px">More writers in the library</h2><p>' + links + '</p></section>\n';
        hub = hub.replace(/<\/body>/i, block + "</body>");
        fs.writeFileSync(hubPath, hub, "utf8");
      }
    }
  }
  console.log("author pages generated:", made, "| total lessons:", totalLessons);
}

function refreshCounts(all) {
  const total = all.reduce((n, b) => n + b.lessons.length, 0);
  const fmt = (n) => n.toLocaleString("en-US");
  const graves = { length: 0 };
  try { graves.length = fs.readdirSync(path.join(ROOT, "graveyard")).filter((f) => fs.existsSync(path.join(ROOT, "graveyard", f, "index.html"))).length; } catch (e) {}
  const askCount = () => { try { return fs.readdirSync(path.join(ROOT, "ask")).filter((f) => f.endsWith(".html") && f !== "index.html").length; } catch (e) { return 0; } };
  const map = {
    "index.html": [[/950 books · 7,063 lessons/g, fmt(all.length) + " books · " + fmt(total) + " lessons"], [/950/g, fmt(all.length)], [/7,063/g, fmt(total)], [/\+939 more books/g, "+" + (all.length - 11) + " more books"], [/including 46 new titles/g, "including 50 new titles"]],
    "home.html": [[/id="statBooks">950</g, "id=\"statBooks\">" + fmt(all.length) + "<"], [/id="statLessons">7,063</g, "id=\"statLessons\">" + fmt(total) + "<"], [/950/g, fmt(all.length)], [/7,063/g, fmt(total)]],
    "about.html": [[/950/g, fmt(all.length)], [/7,063/g, fmt(total)]],
    "books/index.html": [[/950/g, fmt(all.length)], [/7,063/g, fmt(total)], [/"numberOfItems": \d+/g, '"numberOfItems": ' + all.length]],
    "llms.txt": [[/^- [\d,]+ books$/gm, "- " + fmt(all.length) + " books"], [/^- [\d,]+ lessons$/gm, "- " + fmt(total) + " lessons"], [/^- [\d,]+ failure case studies$/gm, "- " + fmt(graves.length) + " failure case studies"], [/^- [\d,]+ Ask the Library questions$/gm, "- " + fmt(askCount()) + " Ask the Library questions"]],
    "gold.html": [[/7,063 lessons/g, fmt(total) + " lessons"]],
    "graveyard.html": [[/7,063 lessons/g, fmt(total) + " lessons"]],
  };
  for (const rel of Object.keys(map)) {
    const fp = path.join(ROOT, rel);
    if (!fs.existsSync(fp)) continue;
    let t = fs.readFileSync(fp, "utf8"); const t0 = t;
    for (const [re, rep] of map[rel]) t = t.replace(re, rep);
    if (t !== t0) fs.writeFileSync(fp, t, "utf8");
  }
  console.log("counts refreshed:", all.length, "books /" , total, "lessons");
}

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src 'self' blob: https://cdn.jsdelivr.net; object-src 'self' blob: data: https:; base-uri 'self'; form-action 'self' https://api.web3forms.com">`;
const VP_META = `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">`;
const REF_META = `<meta name="referrer" content="strict-origin-when-cross-origin">`;

function hardenPages() {
  let changed = 0, scanned = 0;
  const visit = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git") continue;
      const fp = path.join(dir, e.name);
      if (e.isDirectory()) { visit(fp); continue; }
      if (!e.name.endsWith(".html")) continue;
      scanned++;
      const rel = path.relative(ROOT, fp).replace(/\\/g, "/");
      if (rel.startsWith("tests/")) continue;
      const depth = rel.split("/").length - 1;
      const pre = "../".repeat(depth);
      let h = fs.readFileSync(fp, "utf8");
      const before = h;
      if (!h.includes("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'") || !h.includes("https://cdn.onesignal.com") || !h.includes("worker-src 'self' blob:")) {
        if (/<meta http-equiv="Content-Security-Policy"[^>]*>/i.test(h)) h = h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i, CSP_META);
        else if (/<head[^>]*>/i.test(h)) h = h.replace(/<head[^>]*>/i, (m) => m + "\n" + CSP_META);
        else h = CSP_META + "\n" + h;
      }
      const vpRe = /<meta name="viewport" content="([^"]+)"/i;
      if (vpRe.test(h)) {
        const m = h.match(vpRe);
        if (!/user-scalable=no/.test(m[1])) h = h.replace(vpRe, VP_META);
      } else if (/<head[^>]*>/i.test(h)) h = h.replace(/<head[^>]*>/i, (m) => m + "\n" + VP_META);
      else h = VP_META + "\n" + h;
      if (!/name="referrer" content="strict-origin-when-cross-origin"/.test(h)) {
        if (/<meta charset[^>]*>/i.test(h)) h = h.replace(/<meta charset[^>]*>/i, (m) => m + "\n" + REF_META);
        else h = REF_META + "\n" + h;
      }
      if (h.includes('class="seopage"') && !h.includes("css/seo.css?v=438") && /<\/head>/i.test(h)) {
        h = h.replace(/<\/head>/i, '<link rel="stylesheet" href="' + pre + 'css/seo.css?v=438">\n</head>');
      }
      if (!h.includes("js/visit.js?v=438")) {
        const tag = '<script src="' + pre + 'js/visit.js?v=438" defer></script>';
        if (/<\/body>/i.test(h)) h = h.replace(/<\/body>/i, tag + "\n</body>"); else h += "\n" + tag;
      }
      if (/^(authors|topics|learn|ask)\//.test(rel)) {
        let add = "";
        if (!h.includes("js/audioplayer.js?v=438")) add += '<script src="' + pre + 'js/audioplayer.js?v=438" defer></script>\n';
        if (!h.includes("js/listen-meter.js?v=438")) add += '<script src="' + pre + 'js/listen-meter.js?v=438" defer></script>\n';
        if (add && /<\/body>/i.test(h)) h = h.replace(/<\/body>/i, add + "</body>");
      }
      if (h !== before) { fs.writeFileSync(fp, h, "utf8"); changed++; }
    }
  };
  visit(ROOT);
  console.log("harden pages: scanned", scanned, "changed", changed);
}

function refreshVectorCovers(all) {
  let n = 0;
  all.forEach((b, i) => {
    if (!/^assets\/covers\/(438|439)\//.test(b.cover || "")) return;
    L.writeFile(b.cover, L.vectorCoverSvg(b, i));
    n++;
  });
  console.log("vector covers refreshed:", n);
}

function postPass(all, newBooks) {
  refreshCounts(all);
  refreshVectorCovers(all);
  ensureOrigMarks(all);
  fillBooksIndex(all);
  noindexStubs();
  ensureAuthorPages(all, all.reduce((n, b) => n + b.lessons.length, 0));
  hardenPages();
}

if (require.main === module) main();
