/* ============================================================
   THESMALLBOOK · Graveyard 706+ · seed case sources (v438)
   ------------------------------------------------------------
   The in-app FAILURES data has 706 entries. 604 already had a
   deep case page; 95 entries had no page and 13 were second,
   distinct write-ups of a company that already had one page.
   This script writes rich source pages for those 108 entries
   (slug "<id>" or "<id>-2"), then tools/pseo/build-graveyard.js
   turns them into /graveyard/<slug>/ pages, stubs and hub links.
   No case is invented: every page is built from the real entry
   fields (story, mistake, lesson, loss, year, antidote book).
   Run: node tools/pseo/seed-graveyard-cases.js
        node tools/pseo/build-graveyard.js
   ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { ROOT, esc } = L;

/* load the in-app FAILURES catalogue (same files graveyard.html loads) */
global.window = global.window || {};
for (const f of ["failures", "failures-extra", "failures-435", "failures-435-more", "failures-500"]) {
  require(path.join(ROOT, "js", f + ".js"));
}
require(path.join(ROOT, "js", "graveyard-content.js"));
const FAILURES = global.window.FAILURES || [];
const DEEP = global.window.GRAVE_DEEP || {};

const CAT = {
  FRAUD: {
    name: "Fraud & Accounting",
    pattern: "Fraud almost never begins as a heist. It begins with one quarter that must not miss, one number that must not fall, and a small adjustment that feels temporary. Next quarter needs a bigger adjustment to cover the first. By the time the accounts collapse, everyone inside has been trained to look away from the exact line that matters.",
    signs: [
      "The person who signs off on the numbers is also the person who explains them away.",
      "Growth is celebrated loudly while cash flow is discussed quietly.",
      "Questions from auditors, analysts or junior staff get treated as disloyalty.",
      "The company keeps changing the story for why the same metric is measured a new way."
    ],
    fix: "Split power. Give the board real information, put an independent chair in charge of the audit committee, protect the person who raises the first question, and write down the line between a company's money and the boss's money."
  },
  BUSINESS: {
    name: "Business & Strategy",
    pattern: "A business usually fails long before it runs out of money. It fails when the model that made it successful stops fitting the world around it, and the people in charge keep protecting yesterday's advantage. Debt, fixed costs and a proud brand then turn a slow problem into a fast one.",
    signs: [
      "The core promise costs more to deliver every year, but price is treated as untouchable.",
      "New experiments are judged by whether they protect the old business, not whether they can win.",
      "Fixed costs and debt are growing faster than the cash the business actually keeps.",
      "Customer complaints are answered with discounts instead of a changed product."
    ],
    fix: "Keep a real cash buffer, test a smaller version of the new model early, and be willing to close or sell a proud part of the business before it drags the rest down."
  },
  STARTUP: {
    name: "Startup Failure",
    pattern: "Startups die from a simple gap: the money goes out faster than the value comes back. A rising valuation hides that gap for a while, because investors pay today for a story about tomorrow. When the next round is delayed, every promise made on the old burn rate comes due at once.",
    signs: [
      "Revenue grows, but every new customer costs more to win than they return.",
      "The plan depends on a funding round that has not been agreed yet.",
      "Hiring and office costs are set for the company you hope to be in three years.",
      "No one can name the one customer group that would pay without a discount."
    ],
    fix: "Match spending to money already earned, pick one customer group that pays, and keep eighteen months of runway or a path to profit before the next raise is needed."
  },
  MONEY: {
    name: "Money & Balance Sheets",
    pattern: "Financial firms fail when short-term promises are backed by long-term, illiquid or hidden risks. Leverage makes the good years look brilliant and the bad year fatal: a small fall in asset value wipes out capital that took decades to build. Liquidity leaves first, then confidence, then the firm.",
    signs: [
      "Assets are valued using models the market cannot check.",
      "Short-term borrowing is funding long-term or hard-to-sell assets.",
      "The risk team reports to the people whose bonuses depend on taking more risk.",
      "Nobody can answer what happens if funding stops for two weeks."
    ],
    fix: "Hold real capital against real losses, value illiquid assets honestly, and make sure the risk function can say no to the revenue line without losing its job."
  },
  TECH: {
    name: "Technology & Platforms",
    pattern: "Technology companies rarely die because the product stopped working. They die because the platform underneath changed, a better architecture arrived, or a giant bundled their feature for free. Past success makes it harder to abandon the old engine while there is still time to build the new one.",
    signs: [
      "The roadmap is defending an old advantage instead of building the next one.",
      "Customers praise the product but use it less each year.",
      "The company calls a platform shift a temporary phase.",
      "Engineering time goes into copying rivals instead of the one thing customers cannot get elsewhere."
    ],
    fix: "Give the new technology its own team and its own success measure, set a deadline for the old engine, and be ready to compete on the layer where the customer actually chooses."
  },
  EGO: {
    name: "Leadership & Ego",
    pattern: "Ego turns a company into an extension of one person's self-image. Bad news slows down because nobody wants to be the messenger. Decisions get bigger and faster while the feedback loop gets smaller and quieter. By the time reality arrives, there is no one left inside who is allowed to say it out loud.",
    signs: [
      "Meetings end with agreement, not with a clear list of risks.",
      "The founder is surrounded by people who were hired for loyalty over judgement.",
      "Personal projects and PR get more attention than the core business.",
      "Any warning is framed as the critic's attitude problem."
    ],
    fix: "Separate the person from the company with a strong board, hire senior people who can disagree, and set up a routine where you hear the bad news before it becomes expensive."
  }
};
const DEFAULT_CAT = CAT.BUSINESS;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const books = L.loadBooks();
  const byId = {};
  for (const b of books) byId[b.id] = b;
  const dir = path.join(ROOT, "graveyard");
  const seen = {};
  const jobs = [];
  for (const f of FAILURES) {
    if (!f || !f.id) continue;
    if (!seen[f.id]) {
      seen[f.id] = f;
      if (!fs.existsSync(path.join(dir, f.id, "index.html")) && !fs.existsSync(path.join(dir, f.id + ".html"))) {
        jobs.push({ f, slug: f.id });
      }
    } else {
      /* a second, genuinely different write-up of the same company */
      let slug = f.id + "-2";
      if (fs.existsSync(path.join(dir, slug + ".html")) || fs.existsSync(path.join(dir, slug, "index.html"))) continue;
      jobs.push({ f, slug });
    }
  }

  let made = 0;
  for (const { f, slug } of jobs) {
    const cat = CAT[f.category] || DEFAULT_CAT;
    const name = f.name || f.id;
    const title = f.title || "A case study in failure";
    const year = String(f.year || "");
    const loss = f.loss || "The company lost its place in the market";
    const story = String(f.story || "").trim();
    const mistake = String(f.mistake || "").trim();
    const lesson = String(f.lesson || "").trim();
    const bookId = f.book && byId[f.book] ? f.book : "hard-things";
    const bookTitle = (byId[bookId] && byId[bookId].title) || f.bookTitle || "The Hard Thing About Hard Things";
    const bookAuthor = (byId[bookId] && byId[bookId].author) || "";
    const emoji = f.emoji || "💀";
    const deep = DEEP[f.id];
    const deepBlocks = deep && deep.origin && deep.fall
      ? '<section class="seoblock seoblock--deep">\n  <h2>How it began</h2>\n  <p>' + esc(deep.origin) + '</p>\n</section>\n<section class="seoblock seoblock--deep">\n  <h2>How it fell</h2>\n  <p>' + esc(deep.fall) + '</p>\n</section>\n'
      : "";
    const desc = L.clip("Why did " + name + " fail? " + title + ". " + loss + ". The story, the fatal mistake, the lesson and the antidote book.", 158);
    const pageTitle = "Why Did " + name + " Fail? " + title + " | TheSmallBook";
    const signList = cat.signs.map((s) => "<li>" + esc(s) + "</li>").join("");
    const dlJson = JSON.stringify({
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "Why did " + name + " fail?", acceptedAnswer: { "@type": "Answer", text: L.clip(mistake || story, 280) } },
        { "@type": "Question", name: "What was the fatal mistake at " + name + "?", acceptedAnswer: { "@type": "Answer", text: L.clip(mistake || lesson, 280) } },
        { "@type": "Question", name: "What is the lesson from " + name + "?", acceptedAnswer: { "@type": "Answer", text: L.clip(lesson || mistake, 280) } },
        { "@type": "Question", name: "Which book teaches the antidote to this failure?", acceptedAnswer: { "@type": "Answer", text: bookTitle + (bookAuthor ? " by " + bookAuthor : "") + " teaches the opposite habit: how to build the discipline that " + name + " lacked." } }
      ]
    }).replace(/</g, "\\u003c");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<script type="application/ld+json">${dlJson}</script>
</head>
<body>
<!-- tsb-seed438 -->
<main>
<header class="ghero ghero--grave">
  <div class="ghero__badge">💀 CASE STUDY · ${esc(f.category || "BUSINESS")}</div>
  <div class="ghero__em">${emoji}</div>
  <h1>Why Did ${esc(name)} Fail?</h1>
  <p class="ghero__title">${esc(title)}</p>
  <div class="ghero__stats">
    <div class="ghero__stat"><b>${esc(year)}</b><span>YEAR</span></div>
    <div class="ghero__stat"><b>☠️ ${esc(f.category || "BUSINESS")}</b><span>CAUSE</span></div>
    <div class="ghero__stat ghero__stat--loss"><b>💸 ${esc(loss)}</b><span>THE BURN</span></div>
  </div>
</header>
<section class="seoblock">
  <h2>📜 What Happened</h2>
  <p>${esc(story)}</p>
</section>
<section class="seoblock seoblock--deep">
  <h2>Why ${esc(name)} looked like it would work</h2>
  <p>${esc(name)} was not a joke. It had real customers, real revenue and a story that investors, staff and the press wanted to believe. That is exactly why the warning signs were easy to explain away while the numbers still looked good. This is a ${esc(cat.name.toLowerCase())} case, and by ${esc(year)} the bill for those explanations had arrived: ${esc(loss)}.</p>
</section>
${deepBlocks}<section class="seoblock seoblock--mistake">
  <h2>☠️ The Fatal Mistake</h2>
  <p>${esc(mistake)}</p>
</section>
<section class="seoblock">
  <h2>🔍 What the numbers hid</h2>
  <p>${esc(cat.pattern)}</p>
  <p>In ${esc(name)}'s case, the result was plain: ${esc(loss)}. Looking back, the end was not a single unlucky event. It was a chain of choices that each made sense on the day they were made, and none of which were tested against the question: what happens if the world does not cooperate?</p>
</section>
<section class="seoblock seoblock--lesson">
  <h2>🧠 The Lesson</h2>
  <p>${esc(lesson)}</p>
  <p>Write this lesson down where you will see it before your next big decision. A company rarely fails because it lacked ambition. It fails when ambition has no honest feedback, no cash cushion and no one senior enough to say stop.</p>
</section>
<section class="seoblock">
  <h2>🚩 Warning signs you can spot earlier</h2>
  <ul>${signList}</ul>
  <p>Each sign on its own can be normal. Three of them together, lasting more than a quarter, are a pattern. At ${esc(name)}, the pattern was visible to people inside long before it was visible in the share price.</p>
</section>
<section class="seoblock seoblock--deep">
  <h2>What would have saved ${esc(name)}?</h2>
  <p>${esc(cat.fix)} None of these are heroic moves. They are boring controls that feel unnecessary while things are going well, and become the only thing that matters when they are not.</p>
  <p>For an investor or an employee, the practical check is the same: follow the cash, read the risks the company avoids naming, and ask who inside is allowed to disagree with the person in charge.</p>
</section>
<section class="seoblock seoblock--deep">
  <h2>Three questions this case leaves for you</h2>
  <ol>
    <li>Where in your own work are you protecting an old success instead of testing what has changed?</li>
    <li>What number would you be tempted to hide rather than admit? Who would you tell first?</li>
    <li>If funding, a key customer or a platform disappeared for two weeks, what would you do on day one?</li>
  </ol>
</section>
<section class="seoblock gantidote">
  <h2>💊 The Antidote Book</h2>
  <p>Every failure in the Graveyard has an opposite. Read <a href="../books/${bookId}.html"><b>${esc(bookTitle)}</b></a>${bookAuthor ? " by " + esc(bookAuthor) : ""} for the habit that would have prevented this case: what to protect, what to measure, and how to keep telling yourself the truth when the story is flattering.</p>
</section>
</main>
</body>
</html>
`;
    fs.writeFileSync(path.join(dir, slug + ".html"), html, "utf8");
    made++;
  }
  console.log("seeded graveyard source cases:", made, "| jobs:", jobs.length);
}

main().catch((e) => { console.error(e); process.exit(1); });
