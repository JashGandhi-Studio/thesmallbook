#!/usr/bin/env python3
"""Build 434: covers for the 50 new books, in the library cover language.

Reuses the Build 419 house system (PAPER / DISC covers, muted grounds,
serif title, spaced small caps) and redraws one cover per new book.
Usage: py tools/covers434.py            (all books in tools/b434/books_*.py)
       py tools/covers434.py b1         (one batch)
"""
import glob
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import covers417
import covers419


def _font(names, fallbacks):
    for p in names + fallbacks:
        if os.path.exists(p):
            return p
    return names[0]


WIN = "C:/Windows/Fonts/"
SERIF = _font([WIN + "georgiab.ttf", WIN + "georgia.ttf"], [covers419.SERIF])
SERIF_R = _font([WIN + "georgia.ttf"], [covers417.SERIF_R])
SANS = _font([WIN + "arial.ttf", WIN + "segoeui.ttf"], [covers419.SANS])
SANS_B = _font([WIN + "arialbd.ttf", WIN + "segoeuib.ttf"], [covers419.SANS_B])

covers417.SERIF = SERIF
covers417.SERIF_R = SERIF_R
covers417.SANS = SANS
covers417.SANS_B = SANS_B
covers419.SERIF = SERIF
covers419.SANS = SANS
covers419.SANS_B = SANS_B

covers417.FAMILY.update({
    "Health": (150, 186),
    "Psychology": (272, 318),
    "Psychology & Mind": (258, 292),
    "Biography": (24, 50),
    "Culture": (296, 338),
    "Mindset": (12, 32),
    "Philosophy": (236, 278),
    "Reading & Learning": (44, 76),
    "Science": (188, 232),
    "Finance": (36, 60),
    "Business": (200, 232),
    "Economics": (28, 62),
})


def load_books(which=None):
    books = []
    files = sorted(glob.glob(os.path.join(ROOT, "tools", "b434", "books_*.py")))
    if which:
        files = [f for f in files if os.path.basename(f).startswith("books_" + which)]
    for f in files:
        ns = {}
        exec(open(f, encoding="utf-8").read(), ns)
        books.extend(ns["BOOKS"])
    return books


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else None
    out_dir = os.path.join(ROOT, "assets", "covers")
    os.makedirs(out_dir, exist_ok=True)
    made = 0
    for b in load_books(which):
        book = {"id": b["id"], "title": b["title"], "author": b["author"],
                "year": b["year"], "category": b["category"]}
        fam, bg, ink, acc = covers419.make_cover(book, os.path.join(out_dir, b["id"] + ".jpg"))
        made += 1
        print("%-36s %-5s %s" % (b["id"], fam, bg))
    print("covers434: drawn", made)


if __name__ == "__main__":
    main()
