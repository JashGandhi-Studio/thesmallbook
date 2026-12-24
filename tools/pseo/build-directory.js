/* ============================================================
   THESMALLBOOK · pSEO ENGINE · HTML directory (v438)
   Routes:
     /directory/                hub
     /directory/books.html      every book A–Z (950)
     /directory/graveyard.html  every case A–Z (604)
     /directory/learn.html      every Learn + Ask page
     /directory/lists.html      reading lists, VERSUS pages, all topic shelves
     /directory/authors.html    every author page (526)
     /directory/languages.html  every language hub
   Every indexable URL is at most two clicks from the homepage:
   homepage -> /directory/ -> section page -> item.
   Run: node tools/pseo/build-directory.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { ROOT, BASE, esc, head, foot, bookUrl, graveUrl, topicUrl } = L;

const BASE_DIR = BASE + "directory/";
function shell(opts, body) {
  const url = BASE_DIR + (opts.file === "index.html" ? "" : opts.file);
  const h = [];
  h.push(head({
    title: opts.title, desc: opts.desc, canonical: url, depth: 1, ogType: "website",
    jsonld: [
      { "@context": "https://schema.org", "@type": "CollectionPage", name: opts.h1, url, inLanguage: "en", description: opts.desc },
      L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Directory", url: BASE_DIR }, ...(opts.file === "index.html" ? [] : [{ name: opts.h1, url }])]),
    ],
    alternates: [{ hreflang: "en", href: url }, { hreflang: "x-default", href: url }],
  }));
  h.push('<nav class="seocrumb"><a href="/">Home</a> › <a href="/directory/">Directory</a>' + (opts.file === "index.html" ? "" : " › " + esc(opts.h1)) + '</nav>');
  h.push('<header class="pseo-hero" style="grid-template-columns:1fr"><div><p class="pseo-kicker">' + esc(opts.kicker || "Directory") + '</p><h1 class="pseo-h1">' + esc(opts.h1) + '</h1><p class="pseo-sub">' + esc(opts.sub) + '</p>');
  if (opts.meta) h.push('<ul class="pseo-meta">' + opts.meta.map((m) => "<li>" + m + "</li>").join("") + '</ul>');
  h.push('</div></header>');
  h.push(body);
  h.push(foot());
  L.writeFile("directory/" + opts.file, h.join("\n"));
}

function readTitle(rel, fallback) {
  try {
    const t = fs.readFileSync(path.join(ROOT, rel), "utf8");
    let x = (t.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || (t.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
    return L.stripTags(x).replace(/\s*\|\s*TheSmallBook\s*$/i, "").replace(/\s+-\s+Summary.*$/i, "").trim() || fallback;
  } catch (e) { return fallback; }
}

function main() {
  const books = L.loadBooks().slice().sort((a, b) => a.title.localeCompare(b.title));
  const graves = L.loadGraveyard().slice().sort((a, b) => a.name.localeCompare(b.name));

  /* ---------- books A–Z ---------- */
  const bg = {};
  for (const b of books) {
    const ch = (b.title || "?").replace(/^[\s"'$]+/, "").charAt(0).toUpperCase();
    const k = /[A-Z]/.test(ch) ? ch : "0-9";
    (bg[k] = bg[k] || []).push(b);
  }
  let body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + books.length + ' books · A–Z</p><h2>Jump by letter</h2><nav class="pseo-alpha">';
  for (const k of Object.keys(bg).sort()) body += '<a href="#g-' + k + '">' + k + '</a>';
  body += '</nav><p>Every book links to its clean summary page: the big idea, all lessons, examples, the 5-step plan and a linked failure case. You can also <a href="/books/">browse the shelf by category</a>.</p></section>';
  for (const k of Object.keys(bg).sort()) {
    body += '<section class="pseo-dirgroup" id="g-' + k + '"><h2>' + k + '</h2><ul class="pseo-dirlist">';
    for (const b of bg[k]) body += '<li><a href="' + bookUrl(b.id) + '">' + esc(b.title) + '</a> <span>' + esc(b.author) + '</span></li>';
    body += '</ul></section>';
  }
  shell({ file: "books.html", kicker: books.length + " book summaries", h1: "All Books A–Z", sub: "Every book summary on TheSmallBook, alphabetical, with a clean link to each page.", title: "All Book Summaries A–Z (" + books.length + " Books) | TheSmallBook", desc: "Every free book summary on TheSmallBook in alphabetical order: " + books.length + " books with lessons, examples, action plans and linked failure cases.", meta: [books.length + " books", "A–Z", "Free summaries"] }, body);

  /* ---------- graveyard A–Z ---------- */
  const gg = {};
  for (const g of graves) {
    const ch = (g.name || "?").charAt(0).toUpperCase();
    const k = /[A-Z]/.test(ch) ? ch : "0-9";
    (gg[k] = gg[k] || []).push(g);
  }
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + graves.length + ' case files · A–Z</p><h2>Jump by letter</h2><nav class="pseo-alpha">';
  for (const k of Object.keys(gg).sort()) body += '<a href="#g-' + k + '">' + k + '</a>';
  body += '</nav><p>Each case file has the story, the fatal mistake, the lesson and the antidote book. Start at the <a href="/graveyard/">Graveyard hub</a> for categories.</p></section>';
  for (const k of Object.keys(gg).sort()) {
    body += '<section class="pseo-dirgroup" id="g-' + k + '"><h2>' + k + '</h2><ul class="pseo-dirlist">';
    for (const g of gg[k]) body += '<li><a href="' + graveUrl(g.slug) + '">' + esc(g.name) + '</a> <span>' + esc(g.title) + '</span></li>';
    body += '</ul></section>';
  }
  shell({ file: "graveyard.html", kicker: graves.length + " failure case files", h1: "The Graveyard A–Z", sub: "Every failure case study, alphabetical. What happened, the fatal mistake, the cost and the antidote book.", title: "Failure Case Studies A–Z (" + graves.length + " Cases) | TheSmallBook", desc: "All " + graves.length + " failure case studies on TheSmallBook in alphabetical order, each with the fatal mistake, the lesson and the antidote book.", meta: [graves.length + " cases", "A–Z", "Free case studies"] }, body);

  /* ---------- learn + ask ---------- */
  function listDir(dir, prefix) {
    const out = [];
    for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) {
      if (!f.endsWith(".html") || f === "index.html") continue;
      const title = readTitle(dir + "/" + f, f.replace(/\.html$/, "").replace(/-/g, " "));
      out.push('<li><a href="/' + dir + '/' + f + '">' + esc(title) + '</a></li>');
    }
    return out;
  }
  const learnList = listDir("learn");
  const askList = listDir("ask");
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + (learnList.length + askList.length) + ' explainers</p><h2>Principles, rules and answers</h2><p>Short, focused explainers: each page takes one idea (compounding, the Purple Cow effect, a law of power, a money question) and explains it with a real example and the books that teach it.</p></section>';
  body += '<section class="pseo-dirgroup"><h2>Learn: principles and rules (' + learnList.length + ')</h2><ul class="pseo-dirlist">' + learnList.join("") + '</ul></section>';
  body += '<section class="pseo-dirgroup"><h2>Ask the Library: everyday questions (' + askList.length + ')</h2><ul class="pseo-dirlist">' + askList.join("") + '</ul></section>';
  shell({ file: "learn.html", kicker: "Learn + Ask", h1: "Learn: Every Explainer A–Z", sub: "Every principle, mental model and everyday question explained simply, with the books that teach each one.", title: "Learn: Every Principle and Explainer A–Z | TheSmallBook", desc: "Browse every Learn explainer and Ask the Library answer: principles, mental models, money questions and life questions, each linked to the books that teach it.", meta: [learnList.length + " Learn pages", askList.length + " Ask answers", "A–Z"] }, body);

  /* ---------- lists: pseo + topics ---------- */
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">Reading lists and shelves</p><h2>Find books by problem, taste or comparison</h2><p>Curated reading lists: books like your favourites, the best books on a topic and head-to-head comparisons.</p></section>';
  body += '<section class="pseo-dirgroup"><h2>Topic shelves</h2><ul class="pseo-dirlist">';
  body += '<li><a href="/topics/">All topic shelves</a></li>';
  for (const f of fs.readdirSync(path.join(ROOT, "topics")).sort()) {
    if (!f.endsWith(".html") || f === "index.html") continue;
    body += '<li><a href="/topics/' + f + '">' + esc(readTitle("topics/" + f, f.replace(".html", ""))) + '</a></li>';
  }
  for (const f of fs.readdirSync(path.join(ROOT, "topics")).sort()) {
    const fp = path.join(ROOT, "topics", f, "index.html");
    if (!fs.existsSync(fp)) continue;
    body += '<li><a href="' + topicUrl(f) + '">' + esc(readTitle("topics/" + f + "/index.html", f.replace(/-/g, " "))) + '</a></li>';
  }
  body += '</ul></section>';
  const groups = [
    ["books-like", "Books like your favourites"],
    ["best-books-on", "Best books on a topic"],
    ["vs", "Head-to-head comparisons"],
  ];
  for (const [sub, label] of groups) {
    body += '<section class="pseo-dirgroup"><h2>' + label + '</h2><ul class="pseo-dirlist">';
    for (const f of fs.readdirSync(path.join(ROOT, "pseo", sub)).sort()) {
      if (!f.endsWith(".html")) continue;
      body += '<li><a href="/pseo/' + sub + '/' + f + '">' + esc(readTitle("pseo/" + sub + "/" + f, f.replace(".html", "").replace(/-/g, " "))) + '</a></li>';
    }
    body += '</ul></section>';
  }
  shell({ file: "lists.html", kicker: "Reading lists + shelves", h1: "Reading Lists and Topic Shelves", sub: "Every curated reading list, comparison and topic shelf in one place.", title: "All Reading Lists, Comparisons and Topic Shelves | TheSmallBook", desc: "Browse every curated reading list on TheSmallBook: topic shelves, best books on a topic, books like your favourites and head-to-head comparisons.", meta: ["Topic shelves", "Best books on…", "Books like…", "Versus"] }, body);

  /* ---------- authors ---------- */
  const authors = [];
  for (const f of fs.readdirSync(path.join(ROOT, "authors")).sort()) {
    if (!f.endsWith(".html") || f === "index.html") continue;
    const t = fs.readFileSync(path.join(ROOT, "authors", f), "utf8");
    const m = t.match(/<title>Books by ([\s\S]*?)\s+[—|-]/);
    const name = m ? L.stripTags(m[1]) : f.replace(/\.html$/, "").replace(/-/g, " ");
    authors.push({ name, href: "/authors/" + f });
  }
  authors.sort((a, b) => a.name.localeCompare(b.name));
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + authors.length + ' authors</p><h2>Every author on the shelf</h2><p>Each author page gathers their books with summaries, lessons and action plans.</p></section><section class="pseo-dirgroup"><h2>Authors A–Z</h2><ul class="pseo-dirlist">';
  for (const a of authors) body += '<li><a href="' + a.href + '">' + esc(a.name) + '</a></li>';
  body += '</ul></section>';
  shell({ file: "authors.html", kicker: authors.length + " author pages", h1: "Authors A–Z", sub: "Every author with books on TheSmallBook, alphabetical.", title: "All Authors A–Z (" + authors.length + ") | TheSmallBook", desc: "Every author on TheSmallBook, from A–Z, with links to their books and free summaries.", meta: [authors.length + " authors", "A–Z"] }, body);

  /* ---------- languages ---------- */
  const LANG_NAMES = { ar: "Arabic", bn: "Bengali", de: "German", es: "Spanish", fr: "French", hi: "Hindi", id: "Indonesian", it: "Italian", ja: "Japanese", kn: "Kannada", ko: "Korean", ml: "Malayalam", mr: "Marathi", pa: "Punjabi", pt: "Portuguese", ru: "Russian", ta: "Tamil", te: "Telugu", th: "Thai", tr: "Turkish", ur: "Urdu", vi: "Vietnamese", zh: "Chinese" };
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">26 languages in the app</p><h2>Read in your language</h2><p>The interactive reader translates every book and lesson into 26 languages, including Hindi, Hinglish, Marathi, Tamil, Spanish, Portuguese, Indonesian and Urdu. The language pages below list the English shelf titles for each language hub. Inside the app, use the language button to switch instantly and the app remembers your choice.</p></section><section class="pseo-dirgroup"><h2>Language hubs</h2><ul class="pseo-dirlist">';
  for (const code of Object.keys(LANG_NAMES).sort()) {
    if (!fs.existsSync(path.join(ROOT, "lang/" + code + "/index.html"))) continue;
    body += '<li><a href="/lang/' + code + '/index.html">Book summaries in ' + esc(LANG_NAMES[code]) + '</a> <span>' + code + '</span></li>';
  }
  body += '</ul></section>';
  shell({ file: "languages.html", kicker: "Languages", h1: "Book Summaries by Language", sub: "Language hubs and how to read TheSmallBook in 26 languages.", title: "Book Summaries by Language (26 Languages) | TheSmallBook", desc: "Read book summaries in Hindi, Marathi, Tamil, Spanish, Portuguese, Indonesian, Urdu and more. Language hubs for TheSmallBook.", meta: ["26 languages", "Free reader"] }, body);

  /* ---------- hub ---------- */
  let done = 0;
  for (const d of ["learn", "ask", "authors", "pseo/books-like", "pseo/best-books-on", "pseo/vs"]) {
    try { done += fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".html") && f !== "index.html").length; } catch (e) {}
  }
  body = '<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + books.length + ' books · ' + graves.length + ' cases · ' + done + ' explainers and lists</p><h2>The whole library, in two clicks</h2><p>TheSmallBook is a free library of book summaries and business failure case studies. This directory lists every public page in one place. Pick a section below.</p></section>';
  body += '<section class="pseo-block"><h2>Browse the directory</h2><div class="pseo-grid">';
  const cards = [
    ["books.html", "All books A–Z", books.length + " book summaries, alphabetical", "📚"],
    ["graveyard.html", "The Graveyard A–Z", graves.length + " failure case files", "💀"],
    ["learn.html", "Learn + Ask", learnList.length + " principles · " + askList.length + " answers", "🧠"],
    ["lists.html", "Reading lists", "Topic shelves, best books, comparisons", "🎯"],
    ["authors.html", "Authors", authors.length + " author pages", "✍️"],
    ["languages.html", "Languages", "Language hubs and 26-language reader", "🌐"],
  ];
  for (const [f, t, s] of cards) body += '<a class="pseo-card" href="/directory/' + f + '"><span style="font-size:26px;line-height:1">' + f.slice(0, 0) + '</span><span><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span></a>';
  body += '</div></section>';
  body += '<section class="pseo-block"><h2>Start reading</h2><ul class="pseo-linklist"><li><a href="/books/">Books by category</a></li><li><a href="/topics/">Topic shelves</a></li><li><a href="/graveyard/">The Graveyard of Ambition</a></li><li><a href="/pseo/">All reading lists</a></li><li><a href="/book/atomic-habits/">Atomic Habits summary</a></li><li><a href="/book/100m-lost-chapters/">$100M Lost Chapters summary</a></li></ul></section>';
  shell({ file: "index.html", kicker: "Directory", h1: "Directory: Every Page on TheSmallBook", sub: "Every book summary, failure case file, explainer, author and reading list - organised so you can find anything in two clicks.", title: "Directory: Every Book, Case File and Explainer A–Z | TheSmallBook", desc: "The complete directory of TheSmallBook: " + books.length + " book summaries, " + graves.length + " failure case studies, explainers, reading lists and authors.", meta: [books.length + " books", graves.length + " cases", done + " pages in Learn, Ask and lists"] }, body);

  console.log("directory written: index + 6 section pages | books", books.length, "| graves", graves.length, "| authors", authors.length, "| learn", learnList.length, "| ask", askList.length);
}
if (require.main === module) main();
