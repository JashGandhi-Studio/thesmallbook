/* One-off fact fixes for the 50 added Graveyard cases (verified Dec 2026). */
const fs = require("fs"), vm = require("vm"), path = require("path");
const root = path.join(__dirname, "..");
const dataFile = path.join(root, "tools/failures_500_data.json");
const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
const O = {
  "hhgregg-collapse": {
    loss: "Chapter 11; 132 stores liquidated; thousands of jobs lost",
    story: "Hhgregg grew from an Indianapolis appliance store into a Midwest and Southeast electronics chain, selling TVs, appliances and computers in big boxes. Sales fell as Amazon and Best Buy offered wider ranges and sharper prices, and its stores were too small and too generic to have a reason to visit. After closing 88 stores and trying to refit, Hhgregg filed for Chapter 11 in March 2017 and then liquidated its remaining 132 stores by mid-year.",
    fall: "After 2012, TV and appliance prices fell while online sales grew. Hhgregg closed 88 underperforming stores and tried a new store format and a hello/goodbye campaign, but losses continued. In March 2017 it filed Chapter 11 and said it would sell or close the business; in April it said it would shut the remaining 132 stores and lay off thousands. Liquidation was done by the middle of 2017."
  },
  "davids-bridal-bankruptcy": {
    loss: "Chapter 11; 294 stores; about 10,000 employees",
    story: "David's Bridal was the largest wedding-dress retailer in the US, with 294 stores and about 10,000 employees. Private-equity owners loaded it with debt in two buyouts, while weddings became fewer and later and online dress shopping grew. It filed for Chapter 11 in April 2023 and was sold to lender Cion Investment Corp. in July 2023, keeping up to 195 stores and about 7,000 jobs.",
    origin: "David's Bridal was founded in 1950 in Fort Lauderdale, Florida and grew into the biggest bridal gown chain in America, with stores in most states. Leonard Green bought it in 2007 for about $750M, and Clayton, Dubilier & Rice bought it in 2012 in a deal worth about $1.05B.",
    fall: "The pandemic delayed weddings and pushed brides to smaller events and online shops. David's Bridal filed Chapter 11 on 17 April 2023 with 294 stores and about 10,000 employees. In July 2023 it was sold to Cion Investment Corp.; the sale kept up to 195 stores open and saved about 7,000 jobs, while the rest closed."
  },
  "marsh-supermarkets-collapse": {
    loss: "Chapter 11; 44 stores sold or closed",
    story: "Marsh Supermarkets began in Muncie, Indiana in 1931 and grew into a regional grocery chain across Indiana. It changed hands several times, ending up owned by private equity firm Sun Capital, while Walmart, Kroger and discounters took its shoppers. After closing stores and cutting costs, Marsh filed for Chapter 11 in May 2017 and sold or closed its last 44 stores.",
    origin: "Marsh was founded by Ermal Marsh in Muncie, Indiana in 1931 and became one of the largest family-run grocery chains in the Midwest. In 2006 it was bought by Sun Capital Partners, which cut costs as Walmart and Kroger gained share.",
    fall: "Store closures and layoffs followed falling sales. On 11 May 2017 Marsh filed Chapter 11 with 44 stores and began selling them. Kroger bought 11 stores and other chains bought a few more, but most were closed, and the remaining stores and pharmacies were wound down."
  },
  "claires-bankruptcy": {
    loss: "Chapter 11; about $1.9B of debt eliminated; 900+ stores",
    story: "Claire's was the go-to mall store for earrings, jewellery and accessories for young shoppers. Private equity firm Apollo Global Management bought it in 2007 in a leveraged buyout that left it with about $2B in debt. As mall traffic fell and online competitors grew, interest payments ate the business. Claire's filed for Chapter 11 in March 2018 and handed control to its creditors.",
    origin: "Claire's began in 1961 as Fashion Tress Industries and took the Claire's boutiques name in 1973, becoming a staple of US shopping malls, selling earrings and accessories with ear piercing for children and teens. Apollo bought the company in 2007 for about $3.1B, and it later went public while carrying a heavy debt load.",
    fall: "Online shopping and weaker mall traffic hit sales, while annual interest on the debt consumed cash needed for stores. Claire's filed Chapter 11 on 19 March 2018, restructured about $1.9B of debt and emerged in October 2018 with creditors owning the company. It kept most stores open but remained a chain in a shrinking mall market."
  },
  "hna-group-bankruptcy": {
    loss: "Court-led reorganisation; 321 companies; about $170B in peak assets",
    story: "HNA Group grew from a small airline into a global conglomerate, buying stakes in hotels, banks, leasing firms and airlines. By 2017 it held about $170B in assets and more than $100B in debt. As credit tightened, HNA sold assets and missed payments, and in 2021 a court put the group and its core companies into bankruptcy reorganisation.",
    origin: "HNA Group began in 1993 as a regional airline in Hainan, China. After 2010 it borrowed heavily to buy stakes in Hilton Worldwide, Deutsche Bank, Swissport and dozens of other companies, growing into one of China's biggest overseas buyers.",
    fall: "In February 2021 a court in Hainan accepted the bankruptcy reorganisation of HNA Group and 321 related companies. The group's airline, leasing, property and finance units were sold or restructured through 2022, and creditors took large losses."
  },
  "avianca-bankruptcy": {
    loss: "Chapter 11; about 14,500 employees; fleet and routes cut",
    story: "Avianca, founded in 1919, was one of the oldest airlines in the world. When the pandemic grounded flights in 2020, it had about 14,500 employees and heavy debt. It filed for Chapter 11 in May 2020, cut routes and costs, and emerged in December 2021 with new owners.",
    origin: "Avianca began in 1919 as SCADTA in Colombia and later took the Avianca name. It became the flag carrier of Colombia and built a network across Latin America, with hubs in Bogotá, San Salvador and Lima. The airline passed through ownership by Brazil's Synergy Group before its 2021 reorganisation.",
    fall: "Colombia closed its borders early in the pandemic, grounding most of Avianca's fleet. The airline filed Chapter 11 on 10 May 2020 with billions in debt and about 14,500 employees. It cut routes, returned aircraft and renegotiated leases, then emerged on 1 December 2021. A later plan to combine with rival Viva Air was dropped in 2023."
  },
  "modells-bankruptcy": {
    loss: "Chapter 11; 134 stores; about 3,600 jobs",
    story: "Modell's Sporting Goods began as a street pushcart in New York in 1889 and became a family-owned sports retailer across the US Northeast. The pandemic closed its stores for months and online rivals took sales. In March 2020 Modell's filed for Chapter 11 with 134 stores and about 3,600 employees, then closed them all.",
    origin: "Modell's was founded in 1889 by Morris A. Modell, who sold clothing from a pushcart in New York. Four generations of the Modell family ran the business as it grew into a regional sporting-goods chain.",
    fall: "Modell's was already struggling with weak sales and online competition. When the pandemic forced stores shut in March 2020, it filed Chapter 11 on 11 March 2020 with 134 stores and announced it would close them all, cutting about 3,600 jobs."
  },
  "california-pizza-kitchen-bankruptcy": {
    loss: "Chapter 11; dozens of restaurants closed; debt restructured",
    fall: "The pandemic shut dining rooms in 2020. California Pizza Kitchen closed 17 company-owned US restaurants before filing, then filed Chapter 11 on 30 July 2020 and closed 8 more. It cut its debt in a reorganisation and emerged from bankruptcy in late 2020."
  },
  "belk-bankruptcy": {
    loss: "Chapter 11; about $450M debt cut; 290+ stores",
    story: "Belk grew from one store in Monroe, North Carolina in 1888 into the largest family-owned department store chain in the US South. In 2015 private equity firm Sycamore Partners bought it for about $3B. Online shopping and the pandemic hit sales, and in February 2021 Belk filed for Chapter 11 to cut its debt and stay open.",
    origin: "Belk was founded in 1888 by William Henry Belk in Monroe, North Carolina and stayed family-run for more than a century. Sycamore Partners bought the chain in 2015 for about $3B, ending family control across its roughly 290 stores in 16 Southern states.",
    fall: "Belk filed and completed a pre-packaged Chapter 11 on 24 February 2021, in a single day. It cut debt by about $450M and raised $225M in new capital, with Sycamore keeping majority control and lenders including KKR Credit and Blackstone Credit backing the deal."
  },
  "tesco-accounting-scandal": {
    loss: "Over 250M pounds overstated; 129M pound fine; CEO out",
    story: "Tesco, the UK's biggest supermarket chain, overstated expected profits by more than 250M pounds in 2014. The error, uncovered by a whistleblower, forced a profit warning, a share slump and the exit of CEO Philip Clarke. Tesco later agreed a 129M pound fine with the UK Serious Fraud Office and paid about 85M pounds in investor redress.",
    origin: "Tesco was founded by Jack Cohen in 1919 as a market stall in London's East End and grew into one of the world's largest retailers. In the 2010s it was under pressure from discounters Aldi and Lidl, and divisional managers faced targets to meet supplier income numbers.",
    fall: "In September 2014 Tesco warned profit would be lower than expected, and days later it said its accounts had overstated by about 263M pounds, later put at 284M pounds. Three former executives were charged with fraud, but all three were acquitted by 2019. Tesco settled with the Serious Fraud Office through a 129M pound deferred prosecution agreement and paid about 85M pounds in investor redress."
  },
  "ap-bankruptcy": {
    loss: "Second bankruptcy; 296 stores; about 28,500 employees",
    story: "The Great Atlantic & Pacific Tea Company, known as A&P, was once the biggest grocery chain in the world. It filed for Chapter 11 in 2010, emerged in 2012, and then lost customers to Walmart, Costco, Aldi and Trader Joe's. In 2015 it filed for Chapter 11 again with 296 stores and about 28,500 employees, and most stores were sold or closed.",
    origin: "The Great Atlantic & Pacific Tea Company began in 1859 as a mail-order tea seller and became one of the first US grocery chains, once with thousands of stores. By the 2000s it operated regional chains such as A&P, Pathmark, Superfresh and Food Emporium, mostly in the New York area.",
    fall: "A&P filed for Chapter 11 on 19 July 2015 with 296 stores and about 28,500 employees. It sold more than 100 stores to rivals such as Acme and Stop & Shop and closed the rest, ending a 156-year-old grocery name in the US."
  },
  "odebrecht-bribery": {
    loss: "At least $3.5B in global penalties; bribes in 12 countries",
    story: "For decades Odebrecht paid bribes to win construction contracts across Latin America and Africa, using a secret division to move money. In December 2016 the Brazilian builder and its petrochemical arm Braskem pleaded guilty in US court and agreed to pay at least $3.5B in global penalties, the largest foreign bribery case at the time.",
    origin: "Odebrecht was founded in 1944 in Salvador, Brazil by Norberto Odebrecht as a construction firm. It grew into Latin America's biggest engineering company, building dams, roads, stadiums and oil projects, and its executives later admitted paying bribes to win contracts in 12 countries.",
    fall: "In December 2016 Odebrecht pleaded guilty in US court and agreed to a $2.6B criminal penalty; affiliate Braskem added about $957M, for a combined global total of at least $3.5B. Odebrecht's CEO and executives in several countries were convicted, and the company struggled to pay the fines."
  },
  "crazy-eddie-fraud": {
    story: "Crazy Eddie was a New York electronics chain famous for loud ads in which its owner promised prices that were 'insaaaane.' Its 1984 public listing and fast growth rested on inflated inventory and profits. When suppliers and lenders found out in 1987 the company collapsed into bankruptcy, and its controlling family was convicted of stock fraud.",
    origin: "Crazy Eddie began in 1969 when Eddie Antar sold electronics from a store in Brooklyn with his father and cousin. Radio and TV ads made it a New York name, and it went public in 1984 at $8 a share, rising to a reported $79 in 1986.",
    fall: "Behind the ads, executives inflated inventory to borrow more money and reported fake profits. In 1987 the fraud unravelled, the stock crashed and Crazy Eddie filed for bankruptcy. Eddie Antar was convicted of fraud in 1993; after the verdict was overturned he pleaded guilty in 1996 and was sentenced in 1997."
  },
  "lincoln-savings-keating": {
    story: "Charles Keating bought Lincoln Savings in California in 1984 and turned a sleepy thrift into a junk bond casino. He used insured deposits to buy high-risk real estate, bonds and a homebuilding empire, hid losses from regulators and funded politicians who blocked oversight. When Lincoln failed in 1989, the US government paid out about $3.4B to cover insured deposits. Keating was convicted of fraud in 1993; after appeals he pleaded guilty in 1999.",
    fall: "Keating invested hundreds of millions of deposits directly into American Continental stock, risky real-estate projects and junk bonds, money the law did not allow from insured accounts. Regulators found violations and tried to limit the losses. Keating fought back with political pressure and lawsuits, then Lincoln was seized in April 1989. The bailout cost taxpayers about $3.4B, and Keating was convicted of fraud in 1993; the convictions were later reversed and he pleaded guilty in 1999."
  },
  "olympus-fraud": {
    fall: "In 2011 CEO Michael Woodford, the first non-Japanese head of the firm, asked about the true value of the payouts. He was removed after two weeks, went public with his case and was proved right. An internal panel found $1.7B had been hidden, and the chairman pleaded guilty in 2012. The company kept operating but its shares fell sharply and its governance was rebuilt under outside scrutiny."
  },
  "one-mdb-scandal": {
    loss: "$4.5B diverted; former PM jailed; Goldman fined over $5B",
    story: "1MDB was a Malaysian state investment fund meant to fund development. Investigators found that billions flowed out of it into luxury yachts, art, real estate and political accounts around the world. Financier Jho Low helped move the money, and Prime Minister Najib Razak was later convicted and jailed. Goldman Sachs, which arranged bond deals for the fund, paid more than $5B in penalties worldwide.",
    fall: "Investigators in several countries traced about $4.5B diverted through shell companies into real estate, a $250M yacht, diamonds and political donations. Jho Low was indicted in the US and remains at large. Najib Razak was convicted of abuse of power in 2020 and began a 12-year sentence in 2022. Goldman Sachs admitted its role in the bond fraud and agreed to pay about $3.9B to Malaysia and $2.9B to authorities in the US, UK and Singapore, with credits bringing its global total to more than $5B."
  },
  "service-merchandise-collapse": {
    loss: "Liquidation; 216 stores; about 9,300 jobs",
    origin: "Service Merchandise was founded in 1934 by Harry and Mary Zimmerman in Nashville as a wholesale and variety business, and opened its first catalogue showroom in 1960. Stores held display samples and customers filled out order forms; goods came out via a conveyor. At its peak it had about 350 stores and was a leading US jeweller and catalogue retailer.",
    fall: "Big-box stores and e-commerce offered lower prices and instant takeaway. Service Merchandise cut stores and tried to change its format, but losses continued. It filed Chapter 11 in March 1999, closed many stores, emerged in 2000, and in 2002 shut its last 216 stores, cutting about 9,300 jobs."
  },
  "hmv-collapse": {
    loss: "Administration in 2013; about 4,000 jobs; 141 stores sold to Hilco",
    story: "HMV was the British high street's music and DVD chain, founded in 1921. Downloads and then streaming moved music sales online, while supermarkets sold CDs cheaper and online shops undercut its prices. HMV went into administration in January 2013 with about 220 stores, and Hilco bought 141 shops, saving about 2,600 jobs. The shift from discs continued.",
    fall: "HMV was burdened by expensive leases, debt and pension obligations, while its suppliers demanded payment up front. In January 2013 it entered administration; Hilco bought 141 stores and the brand, saving about 2,600 jobs. The decline in physical media continued and another restructuring followed years later."
  },
  "compusa-collapse": {
    loss: "103 stores closed; thousands of jobs; brand sold to Systemax",
    story: "CompUSA was a big-box computer store in the 1990s, selling PCs, software and accessories in warehouse-sized shops. As Dell sold direct online and Best Buy and Walmart offered better prices, CompUSA's stores became showrooms where people looked and bought elsewhere. In February 2007 it closed 126 stores; in December its owner sold the remaining 103 to Gordon Brothers for liquidation, and the brand was later bought by Systemax as an online retailer.",
    fall: "CompUSA lost ground to Dell's direct sales, Best Buy and Walmart, and to online electronics stores. It closed many stores, then in February 2007 closed 126 stores. In December 2007 Gordon Brothers bought the remaining 103 stores and liquidated them; Systemax bought the brand and website and ran it as an online store."
  },
  "ted-baker-collapse": {
    loss: "UK administration; 46 UK stores closed; hundreds of jobs lost",
    fall: "In 2019 founder Ray Kelvin resigned after allegations of inappropriate conduct, and a later accounting review found the company had overstated inventory by up to 25M pounds. Sales fell, debt grew and Authentic Brands Group bought the brand out of a 2022 insolvency structure. In March 2024 the UK operating company, No Ordinary Designer Label, appointed administrators; 15 shops closed in April with about 250 job losses, and the remaining UK stores shut by August 2024."
  },
  "paperchase-collapse": {
    loss: "Administration; 106 stores; about 820 jobs lost",
    story: "Paperchase was the UK stationery and greeting card chain, with 106 stores and a popular presence inside Tesco. Its parent company went into administration in January 2023 after years of losses, citing rising costs and the shift of card and gift shopping online. Tesco bought the brand name and intellectual property, but the standalone shops closed and about 820 jobs went.",
    fall: "The business had losses for several years, hit by falling high-street footfall, high rents and the growth of online card and stationery sellers, and then by the pandemic. It was put up for sale in 2022 and entered administration on 31 January 2023. Administrators closed all 106 stores, and Tesco bought the brand and intellectual property only, so the shops and about 820 jobs were lost."
  },
  "homebase-collapse": {
    loss: "Administration; 133 stores; about 2,000 jobs lost",
    story: "Homebase was a UK DIY and garden chain with 133 stores and about 3,600 staff. After Wesfarmers and Hilco, it was bought by CDS Superstores, the owner of The Range, in 2020. Facing competition from B&Q, Screwfix and online sellers, and with high rents and weak sales, it went into administration in November 2024. About 70 stores were sold to The Range, while the rest closed.",
    origin: "Homebase began in 1979 and grew into one of the two big UK DIY chains, alongside B&Q. It was sold several times: Wesfarmers bought it in 2016, Hilco Capital bought it for a nominal sum in 2018, and CDS Superstores (the owner of The Range) bought it in 2020.",
    fall: "Sales stayed weak amid competition from B&Q, Screwfix and online retailers and rising costs. On 13 November 2024 owner CDS Superstores put Homebase into administration. The Range bought up to 70 stores and the brand, saving up to 1,600 jobs, while the remaining stores closed and about 2,000 jobs were lost."
  },
  "foxtrot-closure": {
    loss: "About 33 stores closed in a day; parent filed Chapter 7",
    story: "Foxtrot was a trendy Chicago-based corner-store chain, mixing groceries with cafe food and wine, and merged with Dom's Kitchen & Market in late 2023. Investors had put in about $160M. On 23 April 2024 the company told employees and customers it was closing all 33 Foxtrot stores within hours; parent Outfox Hospitality filed Chapter 7 in May.",
    origin: "Foxtrot was founded in 2014 by Mike LaVitola and Brian Ma in Chicago, combining a small grocery with coffee and delivery. It expanded to Washington and other cities, and in November 2023 it merged with Dom's Kitchen & Market. The combined company had about 33 Foxtrot stores and two Dom's stores.",
    fall: "The company kept expanding while delivery and store costs stayed high. In April 2024 merger talks and new financing fell apart. On 23 April Foxtrot's parent told employees that all 33 Foxtrot stores and the two Dom's stores would close; on 14 May 2024 Outfox filed Chapter 7. The shutdown stranded customers with unused rewards and staff with little notice."
  },
  "redbox-collapse": {
    loss: "Chapter 11 then Chapter 7; about 24,000 kiosks shut; shares wiped out",
    story: "Redbox built a network of more than 40,000 DVD rental kiosks outside supermarkets and drugstores, renting discs for a few dollars a night. Streaming and cheap digital rentals eroded the business, and its 2022 merger with Chicken Soup for the Soul Entertainment loaded the parent with debt. The parent filed for Chapter 11 in June 2024; the case became Chapter 7 in July, about 1,000 staff were laid off and the kiosks were shut down.",
    fall: "Streaming services and on-demand digital rental took most of the casual rental demand, while kiosk rents and maintenance stayed. In 2022 Redbox merged with Chicken Soup for the Soul Entertainment, which took on heavy debt. In June 2024 the parent filed Chapter 11 after missing payments; in July the case converted to Chapter 7, about 1,000 employees were laid off and the kiosks were shut and liquidated."
  },
  "zillow-offers-winddown": {
    loss: "$304M inventory write-down; about 25% of staff cut; unit closed",
    story: "Zillow went from showing home prices online to buying and reselling houses itself under Zillow Offers, or iBuying. The algorithm made quick offers based on price estimates. In 2021 Zillow found it had bought homes at prices the market did not support, and could not sell them without losing money. It announced the unit would close, took a $304M inventory write-down in the third quarter and cut about a quarter of its staff.",
    fall: "Zillow Offers expanded to dozens of markets and bought thousands of homes based on algorithmic estimates. In 2021 a shortage of workers and materials raised renovation costs and the homes it owned took longer to sell. In November 2021 Zillow said it would wind down the business, took a $304M inventory write-down in the third quarter and cut about 2,000 jobs, admitting its pricing estimates were too optimistic."
  },
  "lily-robotics-fold": {
    loss: "$15M raised; $34M in pre-orders; company shut down Jan 2017",
    story: "Lily Robotics promised a small flying camera that could follow you and film automatically, with a launch video that went viral in 2015. Thousands of people paid $499 to pre-order one. The team kept delaying shipment and cancelled features as engineering and manufacturing proved harder than expected. In January 2017 Lily told customers it had failed and would close, promising refunds for the $34M in pre-orders.",
    fall: "The actual device proved difficult to build: it needed a separate GPS pad, ran into production and reliability problems, and could not meet the price or features promised. Lily quietly dropped some capabilities and missed ship date after ship date. In January 2017 the company sent customers a message saying it could not deliver and would shut down, promising refunds and blaming manufacturing challenges."
  },
  "ouya-shutdown": {
    loss: "Kickstarter raised $8.6M; sold to Razer in 2015; store shut 2019"
  },
  "livent-fraud": {
    year: 1998,
    story: "Garth Drabinsky built Livent into a live-theatre powerhouse behind The Phantom of the Opera and Ragtime. Behind the sold-out shows, he and partner Myron Gottlieb moved costs between quarters, invented revenue, and kept two sets of books. When a new investor inspected the records in 1998, the scheme unravelled. Livent filed for bankruptcy in November 1998, and the two founders were later convicted of fraud in Canada.",
    origin: "Garth Drabinsky started Livent in 1989 after a career in cinemas and theatre, taking the Canadian rights to The Phantom of the Opera and building a live-entertainment company. He produced lavish shows and expanded into New York, Toronto and Chicago, raising money from public investors.",
    fall: "Livent went public in 1993 and kept raising money for new productions. Executives moved costs into later periods and booked ticket revenue early to show steady profits. In 1998 new owners found the books were wrong, restated earnings, and the company filed for Chapter 11 in the US and bankruptcy in Canada in November 1998. Drabinsky and Gottlieb were convicted of fraud in 2009."
  },
  "qwest-accounting-fraud": {
    fall: "After the dot-com crash, Qwest needed to keep revenue rising. Executives signed capacity swaps with other telecom firms and booked them as revenue, while also pushing expenses into later periods. In 2003 Qwest restated about $2.2B of revenue. Nacchio was convicted in 2007 of selling $52M of shares based on inside knowledge; other executives settled SEC charges."
  },
  "frontier-communications-2020": {
    loss: "$17B debt at filing; Chapter 11; shares wiped out",
    story: "Frontier Communications agreed in 2015 to buy Verizon's rural and small-town phone lines for about $10.5B and expanded through debt. Its customers were switching to mobile phones and cable, and the copper wires it inherited were expensive to maintain. In April 2020 Frontier filed for Chapter 11 bankruptcy with about $17B in debt, wiping out shareholders and cutting its debt by about $11B before it emerged in 2021.",
    origin: "Frontier began as a rural telephone company in 1935 and grew by buying local phone operators. In 2015 it agreed to pay about $10.5B for Verizon's wireline operations in 29 states, doubling its size but inheriting ageing copper networks and areas with falling populations.",
    fall: "Customers kept dropping fixed-line phone and internet for mobile and cable, as Frontier struggled to invest in fibre on a debt-heavy balance sheet. It laid off staff, cut dividends and tried to refinance, but operating losses grew during the pandemic. Frontier filed Chapter 11 in April 2020, exited in April 2021 with about $11B less debt, and later invested in a fibre build-out."
  },
  "ruby-tuesday-bankruptcy": {
    story: "Ruby Tuesday grew from a single restaurant near the University of Tennessee in 1972 into a casual-dining chain with hundreds of locations and a famous salad bar. Private equity firm NRD Capital bought it in 2017 in a deal worth about $146M in equity and $335M including debt. Sales fell as customers chose cheaper fast-casual options, and the pandemic closed dining rooms. It filed for Chapter 11 in October 2020 and closed 185 restaurants.",
    origin: "Ruby Tuesday was founded by Sandy Beall in 1972 in Knoxville, Tennessee. It grew into a national chain with a popular salad bar and mall locations. NRD Capital acquired it in December 2017 in a deal that valued the company at about $335M including debt, and by 2020 it had more than 400 company-owned and franchised restaurants."
  },
  "tgi-fridays-bankruptcy": {
    fall: "After the pandemic, US footfall and sales sagged, costs rose and the company carried heavy debt. Its parent filed Chapter 11 on 2 November 2024 and closed dozens of restaurants. The UK operator entered administration in October 2024 and 35 UK restaurants closed with about 1,000 job losses; 51 sites and 2,389 jobs were sold to a new operator. The US brand was sold to a consortium including former executives."
  }
};
let changed = 0;
for (const [id, patch] of Object.entries(O)) {
  const f = data.find((x) => x.id === id);
  if (!f) throw new Error("missing " + id);
  Object.assign(f, patch);
  changed++;
}
if (data.length !== 50) throw new Error("expected 50");
fs.writeFileSync(dataFile, JSON.stringify(data, null, 1));
const keys = ["id","name","title","year","category","emoji","loss","story","mistake","lesson","book","bookTitle"];
const stripped = data.map((f) => { const o = {}; keys.forEach((k) => (o[k] = f[k])); return o; });
fs.writeFileSync(path.join(root, "js/failures-500.js"),
  "/* v500: fifty more real falls with deep origin/fall content. */\nwindow.FAILURES = (window.FAILURES || []).concat(" + JSON.stringify(stripped) + ");\n");
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/graveyard-content.js"), "utf8"), ctx);
const deep = ctx.window.GRAVE_DEEP || {};
for (const f of data) deep[f.id] = { origin: f.origin, fall: f.fall };
fs.writeFileSync(path.join(root, "js/graveyard-content.js"),
  "window.GRAVE_DEEP = Object.assign(window.GRAVE_DEEP || {}, " + JSON.stringify(deep) + ");\n");
console.log("fixed cases:", changed, "| deep keys:", Object.keys(deep).length);
