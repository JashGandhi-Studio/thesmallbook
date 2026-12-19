import io
p = 'js/graveyard.js'
s = open(p, encoding='utf-8').read()

old = '''    var endSize = Math.round(23 * L.S);
    ctx.font = face(endSize, 900, BODY_F);
    var linkTxt = "thesmallbook.in/graveyard";
    var linkW = ctx.measureText(linkTxt).width;
    ctx.fillStyle = MUTED; ctx.font = face(endSize, 700, BODY_F);
    var endW = BOXW - linkW - 34;
    var endPick = ["THE FALL, THE FALLOUT AND THE ANTIDOTE ARE FREE",
                   "THE REST OF THIS AUTOPSY IS FREE",
                   "READ THE WHOLE STORY"]
      .filter(function (t) { return ctx.measureText(t).width <= endW; })[0];
    ctx.fillText(endPick || "", M, L.endTop + 20);
    ctx.textAlign = "right";
    ctx.fillStyle = INK; ctx.font = face(endSize, 900, BODY_F);
    ctx.fillText(linkTxt, W - M, L.endTop + 20);
    ctx.textAlign = "left";'''
new = '''    var endSize = Math.round(23 * L.S);
    var linkTxt = "thesmallbook.in/graveyard/" + f.id + ".html";
    ctx.font = face(endSize, 800, BODY_F);
    while (endSize > 15 && ctx.measureText(linkTxt).width > BOXW * 0.56) {
      endSize -= 1; ctx.font = face(endSize, 800, BODY_F);
    }
    var linkW = ctx.measureText(linkTxt).width;
    ctx.fillStyle = INK; ctx.font = face(endSize, 900, BODY_F);
    var endW = BOXW - linkW - 30;
    var whyTxt = cut(ctx, "READ WHY " + tName + " FAILED", endW);
    ctx.fillStyle = RED; ctx.fillText(whyTxt, M, L.endTop + 20);
    ctx.textAlign = "right";
    ctx.fillStyle = INK; ctx.font = face(endSize, 800, BODY_F);
    ctx.fillText(linkTxt, W - M, L.endTop + 20);
    ctx.textAlign = "left";'''
assert old in s
s = s.replace(old, new)

old2 = '''        '<div class="gvs__img"><img alt="Grave card, 1080 by 1350"></div>' +
        '<div class="gvs__row">' +'''
new2 = '''        '<div class="gvs__img"><img alt="Grave card, 1080 by 1350"></div>' +
        '<div class="gvs__link"><span data-glink></span><button class="gvs__cl" type="button" data-glinkcopy>Copy link</button></div>' +
        '<div class="gvs__row">' +'''
assert old2 in s
s = s.replace(old2, new2)
s = s.replace('1080 × 1350. Posts straight to WhatsApp, Instagram or X.', '1080 × 1350. The link opens this exact case file. A friend who is not signed in is asked to sign in first.')

old3 = '''    d.querySelector("[data-gcopy]").addEventListener("click", function () { copyShare(this); });'''
new3 = '''    d.querySelector("[data-gcopy]").addEventListener("click", function () { copyShare(this); });
    d.querySelector("[data-glinkcopy]").addEventListener("click", function () {
      var u = d.__shareUrl || ""; var b = this;
      var ok = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy link"; }, 1500); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, ok); else ok(); } catch (e) { ok(); }
    });'''
assert old3 in s
s = s.replace(old3, new3)

old4 = '''  function openShareSheet(blob, filename, text) {
    var d = buildShareSheet();
    shareBlob = blob; shareName = filename; d.__text = text;'''
new4 = '''  function openShareSheet(blob, filename, text, url) {
    var d = buildShareSheet();
    shareBlob = blob; shareName = filename; d.__text = text;
    d.__shareUrl = url || "https://thesmallbook.in/graveyard.html";
    var gl = d.querySelector("[data-glink]"); if (gl) gl.textContent = d.__shareUrl;'''
assert old4 in s
s = s.replace(old4, new4)

old5 = '''        await navigator.share({ files: [file], title: "TheSmallBook", text: (shareSheetEl && shareSheetEl.__text) || "" });'''
new5 = '''        await navigator.share({ files: [file], title: "Read why this startup failed", text: ((shareSheetEl && shareSheetEl.__text) || "") + (shareSheetEl && shareSheetEl.__shareUrl ? "\\n" + shareSheetEl.__shareUrl : "") });'''
assert old5 in s
s = s.replace(old5, new5)

old6 = '''      openShareSheet(blob, "graveyard-" + f.id + ".png",
        f.name + " · " + (f.year || "") + ". " + (f.lesson || "The lesson is free on TheSmallBook.") + " thesmallbook.in");'''
new6 = '''      var shareUrl = "https://thesmallbook.in/graveyard/" + f.id + ".html";
      openShareSheet(blob, "graveyard-" + f.id + ".png",
        "Read why " + f.name + " failed: " + (f.lesson || "the fatal mistake and the lesson.") + " #graveyard", shareUrl);'''
assert old6 in s
s = s.replace(old6, new6)

old7 = '''    if (deepF && !window.TSB_GY2) setTimeout(function () { openAutopsy(deepF); }, 600);'''
new7 = '''    if (deepF && !window.TSB_GY2) setTimeout(function () {
      openAutopsy(deepF);
      setTimeout(function () { showSharedWelcome(deepF); }, 1600);
    }, 600);'''
assert old7 in s
s = s.replace(old7, new7)

old8 = '''  /* deep-link: graveyard.html#grave=thomas-cook opens the reader */'''
new8 = '''  /* v434: a friend who opened a shared grave gets a warm welcome after reading */
  function showSharedWelcome(f) {
    try { if (localStorage.getItem("tsb_shared_welcome_v1") === "1") return; } catch (e) {}
    if (document.getElementById("tsbSharedWelcome")) return;
    var d = document.createElement("div");
    d.id = "tsbSharedWelcome";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.style.cssText = "position:fixed;inset:0;z-index:2147483500;background:rgba(22,19,15,.72);display:flex;align-items:center;justify-content:center;padding:18px;font-family:'Space Grotesk',system-ui,sans-serif";
    d.innerHTML = '<div style="width:100%;max-width:410px;background:#FBF8F1;color:#16130F;border-radius:24px;padding:24px 20px;box-shadow:0 24px 70px rgba(0,0,0,.4);text-align:center">' +
      '<div style="font-size:34px;line-height:1;margin-bottom:8px">\\U0001f44b</div>' +
      '<div style="font-size:10.5px;font-weight:800;letter-spacing:1.5px;color:#8a5a00;text-transform:uppercase">Welcome to TheSmallBook</div>' +
      '<h2 style="margin:6px 0 6px;font:500 25px/1.15 Georgia,serif">Did you enjoy the experience?</h2>' +
      '<p style="margin:0 0 14px;font-size:13.5px;line-height:1.5;color:#6E6658">You came in from a shared story about <b>' + esc(f.name) + '</b>. Now the whole library is open to you: 853 books, real lessons and audio.</p>' +
      '<div style="display:grid;gap:8px">' +
        '<button type="button" data-sw="yes" style="height:44px;border:0;border-radius:13px;background:#FFC800;color:#16130F;font:700 13.5px inherit;cursor:pointer">Yes, I loved it</button>' +
        '<button type="button" data-sw="ok" style="height:44px;border:1.5px solid #e0d8c8;border-radius:13px;background:#fff;color:#16130F;font:700 13.5px inherit;cursor:pointer">It was okay</button>' +
        '<button type="button" data-sw="no" style="height:44px;border:1.5px solid #e0d8c8;border-radius:13px;background:#fff;color:#16130F;font:700 13.5px inherit;cursor:pointer">Not yet</button>' +
      '</div>' +
      '<a href="home.html" style="display:block;margin-top:12px;font-size:13px;font-weight:700;color:#16130F">Explore the library \\u2192</a>' +
    '</div>';
    document.body.appendChild(d);
    function close(msg) {
      try { localStorage.setItem("tsb_shared_welcome_v1", "1"); } catch (e) {}
      if (msg) { try { toast(msg); } catch (e) {} }
      d.remove();
    }
    d.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sw]"); if (!b) { if (e.target === d) close(); return; }
      var v = b.getAttribute("data-sw");
      close(v === "yes" ? "\\U0001f64c Thank you! The library is yours." : v === "ok" ? "Thank you. Here is to better books." : "No problem. Read at your own pace.");
      if (v === "yes") setTimeout(function () { location.href = "home.html"; }, 700);
    });
  }

  /* deep-link: graveyard.html#grave=thomas-cook opens the reader */'''
assert old8 in s
s = s.replace(old8, new8)

old9 = '''    shareSheetEl = d;   /* v346: without this the sheet could never be closed */'''
new9 = '''    shareSheetEl = d;   /* v346: without this the sheet could never be closed */
    var stl = document.createElement("style");
    stl.textContent = "#gvShare .gvs__link{display:flex;align-items:center;gap:8px;margin:10px 0 4px;padding:9px 11px;border:1px solid rgba(22,19,15,.14);border-radius:11px;background:rgba(22,19,15,.045);font:600 11.5px/1.3 'Space Grotesk',system-ui,sans-serif;color:#16130F;word-break:break-all}#gvShare .gvs__link span{flex:1;min-width:0}#gvShare .gvs__cl{flex:none;border:0;border-radius:8px;background:#16130F;color:#FFF6D6;font:700 11px 'Space Grotesk',sans-serif;padding:7px 10px;cursor:pointer}";
    document.head.appendChild(stl);'''
assert old9 in s
s = s.replace(old9, new9)
open(p, 'w', encoding='utf-8').write(s)

p = 'js/auth.js'
s = open(p, encoding='utf-8').read()
old = '"tsb_notes_v1", "tsb_served"];'
assert old in s
s = s.replace(old, '"tsb_notes_v1", "tsb_served", "tsb_reader_name", "tsb_avatar_url", "tsb_day_acts"];')
old = '"tsb_kids_stars", "tsb_notes_v1", "tsb_served"].forEach((k) => { journey[k] = rawGet(k, null); });'
assert old in s
s = s.replace(old, '"tsb_kids_stars", "tsb_notes_v1", "tsb_served", "tsb_reader_name", "tsb_avatar_url", "tsb_day_acts"].forEach((k) => { journey[k] = rawGet(k, null); });')
old = '''      rawSet(k, st.journey[k]);
    });'''
new = '''      rawSet(k, st.journey[k]);
    });
    try { if (window.TSB_AVA && window.TSB_AVA.paint) window.TSB_AVA.paint(); } catch (eAv) {}'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'js/film.js'
s = open(p, encoding='utf-8').read()
old = '  function name() { var n = lsGet("tsb_reader_name", "");'
new = '  function seedId() { try { var _ss = lsGet("tsb_auth_session", null); var _uu = _ss && _ss.user; if (_uu && _uu.email) return String(_uu.email).toLowerCase().trim(); } catch (e) {} return name() || "r"; }\n  function name() { var n = lsGet("tsb_reader_name", "");'
assert old in s
s = s.replace(old, new, 1)
s = s.replace('var out = [], s = seed(dayKey() + cat + (name() || "r"));', 'var out = [], s = seed(dayKey() + cat + seedId());')
s = s.replace('var startQ = (day * 7 + seed(name() || "r")) % pool.length, q = pool[startQ];', 'var startQ = (day * 7 + seed(seedId())) % pool.length, q = pool[startQ];')
open(p, 'w', encoding='utf-8').write(s)
print('patched ok')
