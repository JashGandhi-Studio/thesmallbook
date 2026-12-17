# TheSmallBook · Build 432 — complete update package

This ZIP contains the **whole site** (every file, not only the changed ones).
Extract it over your local GitHub Desktop clone, review the changes, then commit and push.

## How to upload (GitHub Desktop)

1. Download `thesmallbook-v432-full.zip`.
2. Extract it into the folder GitHub Desktop shows for `thesmallbook`.
   Choose **Replace files in the destination**.
3. Open GitHub Desktop. It lists the changed files.
4. Write a commit message (example: `Build 432: rich editor, scanner, kit, landing, DM`), then click **Commit to main** → **Push origin**.
5. **No SQL step is needed.** The database fix for the Case File Kit is already applied on live. The old test order `TSBK-261216-W27JXE` does not block anything. If you want it gone, delete that one row in Supabase → Table Editor → `kit_orders` (optional).

## Latest pass (17 Dec 2026): landing, smoothness, GPS, plan, one-time entry

- **Landing shows once.** After the reader enters the app, signs in or opens any app page, `index.html` opens `home.html` instead. To look at the landing again, open `index.html?landing=1`. A new build number shows the landing once again (change the `"432"` value in the inline script in `index.html` and in `js/bootguard.js` on the next build).
- **New landing features:** interactive 5-step action plan (tap steps, progress fills, saved on the device), live GPS delivery check on the Kit card (same Mumbai origin as `kit.html`), pointer spotlight, floating chips, hero parallax, scroll-spy nav, higher text contrast, official app logo everywhere.
- **Loading screen:** the skeleton now carries the official TheSmallBook logo and wordmark on all 29 app pages, with clearer blocks in light and dark mode. A click from the library to a book shows one skeleton only, then the finished page.
- **Translation stays automatic:** a chosen language is saved; every next page translates quietly with no “Translating” card, veil or toast. Verified with a cached Hindi test on `home.html` and `book.html`.
- **New share image:** `assets/og-image.png` rebuilt at 1200×630 with real covers, the official logo, the headline and the 5-step plan card.
- **Case files:** both case titles and real exhibit images load; no front-door overlay on case pages.
- **Kit distance:** auto-detect re-checked on iPhone user agent + test location: iPhone · ₹159, Beyond 10 km · ₹60, total ₹219; Kit Two ₹229 + ₹60 = ₹289, bill and WhatsApp text named “Who Killed Loom & Lark?”.
- Service worker cache is now `tsb-v432-r3`.

## What changed in Build 432

### Landing page (`index.html`, `css/landing.css`, `js/landing.js`) — clean rewrite
- `index.html` is now a **separate marketing landing page only**. The app is no longer under it.
- Old app home moved to **`home.html`**. Every app link now points to `home.html`; the Home tab and logo inside the app stay in the app and never return to the landing page.
- Old deep links (`index.html#library`, `index.html?q=...`) redirect to `home.html`.
- Official TheSmallBook logo (`favicon.svg`) top-left; Login goes to `login.html`; “Open the app” goes to `home.html`.
- One colour family only: warm paper, ink, yellow. Local fonts. No emojis, no splash screen.
- No exact counts: “5,000+ lessons”, “500+ failure stories”, “8 minutes each”.
- Scroll effects that play out: reveal on scroll, single thin progress bar, hero tilt on scroll. Reduced-motion is respected.
- Single compact page: hero with app preview, tape strip, bento features with real covers and case images, shelf, dark Case Files section with both case titles (“Who Killed NovaChai?” and “Who Killed Loom & Lark?”) and real images, 4-step how-it-works, Ask band, Free/Gold plans, Google sign-in, footer.
- Mobile checked at 390 px width: no horizontal overflow.

### Substack-style rich editor (`write.html`)
- New sticky formatting toolbar: paragraph style (Paragraph, H1, H2, H3, Quote, Code block), Bold, Italic, Underline, Strikethrough, Highlight, Bullet list, Numbered list, Link, Image, Divider, Undo, Redo, Clear formatting, font picker.
- Link insert with `Ctrl/Cmd + K`, save with `Ctrl/Cmd + S`.
- Inline image insert uploads to Supabase storage; falls back to a local image if upload fails.
- Clean paste (plain text unless the clipboard carries images).
- Live word count and reading time. **The 200-word cap is removed** — stories can be any length.
- Reader feed typography updated (serif body, styled headings, quotes, code, images, dividers).
- Existing story/quote modes, cover, video, voice notes, drafts and publish still work.

### QR / barcode book scanner (`scan.html`)
- Native `BarcodeDetector` is used when the phone supports it, **plus a ZXing fallback** for iPhone Safari, Firefox and older browsers.
- Reads ISBN-13 / ISBN-10 barcodes and QR codes. QR links pointing to a book page open that book directly.
- ISBN lookup now tries **Open Library, then Google Books**.
- If the barcode is read but the title is not found, the number is filled in the fallback sheet and can be looked up again.
- Manual ISBN entry in the “type the title” sheet.
- Cover OCR now also supports Tesseract.js v5 block output, and OCR passes have a shorter timeout.
- ZXing is preloaded immediately and the first 1.8 s after the camera opens are reserved for barcode / QR decode, so a steady barcode is never grabbed by cover OCR first. (Fixed after emulated-camera testing.)

### Direct messages (`dm.html`, `js/community.js`)
- Optimistic outbox: text, book recommendations and replies appear at once, stay in order during polls, show `sending…`, then `✓✓`, and show a red bubble you can tap to retry if the send fails.
- Sending a book recommendation is optimistic now too.
- New send / receive chimes use a shared audio context with two soft tones, plus haptics.
- Opening a thread marks the exact message notifications as read (fixes repeated unread/repeat toasts after reload).
- Hidden messages and cleared threads no longer come back as notifications.
- Notification popups still never repeat after they have popped once.

### Case File Kit (`kit.html`, `js/kit-order.js`, `assets/case/kit-intro.mp4`)
- **Order form no longer asks for phone type or distance.** The page detects the phone (Android / iPhone) from the browser and the delivery band (within 5 km / 5–10 km / beyond 10 km) from the reader's location, measured from the dispatch point in Mumbai (`TSB_CONFIG.KIT.ORIGIN`). The bill shows the detected edition and distance.
- **Case 002 is now named “Who Killed Loom & Lark?”** on the box, the kit cards, the open-kit panel, the PDF cover teaser and the order/bill/WhatsApp text. The evidence inside stays sealed.
- New 11-second intro preview film (with poster and play button) at the top of the kit page.
- New “How to order in 3 steps” section and a WhatsApp explainer panel.
- Trust badges: PDF tonight, box in 5–10 days, COD/UPI, 24-hour cancellation.
- Order bill now has **“I’VE PAID · SEND ON WHATSAPP”**: it saves the 12-digit UTR, then opens WhatsApp with the order ID, amount and UTR already written.
- Copy UPI ID button.
- **Order fix:** the old `kit_orders` database constraint rejected Kit Two prices (₹199 / ₹229). The new SQL updates the constraint, adds `kit`, `utr`, `utr_ts` columns, and creates `kit_save_utr()` so the buyer can attach a 12-digit UTR. The bill now shows honestly if the UTR reached the order book or stayed on the phone.
- COD orders also get the WhatsApp confirm button.
- See `V432-FINAL-AUDIT.md` for the live Supabase probe results, placement map and the exact test status of every new function.
- **Live re-test after SQL (16 Dec 2026):** Kit Two order insert + UTR save passed on live Supabase (test row `TSBK-261216-W27JXE`; delete it with the SQL in the audit). Scanner EAN-13, QR and manual ISBN-10 passed on the emulated camera. DM insert as anon is still blocked by RLS as expected; a signed-in reader is needed to test a real DM send.

### OG share image (`assets/og-image.png`)
- New 1200×630 image: “Read the world's best books in 8 minutes.” with real covers and key numbers (5,000+ lessons, 500+ failure stories).

### Other fixes in the 16 Dec pass
- **No old-UI flash on book pages:** the skeleton loader now covers book pages too (`tsb-boot` / `#tsbSkel` active again on 28 pages).
- **Five-step plan for every book:** `js/book.js` now always builds exactly 5 steps (from `actionPlan` when it has 5, else from the lessons plus closing steps).
- **Front-door overlay fixed:** `js/deepgate.js` now gates **book pages only**. It no longer appears on the home app, case files, graveyard or other non-book pages, and it no longer blocks links to them.
- **Service worker:** cache version `tsb-v432-r2`; `home.html`, `css/landing.css` and `js/landing.js` are in the precache. `manifest.json` `start_url` is `home.html`.
- **Back fallback:** `js/prevback.js` falls back to `/home.html`.
- **Case files:** both case titles show on the landing page and on the kit page; real exhibit images load.

### Earlier Build 432 fixes still included
- Translation engine rewritten (Google translate endpoint, cached, no replay on every page move).
- Listen: 3-day free trial, no splash, player survives page changes, no duplicate speed/sleep buttons.
- Book page: extra ASK button removed.
- Sign-in session fallback, avatar sync, reading minutes merge, chat prefs (dedupe, haptics, preload).
- Stories feed shows the real error and a retry button.
- `assets/og-image.png` refreshed.

## Payout / payment check
- **Kit orders:** the Kit Two price rejection is fixed (see SQL above). `js/kit-order.js` now sends the `kit` field and saves UTRs; the WhatsApp confirmation flow is wired.
- **Gold payments:** `js/config.js` has `YOUPI.GATEWAY_URL` and `YOUPI.PUBLIC_KEY` empty. Until those are filled, Gold falls back to the manual UPI flow: reader pays, pastes the 12-digit UTR (`upi-claim`), and an admin approves it in `admin.html` (or the YouPI webhook confirms it once configured). That fallback path is intact; live gateway payout could not be tested without your YouPI keys.
- `PAYWALL.ENABLED` is still `false` in `js/config.js`; the Listen 3-day trial and Ask limits run on their own switches.

## Checks done
- `node --check` passed on `js/kit-order.js`, `js/community.js`, `js/landing.js`.
- Inline scripts in `write.html`, `scan.html`, `dm.html`, `kit.html`, `index.html` parsed with no syntax errors.
- Headless Chrome checks: desktop and 390 px mobile landing (no horizontal overflow), shelf section, final gate, kit page + video poster, scanner fallback sheet, DM sign-in screen, rich editor toolbar and formatted output, word counter.
- ZXing library loads on the scanner page and decodes frames through the same code path used in `scan.html`.

## Not done in this build
- Live Kit Two order + UTR insert passed after the owner ran `supabase/sql/RUN-THIS-v432-FIX.sql`. The test order `TSBK-261216-W27JXE` is still in live `kit_orders`; delete it with the SQL in `V432-FINAL-AUDIT.md`.
- Live DM send/receive and sign-in testing need a signed-in reader account; anon write is correctly blocked by RLS.
- Real phone camera and real WhatsApp app were not available here. Scanner was tested with an emulated camera (QR and EAN-13 both decoded and matched books); WhatsApp click was verified by capturing the `wa.me` link and text.
- Live YouPI / Razorpay payout confirmation could not be tested (keys empty).
- Individual custom book covers for all 705 books were not redrawn; the landing shelf uses the existing covers.
- Lesson-to-animation videos for every lesson were not built.
- The old `tests/client-suite.js` still needs `jsdom` and has stale Build 430 expectations; it was not run.
- Camera scanning was checked for code and library loading only; a real camera test on a phone is still needed.

## Latest pass (17 Dec 2026): full quality review
- Setup now runs only on `home.html` Today, starts at step 1 of 5, and never opens on book, library, You, Graveyard or Kit pages.
- Landing uses designed case-file art instead of AI-looking photos; the kit poster and all three exhibit images are new designed graphics.
- Visible em dashes removed from landing, kit and book pages.
- Stories offline message is friendly; quotes inspect image no longer reports an empty `src`.
- Checked: 705 books all have covers, lessons, categories and pages; recommendation engine excludes finished books and updates Today; share sheet, settings theme toggle, story open, People tab and 27-page crawl pass with no JS errors or overflow.
- Rebuilt `thesmallbook-v432-full.zip` with all files and no `.git`.
