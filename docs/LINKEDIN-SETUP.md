# LinkedIn Setup — Jash Gandhi · TheSmallBook (do this once, ~15 minutes)

Why this matters for Google: when someone searches **"Jash Gandhi"**, Google
looks for proof that one real person stands behind the name. A LinkedIn
profile with your photo, your name, and TheSmallBook as your work is the
single strongest proof there is. It is also where your photo starts
appearing in Google Images for your name. The app is already wired:
the moment your profile exists, paste its URL into `js/config.js`
(`FOUNDER.LINKEDIN`) and the About page shows your LinkedIn button
automatically.

## 1 · Create the account

1. Go to **linkedin.com** → Join now → use your real email.
2. Name: **Jash Gandhi** (exactly this spelling everywhere — site,
   Instagram, GitHub, LinkedIn. Google connects one spelling to one person.)
3. Verify the email, finish the welcome steps, skip importing contacts.

## 2 · Your photo (this is the picture Google will show)

- Use the **same photo** as `assets/jash-gandhi.jpg` on the site if you
  can — the same face everywhere is how Google learns it is one person.
- Face clearly visible, plain background, no sunglasses, no group photo.
- Add a banner image too: the site's `assets/og-image.png` works.

## 3 · Copy-paste profile text

**Headline** (the line under your name — this is what Google shows):

```
Founder, TheSmallBook · Python & AI/ML Developer · Speaker & Workshop Facilitator · Mumbai
```

**About:**

```
I am Jash Gandhi, founder of TheSmallBook (thesmallbook.in) — a free
library of 660 book summaries, 4,933 lessons and 571 failure case
studies, with listening in 26 languages.

I design and build the platform end to end with Python and AI/ML: the
reading engine, on-device voice models, recommendations and data
pipelines. I also speak at institutions and run practical workshops
on reading, building with AI, and learning in public.

Open to: speaking invitations, workshops, collaborations and press.
```

**Experience → Add position:**

- Title: `Founder`
- Employment type: `Self-employed`
- Company: `TheSmallBook`
- Location: `Mumbai, Maharashtra, India`
- Start: your start year · tick "I currently work in this role"
- Description: `Building a free library of book summaries, lessons and failure case studies. 660 books, 4,933 lessons, 571 failure autopsies, listening in 26 languages.`
- Website (in Contact info): `https://thesmallbook.in`

**Contact info → Website:** `https://thesmallbook.in/about.html`
(this is your founder page — linking LinkedIn ↔ the site in both
directions is what makes Google connect name + photo + project)

**Skills (add these):** Python, Artificial Intelligence, Machine
Learning, Public Speaking, Workshop Facilitation, Web Development,
Content Strategy.

**Featured section → Add link:** `https://thesmallbook.in` —
title: "TheSmallBook — free book summaries & lessons".

## 4 · Make it findable

- Settings → Visibility → **Public profile: ON**. Make sure "Photo",
  "Headline" and "Current positions" are visible to everyone.
- Your public URL will look like `linkedin.com/in/jash-gandhi-xxxxxx`.
  If LinkedIn lets you customise it (Profile → Edit public profile &
  URL), choose **`jash-gandhi`** or the closest free version.

## 5 · Send me the URL — I finish the wiring

Reply in chat with your `linkedin.com/in/...` link. One line in
`js/config.js` (`FOUNDER.LINKEDIN`) then lights up:

- the **LinkedIn button** on your About ID card and founder card,
- your **`sameAs`** in the search schema on the home and About pages
  (that is the machine-readable proof Google uses to show your photo
  and profile for searches of your name).

## 6 · After that (10 more minutes, big effect)

1. **Google Search Console** (search.google.com/search-console, free):
   add `thesmallbook.in`, then Sitemaps → submit `sitemap.xml` and
   `sitemap-images.xml`. This asks Google to come and look — including
   at your pictures.
2. Post once on LinkedIn: "I built TheSmallBook…" with the site link
   and your photo. One real post makes the profile (and its photo)
   rank far faster.
3. Send me 2–3 more good photos of you in chat (workshops, speaking,
   desk). I will add them to your founder page and the image sitemap
   as `jash-gandhi-2.jpg`, `jash-gandhi-3.jpg` — more real photos on
   the page is what fills a Google Images row for your name.

**Honest timeline:** Google takes days to weeks to show new profiles
and pictures. Nobody can promise a date or a #1 spot — anyone who
does is guessing. What we control is making every signal correct and
consistent; that is what this page does.
