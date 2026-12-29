/* ============================================================
   THESMALLBOOK · pSEO ENGINE · book pages (v438)
   ------------------------------------------------------------
   Routes generated:
     /book/<slug>/index.html          master summary (indexable)
     /book/<slug>/<lang>/index.html   7 priority languages
                                      (noindex,follow until a
                                       editor approves the text)
     /books/<slug>.html               permanent redirect stub
                                      (canonical + meta refresh)
   Every master page carries:
     - 400+ words of real lesson takeaways, examples, actions
     - the 5-step action plan and the "when it fails" caveat
     - 3 same-category books, 1 linked Graveyard case, language pills
     - JSON-LD: Book + Article + BreadcrumbList + FAQPage
   Run: node tools/pseo/build-books.js [--langs] [--only=slug]
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const LOCALES = require("./locale-data");
const { ROOT, BASE, esc, clip, bookUrl, graveUrl, topicUrl, head, foot, words, loadBooks } = L;

/* priority localized routes (705 translated books exist for each) */
const LANGS = [
  { code: "hi", name: "Hindi", native: "हिन्दी", dir: "ltr",
    ui: { big: "मुख्य विचार", lessons: "पुस्तक से मुख्य सबक", plan: "इसे कैसे पढ़ें", open: "ऐप में पूरा सारांश पढ़ें — मुफ़्त →", master: "English में पढ़ें", guide: "इस सारांश को 8 मिनट में पढ़ें। पहले मुख्य विचार पढ़ें, फिर हर सबक का एक उदाहरण देखें, और अंत में एक कदम आज ही आज़माएँ। ऐप में आप हर सबक को सुन सकते हैं, पूरा निशान लगा सकते हैं और अपनी प्रगति सहेज सकते हैं।" } },
  { code: "mr", name: "Marathi", native: "मराठी", dir: "ltr",
    ui: { big: "मुख्य विचार", lessons: "पुस्तकातील मुख्य धडे", plan: "हे असे वाचा", open: "अ‍ॅपमध्ये संपूर्ण सारांश वाचा — मोफत →", master: "English मध्ये वाचा", guide: "हा सारांश 8 मिनिटांत वाचा. आधी मुख्य विचार वाचा, मग प्रत्येक धड्याचे एक उदाहरण पहा, आणि शेवटी एक पाऊल आजच वापरून पहा. अ‍ॅपमध्ये तुम्ही प्रत्येक धडा ऐकू शकता, पूर्ण झाल्याची खूण करू शकता आणि तुमची प्रगती जतन करू शकता." } },
  { code: "ta", name: "Tamil", native: "தமிழ்", dir: "ltr",
    ui: { big: "முக்கிய கருத்து", lessons: "புத்தகத்தின் முக்கிய பாடங்கள்", plan: "இதை எப்படி படிக்க வேண்டும்", open: "முழு சுருக்கத்தை செயலியில் படிக்கவும் — இலவசம் →", master: "Read in English", guide: "இந்த சுருக்கத்தை 8 நிமிடங்களில் படிக்கவும். முதலில் முக்கிய கருத்தை படிக்கவும், பிறகு ஒவ்வொரு பாடத்தின் ஒரு உதாரணத்தை பார்க்கவும், கடைசியில் ஒரு செயலை இன்றே முயற்சிக்கவும். செயலியில் ஒவ்வொரு பாடத்தையும் கேட்கலாம், முடிந்ததை குறிக்கலாம், உங்கள் முன்னேற்றத்தை சேமிக்கலாம்." } },
  { code: "es", name: "Spanish", native: "Español", dir: "ltr",
    ui: { big: "La idea principal", lessons: "Lecciones clave del libro", plan: "Cómo leer este resumen", open: "Lee el resumen completo en la app — gratis →", master: "Read in English", guide: "Lee este resumen en 8 minutos. Empieza por la idea principal, mira un ejemplo de cada lección y prueba una acción hoy mismo. En la app puedes escuchar cada lección, marcar tu avance y guardar tu progreso." } },
  { code: "pt", name: "Portuguese", native: "Português", dir: "ltr",
    ui: { big: "A ideia principal", lessons: "Principais lições do livro", plan: "Como ler este resumo", open: "Leia o resumo completo no app — grátis →", master: "Read in English", guide: "Leia este resumo em 8 minutos. Comece pela ideia principal, veja um exemplo de cada lição e tente uma ação hoje mesmo. No app você pode ouvir cada lição, marcar o que terminou e salvar seu progresso." } },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", dir: "ltr",
    ui: { big: "Ide utama", lessons: "Pelajaran penting dari buku", plan: "Cara membaca ringkasan ini", open: "Baca ringkasan lengkap di aplikasi — gratis →", master: "Read in English", guide: "Baca ringkasan ini dalam 8 menit. Mulai dari ide utama, lihat satu contoh untuk setiap pelajaran, lalu coba satu langkah hari ini. Di aplikasi Anda bisa mendengarkan setiap pelajaran, menandai yang selesai, dan menyimpan kemajuan." } },
  { code: "ur", name: "Urdu", native: "اردو", dir: "rtl",
    ui: { big: "بنیادی خیال", lessons: "کتاب کے اہم اسباق", plan: "اسے کیسے پڑھیں", open: "ایپ میں مکمل خلاصہ پڑھیں — مفت →", master: "Read in English", guide: "یہ خلاصہ 8 منٹ میں پڑھیں۔ پہلے بنیادی خیال پڑھیں، پھر ہر سبق کی ایک مثال دیکھیں، اور آخر میں ایک قدم آج ہی آزمائیں۔ ایپ میں آپ ہر سبق سن سکتے ہیں، مکمل ہونے کا نشان لگا سکتے ہیں اور اپنی پیش رفت محفوظ کر سکتے ہیں۔" } },
];
/* all 23 stored translation folders + English = the 24 clickable languages */
const ALL_LANGS = [
  ["hi", "Hindi"], ["mr", "Marathi"], ["ta", "Tamil"], ["te", "Telugu"], ["bn", "Bengali"],
  ["gu", "Gujarati"], ["kn", "Kannada"], ["ml", "Malayalam"], ["pa", "Punjabi"], ["ur", "Urdu"],
  ["es", "Spanish"], ["pt", "Portuguese"], ["id", "Indonesian"], ["fr", "French"], ["de", "German"],
  ["it", "Italian"], ["ru", "Russian"], ["ar", "Arabic"], ["tr", "Turkish"], ["vi", "Vietnamese"],
  ["th", "Thai"], ["ja", "Japanese"], ["ko", "Korean"], ["zh", "Chinese"],
];

function pickRelated(b, all) {
  const same = all.filter((x) => x.id !== b.id && x.category === b.category);
  const score = (x) => (x.graveLink ? 2 : 0) + Math.min(3, (x.lessons || []).length / 3) + (x.cover && x.cover.indexOf("435/") > 0 ? 0.4 : 0);
  same.sort((x, y) => score(y) - score(x) || x.title.localeCompare(y.title));
  const out = same.slice(0, 3);
  if (out.length < 3) {
    for (const x of all) {
      if (out.length >= 3) break;
      if (x.id === b.id || out.some((o) => o.id === x.id)) continue;
      out.push(x);
    }
  }
  return out;
}

function faqFor(b) {
  const n = b.lessons.length;
  const titles = b.lessons.map((l) => l.title).filter(Boolean);
  const list = titles.slice(0, 5).join("; ");
  return [
    { q: "What is " + b.title + " about?", a: b.oneLiner || b.bigIdea || b.tagline },
    { q: "What are the key lessons in " + b.title + "?", a: "The summary walks through " + n + " lessons: " + list + (n > 5 ? "; and " + (n - 5) + " more." : ".") },
    { q: "Who wrote " + b.title + "?", a: b.title + " was written by " + b.author + ", first published in " + (b.year || "print") + "." },
    { q: "How long does " + b.title + " take to read?", a: "The full book takes several hours. This summary takes about " + (b.readTime || "8 min") + " and covers " + n + " lessons with real examples and one action step each. You can also listen to it in the app." },
  ];
}

function bookPage(b, all) {
  const url = bookUrl(b.id);
  const n = b.lessons.length;
  const desc = clip(b.title + " by " + b.author + ": " + (b.oneLiner || b.tagline) + " " + n + " lessons, examples and a 5-step plan.", 158);
  const title = b.title + " Summary: " + n + " Lessons, Examples & 5-Step Plan | TheSmallBook";
  const faq = faqFor(b);
  const grave = L.pickGrave(b, all);
  const related = pickRelated(b, all);
  const topicSlug = L.topicFor(b);
  const topicExists = topicSlug && L.exists("topics/" + topicSlug + ".html");
  const likes = L.exists("pseo/books-like/" + b.id + ".html");
  const authorFile = L.slugTitle(b.author.split("&")[0].split(",")[0]);
  const authorExists = L.exists("authors/" + authorFile + ".html");
  const pageWords = words([b.bigIdea, b.tagline].concat(b.lessons.map((l) => [l.summary, l.example, l.action].join(" "))).join(" "));
  const cover = "/" + b.cover;
  /* v438: every edition built by build-locales.js is a real alternate */
  const avail = LOCALES.filter((l) => fs.existsSync(path.join(ROOT, "book", b.id, l.code, "index.html")));
  const allAlternates = [{ hreflang: "en", href: url }, { hreflang: "x-default", href: url }]
    .concat(avail.map((l) => ({ hreflang: l.hreflang || l.code, href: BASE + "book/" + b.id + "/" + l.code + "/" })));

  const jsonld = [
    L.ldBook(b, url),
    L.ldArticle({ headline: b.title + " - Summary & Key Lessons", desc, url, image: BASE + b.cover, wordCount: pageWords }),
    L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Books", url: BASE + "books/" }, { name: b.title, url }]),
    L.ldFaq(faq),
  ];

  const localized = LANGS.filter((l) => L.exists("lang/" + l.code + "/books/" + b.id + ".html"));
  const html = [];
  html.push(head({
    title, desc, canonical: url, depth: 2, image: BASE + "assets/og-image.png",
    alternates: allAlternates,
    jsonld,
  }));

  /* hero */
  html.push('<nav class="seocrumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/books/">Books</a> › ' + (topicExists ? '<a href="/topics/' + topicSlug + '.html">' + esc(b.category) + '</a>' : esc(b.category)) + ' › ' + esc(b.title) + '</nav>');
  html.push('<header class="pseo-hero">');
  html.push('<img class="pseo-hero__cover" src="' + cover + '" alt="' + esc(b.title) + ' book cover" width="180" height="270" fetchpriority="high" decoding="async">');
  html.push('<div><p class="pseo-kicker">' + esc(b.category) + ' · Free summary</p>');
  html.push('<h1 class="pseo-h1">' + esc(b.title) + ' Summary</h1>');
  html.push('<p class="pseo-sub">' + esc(b.tagline || b.oneLiner) + '</p>');
  html.push('<ul class="pseo-meta"><li>by ' + esc(b.author) + '</li><li>' + esc(b.year || "") + '</li><li>' + esc(b.readTime || "8 min") + ' read</li><li>' + n + ' lessons</li><li>5-step plan</li></ul>');
  html.push('<div class="pseo-actions"><a class="pseo-cta" href="/book.html?id=' + b.id + '">Open in the app — free →</a><a class="pseo-cta pseo-cta--ghost" href="#lessons">Jump to the lessons</a></div>');
  html.push('<p class="pseo-note">Interactive lessons, listen mode and saved progress. Sign in free to keep your place.</p>');
  html.push('</div></header>');

  /* big idea */
  html.push('<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">The big idea</p><h2>What ' + esc(b.title) + ' says in one page</h2><p>' + esc(b.bigIdea || b.oneLiner) + '</p></section>');

  /* contents */
  html.push('<nav class="pseo-block" aria-label="In this summary"><p class="pseo-eyebrow">In this summary</p><ol class="pseo-toc">');
  for (let i = 0; i < n; i++) html.push('<li><a href="#lesson-' + (i + 1) + '">' + esc(b.lessons[i].title) + '</a></li>');
  html.push('</ol></nav>');

  /* lessons */
  html.push('<h2 id="lessons" style="font:600 clamp(24px,3vw,32px)/1.15 var(--seo-serif);margin:26px 0 14px;color:var(--seo-ink)">The ' + n + ' lessons in ' + esc(b.title) + '</h2>');
  b.lessons.forEach((l, i) => {
    html.push('<article class="pseo-lesson" id="lesson-' + (i + 1) + '">');
    html.push('<p class="pseo-lesson__num">Lesson ' + (i + 1) + ' of ' + n + '</p>');
    html.push('<h3>' + esc(l.title) + '</h3>');
    if (l.chapter) html.push('<p class="pseo-chapter">' + esc(l.chapter) + '</p>');
    if (l.summary) html.push('<p>' + esc(l.summary) + '</p>');
    if (l.example) html.push('<div class="pseo-example"><b>Example</b>' + esc(l.example) + '</div>');
    if (l.action) html.push('<div class="pseo-do"><b>Do this</b>' + esc(l.action) + '</div>');
    html.push('</article>');
    if (i === Math.floor(n / 2) - 1) {
      html.push('<aside class="pseo-block pseo-block--dark"><p class="pseo-eyebrow">From page to practice</p><h2>Want to actually finish ' + esc(b.title) + '?</h2><p>The interactive breakdown lets you listen to every lesson, tick each one done, save quote cards and keep a streak. It is free, in 26 languages.</p><p style="margin-top:12px"><a class="pseo-cta" href="/book.html?id=' + b.id + '">Open in the app — free →</a></p></aside>');
    }
  });

  /* action plan */
  if (b.actionPlan && b.actionPlan.length) {
    const plan5 = b.actionPlan.slice(0, 5);
    html.push('<section class="pseo-block"><p class="pseo-eyebrow">Turn reading into doing</p><h2>The ' + plan5.length + '-step action plan</h2><ol class="pseo-steps">');
    plan5.forEach((s) => html.push('<li>' + esc(s) + '</li>'));
    html.push('</ol><p class="pseo-community"><a href="/stories.html">Readers are talking about this book in Stories &mdash; join free &rarr;</a></p></section>');
  }

  /* caveat */
  if (b.caveat) html.push('<section class="pseo-block"><p class="pseo-eyebrow">Read this first</p><h2>When ' + esc(b.title) + ' does not work</h2><p>' + esc(b.caveat) + '</p></section>');

  /* graveyard */
  if (grave) {
    html.push('<section class="pseo-block"><p class="pseo-eyebrow">The Graveyard proves it</p><h2>' + esc(grave.emoji) + ' ' + esc(grave.name) + ': ' + esc(grave.title) + '</h2><p>' + esc(clip(grave.h1.replace(/^Why Did\s+/i, "").replace(/\s+Fail\??$/i, "") + " failed. " + (grave.loss ? "The cost: " + grave.loss + ". " : "") + "This book teaches the antidote.", 190)) + '</p><p><a class="pseo-cta pseo-cta--ghost pseo-cta--sm" href="' + graveUrl(grave.slug) + '">Read the full case study →</a></p></section>');
  }

  /* quotes */
  if (b.quotes && b.quotes.length) {
    html.push('<section class="pseo-block"><p class="pseo-eyebrow">Lines worth keeping</p><h2>Best quotes from ' + esc(b.title) + '</h2><ul class="pseo-quotes">');
    b.quotes.slice(0, 4).forEach((q) => html.push('<li>' + esc(q) + '</li>'));
    html.push('</ul></section>');
  }

  /* languages: every built edition is a clean crawlable URL; the rest open in the app */
  html.push('<section class="pseo-block" id="languages"><p class="pseo-eyebrow">Read in your language</p><h2>' + esc(b.title) + ' in your language</h2>');
  html.push('<p>The whole interactive breakdown opens in Hindi, Hinglish, Marathi, Tamil, Bengali, Telugu, Spanish, Portuguese, Indonesian, Urdu and more, with audio. Choose one:</p><ul class="pseo-pills">');
  html.push('<li><a href="' + url + '" aria-current="page">English</a></li>');
  for (const l of avail) html.push('<li><a href="/book/' + b.id + '/' + l.code + '/">' + esc(l.name) + '</a></li>');
  const have = {}; avail.forEach((l) => { have[l.code] = 1; });
  const appLangs = ALL_LANGS.concat([["hinglish", "Hinglish"]]).filter((x) => !have[x[0]]);
  for (const [code, name] of appLangs) html.push('<li><a href="/book.html?id=' + b.id + '" data-lang-open="' + code + '">' + esc(name) + '</a></li>');
  html.push('</ul><p class="pseo-note">Pick a language once. The app remembers it for every book.</p></section>');

  /* FAQ */
  html.push('<section class="pseo-block pseo-faq"><p class="pseo-eyebrow">Questions people ask</p><h2>' + esc(b.title) + ': quick answers</h2>');
  faq.forEach((x) => html.push('<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'));
  html.push('</section>');

  /* mesh: 3 related books */
  html.push('<section class="pseo-block"><p class="pseo-eyebrow">Keep reading on this shelf</p><h2>3 books like ' + esc(b.title) + '</h2><div class="pseo-grid">');
  for (const r of related) {
    html.push('<a class="pseo-card" href="' + bookUrl(r.id) + '"><img src="/' + r.cover + '" alt="" loading="lazy" width="52" height="78"><span><b>' + esc(r.title) + '</b><span>' + esc(r.author) + ' · ' + esc(r.readTime || "8 min") + '</span><small>' + esc(clip(r.oneLiner || r.tagline, 78)) + '</small></span></a>');
  }
  html.push('</div><ul class="pseo-linklist" style="margin-top:12px">');
  if (topicExists) html.push('<li><a href="/topics/' + topicSlug + '.html">Every ' + esc(b.category) + ' book on one shelf</a></li>');
  if (likes) html.push('<li><a href="/pseo/books-like/' + b.id + '.html">10 books like ' + esc(b.title) + '</a></li>');
  if (authorExists) html.push('<li><a href="/authors/' + authorFile + '.html">Every book by ' + esc(b.author) + '</a></li>');
  if (grave) html.push('<li><a href="' + graveUrl(grave.slug) + '">The failure case: ' + esc(grave.name) + '</a></li>');
  html.push('<li><a href="/directory/">Browse every book, author and case file A–Z</a></li></ul></section>');

  /* final CTA */
  html.push('<section class="pseo-block pseo-block--dark"><p class="pseo-eyebrow">Your next step</p><h2>Read ' + esc(b.title) + ' in the app</h2><p>Open the interactive breakdown: listen to it, mark lessons done, save the lines you want to remember. Sign in once and your place is saved on every device.</p><p style="margin-top:12px"><a class="pseo-cta" href="/book.html?id=' + b.id + '">Open in the app — free →</a> <a class="pseo-cta pseo-cta--ghost" href="/books/" style="margin-left:8px">Browse all 950 books</a></p></section>');

  html.push(foot());
  html.push(L.langScript());
  return html.join("\n");
}

function redirectStub(b) {
  const url = bookUrl(b.id);
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>' + esc(b.title) + ' summary moved | TheSmallBook</title>' +
    '<meta name="robots" content="index,follow">' +
    '<link rel="canonical" href="' + esc(url) + '">' +
    '<meta http-equiv="refresh" content="0; url=/book/' + b.id + '/">' +
    '<meta property="og:url" content="' + esc(url) + '"><meta name="theme-color" content="#FBF8F1"></head>' +
    '<body><p>This page has moved to <a href="' + esc(url) + '">' + esc(url) + '</a>.</p>' +
    '<script>location.replace(' + JSON.stringify("/book/" + b.id + "/") + ');</script></body></html>\n';
}

/* ---------- localized edition pages (priority languages) ---------- */
function parseLangPage(file) {
  const t = fs.readFileSync(file, "utf8");
  const title = (t.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
  const desc = (t.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  const main = t.slice(t.indexOf("<main"), t.indexOf("</main>"));
  const h1 = (main.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1] || "";
  const meta = (main.match(/<p class="seometa">([\s\S]*?)<\/p>/) || [])[1] || "";
  const tagline = (main.match(/<p class="seotagline">([\s\S]*?)<\/p>/) || [])[1] || "";
  const firstBlock = (main.match(/<section class="seoblock">([\s\S]*?)<\/section>/) || [])[1] || "";
  const paras = [];
  const pre = firstBlock.replace(/<p class="seotagline">[\s\S]*?<\/p>/, "");
  let m; const re = /<p>([\s\S]*?)<\/p>/g;
  while ((m = re.exec(pre))) paras.push(m[1].trim());
  const lessons = [];
  const lre = /<li><a [^>]*><b>([\s\S]*?)<\/b><\/a><\/li>/g;
  while ((m = lre.exec(main))) lessons.push(m[1]);
  return { title, desc, h1, meta, tagline, paras, lessons };
}

function langPage(b, lang, parsed, all) {
  const url = BASE + "book/" + b.id + "/" + lang.code + "/";
  const dir = "book/" + b.id + "/" + lang.code + "/index.html";
  const cover = "/" + b.cover;
  const title = (parsed.title || (b.title + " Summary in " + lang.name + " | TheSmallBook")).replace(/\s*\|\s*TheSmallBook\s*$/i, "") + " | TheSmallBook";
  const desc = clip((b.title + " by " + b.author + " — " + lang.name + " summary. " + (b.oneLiner || "")), 158);
  const alternates = [{ hreflang: "en", href: bookUrl(b.id) }, { hreflang: "x-default", href: bookUrl(b.id) }];
  const jsonld = [
    { "@context": "https://schema.org", "@type": "Book", name: b.title, author: { "@type": "Person", name: b.author }, datePublished: String(b.year || ""), inLanguage: lang.code, url, description: b.oneLiner || "", image: BASE + b.cover, isAccessibleForFree: true },
    L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Books", url: BASE + "books/" }, { name: b.title, url: bookUrl(b.id) }, { name: lang.name, url }]),
  ];
  const h = [];
  h.push(head({
    title, desc, canonical: url, lang: lang.code, dir: lang.dir, depth: 3, robots: "noindex,follow,max-image-preview:large",
    alternates, jsonld,
  }));
  h.push('<nav class="seocrumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/book/' + b.id + '/">English</a> › ' + esc(lang.name) + ' › ' + esc(b.title) + '</nav>');
  h.push('<header class="pseo-hero"><img class="pseo-hero__cover" src="' + cover + '" alt="' + esc(b.title) + ' book cover" width="180" height="270" decoding="async"><div>');
  h.push('<p class="pseo-kicker">' + esc(lang.native) + ' · ' + esc(lang.name) + '</p>');
  h.push('<h1 class="pseo-h1">' + (parsed.h1 || esc(b.title) + " — " + esc(lang.name)) + '</h1>');
  h.push('<p class="pseo-sub">' + (parsed.meta || esc(b.author + " · " + (b.year || "") + " · " + lang.native)) + '</p>');
  h.push('<div class="pseo-actions"><a class="pseo-cta" href="/book.html?id=' + b.id + '" data-lang-open="' + lang.code + '">' + esc(lang.ui.open) + '</a><a class="pseo-cta pseo-cta--ghost pseo-cta--sm" href="' + bookUrl(b.id) + '">' + esc(lang.ui.master) + '</a></div>');
  h.push('</div></header>');
  /* localized preview: real translated content, borrowed from the existing edition data */
  h.push('<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">' + esc(lang.ui.big) + '</p><h2>' + esc(b.title) + ' — ' + esc(lang.name) + '</h2>');
  if (parsed.tagline) h.push('<p class="pseo-sub" style="font-size:17px">' + parsed.tagline + '</p>');
  for (const p of parsed.paras) h.push('<p>' + p + '</p>');
  if (!parsed.paras.length && b.oneLiner) h.push('<p>' + esc(b.oneLiner) + '</p>');
  h.push('</section>');
  const lessons = parsed.lessons.length ? parsed.lessons : b.lessons.map((l) => esc(l.title));
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.ui.lessons) + '</p><h2>' + esc(lang.ui.lessons) + ' (' + lessons.length + ')</h2><ol class="pseo-linklist" style="list-style:none">');
  lessons.forEach((t) => h.push('<li><a href="/book.html?id=' + b.id + '" data-lang-open="' + lang.code + '">' + t + '</a></li>'));
  h.push('</ol></section>');
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">' + esc(lang.ui.plan) + '</p><h2>' + esc(lang.ui.plan) + '</h2><p>' + esc(lang.ui.guide) + '</p></section>');
  /* language switcher */
  h.push('<section class="pseo-block"><h2>' + esc(b.title) + ' · ' + esc(lang.name) + '</h2><ul class="pseo-pills">');
  h.push('<li><a href="' + bookUrl(b.id) + '">English</a></li>');
  for (const l of LANGS) {
    const has = L.exists("lang/" + l.code + "/books/" + b.id + ".html");
    const href = has ? "/book/" + b.id + "/" + l.code + "/" : "/book.html?id=" + b.id;
    h.push('<li><a href="' + href + '"' + (has ? "" : ' data-lang-open="' + l.code + '"') + (l.code === lang.code ? ' aria-current="page"' : "") + '>' + esc(l.name) + '</a></li>');
  }
  h.push('</ul><p class="pseo-note">Also on <a href="' + bookUrl(b.id) + '">the full English summary page</a>.</p></section>');
  h.push(foot());
  h.push(L.langScript());
  return { dir, html: h.join("\n") };
}

/* ---------- main ---------- */
function main() {
  const args = process.argv.slice(2);
  const withLangs = args.indexOf("--langs") >= 0;
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const only = onlyArg ? onlyArg.split("=")[1] : null;
  const all = loadBooks();
  let made = 0, stubs = 0, langs = 0, skipped = 0;
  for (const b of all) {
    if (only && b.id !== only) continue;
    if (!b.lessons || !b.lessons.length) { skipped++; console.error("skip (no lessons):", b.id); continue; }
    L.writeFile("book/" + b.id + "/index.html", bookPage(b, all));
    made++;
    L.writeFile("books/" + b.id + ".html", redirectStub(b));
    stubs++;
    if (withLangs) {
      for (const lang of LANGS) {
        const src = path.join(ROOT, "lang", lang.code, "books", b.id + ".html");
        if (!fs.existsSync(src)) continue;
        const parsed = parseLangPage(src);
        const out = langPage(b, lang, parsed, all);
        L.writeFile(out.dir, out.html);
        langs++;
      }
    }
  }
  console.log("book pages:", made, "| redirect stubs:", stubs, "| localized pages:", langs, "| skipped:", skipped, "| total books:", all.length);
}
if (require.main === module) main();
module.exports = { LANGS, ALL_LANGS, parseLangPage, langPage, redirectStub };
