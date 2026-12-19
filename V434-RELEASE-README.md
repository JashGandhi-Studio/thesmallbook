# Build 434 - Release notes

The filename, footer build and SQL file all say 434.

## What is in Build 434

- 50 new books (853 total) with lessons, covers, SEO pages, index and sitemap entries.
- Cheat sheet opens, builds and prints again.
- Graveyard share card with per-grave link, "Read why <startup> failed", sign-in gate and welcome card.
- Same-email sync fixes: timings, day activity, profile picture and reader name now match on every device. Daily suggestions use the account email as the seed.
- The Commons community chat: text, images, voice notes, book recommendations, room active counts (numbers only), paper background and offline fallback.

## To go live

1. Run `supabase/sql/UPDATE-v434-COMMUNITY-CHAT.sql` once in Supabase -> SQL Editor.
2. Upload the contents of `thesmallbook-v434-full.zip`.
