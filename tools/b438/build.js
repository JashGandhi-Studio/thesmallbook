/* Build 438: compile the 46 new books into js/books-438.js + SVG covers.
   Run: node tools/b438/build.js                                        */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const L = require("../pseo/lib");

const parts = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
let raw = [];
for (const p of parts) raw = raw.concat(require("./" + p + ".js"));

/* validation */
const existing = new Set(L.loadBooks().map((b) => b.id));
const seen = new Set();
const errs = [];
for (const b of raw) {
  if (!b.id || !/^[a-z0-9][a-z0-9-]*$/.test(b.id)) errs.push("bad id " + b.id);
  if (seen.has(b.id)) errs.push("duplicate " + b.id);
  if (existing.has(b.id)) errs.push("collides with existing " + b.id);
  seen.add(b.id);
  for (const k of ["title", "author", "year", "cat", "rt", "tag", "one", "big", "cav", "plan"]) {
    if (!b[k]) errs.push(b.id + " missing " + k);
  }
  if (!b.L || b.L.length < 6) errs.push(b.id + " has fewer than 6 lessons");
  (b.L || []).forEach((l, i) => {
    if (l.length < 5 || !l[0] || !l[2] || !l[3] || !l[4]) errs.push(b.id + " lesson " + (i + 1) + " incomplete");
  });
  if (!b.q || b.q.length < 3) errs.push(b.id + " needs 3 quotes");
  if (!b.plan || b.plan.length < 5) errs.push(b.id + " needs 5 plan steps");
}
if (raw.length !== 46) errs.push("expected 46 books, got " + raw.length);
if (errs.length) { console.error("VALIDATION FAILED:\n" + errs.join("\n")); process.exit(1); }
console.log("validated", raw.length, "new books");

/* normalise to the app's book shape */
const books = raw.map((b) => ({
  id: b.id, title: b.title, author: b.author, year: b.year, category: b.cat,
  cover: "assets/covers/438/" + b.id + ".svg", readTime: b.rt,
  tagline: b.tag, oneLiner: b.one, bigIdea: b.big, quotes: b.q,
  lessons: b.L.map((x) => ({ title: x[0], chapter: x[1], summary: x[2], example: x[3], action: x[4] })),
  actionPlan: b.plan, caveat: b.cav, graveLink: b.grave || "",
}));

/* browser catalogue: same merge contract as books-435.js */
const out = [];
out.push("/* v438: 46 new books with full lesson content and vector covers. Targets 950 books. */");
out.push("(function () {");
out.push("  var ADD = " + JSON.stringify(books) + ";");
out.push("  if (window.BOOKS) {");
out.push("    var ids = {};");
out.push("    window.BOOKS.forEach(function (x) { ids[x.id] = 1; });");
out.push("    ADD.forEach(function (x) { if (!ids[x.id]) { window.BOOKS.push(x); x._full = 1; } });");
out.push("    try { if (window.TSB_LESSONS && window.TSB_LESSONS.register) window.TSB_LESSONS.register(ADD); } catch (e) {}");
out.push("  }");
out.push("})();");
fs.writeFileSync(path.join(ROOT, "js/books-438.js"), out.join("\n") + "\n", "utf8");
console.log("js/books-438.js written:", (out.join("\n").length / 1024).toFixed(0) + " KB");

/* vector covers (800x1200), consistent with the v435 cover family */
const PALETTES = [
  ["#0f2f4f", "#1f5c8b", "#071d33", "#ffc800"], ["#3a1c4a", "#7a3b8f", "#1e0d28", "#ffd166"],
  ["#123a2a", "#247a55", "#072016", "#f2c14e"], ["#5a1e1e", "#a63a2e", "#2a0c0c", "#ffcf70"],
  ["#1d2a52", "#3a4fa0", "#0b1226", "#ffc800"], ["#4a2c0f", "#a1622a", "#200f04", "#ffe08a"],
  ["#1a3338", "#2f7480", "#0a181b", "#ffd166"], ["#3d2233", "#94446f", "#1a0d16", "#ffe0a3"],
  ["#2a3a12", "#5f8425", "#111a06", "#ffd86b"], ["#231f20", "#57504f", "#0c0a0b", "#ffc800"],
];
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function wrapTitle(title, maxChars) {
  const words = title.replace(/^\$/, "$ ").split(/\s+/);
  const lines = []; let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) cur = (cur + " " + w).trim();
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function coverSvg(b, i) {
  const p = PALETTES[i % PALETTES.length];
  let fs = 74, lines = wrapTitle(b.title, 14);
  while (lines.length > 4 && fs > 46) { fs -= 8; lines = wrapTitle(b.title, Math.floor(14 * 74 / fs)); }
  if (lines.length > 5) lines = lines.slice(0, 5);
  const startY = 470 - (lines.length - 1) * (fs * 0.58);
  const tspans = lines.map((l, k) => '<tspan x="70" dy="' + (k === 0 ? 0 : Math.round(fs * 1.18)) + '">' + esc(l) + "</tspan>").join("");
  const shapes = [
    '<circle cx="610" cy="215" r="150" fill="' + p[3] + '" opacity=".16"/><circle cx="205" cy="880" r="180" fill="#fff" opacity=".06"/>',
    '<rect x="470" y="760" width="280" height="280" rx="54" fill="' + p[3] + '" opacity=".13" transform="rotate(6 610 900)"/><circle cx="180" cy="220" r="90" fill="' + p[3] + '" opacity=".12"/>',
    '<polygon points="470,120 760,260 700,460 470,340" fill="' + p[3] + '" opacity=".12"/><circle cx="620" cy="880" r="150" fill="#fff" opacity=".05"/>',
  ];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200">\n' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p[0] + '"/><stop offset=".55" stop-color="' + p[1] + '"/><stop offset="1" stop-color="' + p[2] + '"/></linearGradient>' +
    '<linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>\n' +
    '<rect width="800" height="1200" fill="url(#g)"/>\n' +
    '<rect width="18" height="1200" fill="' + p[3] + '" opacity=".9"/>\n' +
    shapes[i % shapes.length] + "\n" +
    '<text x="70" y="118" fill="' + p[3] + '" font-family="Georgia,serif" font-size="26" letter-spacing="5">' + esc(String(b.category || b.cat || "TheSmallBook").toUpperCase()) + "</text>\n" +
    '<line x1="70" y1="145" x2="250" y2="145" stroke="' + p[3] + '" stroke-width="4"/>\n' +
    '<text x="70" y="' + startY + '" fill="#ffffff" font-family="Georgia,serif" font-weight="700" font-size="' + fs + '">' + tspans + "</text>\n" +
    '<text x="70" y="930" fill="' + p[3] + '" font-family="Arial,sans-serif" font-size="34" font-weight="700">' + esc(b.author) + "</text>\n" +
    '<text x="70" y="982" fill="#fff" opacity=".7" font-family="Arial,sans-serif" font-size="24">' + esc(String(b.year)) + " · TheSmallBook</text>\n" +
    '<rect x="0" y="1080" width="800" height="120" fill="url(#s)"/>\n' +
    '<text x="70" y="1142" fill="#fff" opacity=".85" font-family="Arial,sans-serif" font-size="22" letter-spacing="4">THESMALLBOOK ORIGINAL SUMMARY</text>\n' +
    "</svg>\n";
}
const covDir = path.join(ROOT, "assets/covers/438");
fs.mkdirSync(covDir, { recursive: true });
books.forEach((b, i) => fs.writeFileSync(path.join(covDir, b.id + ".svg"), coverSvg(b, i), "utf8"));
console.log("covers written:", books.length, "-> assets/covers/438/");
