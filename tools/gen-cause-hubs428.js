/* Regenerate the nine Graveyard cause hubs from the live case pages.
   Refreshes counts, chips, cards, internal links and JSON-LD.
   Run: node tools/gen-cause-hubs428.js */
const fs = require("fs");
const path = require("path");
const L = require("./pseo/lib");

const root = path.join(__dirname, "..");
global.window = global.window || {};
for (const f of ["failures", "failures-extra", "failures-435", "failures-435-more", "failures-500"]) {
  require(path.join(root, "js", f + ".js"));
}
const app = new Map();
for (const f of (global.window.FAILURES || [])) {
  const k = String(f.name || "").toLowerCase();
  if (!app.has(k)) app.set(k, f);
}

const causes = [
  ["BUSINESS", "business-failures", "Business failures"],
  ["STARTUP", "startup-failures", "Startup failures"],
  ["MONEY", "money-failures", "Money and market failures"],
  ["FRAUD", "fraud-and-scams", "Fraud and scams"],
  ["HISTORY", "historical-failures", "Historical failures"],
  ["EGO", "ego-failures", "Ego failures"],
  ["FAME", "fame-failures", "Fame and fortune failures"],
  ["TRUST", "trust-and-safety-failures", "Trust and safety failures"],
  ["TECH", "technology-failures", "Technology failures"],
];
const caseSlugs = new Set(L.loadGraveyard().map((c) => c.slug));
const all = L.loadGraveyard().map((g) => {
  const year = (g.html.match(/ghero__stat"><b>(\d{4})/) || [])[1] || "";
  const extra = app.get(String(g.name || "").toLowerCase()) || {};
  return { slug: g.slug, name: g.name, h1: g.h1, title: g.title, badge: String(g.badge || "").replace(/^.*?·s*/, "").trim(), loss: g.loss, year: String(extra.year || year || ""), story: extra.story || g.title || g.name };
});
const byCategory = new Map(causes.map(([cat]) => [cat, all.filter((f) => f.badge === cat)]));
const unknown = [...new Set(all.filter((f) => !causes.some(([c]) => c === f.badge)).map((f) => f.badge))];
if (unknown.length) console.log("unmapped badges:", unknown.join(", "));
const total = causes.reduce((n, [c]) => n + byCategory.get(c).length, 0);
console.log("causes total:", total, "| cases on disk:", all.length);

const clean = (value) => String(value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const esc = (value) => clean(value).replace(/—/g, " - ").replace(/–/g, " - ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const short = (value, n) => { const t = clean(value); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "").trim() + "..."; };
const rowsFor = (cat) => [...byCategory.get(cat)].sort((a, b) => `${b.year}\u0000${b.name}`.localeCompare(`${a.year}\u0000${a.name}`));
const NOW = new Date().toISOString().slice(0, 10);

function replaceOnce(text, pattern, replacement, label) {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g")) || [];
  if (matches.length !== 1) throw new Error(`${label}: expected one match, got ${matches.length}`);
  return text.replace(pattern, replacement);
}

for (const [cat, slug, label] of causes) {
  const file = path.join(root, "graveyard", "causes", `${slug}.html`);
  let html = fs.readFileSync(file, "utf8");
  const rows = rowsFor(cat);
  const count = rows.length;
  const title = `${label}: ${count} Failure Case Studies and Lessons | TheSmallBook`;
  const description = `${label}: ${count} free failure case studies with what happened, the fatal mistake, the cost and the lesson.`;
  html = replaceOnce(html, /<title>.*?<\/title>/s, `<title>${esc(title)}</title>`, `${slug} title`);
  html = replaceOnce(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`, `${slug} description`);
  html = replaceOnce(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, `${slug} og:title`);
  html = replaceOnce(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(description)}">`, `${slug} og:description`);
  html = replaceOnce(html, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`, `${slug} twitter:title`);
  html = replaceOnce(html, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(description)}">`, `${slug} twitter:description`);
  html = replaceOnce(html, /<h1>.*?<\/h1>/s, `<h1>${esc(label)}: ${count} case studies</h1>`, `${slug} h1`);

  const chips = causes.filter(([other]) => other !== cat)
    .map(([, otherSlug, otherLabel]) => `<a href="${otherSlug}.html">${esc(otherLabel)} (${byCategory.get(causes.find((c) => c[1] === otherSlug)[0]).length})</a>`).join("");
  html = replaceOnce(html, /<div class="hubchips seo413-chips">.*?<\/div>/s, `<div class="hubchips seo413-chips">${chips}</div>`, `${slug} chips`);

  const list = rows.map((f) =>
    `<li><a href="../${f.slug}/"><b>Why did ${esc(f.name)} fail?</b></a> ` +
    `<span class="seo413-small">${esc(f.year)} · ${esc(f.title)}</span>` +
    `<p>${esc(short(f.story, 190))} Loss: ${esc(f.loss)}</p></li>`).join("");
  html = replaceOnce(html, /<ul class="seo413-list">.*?<\/ul>/s, `<ul class="seo413-list">${list}</ul>`, `${slug} list`);

  const pageUrl = `https://thesmallbook.in/graveyard/causes/${slug}.html`;
  const years = rows.map((r) => parseInt(r.year, 10)).filter((n) => n > 1800);
  const fromY = years.length ? Math.min(...years) : "";
  const toY = years.length ? Math.max(...years) : "";
  const ld = [
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": `How many ${label.toLowerCase()} case studies are on TheSmallBook?`, "acceptedAnswer": { "@type": "Answer", "text": `There are ${count} ${label.toLowerCase()} case studies on TheSmallBook, from ${fromY} to ${toY}. Each one explains what happened, the fatal mistake, the cost and the lesson.` } },
        { "@type": "Question", "name": `What is the lesson from ${label.toLowerCase()}?`, "acceptedAnswer": { "@type": "Answer", "text": `Read the pattern across ${count} cases: the same mistakes repeat. Each case page names the fatal mistake and the antidote book that teaches the opposite.` } }
      ]
    },
    {
      "@context": "https://schema.org", "@type": "CollectionPage", "name": label, "url": pageUrl, "dateModified": NOW,
      "mainEntity": {
        "@type": "ItemList", "numberOfItems": count,
        "itemListElement": rows.map((f, i) => ({ "@type": "ListItem", "position": i + 1, "url": `https://thesmallbook.in/graveyard/${f.slug}/`, "name": `Why did ${clean(f.name)} fail?` }))
      }
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Library", "item": "https://thesmallbook.in/" },
        { "@type": "ListItem", "position": 2, "name": "Graveyard", "item": "https://thesmallbook.in/graveyard.html" },
        { "@type": "ListItem", "position": 3, "name": label, "item": pageUrl }
      ]
    }
  ];
  html = replaceOnce(html, /<script type="application\/ld\+json">.*?<\/script>/s, `<script type="application/ld+json">${JSON.stringify(ld)}</script>`, `${slug} JSON-LD`);
  fs.writeFileSync(file, html);
  console.log(`${slug}: ${count}`);
}
console.log(`Cause hubs regenerated for ${total} graves.`);
