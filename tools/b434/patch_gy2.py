p = 'js/graveyard.js'
s = open(p, encoding='utf-8').read()
a = '  async function shareGraveCanvas(canvas, filename, text) {'
assert a in s
s = s.replace(a, '  async function shareGraveCanvas(canvas, filename, text, url) {')
b = '    openShareSheet(blob, filename, text);\n  }'
assert b in s
s = s.replace(b, '    openShareSheet(blob, filename, text, url || "https://thesmallbook.in/graveyard.html");\n  }')
c = 'window.TSB_GRAVE = { openAutopsy: openAutopsy,'
assert c in s
s = s.replace(c, 'window.TSB_GRAVE = { openAutopsy: openAutopsy, sharedWelcome: showSharedWelcome,')
open(p, 'w', encoding='utf-8').write(s)

p = 'js/graveyard2.js'
s = open(p, encoding='utf-8').read()
old = '      return G.shareGraveCanvas(cv, "graveyard-" + f.id + ".png", f.name + ": " + f.loss + ". The lesson, in 2 minutes, on TheSmallBook.");'
assert old in s
new = ('      return G.shareGraveCanvas(cv, "graveyard-" + f.id + ".png",\n'
       '        "Read why " + f.name + " failed: " + (f.lesson || f.loss || "the fatal mistake and the lesson.") + " #graveyard",\n'
       '        "https://thesmallbook.in/graveyard/" + f.id + ".html");')
s = s.replace(old, new)
old2 = '    open(f, true, true);\n  })();'
assert old2 in s
new2 = ('    open(f, true, true);\n'
        '    setTimeout(function () { try { if (G.sharedWelcome) G.sharedWelcome(f); } catch (e) {} }, 1900);\n'
        '  })();')
s = s.replace(old2, new2, 1)
open(p, 'w', encoding='utf-8').write(s)
print('graveyard patched')
