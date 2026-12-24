/* Rebuild /topics/index.html from every topic hub folder (v438).
   The old index listed only 14 shelves; this one lists all of them. */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { ROOT, BASE, esc, head, foot } = L;

function main() {
  const items = [];
  for (const d of fs.readdirSync(path.join(ROOT, "topics")).sort()) {
    const f = path.join(ROOT, "topics", d, "index.html");
    if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, "utf8");
    const h1 = ((t.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || d).replace(/<[^>]+>/g, "").trim();
    const desc = (t.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
    items.push({ slug: d, h1: h1.replace(/&amp;/g, "&"), desc: desc.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'") });
  }
  const url = BASE + "topics/";
  const h = [];
  h.push(head({
    title: "Topics — every book shelf in the library | TheSmallBook",
    desc: "Browse " + items.length + " curated reading shelves: focus, money, habits, anxiety, sleep, confidence, leadership and more. Every summary free.",
    canonical: url, depth: 1,
    jsonld: [
      { "@context": "https://schema.org", "@type": "CollectionPage", name: "Topics", url, description: items.length + " curated book shelves on TheSmallBook.", inLanguage: "en" },
      L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Topics", url }])
    ],
    alternates: [{ hreflang: "en", href: url }, { hreflang: "x-default", href: url }]
  }));
  h.push('<nav class="seocrumb"><a href="/">Home</a> › Topics</nav>');
  h.push('<header class="pseo-hero" style="grid-template-columns:1fr"><div><p class="pseo-kicker">' + items.length + ' curated shelves · free summaries</p><h1 class="pseo-h1">Topics: start with the problem, not the book</h1><p class="pseo-sub">Pick the shelf that matches what you are facing right now. Each shelf gives five books in reading order, why each one is there, and one action to start today.</p><div class="pseo-actions"><a class="pseo-cta" href="/books/">Browse all 950 book summaries</a><a class="pseo-cta pseo-cta--ghost" href="/directory/">Full A–Z directory</a></div></div></header>');
  h.push('<section class="pseo-block"><div class="pseo-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">');
  for (const it of items) {
    h.push('<a class="pseo-card" href="/topics/' + it.slug + '/"><span><b>' + esc(it.h1) + '</b><small>' + esc(L.clip(it.desc, 120)) + '</small></span></a>');
  }
  h.push('</div></section>');
  h.push('<section class="pseo-block pseo-block--dark"><p class="pseo-eyebrow">Go deeper</p><h2>Every book, author and failure case in one place</h2><p>Use the directory to jump by letter, or open the Graveyard to learn from real failures and the books that teach the antidote.</p><p style="margin-top:12px"><a class="pseo-cta" href="/graveyard/">Open the Graveyard →</a> <a class="pseo-cta pseo-cta--ghost" href="/authors/" style="margin-left:8px">All authors</a></p></section>');
  h.push(foot());
  L.writeFile("topics/index.html", h.join("\n"));
  console.log("topics/index.html rebuilt with", items.length, "shelves");
}
main();
