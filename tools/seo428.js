#!/usr/bin/env node
/* Build 428 SEO head rewriter.
   One job: give every book / grave / author page a CTR-first title and a
   meta description carrying a REAL takeaway (the first lesson's action),
   generated from the catalogue data itself. Idempotent: patterns match
   whatever the previous values were, so rerunning is safe.
   Run from repo root: node tools/seo428.js            (dry run report)
                        node tools/seo428.js --write    (apply)
*/
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const WRITE = process.argv.includes("--write");

global.window = {};
eval(fs.readFileSync(path.join(ROOT, "js/data-full.js"), "utf8"));
eval(fs.readFileSync(path.join(ROOT, "js/failures.js"), "utf8"));
eval(fs.readFileSync(path.join(ROOT, "js/failures-extra.js"), "utf8"));
const BOOKS = window.BOOKS || [];
const FAILURES = window.FAILURES || [];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function trimTo(s, max) {
  s = String(s).replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const last = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
  return (last > max * 0.5 ? cut.slice(0, last) : cut).replace(/[\s,;:—-]+$/, "") + "…";
}
function setTitle(html, title) {
  return html.replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(title) + "</title>");
}
function setMeta(html, name, content, attr) {
  const re = new RegExp('<meta ' + attr + '="' + name + '" content="[^"]*"');
  if (re.test(html)) return html.replace(re, '<meta ' + attr + '="' + name + '" content="' + esc(content) + '"');
  return html; // never invent tags the template does not have
}
function applyHead(html, title, desc) {
  html = setTitle(html, title);
  html = setMeta(html, "description", desc, "name");
  html = setMeta(html, "og:title", title, "property");
  html = setMeta(html, "og:description", desc, "property");
  html = setMeta(html, "twitter:title", title, "name");
  html = setMeta(html, "twitter:description", desc, "name");
  return html;
}

let stats = { books: 0, graves: 0, authors: 0, missed: [] };

/* ---- BOOKS: "Title Summary: X Lessons & Action Steps · M-Min Read" ---- */
for (const b of BOOKS) {
  const f = path.join(ROOT, "books", b.id + ".html");
  if (!fs.existsSync(f)) { stats.missed.push("book " + b.id); continue; }
  let html = fs.readFileSync(f, "utf8");
  const n = (b.lessons || []).length;
  const mins = parseInt(b.readTime, 10) || 8;
  let title = b.title + " Summary: " + n + " Lessons & Action Steps · " + mins + "-Min Read | TheSmallBook";
  if (title.length > 100) title = b.title + " Summary (" + n + " Lessons & Steps, " + mins + " Min) | TheSmallBook";
  const takeaway = trimTo((b.lessons && b.lessons[0] && b.lessons[0].action) || "", 120);
  const desc = trimTo(b.title + " by " + b.author + " — free summary. " + takeaway + " " + n + " lessons, each with a real example and one step to try today. " + mins + "-minute read, no sign-up.", 300);
  const out = applyHead(html, title, desc);
  if (WRITE && out !== html) fs.writeFileSync(f, out);
  stats.books++;
}

/* ---- GRAVES: "Why Did X Fail? <headline>" + loss in the meta ---- */
for (const g of FAILURES) {
  const f = path.join(ROOT, "graveyard", g.id + ".html");
  if (!fs.existsSync(f)) { stats.missed.push("grave " + g.id); continue; }
  let html = fs.readFileSync(f, "utf8");
  let title = "Why Did " + g.name + " Fail? " + g.title + " | TheSmallBook";
  if (title.length > 100) title = "Why Did " + g.name + " Fail? (" + g.year + ") Case Study | TheSmallBook";
  const desc = trimTo("Why did " + g.name + " fail? " + g.mistake + " The damage: " + g.loss + ". Full case study — what happened, the fatal mistake, and the lesson. Free, no paywall.", 300);
  let out = applyHead(html, title, desc);
  out = out.replace(/EXPLORE ALL \d+ FAILURE CASE STUDIES/, "EXPLORE ALL " + FAILURES.length + " FAILURE CASE STUDIES");
  if (WRITE && out !== html) fs.writeFileSync(f, out);
  stats.graves++;
}

/* ---- AUTHORS: "Books by X — N Free Summaries" (matched by slug) ---- */
function slugify(s) {
  return String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
const bySlug = {};
for (const b of BOOKS) {
  const s = slugify(b.author);
  (bySlug[s] = bySlug[s] || { name: b.author, books: [] }).books.push(b);
}
const adir = path.join(ROOT, "authors");
for (const fn of fs.readdirSync(adir)) {
  if (!fn.endsWith(".html") || fn === "index.html") continue;
  const f = path.join(adir, fn);
  let html = fs.readFileSync(f, "utf8");
  const entry = bySlug[fn.slice(0, -5)];
  if (!entry) { stats.missed.push("author-slug " + fn); continue; }
  const name = entry.name;
  const list = entry.books;
  const lessons = list.reduce((s, b) => s + (b.lessons || []).length, 0);
  const title = "Books by " + name + " — " + list.length + " Free Summaries & Key Lessons | TheSmallBook";
  const names = list.slice(0, 4).map(b => b.title).join(", ");
  const desc = trimTo("Read " + name + "'s books free, in minutes: " + names + (list.length > 4 ? " and more" : "") + ". " + lessons + " lessons with examples and action steps — no sign-up, no paywall.", 300);
  const out = applyHead(html, title, desc);
  if (WRITE && out !== html) fs.writeFileSync(f, out);
  stats.authors++;
}

/* ---- BOOKS INDEX (the "search of books" landing) ---- */
{
  const f = path.join(ROOT, "books", "index.html");
  let html = fs.readFileSync(f, "utf8");
  const totalLessons = BOOKS.reduce((s, b) => s + (b.lessons || []).length, 0);
  const title = "Free Book Summaries — " + BOOKS.length + " Books, " + totalLessons.toLocaleString("en-IN") + " Lessons | TheSmallBook";
  const desc = "Search " + BOOKS.length + " free book summaries — " + totalLessons.toLocaleString("en-IN") + " lessons with examples and one action step each. Business, habits, money, psychology and more. 8 minutes a book, no sign-up.";
  let out = applyHead(html, title, desc);
  out = out.replace(/\b650 books\b/g, BOOKS.length + " books").replace(/\b659 books\b/g, BOOKS.length + " books");
  if (WRITE && out !== html) fs.writeFileSync(f, out);
  stats.booksIndex = title;
}

/* ---- INDEX PAGES: instant search + honest counts (Build 428) ---- */
const SEARCH_CSS_MARK = "tsb428-search";
function searchBlock(placeholder, total) {
  return "\n<!-- " + SEARCH_CSS_MARK + " -->\n" +
    '<div class="seosearch"><input id="tsb428q" type="search" autocomplete="off" placeholder="' + placeholder + '" aria-label="' + placeholder + '"><p class="seosearch__count" id="tsb428c" role="status"></p><p class="seosearch__none" id="tsb428n" hidden>No matches on this page. Try the <a href="../index.html#library">full library search</a> — it also searches the Graveyard.</p></div>\n' +
    "<script>document.addEventListener('DOMContentLoaded',function(){var q=document.getElementById('tsb428q');if(!q)return;var items=[].slice.call(document.querySelectorAll('main li'));var secs=[].slice.call(document.querySelectorAll('main section.seoblock'));var cnt=document.getElementById('tsb428c');var none=document.getElementById('tsb428n');function norm(s){return (s||'').toLowerCase()}q.addEventListener('input',function(){var words=norm(q.value).split(/\\s+/).filter(Boolean);var shown=0;items.forEach(function(li){var t=norm(li.textContent);var ok=words.every(function(w){return t.indexOf(w)>-1});li.style.display=ok?'':'none';if(ok)shown++});secs.forEach(function(s){if(!s.querySelector('li')){s.style.display=words.length?'none':'';return}var any=[].some.call(s.querySelectorAll('li'),function(li){return li.style.display!=='none'});s.style.display=any?'':'none'});cnt.textContent=words.length?(shown+' of " + total + " shown'):'';none.hidden=!(words.length&&!shown)});});</script>\n";
}
function injectSearch(html, placeholder, total) {
  if (html.includes(SEARCH_CSS_MARK)) {
    html = html.replace(/<!-- tsb428-search -->[\s\S]*?<\/script>\n?/, "");
  }
  const anchor = "</header>";
  const i = html.indexOf(anchor);
  if (i < 0) return html;
  return html.slice(0, i + anchor.length) + searchBlock(placeholder, total) + html.slice(i + anchor.length);
}
{
  // books/index: honest lesson count + full ItemList + search
  const f = path.join(ROOT, "books", "index.html");
  let html = fs.readFileSync(f, "utf8");
  const totalLessons = BOOKS.reduce((s, b) => s + (b.lessons || []).length, 0);
  html = html.replace(/\d+ books · [\d,]+ lessons/, BOOKS.length + " books · " + totalLessons.toLocaleString("en-IN") + " lessons");
  const key = '"itemListElement": [';
  const start = html.indexOf(key);
  if (start > -1) {
    let depth = 0, end = -1, inStr = false, escp = false;
    for (let i = start + key.length - 1; i < html.length; i++) {
      const c = html[i];
      if (inStr) { if (escp) escp = false; else if (c === "\\") escp = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true; else if (c === "[") depth++; else if (c === "]") { depth--; if (!depth) { end = i; break; } }
    }
    if (end > -1) {
      const items = BOOKS.map((b, i) => '{"@type": "ListItem", "position": ' + (i + 1) + ', "url": "https://thesmallbook.in/books/' + b.id + '.html", "name": ' + JSON.stringify(b.title) + "}").join(", ");
      html = html.slice(0, start) + key + items + html.slice(end);
      html = html.replace(/"numberOfItems": \d+/, '"numberOfItems": ' + BOOKS.length);
    }
  }
  html = injectSearch(html, "Search " + BOOKS.length + " books or authors…", BOOKS.length + " books");
  if (WRITE) fs.writeFileSync(f, html);
  stats.booksIndexSearch = true;
}
{
  // authors/index: real author count + search
  const f = path.join(ROOT, "authors", "index.html");
  let html = fs.readFileSync(f, "utf8");
  const nAuthors = fs.readdirSync(path.join(ROOT, "authors")).filter(x => x.endsWith(".html") && x !== "index.html").length;
  const title = "Book Authors — " + nAuthors + " Writers, Every Summary Free | TheSmallBook";
  const desc = nAuthors + " authors, every book they have in the library, every summary free. Search a writer — Hormozi, Munger, Naval, Kalam — and read their books in 8 minutes each.";
  html = applyHead(html, title, desc);
  html = html.replace(/\b58 authors\b/g, nAuthors + " authors");
  html = injectSearch(html, "Search " + nAuthors + " authors…", nAuthors + " authors");
  if (WRITE) fs.writeFileSync(f, html);
  stats.authorsIndex = nAuthors;
}

console.log(JSON.stringify(stats, null, 1));
console.log(WRITE ? "APPLIED" : "DRY RUN (pass --write to apply)");
