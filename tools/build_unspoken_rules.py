#!/usr/bin/env python3
"""Add the short 'Unspoken rules' block to every SEO page.

Targets:
  books/*.html      SEO book summaries
  ask/*.html        Ask the Library answer pages
  graveyard/*.html  Graveyard case files

Each page gets exactly three rules chosen from tools/ur-rules.json by how
well the rule words match the page text, plus a link to the full rule page,
the full rules index (unspokenrules.vercel.app) and the app page.

Run from the repo root:  python3 tools/build_unspoken_rules.py
Idempotent: the marked block is replaced, never duplicated.
"""
import glob
import hashlib
import html as htmlmod
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

RULES = json.load(open("tools/ur-rules.json", encoding="utf-8"))
UR = "https://unspokenrules.vercel.app"
START = "<!-- tsb-ur:start -->"
END = "<!-- tsb-ur:end -->"
BLOCK_RE = re.compile(r"\n?<!-- tsb-ur:start -->.*?<!-- tsb-ur:end -->", re.S)

STOP = set("""the a an and or of to in on for with how why what your you by is are it this that from
book books when who not at as be can do does its it's their they them then than so but if no yes
one two more most all any into out up down over under about after before while will would could
should must have has had was were there here we our us he she his her i me my""".split())

# Rules that read well on almost any page, used only when a page matches < 3 rules.
GENERAL = ["reciprocity", "social-proof", "scarcity", "contrast-effect", "authority",
           "commitment-and-consistency", "liking", "anchoring"]


def esc(s):
    s = str(s or "")
    for a, b in (("\u2014", " - "), ("\u2013", " - "), ("\u2019", "'"), ("\u2018", "'"),
                 ("\u201c", '"'), ("\u201d", '"'), ("\u2026", "...")):
        s = s.replace(a, b)
    return htmlmod.escape(s, quote=True)


def clean(s):
    s = htmlmod.unescape(str(s or ""))
    return re.sub(r"\s+", " ", s).strip()


def clip(s, n):
    s = clean(s)
    if len(s) <= n:
        return s
    return s[:n].rsplit(" ", 1)[0].rstrip(" ,.;:") + "..."


def page_text(html_text):
    t = re.sub(r"<script\b.*?</script>", " ", html_text, flags=re.S | re.I)
    t = re.sub(r"<style\b.*?</style>", " ", t, flags=re.S | re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    return clean(htmlmod.unescape(t)).lower()


def tokens(s):
    out = []
    for w in re.split(r"[^a-z0-9]+", str(s or "").lower()):
        if len(w) >= 4 and w not in STOP and w not in out:
            out.append(w)
    return out


RULE_META = []
for r in RULES:
    name_words = tokens(r.get("name", ""))
    slug_words = tokens(r.get("slug", "").replace("-", " "))
    what_words = [w for w in tokens(r.get("what", "")) if len(w) >= 5][:6]
    keys = []
    for w in name_words + slug_words:
        if w not in keys:
            keys.append(w)
    RULE_META.append((r, keys, what_words))


def pick_rules(text, seed):
    counts = {}
    for w in re.findall(r"[a-z0-9]+", text):
        counts[w] = counts.get(w, 0) + 1
    scored = []
    for r, keys, what_words in RULE_META:
        score = 0
        for w in keys:
            n = counts.get(w, 0)
            if n:
                score += 30 + min(n, 4) * 6
        for w in what_words[:4]:
            n = counts.get(w, 0)
            if n:
                score += 1
        if score > 0:
            scored.append((score, r["slug"], r))
    scored.sort(key=lambda x: (-x[0], x[1]))
    chosen = [x[2] for x in scored[:3]]
    if len(chosen) < 3:
        have = {r["slug"] for r in chosen}
        by_slug = {r["slug"]: r for r in RULES}
        # deterministic rotation; the page hash makes the fallback differ per page
        h = int(hashlib.md5(seed.encode("utf-8")).hexdigest()[:8], 16)
        pool = [by_slug[s] for s in GENERAL if s in by_slug and s not in have]
        start = h % max(1, len(pool))
        pool = pool[start:] + pool[:start]
        for r in pool:
            if len(chosen) >= 3:
                break
            chosen.append(r)
        if len(chosen) < 3:
            for r in RULES:
                if len(chosen) >= 3:
                    break
                if r not in chosen:
                    chosen.append(r)
    # rotate order by page hash so the same rule is not always first
    k = int(hashlib.md5((seed + "|order").encode("utf-8")).hexdigest()[:8], 16) % 3
    return chosen[k:] + chosen[:k]


def build_block(text, app_href, app_label, seed):
    rules = pick_rules(text, seed)
    lis = []
    for r in rules:
        slug = r["slug"]
        name = esc(r.get("name", slug))
        what = esc(clip(re.sub(r"^What it is\s+", "", clean(r.get("what", ""))), 150))
        counter = esc(clip(re.sub(r"^Counter:\s*", "", clean(r.get("counter", ""))), 120))
        line = ('<li><a href="%s/rules/%s.html" target="_blank" rel="noopener"><b>%s</b></a> - %s'
                % (UR, esc(slug), name, what))
        if counter:
            line += ' <span class="tsb-ur__counter"><b>Counter:</b> ' + counter + "</span>"
        line += "</li>"
        lis.append(line)
    return (START + "\n"
            '<section class="seoblock tsb-ur" id="unspoken-rules" aria-label="Unspoken rules">\n'
            "  <h2>Unspoken rules behind this page</h2>\n"
            '  <ol class="tsb-ur__list">\n    ' + "\n    ".join(lis) + "\n  </ol>\n"
            '  <p class="tsb-ur__links"><a href="' + UR + '/" target="_blank" rel="noopener">Read all '
            + str(len(RULES)) + ' Unspoken Rules</a> · <a href="' + esc(app_href) + '">' + esc(app_label) + "</a></p>\n"
            "</section>\n" + END + "\n")


def apply_file(path, app_href, app_label):
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    body = BLOCK_RE.sub("", text)
    if "</main>" in body:
        idx = body.rfind("</main>")
    elif "<footer" in body:
        idx = body.find("<footer")
    else:
        return False, "no main"
    seed = os.path.basename(path) + "|" + app_href
    block = build_block(page_text(body), app_href, app_label, seed)
    out = body[:idx] + block + body[idx:]
    if out != text:
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(out)
    return True, "ok"


def main():
    done, skipped = 0, []
    for path in sorted(glob.glob("books/*.html")):
        if os.path.basename(path) == "index.html":
            continue
        bid = os.path.splitext(os.path.basename(path))[0]
        ok, why = apply_file(path, "../book.html?id=" + bid, "Open the full book in TheSmallBook")
        if ok:
            done += 1
        else:
            skipped.append((path, why))
    for path in sorted(glob.glob("ask/*.html")):
        if os.path.basename(path) == "index.html":
            continue
        with open(path, encoding="utf-8") as fh:
            raw = fh.read()
        m = re.search(r"<h1[^>]*>(.*?)</h1>", raw, re.S | re.I)
        q = clean(re.sub(r"<[^>]+>", "", m.group(1))) if m else os.path.splitext(os.path.basename(path))[0]
        href = "../chat.html?arg=" + __import__("urllib.parse", fromlist=["quote"]).quote(q)
        ok, why = apply_file(path, href, "Ask this in the live library")
        if ok:
            done += 1
        else:
            skipped.append((path, why))
    for path in sorted(glob.glob("graveyard/*.html")):
        if os.path.basename(path) == "index.html":
            continue
        gid = os.path.splitext(os.path.basename(path))[0]
        ok, why = apply_file(path, "../graveyard.html#grave=" + gid, "Open this case file in TheSmallBook")
        if ok:
            done += 1
        else:
            skipped.append((path, why))
    print("Unspoken rules block applied to %d pages. Skipped: %d" % (done, len(skipped)))
    for p, why in skipped[:10]:
        print("  skip", p, why)


if __name__ == "__main__":
    main()
