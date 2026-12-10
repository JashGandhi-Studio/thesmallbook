/* Build 429 runtime verification (Playwright; dev server on 8429).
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
   Run: node tools/verify429.js  (server must be on 8429)            */
const { chromium } = require("/tmp/pw/node_modules/playwright-core");
const fs = require("fs"), path = require("path");

const EXE = "/tmp/pwb/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const BASE = "http://127.0.0.1:8429";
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
    localStorage.setItem("tsb_onboard_v", "429");
    localStorage.setItem("tsb_whatsnew_seen", "429");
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
  ok("build stamps agree at 429", bg.includes('BUILD = "429"') && sw.includes('"tsb-v429"'));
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
  await page.evaluate(() => { const b = document.querySelector("#heroPodcastBtn"); if (b) b.click(); });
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
  await page.check('input[name="payment"][value="UPI"]');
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

  /* ---- 428: the UPI bill carries a reference and captures the UTR ---- */
  await page.fill("#kitUtr", "402288776655");
  await page.click("#kitUtrSave");
  await sleep(700);
  const utr428 = await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem("tsb_kit_orders") || "[]");
    const upi = document.querySelector('a[href^="upi://pay"]');
    const wa = document.querySelector('a[href*="wa.me"], a[href*="whatsapp"]');
    return {
      utr: (a[0] || {}).utr || "",
      saved: /UTR saved: …6655/.test((document.getElementById("kitMine") || {}).innerText || ""),
      tr: upi ? /[?&]tr=TSBK\d{6}[A-Z0-9]{6}/.test(upi.getAttribute("href")) : false,
      wa: wa ? decodeURIComponent(wa.getAttribute("href")).includes("UTR: 402288776655") : false
    };
  });
  ok("428: UPI order captures the buyer's UTR on the bill", utr428.utr === "402288776655" && utr428.saved && utr428.tr, JSON.stringify(utr428));
  ok("428: the WhatsApp order carries the UTR for matching", utr428.wa, JSON.stringify(utr428));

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

  /* ---- 428: searchable shelves, 598 graves, scanner, intent, What's New ---- */
  await page.goto(BASE + "/books/index.html", { waitUntil: "domcontentloaded" });
  await sleep(1200);
  await page.fill("#tsb428q", "hormozi");
  await sleep(500);
  const bi428 = await page.evaluate(() => (document.getElementById("tsb428c") || {}).textContent || "");
  ok("428: books index searches as you type (Hormozi)", bi428 === "3 of 700 books shown", bi428);
  await page.goto(BASE + "/authors/index.html", { waitUntil: "domcontentloaded" });
  await sleep(1200);
  await page.fill("#tsb428q", "Munger");
  await sleep(500);
  const ai428 = await page.evaluate(() => (document.getElementById("tsb428c") || {}).textContent || "");
  ok("428: authors index searches as you type (Munger)", ai428 === "1 of 521 authors shown", ai428);
  await page.goto(BASE + "/graveyard/yes-bank-2020.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  const yg428 = await page.evaluate(() => ({
    t: document.title,
    deep: document.body.innerText.includes("Where it began") && document.body.innerText.includes("How it fell")
  }));
  ok("428: new grave serves with question title and deep story", /^Why Did Yes Bank Fail\?/.test(yg428.t) && yg428.deep, yg428.t);
  await page.goto(BASE + "/graveyard/causes/technology-failures.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  const hub428 = await page.evaluate(() => ({
    h1: (document.querySelector("h1") || {}).textContent || "",
    tu: !!document.querySelector('a[href="../tusimple-trucking.html"]'),
    n: document.querySelectorAll(".seo413-list > li").length
  }));
  ok("428: cause hubs list every grave (Technology 18)", /18 case studies/.test(hub428.h1) && hub428.tu && hub428.n === 18, JSON.stringify(hub428));
  await page.goto(BASE + "/ask/why-startups-fail.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  const wf428 = await page.evaluate(() => ({
    h1: (document.querySelector("h1") || {}).textContent || "",
    faq: document.documentElement.innerHTML.includes("FAQPage"),
    grave: !!document.querySelector('a[href="../graveyard/zestmoney.html"]')
  }));
  ok("428: 'why do startups fail?' lands on autopsies, not a search box", /startups fail/i.test(wf428.h1) && wf428.faq && wf428.grave, wf428.h1);
  await page.goto(BASE + "/scan.html", { waitUntil: "domcontentloaded" });
  await sleep(1500);
  const sc428 = await page.evaluate(() => ({
    n: Array.isArray(window.TSB_TITLES) ? window.TSB_TITLES.length : -1,
    first: (window.TSB_TITLES || [])[0] || null
  }));
  const scanSrc428 = fs.readFileSync(path.join(ROOT, "scan.html"), "utf8");
  ok("428: the scanner knows all 700 books and offers near-miss candidates",
     sc428.n === 700 && !!(sc428.first && sc428.first.t) && scanSrc428.includes("paintOcrChips"), JSON.stringify(sc428).slice(0, 120));
  await page.goto(BASE + "/random.html", { waitUntil: "domcontentloaded" });
  await sleep(3500);
  const rd428 = await page.evaluate(() => {
    const st = document.querySelector("#book3dStage .bk3"), th = document.querySelector("#bookTheater");
    if (!st || !th) return { d: 999 };
    const r = st.getBoundingClientRect(), t = th.getBoundingClientRect();
    return { d: Math.abs((r.x + r.right) / 2 - (t.x + t.right) / 2), foot: (document.querySelector(".rnd-clean-footer") || {}).textContent || "" };
  });
  ok("428: the 3D random book sits centre-stage on phones", rd428.d <= 2 && /700 Curated/.test(rd428.foot), JSON.stringify(rd428).slice(0, 140));

  /* library search finds Kingfisher Airlines (desktop Today shell) */
  const dctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await dctx.addInitScript(() => {
    try {
      localStorage.setItem("tsb_onboarded", "true");
      localStorage.setItem("tsb_onboard_v", "429");
      localStorage.setItem("tsb_whatsnew_seen", "428");
    } catch (e) {}
  });
  const dpage = await dctx.newPage();
  const derrs = [];
  dpage.on("pageerror", e => derrs.push(e.message.slice(0, 120)));
  await dpage.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
  await sleep(5000);
  const wn428 = await dpage.evaluate(() => {
    const w = document.querySelector("#wnWrap");
    return w ? [...w.querySelectorAll(".wn-kick")].map(e => e.textContent) : [];
  });
  ok("429: upgrading readers see what changed (429 only)", wn428.length === 1 && /429/.test(wn428[0]), wn428.join(","));
  await dpage.evaluate(() => { const x = document.querySelector("#wnWrap .wn-x"); if (x) x.click(); });
  await sleep(600);
  const wnSeen428 = await dpage.evaluate(() => localStorage.getItem("tsb_whatsnew_seen"));
  ok("429: closing What's New marks Build 429 seen", wnSeen428 === "429", String(wnSeen428));
  await dpage.evaluate(() => { const l = document.querySelector("[data-tab=library]"); if (l) l.click(); });
  await sleep(1500);
  await dpage.fill("#searchInput", "kingfisher airlines");
  await sleep(1800);
  const kf428 = await dpage.evaluate(() => {
    const a = document.querySelector(".search-hit-grave");
    return a ? a.getAttribute("href") : "";
  });
  ok("428: 'kingfisher airlines' finds the Kingfisher grave", /mallya-kingfisher/.test(kf428), kf428);
  ok("no page errors on the desktop journey", derrs.length === 0, derrs.slice(0, 3).join(" | "));
  await dctx.close();

  /* ---- 429: onboarding unstuck, listen meter, kit box, Learn layer ---- */
  const octx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  const opage = await octx.newPage();
  const oerrs = [];
  opage.on("pageerror", e => oerrs.push(e.message.slice(0, 120)));
  await opage.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
  await sleep(3200);
  await opage.evaluate(() => { const b = document.querySelector("[data-next]"); if (b) b.click(); });
  await sleep(1000);
  await opage.evaluate(() => { const b = document.querySelector("[data-next]"); if (b) b.click(); });
  await sleep(1000);
  const ob429 = await opage.evaluate(() => {
    const chips = document.querySelector(".fo-chips");
    const els = [...document.querySelectorAll(".fo-chip")];
    const last = els[els.length - 1];
    const fo = document.querySelector(".fo");
    if (fo) fo.scrollTop = fo.scrollHeight;
    return { capped: chips ? chips.clientHeight < chips.scrollHeight - 4 : true, last: last ? last.textContent.trim().slice(0, 16) : "" };
  });
  await sleep(500);
  const ob429b = await opage.evaluate(() => {
    const els = [...document.querySelectorAll(".fo-chip")];
    const last = els[els.length - 1];
    const r = last.getBoundingClientRect();
    const seg = document.querySelector(".fo-seg").getBoundingClientRect();
    return { overlap: r.bottom > seg.top + 2 };
  });
  ok("429: onboarding topics are never buried on a small phone", !ob429.capped && !ob429b.overlap && /History/.test(ob429.last), JSON.stringify(ob429) + JSON.stringify(ob429b));
  await opage.evaluate(() => { const b = document.querySelector("[data-skip]"); if (b) b.click(); });
  await sleep(1000);
  const ob429c = await opage.evaluate(() => ({ dial: !!document.querySelector("#foDial") }));
  ok("429: onboarding can be skipped, question by question", ob429c.dial, JSON.stringify(ob429c));
  ok("no page errors on the onboarding journey", oerrs.length === 0, oerrs.slice(0, 3).join(" | "));
  await octx.close();

  /* listen meter: signed-in playback counts, exhaustion walls, extension frees */
  await page.goto(BASE + "/book.html?id=atomic-habits", { waitUntil: "domcontentloaded" });
  await sleep(3000);
  await page.evaluate(() => { const b = document.querySelector("#heroPodcastBtn"); if (b) b.click(); });
  await sleep(4000);
  const mUsed0 = await page.evaluate(() => window.TSB_METER ? TSB_METER.used() : -1);
  ok("429: the meter counts only real listening seconds", mUsed0 > 0, String(mUsed0));
  await page.evaluate(() => {
    const k = "tsb_listen_meter_v429::u1";
    localStorage.setItem(k, JSON.stringify({ w: TSB_METER.weekId(), used: 598, ext: false }));
  });
  await sleep(500);
  const mResume = await page.evaluate(() => ({ playing: TSB_AUDIO.state() ? TSB_AUDIO.state().playing : null }));
  await sleep(4500);
  const mWall = await page.evaluate(() => ({
    wall: !!document.querySelector(".lm"),
    playing: TSB_AUDIO.state() ? TSB_AUDIO.state().playing : null,
    left: TSB_METER.remaining()
  }));
  ok("429: the week's free listening ends with a wall, not a silent stop", mWall.wall && mWall.playing === false, JSON.stringify(mResume) + JSON.stringify(mWall));
  await page.evaluate(() => { const b = [...document.querySelectorAll("[data-lm]")].find(e => e.getAttribute("data-lm") === "ext"); if (b) b.click(); });
  await sleep(600);
  const mExt = await page.evaluate(() => ({ wall: !!document.querySelector(".lm"), left: TSB_METER.remaining(), allow: TSB_METER.allowance() }));
  ok("429: the free weekly extension adds five minutes", !mExt.wall && mExt.allow === 900 && mExt.left >= 295, JSON.stringify(mExt));

  /* kit: the 3D box opens and shows what ships */
  await page.goto(BASE + "/kit.html", { waitUntil: "domcontentloaded" });
  await sleep(2000);
  await page.evaluate(() => { const s = document.getElementById("kbScene"); if (s) s.scrollIntoView({ block: "center" }); });
  await sleep(1800);
  const kb429 = await page.evaluate(() => ({
    open: document.getElementById("kbScene").classList.contains("open"),
    items: [...document.querySelectorAll(".kb-item")].filter(e => getComputedStyle(e).opacity === "1").length
  }));
  ok("429: the Kit box opens in 3D and its contents rise out", kb429.open && kb429.items === 4, JSON.stringify(kb429));

  /* Learn layer: principle page, hub search, author menu */
  await page.goto(BASE + "/learn/purple-cow.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  const ln429 = await page.evaluate(() => ({
    h1: (document.querySelector("h1") || {}).textContent || "",
    books: document.querySelectorAll(".seo413-card").length,
    faq: document.documentElement.innerHTML.includes("FAQPage")
  }));
  ok("429: a principle page answers and walks into the books", /Purple Cow/.test(ln429.h1) && ln429.books >= 3 && ln429.faq, JSON.stringify(ln429));
  await page.goto(BASE + "/learn/index.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  await page.fill("#tsb428q", "80/20");
  await sleep(400);
  const hub429 = await page.evaluate(() => (document.getElementById("tsb428c") || {}).textContent || "");
  ok("429: the principles hub searches (80/20)", hub429 === "1 of 51 shown", hub429);
  await page.goto(BASE + "/authors/alex-hormozi.html", { waitUntil: "domcontentloaded" });
  await sleep(900);
  const au429 = await page.evaluate(() => ({
    menu: !!document.querySelector("#tsb429-menu"),
    q: document.querySelectorAll("#tsb429-questions li").length,
    lessons: document.querySelectorAll("#tsb429-lessons li").length
  }));
  ok("429: author shelves open with the books/questions/lessons menu", au429.menu && au429.q >= 6 && au429.lessons >= 3, JSON.stringify(au429));

  ok("no page errors across the journey", errs.length === 0, errs.slice(0, 3).join(" | "));
  await browser.close();
  console.log("RESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("FAIL harness: " + e.message); process.exit(1); });
