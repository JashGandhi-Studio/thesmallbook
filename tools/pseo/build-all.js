/* Run every pSEO generator in order. Usage: node tools/pseo/build-all.js */
"use strict";
const { execFileSync } = require("child_process");
const path = require("path");
const steps = ["build-books.js", "build-graveyard.js", "build-topics.js", "build-directory.js", "build-sitemaps.js", "cleanup.js"];
for (const s of steps) {
  console.log("== " + s);
  execFileSync(process.execPath, [path.join(__dirname, s)], { stdio: "inherit" });
}
console.log("pSEO build complete.");
