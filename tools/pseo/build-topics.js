/* ============================================================
   THESMALLBOOK · pSEO ENGINE · intent topic hubs (v438)
   Routes: /topics/<intent-slug>/index.html
   Each hub answers one high-intent search ("books for focus",
   "money books for beginners") with 5 curated books, a reading
   order, real reasons and a 3-question FAQ.
   JSON-LD: ItemList + FAQPage + BreadcrumbList + Article.
   Run: node tools/pseo/build-topics.js
   ============================================================ */
"use strict";
const L = require("./lib");
const { BASE, esc, bookUrl, topicUrl, head, foot, words, clip } = L;

const TOPICS = [
  {
    slug: "books-for-focus", h1: "Books for Focus and Deep Work", short: "focus and deep work",
    title: "The 5 Best Books for Focus and Deep Work (Free Summaries) | TheSmallBook",
    desc: "The five best books for focus, attention and deep work, in reading order - with free chapter-by-chapter summaries, lessons and action plans.",
    intro: [
      "Focus is not one skill. It is a set of choices: what you allow into your day, how long you protect your attention, and what you remove. These five books cover the whole problem, from phone habits to the architecture of a focused workday.",
      "Read them in the order below. Start with your attention environment, then design deep work time, then learn to learn faster."
    ],
    picks: [
      ["deep-work", "The base case: why depth is scarce, valuable and trainable. Cal Newport's rules are the backbone of every other book here."],
      ["indistractable", "Nir Eyal names the real cause of distraction - discomfort - and gives the four-part fix: master internal triggers, make time for traction, hack back external triggers and use pacts."],
      ["make-time", "A practical, cheerful system for making time for what matters: choose highlights, focus on one thing at a time, and stop trying to do everything."],
      ["essentialism", "Greg McKeown teaches the discipline of less. If you do not say no to good things, you will not have room for the best ones."],
      ["ultralearning", "Once your focus is working, use Scott Young's nine principles to learn hard skills faster and on purpose."]
    ],
    faq: [
      ["What is the best book on focus for beginners?", "Start with Make Time or Deep Work. Make Time is gentler and more practical for a busy day. Deep Work goes deeper into why focus is valuable at work."],
      ["Are these books on focus free to read here?", "Yes. Every book has a free summary with lessons, examples and an action plan on TheSmallBook. The full interactive breakdown is in the app."],
      ["In what order should I read them?", "Read Deep Work first for the reasoning, then Indistractable for the habit fixes, then Make Time for daily design. Add Essentialism and Ultralearning when you are ready to go further."]
    ],
    related: ["productivity", "habits", "discipline"]
  },
  {
    slug: "money-books-for-beginners", h1: "Money Books for Beginners", short: "money and personal finance for beginners",
    title: "The 5 Best Money Books for Beginners (Free Summaries) | TheSmallBook",
    desc: "New to personal finance? Start with these 5 money books in order - saving, investing, money psychology and mindset - with free summaries and action plans.",
    intro: [
      "Most money advice fails because it starts with tips. These five books start with how money works and how people behave around it, so the tips finally make sense.",
      "They are chosen for a beginner in India or anywhere else: short concepts, clear steps, and no finance degree needed."
    ],
    picks: [
      ["psychology-of-money", "Morgan Housel's 20 short lessons on greed, fear, patience and luck. The best first book on money because it changes how you think before it changes what you buy."],
      ["richest-man-babylon", "The oldest money book here and still the clearest on the basics: pay yourself first, live below your income, and let gold grow. A one-evening read."],
      ["iwt-rich", "A modern playbook for building wealth with your salary: save more, earn more, and invest the gap in broad index funds. Practical for Indian readers."],
      ["total-money-makeover", "Dave Ramsey's strict system for getting out of debt and building an emergency fund. Use the debt-freedom steps; adapt the investing part to index funds."],
      ["lets-talk-money", "Monika Halan's honest guide to Indian personal finance: insurance, emergency funds, mutual funds and the products to avoid. The right local companion to the global books."]
    ],
    faq: [
      ["What is the best money book for a complete beginner?", "The Psychology of Money by Morgan Housel. It is short, readable and explains why people make bad money choices. Follow it with The Richest Man in Babylon for the basic rules."],
      ["What should I read first if I am in debt?", "Total Money Makeover gives the clearest step-by-step plan for debt and an emergency fund. Read it first, then move to investing books."],
      ["Are the book summaries free?", "Yes. Each summary has the key lessons, real examples and a 5-step plan. Read the summary free, then decide if the full book is worth buying."]
    ],
    related: ["money", "investing", "books-for-beginners"]
  },
  {
    slug: "books-for-anxiety", h1: "Books for Anxiety and Overthinking", short: "anxiety, stress and overthinking",
    title: "The 5 Best Books for Anxiety and Overthinking (Free Summaries) | TheSmallBook",
    desc: "Five calm, practical books for anxiety, overthinking and sleepless stress - with free summaries, real techniques and action steps you can try today.",
    intro: [
      "Anxiety is loud because it feels urgent. These books do not promise a cure. They give you a map of what is happening and small tools that lower the volume.",
      "You do not need to read all five. Start with the one that matches your problem: racing thoughts, physical stress, lost sleep or loneliness."
    ],
    picks: [
      ["untethered-soul", "Michael A. Singer's simple practice: notice the voice in your head and stop taking it as instructions. Helpful for people who overthink every conversation."],
      ["subtle-art", "The classic on not giving a damn about things that do not matter - with the nuance that you must choose what to care about. A good antidote to spiralling worry."],
      ["lost-connections", "Johann Hari's investigation into why anxiety and depression are rising. It points to real causes - disconnection, loneliness, status - and practical ways to reconnect."],
      ["why-we-sleep", "Poor sleep makes every worry louder. Matthew Walker explains what sleep does for mood and memory and how to get more of it."],
      ["the-upside-of-stress", "Kelly McGonigal reframes stress as a challenge response. Useful when the worry is about a deadline, an exam or a hard conversation."]
    ],
    faq: [
      ["What book helps most with overthinking?", "The Untethered Soul gives the most direct practice for stepping back from the thoughts. The Subtle Art of Not Giving a F*ck helps you decide which worries deserve attention."],
      ["Do these books replace therapy?", "No. They are self-help and science books. If anxiety affects your daily life, sleep or work, talk to a doctor or a mental health professional."],
      ["Which book should I read first?", "If your mind races at night, start with Why We Sleep and then The Untethered Soul. If your stress comes from work or exams, read The Upside of Stress first."]
    ],
    related: ["stoicism-and-calm", "psychology", "purpose-and-meaning"]
  },
  {
    slug: "books-for-confidence", h1: "Books for Confidence and Self-Belief", short: "confidence and self-belief",
    title: "The 5 Best Books for Confidence and Self-Belief (Free Summaries) | TheSmallBook",
    desc: "Build real confidence with five classic and modern books on self-image, courage, mindset and self-kindness. Free summaries, examples and action plans.",
    intro: [
      "Confidence is not a feeling you wait for. It is built by evidence: small actions, a kinder inner voice and a mindset that treats failure as information.",
      "These five books cover the inner critic, the courage to act, the growth mindset and the self-kindness that makes it all sustainable."
    ],
    picks: [
      ["psycho-cybernetics", "Maxwell Maltz's 1960 classic on self-image. The idea: you act like the person you believe you are. Change that picture and behaviour follows."],
      ["courage-disliked", "The title sounds harsh; the book is practical. Ichiro Kishimi and Fumitake Koga explain Adlerian psychology and the courage to be disliked for a better life."],
      ["mindset", "Carol Dweck's research on fixed vs growth mindset. Believing abilities can grow changes how you handle failure and effort."],
      ["thinking-big", "David Schwartz's classic on how expectations and self-talk shape results. Old-fashioned in places, but many readers still use it to break small thinking."],
      ["self-compassion", "Kristin Neff's evidence that treating yourself kindly after failure builds more courage and persistence than self-criticism."]
    ],
    faq: [
      ["Which confidence book should I read first?", "Read Psycho-Cybernetics for the self-image idea and Self-Compassion for the practical inner-voice work. They balance each other well."],
      ["Can a book really build confidence?", "A book gives you the map and the practices. Confidence comes from acting on them: small risks, honest feedback and moving past setbacks."],
      ["Are these summaries free?", "Yes. Each book has a free summary with the big idea, lessons, examples and a 5-step plan."]
    ],
    related: ["habits", "psychology", "discipline"]
  },
  {
    slug: "books-for-procrastination", h1: "Books to Beat Procrastination", short: "beating procrastination",
    title: "The 5 Best Books to Beat Procrastination (Free Summaries) | TheSmallBook",
    desc: "Stop putting things off. These five books explain why we procrastinate and give simple systems to start - free summaries with examples and action steps.",
    intro: [
      "Procrastination is not laziness. It is usually fear, confusion or a task that feels too big. The fix is to make the first step tiny and the excuse harder.",
      "Start with the book that matches your pattern: emotional resistance, unclear tasks, a wandering attention or too many open options."
    ],
    picks: [
      ["eat-that-frog", "Brian Tracy's simple rule: do the ugliest, most important task first thing. Short, punchy and easy to apply tomorrow morning."],
      ["war-of-art", "Steven Pressfield names the resistance that stops creative work and treats it as an enemy to expect. A short classic that makes the fear less personal."],
      ["the-first-20-hours", "Josh Kaufman proves you can get past the painful early stage of any skill quickly. Good when you avoid starting because you are not 'ready'."],
      ["indistractable", "Nir Eyal's practical guide to internal triggers and external distractions. The four-part system works for work and study."],
      ["atomic-habits", "James Clear's habit design makes starting easy: two-minute rule, clear cues and never miss twice. The strongest long-term fix in the list."]
    ],
    faq: [
      ["What is the best book for procrastination?", "Eat That Frog is the fastest to apply. Atomic Habits is the best for lasting change. Read Eat That Frog first if you need to start tomorrow."],
      ["Why do I procrastinate even when I want to do the task?", "Usually because the task feels big, unclear or emotionally uncomfortable. Break it into a two-minute first step and remove the easiest distraction."],
      ["Are the summaries free?", "Yes. Each summary here is free and includes the core lessons and action steps."]
    ],
    related: ["productivity", "habits", "discipline"]
  },
  {
    slug: "books-for-leadership", h1: "Books for Leadership (New and First-Time Leaders)", short: "leadership",
    title: "The 5 Best Leadership Books for New Leaders (Free Summaries) | TheSmallBook",
    desc: "Five practical leadership books on ownership, trust, courage and honest feedback - for first-time managers, founders and team leads. Free summaries.",
    intro: [
      "Leadership books are often written for CEOs. These five are practical for anyone who has to lead a small team, a project or a company for the first time.",
      "They cover the core shift: from doing the work yourself to getting things done through people - and keeping their trust."
    ],
    picks: [
      ["extreme-ownership", "Jocko Willink and Leif Babin translate Navy SEAL discipline into owner mindset: no excuses, cover and move, and lead from the front."],
      ["leaders-eat-last", "Simon Sinek on why safe, trusted teams perform better. A good human counterweight to pure accountability."],
      ["the-quiet-leader", "David Marquet's account of turning a struggling submarine crew into leaders at every level by pushing authority down."],
      ["radical-candor", "Kim Scott's answer to how to care personally and challenge directly at the same time. Practical scripts for feedback."],
      ["the-5-levels-of-leadership", "John Maxwell's ladder from position to people development. A map for your next stage as your team grows."]
    ],
    faq: [
      ["What is the best leadership book for a first-time manager?", "Start with The 5 Levels of Leadership for the map and Radical Candor for the daily conversations. Add Extreme Ownership for personal discipline."],
      ["How do I build trust as a new leader?", "Be honest about what you know and do not know, give clear expectations, and act on what your team tells you. Leaders Eat Last explains the trust part well."],
      ["Are the book summaries free to read?", "Yes. Every book has a free summary with key lessons, real examples and an action plan."]
    ],
    related: ["leadership", "startups-and-business", "negotiation-and-influence"]
  },
  {
    slug: "books-for-communication", h1: "Books for Better Communication", short: "communication and people skills",
    title: "The 5 Best Books for Communication and People Skills (Free Summaries) | TheSmallBook",
    desc: "Talk to anyone, handle conflict and be understood. Five classic and modern books on communication, negotiation and social skills - free summaries.",
    intro: [
      "Communication is a skill set, not a personality trait. The good news: it can be practised. These five books cover listening, persuasion, difficult conversations and the small signals that build trust.",
      "Pick one skill to practise for a week after each summary. Reading alone will not change how you talk."
    ],
    picks: [
      ["how-to-win-friends", "Dale Carnegie's 1936 classic still beats most modern books on the basics: listen more, remember names, praise honestly, disagree gently."],
      ["never-split", "Chris Voss's FBI negotiation lessons: mirror, label emotions, ask calibrated questions and use silence. Useful in every hard conversation, not just deals."],
      ["crucial-conversations", "A clear framework for high-stakes talks - from Kern, McMillan and Patterson. Learn to separate facts from stories and make safe space for honesty."],
      ["nonviolent-communication", "Marshall Rosenberg's four steps: observation, feeling, need, request. A practical way to speak without blame."],
      ["cues", "Vanessa Van Edwards on the tiny signals - face, voice, posture - that decide how people see you in the first seconds."]
    ],
    faq: [
      ["What is the best communication book to read first?", "How to Win Friends and Influence People is the easiest starting point. For work conflicts, read Crucial Conversations next."],
      ["How can I practise communication from summaries?", "Choose one tool per week: label an emotion, mirror the other person's last words, or make one clear request. Practise in a real conversation."],
      ["Are the summaries free?", "Yes. Every book has a free summary with lessons, examples and an action plan."]
    ],
    related: ["psychology", "negotiation-and-influence", "leadership"]
  },
  {
    slug: "books-for-entrepreneurs", h1: "Books for Entrepreneurs and First-Time Founders", short: "entrepreneurship and startups",
    title: "The 5 Best Books for First-Time Entrepreneurs (Free Summaries) | TheSmallBook",
    desc: "Starting a business? Five books on testing ideas, building offers, managing hard times and scaling - free summaries with examples and action plans.",
    intro: [
      "There is no perfect order for learning to build a business. But there is a sensible sequence: validate a real problem, make an offer people want, then learn to survive the hard parts.",
      "These five cover the foundation and the mindset. Read with a notebook open and apply one idea per week."
    ],
    picks: [
      ["lean-startup", "Eric Ries's build-measure-learn loop: test a small version, get real feedback and change before you run out of money."],
      ["zero-to-one", "Peter Thiel on creating something new instead of copying. A provocative guide to finding a small market you can own."],
      ["100m-offers", "Alex Hormozi's offer playbook: price on value, solve the real problem and add guarantees. Turn a good service into an irresistible one."],
      ["hard-things", "Ben Horowitz's honest book on the hardest parts of running a company: layoffs, fear, politics and decisions with no good options."],
      ["the-saas-playbook", "Rob Walling's calm guide to building a profitable software business without outside money. Practical for bootstrapped founders."]
    ],
    faq: [
      ["What is the best entrepreneurship book for a beginner?", "The Lean Startup gives you a way to test ideas without wasting years. Pair it with $100M Offers to make the thing people actually buy."],
      ["Do I need to code to build a startup?", "No. The Lean Startup and $100M Offers apply to services, shops, agencies and software. Technical founders can add The SaaS Playbook."],
      ["Are these summaries free?", "Yes. Each book has a free summary with key lessons, examples and an action plan."]
    ],
    related: ["startups-and-business", "leadership", "money"]
  },
  {
    slug: "books-for-sales", h1: "Books for Sales and Persuasion", short: "sales and persuasion",
    title: "The 5 Best Sales Books (Free Summaries) | TheSmallBook",
    desc: "Five top sales books on offers, cold outreach, pitching and persuasion - for founders, freelancers and sales teams. Free summaries with action steps.",
    intro: [
      "Good sales is not pressure. It is understanding the buyer, making a clear offer and staying in the game long enough to earn trust.",
      "These five books move from the offer, to the pitch, to the daily work of finding customers, to handling the negotiation."
    ],
    picks: [
      ["100m-offers", "Before any sales tactic, fix the offer. Hormozi's value equation and guarantee design make selling easier before you say a word."],
      ["sell-like-crazy", "Sabri Suby's direct-response system: research the market, build a Godfather offer and reply to leads within minutes."],
      ["the-challenger-sale", "Dixon and Adamson show why teaching and challenging the buyer wins complex deals better than being nice."],
      ["pitch-anything", "Oren Klaff on status, framing and storytelling for high-stakes pitches. Read it before your next investor or big-client meeting."],
      ["never-split", "Chris Voss's negotiation tools - labels, mirrors, calibrated questions - help you close and keep the relationship."]
    ],
    faq: [
      ["What is the best sales book to start with?", "Read $100M Offers first. If your offer is weak, no sales script will save it. Then pick Sell Like Crazy for lead generation or The Challenger Sale for B2B."],
      ["Is this useful for freelancers and consultants?", "Yes. Pitch Anything and $100M Offers are especially useful when you sell your own expertise."],
      ["Are the book summaries free?", "Yes. Every book has a free summary with key lessons, examples and action steps."]
    ],
    related: ["startups-and-business", "negotiation-and-influence", "leadership"]
  },
  {
    slug: "books-for-marketing", h1: "Books for Marketing That Sells", short: "marketing",
    title: "The 5 Best Marketing Books for Small Business (Free Summaries) | TheSmallBook",
    desc: "Five practical marketing books on offers, funnels, channels and word of mouth. Free summaries with real examples and action steps for small teams.",
    intro: [
      "Marketing is not advertising. It is finding out what people want, saying it clearly, and making it easy to buy. These five books cover the whole loop with simple tools.",
      "Start with the offer and message, then pick the distribution channels and follow-up that fit your business."
    ],
    picks: [
      ["100m-leads", "Alex Hormozi's Core Four: warm outreach, cold outreach, content and paid ads. The clearest map of how to get customers."],
      ["1-page-marketing-plan", "Allan Dib reduces marketing to one page: target, message, lead magnet, follow-up and referral. Ideal for a small business with no budget."],
      ["dotcom-secrets", "Russell Brunson on funnels, value ladders and follow-up emails. Old-school internet style, but the structure still works."],
      ["contagious", "Jonah Berger explains why some things get shared: social currency, triggers, emotion, public visibility, practical value and stories."],
      ["sell-like-crazy", "Sabri Suby's practical loop for small budgets: research, a strong offer, a simple page and fast follow-up."]
    ],
    faq: [
      ["What is the best marketing book for a small business?", "The 1-Page Marketing Plan is the simplest and most complete for a local or small business. Read $100M Leads to choose channels."],
      ["Are funnels still useful in 2026?", "The tools change, but the idea is the same: give value first, collect interest, follow up and make a clear offer. DotCom Secrets explains the structure."],
      ["Are the summaries free?", "Yes. Each book has a free summary with lessons, examples and an action plan."]
    ],
    related: ["startups-and-business", "books-for-sales", "creativity"]
  },
  {
    slug: "books-for-weight-loss", h1: "Books for Weight Loss and Metabolic Health", short: "weight loss and metabolic health",
    title: "The 5 Best Books for Weight Loss and Metabolic Health (Free Summaries) | TheSmallBook",
    desc: "Five science-based books on insulin, fasting, blood sugar and timing - for sustainable weight loss without crash diets. Free summaries and action plans.",
    intro: [
      "If losing weight feels like a willpower fight you keep losing, the problem is probably the plan. These five books explain the biology of fat storage, blood sugar and meal timing.",
      "They overlap: the biggest ideas are less sugar, less snacking, more real food and a longer overnight fast. Check with a doctor before big changes."
    ],
    picks: [
      ["obesity-code", "Jason Fung's core case: hormones, especially insulin, decide what your body does with fat. Explains why calorie cutting often fails."],
      ["diabetes-code", "Fung's follow-up on type 2 diabetes and how reducing insulin load can improve blood sugar. Practical, with clear warnings for people on medication."],
      ["glucose-revolution", "Jessie Inchauspé's ten small hacks - veggies first, walk after meals, order your food - to flatten blood sugar without cutting carbs entirely."],
      ["the-complete-guide-to-fasting", "Fung and Jimmy Moore on how to fast safely, what to eat between fasts and which schedules fit real life."],
      ["the-circadian-code", "Satchin Panda on meal timing and light: an earlier eating window and morning light support metabolism and sleep."]
    ],
    faq: [
      ["Which weight loss book should I read first?", "Start with The Obesity Code to understand why diets fail, then Glucose Revolution for simple daily changes. Add The Circadian Code for timing."],
      ["Is fasting safe for everyone?", "No. Pregnant women, children, underweight people and anyone on diabetes or blood-pressure medicine should talk to a doctor before fasting."],
      ["Are these summaries free?", "Yes. Each book has a free summary with key lessons and practical steps. They are education, not medical advice."]
    ],
    related: ["discipline", "habits", "books-for-beginners"]
  },
  {
    slug: "books-for-beginners", h1: "Self-Improvement Books for Beginners", short: "self-improvement for beginners",
    title: "The 5 Best Self-Improvement Books for Beginners (Free Summaries) | TheSmallBook",
    desc: "New to self-improvement? Start with these five books on habits, money, thinking and decisions - free summaries with examples and one clear action each.",
    intro: [
      "The self-improvement section is crowded with hype. These five earn their place: they are readable, practical and each one gives you something to do this week.",
      "Read one book at a time. Do the action at the end of each lesson before starting the next."
    ],
    picks: [
      ["atomic-habits", "Start here. James Clear's four laws turn big goals into tiny repeated actions and make habit building easy to understand."],
      ["psychology-of-money", "Morgan Housel's short lessons on money and behaviour. The most useful money book for people who do not like finance books."],
      ["7-habits", "Stephen Covey's classic on personal leadership: be proactive, begin with the end in mind, put first things first. Old examples, lasting framework."],
      ["thinking-fast-slow", "Daniel Kahneman's tour of the two systems of thought. Longer and harder, but it changes how you trust your own judgements."],
      ["deep-work", "Cal Newport's case for focused, distraction-free work. The natural next step once your habits are working."]
    ],
    faq: [
      ["What is the best self-improvement book to read first?", "Atomic Habits. It is clear, practical and gives immediate results. Follow it with The Psychology of Money."],
      ["How many self-improvement books should I read at once?", "One. Apply one lesson for a week before moving to the next book. Reading many books without action changes little."],
      ["Are the summaries free?", "Yes. Every summary here is free and includes the big idea, lessons, examples and a 5-step action plan."]
    ],
    related: ["habits", "productivity", "money"]
  },
  {
    slug: "books-for-productivity", h1: "Books for Productivity and Getting Things Done", short: "productivity",
    title: "The 5 Best Productivity Books (Free Summaries) | TheSmallBook",
    desc: "Five practical productivity books on focus, time, priorities and systems - free summaries with examples and one action step per lesson.",
    intro: [
      "Productivity is not doing more in less time. It is doing the right things without burning out. These five books give you a complete system: capture, choose, focus and finish.",
      "Pick the book that matches your bottleneck. Too many open loops? Start with Getting Things Done. Too many priorities? Start with Essentialism."
    ],
    picks: [
      ["gtd", "David Allen's trusted system: capture everything, clarify the next action and review weekly. The classic for a cluttered mind and inbox."],
      ["deep-work", "Cal Newport on protecting long blocks of focus in a distracted world. The best book on the quality of your attention."],
      ["make-time", "Jake Knapp and John Zeratsky's friendly system: choose one daily highlight, focus on one thing at a time and refresh your energy."],
      ["essentialism", "Greg McKeown on doing less but better. A useful check on a calendar that is full of good but non-essential tasks."],
      ["the-first-20-hours", "Josh Kaufman on rapid skill acquisition. A practical reminder that you can make serious progress in 20 focused hours."]
    ],
    faq: [
      ["What is the best productivity book first?", "Make Time is the easiest to apply daily. Getting Things Done is the most complete system once you are ready for it."],
      ["How do I stop feeling busy but unproductive?", "Choose one highlight for the day before checking messages, protect a focus block and review your week. Make Time and Deep Work cover this."],
      ["Are the summaries free?", "Yes. Every book has a free summary with the key lessons and an action plan."]
    ],
    related: ["productivity", "books-for-focus", "habits"]
  },
  {
    slug: "books-about-ai", h1: "Books About AI, Technology and the Future", short: "AI, technology and the future",
    title: "The 5 Best Books About AI and the Future (Free Summaries) | TheSmallBook",
    desc: "Understand artificial intelligence without hype: five books on the people, power and practical skills behind modern AI. Free summaries and key lessons.",
    intro: [
      "AI news is loud and confusing. These five books slow it down: who built modern AI, how it works, who profits, and what it means for ordinary people and jobs.",
      "Read them for a grounded view. You do not need maths to understand the story, the risks and the practical uses."
    ],
    picks: [
      ["the-worlds-i-see", "Fei-Fei Li's memoir of building ImageNet and modern computer vision - and her argument that AI must stay human-centred."],
      ["empire-of-ai", "Karen Hao's investigation into OpenAI and the AI race: the money, the labour and the energy behind the models."],
      ["genius-makers", "Cade Metz's story of the researchers who believed in neural networks when almost nobody else did, and how big tech bought the breakthrough."],
      ["the-pragmatic-programmer", "For anyone who wants to work with technology, this classic teaches habits that stay useful as tools change."],
      ["zero-to-one", "Peter Thiel on building new technology businesses and owning a small market. Useful for thinking about where AI products can matter."]
    ],
    faq: [
      ["What is the best book about AI for non-technical readers?", "The Worlds I See is a good start: a personal story, light on jargon. Empire of AI adds the business and ethical side."],
      ["Do these books explain how AI works?", "Genius Makers tells the research story in plain language. The Pragmatic Programmer covers how to build software well, not model maths."],
      ["Are the summaries free?", "Yes. Each book has a free summary with key lessons and examples."]
    ],
    related: ["learning", "startups-and-business", "books-for-beginners"]
  }
];

function page(t, books) {
  const url = topicUrl(t.slug);
  const picks = t.picks.map(([id, why]) => {
    const b = books.find((x) => x.id === id);
    if (!b) throw new Error("missing book " + id + " in topic " + t.slug);
    return { b, why };
  });
  const title = t.title;
  const desc = clip(t.desc, 158);
  const introText = t.intro.join(" ");
  const jsonld = [
    L.ldArticle({ headline: t.h1, desc, url, wordCount: words(introText + t.picks.map((x) => x[1]).join(" ")) }),
    { "@context": "https://schema.org", "@type": "ItemList", name: t.h1, numberOfItems: picks.length,
      itemListElement: picks.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: bookUrl(p.b.id), name: p.b.title })) },
    L.ldBreadcrumb([{ name: "Home", url: BASE }, { name: "Topics", url: BASE + "topics/" }, { name: t.h1, url }]),
    L.ldFaq(t.faq.map(([q, a]) => ({ q, a }))),
  ];
  const h = [];
  h.push(head({ title, desc, canonical: url, depth: 3, jsonld, alternates: [{ hreflang: "en", href: url }, { hreflang: "x-default", href: url }] }));
  h.push('<nav class="seocrumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/topics/">Topics</a> › ' + esc(t.h1) + '</nav>');
  h.push('<header class="pseo-hero" style="grid-template-columns:1fr"><div><p class="pseo-kicker">Curated shelf · ' + picks.length + ' books · free summaries</p>');
  h.push('<h1 class="pseo-h1">' + esc(t.h1) + '</h1><p class="pseo-sub">' + esc(t.desc) + '</p>');
  h.push('<ul class="pseo-meta"><li>' + picks.length + ' books</li><li>In reading order</li><li>Free to read</li><li>26 languages in the app</li></ul>');
  h.push('<div class="pseo-actions"><a class="pseo-cta" href="/login.html?next=home.html">Open the app — free →</a><a class="pseo-cta pseo-cta--ghost" href="#list">See the ' + picks.length + ' books</a></div></div></header>');
  h.push('<section class="pseo-block pseo-block--soft"><p class="pseo-eyebrow">Start here</p><h2>Why these books</h2>');
  t.intro.forEach((p) => h.push('<p>' + esc(p) + '</p>'));
  h.push('</section>');
  h.push('<h2 id="list" style="font:600 clamp(24px,3vw,32px)/1.15 var(--seo-serif);margin:26px 0 14px;color:var(--seo-ink)">The ' + picks.length + ' books, in reading order</h2>');
  picks.forEach((p, i) => {
    h.push('<article class="pseo-lesson" id="pick-' + (i + 1) + '">');
    h.push('<p class="pseo-lesson__num">Book ' + (i + 1) + ' of ' + picks.length + '</p>');
    h.push('<div class="pseo-card" style="border:0;padding:0;gap:16px;background:transparent"><img src="/' + p.b.cover + '" alt="' + esc(p.b.title) + ' cover" width="86" height="129" loading="lazy" style="width:86px;height:129px;border-radius:8px"><span><h3 style="margin:0 0 4px"><a href="' + bookUrl(p.b.id) + '" style="color:inherit;text-decoration:none">' + esc(p.b.title) + '</a></h3><span>' + esc(p.b.author) + ' · ' + esc(p.b.year || "") + ' · ' + esc(p.b.readTime || "8 min") + ' read · ' + p.b.lessons.length + ' lessons</span></span></div>');
    h.push('<p style="margin-top:12px">' + esc(p.b.oneLiner || p.b.tagline) + '</p>');
    h.push('<div class="pseo-example"><b>Why it is on this list</b>' + esc(p.why) + '</div>');
    h.push('<div class="pseo-do"><b>First step</b>' + esc((p.b.actionPlan && p.b.actionPlan[0]) || (p.b.lessons[0] && p.b.lessons[0].action) || "Read the free summary.") + '</div>');
    h.push('<p><a class="pseo-cta pseo-cta--sm" href="' + bookUrl(p.b.id) + '">Read the free ' + esc(p.b.title) + ' summary →</a></p>');
    h.push('</article>');
  });
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">How to use this shelf</p><h2>Read less, apply more</h2><ol class="pseo-steps">');
  h.push('<li>Read the summary of book ' + 1 + ' and choose one action to try this week.</li><li>Write one line about what changed before you open the next summary.</li><li>Only buy the full book if the summary leaves you wanting more detail.</li><li>Come back to the list when the problem returns - different books help at different times.</li></ol></section>');
  h.push('<section class="pseo-block pseo-faq"><p class="pseo-eyebrow">Questions people ask</p><h2>' + esc(t.h1) + ': quick answers</h2>');
  t.faq.forEach(([q, a]) => h.push('<details open><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>'));
  h.push('</section>');
  h.push('<section class="pseo-block"><p class="pseo-eyebrow">Keep exploring</p><h2>Related shelves</h2><ul class="pseo-linklist">');
  (t.related || []).forEach((r) => {
    const ex = L.exists("topics/" + r + ".html");
    const url2 = ex ? "/topics/" + r + ".html" : topicUrl(r);
    h.push('<li><a href="' + url2 + '">' + esc(r.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())) + '</a></li>');
  });
  h.push('<li><a href="/topics/">All topic shelves</a></li><li><a href="/directory/">Full A–Z directory of every book and case file</a></li></ul></section>');
  h.push('<section class="pseo-block pseo-block--dark"><p class="pseo-eyebrow">Next step</p><h2>Start reading in the app</h2><p>Free summaries, listen mode, streaks and saved progress. Sign in free and pick up on any device.</p><p style="margin-top:12px"><a class="pseo-cta" href="/login.html?next=home.html">Open the app — free →</a></p></section>');
  h.push(foot());
  return h.join("\n");
}

function main() {
  const books = L.loadBooks();
  for (const t of TOPICS) L.writeFile("topics/" + t.slug + "/index.html", page(t, books));
  console.log("intent topic hubs:", TOPICS.length);
}
if (require.main === module) main();
module.exports = { TOPICS, page };
