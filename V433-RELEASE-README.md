# Build 433 - Release notes

Date: 18 Dec 2026

## What changed in Build 433

### 1. Library reaches 800 books
- Added 36 new titles in `js/data-full.js` (764 -> 803 books, 6,180 lessons).
- Each new book has a full page in `books/<id>.html`, a summary, 8 lessons with example and action, quotes, action plan, caveat and Graveyard link.
- Every new book has a cover drawn by the same cover system as the rest of the app (`assets/covers/<id>.jpg`) and a palette row in `tools/editions/editions.jsonl`.
- Existing covers were re-rendered with the current cover system (paper grain, palettes, motifs).

### 2. Listen mode and player
- Player persists across app pages (session + media session state), no "something is playing" when paused or idle.
- Play/pause sits above the content; controls and sleep timer are grouped and tidy.
- No old UI flash when opening Listen.

### 3. Cheat sheets
- Two free designs: the handwritten Book Review journal and the 7 Key Takeaways poster.
- Price is now **₹149 for 75 days** (was ₹49). It is not part of the ₹99 monthly plan.
- Gold monthly gives 5 extra sheets a month; the ₹149 pass and Gold yearly are unlimited.
- User review is optional: if empty, a book-related line is picked at random.
- Colours and texture follow each book; fonts stay consistent.

### 4. Access and onboarding
- Sign-in wall for the app (home, library, listening, customization, notebook). Public pages: landing, login, about, legal, kit, case files, gold, kids, 404 and SEO pages.
- Landing shows to every signed-out visitor; signed-in readers go to `home.html`. `?landing=1` forces the landing.
- Onboarding asks for a name and cannot be skipped.
- Bottom bar default order: Home, Stories, Listen, You.

### 5. Graveyard
- Free readers see 50 files. Gold opens all 634.
- 36 new autopsies added (Tyco, Steinhoff, RBS, Cafe Coffee Day, PMC Bank, Manpasand and more).

### 6. Time tracking
- Time in the app is recorded on every page (own fallback recorder plus built-in recorder).
- Any nonzero time counts, even under a minute; the page repaints every 15 seconds and on log events.
- Copy now says "Your time starts today" and "Every minute in the app counts here, even under a minute."

### 7. Copy and pricing clean-up
- Removed "" copy everywhere (525 files).
- Removed stale ₹49 PDF pass copy and fixed "unlimited cheat-sheets" wording to match the ₹149 pass.
- Free listening copy now matches the meter: 3 free days from first play, then Gold.

### 8. Originals
- Home Originals rail marks locked books with a GOLD LOCK badge for free readers; the book page keeps the first lesson preview and the Gold gate for the rest.
- Today's pick and daily quote never land on a locked book and rotate across the whole library.

### 9. Stories and Inspire Desk
- Reader posts retry automatically; "Try again" is a last resort.
- Post button colours and height match the other tools.
- Inspire Desk has the new UI skin; note-modal quotes come from the library.
- About page copy updated for the new access model.

### 10. Notebook
- Rebuilt with a simple paper-first look (warm paper, ruled lines, handwriting body). Storage, export, share and publish stay.

### 11. Journeys and daily rotation
- Reading journeys use the reader's taste model (categories read, finished books removed) and rotate daily.
- Daily quote pool covers all 800 books; repeat quotes are avoided.

### 12. Desktop and copy protection
- Desktop layout stylesheet loaded on app pages.
- In-app selection script disables native selection, context menu and drag on text while keeping inputs and editors usable.

### 13. Offline cache
- Service worker cache version: `tsb-v433-r2`.

## Checks
- `node --check` passed on edited JS files.
- All 800 books have cover files that exist on disk.
- 634 graves indexed.
- `py tools/split_data.py` ran: 800 books in data.js, 800 lesson files in data/lessons/.
- `node tools/gen-grave-index.js` ran: 634 graves.
- Data file parses; 59 new books present with 8+ lessons each.
- `` scan: 0 matches left.
- `node --check` passed on edited JS files (film.js, film2.js, graveyard2.js, whatsnew.js, bootguard.js, sw.js, notes store).

## Not verified in this pass
- Live signed-in Supabase, Razorpay payments and DM/follow flows (no keys in this environment).
- Real phone camera, GPS and touch feel.
- Real desktop visual check in this environment was limited to code checks and data checks.
