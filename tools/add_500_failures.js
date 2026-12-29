#!/usr/bin/env node
/* Adds the 50 new Graveyard cases (with deep origin/fall content).
   Run: node tools/add_500_failures.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");

const data = JSON.parse(fs.readFileSync(path.join(__dirname, "failures_500_data.json"), "utf8"));
if (data.length !== 50) throw new Error("expected 50 cases, got " + data.length);
const ids = new Set();
for (const f of data) {
  if (ids.has(f.id)) throw new Error("duplicate id " + f.id);
  ids.add(f.id);
}

/* 1. app register */
const stripped = data.map((f) => {
  const o = {};
  for (const k of ["id", "name", "title", "year", "category", "emoji", "loss", "story", "mistake", "lesson", "book", "bookTitle"]) o[k] = f[k];
  return o;
});
const jsOut =
  "/* v500: fifty more real falls with deep origin/fall content. */\n" +
  "window.FAILURES = (window.FAILURES || []).concat(" +
  JSON.stringify(stripped) +
  ");\n";
fs.writeFileSync(path.join(ROOT, "js", "failures-500.js"), jsOut, "utf8");

/* 2. deep content */
const gt = fs.readFileSync(path.join(ROOT, "js", "graveyard-content.js"), "utf8");
const i = gt.indexOf("window.GRAVE_DEEP");
const j = gt.indexOf("{", i);
let depth = 0, k = j;
for (;;) {
  const ch = gt[k];
  if (ch === "{") depth++;
  else if (ch === "}") { depth--; if (depth === 0) break; }
  k++;
}
const deep = JSON.parse(gt.slice(j, k + 1));
let added = 0;
for (const f of data) {
  if (!deep[f.id]) { deep[f.id] = { origin: f.origin, fall: f.fall }; added++; }
}
const out = gt.slice(0, j) + JSON.stringify(deep) + gt.slice(k + 1);
fs.writeFileSync(path.join(ROOT, "js", "graveyard-content.js"), out, "utf8");
console.log("failures-500.js:", stripped.length, "cases; GRAVE_DEEP added:", added, "total keys:", Object.keys(deep).length);
