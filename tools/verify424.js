/* Build 424 runtime verification (Playwright; dev server on 8418).
   What 424 promises, checked the way a reader (or a bot) meets it:
   - Every page in the tree carries the script allowlist CSP, kit.html
     and podcasts.html included - the two pages that had none.
   - The new CSP breaks nothing: the home page, the Listen room, the
     kit checkout, login, a book shell and a Graveyard case all load
     with zero CSP violations and zero page errors.
   - The kit checkout still prices and issues an order under the CSP.
   - robots.txt turns the named AI crawlers away; search stays welcome.
   The database half of 424 (DM guard, flood triggers) cannot be met
   from a browser: its receipt is the grid at the end of
   supabase/sql/RUN-THIS-v424.sql, run in the Supabase SQL editor.
   Run: PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb node tools/verify424.js        */
const { chromium } = require("/tmp/pw/node_modules/playwright");
const fs = require("fs"), path = require("path");

const BASE = "http://127.0.0.1:8418";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra || ""); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  /* ---- static: stamps, CSP coverage, robots ---- */
  const bg = fs.readFileSync(path.join(ROOT, "js/bootguard.js"), "utf8");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  ok("build stamps agree at 424", bg.includes('BUILD = "424"') && sw.includes('"tsb-v424"'));

  let htmlCount = 0, missing = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".html")) {
        htmlCount++;
        const h = fs.readFileSync(p, "utf8");
        if (!h.includes("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'")) missing.push(path.relative(ROOT, p));
      }
    }
  })(ROOT);
  ok("all " + htmlCount + " pages carry the allowlist CSP", missing.length === 0, missing.slice(0, 5).join(","));

  const robots = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
  ok("robots: AI crawlers disallowed, search allowed",
     ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Bytespider", "PerplexityBot"].every(a => robots.includes("User-agent: " + a)) &&
     robots.includes("User-agent: *\nAllow: /") && robots.includes("Sitemap:"));

  const push = fs.readFileSync(path.join(ROOT, "supabase/functions/push-notify/index.ts"), "utf8");
  ok("push-notify fails closed without its secret",
     push.includes('if (!CRON_SECRET) return json(500') && !push.includes("if (CRON_SECRET &&"));

  /* ---- browser: the CSP must not break the app it protects ---- */
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tsb_onboarded", "true");
      localStorage.setItem("tsb_theme", JSON.stringify("light"));
      localStorage.setItem("tsb_lang", JSON.stringify("en"));
      sessionStorage.setItem("tsb_splash", "1");
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const cspViolations = [], pageErrs = [];
  page.on("console", m => {
    const t = m.text();
    if (/Content Security Policy|Refused to (load|execute|connect)/i.test(t)) cspViolations.push(t.slice(0, 160));
  });
  page.on("pageerror", e => pageErrs.push(e.message.slice(0, 140)));

  const pages = ["index.html", "audio.html", "kit.html", "login.html",
                 "books/100m-leads.html", "graveyard/23andme-dna.html", "settings.html", "you.html"];
  for (const p of pages) {
    try { await page.goto(BASE + "/" + p, { waitUntil: "domcontentloaded", timeout: 30000 }); await sleep(1600); }
    catch (e) { ok("loads: " + p, false, e.message.slice(0, 100)); }
  }
  ok("no CSP violations across the main rooms", cspViolations.length === 0, cspViolations.slice(0, 3).join(" | "));
  ok("no page errors across the main rooms", pageErrs.length === 0, pageErrs.slice(0, 3).join(" | "));

  /* the meta is really being served, not just written in the file */
  const served = await page.evaluate(async (u) => {
    const h = await (await fetch(u)).text();
    const m = h.match(/Content-Security-Policy" content="([^"]+)"/);
    return m ? m[1] : "";
  }, BASE + "/kit.html");
  ok("kit.html is served with the allowlist", served.includes("cdn.onesignal.com") && served.includes("js.puter.com"), served.slice(0, 80));

  /* kit checkout still completes under the CSP (guests order locally) */
  await page.goto(BASE + "/kit.html", { waitUntil: "domcontentloaded" }); await sleep(1200);
  await page.fill("#kName", "Verify Reader");
  await page.fill("#kPhone", "9812345678");
  await page.fill("#kAddr", "Flat 1, Verification Marg, Mumbai");
  await page.fill("#kPin", "400053");
  await page.click("#kitSubmit"); await sleep(1500);
  const ord = await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]");
    return { n: a.length, o: a[0] || null, bill: /Order placed/.test((document.getElementById("kitMine") || {}).innerText || "") };
  });
  ok("kit order completes under CSP", ord.n === 1 && /^TSBK-\d{6}-[A-Z0-9]{6}$/.test((ord.o || {}).id || "") && ord.bill, JSON.stringify(ord.o).slice(0, 140));

  await browser.close();
  console.log("RESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("FAIL harness: " + e.message); process.exit(1); });
