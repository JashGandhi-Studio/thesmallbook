#!/usr/bin/env python3
"""
Rebuild sitemap.xml from the pages in the tree, and NEVER shrink it.

How it works:
- The existing sitemap.xml is the base. Every <url> already in it is kept
  exactly as it is, with its own lastmod, changefreq and priority. Running
  this script can add URLs, but it can never remove one.
- New public pages are found in the public folders below (books, authors,
  learn, ask, topics, pseo, graveyard, lang) and in the root allowlist.
  A page that carries a robots noindex tag is never added.
- New URLs get today's date as lastmod and the priority/changefreq of their
  section.
- Before writing, the script proves that no old URL was dropped and that no
  indexable public page in those folders is missing. If either check fails,
  it stops without touching sitemap.xml.

Private pages and pages that need a query string to mean anything (book.html,
reader.html, login, you, settings, profile, dm, chat, notifications,
og-builder, 404, commons, home, podcasts, kit) stay out. The tooling folders
robots.txt already disallows stay out too.

Usage:
    python tools/gen_sitemap.py          # add new public pages, never remove
    python tools/gen_sitemap.py --check  # report only, write nothing
"""
import datetime
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://thesmallbook.in/"
TODAY = datetime.date.today().isoformat()

# pages under the root that belong in a sitemap.
ROOT_PAGES = {
    "index.html": ("1.0", "daily"),
    "audio.html": ("0.9", "weekly"),
    "stories.html": ("0.7", "weekly"),
    "deepdive.html": ("0.7", "weekly"),
    "about.html": ("0.6", "monthly"),
    "notes.html": ("0.6", "weekly"),
    "quotes.html": ("0.6", "weekly"),
    "graveyard.html": ("0.6", "weekly"),
    "kids.html": ("0.6", "monthly"),
    "legal.html": ("0.5", "yearly"),
    "random.html": ("0.5", "weekly"),
    "store.html": ("0.6", "monthly"),
    "casefile.html": ("0.6", "monthly"),
    "story.html": ("0.6", "monthly"),
    "review.html": ("0.5", "monthly"),
    "write.html": ("0.5", "monthly"),
}

# public folders that are scanned recursively.
SECTIONS = [
    ("books", "0.8", "monthly"),
    ("graveyard", "0.6", "monthly"),
    ("graveyard/causes", "0.7", "monthly"),
    ("authors", "0.6", "monthly"),
    ("topics", "0.7", "monthly"),
    ("ask", "0.8", "weekly"),
    ("learn", "0.7", "monthly"),
    ("pseo", "0.7", "weekly"),
    ("pseo/vs", "0.6", "monthly"),
    ("pseo/best-books-on", "0.6", "monthly"),
    ("pseo/books-like", "0.6", "monthly"),
    ("lang", "0.6", "monthly"),
]

SKIP_NAMES = {"index-copy.html"}
URL_RE = re.compile(r"<url>.*?</url>", re.S)
LOC_RE = re.compile(r"<loc>(.*?)</loc>", re.S)
NOINDEX_RE = re.compile(
    r"<meta[^>]+name=[\"']robots[\"'][^>]*content=[\"'][^\"']*noindex", re.I)


def read_existing():
    """Return (header, [url blocks], {path: block}) from the current sitemap."""
    path = os.path.join(ROOT, "sitemap.xml")
    if not os.path.isfile(path):
        return None, [], {}
    with open(path, "r", encoding="utf-8", newline="") as fh:
        text = fh.read()
    blocks, seen = [], {}
    for m in URL_RE.finditer(text):
        block = m.group(0).strip()
        lm = LOC_RE.search(block)
        if not lm:
            continue
        loc = lm.group(1).strip()
        if not loc.startswith(BASE):
            continue
        rel = loc[len(BASE):]
        if rel in seen:
            continue
        seen[rel] = block
        blocks.append(block)
    return text, blocks, seen


def is_noindex(fp):
    try:
        with open(fp, "r", encoding="utf-8", errors="ignore") as fh:
            head = fh.read(12000)
    except OSError:
        return True
    return bool(NOINDEX_RE.search(head))


def section_for(rel):
    best = None
    for folder, pri, freq in SECTIONS:
        if rel.startswith(folder + "/"):
            if best is None or len(folder) > len(best[0]):
                best = (folder, pri, freq)
    return best


def discover(old_paths):
    """Every indexable public page on disk, with its priority and frequency.
    A URL already in the sitemap is trusted (it is kept verbatim), so only
    brand new files are opened to check for a robots noindex tag. That keeps
    the run fast even with 16,000 language pages."""
    rows = {}
    for name, (pri, freq) in ROOT_PAGES.items():
        fp = os.path.join(ROOT, name)
        if not os.path.isfile(fp):
            continue
        if name not in old_paths and is_noindex(fp):
            continue
        rows[name] = (pri, freq)
    for folder, pri, freq in SECTIONS:
        d = os.path.join(ROOT, folder)
        if not os.path.isdir(d):
            continue
        for dp, dn, fn in os.walk(d):
            dn[:] = [x for x in sorted(dn) if not x.startswith(".")]
            for f in sorted(fn):
                if not f.endswith(".html") or f in SKIP_NAMES:
                    continue
                fp = os.path.join(dp, f)
                rel = os.path.relpath(fp, ROOT).replace(os.sep, "/")
                if rel not in old_paths and is_noindex(fp):
                    continue
                sec = section_for(rel)
                rows[rel] = (sec[1], sec[2]) if sec else (pri, freq)
    return rows


def build():
    old_text, old_blocks, old = read_existing()
    public = discover(set(old))
    old_paths = set(old)
    missing_from_public = sorted(p for p in public if p not in old_paths)
    new_paths = [p for p in sorted(public) if p not in old_paths]
    new_paths.sort(key=lambda r: (r.count("/"), r))
    return old_text, old_blocks, old, public, missing_from_public, new_paths


def main():
    check_only = "--check" in sys.argv[1:]
    old_text, old_blocks, old, public, missing, new_paths = build()
    old_count = len(old)
    total = old_count + len(new_paths)

    print("existing sitemap urls: %d" % old_count)
    print("new public pages found: %d" % len(new_paths))
    for p in new_paths[:60]:
        print("   +", p)
    if len(new_paths) > 60:
        print("   ... and %d more" % (len(new_paths) - 60))
    print("sitemap would hold: %d urls" % total)
    print("public pages missing from the old sitemap (to be added): %d" % len(missing))

    if total < old_count:
        sys.exit("REFUSED: the new sitemap would be smaller than the old one")
    if missing and not new_paths:
        sys.exit("REFUSED: public pages are missing and could not be added")

    if check_only:
        print("check only: nothing written")
        sys.exit(1 if new_paths or missing else 0)

    new_blocks = []
    for rel in new_paths:
        pri, freq = public[rel]
        new_blocks.append(
            "<url><loc>%s%s</loc><lastmod>%s</lastmod><changefreq>%s</changefreq>"
            "<priority>%s</priority></url>" % (BASE, rel, TODAY, freq, pri))

    all_blocks = old_blocks + new_blocks
    listed = set(old) | set(new_paths)
    lost = sorted(set(old) - listed)
    if lost:
        sys.exit("REFUSED: old urls would be lost: %s" % ", ".join(lost[:5]))
    if len(all_blocks) < old_count:
        sys.exit("REFUSED: the new sitemap would be smaller than the old one")

    parts = ["<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
             "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">"]
    parts.extend(all_blocks)
    parts.append("</urlset>")
    out = "\n".join(parts) + "\n"
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(out)
    print("sitemap.xml written with %d urls (%d kept, %d added)"
          % (len(all_blocks), old_count, len(new_blocks)))

    # final proof: every old URL is still in the file on disk
    with open(os.path.join(ROOT, "sitemap.xml"), "r", encoding="utf-8") as fh:
        written = fh.read()
    written_locs = set(LOC_RE.findall(written))
    gone = [p for p in old if (BASE + p) not in written_locs]
    if gone:
        sys.exit("ERROR: %d old urls missing from the written sitemap" % len(gone))
    print("verified: all %d old urls are still present" % old_count)


if __name__ == "__main__":
    main()
