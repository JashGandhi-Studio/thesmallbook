/* ============================================================
   THESMALLBOOK · pSEO ENGINE · XML sitemap index (v438)
   /sitemap.xml is now a <sitemapindex> that points at:
     sitemap-books.xml      950 /book/<slug>/ pages (+ hreflang)
     sitemap-graveyard.xml  /graveyard/ + 604 case pages + causes
     sitemap-languages.xml  23 /lang/<code>/index.html hubs (+ hreflang)
     sitemap-learn.xml      learn/, ask/, topics/ (old + 14 intent hubs)
     sitemap-pseo.xml       pseo lists, authors pages
     sitemap-pages.xml      public root pages, /books/, /directory/
   No noindex URL is listed. Localized /book/<slug>/<lang>/ pages stay
   out until they pass the 400-word quality gate (see README).
   Run: node tools/pseo/build-sitemaps.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { ROOT, BASE, TODAY, bookUrl, graveUrl, topicUrl } = L;

const XML_ESC = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

function urlset(entries, withAlt) {
  const h = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"' + (withAlt ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : "") + ">"];
  for (const e of entries) {
    h.push("  <url>");
    h.push("    <loc>" + XML_ESC(e.loc) + "</loc>");
    h.push("    <lastmod>" + (e.lastmod || TODAY) + "</lastmod>");
    if (e.changefreq) h.push("    <changefreq>" + e.changefreq + "</changefreq>");
    if (e.priority) h.push("    <priority>" + e.priority + "</priority>");
    if (e.alt) for (const a of e.alt) h.push('    <xhtml:link rel="alternate" hreflang="' + a[0] + '" href="' + XML_ESC(a[1]) + '"/>');
    h.push("  </url>");
  }
  h.push("</urlset>", "");
  return h.join("\n");
}

function htmlFiles(dir) {
  const out = [];
  try {
    for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) if (f.endsWith(".html") && f !== "index.html") out.push(f);
  } catch (e) {}
  return out;
}

function buildImageSitemap(books) {
  const esc = XML_ESC;
  const img = (loc, title, caption) =>
    "<image:image><image:loc>" + esc(BASE + loc) + "</image:loc><image:title>" + esc(title) + "</image:title><image:caption>" + esc(caption) + "</image:caption></image:image>";
  const h = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'];
  const add = (page, imgs) => {
    h.push("<url><loc>" + esc(BASE + page) + "</loc>");
    for (const i of imgs) h.push(i);
    h.push("</url>");
  };
  add("about.html", [img("assets/jash-gandhi.jpg", "Jash Gandhi, Founder of TheSmallBook", "Jash Gandhi, founder of TheSmallBook, Mumbai India")]);
  add("", [img("assets/og-image.png", "TheSmallBook — free book summaries", "TheSmallBook library"), img("assets/brand-book.png", "TheSmallBook book", "TheSmallBook")]);
  add("kit.html", [img("assets/og-image.png", "TheSmallBook Case File Kit — Case 002", "Case File Kit")]);
  for (const b of books) {
    if (!b.cover || !fs.existsSync(path.join(ROOT, b.cover))) continue;
    add("book/" + b.id + "/", [img(b.cover, b.title + " — book summary | TheSmallBook", b.title + " cover")]);
  }
  h.push("</urlset>", "");
  return h.join("\n");
}

function main() {
  const books = L.loadBooks();
  if (process.argv.includes("--images-only")) {
    const xml = buildImageSitemap(books);
    fs.writeFileSync(path.join(ROOT, "sitemap-images.xml"), xml, "utf8");
    console.log("sitemap-images.xml", (xml.match(/<url>/g) || []).length, "URLs", (xml.match(/<image:image>/g) || []).length, "images");
    return;
  }
  const graves = L.loadGraveyard();
  const sets = {};

  /* books */
  sets["sitemap-books.xml"] = urlset(books.map((b) => {
    const loc = bookUrl(b.id);
    return { loc, changefreq: "monthly", priority: "0.8", alt: [["en", loc], ["x-default", loc]] };
  }), true);

  /* graveyard */
  const gEntries = [{ loc: BASE + "graveyard/", changefreq: "weekly", priority: "0.7" }];
  for (const g of graves) {
    const loc = graveUrl(g.slug);
    gEntries.push({ loc, changefreq: "monthly", priority: "0.6", alt: [["en", loc], ["x-default", loc]] });
  }
  for (const f of htmlFiles("graveyard/causes")) gEntries.push({ loc: BASE + "graveyard/causes/" + f, changefreq: "monthly", priority: "0.5" });
  sets["sitemap-graveyard.xml"] = urlset(gEntries, true);

  /* languages (hubs only) */
  const codes = fs.readdirSync(path.join(ROOT, "lang")).filter((c) => fs.existsSync(path.join(ROOT, "lang", c, "index.html"))).sort();
  const alt = codes.map((c) => [c, BASE + "lang/" + c + "/index.html"]);
  sets["sitemap-languages.xml"] = urlset(codes.map((c) => ({ loc: BASE + "lang/" + c + "/index.html", changefreq: "monthly", priority: "0.6", alt })), true);

  /* learn + ask + topics */
  const lEntries = [{ loc: BASE + "learn/", changefreq: "weekly", priority: "0.6" }, { loc: BASE + "ask/", changefreq: "weekly", priority: "0.6" }, { loc: BASE + "topics/", changefreq: "weekly", priority: "0.7" }];
  for (const f of htmlFiles("learn")) lEntries.push({ loc: BASE + "learn/" + f, changefreq: "monthly", priority: "0.6" });
  for (const f of htmlFiles("ask")) lEntries.push({ loc: BASE + "ask/" + f, changefreq: "monthly", priority: "0.6" });
  for (const f of htmlFiles("topics")) lEntries.push({ loc: BASE + "topics/" + f, changefreq: "monthly", priority: "0.7" });
  for (const c of fs.readdirSync(path.join(ROOT, "topics"))) {
    if (fs.existsSync(path.join(ROOT, "topics", c, "index.html"))) lEntries.push({ loc: topicUrl(c), changefreq: "monthly", priority: "0.8" });
  }
  sets["sitemap-learn.xml"] = urlset(lEntries, false);

  /* pseo + authors */
  const pEntries = [{ loc: BASE + "pseo/", changefreq: "weekly", priority: "0.6" }, { loc: BASE + "authors/", changefreq: "weekly", priority: "0.6" }];
  for (const sub of ["books-like", "best-books-on", "vs", "when"]) {
    for (const f of htmlFiles("pseo/" + sub)) pEntries.push({ loc: BASE + "pseo/" + sub + "/" + f, changefreq: "monthly", priority: "0.6" });
  }
  for (const f of htmlFiles("pseo")) pEntries.push({ loc: BASE + "pseo/" + f, changefreq: "monthly", priority: "0.6" });
  for (const f of htmlFiles("authors")) pEntries.push({ loc: BASE + "authors/" + f, changefreq: "monthly", priority: "0.6" });
  sets["sitemap-pseo.xml"] = urlset(pEntries, false);

  /* root pages + books hub + directory */
  const rootPages = ["index.html", "how-to-remember-what-you-read.html", "best-business-books.html", "audio.html", "stories.html", "deepdive.html", "about.html", "notes.html", "quotes.html", "graveyard.html", "kids.html", "legal.html", "random.html", "store.html", "casefile.html", "story.html", "review.html", "write.html", "book.html"];
  const p = [];
  for (const f of rootPages) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    p.push({ loc: BASE + (f === "index.html" ? "" : f), changefreq: f === "index.html" ? "daily" : "weekly", priority: f === "index.html" ? "1.0" : "0.7" });
  }
  p.push({ loc: BASE + "books/", changefreq: "weekly", priority: "0.9" });
  p.push({ loc: BASE + "ask/", changefreq: "weekly", priority: "0.8" });
  p.push({ loc: BASE + "directory/", changefreq: "weekly", priority: "0.8" });
  for (const f of htmlFiles("directory")) p.push({ loc: BASE + "directory/" + f, changefreq: "weekly", priority: "0.7" });
  /* v443: practical guides hub + pages */
  if (fs.existsSync(path.join(ROOT, "guides", "index.html"))) p.push({ loc: BASE + "guides/", changefreq: "weekly", priority: "0.8" });
  for (const f of htmlFiles("guides")) { if (f !== "index.html") p.push({ loc: BASE + "guides/" + f, changefreq: "monthly", priority: "0.7" }); }
  sets["sitemap-pages.xml"] = urlset(p, false);

  /* localized book editions (v438): /book/<slug>/<code>/ — all indexable, 400+ words each.
     hreflang alternates live in each page's <head>; listing 17k x 25 alternates here
     would bloat this file for no gain. */
  const locEntries = [];
  try {
    const locCodes = new Set(require("./locale-data").map((l) => l.code));
    for (const slug of fs.readdirSync(path.join(ROOT, "book"))) {
      const bdir = path.join(ROOT, "book", slug);
      let st; try { st = fs.statSync(bdir); } catch (e) { continue; }
      if (!st.isDirectory() || !fs.existsSync(path.join(bdir, "index.html"))) continue;
      for (const code of fs.readdirSync(bdir)) {
        if (!locCodes.has(code)) continue;
        if (!fs.existsSync(path.join(bdir, code, "index.html"))) continue;
        locEntries.push({ loc: BASE + "book/" + slug + "/" + code + "/", changefreq: "monthly", priority: "0.6" });
      }
    }
  } catch (e) {}
  /* v440: auto-translated locale editions are noindex,follow (thin pages).
     They stay reachable for readers, but leave the sitemap and the index. */
  delete sets["sitemap-locales.xml"];

  /* image sitemap: all book covers + brand images */
  fs.writeFileSync(path.join(ROOT, "sitemap-images.xml"), buildImageSitemap(books), "utf8");

  /* write children + index */
  const idx = ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  let total = 0;
  for (const name of Object.keys(sets)) {
    fs.writeFileSync(path.join(ROOT, name), sets[name], "utf8");
    const n = (sets[name].match(/<url>/g) || []).length;
    total += n;
    idx.push("  <sitemap>", "    <loc>" + BASE + name + "</loc>", "    <lastmod>" + TODAY + "</lastmod>", "  </sitemap>");
    console.log(name.padEnd(26), String(n).padStart(5), "URLs");
  }
  idx.push("</sitemapindex>", "");
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), idx.join("\n"), "utf8");

  /* sanity: no noindex URL listed, no old .html book/graveyard URLs */
  for (const name of Object.keys(sets)) {
    const t = sets[name];
    const bad = (t.match(/<loc>[^<]*\/(books|graveyard)\/[a-z0-9-]+\.html<\/loc>/g) || []);
    const langBooks = (t.match(/<loc>[^<]*\/lang\/[a-z-]+\/books\//g) || []);
    if (bad.length || langBooks.length) console.log("  !! WARN", name, "old book/graveyard URLs:", bad.length, "lang book URLs:", langBooks.length);
  }
  console.log("sitemap.xml index -> " + Object.keys(sets).length + " child sitemaps | total URLs:", total);
}
if (require.main === module) main();
