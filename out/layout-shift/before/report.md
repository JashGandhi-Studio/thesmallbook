# Layout shift report — before

| Page | Width | Loaded URL | CLS | Shifts | Interactive moved | Overflow |
|---|---|---|---|---|---|---|
| index-mobile | 390px | /index.html | 0.0458 | 5 | 1 | no |
| index-desktop | 1440px | /index.html | 0.0266 | 5 | 1 | no |
| graveyard-mobile | 390px | /index.html?next=graveyard.html | 0.0202 | 4 | 1 | no |
| graveyard-desktop | 1440px | /index.html?next=graveyard.html | 0.0266 | 5 | 1 | no |

## Shifts

### index-mobile
- t=1337ms score=0.0003
  - ? [7,8,375,22] -> [0,2,390,22]
  - html>body [7,8,375,18] -> [0,0,390,27]
- t=3069ms score=0.0011
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [115,361,275,148] -> [110,361,280,148]
  - body>header.site-head>nav.head-nav [233,22,137,42] -> [227,22,143,42]
- t=4690ms score=0.0077
  - div>h1#hero-title>span.line [20,705,350,48] -> [20,750,264,49]
  - div.wrap.hero-grid>div>p.hero-sub [20,779,350,65] -> [20,824,350,20]
- t=4995ms score=0.0377
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [110,361,280,148] -> [114,361,276,148]
  - div>h1#hero-title>span.line [20,658,264,92] -> [20,613,350,48]
  - div.wrap.hero-grid>div>p.hero-sub [20,824,350,20] -> [20,735,350,79]
  - div>h1#hero-title>span.line [20,750,264,49] -> [20,660,350,49]
- t=5288ms score=0.0005
  - ? [20,660,350,48] -> [20,660,350,48]
  - ? [interactive] [60,30,139,24] -> [60,31,133,24]

### index-desktop
- t=1635ms score=0.0056
  - html>body [7,8,1425,18] -> [0,0,1440,900]
- t=3963ms score=0.0006
  - body>header.site-head>nav.head-nav [749,22,627,45] -> [724,22,652,45]
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [987,841,281,59] -> [983,841,286,59]
- t=4080ms score=0.0007
  - ? [194,257,540,202] -> [194,257,540,202]
  - ? [194,459,540,202] -> [194,459,540,202]
  - ? [194,660,540,105] -> [194,660,540,105]
- t=4253ms score=0.0232
  - section#top.hero>div.wrap.hero-grid>div.hero-stack [804,471,442,429] -> [804,422,442,478]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--1 [766,488,326,403] -> [760,439,326,403]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--2 [875,449,314,408] -> [876,400,314,408]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--3 [973,506,321,393] -> [980,457,321,393]
  - div>h1#hero-title>span.line [194,660,540,105] -> [194,562,540,105]
- t=4394ms score=0.0021
  - ? [194,562,540,104] -> [194,562,540,104]
  - ? [interactive] [104,32,139,24] -> [104,32,133,24]

### graveyard-mobile (errors: JS: Transition was aborted because of invalid state. ViewTransition opt-in disabled)
- t=1461ms score=0.0003
  - ? [7,8,375,22] -> [0,2,390,22]
  - html>body [7,8,375,18] -> [0,0,390,27]
- t=3210ms score=0.0011
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [115,361,275,148] -> [110,361,280,148]
  - body>header.site-head>nav.head-nav [233,22,137,42] -> [227,22,143,42]
- t=4683ms score=0.0198
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [110,361,280,148] -> [114,361,276,148]
  - div.wrap.hero-grid>div>p.hero-sub [20,779,350,65] -> [20,735,350,79]
  - div>h1#hero-title>span.line [20,658,350,48] -> [20,613,350,48]
  - div>h1#hero-title>span.line [20,705,350,48] -> [20,660,350,49]
- t=5075ms score=0.0005
  - ? [20,660,350,48] -> [20,660,350,48]
  - ? [interactive] [60,30,139,24] -> [60,31,133,24]

### graveyard-desktop (errors: JS: Transition was aborted because of invalid state. ViewTransition opt-in disabled)
- t=1709ms score=0.0056
  - html>body [7,8,1425,18] -> [0,0,1440,900]
- t=4169ms score=0.0006
  - body>header.site-head>nav.head-nav [749,22,627,45] -> [724,22,652,45]
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [987,841,281,59] -> [983,841,286,59]
- t=4338ms score=0.0007
  - ? [194,257,540,202] -> [194,257,540,202]
  - ? [194,459,540,202] -> [194,459,540,202]
  - ? [194,660,540,105] -> [194,660,540,105]
- t=4507ms score=0.0232
  - section#top.hero>div.wrap.hero-grid>div.hero-stack [804,471,442,429] -> [804,422,442,478]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--1 [766,488,326,403] -> [760,439,326,403]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--2 [875,449,314,408] -> [876,400,314,408]
  - div.wrap.hero-grid>div.hero-stack>div.stack.stack--3 [973,506,321,393] -> [980,457,321,393]
  - div>h1#hero-title>span.line [194,660,540,105] -> [194,562,540,105]
- t=4648ms score=0.0021
  - ? [194,562,540,104] -> [194,562,540,104]
  - ? [interactive] [104,32,139,24] -> [104,32,133,24]
