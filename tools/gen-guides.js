/* Generates practical reading and self-growth guides under /guides/.
   Each page carries Article, BreadcrumbList and FAQPage schema, one H1,
   answer-first summary, steps, FAQs and internal links. Run: node tools/gen-guides.js */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "guides");
const BASE = "https://thesmallbook.in/";
const CSP = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src 'self' blob: https://cdn.jsdelivr.net; object-src 'self' blob: data: https:; base-uri 'self'; form-action 'self' https://api.web3forms.com">`;

const GUIDES = [
  { slug: "how-to-build-habits-that-stick", title: "How to Build Habits That Stick (5 Simple Steps)", desc: "Build a habit that lasts with a tiny cue, a two-minute start, habit stacking, tracking and a weekly review. Includes a free one-page action plan idea.", kw: "how to build habits",
    intro: "Most habits fail because they start too big. Make the habit small enough to do on a bad day, tie it to an existing routine and track it for a week.",
    steps: [["Pick a two-minute version", "Read one page, do five push-ups, write one line. If you cannot start in two minutes, the habit is too big."], ["Attach it to an existing cue", "After I brush my teeth, I will read one page. A clear cue removes the need to remember."], ["Make it easy to start", "Keep the book on your pillow or the shoes by the door. Reduce the steps between you and the first move."], ["Track one line a day", "Mark a calendar or a notes file. The chain of marks is the reward."], ["Review every Sunday", "Ask what worked, what got in the way and what you will shrink next week."]],
    faqs: [["How long does it take to build a habit?", "Simple habits can feel automatic in a few weeks. Complex habits take months. Focus on showing up daily, not on a fixed number of days."], ["What if I miss a day?", "Never miss twice. One missed day is noise. Two missed days in a row is the start of a new habit you do not want."], ["Is habit stacking real?", "Yes. Linking a new habit to an existing one gives your brain a free reminder and a stable place in your day."]] },
  { slug: "how-to-stop-procrastinating", title: "How to Stop Procrastinating: Start in 5 Minutes", desc: "Stop delaying tasks with a 5-minute start rule, one clear next step, a distraction-free block and a small reward. Practical steps you can use today.", kw: "how to stop procrastinating",
    intro: "Procrastination is not laziness. It is a way to avoid a task that feels unclear, too big or emotionally heavy. Shrink the first step and start a timer for five minutes.",
    steps: [["Name the very next physical step", "Not 'write report' but 'open the document and type the title'."], ["Set a five-minute timer", "Give yourself permission to stop after five minutes. Most people keep going."], ["Remove one distraction", "Put the phone in another room or turn on airplane mode for the block."], ["Work in one short block", "Twenty-five minutes of work, five minutes off. One block is enough to break the freeze."], ["Reward the start, not the finish", "Tea, a walk or a song after the block. You are training your brain to begin."]],
    faqs: [["Why do I procrastinate even when the task is small?", "Often the task is vague. Clarity beats willpower. Write the next physical action as a single sentence."], ["Does the five-minute rule really work?", "It works because starting is the hardest part. A five-minute promise lowers the barrier and usually leads to more work."], ["How do I stop doomscrolling and start?", "Keep the phone out of reach during the first block. Make the task visible and the distraction a few steps away."]] },
  { slug: "how-to-save-money-every-month", title: "How to Save Money Every Month (Even on a Small Salary)", desc: "Save money every month with a simple three-account system, a 50-30-20 starting split, automatic transfers and a weekly money review.", kw: "how to save money",
    intro: "Saving works better as a system than as a wish. Move money out on payday, keep spending in a separate account and review one number each week.",
    steps: [["Pay yourself first", "Transfer a fixed amount to savings on payday, even if it is small."], ["Use three buckets", "Needs, wants and savings. Try 50, 30 and 20 percent and adjust to your life."], ["Automate the transfer", "A standing instruction on salary day removes the daily decision."], ["Track one week of spending", "You do not need every receipt. One normal week shows your leaks."], ["Review every Sunday", "Check what you spent and pick one expense to cut or keep."]],
    faqs: [["How much should I save each month?", "Start with any amount you can repeat. Ten percent is a common starting point; increase it when your income or spending changes."], ["Where should I keep my emergency fund?", "In a separate savings account that is easy to withdraw and hard to spend by accident. Aim for three to six months of essential costs."], ["What is the 50-30-20 rule?", "Up to 50 percent of take-home pay for needs, 30 percent for wants and 20 percent for savings and debt payments."]] },
  { slug: "how-to-read-faster-and-remember-more", title: "How to Read Faster and Remember More", desc: "Read faster without losing understanding: preview the chapter, follow the argument, reduce subvocalization and write a three-line recall after each chapter.", kw: "how to read faster",
    intro: "Speed comes from better preview and less back-tracking, not from rushing words. Preview first, read for the argument and recall in three lines.",
    steps: [["Preview before you read", "Skim headings, the first sentence of each paragraph and the summary for one minute."], ["Pick your pace by purpose", "Skim for the map, read normally for ideas, slow down only for the key chapter."], ["Follow the argument", "Ask what claim the author is making and what evidence supports it."], ["Recall in three lines", "Close the book and write the main idea, one example and one question."], ["Review on day one, seven and thirty", "Two minutes each time locks the idea in."]],
    faqs: [["Does reading faster hurt understanding?", "Speed hurts when you skip the key chapter. Match your pace to the purpose: skim the map, read the main idea closely."], ["Can I stop reading in my head?", "You can reduce it with practice, but some inner speech helps understanding. Aim for fewer repeated words, not zero voice."], ["Are summaries good for learning?", "Yes, as a preview and review layer. Add your own words and one action to make the ideas stick."]] },
  { slug: "how-to-be-more-disciplined", title: "How to Be More Disciplined Without Motivation", desc: "Discipline is a set of systems, not a feeling. Use clear rules, a prepared environment, small commitments, accountability and a weekly reset.", kw: "how to be more disciplined",
    intro: "Motivation changes with mood. Discipline comes from rules you set in advance, an environment that makes the right action easy and a habit of keeping small promises to yourself.",
    steps: [["Write one rule, not a list", "One clear rule is easier to keep than ten goals."], ["Prepare the environment the night before", "Clothes, book, laptop and water ready before you sleep."], ["Promise small and keep it", "Keep one tiny promise daily. Self-trust grows from repeated proof."], ["Use a visible scoreboard", "A calendar, a tally or a checklist gives honest feedback."], ["Reset every week", "One bad day is data. Review, adjust the rule and start again."]],
    faqs: [["Is discipline more important than motivation?", "Both help, but discipline is more reliable. Motivation starts the work; systems keep it going on low days."], ["How do I stay disciplined when I am tired?", "Shrink the task to the smallest version and do that. Consistency on tired days protects the habit."], ["Why do I break my own rules?", "Often the rule is too big or too vague. Make it specific, smaller and tied to a cue you already have."]] },
  { slug: "how-to-make-better-decisions", title: "How to Make Better Decisions: A Simple Framework", desc: "Make better decisions with a clear question, reversibility check, base rates, a second option and a short cool-down before big choices.", kw: "how to make better decisions",
    intro: "Good decisions come from a repeatable process, not from being smarter. Slow down the reversible choices and slow down the big ones more.",
    steps: [["Write the real question", "Turn the decision into one sentence with a clear outcome."], ["Check if it is reversible", "If you can undo it easily, decide fast and learn. If not, slow down."], ["Look at base rates", "What usually happens to people in this situation? Start there, then adjust for your case."], ["Generate a second real option", "Two options beat one. A third can help if it is genuinely different."], ["Sleep on the big ones", "Add a cool-down period for expensive or hard-to-reverse choices."]],
    faqs: [["What is a reversible decision?", "One you can undo at low cost, like trying a new tool for a week. Save your careful thinking for decisions you cannot undo."], ["How do I stop overthinking?", "Set a deadline for the decision and the minimum information you need. After that, choose and review later."], ["What is a base rate?", "The average outcome for similar situations. It is a useful starting point before you add your own details."]] },
  { slug: "how-to-find-your-purpose", title: "How to Find Your Purpose (Without the Hype)", desc: "Find purpose by looking at what you enjoy, what you are good at, what people ask for and what problem you care about, then test one small bet.", kw: "how to find your purpose",
    intro: "Purpose is rarely found in one moment. It is built from small tests where interest, skill and usefulness overlap.",
    steps: [["List what you do without being told", "Notice the topics and tasks you return to on free days."], ["Ask what people come to you for", "Others often see your strengths before you do."], ["Find a problem you care about", "Purpose needs a direction. Pick a problem that keeps your attention."], ["Run a two-week test", "Take one small project toward that overlap and note how it feels."], ["Review and choose the next test", "You are looking for evidence, not a final answer."]],
    faqs: [["Do I need one big purpose?", "No. Many people have a small cluster of interests that guide them. A direction is more useful than a label."], ["How do I know if something is my purpose?", "You keep returning to it, you get better with practice and it helps someone else. Test before you commit years."], ["Can purpose change?", "Yes. Life stages change what matters to you. Review it every year."]] },
  { slug: "how-to-deal-with-failure", title: "How to Deal With Failure and Bounce Back", desc: "Deal with failure by separating facts from feelings, finding one lesson, keeping the experiment small and taking the next action within 48 hours.", kw: "how to deal with failure",
    intro: "Failure hurts because it touches your self-image. Treat it as data: separate what happened from what you feel, extract one lesson and move to the next small action.",
    steps: [["Write what actually happened", "Stick to facts a camera could record. Leave labels like lazy or stupid out."], ["Separate feelings from facts", "Name the feeling, then look at the evidence again."], ["Extract one lesson", "One clear lesson is enough. More than one becomes a story."], ["Take a small action in 48 hours", "One call, one edit, one practice run. Action breaks the freeze."], ["Tell one safe person", "Sharing reduces shame and often brings useful help."]],
    faqs: [["Why does failure feel so personal?", "Failure touches your identity, not just the outcome. Separating the event from your worth reduces the sting."], ["How long should I wait before trying again?", "Take enough time to calm down and learn one lesson, then do a small version soon. Waiting too long makes fear stronger."], ["Can failure be useful?", "Yes. It shows where your model of the world is wrong. The lesson matters more than the score."]] },
  { slug: "how-to-concentrate-and-focus", title: "How to Focus Better: Deep Work Basics", desc: "Improve focus with a single clear task, a distraction-free block, phone barriers, time blocks and a short shutdown routine at day end.", kw: "how to focus better",
    intro: "Focus is less about willpower and more about removing options to switch. Choose one task, hide the distractions and work in one clear block.",
    steps: [["Choose one task for the block", "Write it on paper before you start."], ["Prepare the room and tabs", "Close extra tabs, mute notifications and put the phone out of reach."], ["Work in a 50-minute block", "One task for 50 minutes, then a 10-minute break."], ["Take a real break", "Stand up, drink water and look far away. Do not open a feed."], ["Shut down with a note", "Write the next first step so tomorrow starts without friction."]],
    faqs: [["Why can't I focus for more than a few minutes?", "Short focus often means the task is unclear or your phone is nearby. Remove one distraction and choose the next physical step."], ["Is multitasking bad for focus?", "Task switching has a cost called attention residue. You think about the last task while starting the next one. Single-tasking is faster for hard work."], ["How long should a focus block be?", "Pick a length you can repeat, often 25 to 50 minutes. The best block is the one you actually finish."]] },
  { slug: "how-to-sleep-better", title: "How to Sleep Better Tonight: 6 Habits That Help", desc: "Sleep better with a regular wake time, morning light, less late caffeine, a wind-down routine, a cool dark room and a worry list before bed.", kw: "how to sleep better",
    intro: "Sleep improves when your day supports it. Fix your wake time first, then manage light, caffeine and the hour before bed.",
    steps: [["Wake up at the same time daily", "A steady wake time sets your body clock more reliably than bedtime."], ["Get morning light", "Ten to twenty minutes of daylight early helps you feel sleepy at night."], ["Limit caffeine after noon", "Caffeine stays in the body for hours. Move coffee earlier."], ["Create a wind-down routine", "Dim lights, no work, a few pages of a book for the last 30 minutes."], ["Write worries on paper", "Park tomorrow's tasks on a list so your mind can let go."]],
    faqs: [["How many hours of sleep do adults need?", "Most adults do best with seven to nine hours. The right number leaves you alert without caffeine."], ["Does reading before bed help?", "A paper book or an e-reader with warm dim light can help you wind down. Bright screens and news feeds keep the brain alert."], ["Should I stay in bed if I cannot sleep?", "If you are awake for a long time, get up and do something calm in dim light. Return when sleepy."]] },
  { slug: "how-to-read-more-books", title: "How to Read More Books This Year", desc: "Read more books with a tiny daily slot, one book at a time, a bedside stack, audiobooks on commutes and a simple monthly review.", kw: "how to read more books",
    intro: "Reading more is a scheduling problem, not a speed problem. Give reading a fixed slot, keep the book near you and count listening too.",
    steps: [["Give reading a fixed slot", "Fifteen minutes after lunch or before bed beats waiting for free time."], ["Read one book at a time", "Fewer open books means faster progress and less guilt."], ["Keep the book visible", "A book on your desk or pillow is a reminder; a shelf is a hiding place."], ["Use audiobooks for travel", "Commutes and chores add hours of reading time every week."], ["Review the month", "Notice what you finished and what to drop. Drop books freely."]],
    faqs: [["How many books can I read in a year?", "At 15 minutes a day many people read 12 to 24 books. The exact number matters less than finishing books you enjoy."], ["Is listening to audiobooks reading?", "You get the ideas and stories. Listening is a valid way to read more, especially during travel and chores."], ["Should I finish books I do not like?", "Give a book a fair chance, then stop if it is not useful. Reading time is limited."]] },
  { slug: "how-to-build-confidence", title: "How to Build Confidence Through Small Wins", desc: "Build confidence by keeping small promises, practicing skills in public, accepting discomfort and learning from evidence instead of waiting to feel ready.", kw: "how to build confidence",
    intro: "Confidence follows evidence. Do small brave things, keep promises to yourself and record wins so your brain has proof.",
    steps: [["Keep a small promise daily", "Make your bed, send the email, do ten minutes. Self-trust builds from kept promises."], ["Practice the skill in small doses", "Speaking, writing or selling gets easier with reps, not with waiting."], ["Record your wins", "Keep a notes file of things you did that felt hard."], ["Volunteer for one small thing", "A tiny extra responsibility creates visible proof."], ["Reframe nerves as readiness", "A faster heart is your body preparing. Step forward and act anyway."]],
    faqs: [["Can confidence grow without success?", "Confidence grows from evidence of action: preparing, trying and learning. Small wins count even if the outcome is mixed."], ["Why do I feel confident some days and not others?", "Confidence is state dependent. Routines, preparation and a record of past wins steady it."], ["Is impostor feeling normal?", "Very common, especially when learning something new. Treat it as a signal that you are stretching, not as proof you do not belong."]] }
];

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

function page(g, i) {
  const url = BASE + "guides/" + g.slug + ".html";
  const related = GUIDES.filter((_, k) => k !== i && k < (i % 3) * 2 + 3).slice(0, 3);
  const ldArticle = { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.desc, author: { "@type": "Person", name: "Jash Gandhi" }, publisher: { "@type": "Organization", name: "TheSmallBook", url: BASE }, mainEntityOfPage: url, datePublished: "2026-12-30", dateModified: "2026-12-30" };
  const ldCrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: BASE }, { "@type": "ListItem", position: 2, name: "Guides", item: BASE + "guides/" }, { "@type": "ListItem", position: 3, name: g.title, item: url }] };
  const ldFaq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faqs.map(f => ({ "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } })) };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
${CSP}
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">
<title>${esc(g.title)} | TheSmallBook Guides</title>
<meta name="description" content="${esc(g.desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta property="og:title" content="${esc(g.title)}">
<meta property="og:description" content="${esc(g.desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}assets/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,600&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--paper:#FBF8F1;--ink:#14110c;--muted:#6e6658;--amber:#FFC800;--line:rgba(20,17,12,.12)}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 18px/1.65 "Newsreader",Georgia,serif}
.wrap{max-width:760px;margin:0 auto;padding:26px 20px 70px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px}
header a.brand{font:700 13px/1 "Space Grotesk",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--ink);text-decoration:none}
header a.all{font:600 12.5px/1 "Space Grotesk",sans-serif;color:var(--ink);text-decoration:none;border-bottom:1px solid rgba(20,17,12,.3);padding-bottom:3px}
.eyebrow{margin:44px 0 10px;font:700 11px/1 "Space Grotesk",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8a7a5c}
h1{font:600 clamp(34px,6vw,54px)/1.05 "Newsreader",Georgia,serif;letter-spacing:-.02em;margin:0 0 16px}
.lede{font-size:21px;color:#3d362c;margin:0 0 24px}
h2{font:600 28px/1.2 "Newsreader",Georgia,serif;margin:34px 0 10px}
h3{font:600 22px/1.3 "Newsreader",Georgia,serif;margin:20px 0 4px}
.card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin:20px 0}
li{margin:8px 0}
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:999px;background:var(--ink);color:#fff9ec;text-decoration:none;font:600 14px/1 "Space Grotesk",sans-serif;margin:6px 8px 6px 0}
.rel{display:grid;gap:8px;margin-top:10px}
.rel a{display:block;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:#fff;text-decoration:none;font:600 14.5px/1.35 "Space Grotesk",sans-serif}
footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);font:500 13px/1.5 "Space Grotesk",sans-serif;color:var(--muted)}
footer a{color:inherit;margin-right:14px}
</style>
<script type="application/ld+json">${JSON.stringify(ldArticle)}</script>
<script type="application/ld+json">${JSON.stringify(ldCrumb)}</script>
<script type="application/ld+json">${JSON.stringify(ldFaq)}</script>
</head>
<body>
<div class="wrap">
<header><a class="brand" href="../index.html">TheSmallBook</a><a class="all" href="index.html">All guides</a></header>
<p class="eyebrow">Practical guide · 5 minutes</p>
<h1>${esc(g.title)}</h1>
<p class="lede">${esc(g.intro)}</p>
<div class="card"><strong>Short answer:</strong> ${esc(g.steps[0][1])}</div>
<h2>Steps that work</h2>
${g.steps.map((s, k) => `<h3>${k + 1}. ${esc(s[0])}</h3>\n<p>${esc(s[1])}</p>`).join("\n")}
<h2>Use it with a book</h2>
<p>Pick one book on this topic, read the summary and 5-step plan, then run one step for a week.</p>
<p><a class="cta" href="../books.html">Browse summaries</a><a class="cta" href="../how-to-remember-what-you-read.html">How to remember what you read</a></p>
<h2>Common questions</h2>
${g.faqs.map(f => `<h3>${esc(f[0])}</h3>\n<p>${esc(f[1])}</p>`).join("\n")}
<h2>Keep reading</h2>
<div class="rel">
${related.map(r => `<a href="${r.slug}.html">${esc(r.title)}</a>`).join("\n")}
<a href="../graveyard.html">The Graveyard of Ambition: 756 business failure case studies</a>
</div>
<footer><a href="../index.html">Home</a><a href="../books.html">Books</a><a href="../quotes.html">Quote Wall</a><a href="../about.html">About</a><p>© 2026 TheSmallBook · Guide by Jash Gandhi</p></footer>
</div>
<script src="../js/visit.js?v=438" defer></script>
</body>
</html>
`;
}

function hub() {
  const url = BASE + "guides/";
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "TheSmallBook Guides", description: "Practical guides for reading, habits, money, focus and decisions.", url };
  const ldList = { "@context": "https://schema.org", "@type": "ItemList", itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.title, url: BASE + "guides/" + g.slug + ".html" })) };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
${CSP}
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">
<title>TheSmallBook Guides: Reading, Habits, Money and Focus</title>
<meta name="description" content="Free practical guides on building habits, saving money, focusing better, reading faster and making decisions. Short, clear steps you can use today.">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta property="og:title" content="TheSmallBook Guides">
<meta property="og:description" content="Free practical guides on habits, money, focus, reading and decisions.">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}assets/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,600&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--paper:#FBF8F1;--ink:#14110c;--muted:#6e6658;--line:rgba(20,17,12,.12)}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 18px/1.65 "Newsreader",Georgia,serif}
.wrap{max-width:860px;margin:0 auto;padding:26px 20px 70px}
header a{font:700 13px/1 "Space Grotesk",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--ink);text-decoration:none}
.eyebrow{margin:44px 0 10px;font:700 11px/1 "Space Grotesk",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8a7a5c}
h1{font:600 clamp(34px,6vw,54px)/1.05 "Newsreader",Georgia,serif;letter-spacing:-.02em;margin:0 0 14px}
.lede{font-size:20px;color:#3d362c;margin:0 0 26px;max-width:60ch}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px}
a.card{display:block;background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;text-decoration:none;color:inherit;transition:transform .15s ease}
a.card:hover{transform:translateY(-2px)}
a.card b{display:block;font:600 20px/1.25 "Newsreader",Georgia,serif;margin-bottom:6px}
a.card span{font:500 12.5px/1.5 "Space Grotesk",sans-serif;color:var(--muted)}
footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);font:500 13px/1.5 "Space Grotesk",sans-serif;color:var(--muted)}
footer a{color:inherit;margin-right:14px}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script type="application/ld+json">${JSON.stringify(ldList)}</script>
</head>
<body>
<div class="wrap">
<header><a href="../index.html">TheSmallBook</a></header>
<p class="eyebrow">Guides · ${GUIDES.length} free reads</p>
<h1>Small guides for a better reading life</h1>
<p class="lede">Clear steps on habits, money, focus, reading and decisions. Each guide takes five minutes and ends with one action you can start today.</p>
<div class="grid">
${GUIDES.map(g => `<a class="card" href="${g.slug}.html"><b>${esc(g.title)}</b><span>${esc(g.desc)}</span></a>`).join("\n")}
</div>
<footer><a href="../index.html">Home</a><a href="../books.html">Books</a><a href="../graveyard.html">The Graveyard</a><a href="../about.html">About</a><p>© 2026 TheSmallBook</p></footer>
</div>
<script src="../js/visit.js?v=438" defer></script>
</body>
</html>
`;
}

fs.mkdirSync(OUT, { recursive: true });
GUIDES.forEach((g, i) => fs.writeFileSync(path.join(OUT, g.slug + ".html"), page(g, i), "utf8"));
fs.writeFileSync(path.join(OUT, "index.html"), hub(), "utf8");
console.log("guides written:", GUIDES.length + 1);
