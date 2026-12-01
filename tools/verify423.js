/* Build 423 runtime verification (Playwright; dev server on 8417).
   What 423 promises, checked the way a reader meets it:
   - Listen never pretends: on a device with no voice at all, playback
     STOPS and says so (TSB.toast exists for the first time).
   - A swipe-dismissed player stays dismissed on every next page.
   - The storage banner, once shown, goes quiet for 30 days (cookie).
   - Random deals a real TSB3D book; Open/Close/Roll all behave.
   - The Kit checkout prices honestly (Android ₹129 / iPhone ₹159,
     +₹30/+₹60 by distance), issues a unique order ID + bill, locks
     against repeat orders, and cancels inside 24 hours.
   - The library is 660 books / 4,933 lessons; the Graveyard holds
     571 cases; the founder is a Python & AI/ML developer who speaks
     and runs workshops - everywhere Google looks.
   Run: PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb node tools/verify423.js        */
const { chromium } = require("/tmp/pw/node_modules/playwright");
const fs = require("fs"), path = require("path");

const BASE = "http://127.0.0.1:8417";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra || ""); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function seeded(browser, vp) {
  const ctx = await browser.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tsb_onboarded", "true");
      localStorage.setItem("tsb_theme", JSON.stringify("light"));
      localStorage.setItem("tsb_lang", JSON.stringify("en"));
      sessionStorage.setItem("tsb_splash", "1");
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(e.message.slice(0, 140)));
  page._errs = errs;
  return page;
}

(async () => {
  /* ---- static stamps & counts (no browser needed) ---- */
  const bg = fs.readFileSync(path.join(ROOT, "js/bootguard.js"), "utf8");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  ok("build stamps agree at 423", bg.includes('BUILD = "423"') && sw.includes('"tsb-v423"') && !/v=422/.test(fs.readFileSync(path.join(ROOT, "index.html"), "utf8")));
  const dj = fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8");
  const djArr = JSON.parse(dj.slice(dj.indexOf("const BOOKS =") + 14).replace(/^\s*\[/, "[").split("];")[0] + "]");
  ok("library is 660 books / 4,933 lessons", djArr.length === 660 && djArr.reduce((n, b) => n + b.lessons.length, 0) === 4933, djArr.length + "");
  const fl1 = fs.readFileSync(path.join(ROOT, "js/failures.js"), "utf8");
  const fl2 = fs.readFileSync(path.join(ROOT, "js/failures-extra.js"), "utf8");
  const nGraves = new Set([...fl1.matchAll(/"id":\s*"([^"]+)"/g)].map(m => m[1]).concat([...fl2.matchAll(/"id":\s*"([^"]+)"/g)].map(m => m[1]))).size;
  ok("graveyard holds 571 unique cases", nGraves === 571, nGraves + "");

  const browser = await chromium.launch({ args: ["--no-sandbox"] });

  /* 1 · TSB.toast finally exists (the engine's toasts were dead calls) */
  {
    const page = await seeded(browser);
    await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" }); await sleep(1800);
    const t = await page.evaluate(() => typeof (window.TSB && TSB.toast));
    ok("TSB.toast is defined on the home page", t === "function", t);
    await page.context().close();
  }

  /* 2 · Listen honesty: no voice on this device -> stop + say so */
  {
    const page = await seeded(browser);
    await page.addInitScript(() => { try { localStorage.setItem("tsb_voice_skip_until", String(Date.now() + 30 * 864e5)); } catch (e) {} });
    await page.goto(BASE + "/book.html?id=atomic-habits", { waitUntil: "domcontentloaded" }); await sleep(2400);
    await page.evaluate(() => { const b = [...document.querySelectorAll("button,a")].find(e => /^Listen/.test((e.textContent || "").trim())); if (b) b.click(); });
    let sawPlaying = false, maxCur = 0, toast = "";
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const s = await page.evaluate(() => ({ st: window.TSB_AUDIO && TSB_AUDIO.state(), txt: document.body.innerText }));
      if (s.st) { if (s.st.playing) sawPlaying = true; maxCur = Math.max(maxCur, s.st.cur || 0); }
      if (/No sound came out/.test(s.txt)) { toast = "found"; break; }
    }
    const fin = await page.evaluate(() => window.TSB_AUDIO && TSB_AUDIO.state());
    ok("listen: starts, then stops honestly with a spoken-aloud reason", sawPlaying && toast === "found" && fin && fin.playing === false, JSON.stringify(fin).slice(0, 120));
    ok("listen: the queue does not march through the book in silence", maxCur <= 1, "maxCur=" + maxCur);
    await page.context().close();
  }

  /* 3 · Swipe-dismissed player stays dismissed everywhere.
     Choreography mirrors the standalone probe that proved this on the
     real dock: clear the voice-model offer, close the sheet with .ap-x,
     then a paced CDP touch swipe across the dock's own row. */
  {
    const page = await seeded(browser);
    await page.goto(BASE + "/book.html?id=atomic-habits", { waitUntil: "domcontentloaded" }); await sleep(3000);
    await page.evaluate(() => { const b = [...document.querySelectorAll("button,a")].find(e => /^Listen/.test((e.textContent || "").trim())); if (b) b.click(); });
    await sleep(2500);
    await page.evaluate(() => { const s = document.getElementById("tsbVoiceModel"); if (s) { const b = [...s.querySelectorAll("button")].find(x => /later|skip|phone|not now|✕|close/i.test(x.textContent)); if (b) b.click(); else s.remove(); } });
    await sleep(800);
    await page.evaluate(() => { const x = document.querySelector(".ap-x"); if (x) x.click(); });
    await sleep(900);
    const cdp = await page.context().newCDPSession(page);
    const mk = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
    await mk("touchStart", 200, 705);
    for (let i = 1; i <= 8; i++) { await mk("touchMove", 200 + i * 22, 705); await sleep(26); }
    await mk("touchEnd", 376, 705);
    await sleep(2000);
    const gone = {};
    for (const p of ["you.html", "index.html", "listen.html"]) {
      await page.goto(BASE + "/" + p, { waitUntil: "domcontentloaded" }); await sleep(2800);
      gone[p] = await page.evaluate(() => !document.getElementById("tsbAp"));
    }
    ok("swipe-dismissed player stays dismissed on you/index/listen", gone["you.html"] && gone["index.html"] && gone["listen.html"], JSON.stringify(gone));
    await page.context().close();
  }

  /* 4 · Random: the desk book is real TSB3D */
  {
    const page = await seeded(browser);
    await page.goto(BASE + "/random.html", { waitUntil: "domcontentloaded" }); await sleep(2600);
    const s1 = await page.evaluate(() => { const b = document.querySelector("#book3dStage .bk3"); return b ? { w: Math.round(b.getBoundingClientRect().width), ok: true } : { ok: false }; });
    ok("random: closed book renders as TSB3D (.bk3)", s1.ok && s1.w > 150, JSON.stringify(s1));
    await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /Open/i.test(x.textContent || "")); if (b) b.click(); });
    await sleep(1200);
    const s2 = await page.evaluate(() => ({ open: document.querySelector(".book-physical.is-open, #bookPhysical.is-open") !== null || /is-open/.test(document.body.innerHTML), stageHidden: getComputedStyle(document.getElementById("book3dStage")).display === "none" }));
    ok("random: Open opens the spread and hides the 3D desk book", s2.open && s2.stageHidden, JSON.stringify(s2));
    await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /Close/i.test(x.textContent || "")); if (b) b.click(); });
    await sleep(1000);
    const s3 = await page.evaluate(() => ({ back: !!document.querySelector("#book3dStage .bk3") && getComputedStyle(document.getElementById("book3dStage")).display !== "none" }));
    ok("random: Close restores the 3D book", s3.back, JSON.stringify(s3));
    const before = await page.evaluate(() => { const i = document.querySelector("#book3dStage img"); return i ? i.getAttribute("src") : ""; });
    await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /Roll/i.test(x.textContent || "")); if (b) b.click(); });
    await sleep(1600);
    const after = await page.evaluate(() => { const i = document.querySelector("#book3dStage img"); return i ? i.getAttribute("src") : ""; });
    ok("random: Roll deals a different book", !!after && after !== before, before + " -> " + after);
    await page.context().close();
  }

  /* 5 · Kit checkout: pricing, order ID + bill, anti-repeat, cancel */
  {
    const page = await seeded(browser);
    await page.goto(BASE + "/kit.html", { waitUntil: "domcontentloaded" }); await sleep(1500);
    const totals = await page.evaluate(() => {
      const click = sel => { const el = document.querySelector(sel + " span"); if (el) el.click(); };
      const out = [document.getElementById("kitTotal").textContent];
      click('#kDevice label:nth-child(2)'); click('#kBand label:nth-child(3)');
      out.push(document.getElementById("kitTotal").textContent);
      click('#kDevice label:nth-child(1)'); click('#kBand label:nth-child(1)');
      return out;
    });
    ok("kit: Android/near ₹129, iPhone/far ₹219", totals[0].includes("129") && totals[1].includes("219"), totals.join(","));
    await page.fill("#kName", "Verify Reader");
    await page.fill("#kPhone", "9812345678");
    await page.fill("#kAddr", "Flat 1, Verification Marg, Mumbai");
    await page.fill("#kPin", "400053");
    await page.click("#kitSubmit"); await sleep(1300);
    const ord = await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]");
      return { n: a.length, o: a[0] || null, locked: document.getElementById("kitSubmit").disabled, bill: /Order placed/.test(document.getElementById("kitMine").innerText) };
    });
    ok("kit: COD order placed with unique TSBK id + bill", ord.n === 1 && /^TSBK-\d{6}-[A-Z0-9]{6}$/.test(ord.o.id) && ord.o.total === 129 && ord.o.payment === "COD" && ord.locked && ord.bill, JSON.stringify(ord.o).slice(0, 160));
    await page.evaluate(() => { window.confirm = () => true; });
    await page.click("#kitCancelBtn"); await sleep(700);
    const st = await page.evaluate(() => ({ s: (JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]")[0] || {}).status, locked: document.getElementById("kitSubmit").disabled }));
    ok("kit: cancel inside 24h releases the buyer", st.s === "cancelled" && st.locked === false, JSON.stringify(st));
    ok("kit: no page errors", page._errs.length === 0, JSON.stringify(page._errs));
    await page.context().close();
  }

  /* 6 · New shelves hold real books */
  {
    const page = await seeded(browser);
    await page.goto(BASE + "/book.html?id=born-a-crime", { waitUntil: "domcontentloaded" }); await sleep(4200);
    const b = await page.evaluate(() => ({ t: document.body.innerText.includes("Patricia"), n: document.body.innerText.length }));
    ok("new book Born a Crime reads with full lessons", b.t && b.n > 4000, JSON.stringify(b));
    await page.goto(BASE + "/graveyard.html", { waitUntil: "domcontentloaded" }); await sleep(2600);
    const g = await page.evaluate(() => (window.FAILURES || []).length);
    ok("graveyard app carries all 571 cases", g === 571, g + "");
    await page.goto(BASE + "/graveyard/karvy-fraud.html", { waitUntil: "domcontentloaded" }); await sleep(900);
    const k = await page.evaluate(() => ({ h1: (document.querySelector("h1") || {}).textContent || "", ad: document.body.innerText.includes("Liar's Poker") }));
    ok("new grave page: Karvy with its antidote book", /Karvy/.test(k.h1) && k.ad, k.h1);
    await page.context().close();
  }

  /* 7 · Founder, the way Google meets him */
  {
    const abt = fs.readFileSync(path.join(ROOT, "about.html"), "utf8");
    const idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const llms = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
    ok("founder: Person JSON-LD says Python & AI/ML developer, professional speaker",
      /"jobTitle": "[^"]*Python & AI\/ML Developer · Professional Speaker/.test(abt));
    ok("founder: visible card + bio carry Python, AI/ML, speaking, workshops",
      abt.includes("Founder · Python &amp; AI/ML Developer · Professional Speaker") && /runs practical workshops/.test(abt));
    ok("founder: Organization schema + llms.txt tell the same story",
      /Python & AI\/ML/.test(idx) && /## Founder/.test(llms) && /workshops/i.test(llms));
    const page = await seeded(browser);
    await page.goto(BASE + "/about.html", { waitUntil: "domcontentloaded" }); await sleep(2800);
    const fab = await page.evaluate(() => document.body.textContent.includes("Python and AI/ML"));
    ok("founder: the film About card names Python and AI/ML", fab);
    await page.context().close();
  }

  console.log(`\nverify423: ${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
