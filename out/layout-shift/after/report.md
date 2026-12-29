# Layout shift report — after

| Page | Width | Loaded URL | CLS | Shifts | Interactive moved | Overflow |
|---|---|---|---|---|---|---|
| index-mobile | 390px | /index.html | 0.0096 | 2 | 1 | no |
| index-desktop | 1440px | /index.html | 0.0035 | 3 | 2 | no |
| graveyard-mobile | 390px | /graveyard.html | 0 | 4 | 0 | no |
| graveyard-desktop | 1440px | /graveyard.html | 0 | 8 | 0 | no |

## Shifts

### index-mobile
- t=4093ms score=0.0052
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [125,334,265,148] -> [114,334,276,148]
  - div.wrap.hero-grid>div>p.hero-sub [20,707,350,79] -> [20,710,350,79]
  - ? [20,633,289,51] -> [20,633,350,49]
  - ? [20,538,289,48] -> [20,538,350,48]
  - ? [20,586,289,48] -> [20,586,350,48]
- t=4276ms score=0.0044
  - div.wrap.hero-grid>div>p.hero-sub [20,710,350,79] -> [20,707,350,79]
  - ? [20,633,350,48] -> [20,633,350,48]
  - div.wrap.hero-grid>div>div.hero-cta [20,821,350,23] -> [20,818,350,26]
  - ? [interactive] [60,34,124,24] -> [60,31,133,24]
  - ? [interactive] [60,30,124,24] -> [60,31,133,24]

### index-desktop
- t=4015ms score=0.0018
  - ? [194,230,540,202] -> [194,230,540,202]
  - ? [194,535,540,109] -> [194,535,540,107]
  - ? [194,432,540,104] -> [194,432,540,104]
  - div.wrap.hero-grid>div>p.hero-sub [194,665,540,93] -> [194,670,540,93]
  - div.wrap.hero-grid>div>div.hero-cta [194,790,540,50] -> [194,795,540,50]
- t=4167ms score=0.0002
  - div.wrap.hero-grid>div.hero-stack>div.hero-badge [997,767,271,133] -> [986,767,282,133]
  - ? [interactive] [103,31,109,24] -> [104,31,124,24]
- t=4293ms score=0.0015
  - ? [194,535,540,104] -> [194,535,540,104]
  - div.wrap.hero-grid>div>p.hero-sub [194,670,540,93] -> [194,665,540,93]
  - div.wrap.hero-grid>div>div.hero-cta [194,795,540,50] -> [194,790,540,50]
  - div.wrap.hero-grid>div>p.hero-note [194,860,540,40] -> [194,855,540,43]
  - ? [interactive] [104,35,124,24] -> [104,32,133,24]

### graveyard-mobile
- t=13050ms score=0.0000
  - ? [162,20,103,15] -> [164,23,99,15]
- t=40813ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [102,486,14,29] -> [95,486,27,29]
- t=40944ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [96,482,27,29] -> [93,482,33,29]
- t=41059ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [92,482,35,29] -> [88,482,42,29]

### graveyard-desktop
- t=10933ms score=0.0000
  - ? [687,20,103,15] -> [689,23,99,15]
- t=38018ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [495,563,19,38] -> [487,563,36,38]
  - div.stats>div.stat.stat--blue.reveal>div#gStatCats.stat__num [966,563,19,38] -> [970,563,12,38]
- t=38138ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [487,563,36,38] -> [483,563,43,38]
- t=38248ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [482,563,46,38] -> [477,563,55,38]
- t=38382ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [480,563,49,38] -> [477,563,55,38]
- t=38416ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [477,563,55,38] -> [481,563,48,38]
- t=38450ms score=0.0000
  - div.stats>div.stat.stat--red.reveal>div#gStatCases.stat__num [481,563,48,38] -> [477,563,55,38]
- t=51457ms score=0.0000
  - body.graveyard-page>div#gy2>div.gy-bar [598,891,520,9] -> [0,0,0,0]
