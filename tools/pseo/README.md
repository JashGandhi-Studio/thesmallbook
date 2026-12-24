# TheSmallBook pSEO engine (build 438)

Static, crawlable pages generated from the same book + graveyard data the app uses.
No server framework, no build step on the host: everything is plain HTML files in `repo/`.

## Routes

| Route | File | Indexable | Source |
|---|---|---|---|
| `/book/<slug>/` | `book/<slug>/index.html` | yes | `build-books.js` |
| `/book/<slug>/<lang>/` (hi, mr, ta, es, pt, id, ur) | `book/<slug>/<lang>/index.html` | **noindex,follow** until it passes the 400-word gate | `build-books.js` |
| `/books/<slug>.html` | redirect stub (`rel=canonical` + `meta refresh` + `location.replace`) | no | `build-books.js` |
| `/graveyard/<slug>/` | `graveyard/<slug>/index.html` | yes | `build-graveyard.js` |
| `/graveyard/index.html` | A–Z hub of all cases | yes | `build-graveyard.js` |
| `/graveyard/<slug>.html` | redirect stub | no | `build-graveyard.js` |
| `/topics/<intent-slug>/` | 49 intent hubs, 5 curated books each | yes | `build-topics.js` |
| `/directory/` + 6 section pages | HTML sitemap: every page in 2 clicks | yes | `build-directory.js` |

Old URLs are not deleted. They answer with a canonical + instant redirect, so existing links and search results move to the new URL.

## Schema (JSON-LD on every page)

- Book page: `Book` + `Article` + `BreadcrumbList` + `FAQPage` + `ItemList` (table of contents).
- Graveyard page: existing case schema + `BreadcrumbList` (+ `FAQPage` when missing).
- Topic hub: `Article` + `ItemList` + `BreadcrumbList` + `FAQPage`.
- Directory: `CollectionPage` + `ItemList` + `BreadcrumbList`.

## Internal link mesh

Every book page links to 3 related books, 1 linked Graveyard case, its top 5 language versions, the 26-language switcher, topic shelf, author, `/books/`, `/graveyard/` and `/directory/`.
Every graveyard page links to its antidote book, 3 related cases, 3 related books and `/graveyard/`.
Homepage footer links to `/directory/`; `/books/` and all generated pages link to `/directory/`.

## Sitemaps

`sitemap.xml` is a `<sitemapindex>`:

| Child | Contents |
|---|---|
| `sitemap-books.xml` | 950 `/book/<slug>/` with `xhtml:link` `hreflang` (`en`, `x-default`) |
| `sitemap-graveyard.xml` | `/graveyard/`, 604 case pages, 9 cause pages |
| `sitemap-languages.xml` | 23 `/lang/<code>/index.html` hubs with `hreflang` alternates |
| `sitemap-learn.xml` | `learn/` (421), `ask/` (84), `topics/` (15 old + 49 new hubs) |
| `sitemap-pseo.xml` | `books-like`, `best-books-on`, `vs`, `when`, `authors/` |
| `sitemap-pages.xml` | public root pages, `/books/`, `/directory/` |

Rule: no `noindex` URL is listed. `sitemap-images.xml` is unchanged.

### Why the URL count dropped (19,059 → 2,912)

Build 435 added 16,239 `lang/<code>/books/*.html` pages: machine-translated pages of about 230 words each. They were 85% of the old sitemap and duplicate English content. In build 438 they are `noindex,follow`, removed from the sitemap, and their canonical points to the new `/book/<slug>/<lang>/` page. The 23 `lang/<code>/index.html` hubs (~5,100 words each) stay indexable. This is the one place the "never shrink the sitemap" rule is overridden on purpose.

## Quality gate for localized pages

A localized page may be added to `sitemap-languages.xml` and get `hreflang` only when it has 400+ words of unique localized text. Today the translated pages carry tagline, big idea, lesson titles and UI text only. They stay `noindex,follow` and out of the sitemap until a full translation pass adds lesson bodies.

## Rebuild

```bash
node tools/b438/build.js          # 46 new books -> js/books-438.js + assets/covers/438/*.svg
node tools/pseo/build-books.js    # 950 book pages + 4,935 localized + stubs
node tools/pseo/build-graveyard.js
node tools/pseo/build-topics.js
node tools/pseo/build-topics2.js
node tools/pseo/build-directory.js
node tools/pseo/build-sitemaps.js
node tools/pseo/cleanup.js        # idempotent: noindex lang, link rewrite, stats, wiring
```

`node tools/pseo/build-all.js` runs the generators in order.

## Indexing ping

```bash
node tools/pseo/ping-indexnow.js --key=<indexnow-key> [--dry]
```

- IndexNow: pings `api.indexnow.org` with every URL in the child sitemaps (Bing, Yandex, Seznam, Naver and partners). Put the key in a file `https://thesmallbook.in/<key>.txt`.
- Google: the Indexing API accepts only `JobPosting` and `BroadcastEvent` pages, so this script does not send normal pages to it. Google uses `sitemap.xml` + internal links. Submit the sitemap once in Search Console after deploy.
- Run it after each content release, not daily.

## Current counts (build 438)

- 950 books, 7,063 lessons, 46 covers added in `assets/covers/438/`.
- 604 graveyard case pages, 23 language hubs, 421 Learn pages, 84 Ask pages, 220 list pages, 525 author pages.
