/* ============================================================
   THESMALLBOOK · pSEO ENGINE · graveyard pages (v438)
   Routes:
     /graveyard/<slug>/index.html   clean case pages (indexable)
     /graveyard/index.html          A–Z hub (crawlable HTML sitemap)
     /graveyard/<slug>.html         permanent redirect stub
   The rich case text already existed in graveyard/<slug>.html.
   This generator keeps that text, rewrites the links, rebuilds
   the head (canonical, robots, JSON-LD) and adds an internal-link
   mesh: antidote book, 3 related cases, 3 related books, directory.
   Run: node tools/pseo/build-graveyard.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { ROOT, BASE, esc, bookUrl, graveUrl, head, foot, words, clip } = L;

function rewriteBody(inner) {
  let s = inner;
  s = s.replace(/href="\.\.\/books\/([a-z0-9-]+)\.html(#[^"]*)?"/g, (m, id, h) => 'href="/book/' + id + '/"');
  s = s.replace(/href="\.\.\/graveyard\/([a-z0-9-]+)\.html(#[^"]*)?"/g, (m, id, h) => 'href="/graveyard/' + id + '/"');
  s = s.replace(/href="\.\.\//g, 'href="/').replace(/src="\.\.\//g, 'src="/');
  s = s.replace(/href="index\.html"/g, 'href="/books/"');
  s = s.replace(/href="\/books\/([a-z0-9-]+)\.html(#[^"]*)?"/g, (m, id, h) => 'href="/book/' + id + '/"');
  s = s.replace(/href="\/graveyard\/([a-z0-9-]+)\.html(#[^"]*)?"/g, (m, id, h) => 'href="/graveyard/' + id + '/"');
  return s;
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function headLd(t) {
  const out = [];
  const pre = t.slice(0, t.indexOf("<main"));
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(pre))) {
    try { out.push(JSON.parse(m[1])); } catch (e) {}
  }
  return out;
}

function main() {
  const NOW = new Date().toISOString().slice(0, 10);
  const all = L.loadGraveyard();
  const cases = all.map((g) => {
    const t = g.html;
    const url = graveUrl(g.slug);
    const title = decodeEntities((t.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || (g.h1 + " | TheSmallBook"));
    const desc = decodeEntities((t.match(/<meta name="description" content="([^"]*)"/) || [])[1] || clip(g.h1 + " - the full case study: what happened, the fatal mistake, the lesson and the antidote book.", 158));
    const mainTag = t.match(/<main[^>]*>/);
    const inner = t.slice(t.indexOf("<main") + (mainTag ? mainTag[0].length : 6), t.indexOf("</main>"));
    const oldLd = headLd(t);
    const text = rewriteBody(inner);
    const hasFaq = /"@type":\s*"FAQPage"/.test(text);
    const ld = oldLd.map((x) => { try { return JSON.parse(JSON.stringify(x).replace(/\/graveyard\/([a-z0-9-]+)\.html/g, "/graveyard/$1/")); } catch (e) { return x; } });
    if (!ld.some((x) => x && x["@type"] === "FAQPage") && !hasFaq) {
      ld.push(L.ldFaq([
        { q: "Why did " + g.name + " fail?", a: clip(g.h1 + ". " + g.title + ".", 300) },
        { q: "What is the lesson from " + g.name + "?", a: "The full case study breaks down the fatal mistake and the antidote. Read the lesson section on this page." },
      ]));
    }
    const art = {
      "@context": "https://schema.org", "@type": "Article",
      "headline": String(title).replace(/\s*\|\s*TheSmallBook\s*$/, ""),
      "description": desc,
      "datePublished": NOW, "dateModified": NOW,
      "author": { "@type": "Person", "name": "Jash Gandhi", "url": BASE + "about.html" },
      "publisher": { "@type": "Organization", "name": "TheSmallBook", "url": BASE, "logo": { "@type": "ImageObject", "url": BASE + "assets/og-image.png" } },
      "mainEntityOfPage": { "@type": "WebPage", "@id": url },
      "about": { "@type": "Organization", "name": g.name },
      "articleSection": "Graveyard",
      "isPartOf": { "@type": "WebSite", "name": "TheSmallBook", "url": BASE }
    };
    if (!ld.some((x) => x && x["@type"] === "Article")) ld.push(art);
    return { g, url, title, desc, text, ld, art };
  });
  const bySlug = {};
  for (const c of cases) bySlug[c.g.slug] = c;
  const books = L.loadBooks();
  const byId = {};
  for (const b of books) byId[b.id] = b;

  let made = 0;
  for (const c of cases) {
    const g = c.g;
    const builtPath = path.join(ROOT, "graveyard", g.slug, "index.html");
    if (fs.existsSync(builtPath) && fs.existsSync(path.join(ROOT, "graveyard", g.slug + ".html")) && /http-equiv="refresh"/.test(fs.readFileSync(path.join(ROOT, "graveyard", g.slug + ".html"), "utf8"))) {
      const before = fs.readFileSync(builtPath, "utf8");
      let page = before;
      if (!/"@type":\s*"Article"/.test(page)) page = page.replace("</head>", '<script type="application/ld+json">' + JSON.stringify(c.art).replace(/<\//g, "<\\/") + "</script></head>");
      page = page.replace(/Browse 1,000 book summaries/g, "Browse 1,000 book summaries");
      if (page !== before) L.writeFile("graveyard/" + g.slug + "/index.html", page);
      made++; continue;
    }
    const relatedCases = cases.filter((x) => x.g.slug !== g.slug && x.g.badge === g.badge).slice(0, 3);
    const anti = g.antidote && byId[g.antidote] ? byId[g.antidote] : null;
    const pool = anti ? books.filter((x) => x.category === anti.category && x.id !== anti.id) : books.filter((x) => x.category === "Business & Startups");
    const relBooks = pool.slice(0, 3);
    const h = [];
    h.push(head({
      title: c.title, desc: c.desc, canonical: c.url, depth: 2,
      jsonld: c.ld.concat([L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Graveyard", url: BASE + "graveyard/" }, { name: g.name, url: c.url }])]),
      alternates: [{ hreflang: "en", href: c.url }, { hreflang: "x-default", href: c.url }],
    }));
    h.push(c.text);
    h.push('<section class="pseo-block"><p class="pseo-eyebrow">The antidote</p><h2>Read the book that teaches the opposite</h2>');
    if (anti) {
      h.push('<div class="pseo-grid"><a class="pseo-card" href="' + bookUrl(anti.id) + '"><img src="/' + anti.cover + '" alt="" loading="lazy" width="52" height="78"><span><b>' + esc(anti.title) + '</b><span>' + esc(anti.author) + ' · ' + esc(anti.readTime || "8 min") + '</span><small>' + esc(clip(anti.oneLiner || anti.tagline, 90)) + '</small></span></a></div>');
      h.push('<p style="margin-top:12px"><a class="pseo-cta" href="/book.html?id=' + anti.id + '">Open ' + esc(anti.title) + ' in the app — free →</a></p>');
    }
    h.push('<p><a class="pseo-cta pseo-cta--ghost pseo-cta--sm" href="/login.html?next=graveyard.html%23grave=' + encodeURIComponent(g.slug) + '">Open this case file in the app →</a></p></section>');
    if (relBooks.length) {
      h.push('<section class="pseo-block"><p class="pseo-eyebrow">Read next</p><h2>Books that warn you about this failure</h2><div class="pseo-grid">');
      for (const b of relBooks) h.push('<a class="pseo-card" href="' + bookUrl(b.id) + '"><img src="/' + b.cover + '" alt="" loading="lazy" width="52" height="78"><span><b>' + esc(b.title) + '</b><span>' + esc(b.author) + '</span><small>' + esc(clip(b.oneLiner || b.tagline, 78)) + '</small></span></a>');
      h.push('</div></section>');
    }
    if (relatedCases.length) {
      h.push('<section class="pseo-block"><p class="pseo-eyebrow">More from the Graveyard</p><h2>Similar failures</h2><ul class="pseo-linklist">');
      for (const r of relatedCases) h.push('<li><a href="' + r.url + '">' + esc(r.g.h1) + ' - ' + esc(r.g.title) + '</a></li>');
      h.push('<li><a href="/graveyard/">All ' + cases.length + ' failure case files A–Z</a></li></ul></section>');
    }
    h.push(foot());
    // clean doubled trailing markup from the source body (unclosed wrappers)
    L.writeFile("graveyard/" + g.slug + "/index.html", h.join("\n"));
    // old URL becomes a redirect stub
    const CSP = "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src 'self' blob: https://cdn.jsdelivr.net; object-src 'self' blob: data: https:; base-uri 'self'; form-action 'self' https://api.web3forms.com";
    const stub = '<!DOCTYPE html>\n<html lang="en"><head>\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '"><meta charset="utf-8">\n<meta name="referrer" content="strict-origin-when-cross-origin"><title>' + esc(g.h1) + ' moved | TheSmallBook</title>' +
      '<meta name="robots" content="noindex,follow"><link rel="canonical" href="' + esc(c.url) + '">' +
      '<meta http-equiv="refresh" content="0; url=/graveyard/' + g.slug + '/"><meta property="og:url" content="' + esc(c.url) + '"></head>' +
      '<body><p>This case moved to <a href="' + esc(c.url) + '">' + esc(c.url) + '</a>.</p><script>location.replace(' + JSON.stringify("/graveyard/" + g.slug + "/") + ');</script><script src="../js/visit.js?v=438" defer></script>\n  <script src="/js/top-account.js?v=439" defer></script>\n</body></html>\n';
    fs.writeFileSync(path.join(ROOT, "graveyard", g.slug + ".html"), stub, "utf8");
    made++;
  }

  /* A–Z hub at /graveyard/ */
  const sorted = cases.slice().sort((a, b) => a.g.name.localeCompare(b.g.name));
  const groups = {};
  for (const c of sorted) {
    const ch = (c.g.name || "?").trim().charAt(0).toUpperCase();
    const k = /[A-Z]/.test(ch) ? ch : "0-9";
    (groups[k] = groups[k] || []).push(c);
  }
  const cats = {};
  for (const c of sorted) { const k = c.g.badge || "OTHER"; (cats[k] = cats[k] || []).push(c); }
  const hubUrl = BASE + "graveyard/";
  const hub = [];
  hub.push(head({
    title: "The Graveyard of Ambition: " + sorted.length + " Business Failure Case Studies (A–Z) | TheSmallBook",
    desc: "Every failure case file on TheSmallBook: why " + sorted.length + " famous companies, founders and empires failed, the fatal mistake, the cost and the book that teaches the antidote.",
    canonical: hubUrl, depth: 1,
    jsonld: [
      { "@context": "https://schema.org", "@type": "CollectionPage", name: "The Graveyard of Ambition", url: hubUrl, description: sorted.length + " business failure case studies with the fatal mistake, the lesson and the antidote book.", inLanguage: "en" },
      { "@context": "https://schema.org", "@type": "ItemList", name: "Failure case studies A–Z", numberOfItems: sorted.length, itemListElement: sorted.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: c.url, name: c.g.name })) },
      L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Graveyard", url: hubUrl }]),
    ],
    alternates: [{ hreflang: "en", href: hubUrl }, { hreflang: "x-default", href: hubUrl }],
  }));
  hub.push('<nav class="seocrumb"><a href="/">Home</a> › Graveyard</nav>');
  hub.push('<header class="pseo-hero" style="grid-template-columns:1fr"><div><p class="pseo-kicker">The anti-library · ' + sorted.length + ' case files</p>');
  hub.push('<h1 class="pseo-h1">The Graveyard of Ambition</h1><p class="pseo-sub">' + sorted.length + ' real failures, opened up: what happened, the fatal mistake, what it cost and the antidote book that teaches the opposite.</p>');
  hub.push('<div class="pseo-actions"><a class="pseo-cta" href="/books/">Browse 1,000 book summaries</a><a class="pseo-cta pseo-cta--ghost" href="/directory/">Full directory</a></div></div></header>');
  hub.push('<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">How to read the Graveyard</p><h2>Learn from someone else\'s expensive mistake</h2><p>Every case file is short: the story, the fatal mistake, the lesson and the book that teaches the antidote. Start with a company you know, then follow the category that worries you most - your money, your startup, your ego or your reputation.</p>');
  hub.push('<ul class="pseo-pills">');
  const CAUSE_FILE = { STARTUP: "startup-failures.html", BUSINESS: "business-failures.html", MONEY: "money-failures.html", FRAUD: "fraud-and-scams.html", EGO: "ego-failures.html", HISTORY: "historical-failures.html", TRUST: "trust-and-safety-failures.html", FAME: "fame-failures.html", TECH: "technology-failures.html" };
  for (const k of Object.keys(cats).sort()) { const cf = CAUSE_FILE[k]; if (!cf) continue; hub.push('<li><a href="/graveyard/causes/' + cf + '">' + esc(k) + ' · ' + cats[k].length + '</a></li>'); }
  hub.push('</ul></section>');
  hub.push('<nav class="pseo-alpha" aria-label="Jump to letter">');
  for (const k of Object.keys(groups).sort()) hub.push('<a href="#g-' + k + '">' + k + '</a>');
  hub.push('</nav>');
  for (const k of Object.keys(groups).sort()) {
    hub.push('<section class="pseo-dirgroup" id="g-' + k + '"><h2>' + k + '</h2><ul class="pseo-dirlist">');
    for (const c of groups[k]) hub.push('<li><a href="' + c.url + '">' + esc(c.g.name) + '</a> <span>' + esc(c.g.title) + '</span></li>');
    hub.push('</ul></section>');
  }
  hub.push(foot());
  L.writeFile("graveyard/index.html", hub.join("\n"));

  console.log("graveyard case pages:", made, "| hub written | source cases:", all.length);
}
if (require.main === module) main();
