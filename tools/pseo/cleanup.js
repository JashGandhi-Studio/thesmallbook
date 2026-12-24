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
        t = t.replace(/"numberOfItems": 853/, '"numberOfItems": ' + all.length);
        t = t.replace(/("itemListElement": \[[\s\S]*?)\]\s*}\s*<\/script>/, (m, pre) => {
          const extra = newBooks.map((b, i) => ', {"@type": "ListItem", "position": ' + (854 + i) + ', "url": "https://thesmallbook.in/book/' + b.id + '/", "name": ' + JSON.stringify(b.title) + '}').join("");
          return pre + extra + "]}</script>";
        });
        // counts
        t = t.replace(/853 books/gi, "950 books").replace(/853 Books/g, "950 Books").replace(/"numberOfItems": 950/, '"numberOfItems": ' + all.length);
        t = t.replace(/6,480/g, fmt(totalLessons)).replace(/Search 853/g, "Search 950").replace(/— 853 /g, "— 950 ").replace(/>853</g, ">950<").replace(/ 853 free /g, " 950 free ");
      }

      /* 4. wire js/books-438.js after books-435-more.js */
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
}
if (require.main === module) main();
