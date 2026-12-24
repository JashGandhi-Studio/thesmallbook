/* Build 36 extra intent hubs (parts A+B+C) with the same renderer as build-topics.js.
   Run: node tools/pseo/build-topics2.js */
"use strict";
const L = require("./lib");
const base = require("./build-topics");
const more = [].concat(require("./topics-more-a"), require("./topics-more-b"), require("./topics-more-c"), require("./topics-more-d"));

function main() {
  const books = L.loadBooks();
  const ids = new Set(books.map((b) => b.id));
  const existing = new Set(base.TOPICS.map((t) => t.slug));
  const extra = [];
  let n = 0;
  for (const m of more) {
    if (existing.has(m.t)) { console.log("skip dup slug", m.t); continue; }
    const missing = m.p.map((x) => x[0]).filter((id) => !ids.has(id));
    if (missing.length) { console.log("SKIP", m.t, "missing books:", missing.join(",")); continue; }
    const faq = m.f.slice();
    faq.push("Are these book summaries free to read?", "Yes. Every book on this list has a free summary with key lessons, real examples and an action plan.");
    extra.push({ slug: m.t, h1: m.h, title: m.ti, desc: m.d, intro: m.i, picks: m.p, faq: [[faq[0], faq[1]], [faq[2], faq[3]], [faq[4], faq[5]]], related: m.r || [] });
    n++;
  }
  for (const t of extra) L.writeFile("topics/" + t.slug + "/index.html", base.page(t, books));
  console.log("extra intent hubs written:", n, "| skipped:", more.length - n, "| total hubs incl part 1:", existing.size + n);
}
if (require.main === module) main();
