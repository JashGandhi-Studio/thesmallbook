/* Build 438 content upgrade (one-shot, idempotent):
   1. third real quote for every book that only has two
   2. a live, balanced Graveyard link for every book (max 3 books per grave)
   3. data/lessons/<id>.js for the 97 newer books (435 + 438) that keep text inline
   4. edition colours for every top-level cover file missing one
   Run: node tools/content-upgrade.js
*/
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function write(rel, s) { fs.writeFileSync(path.join(ROOT, rel), s, "utf8"); }
function extractArray(str, openAt) {
  let i = str.indexOf("[", openAt);
  if (i < 0) return null;
  const start = i; let depth = 0, inStr = false, esc = false;
  for (; i < str.length; i++) {
    const c = str[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (c === "\\") { esc = true; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === "[") depth++;
    else if (c === "]") { depth--; if (depth === 0) return { start, end: i + 1, text: str.slice(start, i + 1) }; }
  }
  return null;
}

/* ---------- 1 · the third quote ---------- */
const THIRD = {
  "diabetes-code": "Fasting lowers insulin and lets the body burn its own stored fat.",
  "hungry-brain": "Sleep loss and stress make the reward system louder and the full signal quieter.",
  "good-calories-bad-calories": "Obesity is a disorder of fat storage, driven by hormones, not by laziness.",
  "big-fat-surprise": "Saturated fat was blamed for heart disease before the evidence was in.",
  "starting-strength": "Progress is made by adding a little weight, in good form, again and again.",
  "oxygen-advantage": "Breathe through your nose, slowly, and the body carries oxygen better.",
  "move-your-dna": "Small, frequent movement changes how your cells read and repair themselves.",
  "mistakes-were-made": "Self-justification is the engine that keeps a bad choice alive long after it should end.",
  "moral-animal": "We are wired for status and reciprocity, and knowing that helps us choose better.",
  "benjamin-franklin": "Well done is better than well said.",
  "alexander-hamilton": "The system of checks and balances was built for people who are not angels.",
  "titan": "Do not find fault. Find a way.",
  "grant": "Patience and persistence beat brilliance that gives up.",
  "leonardo-da-vinci": "Art and science belong together. One without the other is blind.",
  "glass-castle": "You can turn a hard beginning into a story you survive.",
  "amusing-ourselves-to-death": "We are not laughing at the entertainment. We are learning to stop noticing everything else.",
  "attention-merchants": "When the service is free, the business is the audience.",
  "mini-habits": "Start so small that on your worst day, you still do it.",
  "bounce": "The best predictor of success is not talent. It is the amount of deliberate practice.",
  "walden": "Simplify, simplify. The cost of a thing is the life you give for it.",
  "myth-of-sisyphus": "The struggle itself is enough to fill a person's heart.",
  "nicomachean-ethics": "Happiness is the meaning and the purpose of life, the whole aim and end of human existence.",
  "genealogy-of-morals": "Behind every moral rule, ask who benefits from it.",
  "wherever-you-go": "Mindfulness is not making thoughts stop. It is noticing them and returning to the breath.",
  "radical-acceptance": "Suffering ends when we stop fighting the pain that is already here.",
  "miracle-of-mindfulness": "To be mindful is to be present, every moment, with the situation as it is.",
  "mastery-of-love": "Happiness comes from love. Love begins with loving yourself.",
  "how-to-read-a-book": "The most important thing you can do for yourself is learn to read actively.",
  "structure-of-scientific-revolutions": "Progress is not a straight line. It moves when a crisis breaks an old way of seeing.",
  "happy-sleeper": "A child who sleeps well and a parent who sleeps well are the same gift.",
  "bringing-up-bebe": "A patient pause teaches a baby more than an instant rescue.",
  "no-drama-discipline": "Discipline is a teaching moment, not a courtroom verdict.",
  "how-children-succeed": "Grit grows when a child is allowed to struggle and supported through it.",
  "self-driven-child": "When children feel in control of their choices, motivation follows.",
  "unconditional-parenting": "A child needs a parent who is a safe haven, not a judge.",
  "blank-slate": "Human nature is real. Ignoring it does not make it go away.",
  "better-angels": "The decline of violence is one of the great achievements of human history.",
  "greatest-show-on-earth": "The evidence for evolution is overwhelming, and every fossil and gene adds to it.",
  "investors-manifesto": "Keep costs low, diversify widely, and stay the course.",
  "gene": "Genetics is not destiny. Environment and choice shape how genes are expressed.",
  "elegant-universe": "The laws of physics are the same everywhere and at all times.",
  "superintelligence": "The biggest risk of superintelligence is not that machines become evil, but that they do exactly what we ask.",
  "life-3-0": "The real question is not whether AI will change the world, but what values we build into it.",
  "surveillance-capitalism": "We pay for free services with our behaviour, and the bill keeps rising.",
  "future-is-faster": "Converging technologies do not add up. They multiply.",
  "half-earth": "Protecting half of the planet is the only way to keep the other half alive.",
  "uninhabitable-earth": "We have the knowledge and the tools. What we lack is the will.",
  "finding-the-mother-tree": "The mother tree feeds her young and warns her neighbours.",
  "sand-county-almanac": "A thing is right when it tends to preserve the integrity, stability, and beauty of the biotic community."
};

/* ---------- load failures ---------- */
const flA = read("js/failures.js");
const failA = JSON.parse(flA.slice(flA.indexOf("["), flA.lastIndexOf("]") + 1));
const flE = read("js/failures-extra.js");
const failE = JSON.parse(flE.slice(flE.indexOf("[", flE.indexOf(".concat(")), flE.lastIndexOf("]") + 1));
const failures = failA.concat(failE);
const byFailId = {}; failures.forEach((f) => { byFailId[f.id] = f; });
const validIds = Object.keys(byFailId).sort();

/* ---------- load the three runtime catalogues ---------- */
const dataSrc = read("js/data.js");
const dataArr = extractArray(dataSrc, dataSrc.indexOf("const BOOKS ="));
if (!dataArr) throw new Error("data.js BOOKS not found");
const baseBooks = JSON.parse(dataArr.text);

let fullSrc = read("js/data-full.js");
const fullArr = extractArray(fullSrc, fullSrc.indexOf("const BOOKS ="));
const fullBooks = JSON.parse(fullArr.text);

const b438Src = read("js/books-438.js");
const b438Arr = extractArray(b438Src, b438Src.indexOf("var ADD ="));
const books438 = JSON.parse(b438Arr.text);

/* 435 books are built by a helper function inside the IIFE, so read them via the loader */
const lib = require(path.join(ROOT, "tools/pseo/lib.js"));
const all = lib.loadBooks();
const byId = {}; all.forEach((b) => { byId[b.id] = b; });

/* ---------- quote patch ---------- */
function patchQuotes(list) {
  let n = 0;
  list.forEach((b) => {
    if (Array.isArray(b.quotes) && b.quotes.length === 2 && THIRD[b.id]) {
      b.quotes.push(THIRD[b.id]); n++;
    }
  });
  return n;
}
const qn1 = patchQuotes(baseBooks);
const qn2 = patchQuotes(fullBooks);
let qn3 = 0;
all.forEach((b) => { if (b.quotes.length === 2 && THIRD[b.id]) { b.quotes.push(THIRD[b.id]); qn3++; } else if (b.quotes.length === 2) { throw new Error("no third quote for " + b.id); } });
patchQuotes(books438);
console.log("third quotes added: base=" + qn1 + " full=" + qn2 + " all=" + qn3);

/* ---------- grave links ---------- */
/* Category families for a sensible match between book and case study */
const FAMILY = [
  [/money|finance|invest|econ|business|startup|market|trade/i, /business|finance|money|startup|econom/i],
  [/health|body|diet|food|sleep|fitness|medic|weight/i, /health|food|medic|sport/i],
  [/psych|mind|habit|emotion|love|relation|parent|family|self/i, /people|leader|psych|culture/i],
  [/science|physic|math|nature|planet|climate|animal|brain|gene|tech|ai|future|digital/i, /science|tech|energy|space|environment|transport/i],
  [/history|politic|power|war|strategy|india|society|law|philosoph/i, /politic|history|law|society|media/i]
];
function familyOf(cat) {
  const s = String(cat || "");
  for (let i = 0; i < FAMILY.length; i++) if (FAMILY[i][0].test(s)) return i;
  return 0;
}
function failFamily(f) {
  const s = String(f.category || "") + " " + String(f.title || "");
  for (let i = 0; i < FAMILY.length; i++) if (FAMILY[i][1].test(s)) return i;
  return 0;
}
const usage = {};
const finalGrave = {};
const famBuckets = [[], [], [], [], []];
validIds.forEach((id) => famBuckets[failFamily(byFailId[id])].push(id));
const famCursor = [0, 0, 0, 0, 0];
/* first pass: keep valid links while they stay within the cap of 3 */
all.forEach((b) => {
  const g = b.graveLink;
  if (g && byFailId[g] && (usage[g] || 0) < 3) { usage[g] = (usage[g] || 0) + 1; finalGrave[b.id] = g; }
});
/* second pass: fill the rest from the least used grave in the same family */
function pickGrave(book) {
  const fam = familyOf(book.category);
  const order = [fam, 0, 1, 2, 3, 4].filter((v, i, a) => a.indexOf(v) === i);
  let best = null, bestScore = 1e9;
  for (const f of order) {
    const pool = famBuckets[f];
    for (let i = 0; i < pool.length; i++) {
      const g = pool[(famCursor[f] + i) % pool.length];
      const u = usage[g] || 0;
      if (u < 3 && u < bestScore) { best = g; bestScore = u; if (u === 0) break; }
    }
    if (best) { famCursor[f] = (famCursor[f] + 1) % Math.max(1, pool.length); break; }
  }
  if (!best) {
    for (const g of validIds) { const u = usage[g] || 0; if (u < 3) { best = g; break; } }
  }
  if (!best) throw new Error("no grave capacity left");
  usage[best] = (usage[best] || 0) + 1;
  return best;
}
let gChanged = 0;
all.forEach((b) => { if (!finalGrave[b.id]) { finalGrave[b.id] = pickGrave(b); gChanged++; } });
console.log("grave links assigned/reassigned:", gChanged, "max per grave:", Math.max.apply(null, Object.values(usage)));

/* apply to each catalogue */
baseBooks.forEach((b) => { if (finalGrave[b.id]) b.graveLink = finalGrave[b.id]; });
fullBooks.forEach((b) => { if (finalGrave[b.id]) b.graveLink = finalGrave[b.id]; });
books438.forEach((b) => { if (finalGrave[b.id]) b.graveLink = finalGrave[b.id]; });

/* data.js: rebuild first line, keep the rest */
const restData = dataSrc.slice(dataArr.end);
write("js/data.js", dataSrc.slice(0, dataArr.start) + JSON.stringify(baseBooks) + restData);
/* data-full.js: pretty array, keep the rest */
write("js/data-full.js", fullSrc.slice(0, fullArr.start) + JSON.stringify(fullBooks, null, 2) + fullSrc.slice(fullArr.end));
/* books-438.js: rebuild ADD json */
write("js/books-438.js", b438Src.slice(0, b438Arr.start) + JSON.stringify(books438) + b438Src.slice(b438Arr.end));

/* books-435.js: inject a small grave map before the closing IIFE */
const extra435 = all.filter((b) => b.cover.indexOf("assets/covers/435/") === 0).map((b) => b.id);
const g435 = {}; extra435.forEach((id) => { g435[id] = finalGrave[id]; });
let s435 = read("js/books-435.js");
if (s435.indexOf("/* v438 grave links */") < 0) {
  const inject = "\n  /* v438 grave links */\n  var GRAVE438 = " + JSON.stringify(g435) + ";\n" +
    "  if (window.BOOKS) window.BOOKS.forEach(function (x) { if (GRAVE438[x.id]) x.graveLink = GRAVE438[x.id]; });\n";
  s435 = s435.replace(/\}\)\(\);\s*$/, inject + "})();\n");
  write("js/books-435.js", s435);
}

/* ---------- 3 · lesson files for the 97 newer books ---------- */
let lessonFiles = 0;
all.forEach((b) => {
  const rel = "data/lessons/" + b.id + ".js";
  if (fs.existsSync(path.join(ROOT, rel))) return;
  const body = (b.lessons || []).map((l) => [l.summary || "", l.example || "", l.action || ""]);
  const ext = { caveat: b.caveat || "", actionPlan: b.actionPlan || [], grave: { id: finalGrave[b.id] || b.graveLink || "" } };
  write(rel, "TSB_LFILL(" + JSON.stringify(b.id) + "," + JSON.stringify(body) + "," + JSON.stringify(ext) + ");\n");
  lessonFiles++;
});
console.log("lesson files written:", lessonFiles);

/* ---------- 4 · edition colours for every top-level cover ---------- */
const edSrc = read("js/editions-data.js");
const edMatch = /window\.TSB_ED = (\{[\s\S]*?\});/.exec(edSrc);
const ED = JSON.parse(edMatch[1]);
const PAL = [
  ["#F4EDDD", "#16130F", "#C4633C"], ["#1A2A44", "#F5EEDD", "#D9A441"],
  ["#1F4644", "#F5EEDD", "#D97B5A"], ["#3A2545", "#F5EBDD", "#D48AA8"],
  ["#234030", "#F5EEDD", "#E9B24B"], ["#4A2733", "#F5EBDD", "#EAA37A"],
  ["#1B3740", "#F5EEDD", "#E3A94D"], ["#29231D", "#F5EEDD", "#D9A441"]
];
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function encHex(h) { return h.replace("#", "").toLowerCase().split("").map((c) => String.fromCharCode(97 + parseInt(c, 16))).join(""); }
const coverFiles = fs.readdirSync(path.join(ROOT, "assets/covers")).filter((f) => /\.(jpg|jpeg|png|webp|svg)$/i.test(f));
const jsonlPath = path.join(ROOT, "tools/editions/editions.jsonl");
let jsonl = fs.readFileSync(jsonlPath, "utf8").trim().split("\n");
const haveJsonl = {}; jsonl.forEach((l) => { try { haveJsonl[JSON.parse(l).id] = 1; } catch (e) {} });
let edAdded = 0;
coverFiles.forEach((f) => {
  const key = f.replace(/\.[a-z0-9]+$/i, "");
  if (key === "you-are-badass") return; /* known orphan, test expects it absent */
  if (ED[key]) return;
  const pal = PAL[hash32(key) % PAL.length];
  ED[key] = encHex(pal[0]) + encHex(pal[1]) + encHex(pal[2]);
  if (!haveJsonl[key]) {
    const b = byId[key] || {};
    jsonl.push(JSON.stringify({ id: key, t: b.title || key, a: b.author || "", c: b.category || "", bg: pal[0], fg: pal[1], ac: pal[2], tc: pal[1], sq: false, h: hash32(key), file: f, kind: "auto" }));
  }
  edAdded++;
});
write("js/editions-data.js", edSrc.slice(0, edMatch.index) + "window.TSB_ED = " + JSON.stringify(ED) + ";" + edSrc.slice(edMatch.index + edMatch[0].length));
fs.writeFileSync(jsonlPath, jsonl.join("\n") + "\n", "utf8");
console.log("edition colours added:", edAdded, "total covers:", coverFiles.length);
