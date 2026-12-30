/* ============================================================
   THESMALLBOOK · localized book editions (v438 · traffic engine)
   ------------------------------------------------------------
   Builds indexable pages for every translated edition:
     /book/<slug>/<code>/index.html
   - 23 stored languages x 705 translated books  = 16,215 pages
   - Hinglish (Roman Hindi from the Hindi edition) x 705 = 705
   Each page has:
     - 400+ words: real translated summary + translated lesson list
     - interactive 5-step checklist saved on the device
     - localized <title>, <h1>, description, FAQ
     - full hreflang alternate set on every edition
     - JSON-LD: Book + Article + BreadcrumbList + FAQPage
     - internal links: language switcher, related books, author, topic
   Run: node tools/pseo/build-locales.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const LOCALES = require("./locale-data");
const { ROOT, BASE, esc, clip, head, foot, bookUrl, graveUrl } = L;
const { parseLangPage } = require("./build-books");

/* ---------- Devanagari -> Latin (Hinglish) ---------- */
const CONS = { "क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"ng","च":"ch","छ":"chh","ज":"j","झ":"jh","ञ":"n","ट":"t","ठ":"th","ड":"d","ढ":"dh","ण":"n","त":"t","थ":"th","द":"d","ध":"dh","न":"n","प":"p","फ":"ph","ब":"b","भ":"bh","म":"m","य":"y","र":"r","ल":"l","व":"v","श":"sh","ष":"sh","स":"s","ह":"h","क़":"q","ख़":"kh","ग़":"g","ज़":"z","ड़":"r","ढ़":"rh","फ़":"f","य़":"y","ज्ञ":"gy","त्र":"tr","क्ष":"ks","श्र":"shr" };
const VOW = { "अ":"a","आ":"aa","इ":"i","ई":"ee","उ":"u","ऊ":"oo","ऋ":"ri","ए":"e","ऐ":"ai","ओ":"o","औ":"au" };
const MATRA = { "ा":"aa","ि":"i","ी":"ee","ु":"u","ू":"oo","ृ":"ri","े":"e","ै":"ai","ो":"o","ौ":"au" };
function translit(s) {
  const a = Array.from(String(s || ""));
  let out = "";
  for (let i = 0; i < a.length; i++) {
    const ch = a[i];
    if (ch === "्") continue;
    if (CONS[ch]) {
      out += CONS[ch];
      const nx = a[i + 1];
      if (MATRA[nx]) { out += MATRA[nx]; i++; if (a[i + 1] === "ं" || a[i + 1] === "ँ") { out += "n"; i++; } }
      else if (nx === "ं" || nx === "ँ") { out += "an"; i++; }
      else if (nx === "्") { i++; if (a[i + 1] === "ं" || a[i + 1] === "ँ") { out += "n"; i++; } }
      else if (nx && CONS[nx]) { out += "a"; }
      else if (nx && /[A-Za-z]/.test(nx)) { out += "a"; }
      continue;
    }
    if (VOW[ch]) {
      out += VOW[ch];
      if (a[i + 1] === "ं" || a[i + 1] === "ँ") { out += "n"; i++; }
      continue;
    }
    if (MATRA[ch]) { out += MATRA[ch]; continue; }
    if (ch === "ं" || ch === "ँ") { out += "n"; continue; }
    if (ch === "ः") { out += "h"; continue; }
    if (ch === "।" || ch === "॥") { out += "."; continue; }
    out += ch;
  }
  return out.replace(/aa+/g, "aa").replace(/a\b/g, "a").replace(/[ \t]+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
}
function translitParsed(p) {
  const o = {};
  for (const k of Object.keys(p)) {
    if (Array.isArray(p[k])) o[k] = p[k].map(translit);
    else o[k] = translit(p[k]);
  }
  return o;
}

function plain(s) {
  return String(s == null ? "" : s).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}
function wordCount(html) {
  const txt = plain(html);
  const base = txt.split(/\s+/).filter(Boolean).length;
  const cjk = (txt.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
  const thai = (txt.match(/[\u0e00-\u0e7f]/g) || []).length;
  return base + Math.round(cjk / 2) + Math.round(thai / 3);
}
function sameCategory(b, all) {
  const same = all.filter((x) => x.id !== b.id && x.category === b.category);
  const out = same.slice(0, 3);
  if (out.length < 3) for (const x of all) { if (out.length >= 3) break; if (x.id !== b.id && !out.some((o) => o.id === x.id)) out.push(x); }
  return out;
}
function faqFor(b, lang, parsed) {
  const tagline = plain(parsed.tagline || "");
  const first = plain((parsed.paras || [])[0] || b.oneLiner || b.tagline || "");
  const lessons = (parsed.lessons && parsed.lessons.length ? parsed.lessons : b.lessons.map((l) => l.title)).map(plain);
  return [
    { q: lang.qWhat, a: (tagline + " " + first).trim() },
    { q: lang.qLessons, a: lessons.slice(0, 9).join(" · ") },
    { q: lang.qWho, a: b.author + " · " + (b.year || "") },
    { q: lang.qHow, a: lang.guide + " " + lang.more }
  ];
}

function editionPage(b, lang, parsed, all, avail) {
  const url = BASE + "book/" + b.id + "/" + lang.code + "/";
  const langTag = lang.hreflang || lang.code;
  const cover = "/" + b.cover;
  const n = parsed.lessons.length || b.lessons.length;
  const locTitle = lang.code === "hinglish"
    ? b.title + " Summary in Hinglish (Roman Hindi) · " + n + " Lessons | TheSmallBook"
    : ((parsed.title || (b.title + " Summary in " + lang.name + " | TheSmallBook")).replace(/\s*\|\s*TheSmallBook\s*$/i, "") + " | TheSmallBook");
  const desc = clip(lang.code === "hinglish"
    ? b.title + " by " + b.author + " — Hinglish summary: " + plain(parsed.tagline || b.oneLiner || "")
    : (parsed.desc || (b.title + " by " + b.author + " — " + lang.name + " summary: " + (b.oneLiner || ""))), 158);
  const h1 = parsed.h1 || (b.title + " — " + lang.native);
  const meta = parsed.meta || (b.author + " · " + (b.year || "") + " · " + lang.native);
  const altList = [{ hreflang: "en", href: bookUrl(b.id) }, { hreflang: "x-default", href: bookUrl(b.id) }]
    .concat(avail.map((x) => ({ hreflang: x.hreflang || x.code, href: BASE + "book/" + b.id + "/" + x.code + "/" })));
  const faq = faqFor(b, lang, parsed);
  const lessonTitles = (parsed.lessons && parsed.lessons.length ? parsed.lessons : b.lessons.map((l) => esc(l.title)));
  const tagline = parsed.tagline || "";
  const paras = (parsed.paras || []).filter(Boolean);
  const related = sameCategory(b, all);
  const topicSlug = L.topicFor(b);
  const authorFile = L.slugTitle(String(b.author || "").split("&")[0].split(",")[0]);
  const wordGuess = 380;
  const jsonld = [];
  jsonld.push({
    "@context": "https://schema.org", "@type": "Book", name: b.title,
    author: { "@type": "Person", name: b.author }, datePublished: String(b.year || ""),
    inLanguage: langTag, url, image: BASE + b.cover, description: plain(tagline) || b.oneLiner || "",
    bookFormat: "https://schema.org/EBook", isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "TheSmallBook", url: BASE }
  });
  jsonld.push(L.ldArticle({ headline: plain(h1), desc, url, lang: langTag, image: BASE + b.cover, wordCount: wordGuess }));
  jsonld.push(L.ldBreadcrumb([
    { name: "Home", url: BASE }, { name: "Books", url: BASE + "books/" },
    { name: b.title, url: bookUrl(b.id) }, { name: lang.name, url }
  ]));
  jsonld.push(L.ldFaq(faq));

  const h = [];
  h.push(head({
    title: locTitle, desc, canonical: url, lang: lang.code === "hinglish" ? "hi-Latn" : lang.code,
    dir: lang.dir, depth: 3, robots: "noindex,follow,max-image-preview:large,max-snippet:-1",
    alternates: altList, jsonld, image: BASE + "assets/og-image.png"
  }));
  h.push('<nav class="seocrumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/books/">Books</a> › <a href="' + bookUrl(b.id) + '">' + esc(b.title) + '</a> › ' + esc(lang.name) + '</nav>');
  h.push('<header class="pseo-hero"><img class="pseo-hero__cover" src="' + cover + '" alt="' + esc(b.title) + ' book cover" width="180" height="270" fetchpriority="high" decoding="async"><div>');
  h.push('<p class="pseo-kicker">' + esc(lang.native) + ' · ' + esc(lang.name) + ' · ' + n + '</p>');
  h.push('<h1 class="pseo-h1">' + h1 + '</h1>');
  h.push('<p class="pseo-sub">' + meta + '</p>');
  h.push('<div class="pseo-actions"><a class="pseo-cta" href="/book.html?id=' + b.id + '" data-lang-open="' + lang.code + '">' + esc(lang.open) + '</a><a class="pseo-cta pseo-cta--ghost pseo-cta--sm" href="' + bookUrl(b.id) + '">' + esc(lang.master) + '</a></div>');
  h.push('</div></header>');

  /* 1. big idea (translated text) */
  h.push('<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + esc(lang.big) + '</p><h2>' + h1 + '</h2>');
  if (tagline) h.push('<p class="pseo-sub" style="font-size:17px">' + tagline + '</p>');
  paras.slice(0, 3).forEach((p) => h.push('<p>' + p + '</p>'));
  if (!paras.length) h.push('<p>' + esc(b.oneLiner || b.tagline || "") + '</p>');
  h.push('</section>');

  /* 2. key lessons */
  h.push('<section class="pseo-block" id="lessons"><p class="pseo-eyebrow">' + esc(lang.lessons) + '</p><h2>' + esc(lang.lessons) + ' (' + lessonTitles.length + ')</h2><ol class="pseo-linklist" style="list-style:none">');
  lessonTitles.forEach((t) => h.push('<li><a href="/book.html?id=' + b.id + '" data-lang-open="' + lang.code + '">' + t + '</a></li>'));
  h.push('</ol></section>');

  /* 3. interactive 5-step checklist */
  h.push('<section class="pseo-block" id="plan"><p class="pseo-eyebrow">' + esc(lang.plan) + '</p><h2>' + esc(lang.plan) + '</h2><div class="l10n-steps">');
  lang.steps.forEach((s, i) => {
    h.push('<label class="l10n-check"><input type="checkbox" data-l10n-step="' + i + '"><span>' + esc(s) + '</span></label>');
  });
  h.push('</div><p class="l10n-prog" data-l10n-prog>0 / 5</p></section>');

  /* 4. how + 5. who */
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.how) + '</p><h2>' + esc(lang.how) + '</h2><p>' + esc(lang.guide) + ' ' + esc(lang.more) + '</p></section>');
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.who) + '</p><h2>' + esc(lang.who) + '</h2><p>' + esc(lang.why) + '</p></section>');

  /* 6. three questions */
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.askH) + '</p><h2>' + esc(lang.askH) + '</h2><ol class="pseo-linklist" style="list-style:none">');
  lang.ask.forEach((q) => h.push('<li>' + esc(q) + '</li>'));
  h.push('</ol></section>');

  /* 7. FAQ */
  h.push('<section class="pseo-block pseo-faq"><p class="pseo-eyebrow">' + esc(lang.faq) + '</p><h2>' + esc(lang.faq) + '</h2>');
  faq.forEach((x) => h.push('<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'));
  h.push('</section>');

  /* 8. read next + internal mesh */
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.next) + '</p><h2>' + esc(lang.next) + '</h2><div class="pseo-grid">');
  for (const r of related) {
    h.push('<a class="pseo-card" href="' + bookUrl(r.id) + '"><img src="/' + r.cover + '" alt="" loading="lazy" width="52" height="78"><span><b>' + esc(r.title) + '</b><span>' + esc(r.author) + ' · ' + esc(r.readTime || "8 min") + '</span><small>' + esc(clip(r.oneLiner || r.tagline, 78)) + '</small></span></a>');
  }
  h.push('</div><ul class="pseo-linklist" style="margin-top:12px">');
  h.push('<li><a href="' + bookUrl(b.id) + '">' + esc(b.title) + ' — English summary</a></li>');
  if (L.exists("authors/" + authorFile + ".html")) h.push('<li><a href="/authors/' + authorFile + '.html">Every book by ' + esc(b.author) + '</a></li>');
  if (topicSlug && L.exists("topics/" + topicSlug + ".html")) h.push('<li><a href="/topics/' + topicSlug + '.html">Every ' + esc(b.category) + ' book on one shelf</a></li>');
  h.push('<li><a href="/directory/">Browse every book, author and case file A–Z</a></li></ul></section>');

  /* 9. language switcher (all available editions for this book) */
  h.push('<section class="pseo-block" id="languages"><p class="pseo-eyebrow">' + esc(lang.langs) + '</p><h2>' + esc(lang.langs) + '</h2><ul class="pseo-pills">');
  h.push('<li><a href="' + bookUrl(b.id) + '">English</a></li>');
  for (const l of avail) {
    h.push('<li><a href="/book/' + b.id + '/' + l.code + '/"' + (l.code === lang.code ? ' aria-current="page"' : "") + '>' + esc(l.native || l.name) + '</a></li>');
  }
  h.push('</ul><p class="pseo-note">' + esc(lang.more) + '</p></section>');

  /* 10. final CTA */
  h.push('<section class="pseo-block pseo-block--dark"><p class="pseo-eyebrow">' + esc(lang.plan) + '</p><h2>' + h1 + '</h2><p>' + esc(lang.guide) + '</p><p style="margin-top:12px"><a class="pseo-cta" href="/book.html?id=' + b.id + '" data-lang-open="' + lang.code + '">' + esc(lang.open) + '</a> <a class="pseo-cta pseo-cta--ghost" href="' + bookUrl(b.id) + '" style="margin-left:8px">' + esc(lang.master) + '</a></p></section>');

  h.push(foot());
  h.push(L.langScript());
  const key = "tsb_l10n_" + b.id + "_" + lang.code;
  h.push('<script>(function(){var K=' + JSON.stringify(key) + ',B=document.querySelectorAll(".l10n-check input"),P=document.querySelector("[data-l10n-prog]");if(!B.length)return;var S=[];try{S=JSON.parse(localStorage.getItem(K)||"[]")||[]}catch(e){}function P2(){var n=0;B.forEach(function(b,i){b.checked=S.indexOf(i)>=0;if(b.checked)n++});if(P)P.textContent=n+" / "+B.length}function SV(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}}B.forEach(function(b,i){b.addEventListener("change",function(){var at=S.indexOf(i);if(b.checked&&at<0)S.push(i);if(!b.checked&&at>=0)S.splice(at,1);SV();P2();if(window.TSB_HAPTIC)try{TSB_HAPTIC(12)}catch(e){}})});P2()})();</script>');
  return h.join("\n");
}

function main() {
  const all = L.loadBooks();
  const byId = {};
  for (const b of all) byId[b.id] = b;
  const transLocales = LOCALES.filter((l) => !l.from);
  const hinglish = LOCALES.find((l) => l.code === "hinglish");
  let made = 0;
  const stats = {};
  let under = [];
  for (const b of all) {
    const parsedBy = {};
    const avail = [];
    for (const l of transLocales) {
      const src = path.join(ROOT, "lang", l.code, "books", b.id + ".html");
      if (!fs.existsSync(src)) continue;
      parsedBy[l.code] = parseLangPage(src);
      avail.push(l);
    }
    if (parsedBy.hi && hinglish) avail.push(hinglish);
    if (!avail.length) continue;
    for (const lang of avail) {
      const parsed = lang.code === "hinglish" ? translitParsed(parsedBy.hi) : parsedBy[lang.code];
      if (lang.code === "hinglish") {
        parsed.h1 = b.title + " — Hinglish Summary";
        parsed.meta = b.author + " · " + (b.year || "") + " · Hinglish";
      }
      const html = editionPage(b, lang, parsed, all, avail);
      const dir = path.join(ROOT, "book", b.id, lang.code);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "index.html"), html, "utf8");
      made++;
      const wc = wordCount(html.replace(/<head>[\s\S]*?<\/head>/, ""));
      if (!stats[lang.code] || wc < stats[lang.code].min) stats[lang.code] = { min: wc, max: Math.max(wc, (stats[lang.code] || { max: 0 }).max), count: (stats[lang.code] ? stats[lang.code].count : 0) + 1 };
      else { stats[lang.code].count++; if (wc > stats[lang.code].max) stats[lang.code].max = wc; }
      if (wc < 400) under.push([lang.code, b.id, wc]);
    }
  }
  console.log("localized edition pages:", made);
  console.log("per locale (count / min / max words):");
  for (const l of LOCALES) if (stats[l.code]) console.log(" ", l.code.padEnd(9), stats[l.code].count, stats[l.code].min, stats[l.code].max);
  console.log("under 400 words:", under.length, under.slice(0, 12));
}
main();
