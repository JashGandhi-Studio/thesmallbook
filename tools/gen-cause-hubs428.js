/* Build 428: regenerate the nine Graveyard cause hubs from the live
   failure registers. Preserves each hub's existing page shell while
   refreshing counts, cross-hub chips, ItemList schema and every grave
   card in that category. Run: node tools/gen-cause-hubs428.js */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
global.window = {};
eval(fs.readFileSync(path.join(root, "js/failures.js"), "utf8"));
eval(fs.readFileSync(path.join(root, "js/failures-extra.js"), "utf8"));
const failures = window.FAILURES || [];
if (failures.length !== 598) throw new Error(`Expected 598 graves, got ${failures.length}`);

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
const byCategory = new Map(causes.map(([cat]) => [cat, failures.filter(f => f.category === cat)]));
for (const [cat, , label] of causes) {
  if (!byCategory.get(cat).length) throw new Error(`No graves for ${label}`);
}

const clean = value => String(value || "")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const esc = value => clean(value)
  .replace(/—/g, " - ")
  .replace(/–/g, " - ")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#x27;");
const short = (value, n) => {
  const text = clean(value);
  if (text.length <= n) return text;
  return text.slice(0, n).replace(/\s+\S*$/, "").trim() + "...";
};
// Match the long-standing hub order: year descending, then name descending.
const rowsFor = cat => [...byCategory.get(cat)].sort((a, b) => {
  const ka = `${String(a.year || "")}\u0000${a.name || ""}`;
  const kb = `${String(b.year || "")}\u0000${b.name || ""}`;
  return kb.localeCompare(ka);
});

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

  const chips = causes
    .filter(([otherCat]) => otherCat !== cat)
    .map(([, otherSlug, otherLabel]) => `<a href="${otherSlug}.html">${esc(otherLabel)} (${byCategory.get(causes.find(c => c[1] === otherSlug)[0]).length})</a>`)
    .join("");
  html = replaceOnce(
    html,
    /<div class="hubchips seo413-chips">.*?<\/div>/s,
    `<div class="hubchips seo413-chips">${chips}</div>`,
    `${slug} chips`
  );

  const list = rows.map(f =>
    `<li><a href="../${f.id}.html"><b>Why did ${esc(f.name)} fail?</b></a> ` +
    `<span class="seo413-small">${esc(f.year)} · ${esc(f.title)}</span>` +
    `<p>${esc(short(f.story, 190))} Loss: ${esc(f.loss)}</p></li>`
  ).join("");
  html = replaceOnce(html, /<ul class="seo413-list">.*?<\/ul>/s, `<ul class="seo413-list">${list}</ul>`, `${slug} list`);

  const pageUrl = `https://thesmallbook.in/graveyard/causes/${slug}.html`;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "name": label,
      "url": pageUrl,
      "dateModified": "2026-11-05",
      "mainEntity": {
        "@type": "ItemList",
        "numberOfItems": count,
        "itemListElement": rows.map((f, i) => ({
          "@type": "ListItem",
          "position": i + 1,
          "url": `https://thesmallbook.in/graveyard/${f.id}.html`,
          "name": `Why did ${clean(f.name)} fail?`
        }))
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Library", "item": "https://thesmallbook.in/" },
        { "@type": "ListItem", "position": 2, "name": "Graveyard", "item": "https://thesmallbook.in/graveyard.html" },
        { "@type": "ListItem", "position": 3, "name": label, "item": pageUrl }
      ]
    }
  ];
  html = replaceOnce(
    html,
    /<script type="application\/ld\+json">.*?<\/script>/s,
    `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
    `${slug} JSON-LD`
  );

  fs.writeFileSync(file, html);
  console.log(`${slug}: ${count}`);
}
console.log(`Cause hubs regenerated for ${failures.length} graves.`);
