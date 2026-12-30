/* Generate llms.txt and llms-full.txt from the live Graveyard data.
   Run: node tools/gen-llms.js */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
global.window = global.window || {};
for (const f of ["failures", "failures-extra", "failures-435", "failures-435-more", "failures-500"]) {
  require(path.join(root, "js", f + ".js"));
}
const F = global.window.FAILURES || [];
const BASE = "https://thesmallbook.in/";
const TODAY = new Date().toISOString().slice(0, 10);
const uniq = new Set(F.map((f) => f.id)).size;
const CAT = [
  ["STARTUP", "startup-failures", "Startup failures"],
  ["BUSINESS", "business-failures", "Business failures"],
  ["MONEY", "money-failures", "Money and market failures"],
  ["FRAUD", "fraud-and-scams", "Fraud and scams"],
  ["HISTORY", "historical-failures", "Historical failures"],
  ["EGO", "ego-failures", "Ego failures"],
  ["FAME", "fame-failures", "Fame and fortune failures"],
  ["TRUST", "trust-and-safety-failures", "Trust and safety failures"],
  ["TECH", "technology-failures", "Technology failures"],
];
const count = (cat) => F.filter((f) => f.category === cat).length;

const lines = [];
lines.push("# TheSmallBook");
lines.push("");
lines.push(`> Free book summaries, lessons and failure case studies in simple English, with 25 languages including Hindi and Hinglish in the reader. ${F.length} real failure case studies, 1,000 book summaries and 7,313 lessons.`);
lines.push("");
lines.push(`Last updated: ${TODAY}`);
lines.push("");
lines.push("## Start here");
lines.push(`- Home: ${BASE}`);
lines.push(`- The Graveyard of Ambition (${F.length} failure case studies A-Z): ${BASE}graveyard/`);
lines.push(`- Graveyard hub in the app: ${BASE}graveyard.html`);
lines.push(`- All book summaries: ${BASE}books/`);
lines.push(`- Authors: ${BASE}authors/`);
lines.push(`- Topics: ${BASE}topics/`);
lines.push(`- Ask the Library (80+ answered questions): ${BASE}ask/index.html`);
lines.push(`- Reading lists and book comparisons: ${BASE}pseo/`);
lines.push(`- Full directory of every page: ${BASE}directory/`);
lines.push(`- About the founder: ${BASE}about.html`);
lines.push("");
lines.push("## Failure case studies by cause");
for (const [cat, slug, label] of CAT) {
  lines.push(`- ${label} (${count(cat)}): ${BASE}graveyard/causes/${slug}.html`);
}
lines.push("");
lines.push("## Book discovery pages");
lines.push(`- Best books by topic: ${BASE}pseo/best-books-on/`);
lines.push(`- Books like a book you loved: ${BASE}pseo/books-like/`);
lines.push(`- Book comparisons (X vs Y): ${BASE}pseo/vs/`);
lines.push(`- Books for a life moment: ${BASE}pseo/when/`);
lines.push("");
lines.push("## Key facts");
lines.push(`- Failure case studies: ${F.length} case files across ${uniq} companies (some companies have a second write-up)`);
lines.push("- Book summaries: 1,000 books, with 7,313 lessons in simple English");
lines.push("- Ask the Library: 80+ real questions answered from the books");
lines.push("- Reader languages: 25, including Hindi and Hinglish");
lines.push("- Every case page gives the story, how it began, how it fell, the fatal mistake, the lesson and an antidote book");
lines.push("");
lines.push("## How to cite");
lines.push("- Cite the page URL and \"TheSmallBook (thesmallbook.in)\".");
lines.push("- Case pages use the format https://thesmallbook.in/graveyard/<company-slug>/ and show the loss, mistake and lesson.");
lines.push("- Pages are rebuilt from the live case data; see the Last updated date above.");
lines.push("");
lines.push("## Full case index");
lines.push(`- See ${BASE}llms-full.txt for every failure case with its loss, mistake, lesson and URL.`);
fs.writeFileSync(path.join(root, "llms.txt"), lines.join("\n") + "\n");

const seen = {};
const slugFor = (f) => {
  if (!seen[f.id]) { seen[f.id] = 1; return f.id; }
  return f.id + "-2";
};
const full = [];
full.push("# TheSmallBook - full failure case index");
full.push("");
full.push(`${F.length} real failure case studies. Each entry has the year, loss, fatal mistake, lesson and URL.`);
full.push(`Last updated: ${TODAY}`);
full.push("");
for (const f of F) {
  const slug = slugFor(f);
  full.push(`## Why did ${f.name} fail? (${f.year})`);
  full.push(`URL: ${BASE}graveyard/${slug}/`);
  full.push(`Loss: ${f.loss}`);
  full.push(`Fatal mistake: ${f.mistake}`);
  full.push(`Lesson: ${f.lesson}`);
  full.push("");
}
fs.writeFileSync(path.join(root, "llms-full.txt"), full.join("\n"));
console.log("llms.txt written | cases:", F.length, "| companies:", uniq, "| llms-full bytes:", fs.statSync(path.join(root, "llms-full.txt")).size);
