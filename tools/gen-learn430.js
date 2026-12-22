/* Build 430: every Unspoken Rules mechanism joins the Learn layer.
   The rules' text is Jash Gandhi's own (unspokenrules.vercel.app -
   his companion field manual); this generator republishes each entry
   on TheSmallBook with the layer only this site can add: the books in
   the 700-book library that teach the same move, matched from real
   lesson text, plus search-shaped questions. Data: tools/ur-rules.json
   Run: node tools/gen-learn430.js [--write]  (idempotent, markers)   */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const WRITE = process.argv.includes("--write");
const SITE = "https://thesmallbook.in";
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, "ur-rules.json"), "utf8"));

global.window = {};
eval(fs.readFileSync(path.join(ROOT, "js/data-full.js"), "utf8").replace(/^const BOOKS/, "globalThis.BOOKS"));
const CATALOG = globalThis.BOOKS;
const byId = {}; CATALOG.forEach(b => byId[b.id] = b);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* stopwords for matching rule text to lesson text */
const STOP = new Set("the a an and or of to in is are we you your our it its this that with for on as at by from when what how why people person one can not but more most other than then them they their".split(" "));
function tokens(s) {
  return [...new Set(String(s).toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)))];
}
/* pre-index lessons: bookId -> [{title, hay}] */
const LESSONS = CATALOG.map(b => ({
  b,
  hay: (b.lessons || []).map(l => ({ title: l.title, hay: (l.title + " " + (l.summary || "")).toLowerCase() }))
}));
function booksFor(rule) {
  const nameToks = tokens(rule.name);
  const whatToks = tokens(rule.what).slice(0, 14);
  const scored = [];
  for (const { b, hay } of LESSONS) {
    let score = 0; const hits = [];
    for (const L of hay) {
      let s = 0;
      for (const t of nameToks) if (L.hay.includes(t)) s += 3;
      for (const t of whatToks) if (L.hay.includes(t)) s += 1;
      if (s >= 4) { score += s; if (hits.length < 2) hits.push(L.title); }
    }
    if (score >= 6 && hits.length) scored.push({ b, score, hits });
  }
  scored.sort((x, y) => y.score - x.score);
  return scored.slice(0, 3);
}

const HEADSTYLE = ".seo413-list{list-style:none;padding:0;margin:0}.seo413-list li{border-top:1px solid rgba(22,19,15,.14);padding:12px 0}.seo413-list p{margin:5px 0 0}.seo413-chips a{margin:0 6px 6px 0}.seo413-card{display:flex;gap:14px;align-items:flex-start}.seo413-card img{width:74px;height:110px;object-fit:cover;border:2px solid var(--ink);border-radius:8px}.seo413-small{font-size:.92em;opacity:.78}.lm-move{border-left:4px solid var(--yellow,#FFC800);padding-left:14px}.lm-counter{border-left:4px solid #B9503A;padding-left:14px}";
const CSP = '  <meta http-equiv="Content-Security-Policy" content="script-src \'self\' \'unsafe-inline\' \'wasm-unsafe-eval\' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src \'self\' blob: https://cdn.jsdelivr.net; object-src \'self\' blob: data: https:; base-uri \'self\'; form-action \'self\' https://api.web3forms.com">';

function rulePage(rule) {
  const matched = booksFor(rule);
  const primary = matched[0] && matched[0].b;
  const faq = [
    { q: `What is ${rule.name} in simple words?`, a: rule.what },
    rule.real ? { q: `What is an example of ${rule.name}?`, a: rule.real } : null,
    { q: `How do I not fall for ${rule.name}?`, a: rule.counter },
    primary ? { q: `Which book explains ${rule.name} best?`, a: `${primary.title} by ${primary.author} teaches it in this library. ${primary.oneLiner || ""} The full summary is free on TheSmallBook.` } : null
  ].filter(Boolean);
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: `${rule.name} - what it is, an example, and the counter-move`, description: rule.what, author: { "@type": "Person", name: "Jash Gandhi", url: SITE + "/about.html" }, publisher: { "@type": "Organization", name: "TheSmallBook", url: SITE }, mainEntityOfPage: `${SITE}/learn/${rule.file}.html`, inLanguage: "en", dateModified: "2026-11-05" },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Library", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Learn the principles", item: SITE + "/learn/index.html" },
      { "@type": "ListItem", position: 3, name: rule.part || "Unspoken Rules", item: SITE + "/learn/index.html" },
      { "@type": "ListItem", position: 4, name: rule.name, item: `${SITE}/learn/${rule.file}.html` } ] }
  ];
  const bookCards = matched.map(({ b, hits }) =>
    `<section class="seoblock"><div class="seo413-card"><img src="../assets/covers/${esc(b.id)}.jpg" alt="${esc(b.title)} cover" loading="lazy" width="74" height="110"><div><h3><a href="../books/${b.id}.html">${esc(b.title)}</a></h3><p class="seo413-small">${esc(b.author)} · ${esc(b.category)} · ${esc(b.readTime)}</p><p>${esc(b.oneLiner || b.tagline || "")}</p>${hits.length ? `<p class="seo413-small">Inside: ${hits.map(esc).join(" · ")}</p>` : ""}<p><a href="../books/${b.id}.html">Read the summary</a> · <a href="../book.html?id=${b.id}">Open the interactive book</a></p></div></div></section>`
  ).join("\n    ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
${CSP}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">
  <title>${esc(rule.name)} - What It Is, an Example &amp; the Counter-Move | TheSmallBook</title>
  <meta name="description" content="${esc(rule.what.slice(0, 150))} Explained with the evidence, a real-life example, the counter-move, and the books that teach it. Free.">
  <meta name="author" content="Jash Gandhi">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${SITE}/learn/${rule.slug}.html">
  <meta property="og:title" content="${esc(rule.name)} - What It Is &amp; the Counter-Move | TheSmallBook">
  <meta property="og:description" content="${esc(rule.what.slice(0, 150))}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${SITE}/learn/${rule.slug}.html">
  <meta property="og:site_name" content="TheSmallBook">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(rule.name)} - What It Is &amp; the Counter-Move | TheSmallBook">
  <meta name="twitter:description" content="${esc(rule.what.slice(0, 150))}">
  <meta name="twitter:image" content="${SITE}/assets/og-image.png">
  <link rel="stylesheet" href="../css/style.css?v=430">
  <link rel="stylesheet" href="../css/seo.css?v=430">
  <link rel="icon" href="../favicon.ico" sizes="32x32">
  <style>${HEADSTYLE}</style>
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
  <nav class="nav"><a class="logo" href="../index.html"><span class="logo__mark">&#128278;</span><span>The<span class="logo__small">Small</span>Book</span></a><div class="nav__links"><a class="btn btn--yellow" href="../books/index.html">BOOK SUMMARIES</a><a class="btn btn--red" href="../graveyard.html">GRAVEYARD</a></div></nav>
  <main class="seopage">
    <header class="seohero"><p class="seocrumb"><a href="../index.html">Library</a> &rsaquo; <a href="index.html">Learn the principles</a> &rsaquo; ${esc(rule.part || "Unspoken Rules")}</p><h1>${esc(rule.name)}</h1><p class="seometa">${esc(rule.what)}</p></header>
    <section class="seoblock"><h2>What it is</h2><p>${esc(rule.what)}</p>${rule.evidence ? `<p>${esc(rule.evidence)}</p>` : ""}</section>
    ${rule.real ? `<section class="seoblock"><h2>In real life</h2><p>${esc(rule.real)}</p></section>` : ""}
    <section class="seoblock lm-counter"><h2>The counter-move</h2><p>${esc(rule.counter)}</p></section>
    <section class="seoblock"><h2>People also search</h2><p class="seo413-chips"><a class="btn btn--ghost" href="#faq">${esc(rule.name)} meaning</a> <a class="btn btn--ghost" href="#faq">${esc(rule.name)} example</a> <a class="btn btn--ghost" href="#books">books on ${esc(rule.name)}</a></p></section>
    <h2 class="seoh2" id="books">Where the books teach this</h2>
    ${bookCards || `<section class="seoblock"><p>No single book in the library owns this one yet - it lives across many. <a href="../books/index.html">Browse the 700 summaries</a> or <a href="index.html">walk the principles</a>.</p></section>`}
    <section class="seoblock" id="faq"><h2>Questions people ask next</h2><ul class="seo413-list">${faq.map(f => `<li><b>${esc(f.q)}</b><p>${esc(f.a.length > 240 ? f.a.slice(0, 240) + "…" : f.a)}</p></li>`).join("")}</ul></section>
    <section class="seoblock"><h2>Go deeper</h2><p>This entry lives in two homes. Here it is wired into the books; the full field-manual version - with every experiment and caveat - is in <a href="https://unspokenrules.vercel.app/rules/${rule.slug}.html" target="_blank" rel="noopener">Unspoken Rules: ${esc(rule.name)}</a>, Jash Gandhi companion manual of influence. <a href="index.html">All 362 rules and 51 book principles →</a></p></section>
  </main>
  <footer class="footer"><div class="head">TheSmallBook</div><p>Big books. Small reads. Original educational analyses. Support authors by buying the full books.</p><p class="tiny"><a href="../books/index.html">BOOK SUMMARIES</a> · <a href="../authors/index.html">AUTHORS</a> · <a href="../topics/index.html">TOPICS</a> · <a href="../ask/index.html">ASK THE LIBRARY</a> · <a href="index.html">LEARN THE PRINCIPLES</a></p></footer>
<script src="../js/visit.js?v=430" defer></script>
</body>
</html>
`;
}

function hubBlock() {
  const parts = [];
  const seen = new Map();
  for (const r of RULES) {
    const k = r.part || "Unspoken Rules";
    if (!seen.has(k)) { seen.set(k, []); parts.push(k); }
    seen.get(k).push(r);
  }
  const groups = parts.map(k => {
    const items = seen.get(k).map(r =>
      `<li data-idx="${esc((r.name + " " + r.what).toLowerCase().slice(0, 200))}"><a href="${r.slug}.html"><b>${esc(r.name)}</b></a><p>${esc(r.what.slice(0, 130))}${r.what.length > 130 ? "…" : ""}</p></li>`
    ).join("\n      ");
    return `<h2 class="seoh2">${esc(k)} (${seen.get(k).length})</h2>\n    <ul class="seo413-list ur-list">\n      ${items}\n    </ul>`;
  }).join("\n    ");
  return `<!-- tsb430 --><section class="seoblock"><h2>All 362 Unspoken Rules, wired into the books</h2><p>From <a href="https://unspokenrules.vercel.app/" target="_blank" rel="noopener">Unspoken Rules</a> - the field manual of influence. Every rule below now also shows where the library's 700 books teach the same move. Search covers everything on this page.</p></section>
    ${groups}<!-- /tsb430 -->`;
}

function hubPatch() {
  const p = path.join(ROOT, "learn/index.html");
  let s = fs.readFileSync(p, "utf8");
  s = s.replace(/<!-- tsb430 -->[\s\S]*?<!-- \/tsb430 -->/, "");
  s = s.replace("</main>", hubBlock() + "\n  </main>");
  if (WRITE) fs.writeFileSync(p, s);
  return true;
}
function sitemap() {
  const p = path.join(ROOT, "sitemap.xml");
  let s = fs.readFileSync(p, "utf8");
  let added = 0;
  for (const r of RULES) {
    const loc = `${SITE}/learn/${r.file}.html`;
    if (s.includes(`<loc>${loc}</loc>`)) continue;
    s = s.replace("</urlset>", `  <url><loc>${loc}</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>\n</urlset>`);
    added++;
  }
  if (WRITE) fs.writeFileSync(p, s);
  return added;
}

/* principle pages (Build 429) keep their slugs; a rule that wants the
   same address takes a -unspoken suffix instead of overwriting it */
const PRINCIPLE_SLUGS = new Set([...fs.readFileSync(path.join(__dirname, "gen-learn429.js"), "utf8").matchAll(/\{ slug: "([a-z0-9-]+)"/g)].map(m => m[1]));
for (const r of RULES) r.file = PRINCIPLE_SLUGS.has(r.slug) ? r.slug + "-unspoken" : r.slug;
console.log("rules:", RULES.length, "collisions remapped:", RULES.filter(r => r.file !== r.slug).length);
if (WRITE) {
  const dir = path.join(ROOT, "learn");
  fs.mkdirSync(dir, { recursive: true });
  let matched = 0;
  for (const r of RULES) { fs.writeFileSync(path.join(dir, r.file + ".html"), rulePage(r)); if (booksFor(r).length) matched++; }
  console.log("rule pages written:", RULES.length, "with book matches:", matched);
  hubPatch(); console.log("hub block injected");
  console.log("sitemap added:", sitemap());
} else console.log("dry run - pass --write");
