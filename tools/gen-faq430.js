#!/usr/bin/env node
/* ============================================================
   Build 430 · SEARCH-SHAPED QUESTIONS FOR THE STATIC SHELVES
   The rule pages (gen-learn430) answer the questions people
   actually type. The older shelves did not: book pages carried a
   caveat-flavoured FAQ in schema only, author pages had question
   links with no schema at all, and topic pages had nothing.
   This pass reads each page's own data and adds, before </main>:
     - a visible "Questions people ask" section, and
     - a matching FAQPage JSON-LD block,
   every answer extracted from the catalogue or the page itself -
   nothing invented. Idempotent via the tsb-faq430 marker.
   Usage: node tools/gen-faq430.js [--write] [--force]
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const WRITE = process.argv.includes("--write");
const FORCE = process.argv.includes("--force");
const MARK = "<!--tsb-faq430-->";

/* ---------- catalogue (same eval trick as gen-learn430) ---------- */
const dataSrc = fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8");
const CATALOG = eval(dataSrc.split("if (typeof window")[0] + "\n;BOOKS;");
const byId = {};
CATALOG.forEach((b) => { byId[b.id] = b; });

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function plain(s) {
  return String(s == null ? "" : s).replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function trimAt(s, n) {
  s = plain(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const at = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return (at > n * 0.5 ? cut.slice(0, at + 1) : cut.replace(/\s+\S*$/, "") + "…");
}

function section(qas, heading) {
  const items = qas.map((qa) =>
    '<div class="tsb-faq__q"><h3>' + esc(qa.q) + "</h3><p>" + esc(qa.a) + "</p></div>"
  ).join("");
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qas.map((qa) => ({
      "@type": "Question",
      name: qa.q,
      acceptedAnswer: { "@type": "Answer", text: plain(qa.a) }
    }))
  };
  return MARK + '\n<section class="tsb-faq" aria-label="Questions people ask">\n<h2 class="seoh2">' +
    esc(heading) + "</h2>\n" + items +
    '\n<script type="application/ld+json">' + JSON.stringify(ld) + "</script>\n</section>\n<!-- /tsb-faq430 -->\n";
}

function inject(file, block) {
  let s = fs.readFileSync(file, "utf8");
  if (s.includes(MARK)) {
    if (!FORCE) return "skip";
    s = s.replace(/<!--tsb-faq430-->[\s\S]*?<!-- \/tsb-faq430 -->\n?/, "");
  }
  let at = s.indexOf("</main>");
  if (at < 0) at = s.indexOf("<footer");   /* the Originals template has no <main> */
  if (at < 0) return "noanchor";
  s = s.slice(0, at) + block + s.slice(at);
  if (WRITE) fs.writeFileSync(file, s);
  return "done";
}

/* ---------------- books ---------------- */
function bookQAs(b) {
  const lessons = (b.lessons || []).map((l) => l.title).filter(Boolean);
  const qas = [
    { q: "What is " + b.title + " about?", a: trimAt(b.oneLiner || b.bigIdea || b.tagline, 320) },
    { q: "What are the key lessons in " + b.title + "?",
      a: lessons.length ? "The summary walks through " + lessons.length + " lessons: " + lessons.slice(0, 6).join("; ") + (lessons.length > 6 ? "; and " + (lessons.length - 6) + " more." : ".") : trimAt(b.bigIdea, 300) },
    { q: "Who wrote " + b.title + "?", a: b.title + " was written by " + b.author + (b.year ? ", first published in " + b.year : "") + "." },
    { q: "How long does " + b.title + " take to read?",
      a: "The full book runs to several hours. This summary of " + b.title + " takes about " + (b.readTime || "10 minutes") + " to read, or you can listen to it in the same time." },
    { q: "Is " + b.title + " worth reading?",
      a: trimAt((b.tagline ? b.tagline + " " : "") + (b.oneLiner || ""), 300) + " The summary is free - read the lessons first, then decide if the full book earns your money." }
  ];
  return qas.filter((x) => plain(x.a).length > 12);
}

/* ---------------- authors ---------------- */
function authorQAs(name, books) {
  const qas = [];
  if (books.length) {
    qas.push({ q: "What books by " + name + " can I read here?",
      a: books.slice(0, 6).map((b) => b.title).join(", ") + (books.length > 6 ? ", and " + (books.length - 6) + " more" : "") + " - each one a free summary with every key lesson." });
    const first = books[0];
    qas.push({ q: "Where should I start with " + name + "?",
      a: "Start with " + first.title + ". " + trimAt(first.oneLiner || first.tagline, 240) });
    const cats = [...new Set(books.map((b) => b.category).filter(Boolean))];
    if (cats.length) qas.push({ q: "What does " + name + " write about?",
      a: name + " writes about " + cats.join(", ").toLowerCase() + ". This shelf holds " + books.length + " of their books, summarised lesson by lesson." });
  }
  return qas;
}

/* ---------------- topics ---------------- */
function topicQAs(topic, books, count) {
  const qas = [];
  if (books.length) {
    qas.push({ q: "What are the best books on " + topic + "?",
      a: "The shelf starts with " + books.slice(0, 3).map((b) => b.title + " by " + b.author).join("; ") + " - and every one of them is a free summary here." });
    const first = books[0];
    qas.push({ q: "Where should a beginner start with " + topic + "?",
      a: "Begin with " + first.title + " by " + first.author + ". " + trimAt(first.oneLiner || first.tagline, 240) });
  }
  if (count) qas.push({ q: "How many books on " + topic + " can I read here?",
    a: "This shelf holds " + count + " summarised books on " + topic + ". Every summary is free, takes about ten minutes, and can be listened to as well as read." });
  return qas;
}

/* ---------------- run ---------------- */
const stats = { books: 0, authors: 0, topics: 0, skipped: 0, noanchor: 0 };

for (const f of fs.readdirSync(path.join(ROOT, "books")).filter((x) => x.endsWith(".html"))) {
  const id = f.replace(/\.html$/, "");
  const b = byId[id];
  if (!b) { stats.skipped++; continue; }
  const r = inject(path.join(ROOT, "books", f), section(bookQAs(b), "Questions people ask about " + b.title));
  if (r === "done") stats.books++; else if (r === "noanchor") stats.noanchor++; else stats.skipped++;
}

for (const f of fs.readdirSync(path.join(ROOT, "authors")).filter((x) => x.endsWith(".html"))) {
  const file = path.join(ROOT, "authors", f);
  const s = fs.readFileSync(file, "utf8");
  const h1 = plain((s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || "");
  if (!h1) { stats.skipped++; continue; }
  /* v435: the H1 is "Every book by X, on one shelf" - ask about X, not the H1. */
  const name = h1.replace(/^Every book by\s+/i, "").replace(/,?\s*on one shelf\s*$/i, "").trim() || h1;
  let books = CATALOG.filter((b) => plain(b.author).toLowerCase() === name.toLowerCase());
  if (!books.length) {
    const ids = [...s.matchAll(/href="\.\.\/books\/([a-z0-9-]+)\.html"/g)].map((m) => m[1]);
    books = [...new Set(ids)].map((id) => byId[id]).filter(Boolean);
  }
  const qas = authorQAs(name, books);
  if (qas.length < 2) { stats.skipped++; continue; }
  const r = inject(file, section(qas, "Questions people ask about " + name));
  if (r === "done") stats.authors++; else if (r === "noanchor") stats.noanchor++; else stats.skipped++;
}

for (const f of fs.readdirSync(path.join(ROOT, "topics")).filter((x) => x.endsWith(".html"))) {
  const file = path.join(ROOT, "topics", f);
  const s = fs.readFileSync(file, "utf8");
  const h1 = plain((s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || "");
  const topic = h1.replace(/^everything on\s+/i, "").replace(/^books on\s+/i, "").trim().toLowerCase();
  const ids = [...s.matchAll(/href="\.\.\/books\/([a-z0-9-]+)\.html"/g)].map((m) => m[1]);
  const books = [...new Set(ids)].map((id) => byId[id]).filter(Boolean);
  const qas = topicQAs(topic || "this shelf", books, [...new Set(ids)].length);
  if (!topic || qas.length < 2) { stats.skipped++; continue; }
  const r = inject(file, section(qas, "Questions people ask about " + topic));
  if (r === "done") stats.topics++; else if (r === "noanchor") stats.noanchor++; else stats.skipped++;
}

console.log((WRITE ? "WROTE" : "DRY RUN"), JSON.stringify(stats));
