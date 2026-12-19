#!/usr/bin/env python3
"""Build 434: ingest the 50 new books (tools/b434/books_*.py) in batches.

For each batch this tool updates every place a book must live:
  1. js/data.js      (lite metadata + lesson titles)
  2. js/data-full.js (full catalogue, fallback for TSB_LESSONS.all)
  3. data/lessons/<id>.js (summary, example, action, caveat, actionPlan)
  4. books/<id>.html (static SEO page from the current book page shell)
  5. books/index.html (new shelf listing)
  6. sitemap.xml

Run from repo root: py tools/b434/ingest434.py b1
Idempotent: books already present are skipped (pages fixed up if missing).
"""
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.chdir(ROOT)
E = lambda s: html.escape(str(s or ""), quote=True)
TODAY = "2026-12-19"
BODY = ("summary", "example", "action")
EXTRA = ("caveat", "actionPlan")


def load_batch(which):
    files = sorted(glob.glob("tools/b434/books_*.py"))
    if which:
        files = [f for f in files if os.path.basename(f).startswith("books_" + which)]
    out = []
    for f in files:
        ns = {}
        exec(open(f, encoding="utf-8").read(), ns)
        out.extend(ns["BOOKS"])
    return out


def validate(books, existing):
    errs = []
    seen = set()
    for b in books:
        bid = b.get("id", "")
        if not re.match(r"^[a-z0-9][a-z0-9-]*$", bid):
            errs.append("%s: bad id" % bid)
        if bid in seen:
            errs.append("%s: duplicate id" % bid)
        seen.add(bid)
        for k in ("title", "author", "year", "category", "readTime", "tagline",
                  "oneLiner", "bigIdea", "quotes", "lessons", "actionPlan", "caveat"):
            if not b.get(k):
                errs.append("%s: missing %s" % (bid, k))
        if len(b.get("quotes", [])) < 2:
            errs.append("%s: needs 2 quotes" % bid)
        if len(b.get("actionPlan", [])) < 5:
            errs.append("%s: needs 5 action plan steps" % bid)
        if len(b.get("lessons", [])) != 6:
            errs.append("%s: needs 6 lessons" % bid)
        for i, l in enumerate(b.get("lessons", [])):
            for k in ("title", "chapter") + BODY:
                if not str(l.get(k, "")).strip():
                    errs.append("%s lesson %d: missing %s" % (bid, i + 1, k))
    return errs


def build_page(b, tpl):
    bid, t, a, n = b["id"], b["title"], b["author"], len(b["lessons"])
    head_end = tpl.index('<main class="seopage">')
    foot_start = tpl.rindex("</main>")
    desc = "%s by %s: the small read. %s" % (t, a, b["oneLiner"])
    desc = desc if len(desc) < 158 else desc[:155].rsplit(" ", 1)[0] + "\u2026"
    title = "%s Summary: %d Lessons &amp; Action Steps \u00b7 %s Read | TheSmallBook" % (E(t), n, b["readTime"].replace(" min", "-Min"))
    head = tpl[:head_end].replace("mandi-math", bid)
    head = re.sub(r"<title>.*?</title>", "<title>%s</title>" % title, head, flags=re.S)
    head = re.sub(r'(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"',
                  lambda m: m.group(1) + E(desc) + '"', head)
    head = re.sub(r'(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*"',
                  lambda m: m.group(1) + title + '"', head)
    ld = [{"@context": "https://schema.org", "@type": "Article",
           "headline": t + " - Summary & Key Lessons",
           "about": {"@type": "Book", "name": t, "author": {"@type": "Person", "name": a},
                     "datePublished": str(b["year"])},
           "author": {"@type": "Person", "name": "Jash Gandhi", "url": "https://thesmallbook.in/about.html"},
           "publisher": {"@type": "Organization", "name": "TheSmallBook", "url": "https://thesmallbook.in"},
           "mainEntityOfPage": "https://thesmallbook.in/books/%s.html" % bid}]
    head = re.sub(r'<script type="application/ld\+json">.*?</script>',
                  lambda m: '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>",
                  head, count=1, flags=re.S)
    m = ['<main class="seopage">\n', '    <header class="seohero">',
         '      <p class="seocrumb"><a href="../index.html">Library</a> \u203a <a href="index.html">Book summaries</a> \u203a %s</p>' % E(b["category"]),
         "      <h1>%s \u2014 Summary &amp; Key Lessons</h1>" % E(t),
         '      <p class="seometa">by %s \u00b7 %s \u00b7 %s \u00b7 \u23f1 %s read \u00b7 %d lessons</p>' % (E(a), b["year"], E(b["category"]), b["readTime"], n),
         '      <img class="seocover" src="../assets/covers/%s.jpg" alt="%s book cover" width="180" height="270" loading="eager">' % (bid, E(t)),
         '      <p class="seotagline">%s</p>' % E(b["tagline"]),
         '      <a class="btn btn--yellow" href="../book.html?id=%s">\U0001f4d6 OPEN THE FULL INTERACTIVE BREAKDOWN \u2192</a>' % bid,
         '      <p class="seolang">\U0001f310 Read it in Hindi, Hinglish, Gujarati, Tamil &amp; 22 more languages, with audio.</p>',
         "    </header>", '    <section class="seoblock">', "      <h2>\U0001f4a1 The Big Idea</h2>",
         "      <p>%s</p>" % E(b["bigIdea"]), "    </section>",
         '    <h2 class="seoh2">\U0001f9e0 The %d Key Lessons</h2>' % n]
    for i, l in enumerate(b["lessons"]):
        m += ['    <section class="seoblock">', "      <h3>Lesson %d: %s</h3>" % (i + 1, E(l["title"])),
              '      <p class="seochapter">%s</p>' % E(l["chapter"]),
              "      <p>%s</p>" % E(l["summary"]),
              "      <p><strong>\U0001f4d6 Example:</strong> %s <a href=\"../book.html?id=%s\">Read the full lesson \u2192</a></p>" % (E(l["example"]), bid),
              "      <p><strong>\u26a1 Do this:</strong> %s</p>" % E(l["action"]), "    </section>"]
    m += ['    <section class="seoblock">', "      <h2>\u2705 5-Step Action Plan</h2>",
          "      <ol>%s</ol>" % "".join("<li>%s</li>" % E(x) for x in b["actionPlan"]), "    </section>",
          '    <section class="seoblock seoblock--caveat">', "      <h2>\u26a0\ufe0f When This Doesn\u2019t Work</h2>",
          "      <p>%s</p>" % E(b["caveat"]), "    </section>"]
    if b.get("graveLink"):
        m += ['    <section class="seoblock seoblock--grave">', "      <h2>\U0001f480 The Graveyard Proves It</h2>",
              '      <p><a href="../graveyard.html#grave=%s">Read the related case study \u2192</a></p>' % b["graveLink"], "    </section>"]
    m += ['    <section class="seoblock">', "      <h2>\U0001f4ac Key Quotes from %s</h2>" % E(t),
          "      <ul>%s</ul>" % "".join("<li>\u201c%s\u201d</li>" % E(q) for q in b["quotes"]), "    </section>",
          '    <section class="seoblock seocta">', '      <a class="btn btn--yellow" href="../book.html?id=%s">\U0001f4d6 READ THE FULL BREAKDOWN</a>' % bid,
          "      <p>Interactive version: mark lessons as read, listen in your language, share quote cards.</p>", "    </section>",
          '    <section class="seoblock tsb-seo413-links"><h2>Keep exploring</h2><ul>'
          '<li><a href="index.html">All book summaries</a></li>'
          '<li><a href="../topics/index.html">Walk a topic shelf</a></li>'
          '<li><a href="../authors/index.html">Browse authors</a></li>'
          '<li><a href="../graveyard.html">Warnings from the Graveyard</a></li></ul></section>']
    tail = tpl[foot_start:].replace("mandi-math", bid)
    return head + "\n".join(m) + "\n  " + tail


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else None
    raw = open("js/data.js", encoding="utf-8").read()
    nl = raw.index("\n")
    line, tail = raw[:nl], raw[nl:]
    assert line.startswith("const BOOKS = "), line[:40]
    lite = json.loads(line[len("const BOOKS = "):].rstrip(";"))
    existing = {b["id"] for b in lite}
    books = load_batch(which)
    errs = validate(books, existing)
    if errs:
        print("VALIDATION FAILED:\n  " + "\n  ".join(errs))
        sys.exit(1)

    full_src = open("js/data-full.js", encoding="utf-8").read()
    fa, fb = full_src.index("["), full_src.rindex("];")
    full = json.loads(full_src[fa:fb + 1])
    if not full_src[fb + 2:].lstrip().startswith("if (typeof window"):
        raise SystemExit("data-full.js tail moved; abort")

    tpl = open("books/mandi-math.html", encoding="utf-8").read()
    os.makedirs("data/lessons", exist_ok=True)
    new_ids = []
    fresh_ids = [b["id"] for b in books if b["id"] not in existing]
    for b in books:
        open("books/%s.html" % b["id"], "w", encoding="utf-8").write(build_page(b, tpl))
    for b in books:
        if b["id"] not in fresh_ids:
            continue
        b = dict(b)
        b.setdefault("cover", "assets/covers/%s.jpg" % b["id"])
        b.setdefault("graveLink", "")
        new_ids.append(b["id"])
        body = [[l.get(k, "") for k in BODY] for l in b["lessons"]]
        ext = {k: b[k] for k in EXTRA if b.get(k)}
        txt = "TSB_LFILL(" + json.dumps(b["id"]) + "," + json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "," + json.dumps(ext, ensure_ascii=False, separators=(",", ":")) + ");\n"
        open("data/lessons/%s.js" % b["id"], "w", encoding="utf-8").write(txt)

        full_b = dict(b)
        full_b["lessons"] = [dict(l) for l in b["lessons"]]
        full_b.pop("cover", None)
        full_b["cover"] = "assets/covers/%s.jpg" % b["id"]
        full.append(full_b)

        lb = {"id": b["id"], "title": b["title"], "author": b["author"], "year": b["year"],
              "category": b["category"], "cover": b["cover"], "readTime": b["readTime"],
              "tagline": b["tagline"], "oneLiner": b["oneLiner"], "bigIdea": b["bigIdea"],
              "quotes": b["quotes"],
              "lessons": [{"title": l["title"], "chapter": l["chapter"]} for l in b["lessons"]],
              "graveLink": b["graveLink"],
              "lw": sum(len(str(l.get(k, "")).split()) for l in b["lessons"] for k in BODY)}
        lite.append(lb)

        if not os.path.exists(b["cover"]):
            print("WARN missing cover", b["cover"])

    open("js/data.js", "w", encoding="utf-8", newline="").write(
        "const BOOKS = " + json.dumps(lite, ensure_ascii=False, separators=(",", ":")) + ";" + tail)
    full_out = "const BOOKS = " + json.dumps(full, ensure_ascii=False, indent=2) + ";\nif (typeof window !== \"undefined\") window.BOOKS = BOOKS;\n"
    open("js/data-full.js", "w", encoding="utf-8", newline="").write(full_out)

    # books/index.html: append a shelf section for new books (once per book)
    idx = open("books/index.html", encoding="utf-8").read()
    rows = []
    byid = {b["id"]: b for b in lite}
    for bid in new_ids:
        if ('href="%s.html"' % bid) in idx:
            continue
        b = byid[bid]
        rows.append('<li><a href="%s.html"><b>%s</b></a> <span>%s \u00b7 %s \u00b7 %s \u00b7 6 lessons</span><p>%s</p></li>' % (
            bid, E(b["title"]), E(b["author"]), b["year"], E(b["category"]), E(b["oneLiner"])))
    if rows:
        sec = '<section class="seoblock tsb-new434" id="new-in-434"><h2>New in the library</h2><p>Freshly added summaries with six lessons, real examples and one action each.</p><ul class="seo413-list">%s</ul></section>\n' % "".join(rows)
        if '<section class="seoblock tsb-new434"' in idx:
            idx = idx.replace("</main>", sec.replace('<h2>', '<h2>').rstrip("\n") + "\n  </main>", 1) if False else idx
        idx = idx.replace("  </main>", sec + "  </main>", 1) if 'tsb-new434' not in idx else idx
        if 'tsb-new434' in idx and rows:
            # merge into existing section
            idx = re.sub(r'(<section class="seoblock tsb-new434".*?<ul class="seo413-list">)(.*?)(</ul></section>)',
                         lambda m: m.group(1) + m.group(2) + "".join(rows) + m.group(3), idx, count=1, flags=re.S)
        open("books/index.html", "w", encoding="utf-8").write(idx)

    # sitemap.xml
    sm = open("sitemap.xml", encoding="utf-8").read()
    add = ""
    for bid in new_ids:
        u = "https://thesmallbook.in/books/%s.html" % bid
        if u not in sm:
            add += "<url><loc>%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n" % (u, TODAY)
    if add:
        sm = sm.replace("</urlset>", add + "</urlset>")
        open("sitemap.xml", "w", encoding="utf-8").write(sm)

    print("ingest434 %s: %d books, total %d" % (which or "all", len(books), len(lite)))


if __name__ == "__main__":
    main()
