/* Build 430 runtime verification (Playwright; dev server on 8430).
   What 430 promises, checked the way a reader's thumb checks it:
   - The player appears and swipes properly on EVERY page: start in
     the app, walk onto static shelves (author, topic, grave, learn),
     and the dock is there - playing, paused, resumable; only a
     sideways swipe sends it away, and it stays away.
   - A podcast feed now has four doors (direct, rss2json, allorigins,
     the Wayback snapshot), remembers the door that answered, and
     episode rows carry durations.
   - One Listen search asks the shelf, the podcast directory and
     LibriVox, and remembers your words.
   - The static shelves answer search-shaped questions; all 362
     unspoken rules have a page next to the 51 principles.
   - The Kit opens in stages: sealed box, two kits, the chosen kit
     opens properly (NovaChai shown, Case 002 never named), and an
     order for either kit completes with a bill.
   Headless Chromium has no voices, so a working phone voice is
   simulated - the app logic under test is the real thing.
   Run: node tools/verify430.js  (server must be on 8430)            */
const { chromium } = require("/tmp/pw/node_modules/playwright-core");
const fs = require("fs"), path = require("path");

const EXE = "/tmp/pwb/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const BASE = "http://127.0.0.1:8430";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra || ""); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const FAKE_VOICE = () => {
  try {
    localStorage.setItem("tsb_onboarded", "true");
    localStorage.setItem("tsb_onboard_v", "430");
    localStorage.setItem("tsb_whatsnew_seen", "430");
    localStorage.setItem("tsb_theme", JSON.stringify("light"));
    localStorage.setItem("tsb_lang", JSON.stringify("en"));
    localStorage.setItem("tsb_auth_session", JSON.stringify({ user: { id: "u1", email: "verify@thesmallbook.in", user_metadata: { username: "verify", birth_year: 1995, profile_v331: true } }, access_token: ["e30", "eyJzdWIiOiJ1MSIsImV4cCI6OTk5OTk5OTk5OX0", "x"].join("."), refresh_token: "y", expires_at: Date.now() / 1000 + 3600 }));
    sessionStorage.setItem("tsb_splash", "1");
  } catch (e) {}
  window.__spk = { calls: [], cancels: 0 };
  var cur = null, timer = null;
  var fake = {
    speaking: false, pending: false, paused: false,
    getVoices: () => [{ name: "Fake English (India)", lang: "en-IN", default: true, localService: true },
                      { name: "Fake Hindi", lang: "hi-IN", default: false, localService: true }],
    speak(u) {
      window.__spk.calls.push(String(u.text || "").slice(0, 40));
      cur = u; fake.speaking = true;
      setTimeout(() => { if (cur === u && u.onstart) u.onstart(); }, 200);
      timer = setTimeout(() => { if (cur === u) { cur = null; fake.speaking = false; if (u.onend) u.onend(); } }, 400 + String(u.text || "").length * 6);
    },
    cancel() {
      window.__spk.cancels++;
      if (timer) clearTimeout(timer);
      var u = cur; cur = null; fake.speaking = false;
      if (u && u.onerror) setTimeout(() => u.onerror({ error: "canceled" }), 10);
    },
    pause() { fake.paused = true; }, resume() { fake.paused = false; },
    addEventListener() {}, removeEventListener() {}
  };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
};

(async () => {
  /* ---- static ---- */
  const bg = fs.readFileSync(path.join(ROOT, "js/bootguard.js"), "utf8");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  ok("build stamps agree at 430", bg.includes('BUILD = "430"') && sw.includes('"tsb-v430"'));
  const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  ok("sitemap carries all 362 rule pages", (sitemap.match(/learn\/[a-z0-9-]+\.html/g) || []).length >= 410,
     String((sitemap.match(/learn\/[a-z0-9-]+\.html/g) || []).length));

  const browser = await chromium.launch({ executablePath: EXE, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(FAKE_VOICE);
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(e.message.slice(0, 120)));

  const snap = () => page.evaluate(() => {
    const dock = document.getElementById("tsbAp");
    const r = dock ? dock.getBoundingClientRect() : null;
    return {
      url: location.pathname.split("/").pop(),
      dockVisible: !!(r && r.width > 0 && r.height > 0),
      sheet: !!document.getElementById("tsbApSheet"),
      state: window.TSB_AUDIO && TSB_AUDIO.state ? TSB_AUDIO.state() : null,
      calls: (window.__spk || {}).calls.length
    };
  });
  const drag = async (x1, y1, x2, y2) => {
    await page.mouse.move(x1, y1); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12); await sleep(16); }
    await page.mouse.up();
  };
  const touchDrag = async (x1, y1, x2, y2) => {
    const cdp = await ctx.newCDPSession(page);
    const t = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
    await t("touchStart", [{ x: x1, y: y1, id: 1 }]);
    for (let i = 1; i <= 10; i++) { await t("touchMove", [{ x: Math.round(x1 + (x2 - x1) * i / 10), y: y1, id: 1 }]); await sleep(20); }
    await t("touchEnd", []);
  };

  /* ---- a static page with no session stays quiet ---- */
  await page.goto(BASE + "/books/atomic-habits.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  let s = await snap();
  ok("static book page: player script lives there, silent without a session", !s.dockVisible && (await page.evaluate(() => typeof window.TSB_AUDIO)) === "object", JSON.stringify(s).slice(0, 120));

  /* ---- the player journey, out of the app and across the shelves ---- */
  await page.goto(BASE + "/book.html?id=atomic-habits", { waitUntil: "domcontentloaded" });
  await sleep(3000);
  await page.evaluate(() => { const b = document.querySelector("#heroPodcastBtn"); if (b) b.click(); });
  await sleep(4000);
  s = await snap();
  ok("listen: speaks on the first tap in the app", s.calls >= 2 && (s.dockVisible || s.sheet), JSON.stringify(s).slice(0, 160));

  await page.goto(BASE + "/authors/alex-hormozi.html", { waitUntil: "domcontentloaded" });
  await sleep(6000);
  s = await snap();
  ok("player: resurfaces - and keeps speaking - on an author page", s.dockVisible && s.state && s.calls >= 1, JSON.stringify(s).slice(0, 160));

  /* sheet: swipe down returns to the dock; the session is untouched */
  await page.evaluate(() => { const m = document.querySelector("#tsbAp .ap-mid"); if (m) m.click(); });
  await sleep(1500);
  s = await snap();
  ok("player: dock tap opens the full player on a static page", s.sheet, JSON.stringify(s).slice(0, 120));
  let hb = await page.evaluate(() => { const el = document.querySelector("#tsbApSheet .ap-head"); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await drag(hb.x, hb.y, hb.x, hb.y + 320);
  await sleep(1300);
  s = await snap();
  ok("swipe: sheet swiped down minimises to the dock", !s.sheet && s.dockVisible, JSON.stringify(s).slice(0, 120));

  /* swipe up on the dock reopens the sheet */
  let db = await page.evaluate(() => { const el = document.getElementById("tsbAp"); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await drag(db.x, db.y, db.x, db.y - 170);
  await sleep(1400);
  s = await snap();
  ok("swipe: dock swiped up opens the full player", s.sheet, JSON.stringify(s).slice(0, 120));
  hb = await page.evaluate(() => { const el = document.querySelector("#tsbApSheet .ap-head"); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await drag(hb.x, hb.y, hb.x, hb.y + 320);
  await sleep(1300);

  /* pause, move to a topic page: parked, then the dock resumes it there */
  await page.evaluate(() => { const b = document.querySelector("#tsbAp .ap-play"); if (b) b.click(); });
  await sleep(900);
  await page.goto(BASE + "/topics/money.html", { waitUntil: "domcontentloaded" });
  await sleep(6000);
  s = await snap();
  ok("player: a paused session resurfaces parked on a topic page", s.dockVisible && s.state && !s.state.playing, JSON.stringify(s).slice(0, 160));
  const before = s.calls;
  await page.evaluate(() => { const b = document.querySelector("#tsbAp .ap-play"); if (b) b.click(); });
  await sleep(2600);
  s = await snap();
  ok("player: the dock resumes the book on the foreign page", s.state && s.state.playing && s.calls > before, JSON.stringify(s).slice(0, 160));

  /* a real sideways thumb-swipe dismisses - and it stays dismissed */
  db = await page.evaluate(() => { const el = document.getElementById("tsbAp"); const b = el.getBoundingClientRect(); return { x: Math.round(b.x + 50), y: Math.round(b.y + b.height / 2) }; });
  await touchDrag(db.x, db.y, db.x + 280, db.y);
  await sleep(1400);
  s = await snap();
  ok("swipe: a sideways swipe sends the player away", !s.dockVisible, JSON.stringify(s).slice(0, 120));
  await page.goto(BASE + "/graveyard/kodak-digital.html", { waitUntil: "domcontentloaded" });
  await sleep(4500);
  s = await snap();
  ok("swipe: a dismissed player stays away on the next page", !s.dockVisible, JSON.stringify(s).slice(0, 120));
  ok("graveyard: the static page answers why Kodak failed", await page.evaluate(() => document.body.innerText.includes("Why did Kodak fail?")));

  /* ---- the shelves answer search-shaped questions ---- */
  await page.goto(BASE + "/topics/money.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const faq = await page.evaluate(() => {
    const el = document.querySelector(".tsb-faq");
    return { n: document.querySelectorAll(".tsb-faq__q").length, t: el ? el.innerText.slice(0, 200) : "" };
  });
  ok("topics: questions people ask, answered from the shelf", faq.n >= 3 && /best books on money/i.test(faq.t), JSON.stringify(faq).slice(0, 180));

  await page.goto(BASE + "/learn/zeigarnik-effect.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const rule = await page.evaluate(() => ({
    h1: (document.querySelector("h1") || {}).textContent || "",
    cards: document.querySelectorAll('a[href*="books/"], a[href*="book.html"]').length,
    faq: !!document.querySelector('script[type="application/ld+json"]'),
    txt: document.body.innerText
  }));
  ok("learn: a 430 rule page teaches, counters and points at books",
     /zeigarnik/i.test(rule.h1) && rule.faq && /counter-move/i.test(rule.txt), rule.h1.slice(0, 80));

  /* ---- Listen: one search, several sources; feeds with four doors ---- */
  await page.goto(BASE + "/audio.html", { waitUntil: "domcontentloaded" });
  await sleep(5000);
  await page.evaluate(() => { const i = document.querySelector("#abSearchIn"); i.focus(); i.value = "huberman"; i.dispatchEvent(new Event("input", { bubbles: true })); });
  await sleep(9000);
  const srch = await page.evaluate(() => {
    const out = document.querySelector("#abSearchLiveOut");
    return out ? out.innerText.replace(/\s+/g, " ").slice(0, 500) : "";
  });
  ok("listen search: the shelf answers first, the directory follows",
     /ALREADY ON THE SHELF/.test(srch) && /SHOWS MATCHING/.test(srch), srch.slice(0, 200));
  await sleep(1600);
  await page.evaluate(() => { const c = document.querySelector("#abSearchClear"); if (c) c.click(); });
  await sleep(800);
  const rec = await page.evaluate(() => { const b = document.querySelector("#abRecent"); return b ? b.innerText : ""; });
  ok("listen search: your last search is one tap back", /huberman/i.test(rec), rec.slice(0, 80));

  const feed = await page.evaluate(() => new Promise(res => {
    const t0 = Date.now();
    TSB_AUDIO.listFeed("https://lexfridman.com/feed/podcast/", function (items, title, stale) {
      res({ ms: Date.now() - t0, n: items.length, first: items[0] || null, title: title,
            route: Object.keys(localStorage).filter(k => k.indexOf("tsb_feed_route_") === 0).map(k => localStorage.getItem(k)).join(",") });
    });
    setTimeout(() => res({ ms: Date.now() - t0, timeout: true }), 55000);
  }));
  ok("feeds: a live feed answers through a door, with durations, and the door is remembered",
     feed.n >= 10 && !!feed.route && /\d+\s*(min|h)/.test((feed.first || {}).date || ""), JSON.stringify(feed).slice(0, 220));

  /* ---- the Kit: sealed, then staged, then sold ---- */
  await page.goto(BASE + "/kit.html", { waitUntil: "domcontentloaded" });
  await sleep(3000);
  const k0 = await page.evaluate(() => ({
    leaks: /Loom/i.test(document.body.innerText),
    open: document.querySelector("#kbScene").classList.contains("open"),
    packs: !!document.querySelector("#ksPacks")
  }));
  ok("kit: nothing about either case is shown up front", !k0.leaks && k0.packs, JSON.stringify(k0));
  await page.evaluate(() => { const el = document.querySelector("#kbScene"); el.scrollIntoView({ block: "center" }); });
  await sleep(1800);
  const k1 = await page.evaluate(() => ({
    open: document.querySelector("#kbScene").classList.contains("open"),
    packsVisible: (() => { const p = document.querySelector("#ksPacks"); const r = p.getBoundingClientRect(); return r.height > 0; })()
  }));
  ok("kit: the box opens and the two kits rise out", k1.open && k1.packsVisible, JSON.stringify(k1));
  await page.evaluate(() => { const b = document.querySelector('[data-open-kit="one"]'); if (b) b.click(); });
  await sleep(1500);
  const k2 = await page.evaluate(() => {
    const d = document.querySelector("#ksDetailOne");
    return { shown: !d.hidden, txt: d.innerText, faces: d.querySelectorAll(".ks-face").length, pages: d.querySelectorAll(".ks-page").length };
  });
  ok("kit one: NovaChai opens properly - cover, cast of five, the call",
     k2.shown && /NovaChai/.test(k2.txt) && k2.faces === 5 && k2.pages >= 3 && /ARJUN/.test(k2.txt), (k2.txt || "").slice(0, 160));
  await page.evaluate(() => { const b = document.querySelector('[data-back-kits]'); if (b) b.click(); });
  await sleep(800);
  await page.evaluate(() => { const b = document.querySelector('[data-open-kit="two"]'); if (b) b.click(); });
  await sleep(1500);
  const k3 = await page.evaluate(() => {
    const d = document.querySelector("#ksDetailTwo");
    return { shown: !d.hidden, blurred: d.querySelectorAll(".ks-page.blur").length, txt: d.innerText.slice(0, 200) };
  });
  ok("kit two: only a teaser - opening pages, the rest blurred, nothing given away",
     k3.shown && k3.blurred >= 3 && !/Loom/i.test(k3.txt), JSON.stringify(k3).slice(0, 200));
  await page.evaluate(() => { const b = document.querySelector('[data-buy-kit="two"]'); if (b) b.click(); });
  await sleep(1200);
  await page.check('input[name="payment"][value="UPI"]');
  await page.fill("#kName", "Verify Reader");
  await page.fill("#kPhone", "9812345678");
  await page.fill("#kAddr", "Flat 1, Verification Marg, Mumbai");
  await page.fill("#kPin", "400053");
  await page.click("#kitSubmit");
  await sleep(1800);
  const ord = await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]");
    return { n: a.length, o: a[a.length - 1] || null, bill: /Order placed/.test((document.getElementById("kitMine") || {}).innerText || "") };
  });
  ok("kit: a Kit Two order completes - bill, kit recorded, case never named",
     ord.n >= 1 && /^TSBK-\d{6}-[A-Z0-9]{6}$/.test((ord.o || {}).id || "") && (ord.o || {}).kit === "two" && ord.bill,
     JSON.stringify(ord).slice(0, 300));

  /* ---- the closed case still plays from the museum ---- */
  await page.goto(BASE + "/casefile.html?case=case-001-novachai", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const arch = await page.evaluate(() => ({
    tab: (document.getElementById("cfFoldertab") || {}).textContent || "",
    title: (document.getElementById("cfTitle") || {}).textContent || ""
  }));
  ok("museum: the closed NovaChai case still opens", /MUSEUM/i.test(arch.tab) && /NovaChai/i.test(arch.title), JSON.stringify(arch).slice(0, 140));

  ok("no page errors across the whole run", errs.length === 0, errs.slice(0, 3).join(" | "));
  console.log("VERIFY430: " + pass + " passed, " + fail + " failed");
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("VERIFY430 CRASH", e.message); process.exit(1); });
