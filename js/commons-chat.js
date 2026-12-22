/* ============================================================
   THESMALLBOOK · THE COMMONS (v434)
   Community chat for signed-in readers.
   - text, image, voice note and book recommendation messages
   - live active reader COUNT (total + per room), never names
   - reads/writes public.community_chat over Supabase REST
   - media goes to the public tsb-chat-media bucket
   - presence uses community_heartbeat() + community_active()
   - if the SQL has not been run yet, it falls back to a local
     device room and says so clearly.
   ============================================================ */
(function () {
  "use strict";
  if (window.TSB_COMMONS) return;
  var CFG = window.TSB_CONFIG || {};
  var API = (CFG.SUPABASE_URL || "").replace(/\/$/, "");
  var ANON = CFG.SUPABASE_ANON_KEY || "";
  var MEDIA_BUCKET = "tsb-chat-media";
  var ROOMS = [
    { id: "general", label: "General", hint: "Talk about anything you are reading or thinking." },
    { id: "wins", label: "Wins", hint: "Share one small win from this week." },
    { id: "questions", label: "Questions", hint: "Ask readers what they think." },
    { id: "books", label: "Book talk", hint: "What are you reading? Recommend a book." }
  ];
  var state = {
    room: "general",
    rows: [],
    pending: [],
    localMode: false,
    offline: false,
    tableReady: null,
    active: null,
    activeOff: false,
    sig: "",
    sending: false,
    loading: true,
    replyTo: null
  };
  var comp = {
    image: null,   /* { file, url } */
    voice: null,   /* { blob, url, duration, mime } */
    book: null,    /* { id, title, author, cover } */
    recording: false,
    rec: null,
    stream: null,
    chunks: [],
    recStart: 0,
    recTimer: null,
    recMime: ""
  };
  var pollTimer = null;
  var activeTimer = null;
  var booksCache = null;

  function el(id) { return document.getElementById(id); }
  function session() { try { return JSON.parse(localStorage.getItem("tsb_auth_session") || "null"); } catch (e) { return null; } }
  function me() {
    try { if (window.TSB_AUTH && TSB_AUTH.user) { var u = TSB_AUTH.user(); if (u) return u; } } catch (e) {}
    var s = session(); return s && s.user || null;
  }
  async function token() {
    try { if (window.TSB_AUTH && typeof TSB_AUTH.token === "function") { var t = await TSB_AUTH.token(); if (t) return t; } } catch (e) {}
    var s = session(); return (s && s.access_token) || ANON;
  }
  function authHeaders(tk, extra) {
    return Object.assign({ apikey: ANON, Authorization: "Bearer " + (tk || ANON) }, extra || {});
  }
  function clean(s) { return String(s == null ? "" : s).replace(/^"|"$/g, "").trim(); }
  function myName() {
    var u = me(); if (!u) return "Reader";
    try { if (window.TSB_AUTH && TSB_AUTH.displayName) { var n = TSB_AUTH.displayName(); if (n) return n; } } catch (e) {}
    var md = u.user_metadata || {};
    return md.full_name || md.name || md.username || (u.email ? String(u.email).split("@")[0] : "Reader");
  }
  function myAvatar() {
    try { if (window.TSB_AVA && typeof TSB_AVA.url === "function") { var a = clean(TSB_AVA.url()); if (a) return a; } } catch (e) {}
    try { var l = clean(localStorage.getItem("tsb_avatar_url") || ""); if (l) return l; } catch (e2) {}
    var u = me(); var md = (u && u.user_metadata) || {};
    return clean(md.avatar_url || md.picture || "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    u = clean(u);
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    if (/^blob:/i.test(u)) return u;
    if (/^data:(image|audio)\/[a-z0-9.+-]+;base64,/i.test(u)) return u;
    if (/^assets\/[A-Za-z0-9._\/-]+$/.test(u)) return u;
    return "";
  }
  function initial(name) { return String(name || "R").trim().charAt(0).toUpperCase() || "R"; }
  function timeAgo(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 45) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    var d = new Date(t);
    return d.getDate() + "/" + (d.getMonth() + 1) + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function dayKey(iso) {
    var d = new Date(iso || Date.now());
    if (isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function dayLabel(iso) {
    var k = dayKey(iso), today = dayKey(new Date().toISOString());
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yk = dayKey(y.toISOString());
    if (k === today) return "Today";
    if (k === yk) return "Yesterday";
    var d = new Date(iso);
    try { return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); }
    catch (e) { return k; }
  }
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(sec / 60) + ":" + ("0" + (sec % 60)).slice(-2);
  }
  function roomById(id) { return ROOMS.filter(function (r) { return r.id === id; })[0] || ROOMS[0]; }
  function toast(msg) {
    try {
      Array.prototype.forEach.call(document.querySelectorAll(".cchat-toast"), function (t) { if (t.parentNode) t.parentNode.removeChild(t); });
      var d = document.createElement("div");
      d.className = "cchat-toast"; d.setAttribute("role", "status"); d.textContent = msg;
      document.body.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
    } catch (e) {}
  }
  function redirectToSignIn() {
    location.href = "index.html?next=" + encodeURIComponent("commons.html");
  }

  /* ---------------- local device room (fallback only) ---------------- */
  /* v435: the room paints its last saved messages at once, keeps the draft
     safe, and lets a reader reply to a chosen person. */
  function cacheKey() { return "tsb_commons_cache_v435_" + state.room; }
  function cacheRead() { try { var v = JSON.parse(localStorage.getItem(cacheKey()) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function cacheWrite(rows) { try { localStorage.setItem(cacheKey(), JSON.stringify((rows || []).slice(-60))); } catch (e) {} }
  function draftKey() { return "tsb_commons_draft_v435_" + state.room; }
  function saveDraft() { var i = el("cchatInput"); try { if (i && i.value.trim()) localStorage.setItem(draftKey(), i.value); else localStorage.removeItem(draftKey()); } catch (e) {} }
  function restoreDraft() { var i = el("cchatInput"); if (!i) return; try { var d = localStorage.getItem(draftKey()) || ""; i.value = d; if (d) autoGrow(); updateSendState(); } catch (e) {} }
  function localKey() { return "tsb_commons_local_" + state.room; }
  function localRead() {
    try {
      var v = JSON.parse(localStorage.getItem(localKey()) || "[]") || [];
      if (!Array.isArray(v)) return [];
      return v.map(function (m) {
        if (m && m.kind === "book" && !m.book_title) m.book_title = "Book";
        return m;
      });
    } catch (e) { return []; }
  }
  function localWrite(list) { try { localStorage.setItem(localKey(), JSON.stringify(list.slice(-80))); } catch (e) { toast("This device storage is full."); } }
  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      try {
        var r = new FileReader();
        r.onload = function () { resolve(String(r.result || "")); };
        r.onerror = function () { reject(new Error("Could not read the file.")); };
        r.readAsDataURL(blob);
      } catch (e) { reject(e); }
    });
  }

  /* ---------------- load + paint ---------------- */
  async function load() {
    if (!API || !ANON) { state.localMode = true; state.loading = false; state.rows = localRead(); paintList(); paintMeta(); return; }
    if (!state.rows.length) {
      var cached = cacheRead();
      if (cached.length) { state.rows = cached; state.loading = false; paintList(true); paintMeta(); }
    }
    try {
      var tk = await token();
      var res = await fetch(API + "/rest/v1/community_chat?select=*&room=eq." + encodeURIComponent(state.room) + "&order=created_at.desc&limit=80", {
        headers: authHeaders(tk)
      });
      if (res.status === 404) {
        state.tableReady = false;
        state.localMode = true;
        state.offline = false;
        state.rows = localRead();
      } else {
        if (!res.ok) throw new Error("status " + res.status);
        var data = await res.json();
        if (!Array.isArray(data)) data = [];
        data.reverse();
        state.tableReady = true;
        state.localMode = false;
        state.offline = false;
        state.rows = data;
        cacheWrite(data);
      }
    } catch (e) {
      if (state.tableReady === false || !state.rows.length) {
        state.localMode = true;
        state.rows = localRead();
      } else {
        state.offline = true;
      }
    }
    state.loading = false;
    paintList();
    paintMeta();
  }

  function paintMeta() {
    var banner = el("cchatBanner");
    if (banner) {
      if (state.localMode) {
        banner.hidden = false;
        banner.textContent = "Local room mode: the shared chat table is not open yet, so these messages stay on this device. Run supabase/sql/UPDATE-v434-COMMUNITY-CHAT.sql in Supabase to open it to everyone.";
      } else if (state.offline) {
        banner.hidden = false;
        banner.textContent = "Connection lost. Your messages are kept, and the room will refresh by itself.";
      } else { banner.hidden = true; banner.textContent = ""; }
    }
    var r = roomById(state.room);
    var title = el("cchatRoomTitle"); if (title) title.textContent = "#" + r.label;
    var hint = el("cchatHint"); if (hint) hint.textContent = r.hint;
    renderServer();
    renderRooms();
    renderMe();
    renderComposer();
  }

  function renderServer() {
    var dot = el("cchatDot"), count = el("cchatServerCount"), label = el("cchatServerLabel"), roomLine = el("cchatServerRoom");
    if (!dot) return;
    if (state.localMode) {
      dot.className = "cchat-dot cchat-dot--off";
      count.textContent = "—";
      label.textContent = "offline room";
      roomLine.textContent = "Shared chat is not open yet.";
      return;
    }
    if (state.activeOff || !state.active) {
      dot.className = "cchat-dot cchat-dot--off";
      count.textContent = state.activeOff ? "—" : "…";
      label.textContent = state.activeOff ? "active count needs the SQL setup" : "connecting…";
      roomLine.textContent = "";
      return;
    }
    var total = Number(state.active.total || 0);
    var inRoom = Number((state.active.rooms || {})[state.room] || 0);
    dot.className = "cchat-dot";
    count.textContent = String(total);
    label.textContent = total === 1 ? "reader here now" : "readers here now";
    roomLine.innerHTML = "<b>" + inRoom + "</b> in #" + esc(roomById(state.room).label) + " right now";
  }

  function renderRooms() {
    var tabs = el("cchatRooms");
    if (!tabs) return;
    var counts = (state.active && state.active.rooms) || {};
    tabs.innerHTML = ROOMS.map(function (r) {
      var n = (!state.localMode && state.active) ? Number(counts[r.id] || 0) : 0;
      return '<button type="button" class="cchat-chip' + (r.id === state.room ? " on" : "") + '" data-room="' + r.id + '" role="tab" aria-selected="' + (r.id === state.room ? "true" : "false") + '">' +
        "<span>#" + esc(r.label) + "</span>" +
        '<span class="cchat-chip__n">' + (n > 0 ? n : "") + "</span></button>";
    }).join("");
  }

  function renderMe() {
    var who = el("cchatMe");
    if (!who) return;
    var av = myAvatar();
    var avHtml = safeUrl(av) ? '<img src="' + esc(safeUrl(av)) + '" alt="">' : "<span>" + esc(initial(myName())) + "</span>";
    who.innerHTML = '<div class="cchat-av" data-tsb-av>' + avHtml + '</div><span>Chatting as <b>' + esc(myName()) + '</b></span><a href="profile.html?id=me">Profile</a>';
    try { if (window.TSB_AVA && TSB_AVA.paint) TSB_AVA.paint(); } catch (e) {}
  }

  function bookCard(m) {
    var id = String(m.book_id || "");
    if (!/^[a-z0-9-]{1,80}$/i.test(id)) return "";
    var cover = safeUrl("assets/covers/" + id + ".jpg");
    var title = m.book_title || "Book";
    var author = m.book_author || "TheSmallBook";
    return '<a class="cchat-book" href="book.html?id=' + encodeURIComponent(id) + '">' +
      (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">' : "") +
      '<span><em>Book pick</em><b>' + esc(title) + "</b><small>" + esc(author) + "</small><u>Open book →</u></span></a>";
  }

  var findCache = null, findTimer = 0;
  /* v435: public identity only. Link by @username when known, never show the
     internal account ID. */
  function personFor(id) {
    if (!id || !findCache) return null;
    for (var i = 0; i < findCache.length; i++) if (String(findCache[i].id) === String(id)) return findCache[i];
    return null;
  }
  function profileHref(id) {
    var p = personFor(id);
    var h = p && p.username ? String(p.username).replace(/^@/, "") : "";
    return "profile.html?id=" + encodeURIComponent(h ? "@" + h : id);
  }
  /* v436: like a message. The heart is a personal reaction kept on this device. */
  var LIKE_KEY = "tsb_cchat_likes_v1";
  function likesMap() {
    try { var o = JSON.parse(localStorage.getItem(LIKE_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; }
  }
  function isLiked(id) { return !!(id && likesMap()[id]); }
  function setLiked(id, on) {
    if (!id) return;
    var m = likesMap();
    if (on) m[id] = 1; else delete m[id];
    try { localStorage.setItem(LIKE_KEY, JSON.stringify(m)); } catch (e) {}
  }
  var LIKE_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"></path></svg>';

  function msgHtml(m, mine) {
    var kind = m.kind || "text";
    var isPending = String(m.id || "").indexOf("tmp-") === 0;
    var avSrc = safeUrl(m.avatar);
    var bodyHtml = "";
    var imgUrl = safeUrl(m.media_url) || safeUrl(m._preview);
    if (kind === "image" && imgUrl) {
      bodyHtml += '<button type="button" class="cchat-imgbtn" data-full="' + esc(imgUrl) + '" aria-label="Open shared image"><img class="cchat-img" src="' + esc(imgUrl) + '" alt="Shared image" loading="lazy"></button>';
    }
    if (kind === "voice" && imgUrl) {
      bodyHtml += '<div class="cchat-voice"><audio controls preload="metadata" src="' + esc(imgUrl) + '"></audio>' + (Number(m.duration) > 0 ? '<span class="cchat-dur">' + esc(fmtDur(m.duration)) + "</span>" : "") + "</div>";
    }
    if (kind === "book" && m.book_id) bodyHtml += bookCard(m);
    if (m.body) bodyHtml += "<p>" + esc(m.body) + "</p>";
    var replyBtn = (!isPending && m.user_id) ? '<button type="button" class="cchat-replybtn" data-reply="' + esc(m.id || "") + '" aria-label="Reply to ' + esc(m.name || "Reader") + '">Reply</button>' : "";
    var likeId = String(m.id || "");
    var liked = !isPending && isLiked(likeId);
    var likeBtn = (!isPending && likeId) ? '<button type="button" class="cchat-likebtn' + (liked ? " is-liked" : "") + '" data-like="' + esc(likeId) + '" aria-pressed="' + (liked ? "true" : "false") + '" aria-label="' + (liked ? "Remove like" : "Like this message") + '">' + LIKE_SVG + '<span>' + (liked ? "Liked" : "Like") + "</span></button>" : "";
    var pp = personFor(m.user_id);
    var phref = m.user_id ? profileHref(m.user_id) : "";
    var uname = pp && pp.username ? "@" + String(pp.username).replace(/^@/, "") : "";
    return '<div class="cchat-msg' + (mine ? " cchat-msg--mine" : "") + (isPending ? " cchat-msg--pending" : "") + '" data-id="' + esc(m.id || "") + '">' +
      (m.user_id ? '<a class="cchat-av" data-tsb-av href="' + esc(phref) + '" title="Open profile">' : '<div class="cchat-av" data-tsb-av>') + (avSrc ? '<img src="' + esc(avSrc) + '" alt="">' : "<span>" + esc(initial(m.name)) + "</span>") + (m.user_id ? "</a>" : "</div>") +
      '<div class="cchat-bub"><div class="cchat-meta">' + (m.user_id ? '<a href="' + esc(phref) + '" style="color:inherit;text-decoration:none"><b>' + esc(m.name || "Reader") + "</b>" + (uname ? ' <span style="font-weight:500;opacity:.62;font-size:10.5px">' + esc(uname) + "</span>" : "") + "</a>" : "<b>" + esc(m.name || "Reader") + "</b>") + (mine ? " · you" : "") + "<i>" + esc(isPending ? "sending…" : timeAgo(m.created_at)) + "</i></div>" +
      bodyHtml +
      (mine && !isPending ? '<button type="button" class="cchat-del" data-del="' + esc(m.id) + '" aria-label="Delete message">Delete</button>' : "") +
      likeBtn +
      replyBtn +
      "</div></div>";
  }

  function playingAudio() {
    var out = [];
    var list = el("cchatList");
    if (!list) return out;
    Array.prototype.forEach.call(list.querySelectorAll("audio"), function (a) {
      if (!a.paused && !a.ended) out.push({ src: a.getAttribute("src") || "", t: a.currentTime || 0 });
    });
    return out;
  }

  function paintList(forceBottom) {
    var list = el("cchatList");
    if (!list) return;
    var nearBottom = forceBottom === true || (list.scrollHeight - list.scrollTop - list.clientHeight < 130);
    var wasPlaying = playingAudio();
    var all = state.rows.concat(state.pending);
    var uid = (me() || {}).id;
    var html = "";
    if (!all.length) {
      html = '<div class="cchat-empty"><b>' + (state.loading ? "Opening the room…" : "The room is quiet.") + "</b><span>" + (state.localMode ? "The shared server is not connected yet. You can still try messages on this device." : "Be the first to say hello, share a photo or recommend a book.") + "</span></div>";
    } else {
      var lastDay = "";
      html = all.map(function (m) {
        var day = dayKey(m.created_at);
        var sep = "";
        if (day && day !== lastDay) {
          lastDay = day;
          sep = '<div class="cchat-day">' + esc(dayLabel(m.created_at)) + "</div>";
        }
        var mine = m._mine === true || (uid && m.user_id === uid);
        return sep + msgHtml(m, mine);
      }).join("");
    }
    var sig = all.map(function (m) { return (m.id || "") + "|" + (m.kind || "") + "|" + (m.body || "") + "|" + (m.media_url || m._preview || "") + "|" + (m.book_id || "") + "|" + (m.created_at || ""); }).join("~") + "|" + (state.localMode ? "L" : state.offline ? "O" : "R") + "|" + state.loading;
    if (sig !== state.sig) {
      state.sig = sig;
      list.innerHTML = html;
      if (wasPlaying.length) {
        Array.prototype.forEach.call(list.querySelectorAll("audio"), function (a) {
          var src = a.getAttribute("src") || "";
          var rec = wasPlaying.filter(function (p) { return p.src === src; })[0];
          if (rec) { try { a.currentTime = rec.t; var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
        });
      }
      if (nearBottom) list.scrollTop = list.scrollHeight;
      var jump = el("cchatJump");
      if (jump) jump.hidden = nearBottom || all.length === 0;
    } else if (forceBottom) {
      list.scrollTop = list.scrollHeight;
    }
    var count = el("cchatCount");
    if (count) count.textContent = state.rows.length + (state.rows.length === 1 ? " message" : " messages");
  }

  /* ---------------- presence (count only) ---------------- */
  async function heartbeat() {
    if (state.localMode || state.activeOff || !API || !ANON) return;
    if (!me()) return;
    try {
      var tk = await token();
      var res = await fetch(API + "/rest/v1/rpc/community_heartbeat", {
        method: "POST", headers: authHeaders(tk, { "Content-Type": "application/json" }),
        body: JSON.stringify({ p_room: state.room })
      });
      if (res.status === 404) state.activeOff = true;
    } catch (e) {}
  }
  async function refreshActive() {
    if (state.localMode || state.activeOff || !API || !ANON || !me()) { state.active = null; renderServer(); renderRooms(); return; }
    try {
      var tk = await token();
      var res = await fetch(API + "/rest/v1/rpc/community_active", {
        method: "POST", headers: authHeaders(tk, { "Content-Type": "application/json" }),
        body: "{}"
      });
      if (res.status === 404) { state.activeOff = true; state.active = null; renderServer(); renderRooms(); return; }
      if (!res.ok) throw new Error("status " + res.status);
      var j = await res.json();
      if (typeof j === "string") j = JSON.parse(j);
      if (!j || typeof j !== "object") throw new Error("bad");
      state.active = { total: Number(j.total || 0), rooms: j.rooms && typeof j.rooms === "object" ? j.rooms : {} };
    } catch (e) { state.active = null; }
    renderServer(); renderRooms();
  }
  function presenceTick() {
    if (document.visibilityState === "hidden") return;
    heartbeat().then(refreshActive);
  }

  /* ---------------- media upload ---------------- */
  function extFor(type, kind) {
    type = String(type || "").toLowerCase();
    if (type.indexOf("image/png") === 0) return "png";
    if (type.indexOf("image/webp") === 0) return "webp";
    if (type.indexOf("image/gif") === 0) return "gif";
    if (type.indexOf("image/jpeg") === 0) return "jpg";
    if (type.indexOf("audio/mp4") === 0 || type.indexOf("audio/m4a") === 0 || type.indexOf("audio/x-m4a") === 0) return "m4a";
    if (type.indexOf("audio/ogg") === 0) return "ogg";
    if (type.indexOf("audio/mpeg") === 0) return "mp3";
    if (type.indexOf("audio/wav") === 0) return "wav";
    return kind === "image" ? "jpg" : "webm";
  }
  async function uploadMedia(blob, kind) {
    if (!blob || !blob.size) throw new Error("The file is empty.");
    var u = me(); if (!u) throw new Error("Sign in again.");
    var tk = await token();
    var type = String(blob.type || (kind === "image" ? "image/jpeg" : "audio/webm")).split(";")[0].trim().toLowerCase();
    var ext = extFor(type, kind);
    var path = u.id + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    var res = await fetch(API + "/storage/v1/object/" + MEDIA_BUCKET + "/" + path, {
      method: "POST",
      headers: authHeaders(tk, { "Content-Type": type, "x-upsert": "false" }),
      body: blob
    });
    if (!res.ok) {
      var det = "";
      try { var j = await res.json(); det = (j && (j.message || j.error)) || ""; } catch (e) {}
      if (res.status === 404 || /bucket/i.test(det)) throw new Error("Media storage is not set up yet. Run UPDATE-v434-COMMUNITY-CHAT.sql.");
      if (res.status === 413) throw new Error("That file is too large. Keep it under 10 MB.");
      throw new Error(det || ("Upload failed (" + res.status + ")."));
    }
    return { url: API + "/storage/v1/object/public/" + MEDIA_BUCKET + "/" + path, path: path };
  }

  /* ---------------- send ---------------- */
  function updateSendState() {
    var btn = el("cchatSend"), input = el("cchatInput");
    if (!btn || !input) return;
    var has = !!String(input.value || "").trim() || !!comp.image || !!comp.voice || !!comp.book;
    btn.disabled = !has || state.sending || comp.recording;
    btn.textContent = state.sending ? "Sending…" : (comp.recording ? "Recording" : "Send");
  }

  async function send() {
    if (state.sending || comp.recording) return false;
    var input = el("cchatInput");
    var text = String((input && input.value) || "").trim().slice(0, 600);
    var snap = { text: text, image: comp.image, voice: comp.voice, book: comp.book, replyTo: state.replyTo };
    if (!text && !snap.image && !snap.voice && !snap.book) return false;
    var u = me();
    if (!u) { redirectToSignIn(); return false; }
    if (snap.replyTo && snap.replyTo.name) {
      var rp = "@" + String(snap.replyTo.name).replace(/^@/, "") + " ";
      if (text.indexOf(rp) !== 0) text = (rp + text).trim();
    }
    state.replyTo = null;
    renderComposer();
    state.sending = true;
    updateSendState();
    if (input) { input.value = ""; autoGrow(); }

    var tempId = "tmp-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    var base = {
      id: tempId, _mine: true, created_at: new Date().toISOString(),
      user_id: u.id, name: myName(), avatar: myAvatar(), room: state.room,
      body: text, kind: "text", media_url: "", duration: null,
      book_id: null, book_title: null, book_author: null
    };
    if (snap.book) {
      base.kind = "book";
      base.book_id = snap.book.id; base.book_title = snap.book.title; base.book_author = snap.book.author || "";
    } else if (snap.image) {
      base.kind = "image"; base._preview = snap.image.url;
    } else if (snap.voice) {
      base.kind = "voice"; base._preview = snap.voice.url; base.duration = snap.voice.duration;
    }
    comp.image = null; comp.voice = null; comp.book = null;
    renderComposer();
    state.pending.push(base);
    paintList(true);

    function restore() {
      if (input && !input.value.trim()) { input.value = snap.text; autoGrow(); saveDraft(); }
      if (!comp.image && !comp.voice && !comp.book) {
        comp.image = snap.image; comp.voice = snap.voice; comp.book = snap.book;
      }
      state.replyTo = snap.replyTo || null;
      renderComposer();
    }
    function dropTemp() { state.pending = state.pending.filter(function (m) { return m.id !== tempId; }); }

    try {
      var payload = {
        user_id: u.id, name: base.name, avatar: base.avatar, room: state.room,
        body: text, kind: base.kind,
        media_url: "", media_path: "", duration: null,
        book_id: null, book_title: null, book_author: null
      };
      if (base.kind === "book") { payload.book_id = base.book_id; payload.book_title = base.book_title; payload.book_author = base.book_author; }

      if (state.localMode) {
        if (base.kind === "image") {
          if (snap.image.file.size > 250 * 1024) throw new Error("This image is too large for the offline room. It will work online once the SQL setup is run.");
          payload.media_url = await blobToDataURL(snap.image.file);
        } else if (base.kind === "voice") {
          if (snap.voice.blob.size > 250 * 1024) throw new Error("This voice note is too large for the offline room. It will work online once the SQL setup is run.");
          payload.media_url = await blobToDataURL(snap.voice.blob);
        }
        var rowLocal = Object.assign({ id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5), created_at: new Date().toISOString() }, payload);
        var list = localRead(); list.push(rowLocal); localWrite(list);
        dropTemp();
        if (state.room === payload.room) state.rows = localRead();
        paintList(true);
        state.sending = false; updateSendState();
        return true;
      }

      if (base.kind === "image") {
        var upI = await uploadMedia(snap.image.file, "image");
        payload.media_url = upI.url; payload.media_path = upI.path;
      } else if (base.kind === "voice") {
        var upV = await uploadMedia(snap.voice.blob, "voice");
        payload.media_url = upV.url; payload.media_path = upV.path; payload.duration = Math.round(Number(snap.voice.duration) || 1);
      }

      var tk = await token();
      var res = await fetch(API + "/rest/v1/community_chat?select=*", {
        method: "POST",
        headers: authHeaders(tk, { "Content-Type": "application/json", Prefer: "return=representation" }),
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        var det = "";
        try { var j = await res.json(); det = (j && (j.message || j.hint)) || ""; } catch (e) {}
        if (res.status === 404) { state.tableReady = false; state.localMode = true; throw new Error("The shared chat table is not set up yet. Run UPDATE-v434-COMMUNITY-CHAT.sql."); }
        throw new Error(det || ("Message failed (" + res.status + ")."));
      }
      var row = await res.json();
      if (Array.isArray(row)) row = row[0];
      dropTemp();
      if (row && row.id) {
        if (row.room === state.room && !state.rows.some(function (r) { return r.id === row.id; })) state.rows.push(row);
      }
      paintList(true);
      paintMeta();
      state.sending = false; updateSendState();
      return true;
    } catch (e) {
      dropTemp();
      restore();
      paintList();
      state.sending = false; updateSendState();
      toast((e && e.message) ? e.message : "Could not send. Try again.");
      return false;
    }
  }

  async function del(id) {
    if (!id) return;
    if (state.localMode || String(id).indexOf("local-") === 0) {
      localWrite(localRead().filter(function (m) { return m.id !== id; }));
      state.rows = localRead(); paintList(); paintMeta(); return;
    }
    state.rows = state.rows.filter(function (m) { return m.id !== id; });
    paintList(); paintMeta();
    try {
      var tk = await token();
      var res = await fetch(API + "/rest/v1/community_chat?id=eq." + encodeURIComponent(id), { method: "DELETE", headers: authHeaders(tk) });
      if (!res.ok) throw new Error("status " + res.status);
    } catch (e) { toast("Could not delete on the server. It will come back on refresh."); }
    load();
  }

  /* ---------------- composer UI ---------------- */
  function autoGrow() {
    var input = el("cchatInput");
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(120, Math.max(44, input.scrollHeight)) + "px";
  }
  function renderReplyBar() {
    var bar = el("cchatReplyBar");
    if (!bar) return;
    if (!state.replyTo) { bar.hidden = true; bar.innerHTML = ""; return; }
    bar.hidden = false;
    bar.innerHTML = '<span class="cchat-replybar__who">Replying to <b>' + esc(state.replyTo.name || "Reader") + '</b></span>' +
      '<span class="cchat-replybar__prev">' + esc(String(state.replyTo.prev || "").slice(0, 90)) + '</span>' +
      '<button type="button" class="cchat-x" id="cchatReplyX" aria-label="Cancel reply">✕</button>';
  }
  function renderComposer() {
    renderReplyBar();
    var box = el("cchatAttach");
    if (box) {
      var parts = [];
      if (comp.recording) {
        parts.push('<span class="cchat-rec"><i></i><span id="cchatRecTime">0:00</span><span style="font-weight:600;opacity:.75">up to 5 min</span><button type="button" class="rec-stop" data-rec="stop">Stop</button><button type="button" class="rec-cancel" data-rec="cancel">Cancel</button></span>');
      } else {
        if (comp.image) {
          parts.push('<span class="cchat-chipfile"><img src="' + esc(comp.image.url) + '" alt=""><span><b>Image ready</b><br><small>Add a note or just send</small></span><button type="button" class="cchat-x" data-remove="image" aria-label="Remove image">✕</button></span>');
        }
        if (comp.voice) {
          parts.push('<span class="cchat-chipfile"><audio controls preload="metadata" src="' + esc(comp.voice.url) + '"></audio><span><b>Voice note</b><br><small>' + esc(fmtDur(comp.voice.duration)) + '</small></span><button type="button" class="cchat-x" data-remove="voice" aria-label="Remove voice note">✕</button></span>');
        }
        if (comp.book) {
          parts.push('<span class="cchat-chipfile"><img src="' + esc(safeUrl("assets/covers/" + comp.book.id + ".jpg")) + '" alt=""><span><b>' + esc(comp.book.title) + '</b><br><small>Book recommendation</small></span><button type="button" class="cchat-x" data-remove="book" aria-label="Remove book">✕</button></span>');
        }
      }
      box.classList.toggle("on", parts.length > 0);
      box.innerHTML = parts.join("");
    }
    var mic = el("cchatMicBtn");
    if (mic) mic.classList.toggle("rec", comp.recording);
    var input = el("cchatInput");
    if (input && !comp.recording) {
      input.placeholder = comp.book ? "Add a note with this book (optional)…" : comp.image ? "Add a caption (optional)…" : comp.voice ? "Add a caption (optional)…" : "Message the room…";
    }
    updateSendState();
  }
  function clearMedia(kind) {
    if (kind === "image" && comp.image) { try { window.URL.revokeObjectURL(comp.image.url); } catch (e) {} comp.image = null; }
    if (kind === "voice" && comp.voice) { try { window.URL.revokeObjectURL(comp.voice.url); } catch (e) {} comp.voice = null; }
    if (kind === "book") comp.book = null;
    renderComposer();
  }

  /* ---------------- voice recording ---------------- */
  function recTick() {
    var t = el("cchatRecTime");
    if (t) t.textContent = fmtDur((Date.now() - comp.recStart) / 1000);
  }
  async function startRec() {
    if (comp.recording) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast("Voice notes are not supported on this browser.");
      return;
    }
    try {
      comp.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      toast("Allow microphone access to send a voice note.");
      return;
    }
    var cands = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    var mime = "";
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; } } catch (e) {}
    }
    try {
      comp.chunks = [];
      comp.recMime = mime;
      comp.rec = mime ? new MediaRecorder(comp.stream, { mimeType: mime }) : new MediaRecorder(comp.stream);
      comp.rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) comp.chunks.push(ev.data); };
      comp.rec.onstop = function () { finishRec(); };
      comp.rec.onerror = function () { toast("Recording failed. Try again."); cancelRec(); };
      comp.rec.start();
      comp.recording = true;
      comp.recStart = Date.now();
      clearInterval(comp.recTimer);
      comp.recTimer = setInterval(function () {
        recTick();
        if (Date.now() - comp.recStart > 300000) stopRec();
      }, 200);
      renderComposer();
      recTick();
    } catch (e) {
      try { comp.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
      toast("Could not start recording.");
    }
  }
  function stopRec() {
    if (!comp.recording || !comp.rec) return;
    try { if (comp.rec.state !== "inactive") comp.rec.stop(); } catch (e) { finishRec(); }
  }
  function finishRec() {
    clearInterval(comp.recTimer);
    var stream = comp.stream; comp.stream = null;
    if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    if (!comp.recording) { comp.rec = null; return; }
    comp.recording = false;
    comp.rec = null;
    var dur = Math.max(1, Math.round((Date.now() - comp.recStart) / 1000));
    var type = String(comp.recMime || "audio/webm").split(";")[0];
    var blob = new Blob(comp.chunks, { type: type });
    comp.chunks = [];
    if (!blob.size || blob.size < 250) {
      toast("That recording was too short. Hold the mic a little longer.");
      renderComposer();
      return;
    }
    if (comp.image) clearMedia("image");
    if (comp.book) clearMedia("book");
    comp.voice = { blob: blob, url: window.URL.createObjectURL(blob), duration: dur, mime: type };
    renderComposer();
  }
  function cancelRec() {
    clearInterval(comp.recTimer);
    comp.recording = false;
    if (comp.rec) { try { comp.rec.onstop = null; if (comp.rec.state !== "inactive") comp.rec.stop(); } catch (e) {} }
    comp.rec = null;
    if (comp.stream) { try { comp.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {} comp.stream = null; }
    comp.chunks = [];
    renderComposer();
  }

  /* ---------------- book picker ---------------- */
  function ensureBooks(cb, fail) {
    if (booksCache) return cb(booksCache);
    if (window.__tsbBooksPromise) {
      window.__tsbBooksPromise.then(function (list) { booksCache = list; cb(list); }).catch(function () { fail(); });
      return;
    }
    window.__tsbBooksPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "js/data.js?v=436";
      s.onload = function () {
        try {
          var list = (typeof BOOKS !== "undefined" && Array.isArray(BOOKS)) ? BOOKS : ((window.BOOKS && Array.isArray(window.BOOKS)) ? window.BOOKS : []);
          resolve(list);
        } catch (e) { resolve([]); }
      };
      s.onerror = function () { reject(new Error("Book list did not load.")); };
      document.head.appendChild(s);
    });
    window.__tsbBooksPromise.then(function (list) { booksCache = list; cb(list); }).catch(function () { fail(); });
  }
  function renderBookList(list, q) {
    var box = el("cchatBookList");
    if (!box) return;
    q = String(q || "").trim().toLowerCase();
    var out = [];
    if (q) {
      var STOP = { concise: 1, brief: 1, summary: 1, short: 1, big: 1, small: 1, long: 1, full: 1, complete: 1, edition: 1, version: 1, book: 1, notes: 1, guide: 1, overview: 1, analysis: 1, review: 1, the: 1, a: 1, an: 1, and: 1 };
      var raw = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
      var words = raw.filter(function (w) { return !STOP[w]; });
      if (!words.length) words = raw;
      for (var i = 0; i < list.length && out.length < 40; i++) {
        var b = list[i];
        var hay = ((b.title || "") + " " + (b.author || "") + " " + (b.category || "")).toLowerCase();
        if (words.every(function (w) { return hay.indexOf(w) >= 0; })) out.push(b);
      }
    } else {
      out = list.slice(0, 30);
    }
    if (!out.length) {
      box.innerHTML = '<div class="cchat-empty" style="padding:20px 8px"><b>No book found.</b><span>Try a shorter title or author name.</span></div>';
      return;
    }
    box.innerHTML = out.map(function (b) {
      var cover = safeUrl(b.cover) || safeUrl("assets/covers/" + b.id + ".jpg");
      return '<button type="button" class="cchat-bookrow" data-book="' + esc(b.id) + '">' +
        (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">' : "") +
        "<span><b>" + esc(b.title || "Book") + "</b><small>" + esc((b.author || "TheSmallBook") + (b.category ? " · " + b.category : "")) + "</small></span></button>";
    }).join("");
  }
  var pickerBooks = [];
  function openBookPicker() {
    var sheet = el("cchatBookSheet");
    if (!sheet) return;
    sheet.hidden = false;
    var search = el("cchatBookSearch");
    if (search) { search.value = ""; }
    var box = el("cchatBookList");
    if (box) box.innerHTML = '<div class="cchat-empty" style="padding:20px 8px"><b>Loading books…</b></div>';
    setTimeout(function () { if (search) { try { search.focus(); } catch (e) {} } }, 60);
    ensureBooks(function (list) {
      pickerBooks = list;
      renderBookList(list, "");
    }, function () {
      if (box) box.innerHTML = '<div class="cchat-empty" style="padding:20px 8px"><b>The book list did not load.</b><span>Check your connection and try again.</span></div>';
    });
  }
  function closeBookPicker() { var sheet = el("cchatBookSheet"); if (sheet) sheet.hidden = true; }

  /* ---------------- events + boot ---------------- */
  function bind() {
    var tabs = el("cchatRooms");
    if (tabs) tabs.addEventListener("click", function (e) {
      var b = e.target.closest("[data-room]");
      if (!b) return;
      var next = b.getAttribute("data-room");
      if (!next || next === state.room) return;
      saveDraft();
      state.room = next;
      state.rows = [];
      state.pending = [];
      state.replyTo = null;
      state.sig = "";
      state.loading = true;
      var inpR = el("cchatInput"); if (inpR) inpR.value = "";
      restoreDraft();
      renderComposer();
      try { if (history.replaceState) history.replaceState(null, "", "commons.html?room=" + encodeURIComponent(next)); } catch (eR) {}
      paintMeta();
      paintList();
      load();
      heartbeat().then(refreshActive);
    });

    var form = el("cchatForm"), input = el("cchatInput");
    if (form && input) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        send().then(function () { if (input) input.focus(); });
      });
      input.addEventListener("input", function () { autoGrow(); updateSendState(); saveDraft(); });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (!state.sending && !comp.recording && !el("cchatSend").disabled) send().then(function () { try { input.focus(); } catch (e2) {} });
        }
      });
    }

    var imgBtn = el("cchatImageBtn"), file = el("cchatFile");
    if (imgBtn && file) {
      imgBtn.addEventListener("click", function () { if (comp.recording) { toast("Stop the voice note first."); return; } file.click(); });
      file.addEventListener("change", function () {
        var f = file.files && file.files[0];
        file.value = "";
        if (!f) return;
        if (!/^image\/(jpeg|png|webp|gif)$/i.test(f.type || "")) { toast("Use a JPG, PNG, WEBP or GIF image."); return; }
        if (f.size > 8 * 1024 * 1024) { toast("That image is over 8 MB. Pick a smaller one."); return; }
        if (comp.voice) clearMedia("voice");
        if (comp.book) clearMedia("book");
        if (comp.image) { try { window.URL.revokeObjectURL(comp.image.url); } catch (e) {} }
        comp.image = { file: f, url: window.URL.createObjectURL(f) };
        renderComposer();
        if (input) { try { input.focus(); } catch (e2) {} }
      });
    }

    var micBtn = el("cchatMicBtn");
    if (micBtn) micBtn.addEventListener("click", function () {
      if (comp.recording) stopRec(); else startRec();
    });

    var bookBtn = el("cchatBookBtn");
    if (bookBtn) bookBtn.addEventListener("click", function () { if (comp.recording) { toast("Stop the voice note first."); return; } openBookPicker(); });
    var sheet = el("cchatBookSheet");
    if (sheet) sheet.addEventListener("click", function (e) {
      if (e.target === sheet) closeBookPicker();
    });
    var closeB = el("cchatBookClose");
    if (closeB) closeB.addEventListener("click", closeBookPicker);
    var search = el("cchatBookSearch");
    if (search) search.addEventListener("input", function () { renderBookList(pickerBooks, search.value); });
    var bookList = el("cchatBookList");
    if (bookList) bookList.addEventListener("click", function (e) {
      var b = e.target.closest("[data-book]");
      if (!b) return;
      var id = b.getAttribute("data-book");
      var bk = pickerBooks.filter(function (x) { return x.id === id; })[0];
      if (!bk) return;
      if (comp.image) clearMedia("image");
      if (comp.voice) clearMedia("voice");
      comp.book = { id: bk.id, title: bk.title || "Book", author: bk.author || "TheSmallBook", cover: bk.cover || "" };
      closeBookPicker();
      renderComposer();
      if (input) { try { input.focus(); } catch (e) {} }
    });

    var attach = el("cchatAttach");
    if (attach) attach.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-remove]");
      if (rm) { clearMedia(rm.getAttribute("data-remove")); return; }
      var rc = e.target.closest("[data-rec]");
      if (rc) {
        if (rc.getAttribute("data-rec") === "stop") stopRec(); else cancelRec();
      }
    });

    var list = el("cchatList");
    if (list) {
      list.addEventListener("click", function (e) {
        var d = e.target.closest("[data-del]");
        if (d) { del(d.getAttribute("data-del")); return; }
        var lk = e.target.closest("[data-like]");
        if (lk) {
          var lid = lk.getAttribute("data-like");
          var on = !lk.classList.contains("is-liked");
          setLiked(lid, on);
          lk.classList.toggle("is-liked", on);
          lk.setAttribute("aria-pressed", on ? "true" : "false");
          lk.setAttribute("aria-label", on ? "Remove like" : "Like this message");
          var lbl = lk.querySelector("span");
          if (lbl) lbl.textContent = on ? "Liked" : "Like";
          try { if (navigator.vibrate) navigator.vibrate(8); } catch (e0) {}
          return;
        }
        var rpBtn = e.target.closest("[data-reply]");
        if (rpBtn) {
          var rid = rpBtn.getAttribute("data-reply");
          var allRows = state.rows.concat(state.pending);
          var src = null;
          for (var ri = 0; ri < allRows.length; ri++) { if (allRows[ri].id === rid) { src = allRows[ri]; break; } }
          if (src) {
            state.replyTo = { id: src.user_id || src.id, name: src.name || "Reader", prev: src.body || (src.kind === "book" ? (src.book_title || "Book") : (src.kind === "voice" ? "Voice note" : "Photo")) };
            renderComposer();
            if (input) { try { input.focus(); } catch (eF) {} }
          }
          return;
        }
        if (e.target.closest("#cchatReplyX")) { state.replyTo = null; renderComposer(); return; }
        var im = e.target.closest("[data-full]");
        if (im) {
          var lb = el("cchatLightbox"), img = el("cchatLightboxImg");
          if (lb && img) { img.src = im.getAttribute("data-full"); lb.hidden = false; }
        }
      });
      list.addEventListener("scroll", function () {
        if (list.scrollHeight - list.scrollTop - list.clientHeight < 130) {
          var jump = el("cchatJump"); if (jump) jump.hidden = true;
        }
      }, { passive: true });
    }
    var jump = el("cchatJump");
    if (jump) jump.addEventListener("click", function () { if (list) list.scrollTop = list.scrollHeight; jump.hidden = true; });
    var lb = el("cchatLightbox");
    if (lb) lb.addEventListener("click", function () { lb.hidden = true; });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (lb && !lb.hidden) lb.hidden = true;
        if (sheet && !sheet.hidden) closeBookPicker();
      }
    });
    var findIn = el("cchatFindQ");
    if (findIn) findIn.addEventListener("input", function () {
      clearTimeout(findTimer);
      var qv = findIn.value;
      findTimer = setTimeout(function () { paintFinders(qv); }, 180);
    });
    window.addEventListener("tsb-avatar", renderMe);
    window.addEventListener("tsb:auth", function () { renderMe(); load(); });
    window.addEventListener("focus", function () { load(); refreshActive(); });
    window.addEventListener("pagehide", function () { if (comp.recording) cancelRec(); });
  }

  function paintFinders(q) {
    var box = el("cchatFindList");
    if (!box) return;
    q = String(q || "").trim().toLowerCase().replace(/^@/, "");
    if (!q) { box.innerHTML = '<p class="cchat-find__hint">Type a reader name or @username to find them.</p>'; return; }
    if (!window.TSB_COMMUNITY || !TSB_COMMUNITY.allPeople) { box.innerHTML = '<p class="cchat-find__hint">Reader search is not ready yet.</p>'; return; }
    function run(ppl) {
      findCache = ppl || [];
      var hits = findCache.filter(function (p) {
        var hay = (String(p.name || "") + " " + String(p.username || "")).toLowerCase();
        return hay.indexOf(q) >= 0;
      }).slice(0, 6);
      if (!hits.length) { box.innerHTML = '<p class="cchat-find__hint">No reader matches \u201c' + esc(q) + '\u201d.</p>'; return; }
      box.innerHTML = hits.map(function (p) {
        var handle = String(p.username || "").replace(/^@/, "");
        var nm = p.name || (handle ? "@" + handle : "TheSmallBook reader");
        var av = safeUrl(p.avatar_url);
        var href = "profile.html?id=" + encodeURIComponent(handle ? "@" + handle : p.id);
        return '<div class="cchat-find__row">' +
          '<a class="cchat-find__who" href="' + href + '">' +
          '<span class="cchat-av">' + (av ? '<img src="' + esc(av) + '" alt="">' : esc(initial(nm))) + '</span>' +
          '<span class="cchat-find__meta"><b>' + esc(nm) + '</b>' + (handle ? '<i>@' + esc(handle) + '</i>' : '') + '</span></a>' +
          '<a class="cchat-find__msg" href="dm.html?u=' + encodeURIComponent(p.id) + '" aria-label="Message ' + esc(nm) + '">Message</a></div>';
      }).join("");
    }
    if (findCache) return run(findCache);
    try { Promise.resolve(TSB_COMMUNITY.allPeople()).then(run).catch(function () { box.innerHTML = '<p class="cchat-find__hint">Reader search is not ready yet.</p>'; }); }
    catch (e) { box.innerHTML = '<p class="cchat-find__hint">Reader search is not ready yet.</p>'; }
  }

  function boot() {
    try {
      var qs = new URLSearchParams(location.search);
      var want = qs.get("room");
      if (want && ROOMS.some(function (r) { return r.id === want; })) state.room = want;
    } catch (e) {}
    bind();
    restoreDraft();
    paintFinders("");
    paintMeta();
    paintList();
    /* v435: load public handles so message links open the same @username
       identity the reader saw outside. */
    try { Promise.resolve(TSB_COMMUNITY.allPeople()).then(function (ppl) { findCache = ppl || []; if (el("cchatList")) paintList(); }).catch(function () {}); } catch (ePpl) {}
    load().then(function () { heartbeat().then(refreshActive); });
    clearInterval(pollTimer);
    pollTimer = setInterval(function () { if (document.visibilityState !== "hidden" && !state.sending) load(); }, 2000);
    clearInterval(activeTimer);
    activeTimer = setInterval(presenceTick, 12000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  window.TSB_COMMONS = { send: send, load: load, room: function () { return state.room; }, state: state, composer: comp };
})();
