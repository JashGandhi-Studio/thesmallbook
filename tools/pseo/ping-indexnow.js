/* ============================================================
   THESMALLBOOK · IndexNow ping (run after each content release)
   Usage: node tools/pseo/ping-indexnow.js --key=<key> [--dry] [--only=books,graveyard,...]
   Hosts the key file at https://thesmallbook.in/<key>.txt
   (file body = the key, one line). IndexNow reaches Bing, Yandex,
   Seznam, Naver and other engines that use the IndexNow protocol.
   Google does not use IndexNow. Google reads sitemap.xml + links;
   submit sitemap.xml once in Search Console after deploy.
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const https = require("https");
const ROOT = path.resolve(__dirname, "..", "..");
const HOST = "thesmallbook.in";
const KEYLOC = "https://" + HOST + "/";

function arg(name) {
  const p = process.argv.find((a) => a.startsWith("--" + name + "="));
  return p ? p.split("=").slice(1).join("=") : null;
}
const key = arg("key");
const dry = process.argv.includes("--dry");
const only = (arg("only") || "books,graveyard,languages,learn,pseo,pages").split(",");
if (!key) { console.error("Missing --key=<indexnow key>. Put the same key in repo/<key>.txt and re-deploy."); process.exit(1); }

const files = only.map((x) => "sitemap-" + x.trim() + ".xml");
let urls = [];
for (const f of files) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { console.error("missing", f); continue; }
  const t = fs.readFileSync(p, "utf8");
  for (const m of t.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1].replace(/&amp;/g, "&"));
}
urls = [...new Set(urls)];
console.log("URLs to submit:", urls.length, files.join(", "));
if (dry) { console.log("dry run, nothing sent"); process.exit(0); }

const BATCH = 10000;
(async () => {
  for (let i = 0; i < urls.length; i += BATCH) {
    const body = JSON.stringify({ host: HOST, key, keyLocation: KEYLOC + key + ".txt", urlList: urls.slice(i, i + BATCH) });
    const res = await new Promise((resolve, reject) => {
      const req = https.request({ hostname: "api.indexnow.org", path: "/indexnow", method: "POST", headers: { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) } }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => resolve({ status: r.statusCode, body: d })); });
      req.on("error", reject); req.end(body);
    });
    console.log("batch", i / BATCH + 1, "->", res.status, res.body.slice(0, 200));
  }
  console.log("IndexNow done. 200/202 = accepted.");
})();
