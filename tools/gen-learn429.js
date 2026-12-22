/* Build 429: the Learn layer. Every named principle that runs through
   the library gets one honest page: what it is, a scene you have lived,
   the move, the counter-move, and the books that teach it - so a search
   for "purple cow", "80/20 rule" or "loss aversion" lands on a page
   that answers, then walks the reader into the books.
   Run: node tools/gen-learn429.js [--write]   (also injects book chips,
   author menus and sitemap lines; idempotent, marker-based)          */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const WRITE = process.argv.includes("--write");
const SITE = "https://thesmallbook.in";

/* ---------- catalogue ---------- */
global.window = {};
eval(fs.readFileSync(path.join(ROOT, "js/data-full.js"), "utf8").replace(/^const BOOKS/, "globalThis.BOOKS"));
const CATALOG = globalThis.BOOKS;
const byId = {}; CATALOG.forEach(b => byId[b.id] = b);
const slugify = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- the principles ----------
   name: what people search · aka: phrase variants matched in lessons
   line: one-line promise · what/example/move/counter: the page
   books: primary teachers (validated against the catalogue)        */
const C = [
{ slug: "purple-cow", name: "The Purple Cow (Remarkability)", aka: ["purple cow", "remarkable", "remarkability"], line: "Why nobody talks about brown cows - and what makes people talk about yours.",
  what: "Drive past a field of cows and you stop seeing them. A purple cow would stop traffic. Seth Godin's law: in a world with too many choices and too little time, being very good is invisible - the only marketing left is a product worth remarking on, built in from the start, aimed at the obsessives who spread ideas.",
  example: "Two cloud kitchens open on the same street in Indore. One serves 'good North Indian food' like forty others. The other serves only one dish - a 48-hour dal, finished at your table. The first buys ads. The second buys nothing; its queue is the ad.",
  move: "Design the remark into the product, not the poster: one feature so unusual that a customer describes your business in one sentence to a friend.",
  counter: "Remarkable invites criticism - anything worth noticing is worth attacking. If nobody is annoyed, you are probably brown.",
  books: ["purple-cow", "this-is-marketing", "alchemy-rory-sutherland"], related: ["crossing-the-chasm", "storytelling-that-sticks", "jobs-to-be-done"] },
{ slug: "pareto-80-20", name: "The 80/20 Rule (Pareto Principle)", aka: ["80/20", "pareto", "80-20"], line: "A small slice of your effort, customers and stuff produces most of the result.",
  what: "Vilfredo Pareto noticed 20% of pea pods produced 80% of the peas; the ratio keeps showing up. Roughly a fifth of customers bring most revenue, a fifth of your products cause most complaints, a fifth of your day does most of the work. The law is not 'work less' - it is 'find the vital few and feed them first'.",
  example: "A Pune boutique owner lists her 200 products. Fourteen of them produce 78% of profit; forty have not sold since Diwali two years ago but eat shelf, capital and attention every day. The 80/20 move is not promoting the fourteen harder - it is deleting the forty.",
  move: "Once a quarter, rank everything - clients, products, tasks, apps - by result per hour, then cut or starve the bottom half on purpose.",
  counter: "The ratio is a compass, not a law of physics: sometimes it is 90/10, sometimes 60/40. Chasing the exact numbers misses the point.",
  books: ["80-20-principle", "essentialism", "one-thing"], related: ["essentialism-less-but-better", "parkinsons-law", "compounding"] },
{ slug: "compounding", name: "Compounding (The Compound Effect)", aka: ["compound", "compounding", "1% better", "one percent"], line: "Tiny choices, repeated past the point of boredom, become unrecognisable results.",
  what: "Money compounds; so do habits, skills, reputations and mistakes. Improve 1% a day and you are roughly 37 times better in a year; decline 1% and you approach zero. The curve looks flat and unfair for months - then it bends. Every overnight success is this curve, photographed at the end.",
  example: "Two trainees join a Bengaluru support team. One watches one call recording a day and fixes one phrase. For ninety days nobody can tell them apart. By month eight, one is training the other. The difference was never talent; it was 240 tiny deposits.",
  move: "Pick one deposit so small it feels embarrassing - two pages, five push-ups, one recording - and protect the streak, not the size.",
  counter: "Compounding also works on debt, shortcuts and resentment. The question is never whether it is running, only in which direction.",
  books: ["compound-effect", "atomic-habits", "psychology-of-money"], related: ["habit-loop", "two-minute-rule", "margin-of-safety"] },
{ slug: "habit-loop", name: "The Habit Loop (Cue, Craving, Response, Reward)", aka: ["habit loop", "cue", "craving"], line: "Every habit, good or rented, runs the same four-step circuit.",
  what: "A cue triggers a craving, the craving drives a response, the response delivers a reward - and the reward teaches the brain to run the loop again. You cannot delete a loop; you can only keep the cue and reward and swap the middle. That is why willpower loses to design.",
  example: "The 4 p.m. chai-and-biscuit run is not hunger. The cue is the post-lunch slump, the craving is a break from the screen, the response is the canteen, the reward is sunlight and gossip. Keep cue and reward, change the response to a terrace walk, and the loop survives without the biscuits.",
  move: "For one habit, write the four steps honestly. Then change only the response, and make the new one easier than the old.",
  counter: "Apps engineer this loop against you - red badges are cues, streaks are rewards. Knowing the circuit is the first counter-move.",
  books: ["atomic-habits", "power-of-habit", "tiny-habits"], related: ["two-minute-rule", "environment-design", "identity-votes"] },
{ slug: "two-minute-rule", name: "The Two-Minute Rule", aka: ["two-minute", "2-minute", "two minute"], line: "Shrink the habit until starting takes less than two minutes.",
  what: "'Read before bed' becomes 'read one page'. 'Exercise' becomes 'put on shoes'. A habit must be established before it can be improved, and the brain resists size, not direction. Two minutes is small enough that even your worst day cannot argue with it.",
  example: "A CA student in Surat wants a 5 a.m. study habit. Week one, the whole commitment is: sit at the desk at 5 and open the book. Most days she studies forty minutes anyway - but on the worst day, the two-minute version keeps the identity alive.",
  move: "Write the gateway version of your habit - the two-minute first step - and count only that as the promise.",
  counter: "Two minutes is the doorway, not the house. If you are still only opening the book after three months, raise the dose slowly.",
  books: ["atomic-habits", "tiny-habits"], related: ["habit-loop", "compounding", "identity-votes"] },
{ slug: "identity-votes", name: "Identity Votes (Become, Don't Achieve)", aka: ["identity", "vote for the type", "type of person"], line: "Every action is a vote for the type of person you are becoming.",
  what: "Outcome goals ask 'what do I want?'; identity asks 'who do I want to be?' - then treats each small action as a vote for that person. One workout does not make you fit; it is evidence. Enough evidence, and the behaviour stops needing motivation because it is just what someone like you does.",
  example: "Two smokers refuse a cigarette. One says, 'No thanks, I'm trying to quit.' The other says, 'No thanks, I'm not a smoker.' Same cigarette, different identity - and the second sentence gets truer every time it is said.",
  move: "Name the identity in one sentence, then collect the smallest possible vote for it today.",
  counter: "Identity cuts both ways: 'I'm just not a maths person' is also a vote, cast daily. Audit the sentences you repeat about yourself.",
  books: ["atomic-habits", "mindset"], related: ["growth-mindset", "habit-loop", "compounding"] },
{ slug: "environment-design", name: "Environment Design (Make It Obvious)", aka: ["environment", "make it obvious", "cues"], line: "You don't rise to your goals; your surroundings decide most days.",
  what: "Behaviour follows friction and visibility more than intention. Books on the pillow get read; the phone in another room gets ignored; fruit on the counter gets eaten. Designing the environment is motivation that works while you sleep.",
  example: "A Hyderabad analyst keeps missing her morning walk. The fix was not discipline: shoes and clothes moved beside the bed, phone charger moved to the kitchen. The walk became the path of least resistance - and the phone stopped being the first thing her hand found.",
  move: "For the habit you want: add one visible cue and remove one friction. For the habit you hate: do the reverse.",
  counter: "Choice architects use this on you - the chocolate is at the billing counter for a reason. Rearranging your shelf is self-defence.",
  books: ["atomic-habits", "nudge-thaler", "indistractable"], related: ["habit-loop", "two-minute-rule", "parkinsons-law"] },
{ slug: "loss-aversion", name: "Loss Aversion (Losses Hurt Twice as Much)", aka: ["loss aversion", "losses loom", "fear of losing"], line: "Losing ₹500 hurts roughly twice as much as gaining ₹500 feels good.",
  what: "Kahneman and Tversky showed losses weigh about double equivalent gains. It explains why investors hold losing shares too long, why 'only 2 rooms left' works, and why free trials ask for your card: once something feels yours, giving it up registers as a loss, not a foregone gain.",
  example: "A Kochi investor watches a dead stock for three years because selling would 'book the loss'. The loss already happened; the share certificate is just a receipt he refuses to read. Meanwhile the same money sits out of everything that could recover it.",
  move: "Ask the replacement question: 'If I held cash instead of this thing today, would I buy it at this price?' If not, the only reason you hold it is pain avoidance.",
  counter: "Marketers rent this bias: countdown timers, expiring carts, 'price goes up tonight'. When you feel the sting of losing, check whether anything real is being lost.",
  books: ["psychology-of-money", "thinking-fast-slow", "predictably-irrational"], related: ["sunk-cost-fallacy", "framing-effect", "scarcity-principle"] },
{ slug: "sunk-cost-fallacy", name: "The Sunk Cost Fallacy", aka: ["sunk cost", "already spent", "throwing good money"], line: "Money already spent is gone; it should not get a vote on what happens next.",
  what: "We keep funding failing projects, bad courses and dead relationships because quitting feels like wasting what we already paid. But the payment is gone in every future. The only honest question is forward-looking: from today, is the next rupee and hour better spent here or elsewhere?",
  example: "A Jaipur coaching institute keeps a branch alive for two years because 'we spent ₹40 lakh setting it up'. The ₹40 lakh is gone whether the branch lives or dies. The live question is the ₹3 lakh a month still leaving - and that question answers itself.",
  move: "Ban the phrase 'we've come this far' from one decision this week. Decide as if you arrived today with fresh eyes and fresh money.",
  counter: "Quitting everything early is its own failure mode. The fallacy is not persistence; it is persisting because of the past instead of the future.",
  books: ["art-of-thinking-clearly", "thinking-fast-slow", "the-dip"], related: ["loss-aversion", "the-dip-quit-or-stick", "circle-of-competence"] },
{ slug: "the-dip-quit-or-stick", name: "The Dip (Quit or Stick)", aka: ["the dip", "quit", "stuck in the middle"], line: "Almost everything worth doing gets hard and boring before it gets good.",
  what: "Seth Godin curve: beginners improve fast, then hit the Dip - the long, dull middle where results stall. Most people quit there, which is exactly why finishing is valuable: the Dip is the moat that keeps the field small. The skill is quitting the wrong things early so you can survive the right Dip.",
  example: "A YouTube channel from Lucknow posts for eleven months to 900 subscribers, then the graph bends - month thirteen brings a college's bulk order for workshops. The channel nearly died at month nine, like thousands of identical channels did. The Dip filtered them out.",
  move: "Before you start, write your quit criteria: what evidence, by when, would make leaving smart? Then the middle cannot renegotiate daily.",
  counter: "Some dips are really cliffs - the market is gone, not just quiet. Pre-written criteria are how you tell them apart without ego.",
  books: ["the-dip", "grit", "atomic-habits"], related: ["sunk-cost-fallacy", "grit-and-talent", "compounding"] },
{ slug: "circle-of-competence", name: "The Circle of Competence", aka: ["circle of competence", "know what you don't know"], line: "Know the fence around what you understand - and stay inside it.",
  what: "Buffett and Munger rule: inside your circle you can judge odds; outside it, confidence is just costume. The size of the circle matters far less than knowing exactly where its fence runs, and having the discipline to say 'too hard' and walk away.",
  example: "A Surat trader makes steady money in textile stocks for a decade, then loses half of it in six months of crypto futures - a circle he never drew. The market did not punish his knowledge; it punished pretending the fence was not there.",
  move: "Write your circle down - the topics where you can predict better than a stranger - and keep a 'too hard' pile you are proud of.",
  counter: "Circles can grow, deliberately, one fence-post at a time. 'Outside my circle' is a plan for reading, not an excuse for life.",
  books: ["intelligent-investor", "essays-buffett", "psychology-of-money"], related: ["margin-of-safety", "mr-market", "dunning-kruger"] },
{ slug: "margin-of-safety", name: "Margin of Safety", aka: ["margin of safety", "room for error"], line: "Plan so that being wrong does not finish you.",
  what: "Benjamin Graham engineering principle, borrowed from bridges: build for three times the expected load. In money and life it means room for error - savings beyond the plan, time beyond the estimate, so that a normal bad year is an inconvenience, not a funeral.",
  example: "Two families in Nagpur earn the same. One invests every spare rupee and rides a perfect plan. One keeps six months of expenses boring and untouched. The first family is 'ahead' - until one job loss, one hospital bill, and the perfect plan sells everything at the worst price.",
  move: "Find the single point where one bad month breaks you, and buy margin there first - before optimising anything else.",
  counter: "Margin looks like laziness to people mid-boom. It is priced in regret, and paid out in survival.",
  books: ["intelligent-investor", "psychology-of-money", "essays-buffett"], related: ["circle-of-competence", "compounding", "antifragility"] },
{ slug: "mr-market", name: "Mr Market (The Moody Partner)", aka: ["mr market", "Mr. Market", "market mood"], line: "Imagine a partner who offers to buy or sell every day, at prices set by his mood.",
  what: "Benjamin Graham parable: Mr Market is an obliging but emotional partner. Some days he quotes silly-high prices, some days silly-low ones. You are free to ignore him entirely - he will be back tomorrow. Investors fail when they let his mood become their own.",
  example: "The same flat in Whitefield is 'a steal' at a party in a boom month and 'a bubble' at the same table in a crash month. The flat did not change; the quotes did. The person who needed neither to buy nor sell on those days was the only free one at the table.",
  move: "Decide what a thing is worth to you before opening the app that quotes its price. Write it down; let the quote visit your number, not the reverse.",
  counter: "Ignoring Mr Market is not ignoring reality - sometimes he is early, not wrong. Your own written valuation is how you tell mood from news.",
  books: ["intelligent-investor", "psychology-of-money", "one-up-wall-street"], related: ["margin-of-safety", "circle-of-competence", "loss-aversion"] },
{ slug: "social-proof", name: "Social Proof (Everyone Is Doing It)", aka: ["social proof", "herd", "everyone is"], line: "When we are unsure, we copy the people around us - automatically.",
  what: "One of Cialdini's seven principles of influence: under uncertainty, the behaviour of others becomes our evidence. It built the queue outside the new restaurant, the '10 lakh downloads' badge, and every market bubble. It is not stupidity; it is a shortcut that usually works - which is why it is so rentable.",
  example: "Two juice stalls outside Pune station. One has a line of six people, one is empty. You join the line without a single fact about juice. The stall owner who understands this never discounts first - he seeds the first six customers.",
  move: "When you catch yourself reasoning 'everyone is doing it', demand one piece of evidence that is not other people.",
  counter: "Sellers manufacture the crowd: paid reviews, inflated counters, launch-day queues. Ask who profits from the line you are standing in.",
  books: ["influence", "contagious", "pre-suasion"], related: ["reciprocity-principle", "scarcity-principle", "purple-cow"] },
{ slug: "reciprocity-principle", name: "Reciprocity (The Rule of Return)", aka: ["reciprocity", "return the favour", "obligation"], line: "A gift - even a tiny, unwanted one - creates a debt we rush to repay.",
  what: "Cialdini's most quietly powerful principle: humans repay favours, concessions and even free samples at rates far beyond their value. The free taste at the mithai counter and the 'free' webinar are not generosity contests; they are the first move in an exchange your brain insists on balancing.",
  example: "The department store gives a free skin test and a sachet. Twenty minutes later you are at the billing counter with a ₹1,850 cream you cannot describe. The sachet cost them ₹6. The receipt cost you the difference between a gift and a trap.",
  move: "Receive gifts graciously - then decide purchases on a delay. Separate 'they were kind' from 'this is worth it' by one night of sleep.",
  counter: "Genuine generosity exists and should be repaid. The tell is timing: a gift that arrives holding a price tag is a hook, not a gift.",
  books: ["influence", "pre-suasion", "how-to-win-friends"], related: ["social-proof", "scarcity-principle", "tactical-empathy"] },
{ slug: "scarcity-principle", name: "Scarcity (Only 2 Left)", aka: ["scarcity", "limited time", "only a few left"], line: "Things feel more valuable the moment they might run out.",
  what: "Cialdini: opportunities seem more valuable when availability shrinks - partly as a quality signal, partly because losing freedom to choose stings (loss aversion again). Deadlines, editions and 'last pieces' convert browsing into panic with remarkable reliability.",
  example: "The flight app shows 'Only 1 seat at this price!' You book in four minutes. The next morning, same flight, same price, one seat again. The seat was never scarce; your calm was.",
  move: "When urgency appears, ask: 'Would I buy this at this price if it were available all year?' Decide on that answer, then move as fast as you like.",
  counter: "Real scarcity exists - concert seats, limited cohorts. The test is whether the seller benefits from your hurry. If yes, slow down anyway.",
  books: ["influence", "pre-suasion", "100m-offers"], related: ["loss-aversion", "social-proof", "anchoring-effect"] },
{ slug: "anchoring-effect", name: "Anchoring (The First Number Wins)", aka: ["anchoring", "anchor", "first number"], line: "The first number on the table drags every later number toward it.",
  what: "Kahneman and Tversky: estimates are pulled toward whatever number was mentioned first, even a random one. It is why the ₹4,999 shirt is 'discounted' to ₹1,499, why the first salary offer bends the whole negotiation, and why a high quote makes the real quote feel gentle.",
  example: "A wedding photographer in Jaipur opens at ₹2.4 lakh, 'settles' at ₹1.6 lakh, and the family feels it won. His real target was ₹1.5 lakh. The opening number was not a price; it was the anchor, and everything after it was weather.",
  move: "Prepare your number before the meeting, from your own homework, and say your anchor early - politely, with reasons attached.",
  counter: "Absurd anchors still drag. Name the trick gently: 'That number seems to belong to a different wedding - let me show you my working.'",
  books: ["thinking-fast-slow", "predictably-irrational", "never-split"], related: ["framing-effect", "scarcity-principle", "batna-negotiation"] },
{ slug: "framing-effect", name: "Framing (Same Facts, Different Decision)", aka: ["framing", "frame", "presented"], line: "How a choice is framed decides more than the choice itself.",
  what: "'90% survival' and '10% mortality' are the same surgery; patients and doctors choose differently. Frames choose which part of the truth gets to be the headline - in offers, in arguments, in headlines. Whoever sets the frame has half-decided for everyone in the room.",
  example: "A gym sells the same membership two ways: '₹1,000 a month' struggles; 'less than a cutting chai a day - ₹33' sells out a January batch. Nothing changed but the frame, and the frame changed everything.",
  move: "Before deciding, restate the offer in the opposite frame - totals instead of per-day, losses instead of gains - and watch your feelings move.",
  counter: "Framing is also a tool for good: '₹33 a day' is honest if the math is. The ethics live in whether the reframe reveals or hides.",
  books: ["thinking-fast-slow", "made-to-stick", "storybrand"], related: ["anchoring-effect", "loss-aversion", "storytelling-that-sticks"] },
{ slug: "confirmation-bias", name: "Confirmation Bias (We Find What We Look For)", aka: ["confirmation bias", "confirm what", "seeking evidence"], line: "We search for evidence that we are right, and stop the moment we find it.",
  what: "The mind is a lawyer, not a judge: it builds the case for what it already believes, interviews friendly witnesses and misfiles the rest. It is why one bad review of a rival's product feels like research and ten good ones feel like marketing.",
  example: "A founder in Ahmedabad is sure his city 'has no market for premium coffee'. Every empty premium cafe is proof; the three full ones are 'exceptions'. A year later a chain opens across his street - with a queue he now has to walk past daily.",
  move: "For one belief that matters, write the strongest version of the opposite case, then go looking for its best evidence first.",
  counter: "Your feed is a confirmation machine with an advertising budget. Following one smart person who annoys you is cheap medicine.",
  books: ["art-of-thinking-clearly", "thinking-fast-slow", "factfulness"], related: ["availability-heuristic", "dunning-kruger-effect", "second-order-thinking"] },
{ slug: "availability-heuristic", name: "Availability (What Comes to Mind Feels Common)", aka: ["availability", "comes to mind", "recent example"], line: "We judge how common something is by how easily examples spring to mind.",
  what: "Plane crashes feel deadlier than diabetes because crashes make the news. Vivid, recent and emotional events flood memory, and the flooded sample becomes our statistics. Most fear, and most confidence, is just an editing choice made by whatever we saw last.",
  example: "After one viral video of a food-delivery scam, a family in Delhi stops ordering for a month - while ordering a car on the same roads daily without a thought. The risk ledger in our heads is written by headlines, not by data.",
  move: "Ask 'what is the base rate?' before 'what did I last see?' - one honest denominator repairs most vivid examples.",
  counter: "Marketers rent vividness: one dramatic testimonial outweighs your ten quiet facts. Bring the denominator with you.",
  books: ["thinking-fast-slow", "factfulness", "art-of-thinking-clearly"], related: ["confirmation-bias", "framing-effect", "dunning-kruger-effect"] },
{ slug: "dunning-kruger-effect", name: "The Dunning-Kruger Effect", aka: ["dunning", "overconfidence", "know enough to be confident"], line: "The less people know, the less they know what they don't know.",
  what: "Beginners overrate themselves because the skill needed to do a thing is the same skill needed to judge it. Competence feels like a peak early, dips into a honest valley, then climbs slowly. The dangerous person is rarely the expert or the true beginner - it is the one on the first peak.",
  example: "After three profitable trades, a student in Indore calls himself a full-time trader and doubles his size. The market collects its fee over the next quarter. His graph was not a lie - it was the first peak, photographed before the valley.",
  move: "Keep a decision journal: write your reasoning and confidence today, grade it in ninety days. Nothing calibrates like your own handwriting.",
  counter: "Impostor feelings at high skill are the same curve, other side. Judge by records, not by how confidence feels at breakfast.",
  books: ["art-of-thinking-clearly", "thinking-fast-slow", "thinking-in-bets"], related: ["circle-of-competence", "confirmation-bias", "superforecasting"] },
{ slug: "peak-end-rule", name: "The Peak-End Rule (Endings Edit Memory)", aka: ["peak-end", "peak end", "remember the ending"], line: "We remember an experience by its most intense moment and how it ended.",
  what: "Kahneman: the remembering self ignores duration and keeps two screenshots - the peak and the end. A long, good holiday with a miserable last day is remembered as bad; a painful procedure with a gentle finish is remembered as bearable. Design the ending and you edit the memory.",
  example: "A Surat coaching class is loved for one reason it never advertises: results day is a ceremony, with parents, photos and the teacher naming what each student overcame. The teaching is good, but the ending is what students describe for years.",
  move: "In anything people experience with you - trips, projects, service - budget disproportionate care for the peak moment and the last five minutes.",
  counter: "A sweet ending cannot rescue a rotten middle for long; people re-book with their remembering self but cancel with their experiencing one.",
  books: ["thinking-fast-slow", "made-to-stick", "happiness-hypothesis"], related: ["framing-effect", "storytelling-that-sticks", "loss-aversion"] },
{ slug: "paradox-of-choice", name: "The Paradox of Choice", aka: ["paradox of choice", "too many options", "choice overload"], line: "Past a point, more options make us choose worse - and enjoy it less.",
  what: "Barry Schwartz: a wall of 40 plans, funds or jam flavours produces freeze, regret and self-blame, because every option chosen murders forty imagined better ones. Satisficers - people with a 'good enough' bar - are measurably happier than maximisers with better outcomes.",
  example: "A couple in Bengaluru spends three weekends shortlisting washing machines across 60 models and buys none; the fourth weekend they buy in panic at full price. The research felt free. It cost three weekends and the discount.",
  move: "Write your three criteria before you open the catalogue. The first option that clears all three wins; close the tabs.",
  counter: "Sellers love your maximising - comparison tables keep you shopping instead of deciding. A 'good enough' rule is a wallet's seatbelt.",
  books: ["predictably-irrational", "essentialism", "four-thousand-weeks"], related: ["essentialism-less-but-better", "pareto-80-20", "loss-aversion"] },
{ slug: "parkinsons-law", name: "Parkinson's Law (Work Expands)", aka: ["parkinson", "work expands", "fills the time"], line: "Work expands to fill the time available for it - so does spending.",
  what: "C. Northcote Parkinson, 1955: give a task a week and it takes a week; give it a day and it takes a day, at similar quality. The same law governs money (expenses rise to meet income) and meetings (they colonise the calendar you give them).",
  example: "A content writer in Kochi quotes five days for a script and delivers on day five, every time - until a client pays extra for 24 hours and gets the same quality in one. The four missing days were never work; they were the size of the container.",
  move: "Set the container before the work: shorter deadlines, smaller budgets, meetings that end when the chai does.",
  counter: "Some work cannot be compressed - bread and trust rise at their own speed. Parkinson trims containers, not craft.",
  books: ["4-hour-workweek", "deep-work", "make-time"], related: ["deep-work", "pareto-80-20", "essentialism-less-but-better"] },
{ slug: "deep-work", name: "Deep Work (The Rare, Valuable Kind)", aka: ["deep work", "distraction-free", "focus"], line: "Ninety unbroken minutes beat a day of half-attention.",
  what: "Cal Newport: cognitively demanding work done without distraction is becoming rarer exactly as it becomes more valuable. Context-switching leaves 'attention residue' - part of your mind still in the last tab - so a day of busy responsiveness can contain almost no real thought.",
  example: "An auditor in Chennai moves his hardest file to 7-9 a.m., phone in a drawer, door sign in Hindi and English. The same work that used to leak across ten hours now ends before the office wakes - and his evenings come back from the dead.",
  move: "Book one 90-minute block tomorrow before the phone wakes: one task, door closed, everything else in a parking-lot notebook.",
  counter: "Deep work is not monk cosplay; two real blocks a day beat a performative eight. Protect the shallow work too - in its own cage.",
  books: ["deep-work", "flow", "indistractable"], related: ["flow-state", "parkinsons-law", "environment-design"] },
{ slug: "flow-state", name: "Flow (The Challenge-Skill Channel)", aka: ["flow", "in the zone", "challenge and skill"], line: "Full absorption lives where challenge and skill are matched - and slightly stretched.",
  what: "Mihaly Csikszentmihalyi: flow appears when a task is hard enough to demand everything and doable enough to allow progress - clear goals, instant feedback, self-consciousness gone. Too easy is boredom; too hard is anxiety. The channel between them is where hours vanish.",
  example: "A tabla student in Pune dreads practice until her teacher changes one thing: pieces sit just above her level, with a Sunday recording as feedback. Practice stops being homework and becomes the part of the day she protects.",
  move: "Adjust one dial: raise the challenge 4% (a harder rep, a tighter clock) or raise skill (one lesson before the task) until time starts disappearing.",
  counter: "Flow feels productive even when aimed at slot machines and infinite feeds. Aim the channel at work you chose on purpose.",
  books: ["flow", "deep-work", "grit"], related: ["deep-work", "deliberate-practice", "growth-mindset"] },
{ slug: "growth-mindset", name: "Growth Mindset (Yet)", aka: ["growth mindset", "fixed mindset", "power of yet"], line: "Believing ability grows changes what effort feels like - and what failure means.",
  what: "Carol Dweck: students who see intelligence as built praise process and persist; those who see it as fixed protect their image and quit early. The word that carries the whole theory is 'yet' - 'I can't do this' is a verdict; 'I can't do this yet' is a plan.",
  example: "Two sales trainees in Jaipur miss target for six weeks. One is told he is 'a natural who had a bad month'; the other is told her call recordings improved weekly. A quarter later the natural is job-hunting and the improver leads the board.",
  move: "Praise (and self-talk) the strategy and the reps, never the talent. Replace one 'I'm bad at' with 'I'm at week two of' this week.",
  counter: "Mindset is not magic or blame - poverty, coaching and time are real. It decides how you meet constraints, not whether they exist.",
  books: ["mindset", "grit", "peak-ericsson"], related: ["identity-votes", "deliberate-practice", "grit-and-talent"] },
{ slug: "deliberate-practice", name: "Deliberate Practice (Not Just Hours)", aka: ["deliberate practice", "10,000 hours", " Ericsson"], line: "Experts are made by targeted, uncomfortable, feedback-rich practice - not by time served.",
  what: "Anders Ericsson's research behind the '10,000 hours' headline was never about hours: deliberate practice attacks the exact edge of current ability, with immediate feedback and full focus. Ten years of experience is often one year repeated ten times.",
  example: "Two typists in a Delhi office both have eight years of experience. One typed whatever came; the other spent twenty minutes daily on her slowest letter pairs with a speed test. Same office, same years - 42 wpm apart.",
  move: "Isolate the weakest sub-skill, drill it just past comfort for 25 minutes with a score visible, then stop. Daily beats heroic.",
  counter: "Deliberate practice is deliberately unpleasant; if it feels smooth, it is rehearsal. Schedule recovery like a professional, because you are one.",
  books: ["peak-ericsson", "talent-is-overrated", "grit"], related: ["growth-mindset", "flow-state", "grit-and-talent"] },
{ slug: "grit-and-talent", name: "Grit (Passion Plus Perseverance)", aka: ["grit", "perseverance", "stick with"], line: "Long-term fire, not short-term intensity, is what finishes things.",
  what: "Angela Duckworth: grit is passion and perseverance for a long-term goal - staying in love with the same future for years, through plateaus. Talent decides how fast you improve with effort; grit decides how much effort ever gets spent.",
  example: "Two UPSC aspirants in Patna start together. The 'smarter' one changes optional subjects twice and coaching once. The other keeps one boring routine for three years. The result surprises everyone except anyone who has read Duckworth.",
  move: "Write your one-sentence long game somewhere visible, and judge weeks - not days - against it.",
  counter: "Grit in a wrong direction is just expensive stubbornness. Pair grit with the Dip question: is this a dip to cross or a cliff to leave?",
  books: ["grit", "mindset", "the-dip"], related: ["the-dip-quit-or-stick", "deliberate-practice", "compounding"] },
{ slug: "dichotomy-of-control", name: "The Dichotomy of Control", aka: ["dichotomy of control", "within our control", "stoic"], line: "Some things are up to us; everything else is weather.",
  what: "Epictetus' first lesson, carried by Seneca and Marcus Aurelius: sort every situation into what you control (your judgements, efforts, responses) and what you do not (markets, weather, other people). Peace is not apathy; it is refusing to spend today's strength on the second list.",
  example: "A cab driver in Mumbai loses an airport trip to a cancelled flight. One driver spends the hour cursing the airline; the other calls two regulars and books a school run. Same rain, same traffic - different ledger of what the hour was for.",
  move: "Take one live worry and split the page: left column 'not mine', right column 'mine, this week'. Act on one right-column line today.",
  counter: "Control is not indifference - the Stoics marched, governed and grieved. They just refused to pay twice for the same event.",
  books: ["meditations", "letters-from-a-stoic", "obstacle-is-way"], related: ["ego-is-the-enemy", "inversion-thinking", "antifragility"] },
{ slug: "ego-is-the-enemy", name: "Ego Is the Enemy", aka: ["ego", "Ryan Holiday"], line: "The story you tell about yourself keeps taxing the work itself.",
  what: "Ryan Holiday's Stoic brief: ego - the unhealthy belief in your own importance - sabotages at every stage: it inflates ambition before success, distorts judgement during it, and makes failure unforgivable after it. Talent is rarely the bottleneck; the narrator in your head is.",
  example: "A star performer in a Gurugram startup stops taking notes in reviews because 'people like me don't need basics'. Two quarters later her numbers slide and the reviews get quieter - not because she knew less, but because she had stopped being able to hear.",
  move: "Adopt the student posture on purpose: in your next meeting, ask the beginner question you are afraid makes you look small.",
  counter: "Confidence is not ego. Confidence says 'I can learn this'; ego says 'I am above learning this'. Only one of them survives contact with a bad quarter.",
  books: ["ego-is-enemy", "laws-human-nature", "48-laws-of-power"], related: ["dichotomy-of-control", "dunning-kruger-effect", "inversion-thinking"] },
{ slug: "antifragility", name: "Antifragility (Gaining From Disorder)", aka: ["antifragile", "gains from disorder", " Taleb"], line: "Some things don't just survive shocks - they feed on them.",
  what: "Nassim Nicholas Taleb's triad: the fragile breaks under volatility, the robust endures it, the antifragile improves because of it. Careers, portfolios and bodies can be built the third way - small stresses, capped downsides, open-ended upsides.",
  example: "A freelance designer in Kochi keeps three unrelated income lines - retainers, a template shop, weekend workshops. When one client freezes payments in a downturn, the workshops fill with newly laid-off learners. The shock that hurt her salaried friends fed her.",
  move: "Ask of one system in your life: 'If this month goes badly, do I break, bend, or get stronger?' Then cap one downside.",
  counter: "Antifragile is not 'take crazy risks'. It is asymmetry: many small, survivable bets, no single bet that can end the game.",
  books: ["antifragile", "black-swan", "skin-in-the-game"], related: ["skin-in-the-game", "margin-of-safety", "via-negativa"] },
{ slug: "skin-in-the-game", name: "Skin in the Game", aka: ["skin in the game", "put your money", "accountability"], line: "Trust the person who loses when they are wrong.",
  what: "Taleb's filter for advice, forecasts and leadership: does this person pay a price when reality disagrees with them? Skin in the game aligns incentives better than intelligence, credentials or confidence - and its absence explains most bad advice you will ever receive.",
  example: "Two people recommend the same franchise at a family dinner in Nagpur. One is a consultant paid on sign-ups; the other runs the same franchise in the next town and signed the same lease. Only one of these opinions has a downside attached.",
  move: "Before following consequential advice, ask silently: 'What happens to them if this fails?' Weight the answer accordingly.",
  counter: "Skin can also blind - owners defend bad bets they have paid for. Use it as a filter for honesty, not a proof of correctness.",
  books: ["skin-in-the-game", "antifragile", "psychology-of-money"], related: ["antifragility", "incentives-rule", "circle-of-competence"] },
{ slug: "via-negativa", name: "Via Negativa (Improve by Removing)", aka: ["via negativa", "subtraction", "remove"], line: "Removing the harmful beats adding the optimal - in health, money and Mondays.",
  what: "Taleb's name for an old wisdom: we know what breaks things more reliably than what perfects them. Stop the leak before buying a bigger bucket. Subtraction is also the only improvement that gives back time instead of consuming it.",
  example: "A school principal in Madurai wants better mornings. Instead of a new app and a new assembly, she removes two things: the duplicate register and the 8 a.m. announcement queue. Mornings improve more in a week than a year of additions achieved.",
  move: "Make a stop-doing list of three items before your next to-do list. Protect it like a meeting with your future self.",
  counter: "Subtraction can become an excuse to avoid building. Remove to make room, then build in the room.",
  books: ["antifragile", "essentialism", "four-thousand-weeks"], related: ["essentialism-less-but-better", "antifragility", "pareto-80-20"] },
{ slug: "essentialism-less-but-better", name: "Essentialism (Less, But Better)", aka: ["essentialism", "less but better", "vital few"], line: "If you don't prioritise your life, someone else will.",
  what: "Greg McKeown: almost everything is noise; a few things are essential. The Essentialist's discipline is not doing more efficiently - it is refusing, editing and trading off on purpose, so the vital few get extravagant energy instead of leftover energy.",
  example: "A product manager in Bengaluru says yes to eleven 'quick' projects and is mediocre at all eleven by appraisal season. Her colleague runs three, finishes three, and gets the promotion the eleven were supposed to buy. The calendar was the strategy all along.",
  move: "Score your current commitments 0-10. Anything under 9 is a no for the next 90 days. Watch what your week does with the news.",
  counter: "'No' has social costs; pay them politely and early. A slow, apologetic maybe is the most expensive answer there is.",
  books: ["essentialism", "one-thing", "four-thousand-weeks"], related: ["pareto-80-20", "paradox-of-choice", "via-negativa"] },
{ slug: "jobs-to-be-done", name: "Jobs To Be Done (People Hire Products)", aka: ["jobs to be done", "JTBD", "hire a product"], line: "People don't buy products; they hire them to make progress in their lives.",
  what: "Clayton Christensen's lens: a customer 'hires' a milkshake not for its recipe but for the job - making a boring commute bearable. Features compete with everything hired for the same job, including doing nothing. Understand the job and the competition redraws itself.",
  example: "A coaching app in Delhi keeps losing students to 'no competition' - until exit calls reveal the real rival: a ₹0 job, the friend who sends free PDFs on WhatsApp. The app was never beaten on features; it was beaten on the job of feeling accompanied.",
  move: "Ask five customers: 'What were you doing the day you first looked for something like this? What did you fire to hire us?' Write the answers verbatim.",
  counter: "Jobs are not demographics. 'Millennials' is not a job; 'get through my commute without dread' is.",
  books: ["competing-against-luck", "mom-test", "lean-startup"], related: ["lean-validation", "purple-cow", "crossing-the-chasm"] },
{ slug: "innovators-dilemma", name: "The Innovator's Dilemma", aka: ["innovator's dilemma", "disruption", "Christensen"], line: "Great companies die precisely because they do everything right.",
  what: "Clayton Christensen's paradox: listening to your best customers and chasing your best margins rationally blinds you to the cheap, worse product rising beneath you - until the cheap thing gets good enough and eats the market from the bottom up.",
  example: "Every big phone brand in 2008 knew touchscreens were coming. Each one's best customers still wanted keyboards and battery life, and each quarter's numbers punished the future. The dilemma is not stupidity; it is arithmetic with a time bomb inside.",
  move: "Ask: 'What would we build if we had our worst customers, no legacy and something to prove?' Then fund a small, protected answer.",
  counter: "Most 'disruptions' are just competitors executing. The dilemma test is asymmetry: they win by you losing slowly, not by out-featuring you.",
  books: ["innovators-dilemma", "crossing-chasm", "good-strategy-bad-strategy"], related: ["crossing-the-chasm", "good-strategy", "blue-ocean-strategy"] },
{ slug: "crossing-the-chasm", name: "Crossing the Chasm", aka: ["crossing the chasm", "early adopters", "mainstream market"], line: "Between the people who love new things and everyone else, there is a chasm.",
  what: "Geoffrey Moore: innovators and early adopters buy the future; the mainstream majority buys safety, references and complete solutions. Startups die in the gap, spending visionary money trying to sell to pragmatists who need proof from people exactly like them.",
  example: "A smart-lock startup from Bengaluru sells 4,000 units to tech lovers in a year, then stalls for eighteen months. Growth resumes only when it stops selling 'the future of doors' and starts selling facility managers one boring promise: fewer lost keys, with three housing societies as references.",
  move: "Pick one narrow beachhead of pragmatist customers who can reference each other, and win it completely before widening.",
  counter: "Crossing is not a rebrand; it is a whole product - support, installation, guarantees - the unglamorous wrapper the majority actually buys.",
  books: ["crossing-chasm", "purple-cow", "innovators-dilemma"], related: ["innovators-dilemma", "purple-cow", "jobs-to-be-done"] },
{ slug: "blue-ocean-strategy", name: "Blue Ocean Strategy", aka: ["blue ocean", "red ocean", "uncontested"], line: "Stop fighting over the same customers; make the competition irrelevant.",
  what: "Kim and Mauborgne: red oceans are bloody with rivals fighting over shrinking demand. Blue oceans are created by offering a leap in value while lowering cost - raising what the industry ignores, eliminating what it takes for granted, and aiming at non-customers.",
  example: "Budget hotels in India fought over the same business traveller with discounts. The winner asked what non-customers - families driving highways - needed: a clean bed, safe parking, hot water at 5 a.m. A new ocean, at highway prices the old hotels called unserious.",
  move: "Draw your industry's standard feature list. Circle one to eliminate, one to reduce below standard, one to raise, one to create. That grid is the strategy conversation.",
  counter: "Blue oceans redden; a created market is a loan, not a land deed. Use the quiet years to build the moat.",
  books: ["blue-ocean-strategy", "playing-to-win", "good-strategy-bad-strategy"], related: ["good-strategy", "purple-cow", "innovators-dilemma"] },
{ slug: "good-strategy", name: "Good Strategy (Diagnosis, Policy, Action)", aka: ["good strategy", "kernel", "Rumelt"], line: "A strategy is a diagnosis, a guiding policy and coherent action - not a list of ambitions.",
  what: "Richard Rumelt: bad strategy is goals, buzzwords and 'we will be number one'. Good strategy names the actual obstacle (diagnosis), chooses how to approach it (guiding policy), and sequences real steps that concentrate force (coherent action). It always involves saying no.",
  example: "A regional coaching chain 'will leverage synergies to become India's most trusted education brand'. Underneath, its real diagnosis is simpler: parents trust results they can see monthly. Once named, the policy (monthly public testing) and actions (report cards parents actually receive) write themselves.",
  move: "Write your strategy in three sentences with those labels. If the diagnosis sentence embarrasses you, you have found the strategy.",
  counter: "A diagnosis can be wrong. Hold the three parts firmly and the diagnosis loosely - strategy is a bet with homework, not a prophecy.",
  books: ["good-strategy-bad-strategy", "playing-to-win"], related: ["blue-ocean-strategy", "systems-thinking", "second-order-thinking"] },
{ slug: "lean-validation", name: "Lean Validation (Build, Measure, Learn)", aka: ["lean startup", "build measure learn", "MVP", "minimum viable"], line: "Build the smallest thing that tests the riskiest assumption - this week.",
  what: "Eric Ries: startups die of building things nobody wants, perfectly. The lean loop replaces the big launch with experiments: form a falsifiable guess, build the minimum that tests it, measure behaviour (not compliments), and let the evidence choose persevere or pivot.",
  example: "Before printing a single menu, a cloud-kitchen founder in Hyderabad sells through a WhatsApp group for two weekends, cooking in a home kitchen. Thirty-one repeat orders later he has something a bank can look at; the ₹8 lakh kitchen he almost rented first would have been a monument.",
  move: "Name your riskiest assumption in one sentence. Design the cheapest test that could prove it wrong by Sunday.",
  counter: "Validation is not asking 'would you use this?' Everyone lies kindly. The Mom Test rule: past behaviour and money are data; opinions are weather.",
  books: ["lean-startup", "mom-test", "rework"], related: ["jobs-to-be-done", "five-whys", "first-principles"] },
{ slug: "five-whys", name: "The Five Whys", aka: ["five whys", "5 whys", "root cause"], line: "Ask why five times and the symptom introduces you to the cause.",
  what: "Toyota's root-cause habit: problems announce themselves at the surface (machine stopped) and originate several layers down (no maintenance standard). Each 'why' peels one layer. Stop at the first why and you will fix the same problem forever.",
  example: "Deliveries from a Surat warehouse kept missing the evening truck. Why? Packing finished late. Why? Labels printed late. Why? One shared printer. Why? Nobody owned consumables. The fix cost ₹900 of toner, owned by a named person - after three months of blaming packers.",
  move: "Take this week's most annoying repeated problem and ask why, out loud, five times. Fix the fifth answer, not the first.",
  counter: "Five is a rhythm, not a magic number - sometimes three, sometimes seven. The sin is stopping at the layer where blame is comfortable.",
  books: ["lean-startup", "high-output-management", "systems-thinking"], related: ["systems-thinking", "lean-validation", "good-strategy"] },
{ slug: "systems-thinking", name: "Systems Thinking (Everything Pushes Back)", aka: ["systems thinking", "feedback loop", "Donella Meadows"], line: "Events are the foam; the system underneath is the wave.",
  what: "Donella Meadows: a system - stocks, flows, feedback loops, delays - produces its own behaviour. Push it naively and it pushes back (more traffic lanes, more traffic). Systems thinking means fixing structures and incentives, not scolding the people inside them.",
  example: "A hospital in Chennai adds beds to cut waiting times; waits grow back within a year because referrals, discharge timing and follow-ups - the system - were untouched. The beds were an event. The loops were the cause.",
  move: "For a stubborn problem, draw three boxes and two arrows: what accumulates, what flows in, what flows out, and what information travels. The drawing argues with you usefully.",
  counter: "Systems talk can become an excuse for inaction ('it's systemic'). Meadows' point was the opposite: leverage points exist, and they are findable.",
  books: ["systems-thinking", "sapiens", "good-strategy-bad-strategy"], related: ["five-whys", "second-order-thinking", "incentives-rule"] },
{ slug: "second-order-thinking", name: "Second-Order Thinking (And Then What?)", aka: ["second-order", "second order", "and then what"], line: "First-order thinking is easy and usually wrong an hour later.",
  what: "Every action has consequences, and those consequences have consequences. First-order thinking takes the immediate win; second-order thinking asks 'and then what?' twice more - the discipline that separates chess players from piece-movers in money, policy and careers.",
  example: "A retailer in Kochi fires his slowest two staff and saves ₹36,000 a month (first order). Queues grow, the remaining staff burn out, two resign, hiring costs ₹2 lakh and the reviews mention one word: slow (second order).",
  move: "For one pending decision, write the chain three levels deep: 'If I do X, then probably Y, which makes Z more likely.' Decide at level three.",
  counter: "Infinite regress is paralysis dressed as rigour. Three levels, written down, beats thirty levels imagined.",
  books: ["thinking-in-bets", "superforecasting", "systems-thinking"], related: ["systems-thinking", "superforecasting", "inversion-thinking"] },
{ slug: "inversion-thinking", name: "Inversion (Avoid Stupidity First)", aka: ["inversion", "invert", "Munger"], line: "Invert, always invert: ask how to fail, then don't do that.",
  what: "Jacobi's method, made famous by Charlie Munger 'avoiding stupidity is easier than seeking brilliance'. Instead of asking how to succeed, list everything that would guarantee failure - then simply refuse those things. Most victories are subtraction of unforced errors.",
  example: "A student in Bhopal wants to 'top the exam'. Inverted: how would she guarantee failure? New books monthly, no revisions, phone in the room, mock tests avoided. Every item was, of course, her current routine - in her own handwriting.",
  move: "Write the failure recipe for your current goal, in detail, tonight. Then audit your week against it line by line.",
  counter: "Inversion prevents disaster; it does not design excellence. Use it to clear the floor, then build.",
  books: ["almanack-naval", "art-of-thinking-clearly", "essays-buffett"], related: ["via-negativa", "circle-of-competence", "dichotomy-of-control"] },
{ slug: "first-principles", name: "First Principles (Reason From the Floor Up)", aka: ["first principles", "reason from", "fundamentals"], line: "Boil things down to what is certainly true, then build back up.",
  what: "Instead of reasoning by analogy ('this is how it's done'), first-principles thinking prices the raw ingredients of a problem - physics, maths, human nature - and asks what they permit. It is slower, ruder, and the only known cure for inherited nonsense.",
  example: "A gym owner in Rajkot is told weddings-season discounts are 'how it's done'. From first principles: his cost is rent plus trainers, his product is supervised effort by the hour. He sells off-peak 'factory hours' at half price instead of discounting peak - capacity he was giving away free now earns.",
  move: "Take one 'that's how it's done' in your work. Write what is physically and financially true about it, ignoring custom. See what the truths suggest.",
  counter: "Not everything deserves the floor-up treatment - use analogy for the routine, first principles for the expensive and the stuck.",
  books: ["almanack-naval", "sapiens", "steve-jobs"], related: ["inversion-thinking", "lean-validation", "systems-thinking"] },
{ slug: "superforecasting", name: "Superforecasting (Probabilities, Not Prophecies)", aka: ["superforecasting", "probability", "base rate"], line: "Good forecasters think in percentages, update in small steps, and keep score.",
  what: "Philip Tetlock's research: the best forecasters are not the most confident or the most famous. They break problems down, start from base rates, adjust by evidence, update often in small amounts - and write their numbers down so reality can grade them.",
  example: "A sales head in Gurugram stops accepting 'we'll close this quarter' and asks for percentages with reasons, reviewed fortnightly. Within two quarters the team's forecasts stop being theatre - because everyone knows the numbers will be read back aloud.",
  move: "For your next three predictions, write a number and a date. Grade yourself without mercy and without theatre.",
  counter: "Precision can be false comfort; a well-kept 70% beats a theatrical 99% that was never scored.",
  books: ["superforecasting", "thinking-in-bets", "factfulness"], related: ["second-order-thinking", "dunning-kruger-effect", "confirmation-bias"] },
{ slug: "incentives-rule", name: "The Incentives Rule (Show Me the Incentive)", aka: ["incentives", "show me the incentive", "Munger"], line: "Show me the incentive and I will show you the outcome.",
  what: "Charlie Munger most reliable lens: people respond to incentives with superhuman creativity, including the creativity of fooling themselves. Before blaming character - employees, partners, yourself - inspect what the system actually pays for. Behaviour follows the money, the status and the applause, in that order or any other.",
  example: "A call centre in Noida punishes long calls, so agents learn to hang up on hard problems. Complaints are blamed on 'attitude' for a year. The day the scoreboard adds 'solved in one call', attitude mysteriously improves across the floor.",
  move: "Take one behaviour you keep complaining about. Write what the current system rewards. Redesign one reward before your next complaint.",
  counter: "Incentives are not everything - loyalty, craft and spite also move people. But check the incentive first; it is lying to you the least.",
  books: ["almanack-naval", "influence", "psychology-of-money"], related: ["skin-in-the-game", "systems-thinking", "social-proof"] },
{ slug: "storytelling-that-sticks", name: "Sticky Ideas (Made to Stick)", aka: ["made to stick", "sticky", "SUCCESs"], line: "Ideas that survive are simple, unexpected, concrete, credible, emotional - and stories.",
  what: "Chip and Dan Heath SUCCESs: sticky messages share six traits. Of them, story is the engine - a good story is a flight simulator for the brain, letting people rehearse decisions before reality charges for them. Facts tell; stories install.",
  example: "A safety trainer in Jamshedpur replaces forty slides with one story - the night a shortcut nearly cost a fitter his hand, names and all. Two years later, new hires quote the story to each other. The slides are gone; the story still clocks in.",
  move: "Take the idea you most need others to keep. Wrap it in one specific person, one bad moment, one turn. Cut every sentence that serves the teller, not the tale.",
  counter: "Sticky is not the same as true - urban legends beat statistics daily. Use the craft to carry honest cargo.",
  books: ["made-to-stick", "storybrand", "contagious"], related: ["framing-effect", "peak-end-rule", "purple-cow"] },
{ slug: "batna-negotiation", name: "BATNA (Your Walk-Away Power)", aka: ["BATNA", "best alternative", "walk away"], line: "Your power in any negotiation is the quality of your plan if it fails.",
  what: "Fisher and Ury, Getting to Yes: the Best Alternative To a Negotiated Agreement. Negotiating without knowing your BATNA means the other side's deadline becomes your decision-maker. Improving your alternative - quietly, before the meeting - is the only negotiation tactic that works while you sleep.",
  example: "An IT professional in Hyderabad negotiates an offer while miserable in her current job - and accepts 12% because the alternative is the chair she hates. Her colleague, with two live interviews running, declines politely twice and signs at 38%. Same skills; different BATNA.",
  move: "Before any negotiation, write your BATNA in one line and one action you can take this week to improve it.",
  counter: "Flashing your BATNA as a threat spends it. Power you have to announce is already leaking.",
  books: ["getting-to-yes", "never-split"], related: ["tactical-empathy", "anchoring-effect", "scarcity-principle"] },
{ slug: "tactical-empathy", name: "Tactical Empathy (Label the Emotion)", aka: ["tactical empathy", "labeling", "Chris Voss", "never split the difference"], line: "People calm down when their emotion is named accurately - 'It seems like...'",
  what: "Former FBI negotiator Chris Voss: labelling a counterpart's fear, frustration or pride - without judging it - defuses the negative and amplifies the positive. Paired with calibrated questions ('How am I supposed to do that?'), it moves negotiations that logic alone leaves stuck.",
  example: "A landlord in Chennai refuses to return a deposit, shouting about damages. Instead of invoices, the tenant says: 'It seems like you feel the flat was handed back unfairly, after you trusted us with it.' The volume drops in one sentence; the ledger comes out in the next.",
  move: "In your next tense conversation, spend the first two minutes only labelling: 'It sounds like this deadline has put you in an impossible spot.' Then stop talking.",
  counter: "Labels said like techniques get heard as techniques. Say it like you mean to understand, or don't say it yet.",
  books: ["never-split", "crucial-conversations", "how-to-win-friends"], related: ["batna-negotiation", "reciprocity-principle", "anchoring-effect"] }
];

/* ---------- build pages ---------- */
const LMARK = "<!-- tsb429 -->";
function lessonHits(b, aka) {
  const out = [];
  for (const L of (b.lessons || [])) {
    const hay = (L.title + " " + (L.summary || "")).toLowerCase();
    if (aka.some(a => hay.includes(a.toLowerCase()))) out.push(L.title);
    if (out.length >= 2) break;
  }
  return out;
}
function page(c) {
  const books = c.books.filter(id => byId[id]);
  const primary = byId[books[0]];
  const rel = (c.related || []).map(s => C.find(x => x.slug === s)).filter(Boolean);
  const bookCards = books.map(id => {
    const b = byId[id];
    const hits = lessonHits(b, c.aka);
    return `<section class="seoblock"><div class="seo413-card"><img src="../assets/covers/${esc(b.id)}.jpg" alt="${esc(b.title)} cover" loading="lazy" width="74" height="110"><div><h3><a href="../books/${b.id}.html">${esc(b.title)}</a></h3><p class="seo413-small">${esc(b.author)} · ${esc(b.category)} · ${esc(b.readTime)}</p><p>${esc(b.oneLiner || b.tagline || "")}</p>${hits.length ? `<p class="seo413-small">Inside: ${hits.map(esc).join(" · ")}</p>` : ""}<p><a href="../books/${b.id}.html">Read the summary</a> · <a href="../book.html?id=${b.id}">Open the interactive book</a></p></div></div></section>`;
  }).join("\n    ");
  const faq = [
    { q: `What is ${c.name.split(" (")[0]} in simple words?`, a: c.what },
    { q: `Which book explains ${c.name.split(" (")[0]} best?`, a: primary ? `${primary.title} by ${primary.author} is the clearest teacher in this library. ${primary.oneLiner || ""} The full summary is free on TheSmallBook.` : "" },
    { q: `How do I use ${c.name.split(" (")[0]} today?`, a: c.move }
  ].filter(f => f.a);
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: `${c.name} - what it is, an example, and how to use it`, description: c.line, author: { "@type": "Person", name: "Jash Gandhi", url: SITE + "/about.html" }, publisher: { "@type": "Organization", name: "TheSmallBook", url: SITE }, mainEntityOfPage: `${SITE}/learn/${c.slug}.html`, inLanguage: "en", dateModified: "2026-11-05" },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Library", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Learn the principles", item: SITE + "/learn/index.html" },
      { "@type": "ListItem", position: 3, name: c.name, item: `${SITE}/learn/${c.slug}.html` } ] }
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src 'self' blob: https://cdn.jsdelivr.net; object-src 'self' blob: data: https:; base-uri 'self'; form-action 'self' https://api.web3forms.com">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">
  <title>${esc(c.name)} - What It Is, an Example &amp; How to Use It | TheSmallBook</title>
  <meta name="description" content="${esc(c.line)} Explained with a real-life example, the move, the counter-move, and the ${books.length} books that teach it - free.">
  <meta name="author" content="Jash Gandhi">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${SITE}/learn/${c.slug}.html">
  <meta property="og:title" content="${esc(c.name)} - What It Is &amp; How to Use It | TheSmallBook">
  <meta property="og:description" content="${esc(c.line)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${SITE}/learn/${c.slug}.html">
  <meta property="og:site_name" content="TheSmallBook">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(c.name)} - What It Is &amp; How to Use It | TheSmallBook">
  <meta name="twitter:description" content="${esc(c.line)}">
  <meta name="twitter:image" content="${SITE}/assets/og-image.png">
  <link rel="stylesheet" href="../css/style.css?v=430">
  <link rel="stylesheet" href="../css/seo.css?v=430">
  <link rel="icon" href="../favicon.ico" sizes="32x32">
  <style>.seo413-list{list-style:none;padding:0;margin:0}.seo413-list li{border-top:1px solid rgba(22,19,15,.14);padding:12px 0}.seo413-list p{margin:5px 0 0}.seo413-chips a{margin:0 6px 6px 0}.seo413-card{display:flex;gap:14px;align-items:flex-start}.seo413-card img{width:74px;height:110px;object-fit:cover;border:2px solid var(--ink);border-radius:8px}.seo413-small{font-size:.92em;opacity:.78}.lm-move{border-left:4px solid var(--yellow,#FFC800);padding-left:14px}.lm-counter{border-left:4px solid #B9503A;padding-left:14px}</style>
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
  <nav class="nav"><a class="logo" href="../index.html"><span class="logo__mark">&#128278;</span><span>The<span class="logo__small">Small</span>Book</span></a><div class="nav__links"><a class="btn btn--yellow" href="../books/index.html">BOOK SUMMARIES</a><a class="btn btn--red" href="../graveyard.html">GRAVEYARD</a></div></nav>
  <main class="seopage">
    <header class="seohero"><p class="seocrumb"><a href="../index.html">Library</a> &rsaquo; <a href="index.html">Learn the principles</a> &rsaquo; ${esc(c.name.split(" (")[0])}</p><h1>${esc(c.name)}</h1><p class="seometa">${esc(c.line)}</p></header>
    <section class="seoblock"><h2>What it is</h2><p>${esc(c.what)}</p></section>
    <section class="seoblock"><h2>You have seen this happen</h2><p>${esc(c.example)}</p></section>
    <section class="seoblock lm-move"><h2>The move - use it</h2><p>${esc(c.move)}</p></section>
    <section class="seoblock lm-counter"><h2>The counter-move - don't be used by it</h2><p>${esc(c.counter)}</p></section>
    <h2 class="seoh2">The books that teach it</h2>
    ${bookCards}
    <section class="seoblock"><h2>Questions people ask next</h2><ul>${faq.map(f => `<li><b>${esc(f.q)}</b><p>${esc(f.a.length > 220 ? f.a.slice(0, 220) + "…" : f.a)}</p></li>`).join("")}</ul></section>
    ${rel.length ? `<section class="seoblock"><h2>Neighbouring principles</h2><p class="seo413-chips">${rel.map(r => `<a class="btn btn--ghost" href="${r.slug}.html">${esc(r.name.split(" (")[0])}</a>`).join(" ")}</p></section>` : ""}
    <section class="seoblock"><h2>Can I read this in Hindi?</h2><p>Yes. This page is simple English; open any linked book and choose Hindi or Hinglish for the full lessons, with audio where available.</p></section>
  </main>
  <footer class="footer"><div class="head">TheSmallBook</div><p>Big books. Small reads. Original educational analyses. Support authors by buying the full books.</p><p class="tiny"><a href="../books/index.html">BOOK SUMMARIES</a> · <a href="../authors/index.html">AUTHORS</a> · <a href="../topics/index.html">TOPICS</a> · <a href="../ask/index.html">ASK THE LIBRARY</a> · <a href="index.html">LEARN THE PRINCIPLES</a></p></footer>
<script src="../js/visit.js?v=430" defer></script>
</body>
</html>
`;
}
function hub() {
  const cards = C.map(c => {
    const b = byId[c.books.find(id => byId[id])];
    return `<li data-idx="${esc((c.name + " " + c.aka.join(" ")).toLowerCase())}"><a href="${c.slug}.html"><b>${esc(c.name)}</b></a> <span class="seo413-small">${b ? "taught by " + esc(b.title) : ""}</span><p>${esc(c.line)}</p></li>`;
  }).join("\n      ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.onesignal.com https://js.puter.com https://cdn.jsdelivr.net https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://itunes.apple.com; worker-src 'self' blob: https://cdn.jsdelivr.net; object-src 'self' blob: data: https:; base-uri 'self'; form-action 'self' https://api.web3forms.com">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no, maximum-scale=1">
  <title>Learn the Principles - ${C.length} Book Principles + All 362 Unspoken Rules, Explained Simply | TheSmallBook</title>
  <meta name="description" content="The Purple Cow, the 80/20 rule, Loss Aversion, Compounding, the Habit Loop and hundreds more principles and rules of influence - each explained with an example, a move and a counter-move, and linked to the books that teach it. Free.">
  <meta name="author" content="Jash Gandhi">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${SITE}/learn/index.html">
  <meta property="og:title" content="Learn the Principles | TheSmallBook">
  <meta property="og:description" content="${C.length} book principles plus all 362 Unspoken Rules, explained simply - with the books that teach each one.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/learn/index.html">
  <meta property="og:site_name" content="TheSmallBook">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <link rel="stylesheet" href="../css/style.css?v=430">
  <link rel="stylesheet" href="../css/seo.css?v=430">
  <link rel="icon" href="../favicon.ico" sizes="32x32">
  <style>.seo413-list{list-style:none;padding:0;margin:0}.seo413-list li{border-top:1px solid rgba(22,19,15,.14);padding:12px 0}.seo413-list p{margin:5px 0 0}.seo413-small{font-size:.92em;opacity:.78}</style>
  <script type="application/ld+json">${JSON.stringify([{ "@context": "https://schema.org", "@type": "ItemList", name: "Principles and laws from great books", numberOfItems: C.length, itemListElement: C.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: `${SITE}/learn/${c.slug}.html` })) }])}</script>
</head>
<body>
  <nav class="nav"><a class="logo" href="../index.html"><span class="logo__mark">&#128278;</span><span>The<span class="logo__small">Small</span>Book</span></a><div class="nav__links"><a class="btn btn--yellow" href="../books/index.html">BOOK SUMMARIES</a><a class="btn btn--red" href="../graveyard.html">GRAVEYARD</a></div></nav>
  <main class="seopage">
    <header class="seohero"><p class="seocrumb"><a href="../index.html">Library</a> &rsaquo; Learn the principles</p><h1>Learn the principles</h1><p class="seometa">${C.length} principles from the books, plus all 362 Unspoken Rules of influence - each in simple words, with a scene you have lived, the move, the counter-move, and the books that teach it best.</p></header>
    <!-- tsb428-search -->
    <section class="seoblock seosearch"><label for="tsb428q"><b>Search the principles</b></label><input id="tsb428q" type="search" placeholder="Try: 80/20, habit, loss, ego, negotiation…" autocomplete="off" style="width:100%;margin-top:8px"><p class="seo413-small" id="tsb428c" role="status"></p></section>
    <ul class="seo413-list" id="tsb428list">
      ${cards}
    </ul>
    <p class="seo413-small" id="tsb428empty" hidden>No principle by that name yet. Try a shorter word - or <a href="../books/index.html">search the books themselves</a>.</p>
  </main>
  <footer class="footer"><div class="head">TheSmallBook</div><p>Big books. Small reads. Original educational analyses. Support authors by buying the full books.</p><p class="tiny"><a href="../books/index.html">BOOK SUMMARIES</a> · <a href="../authors/index.html">AUTHORS</a> · <a href="../topics/index.html">TOPICS</a> · <a href="../ask/index.html">ASK THE LIBRARY</a> · <a href="index.html">LEARN THE PRINCIPLES</a></p></footer>
<script>(function(){var q=document.getElementById("tsb428q"),list=document.getElementById("tsb428list"),cnt=document.getElementById("tsb428c"),emp=document.getElementById("tsb428empty");if(!q||!list)return;var items=[].slice.call(document.querySelectorAll("#tsb428list > li, .ur-list li"));function run(){var v=q.value.trim().toLowerCase(),shown=0;items.forEach(function(li){var hit=!v||(li.getAttribute("data-idx")||"").indexOf(v)>=0;li.style.display=hit?"":"none";if(hit)shown++;});cnt.textContent=v?shown+" shown":"";emp.hidden=shown>0;}q.addEventListener("input",run);})();</script>
<script src="../js/visit.js?v=430" defer></script>
</body>
</html>
`;
}

/* ---------- injections ---------- */
const stripBlock = (s, mark) => s.replace(new RegExp("<!-- " + mark + " -->[\\s\\S]*?<!-- /" + mark + " -->", "g"), "");
function injectBooks() {
  let n = 0;
  const byBook = {};
  C.forEach(c => c.books.forEach(id => { if (byId[id]) (byBook[id] = byBook[id] || []).push(c); }));
  for (const [id, cs] of Object.entries(byBook)) {
    const p = path.join(ROOT, "books", id + ".html");
    if (!fs.existsSync(p)) continue;
    let s = fs.readFileSync(p, "utf8");
    s = stripBlock(s, "tsb429");
    const block = `<!-- tsb429 --><section class="seoblock"><h2>Principles in this book</h2><p>This book teaches ideas people search for by name. Each one has its own page - the principle in simple words, a real-life example, and every book here that teaches it:</p><p class="seo413-chips">${cs.map(c => `<a class="btn btn--ghost" href="../learn/${c.slug}.html">${esc(c.name.split(" (")[0])}</a>`).join(" ")}</p></section><!-- /tsb429 -->\n  `;
    if (!s.includes("</main>")) continue;
    s = s.replace("</main>", block + "</main>");
    if (WRITE) fs.writeFileSync(p, s);
    n++;
  }
  return n;
}
function injectAuthors() {
  let n = 0;
  const byBook = {};
  C.forEach(c => c.books.forEach(id => { if (byId[id]) (byBook[id] = byBook[id] || []).push(c); }));
  const authorBooks = {};
  CATALOG.forEach(b => { (authorBooks[slugify(b.author)] = authorBooks[slugify(b.author)] || []).push(b); });
  for (const [slug, books] of Object.entries(authorBooks)) {
    const p = path.join(ROOT, "authors", slug + ".html");
    if (!fs.existsSync(p)) continue;
    let s = fs.readFileSync(p, "utf8");
    s = stripBlock(s, "tsb429");
    const concepts = [];
    books.forEach(b => (byBook[b.id] || []).forEach(c => { if (!concepts.includes(c)) concepts.push(c); }));
    const name = books[0].author;
    const menu = `<p class="seo413-chips" style="margin:14px 0 4px"><a class="btn btn--yellow" href="#tsb429-books">📚 The books (${books.length})</a> <a class="btn btn--ghost" href="#tsb429-questions">❓ Questions</a> <a class="btn btn--ghost" href="#tsb429-lessons">📖 All lessons</a>${concepts.length ? ` <a class="btn btn--ghost" href="#tsb429-principles">⚖️ Principles</a>` : ""}</p>`;
    const qs = books.map(b => `<li><a href="../books/${b.id}.html"><b>What is ${esc(b.title)} about?</b></a><p>${esc(b.oneLiner || b.tagline || "")}</p></li>
      <li><a href="../books/${b.id}.html"><b>What are the key lessons of ${esc(b.title)}?</b></a><p>${(b.lessons || []).slice(0, 3).map(l => esc(l.title)).join(" · ")}</p></li>`).join("\n      ");
    const lessons = books.map(b => `<li><a href="../books/${b.id}.html"><b>${esc(b.title)}</b></a> <span class="seo413-small">${(b.lessons || []).length} lessons</span><p>${(b.lessons || []).slice(0, 4).map(l => esc(l.title)).join(" · ")}</p></li>`).join("\n      ");
    const block = `<!-- tsb429 --><section class="seoblock" id="tsb429-menu"><h2>${esc(name)} - the quick menu</h2>${menu}</section>
    <section class="seoblock" id="tsb429-questions"><h2>Questions ${esc(name)} helps answer</h2><ul class="seo413-list">
      ${qs}
    </ul></section>
    <section class="seoblock" id="tsb429-lessons"><h2>All the lessons, book by book</h2><ul class="seo413-list">
      ${lessons}
    </ul><p id="tsb429-books"><a href="../books/index.html">Browse all 700 book summaries</a> · <a href="index.html">All authors</a></p></section>${concepts.length ? `
    <section class="seoblock" id="tsb429-principles"><h2>Principles ${esc(name)} teaches</h2><p class="seo413-chips">${concepts.map(c => `<a class="btn btn--ghost" href="../learn/${c.slug}.html">${esc(c.name.split(" (")[0])}</a>`).join(" ")}</p></section>` : ""}<!-- /tsb429 -->
  `;
    if (!s.includes("</main>")) continue;
    s = s.replace("</main>", block + "</main>");
    if (WRITE) fs.writeFileSync(p, s);
    n++;
  }
  return n;
}
function sitemap() {
  const p = path.join(ROOT, "sitemap.xml");
  let s = fs.readFileSync(p, "utf8");
  const urls = ["/learn/index.html", ...C.map(c => `/learn/${c.slug}.html`)];
  let added = 0;
  for (const u of urls) {
    const loc = SITE + u;
    if (s.includes(`<loc>${loc}</loc>`)) continue;
    s = s.replace("</urlset>", `  <url><loc>${loc}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n</urlset>`);
    added++;
  }
  if (WRITE) fs.writeFileSync(p, s);
  return added;
}

/* ---------- run ---------- */
const missing = new Set();
C.forEach(c => c.books.forEach(id => { if (!byId[id]) missing.add(id); }));
console.log(`concepts: ${C.length}, missing book ids: ${[...missing].join(", ") || "none"}`);
if (WRITE) {
  const dir = path.join(ROOT, "learn");
  fs.mkdirSync(dir, { recursive: true });
  C.forEach(c => fs.writeFileSync(path.join(dir, c.slug + ".html"), page(c)));
  fs.writeFileSync(path.join(dir, "index.html"), hub());
  console.log("learn pages written:", C.length + 1);
  console.log("book chips injected:", injectBooks());
  console.log("author menus injected:", injectAuthors());
  console.log("sitemap added:", sitemap());
} else {
  console.log("dry run - pass --write");
}
