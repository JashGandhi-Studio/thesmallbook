# Build 432 · Final audit (new feature placement + function checks)

Date: 16 Dec 2026
Project: TheSmallBook (`thesmallbook.in`)
Live Supabase project used for read/write tests: `wdmxcewmyofihgrheuas.supabase.co` (public anon key from `js/config.js`).
ZIP: `thesmallbook-v432-full.zip`.

## 1. Live Supabase results (what really happened)

| Test | Live result | Meaning |
|---|---|---|
| Public read `posts`, `profiles`, `comments`, `follows` | HTTP 200 with rows | Public read works on live DB. |
| `messages`, `dm_typing` read as anon | HTTP 200, empty list | Tables exist; RLS hides them from anon. Good. |
| DM insert as anon | HTTP 401, `42501 new row violates row-level security policy for table "messages"` | Expected. DM needs a signed-in user. |
| Kit Two insert (with `kit`) | HTTP 400 `PGRST204 Could not find the 'kit' column of 'kit_orders'` | `RUN-THIS-v432-FIX.sql` is **not applied** on live DB. No row was created. |
| Kit Two insert (old columns, ₹199 = `base_paise 19900`) | HTTP 400 `23514 violates check constraint kit_orders_base_paise_check` | Confirms the original Kit Two bug on live DB. No row was created. |
| `kit_orders` columns | `utr` exists, `utr_ts` missing, `kit` missing | Old v423 table is still live. |
| UTR `PATCH` with dummy order id | HTTP 204 (no error, 0 rows changed) | **Bug found:** app could not tell if UTR was saved. Fixed with an RPC that returns true/false. |
| RPC `kit_save_utr` | HTTP 404 `PGRST202` | RPC is in the new SQL file but not created on live yet. |
| ISBN lookup Open Library `9780143127741` | HTTP 200, title “The Body Keeps the Score” | Live lookup works. |
| WhatsApp link base `https://wa.me/919702510680?text=...` | HTTP 302 redirect | Valid WhatsApp click-to-chat link. Real WhatsApp send is not testable from headless Chrome. |

**Blocked item (one manual step):** the live database still needs `RUN-THIS-v432-FIX.sql` to be run in Supabase → SQL Editor. This environment has no Supabase owner login or service-role key, so it cannot run DDL. Until it is run, Kit Two orders and UTR saves stay on the device and the bill says so honestly.

## 2. Bugs found in this pass and fixed

1. **Scanner race (real bug):** while the camera was steady, cover OCR started before ZXing finished loading and grabbed the barcode frame. A held barcode went to OCR and failed.
   - Fix in `scan.html`: `liveAt` timer; the first 1.8 s after the camera opens are reserved for barcode/QR decode (`liveAt` guard in `loop()`); ZXing is loaded as soon as the camera starts and preloaded at 300 ms instead of 1200 ms. Hint now says “Point at the barcode or the cover”.
2. **UTR save could lie (real bug):** a PATCH returns HTTP 204 even when 0 rows change. Fixed in SQL + `js/kit-order.js`:
   - SQL adds `public.kit_save_utr(p_order_id, p_utr) returns boolean` (SECURITY DEFINER, checks 12 digits, updates only `status='placed'`, returns true only when one row changed).
   - Direct UPDATE grant/policy for anon is removed.
   - `supabaseUtr()` calls the RPC and reads the boolean.
   - Bill now shows “sent to our order book.” or “saved on this phone only — send it on WhatsApp.” and the toast says “UTR saved on this phone.”
3. **SQL robustness:** removed `return;` from the top-level `DO` block (uses `IF ... ELSE ... END IF` instead), added `notify pgrst, 'reload schema';`.

## 3. New feature placements (where each thing lives)

### Landing page
| Feature | File · line |
|---|---|
| Scroll progress bar markup | `index.html:158` (`#ldProgress`) |
| Hero “Explore the library ↓” → `#ld-shelf` | `index.html:183` |
| Shelf section (9 real covers + 3 dossiers) | `index.html:302` (`#ld-shelf`, `#ldShelf`) |
| “Ask the Library” dark band | `index.html:326` |
| Store badges “Coming soon” + browser CTA | `index.html:350–353` |
| Final gate “Enter TheSmallBook free →” / login link | `index.html:357–366` |
| Reveal on scroll + progress code | `js/landing.js:19–58` |
| Progress, reveal, dossier, ask, gate CSS | `css/landing.css:454–458`, `489–492`, `502–509`, `515–523` (+ gate rules) |

### Substack-style editor
| Feature | File · line |
|---|---|
| Sticky toolbar `.sub-bar` | `write.html` (`.sub-bar` block, `#wBar`) |
| Block style select `#wBlock` | `write.html` toolbar |
| Editor body `#wBody` | `write.html` content area |
| Inline image input `#wInlineImg` | `write.html` toolbar |
| Live word counter `#subWords` | `write.html` footer line; JS updates on input |
| Serif reading styles `.sub-ed` | `write.html` style block |
| Word cap removed (was v357 200-word script) | replaced by uncapped counter |

### Scanner
| Feature | File · line |
|---|---|
| Camera start / stop / torch | `scan.html:196–238` |
| ZXing fallback loader | `scan.html:251–262` |
| ZXing frame decode | `scan.html:264–288` |
| Native `BarcodeDetector` + fallback switch | `scan.html:239–247`, `290–303` |
| ISBN-10 → ISBN-13 normaliser | `scan.html:305–313` |
| QR link / `?q=` / ISBN router `onCode` | `scan.html:315–335` |
| Open Library → Google Books lookup | `scan.html:337–369` |
| Barcode read but title missing sheet | `scan.html:370–374` |
| Live grace period before OCR (new fix) | `scan.html:395, 404` |
| Manual ISBN lookup + “Look up barcode” button | `scan.html:456–461`, `484–491` |
| OCR blocks/lines/words reader + 9 s timeout | `scan.html:572–632` |
| Cover fingerprint fallback | `scan.html:855+` |

### DMs
| Feature | File · line |
|---|---|
| Optimistic outbox state + bubble painter | `dm.html:180–205` |
| `sendPending` (success ✓✓ / failure red retry) | `dm.html:207–226` |
| `queueSend` | `dm.html:227–235` |
| Shared-context chimes (send / receive) | `dm.html:298–325` |
| Thread repaint keeps pending bubbles | `dm.html:385` (`renderPendingAll`) |
| Read marks use `id: "dm:" + m.id` | `dm.html:404–405` |
| Notification filter for hidden/expired DMs | `js/community.js:604–612` |
| `threadWith(uid, limit)` | `js/community.js:645–650` |
| Stable server-id notification key `srv:dm:<id>` | `js/community.js:958–963` |

### Kit page + WhatsApp flow
| Feature | File · line |
|---|---|
| Intro video + poster + play overlay | `kit.html:262+` (`#kitIntroPlay`), assets `assets/case/kit-intro.mp4`, `assets/case/kit-intro-poster.jpg` |
| “How to order in 3 steps” | `kit.html:415` (`#kitHow`) |
| WhatsApp explainer / help link | `kit.html:426` (`#kitWaHelp`) |
| Order form with Kit One / Kit Two | `kit.html:446–492` (`#kitForm`, `#kitMine`) |
| Kit pricing (Kit Two 199 / 229) | `js/config.js:369–383` |
| Totals per chosen kit | `js/kit-order.js` `paintTotals()` |
| Supabase insert including `kit` | `js/kit-order.js:122–143` |
| WhatsApp message builder (new / paid / cancel / help) | `js/kit-order.js:145–163` |
| UTR save via RPC | `js/kit-order.js:165–180` (`supabaseUtr`) |
| Bill with UTR box, Copy UPI, green paid button | `js/kit-order.js:203–245` |
| `saveOrderUtr` + sync status text | `js/kit-order.js:247–261` |
| Paid click opens WhatsApp with UTR, order ID, amount | `js/kit-order.js:288–311` |
| Kit Two database fix + `kit_save_utr` RPC | `supabase/sql/RUN-THIS-v432-FIX.sql:148–213` |

### OG image
- `assets/og-image.png` (1200×630, 187 KB) — “Read the world's best books in 8 minutes.” with covers and numbers.

## 4. Function checks (headless Chrome 390×844 + live probes)

| Function | How checked | Result |
|---|---|---|
| Landing loads first, no horizontal overflow | Headless desktop + 390 px mobile | Pass (previous run); shelf/gate present (`9` covers, `3` dossiers, progress 100% at end) |
| Landing scroll progress + gate render | Headless screenshot `land-gate.png` | Pass |
| Editor toolbar renders, 13 command buttons | Headless on test copy with gate bypassed | Pass |
| Editor bold, heading, quote, list, word count | `insertHTML` + input event | Pass: “15 words · 1 min read” |
| Editor save/upload code path | Syntax check + code review | Not live-tested (needs signed-in account) |
| Scanner — QR from emulated camera (Chrome fake video, 640×480, iPhone-size viewport, no BarcodeDetector → ZXing path) | Fake camera fed QR `book.html?id=atomic-habits` | **Pass: “Atomic Habits” sheet opened** |
| Scanner — EAN-13 from emulated camera | Fake camera fed EAN `9780143127741` with quiet zone | **Pass: ZXing read ISBN → Open Library → “The Body Keeps the Score” sheet opened** |
| Scanner — cover OCR path | Not re-tested after fix; needs a cover photo / phone | Not verified in this pass |
| Scanner — real phone camera | No physical phone in this environment | **Not tested** (must be tried on a phone) |
| DM optimistic bubble / retry / chimes | Code review + syntax check | Not run against a signed-in live account |
| DM live send/receive | Requires signed-in user session; email confirmation is ON and no account/session was provided | **Not tested live.** Anon insert correctly blocked by RLS (401) |
| DM notification hidden/expired filter | Code review | Implemented; needs live account to verify end-to-end |
| Kit page video/poster/how-to/help link | Headless kit.html mobile | Pass: poster set, video paused with play overlay, `#kitHow` present, `#kitWaHelp` = `https://wa.me/919702510680?...` |
| Kit Two price | Headless choose Kit Two + UPI + Android | Pass: `₹199 | TOTAL · KIT TWO`; bill shows ₹199 |
| Kit order validation, UTR 12-digit check | Headless: `12345` rejected with message | Pass |
| Kit Two insert to live Supabase | Live POST | **Fail until SQL is run** (missing `kit` column; old constraint rejects ₹199) |
| UTR save to live Supabase | Live PATCH/RPC probe + headless | Fails honestly: bill says “saved on this phone only”; mock RPC success shows “sent to our order book.” |
| WhatsApp paid click | Headless click with `window.open` captured | Pass: opens `https://wa.me/919702510680?text=...` with order ID, Kit Two label, ₹199, UPI PAID heading and `UTR: 123456789012`; wa.me returns HTTP 302 |
| Real WhatsApp send/receive confirmation | Needs WhatsApp on a phone | **Not tested** |
| OG image content | Generated and viewed | Pass (image shows headline, covers, stats) |
| JS syntax | `node --check js/kit-order.js` (+ earlier `community.js`, `landing.js`) | Pass |

## 5. What the owner must do next
1. Open Supabase → SQL Editor → New query → paste **all** of `supabase/sql/RUN-THIS-v432-FIX.sql` → Run.
   It is safe to run more than once. Check:
   ```sql
   select column_name from information_schema.columns
    where table_name = 'kit_orders' and column_name in ('kit','utr','utr_ts');
   -- expect 3 rows
   select proname from pg_proc where proname = 'kit_save_utr';
   -- expect 1 row
   ```
2. Upload the ZIP (extract over GitHub Desktop clone → Commit → Push).
3. Live checks on a phone after SQL:
   - Kit Two → UPI → place order: bill should say “✓ Received in our order book.”; save a 12-digit UTR: bill should say “sent to our order book.”; tap green button → WhatsApp opens with UTR text; send it.
   - Sign in, open a DM to another reader, send a message: bubble should show `sending…`, then `✓✓`; turn off network to see red retry bubble.
   - Open `scan.html` on the phone: point at a real book barcode, then a QR code, then a cover.

## 6. Not done / limits of this test
- No physical phone camera, no real WhatsApp app, no signed-in DM account, and no Supabase owner/service key were available in this environment.
- The SQL file is prepared and corrected, but the live database still has the old schema until the owner runs it.
- Cover OCR and DM live end-to-end remain unverified on live systems.

## 7. Re-test after the SQL was applied (16 Dec 2026)

The owner ran `supabase/sql/RUN-THIS-v432-FIX.sql` on the live database. Results:

| Test | Live result |
|---|---|
| `kit_orders` select as anon | HTTP 401 permission denied — expected, public read is intentionally closed. |
| RPC `kit_save_utr` with unknown order | HTTP 200 `false` — RPC exists and rejects unknown orders. |
| RPC with invalid UTR (`123`) | HTTP 200 `false` — 12-digit check works. |
| App flow: Kit Two · Android · Within 5 km · UPI | Order `TSBK-261216-W27JXE` placed: total ₹199, live insert **HTTP 201**, bill showed “✓ Received in our order book.” |
| App UTR save on that order | UTR `161226123401`: RPC returned `true` (HTTP 200); bill showed “· sent to our order book.”; order saved with `utrSynced: true`. |
| WhatsApp paid click on that order | Captured `https://wa.me/919702510680?text=...` contains UTR `161226123401`, order ID, Kit Two, ₹199. |
| DM insert as anon (re-check) | HTTP 401 `42501 new row violates row-level security policy for table "messages"` — still blocked as designed; no row inserted. |
| Scanner re-check (emulated camera, ZXing path) | EAN-13 `9780143127741` → “The Body Keeps the Score”; QR → “Atomic Habits”; both open the found sheet with no JS errors. |
| Scanner manual ISBN-10 `0143127746` | Converted to ISBN-13 and matched live Open Library → “The Body Keeps the Score”. |

**Test row to remove from live DB** (anon has no delete permission, so it stays until the owner deletes it):
```sql
delete from public.kit_orders where order_id = 'TSBK-261216-W27JXE';
-- or: delete from public.kit_orders where buyer_name = 'AUDIT TEST - DELETE';
```

**Still blocked:** authenticated DM insert/send/receive. The anon key is denied by RLS as designed, and no signed-in test reader account/session was available. To verify live, sign in as one reader on a phone and send a DM to another reader; the bubble should show `sending…` then `✓✓`.
