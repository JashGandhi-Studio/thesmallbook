#!/usr/bin/env python3
"""Redraw the Build 434 batch covers in the rich house cover style.

Per-book icon, deep or paper layout, no footer overlap. Also updates
tools/editions/editions.jsonl and js/editions-data.js spine colours.
Usage: py tools/covers434rich.py
"""
import glob, hashlib, json, math, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "covers")
W, H = 500, 750
WIN = "C:/Windows/Fonts/"
def _font(names, size):
    for p in names:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()
SERIF = lambda s: _font([WIN+"georgiab.ttf", WIN+"georgia.ttf"], s)
SANS  = lambda s: _font([WIN+"arial.ttf", WIN+"segoeui.ttf"], s)

PAL = {
 "Health": ("#1F4644", "#F5EEDD", "#D97B5A", "#F4EEE1", "#1D2B2A", "#2E7D74"),
 "Health & Body": ("#263C4D", "#F5EEDD", "#E8A33D", "#F2EBDC", "#202B35", "#C58A2E"),
 "Psychology": ("#3A2545", "#F5EBDD", "#D48AA8", "#F4EDE2", "#2B1D35", "#8E4A70"),
 "Psychology & Mind": ("#432536", "#F5EBDD", "#E3A25C", "#F4EDE2", "#33202A", "#A85B3C"),
 "Biography": ("#1A2A44", "#F5EEDD", "#D9A441", "#F3EDE0", "#1C2638", "#B78732"),
 "Culture": ("#23211E", "#F5EEDD", "#E8A33D", "#F4EEE1", "#231F1A", "#A85F35"),
 "Mindset": ("#234030", "#F5EEDD", "#E9B24B", "#F4EEE1", "#1E2E22", "#8C6A2B"),
 "Philosophy": ("#29231D", "#F5EEDD", "#D9A441", "#F3ECDF", "#241D17", "#A87A36"),
 "Mind & Spirit": ("#27304C", "#F4ECDD", "#E5B154", "#F4EEE1", "#212838", "#B2853C"),
 "Love & Relationships": ("#4A2733", "#F5EBDD", "#EAA37A", "#F5EDE2", "#3A2029", "#B76A4E"),
 "Reading & Learning": ("#4A2E23", "#F5EEDD", "#E9B04D", "#F4EEE1", "#3A231A", "#A66F2E"),
 "Science": ("#1B3740", "#F5EEDD", "#E3A94D", "#F3EEE0", "#1A2C32", "#A87F35"),
 "Family & Parenting": ("#31402A", "#F5EEDD", "#EBC06B", "#F4EEE1", "#2A3524", "#9A7A38"),
 "Finance": ("#1D3B33", "#F5EEDD", "#E3B04B", "#F4EEE1", "#1D2E28", "#9A7931"),
 "Future & Technology": ("#17253E", "#F5EEDD", "#6FB6E8", "#F2EDE2", "#1B2637", "#3D7FA8"),
 "Nature & Planet": ("#1F3A2B", "#F5EEDD", "#A9C48C", "#F3EEE0", "#203026", "#5F7F49"),
}
ICONS = {
 "obesity-code":"fork","diabetes-code":"drop","hungry-brain":"brain","good-calories-bad-calories":"apple",
 "big-fat-surprise":"avocado","starting-strength":"dumbbell","oxygen-advantage":"wind","move-your-dna":"figure",
 "mistakes-were-made":"mask","moral-animal":"scale","benjamin-franklin":"kite","alexander-hamilton":"feather",
 "titan":"crown","grant":"star","leonardo-da-vinci":"vitruvian","glass-castle":"castle",
 "amusing-ourselves-to-death":"tv","attention-merchants":"megaphone","mini-habits":"steps","bounce":"ball",
 "walden":"leaf","myth-of-sisyphus":"boulder","nicomachean-ethics":"column","genealogy-of-morals":"scroll",
 "wherever-you-go":"path","radical-acceptance":"lotus","miracle-of-mindfulness":"bell","mastery-of-love":"heart",
 "how-to-read-a-book":"openbook","structure-of-scientific-revolutions":"flask","happy-sleeper":"moon",
 "bringing-up-bebe":"balloon","no-drama-discipline":"speech","how-children-succeed":"seedling",
 "self-driven-child":"key","unconditional-parenting":"hands","blank-slate":"slate","better-angels":"wings",
 "greatest-show-on-earth":"eye","investors-manifesto":"chart","gene":"helix","elegant-universe":"atom",
 "superintelligence":"chip","life-3-0":"galaxy","surveillance-capitalism":"camera","future-is-faster":"rocket",
 "half-earth":"earth","uninhabitable-earth":"thermometer","finding-the-mother-tree":"tree","sand-county-almanac":"bird",
}

def hexrgb(h): h=h.lstrip("#"); return tuple(int(h[i:i+2],16) for i in (0,2,4))
def lum(c): return (0.299*c[0]+0.587*c[1]+0.114*c[2])/255.0
def mix(a,b,k): return tuple(int(a[i]+(b[i]-a[i])*k) for i in range(3))
def shading(h, f):
    c = hexrgb(h); return "#%02x%02x%02x" % ((max(0,min(255,int(v*f)))) for v in c)

def spaced(d, x, y, text, font, fill, sp=2.2):
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + sp
    return x

def wrap(d, text, font, maxw, maxlines=3):
    words, lines, cur = text.split(), [], ""
    for wd in words:
        t = (cur + " " + wd).strip()
        if d.textlength(t, font=font) <= maxw or not cur: cur = t
        else:
            lines.append(cur); cur = wd
    if cur: lines.append(cur)
    if len(lines) > maxlines:
        lines = lines[:maxlines]
        last = lines[-1]
        while d.textlength(last + "…", font=font) > maxw and len(last) > 1: last = last[:-1]
        lines[-1] = last.rstrip() + "…"
    return lines

def load_books():
    books = []
    for f in sorted(glob.glob(os.path.join(ROOT, "tools", "b434", "books_*.py"))):
        ns = {}; exec(open(f, encoding="utf-8").read(), ns); books.extend(ns["BOOKS"])
    return books

def draw_icon(d, kind, cx, cy, s, fg, hi, bg):
    w = max(4, int(s * 0.125))
    def L(pts, col=None, ww=None):
        col = col or fg; ww = ww or w
        d.line(pts, fill=col, width=ww, joint="curve")
        for x, y in pts:
            d.ellipse([x-ww/2, y-ww/2, x+ww/2, y+ww/2], fill=col)
    def O(x, y, r, col=None, ww=None):
        col = col or fg; ww = ww or w
        d.ellipse([x-r, y-r, x+r, y+r], outline=col, width=ww)
    def F(x, y, r, col=None):
        d.ellipse([x-r, y-r, x+r, y+r], fill=col or fg)
    def R(x1, y1, x2, y2, col=None, ww=None, rr=0, outline=None, fill=None):
        col = outline or col or fg; ww = ww or w
        d.rounded_rectangle([x1, y1, x2, y2], radius=rr, outline=col, width=ww, fill=fill)
    k = kind
    if k == "fork":
        O(cx - s*0.35, cy + s*0.05, s*0.62)
        x = cx + s*0.5
        L([(x-9, cy-s*0.75), (x-9, cy-s*0.25)], ww=max(3, w-2))
        L([(x+9, cy-s*0.75), (x+9, cy-s*0.25)], ww=max(3, w-2))
        L([(x, cy-s*0.8), (x, cy+s*0.75)])
        L([(x-18, cy-s*0.6), (x-18, cy-s*0.15), (x+18, cy-s*0.15), (x+18, cy-s*0.6)], ww=max(3, w-2))
    elif k == "drop":
        d.polygon([(cx, cy-s*0.85), (cx+s*0.62, cy+s*0.1), (cx, cy+s*0.85), (cx-s*0.62, cy+s*0.1)], fill=fg)
        O(cx, cy+s*0.12, s*0.55, col=bg, ww=max(3, w-2)); F(cx, cy+s*0.18, s*0.42, bg)
        d.arc([cx-s*0.35, cy-s*0.3, cx+s*0.25, cy+s*0.4], 110, 210, fill=fg, width=max(4, w-2))
    elif k == "brain":
        O(cx - s*0.32, cy, s*0.55); O(cx + s*0.32, cy, s*0.55)
        L([(cx, cy-s*0.62), (cx, cy+s*0.62)])
        for dy in (-0.3, 0, 0.3):
            L([(cx-s*0.6, cy+dy*s), (cx-s*0.2, cy+dy*s)], ww=max(3, w-2))
            L([(cx+s*0.2, cy+dy*s), (cx+s*0.6, cy+dy*s)], ww=max(3, w-2))
        L([(cx-s*0.5, cy+s*0.55), (cx-s*0.5, cy+s*0.8), (cx-s*0.2, cy+s*0.8)], ww=max(3, w-2))
    elif k == "apple":
        O(cx, cy + s*0.12, s*0.64)
        L([(cx, cy-s*0.52), (cx+s*0.08, cy-s*0.82)])
        d.pieslice([cx+s*0.02, cy-s*0.98, cx+s*0.52, cy-s*0.58], 200, 350, fill=hi)
        d.arc([cx-s*0.38, cy-s*0.15, cx-s*0.08, cy+s*0.3], 90, 190, fill=hi, width=max(4, w-2))
    elif k == "avocado":
        O(cx, cy, s*0.68); F(cx, cy+s*0.08, s*0.28, hi); F(cx, cy+s*0.1, s*0.2, fg)
        L([(cx-s*0.05, cy-s*0.62), (cx-s*0.05, cy-s*0.9)])
        d.pieslice([cx-s*0.08, cy-s*1.02, cx+s*0.46, cy-s*0.6], 195, 345, fill=fg)
    elif k == "dumbbell":
        L([(cx-s*0.68, cy), (cx+s*0.68, cy)], ww=w+2)
        for dx in (-0.62, 0.62):
            d.rounded_rectangle([cx+dx*s-9, cy-s*0.5, cx+dx*s+9, cy+s*0.5], 5, fill=fg)
        for dx in (-0.9, 0.9):
            d.rounded_rectangle([cx+dx*s-11, cy-s*0.36, cx+dx*s+11, cy+s*0.36], 5, fill=hi)
    elif k == "wind":
        for i, yy in enumerate((-0.38, 0, 0.38)):
            y = cy + yy*s; x2 = cx + s*(0.75 if i != 1 else 0.95)
            L([(cx-s*0.85, y), (cx+s*0.35, y)])
            d.arc([x2-s*0.34, y-s*0.34, x2+s*0.1, y+s*0.04], 140, 330, fill=fg, width=w)
        F(cx + s*0.55, cy + s*0.02, w*0.5, hi)
    elif k == "figure":
        F(cx + s*0.08, cy - s*0.7, s*0.2)
        L([(cx - s*0.08, cy - s*0.42), (cx + s*0.05, cy + s*0.12)])
        L([(cx + s*0.05, cy + s*0.12), (cx - s*0.48, cy + s*0.72)])
        L([(cx + s*0.05, cy + s*0.12), (cx + s*0.52, cy + s*0.38), (cx + s*0.55, cy + s*0.76)])
        L([(cx - s*0.55, cy - s*0.18), (cx + s*0.58, cy - s*0.3)])
    elif k == "mask":
        d.polygon([(cx-s*0.72, cy-s*0.48),(cx+s*0.05, cy-s*0.7),(cx+s*0.05, cy+s*0.55),(cx-s*0.72, cy+s*0.3)], outline=fg, width=w)
        d.polygon([(cx+s*0.72, cy-s*0.38),(cx-s*0.05, cy-s*0.6),(cx-s*0.05, cy+s*0.58),(cx+s*0.72, cy+s*0.32)], outline=hi, width=w)
        F(cx-s*0.38, cy-s*0.12, w*0.7); F(cx-s*0.16, cy-s*0.15, w*0.7)
        F(cx+s*0.22, cy-s*0.08, w*0.7, hi); F(cx+s*0.44, cy-s*0.04, w*0.7, hi)
        d.arc([cx-s*0.44, cy+s*0.02, cx-s*0.12, cy+s*0.3], 20, 150, fill=fg, width=max(3,w-2))
        d.arc([cx+s*0.16, cy+s*0.1, cx+s*0.5, cy+s*0.38], 20, 150, fill=hi, width=max(3,w-2))
    elif k == "scale":
        L([(cx, cy-s*0.75), (cx, cy+s*0.72)]); L([(cx-s*0.62, cy-s*0.55), (cx+s*0.62, cy-s*0.55)])
        L([(cx-s*0.7, cy+s*0.72), (cx+s*0.7, cy+s*0.72)])
        for dx in (-0.6, 0.6):
            x = cx + dx*s; L([(x, cy-s*0.55), (x-s*0.26, cy+s*0.08)]); L([(x, cy-s*0.55), (x+s*0.26, cy+s*0.08)])
            d.arc([x-s*0.32, cy-s*0.02, x+s*0.32, cy+s*0.32], 0, 180, fill=fg, width=w)
        F(cx, cy-s*0.82, w*0.75, hi)
    elif k == "kite":
        d.polygon([(cx, cy-s*0.82),(cx+s*0.55, cy-s*0.12),(cx, cy+s*0.52),(cx-s*0.55, cy-s*0.12)], outline=fg, width=w)
        L([(cx-s*0.55, cy-s*0.12), (cx+s*0.55, cy-s*0.12)], hi)
        L([(cx, cy-s*0.82), (cx, cy+s*0.52)], hi)
        L([(cx, cy+s*0.52), (cx+s*0.22, cy+s*0.82), (cx-s*0.12, cy+s*0.95)], ww=max(3,w-2))
    elif k == "feather":
        L([(cx-s*0.62, cy+s*0.7), (cx+s*0.32, cy-s*0.32)])
        d.arc([cx-s*0.1, cy-s*0.88, cx+s*0.78, cy+s*0.02], 120, 320, fill=fg, width=w)
        d.arc([cx-s*0.42, cy-s*0.62, cx+s*0.48, cy+s*0.28], 120, 320, fill=fg, width=w)
        for i in range(4):
            t = i/4.0; x = cx + s*(0.02 + t*0.38); y = cy - s*(0.08 + t*0.5)
            L([(x, y), (x+s*0.28, y-s*0.12)], ww=max(3,w-2))
    elif k == "crown":
        d.polygon([(cx-s*0.75, cy+s*0.5),(cx-s*0.82, cy-s*0.45),(cx-s*0.36, cy+s*0.02),(cx, cy-s*0.72),(cx+s*0.36, cy+s*0.02),(cx+s*0.82, cy-s*0.45),(cx+s*0.75, cy+s*0.5)], outline=fg, width=w, fill=hi)
        L([(cx-s*0.75, cy+s*0.5), (cx+s*0.75, cy+s*0.5)])
        for dx in (-0.82, 0, 0.82): F(cx+dx*s, cy+(-0.78 if dx==0 else -0.5)*s, w*0.8, fg)
    elif k == "star":
        pts=[]
        for i in range(10):
            ang=-math.pi/2 + i*math.pi/5; r=s*(0.85 if i%2==0 else 0.36)
            pts.append((cx+math.cos(ang)*r, cy+math.sin(ang)*r))
        d.polygon(pts, fill=fg)
        F(cx, cy, s*0.12, bg)
    elif k == "vitruvian":
        O(cx, cy, s*0.78); R(cx-s*0.5, cy-s*0.5, cx+s*0.5, cy+s*0.5, hi)
        F(cx, cy-s*0.42, s*0.12, fg); L([(cx, cy-s*0.28),(cx, cy+s*0.18)])
        L([(cx-s*0.68, cy-s*0.08),(cx+s*0.68, cy-s*0.08)], ww=w-2)
        L([(cx, cy+s*0.18),(cx-s*0.3, cy+s*0.62)]); L([(cx, cy+s*0.18),(cx+s*0.3, cy+s*0.62)])
    elif k == "castle":
        R(cx-s*0.7, cy-s*0.1, cx+s*0.7, cy+s*0.66)
        for x1, x2 in ((-0.7,-0.42),(0.42,0.7)):
            R(cx+x1*s, cy-s*0.58, cx+x2*s, cy+s*0.2); d.rectangle([cx+(x1+0.05)*s, cy-s*0.72, cx+(x1+0.15)*s, cy-s*0.58], fill=fg)
        for i in range(4):
            x = cx-s*0.32 + i*s*0.18; d.rectangle([x, cy-s*0.16, x+s*0.12, cy+s*0.02], fill=fg)
        d.pieslice([cx-s*0.2, cy+s*0.22, cx+s*0.2, cy+s*0.8], 180, 360, fill=fg)
    elif k == "tv":
        R(cx-s*0.78, cy-s*0.55, cx+s*0.78, cy+s*0.34, rr=10)
        R(cx-s*0.62, cy-s*0.4, cx+s*0.62, cy+s*0.2, hi, ww=max(3,w-2), rr=6)
        L([(cx, cy+s*0.34), (cx, cy+s*0.62)]); L([(cx-s*0.34, cy+s*0.64), (cx+s*0.34, cy+s*0.64)])
        L([(cx-s*0.2, cy-s*0.55), (cx, cy-s*0.82), (cx+s*0.26, cy-s*0.56)], ww=max(3,w-2))
    elif k == "megaphone":
        d.polygon([(cx-s*0.62, cy-s*0.16),(cx+s*0.5, cy-s*0.66),(cx+s*0.5, cy+s*0.34),(cx-s*0.62, cy+s*0.18)], outline=fg, width=w, fill=hi)
        L([(cx-s*0.34, cy+s*0.18), (cx-s*0.26, cy+s*0.62), (cx-s*0.02, cy+s*0.62), (cx-s*0.12, cy+s*0.2)])
        d.arc([cx+s*0.42, cy-s*0.78, cx+s*0.95, cy+s*0.46], -55, 55, fill=fg, width=max(4,w-2))
        d.arc([cx+s*0.2, cy-s*1.0, cx+s*1.05, cy+s*0.75], -50, 50, fill=hi, width=max(3,w-3))
    elif k == "steps":
        L([(cx-s*0.82, cy+s*0.68), (cx-s*0.82, cy+s*0.2), (cx-s*0.28, cy+s*0.2), (cx-s*0.28, cy-s*0.24), (cx+s*0.26, cy-s*0.24), (cx+s*0.26, cy-s*0.68), (cx+s*0.82, cy-s*0.68)])
        L([(cx-s*0.82, cy+s*0.68), (cx+s*0.82, cy+s*0.68)], hi)
        F(cx-s*0.55, cy-s*0.24, w*0.6, hi)
    elif k == "ball":
        O(cx, cy, s*0.8); d.arc([cx-s*0.8, cy-s*0.45, cx+s*0.8, cy+s*1.15], 200, 340, fill=fg, width=w)
        d.arc([cx-s*0.85, cy-s*0.15, cx+s*0.85, cy+s*0.95], 195, 345, fill=fg, width=w)
        d.arc([cx-s*0.35, cy-s*0.82, cx+s*0.4, cy+s*0.82], 110, 250, fill=hi, width=w)
    elif k == "leaf":
        d.polygon([(cx-s*0.72, cy+s*0.62),(cx-s*0.56, cy-s*0.2),(cx+s*0.1, cy-s*0.8),(cx+s*0.68, cy-s*0.62),(cx+s*0.4, cy+s*0.2)], outline=fg, width=w, fill=hi)
        L([(cx-s*0.72, cy+s*0.62), (cx+s*0.46, cy-s*0.42)])
        L([(cx-s*0.2, cy+s*0.02), (cx+s*0.16, cy-s*0.24)], ww=max(3,w-2))
        L([(cx+s*0.1, cy+s*0.3), (cx+s*0.4, cy+s*0.04)], ww=max(3,w-2))
    elif k == "boulder":
        L([(cx-s*0.85, cy+s*0.72), (cx+s*0.85, cy+s*0.72)])
        L([(cx-s*0.85, cy+s*0.72), (cx+s*0.62, cy-s*0.12)])
        F(cx+s*0.02, cy-s*0.32, s*0.42)
        F(cx+s*0.18, cy-s*0.45, s*0.14, hi)
        L([(cx-s*0.5, cy-s*0.55), (cx-s*0.15, cy-s*0.78), (cx+s*0.25, cy-s*0.7)], hi, ww=max(3,w-2))
    elif k == "column":
        d.polygon([(cx-s*0.8, cy-s*0.36),(cx, cy-s*0.82),(cx+s*0.8, cy-s*0.36)], outline=fg, width=w)
        L([(cx-s*0.76, cy-s*0.36),(cx+s*0.76, cy-s*0.36)])
        for dx in (-0.5, 0, 0.5):
            x = cx+dx*s; L([(x, cy-s*0.2),(x, cy+s*0.48)]); L([(x-s*0.08, cy-s*0.2),(x+s*0.08, cy-s*0.2)], ww=max(3,w-2)); L([(x-s*0.08, cy+s*0.44),(x+s*0.08, cy+s*0.44)], ww=max(3,w-2))
        L([(cx-s*0.82, cy+s*0.68),(cx+s*0.82, cy+s*0.68)]); L([(cx-s*0.66, cy+s*0.5),(cx+s*0.66, cy+s*0.5)])
    elif k == "scroll":
        R(cx-s*0.52, cy-s*0.62, cx+s*0.52, cy+s*0.56, rr=6)
        d.pieslice([cx-s*0.72, cy-s*0.84, cx-s*0.3, cy-s*0.42], 90, 270, fill=hi, outline=fg, width=w)
        d.pieslice([cx+s*0.3, cy+s*0.4, cx+s*0.72, cy+s*0.82], 270, 90, fill=hi, outline=fg, width=w)
        for dy in (-0.28, 0, 0.28): L([(cx-s*0.28, cy+dy*s),(cx+s*0.28, cy+dy*s)], ww=max(3,w-2))
    elif k == "path":
        d.polygon([(cx-s*0.26, cy+s*0.82),(cx-s*0.1, cy+s*0.2),(cx-s*0.42, cy-s*0.18),(cx-s*0.12, cy-s*0.62),(cx+s*0.24, cy-s*0.8),(cx+s*0.1, cy-s*0.34),(cx+s*0.44, cy+s*0.04),(cx+s*0.22, cy+s*0.82)], fill=hi)
        L([(cx, cy+s*0.7),(cx+s*0.02, cy+s*0.45)], fg, ww=max(3,w-2)); L([(cx-s*0.06, cy+s*0.15),(cx-s*0.02, cy-s*0.1)], fg, ww=max(3,w-2)); L([(cx-s*0.14, cy-s*0.38),(cx-s*0.06, cy-s*0.56)], fg, ww=max(3,w-2))
        F(cx+s*0.7, cy-s*0.66, w*0.9, fg); L([(cx+s*0.62, cy-s*0.3),(cx+s*0.62, cy+s*0.06)], fg)
    elif k == "lotus":
        for ang in (-38, 0, 38):
            d.arc([cx-s*0.22, cy-s*0.78, cx+s*0.22, cy+s*0.2], 180, 360, fill=fg, width=w)
            d.polygon([(cx, cy+s*0.48), (cx+math.sin(math.radians(ang))*s*0.2, cy-s*0.16), (cx+math.sin(math.radians(ang))*s*0.74, cy+s*0.3)], outline=fg, width=max(3,w-2))
        d.arc([cx-s*0.8, cy-s*0.2, cx+s*0.8, cy+s*0.6], 20, 160, fill=hi, width=w)
        L([(cx-s*0.6, cy+s*0.72),(cx+s*0.6, cy+s*0.72)])
    elif k == "bell":
        d.pieslice([cx-s*0.34, cy-s*0.76, cx+s*0.34, cy-s*0.08], 180, 360, fill=fg)
        d.polygon([(cx-s*0.64, cy+s*0.42),(cx-s*0.4, cy-s*0.12),(cx+s*0.4, cy-s*0.12),(cx+s*0.64, cy+s*0.42)], fill=fg)
        L([(cx-s*0.72, cy+s*0.42),(cx+s*0.72, cy+s*0.42)])
        O(cx, cy+s*0.58, s*0.2)
        F(cx, cy-s*0.84, w*0.8, hi)
        d.arc([cx-s*0.86, cy-s*0.6, cx-s*0.48, cy+s*0.2], 120, 230, fill=hi, width=max(3,w-2))
        d.arc([cx+s*0.48, cy-s*0.6, cx+s*0.86, cy+s*0.2], 310, 60, fill=hi, width=max(3,w-2))
    elif k == "heart":
        d.pieslice([cx-s*0.78, cy-s*0.64, cx+s*0.02, cy+s*0.16], 180, 360, fill=fg)
        d.pieslice([cx-s*0.02, cy-s*0.64, cx+s*0.78, cy+s*0.16], 180, 360, fill=fg)
        d.polygon([(cx-s*0.75, cy-s*0.06),(cx+s*0.75, cy-s*0.06),(cx, cy+s*0.78)], fill=fg)
        d.arc([cx-s*0.5, cy-s*0.44, cx-s*0.16, cy-s*0.06], 160, 280, fill=hi, width=max(4,w-2))
    elif k == "openbook":
        d.polygon([(cx, cy-s*0.44),(cx-s*0.78, cy-s*0.62),(cx-s*0.78, cy+s*0.44),(cx, cy+s*0.62)], outline=fg, width=w, fill=hi)
        d.polygon([(cx, cy-s*0.44),(cx+s*0.78, cy-s*0.62),(cx+s*0.78, cy+s*0.44),(cx, cy+s*0.62)], outline=fg, width=w, fill=hi)
        L([(cx, cy-s*0.44),(cx, cy+s*0.62)])
        for dy in (-0.24, 0.02, 0.28):
            L([(cx-s*0.6, cy+dy*s),(cx-s*0.14, cy+dy*s+4)], fg, ww=max(3,w-2)); L([(cx+s*0.14, cy+dy*s+4),(cx+s*0.6, cy+dy*s)], fg, ww=max(3,w-2))
    elif k == "flask":
        L([(cx-s*0.28, cy-s*0.76),(cx-s*0.28, cy-s*0.24),(cx-s*0.68, cy+s*0.56),(cx+s*0.68, cy+s*0.56),(cx+s*0.28, cy-s*0.24),(cx+s*0.28, cy-s*0.76)])
        L([(cx-s*0.42, cy-s*0.76),(cx+s*0.42, cy-s*0.76)])
        d.pieslice([cx-s*0.6, cy+s*0.02, cx+s*0.6, cy+s*0.6], 0, 180, fill=hi)
        F(cx-s*0.22, cy+s*0.2, w*0.55, fg); F(cx+s*0.1, cy+s*0.1, w*0.45, fg)
        F(cx+s*0.4, cy-s*0.34, w*0.7, hi); F(cx+s*0.62, cy-s*0.62, w*0.55, fg)
    elif k == "moon":
        F(cx, cy, s*0.74, hi); F(cx+s*0.34, cy-s*0.24, s*0.62, bg)
        F(cx+s*0.58, cy-s*0.56, w*0.8, hi); F(cx+s*0.8, cy-s*0.26, w*0.55, hi)
        for dx, dy in ((-0.35, 0.4), (0.18, 0.56), (0.62, 0.18)): F(cx+dx*s, cy+dy*s, w*0.55, fg)
    elif k == "balloon":
        O(cx, cy-s*0.12, s*0.62); d.polygon([(cx-s*0.08, cy+s*0.48),(cx+s*0.08, cy+s*0.48),(cx, cy+s*0.64)], fill=fg)
        L([(cx, cy+s*0.64),(cx-s*0.18, cy+s*0.8),(cx+s*0.14, cy+s*0.88)], ww=max(3,w-2))
        d.arc([cx-s*0.44, cy-s*0.6, cx-s*0.14, cy-s*0.1], 150, 250, fill=hi, width=max(4,w-2))
    elif k == "speech":
        d.rounded_rectangle([cx-s*0.8, cy-s*0.64, cx+s*0.28, cy+s*0.12], radius=16, outline=fg, width=w, fill=hi)
        d.polygon([(cx-s*0.42, cy+s*0.1),(cx-s*0.56, cy+s*0.44),(cx-s*0.14, cy+s*0.12)], fill=hi, outline=fg, width=w)
        d.rounded_rectangle([cx-s*0.1, cy-s*0.08, cx+s*0.8, cy+s*0.6], radius=16, outline=fg, width=w, fill=bg)
        d.polygon([(cx+s*0.32, cy+s*0.58),(cx+s*0.4, cy+s*0.86),(cx+s*0.06, cy+s*0.6)], fill=bg, outline=fg, width=w)
        for dx in (-0.5, -0.22): F(cx+dx*s, cy-s*0.26, w*0.6, fg)
        for dx in (0.16, 0.46): F(cx+dx*s, cy+s*0.26, w*0.6, fg)
    elif k == "seedling":
        L([(cx, cy+s*0.68),(cx, cy-s*0.2)]); L([(cx-s*0.68, cy+s*0.68),(cx+s*0.68, cy+s*0.68)], hi)
        d.pieslice([cx-s*0.7, cy-s*0.86, cx, cy-s*0.12], 190, 340, fill=fg)
        d.pieslice([cx, cy-s*0.98, cx+s*0.72, cy-s*0.22], 200, 350, fill=fg)
        d.arc([cx-s*0.42, cy+s*0.14, cx-s*0.08, cy+s*0.36], 200, 330, fill=hi, width=w)
    elif k == "key":
        O(cx-s*0.38, cy-s*0.26, s*0.36, fg)
        L([(cx-s*0.12, cy), (cx+s*0.7, cy+s*0.62)])
        L([(cx+s*0.38, cy+s*0.32),(cx+s*0.54, cy+s*0.18)]); L([(cx+s*0.56, cy+s*0.48),(cx+s*0.72, cy+s*0.34)])
        F(cx-s*0.38, cy-s*0.26, s*0.12, hi)
    elif k == "hands":
        d.arc([cx-s*0.86, cy-s*0.02, cx+s*0.86, cy+s*0.92], 190, 350, fill=fg, width=w)
        d.arc([cx-s*0.7, cy+s*0.14, cx+s*0.7, cy+s*0.96], 200, 340, fill=hi, width=max(3,w-2))
        d.pieslice([cx-s*0.28, cy-s*0.66, cx, cy-s*0.34], 180, 360, fill=hi); d.pieslice([cx, cy-s*0.66, cx+s*0.28, cy-s*0.34], 180, 360, fill=hi)
        d.polygon([(cx-s*0.26, cy-s*0.42),(cx+s*0.26, cy-s*0.42),(cx, cy-s*0.1)], fill=hi)
    elif k == "slate":
        R(cx-s*0.66, cy-s*0.72, cx+s*0.58, cy+s*0.58, rr=8)
        L([(cx-s*0.66, cy+s*0.7),(cx+s*0.68, cy+s*0.7)])
        d.polygon([(cx+s*0.24, cy+s*0.38),(cx+s*0.68, cy-s*0.08),(cx+s*0.52, cy-s*0.24),(cx+s*0.08, cy+s*0.22)], fill=hi, outline=fg, width=max(3,w-2))
        for dy in (-0.4, -0.1, 0.2): L([(cx-s*0.42, cy+dy*s),(cx+s*0.12, cy+dy*s)], ww=max(3,w-3))
    elif k == "wings":
        for sg in (-1, 1):
            pts=[(cx+sg*s*0.08, cy+s*0.3)]
            for i in range(4): pts.append((cx+sg*s*(0.34+i*0.16), cy-s*(0.14-i*0.12)))
            pts.append((cx+sg*s*0.08, cy-s*0.56))
            d.polygon(pts, outline=fg, width=w, fill=hi)
            L([(cx+sg*s*0.12, cy+s*0.1),(cx+sg*s*0.72, cy-s*0.1)], fg, ww=max(3,w-3))
        L([(cx-s*0.06, cy+s*0.3),(cx-s*0.06, cy+s*0.72)]); L([(cx+s*0.06, cy+s*0.3),(cx+s*0.06, cy+s*0.72)])
    elif k == "eye":
        d.polygon([(cx-s*0.86, cy),(cx, cy-s*0.5),(cx+s*0.86, cy),(cx, cy+s*0.5)], outline=fg, width=w)
        O(cx, cy, s*0.28, fg); F(cx, cy, s*0.11, hi); F(cx+s*0.08, cy-s*0.08, w*0.5, bg)
        for dx in (-0.5, 0, 0.5): L([(cx+dx*s, cy-s*0.72+abs(dx)*s*0.2),(cx+dx*s, cy-s*0.58+abs(dx)*s*0.2)], fg, ww=max(3,w-2))
    elif k == "chart":
        L([(cx-s*0.72, cy-s*0.72),(cx-s*0.72, cy+s*0.66),(cx+s*0.78, cy+s*0.66)])
        pts=[(cx-s*0.5, cy+s*0.34),(cx-s*0.16, cy-s*0.04),(cx+s*0.14, cy+s*0.16),(cx+s*0.56, cy-s*0.48)]
        L(pts, hi)
        for x, y in pts: F(x, y, w*0.8, fg)
        L([(cx+s*0.46, cy-s*0.56),(cx+s*0.62, cy-s*0.36)], fg, ww=max(3,w-2))
    elif k == "helix":
        for i in range(2):
            pts=[]
            for j in range(25):
                t=j/24.0; y=cy-s*0.82+t*s*1.64; x=cx+math.sin(t*math.pi*2+i*math.pi)*s*0.42
                pts.append((x,y))
            L(pts, fg if i==0 else hi)
        for t in (0.12, 0.32, 0.5, 0.68, 0.88):
            y=cy-s*0.82+t*s*1.64; x=math.cos(t*math.pi*2)*s*0.42
            L([(cx-x, y),(cx+x, y)], fg, ww=max(3,w-3))
    elif k == "atom":
        F(cx, cy, s*0.18, fg)
        for ang in (0, 60, 120):
            pts=[]
            for j in range(37):
                a=j/36.0*2*math.pi; x=math.cos(a)*s*0.78; y=math.sin(a)*s*0.32
                r=math.radians(ang); pts.append((cx+x*math.cos(r)-y*math.sin(r), cy+x*math.sin(r)+y*math.cos(r)))
            L(pts, hi if ang else fg, ww=max(4,w-1))
    elif k == "chip":
        R(cx-s*0.46, cy-s*0.46, cx+s*0.46, cy+s*0.46, rr=10); R(cx-s*0.22, cy-s*0.22, cx+s*0.22, cy+s*0.22, hi, rr=4)
        for t in (-0.26, 0, 0.26):
            L([(cx+t*s, cy-s*0.46),(cx+t*s, cy-s*0.72)]); L([(cx+t*s, cy+s*0.46),(cx+t*s, cy+s*0.72)])
            L([(cx-s*0.46, cy+t*s),(cx-s*0.72, cy+t*s)]); L([(cx+s*0.46, cy+t*s),(cx+s*0.72, cy+t*s)])
    elif k == "galaxy":
        pts=[]; pts2=[]
        for j in range(80):
            t=j/79.0; a=t*math.pi*3.6; r=s*0.78*t
            pts.append((cx+math.cos(a)*r, cy+math.sin(a)*r*0.62)); pts2.append((cx-math.cos(a)*r, cy-math.sin(a)*r*0.62))
        L(pts, fg); L(pts2, hi, ww=max(4,w-2)); F(cx, cy, s*0.2, fg)
        for x, y in ((cx+s*0.56, cy-s*0.5), (cx-s*0.6, cy+s*0.42), (cx+s*0.3, cy+s*0.58)): F(x, y, w*0.6, hi)
    elif k == "camera":
        R(cx-s*0.78, cy-s*0.44, cx+s*0.78, cy+s*0.52, rr=12); O(cx, cy+s*0.04, s*0.32, fg); F(cx, cy+s*0.04, s*0.13, hi)
        R(cx-s*0.26, cy-s*0.64, cx+s*0.2, cy-s*0.44, rr=5); F(cx+s*0.54, cy-s*0.22, w*0.65, hi)
        L([(cx-s*0.5, cy+s*0.52),(cx-s*0.5, cy+s*0.74),(cx+s*0.5, cy+s*0.74),(cx+s*0.5, cy+s*0.52)])
    elif k == "rocket":
        d.polygon([(cx, cy-s*0.86),(cx+s*0.38, cy-s*0.2),(cx+s*0.38, cy+s*0.34),(cx, cy+s*0.54),(cx-s*0.38, cy+s*0.34),(cx-s*0.38, cy-s*0.2)], outline=fg, width=w, fill=hi)
        O(cx, cy-s*0.12, s*0.2, fg); F(cx, cy-s*0.12, s*0.09, bg)
        for sg in (-1, 1):
            d.polygon([(cx+sg*s*0.36, cy+s*0.1),(cx+sg*s*0.74, cy+s*0.5),(cx+sg*s*0.36, cy+s*0.46)], fill=fg)
        d.polygon([(cx-s*0.16, cy+s*0.56),(cx, cy+s*0.9),(cx+s*0.16, cy+s*0.56)], fill=fg)
        F(cx, cy+s*0.7, s*0.08, hi)
    elif k == "earth":
        O(cx, cy, s*0.78, fg); d.ellipse([cx-s*0.78, cy-s*0.78, cx+s*0.78, cy+s*0.78], fill=hi)
        d.chord([cx-s*0.78, cy-s*0.78, cx+s*0.78, cy+s*0.78], -90, 90, fill=bg)
        O(cx, cy, s*0.78, fg)
        for dx, dy, rx, ry in ((-0.34,-0.3,0.24,0.15),(0.26,0.2,0.28,0.18),(-0.22,0.36,0.18,0.12)):
            d.ellipse([cx+(dx-rx)*s, cy+(dy-ry)*s, cx+(dx+rx)*s, cy+(dy+ry)*s], fill=fg)
    elif k == "thermometer":
        R(cx-s*0.16, cy-s*0.82, cx+s*0.16, cy+s*0.22, rr=16); F(cx, cy+s*0.42, s*0.32, fg); F(cx, cy+s*0.42, s*0.18, hi)
        L([(cx, cy+s*0.2),(cx, cy-s*0.44)], hi, ww=max(4,w-2))
        for dy in (-0.54, -0.34, -0.14, 0.06): L([(cx+s*0.28, cy+dy*s),(cx+s*0.5, cy+dy*s)], fg, ww=max(3,w-2))
        d.arc([cx+s*0.34, cy-s*0.86, cx+s*0.86, cy-s*0.34], 180, 340, fill=hi, width=w)
    elif k == "tree":
        F(cx, cy-s*0.26, s*0.48, fg); F(cx-s*0.42, cy-s*0.02, s*0.36, fg); F(cx+s*0.42, cy-s*0.02, s*0.36, fg); F(cx, cy+s*0.06, s*0.42, fg)
        F(cx-s*0.2, cy-s*0.42, s*0.1, hi); F(cx+s*0.28, cy-s*0.2, s*0.08, hi)
        R(cx-s*0.1, cy+s*0.26, cx+s*0.1, cy+s*0.72, fill=hi, outline=fg, ww=max(3,w-2))
        for dx in (-0.42, -0.22, 0.22, 0.42): L([(cx, cy+s*0.66),(cx+dx*s, cy+s*0.86)], hi, ww=max(3,w-2))
        L([(cx-s*0.62, cy+s*0.86),(cx+s*0.62, cy+s*0.86)], fg, ww=max(3,w-2))
    elif k == "bird":
        L([(cx-s*0.82, cy-s*0.18),(cx-s*0.38, cy-s*0.42),(cx, cy-s*0.02),(cx+s*0.38, cy-s*0.42),(cx+s*0.82, cy-s*0.18)])
        d.ellipse([cx-s*0.34, cy-s*0.08, cx+s*0.34, cy+s*0.3], fill=hi, outline=fg, width=w)
        F(cx+s*0.28, cy+s*0.02, w*0.65, fg); L([(cx+s*0.34, cy+s*0.06),(cx+s*0.64, cy+s*0.14)], fg, ww=max(3,w-2))
        L([(cx-s*0.4, cy+s*0.42),(cx+s*0.4, cy+s*0.42)], hi, ww=max(3,w-2))
    else:
        R(cx-s*0.56, cy-s*0.7, cx+s*0.56, cy+s*0.7, rr=6); L([(cx, cy-s*0.7),(cx, cy+s*0.7)])

def fit_title(d, text, maxw, start=54, stop=30, maxlines=3):
    for s in range(start, stop - 1, -2):
        f = SERIF(s); lines = wrap(d, text, f, maxw, maxlines)
        if "…" not in "\n".join(lines) and all(d.textlength(x, font=f) <= maxw for x in lines):
            return f, lines, s
    f = SERIF(stop); return f, wrap(d, text, f, maxw, maxlines), stop

def spaced_w(d, text, font, sp):
    return sum(d.textlength(ch, font=font) + sp for ch in text) - (sp if text else 0)

def draw_deep(d, b, fg, ac, bg, icon):
    cat = str(b.get("category") or "").upper(); year = str(b.get("year") or "")
    f11 = SANS(11); f12 = SANS(12)
    xr = W - 40 - spaced_w(d, cat, f12, 2.2)
    spaced(d, 40, 40, cat, f12, fg, 2.2); spaced(d, W - 52 - d.textlength(year, font=f12), 40, year, f12, fg, 2.0)
    d.line([(40 + spaced_w(d, cat, f12, 2.2) + 14, 47), (W - 76, 47)], fill=mix(fg, bg, 0.55), width=1)
    cyc = 264; rad = 104
    d.ellipse([W/2-rad-13, cyc-rad-13, W/2+rad+13, cyc+rad+13], outline=mix(ac, bg, 0.5), width=2)
    d.ellipse([W/2-rad, cyc-rad, W/2+rad, cyc+rad], fill=ac)
    draw_icon(d, icon, W/2, cyc, 58, (24, 22, 18), bg, ac)
    f, lines, size = fit_title(d, b["title"], W - 84, 52, 30, 3)
    lh = int(size * 1.12); y = 430
    for ln in lines:
        d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=fg); y += lh
    d.rounded_rectangle([W/2 - 24, y + 8, W/2 + 24, y + 12], 2, fill=ac)
    author = str(b.get("author") or "").upper(); imp = "THESMALLBOOK"
    fi = SANS(10); impw = spaced_w(d, imp, fi, 2.4); avail = W - 80 - impw - 26
    fs = 14
    while fs > 10 and spaced_w(d, author, SANS(fs), 1.6) > avail: fs -= 1
    spaced(d, 40, H - 52, author, SANS(fs), mix(fg, bg, 0.1), 1.6)
    spaced(d, W - 40 - impw, H - 52, imp, fi, mix(fg, bg, 0.38), 2.4)

def draw_paper(d, b, fg, ac, bg, icon):
    cat = str(b.get("category") or "").upper(); year = str(b.get("year") or "")
    f11 = SANS(11); f12 = SANS(12)
    d.ellipse([40, 44, 50, 54], fill=ac)
    spaced(d, 60, 39, cat, f12, fg, 2.2)
    spaced(d, W - 48 - d.textlength(year, font=f12), 39, year, f12, fg, 2.0)
    d.line([(40, 76), (W - 40, 76)], fill=mix(fg, bg, 0.72), width=1)
    d.ellipse([W - 96, 98, W - 48, 146], fill=ac)
    ic_top = (24, 22, 18) if lum(ac) > 0.52 else (247, 240, 228)
    draw_icon(d, icon, W - 72, 122, 15, ic_top, ac, ac)
    f, lines, size = fit_title(d, b["title"], W - 80, 58, 30, 3)
    lh = int(size * 1.08); y = 128
    for ln in lines:
        d.text((40, y), ln, font=f, fill=fg); y += lh
    d.rounded_rectangle([40, y + 20, 96, y + 24], 2, fill=ac)
    x1, y1, x2, y2 = W - 172, H - 176, W - 40, H - 44
    d.rounded_rectangle([x1, y1, x2, y2], radius=14, fill=ac)
    d.rounded_rectangle([x1 + 9, y1 + 9, x2 - 9, y2 - 9], radius=8, outline=fg, width=2)
    ic_card = (24, 22, 18) if lum(ac) > 0.52 else (247, 240, 228)
    draw_icon(d, icon, (x1 + x2) / 2, (y1 + y2) / 2 - 6, 42, ic_card, ac, ac)
    d.line([(x1 + 30, y2 - 30), (x2 - 30, y2 - 30)], fill=ic_card, width=3)
    author = str(b.get("author") or "").upper()
    fs = 20; avail = x1 - 40 - 22
    while fs > 10 and spaced_w(d, author, SANS(fs), 1.5) > avail: fs -= 1
    spaced(d, 40, H - 98, author, SANS(fs), fg, 1.5)
    spaced(d, 40, H - 56, "THESMALLBOOK", SANS(10), mix(fg, bg, 0.35), 2.4)

def draw_cover(b, path):
    h = int(hashlib.md5(b["id"].encode()).hexdigest(), 16)
    deep, ink, accent, pbg, pink, paccent = PAL.get(b["category"], PAL["Culture"])
    paper = (h % 100) < 32
    bg = hexrgb(pbg if paper else deep)
    im = Image.new("RGB", (W, H), bg); px = im.load()
    top = mix(bg, (255, 255, 255), 0.07); bot = mix(bg, (0, 0, 0), 0.08)
    for y in range(H):
        k = y / H; row = tuple(int(top[i] + (bot[i] - top[i]) * k) for i in range(3))
        for x in range(W): px[x, y] = row
    d = ImageDraw.Draw(im, "RGBA")
    fg = hexrgb(pink if paper else ink); ac = hexrgb(paccent if paper else accent)
    icon = ICONS.get(b["id"], "book")
    if paper: draw_paper(d, b, fg, ac, bg, icon)
    else: draw_deep(d, b, fg, ac, bg, icon)
    im.save(path, "JPEG", quality=92, optimize=True, progressive=True)
    return ("#%02x%02x%02x" % bg), ("#%02x%02x%02x" % fg), ("#%02x%02x%02x" % ac)

def enc_hex(v):
    return "".join(chr(97 + int(x, 16)) for x in v.lstrip("#").lower())

def update_editions(results):
    edpath = os.path.join(ROOT, "tools", "editions", "editions.jsonl")
    if os.path.exists(edpath):
        rows = []
        for line in open(edpath, encoding="utf-8"):
            if not line.strip(): continue
            e = json.loads(line)
            r = results.get(e.get("id"))
            if r: e["bg"], e["fg"], e["ac"], e["tc"] = r[0], r[1], r[2], r[1]
            rows.append(e)
        with open(edpath, "w", encoding="utf-8") as fh:
            for e in rows: fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    jspath = os.path.join(ROOT, "js", "editions-data.js")
    raw = open(jspath, encoding="utf-8").read()
    a = raw.index("{"); z = raw.rindex("}") + 1
    spines = json.loads(raw[a:z])
    for bid, (bg, fg, ac) in results.items():
        spines[bid] = enc_hex(bg) + enc_hex(fg) + enc_hex(ac)
    open(jspath, "w", encoding="utf-8").write(
        "/* TheSmallBook editions: generated from tools/editions/editions.jsonl. */\n"
        "window.TSB_ED = " + json.dumps(spines, separators=(",", ":")) + ";\n")

def main():
    books = load_books(); os.makedirs(OUT, exist_ok=True); results = {}
    for b in books:
        bg, fg, ac = draw_cover(b, os.path.join(OUT, b["id"] + ".jpg"))
        results[b["id"]] = (bg, fg, ac)
        print("%-32s %-8s %s" % (b["id"], ICONS.get(b["id"], "?"), bg))
    update_editions(results)
    print("redrew", len(results), "covers")

if __name__ == "__main__": main()



