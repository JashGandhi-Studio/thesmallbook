/* Build 427 runtime verification (Playwright; dev server on 8427).
   What 425 promises, checked the way the founder reported it broken:
   - Listen speaks at once (no voice-model wall), keeps speaking as
     you move around the app, pauses honestly, and the dock's play
     button RESUMES after a pause-and-move (the dead button bug).
   - Case 002 (Who Killed Loom & Lark?) is the live case; NovaChai
     rests in the museum, still playable.
   - The Kit sells Case 002 in the app's film clothes and an order
     still completes; the player rides on kit/random/scan too.
   - Founder signals: image sitemap serves, About is wired for the
     LinkedIn URL the moment config carries it.
   Headless Chromium has no voices, so a working phone voice is
   simulated (speak/onstart/onend/cancel) - the app logic under test
   is the real thing.
   Run: node tools/verify427.js  (server must be on 8427)            */
const { chromium } = require("/tmp/pw/node_modules/playwright-core");
const fs = require("fs"), path = require("path");

const EXE = "/tmp/pwb/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const BASE = "http://127.0.0.1:8427";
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
    localStorage.setItem("tsb_theme", JSON.stringify("light"));
    localStorage.setItem("tsb_lang", JSON.stringify("en"));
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
  ok("build stamps agree at 427", bg.includes('BUILD = "427"') && sw.includes('"tsb-v427"'));
  const sitemap = fs.readFileSync(path.join(ROOT, "sitemap-images.xml"), "utf8");
  ok("image sitemap carries the founder photo and 600+ covers",
     sitemap.includes("assets/jash-gandhi.jpg") && (sitemap.match(/<image:image>/g) || []).length >= 660,
     String((sitemap.match(/<image:image>/g) || []).length));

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
      modal: !!document.querySelector("[data-vm-phone]"),
      state: window.TSB_AUDIO && TSB_AUDIO.state ? TSB_AUDIO.state() : null,
      calls: (window.__spk || {}).calls.length
    };
  });

  /* ---- the player journey the founder actually takes ---- */
  await page.goto(BASE + "/book.html?id=atomic-habits", { waitUntil: "domcontentloaded" });
  await sleep(3000);
  await page.evaluate(() => { const b = [...document.querySelectorAll("button,a")].find(e => /^Listen/.test((e.textContent || "").trim())); if (b) b.click(); });
  await sleep(4000);
  let s = await snap();
  ok("listen: speaks on the first tap, no voice-model wall", s.calls >= 2 && !s.modal, JSON.stringify(s).slice(0, 160));

  await page.evaluate(() => { const x = document.querySelector(".ap-x"); if (x) x.click(); });
  await sleep(900);
  s = await snap();
  ok("listen: closing the player room leaves the dock", s.dockVisible, JSON.stringify(s).slice(0, 120));

  await page.evaluate(() => { location.href = "index.html"; });
  await sleep(4500);
  s = await snap();
  ok("player: keeps speaking on the home page", s.dockVisible && s.state && s.state.playing && s.calls >= 1, JSON.stringify(s).slice(0, 160));

  await page.evaluate(() => { const b = document.querySelector("#tsbAp .ap-play"); if (b) b.click(); });
  await sleep(800);
  await page.evaluate(() => { location.href = "you.html"; });
  await sleep(4000);
  s = await snap();
  ok("player: a paused book stays paused (and docked) after moving", s.dockVisible && s.state && !s.state.playing && s.calls === 0, JSON.stringify(s).slice(0, 160));

  await page.evaluate(() => { const b = document.querySelector("#tsbAp .ap-play"); if (b) b.click(); });
  await sleep(2600);
  s = await snap();
  ok("player: the dock play button resumes after pause-and-move (dead-button bug)", s.state && s.state.playing && s.calls >= 1, JSON.stringify(s).slice(0, 160));

  /* ---- Case 002 live, Case 001 in the museum ---- */
  await page.goto(BASE + "/casefile.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const cf = await page.evaluate(() => ({
    no: (document.getElementById("cfNo") || {}).textContent || "",
    docs: document.querySelectorAll(".cf-doc, [data-doc], .cf-tab").length,
    txt: document.body.innerText.slice(0, 400)
  }));
  ok("casefile: Case 002 is the open case", /002/.test(cf.no) && /Loom|Lark/i.test(cf.txt), cf.no);

  await page.goto(BASE + "/graveyard.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const gy = await page.evaluate(() => {
    const list = document.getElementById("cfMuseumList");
    return {
      visible: document.body.innerText,
      museum: list ? list.textContent : "",
      museumHref: list && list.querySelector("a") ? list.querySelector("a").getAttribute("href") : ""
    };
  });
  ok("graveyard: banner sells Case 002, museum keeps NovaChai",
     /Loom/i.test(gy.visible) && /NovaChai/i.test(gy.museum) && /case=case-001-novachai/.test(gy.museumHref),
     gy.museumHref + " | " + gy.visible.slice(0, 100).replace(/\n/g, " "));
  await page.goto(BASE + "/" + (gy.museumHref || "casefile.html?case=case-001-novachai"), { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const arch = await page.evaluate(() => ({
    no: (document.getElementById("cfNo") || {}).textContent || "",
    tab: (document.getElementById("cfFoldertab") || {}).textContent || "",
    title: (document.getElementById("cfTitle") || {}).textContent || ""
  }));
  ok("museum: the closed NovaChai case still opens and plays",
     /MUSEUM/i.test(arch.tab) && /NovaChai/i.test(arch.title), JSON.stringify(arch).slice(0, 160));

  /* ---- kit: app clothes, Case 002, order completes ---- */
  await page.goto(BASE + "/kit.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const kit = await page.evaluate(() => ({
    film: document.documentElement.className,
    txt: document.body.innerText.slice(0, 300),
    total: (document.getElementById("kitTotal") || {}).textContent || ""
  }));
  ok("kit: wears the app film skin and sells Case 002",
     /film/.test(kit.film) && /Loom/i.test(kit.txt) && kit.total.includes("129"), JSON.stringify(kit).slice(0, 200));
  await page.fill("#kName", "Verify Reader");
  await page.fill("#kPhone", "9812345678");
  await page.fill("#kAddr", "Flat 1, Verification Marg, Mumbai");
  await page.fill("#kPin", "400053");
  await page.click("#kitSubmit");
  await sleep(1600);
  const ord = await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]");
    return { n: a.length, o: a[0] || null, bill: /Order placed/.test((document.getElementById("kitMine") || {}).innerText || "") };
  });
  ok("kit: a Case 002 order completes with bill", ord.n === 1 && /^TSBK-\d{6}-[A-Z0-9]{6}$/.test((ord.o || {}).id || "") && ord.bill, JSON.stringify(ord.o).slice(0, 140));

  /* ---- 426 carried goods: the enlarged library ---- */
  await page.goto(BASE + "/book.html?id=cosmos", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  const bookCount = await page.evaluate(() => {
    try { return (window.BOOKS || []).length; } catch (e) { return 0; }
  });
  await page.goto(BASE + "/books/cosmos.html", { waitUntil: "domcontentloaded" });
  await sleep(1200);
  const seo = await page.evaluate(() => ({
    layer: !!document.querySelector('link[href*="css/seo.css"]'),
    h1: (document.querySelector("h1") || {}).textContent || "",
    fonts: document.documentElement.outerHTML.includes("Newsreader")
  }));
  ok("426: new book SEO page wears the film layer", seo.layer && /Cosmos/.test(seo.h1) && seo.fonts, JSON.stringify(seo).slice(0, 140));
  ok("426: the library itself grew to 700 books", bookCount === 700 || /700/.test(await page.title()), String(bookCount));
  await page.goto(BASE + "/authors/carl-sagan.html", { waitUntil: "domcontentloaded" });
  await sleep(1000);
  const au = await page.evaluate(() => (document.querySelector("h1") || {}).textContent || "");
  ok("426: new author shelf serves (Carl Sagan)", /Carl Sagan/.test(au), au.slice(0, 60));
  await page.goto(BASE + "/graveyard/wilko-uk.html", { waitUntil: "domcontentloaded" });
  await sleep(1000);
  const gv = await page.evaluate(() => (document.querySelector("h1") || {}).textContent || "");
  ok("426: new grave case study serves (Wilko)", /Wilko/.test(gv), gv.slice(0, 60));


  /* ---- 427: graves searchable, deep roots readable, founder plugged in ---- */
  await page.goto(BASE + "/graveyard/quibi-flop.html", { waitUntil: "domcontentloaded" });
  await sleep(1200);
  const deep427 = await page.evaluate(() => document.body.innerText.includes("Where it began") && document.body.innerText.includes("How it fell"));
  ok("427: grave pages carry the deep story in the page itself", deep427);
  await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
  await sleep(2500);
  await page.evaluate(() => {
    const si = document.getElementById("searchInput");
    si.scrollIntoView({ block: "center" });
    si.focus();
    si.value = "northvolt";
    si.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await sleep(2200);
  const gs427 = await page.evaluate(() => ({
    chip: !!document.querySelector(".gv-chip"),
    href: (document.querySelector(".gv-chip") || {}).getAttribute ? document.querySelector(".gv-chip").getAttribute("href") : ""
  }));
  ok("427: typing a failure's name finds its grave", gs427.chip && /northvolt/.test(gs427.href), gs427.href);
  const li427 = fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8").includes("linkedin.com/in/meetjashgandhi");
  ok("427: the founder's LinkedIn is plugged into config", li427);

  ok("no page errors across the journey", errs.length === 0, errs.slice(0, 3).join(" | "));
  await browser.close();
  console.log("RESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("FAIL harness: " + e.message); process.exit(1); });
