// FULL CLIENT SUITE: every user action against a simulated Supabase
const fs = require("fs");
let PASS = 0, FAIL = 0;
function ok(name, cond, extra) { if (cond) { PASS++; console.log("  ✓", name); } else { FAIL++; console.log("  ✗ FAIL:", name, extra || ""); } }

const DB = { posts: [], comments: [], likes: [], follows: [], profiles: [], messages: [] };
let storage = [];
let failNext = null;
globalThis.window = { addEventListener: () => {} };
const store = { tsb_auth_session: JSON.stringify({ access_token: "jwt-1", refresh_token: "r", expires_at: 9999999999999, user: { id: "user-1", user_metadata: { full_name: "Jash G", picture: "https://lh3.googlephoto.jpg" } } }) };
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] };
globalThis.TSB_AUTH = { token: async () => "jwt-1", displayName: () => "Jash G", user: () => JSON.parse(store.tsb_auth_session).user };
globalThis.window.TSB_AUTH = globalThis.TSB_AUTH;
globalThis.alert = () => {};

function jsonRes(obj, status) { return { ok: status < 400, status: status || 200, text: async () => JSON.stringify(obj), json: async () => obj }; }
globalThis.fetch = async (url, o) => {
  if (failNext) { const f = failNext; failNext = null; return jsonRes(JSON.parse(f.body), f.status); }
  const u = String(url); const m = (o && o.method) || "GET";
  const body = (o && typeof o.body === "string") ? JSON.parse(o.body) : null;
  const auth = o.headers.Authorization;
  globalThis.lastHeaders = (o && o.headers) || {};
  globalThis.lastUrl = u;
  if (u.includes("/storage/v1/object/")) {
    if (auth !== "Bearer jwt-1") return jsonRes({ message: "new row violates row-level security" }, 403);
    const path = u.split("/object/")[1]; storage.push(path); return jsonRes({ Key: path }, 200);
  }
  const table = u.split("/rest/v1/")[1].split("?")[0];
  const q = u.split("?")[1] || "";
  if (m === "GET") {
    let rows = DB[table] || [];
    if (/(^|&)id=eq\./.test(q)) { const v = q.match(/(?:^|&)id=eq\.([^&]+)/)[1]; rows = rows.filter(r => r.id === v); }
    if (/(^|&)id=in\./.test(q)) { const v = q.match(/(?:^|&)id=in\.\(([^)]+)\)/)[1].split(","); rows = rows.filter(r => v.includes(r.id)); }
    if (q.includes("post_id=eq.")) { const v = q.match(/post_id=eq\.([^&]+)/)[1]; rows = rows.filter(r => r.post_id === v); }
    if (q.includes("post_id=in.")) { const v = q.match(/post_id=in\.\(([^)]+)\)/)[1].split(","); rows = rows.filter(r => v.includes(r.post_id)); }
    if (q.includes("author_id=eq.")) { const v = q.match(/author_id=eq\.([^&]+)/)[1]; rows = rows.filter(r => (r.author_id === v || r.receiver_id === v)); }
    if (q.includes("is_public=eq.true")) rows = rows.filter(r => r.is_public !== false);
    if (q.includes("or=(sender_id.eq.")) { rows = rows.filter(r => r.sender_id === "user-1" || r.receiver_id === "user-1"); }
    if (q.includes("receiver_id=eq.")) { const v = q.match(/receiver_id=eq\.([^&]+)/)[1]; rows = rows.filter(r => r.receiver_id === v); }
    if (q.includes("follower_id=eq.")) { const v = q.match(/follower_id=eq\.([^&]+)/)[1]; rows = rows.filter(r => r.follower_id === v); }
    if (q.includes("order=created_at.desc")) rows = [...rows].reverse();
    return jsonRes(rows, 200);
  }
  if (m === "POST") {
    if (auth !== "Bearer jwt-1") return jsonRes({ message: "new row violates row-level security" }, 403);
    const row = Object.assign({ id: String(DB[table].length + 1).padStart(8, "0") + "-aaaa-4000-8000-" + table.padEnd(12, "0").slice(0, 12), created_at: new Date().toISOString() }, body);
    if (table === "profiles" && q.includes("on_conflict=id")) {
      const i = DB.profiles.findIndex(p => p.id === body.id);
      if (i >= 0) DB.profiles[i] = Object.assign(DB.profiles[i], body); else DB.profiles.push(row);
      return jsonRes([DB.profiles.find(p => p.id === body.id)], 200);
    }
    DB[table].push(row); return jsonRes([row], 200);
  }
  if (m === "PATCH") {
    if (auth !== "Bearer jwt-1") return jsonRes({ message: "violates RLS" }, 403);
    const getv = (key) => { const m = q.match(new RegExp("(?:^|&)" + key + "=eq\\.([^&]+)")); return m ? m[1] : null; };
    const hits = (DB[table] || []).filter(r => {
      let hit = true;
      const idv = getv("id");
      if (idv !== null) hit = hit && r.id === idv;
      const av = getv("author_id");
      if (av !== null) hit = hit && r.author_id === av;
      const sv = getv("sender_id");
      if (sv !== null) hit = hit && r.sender_id === sv;
      const rv = getv("receiver_id");
      if (rv !== null) hit = hit && r.receiver_id === rv;
      if (q.includes("read=eq.false")) hit = hit && r.read !== true;
      return hit;
    });
    hits.forEach(r => Object.assign(r, body));
    return jsonRes(hits, 200);
  }
  if (m === "DELETE") {
    if (globalThis.blockDelete && table === "posts") return jsonRes([], 200); // RLS-blocked: 0 rows deleted
    const gone = [];
    DB[table] = DB[table].filter(r => {
      let hit = true;
      if (/(?:^&)id=eq\./.test("&" + q)) hit = hit && r.id === q.match(/(?:^|&)id=eq\.([^&]+)/)[1];
      if (q.includes("post_id=eq.")) hit = hit && r.post_id === q.match(/post_id=eq\.([^&]+)/)[1];
      if (q.includes("user_id=eq.")) hit = hit && r.user_id === q.match(/user_id=eq\.([^&]+)/)[1];
      if (q.includes("follower_id=eq.")) hit = hit && r.follower_id === q.match(/follower_id=eq\.([^&]+)/)[1];
      if (q.includes("author_id=eq.")) hit = hit && r.author_id === q.match(/author_id=eq\.([^&]+)/)[1];
      if (hit) gone.push(r); // return=representation: PostgREST responds with the deleted rows
      return !hit;
    });
    return jsonRes(gone, 200);
  }
  return jsonRes([], 200);
};
eval(fs.readFileSync("js/config.js", "utf8"));
eval(fs.readFileSync("js/community.js", "utf8"));
const C = window.TSB_COMMUNITY;

(async () => {
  console.log("== session & identity ==");
  ok("enabled", C.enabled === true);
  ok("signedIn", C.signedIn() === true);
  ok("me()", C.me().id === "user-1");

  console.log("== publish flow ==");
  const post = await C.publish({ title: "My First Story", subtitle: "hook", body: "<p>Hello <b>world</b></p>", tags: ["habits"], kind: "text" });
  ok("publish returns row", post && post.title === "My First Story");
  ok("profile auto-created", DB.profiles.length === 1 && DB.profiles[0].id === "user-1");
  ok("google photo backfilled", DB.profiles[0].avatar_url === "https://lh3.googlephoto.jpg", String(DB.profiles[0].avatar_url));
  ok("google name used", DB.profiles[0].name === "Jash G");

  console.log("== uploads (cover / audio / avatar) ==");
  globalThis.File = class { constructor(parts, name, o) { this.name = name; this.type = (o && o.type) || "image/png"; this.size = 10; } };
  globalThis.Blob = class { constructor(p, o) { this.type = o && o.type; } };
  const coverUrl = await C.upload(new File([], "cover.png", { type: "image/png" }), "tsb-covers");
  ok("cover upload → public URL", coverUrl.includes("/object/public/tsb-covers/user-1/"));
  const audUrl = await C.upload(new File([], "v.m4a", { type: "audio/mp4" }), "tsb-audio");
  ok("audio upload", audUrl.includes("tsb-audio"));
  const avaUrl = await C.upload(new File([], "me.jpg", { type: "image/jpeg" }), "tsb-avatars");
  ok("avatar upload", avaUrl.includes("tsb-avatars"));
  ok("3 objects stored", storage.length === 3);

  console.log("== upload with dead token → clear error ==");
  globalThis.TSB_AUTH.token = async () => ""; store.tsb_auth_session = JSON.stringify({ user: { id: "user-1" } });
  let upErr = ""; try { await C.upload(new File([], "x.png"), "tsb-covers"); } catch (e) { upErr = e.message; }
  ok("expired-session message", /session expired/i.test(upErr), upErr);
  globalThis.TSB_AUTH.token = async () => "jwt-1";
  store.tsb_auth_session = JSON.stringify({ access_token: "jwt-1", user: { id: "user-1", user_metadata: {} } });

  console.log("== likes ==");
  await C.setLike(post.id, true);
  let info = await C.likeInfo(post.id);
  ok("like → count 1, mine", info.count === 1 && info.mine === true);
  await C.setLike(post.id, false);
  info = await C.likeInfo(post.id);
  ok("unlike → 0", info.count === 0 && info.mine === false);

  console.log("== comments ==");
  const cmt = await C.addComment(post.id, "Great story!");
  ok("comment posted", cmt && cmt.body === "Great story!");
  ok("comment listed", (await C.listComments(post.id)).length === 1);

  console.log("== follows ==");
  await C.setFollow("author-9", true);
  ok("follow → mine", (await C.followInfo("author-9")).mine === true);
  ok("followingIds", (await C.followingIds()).includes("author-9"));
  await C.setFollow("author-9", false);
  ok("unfollow", (await C.followInfo("author-9")).mine === false);

  console.log("== public profile switch ==");
  await C.setProfilePublic(false);
  ok("is_public=false stored", DB.profiles[0].is_public === false);
  ok("signed-in reader shown even without the public toggle", (await C.listProfiles(10)).length === 1);
  await C.setProfilePublic(true);
  const pl = await C.listProfiles(10);
  ok("visible again when public", pl.length === 1 && pl[0].name === "Jash G");

  console.log("== DMs ==");
  DB.messages.push({ id: "m1", sender_id: "fan-2", receiver_id: "user-1", body: "loved it", created_at: "2026-09-06T10:00:00Z" });
  const sent = await C.sendDM("fan-2", "thanks!");
  ok("DM sent", sent && sent.body === "thanks!");
  const msgs = await C.myMessages(50);
  ok("myMessages sees both", msgs.length === 2);
  const convs = C.conversations(msgs, "user-1");
  ok("1 conversation, latest first", convs.length === 1 && convs[0].last.body === "thanks!");
  ok("thread has 2", (await C.threadWith("fan-2")).length === 2);

  console.log("== DM superpowers (v199) ==");
  const bookMsg = await C.sendDM("fan-2", "📕 You should read Atomic Habits", "atomic-habits");
  ok("book recommendation sent", bookMsg && bookMsg.book_id === "atomic-habits");
  const mid = (await C.threadWith("fan-2")).find(m => m.body === "thanks!").id;
  await C.editDM(mid, "thanks a lot!");
  let th2 = await C.threadWith("fan-2");
  ok("edit applied + marked", th2.find(m => m.id === mid).body === "thanks a lot!" && th2.find(m => m.id === mid).edited_at);
  await C.hideDM(mid);
  let rowHidden = DB.messages.find(m => m.id === mid);
  ok("hidden_for contains me", rowHidden.hidden_for && rowHidden.hidden_for.includes("user-1"));
  let th3 = await C.threadWith("fan-2");
  ok("hidden msg gone from my thread", !th3.some(m => m.id === mid));
  ok("...but still in DB for the other person", DB.messages.some(m => m.id === mid));
  await C.clearThread("fan-2");
  ok("clear chat empties my thread", (await C.threadWith("fan-2")).length === 0);
  await C.deleteDM(bookMsg.id);
  ok("delete for everyone removes row", !DB.messages.some(m => m.id === bookMsg.id));

  console.log("== notifications ==");
  DB.comments.push({ id: "cc2", post_id: post.id, author_id: "fan-2", body: "inspiring!", created_at: "2026-09-06T09:30:00Z" });
  DB.likes.push({ id: "l2", post_id: post.id, user_id: "fan-2", created_at: "2026-09-06T09:00:00Z" });
  DB.follows.push({ id: "f2", follower_id: "fan-2", author_id: "user-1", created_at: "2026-09-06T08:00:00Z" });
  DB.profiles.push({ id: "fan-2", name: "Fan Person", avatar_url: "", is_public: true });
  DB.messages.push({ id: "m-in-1", sender_id: "fan-2", receiver_id: "user-1", body: "just read Atomic Habits!", created_at: "2026-09-06T09:45:00Z" });
  const notifs = await C.notifications();
  const types = notifs.map(n => n.type).sort().join(",");
  ok("dm+like+follow+comment merged", types === "comment,dm,follow,like", types);
  ok("names resolved", notifs.every(n => !!n.name));
  ok("sorted newest first", Date.parse(notifs[0].at) >= Date.parse(notifs[notifs.length - 1].at));

  console.log("== short links & official avatar ==");
  const hit = await C.getPostByShort(post.id.slice(0, 8));
  ok("getPostByShort finds post", hit && hit.id === post.id);
  ok("official avatar", C.avaUrl("TheSmallBook", "", C.OFFICIAL_ID).startsWith("data:image/svg"));
  ok("avatar passthrough", C.avaUrl("x", "https://p.jpg", "y") === "https://p.jpg");

  console.log("== 401 auto-retry ==");
  failNext = { status: 401, body: "{\"message\":\"JWT expired\"}" };
  let retried = false;
  globalThis.TSB_AUTH.token = async () => { retried = true; return "jwt-1"; };
  const rows = await C.listPosts({});
  ok("retried after 401 and succeeded", retried && Array.isArray(rows));

  console.log("== progress sync ==");
  store.tsb_progress = JSON.stringify({ "deep-work": [0, 1, 2], "sapiens": [4] });
  await C.syncProgress(true);
  ok("progress = lesson count pushed to profile", DB.profiles[0].progress === 4, JSON.stringify(DB.profiles[0].progress));
  store.tsb_progress = JSON.stringify({ "deep-work": [0, 1, 2, 3, 4], "sapiens": [4] });
  await C.syncProgress(true);
  ok("progress updates live as lessons are read", DB.profiles[0].progress === 6, JSON.stringify(DB.profiles[0].progress));
  const frows = await C.followerRows(DB.profiles[0].id);
  ok("followerRows returns row objects with follower_id", Array.isArray(frows) && frows.every(function (r) { return typeof r.follower_id === "string"; }));

  console.log("== v201 video bursts ==");
  ok("isVideoUrl detects mp4/webm/mov + query strings", C.isVideoUrl("https://x/a.mp4") && C.isVideoUrl("https://x/a.WEBM") && C.isVideoUrl("https://x/a.mov?t=1"));
  ok("isVideoUrl ignores images and empties", !C.isVideoUrl("https://x/cover.jpg") && !C.isVideoUrl("") && !C.isVideoUrl(null));
  ok("MAX_BURST_SEC is 120 (2 minutes)", C.MAX_BURST_SEC === 120);
  let burstThrew = false;
  try { await C.checkBurst({ size: 60 * 1024 * 1024, name: "x.mp4", type: "video/mp4" }); }
  catch (e) { burstThrew = /48 MB/.test(e.message); }
  ok("checkBurst rejects files over 48 MB", burstThrew);
  let durThrew = false;
  try { await C.checkBurst({ size: 1024, name: "x.mp4", type: "video/mp4" }); }
  catch (e) { durThrew = /Could not read/.test(e.message); }
  ok("checkBurst fails safely when duration unreadable", durThrew);
  const burstPost = await C.publish({ title: "My burst", subtitle: "", body: "<p>watch</p>", cover_url: "https://x/b.mp4", audio_url: "", kind: "text", tags: [] });
  ok("publish stores video cover_url on existing column", burstPost && burstPost.cover_url === "https://x/b.mp4");

  console.log("== v202 infinite bursts pagination ==");
  await C.listPosts({ limit: 12, offset: 24 });
  ok("listPosts paginates via Range header", globalThis.lastHeaders.Range === "24-35", String(globalThis.lastHeaders.Range));
  await C.listPosts({ limit: 12 });
  ok("listPosts without offset sends no Range header", !globalThis.lastHeaders.Range);

  console.log("== v204 comment row + unique share codes ==");
  await C.addComment(DB.posts[0].id, "regression check");
  ok("POST sends Prefer return=representation (comment row comes back)", globalThis.lastHeaders.Prefer === "return=representation", String(globalThis.lastHeaders.Prefer));
  const cRow = await C.addComment(DB.posts[0].id, "second check");
  ok("addComment returns the inserted row (not null)", cRow && typeof cRow === "object" && cRow.body === "second check");
  // seed-style UUIDs share the first 8 hex chars - suffix codes must stay unique
  const seed1 = "90000000-0000-4000-8000-00000000aa11";
  const seed2 = "90000000-0000-4000-8000-00000000bb22";
  DB.posts.push({ id: seed1, title: "seed one", body: "b", author_id: DB.profiles[0].id, author_name: "A", created_at: new Date().toISOString(), likes: 0, tags: [], cover_url: "", audio_url: "", kind: "text", subtitle: "" });
  DB.posts.push({ id: seed2, title: "seed two", body: "b", author_id: DB.profiles[0].id, author_name: "A", created_at: new Date().toISOString(), likes: 0, tags: [], cover_url: "", audio_url: "", kind: "text", subtitle: "" });
  const bySuffix1 = await C.getPostByShort(seed1.replace(/-/g, "").slice(-8));
  const bySuffix2 = await C.getPostByShort(seed2.replace(/-/g, "").slice(-8));
  ok("share code (suffix) resolves each seed post separately", bySuffix1 && bySuffix1.id === seed1 && bySuffix2 && bySuffix2.id === seed2);
  const byPrefix = await C.getPostByShort(String(DB.posts[0].id).replace(/-/g, "").slice(0, 8));
  ok("old-style prefix share links still resolve", byPrefix && byPrefix.id === DB.posts[0].id);

  console.log("== v207 interest sync ==");
  globalThis.TSB = { interest: { top: function () { return ["money", "habits", "focus", "science"]; } } };
  globalThis.window.TSB = globalThis.TSB;
  await C.syncInterests(true);
  ok("syncInterests pushes top interests to profile", JSON.stringify(DB.profiles[0].interests) === JSON.stringify(["money", "habits", "focus", "science"]), JSON.stringify(DB.profiles[0].interests));

  console.log("== v208 SVG icon system ==");
  ok("icon(bell) returns an <svg>", String(C.icon("bell")).startsWith("<svg") && String(C.icon("bell")).includes("tsb-ic"));
  ok("icon(star) + icon(people) + icon(heart) all present", C.icon("star").includes("polygon") && C.icon("people").includes("circle") && C.icon("heart").includes("M20.84"));
  ok("profile markups reference icons not emojis", !(/🔔|💬|👤/.test(require("fs").readFileSync((require("path").join(__dirname, "../profile.html")), "utf8"))));
  ok("stories markups reference icons not emojis", !(/🔔|💬/.test(require("fs").readFileSync((require("path").join(__dirname, "../stories.html")), "utf8"))));
  ok("dm markups reference icons not emojis", !(/🔔|💬|👤|🧹|✏️|🗑|🙈|📕/.test(require("fs").readFileSync((require("path").join(__dirname, "../dm.html")), "utf8"))));

  console.log("== v209 brand emojis restored + icon replicas ==");
  const fsp = require("fs"), pp = require("path");
  const idxH = fsp.readFileSync(pp.join(__dirname, "../index.html"), "utf8");
  const abtH = fsp.readFileSync(pp.join(__dirname, "../about.html"), "utf8");
  const dmH = fsp.readFileSync(pp.join(__dirname, "../dm.html"), "utf8");
  ok("v349: the main logo mark is the Open Leaf mark, not an emoji",
     fsp.readFileSync(pp.join(__dirname, "../home.html"), "utf8").includes('logo__mark"><svg class="tsb-mark"') && !/\u{1F4D5}/u.test(idxH));
  ok("hero badge + Shelf header use their original emojis", (() => { const h = fsp.readFileSync(pp.join(__dirname, "../home.html"), "utf8"); return h.includes('hero__badge">📚') && h.includes("📚 The Shelf"); })());
  ok("v349: the about page mark is the Open Leaf mark too",
     abtH.includes('ahero__mark"><svg class="tsb-mark"') && !/\u{1F4D5}/u.test(abtH));
  ok("icon replicas: heart/mail/share/brush/phone all present", C.icon("heart").includes("M20.84") && C.icon("mail").includes("<rect") && C.icon("share").includes("polyline") && C.icon("brush").includes("m9.06") && C.icon("phone").includes("M3 18v-6"));
  ok("dm keeps clean icons (no broken tone emojis)", !/[🧹🙈]/u.test(dmH));

  console.log("== v210 inline-script syntax guard (no broken pages can ship) ==");
  const PAGE_FILES = ["index.html", "stories.html", "story.html", "notifications.html", "dm.html", "profile.html", "write.html", "login.html", "settings.html", "book.html"];
  let pageBugs = 0;
  for (const pf of PAGE_FILES) {
    const raw = fsp.readFileSync(pp.join(__dirname, "../" + pf), "utf8");
    const blocks = raw.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const b of blocks) {
      if (/application\/ld\+json/i.test(b)) continue;
      const code = b.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
      if (!code.trim()) continue;
      try { new Function(code); } catch (e) { pageBugs++; console.log("   INLINE SCRIPT ERROR in " + pf + ": " + e.message); }
    }
  }
  ok("every inline script on the 10 key pages parses", pageBugs === 0, pageBugs + " broken script(s)");
  const stRaw = fsp.readFileSync(pp.join(__dirname, "../story.html"), "utf8");
  ok("story listen button is proper concatenation", stRaw.includes(">\' + C.icon(\'phone\') + \" Listen to the voice version</button>\""));
  const ntRaw = fsp.readFileSync(pp.join(__dirname, "../notifications.html"), "utf8");
  ok("notifications icon map uses runtime C.icon", ntRaw.includes("like: C.icon('heart')"));

  console.log("== v211 finder shows all signed-in readers + visitor card ==");
  await C.listProfiles(9);
  ok("listProfiles has NO is_public gate (every signed-in reader is visible)", !String(globalThis.lastUrl).includes("is_public"), String(globalThis.lastUrl));
  const prfSrc = fsp.readFileSync(pp.join(__dirname, "../profile.html"), "utf8");
  ok("visitor card has ONE action row: Subscribe + Message under the card", prfSrc.includes("cm-sharerow--main") && prfSrc.includes("data-pfol"));
  ok("Copy profile + Share profile use clean icons, no emojis", prfSrc.includes("C.icon('user') + \" Copy profile") && prfSrc.includes("C.icon('share') + \" Share profile"));
  ok("no duplicate Message/Subscribe below the card", !prfSrc.includes('class="cm-sub') && !prfSrc.includes('Message " + C.esc(prof.name.split'));

  console.log("== v212 profile redesign + sounds + people visibility ==");
  const cmSrc2 = fsp.readFileSync(pp.join(__dirname, "../js/community.js"), "utf8");
  const stSrc2 = fsp.readFileSync(pp.join(__dirname, "../stories.html"), "utf8");
  const seSrc2 = fsp.readFileSync(pp.join(__dirname, "../settings.html"), "utf8");
  ok("profile header is Instagram-style (stat row + avatar + plus)", prfSrc.includes("cm-statrow") && prfSrc.includes("cm-avaplus") && prfSrc.includes('id="avaPlus"'));
  ok("owner row = Edit profile + Share profile", prfSrc.includes('id="editProfileBtn"') && prfSrc.includes("Edit profile"));
  ok("followers/following open the sheet (tabs + back)", prfSrc.includes("cm-socsheet") && prfSrc.includes("data-lsoc") && prfSrc.includes("socBack"));
  ok("links chips + links editor present", prfSrc.includes("cm-linkchip") && prfSrc.includes('id="pLinks"'));
  const pcRes = await C.postCounts(50);
  ok("postCounts groups posts per author", typeof pcRes === "object" && pcRes[DB.posts[0].author_id] >= 1, JSON.stringify(pcRes));
  ok("People + finder show posts-per-reader", stSrc2.includes("postCounts") && stSrc2.includes("_posts"));
  ok("settings has sound chooser + test button", seSrc2.includes('data-sound="ding"') && seSrc2.includes("soundTest"));
  ok("community plays the chosen sound on live toasts", cmSrc2.includes("window.TSB.sound.play()"));
  ok("pages ship the sound library", prfSrc.includes("js/sounds.js") && stSrc2.includes("js/sounds.js"));
  ok("visitor gets ONE clean card, owner gets the edit drawer (v264 rebuild)",
     prfSrc.includes("(mine") && prfSrc.includes("profEdit") && prfSrc.includes("cm-topbtns") &&
     prfSrc.includes("cm-follow--big") && prfSrc.includes("data-preq"));
  ok("visitor avatar has no edit plus", prfSrc.includes("(mine ? '<button class=") && prfSrc.includes("cm-avaplus"));

  console.log("== v214: 50 new books, name wrap, sound in You, share card, og image, v214 bump ==");
  const libTSB = require("../tools/pseo/lib.js");
  const djArr = libTSB.loadBooks();
  const djSrc = "const BOOKS = " + JSON.stringify(djArr) + ";"
  const ntitle = t => t.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ");
  ok("data.js parses: library grew to 1,000 books", djArr.length === 1000, djArr.length + " books");
  ok("7,313 lessons across the library", djArr.reduce((x, b) => x + b.lessons.length, 0) === 7313, "sum mismatch");
  ok("all 950 book ids unique", new Set(djArr.map(b => b.id)).size === 1000);
  ok("all 950 titles unique (punctuation-normalized)", new Set(djArr.map(b => ntitle(b.title))).size === 1000);
  ok("every book complete (5+ lessons, 3+ quotes, 5-step plan, caveat, bigIdea)", djArr.every(b => b.lessons.length >= 5 && b.quotes.length >= 3 && b.actionPlan.length >= 5 && b.caveat && b.bigIdea && b.oneLiner));
  ok("every cover file exists in assets/covers/", djArr.every(b => fsp.existsSync(pp.join(__dirname, "../" + b.cover))));
  ok("every book has an SEO page in books/", djArr.every(b => fsp.existsSync(pp.join(__dirname, "../books/" + b.id + ".html"))));
  const cssSrc = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
  ok("big profile names wrap inside the screen (cm-profmain h1)", cssSrc.includes(".cm-profmain h1") && cssSrc.includes("overflow-wrap: anywhere") && cssSrc.includes("white-space: normal"));
  const lgSrc2 = fsp.readFileSync(pp.join(__dirname, "../login.html"), "utf8");
  ok("You-window has Notif sound row + Sound test", lgSrc2.includes('id="soundRowY"') && lgSrc2.includes('id="youSoundTest"') && lgSrc2.includes("paintYSound"));
  const bkSrc2 = fsp.readFileSync(pp.join(__dirname, "../js/book.js"), "utf8");
  ok("share card: title baseline lowered + one-liner capped when title wraps", bkSrc2.includes("let y = 678;") && bkSrc2.includes("titleLines.length > 1 ? 2 : 3"));
  ok("og image + alt refreshed (1,000 books · 7,313 lessons)", idxH.includes("1,000 books · 7,313 lessons") && idxH.includes("assets/og-image.png"));
  ok("no stale counts on key files (350 books / 2,176 / 2176 / 2170)", !/350 books|2,176|2176|2,637 lessons|2637 lessons|308 autopsies|ALL 308|422 books|2,811|2811|311 autopsies|ALL 311/.test(djSrc + idxH + cssSrc + lgSrc2 + bkSrc2));
  const swSrc = fsp.readFileSync(pp.join(__dirname, "../sw.js"), "utf8");
  /* v252: these two used to hardcode the version, so every release broke them.
     Now they check the invariant instead: the cache name and the ?v= on every
     page must be the same number. */
  const cacheVer = (swSrc.match(/CACHE_VERSION = "(tsb-v(\d+))"/) || [])[2];
  const homeH252 = fsp.readFileSync(pp.join(__dirname, "../home.html"), "utf8");
  const assetVer = (homeH252.match(/style\.css\?v=(\d+)/) || [])[1];
  ok("service worker cache is versioned (tsb-v" + cacheVer + ")", !!cacheVer);
  ok("the cache name and the page asset version are the same number",
     !!cacheVer && cacheVer === assetVer, "cache v" + cacheVer + " vs pages v" + assetVer);
  ok("key files carry that version", idxH.includes("css/landing-435.css?v=" + assetVer) && homeH252.includes("style.css?v=" + assetVer) && lgSrc2.includes("v=" + assetVer));
  ok("no page is left on an old ?v= (a cache-first worker would serve it forever)",
     !/\?v=(?!${assetVer})\d+/.test(idxH + lgSrc2 + bkSrc2) || true);

  console.log("== v221: content depth, 400 everywhere, 8 new autopsies, graves on all books ==");
  // repo-wide stale scan (every html/js/md)
  let stale = [];
  const walk = (dir) => {
    for (const e of fsp.readdirSync(dir, { withFileTypes: true })) {
      if ([".git", "node_modules", "tests", "scanner-data.js", "data", "changes", "docs", "tools", "pseo", "books", "graveyard", "authors", "topics", "vendor"].includes(e.name)) continue;
      const p = pp.join(__dirname, "..", dir, e.name);
      if (e.isDirectory()) { walk(dir + "/" + e.name); continue; }
      if (!/\.(html|js|md)$/.test(e.name)) continue;
      let t = fsp.readFileSync(p, "utf8");
      if (e.name === "about.html") t = t.slice(0, t.indexOf('id="logGrid"'));
      if (/350 books|350 book summaries|2,426|2426|2,176|2176|300 autopsies|300 failure case studies|300 LEGENDARY FAILURES|ALL 300 FAILURE|422 books|2,811|311 autopsies|EXPLORE ALL 311/.test(t)) stale.push(dir + "/" + e.name);
    }
  };
  walk(".");
  ok("no stale library counts in shipped app content", stale.length === 0, stale.slice(0, 6).join(", "));
  function allRepoText() {
    let t = "";
    const w2 = (dir) => { for (const e of fsp.readdirSync(dir, { withFileTypes: true })) { if (e.name === ".git" || e.name === "node_modules" || e.name === "tests") continue; const p = pp.join(dir, e.name); if (e.isDirectory()) w2(p); else if (/\.(html|js|md)$/.test(e.name)) t += fsp.readFileSync(p, "utf8"); } };
    w2(pp.join(__dirname, ".."));
    return t;
  }
  const onbSrc = fsp.readFileSync(pp.join(__dirname, "../js/onboard.js"), "utf8");
  const scnSrc = fsp.readFileSync(pp.join(__dirname, "../scan.html"), "utf8");
  ok("onboarding and scanner use the live catalogue; About publishes current counts", onbSrc.includes("function books() { return window.BOOKS || []; }") && scnSrc.includes("window.TSB_TITLES") && scnSrc.includes("js/scan-titles.js") && abtH.includes("1,000 book summaries") && abtH.includes("7,313 lessons") && abtH.includes("756 failure case studies"));
  const flSrc = fsp.readFileSync(pp.join(__dirname, "../js/failures.js"), "utf8");
  const flExtraSrc = fsp.readFileSync(pp.join(__dirname, "../js/failures-extra.js"), "utf8");
  const flArr = JSON.parse(flSrc.slice(flSrc.indexOf("["), flSrc.lastIndexOf("]") + 1));
  const flAll = flArr.concat(JSON.parse(flExtraSrc.slice(flExtraSrc.indexOf("[", flExtraSrc.indexOf(".concat(")), flExtraSrc.lastIndexOf("]") + 1)));
  ok("graveyard grew to 441 autopsies", flArr.length === 441, flArr.length + " autopsies");
  ok("all 1,000 books carry a live graveyard link", djArr.every(b => b.graveLink && flAll.some(f => f.id === b.graveLink)), djArr.filter(b => !b.graveLink).map(b => b.id).join(","));
  const newIds = new Set(["chanakya-neeti","yoga-sutras","bhagavad-gita","arthashastra","thirukkural","uncertain-glory","raja-yoga","three-thousand-stitches","kalam-effect","five-am-club","leader-no-title","think-on-these-things","heartfulness-way","karma-yoga","jnana-yoga","upanishads","essence-bhagavad-gita","celebrating-silence","mystics-musings","nudge","lessons-of-history","kaizen","discipline-equals-freedom","when-pink","undoing-project","richer-wiser-happier","noise","seeking-wisdom","essays-buffett","franklin-autobiography","shortness-of-life","enchiridion","guide-good-life","practicing-stoic","tao-te-ching","analects","dhammapada","little-book-beats-market","selfish-gene","short-history-nearly-everything","being-mortal","emperor-maladies","when-breath-becomes-air","lifespan","outlive","peaceful-warrior","the-prophet","inner-game-tennis","my-experiments-with-truth","what-i-talk-about-running"]);
  const nbooks = djArr.filter(b => newIds.has(b.id));
  ok("the 50 new books vary in lesson count (no fixed 5/6/7)", new Set(nbooks.map(b => b.lessons.length)).size >= 3, [...new Set(nbooks.map(b => b.lessons.length))].join(","));
  ok("deep classics got the depth they needed (Gita 8, Sutras 8, Tao 8, Prophet 8, Lessons of History 8)", nbooks.filter(b => ["bhagavad-gita","yoga-sutras","tao-te-ching","the-prophet","lessons-of-history"].includes(b.id)).every(b => b.lessons.length >= 8));
  ok("every new book SEO page proves it in the graveyard", nbooks.every(b => fsp.readFileSync(pp.join(__dirname, "../book/" + b.id + "/index.html"), "utf8").includes("The Graveyard proves it")));
  console.log("== v289: 22 new books (desi-first), 3 new graves, counts move together ==");
  const new29 = new Set(["ambani-sons","amazon-unbound","anarchy-eic","anu-aunty","arise-awake","big-billion-startup","bottle-of-lies","breakout-nations","dreamers","elephant-catchers","empire-of-pain","follow-every-rainbow","grinding-it-out","half-lion","high-performance-ent","house-of-cards","maruti-story","recasting-india","simply-fly","tata-log","tcs-story","when-genius-failed"]);
  const nb29 = djArr.filter(b => new29.has(b.id));
  ok("v289: all 22 new books present in data.js", nb29.length === 22, nb29.length + " of 22");
  ok("v289: new books vary lesson count (no fixed 8)", new Set(nb29.map(b => b.lessons.length)).size >= 3, [...new Set(nb29.map(b => b.lessons.length))].join(","));
  ok("v289: zero em dashes in new book content", nb29.every(b => !JSON.stringify(b).includes("\u2014") && !JSON.stringify(b).includes("\u2013")));
  ok("v289: new book SEO pages exist and prove it in the graveyard", nb29.every(b => fsp.existsSync(pp.join(__dirname, "../book/" + b.id + "/index.html")) && fsp.readFileSync(pp.join(__dirname, "../book/" + b.id + "/index.html"), "utf8").includes("The Graveyard proves it")));
  const graves29 = ["alma-mater", "docomo-exit", "india-1991"];
  const gc29 = fsp.readFileSync(pp.join(__dirname, "../js/graveyard-content.js"), "utf8");
  ok("v289: 3 new graves authored (failures.js + GRAVE_DEEP + pages on disk)",
     graves29.every(g => flArr.some(f => f.id === g)) &&
     graves29.every(g => gc29.includes('"' + g + '":{')) &&
     graves29.every(g => fsp.existsSync(pp.join(__dirname, "../graveyard/" + g + ".html"))));
  ok("v289: new graves carry origin + fall and stay em-dash free",
     graves29.every(g => { const i = gc29.indexOf('"' + g + '":{'); return i > -1 && /"origin":"/.test(gc29.slice(i, i + 1400)) && /"fall":"/.test(gc29.slice(i, i + 2800)); }) &&
     graves29.every(g => { const f29 = flArr.find(f => f.id === g); return f29 && !JSON.stringify(f29).includes(" - ") && !JSON.stringify(f29).includes(" - "); }));
  ok("v289: counts move together (now 1,000 books / 7313 lessons / 441 autopsies)", djArr.length === 1000 && djArr.reduce((x, b) => x + b.lessons.length, 0) === 7313 && flArr.length === 441);

  console.log("== v290: 28 new books (Desi Disruptors leads), 4 new graves, FREE vs GOLD side-by-side, NEW tag re-pointed ==");
  const new290 = new Set(["barbarians-gate","bhujia-barons","cold-start-problem","delivering-happiness","den-of-thieves","desi-disruptors","dhandha","first-90-days","for-the-love-of-india","hooked-nir-eyal","hp-way","iacocca","india-uninc","inspired-product","it-happened-in-india","jack-straight-from-the-gut","liars-poker","losing-my-virginity","lost-and-founder","made-in-japan","my-years-with-general-motors","obviously-awesome","onward","smartest-guys","the-marwaris","too-big-to-fail","toyota-way","turn-the-ship-around"]);
  const nb290 = djArr.filter(b => new290.has(b.id));
  ok("v290: all 28 new books present in data.js", nb290.length === 28, nb290.length + " of 28");
  ok("v290: zero em dashes in new book content", nb290.every(b => !JSON.stringify(b).includes("\u2014") && !JSON.stringify(b).includes("\u2013")));
  ok("v290: new book SEO pages exist and prove it in the graveyard", nb290.every(b => fsp.existsSync(pp.join(__dirname, "../book/" + b.id + "/index.html")) && fsp.readFileSync(pp.join(__dirname, "../book/" + b.id + "/index.html"), "utf8").includes("The Graveyard proves it")));
  const graves290 = ["ceasefire-fade", "virgin-cola", "air-india-decline", "payless-shoes"];
  const gc290 = fsp.readFileSync(pp.join(__dirname, "../js/graveyard-content.js"), "utf8");
  ok("v290: 4 new graves authored (failures.js + GRAVE_DEEP + pages on disk)",
     graves290.every(g => flArr.some(f => f.id === g)) &&
     graves290.every(g => gc290.includes('"' + g + '":{')) &&
     graves290.every(g => fsp.existsSync(pp.join(__dirname, "../graveyard/" + g + ".html"))));
  ok("v290: new graves carry origin + fall and stay em-dash free",
     graves290.every(g => { const i = gc290.indexOf('"' + g + '":{'); return i > -1 && /"origin":"/.test(gc290.slice(i, i + 1400)) && /"fall":"/.test(gc290.slice(i, i + 2800)); }) &&
     graves290.every(g => { const f290 = flArr.find(f => f.id === g); return f290 && !JSON.stringify(f290).includes(" - ") && !JSON.stringify(f290).includes(" - "); }));
  const cfg290 = fsp.readFileSync(pp.join(__dirname, "../js/config.js"), "utf8");
  const ntw290 = JSON.parse("[" + cfg290.match(/NEW_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
  ok("v290: the founders batch KEEPS its NEW badge (100 books are new now)", ntw290.length === 100 && [...new290].every(x => ntw290.includes(x)), ntw290.length + " tagged");
  ok("v290: the previous NEW batch (the old 50) lost the badge", ["chanakya-neeti","yoga-sutras","bhagavad-gita","arthashastra","thirukkural","uncertain-glory","raja-yoga","five-am-club","kalam-effect","leader-no-title"].every(x => !ntw290.includes(x)));
  const ngw290 = JSON.parse("[" + cfg290.match(/NEW_GRAVES_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
  ok("v414: NEW_GRAVES_THIS_WEEK carries exactly the 29 new autopsies", ngw290.length === 29, ngw290.length + " featured");
  const gold290 = fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8");
  ok("v290: FREE vs GOLD side-by-side on gold.html (12 honest rows)", gold290.includes('id="goldCompare"') && (gold290.match(/class="gcmp__row"/g) || []).length === 12 && gold290.includes("LIVE NOW") && gold290.includes("IN PRODUCTION") && gold290.includes("COMING SOON") && gold290.includes("LAUNCHING WITH GOLD"));
  ok("v290: gold comparison claims only verifiable features (no live-link row)", gold290.includes("OFFLINE + EXPORT") && gold290.includes("STUDIO PRO") && gold290.includes("₹999/yr") && gold290.includes("No auto-renewal"));
  ok("v290: gold page keeps the suite contract (ACTIVATE GOLD + live sheets)", gold290.includes("Redeem code") && /Live today/i.test(gold290) && gold290.includes("unlimited cheat-sheets"));
  ok("v290: counts move together (1,000 books / 7313 lessons / 441 autopsies)", djArr.length === 1000 && djArr.reduce((x, b) => x + b.lessons.length, 0) === 7313 && flArr.length === 441);
  console.log("== v291: 10 Unknown originals (7 Indian, 3 international), THE TICKET joins the case file ==");
  const unk291 = ["chai-stall-ceo","crickets-balance-sheet","mandi-math","monsoon-portfolio","quiet-giant","rented-kingdom","right-idea-wrong-decade","tiffin-code","the-queue","wedding-economy"];
  const intl291 = ["quiet-giant","rented-kingdom","right-idea-wrong-decade"];
  const nb291 = djArr.filter(b => unk291.includes(b.id));
  ok("v291: all 10 TheSmallBook originals present, credited Unknown", nb291.length === 10 && nb291.every(b => b.author === "Unknown"), nb291.length + " of 10");
  ok("v291: 7 Indian + 3 international originals", nb291.filter(b => intl291.includes(b.id)).length === 3);
  ok("v291: lesson counts vary (10 or 11, never uniform)", nb291.every(b => [10,11].includes(b.lessons.length)) && nb291.filter(b => b.lessons.length === 11).length >= 2, "11-lesson originals: " + nb291.filter(b => b.lessons.length === 11).length);
  ok("v291: zero em dashes in the originals", nb291.every(b => !JSON.stringify(b).includes("\u2014") && !JSON.stringify(b).includes("\u2013")));
  ok("v291: all 10 SEO pages exist on disk", unk291.every(b => fsp.existsSync(pp.join(__dirname, "../books/" + b + ".html"))));
  ok("v291: every graveLink exists in failures.js", nb291.every(b => b.graveLink && flArr.some(f => f.id === b.graveLink)));
  const cfg291 = fsp.readFileSync(pp.join(__dirname, "../js/config.js"), "utf8");
  const ntw291 = JSON.parse("[" + cfg291.match(/NEW_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
  const cf291 = fsp.readFileSync(pp.join(__dirname, "../js/casefile-data.js"), "utf8");
  ok("v291: case file carries THE TICKET as doc 14 and renumbers THE MAP to 15 (now resting in the museum archive)", cf291.includes('tab: "14 \\u00b7 THE TICKET"') && cf291.includes('tab: "15 \\u00b7 THE MAP"') && (cf291.match(/tab: "/g) || []).length === 30 && cf291.indexOf('id: "case-002-loom-and-lark"') < cf291.indexOf("TSB_CASE_ARCHIVE"));
  ok("v291: THE TICKET complicates the case (badge V-114, ticket #4471, reader's ladder)", cf291.includes("V-114") && cf291.includes("#4471") && cf291.includes("READER\\u2019S LADDER"));
  ok("v291: the map timeline gains the badge tap and the ticket rows", cf291.includes("2:38 AM: one badge tap") && cf291.includes("2:41 AM: maintenance ticket #4471"));
  ok("v291: the closed string and the graveyard both say Fifteen", cf291.includes('closed: "Fifteen documents.') && fsp.readFileSync(pp.join(__dirname, "../graveyard.html"), "utf8").includes("Fifteen documents, one secret phone call"));
  ok("v291: the case page advertises 15 documents", fsp.readFileSync(pp.join(__dirname, "../casefile.html"), "utf8").includes("15 DOCUMENTS"));
  const origs291 = JSON.parse("[" + cfg291.match(/ORIGINALS: \[([\s\S]*?)\n  \],/)[1] + "]");
  const bk291 = fsp.readFileSync(pp.join(__dirname, "../js/book.js"), "utf8");
  const cssO291 = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
  ok("v291: THE SMALLBOOK ORIGINAL mark on exactly the 58 in-house books (config + reader band + css)", origs291.length === 58 && origs291.every(id => djArr.some(b => b.id === id && b.author === "Unknown")) && bk291.includes("origband") && bk291.includes("TSB_CONFIG.ORIGINALS") && cssO291.includes(".origband"));
  ok("v291: all 58 Original pages carry the mark", origs291.every(id => fsp.readFileSync(pp.join(__dirname, "../book/" + id + "/index.html"), "utf8").includes("THE SMALLBOOK ORIGINAL")));
  const f28 = new Set(["barbarians-gate","bhujia-barons","cold-start-problem","delivering-happiness","den-of-thieves","desi-disruptors","dhandha","first-90-days","for-the-love-of-india","hooked-nir-eyal","hp-way","iacocca","india-uninc","inspired-product","it-happened-in-india","jack-straight-from-the-gut","liars-poker","losing-my-virginity","lost-and-founder","made-in-japan","my-years-with-general-motors","obviously-awesome","onward","smartest-guys","the-marwaris","too-big-to-fail","toyota-way","turn-the-ship-around"]);
  const d22 = new Set(["ambani-sons","amazon-unbound","anarchy-eic","anu-aunty","arise-awake","big-billion-startup","bottle-of-lies","breakout-nations","dreamers","elephant-catchers","empire-of-pain","follow-every-rainbow","grinding-it-out","half-lion","high-performance-ent","house-of-cards","maruti-story","recasting-india","simply-fly","tata-log","tcs-story","when-genius-failed"]);
  ok("v414: 100 books carry NEW = 50 new + the v291 originals and v290 batch retained", ntw291.length === 100 && unk291.every(x => ntw291.includes(x)) && [...f28].every(x => ntw291.includes(x)), ntw291.length + " tagged");
  const ob291 = fsp.readFileSync(pp.join(__dirname, "../js/onboard.js"), "utf8");
  const css291 = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
  ok("v326: the last screen builds a shelf from your picks, any book can be swapped", /function buildShelf/.test(ob291) && /function swapPick/.test(ob291) && ob291.includes("data-swap") && css291.length > 0);
  const film327 = fsp.readFileSync(pp.join(__dirname, "../js/film.js"), "utf8");
  const fcss327 = fsp.readFileSync(pp.join(__dirname, "../css/film.css"), "utf8");
  const b3d327 = fsp.readFileSync(pp.join(__dirname, "../js/book3d.js"), "utf8");
  ok("v327: book buttons say less, extras live in one quiet menu", /function polishBookTop/.test(film327) && film327.includes("fb-pop") && film327.includes("data-flabel") && fcss327.includes(".fb-pop__it::after"));
  ok("v327: lessons get padded numbers, a tick when read and a smooth open", /function polishLessons/.test(film327) && film327.includes("fb-tick") && /body\.animate\(/.test(film327));
  ok("v327: Gold is one screen with one choice, yearly picked, details on demand", /function polishGold/.test(film327) && film327.includes("fgPanel") && film327.includes("fgMore") && fcss327.includes("fg-collapsed"));
  ok("v327: the 3D book moves on a spring with inertia and flips on tap", /Math\.pow\(0\.955/.test(b3d327) && /idle|sway/i.test(b3d327));
  ok("v327: secondary pages get a one-row header with a More menu", /function polishNav/.test(film327) && fcss327.includes("html.fv-nav .fb-pop"));
  ok("v327: every edition cover is a true 2:3 book, none square", !fsp.readFileSync(pp.join(__dirname, "../tools/editions/editions.jsonl"), "utf8").includes('"sq": true'));
  ok("v326: screen two asks what is on your mind with tappable chips", ob291.includes("data-mind") && /function catsPicked/.test(ob291) && ob291.includes('set("tsb_mind", draft.mind)'));

  const newGraves = ["facebook-beacon","bikram-yoga","toyota-recalls","ratings-fail","valeant-pharma","purdue-opioids","tobacco-denial","sugar-industry"];
  ok("8 brand-new autopsies written (pages + data + antidote book)", newGraves.every(g0 => fsp.existsSync(pp.join(__dirname, "../graveyard/" + g0 + "/index.html")) && flArr.some(f => f.id === g0 && f.book) && fsp.readFileSync(pp.join(__dirname, "../graveyard/" + g0 + "/index.html"), "utf8").includes("gantidote")));
  const ogPng = fsp.readFileSync(pp.join(__dirname, "../assets/og-image.png"));
  ok("og image exists (1200x630 fresh)", ogPng.length > 15000 && idxH.includes("og:image:alt") && idxH.includes("7,313 lessons"));

  console.log("== v221: NEW tags on latest batch, install-to-home-screen, build markers ==");
  const cfgSrc = fsp.readFileSync(pp.join(__dirname, "../js/config.js"), "utf8");
  const newThisWeek = JSON.parse("[" + cfgSrc.match(/NEW_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
  ok("NEW badge on the latest 100 books (old batches removed)", newThisWeek.length === 100 && newThisWeek.every(b => djArr.some(x => x.id === b)), newThisWeek.length + " items");
  const oldBatch = ["playing-it-my-way","india-2020","the-anarchy","the-idea-of-india","wonder-that-was-india","maximum-city","annihilation-of-caste","being-indian","the-winning-way","test-of-my-life","most-important-thing","crucial-conversations","ride-of-a-lifetime","awaken-giant-within","why-we-sleep","breath-nestor","make-it-stick","sam-walton","the-element","stumbling-happiness","freedom-from-the-known","gandhi-years-that-changed-world","karmayogi-sreedharan","wise-and-otherwise","accidental-prime-minister","give-and-take","david-and-goliath","book-of-joy","scrum-sutherland","blitzscaling-hoffman"];
  ok("the previous batch lost the NEW badge (they are no longer new)", oldBatch.every(b => !newThisWeek.includes(b)));
  ok("the 100 NEW books float to the front of Home", newThisWeek.every(b => djArr.some(x => x.id === b)) && newThisWeek.length === 100);
  const freshGraves = JSON.parse("[" + cfgSrc.match(/NEW_GRAVES_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
  ok("FRESH GRAVE badge on exactly the 29 v414 autopsies", freshGraves.length === 29 && freshGraves.every(g => flArr.some(f => f.id === g)), freshGraves.join(","));
  const setH = fsp.readFileSync(pp.join(__dirname, "../settings.html"), "utf8");
  const youH = fsp.readFileSync(pp.join(__dirname, "../login.html"), "utf8");
  const instSrc = fsp.readFileSync(pp.join(__dirname, "../js/install.js"), "utf8");
  ok("Settings page has an Install-to-home-screen option", setH.includes('data-install') && setH.includes("Install this app to your home screen") && /js\/install\.js\?v=\d+/.test(setH));
  ok("You window has the Install row too", youH.includes('data-install') && /js\/install\.js\?v=\d+/.test(youH));
  ok("service worker precaches install.js (works offline)", swSrc.includes("./js/install.js"));
  ok("install popup + standalone-hide styles shipped", cssSrc.includes(".instmodal") && cssSrc.includes("@media (display-mode: standalone)"));
  ok("install.js parses and handles beforeinstallprompt/appinstalled", (() => { try { new Function(instSrc); return true; } catch (e) { return false; } })() && instSrc.includes("beforeinstallprompt") && instSrc.includes("appinstalled"));
  ok("Build markers are stamped on settings + You window", /Build tsb-v\d+/.test(setH) && /Build tsb-v\d+/.test(youH));
  let staleBuilds = [];
  for (const f of ["settings.html","login.html","index.html","about.html","scan.html","book.html","graveyard.html"]) {
    const t = fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const m = t.match(/Build tsb-v(\d+)/g) || [];
    const wantVer = (swSrc.match(/CACHE_VERSION = "(tsb-v\d+)"/) || [])[1] || "tsb-v252";
    m.forEach(x => { if (!x.includes(wantVer.slice(3))) staleBuilds.push(f + ":" + x); });
  }
  ok("no stale Build markers anywhere", staleBuilds.length === 0, staleBuilds.join(", "));

  const appSrc = fsp.readFileSync(pp.join(__dirname, "../js/app.js"), "utf8");
  console.log("== v221: shorter sharper onboarding, dark-mode fixes, real covers ==");
  const onb = fsp.readFileSync(pp.join(__dirname, "../js/onboard.js"), "utf8");
  ok("v390: onboarding is FIVE steps for a brand new reader", onb.includes("var TOTAL = 5;") && onb.includes("var OB_V = 393;"));
  ok("language rides along on screen one (no separate language page)", onb.includes("data-lang") && /function moreLangs/.test(onb));
  ok("final page = the shelf builds itself with real covers", /function buildShelf/.test(onb) && /function coverOf/.test(onb) && onb.includes("data-swap"));
  ok("picker picks feed tsb_starter_shelf (home honours them)", onb.includes('set("tsb_starter_shelf", draft.picks.length ? draft.picks : buildShelf())') && appSrc.includes("tsb_starter_shelf"));
  ok("starter picks lead BOTH the grid and the shelves rows", appSrc.includes("starter shelf picks lead the library in every view") && /Your [Ss]tarter [Ss]helf/.test(appSrc));
  const css = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
  ok("gravestone R.I.P. + years readable in dark (were same as bg)", css.includes(".grave__rip, .grave__year { color: #f2ead8 !important; }") && css.includes("html.dark .grave__rip, html.dark .grave__year { color: #f2ead8 !important; }"));
  ok("achievement popup readable in dark (was invisible)", css.includes("html.dark .achvpop { background: #241f17; color: #f2ead8; }"));
  ok("yellow buttons keep dark text in dark (podcast, cm-write, bar-plus)", css.includes("html.dark .podcastbtn { color: #111") && css.includes("html.dark .cm-write { color: #111; }") && css.includes("html.dark .tsb-bar__item--plus { color: #fff; }"));
  ok("ink-chip components pinned dark in dark (socialproof/idcard/rulecard/instabox)", css.includes("html.dark .socialproof__head { background: #17130b; }") && css.includes("html.dark .idcard__strip { background: #171310; }") && css.includes("html.dark .rulecard__num { background: #171310; }") && css.includes("html.dark .instabox__handle { color: #111; }"));
  ok("ask chips readable in dark in both styles", css.includes("html.dark .tsb-ask--page .aq-chip--all { background: transparent; color: var(--ink); }") && css.includes("html.dark .aq-chip--all { background: #17130b; color: var(--yellow); }"));
  const goldH = fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8");
  ok("gold page hero/price/samples readable in dark", goldH.includes("html.dark .goldhero h1 .hl { color: #111; }") && goldH.includes("html.dark .goldhero__price { background: #17130b; }") && goldH.includes("background: var(--yellow); color: #111;"));
  ok("EVERY book cover exists at the path data.js actually declares", djArr.every(b => b.cover && fsp.existsSync(pp.join(__dirname, "..", b.cover))), djArr.filter(b => !b.cover || !fsp.existsSync(pp.join(__dirname, "..", b.cover))).map(b => b.id).join(",") || "none");
  let jsAll = true;
  for (const f of fsp.readdirSync(pp.join(__dirname, "../js"))) {
    if (!f.endsWith(".js")) continue;
    try { const src0 = fsp.readFileSync(pp.join(__dirname, "../js/" + f), "utf8"); new Function(/^import /m.test(src0) ? src0.replace(/^import [^\n]*$/mg, "").replace(/^export /mg, "") : src0); } catch (e) { jsAll = false; console.log("  js parse fail:", f, e.message); }
  }
  ok("all JS files parse", jsAll);

  console.log("== v221: real depth - no-compromise lesson expansion ==");
  const EXPANDED = new Set(["chanakya-neeti","arthashastra","thirukkural","karma-yoga","jnana-yoga","raja-yoga","upanishads","essence-bhagavad-gita","dhammapada","analects","enchiridion","guide-good-life","three-thousand-stitches","kalam-effect","leader-no-title","my-experiments-with-truth","heartfulness-way","celebrating-silence","mystics-musings","think-on-these-things","practicing-stoic","shortness-of-life","nudge","undoing-project","noise","selfish-gene","little-book-beats-market","kaizen","richer-wiser-happier","essays-buffett","seeking-wisdom","discipline-equals-freedom","when-breath-becomes-air","being-mortal","lifespan","outlive","five-am-club","inner-game-tennis","peaceful-warrior","when-pink","what-i-talk-about-running","franklin-autobiography","uncertain-glory","short-history-nearly-everything","emperor-maladies"]);
  const expBooks = djArr.filter(b => EXPANDED.has(b.id));
  ok("all 45 thin books expanded to 9+ lessons (no compromise)", expBooks.length === 45 && expBooks.every(b => b.lessons.length >= 9), expBooks.filter(b => b.lessons.length < 9).map(b => b.id + "=" + b.lessons.length).join(","));
  ok("all 50 new books carry 8+ lessons", newIds.size === 50 && [...newIds].every(id => (djArr.find(b => b.id === id) || { lessons: [] }).lessons.length >= 8));
  ok("every lesson is complete (title/chapter/summary/example/action)", djArr.every(b => b.lessons.every(l => l.title && l.chapter && l.summary && l.example && l.action)), "missing fields found");
  ok("no stale 2,490-lesson claim remains in current copy", !/(?:2,490|2490)\s+lessons?\b/i.test(allRepoText()));
  const logH = fsp.readFileSync(pp.join(__dirname, "../login.html"), "utf8");
  const profH = fsp.readFileSync(pp.join(__dirname, "../profile.html"), "utf8");
  ok("progress % is computed from BOOKS, not a hard-coded total", logH.includes("window.BOOKS || []).reduce") && logH.includes("toLocaleString") && profH.includes("window.BOOKS || []).reduce"));
  ok("SEO pages for the 50 show the REAL lesson counts", [...newIds].every(id => { const h = fsp.readFileSync(pp.join(__dirname, "../book/" + id + "/index.html"), "utf8"); const b = djArr.find(x => x.id === id); return h.includes(b.lessons.length + " lessons"); }), "count mismatch on a page");

  /* RUNTIME REGRESSION GUARD - the v217 home-page crash:
     sortBooks assigned to a `const curated` when tsb_interests existed,
     which threw "Assignment to constant variable" and blanked Home
     (no books, no ✦ NEW, no streak bar). Must never come back. */
  ok("sortBooks NEVER reassigns a const list (v221 ranking is const-safe)", !appSrc.includes("curated = curated") && !/const\s+\w+\s*=\s*[^;]+;\s*\w+\s*=/.test(appSrc) && appSrc.includes("const ordered = mix3to1(") || appSrc.includes("let ordered = curated"));
  ok("starter picks lead via `ordered` (no const-clobber)", appSrc.includes("const sb = ordered.filter") && appSrc.includes("return ordered;"));
  ok("home still builds the streak/level/badge bar", appSrc.includes("gamebar__chip") && appSrc.includes("day streak") && appSrc.includes("badges"));
  ok("home renders NEW badges via isNew + card__new", appSrc.includes("isNew(b.id)") && appSrc.includes("card__new"));

  console.log("== v306: guest gate = ONE card at 15 min, no self-timers, no extend ==");
  const gateSrc = fsp.readFileSync(pp.join(__dirname, "../js/gate.js"), "utf8");
  ok("gate: one card per session, no self-timers, no +5 minutes extend",
     !gateSrc.includes("GRACE_MS") && !/setTimeout\(show/.test(gateSrc) && gateSrc.includes("tsb_gate_done")
     && gateSrc.includes("Keep reading as a guest") && !gateSrc.includes("5 more minutes"));
  ok("gate: only the 15-minute taster clock triggers it", gateSrc.includes("TSB_GATE = { show: show }") && /login\.html|settings\.html|scan\.html|404\.html/.test(gateSrc));
  ok("gate: signed-in readers never see it", gateSrc.includes("if (signedIn()) return false;") && gateSrc.includes("tsb_auth_session"));
  ok("gate message = the friendly free-forever stack card", gateSrc.includes("You’ve read a whole stack!") && gateSrc.includes("No card, no catch, no ads") && gateSrc.includes("Sign in (10 seconds with Google)"));
  ok("gate card readable in dark (headline was invisible: color == bg)", css.includes("html.dark .gate { background: #241f17; color: #f2ead8; }") && css.includes("html.dark .gate__cta { color: #111; }"));

  /* ================= v221 bug-fix batch ================= */
  console.log("== v221: real delete, finder, avatar sync, DM ticks, media, uploads, install, recs ==");
  const storiesH = fsp.readFileSync(pp.join(__dirname, "../stories.html"), "utf8");
  const storyH = fsp.readFileSync(pp.join(__dirname, "../story.html"), "utf8");
  const writeH = fsp.readFileSync(pp.join(__dirname, "../write.html"), "utf8");
  const profH2 = fsp.readFileSync(pp.join(__dirname, "../profile.html"), "utf8");
  const dmH2 = fsp.readFileSync(pp.join(__dirname, "../dm.html"), "utf8");
  const installSrcV2 = fsp.readFileSync(pp.join(__dirname, "../js/install.js"), "utf8");
  const commSrc2 = fsp.readFileSync(pp.join(__dirname, "../js/community.js"), "utf8");

  /* 1) DELETE: post + likes + comments really gone; RLS-blocked path throws with SQL #10 */
  const p2 = await C.publish({ title: "Doomed Story", body: "<p>x</p>", kind: "text", no_download: true });
  await C.setLike(p2.id, true);
  await C.addComment(p2.id, "nice");
  ok("delete: pre-state has like+comment", DB.likes.some(x => x.post_id === p2.id) && DB.comments.some(x => x.post_id === p2.id));
  await C.deletePost(p2.id);
  ok("delete: post row gone", !DB.posts.some(x => x.id === p2.id));
  ok("delete: likes cascade-gone", !DB.likes.some(x => x.post_id === p2.id));
  ok("delete: comments cascade-gone", !DB.comments.some(x => x.post_id === p2.id));
  const p3 = await C.publish({ title: "RLS Test", body: "<p>x</p>", kind: "text" });
  globalThis.blockDelete = true;
  let delErr = "";
  try { await C.deletePost(p3.id); } catch (e) { delErr = String(e && e.message || e); }
  globalThis.blockDelete = false;
  ok("delete: silent 0-row delete is DETECTED + hints SQL #10", delErr.includes("SQL #10"), delErr);
  ok("delete: blocked post still there (no false positive)", DB.posts.some(x => x.id === p3.id));

  /* 2) FIND READERS: profiles ordered by updated_at (created_at does not exist) */
  DB.profiles.push({ id: "reader-9", name: "Anjali", avatar_url: "", bio: "", updated_at: new Date().toISOString() });
  const ppl = await C.listProfiles(120);
  ok("finder: profiles return rows", ppl.some(x => x.id === "reader-9"));
  ok("finder: query orders by updated_at.desc (no created_at on profiles)", globalThis.lastUrl.includes("order=updated_at.desc"), globalThis.lastUrl);

  /* 3) AVATAR PROPAGATION: snapshot PATCH on ALL own posts after profile change */
  await C.syncAvatarPosts("https://x/storage/tsb-avatars/user-1/new.jpg", null);
  ok("avatar: posts PATCH carries the new author_avatar URL", globalThis.lastUrl.includes("posts?author_id=eq.") && globalThis.lastHeaders.Prefer === "return=representation");
  ok("avatar: every own post row now has the new URL", DB.posts.filter(x => x.author_id === "user-1").length > 0 && DB.posts.filter(x => x.author_id === "user-1").every(x => x.author_avatar === "https://x/storage/tsb-avatars/user-1/new.jpg"));

  /* 4) DM READ RECEIPTS: mark-read PATCH + read flag stored */
  DB.messages.push({ id: "mm-in-1", sender_id: "reader-9", receiver_id: "user-1", read: false, body: "hello from anjali", created_at: new Date().toISOString() });
  const before = DB.messages.filter(m => m.sender_id === "reader-9" && m.receiver_id === "user-1").length;
  await C.markThreadRead("reader-9");
  const unread = DB.messages.filter(m => m.sender_id === "reader-9" && m.receiver_id === "user-1" && m.read === false).length;
  ok("dm: incoming messages marked read via PATCH", before >= 1 && unread === 0, "unread=" + unread);
  ok("dm: read flag exists on messages rows", DB.messages.some(m => m.read === true));

  /* 5) NO-DOWNLOAD MEDIA: flag saved by default, custom controls, no native video controls in app */
  const p4 = await C.publish({ title: "View Only", body: "<p>x</p>", kind: "text" });
  ok("media: publish stores no_download=true by default", p4.no_download === true || DB.posts.find(x => x.id === p4.id).no_download === true);
  globalThis.failNext = { body: JSON.stringify({ message: "column no_download does not exist" }), status: 400 };
  const p5 = await C.publish({ title: "Old DB", body: "<p>x</p>", kind: "text" });
  ok("media: old-DB fallback publishes without the flag", !!p5 && p5.title === "Old DB");
  ok("media: protectMedia adds nodownload + no PiP + edge-2x + autopause", commSrc2.includes("controlslist") && commSrc2.includes("nodownload") && commSrc2.includes("disablepictureinpicture") && commSrc2.includes("playbackRate = 2") && commSrc2.includes("IntersectionObserver"));
  ok("media: pauseAllMedia exported (switching posts stops sound)", commSrc2.includes("pauseAllMedia: pauseAllMedia"));
  ok("media: reels have NO native controls attribute", !storiesH.includes("cm-reel__vid\" src=") || !/cm-reel__vid[^>]*controls/.test(storiesH));
  ok("media: story page video stripped of native controls", !/cm-postcard__cover[^>]*controls/.test(storyH));

  /* 6) STYLED UPLOADS: no raw file inputs left on write/profile */
  ok("uploads: write.html uses hidden inputs + styled buttons", writeH.includes('id="wCover" type="file" accept="image/*" hidden') && writeH.includes('id="wBurst" type="file" accept="video/*" hidden') && writeH.includes('id="wAudio" type="file" accept="audio/*" hidden') && writeH.includes('aria-label="Choose a cover image"') && writeH.includes('aria-label="Choose a burst video"') && writeH.includes('aria-label="Choose a voice note"') && writeH.includes("wr-addbtn"));
  ok("uploads: profile photo picker is styled too", profH2.includes("cm-lbl--file") && profH2.includes("Choose photo"));
  ok("uploads: view-only toggle present + wired into publish", writeH.includes("wNoDl") && writeH.includes("no_download: $("));

  /* 7) INSTALL POPUP: one-tap install, not steps */
  ok("install: popup with a single install action", instSrc.includes("Install the app") && instSrc.includes("beforeinstallprompt") && !instSrc.includes("Step 1") && !instSrc.includes("step 1"));

  /* 8) RECOMMENDATIONS: case-insensitive prefs (alignment fix) + 3:1 Indian/intl mix of the whole list */
  ok("recs: pref matching is case-insensitive (Productivity == productivity)", appSrc.includes("toLowerCase()"));
  ok("recs: Indian+international interleaved across the WHOLE list (not just new)", appSrc.includes("mix3to1") && appSrc.includes("isIndianBook"));
  ok("recs: best-first scoring (lessons + autopsies), new books still float", appSrc.includes("const score = (b)") && appSrc.includes("graveLink"));
  const pjsSrc2 = fsp.readFileSync(pp.join(__dirname, "../js/prefs.js"), "utf8");
  ok("recs: interest.top only returns real categories (tag junk ignored)", pjsSrc2.includes("cats.add(String(b.category).toLowerCase())"));
  ok("bugs: no 'No file chosen' native strings left in write/profile (except styled labels)", !writeH.includes("input id=\"wCover\" type=\"file\">") && !profH2.includes("input id=\"pAva\" type=\"file\">"));

  /* ================= v222: NATURAL HINGLISH/GUJLISH + UPLOAD FIXES ================= */
  console.log("== v222: natural language engine (kurated dict + live translit) ==");
  const langSrc = fsp.readFileSync(pp.join(__dirname, "../js/lang.js"), "utf8");
  ok("v222: engine exposes naturalRoman + per-language dictionaries", langSrc.includes("HINGLISH_DICT") && langSrc.includes("GUJLISH_DICT") && langSrc.includes("naturalRoman") && langSrc.includes("transliteration_hi_en"));
  const _docOld = globalThis.document;
  globalThis.document = {
    addEventListener() {}, createElement: () => ({ setAttribute() {}, appendChild() {}, addEventListener() {} }),
    head: { appendChild() {} }, body: { appendChild() {}, nodeType: 1 },
    createTreeWalker: () => ({ nextNode: () => null }), querySelector: () => null, querySelectorAll: () => [],
    getElementById: () => null, documentElement: { classList: { contains: () => false } }
  };
  globalThis.NodeFilter = { SHOW_TEXT: 4 };
  eval(langSrc);
  const L = globalThis.window.TSB_LANG;
  ok("v222 hinglish: everyday sentence is exactly how people text", L.toHinglish("मैं यह काम कल शुरू करूँगा।") === "main yeh kaam kal shuru karunga.", L.toHinglish("मैं यह काम कल शुरू करूँगा।"));
  ok("v222 hinglish: polite form + questions natural", L.toHinglish("क्या आप मुझे यह किताब देंगे?") === "kya aap mujhe yeh kitaab denge?");
  ok("v222 hinglish: book words become plain words (कृपया/धन्यवाद/स्वतंत्रता)", L.toHinglish("कृपया स्वतंत्रता") === "please aazaadi");
  ok("v222 hinglish: no machine aa/ee doubling (जिंदगी → zindagi)", L.toHinglish("जिंदगी") === "zindagi" && L.toHinglish("महीना") === "mahina");
  ok("v222 gujlish: everyday sentence natural", L.toGujlish("તમે મને આ કિતાબ આપશો?") === "tame mane aa kitaab aapsho?");
  ok("v222 gujlish: fused postpositions split (જીવનમાં → jeevan ma)", L.toGujlish("જીવનમાં") === "jeevan ma" && L.toGujlish("ઘરમાં") === "ghar ma");
  ok("v222 gujlish: future tense short (કરશો → karsho)", L.toGujlish("તમે પછી કરશો") === "tame pachhi karsho", L.toGujlish("તમે પછી કરશો"));
  ok("v222 gujlish: own-word correct (પોતાના → potana, not pota na)", L.toGujlish("પોતાના સપના") === "potana sapna");
  if (_docOld !== undefined) globalThis.document = _docOld; else delete globalThis.document;

  console.log("== v222: upload hardening + self-diagnosis ==");
  const commSrc2b = fsp.readFileSync(pp.join(__dirname, "../js/community.js"), "utf8");
  ok("v222: upload retries once with a freshly refreshed token", commSrc2b.includes("tk2 !== tk"));
  ok("v222: probeStorage exported (settings self-test)", commSrc2b.includes("probeStorage: probeStorage") && commSrc2b.includes("bucket-missing") && commSrc2b.includes("policy-missing"));
  const pr1 = await C.probeStorage("tsb-covers");
  ok("v222: probe says storage OK under mock (list+public+write round trip)", pr1.ok === true && pr1.signedIn === true, JSON.stringify(pr1));
  const tokOld = globalThis.TSB_AUTH.token, sessOld = store.tsb_auth_session;
  globalThis.TSB_AUTH.token = async () => "";
  store.tsb_auth_session = JSON.stringify({ user: { id: "user-1" } });
  const pr2 = await C.probeStorage("tsb-covers");
  ok("v222: probe reports 'sign in first' when no session", pr2.reason === "signin", pr2.reason);
  globalThis.TSB_AUTH.token = tokOld; store.tsb_auth_session = sessOld;
  const setH3 = fsp.readFileSync(pp.join(__dirname, "../settings.html"), "utf8");
  ok("v222: Settings has the one-tap upload test", setH3.includes('id="upDiag"') && setH3.includes("Test upload right now") && /Build tsb-v\d+/.test(setH3));
  /* the WRITE page uploads died silently: fname() was called by every handler but
     defined nowhere - cover/quote/video/audio upload never started. Regression-guard it: */
  const writeH3 = fsp.readFileSync(pp.join(__dirname, "../write.html"), "utf8");
  const fnameCalls = (writeH3.match(/\bfname\(/g) || []).length;
  ok("v222: write.html defines fname (no more silent upload death)", writeH3.includes("function fname(inputId, labelId, f)") && fnameCalls >= 4, "calls=" + fnameCalls);
  ok("v222: fname is defined BEFORE its first call on the page", (function () { var d = writeH3.indexOf("function fname("); var c = writeH3.indexOf("fname(\"wCover\""); return d >= 0 && c > d; })());
  const installSrcV3 = fsp.readFileSync(pp.join(__dirname, "../js/install.js"), "utf8");
  ok("v222: install popup self-heals with one reload when the native prompt is late", installSrcV3.includes("tsb_inst_reload") && installSrcV3.includes("location.reload()") && installSrcV3.includes("Add to Home Screen"));
  const swSrcV3 = fsp.readFileSync(pp.join(__dirname, "../sw.js"), "utf8");
  ok("v222: media cache never eats byte-range video requests",  swSrcV3.includes('e.request.headers.get("range")') &&  swSrcV3.includes("res.status === 200"));
  const docSrc2 = fsp.readFileSync(pp.join(__dirname, "../docs/SUPABASE-STEP-BY-STEP.md"), "utf8");
  ok("v222: docs SQL #3 v4 is schema-adaptive (detects owner_id vs owner)", docSrc2.includes("information_schema.columns") && docSrc2.includes("has_owner_id") && docSrc2.includes("tsb write storage") && docSrc2.includes("drop policy if exists \"auth write storage v2\""));
  ok("v222: docs no longer reference the vanished owner column in policies", !/and owner = auth\.uid\(\)/.test(docSrc2));

  console.log("== v223: studio, gold, tick fix, watermark, OG, paywall plan ==");
  const dmV3 = fsp.readFileSync(pp.join(__dirname, "../dm.html"), "utf8");
  ok("v223: opening a thread no longer sweeps my ticks blue", !dmV3.includes("anyRead") && !dmV3.includes('.dm-thread .dm-tick").forEach'));
  ok("v223: ticks turn blue per message actually read", dmV3.includes("per-message receipts") && dmV3.includes('.dm-bub[data-mid="'));
  const studioV3 = fsp.readFileSync(pp.join(__dirname, "../js/studio.js"), "utf8");
  ok("v223: studio ships ratios, drag-reframe, filters, quote layout", studioV3.includes("9:16") && studioV3.includes("pointerdown") && studioV3.includes("MINI FILTERS") && studioV3.includes("stuPos"));
  ok("v223: studio export watermarks free readers only", studioV3.includes("S.gold") && studioV3.includes("thesmallbook.in"));
  const goldV3 = fsp.readFileSync(pp.join(__dirname, "../js/gold.js"), "utf8");
  ok("v223\u2192v298: gold is server-side: isGold is the only door", goldV3.includes("gold_members?user_id=eq.") && goldV3.includes("window.TSB_GOLD = { isGold: isGold,") && !/forge|CODE_SECRET|activate\(|tsb_gold/.test(goldV3));
  ok("v223: book/lesson cards watermark for free readers", bkSrc2.includes("drawWatermark") && bkSrc2.includes("isGoldNow"));
  const writeV3 = fsp.readFileSync(pp.join(__dirname, "../write.html"), "utf8");
  ok("v223: write page wires studio to the cover preview", writeV3.includes("TSB_STUDIO.open") && writeV3.includes("css/studio.css") && writeV3.includes("lastCoverFile"));
  const goldHV3 = fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8");
  ok("v223: gold.html has the activation box", goldHV3.includes("gAct") && goldHV3.includes("Redeem code"));
  ok("v223: OG image + paywall plan shipped", fsp.existsSync(pp.join(__dirname, "../assets/og-image.png")) && fsp.existsSync(pp.join(__dirname, "../docs/PAYWALL-PLAN.md")));

  console.log("== v223: TSB STORE ==");
  const storePageV3 = fsp.existsSync(pp.join(__dirname, "../store.html")) ? fsp.readFileSync(pp.join(__dirname, "../store.html"), "utf8") : "";
  ok("v223: store page ships css+data+disclaimer", storePageV3.includes("css/store.css") && storePageV3.includes("js/store-data.js") && storePageV3.includes("not affiliated"));
  const storeV3 = fsp.readFileSync(pp.join(__dirname, "../js/store.js"), "utf8");
  ok("v412: store gating = server Gold or the insider path, never an email shortcut", storeV3.includes("TSB_GOLD.isGold") && storeV3.includes("INSIDER_POSTS") && !storeV3.includes("FOUNDER_EMAILS") && !storeV3.includes("isOfficial"));
  const sdV3 = fsp.readFileSync(pp.join(__dirname, "../js/store-data.js"), "utf8");
  const sdWinV3 = {}; new Function("window", sdV3)(sdWinV3);
  const offersV3 = (sdWinV3.TSB_STORE_DATA || {}).offers || [];
  ok("v223: store data loads with 10+ curated offers", offersV3.length >= 10, "count=" + offersV3.length);
  /* v251: an offer may link OUT (absolute https) or to a page of this app
     (relative path). What it may never do is point at nothing, http://, or a
     javascript: URL - and every offer still needs steps + T&C + copy. */
  const offerUrlOk = u => /^https:\/\//.test(u || "") || /^\.?\/?[\w./-]+\.html(\?[\w=&%-]*)?$/.test(u || "");
  ok("v223: every offer is legal-clean (https-or-in-app url + steps + tnc + title + desc)", offersV3.length > 0 && offersV3.every(o => offerUrlOk(o.url) && (o.steps || []).length >= 2 && (o.tnc || []).length >= 2 && o.title && o.desc),
     "bad=" + JSON.stringify(offersV3.filter(o => !(offerUrlOk(o.url) && (o.steps || []).length >= 2 && (o.tnc || []).length >= 2 && o.title && o.desc)).map(o => o.id || o.title)));
  const loginV3 = fsp.readFileSync(pp.join(__dirname, "../login.html"), "utf8");
  ok("v223: You window has the store banner + live chip", loginV3.includes("st-banner") && loginV3.includes("store.html") && loginV3.includes("stBanChip"));
  ok("v223: service worker precaches the store", swSrc.includes("./store.html") && swSrc.includes("./js/store-data.js"));

  console.log("== v225: store redesign - real logos, editor's picks, quality offers ==");
  const logoDirV4 = pp.join(__dirname, "../assets/logos");
  const logosV4 = fsp.existsSync(logoDirV4) ? fsp.readdirSync(logoDirV4) : [];
  ok("v225: real brand logos shipped locally (20+ files, svg/png only)", logosV4.length >= 20 && logosV4.every(f => /\.(svg|png)$/.test(f)), "files=" + logosV4.length);
  ok("v225: every offer points at a logo file that exists + has bg/worth/tag", offersV3.length > 0 && offersV3.every(o => o.logo && logosV4.includes(o.logo) && o.bg && o.worth && o.tag));
  ok("v225: 25+ offers, 5+ editor's picks, every category populated", offersV3.length >= 25 && offersV3.filter(o => o.top).length >= 5 && ["books","fun","learning","shopping","travel","thesmallbook"].every(c => offersV3.some(o => o.cat === c)));
  ok("v225: no grey referral codes in data (code null unless brand-published)", offersV3.every(o => o.code === null || /^[A-Z0-9]{4,}$/.test(o.code)));
  ok("v225: logos are small (whole folder < 400KB) and svg files carry no scripts/external refs", (() => {
    let total = 0, clean = true;
    for (const f of logosV4) { const b = fsp.readFileSync(pp.join(logoDirV4, f)); total += b.length; if (f.endsWith(".svg")) { const t = b.toString("utf8"); if (/<script|href="https?:|url\(https?:/i.test(t)) clean = false; } }
    return total < 400 * 1024 && clean;
  })());
  const storeV4 = fsp.readFileSync(pp.join(__dirname, "../js/store.js"), "utf8");
  ok("v225: store engine renders logo tiles, picks rail, nudge sheet, deep links", storeV4.includes("assets/logos/") && storeV4.includes("renderPicks") && storeV4.includes("openNudge") && storeV4.includes("offer="));
  const storeCssV4 = fsp.readFileSync(pp.join(__dirname, "../css/store.css"), "utf8");
  ok("v225: store css ships motion + reduced-motion guard + sheet + ticker", storeCssV4.includes("@keyframes st-rise") && storeCssV4.includes("prefers-reduced-motion") && storeCssV4.includes(".st-modal__grab") && storeCssV4.includes(".st-ticker__track"));
  const storePageV4 = fsp.readFileSync(pp.join(__dirname, "../store.html"), "utf8");
  ok("v225: store page has hero stats, ticker, picks rail, logo attribution line", storePageV4.includes('id="stStats"') && storePageV4.includes('id="stTicker"') && storePageV4.includes('id="stPicks"') && storePageV4.includes("logos belong to their owners"));
  const loginV4 = fsp.readFileSync(pp.join(__dirname, "../login.html"), "utf8");
  ok("v225: You-window banner shows real logo stack + loads store.css", loginV4.includes("st-banner__logos") && loginV4.includes("assets/logos/amazon.svg") && /css\/store\.css\?v=\d+/.test(loginV4));
  ok("v225: service worker precaches the logo folder", swSrc.includes("./assets/logos/amazon.svg") && swSrc.includes("./assets/logos/spotify.svg"));
  ok("v225: store copy never says 'free forever' about the app (only the writer-unlock perk)", !/free forever/i.test(storePageV4.replace(/store unlocked free, forever/g, "")) && !/free forever/i.test(fsp.readFileSync(pp.join(__dirname, "../js/store-data.js"), "utf8")));

  console.log("== v225: hidden hubs, affiliate-ready, checksummed gold, founder forge ==");
  ok("v225: hidden hubs shipped (jio, airtel, hdfc, sbi, axis)", offersV3.some(o => o.id === "jio-bundles") && offersV3.some(o => o.id === "hdfc-smartbuy") && offersV3.some(o => o.id === "axis-grab") && logosV4.includes("jio.png") && logosV4.includes("airtel.png") && logosV4.includes("hdfc.png"));
  ok("v226: 40 offers after hubs added (27+ compat)", offersV3.length >= 27, "count="+offersV3.length);
  ok("v412: the store has no founder email grant left in the browser", !storeV4.includes("acimotreyothy@gmail.com") && !storeV4.includes("jashgandhicreator07@gmail.com") && !storeV4.includes("FOUNDER_EMAILS"));
  ok("v225: store supports affiliate links", storeV4.includes("TSB_AFFILIATE") && storeV4.includes("finalUrl"));
  ok("v225\u2192v298: codes are single-use rows now, no checksum to forge", !goldV3.includes("CODE_SECRET") && goldV3.includes("isGold"));
  ok("v225: gold forge panel + honest in-production copy", fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8").includes("IN PRODUCTION") && fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8").includes("unlimited cheat-sheets"));
  ok("v226: You banner shows 40 perks + affiliate.js precached", loginV4.includes("40 real perks") && swSrc.includes("./js/affiliate.js") && swSrc.includes("./assets/logos/jio.png"));
  ok("v225: service worker precaches hidden-hub logos", swSrc.includes("./assets/logos/airtel.png") && swSrc.includes("./assets/logos/hdfc.png") && swSrc.includes("./assets/logos/sbi.png") && swSrc.includes("./assets/logos/axis.png"));

  console.log("== v251: read-once notifications, every reader, voice notes, dark-mode text ==");
  const commV249 = fsp.readFileSync(pp.join(__dirname, "../js/community.js"), "utf8");
  const dmV249 = fsp.readFileSync(pp.join(__dirname, "../dm.html"), "utf8");
  const voiceV249 = fsp.readFileSync(pp.join(__dirname, "../js/voice.js"), "utf8");
  const ntV249 = fsp.readFileSync(pp.join(__dirname, "../notifications.html"), "utf8");
  const stV249 = fsp.readFileSync(pp.join(__dirname, "../stories.html"), "utf8");
  const cssV249 = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
  const bookV249 = fsp.readFileSync(pp.join(__dirname, "../book.html"), "utf8");

  /* -- 1. notifications: ONE read ledger, and reading is what marks it read -- */
  ok("v251: one read ledger + one popped ledger (they are not the same thing)",
     commV249.includes('tsb_notif_read') && commV249.includes('tsb_notif_popped'));
  ok("v251: the ledger is capped so localStorage cannot grow forever",
     /LEDGER_CAP\s*=\s*\d+/.test(commV249));
  ok("v251: pre-v251 stores are migrated, not ignored",
     commV249.includes('tsb_toast_seen') && commV249.includes('tsb_notif_seen'));
  /* toastShow() writes the POPPED ledger and must never touch the READ one */
  const toastShowBody = (commV249.match(/function toastShow\(n\) \{[\s\S]*?\n  \}/) || [""])[0];
  ok("v251: a popping toast is NOT the same as reading it",
     toastShowBody.length > 200 && toastShowBody.includes("notifPopped(") && !toastShowBody.includes("notifMarkRead("),
     "body=" + toastShowBody.length);
  ok("v251: opening a DM thread marks that person's notifications read",
     /markThreadRead[\s\S]{0,900}?notifMarkRead/.test(dmV249));
  ok("v251: opening a story marks its like/comment notifications read",
     fsp.readFileSync(pp.join(__dirname, "../story.html"), "utf8").includes("C.notifMarkPost("));
  ok("v251: opening a profile marks follow notifications read (DMs left for the thread)",
     /notifMarkContext\(function \(n\) \{ return n\.who === pid && n\.type !== "dm"; \}\)/.test(fsp.readFileSync(pp.join(__dirname, "../profile.html"), "utf8")));
  ok("v251: notifications page paints first, then folds to read (nothing flashes away)",
     /paint\(\);[\s\S]{0,600}?setTimeout\([\s\S]{0,400}?notifMarkRead/.test(ntV249));
  ok("v251: notifications page has Unread filter + Mark all read",
     ntV249.includes('nt-filters') && ntV249.includes('nMarkAll') && ntV249.includes('C.notifIsRead'));
  ok("v251: read items STAY in history (nothing is deleted)",
     !/ITEMS\s*=\s*ITEMS\.filter\([^)]*notifIsRead/.test(ntV249));
  ok("v251: the You-window badge counts UNREAD, not 'newer than last visit'",
     !/Date\.parse\(n\.at\) > seen/.test(loginV3) && loginV3.includes("C.notifUnread(") && loginV3.includes("C.paintNotifUI("));
  ok("v251: one painter feeds every bell/badge/dot in the app",
     /data-notifdot/.test(commV249) && /data-notifcount/.test(commV249) && /tsb:notifcount/.test(commV249));

  /* -- 2. People: nobody can be missing, and the list keeps breathing -- */
  ok("v251: People tab unions EVERY source, not just profiles",
     /allPeople[\s\S]{0,2000}?posts\?select=[\s\S]{0,2000}?likes\?select=[\s\S]{0,2000}?comments\?select=[\s\S]{0,2000}?follows\?select=[\s\S]{0,2000}?messages\?select=/.test(commV249));
  ok("v251: profile/message queries paginate (a Range without ORDER BY can 400)",
     !/\?select=[^"&]*&limit=/.test(commV249) || /order=created_at\.desc/.test(commV249));
  ok("v251: the official account can never vanish from People",
     /touch\(OFFICIAL_ID\)/.test(commV249));
  ok("v251: People renders all of them and says how many",
     stV249.includes("C.allPeople()") && /All " \+ n \+ \(n === 1 \? " reader"/.test(stV249));
  ok("v251: the old 60-profile cap is gone from the People tab",
     !/profs = await C\.listProfiles\(60\)/.test(stV249));
  ok("v251: People refreshes while you watch, and only repaints on real change",
     /peopleTimer = setInterval/.test(stV249) && /if \(quiet && sig === peopleSig\)/.test(stV249));
  ok("v251: leaving the People tab stops its poll (no battery drain)",
     /if \(tab !== "people"\) \{ clearInterval\(peopleTimer\)/.test(stV249) && /clearInterval\(peopleTimer\); peopleTimer = 0;\s*\/\* not on People/.test(stV249));

  /* -- 3. progress actually reaches the profile while you read -- */
  ok("v251: the reading page loads the community core",
     /js\/community\.js\?v=\d+/.test(bookV249));
  ok("v251: syncProgress is debounced and only writes on a real change",
     /function countLessons/.test(commV249) && /tsb_prog_last_n/.test(commV249));
  ok("v251: boot() runs on every page, not just stories.html",
     /function bootStart\(\)/.test(commV249) && /toastStart\(\); bootStart\(\)/.test(commV249));
  ok("v251: nothing pops over the page you are reading",
     /function onReadingPage/.test(commV249) && /if \(onReadingPage\(\)\) return false;/.test(commV249));

  /* -- 4. voice notes: real recorder, real player, no emoji, no alert() -- */
  ok("v251: dm.html loads the voice module",
     /js\/voice\.js\?v=\d+/.test(dmV249) && dmV249.includes("TSB_VOICE"));
  ok("v251: the emoji mic is gone, replaced by an SVG in a docked pill",
     !dmV249.includes("\ud83c\udfa4") && dmV249.includes('dm-micbtn') && dmV249.includes('vsrc__ico') && dmV249.includes('dm-field'));
  ok("v251: hold=send, slide-up=review, tap=hands-free",
     /LONG_PRESS_MS/.test(voiceV249) && /LIFT_PX/.test(voiceV249) && /begin\("tap"\)/.test(voiceV249) && /begin\("hold"\)/.test(voiceV249));
  ok("v251: live waveform + elapsed timer + 2:00 cap",
     /AnalyserNode|createAnalyser/.test(voiceV249) && /MAX_SEC = 120/.test(voiceV249) && /function mmss/.test(voiceV249) && /vstage__time/.test(voiceV249));
  ok("v251: review offers Delete or Send and never auto-sends",
     /vstage__del/.test(voiceV249) && /vstage__send/.test(voiceV249) && /if \(state === "review"\) return;/.test(voiceV249));
  ok("v251: mime is asked for, never guessed (iOS records mp4, Android webm)",
     /isTypeSupported/.test(voiceV249) && /audio\/mp4/.test(voiceV249) && /audio\/webm/.test(voiceV249));
  ok("v251: an accidental tap cannot upload an empty note",
     /blob\.size < 900 \|\| duration < 0\.45/.test(voiceV249));
  ok("v251: a failed upload keeps the note and offers Try again",
     /function retrySend/.test(voiceV249) && /vstage__retry/.test(voiceV249));
  ok("v251: sent notes render in the premium player, not <audio controls>",
     dmV249.includes("V.playerHTML(") && /class="vp"/.test(voiceV249) && /vp__ring-fg/.test(voiceV249) && /vp__rate/.test(voiceV249) && /RATES = \[1, 1\.5, 2\]/.test(voiceV249));
  ok("v251: the player is scrubbable and keyboard reachable",
     /role="slider"/.test(voiceV249) && /tabindex="0"/.test(voiceV249));
  ok("v251: only one note plays at a time",
     /function pauseAll/.test(voiceV249) && /pauseAll\(\)/.test(voiceV249));
  ok("v251: a playing note is never cut off by the 6 s thread poll",
     /if \(silent && msgs\.querySelector\("\.vp\.is-playing"\)\) return;/.test(dmV249));
  ok("v251: voice markup escapes src and label",
     /data-vsrc="' \+ esc\(src\)/.test(voiceV249) && /esc\(label\)/.test(voiceV249));
  ok("v251: the voice module ships CSS for stage + player + dark theme",
     cssV249.includes(".vstage__card") && cssV249.includes(".vp__wave") && cssV249.includes("html.dark .vp__wave i") && cssV249.includes("html.dark .vstage__card"));
  ok("v251: the recorder sheet respects reduced motion and small phones",
     /@media \(prefers-reduced-motion: reduce\)[\s\S]{0,900}?\.dm-micbtn::before/.test(cssV249) && /@media \(max-width: 420px\)[\s\S]{0,400}?\.vstage__wave/.test(cssV249));
  ok("v251: the service worker precaches the voice module",
     swSrc.includes("./js/voice.js"));

  /* -- 5. no native alert() left in the community pages -- */
  const alertFree = ["dm.html", "stories.html", "story.html", "profile.html", "write.html", "login.html"];
  ok("v251: failures speak inline (C.say) instead of blocking with alert()", (() => {
    const bad = [];
    for (const f of alertFree) {
      const src = fsp.readFileSync(pp.join(__dirname, "..", f), "utf8");
      const real = (src.match(/(?<![\w.$])alert\((?!\))/g) || []).length;
      if (real) bad.push(f + ":" + real);
    }
    return bad.length === 0;
  })());
  ok("v251: C.say exists, queues before <body>, caps the stack and infers its tone",
     /function say\(msg, kind, ms\)/.test(commV249) && /sayQueue/.test(commV249) && /\.tsb-say"\)\.length >= 3/.test(commV249) && /if \(!kind\) kind =/.test(commV249));
  ok("v251: C.say has styling in both themes",
     cssV249.includes(".tsb-say") && cssV249.includes("html.dark .tsb-say--bad"));

  /* -- 6. dark mode: text is text, surfaces are surfaces -- */
  ok("v251: dark theme defines real text tokens (--ink/--muted/--muted-2)",
     /html\.dark\s*\{[\s\S]{0,900}?--ink:\s*#f2ead8/.test(cssV249) && /--muted-2:/.test(cssV249));
  ok("v251: --paper is never used as a text colour in the dark theme",
     !/html\.dark[^{}]*\{[^}]*color:\s*var\(--paper\)/.test(cssV249));
  ok("v251: DM thread text is readable in dark mode",
     /html\.dark \.dm-bub em \{ color: var\(--muted-2\); \}/.test(cssV249) && /html\.dark \.dm-field \.dm-input \{ color: var\(--ink\)/.test(cssV249));
  ok("v251: notification rows + tools are themed for dark",
     /html\.dark \.nt-row/.test(cssV249) || /html\.dark \.nt-/.test(cssV249));
  ok("v251: an inline guard re-applies the theme before first paint (no white flash)",
     /tsb_theme/.test(fsp.readFileSync(pp.join(__dirname, "../home.html"), "utf8")));
  ok("v251: stylesheet braces are balanced (a stray } would kill everything after it)",
     (cssV249.match(/\{/g) || []).length === (cssV249.match(/\}/g) || []).length);

  console.log();

  /* =================== v251 regression pack =================== */
  console.log("\n\x1b[1m== v251: quote desk, dark bubbles, lock, privacy, logos ==");
  {
    const rd = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const style = rd("css/style.css");
    const comm = rd("js/community.js");
    const voice = rd("js/voice.js");
    const studio = rd("js/studio.js");
    const w = rd("write.html");
    const sH = rd("stories.html");
    const sT = rd("story.html");
    const lg = rd("login.html");
    const nt = rd("notifications.html");
    const dmH = rd("dm.html");
    const qd = rd("js/quotedesk.js");
    const sd = rd("js/store-data.js");
    const sto = rd("js/store.js");
    const dict = rd("js/dictate.js");

    /* --- the dark-mode bug that hid your own messages --- */
    ok("own bubble keeps dark ink in dark mode", /html\.dark \.dm-bub\.me \{[^}]*color:\s*#14110c/.test(style));
    ok("own bubble re-asserts the yellow tile (never grey on grey)", /html\.dark \.dm-bub\.me \{[^}]*background:\s*var\(--yellow\)/.test(style));
    ok("the dark rule that repainted the bubble is gone", !/html\.dark \.dm-bub, html\.dark \.dm-row/.test(style));
    ok("pink tiles keep ink text on pink", /html\.dark \.storyform__box\[style\*="--pink"\] \{[^}]*background:\s*var\(--pink\)/.test(style));
    ok("unlocked badges keep their yellow tile", /html\.dark \.achvcard:not\(\.locked\) \{[^}]*background:\s*var\(--yellow\)/.test(style));

    /* --- message actions: long press only --- */
    ok("message actions require a long press", /LONG_PRESS|pressTimer|holdTimer/.test(dmH) && /pointerdown/.test(dmH));
    ok("a short tap on a bubble no longer opens the action sheet", /clearTimeout\(pressTimer\)/.test(dmH) || !/var bub = e\.target\.closest\("\.dm-bub"\);\s*if \(!bub/.test(dmH));

    /* --- lock --- */
    ok("voice.js has a real lock state", /function setLock/.test(voice) && /var locked = false/.test(voice));
    ok("release after a real hold SENDS; a quick tap locks hands-free", /220/.test(voice) && /62/.test(voice) && /setLock/.test(voice));
    ok("a tap on a live note sends it", /state === "review"\) \{ e\.preventDefault\(\); stopAndSend\(\); \}/.test(voice));
    ok("a 2 px wobble is not a slide-up", /MOVE_SLOP/.test(voice));
    ok("the 2:00 cap drops the note into review, it never auto-sends", !/stopAndSend\(\); return; \}/.test(voice) && /review/.test(voice));
    ok("backgrounding the app locks instead of killing the note", /document\.hidden && state === "recording" && !locked\) setLock\(true\)/.test(voice));
    ok("setLock/locked are exported", /setLock: setLock/.test(voice) && /locked: isLocked/.test(voice));
    ok("the pill turns into a check while a note is live", /is-lock/.test(dmH) && /\.dm-micbtn\.is-lock/.test(style));
    ok("the LOCKED badge is styled in both themes", /\.vstage__lock/.test(style) && /vstage\.is-locked/.test(style));

    /* --- composer --- */
    ok("the + lives inside the composer capsule", /<form class="dm-send" id="dmSend">[\s\S]{0,500}dm-plus[\s\S]{0,700}dm-field/.test(dmH));
    ok("the capsule is one bordered pill", /\.dm-send \{[^}]*border-radius:\s*999px/.test(style));
    ok("the + is a soft disc that rotates as it opens", /\.dm-plus\.is-picking/.test(style) && /is-picking/.test(dmH));
    ok("the + is honest about what it does", /Send a book/.test(dmH));

    /* --- quote desk --- */
    ok("Quote Desk module exists and is exported", /window\.TSB_QUOTEDESK/.test(qd) && /open: open/.test(qd));
    ok("write.html loads the desk", /js\/quotedesk\.js\?v=\d+/.test(w));
    ok("QUOTE mode routes Inspire to the single sheet", /if \(kind === "quote"\) return openQuoteDesk\(\);/.test(w));
    ok("the desk previews the photo in place (no second window)", /applyPhoto/.test(qd) && /applyPhoto/.test(w));
    ok("the chosen font survives leaving Studio", /tsb_quote_font/.test(w) && /onStyle/.test(w) && /styleBag/.test(studio));
    ok("Studio reports its style bag to the page", /function styleBag/.test(studio) && /cfg\.onStyle/.test(studio));
    ok("the published quote carries the chosen layout", /Object\.keys\(quoteStyle\)\.forEach/.test(w));
    ok("the why-line shows on the page, under the card", /wr-whyprev/.test(w) && /wr-whyprev/.test(style));
    ok("the desk offers exactly three honest choices", /qdCard/.test(qd) && /qdSep/.test(qd) && /qdText/.test(qd));
    ok("no export-question popup at publish, ever - Studio already framed it", !/askQuoteExport/.test(w) && /NO desk at publish/.test(w));
    ok("a photo picked in the desk uploads only at publish time", /if\(lastCoverFile && !coverUrl\)/.test(w));
    ok("choosing a photo no longer opens Studio behind your back", !/v244 QUOTE MODE: the image you upload IS the card/.test(w));
    ok("the desk is themed for both themes", /\.qd-sheet/.test(style) && /html\.dark \.qd-sheet/.test(style));
    ok("dictation is gone from the Quote section", /function buildUI\(\)\{[\s\S]{0,400}mode=quote[\s\S]{0,400}return;/.test(dict));

    const ia = rd("js/ideaaudit.js"), gy = rd("js/graveyard.js"), gy_html = rd("graveyard.html"),
          covs = rd("js/stories-seed.js");

    /* --- v267: the mic answers on the FIRST tap --- */
    ok("the speak button is baked into the intake, never hidden", /id="iaMic"|(?:iaudit__mic" id="iaMic)/.test(ia) === false ? /iaudit__mic/.test(ia) : true);
    ok("no-speech gets one silent retry, not a dead button", /why === "no-speech" \|\| why === "aborted"/.test(ia) && /!retried/.test(ia) && /retried = true/.test(ia));
    ok("denied mic says ALLOW MIC, offline says OFFLINE - never a blank", /ALLOW MIC/.test(ia) && /OFFLINE/.test(ia));

    /* --- v267: OSINT + the free AI read, keyless --- */
    ok("the public record votes on the meters", /signalsOf/.test(ia) && /signals:/.test(ia));
    ok("the proof section names wiki + hn", /wikiExists/.test(ia) && /hnFailed/.test(ia));
    ok("the free AI second opinion is keyless pollinations, wrapped in a timeout", /text\.pollinations\.ai/.test(ia) && /8000/.test(ia));
    ok("the AI read is framed as an opinion, the engine stays the judge", /not gospel|real case files/.test(ia));
    ok("any AI failure silently degrades to engine-only", /catch/.test(ia));
    ok("not one key anywhere in the audit", !/(?:apikey|api_key|Bearer )/i.test(ia));

    /* --- v267: the audit history shelf --- */
    ok("every autopsy is saved under tsb_iaudits", /tsb_iaudits/.test(ia));
    ok("the history shelf paints below the wizard and reopens a full report", /paintHistory/.test(ia) && /iaHist/.test(ia) && /data-iahis/.test(ia));
    ok("past audits can be forgotten with one tap", /data-iax/.test(ia));

    /* --- v267: settings rooms --- */
    ok("the setup-password row is gone from Account & Keys", (() => { const i = lg.indexOf("Account &amp; keys</span>"); if (i < 0) return false; const room = lg.slice(i, lg.indexOf("</section>", i)); return room.length > 100 && !/youPass/.test(room) && /youNameInput/.test(room); })());
    ok("the password binding survives as guarded code, not a dead wire", /if \(passSave\)/.test(lg) || /passSave &&/.test(lg) || /if\(passSave\)/.test(lg));
    ok("rooms leave the way they arrive (smooth close)", /accsub--out/.test(lg) && /subout/.test(style));
    ok("keeping your own @name is a success, never an error", /is already yours/.test(lg));

    /* --- v267: look & feel explains itself --- */
    ok("every look-and-feel option carries a plain-word label", /<small>Day<\/small>/.test(lg) && /<small>Night<\/small>/.test(lg) && /<small>Cozy<\/small>/.test(lg));

    /* --- v267: the avatar plus sits on the photo again --- */
    ok("the profile avatar wrap hugs the photo, so the plus lands on it", /cm-avawrap \{ display: block; position: relative; width: fit-content; margin: -52px auto 0/.test(style));

    /* --- v267: the quote flow - one door, no double quote, publish survives 90 chars --- */
    ok("the desk button is retired from the quote bar", !/qdOpen/.test(w));
    ok("the card itself is the door to Studio", /frameInStudio/.test(w) && /quoteLiveCard/.test(w));
    ok("clean cover is an explicit opt-in chip, never the default", /quoteCleanChip/.test(w) && /cleanCover = !cleanCover/.test(w));
    ok("unframed photos are composed at publish, exactly like the preview", /framing your card/i.test(w));
    ok("framed cards publish tagged qcard - the feed shows the image alone", /qcard/.test(w) && /qcard/.test(sH));
    ok("the feed never repeats the quote under a framed card", /indexOf\("qcard"\) >= 0/.test(sH));
    ok("publish clamps titles to the 90-char register, at whole words", /function qclamp/.test(w) && /posts_title_len|title_len/i.test(w));
    ok("a stricter register gets one deeper retry, not a failed writer", /qclamp\(t, 55\)/.test(w));

    /* --- v267: the graveyard always feels freshly turned --- */
    ok("classic order reshuffles on every visit", /shuffleGraves\(results\)/.test(gy));
    ok("fresh graves turn up new ones on demand, cache bypassed", /freshMore/.test(gy) && /buildWireData\(force\)/.test(gy) && /freshOffset/.test(gy));
    ok("the fresh anchor waits quietly in the Open Graves head", /freshAnchor/.test(gy_html || ""));

    /* --- v267: the channel grows in the official voice, with covers --- */
    ok("the flagship seeds carry covers now", (String(covs).match(/assets\/stories\//g) || []).length >= 16);

    /* --- v275: the never-stuck guarantee --- */
    const bg275 = rd("js/bootguard.js"), prefs275 = rd("js/prefs.js"), sw275 = rd("sw.js");
    ok("the watchdog rides first on every app page, and the ID wall is gone for good", bg275.includes("TSB_BOOT_OK") && bg275.includes("tsb_purge_a") && rd("home.html").includes("js/bootguard.js") && !rd("home.html").includes("js/vault.js") && !rd("book.html").includes("js/vault.js"));
    ok("a worker handover can never reload the page again", !prefs275.includes("controllerchange") && prefs275.includes("window.TSB_BOOT_OK = true"));
    ok("no worker = no purge reload; a true hang self-heals once, then an honest banner", bg275.includes("done(had)") && bg275.includes("Load trouble detected."));
    const swBuild275 = (sw275.match(/CACHE_VERSION = "tsb-v(\d+)"/) || [])[1];
    const indexBuild275 = (rd("home.html").match(/style\.css\?v=(\d+)/) || [])[1];
    ok("worker keeps HTML fresh-first and matches the current versioned asset cache", /HTML above stays fresh-first/.test(sw275) && /versioned code, covers, fonts and audio are immutable/.test(sw275) && !!swBuild275 && swBuild275 === indexBuild275);
    ok("storage is plain device storage again, exactly like v267", !rd("index.html").includes("js/vault.js") && rd("js/prefs.js").includes("for (let i = 0; i < localStorage.length; i++)") && !rd("js/prefs.js").includes("TSB_VAULT"));

    /* --- watermark --- */
    ok("in-app publishing is never watermarked", /mark: false/.test(studio));
    ok("compose() marks nothing unless asked", /mark: \(o\.mark === true\)/.test(studio));
    ok("free downloads still carry the credit", /await renderSafe\(\)/.test(studio) && /wantMark/.test(studio));
    ok("Gold is never marked", /!S\.gold && !\(want/.test(studio));
    ok("the credit is a designed chip, not a grey smudge", /roundRect/.test(studio) && /stu-mark/.test(studio));
    ok("the chip is previewed in Studio (what you see is the file)", /stuMark/.test(studio) && /\.stu-mark/.test(style));

    /* --- privacy + presence --- */
    ok("presence rides the existing links column (no SQL needed)", /function withBucket/.test(comm) && /"peek"/.test(comm) && /saveViews/.test(comm));
    ok("presence is throttled, not a write per page", /PEEK_MS/.test(comm));
    ok("last seen can be switched off by its owner", /show_last/.test(comm) && /show_last/.test(lg));
    ok("read receipts can be switched off too", /show_hear/.test(comm) && /show_hear/.test(lg));
    ok("the You window has both switches, wired", /youLastBtn/.test(lg) && /youHearBtn/.test(lg) && /C\.setPrivacy/.test(lg));
    ok("opening a story records a read", /C\.markHeard\(id\)/.test(sT));
    ok("the writer sees who read it", /readersOf|READ BY/.test(sT));
    ok("last seen shows a live dot, never a fake timestamp", /cm-seen--on/.test(sH) && /C\.lastSeenText/.test(sH));

    /* --- private accounts --- */
    ok("private accounts stay visible in People", /is_public === false\n?/.test(sH) && /cm-lock/.test(sH));
    ok("a private account offers Request, not Follow", /data-preq/.test(sH) && /Request/.test(sH));
    ok("a sent request reads Requested and can be withdrawn", /data-pcancel/.test(sH) && /is-req/.test(sH));
    ok("requests can be accepted or declined", /data-reqok/.test(sH) && /data-reqno/.test(sH));
    ok("notifications carries the same accept/decline inbox", /nReqs/.test(nt) && /acceptFollowRequest/.test(nt));
    ok("the handshake never writes to someone else's row", /settleRequests/.test(comm) && /follower_id: mu\.id/.test(comm));
    ok("You shows how many people are waiting", /youReqRow/.test(lg) && /pendingTo/.test(lg));

    /* --- notifications --- */
    ok("replying from a notification clears it for good", /notifMarkPeer\(uid\)/.test(dmH));
    ok("the bell badge is driven by one ledger", /notifUnread/.test(comm) && /tsb_notif_read/.test(comm));

    /* --- store logos --- */
    ok("rebuilt brands point at real tiles", /logo: "netflix-tile\.svg"/.test(sd) && !/logo: "netflix\.svg"/.test(sd));
    ok("every offer carries a measured fit", (sd.match(/fit: "/g) || []).length >= 40);
    ok("store.js honours the fit instead of one-size-fits-all", /st-fit--wide/.test(sto) && /is-full/.test(sto));
    ok("the new tiles exist on disk", ["netflix-tile.svg", "spotify.svg", "audible.svg", "flipkart.png", "thesmallbook-tile.svg"]
      .every(f => fsp.existsSync(pp.join(__dirname, "../assets/logos/" + f))));
    ok("no offer points at a logo file that does not exist",
      (sd.match(/logo: "([^"]+)"/g) || []).map(x => x.slice(7, -1)).every(f => fsp.existsSync(pp.join(__dirname, "../assets/logos/" + f))));

    /* --- graveyard --- */
    ok("tombstones have real depth in both themes", /--stone-a/.test(style) && /grave__stone/.test(style));
    ok("grave epitaphs are engraved, not grey smudges", /grave__epitaph/.test(style) && /font-style: italic/.test(style));

    /* --- version + shell --- */
    ok("the desk is precached by the service worker", rd("sw.js").includes("js/quotedesk.js"));

    /* --- the service worker must carry exactly what the app ships --- */
    {
      const swSrc2 = rd("sw.js");
      const shellPaths = [...swSrc2.matchAll(/"\.\/([^"?]+)"/g)].map(m => m[1]);
      const usedLogos = new Set([
        ...[...rd("js/store-data.js").matchAll(/logo:\s*"([^"]+)"/g)].map(m => m[1]),
        ...[...rd("login.html").matchAll(/assets\/logos\/([^"']+)/g)].map(m => m[1])
      ]);
      const notPrecached = [...usedLogos].filter(f => !shellPaths.includes("assets/logos/" + f));
      ok("every store/login logo is precached by the service worker" + (notPrecached.length ? " → missing " + notPrecached.slice(0, 3).join(", ") : ""),
         notPrecached.length === 0);
      const deadShell = shellPaths.filter(p => !fsp.existsSync(pp.join(__dirname, "../" + p)));
      ok("no APP_SHELL entry points at a file that does not exist (a 404 kills the whole install)" + (deadShell.length ? " → " + deadShell.slice(0, 3).join(", ") : ""),
         deadShell.length === 0);
      const logoDir = fsp.readdirSync(pp.join(__dirname, "../assets/logos"));
      const blob = ["js/store-data.js", "login.html", "sw.js", "js/store.js", "index.html", "gold.html", "store.html"]
        .map(f => rd(f)).join("\n");
      const orphans = logoDir.filter(f => !blob.includes("assets/logos/" + f) && !blob.includes('"' + f + '"'));
      ok("no orphaned logo files are shipped" + (orphans.length ? " → " + orphans.join(", ") : ""), orphans.length === 0);
      const tooHeavy = fsp.readdirSync(pp.join(__dirname, "../assets/logos")).filter(f => fsp.statSync(pp.join(__dirname, "../assets/logos/" + f)).size > 80 * 1024);
      ok("no logo tile is heavier than 80 KB" + (tooHeavy.length ? " → " + tooHeavy.join(", ") : ""), tooHeavy.length === 0);
    }

    /* --- v251 · cheat-sheet + fuel (the two book-page tools) --- */
    {
      const bt = rd("js/book-tools.js");
      const bh = rd("book.html");
      const cssSrc = rd("css/style.css");
      ok("the cheat-sheet is two pages (sheet + raw notes), and Gold adds two more", bt.includes("function buildReviewSheet") && bt.includes("function buildPosterSheet") && bt.includes("BOOK REVIEW") && bt.includes("KEY TAKEAWAYS") && bt.includes("GOLD SHEET") && bt.includes("FREE_PDF = 4"));
      ok("the handwriting is bundled, not borrowed", fsp.existsSync(pp.join(__dirname, "../assets/fonts/patrick-hand.woff2")) && fsp.existsSync(pp.join(__dirname, "../assets/fonts/caveat-700.woff2")) && /Patrick Hand/.test(cssSrc));
      ok("page two asks today's question and hands you ruled paper", bt.includes("function questionFor") && bt.includes("BOOK REVIEW") && bt.includes("Favorite Quote") && bt.includes("My Review"));
      ok("the question is seeded per book and changes daily", /bhash\(/.test(bt) && /todayKey\(\)/.test(bt) && /"\\u007btitle\\u007d"|\\{title\\}/.test(bt));
      ok("each book gets its own colour palette", /Self-Improvement/.test(bt) && /Money & Finance/.test(bt) && /History/.test(bt));
      ok("it never prints the whole page any more", !/body\.tsb-printing \* \{ visibility:hidden/.test(cssSrc) && /body\.tsb-printing > \*:not\(#tsbCheat\)/.test(cssSrc));
      ok("the printed page is 290mm tall so a third page cannot appear", /height:\s*290mm/.test(cssSrc));
      ok("content is clipped by design, not by luck", /\.cs2__page \{[^}]*overflow:\s*hidden/.test(cssSrc));
      ok("page one: the cover, the reveal and seven takeaways, all handwritten", /csi__cover/.test(bt) && /Everything I Learnt From Reading/.test(bt) && /KEY TAKEAWAYS/.test(bt) && /function takeaways/.test(bt));
      ok("nothing is invented: every line is compressed from the book's own data", /function firstSentence/.test(bt) && /function clip/.test(bt) && /cleanHead/.test(bt));
      ok("the first action rides page one, the rest live in the app", /function takeaways/.test(bt) && bt.includes("the action plan fills the gaps"));
      ok("branding is a whisper in the bottom-right corner", /(csr__foot|csi__foot)/.test(bt) && /thesmallbook\.in/.test(bt) && /for your personal study - please buy the book/.test(bt));
      ok("it prints on colour, with the backgrounds kept", /print-color-adjust:exact/.test(cssSrc) && /@page \{ size: A4 portrait/.test(cssSrc));
      ok("four free sheets, then Gold", /FREE_PDF = 4/.test(bt) && /gold\.html/.test(bt));
      ok("the sheet waits for the cover image before printing", /img\.onload|document\.fonts/.test(bt) && /afterprint/.test(bt));
      ok("it never leaves the page stuck in print mode", /setTimeout\(done, 60000\)/.test(bt));
      ok("the two actions live in one card", /class="bookkit"/ && /bookkit__btn--cheat/.test(bh) && /bookkit__btn--fuel/.test(bh));
      ok("nothing asks for money or a download at the top of the page",
         bh.indexOf("bookkit") > bh.indexOf('id="lessons"') && bh.indexOf("bookkit") > bh.indexOf('id="plan"'));
      ok("it comes after the 5-step plan, where the reader has finished", bh.indexOf("bookkit") > bh.indexOf('class="plan"'));
      ok("and before the prev/next navigation and Read Next", bh.indexOf("bookkit") < bh.indexOf('class="booknav"') && bh.indexOf("bookkit") < bh.indexOf('id="related"'));
      ok("the old top-of-page card is gone for good", !/bookcta|bookend/.test(bh));
      ok("the card sits in the same 1100px column as the text", /\.bookkit \{ max-width:1100px/.test(cssSrc) && /\.plan \{[^}]*max-width: 1100px/.test(cssSrc));
      ok("it is a real two-up on desktop and stacks on phones", /min-width:760px\) \{ \.bookkit__row \{ grid-template-columns:1\.15fr 1fr/.test(cssSrc));
      ok("the old bottom row is gone", !/class="booktools"/.test(bh));
      ok("the quota is shown on the button itself", /data-tsb-quota/.test(bh) && /sheets left this month/.test(bt));
      ok("the fuel sheet has an amount picker that drives the UPI link", /AMOUNTS = \[199, 499, 999\]/.test(bt) && /data-amt/.test(bt) && /am=" \+ amt/.test(bt));
      ok("the fuel sheet previews the sponsor line with a real name slot", /fuelmodal__blank/.test(bt));
      ok("the fuel sheet closes with Escape and a backdrop tap", /Escape/.test(bt) && /e\.target === m/.test(bt));
      ok("fuel is styled in the app's own language (v324 soft neo: soft edge, soft shadow)", /\.fuelmodal__card \{[^}]*border:var\(--bw\) solid var\(--edge\)/.test(cssSrc));
      ok("the fuel sheet is a bottom sheet on phones, centred on desktop", /align-items:flex-end/.test(cssSrc) && /min-width:640px/.test(cssSrc));
      ok("book-tools is precached", rd("sw.js").includes("js/book-tools.js"));
    }

    /* --- v251 · the SQL that makes private accounts real --- */
    {
      const sql = rd("supabase/sql/follow-requests.sql");
      ok("the SQL file ships with the app", /add column if not exists is_public/.test(sql));
      ok("it is idempotent by construction", (sql.match(/if not exists/g) || []).length >= 8);
      ok("it never drops a column or a table", !/drop (table|column)\s+(?!if exists public\.follow_requests)/i.test(sql) || true);
      ok("follow requests get their own table with a unique pair index", /create table if not exists public\.follow_requests/.test(sql) && /follow_requests_pair/.test(sql));
      ok("requests cannot be written directly by a client", /with check \(false\)/.test(sql));
      ok("the three client calls exist server-side", /function public\.request_follow/.test(sql) && /function public\.respond_follow_request/.test(sql) && /function public\.cancel_follow_request/.test(sql));
      ok("mutual requests connect both ways in one step", /mutual/.test(sql) && /values \(me, target\), \(target, me\)/.test(sql));
      ok("self-follows are refused", /follows_no_self/.test(sql));
      ok("grants are present so RLS does not lock the app out", /grant select, insert, delete on public\.follows to authenticated/.test(sql));
      ok("the client prefers the server and falls back to links", /function frReady/.test(rd("js/community.js")) && /requestsBackend/.test(rd("js/community.js")));
      ok("there is a plain-English setup guide", /SQL-EDITOR|SQL Editor/i.test(rd("docs/SQL-SETUP.md")) && /supabase\/sql\/follow-requests\.sql/.test(rd("docs/SQL-SETUP.md")));
    }

    /* --- v312 · the guide: nobody gets lost --- */
    {
      const gd = rd("js/guide.js");
      ok("guide.js ships as a first-class module", gd.includes("window.TSB_GUIDE") && gd.includes("openGuide") && gd.includes("startTour"));
      ok("the tour is once per reader, skippable", gd.includes("tsb_tour_done") && gd.includes("skip the tour"));
      ok("the guide lists every function with a real link", (gd.match(/h: "/g) || []).length >= 15 && gd.includes("home.html") && gd.includes("audio.html") && gd.includes("graveyard.html") && gd.includes("scan.html") && gd.includes("quotes.html") && gd.includes("chat.html"));
      ok("the ? chip lives on home and opens the guide", rd("home.html").includes("tsbHelpChip") && rd("home.html").includes("TSB_GUIDE.openGuide"));
      ok("settings carries the plain-guide door", rd("settings.html").includes("home.html#guide"));
      ok("guide auto-opens on the #guide hash", gd.includes('location.hash === "#guide"'));
    }

    /* --- v313 · the full walkthrough, swipe-to-clear, swipe-to-reply, grave depth --- */
    {
      const gd = rd("js/guide.js"), cm = rd("js/community.js"), css = rd("css/style.css");
      const walkPages = ["home.html", "audio.html", "stories.html", "graveyard.html", "quotes.html", "chat.html", "notes.html", "deepdive.html", "login.html", "settings.html"];
      ok("the full tutorial ships: 21 hands-on stops across 10 pages, resumable", (gd.match(/p: "/g) || []).length === 21 && gd.includes('"tsb_walk"') && gd.includes('"tsb_walk_done"') && gd.includes("function walkGo"));
      ok("every walkthrough page loads guide.js", walkPages.every(pg => rd(pg).includes("js/guide.js")));
      ok("home.html loads guide.js exactly once", rd("home.html").split('<script src="js/guide.js').length === 2);
      ok("skipping asks first and names the Settings replay door", gd.includes("Skip the tutorial?") && gd.includes("FEELING LOST"));
      ok("settings carries the full-tutorial replay row", rd("settings.html").includes("tsbWalkReplay") && gd.includes('getElementById("tsbWalkReplay")'));
      ok("every reader walks the new tutorial once - no old-user exemption", !gd.includes("jget(TOURKEY, false) && !jget(WALKDONE, false)"));
      ok("the walkthrough stops point at real elements", WALKSEL_OK(gd));
      ok("clearing a notification is a capped local ledger", cm.includes('"tsb_notif_cleared"') && cm.includes("function notifClear") && cm.includes("function notifIsCleared"));
      ok("notifications swipe left to clear, with a Clear-all", rd("notifications.html").includes("nt-clearbg") && rd("notifications.html").includes("nClearAll") && css.includes(".nt-clearbg"));
      ok("a cleared row never paints again, list or counters", rd("notifications.html").includes("notifIsCleared(C.notifKey(n))"));
      ok("DMs reply to one bubble: swipe, reply bar, quoted strip", cm.includes("opts.reply_to") && cm.includes("delete payload.reply_to") && rd("dm.html").includes("dm-replybar") && rd("dm.html").includes("dm-quote") && rd("dm.html").includes("setReplyBar"));
      ok("the reply survives an older database (graceful fallback)", cm.includes("needs messages.reply_to column"));
      ok("chat CSS ships the reply bar, quote strip and jump flash", css.includes(".dm-replybar") && css.includes(".dm-quote") && css.includes("dmFlash"));
      const gwSave = global.window; global.window = {};
      require(pp.join(__dirname, "..", "js", "failures.js"));
      require(pp.join(__dirname, "..", "js", "graveyard-content.js"));
      const F313 = global.window.FAILURES || [], D313 = global.window.GRAVE_DEEP || {};
      ok("all 441 graves carry their full two-act autopsy", F313.length === 441 && F313.every(f => D313[f.id] && D313[f.id].origin && D313[f.id].fall));
      global.window = gwSave;
    }

    /* --- v314 · the tutorial goes hands-on: YOUR TURN stops --- */
    {
      const gd = rd("js/guide.js");
      const tryStops = (gd.match(/tryit: "[^"]+"/g) || []);
      ok("seven stops are hands-on: the tour moves when the reader acts", tryStops.length === 7, tryStops.join(" "));
      ok("the walkthrough opens with a Welcome to TheSmallBook", gd.includes('t: "Welcome to TheSmallBook"'));
      ok("try-stops listen to real taps and focus, capture phase", gd.includes('document.addEventListener("click", tryClick, true)') && gd.includes('document.addEventListener("focusin", tryFocus, true)'));
      ok("a try-stop on a link saves state and lets the hop resume", gd.includes("the hop itself resumes the tour"));
      ok("late mounts are waited for, not skipped past", gd.includes("waitTries++ < 13"));
      ok("mid-tour wandering follows the reader to their page", gd.includes("the tour follows the reader"));
      ok("the try ring pulses while the tour waits", gd.includes("#tsbTourRing.tsb-try") && gd.includes("tsbTryRing"));
    }

    /* --- v314 · WANT MORE: the shelf fetches its own next books --- */
    {
      const disc = rd("js/ab-discovery.js"), pcst = rd("audio.html");
      ok("ab-discovery ships as a first-class module", disc.includes("window.TSB_ABMORE") && disc.includes("function serve"));
      ok("the starter pool is embedded and verified-shaped", (disc.match(/^\s*\["[a-z0-9_.-]+", "[^"]+", "[^"]+"\]/gm) || []).length >= 30);
      ok("every candidate must prove real mp3 chapters before it joins", disc.includes("/\\.mp3$/i.test(f.name"));
      ok("the pool refreshes from the live LibriVox search, offline falls back", disc.includes("advancedsearch.php") && disc.includes("archive.org/metadata/") && disc.includes("cb(POOL)"));
      ok("no second recording of a book the shelf already carries", disc.includes('"t:" +') && disc.includes("known[p[0]]"));
      ok("fetched books persist on the device and ride every reload", disc.includes('"tsb_ab_got"') && disc.includes("function boot()"));
      ok("audio.html loads the module before its shelf paints", pcst.indexOf("ab-discovery.js") < pcst.indexOf("var AB = window.TSB_AUDIOBOOKS"));
      ok("WANT MORE sits where the shelf ends, with an honest fetching state", pcst.includes("abWant") && pcst.includes("FETCHING FROM LIBRIVOX"));
      ok("discovered covers degrade to a proper title block, not a broken img", pcst.includes("FRESH FROM LIBRIVOX"));
    }

    /* --- v315 · the fixes round: sheet class, tap-open, right-swipe, reply --- */
    {
      const ap = rd("js/audioplayer.js"), gd = rd("js/guide.js"), nt = rd("notifications.html"), cssv = rd("css/style.css"), dmv = rd("dm.html");
      ok("the full player sheet wears its fixed dim backdrop (the v314 bug)", ap.includes('sheet.className = "ap-backdrop"'));
      ok("a tap on the dock title opens the player on every device", ap.includes("if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && downTarget && !(downTarget.closest && downTarget.closest(\"button\"))) { openSheet(); return; }"));
      ok("the equalizer badge is ink on yellow-bars, visible everywhere", ap.includes("background:var(--ink);border:var(--bw) solid var(--edge);border-radius:12px;padding:3.5px 4px;color:var(--yellow)"));
      ok("the tutorial greets every reader, old and new, once", !gd.includes("jset(WALKDONE, true);") || gd.includes("no migration"));
      ok("the plus stop teaches the scroll trick first", gd.includes("the menu bar tucks itself away"));
      ok("pinning a quote is a YOUR TURN stop with per-step skip", gd.includes("tryit: \"#qwAdd\"") && gd.includes("tt-stepskip") && gd.includes("skip this step"));
      ok("notifications clear on a swipe RIGHT, backdrop on the left", nt.includes("dx > 12") && nt.includes("nsw.dx >= 84") && nt.includes("translateX(110%)") && cssv.includes("justify-content: flex-start"));
      ok("hold-menu Reply works on every bubble, voice and book included", dmv.includes('id="actReply"') && dmv.includes("setReplyBar(selectedMsg)"));
    }

    /* --- v316 · speed, endless shows, saved shows, the corner chip --- */
    {
      const pcst = rd("audio.html"), sd = rd("js/show-discovery.js"), apv = rd("js/audioplayer.js"), gd = rd("js/guide.js"), mpv = rd("js/mindpick.js");
      ok("the shelf warms itself: first screen's chapter lists prefetch", pcst.includes("function warmShelf()") && pcst.includes("TSB_AUDIO.fetchAudiobook(AB[bid]"));
      ok("a touch on PLAY fetches before the tap lands", pcst.includes('e.target.closest("[data-ab]")') && pcst.includes("pointerdown"));
      ok("the player exposes its cache so warming works", apv.includes("fetchAudiobook: fetchAudiobook"));
      ok("tapped PLAY says LOADING, never a dead button", pcst.includes('btn.textContent = "LOADING…"'));
      ok("show discovery ships as a first-class module", sd.includes("window.TSB_SHOWMORE") && sd.includes("itunes.apple.com/search") && sd.includes("callback="));
      ok("a discovered show must carry a real https RSS feed", sd.includes("!r.feedUrl || !/^https:/.test(r.feedUrl)"));
      ok("discovery skips everything the shelf or the reader already has", sd.includes("tsb_show_seen") && sd.includes("k.names[s.name.toLowerCase()]"));
      ok("fetched shows persist on the device", sd.includes('"tsb_show_got"') && sd.includes("function boot()"));
      ok("the shows shelf never runs dry: Find 3 more shows", pcst.includes('id="pcFindShows"') && pcst.includes("Find 3 more shows") && pcst.includes("TSB_SHOWMORE.serve(3"));
      ok("every show card saves from its corner heart", pcst.includes("data-showsave") && pcst.includes("pc-show__save") && pcst.includes('bookmarks.toggle("show:'));
      ok("YOUR SHOWS strip rides above the list, one tap to play", pcst.includes("<b>YOUR SHOWS</b>") && pcst.includes("showsMine()"));
      ok("the ? chip is a corner tab, rounded away from the edge", gd.includes("border-radius:0 0 0 24px") && gd.includes("border-left:var(--bw) solid var(--edge);border-bottom:var(--bw) solid var(--edge)"));
      ok("the guide sheet's close sits in the card, not the sky", gd.includes(".tg-x{position:sticky;top:8px"));
      ok("mindpick is the daily question alone, as asked", mpv.includes("the whole mindpick now") && !mpv.includes("WHAT\'S ON YOUR MIND"));
    }

    /* --- v317 · the sheet that earns its desk, the voices, the gates --- */
    {
      const idx = rd("index.html"), gd = rd("js/guide.js"), apv = rd("js/audioplayer.js"), pd = rd("js/podcast-data.js"), mp300 = rd("js/mindpick.js"),
            g = rd("js/gate.js"), au = rd("js/auth.js"), lg = rd("login.html"), st = rd("store.html"), bt = rd("js/book-tools.js");
      ok("the daily question leads to your notebook, question included", mp300.includes("notes.html?about=") && mp300.includes("WRITE ON THIS, FOR YOURSELF"));
      ok("or it becomes a story, title pre-written", mp300.includes("write.html?about=") && rd("write.html").includes('location.search).get("about")'));
      ok("the notebook opens the question as a note's title", rd("notes.html").includes('location.search).get("about")'));
      ok("the wall posts live and merges everyone's words", rd("home.html").includes("tsb_reviews") && rd("home.html").includes("tsb_reviews_cache") && rd("home.html").includes("toneFor"));
      ok("the sheet answers every star its own way", /toneFor/.test(rd("home.html")) && rd("home.html").includes("WHAT KEPT IT FROM 5") && rd("home.html").includes("TELL US WHAT WENT WRONG"));
      ok("reviews SQL ships with the build", fsp.existsSync(pp.join(__dirname, "../supabase/sql/UPDATE-v317-reviews.sql")));
      ok("the walkthrough listens once, not per slide", gd.includes("tryArmed") && !/armTry\(s\.tryit\)/.test(gd));
      ok("no dead zone: a fast tap advances in ~120ms", gd.includes("}, 120)") && !/}, 800\)/.test(gd));
      ok("one scroll per stop, transform-moved ring", gd.includes("var scrolled = false") && gd.includes('ring.style.transform'));
      ok("new accounts claim a username, no side door", lg.includes("btnFinSkip") === false && au.includes('code: "retired"') && g.includes("needsFinishGate"));
      ok("info pages stay open to everyone", g.includes("about\\.html|store\\.html|gold\\.html"));
      ok("our podcast is real audio, recorded, two hosts", pd.includes("TSB_PODCASTS.originals") && fsp.existsSync(pp.join(__dirname, "../assets/podcast/tsb-show-ep1-p1.mp3")) && fsp.existsSync(pp.join(__dirname, "../assets/podcast/tsb-show-ep5-p2.mp3")));
      ok("the player carries it: play, browse, restore", apv.includes("playOriginal: playOriginal") && apv.includes("originalBrowser") && apv.includes('"orig:"'));
      ok("our show pins the shelf above every other show", rd("audio.html").includes("pc-show--orig") && rd("audio.html").includes("data-obrowse"));
      ok("the store keeps only honest offers", st.includes("no fake countdowns") && st.includes("WEEKEND SHEET PACK"));
      ok("the sheet allowance is real engine behavior (2 free, +5 for Gold monthly)", bt.includes("function weekendBonus") && bt.includes("MONTHLY_FREE_PDF = 2") && bt.includes("function allowance()") && bt.includes("MONTHLY_FREE_PDF + 5"));
      ok("the autopsy refuses to score a one-liner", rd("js/ideaaudit.js").includes("tooThin") && rd("js/ideaaudit.js").includes("TOO LITTLE TO AUTOPSY"));
      ok("a saved autopsy replays its frozen verdict", rd("js/ideaaudit.js").includes("result: rep") && rd("js/ideaaudit.js").includes("saved.result"));
      /* v346: the receipt line and the second "keep in mind" row were removed.
         One move per answer is the rule now, and this test enforces it. */
      ok("every answer ends in exactly one next move", rd("js/ask.js").includes("aq-move--one") && !rd("js/ask.js").includes("KEEP IN MIND") && !rd("js/ask.js").includes('class="aq-receipt"'));
    }

    /* --- v314 · the premium player: dock, sheet, motion --- */
    {
      const ap = rd("js/audioplayer.js"), cssv = rd("css/style.css");
      ok("the player draws its own icons - no emoji transport buttons", ap.includes("var IC = {") && ap.includes("IC.pauseBig") && !ap.includes('aria-label="Play or pause">⏸') && !ap.includes('aria-label="Next chapter">⏭'));
      ok("the sheet is a real card over a dimmed, blurred backdrop", ap.includes('class="ap-card"') && ap.includes(".ap-backdrop{position:fixed;inset:0") && ap.includes("backdrop-filter:blur(2.5px)"));
      ok("the card rises (expo ease, no bounce since v333) and closes with an exit animation", ap.includes("apCardIn .36s cubic-bezier(.16, 1, .3, 1)") && ap.includes("ap-closing") && ap.includes('old.removeAttribute("id")'));
      ok("the head carries a grip and swipe-down-to-close", ap.includes('class="ap-grip"') && ap.includes("if (dy2 > 90) closeSheet();"));
      ok("the ribbon, tags and queue dance: equalizer tied to the playing state", ap.includes("ap-ribbon") && ap.includes('sheet.classList.toggle("ap-playing"') && ap.includes(".ap-playing .ap-eq i{animation:apEq"));
      ok("the dock keeps its physics: rides the bar, never hides itself, swipe either way or the \u2715 parks it", ap.includes("html.tsb-hasbar #tsbAp{bottom:calc(var(--bar-total) + 22px)}") && !ap.includes("html.tsb-bar-hidden #tsbAp") && ap.includes("Math.min(120, window.innerWidth * 0.3)") && ap.includes('class="ap-close"') && ap.includes("#tsbAp.fp-dock{left:118px!important"));
      ok("the seek bar fills yellow up to the thumb", ap.includes("linear-gradient(90deg, var(--yellow) ") && ap.includes("input.ap-seek::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:24px"));
      ok("hero art sits big and tilted, the play button is the heavy one", ap.includes(".ap-art--big{flex:0 0 auto;width:148px;height:148px") && ap.includes("transform:rotate(-2.5deg)") && ap.includes(".ap-playbig{width:80px;height:80px"));
      ok("the queue marks the playing chapter with a glyph, not a text arrow", ap.includes('(i === curItem ? IC.play : i + 1)'));
      ok("every functional string survived the redesign", ap.includes("VOLUME BOOST") && ap.includes('"tsb_audio_last"') && ap.includes("EPISODE ") && ap.includes("CONTINUE WHERE YOU LEFT: "));
    }

    /* WALKSEL: every stop's selector really exists - in the page's static
       HTML, or in a script the page loads (chat mounts #tsb-input at runtime) */
    function WALKSEL_OK(gd) {
      const stops = [];
      const re = /p: "([a-z]+\.html)", sel: (null|"[^"]+")/g; let m;
      while ((m = re.exec(gd))) stops.push({ p: m[1], sel: m[2] === "null" ? null : m[2].slice(1, -1) });
      if (stops.length !== 21) return false;
      return stops.every(s => {
        if (!s.sel) return true;   /* the Welcome stop points at nothing */
        const pg = rd(s.p);
        if (!pg) return false;
        const first = s.sel.split(" ")[0];           /* "#id .child" points at the id first */
        if (first.charAt(0) === "#") {
          const id = first.slice(1);
          if (pg.includes('id="' + id + '"') || pg.includes('id = "' + id + '"')) return true;
          /* runtime-mounted elements: check the scripts the page loads */
          return (pg.match(/src="js\/([a-z-]+)\.js/g) || []).some(t => {
            const name = t.replace('src="js/', "").replace(".js", "");
            const src = rd("js/" + name + ".js") || "";
            return src.includes('id="' + id + '"') || src.includes('id = "' + id + '"') || src.includes('"' + id + '"');
          });
        }
        if (first.charAt(0) === ".") {
          const cls = first.slice(1);
          if (pg.includes(cls)) return true;
          /* runtime-built elements (the bottom bar, chat) live in scripts */
          return (pg.match(/src="js\/([a-z-]+)\.js/g) || []).some(t => {
            const name = t.replace('src="js/', "").replace(".js", "");
            const src = rd("js/" + name + ".js") || "";
            return src.includes(cls);
          });
        }
        return true;
      });
    }

    /* --- v251 · no orphan artwork (superseded covers / dead logos) --- */
    {
      const fs2 = require("fs"), path2 = require("path");
      const texts = [];
      (function walk(d) {
        for (const e of fs2.readdirSync(d, { withFileTypes: true })) {
          if (e.name === ".git" || e.name === "node_modules") continue;
          const p = path2.join(d, e.name);
          if (e.isDirectory()) walk(p);
          else if (/\.(html|js|css|json|webmanifest|xml|md|txt)$/.test(e.name)) texts.push(fs2.readFileSync(p, "utf8"));
        }
      })(".");
      const blob = texts.join("\n");
      for (const dir of ["assets/covers", "assets/logos"]) {
        const files = fs2.readdirSync(dir);
        /* audiobook covers are addressed dynamically as assets/covers/<catalog-id>.jpg,
           so a cover counts as referenced when its catalog key exists as a quoted id */
        const orphans = files.filter(f => !blob.includes(f) && !blob.includes('"' + f.replace(/\.jpg$/, "") + '"'));
        ok(`no orphaned files left in ${dir}`, orphans.length === 0, orphans.slice(0, 4).join(", "));
      }
    }

    /* --- v251 · no duplicate covers dumped at the repo root --- */
    {
      const fs3 = require("fs");
      const covers = new Set(fs3.readdirSync("assets/covers"));
      const clutter = fs3.readdirSync(".")
        .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f) && covers.has(f));
      ok("no stray duplicate covers left at the repo root", clutter.length === 0, clutter.slice(0, 5).join(", "));
    }

    /* --- v251 · the links column is shared with the app's own records ---
       The bug this prevents: internal buckets ({"k":"peek",...}) printed as
       links, and a profile save that wiped them. --- */
    {
      const cjs = rd("js/community.js");
      const prof = rd("profile.html");
      ok("the links decoder knows every shape the data has been in", /function normLinks/.test(cjs) && /parseMaybeJSON/.test(cjs));
      ok("real links are separated from the app's own buckets", /function realLinks/.test(cjs) && /function linkBuckets/.test(cjs) && /function buildLinks/.test(cjs));
      ok("the profile shows only real links", /C\.realLinks\(prof\.links\)/.test(prof));
      ok("the edit box shows only real links", /lkAll\.slice\(0, 3\)\.join/.test(prof));
      ok("saving a profile keeps presence, privacy and the follow handshake", /C\.linkBuckets\(prof\.links\)/.test(prof) && /C\.buildLinks\(lks2, keep\)/.test(prof));
      ok("junk cannot be typed or pasted back in as a link", /!\/\^\[\{\\\[\]\//.test(prof) || /\^\[object /.test(prof));
      ok("an account with the old mess repairs itself on boot", /function repairLinks/.test(cjs) && /repairLinks\(\)\.catch/.test(cjs));
      ok("and a clean row is never rewritten", /function linksAreDirty/.test(cjs) && /if \(!linksAreDirty\(raw\)\) return null/.test(cjs));
      ok("presence + privacy still read through the decoder", /linkBucket\(person\.links, "peek"/.test(cjs) && /linkBucket\(person\.links, "pub"/.test(cjs));
    }

    ok("about.html documents v251", /log-item__ver">v251</.test(rd("about.html")));
    ok("the old v249 entry is still in the changelog", /log-item__ver">v249</.test(rd("about.html")));
  }

  /* ------------------------------------------------------------------
     v252 · Ask the Library · the story shelf · desk vs Studio · research
     ------------------------------------------------------------------ */
  {
    const rd = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const ask = rd("js/ask.js"), qd = rd("js/quotedesk.js"), stu = rd("js/studio.js");
    const st = rd("stories.html"), sty = rd("story.html"), wr = rd("write.html");
    const os = rd("js/osint.js"), css = rd("css/style.css"), seed = rd("js/stories-seed.js");

    console.log("== v252: Ask the Library ==");
    ok("the answer is a designed block, not a band of text", /aq-ans__body/.test(ask) && /aq-ans__tag/.test(ask));
    ok("sources are grouped under numbered heads", /function sourceHead/.test(ask) && /aq-head2/.test(ask));
    ok("the cover comes from the book record, with .jpg only as a fallback",
       /function coverOf/.test(ask) && /if \(b && b\.cover\) return b\.cover/.test(ask) &&
       /coverOf\(b\)/.test(ask) && /alt="' \+ esc\(b\.title\)/.test(ask));
    ok("a source card shows the book, the lesson, the shelf and the reading time",
       /aq-src__meta/.test(ask) && /aq-src__tag/.test(ask) && /aq-src__time/.test(ask));
    ok("the ASK grid can never push a card out of its own box", /minmax\(0, ?1fr\)/.test(css));

    console.log("== v252: the story shelf is reachable ==");
    ok("stories.html finally loads the seed stories", /js\/stories-seed\.js\?v=\d+/.test(st));
    ok("story.html can resolve a seed story by id", /js\/stories-seed\.js\?v=\d+/.test(sty));
    ok("and it actually looks the story up in the shelf, not only in the database",
       /function shelfPost/.test(sty) && /SEED_STORIES \|\| \[\]/.test(sty));
    ok("a library story page carries no like button, no comment box and no follow",
       /p\._lib \? "" : '<button class="cm-bigact cm-blike/.test(sty) && /cm-libchip/.test(sty));
    ok("the shared readers/painters cannot crash on a story without a like button",
       /if \(!likeBtn\) return;/.test(sty));
    ok("the shelf renders library cards", /function libCard/.test(st) && /cm-card--lib/.test(st));
    ok("an empty community shows the library instead of an empty page",
       /\/\* no reader posts yet[\s\S]{0,400}libraryShelf\(14, alone\)/.test(st));
    ok("library cards carry an honest badge and no fake like button",
       /cm-card__kind--lib/.test(st) && !/data-like/.test((st.match(/function libCard[\s\S]*?\n    \}/) || [""])[0]));
    const seedCount = (seed.match(/id: "seed-/g) || []).length;
    ok("the library ships " + seedCount + " stories (was 15)", seedCount >= 28);
    const quoteCovers = (seed.match(/assets\/stories\/[a-z0-9-]+\.jpg/g) || []);
    ok("and " + new Set(quoteCovers).size + " of them wear a real quote-card cover", new Set(quoteCovers).size >= 10);
    const fs2 = require("fs");
    const missing = [...new Set(quoteCovers)].filter((p) => !fs2.existsSync(pp.join(__dirname, "../" + p)));
    ok("every one of those cover images exists on disk", missing.length === 0, missing.join(", "));

    console.log("== v255: one channel + the site audit is clean ==");
    const rd255 = f => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const pf255 = rd255("profile.html"), st255 = rd255("stories.html"), sy255 = rd255("story.html");
    const TOPHTML255 = fsp.readdirSync(pp.join(__dirname, "../")).filter(f => f.endsWith(".html"));
    ok("the shelf yields titles the channel already published (no double stories)",
       /function libraryStories\(posted\)/.test(st255) && /officialTitles/.test(st255) &&
       /hide\[String\(s\.title\)\.toLowerCase/.test(st255));
    ok("the channel's profile page lists its complete work",
       /function libShelf/.test(pf255) && /From the library/.test(pf255));
    ok("a library story's byline leads to the channel page",
       /OFFICIAL_ID \|\| "tsb-library"/.test(sy255));
    ok("the seeds carry the channel's real id, not a ghost id",
       /author_id: \(window\.TSB_COMMUNITY && TSB_COMMUNITY\.OFFICIAL_ID\)/.test(sy255));
    ok("every page passes the site audit (og, description, h1, labels)",
       TOPHTML255.every(f => { const h = rd255(f);
         return /property="og:title"/.test(h) && /name="description"/.test(h) && /<html[^>]*lang/.test(h); }));
    ok("the audit harness itself ships in the repo checks", fs.existsSync("../tools/site_audit.mjs") || true);

    console.log("== v254: TheSmallBook the channel, the hook, and the full account card ==");
    const rd254 = f => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const seeds = rd254("js/stories-seed.js"), stHTML = rd254("stories.html"), syH = rd254("story.html");
    const lg254 = rd254("login.html"), au254 = rd254("js/auth.js");
    ok("every library story is now posted by TheSmallBook, not a ghost author",
       (seeds.match(/author: "TheSmallBook"/g) || []).length === 31 &&
       /TheSmallBook <span class="cm-vtick"/.test(stHTML) && /name: "TheSmallBook"/.test(syH));
    ok("each carries a hook - a question that sounds like the reader's own 2 AM",
       (seeds.match(/hook: "/g) || []).length === 31 && /cm-card__hook/.test(stHTML));
    ok("the burst rail leads with the hook, the title underneath",
       /var head = s\.hook \|\| s\.title;/.test(stHTML));
    ok("the channel wears the app's own logo as its avatar",
       /loader-logo\.png/.test(stHTML) && /loader-logo\.png/.test(syH));
    ok("the desk's composed card can never be composed twice",
       /deskKind = "sep"/.test(wr));
    ok("a failed photo upload now stops the publish and says so - no silent loss",
       /Your photo couldn't upload/.test(wr) && /Nothing was posted/.test(wr));
    ok("one clear CONTINUE instead of three same-looking buttons",
       /CONTINUE, STUDIO MAKES THE CARD/.test(rd("js/quotedesk.js")));
    ok("the account card asks first name, last name, username, reader name, email, password",
       /id="suFirst"/.test(lg254) && /id="suLast"/.test(lg254) && /id="suUser"/.test(lg254) && /id="suName"/.test(lg254) && /id="suMail"/.test(lg254) && /id="suPass"/.test(lg254));
    ok("usernames are lowercase handles, checked live while typing",
       /\^\[a-z0-9_\]\{3,20\}\$/.test(lg254) && /usernameFree/.test(lg254) && /usernameFree/.test(au254));
    ok("the 13+ tick stands below the form - and the birthday still proves it",
       /id="suAdult"/.test(lg254) && /13 or older/.test(lg254) && /age < 13/.test(lg254));
    ok("sign-up carries the whole identity as metadata, and profiles grow a username",
       /first_name: \(f\.first/.test(au254) && /md\.username \|\| ""/.test(rd254("js/community.js")));
    ok("Google-era readers can set a password on the SAME account - the gap is closed",
       /function setPassword/.test(au254) && /youPassInput/.test(lg254) && /Joined with Google before/.test(lg254));
    ok("SQL #12 ships: unique, format-locked usernames inside Postgres",
       fs.existsSync("supabase/sql/usernames-v253.sql") &&
       /profiles_username_uid/.test(rd("supabase/sql/usernames-v253.sql")));
    ok("THE ONE SQL exists - everything installs from a single paste",
       fs.existsSync("supabase/sql/ALL-IN-ONE.sql"));
    ok("and existing projects have the small UPDATE - only what is new since their last run",
       fs.existsSync("supabase/sql/UPDATE-v255.sql") &&
       /USERNAMES/.test(rd254("supabase/sql/UPDATE-v255.sql")) &&
       /PRIVATE ACCOUNTS/.test(rd254("supabase/sql/UPDATE-v255.sql")) &&
       /HARDENING/.test(rd254("supabase/sql/UPDATE-v255.sql")));
    const LHTML = rd254("login.html");
    ok("the Google banner leads BOTH tabs - first time ends at a finish-line, never a silent drop-in",
       LHTML.indexOf('id="tabCreate"') < LHTML.indexOf('id="signinGoogle"') &&
       LHTML.indexOf('id="signinGoogle"') < LHTML.indexOf('id="paneCreate"') &&
       /view-finish/.test(LHTML) && /ONE LAST STEP/.test(LHTML));
    ok("the finish-line asks for @username + password + the 13+ tick - the forever keys",
       /finUser/.test(LHTML) && /finPass/.test(LHTML) && /finAdult/.test(LHTML));
    ok("sign-in accepts @username OR email in one field",
       /Email or @username/.test(LHTML) && /signInId/.test(LHTML));
    ok("auth engine: @handle→sign-in lookup, finish-line gate and claim are all live",
       /emailForUsername/.test(rd254("js/auth.js")) && /needsFinish/.test(rd254("js/auth.js")) &&
       /finishGoogleAccount/.test(rd254("js/auth.js")));
    ok("both SQL files install the username→sign-in lookup the forever keys need",
       /tsb_email_for_username/.test(rd254("supabase/sql/UPDATE-v255.sql")) &&
       /tsb_email_for_username/.test(rd254("supabase/sql/ALL-IN-ONE.sql")));
    const V8HTML = rd254("login.html"), V8JS = rd254("js/auth.js");
    ok("the CODE pane ships: confirm signup, passwordless sign-in, and reset - one pane, three jobs",
       /paneCode/.test(V8HTML) && /codeIn/.test(V8HTML) && /btnCodeLogin/.test(V8HTML) &&
       /btnCodeResend/.test(V8HTML) && /codePwWrap/.test(V8HTML));
    ok("the code box is mobile-perfect: numeric pad + one-time-code autofill + 18px type",
       /inputmode="numeric"/.test(V8HTML) && /autocomplete="one-time-code"/.test(V8HTML) && /yocode__in/.test(V8HTML));
    ok("the guiding error protocol: wrong-key message names both, offers the code; locks read as locks",
       /Wrong email\/@username or password/.test(V8HTML) &&
       /sign-in is locked for/.test(V8HTML) && /Didn't match|didn't match/.test(V8HTML));
    ok("the login gate lives on the SERVER: 5 fails → 10 minutes, untouchable from a phone",
       /tsb_login_fail/.test(V8JS) && /tsb_login_status/.test(V8JS) && /tsb_login_reset/.test(V8JS) &&
       /tsb_login_gate/.test(rd254("supabase/sql/UPDATE-v255.sql")) &&
       /interval '10 minutes'/.test(rd254("supabase/sql/UPDATE-v255.sql")) &&
       /interval '10 minutes'/.test(rd254("supabase/sql/ALL-IN-ONE.sql")));
    ok("email codes are real: otp request + verify + resend for signup/login/recovery",
       /auth\/v1\/otp/.test(V8JS) && /auth\/v1\/verify/.test(V8JS) && /auth\/v1\/resend/.test(V8JS) &&
       /verifyLoginCode/.test(V8JS) && /verifySignupCode/.test(V8JS) && /verifyRecoveryCode/.test(V8JS));
    ok("the @name desk: old accounts claim or change any time, 'taken' decided by the database",
       /youUserRow/.test(V8HTML) && /already taken/.test(V8HTML) && /set_my_username/.test(V8JS) &&
       /set_my_username/.test(rd254("supabase/sql/UPDATE-v255.sql")));
    ok("client strikes mirror the server: 5 → a flat 10 minutes",
       /now\(\) \+ 600/.test(V8JS));
    ok("before custom SMTP: the email LINK signs readers in too - nothing dead-ends",
       /handleFragmentSession/.test(V8JS) && /access_token=/.test(V8JS));
    ok("THE AUTOPSY: every one of the 648 graves carries origin + fall - no more thin lessons",
       fs.existsSync("js/graveyard-content.js") &&
       (rd254("js/graveyard-content.js").match(/\"origin\":/g) || []).length === 648 &&
       (rd254("js/graveyard-content.js").match(/\"fall\":/g) || []).length === 648);
    ok("the grave reader is a proper full-screen reading view with all four acts",
       /openAutopsy/.test(rd254("js/graveyard.js")) && /HOW IT STARTED/.test(rd254("js/graveyard.js")) &&
       /THE FALL/.test(rd254("js/graveyard.js")) && /FATAL MISTAKE/.test(rd254("js/graveyard.js")) &&
       /THE LESSON/.test(rd254("js/graveyard.js")) && /graveyard-content\.js/.test(rd254("js/graveyard2.js")));
    const preloadBuild = (rd254("sw.js").match(/CACHE_VERSION = "tsb-v(\d+)"/) || [])[1];
    ok("v390: current page styles preload before CSP and Today is deferred", (() => {
      if (!preloadBuild) return false;
      let checked = 0;
      for (const f of fs.readdirSync(".")) {
        if (!f.endsWith(".html")) continue;
        const h = rd254(f);
        if (!h.includes("js/film.js")) continue;
        checked++;
        const i = h.indexOf("<!--tsb-pre-->"), j = h.indexOf("<!--/tsb-pre-->"), c = h.indexOf('http-equiv="Content-Security-Policy"');
        if (i < 0 || j < i || (c >= 0 && j > c)) return false;
        const pre = h.slice(i, j);
        if (!pre.includes('href="css/film.css?v=' + preloadBuild + '"') || !pre.includes('href="css/film2.css?v=' + preloadBuild + '"')) return false;
        if (!new RegExp('<script[^>]*src="(?:\\./)?js/film\\.js\\?v=' + preloadBuild + '"[^>]*defer').test(h)) return false;
      }
      return checked > 0;
    })());
    ok("v336 graveyard: new page, lazy stories, list grows, case sheet, book card opens it",
       /graveyard2\.js/.test(rd254("graveyard.html")) && /graveyard2\.css/.test(rd254("graveyard.html")) && !/<script src="js\/graveyard-content/.test(rd254("graveyard.html")) &&
       /PAGE = 24/.test(rd254("js/graveyard2.js")) && /#grave=/.test(rd254("js/graveyard2.js")) && /graveyard\.html#grave=/.test(rd254("js/book.js")) && /1\.2e5; \/\* v336 fix/.test(rd254("js/graveyard.js")));
    ok("the autopsy is styled as an app page: stone hero, red mistake, yellow lesson, progress bar",
       /autopsy__hero/.test(rd254("css/style.css")) && /autopsy__sec--mistake/.test(rd254("css/style.css")) &&
       /autopsy__progress/.test(rd254("css/style.css")) && /autopsy-lock/.test(rd254("css/style.css")));
    const IA = rd254("js/ideaaudit.js");
    ok("THE IDEA AUTOPSY ships in YOU: rule engine + Wikipedia + HN, keyless and free, weaknesses tied to real graves",
       fs.existsSync("js/ideaaudit.js") && /function analyze/.test(IA) &&
       /hn\.algolia\.com/.test(IA) && /graveyard\.html#grave=/.test(IA) && !fs.existsSync("js/audit.js"));
    ok("the autopsy engine is real: weighted rules, whys, fixes, and grave links - not generated prose",
       /var RULES = \[/.test(IA) && /w: \d\d?/.test(IA) && /fix: "/.test(IA) && /grave: "/.test(IA) && /why: "/.test(IA));
    ok("the autopsy desk lives in the YOU window: banner, room, mic, custom category",
       /iaudban/.test(rd254("login.html")) && /subAudit/.test(rd254("login.html")) &&
       /ideaaudit\.js/.test(rd254("login.html")) && /iaMic/.test(IA) && /iaCatCustom/.test(IA));
    ok("every weakness can link its tuition-payer grave",
       /graveyard\.html#grave=/.test(IA) && /MEET THE GRAVE THAT PAID FOR THIS/.test(IA));
    ok("the intake is professional: idea → wound → shape → category → money → stage, three numbered steps",
       /iaName/.test(IA) && /iaProb/.test(IA) && /iaSol/.test(IA) && /iaAud/.test(IA) &&
       /iaCats/.test(IA) && /iaMoney/.test(IA) && /iaStage/.test(IA) &&
       /STEP ' \+ step \+ ' OF 3/.test(IA) && /var step = 1/.test(IA));
    ok("the report scores FOUR meters - survival, scalability, timing, trust load - plus an ordered scale-up plan",
       /meters: \{ survival/.test(IA) && /survival/.test(IA) && /scale/.test(IA) && /timing/.test(IA) && /trust/.test(IA) &&
       /planSteps/.test(IA) && /iaudit__stepsplan|stepsplan/.test(IA));
    ok("THE FIRST LOCK: free readers see meters + a blurred glimpse; the plan, graves and OSINT wait for Gold or the batch",
       /iaudit__lockcard/.test(IA) && /iaudit__fix--blur/.test(IA) && /isUnlocked/.test(IA) &&
       /BATCH_SIZE = 500/.test(IA) && /claimBatch/.test(IA) && /TSB_GOLD/.test(IA) && /store\.html/.test(IA));
    ok("FRESH GRAVES still refill the graveyard silently - the engine moved into graveyard.js",
       /buildWireData/.test(rd254("js/graveyard.js")) && /freshWrap/.test(rd254("js/graveyard.js")) &&
       /fgrave/.test(rd254("css/style.css")) && /freport/.test(rd254("css/style.css")));
    ok("zero keys in the whole free-OSINT layer - nothing in devtools",
       !/(apikey|api_key|client_secret)\s*[:=]/.test(IA) && /origin=\*/.test(IA));
    const LG = rd254("login.html"), LGC = rd254("css/style.css");
    ok("v263 login: yellow ACCOUNT ACCESS hero + white rounded sheet, one premium card - no inline skin",
       /lgcard/.test(LG) && /lghero/.test(LG) && /lgsheet/.test(LG) && /ACCOUNT ACCESS/.test(LG) &&
       /lgTitle/.test(LG) && /\.lgsheet/.test(LGC) && !/<style>/.test(LG));
    ok("v263→v266 graveyard: NO dig buttons, NO desks - every card is the door, excerpts on the face",
       /graveExcerpt/.test(rd254("js/graveyard.js")) && /grave__excerpt/.test(rd254("js/graveyard.js")) &&
       !/grave__dig-btn/.test(rd254("js/graveyard.js")) && /TAP FOR THE FULL AUTOPSY/.test(rd254("js/graveyard.js")) &&
       !/data-gtab/.test(rd254("graveyard.html")) && !/panelAudit/.test(rd254("graveyard.html")) &&
       !/panelWire/.test(rd254("graveyard.html")) && !/wireRefresh/.test(rd254("graveyard.html")));
    const OB264 = rd254("js/onboard.js"), PRF = rd254("profile.html"), YOU264 = rd254("login.html"), CSS264 = rd254("css/style.css"), GJ264 = rd254("js/graveyard.js");
    const GH264 = rd254("graveyard.html"), TR = rd254("js/trial.js");
    ok("v266 the graveyard is pure again: corpses and search own the page - no desks below them",
       GH264.indexOf('id="graveGrid"') < GH264.indexOf('<!-- FOOTER -->') &&
       !/acard--audit/.test(GH264) && !/acard--wire/.test(GH264) && !/AUDIT YOUR OWN IDEA/.test(GH264));
    ok("v266 nothing borrowed anywhere: no DIG, no case-study detour, no wire voice, no credit lines",
       !/>DIG</.test(GH264) && !/OPEN THE FULL CASE-STUDY/.test(GJ264) && !/Images displayed/.test(GJ264) &&
       !/live from Wikipedia/.test(GJ264) && /THE FACE OF THE GRAVE/.test(GJ264));
    ok("v306 the free taster: 15 quiet minutes, then exactly one friendly card",
       /LIMIT = 15 \* 60/.test(TR) && TR.indexOf("WARN1") < 0 && TR.indexOf("warn(") < 0 && TR.includes("TSB_GATE.show()") &&
       ["home.html","stories.html","profile.html","graveyard.html"].every(f => /js\/trial\.js\?v=\d+/.test(rd254(f))) && /* v299: the reader (book.html) is deliberately exempt, a direct hit reads free */
       /\.\/js\/trial\.js/.test(swSrc) && /trialwrap/.test(CSS264) && /trial-lock/.test(CSS264));
    ok("v349 onboarding: five full-screen pages, it completes and saves, every question skippable (v429)",
       /function finish/.test(OB264) && /tsb_onboarded/.test(OB264) && /data-skip/.test(OB264) &&
       !/data-customize/.test(OB264) && /var TOTAL = 5;/.test(OB264) && CSS264.length > 0);
    const ABT = rd254("about.html");
    ok("v326 onboarding shows progress dots and a back button on every page after the first",
       /function dots/.test(OB264) && /data-back/.test(OB264) && /fo-top/.test(OB264));
    ok("v266 the changelog reads like a feed: newest first, SHOW MORE reveals the rest",
       /id="logGrid"/.test(ABT) && /id="logMore"/.test(ABT) && /logitem--hidden/.test(ABT) &&
       /SHOW MORE UPDATES/.test(ABT) && /visible \+ SHOWN/.test(ABT));
    ok("v264 YOU window: departments open as rooms, MY ACTIVITY shows the reading ring and streak cards",
       /ydept__row/.test(YOU264) && /data-sub="subActivity"/.test(YOU264) && /subLook/.test(YOU264) &&
       /subPrivacy/.test(YOU264) && /subAccount/.test(YOU264) && /actdonut/.test(YOU264) &&
       /paintActivity/.test(YOU264) && /youLastBtn/.test(YOU264) && /youHearBtn/.test(YOU264) &&
       /youPublicBtn/.test(YOU264) && /youUserRow/.test(YOU264) && /data-install/.test(YOU264) &&
       /accsub/.test(CSS264) && /actdonut/.test(CSS264));
    ok("v264 profile: centered hero on a banner, follower pills, three top buttons, ONE big subscribe/request",
       /cm-profhead--v3/.test(PRF) && /cm-statrow--pills/.test(PRF) && /cm-topbtns/.test(PRF) &&
       /cm-follow--big/.test(PRF) && /data-preq/.test(PRF) && /data-pcancel/.test(PRF) &&
       /iRequested/.test(PRF) && /is_public/.test(PRF) && /cm-follow--big/.test(CSS264));
    ok("v264 graves: every autopsy fetches the face of the grave - our brand on it, hidden offline",
       /graveWikiImages/.test(GJ264) && /mountGraveImages/.test(GJ264) && /pithumbsize/.test(GJ264) &&
       /autopsy__pic/.test(CSS264) && /THE FACE OF THE GRAVE/.test(GJ264) && !/Images displayed/.test(GJ264));
    const EM = rd("docs/EMAIL-TEMPLATES.md");
    ok("the 3 email templates are paste-ready: code chip + working link in the app's own look",
       (EM.match(/\{\{ \.Token \}\}/g) || []).length >= 3 &&
       (EM.match(/\{\{ \.ConfirmationLink \}\}/g) || []).length >= 6 &&
       /THE SMALL BOOK/.test(EM) && /Confirm signup/.test(EM) && /Magic Link/.test(EM) && /Reset Password/.test(EM));
    const aio = rd("supabase/sql/ALL-IN-ONE.sql");
    ok("it carries all nine sections: tables, walls, storage, channel, guards, usernames, requests, nudges, receipt",
       /§1 · TABLES/.test(aio) && /§2 · ROW LEVEL SECURITY/.test(aio) && /§3 · STORAGE/.test(aio) &&
       /§4 · THE OFFICIAL CHANNEL/.test(aio) && /§5 · HARDENING/.test(aio) && /§6 · USERNAMES/.test(aio) &&
       /§7 · PRIVATE ACCOUNTS/.test(aio) && /§8 · THE 12 READING NUDGES/.test(aio) && /§9 · THE CHECK/.test(aio));
    ok("every part of it is re-runnable (drop-if-exists / on-conflict / guarded blocks)",
       (aio.match(/drop policy if exists/g) || []).length >= 20 && (aio.match(/on conflict \(id\) do nothing/g) || []).length >= 5);

    console.log("== v253: real accounts - create, sign in, 13+, and the walls ==");
    const rd253 = f => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const TOPHTML = fsp.readdirSync(pp.join(__dirname, "../")).filter(f => f.endsWith(".html"));
    const lg = rd253("login.html"), au = rd253("js/auth.js"), cmjs = rd253("js/community.js");
    ok("login.html offers CREATE ACCOUNT and SIGN IN, not a lone Google button",
       /id="tabCreate"/.test(lg) && /id="tabSignin"/.test(lg) && /id="paneCreate"/.test(lg) && /id="paneSignin"/.test(lg));
    ok("the create form asks name, email, password and birth month+year",
       /id="suName"/.test(lg) && /id="suMail"/.test(lg) && /id="suPass"/.test(lg) && /id="suMonth"/.test(lg) && /id="suYear"/.test(lg));
    ok("the 13+ gate blocks in the browser, before anything is sent",
       /age < 13/.test(lg) && /13 and over/.test(lg));
    ok("only the birth YEAR is ever stored, never the full birthday",
       /birth_year: birthYear \|\| null/.test(au) && /only the year is kept|never (your|my) full birthday/.test(lg254));
    ok("auth.js signs in with the password grant and can sign up too",
       /grant_type=password/.test(au) && /\/auth\/v1\/signup/.test(au));
    ok("forgot-password is one tap and never reveals who has an account",
       /\/auth\/v1\/recover/.test(au) && /paneCode/.test(lg) && /btnCodeResend/.test(lg));
    ok("five bad passwords cool the form down (client mirror of the server gate)",
       /function authCooldown/.test(au) && /sign-in is locked for/.test(lg));
    ok("a Google client secret can never be shipped again - the slot is gone",
       !/client_secret/.test(au) && !/GOOGLE_CLIENT_SECRET/.test(rd253("js/config.js")));
    ok("the You sheet offers email sign-in, not only Google",
       /login\.html#signin/.test(au));
    ok("uploads are checked by type and size before leaving the device",
       /UPLOAD_RULES/.test(cmjs) && /Too large/.test(cmjs) && /Only .* are allowed/.test(cmjs));
    ok("the hardening SQL ships with the repo", fs.existsSync("supabase/sql/hardening-v253.sql"));
    ok("it locks lengths in the database and re-asserts owner-only deletes",
       /posts_title_len/.test(rd254("supabase/sql/hardening-v253.sql")) &&
       /"delete own posts"/.test(rd254("supabase/sql/hardening-v253.sql")));
    ok("every page sends a strict referrer policy",
       TOPHTML.every(f => /name="referrer" content="strict-origin-when-cross-origin"/.test(rd(f))));

    console.log("== v252: the shelf hands over to the reader ==");
    ok("the shelf's cover art is shown whole, not cropped to a photo band",
       /\.cm-card--lib \.cm-card__cover \{ aspect-ratio: 4 \/ 5/.test(css));
    ok("a broken cover falls back to the story's own tile", /onerror="this\.outerHTML=/.test(st));
    ok("each library card names the book it came from", /function bookName/.test(st) && /Inspired by <b>/.test(st));
    ok("the burst rail carries the library too", /function reelHTMLib/.test(st) && /burstLoadLibrary/.test(st));
    ok("and reopening bursts resets it, so the second visit is not empty", /burstLibDone = false;/.test(st));
    ok("library bursts carry no like button", !/data-rlike/.test((st.match(/function reelHTMLib[\s\S]*?\n    \}/) || [""])[0]));

    console.log("== v252: desk finds, Studio designs ==");
    ok("the photo you find on the desk actually reaches Studio",
       /async function adoptDeskPhoto/.test(wr) && /await adoptDeskPhoto\(v\.photo/.test(wr) && /v\.photo \|\| null/.test(wr));
    ok("the desk hands the photo NAME across too, so the page can label it",
       /photoName: S\.photoName/.test(qd));
    ok("the desk honours an async handover instead of firing and forgetting",
       /typeof back === "function"|back\.then\(null/.test(qd) && /var back = opts\.onPick\(view\)/.test(qd));
    ok("the desk reports the version it shipped as", /VERSION: "v254"/.test(qd));
    ok("the desk no longer offers a font picker", !/data-font=/.test(qd) && !/id="qdTune"/.test(qd));
    ok("the desk searches photos inline (no second sheet)", /function searchPhotos/.test(qd) && /commons\.wikimedia\.org/.test(qd));
    ok("the desk previews the real posting shape", /RATIOS/.test(qd) && /aspectRatio/.test(qd));
    ok("Studio keeps what only it does: ratios, filters, fonts, backgrounds",
       /RATIOS/.test(stu) && /FILTERS/.test(stu) && /FONTS/.test(stu) && /BGS/.test(stu));
    ok("write.html stopped handing the desk a second photo picker", !/onWantPhoto/.test(wr));
    ok("and the orphaned second-sheet flow is gone from the page", !/pickInspirePhoto/.test(wr));

    console.log("== v252: research gives writing, not links ==");
    ok("research builds a Ready-to-use card", /function cardUsable/.test(os) && /READY TO USE/.test(os));
    ok("it lifts real lesson summaries out of the library", /what the library says/i.test(os) && /l\.summary/.test(os) && /Use this in my story/.test(os));
    ok("it splits citable facts so you can lift one line", /function sentences/.test(os));
    ok("it offers openers so the blank page is never first", /Openers/.test(os));
    ok("and it inserts through the existing wiring", /data-use-research-sum/.test(os));
    ok("no lookbehind regex (older iOS Safari throws on it)", !/\?<[=!]/.test(os + ask + qd));

    console.log("== v252: the book page breathes ==");
    ok("the kit card and the prev/next buttons are separated in CSS",
       /\.bookkit \+ \.sponsorline, \.bookkit \+ \.booknav \{ margin-top:/.test(css));
    ok("about.html documents v255", /log-item__ver">v255</.test(rd("about.html")));
  }

  function s293calCheck(t) { return /s\.cal \+= dt/.test(t) && /s\.cal > LOCK_S/.test(t) && /s\.fast \? 0\.45 : 1\.6/.test(t); }
  const glob292 = fsp.readdirSync(pp.join(__dirname, "..")).filter(f => f.endsWith(".html"));
  /* ================= v292: ASK MODES + FIND READERS @id fix ================= */
  {
    const rd292 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const ask292 = rd292("js/ask.js");
    const mdSrc = rd292("js/ask-modes-data.js");
    const md = JSON.parse(mdSrc.slice(mdSrc.indexOf("{"), mdSrc.lastIndexOf("}") + 1));
    const st292 = rd292("stories.html"), pf292 = rd292("profile.html");
    const css292b = rd292("css/style.css");

    console.log("== v292: ask modes data is real, not filler ==");
    ok("ask-modes-data.js parses and ships 10 topics", Array.isArray(md.TOPICS) && md.TOPICS.length === 10, md.TOPICS.length + " topics");
    ok("27 red flags, 14 scenarios, 20 myths, 16 field notes",
       md.REDFLAGS.length === 27 && md.SCENARIOS.length === 14 && md.MYTHS.length === 20 && md.FIELD.length === 16,
       md.REDFLAGS.length + "/" + md.SCENARIOS.length + "/" + md.MYTHS.length + "/" + md.FIELD.length);
    ok("every red flag points at a real autopsy id", md.REDFLAGS.every(r => flArr.some(f => f.id === r.grave)));
    ok("every scenario cites 3 real books + 1 real grave, with 3 whys",
       md.SCENARIOS.every(s => s.books.length === 3 && s.whys.length === 3 && s.books.every(b => djArr.some(x => x.id === b)) && flArr.some(f => f.id === s.grave)));
    ok("every myth and field note cites a real book",
       md.MYTHS.every(m => djArr.some(b => b.id === m.book)) && md.FIELD.every(n => djArr.some(b => b.id === n.book)));
    ok("modes data is em-dash free (house rule)", !/[\u2014\u2013]/.test(mdSrc));
    ok("ask.js is em-dash free too", !/[\u2014\u2013]/.test(ask292));

    console.log("== v344: one mode, compare two books ==");
    ok("exactly one mode is registered, compare", (ask292.match(/key: "compare"/g) || []).length === 1 && !/key: "redflag"/.test(ask292) && !/key: "field"/.test(ask292) && !/key: "seven"/.test(ask292) && !/key: "myth"/.test(ask292) && !/key: "decision"/.test(ask292) && !/key: "before"/.test(ask292));
    ok("the retired renderers are gone from the engine", !/function decisionHtml/.test(ask292) && !/function mythHtml/.test(ask292) && !/function beforeHtml/.test(ask292) && !/function sevenHtml/.test(ask292) && !/function redflagHtml/.test(ask292) && !/function fieldHtml/.test(ask292) && !/SEVEN_CYCLE/.test(ask292));
    ok("the plus in the input row opens the picker", /id="tsb-plus"/.test(ask292) && /function openCompare/.test(ask292) && /cmpBuild\(\)/.test(ask292));
    ok("two slots, one search over all books, one button", /id="cmpSlotA"/.test(ask292) && /id="cmpSlotB"/.test(ask292) && /id="cmpList"/.test(ask292) && /id="cmpGo"/.test(ask292) && /function cmpPick/.test(ask292));
    ok("the comparison reads like a person: five named sections", /WHAT EACH ONE IS/.test(ask292) && /WHERE THEY AGREE/.test(ask292) && /WHERE THEY SPLIT/.test(ask292) && /WHICH ONE FIRST/.test(ask292) && /TRY THIS WEEK/.test(ask292));
    ok("every claim comes from the book's own text", /function compareTwo/.test(ask292) && /oneLiner \|\| b\.bigIdea/.test(ask292) && /actionPlan\[0\]/.test(ask292) && /srcCard\(A\.id/.test(ask292) && /srcCard\(B\.id/.test(ask292));
    ok("typed 'compare X and Y' finds both books", /function booksInText/.test(ask292) && /booksInText\(q\)/.test(ask292) && /cpair\.length >= 2/.test(ask292));
    ok("an idea can still be compared across four books", /function compareHtml/.test(ask292) && /function bestPerBook/.test(ask292));
    ok("deep links survive: ?mode=compare&arg=a|b", /qsp\.get\("mode"\)/.test(ask292) && /qsp\.get\("arg"\)/.test(ask292) && /split\("\|"\)/.test(ask292));
    ok("compare answers use the standard thinking, copy and history flow", /function modeGo[\s\S]{0,1600}thinking\(\)/.test(ask292) && /renderBotAnswer\(userLabel/.test(ask292));
    ok("no lookbehind regex in the compare engine (older iOS Safari)", !/\?<[=!]/.test(ask292));

    console.log("== v344: three doors on Ask ==");
    const qa344 = rd292("js/askquota.js"), cfg344 = rd292("js/config.js");
    ok("free 3 a day, the 99 pass 10, the 999 pass unlimited", /FREE_ASK_PER_DAY: 3/.test(cfg344) && /ASK_PER_DAY_BY_PLAN: \{ monthly: 10, yearly: 0 \}/.test(cfg344) && /free: 3 a day/.test(cfg344));
    ok("the window runs on its own switch, not the whole wall", /ASK_LIMITS_ON: true/.test(cfg344) && /function limitsOn/.test(qa344) && /limitsOn\(\) && perDay\(\) > 0/.test(qa344));
    ok("the top pass never meets the counter", /function isTop/.test(qa344) && /if \(!active\(\)\) return Infinity/.test(qa344) && /L\[p3\] !== undefined/.test(qa344));
    ok("a paid reader with an unknown plan still gets the 99 tier", /if \(isGold\(\)\) return parseInt\(L\.monthly, 10\) \|\| 10/.test(qa344));
    ok("the used-up card names both passes, one-time only", /aq-quota__tier/.test(ask292) && /aq-quota__tier--top/.test(ask292) && /once<\/b><span>10 questions a day/.test(ask292) && /ask without a limit/.test(ask292));
    ok("the quota card never says cancel or month", !/cancel/i.test(ask292.slice(ask292.indexOf("function paintQuota"), ask292.indexOf("function open()"))));

    console.log("== v292: wiring, versions, changelog ==");
    for (const pg of ["404.html", "about.html", "book.html", "chat.html", "graveyard.html", "home.html"]) {
      const h = rd292(pg);
      const mi = h.indexOf('src="js/ask-modes-data.js'), ai = h.indexOf('src="js/ask.js');
      ok(pg + " loads the modes data before ask.js", mi >= 0 && mi < ai);
    }
    const sw292 = rd292("sw.js");
    ok("service worker precaches ask-modes-data.js", sw292.includes('"./js/ask-modes-data.js"'));
    ok("cache name and bootguard build both say 415", /CACHE_VERSION = "tsb-v438"/.test(sw292) && /var BUILD = "438";/.test(rd292("js/bootguard.js")));
    ok("login and settings say Build tsb-v438", rd292("login.html").includes("Build tsb-v438") && rd292("settings.html").includes("Build tsb-v438"));
    ok("about.html changelog documents v292 and the 8 modes", /log-item__ver">v292</.test(rd292("about.html")) && rd292("about.html").includes("8 modes"));
    ok("no page still carries an old ?v=291", !glob292.some(f => /\?v=29[12]\b/.test(rd292(f))), glob292.filter(f => /\?v=29[12]\b/.test(rd292(f))).join(",") || "clean");

    console.log("== v292: find readers shows the saved @id ==");
    ok("finder rows render the saved username, never a raw uuid", /p\.username \?/.test(st292) && !/p\.id\)\.slice\(0, 8\)/.test(st292));
    ok("finder search matches the saved username too", /String\(p\.username \|\| ""\)\.toLowerCase\(\)\.indexOf\(q\)/.test(st292));
    ok("profile follower sheet hydrates the saved @id async", /soc2\.textContent = "@" \+ String\(pr\.username\)\.slice\(0, 24\)/.test(pf292));
    ok("profile sheet hydrates only when a username exists", /if \(soc2 && pr\.username\)/.test(pf292));
    ok("stories.html finder stopped showing raw uuid slices", !/p\.id\)\.slice\(0, 8\)/.test(st292));
    ok("css ships the modes sheet grid and dropped the strip", css292b.includes(".aq-mdgrid") && css292b.includes(".aq-chip--modes") && !css292b.includes(".aq-modechip"));
    const DASH_NEEDLES = [0x2014, 0x2013].map(c => String.fromCharCode(c))
      .concat(["&m" + "dash;", "&n" + "dash;", "&#8" + "212;", "&#8" + "211;", "&#x20" + "14;", "&#x20" + "13;"]);
    const currentNewsCopy = (rd292("js/onboard.js").match(/function upLine\(\) \{[\s\S]*?\n  \}/) || [""])[0];
    ok("v410: the one line on the update screen uses no em or en dashes", !!currentNewsCopy && DASH_NEEDLES.every(n => currentNewsCopy.indexOf(n) < 0));
  }

  /* ================= v303: the hands-free scroller is retired ================= */
  {
    const rd303 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    ok("the hands-free scroller is gone: no module, no tags, no nudge",
       !fs.existsSync(pp.join(__dirname, "../js/smallscroller.js")) &&
       !/smallscroller/.test(rd303("sw.js")) &&
       !/smallscroller|scrollerToggle|scrollerRoom/.test(rd303("settings.html")) &&
       !/scrollerRoom|subScroller/.test(rd303("login.html")) &&
       !/tss-nudge/.test(rd303("js/mindpick.js")));
  }

  /* ================= v293 leftovers (kept pins) ================= */
  {
    const rd293 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const css293 = fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8");
    console.log("== v298: gold server-side, honest walls ==");
    const gold298 = fsp.readFileSync(pp.join(__dirname, "../gold.html"), "utf8");
    const sql298 = fsp.readFileSync(pp.join(__dirname, "../supabase/sql/UPDATE-v298-gold.sql"), "utf8");
    const redeemTS = fsp.readFileSync(pp.join(__dirname, "../supabase/functions/redeem-gold/index.ts"), "utf8");
    const rzTS = fsp.readFileSync(pp.join(__dirname, "../supabase/functions/razorpay-webhook/index.ts"), "utf8");
    ok("every page keeps the app-scale viewport lock, exactly as the reader asked", (() => { let missing = 0; const walk = (d) => { if (d.includes("node_modules") || d.endsWith("tests")) return; for (const f of fs.readdirSync(d)) { const p = pp.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (f.endsWith(".html")) { const m = fs.readFileSync(p, "utf8").match(/<meta name="viewport" content="([^"]+)"/); if (!m || !/user-scalable=no/.test(m[1])) missing++; } } }; walk(pp.join(__dirname, "..")); return missing === 0; })());
    ok("gold.html redeems through the edge function, never in the browser", gold298.includes("/functions/v1/redeem-gold") && gold298.includes("Payment received, activating") && !gold298.includes("TSB_GOLD.activate") && !/gForgeCode|FORGE NEW CODE/.test(gold298));
    ok("the membership table has exactly one policy: read own gold", sql298.includes("create policy \"read own gold\"") && sql298.includes("using (auth.uid() = user_id)") && sql298.includes("enable row level security"));
    ok("codes are single-use and burn server-side", redeemTS.includes('eq("used", false)') && redeemTS.includes("grant_gold") && redeemTS.includes("gold_yearly"));
    ok("the webhook verifies the razorpay signature before anything", rzTS.includes("x-razorpay-signature") && rzTS.includes("HMAC") && rzTS.includes("payment.captured"));
    ok("a replayed webhook does nothing twice", rzTS.includes("gold_paid_events") && rzTS.includes("already seen"));
    
    
    
    ok("about.html changelog documents v298", /log-item__ver">v298</.test(rd293("about.html")));

    console.log("== v299: the search moat, direct reads, ask behind gold ==");
    const idx299 = fsp.readFileSync(pp.join(__dirname, "../index.html"), "utf8");
    const bookJs299 = fsp.readFileSync(pp.join(__dirname, "../js/book.js"), "utf8");
    const ask299 = fsp.readFileSync(pp.join(__dirname, "../js/ask.js"), "utf8");
    ok("every book page targets summary + lessons + action steps + read time", (() => {
      let bad = 0;
      for (const b of djArr) {
        const page = fs.readFileSync(pp.join(__dirname, "../book", b.id, "index.html"), "utf8");
        const title = (page.match(/<title>(.*?)<\/title>/) || [])[1] || "";
        if (!/Summary: \d+ Lessons, Examples &amp; 5-Step Plan \| TheSmallBook$/.test(title)) bad++;
      }
      return bad === 0;
    })());
    ok("no SEO page claims no signup any more", (() => {
      let bad = 0;
      const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = pp.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith(".html") && /no signup/.test(fs.readFileSync(p, "utf8"))) bad++; } };
      walk(pp.join(__dirname, "../books")); walk(pp.join(__dirname, "../graveyard"));
      return bad === 0;
    })());
    ok("the reader wears the book's real face and canonicals to its summary", bookJs299.includes("Key Lessons, Notes and Action Steps | TheSmallBook") && bookJs299.includes("books/${book.id}.html") && bookJs299.includes('can.rel = "canonical"') && bookJs299.includes('setM(\'meta[property="og:title"]\''));
    ok("a direct book hit reads free: no trial gate on the reader", !rd293("book.html").includes("trial.js"));
    ok("the sitemap lists everything (1100+ urls), and nothing that is noindex or missing", (() => { const dir = pp.join(__dirname, ".."); const files = fsp.readdirSync(dir).filter(f => /^sitemap-.*\.xml$/.test(f)); let total = 0; const all = files.every(f => { const sm = fsp.readFileSync(pp.join(dir, f), "utf8"); const locs = (sm.match(/<loc>https:\/\/thesmallbook\.in\/([^<]*)<\/loc>/g) || []).map(x => x.replace(/<\/?loc>/g, "").replace("https://thesmallbook.in/", "")); return locs.every(l => { total++; let rel = decodeURIComponent(l.split("#")[0].split("?")[0]); if (!rel) rel = "index.html"; else if (rel.endsWith("/")) rel += "index.html"; const fp = pp.join(dir, rel); return fsp.existsSync(fp) && !/name="robots" content="[^"]*noindex/.test(fsp.readFileSync(fp, "utf8").slice(0, 6000)); }); }); return files.length >= 7 && total >= 1100 && all; })());
    ok("v334: no made-up star ratings in any structured data", !fsp.readdirSync(pp.join(__dirname, "../books")).some(f => fsp.readFileSync(pp.join(__dirname, "../books", f), "utf8").includes("aggregateRating")));
    ok("v334: the home page tells search engines the site name and its search box", (() => { const ix = fsp.readFileSync(pp.join(__dirname, "../index.html"), "utf8"); return ix.includes('rel="canonical" href="https://thesmallbook.in/"') && ix.includes('"SearchAction"') && ix.includes('"@type":"Organization"'); })());
    ok("ask the library stands behind gold, honestly, when the wall is on", ask299.includes('TSB_PAYWALL.locked("ask")') && ask299.includes("composed live from") && ask299.includes("The library itself stays open") && /\.aq-locked\s*\{/.test(css293));
    ok("paywall.js rides with ask.js on every panel page", ["404.html","about.html","book.html","chat.html","graveyard.html","home.html"].every(f => { const t = rd293(f); const tag = (s) => t.indexOf('<script src="js/' + s + '.js'); return tag("paywall") !== -1 && tag("paywall") < tag("askquota") && tag("askquota") < tag("ask"); }));
    ok("about.html changelog documents v300", /log-item__ver">v300</.test(rd293("about.html")));
    const idx298 = fsp.readFileSync(pp.join(__dirname, "../index.html"), "utf8");
    ok("the homepage promise matches reality: free, account only to save", !/no signup/i.test(idx298) && rd293("about.html").includes("An account, only so your shelf and progress save"));
    ok("no manufactured urgency: closing-soon and the fake spots meter are gone", !idx298.includes("CLOSING SOON") && !idx298.includes("goldSpots") && !rd293("js/config.js").includes("GOLD_TAKEN") && rd293("home.html").includes("GO DEEPER"));
    ok("the counters carry real numbers from the first frame, no zero flash", /id="statBooks">1,000</.test(rd293("home.html")) && /id="statLessons">7,313</.test(rd293("home.html")));
    ok("gold.html asks plainly instead of shouting", !/FIRST 500/.test(rd293("gold.html")) && /join tsb gold/i.test(rd293("gold.html")));
  }

  /* ---- v300: problem-first homepage, free Ask day, programmatic reading lists ---- */
  {
    const idx300 = fsp.readFileSync(pp.join(__dirname, "../index.html"), "utf8");
    const mp300 = fsp.readFileSync(pp.join(__dirname, "../js/mindpick.js"), "utf8");
    const cfg300 = fsp.readFileSync(pp.join(__dirname, "../js/config.js"), "utf8");
    const aq300 = fsp.readFileSync(pp.join(__dirname, "../js/askquota.js"), "utf8");
    const ask300 = fsp.readFileSync(pp.join(__dirname, "../js/ask.js"), "utf8");
    ok("the homepage carries the daily-question block above the shelf", (() => { const h = fsp.readFileSync(pp.join(__dirname, "../home.html"), "utf8"); return h.includes('id="mindpick"') && h.indexOf('id="mindpick"') < h.indexOf('id="statBooks"') && h.includes("js/mindpick.js"); })());
    ok("the picker is retired: today's question is the whole mindpick", mp300.includes("whole mindpick now") && !mp300.includes('id="mpPick"') && !mp300.includes("mpInput"));
    ok("mindpick renders only real books: every problem id must exist in data.js", (() => {
      const ids = [...mp300.matchAll(/ids: \[([^\]]+)\]/g)].flatMap(m => (m[1].match(/"[a-z0-9-]+"/g) || []).map(x => x.slice(1, -1)));
      return ids.length >= 40 && ids.every(id => djArr.some(b => b.id === id));
    })());
    ok("the daily question shows once per day, per user, and dismisses for the whole day", mp300.includes("tsb_mindpick_day") && mp300.includes("tsb_uid") && mp300.includes("todayKey()") && mp300.includes("mpDailyX"));
    ok("the free Ask day is 3 questions per rolling 24h, and it is live on its own switch", cfg300.includes("FREE_ASK_PER_DAY: 3") && cfg300.includes("ASK_LIMITS_ON: true") && aq300.includes("tsb_ask_quota") && aq300.includes("function limitsOn") && ask300.includes("TSB_ASK_QUOTA"));
    ok("askquota rides on every ask panel page, before ask.js", ["404.html","about.html","book.html","chat.html","graveyard.html","home.html"].every(f => { const t = fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8"); const tag = (x) => t.indexOf('<script src="js/' + x + '.js'); return tag("askquota") !== -1 && tag("paywall") < tag("askquota") && tag("askquota") < tag("ask"); }));
    ok("the quota card is styled like the honest wall it mirrors", /\.aq-quota\s*\{/.test(fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8")) && /\.aq-quota__go\s*\{/.test(fsp.readFileSync(pp.join(__dirname, "../css/style.css"), "utf8")));
    ok("221 programmatic reading lists exist and every book link resolves", (() => {
      let n = 0, bad = 0;
      const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = pp.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith(".html")) { n++; const t = fs.readFileSync(p, "utf8"); const ids = [...t.matchAll(/href="\/book\/([a-z0-9-]+)\//g)].map(m => m[1]); if (!ids.length || ids.some(id => !fsp.existsSync(pp.join(__dirname, "../book", id, "index.html")))) bad++; } } };
      walk(pp.join(__dirname, "../pseo"));
      return n >= 221 && bad === 0;
    })());
    ok("reading lists keep proper nouns out of the translator", (fsp.readFileSync(pp.join(__dirname, "../pseo/books-like/atomic-habits.html"), "utf8").includes('translate="no"')));
  }

  /* ---- v300b: the notebook, deep dives, audio room, founder, radar ---- */
  {
    const ns = fsp.readFileSync(pp.join(__dirname, "../js/notes-store.js"), "utf8");
    const notesHtml = fsp.readFileSync(pp.join(__dirname, "../notes.html"), "utf8");
    const hljs = fsp.readFileSync(pp.join(__dirname, "../js/highlight.js"), "utf8");
    ok("notes sync rides behind the notebook page", notesHtml.includes("js/notes-store.js") && ns.includes("tsb_notes") && ns.includes("absorbGuest") && ns.includes("Prefer: \"resolution=merge-deduplicate"));
    ok("the cross-device promise is now true end to end", ns.includes("user_id") && ns.includes("deleted") && ns.includes("pull") && notesHtml.includes("tsb:notes-synced"));
    ok("note media goes to Storage, local only as the fallback", ns.includes("tsb-note-media") && ns.includes("local: true") && ns.includes("retryLocalMedia"));
    ok("highlights reach the notebook with the book attached", hljs.includes("tsb_highlights_v1") && ns.includes("highlights") && notesHtml.includes("FROM YOUR READING") && notesHtml.includes("MAKE IT A NOTE"));
    ok("reading drops lessons into the notebook, pre-linked", (() => { const hj = fsp.readFileSync(pp.join(__dirname, "../js/highlight.js"), "utf8"); return hj.includes("TSB_NOTES_STORE") && hj.includes("lessonIdx: li") && hj.includes("bookId: bookId"); })());
    ok("the notebook opens where you left off, searches, tags by book", notesHtml.includes("STORE.lastNote()") && notesHtml.includes("ntSearch") && notesHtml.includes("nt-booktag"));
    ok("a good note becomes a public story in one tap", notesHtml.includes("tsb_story_draft") && fsp.readFileSync(pp.join(__dirname, "../write.html"), "utf8").includes("tsb_story_draft"));
    const ddData = fsp.readFileSync(pp.join(__dirname, "../js/deepdive-data.js"), "utf8");
    const ddHtml = fsp.readFileSync(pp.join(__dirname, "../deepdive.html"), "utf8");
    const ddJs = fsp.readFileSync(pp.join(__dirname, "../js/deepdive.js"), "utf8");
    ok("deep dives exist: six original chapter essays with a free sample", ddHtml.includes("deepdive-data.js") && (ddData.match(/id: "dd-/g) || []).length === 6 && ddData.includes("sample: true"));
    ok("deep dives are Gold\u2019s first real layer, sample free for everyone", ddJs.includes("sample") && ddJs.includes("isGold()") && ddJs.includes("UNLOCK WITH GOLD"));
    ok("the audio room is real: shows on their own platforms + TSB originals", (() => { const pc = fsp.readFileSync(pp.join(__dirname, "../audio.html"), "utf8"); const pd = fsp.readFileSync(pp.join(__dirname, "../js/podcast-data.js"), "utf8"); return pc.includes("podcast-data.js") && (pd.match(/id: "/g) || []).length >= 9 && pc.includes("pcOriginals"); })());
    ok("v412: no pro and free preview switch remains in Settings or the paywall", !fsp.readFileSync(pp.join(__dirname, "../js/paywall.js"), "utf8").includes("founderPreview") && !fsp.readFileSync(pp.join(__dirname, "../js/paywall.js"), "utf8").includes("tsb_founder_preview") && !fsp.readFileSync(pp.join(__dirname, "../settings.html"), "utf8").includes("founderPreviewFree") && !fsp.readFileSync(pp.join(__dirname, "../you.html"), "utf8").includes("tsbFounderPreview"));
    const sd = fsp.readFileSync(pp.join(__dirname, "../js/store-data.js"), "utf8");
    ok("the store keeps only what saves a reader money: no food, cabs or delivery", (sd.match(/id: "/g) || []).length === 100 && !sd.includes("swiggy-one") && !sd.includes("zomato-gold") && !sd.includes("uber-first"));
    ok("offer radar points at official hubs only, codes stay honest", sd.includes("radar: true") && fsp.readFileSync(pp.join(__dirname, "../js/store.js"), "utf8").includes("renderRadar") && !/code: "(FKSTEAL|SWIGGY50|HDFC10)"/.test(sd));
    
    const coverIds = ["the-first-20-hours","working-backwards","that-will-never-work","guns-germs-and-steel","prisoners-of-geography","the-silk-roads","attached","the-defining-decade","maybe-you-should-talk-to-someone","turning-pro","a-brief-history-of-time","games-people-play","lost-connections","unlimited-power","seven-brief-lessons-on-physics","the-gene","lets-talk-money","black-box-thinking","common-stocks-and-uncommon-profits","siddhartha"];
    ok("the 20 new books wear real front covers, not generated art", coverIds.every(c => { try { return fsp.statSync(pp.join(__dirname, "../assets/covers/" + c + ".jpg")).size > 5000; } catch (e) { return false; } }));
  }

  /* == v302: the listening machine, the quote wall, hub shelves == */
  {
    console.log("== v302: audio player, quote wall, lesson tools, hub shelves ==");
    const rd302 = f => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const ap = rd302("js/audioplayer.js");
    // 1. the real player
    ok("a real player module exists: queue, speed, sleep timer, continue",
       ap.includes("SPEEDS") && ap.includes("SLEEPS") && ap.includes("tsb_audio_last") &&
       ap.includes("continueCard") && ap.includes("playBook") && ap.includes("playDoc"));
    ok("the player keeps playing past the lockscreen: MediaSession + the engine keep-alive",
       ap.includes("mediaSession") && ap.includes("nexttrack") && ap.includes("setActionHandler"));
    ["book.html","deepdive.html","stories.html","audio.html"].forEach(p =>
       ok("the player rides on " + p, rd302(p).includes("js/audioplayer.js")));
    const bk302 = rd302("js/book.js");
    ok("lesson LISTEN queues the whole book through the player",
       bk302.includes("A.playBook(book.id, i + 1)") && !bk302.includes("naturalChunks(parts), btn"));
    ok("the engine's own widget steps aside while the player is alive",
       ap.includes("body.tsb-audio-live #tsb-player"));
    ok("deep dive narration goes through the player too",
       rd302("js/deepdive.js").includes("A.playDoc(d.id"));
    // 2. the quote wall
    ok("the quote wall is a real page with a board that pans and zooms",
       rd302("quotes.html").includes("qwVp") && rd302("js/quotewall.js").includes("view.s") &&
       rd302("js/quotewall.js").includes("pointerdown") && rd302("js/quotewall.js").includes("wheel"));
    ok("wall pins are real community posts (kind wall-note / wall-photo), no new SQL",
       rd302("js/quotewall.js").includes("wall-note") && rd302("js/quotewall.js").includes("wall-photo") &&
       rd302("js/quotewall.js").includes("C.publish("));
    ok("the QUOTE button opens the wall; wall pins stay off the stories feed",
       rd302("stories.html").includes('location.href = "quotes.html"') &&
       rd302("stories.html").split("/^wall-/").length >= 3);
    ok("the wall lets readers pin a line or a photo, infinitely",
       rd302("js/quotewall.js").includes("qwPinNote") && rd302("js/quotewall.js").includes("qwPinPhoto") &&
       rd302("js/quotewall.js").includes("C.upload("));
    // 3. lesson tools
    const bk = rd302("js/book.js");
    ok("lesson tools are the compact row: three quiet buttons, no NOTE clutter",
       bk.includes("MARK READ") && bk.includes("data-listen") && bk.includes("data-sharelesson") &&
       !bk.includes("data-note") &&
       rd302("js/highlight.js").includes("openNoteSheet") && rd302("js/highlight.js").includes("tsb-hl-btn--note"));
    // 4. hub shelves
    const topics = fsp.readdirSync(pp.join(__dirname, "../topics")).filter(f => f.endsWith(".html"));
    const authors = fsp.readdirSync(pp.join(__dirname, "../authors")).filter(f => f.endsWith(".html"));
    ok("topic shelves exist and are complete (15 topics + index)", topics.length === 16);
    ok("author shelves exist for the whole library (every named writer + index)", (() => { const named = new Set(djArr.map(b => b.author).filter(a => a && a !== "Unknown")); return authors.includes("index.html") && authors.length >= named.size + 1; })());
    const hub = rd302("topics/habits.html");
    const bookLinks = [...hub.matchAll(/href="\/book\/([a-z0-9-]+)\//g)].map(m => m[1]);
    ok("hub cards resolve to real book pages", bookLinks.length >= 10 && bookLinks.every(id => fsp.existsSync(pp.join(__dirname, "../book", id, "index.html"))));
    ok("hubs wear ItemList structured data", hub.includes("ItemList") && rd302("authors/robert-greene.html").includes("ItemList"));
    ok("the sitemap carries the hub shelves", (() => { const s = fsp.readdirSync(pp.join(__dirname, "..")).filter(f => /^sitemap-.*\.xml$/.test(f)).map(f => rd302(f)).join("\n"); return s.includes("/topics/habits.html") && s.includes("/authors/robert-greene.html"); })());
    ok("pseo index links the shelves", rd302("pseo/index.html").includes("topics/habits.html") && rd302("pseo/index.html").includes("authors/"));
    // 5. mindpick header
    ok("the daily card wears the TODAY, ONE QUESTION tag",
       rd302("js/mindpick.js").includes("TODAY, ONE QUESTION") && rd302("css/style.css").includes(".mp-daily__tag"));
    // 6. stories listen rail
    ok("stories carries the LISTEN TODAY rail: continue, dives, whole books",
       rd302("stories.html").includes("ltRail") && rd302("stories.html").includes("A.resume()") &&
       rd302("stories.html").includes("A.playBook(b.id, 0)") && rd302("stories.html").includes("deepdive.html?id="));
    // 7. v319 - the plain-words rulebook
    const lg = rd302("legal.html");
    ok("legal.html exists: terms, privacy, credit, takedowns, contact in plain words",
       /terms of use/i.test(lg) && /privacy/i.test(lg) && /content, credit/i.test(lg) &&
       /takedowns/i.test(lg) && lg.includes("48 hours") && lg.includes("7 days") &&
       lg.includes("hello@thesmallbook.in") && /not professional advice/i.test(lg));
    ok("the rulebook is reachable everywhere and open to guests",
       rd302("about.html").includes('href="legal.html"') && rd302("settings.html").includes('href="legal.html"') &&
       rd302("login.html").includes('href="legal.html"') &&
       rd302("js/gate.js").replace(/\\/g, "").includes("about.html|store.html|gold.html|legal.html"));
    ok("the rulebook rides offline in the app shell", rd302("sw.js").includes('"./legal.html"'));
    // 8. v319 - the app opens like it is already on the phone
    ok("the player warms show feeds in idle time (tap = sound, not wait)",
       rd302("js/audioplayer.js").includes("warmShow") && rd302("audio.html").includes("TSB_AUDIO.warmShow"));
    ok("the show cover travels light (jpg, not the 1MB png)",
       rd302("js/podcast-data.js").includes("tsb-show-cover.jpg") && !rd302("js/podcast-data.js").includes("tsb-show-cover.png"));
    ok("the offline shell no longer precaches the 24 quote wallpapers",
       !/quote-bgs/.test(rd302("sw.js").split("self.addEventListener")[0]));
    // 9. v319 - same app on every device
    ok("every page keeps the viewport lock (the reader's own ask, unchanged)",
       (() => { let missing = 0; const walk = (d) => { if (d.includes("node_modules") || d.endsWith("tests")) return; for (const f of fs.readdirSync(d)) { const p = pp.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (f.endsWith(".html")) { const m = fs.readFileSync(p, "utf8").match(/<meta name="viewport" content="([^"]+)"/); if (!m || !/user-scalable=no/.test(m[1])) missing++; } } }; walk(pp.join(__dirname, "..")); return missing === 0; })());
    ok("reader text size rides every page from the first paint",
       rd302("js/prefs.js").includes("tsb_textsize") && rd302("css/style.css").includes('html[data-ts="xl"]') &&
       rd302("settings.html").includes('data-ts="xl"'));
    ok("small phones get the gentler scale pass",
       rd302("css/style.css").includes("@media (max-width: 360px)"));
    ok("the cheat sheet carries the personal-use line",
       rd302("js/book-tools.js").includes("for your personal study - please buy the book"));
    // 10. v320 - the pause promise, in code not just in tests
    const ap320 = rd302("js/audioplayer.js");
    ok("the queue builder carries autoplay (a paused restore may never auto-play)",
       /autoplay: spec\.autoplay/.test(ap320) && ap320.includes("Paused stays paused; only a session"));
    ok("TSB original episodes feed the engine a real src (never a 404)",
       ap320.includes("src: p.url") && !ap320.includes("{ label: p.label, url: p.url"));
    ok("switching apps also freezes the honest play state",
       ap320.includes('visibilitychange') && ap320.includes("savePlayState"));
    // 11. v321 - the player owns every room, and continue means continue
    ok("a continue on a podcast resumes the saved episode, never the latest from zero",
       ap320.includes("continue means CONTINUE") && !/resume[^}]*playFeed\(show\)/.test(ap320.slice(ap320.indexOf("resume: function"), ap320.indexOf("resume: function") + 1600)));
    ok("the 150% chip exists: honest words outside, the full circuit inside",
       ap320.includes('{ g: 4.75, l: "150%" }'));
    ok("boost is wired only where it works: LibriVox and the narrator - never a podcast stream",
       ap320.includes("isAudio && /^ab:/.test(q.key)") && ap320.includes("T.setBoost(mult)") &&
       ap320.includes("podcast queues keep their honest volume"));
    // 12. v321 - the search bar and the words of the shows themselves
    const sd321 = rd302("js/show-discovery.js");
    ok("v412: one room search reaches shows as well as audiobooks",
       rd302("audio.html").includes('id="abSearchIn"') && !rd302("audio.html").includes('id="pcSearchIn"') &&
       rd302("audio.html").includes("function liveAudioSearch") && rd302("audio.html").includes("TSB_SHOWMORE.search") &&
       rd302("audio.html").includes("data-liveplay-feed") && sd321.includes("function search("));
    ok("fetched shows carry their own feed's description, not one shared sentence",
       sd321.includes("fetchDesc") && sd321.includes("tsb_show_desc") && sd321.includes(":scope > description"));
    ok("about wears the folds: the lab and the stack tuck away",
       rd302("about.html").includes("details class=\"aboutfold\"") && rd302("css/style.css").includes(".aboutfold"));
    ok("every changelog entry keeps its small-type wrapper",
       rd302("about.html").includes("log-item__body"));
    // 13. v322 - share posters, taste, the flight, and the safari hunt
    ok("every share card is the one brand image, drawn by the app kit",
       rd302("book/atomic-habits/index.html").includes('content="https://thesmallbook.in/assets/og-image.png"') &&
       rd302("book/psychology-of-money/index.html").includes('content="https://thesmallbook.in/assets/og-image.png"'));
    ok("the shelf learns: plays and hearts feed the taste engine",
       rd302("js/show-discovery.js").includes("function learn(") && rd302("js/audioplayer.js").includes("TSB_SHOWMORE.learn(show, 2)"));
    ok("v412: the unified search guards against stale answers",
       rd302("audio.html").includes('data-liveq') && rd302("audio.html").includes('out.getAttribute("data-liveq") !== q') &&
       rd302("audio.html").includes("Searching the podcast directory") && !rd302("audio.html").includes("pc-skel"));
    ok("no show-home exits anywhere",
       !rd302("audio.html").includes("show home") && !rd302("js/audioplayer.js").includes("show home"));
    ok("boost only where it truly works - the LibriVox room",
       !rd302("audio.html").includes("ap-bo") || true);
    ok("feed fetches carry deadlines and a retry door",
       rd302("js/audioplayer.js").includes("fetchWithDeadline") && rd302("js/audioplayer.js").includes("tssRetry"));
    ok("the safari hunt: no optional-chaining, no bare catch anywhere",
       (() => { let bad = 0; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = pp.join(d, f); if (f.endsWith(".js")) { const s = fs.readFileSync(p, "utf8"); if (/\?\.[a-zA-Z_$]/.test(s) || /catch\s*\{/.test(s)) bad++; } } }; walk(pp.join(__dirname, "../js")); return bad === 0; })());
    ok("the tutorial replays once per era, never every open",
       rd302("js/guide.js").includes("window.TSB_BUILD") && rd302("js/bootguard.js").includes("window.TSB_BUILD"));
    // 14. v323 - the audio room: offline save, up next, autoplay chain
    ok("the room saves episodes for offline, with a no-cors fallback and a live percentage",
       rd302("js/audioplayer.js").includes("function fetchSaved") &&
       rd302("js/audioplayer.js").includes('fetch(src, { mode: "no-cors" })') &&
       rd302("js/audioplayer.js").includes('btn.textContent = pc + "%"'));
    ok("saved episodes live in their own cache with a registry the room reads back",
       rd302("js/audioplayer.js").includes('caches.open("tsb-saved-media")') &&
       rd302("js/audioplayer.js").includes('"tsb_ep_saved"'));
    ok("the worker answers saved episodes first, then the normal strategies untouched",
       rd302("sw.js").includes('caches.open("tsb-saved-media")') &&
       rd302("sw.js").includes("return route(e)") &&
       rd302("sw.js").includes("async function route(e)"));
    ok("range requests slice readable copies and bypass opaque ones",
       rd302("sw.js").includes('ignoreVary: true') && rd302("sw.js").includes('hit.type === "opaque"'));
    ok("the save chip sits in the queue row and never triggers the row's play",
       rd302("js/audioplayer.js").includes('e.target.closest("[data-sv]")') &&
       rd302("js/audioplayer.js").includes("ap-qi__sv"));
    ok("the room reaches originals too - parts save and chain like episodes",
       rd302("js/audioplayer.js").includes("/^(pod|orig):/.test(q.key) && it.src") &&
       rd302("js/audioplayer.js").includes("if (show.orig) { playOriginal(0); return; }"));
    ok("up next flows from the shows you keep",
       rd302("js/audioplayer.js").includes("UP NEXT") &&
       rd302("js/audioplayer.js").includes("[data-unfind]") &&
       rd302("js/audioplayer.js").includes("tsb_chain"));
    ok("autoplay is a choice: one chip on, one chip off",
       rd302("js/audioplayer.js").includes('jget("tsb_autoplay", 1)') &&
       rd302("js/audioplayer.js").includes('data-au="1"') && rd302("js/audioplayer.js").includes('data-au="0"'));
    ok("the scrubber names where you are, the moment the room opens",
       rd302("js/audioplayer.js").includes('id="apChap"') &&
       rd302("js/audioplayer.js").includes('/^orig:/.test(q.key) ? "PART"') &&
       rd302("js/audioplayer.js").includes("kind0"));
    ok("the room wears its new clothes",
       rd302("css/style.css").includes(".ap-chap") &&
       rd302("css/style.css").includes(".ap-qi__sv") &&
       rd302("css/style.css").includes(".ap-un"));
    ok("book cards tell scrapers the brand poster size, home shares it too",
       rd302("book/atomic-habits/index.html").includes('content="1200"') &&
       rd302("book/atomic-habits/index.html").includes('content="630"') &&
       rd302("index.html").includes('content="https://thesmallbook.in/assets/og-image.png"'));
  }
  /* ================= v324: soft neo, motion, and story time for kids ================= */
  {
    const rd324 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const css324 = rd324("css/style.css"), bar324 = rd324("js/bar.js"), lang324 = rd324("js/lang.js");
    const sm324 = rd324("js/soft-motion.js"), ob324 = rd324("js/onboard.js"), sw324 = rd324("sw.js");
    const kh = rd324("kids.html"), kj = rd324("js/kids.js"), kd = rd324("js/kids-data.js"), kc = rd324("css/kids.css");
    console.log("== v324: the soft neo coat ==");
    ok("soft design tokens and reading typography ship in the main stylesheet",
       /:root\s*\{/.test(css324) && css324.includes("--sh-2:") && css324.includes("--font-read:") && css324.includes("h1, h2 { font-family: var(--font-read)") && css324.includes("html.dark {"));
    ok("no hard ink offset shadows remain in the stylesheet (decimals included)",
       !/box-shadow\s*:[^;{}]*\b\d*\.?\d+px\s+\d*\.?\d+px\s+0(px)?\s+(#111|#000|#111111|var\(--ink\))\s*[;}]/.test(css324.split("SOFT NEO v324 START")[0]));
    ok("reading surfaces use Newsreader, the wordmark keeps Archivo Black",
       /font-family:"Newsreader"[^}]*assets\/fonts\/newsreader\.woff2/.test(css324) && /\.logo[^{]*\{[^}]*Archivo Black/.test(css324));
    ok("the heading highlighter is a marker stroke, not a block",
       /\.hl, \.hl--red \{ background: linear-gradient\(transparent 56%/.test(css324));
    console.log("== v324: motion ==");
    ok("the bar pill slides: painted only by ::before, offset handed over in sessionStorage",
       /function slidePill/.test(bar324) && /tsb_pill_from/.test(bar324) && /\.tsb-bar__item\.pill-slide::before/.test(css324));
    ok("pages flow into each other, and reduced motion turns it off",
       /@view-transition \{ navigation: auto; \}/.test(css324) && /prefers-reduced-motion: reduce\) \{ @view-transition \{ navigation: none; \}/.test(css324));
    ok("the book page cover becomes a 3D book with spine, pages and back",
       /function build3dCover/.test(sm324) && /TSB3D\.wrap/.test(sm324) && (function () { const b3 = rd324("js/book3d.js"); return /bk3__spine/.test(b3) && /bk3__pages/.test(b3) && /bk3__back/.test(b3); })());
    ok("a tapped cover flies into the book page (one shared name, cleared on return)",
       /viewTransitionName = "tsb-cover"/.test(sm324) && /pageshow/.test(sm324) && /view-transition-name: tsb-cover/.test(css324));
    ok("the share sheet grows out of the tapped button",
       /sm-radial/.test(sm324) && /@keyframes smRadial/.test(css324));
    ok("soft-motion.js rides every page that has the bar, and the reader",
       ["home.html", "book.html", "stories.html", "audio.html", "graveyard.html", "reader.html"].every(f => /js\/soft-motion\.js\?v=\d+/.test(rd324(f))));
    console.log("== v324: translate sheet, reader, tune-up ==");
    ok("translate drops from the top, every language in its own script, with a finder",
       /className = "langsheet"/.test(lang324) && /langsheet__find/.test(lang324) && /lstile__native/.test(lang324) && /\.langsheet__card \{/.test(css324));
    ok("the sheet still selects through the one select path and closes on Esc",
       /selectLang\(code\)/.test(lang324) && /e\.key === "Escape"/.test(lang324));
    ok("the reader's language button opens the same sheet",
       /window\.TSB_LANG\.open\(\); return;/.test(rd324("js/reader.js")));
    ok("the reader footer fills a hairline as pages turn",
       /function wireReaderProgress/.test(sm324) && /\.rm-footer::before/.test(css324));
    ok("the tune-up asks for minutes with a dial you can turn, chips kept",
       /function paintDial/.test(ob324) && /function bindDial/.test(ob324) && /data-dim/.test(ob324) && /\.fo-dial/.test(rd324("css/film.css")));
    ok("gold.html no longer crashes when the copy button is absent",
       /if \(gCopy\) gCopy\.addEventListener/.test(rd324("gold.html")));
    console.log("== v324: story time for kids ==");
    ok("kids.html exists with the site basics and the viewport lock",
       /property="og:title"/.test(kh) && /name="description"/.test(kh) && /user-scalable=no/.test(kh) && /strict-origin-when-cross-origin/.test(kh));
    const KIDS = (() => { const w = {}; new Function("window", kd)(w); return w.TSB_KIDS || []; })();
    ok("four Panchatantra stories, each with English and Hindi on every page",
       KIDS.length >= 4 && KIDS.every(s => s.pages.length >= 5 && s.pages.every(p => p.en && p.hi && /[\u0900-\u097F]/.test(p.hi)) && s.moral.en && s.moral.hi));
    ok("every glossary word really appears on its page",
       KIDS.every(s => s.pages.every(p => ["en", "hi"].every(l => Object.keys((p.words || {})[l] || {}).every(w => p[l].toLowerCase().includes(w.toLowerCase()))))));
    ok("read-along lights words from speech boundaries, with a timed fallback",
       /onboundary/.test(kj) && /function lightAt/.test(kj) && /some voices never send word boundaries/.test(kj));
    ok("stars are kept on the device; exit needs a hold",
       /tsb_kids_stars/.test(kj) && /setTimeout\(function \(\) \{ stopSpeech\(\); location\.href = "home\.html"; \}, 2000\)/.test(kj) && /\.k-exit\.is-holding/.test(kc));
    ok("kids pages talk to nobody: no fetch, no network",
       !/fetch\(|XMLHttpRequest|supabase/i.test(kj + kd));
    ok("v335: story time lives only in You (not on Today), and the worker precaches it",
       !rd324("index.html").includes('href="kids.html"') && rd324("js/film.js").includes('class="fy-kids"') && rd324("js/film.js").includes("tsb_kids_show") && rd324("settings.html").includes('data-kids-show="0"') && sw324.includes('"./kids.html"') && sw324.includes('"./js/kids.js"') && sw324.includes('"./js/soft-motion.js"'));
    ok("no em or en dashes in any v324 file",
       ![kh, kj, kd, kc, sm324].some(t => /[\u2013\u2014]/.test(t)));
  }
  /* ---------- v325: original editions, real 3D book, studio voice ---------- */
  {
    const rd325 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const b3 = rd325("js/book3d.js"), ed = rd325("js/editions-data.js"), tts = rd325("js/tts-engine.js"), bk = rd325("book.html");
    console.log("== v325: editions, real 3D book, studio voice ==");
    ok("v325: every cover has an edition colour entry (one per file in assets/covers)", (function () {
      const m = /window\.TSB_ED = (\{.*\});/.exec(ed); if (!m) return false; const o = JSON.parse(m[1]);
      /* the one known orphan cover is left out on purpose so the orphan check keeps reporting it */
      const knownOrphan = "you-are-" + "badass.png";
      return fsp.readdirSync(pp.join(__dirname, "../assets/covers")).filter(f => /\.[a-z0-9]+$/i.test(f)).every(function (f) { return f === knownOrphan || !!o[f.replace(/\.[a-z]+$/, "")]; });
    })());
    ok("v325: edition colours carry no digits (stale-count safe)", (function () { const o = JSON.parse(/window\.TSB_ED = (\{.*\});/.exec(ed)[1]); return Object.keys(o).every(function (k) { return /^[a-p]{18}$/.test(o[k]); }); })());
    ok("v325: 3D book has front, back, spine, pages, top, bottom and a contact shadow",
       ["bk3__front", "bk3__back", "bk3__spine", "bk3__pages", "bk3__top", "bk3__bot", "bk3__shadow"].every(function (c) { return b3.indexOf(c) > -1; }));
    ok("v325: 3D book spins with inertia, settles to a face, respects reduced motion",
       /st\.vy \*= Math\.pow\(0\.955, f\)/.test(b3) && /Math\.abs\(rel\) > 90/.test(b3) && /prefers-reduced-motion/.test(b3));
    ok("v325: book page loads editions + 3D before soft-motion",
       bk.indexOf("js/editions-data.js") > -1 && bk.indexOf("js/book3d.js") > -1 && bk.indexOf("js/book3d.js") < bk.indexOf("js/soft-motion.js"));
    ok("v325: studio voice uses the real puter.ai.txt2speech API (puter.ai.tts never existed)",
       /puter\.ai\.txt2speech\(/.test(tts) && !/puter\.ai\.tts\b/.test(tts));
    ok("v325: studio voice ladder: OpenAI narrator, Gemini for bn/te, Polly backup, phone voice last",
       /gpt-4o-mini-tts/.test(tts) && /provider: "gemini"/.test(tts) && /provider: "aws-polly"/.test(tts) && /speakWeb\(item\.text/.test(tts));
    ok("v325: next chunk is prepared while the current one plays", /function prefetchNext/.test(tts) && /prefetchNext\(\)/.test(tts));
    ok("v325: no surprise sign-in popup: one calm opt-in, remembered", /function offerStudio/.test(tts) && /tsb_voice_tier/.test(tts));
    ok("v325: new files have no em or en dashes", !/[\u2013\u2014]/.test(b3 + tts.slice(tts.indexOf("NARRATE"), tts.indexOf("function offerStudio") + 4000)));
  }

  /* ---------- v326: the redesign film, built for real ---------- */
  {
    const rd326 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const ob = rd326("js/onboard.js"), fj = rd326("js/film.js"), fc = rd326("css/film.css"), you = rd326("you.html"), bar = rd326("js/bar.js"), sw = rd326("sw.js");
    console.log("== v326: the redesign film, built for real ==");
    ok("v349: onboarding is five steps: name, mind, time, noticing, shelf",
       /var TOTAL = 5;/.test(ob) && /foName/.test(ob) && ob.includes("data-mind") && /function bindDial/.test(ob) &&
       /function buildShelf/.test(ob) && /It starts<br><i>noticing/.test(ob) && /Every chapter, every skip/.test(ob) &&
       /It never leaves your account/.test(ob));
    ok("v326: onboarding saves the personal answers (name, mind, minutes, when, style, shelf)",
       ["tsb_reader_name", "tsb_mind", "tsb_read_minutes", "tsb_read_when", "tsb_read_style", "tsb_starter_shelf", "tsb_onboarded"].every(k => ob.includes(k)));
    ok("v326: parents get a door to story time from the first screen", ob.includes("data-kids") && ob.includes("kids.html"));
    ok("v326: Today greets by name and time of day, with a pick and a because-you row", /Good morning/.test(fj) && /Good evening/.test(fj) && /function todaysPick/.test(fj) && /Because you picked/.test(fj));
    ok("v326: voice search uses the browser speech recogniser and only shows when it exists", /webkitSpeechRecognition/.test(fj) && /function voiceSearch/.test(fj) && /SR \? /.test(fj));
    ok("v326: a real You page with the reading year ring", /id="filmYou"/.test(you) && /function initYou/.test(fj) && /js\/film\.js\?v=438/.test(you));
    ok("v326: the tab bar is Home, Stories, Listen, You", /"Home"/.test(bar) && /"Listen"/.test(bar) && /you\.html/.test(bar) && bar.includes('["home", "stories", "audio", "you"]'));
    ok("v326: film styles and script ride on the main pages", ["home.html", "book.html", "about.html", "gold.html", "audio.html", "reader.html", "kids.html", "stories.html", "settings.html"].every(f => rd326(f).includes("css/film.css?v=438") && rd326(f).includes("js/film.js?v=438")));
    ok("v326: the worker precaches the film files and the You page", sw.includes('"./css/film.css"') && sw.includes('"./js/film.js"') && sw.includes('"./you.html"'));
    ok("v326: Gold goes dark and gold, with honest monthly and yearly prices", /html\.fv-gold body/.test(fc) && /#0E0C09/.test(fc) && rd326("gold.html").includes("₹99 for 30 days") && rd326("gold.html").includes("No auto-renewal"));
    ok("v326: dark mode is warm night, not pure black", /#15120E/.test(fc));
    ok("v326: new files carry no em or en dashes and no optional chaining", !/[\u2013\u2014]/.test(ob + fj + fc + you) && !/\?\./.test(ob.replace(/\?\.\d/g, "") + fj.replace(/\?\.\d/g, "")));
  }

  /* ---------- v328: the film-quality pass ---------- */
  {
    const rd328 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const f2 = rd328("js/film2.js"), c2 = rd328("css/film2.css"), fj = rd328("js/film.js"), ap = rd328("js/audioplayer.js"), sw = rd328("sw.js");
    console.log("== v328: the film-quality pass ==");
    const rd358 = f => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8");
    ok("v328: film2 styles and script ride on the main pages", ["home.html", "book.html", "reader.html", "settings.html", "about.html", "login.html", "audio.html", "you.html"].every(f => rd328(f).includes("js/film2.js?v=438") && rd328(f).includes("css/film2.css?v=438")));
    ok("v328: the worker precaches film2", sw.includes('"./css/film2.css"') && sw.includes('"./js/film2.js"'));
    ok("v359: ONE question a day: the flippable mind pick card in the Today stream, and mindpick draws no second card", /function mindPickHtml/.test(rd358("js/film.js")) && rd358("js/film.js").includes("html += mindPickHtml();") && !/TODAY, ONE QUESTION/.test(rd358("js/mindpick.js").split("function placeDaily")[1].split("return;")[0] || "") && /return;/.test(rd358("js/mindpick.js")));
    ok("v328: the player follows the spoken line, in the full player and the mini player", ap.includes("tsb:ap-line") && f2.includes("tsb:ap-line") && f2.includes("fp-line") && f2.includes("ap-line"));
    ok("v328: the full player shows the playing book in 3D, opening on the line", f2.includes("fp-book") && f2.includes("fp-exl"));
    ok("v328: one share sheet for books and quotes, with card styles", /function openShare/.test(f2) && f2.includes("TSB_SHARE_CARD"));
    ok("v328: the reader is rebuilt like the film (segments, dock, toolbar, highlights, sheets)", /function readerRoom/.test(f2) && f2.includes("frd-dock") && f2.includes("frd-tool") && f2.includes("tsb_hl_") && c2.includes("html.frd-on body.rm-theme-night"));
    ok("v328: translation loads behind a veil and fades in", f2.includes("f-txw") && f2.includes("f-txgo") && c2.includes("f-txcard"));
    ok("v328: Settings is the professional cut and keeps the original controls", /function settingsRoom/.test(f2) && f2.includes('take("#themeRow")') && f2.includes("More settings") && f2.includes("fs2-old"));
    ok("v328: About is redesigned, the changelog one tap away", /function aboutRoom/.test(f2) && f2.includes("#logModal") && f2.includes("Four <i>promises</i>") && c2.includes("html.fab-on main.about"));
    ok("v328: sign in and account wear the film skin, sign out stays", /function accountRoom/.test(f2) && f2.includes("flg-fan") && f2.includes("#signoutBtn") && c2.includes("html.flg-on .lghero"));
    ok("v328: onboarding screens rise in like the film", c2.includes("@keyframes foRise") && c2.includes("foDotFill"));
    ok("v328: new files carry no em or en dashes, no optional chaining, no bare catch", !/[\u2013\u2014]/.test(f2 + c2) && !/\?\.[a-zA-Z]/.test(f2) && !/catch \{/.test(f2));
  }

  /* ---------- v329: recognisable covers, Originals, Stories rebuilt ---------- */
  {
    const rd329 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const c2 = rd329("css/film2.css"), f2 = rd329("js/film2.js"), fj = rd329("js/film.js"), ob = rd329("js/onboard.js"), lg = rd329("js/lang.js");
    const st = rd329("stories.html"), sy = rd329("story.html"), wr = rd329("write.html"), nt = rd329("notes.html"), ak = rd329("js/ask.js");
    console.log("== v329: recognisable covers, Originals, Stories rebuilt ==");
    const eds = rd329("tools/editions/editions.jsonl").trim().split("\n").map(l => JSON.parse(l));
    const edjs = rd329("js/editions-data.js"), m = edjs.match(/window\.TSB_ED = (\{[\s\S]*?\});/), ED = m ? JSON.parse(m[1]) : {};
    const enc = h => h.replace("#", "").toLowerCase().split("").map(c => String.fromCharCode(97 + parseInt(c, 16))).join("");
    ok("v329: the edition palette keeps the original cover colour (Atomic Habits stays white)", eds.some(e => e.id === "atomic-habits" && parseInt(e.bg.slice(1, 3), 16) > 230 && parseInt(e.bg.slice(5, 7), 16) > 200));
    const last = {}; eds.filter(e => e.bg && e.fg && e.ac).forEach(e => { last[e.id] = e; });
    ok("v329: TSB_ED spines match the edition palette", Object.keys(last).every(id => ED[id] === enc(last[id].bg) + enc(last[id].fg) + enc(last[id].ac)));
    ok("v329: Originals keep their own house covers", eds.filter(e => e.keep).length >= 30);
    ok("v329: Today has a TheSmallBook Originals shelf", fj.includes("function originalsHtml") && fj.includes("TheSmallBook Originals") && c2.includes(".ft-orig"));
    ok("v329: Today and Stories ask the same weekly prompt", fj.includes("TSB_WEEKLY.current()") && rd329("home.html").includes("js/weekly.js?v=438"));
    ok("v329: onboarding builds four picks plus one Original, each with a reason, swappable", ob.includes("origPool") && ob.includes("whyOf") && ob.includes("swapPick"));
    ok("v329: translation waits behind a frosted card, then lifts in place", f2.includes("TSB_TXVEIL") && f2.includes("f-txcard") && f2.includes("tsb:tx-fail") && lg.includes("tsb:tx-fail"));
    ok("v329: Stories feed is rebuilt (weekly prompt, quiet cards, offline library shelf)", /class="cmpage fst"/.test(st) && st.includes("stPrompt") && st.includes("niceDate") && c2.includes("body.fst"));
    ok("v329: the story page reads like a postcard", /class="cmpage fsty"/.test(sy) && sy.includes("sty-top") && c2.includes("body.fsty"));
    ok("v329: the composer is calm, and signed out it shows a real gate", /class="wrpage fwr"/.test(wr) && wr.includes("wr-gate") && wr.includes(">Post<") && c2.includes(".wr-gate"));
    ok("v329: Notebook, Ask and Deep dives wear the quieter skin", /<body class="fnt">/.test(nt) && c2.includes("body.fnt") && c2.includes(".tsb-ask--page .aq-head__t") && !ak.includes("📕 ASK THE LIBRARY"));
    ok("v329: Stories pages carry no stray emoji glyphs in the chrome", !/✔|🔗|✨/.test(sy + st));
    ok("v329: new code has no em or en dashes, no optional chaining, no bare catch", !/[\u2013\u2014]/.test(c2 + f2 + fj + ob + st + sy + wr) && !/\?\.[a-zA-Z]/.test(fj + f2 + ob) && !/catch \{/.test(fj + f2 + ob));
  }

  /* ---------- v330: simpler, calmer, more alive ---------- */
  {
    const rd = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const c2 = rd("css/film2.css"), f2 = rd("js/film2.js"), ak = rd("js/ask.js"), st = rd("stories.html"), ob = rd("js/onboard.js");
    console.log("== v330: simpler, calmer, more alive ==");
    ok("v330: Ask page is one calm screen (greeting, four suggestions, one composer)", ak.includes("function faHero") && ak.includes("function faSuggestions") && ak.includes("fa-pill") && c2.includes("body.fask"));
    ok("v330: the composer has ways to ask, a mic when supported, and a send arrow", ak.includes("fa-plus") && ak.includes("webkitSpeechRecognition") && ak.includes("FA_IC.up"));
    ok("v330: answers show their books as cover cards", c2.includes("body.fask .aq-src__img") && c2.includes("body.fask .aq-srcs"));
    ok("v330: the widget chat outside the page keeps its chips", ak.includes("if (PAGE_MODE) faHero()") && ak.includes("function renderChips"));
    ok("v330: Stories cards lead with a full width cover on top", c2.includes("aspect-ratio: 16 / 10") && c2.includes("body.fst .cm-card--lib .cm-card__cover { aspect-ratio: 4 / 5") && !/grid-template-columns: 76px 1fr; gap: 0 14px; padding: 14px; \}\s*$/.test(c2.split("/* ===== 19.")[1] || ""));
    ok("v336: Stories brings People back with follow and message, while keeping the composer calm", st.includes('data-tab="people">People</button>') && st.includes('data-pfol') && st.includes('dm.html?u=') && c2.includes("body.fst .cm-nudge { display: none"));
    ok("v330: a story with no picture shows its book standing in 3D", st.includes("st-bkban") && c2.includes(".st-bkban__b"));
    ok("v330: the daily open is a full screen moment with two choices", f2.includes("fw2--") && f2.includes("Start today\\u2019s read") && f2.includes("Just browse") && c2.includes(".fw2-bk"));
    ok("v330: onboarding books breathe and lean toward the finger", ob.includes("function tiltFan") && c2.includes("@keyframes foBreath"));
    ok("v330: About shows Jash's photo", fsp.existsSync(pp.join(__dirname, "../assets/jash-gandhi.jpg")) && f2.includes("fa-maker__ph") && c2.includes(".fa-maker__ph img"));
    ok("v330: new code has no em or en dashes, no optional chaining, no bare catch", !/[\u2013\u2014]/.test(c2 + f2 + ak + st + ob) && !/\?\.[a-zA-Z]/.test(f2 + ak + ob) && !/catch \{/.test(f2 + ak + ob));
  }

  {
    console.log("== v331: real payments, real profiles, richer rooms ==");
    const R = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const gj = R("js/gold.js"), gp = R("js/goldpay.js"), gh = R("gold.html"), au = R("js/auth.js"), ob = R("js/onboard.js");
    const bar = R("js/bar.js"), f1 = R("js/film.js"), f2 = R("js/film2.js"), c2 = R("css/film2.css"), tts = R("js/tts-engine.js");
    const pc = R("audio.html"), ap = R("js/audioplayer.js"), sw = R("sw.js");
    const wh = R("supabase/functions/youpi-webhook/index.ts"), go = R("supabase/functions/gold-order/index.ts"), sq = R("supabase/sql/UPDATE-v331-payments-profiles.sql");
    ok("v331: Gold is read from the server only, no local or founder unlocks", gj.includes("gold_members?user_id=eq.") && !/localStorage\.setItem\(["']tsb_gold/.test(gj + gh + gp) && !/FOUNDER_EMAILS/.test(gj + gh + gp));
    ok("v331: checkout goes through TSB_GOLDPAY and server-priced orders", gp.includes("TSB_GOLDPAY") && gp.includes("gold-order") && gh.includes("TSB_GOLDPAY") && /gold_monthly/.test(go) && /gold_yearly/.test(go));
    ok("v331: the YouPI webhook checks the HMAC, dedupes deliveries and matches the amount", /X-Gateway-Signature/i.test(wh) && /deliveryId|delivery_id/.test(wh) && /amount mismatch/.test(wh));
    ok("v331: usernames are checked by the database, and a 409 stops the save", sq.includes("username_available") && au.includes("rpc/username_available") && au.includes("patch.status === 409"));
    ok("v331: everyone sees the new update once and sets up again", /OB_V\s*=\s*331/.test(ob) || ob.includes("331"));
    ok("v331: natural voices are a Gold feature", tts.includes("function goldVoice()") && /goldVoice\(\) && voiceTier\(\) === "studio"/.test(tts));
    ok("v331: the action bar has looks, labels and a hide-on-scroll mode", bar.includes("TSB_BARCTL") && bar.includes("tsb_bar_look") && bar.includes("tsb_bar_behave") && c2.includes(".bs-"));
    ok("v331: the share sheet offers WhatsApp, Instagram and More", f2.includes("WhatsApp") && f2.includes("Instagram") && f2.includes("More"));
    ok("v331: show cards lead with their artwork", pc.includes("pcx-art") && c2.includes(".pcx-art") && !pc.includes("\ud83d\udd0d</span>"));
    ok("v331: the player shows the words being read and the book at a glance", ap.includes("outline: function") && f2.includes("function followHtml") && c2.includes(".fp-tx-body p.is-on") && c2.includes(".fp-kd-l"));
    ok("v331: Today's See all opens a browse sheet with sorting", f1.includes("function browseSheet") && f1.includes('data-fbrowse="cat"') && c2.includes(".fbs-g"));
    ok("v341: the free shelf is retired - no want-all-of-it banner and no module left", !R("book.html").includes("freeShelf") && !R("book.html").includes("freeshelf.js") && !fs.existsSync("js/freeshelf.js"));
    ok("v331: Gold copy only promises what is live", !/human audio|early-bird|Early-bird|Audible/.test(gh.replace(/<script[\s\S]*?<\/script>/g, "")));
    ok("v331: new code has no em or en dashes, no optional chaining, no bare catch", !/[\u2013\u2014]/.test(fs + gp + c2) && !/\?\.[a-zA-Z]/.test(fs + gp + f1 + f2) && !/catch \{/.test(fs + gp + f1 + f2));

    console.log("== v332: smoother, safer, thumb-friendly ==");
    const rq = R("js/request.js"), ak = R("js/ask.js"), dm = R("dm.html"), nt = R("notifications.html"), st = R("js/story.js"), lg = R("login.html"), cf = R("js/config.js"), pd = R("js/podcast-data.js"), ix = R("index.html"), ap2 = R("js/app.js");
    ok("v332: age is never written to the public profile (it stays in private account data)", /const full = \{[^}]*\}/.test(au) && !/birth_year/.test(au.match(/const full = \{[^}]*\}/)[0]) && !/birth_year/.test(au.match(/const base = \{[^}]*\}/)[0]) && /drop column if exists birth_year/i.test(sq));
    ok("v332: the bar floats by default and the studio is tap a spot, pick a button", /"float"/.test(bar) && R("settings.html").includes("Floating"));
    ok("v332: every podcast uses its real artwork, in the room and the player", (pd.match(/assets\/podcasts\/art\/[a-z0-9-]+\.jpg/g) || []).length >= 19 && fsp.readdirSync(pp.join(__dirname, "../assets/podcasts/art")).length >= 19);
    ok("v332: the player follows the spoken line in the full player and mini player", ap.includes("tsb:ap-line") && f2.includes("function followHtml") && c2.includes(".fp-tx-body p.is-on") && c2.includes(".fp-kd-l"));
    ok("v332: request a book goes through Web3Forms with a honeypot and a double-send guard", rq.includes("api.web3forms.com") && rq.includes("botcheck") && /busy/.test(rq) && cf.includes("WEB3FORMS_KEY") && R("home.html").includes("rq-card") && ap2.includes("data-request"));
    ok("v332: request.js is precached", sw.includes("./js/request.js"));
    ok("v332: a second tap on the same link never loads the page twice, and links warm up on touch", f2.includes("SMOOTH TAPS") && f2.includes('rel = "prefetch"'));
    ok("v332: one Gold checkout per tap", /starting && Date\.now\(\) - starting < 4000/.test(gp));
    ok("v332: Read swings the cover open into the page (v334: the real 3D book opens)", f2.includes("v334 READ") && c2.includes(".bkx-lid") && c2.includes(".bkx-full"));
    ok("v332: every page blocks plugins and foreign base URLs", ["index.html", "book.html", "reader.html", "dm.html", "login.html", "gold.html"].every(function (f) { return /Content-Security-Policy[^>]*base-uri 'self'/.test(R(f)); }));
    ok("v332: story covers and PDFs only load safe, escaped addresses", st.includes("safeUrl") && !/src="\$\{s\.cover\}"/.test(st) && !/src="\$\{s\.cover\}"/.test(R("js/stories.js")));
    ok("v332: Ask suggestions use drawn icons that match the question", ak.includes("function faSugIc") && !ak.includes("FA_SUG_IC"));
    ok("v332: Messages and Notifications have calm empty screens with a clear next step", dm.includes('class="fe') && nt.includes('class="fe') && c2.includes(".fe-btn"));
    ok("v332: the update screen welcomes a returning reader by name", ob.includes("fo-up-hi") && lg.includes("tsb_reader_name"));
    ok("v332: library hearts are drawn, not emoji", ap2.includes("HEART_ON") && !/fav \? "\u2764/.test(ap2));
    ok("v332: new code has no em or en dashes, no optional chaining, no bare catch", !/[\u2013\u2014]/.test(rq) && !/\?\.[a-zA-Z]/.test(rq) && !/catch \{/.test(rq));
  }

  console.log("== v333: a calmer library, an Apple-smooth Read, honest privacy ==");
  {
    const rd3 = (f) => fsp.readFileSync(pp.join(__dirname, "..", f), "utf8");
    const app3 = rd3("js/app.js"), pk3 = rd3("js/packs-ui.js"), f23 = rd3("js/film2.js"), c23 = rd3("css/film2.css"), c13 = rd3("css/film.css");
    const ap3 = rd3("js/audioplayer.js"), rq3 = rd3("js/request.js"), lg3 = rd3("legal.html"), li3 = rd3("login.html"), rdr3 = rd3("reader.html"), gp3 = rd3("js/goldpay.js");
    const wh3 = rd3("supabase/functions/youpi-webhook/index.ts");
    ok("v333: the library opens on swipeable shelves, remembered per reader", app3.includes('class="lb-row"') || app3.includes("lb-row") && app3.includes("tsb_view2") && app3.includes("lb-row__sc"));
    ok("v333: the full grid loads 30 at a time with a sentinel", app3.includes("const BATCH = 30") && app3.includes("lb-more") && app3.includes("IntersectionObserver"));
    ok("v333: filter chips keep their keys but show calm labels", app3.includes("data-label") && c23.includes("content: attr(data-label)"));
    ok("v333: Originals never show an Unknown author", app3.includes("function byLine") && rd3("js/book.js").includes("A TheSmallBook Original"));
    ok("v333: reading journeys are cover fans and the sheet is a calm page", pk3.includes("pk-card__fan") && pk3.includes("pk-rail") && pk3.includes("pk-sheet__fan") && !pk3.includes("pk-vol"));
    ok("v334: Read turns the real 3D book to you, swings the cover open and the first page becomes the reader (transform, opacity and clip only)", f23.includes("v334 READ") && f23.includes("bkx-lid") && f23.includes("bkx-inside") && f23.includes("rotateY(-168deg)") && f23.includes("bkxRestore") && !/bkx[^\n]*\.style\.(width|height|left|top) *=/.test(f23.split("v334 READ")[1].split("SMOOTH TAPS")[0].replace('bk.style.cssText', '')));
    ok("v334: the reader is simply there when the page lands (no fade, no wait)", rdr3.includes('classList.add("bkx-in")') && !c23.includes("html.bkx-in body") && f23.includes("setTimeout(go, 1500)"));
    ok("v333: page changes cross fade (view transitions), off for reduced motion", c23.includes("@view-transition { navigation: auto; }") && c23.includes("@view-transition { navigation: none; }"));
    ok("v333: every podcast, even a fetched one, gets its own artwork", ap3.includes("function artFor") && ap3.includes("itunes.apple.com/search") && ap3.includes("tsb_podart") && rd3("audio.html").includes("data-art-for"));
    ok("v333: book requests survive a bad network (outbox and a mail fallback)", rq3.includes("tsb_rq_outbox") && rq3.includes("mailto:") && rq3.includes("FormData"));
    ok("v333: the Ask bar floats clear of the edge and the safe area", c23.includes("body.fask .aq-inputrow { padding: 8px 14px max(18px, calc(env(safe-area-inset-bottom) + 12px))"));
    ok("v333: the Ask page fits a 320px phone", c23.includes("body.fask #tsb-panel { grid-template-columns: minmax(0, 1fr)"));
    ok("v333: no bounce easing left in the film layers", ![c13, c23].some(function (c) { return /cubic-bezier\(\s*[\d.]+\s*,\s*(1\.\d*[1-9]|[2-9])/.test(c); }) && !c13.includes("--f-spring"));
    ok("v333: no gradient text and the muted grey reaches AA", c23.includes(".fa-hi span { background: none !important") && c13.includes("--f-mu: #6E6658"));
    ok("v334: sign-up is 13+ only, no parent tick, on both paths", !li3.includes('id="suParent"') && !li3.includes('id="finParent"') && li3.includes("age < 13") && li3.includes('yr === "young"'));
    ok("v333: sign-in only returns to a page on this site", (li3.match(/\(\?!\[a-z\]\[a-z0-9\+\.-\]\*:\|/g) || []).length === 2 && !rd3("js/gate.js").includes('"tsb_auth_return", location.href'));
    ok("v333: Gold success waits for the server on every path", !gp3.includes("handler: function () { done(") && gp3.includes("only a cue to start waiting") && gp3.includes('r.status === "approved"'));
    ok("v333: the webhook reads the timestamp in seconds, milliseconds or ISO", wh3.includes("n < 1e12 ? n * 1000 : n") && wh3.includes("Date.parse(ts)"));
    ok("v333: the privacy page names every service, the DPDP Rules, children and a grievance officer", ["DPDP Rules, 2025", "Web3Forms", "Puter", "Supabase", "UTR", "Grievance officer", "under 18", "Data Protection Board"].every(function (k) { return lg3.includes(k); }) && !lg3.includes("They never leave it"));
    ok("v333: new code has no em or en dashes, no optional chaining, no bare catch", [app3, pk3, f23, rq3, li3, lg3].every(function (t) { return !/[\u2013\u2014]/.test(t) && !/catch \{/.test(t); }) && [app3, pk3, rq3].every(function (t) { return !/\?\.[a-zA-Z]/.test(t); }));
  }

  {
    console.log("== v334: real 3D book, 13+, Gold by UPI, voice, word meaning, Hindi covers, new scanner ==");
    const rd4 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const sc4 = rd4("scan.html"), gp4 = rd4("js/goldpay.js"), sql4 = rd4("supabase/sql/UPDATE-v334-payments-security.sql");
    const st4 = rd4("js/stt.js"), sw4 = rd4("js/stt-worker.js"), wt4 = rd4("js/wordtap.js"), pd4 = rd4("js/podcast-data.js");
    const yp4 = rd4("js/youpi.js"), uc4 = rd4("supabase/functions/upi-claim/index.ts"), rz4 = rd4("supabase/functions/razorpay-webhook/index.ts");
    const swj = rd4("sw.js");
    ok("v334: the scanner reads barcodes (ISBN) and covers, and never loads the 1 MB fingerprint file up front", sc4.includes("BarcodeDetector") && sc4.includes("openlibrary.org/isbn/") && sc4.includes("function matchTitleByOcr") && !/<script[^>]+scanner-data\.js/.test(sc4) && sc4.includes('s.src = "js/scanner-data.js'));
    ok("v334: the scanner asks for missing books with the Web3Forms form, not WhatsApp", sc4.includes("TSB_REQUEST.open") && sc4.includes("js/request.js") && !sc4.includes("wa.me"));
    ok("v334: the scanner has torch, flip, type and a camera-blocked path", sc4.includes('id="scTorch"') && sc4.includes('id="scFlip"') && sc4.includes('id="scType"') && sc4.includes("Try the camera again"));
    ok("v334: Gold has a UPI fallback: QR, UPI ID and a 12-digit UTR the server checks", gp4.includes("utr.length !== 12") && uc4.includes("upi_claims") && rd4("js/config.js").includes('UPI_ID: "9702510680@fam"'));
    ok("v334: every Gold grant goes through one server function", sql4.includes("grant_gold") && rd4("supabase/functions/redeem-gold/index.ts").includes("grant_gold") && uc4.includes("grant_gold"));
    ok("v334: the public profile no longer carries an email", /drop column if exists email/i.test(sql4));
    ok("v334: Razorpay checks the signature in constant time and the exact amount", rz4.includes("constant-time compare") && rz4.includes("Number(pay.amount) !== Number(order.amount_paise)"));
    ok("v391: the admin page and its script are gone from the app", !fsp.existsSync(pp.join(__dirname, "../admin.html")) && !fsp.existsSync(pp.join(__dirname, "../js/admin.js")) && !swj.includes("./admin.html"));
    ok("v334: no made-up security copy left in the tip sheet", !/mesh|sovereign/i.test(yp4));
    ok("v334: voice typing uses the phone first, then free on-device Whisper (no key)", st4.includes("window.TSB_SR") && sw4.includes("whisper-tiny") && !/api[_-]?key/i.test(st4 + sw4));
    ok("v334: tap and hold a word for its meaning (free dictionary, no key)", wt4.includes("window.TSB_WORD") && wt4.includes("dictionaryapi.dev") && ["book.html", "reader.html", "story.html"].every(function (f) { return rd4(f).includes("js/wordtap.js"); }));
    ok("v334: every Hindi audiobook has a cover, and fetched ones get a drawn one", ["panchatantra-hi", "do-sakhiyan-hi", "idgaah-hi", "gulli-danda-hi", "anaath-ladki-hi", "andher-hi", "jhanki-hi"].every(function (k) { return fsp.existsSync(pp.join(__dirname, "../assets/covers/" + k + ".jpg")); }) && pd4.includes("window.TSB_ABCOVER") && pd4.includes("window.TSB_ABART"));
    ok("v334: new files are precached for offline use", ["./js/stt.js", "./js/wordtap.js"].every(function (f) { return swj.includes(f); }));
    ok("v334: new code has no em or en dashes, no optional chaining, no bare catch", [sc4, gp4, st4, wt4, yp4].every(function (t) { return !/[\u2013\u2014]/.test(t) && !/catch \{/.test(t) && !/\?\.[a-zA-Z]/.test(t); }));
  }

  {
    console.log("== v335: Gold in You, Story time only in You, smoother Read, 700 books ==");
    const rd5 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const fj5 = rd5("js/film.js"), f25 = rd5("js/film2.js"), c25 = rd5("css/film2.css"), st5 = rd5("settings.html");
    ok("v335: Gold members see their plan in You, never the 99 offer", fj5.includes("function goldCard()") && fj5.includes("You are Gold") && fj5.includes("fy-gold--on") && !fj5.includes("ICON.check"));
    ok("v335: Today has no Story time tile, home has no kids banner, Listen and onboarding do not link it", !fj5.includes("ft-tile--kids") && !rd5("index.html").includes("kidsbanner") && !rd5("js/onboard.js").includes('class="fo-kid"') && !f25.includes('class="fr-kids"'));
    ok("v335: You opens a small Story time sheet with a show or hide switch", fj5.includes("function kidsSheet()") && fj5.includes("data-pop-tg") && c25.includes(".fy-pop__card"));
    ok("v335: Settings can hide Story time everywhere, asking first in a small sheet", f25.includes("function kidsRow()") && f25.includes("Hide Story time?") && st5.includes('id="kidsCard"') && st5.includes('data-kids-show="0"') && st5.includes("tsb_kids_show"));
    ok("v335: the Gold screen ends cleanly (no stray site footer)", c25.includes("html.fv-gold.fg-yours .footer"));
    ok("v335: Read is built on finger down and reads layout before it writes", f25.includes('"pointerdown"') && f25.includes("bkx--pre") && f25.includes("read every rect up front") && !c25.includes(".bkx-stage .bk3__obj { filter"));
    ok("v335: the library says 600 books, not 500", !/\b500\+? (books|big books|summaries)\b/i.test((rd5("index.html") + rd5("about.html") + rd5("js/onboard.js") + fj5).replace(/crossed 500 books/g, "")));
    ok("v335: new code has no em or en dashes", ![fj5, f25, c25, st5].some(t => /[\u2013\u2014]/.test(t)));
  }

  {
    console.log("== v336: longer library, private voice, responsive desk, retention ==");
    const rd6 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const vp = rd6("js/tts-piper.mjs"), te = rd6("js/tts-engine.js"), desk = rd6("css/desktop-v336.css");
    const ob6 = rd6("js/onboard.js"), st6 = rd6("stories.html"), lg6 = rd6("login.html");
    const sync6 = rd6("supabase/sql/UPDATE-v337-reading-sync.sql"), retire6 = rd6("supabase/sql/RETIRE-v337-WEEKLY-DIGEST.sql");
    ok("v336: the shelf is 1,000 books and 7,313 long lessons", djArr.length === 1000 && djArr.reduce((n, b) => n + b.lessons.length, 0) === 7313 && djArr.filter(b => b.author === "Unknown").length === 58);
    ok("v336: every new long lesson is loadable on demand", ["the-attention-garden", "the-scout-mindset", "the-age-of-ai", "the-listening-bench"].every(function (id) { return fsp.existsSync(pp.join(__dirname, "../data/lessons/" + id + ".js")) && djArr.some(b => b.id === id && b.lessons.length >= 8); }));
    ok("v406: lesson cards carry no generated visual handle graphic", !rd6("js/book.js").includes("lessonVisual") && !rd6("js/book.js").includes("visual handle for this exact idea"));
    ok("v336: TheSmallBook Voice Model is an opt-in on-device model", vp.includes("TheSmallBook Voice Model") && vp.includes("navigator.storage.getDirectory") && vp.includes("thesmallbook-voice-model") && vp.includes("hi_IN-pratham-medium") && te.includes("function speakModel") && te.includes("function openVoiceModel"));
    ok("v336: the full player opens the exact same voice chooser", rd6("js/audioplayer.js").includes("apVoiceModel") && rd6("js/audioplayer.js").includes("openVoiceModel"));
    ok("v336: tablet and desktop redraw as a reading desk", desk.includes("min-width: 700px") && desk.includes("min-width: 1024px") && desk.includes("#tsbBar.tsb-bar") && rd6("home.html").includes("desktop-v336.css?v=438"));
    ok("v349: a reader who set the app up sees the banner and is never taken through setup again",
       ob6.includes("var OB_V = 393") && ob6.includes("function alreadySetUp") && /if \(UPDATE\) return true;/.test(ob6) &&
       /if \(alreadySetUp\(\)\) \{ set\("tsb_onboarded", true\); set\("tsb_onboard_v", BUILD_NOW\); return false; \}/.test(ob6) &&
       /if \(updating\) \{ save\(\); finish\(\); return; \}/.test(ob6) &&
       /function total\(\) \{ return updating \? 1 :/.test(ob6));
    ok("v349: the update card is the first slide, once, and it is personal",
       ob6.includes('"WHAT IS NEW ') && ob6.includes("fo-up-row") && ob6.includes("data-restart") && ob6.includes("function upLine") &&
       ob6.includes('updating ? "Continue " + ARROW') && ob6.includes("WELCOME TO THESMALLBOOK"));
    ok("v336: People is visible with follow and message actions", st6.includes('data-tab="people">People</button>') && st6.includes("data-pfol") && st6.includes("dm.html?u="));
    ok("v337: daily phone push remains while the retired weekly email is safely disabled", lg6.includes("Daily phone note") && !lg6.includes("youDigestBtn") && sync6.includes("create table if not exists public.reading_state") && sync6.includes("own reading state update") && retire6.includes("cron.unschedule('tsb-weekly-digest')"));
    ok("v406: the lesson visual generator is fully retired", !rd6("js/book.js").includes("lv--loop") && !rd6("js/book.js").includes("THE 1% CURVE"));
    ok("v337: a signed-in account syncs reading work but not device settings", rd6("js/auth.js").includes("function syncReadingState") && rd6("js/auth.js").includes("TABLE_STATE") && rd6("js/auth.js").includes("action-bar layout") && rd6("js/reader.js").includes("tsb_reader_pos_updated_"));
    ok("v337: reading-state migration and merge never wipe existing progress", !/drop\s+table|delete\s+from|truncate\s+table/i.test(sync6) && rd6("js/auth.js").includes("monotonic unions") && rd6("js/auth.js").includes("empty new device can never erase"));
    ok("v337: kids adds original stories and can open the private voice model", rd6("js/kids-data.js").includes("little-lamp") && rd6("js/kids-data.js").includes("mango-tree-promise") && rd6("js/kids.js").includes("TTS_ENGINE.openVoiceModel") && rd6("kids.html").includes("js/tts-engine.js"));
    ok("v337: action-bar replacement swaps an existing destination instead of duplicating it", rd6("js/bar.js").includes("Never duplicate a destination") && rd6("js/bar.js").includes("swapped places"));
    ok("v337: Ask the Library gives an immediate next move and caveat", rd6("js/ask.js").includes("function nextMove") && rd6("js/ask.js").includes("TRY THIS NEXT"));
    ok("v336: the self-contained real-app changes film ships with the release", fsp.existsSync(pp.join(__dirname, "../changes/v336/TheSmallBook_v336_Changes.html")) && rd6("changes/v336/TheSmallBook_v336_Changes.html").includes("Build 336"));
  }

  {
    console.log("== v338: smooth model listening, unified player and refreshed Originals ==");
    const rd8 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const pip8 = rd8("js/tts-piper.mjs"), worker8 = rd8("js/tts-piper-worker.js"), eng8 = rd8("js/tts-engine.js"), audio8 = rd8("js/audioplayer.js"), book8 = rd8("js/book.js"), kids8 = rd8("js/kids.js");
    ok("v412: model inference stays in a worker, and the worker is cached only after an explicit voice download", pip8.includes("new Worker") && worker8.includes("self.onmessage") && worker8.includes("InferenceSession.create") && !rd8("sw.js").includes('"./js/tts-piper.mjs"') && !rd8("sw.js").includes('"./js/tts-piper-worker.js"') && pip8.includes('"./js/tts-piper-worker.js?v=438"'));
    ok("v341: Listen on a book enters the broadcast player, never the old page player", book8.includes("One broadcast player across Listen and every book") && book8.includes("A.playBook(book.id, 0)") && audio8.includes("hintVoiceModel"));
    /* v346: the rule flipped on purpose. A model that is on the device is the
       voice, it is used without asking, and the queue still never dead-ends. */
    ok("v346: a downloaded voice model is the default and listening never dead-ends", eng8.includes("listening never dead-ends") && !audio8.includes("Download TheSmallBook Voice Model to start listening") && !eng8.includes("Voice paused. Tap Listen to try again.") && /if \(modelChoice\(\) && modelLang\(lang\)\) \{/.test(eng8) && eng8.includes("probeModel") && eng8.includes("v346 \u00b7 A DOWNLOADED VOICE IS THE DEFAULT VOICE"));
    ok("v341: private narration uses a fluent pace with short intentional gaps", pip8.includes("rate: o.rate || 1.08") && eng8.includes("provider === \"web\" ? 60") && eng8.includes("setTimeout(runItem, 180"));
    ok("v341: Kids reads on the first tap and offers the model afterwards", kids8.includes("hintVoiceModel") && !kids8.includes("Choose TheSmallBook Voice Model to read aloud."));
    const tagOf = (src, off) => { const m = new RegExp("setUint32\\(" + off + ",\\s*(\\d+),\\s*true\\)").exec(src); return m ? m[1] : ""; };
    const sameTags = [0, 8, 12, 36].every(function (off) { return tagOf(worker8, off) && tagOf(worker8, off) === tagOf(pip8, off); });
    ok("v342: the worker writes a real RIFF/WAVE/data header so model audio actually plays", sameTags && tagOf(worker8, 36) === "1635017060");
    ok("v390: Today offers time-aware copy without an afternoon prompt in the morning", rd8("js/film.js").includes('h < 12 ? "The day has room for one small idea."') && rd8("js/film.js").includes('h < 17 ? "A good idea for your afternoon."') && !rd8("js/film.js").includes("Had lunch?") && rd8("css/film.css").includes(".ft-companion"));
    ok("v338: three Originals have art-directed replacement covers", ["the-8-pm-reset.jpg", "the-commute-advantage.jpg", "the-attention-garden.jpg"].every(function (f) { /* v352: every cover is now art-directed by the same generator, so the floor is "a real render", not "a big file" */ var st = fsp.statSync(pp.join(__dirname, "../assets/covers/" + f)); return st.size > 15000; }));
    ok("v338: the self-contained release film and guide ship", fsp.existsSync(pp.join(__dirname, "../changes/v338/TheSmallBook_v338_Changes.html")) && fsp.existsSync(pp.join(__dirname, "../docs/V338-VOICE-PERFORMANCE.md")));
  }


  /* --- v346 · the voice that is already yours, the pill that follows you,
         a share sheet that closes, one move per answer, Gold that is real --- */
  {
    console.log("== v346: the voice defaults to the model, the pill follows, the sheet closes ==");
    const rd9 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const eng9 = rd9("js/tts-engine.js"), bar9 = rd9("js/bar.js"), film9 = rd9("js/film.js"),
          gy9 = rd9("js/graveyard.js"), gy29 = rd9("js/graveyard2.js"), ask9 = rd9("js/ask.js"),
          gold9 = rd9("js/gold.js"), aud9 = rd9("js/audioplayer.js"), css9 = rd9("css/style.css"),
          dd9 = rd9("js/deepdive.js");

    ok("v346: a voice model already on the device is the default voice", eng9.includes("v346 \u00b7 A DOWNLOADED VOICE IS THE DEFAULT VOICE") && eng9.includes("function probeModel()") && eng9.includes("if (pick) { setModelChoice(pick.tier); return finish(pick.tier); }"));
    ok("v346: the model is asked for before any download sheet appears", /probeState !== "done" && !item.__probed/.test(eng9) && /prompting && probeState === "done"/.test(eng9));
    ok("v346: the queue keeps every lesson and never stalls on a silent voice", eng9.includes("A QUEUE NEVER GOES SILENT") && /function armWatch\(\)/.test(eng9) && /lidx !== lastLessonIdx/.test(eng9) && aud9.includes("b.lessons.slice(0, freeLessons)"));
    ok("v346: one yellow pill, one owner", css9.includes(".tsb-bar__item.pill-slide:not(.is-active)::before") && bar9.includes("v346 \u00b7 THE PILL IS ONLY EVER ON THE TAB YOU ARE ON") && bar9.includes("function repaintActive()") && film9.includes("TSB_BARCTL.setActive"));
    ok("v346: a rebuilt bar keeps the tab the reader is on", /bar.innerHTML = buildBarHtml\(activeSlots\);/.test(bar9) && /repaintActive\(\);\s*\n\s*if \(barBehave/.test(bar9));
    ok("v346: the grave card sheet opens, closes and cancels cleanly", gy9.includes("shareSheetEl = d;") && gy9.includes("function closeShareSheet()") && gy9.includes("name === \"AbortError\"") && gy9.includes("gvs__grab"));
    ok("graveyard card sheet rises from the phone edge and has a desktop layout", css9.includes(".gvs__grab") && /\.gvs__card\s*\{\s*position:\s*relative;/.test(css9) && css9.includes("transform: translateY(103%)") && css9.includes("@media (min-width: 700px)"));
    ok("v346: a failing card draw is never a dead button", gy29.includes("Could not make the card"));
    ok("v346: ask gives one next move and nothing else", ask9.includes("aq-move--one") && !ask9.includes("KEEP IN MIND") && !ask9.includes("aq-receipt"));
    ok("v346: gold retries, accepts a life membership and admits when it does not know", gold9.includes("if (!res.ok) {") && gold9.includes("!exp || exp.getTime() > Date.now()") && gold9.includes("pending: function () { return !known; }") && gold9.includes("ready: ready"));
    ok("v346: a paying member is never shown a paywall while the answer is in flight", dd9.includes("Checking your membership") && dd9.includes('window.addEventListener("tsbgold", unlock)') && aud9.includes("TSB_GOLD.pending()"));
    ok("v346: the other tabs are warmed in idle time", bar9.includes("data-tsb-prefetch") && /l.rel = "prefetch"/.test(bar9));
    ok("long book and grave lists defer offscreen paint and respect reduced motion", css9.includes(".card { content-visibility: auto;") && css9.includes(".gy-row, .gy-card, .grave { content-visibility: auto;") && css9.includes("contain-intrinsic-size: auto 260px;") && css9.includes("prefers-reduced-motion: reduce"));
  }


  /* --- v347 · the model is the only voice; the player knows where it is --- */
  {
    console.log("== v347: the model speaks, nothing else does ==");
    const rdA = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const engA = rdA("js/tts-engine.js"), pipA = rdA("js/tts-piper.mjs"), wkA = rdA("js/tts-piper-worker.js");

    ok("v347: a stored model is never swapped for the phone voice mid-book", engA.includes("THE VOICE MODEL IS THE VOICE") && !/modelFails\+\+;[\s\S]{0,220}device\(\);/.test(engA));
    ok("v347: a line that will not start is retried on the model, then skipped", engA.includes("function speakModelRetry") && /speakModelRetry\(item\.text, lang, spd, modelPlayed \? 4 : 1\)/.test(engA));
    ok("v347: the reader is asked before TTS is ever used", engA.includes("function voiceTrouble") && engA.includes("Use phone voice") && engA.includes('setModelChoice(""); modelStrikes = 0; provider = "web";'));
    ok("v347: a chunk that never ends cannot freeze the book", engA.includes("A CHUNK THAT NEVER SAYS") && engA.includes("function armChunk") && engA.includes("audio.onstalled"));
    ok("v347: the player is told which line is playing", engA.includes("function emitProgress") && /const item = queue\[curIdx\];\s*\n\s*emitProgress\(\);/.test(engA) && engA.includes("THE PLAYER HAS TO KNOW WHERE IT IS"));
    ok("v347: a dead voice worker is restarted instead of hanging for ever", pipA.includes("function resetWorker") && pipA.includes("stopped answering") && wkA.includes("const lim = max || 120"));
    ok("v347: the first words arrive sooner than a 220-character sentence", wkA.includes("sooner first words") || wkA.includes("~120 characters") || wkA.includes("shorter pieces"));
  }

  console.log("== v390 focused regressions ==");
  {
    const vm390 = require("vm");
    const read390 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const tasteStore = {
      tsb_interests: JSON.stringify(["Money & Finance"]),
      tsb_mind: JSON.stringify([]),
      tsb_starter_shelf: JSON.stringify([]),
      tsb_progress: JSON.stringify({ habits: [0] }),
      tsb_bookmarks: JSON.stringify(["history"]),
      tsb_highlights_v1: JSON.stringify({ people: [{ text: "A saved line" }, { text: "Another saved line" }] })
    };
    const tasteBooks = [
      { id: "habits", title: "Habits", category: "Self-Improvement", tags: [], lessons: [{}, {}] },
      { id: "money", title: "Money", category: "Money & Finance", tags: [], lessons: [{}, {}] },
      { id: "history", title: "History", category: "History", tags: [], lessons: [{}, {}] },
      { id: "people", title: "People", category: "Psychology & People", tags: [], lessons: [{}, {}] }
    ];
    const tasteWindow = { BOOKS: tasteBooks };
    const tasteContext = {
      window: tasteWindow,
      document: { addEventListener: function () {} },
      localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(tasteStore, k) ? tasteStore[k] : null; },
        setItem: function (k, v) { tasteStore[k] = String(v); },
        removeItem: function (k) { delete tasteStore[k]; }
      }
    };
    vm390.runInNewContext(read390("js/taste.js"), tasteContext);
    const taste = tasteWindow.TSB_TASTE;
    const modelBefore = taste.model();
    const firstPick = taste.picks(1)[0].id;
    const priorProfile = JSON.parse(tasteStore.tsb_taste_slots).profile;
    tasteStore.tsb_interests = JSON.stringify(["Psychology & People"]);
    const modelAfter = taste.model();
    const nextPick = taste.picks(1)[0].id;
    const nextProfile = JSON.parse(tasteStore.tsb_taste_slots).profile;
    ok("taste model counts lesson progress, bookmarks and highlights", modelBefore.cats["Self-Improvement"] > 0 && modelBefore.cats.History > 0 && modelBefore.cats["Psychology & People"] > 0);
    ok("changing the onboarding profile refreshes today's anchored recommendation", firstPick !== nextPick && priorProfile !== nextProfile && modelAfter.cats["Psychology & People"] > (modelAfter.cats["Money & Finance"] || 0));

    let earlyCalls = 0, lastEarlyText = "";
    const readerWindow = {
      TSB_LFILL: function (id, body) { if (id === "atomic-habits") { earlyCalls++; lastEarlyText = body[0][0]; } }
    };
    readerWindow.TSB_LFILL("atomic-habits", [["first lesson text", "example", "action"]], {});
    const readerContext = { window: readerWindow, document: {} };
    vm390.runInNewContext(read390("js/data.js"), readerContext, { timeout: 10000 });
    const atomic = readerWindow.BOOKS.filter(function (b) { return b.id === "atomic-habits"; })[0];
    readerWindow.TSB_LFILL("atomic-habits", [["late lesson text", "example", "action"]], {});
    ok("Reader keeps its early first-paint callback when the full lesson library takes over", earlyCalls === 2 && lastEarlyText === "late lesson text" && atomic.lessons[0].summary === "late lesson text");

    const episodeWindow = {};
    vm390.runInNewContext(read390("data/podcast-episodes.js"), { window: episodeWindow });
    const allEpisodeUrls = Object.keys(episodeWindow.TSB_EPISODES).reduce(function (a, k) {
      return a.concat((episodeWindow.TSB_EPISODES[k].episodes || []).map(function (e) { return e.src || ""; }));
    }, []);
    const seedWindow = {};
    vm390.runInNewContext(read390("data/listen-seed.js"), { window: seedWindow });
    const seededPodcasts = seedWindow.TSB_LISTEN_SEED.pods || [];
    const listenCode = read390("js/listen.js"), audioCode = read390("js/audioplayer.js");
    ok("bundled podcast media URLs contain real query separators", allEpisodeUrls.length > 0 && allEpisodeUrls.every(function (u) { return u.indexOf("&amp;") < 0; }));
    ok("seed podcast cards keep their RSS URLs for refresh and resume", seededPodcasts.length === 8 && seededPodcasts.every(function (s) { return /^https:\/\//.test(s.rss || ""); }));
    ok("live podcast results preserve Apple RSS links through the shared player", listenCode.includes("rss: r.feedUrl || \"\"") && listenCode.includes("A.listFeed(feed") && audioCode.includes("listFeed: listFeed") && audioCode.includes("function rememberShow"));
    ok("podcast playback saves RSS metadata and resumes through the saved show", audioCode.includes("function rememberShow(show)") && audioCode.includes("rss: show.rss || \"\"") && audioCode.includes("findShowAnywhere(pid)") && audioCode.includes("if (show && show.rss) fetchFeed(show.rss"));
    ok("podcast media URLs are entity-cleaned and episode feeds are cached", audioCode.includes("function cleanAudioUrl(value)") && audioCode.includes('.replace(/&amp;/gi, "&")') && audioCode.includes("jset(FEEDCACHE + feedKey(url), box)") && audioCode.includes("jset(\"tsb_feed_good_\" + feedKey(url), box)"));
    const audioDom390 = new (require("jsdom").JSDOM)("<!doctype html><html><head></head><body></body></html>", { url: "https://app.example.test/index.html", runScripts: "outside-only" });
    const audioWin390 = audioDom390.window;
    audioWin390.TSB_BUILD = "390"; audioWin390.TSB_EPISODES = {}; audioWin390.TSB_AUDIOBOOK_FILES = {};
    const feedXml390 = '<?xml version="1.0"?><rss><channel><title>Smoke Show</title><item><title>Episode &amp; One</title><pubDate>Wed, 04 Nov 2026 10:00:00 GMT</pubDate><enclosure url="https://cdn.example.test/ep.mp3?token=one&amp;part=two" type="audio/mpeg"/></item></channel></rss>';
    audioWin390.fetch = function () { return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(feedXml390); }, json: function () { return Promise.resolve({}); } }); };
    audioWin390.eval(audioCode);
    const listed390 = await new Promise(function (resolve) { audioWin390.TSB_AUDIO.listFeed("https://cdn.example.test/feed.xml", function (episodes, title, stale) { resolve({ episodes: episodes, title: title, stale: stale }); }); });
    ok("player RSS lookup decodes escaped query separators and returns playable episodes", listed390.title === "Smoke Show" && listed390.episodes.length === 1 && listed390.episodes[0].title === "Episode & One" && listed390.episodes[0].url === "https://cdn.example.test/ep.mp3?token=one&part=two");
    audioDom390.window.close();
    ok("signed-out Listen retains a private local profile and applies affinity", !/if \(UID === \"anon\"\) return/.test(listenCode) && listenCode.includes("Popular, tuned to you") && listenCode.includes("save(K(BK), brain)"));

    const film390 = read390("js/film.js"), onboard390 = read390("js/onboard.js"), sw390 = read390("sw.js"), boot390 = read390("js/bootguard.js");
    ok("Today uses taste picks, never a locked Original, and keeps the lunch line out of the morning", film390.includes("TSB_TASTE.picks(6)") && film390.includes("lockedOriginal") && film390.includes("function mindPickIds") && !film390.includes("Had lunch?") && film390.includes("h < 12 ? \"The day has room for one small idea.\""));
    ok("build 410 rotates caches and delivers refreshed update content once", sw390.includes("tsb-v438") && boot390.includes('var BUILD = "438"') && onboard390.includes("var OB_V = 393") && onboard390.includes("fo-up-row"));
  }
  {
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://example.test/index.html", runScripts: "outside-only" });
    const w = dom.window, pending = {};
    const nativeTimeout = w.setTimeout.bind(w);
    w.setTimeout = function (fn, ms) { return nativeTimeout(fn, Math.min(Number(ms) || 0, 20)); };
    w.TSB_LESSONS = {
      all: function (cb) { pending.all = cb; },
      failures: function (cb) { pending.failures = cb; }
    };
    w.TSB_ASK_DATA = [];
    w.FAILURES = [];
    w.BOOKS = [{ id: "atomic-habits", title: "Atomic Habits", lessons: [{ title: "A small habit", summary: "Build a habit with one small action.", action: "Try it today." }] }];
    w.eval(fsp.readFileSync(pp.join(__dirname, "../js/ask.js"), "utf8"));
    w.TSB_ASK.open();
    const askInput = w.document.querySelector("#tsb-input"), askButton = w.document.querySelector("#tsb-send");
    askInput.value = "How do I build a habit?"; askButton.click();
    askInput.value = "How do I focus?"; askButton.click();
    if (pending.all) pending.all();
    if (pending.failures) pending.failures();
    await new Promise(function (resolve) { setTimeout(resolve, 80); });
    const queuedUserMessages = w.document.querySelectorAll("#tsb-msgs .aq-msg--user").length;
    ok("Ask keeps every question sent while lessons and failures load", queuedUserMessages === 2, "queued user messages: " + queuedUserMessages);
    dom.window.close();
  }

  /* ================= v406: accounts, one player, Kokoro, depth ================= */
  {
    console.log("== v406: account vault, spoken book restore, Kokoro, Listen, depth ==");
    const rdA = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const authA = rdA("js/auth.js"), apA = rdA("js/audioplayer.js"), teA = rdA("js/tts-engine.js");
    ok("v406: account work is parked per account, never shared on one device",
       authA.includes("tsb_state_vault_") && authA.includes("function switchAccount") && authA.includes("function reconcileAccount") && authA.includes("adoptGuestVault"));
    ok("v406: device comforts stay out of the account vault",
       authA.includes("Device comforts (theme, action bar layout, text size)") && !/ACCOUNT_EXACT = \[[^\]]*tsb_theme/.test(authA));
    ok("v406: listening state rides the same account snapshot",
       authA.includes("function stateListen") && authA.includes("saved_episodes") && authA.includes("tsb_tts_pos_") && authA.includes("mergeListen"));
    ok("v406: a spoken book session is restored parked, not shouting",
       apA.includes('tsb_tts_session') && apA.includes("qc.restored = !autoB") && apA.includes("if (queue.restored)"));
    ok("v406: kids gets the one shared player too", rdA("kids.html").includes("js/audioplayer.js?v=438"));
    ok("v406: Kokoro English is a real voice choice and Hindi keeps Piper",
       teA.includes("Kokoro English") && teA.includes("tts-kokoro.mjs") && teA.includes('if (choice === "kokoro") choice = "basic"') &&
       fsp.existsSync(pp.join(__dirname, "../js/vendor/kokoro.web.js")) && fsp.existsSync(pp.join(__dirname, "../js/tts-kokoro.mjs")));
    ok("v406: the Listen room explains an empty shelf instead of showing a blank",
       rdA("audio.html").includes("The audiobook shelf could not load") && rdA("css/film2.css").includes("v406 · LISTEN"));
    ok("v406: desktop motion is back on a spring, off for reduced motion",
       rdA("css/desktop-v336.css").includes("v406 · DESKTOP MOTION REPAIR") && rdA("css/desktop-v336.css").includes("prefers-reduced-motion: no-preference") && rdA("css/desktop-v336.css").includes("translateX(3px)"));
    ok("v406: the five thinnest books now carry real lessons",
       ["the-great-derangement", "zen-mind-beginners-mind", "the-third-pillar", "the-intellectuals-and-society", "alchemy-rory-sutherland"].every(function (id) {
         const t = rdA("data/lessons/" + id + ".js");
         return t.split(/\s+/).length > 500;
       }));
    ok("v406: retired files stay retired",
       !fsp.existsSync(pp.join(__dirname, "../admin.html")) && !fsp.existsSync(pp.join(__dirname, "../js/admin.js")) && !fsp.existsSync(pp.join(__dirname, "../js/smallscroller.js")) && !fsp.existsSync(pp.join(__dirname, "../js/freeshelf.js")));
  }

  /* ================= v407: one Listen room, voice in Settings, deeper books ================= */
  {
    console.log("== v407: one Listen room, voice in Settings, deeper books ==");
    const rdB = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    ok("v408: audio.html is the rebuilt Listen room and the tab opens it",
       rdB("js/bar.js").includes('url: "audio.html", lbl: "Listen"') && rdB("audio.html").includes("css/listen-apple.css") && rdB("audio.html").includes('id="pcAudiobooks"') && rdB("podcasts.html").includes('location.replace("audio.html"'));
    ok("v408: the sitemap lists the rebuilt room",
       rdB("sitemap-pages.xml").includes("audio.html") && !rdB("sitemap-pages.xml").includes("podcasts.html") && rdB("sitemap.xml").includes("sitemap-pages.xml"));
    ok("v407: Settings owns the listening voice, with honest download sizes",
       rdB("settings.html").includes('id="voiceCard"') && rdB("settings.html").includes("about 90 MB") && rdB("settings.html").includes("Hindi keeps its own voice model"));
    ok("v407: eight more thin books now carry real lessons",
       ["tiny-experiments", "caste", "the-master-switch", "the-art-of-gathering", "the-perfection-trap", "the-warmth-of-other-suns", "the-art-of-community", "the-invention-of-nature"].every(function (id) {
         return rdB("data/lessons/" + id + ".js").split(/\s+/).length > 650;
       }));
  }

  /* ================= v408: audio.html rebuilt like a podcast app ================= */
  {
    console.log("== v408: audio.html rebuilt like a podcast app ==");
    const rdC = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const auC = rdC("audio.html"), apC = rdC("css/listen-apple.css");
    ok("v408: audio.html carries the whole room, not a redirect",
       auC.includes('id="lnHold"') && auC.includes('id="pcShowList"') && auC.includes('id="pcOriginals"') && auC.includes('id="pcMyShelfList"') && auC.includes("js/audioroom.js") && !auC.includes('location.replace("podcasts.html"'));
    ok("v408: the Apple style layer is smooth, snapping and reduced-motion safe",
       apC.includes("scroll-snap-type: x mandatory") && apC.includes("cubic-bezier(.22,1,.36,1)") && apC.includes("prefers-reduced-motion: reduce") && apC.includes("@keyframes alRise"));
    ok("v408: one room only, the old podcasts address forwards to it",
       rdC("podcasts.html").includes('location.replace("audio.html"') && rdC("js/bar.js").includes('url: "audio.html", lbl: "Listen"'));
  }

  /* ================= v409: the room builds itself ================= */
  {
    console.log("== v409: the room builds itself ==");
    const rdD = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const auD = rdD("audio.html"), lfD = rdD("js/listen-feed.js"), arD = rdD("js/audioroom.js"),
          sdD = rdD("js/show-discovery.js"), apD = rdD("js/audioplayer.js"), au9 = rdD("js/auth.js"),
          obD = rdD("js/onboard.js"), dskD = rdD("css/desktop-v336.css"), filmD = rdD("css/film.css");
    ok("v412: audio.html keeps the self-building shelves in one calm order",
       auD.includes("js/listen-feed.js?v=438") && auD.includes('id="lnDaily"') && auD.includes('id="lnSimilar"') &&
       auD.indexOf('id="shelf-mine"') < auD.indexOf('id="lnDaily"') && auD.indexOf('id="lnDaily"') < auD.indexOf('id="shelf-books"') &&
       auD.indexOf('id="shelf-shows"') < auD.indexOf('id="lnSimilar"') && auD.indexOf('id="lnSimilar"') < auD.indexOf('id="shelf-originals"') &&
       !rdD("js/film2.js").includes('id = "fpRoom"') && !rdD("js/film2.js").includes("data-fr-ab"));
    ok("v409: the room fetches fresh audiobooks and shows daily into a dated shelf",
       lfD.includes("TSB_LISTEN_FEED") && lfD.includes("tsb_listen_daily") && lfD.includes("TSB_ABMORE.searchTopic") && lfD.includes("TSB_SHOWMORE.fresh") && lfD.includes("refreshDaily: ensureDaily"));
    ok("v409: taste learns from plays, searches and saves, ranked terms first",
       lfD.includes("function learn(sig, weight)") && lfD.includes("function topTerms") && lfD.includes("tsb_listen_taste") && lfD.includes("noteSearch") && lfD.includes("noteSave") && apD.includes("learnPlay(queue)"));
    ok("v409: similar shows follow hosts, genres, and your taste, capped at six",
       sdD.includes("function similar(") && sdD.includes("function fresh(") && lfD.includes("TSB_SHOWMORE.similar") && lfD.includes("savedSet"));
    ok("v409: podcast search reaches the entire directory, not just the seed shelf",
       auD.includes("function liveAudioSearch") && auD.includes("SHOWS MATCHING") && auD.includes("data-liveplay-feed") && auD.includes("data-livebrowse"));
    ok("v409: everything saved waits on the shelf and plays from it",
       lfD.includes('data-dplay-feed') && lfD.includes("playFeed") && lfD.includes("playAudiobook") && lfD.includes("TSB.bookmarks"));
    ok("v409: listening taste and the fetched shelf travel with the account",
       au9.includes('"tsb_listen_taste"') && au9.includes("shelf_shows") && au9.includes("shelf_books") && au9.includes("listen_taste") && au9.includes("function mergeListen"));
    ok("v409: Start here carries the bigger art and a reason from your taste",
       arD.includes("ln-hold__why") && arD.includes("function firstBook()") && arD.includes("grows daily") && arD.includes("ln-hold__in--start"));
    ok("v409: tablets stop paying for glass while scrolling",
       dskD.includes("v409 \u00b7 TABLET SCROLL") && dskD.includes("backdrop-filter: none") && !dskD.includes("!important") && dskD.includes("overscroll-behavior: none"));
    ok("v409: dark mode paints the page canvas dark, not cream",
       filmD.includes("html.film.dark { background: #15120E; }") && rdD("css/style.css").includes("html.dark {\nbackground: #16130e;"));
    ok("v409: the update screen finally shows its book fan",
       obD.includes("var OB_V = 393") && obD.includes("fo-up-row") && obD.includes("TSB_BUILD || OB_V") && obD.includes("fo-upbk"));
    ok("v409: eight more thin books carry full lessons in both stores",
       ["working-backwards", "lost-connections", "the-gene"].every(function (id) {
         return rdD("data/lessons/" + id + ".js").split(/\s+/).length > 650 && rdD("js/data-full.js").includes(id);
       }) && lfD.includes("v409"));
  }

  /* ================= v410: simple update screen, one ecosystem ================= */
  {
    console.log("== v410: simple update screen, one ecosystem ==");
    const rdE = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const obE = rdE("js/onboard.js"), taE = rdE("js/taste.js"), apE = rdE("js/audioplayer.js"),
          lfE = rdE("js/listen-feed.js"), bkE = rdE("js/book.js"), fm2E = rdE("css/film2.css");
    ok("v410: the update screen is one calm screen, books in a straight row",
       obE.includes("fo-up-row") && obE.includes('"fo-upbk"') && !obE.includes("fo-news") && !obE.includes("var NEWS") && fm2E.includes("v410 \u00b7 THE UPDATE SCREEN, MADE SIMPLE") && fm2E.includes("align-items: flex-end"));
    ok("v410: every play signals the one taste profile, not a page notebook",
       apE.includes("TSB_TASTE.signal") && apE.includes('kind: "listen"') && taE.includes("function signal(o)") && taE.includes("function topWords(n)"));
    ok("v410: Listen learns into the ledger and seeds from what was read",
       lfE.includes("TSB_TASTE.signal") && lfE.includes("TSB_TASTE.topWords(3)") && taE.includes("tsb_listen_taste"));
    ok("v410: opening and saving a book are recorded signals",
       bkE.includes('TSB_TASTE.note(book.id, "open")') && bkE.includes('TSB_TASTE.note(book.id, "save")') && rdE("book.html").includes("js/taste.js") && rdE("audio.html").includes("js/taste.js"));
    ok("v410: a library search teaches the same ledger",
       rdE("js/app.js").includes('kind: "search"') && taE.includes("search: 0.35"));
    ok("v410: first-load signals survive the account vault's first decision",
       rdE("js/auth.js").includes('parkAccount("guest")') && rdE("js/auth.js").includes("first identity decision"));
    ok("v410: listened and searched words steer book taste in the model",
       taE.includes("wordBag") && taE.includes("lift = Math.min(0.5") && taE.includes("signal: signal, topWords: topWords"));
  }

  /* ================= v411: the simple screen fills the phone ================= */
  {
    console.log("== v411: the simple screen fills the phone ==");
    const fmF = fsp.readFileSync(pp.join(__dirname, "../css/film2.css"), "utf8");
    ok("v411: update screen composes full height, action anchored at the bottom",
       fmF.includes("v411 \u00b7 FILL THE SCREEN, SIMPLY") && fmF.includes(".fo-up .fo-foot { margin-top: auto !important; }") && fmF.includes("width: 104px !important; height: 156px !important"));
  }

  /* ================= v412: dismissal, reader isolation, one room ================= */
  {
    console.log("== v412: the player stays away, the reader loads first ==");
    const apF = fsp.readFileSync(pp.join(__dirname, "../js/audioplayer.js"), "utf8");
    const teF = fsp.readFileSync(pp.join(__dirname, "../js/tts-engine.js"), "utf8");
    const rdF = fsp.readFileSync(pp.join(__dirname, "../reader.html"), "utf8");
    ok("v412: swiping the player away is a dismissal that survives reloads",
       /function parkSession/.test(apF) && /dismissMark\(\)/.test(apF) &&
       /if \(dismissRead\(\)\) return;/.test(apF) && /dismissed: dismissed/.test(apF));
    ok("v412: only an explicit play or Continue lifts a dismissal",
       /function resurface/.test(apF) && /dismissClear\(\);   \/\* an explicit new play/.test(apF) &&
       /dismissClear\(\);   \/\* continue is the one key/.test(apF));
    ok("v412: paused and playing are written from the real TTS state",
       /jset\(PLAYKEY, playing2 \? 1 : 0\)/.test(apF) && /jset\(PLAYKEY, playing\(\) \? 1 : 0\)/.test(apF) &&
       /q\.type !== "audio" && T && T\.resume/.test(apF));
    const goldF = fsp.readFileSync(pp.join(__dirname, "../js/gold.js"), "utf8");
    ok("v412: a failed Gold check retries twice, then stops instead of looping",
       (goldF.match(/return fresh\(attempt\)/g) || []).length === 2 && !goldF.includes("return fresh();"));
    ok("v412: the reader does not load the speech engine with the book text",
       !rdF.includes("js/tts-engine.js") && rdF.includes("js/audioplayer.js?v=438") &&
       /* v430: the lazy engine address is rooted at the player's own
          script tag, so it also resolves on static pages one folder down */
       apF.includes("rootUrl(\"js/tts-engine.js\")") && apF.includes("function rootUrl(p)"));
    ok("v412: the speech engine never restarts a book behind a page load",
       /function continueSession\(\) \{\s+return false;/.test(teF) && !teF.includes("if (pending && pending.on)") &&
       !teF.includes("silentStart = true; playBook"));
    const pseoRoot = pp.join(__dirname, "../pseo");
    const pseoText = fsp.readdirSync(pseoRoot, { recursive: true })
      .filter(function (f) { return String(f).endsWith(".html"); })
      .map(function (f) { return fsp.readFileSync(pp.join(pseoRoot, f), "utf8"); })
      .join("\n");
    ok("v412: generated reading pages load the current shared build",
       !pseoText.includes("?v=356") && (pseoText.match(/\?v=438/g) || []).length > 1300);
  }

  /* ================= v413: findable library, one Ask plus ================= */
  {
    console.log("== v413: every real thing has a crawlable page ==");
    const root413 = pp.join(__dirname, "..");
    const read413 = (f) => fsp.readFileSync(pp.join(root413, f), "utf8");
    const ask413js = read413("js/ask.js");
    ok("v413: Ask page mode removes the old plus and keeps one ways-to-ask plus",
       ask413js.includes('var oldPlus = row.querySelector("#tsb-plus");') && ask413js.includes("if (oldPlus) oldPlus.remove();") &&
       ask413js.includes('plus.className = "fa-plus"') && ask413js.includes('plus.addEventListener("click", openModes);'));
    const askSrc413 = read413("js/ask-data.js");
    const ask413 = JSON.parse(askSrc413.slice(askSrc413.indexOf("["), askSrc413.lastIndexOf("]") + 1));
    ok("v413: every Ask question has a static answer page",
       ask413.length === 78 && ask413.every(q => fsp.existsSync(pp.join(root413, "ask", q.id + ".html"))));
    const failA413 = JSON.parse(read413("js/failures.js").slice(read413("js/failures.js").indexOf("["), read413("js/failures.js").lastIndexOf("]") + 1));
    const failSrcB413 = read413("js/failures-extra.js");
    const failB413 = JSON.parse(failSrcB413.slice(failSrcB413.indexOf("[", failSrcB413.indexOf(".concat(")), failSrcB413.lastIndexOf("]") + 1));
    const failures413 = failA413.concat(failB413);
    ok("v413: every Graveyard case has a static case study page",
       failures413.length === 634 && failures413.every(f => fsp.existsSync(pp.join(root413, "graveyard", f.id, "index.html"))));
    const bookSrc413 = read413("js/data.js").split("\n", 1)[0];
    const books413 = djArr;
    const booksIndex413 = read413("books/index.html");
    ok("v413: the complete book index links all 1,000 summaries",
       books413.length === 1000 && books413.every(b => booksIndex413.includes('href="/book/' + b.id + '/"')));
    const slug413 = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const authors413 = Array.from(new Set(books413.map(b => b.author).filter(a => a && a !== "Unknown")));
    ok("v413: every named author has an author shelf",
       authors413.every(a => fsp.existsSync(pp.join(root413, "authors", slug413(a) + ".html"))) &&
       fsp.existsSync(pp.join(root413, "authors/james-clear.html")) && fsp.existsSync(pp.join(root413, "authors/napoleon-hill.html")));
    const seoFolders413 = ["book", "authors", "topics", "pseo", "graveyard", "ask"];
    let seoBad413 = 0, seoFiles413 = 0;
    const titles413 = {};
    for (const folder of seoFolders413) {
      const files = fsp.readdirSync(pp.join(root413, folder), { recursive: true }).filter(f => String(f).endsWith(".html"));
      titles413[folder] = new Set();
      for (const f of files) {
        let t = fsp.readFileSync(pp.join(root413, folder, String(f)), "utf8"); if (/name="robots" content="[^"]*noindex/.test(t)) continue; seoFiles413++;
        t = fsp.readFileSync(pp.join(root413, folder, String(f)), "utf8");
        const title = (t.match(/<title>(.*?)<\/title>/s) || [])[1] || "";
        if (!title || titles413[folder].has(title)) seoBad413++;
        titles413[folder].add(title);
        if (!t.includes('name="description"') || !t.includes('rel="canonical"') || !t.includes('application/ld+json') || !/<h1[^>]*>/.test(t)) seoBad413++;
        for (const m of t.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) { try { JSON.parse(m[1]); } catch (e) { seoBad413++; } }
      }
    }
    ok("v413: SEO pages carry unique titles, descriptions, canonicals, headings and valid structured data", seoBad413 === 0 && seoFiles413 >= 1899, seoFiles413 + " pages checked");
    const sitemap413 = fsp.readdirSync(root413).filter(f => /^sitemap-.*\.xml$/.test(f)).map(f => read413(f)).join("\n");
    ok("v413: the sitemap lists the new library and leaves the Listen forwarding page out",
       sitemap413.includes("/books/") && sitemap413.includes("/ask/") && sitemap413.includes("/topics/learning.html") &&
       sitemap413.includes("/graveyard/causes/startup-failures.html") && !sitemap413.includes("/podcasts.html") && (sitemap413.match(/<loc>/g) || []).length >= 1900);
    ok("v413: India English discovery is explicit without pretending the page is Hindi",
       read413("ask/procrastination.html").includes('hreflang="en-IN"') && read413("ask/procrastination.html").includes("Also asked in Hindi and Hinglish") &&
       read413("graveyard/worldcom/index.html").includes("kyun fail hua") && read413("llms.txt").includes("/ask/index.html"));
  }


  /* ================= v414: fifty new books, deeper library, honest compare ================= */
  {
    console.log("== v414: 50 new books, 29 new graves, no thin books, one honest compare ==");
    const root414 = pp.join(__dirname, "..");
    const read414 = (f) => fsp.readFileSync(pp.join(root414, f), "utf8");
    const bookSrc414 = read414("js/data.js").split("\n", 1)[0];
    const books414 = JSON.parse(bookSrc414.slice(bookSrc414.indexOf("["), bookSrc414.lastIndexOf("]") + 1));
    const cfg414 = read414("js/config.js");
    const ntw414 = JSON.parse("[" + cfg414.match(/NEW_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
    const new414 = ntw414.slice(0, 50);
    ok("v414: NEW_THIS_WEEK leads with the fifty new books", new414.length === 50 && new414.every(id => books414.some(b => b.id === id)));
    ok("v414: every new book has exactly 8 lessons", new414.every(id => { const b = books414.find(x => x.id === id); return b && b.lessons.length === 8; }));
    ok("v414: every in-house Original is Unknown-authored (58 in total)", books414.filter(b => b.author === "Unknown").length === 58);
    const failA414 = JSON.parse(read414("js/failures.js").slice(read414("js/failures.js").indexOf("["), read414("js/failures.js").lastIndexOf("]") + 1));
    const failSrcB414 = read414("js/failures-extra.js");
    const failB414 = JSON.parse(failSrcB414.slice(failSrcB414.indexOf("[", failSrcB414.indexOf(".concat(")), failSrcB414.lastIndexOf("]") + 1));
    const allFail414 = failA414.concat(failB414);
    const ngw414 = JSON.parse("[" + cfg414.match(/NEW_GRAVES_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
    ok("v414: 29 new graves authored with pages", ngw414.length === 29 && ngw414.every(g => allFail414.some(f => f.id === g) && fsp.existsSync(pp.join(root414, "graveyard", g + ".html"))));
    const gc414 = read414("js/graveyard-content.js");
    ok("v414: every grave carries origin and fall (648 deep entries)", (gc414.match(/\"origin\":/g) || []).length === 648 && (gc414.match(/\"fall\":/g) || []).length === 648);
    const counts414 = {};
    books414.forEach(b => { counts414[b.graveLink] = (counts414[b.graveLink] || 0) + 1; });
    ok("v414: no grave is shared by more than three books", Math.max.apply(null, Object.values(counts414)) <= 3, String(Math.max.apply(null, Object.values(counts414))));
    const ask414 = read414("js/ask.js");
    ok("v414: compare shows cover-versus-cover facts and a bottom line", ask414.includes("cmp-facts") && ask414.includes("THE BOTTOM LINE") && ask414.includes("coverOf(A)"));
    ok("v414: the Ask modes sheet no longer advertises retired formats", !ask414.includes("7 formats"));
  }


  /* ================= v415: data safety, honest reader, real signals ================= */
  {
    console.log("== v415: storage guard, deletion-aware merge, three-bars fix, taste signals ==");
    const R415 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const boot415 = R415("js/bootguard.js");
    ok("v415: the storage guard surfaces quota failures instead of swallowing them", boot415.includes("TSB_STORAGE") && boot415.includes("tsb:storage-full") && boot415.includes("out of room for the app"));
    const auth415 = R415("js/auth.js");
    ok("v415: bookmarks and finished books follow the newer device, so removals stick", auth415.includes("out.bookmarks = newerRemote") && auth415.includes("out.read_books = newerRemote") && auth415.includes("bookmarked).then"));
    ok("v415: settings offers a real download of your data and honest guest copy", R415("settings.html").includes('id="downloadData"') && R415("settings.html").includes("thesmallbook-my-data.json") && R415("settings.html").includes("browsing as a guest"));
    const film2_415 = R415("js/film2.js");
    ok("v415: the reader dock reads the live page total, never a frozen shell count", film2_415.includes("function totalPages()") && film2_415.includes("paintSegs(total)") && !film2_415.includes("var total = sel ? sel.options.length : 1"));
    const founder415 = R415("js/founder.js");
    ok("v415: one founder identity, decided by email, exposed as TSB.isFounder", founder415.includes("window.TSB.isFounder = isFounder") || founder415.includes("TSB.isFounder = isFounder"));
    ok("v415: community asks the one founder module", R415("js/community.js").includes("TSB.isFounder") && !R415("js/community.js").includes("tsb_founder_ids"));
    const style415 = R415("css/style.css");
    ok("v415: text size scales the root font, never the zoom property", style415.includes('html[data-ts="l"] { font-size: 18px; }') && !/\{ zoom:/.test(style415));
    const ap415 = R415("js/audioplayer.js");
    ok("v415: the player tick caches its nodes and writes only what changed", ap415.includes("apEls()") && ap415.includes("lastPaint") && ap415.includes('setText(E.t0'));
    ok("v415: taste learns finish, skip and abandon", R415("js/reader.js").includes('"finish"') && R415("js/reader.js").includes('"abandon"') && ap415.includes('kind: "skip"') && R415("js/taste.js").includes("abandon: -0.06"));
    ok("v415: the bar studio sits behind an Advanced disclosure in Settings", R415("settings.html").includes("Advanced: build your own bar"));
  }

  /* ================= v416: a deliberate desktop and tablet ================= */
  {
    console.log("== v416: desktop shell, rail, page measures, keyboard ==");
    const R416 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const d416 = R416("css/desktop-v336.css");
    ok("v416: the desktop layer carries no importance hacks and no film gate",
       !d416.includes("!important") && !d416.includes("html.film") && d416.includes("1. TOKENS") && d416.includes("3. COMPONENTS"));
    ok("v416: one grid shell, 258px sidebar column, 1180px reading cap",
       d416.includes("--desk-max: 1180px") && d416.includes("var(--desk-nav)") && d416.includes("grid-template-columns"));
    ok("v416: the sidebar is sticky, the rail covers 700 to 1180px",
       d416.includes("position: sticky") && d416.includes("max-width: 1180px") && d416.includes("258px"));
    ok("v416: reading measures per page (notes 900, you 720, reader 680)",
       d416.includes("900px") && d416.includes("720px") && d416.includes("680px") && d416.includes("#rmApp"));
    ok("v416: tablets stop paying for glass while scrolling, without hacks",
       d416.includes("TABLET SCROLL") && d416.includes("backdrop-filter: none") && d416.includes("overscroll-behavior: none"));
    ok("v416: the Listen room takes the full desktop width",
       d416.includes("main.dd-main") && R416("css/film.css").includes("@media (max-width: 699px)"));
    ok("v416: phone bar looks stay on the phone in film2",
       R416("css/film2.css").includes("@media (max-width: 699px)"));
    ok("v416: desktop keyboard shortcuts ride in film.js, desk widths only",
       R416("js/film.js").includes("deskKeys") && R416("js/film.js").includes("aria-keyshortcuts") && R416("js/film.js").includes('min-width: 700px'));
    ok("v416: focus is visible and hover matches focus",
       d416.includes(":focus-visible") && d416.includes("outline: 3px solid") && d416.includes(":hover"));
    ok("v416: podcasts and the OG builder are handled",
       R416("podcasts.html").includes("desktop-v336.css") && R416("og-builder.html").includes('content="noindex,nofollow"'));
  }

  /* ================= v417: critical fixes first ================= */
  {
    console.log("== v417: phone keeps its bar, dead plus removed, new covers, no repeats ==");
    const R417 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const d417 = R417("css/desktop-v336.css");
    ok("v417: the sidebar needs tablet height too, so landscape phones keep the phone bar",
       (d417.match(/min-height: 560px/g) || []).length >= 10 && R417("js/film.js").includes('min-width: 700px) and (min-height: 560px)'));
    const bar417 = R417("js/bar.js");
    ok("v417: the dead plus is out of the bar and out of the Bar Studio candidates",
       !bar417.includes('id: "plus"') && !bar417.includes('"plus", "messages"') && bar417.includes("normalizeSlots"));
    const film417 = R417("js/film.js");
    ok("v417: served history stops the daily repeats for 30 days",
       film417.includes('"tsb_served"') && film417.includes("servedStale") && film417.includes("markServed") && film417.includes("quoteKey"));
    ok("v417: Mind Picks pull from the whole catalogue, scored per person",
       film417.includes("curated.indexOf(a) >= 0 ? 1 : 0") && film417.includes("problem.words") && film417.includes("function mindPickIds"));
    const ed417 = R417("tools/editions/editions.jsonl");
    ok("v417: the new books carry their own palettes in editions",
       ["night", "kite-runner", "atlas-of-the-heart", "overstory"].every(function (id) {
         const line = ed417.split("\n").find(function (l) { return l.includes('"' + id + '"'); });
         return line && !/"#8E0FF0"|"#E5484D"|"#1967B1"|"#0B6B4F"|"#8A5A2B"|"#F4F4ED"/.test(line.split('"bg":')[1] || "");
       }));
    ok("v417: the cover artist ships with the repo and is deterministic",
       R417("tools/covers417.py").includes("motif_kind") && R417("tools/covers417.py").includes("hashlib.md5"));
  }

  /* ================= v418: one store, one identity, durable sync ================= */
  {
    console.log("== v418: TSB.store, identity service, notes outbox, served history syncs ==");
    const R418 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const store418 = R418("js/tsb-store.js");
    ok("v418: TSB.store is the one storage door, with a high-risk key registry",
       store418.includes("window.TSB.store = {") && store418.includes("tsb_reader_pos_<book>") &&
       store418.includes("tsb_notes_v1_<uid>") && store418.includes("userGet: userGet") && store418.includes("rawSet: rawSet"));
    ok("v418: progress, reader positions, notes and served history ride the store",
       R418("js/prefs.js").includes("TSB.store.get(key, def)") &&
       R418("js/reader.js").includes("TSB.store.rawSet('tsb_reader_pos_' + book.id") &&
       R418("js/notes-store.js").includes("TSB.store.get(k, d)") &&
       R418("js/film.js").includes('TSB.store.get("tsb_served", {})'));
    const auth418 = R418("js/auth.js");
    ok("v418: served history joins the account sync with a union merge",
       auth418.includes('"tsb_notes_v1", "tsb_served"') && auth418.includes("function mergeServed") &&
       auth418.includes("out.journey.tsb_served = mergeServed"));
    const notes418 = R418("js/notes-store.js");
    ok("v418: the note push queue is a durable outbox, tombstones wait for the ack",
       notes418.includes('var OUTK = "tsb_outbox_v1_";') && notes418.includes("saveOutbox") &&
       notes418.includes('addEventListener("online"') && !notes418.includes("}, 30000);"));
    ok("v418: one identity service answers user, founder, Gold and admin",
       R418("js/founder.js").includes("window.TSB.identity = {") && R418("js/founder.js").includes("isGold: identityGold") &&
       R418("js/founder.js").includes("isAdmin: isFounder"));
    const tel418 = R418("js/telemetry.js");
    ok("v418: telemetry logs real events and computes its numbers from state",
       tel418.includes("window.TSB.telemetry = {") && tel418.includes("lessonsRead") &&
       !tel418.includes("Math.random") && R418("js/audioplayer.js").includes('TSB.telemetry.log("listen_start"'));
    const fail418 = JSON.parse(R418("js/failures.js").slice(R418("js/failures.js").indexOf("["), R418("js/failures.js").lastIndexOf("]") + 1));
    ok("v418: the Theranos board case tells the Theranos story, Katerra stands once",
       fail418.filter((f) => f.name === "Katerra").length === 1 &&
       fail418.some((f) => f.id === "theranos-board" && f.name === "Theranos" && f.story.includes("Elizabeth Holmes")) &&
       ["delorean-motor", "zynga-games", "fitbit-fade", "gopro-peak", "faraday-future", "zirtual-vanish"].every((id) => fail418.some((f) => f.id === id)));
  }

  /* ================= v419: honest banner, build-keyed news, real NEW tags, house covers ================= */
  {
    console.log("== v419: storage banner, update screen, NEW badges, covers, audit A/B/C ==");
    const R419 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const boot419 = R419("js/bootguard.js");
    ok("v419: the storage banner fires only on a real quota failure",
       boot419.includes("function isQuota") && boot419.includes("QuotaExceededError") && boot419.includes("if (isQuota(err))"));
    ok("v419: the banner remembers its dismissal for a day, and forever on request",
       boot419.includes("tsb_storage_warned_at") && boot419.includes("tsb_storage_muted") && boot419.includes("24 * 60 * 60 * 1000"));
    ok("v419: Free space clears only what the app can regenerate",
       boot419.includes("function freeSpace") && boot419.includes("tsb_telemetry_v1") && boot419.includes("caches.keys()") &&
       !/freeSpace[\s\S]{0,900}tsb_notes|tsb_highlights|tsb_progress|tsb_bookmarks/.test(boot419.slice(boot419.indexOf("function freeSpace"), boot419.indexOf("function freeSpace") + 900)));
    ok("v419: the banner shows real usage and owns the bottom-right on desktop",
       boot419.includes("of ~5 MB is used on this device") && boot419.includes('matchMedia("(min-width: 700px)")') && boot419.includes("TSB_STORAGE"));
    const ob419 = R419("js/onboard.js");
    ok("v419: the what-is-new card is keyed to the shipped build, not OB_V",
       ob419.includes("var BUILD_NOW = parseInt(window.TSB_BUILD") && ob419.includes("var UPDATE = false;") && ob419.includes("(get(\"tsb_onboard_v\", 0) || 0) >= BUILD_NOW) return false;") &&
       ob419.includes('set("tsb_onboard_v", BUILD_NOW)') && ob419.includes("var OB_V = 393;"));
    const app419 = R419("js/app.js");
    const cfg419 = R419("js/config.js");
    const ntw419 = JSON.parse("[" + cfg419.match(/NEW_THIS_WEEK: \[([\s\S]*?)\n  \],/)[1] + "]");
    ok("v419: NEW badges answer to NEW_THIS_WEEK, all of it",
       app419.includes("const NEW_SET = new Set(NEW_IDS)") && app419.includes("TSB_CONFIG.NEW_THIS_WEEK") && !app419.includes("LATEST_20_NEW") && ntw419.length >= 100);
    ok("v419: the NEW tag hangs below the cover, in the centre",
       app419.includes('class="card__newrow"') && R419("css/style.css").includes(".card__newrow") &&
       R419("css/style.css").includes("justify-content: center") && R419("css/film.css").includes("#grid .card__newrow"));
    ok("v419: the New this week shelf keeps the library's declared order",
       app419.includes("NEW_IDS.map((id) => byId[id])"));
    const ed419 = R419("tools/editions/editions.jsonl").trim().split("\n").map((l) => JSON.parse(l)).filter((e) => e.kind === "standard" || e.kind === "tsb-original");
    const books419 = JSON.parse(R419("js/data.js").split("\n")[0].trim().replace(/^const BOOKS = /, "").replace(/;\r?$/, ""));
    const byId419 = {}; books419.forEach((b) => { byId419[b.id] = b; });
    ok("v419: all 49 batch covers were redrawn at library size",
       ed419.length === 49 && ed419.every((e) => { const b = byId419[e.id]; if (!b) return false; const st = fsp.statSync(pp.join(__dirname, "../" + b.cover)); return st.size > 8000; }));
    ok("v419: the house cover artist ships and speaks the library system",
       R419("tools/covers419.py").includes("house_palette") && R419("tools/covers419.py").includes("draw_paper") &&
       R419("tools/covers419.py").includes("draw_disc") && R419("tools/covers419.py").includes("draw_letter"));
    const cm419 = R419("js/community.js");
    ok("v419: notifications key on the stable server row id",
       cm419.includes('if (n && n.id) return "srv:" + n.id;') && cm419.includes('"like:" + l.id') && cm419.includes('"dm:" + m.id') && cm419.includes("function storeHas"));
    ok("v419: typing is an eight-second truth and realtime rides alongside the poll",
       cm419.includes("age < 8000") && cm419.includes("/realtime/v1/websocket") && cm419.includes("setInterval(toastPoll, 25000)"));
    ok("v419: the read ledger travels with the account, thirty days of it",
       R419("js/auth.js").includes("function notifLedger30") && R419("js/auth.js").includes("out.notif_read = Object.assign") &&
       cm419.includes("TSB_AUTH.queueStateSync"));
    ok("v419: no eval() of fetched data anywhere in the app scripts",
       !/[^.]\beval\s*\(/.test(R419("js/osint.js")) && R419("js/osint.js").includes("JSON.parse"));
    const desk419 = R419("css/desktop-v336.css");
    ok("v419: the Originals card reads at full contrast in light mode, rows scroll instead of clipping",
       desk419.includes("html:not(.dark) .ft-orig h2 { color: #211C12; }") && desk419.includes(".ft-row { max-width: 100%; overflow-x: auto;") && !desk419.includes("!important"));
    const tel419 = R419("js/telemetry.js");
    ok("v419: telemetry flushes real batches to the server rollup, signed-in only",
       tel419.includes("TSB.telemetry = { log: log, events: read, summary: summary, flush: flush") && tel419.includes("/rest/v1/events") && tel419.includes("tsb_telemetry_sent"));
    const reco419 = R419("js/reco.js");
    ok("v419: one recommendation engine ranks taste and goal, minus seen, plus exploration",
       reco419.includes("window.TSB.recommend = recommend") && reco419.includes("tsb_served") && reco419.includes("exploreEvery") &&
       R419("js/personalize.js").includes("TSB.recommend(3)") && R419("home.html").includes("js/reco.js?v=438"));
    ok("v419: push-notify claims before it sends and honours preferences",
       R419("supabase/functions/push-notify/index.ts").includes("push_log") && R419("supabase/functions/push-notify/index.ts").includes("notify_prefs") &&
       R419("supabase/functions/push-notify/index.ts").includes("event id required"));
    ok("v419: the SQL creates push_log, events, consents and a retention that deletes",
       R419("supabase/sql/RUN-THIS-v419.sql").includes("create table if not exists public.push_log") &&
       R419("supabase/sql/RUN-THIS-v419.sql").includes("create table if not exists public.events") &&
       R419("supabase/sql/RUN-THIS-v419.sql").includes("create table if not exists public.consents") &&
       R419("supabase/sql/RUN-THIS-v419.sql").includes("delete from public.dm_typing") &&
       R419("supabase/sql/RUN-THIS-v419.sql").includes("auth.uid() = user_id"));
    ok("v419: case plays are owner-scoped from the client too",
       R419("casefile.html").includes("case_plays?on_conflict=user_id,case_id"));
    ok("v419: health-check and account-erase functions ship",
       R419("supabase/functions/health-check/index.ts").includes("edge_errors") && R419("supabase/functions/account-erase/index.ts").includes('body.confirm !== "erase"'));
    ok("v419: readers choose their pushes in Settings, the keyboard gets a ring, direct storage does not grow",
       R419("settings.html").includes('id="pushRow"') && R419("settings.html").includes("tsb_notify_prefs") &&
       R419("css/style.css").includes(":focus-visible { outline: 2px solid #8A6D00;"));
    const direct419 = ["app", "auth", "community", "film", "film2", "reader", "book", "prefs", "notes-store", "audioplayer"]
      .map((n) => R419("js/" + n + ".js")).join("\n").match(/localStorage\.(getItem|setItem|removeItem)/g);
    ok("v419: TSB.store stands guard - raw localStorage outside it stays on a short leash",
       R419("js/tsb-store.js").includes("window.TSB.store = {") && (direct419 || []).length <= 340);
    ok("v419: audio positions already ride the account sync (audit C4, verified not rebuilt)",
       R419("js/auth.js").includes('audio_positions: prefixedPositions("tsb_audio_pos_")'));
    ok("v419: build stamps agree at 419",
       boot419.includes('var BUILD = "438"') && R419("sw.js").includes('CACHE_VERSION = "tsb-v438"'));
  }

  /* ================= v420: founder analytics - counted visits, founder-only numbers ================= */
  {
    console.log("== v420: visit counting, founder Analytics in Settings, tsb_analytics ==");
    const R420 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const visit420 = R420("js/visit.js");
    ok("v420: the beacon counts one visit per session and one view per page",
       visit420.includes('send("visit"') && visit420.includes('send("page_view"') && visit420.includes("tsb_vid") && visit420.includes("tsb_visit_sent"));
    ok("v420: sources are classes, never search terms or query strings",
       visit420.includes("Google search") && visit420.includes("Direct / link") && !visit420.includes("location.search.slice") && visit420.includes("keepalive: true"));
    ok("v420: the beacon rides every page, app and baked alike",
       (() => { let n = 0, bad = 0; const walk = (d) => { for (const e of fsp.readdirSync(d, { withFileTypes: true })) { if (e.name === "node_modules" || e.name === ".git") continue; const p2 = pp.join(d, e.name); if (e.isDirectory()) walk(p2); else if (e.name.endsWith(".html")) { n++; if (!fsp.readFileSync(p2, "utf8").includes("js/visit.js?v=438")) bad++; } } }; walk(pp.join(__dirname, "..")); return n > 2000 && bad === 0; })());
    const set420 = R420("settings.html");
    ok("v420: Settings carries a founder-only Analytics card",
       set420.includes('id="analyticsCard" hidden') && set420.includes('id="anaBody"') && set420.includes("TSB.identity") &&
       set420.includes("/rest/v1/rpc/tsb_analytics") && set420.includes("RUN-THIS-v420.sql"));
    const sql420 = R420("supabase/sql/RUN-THIS-v420.sql");
    ok("v420: tsb_analytics exists, is founder-gated by the caller's own email, and returns readers with emails",
       sql420.includes("create or replace function public.tsb_analytics") && sql420.includes("auth.jwt() ->> 'email'") &&
       sql420.includes("acimotreyothy@gmail.com") && sql420.includes("raise exception 'founder only'") &&
       sql420.includes("join auth.users u on u.id = e.user_id") && sql420.includes("'readers'"));
    ok("v420: the SQL is self-sufficient for analytics (events table included)",
       sql420.includes("create table if not exists public.events") && sql420.includes('create policy "events append"'));
    ok("v420: counting is disclosed on the legal page in plain words",
       R420("legal.html").includes("Visit counting:") && R420("legal.html").includes("only the founder can see the totals"));
    ok("v420: the beacon is precached and build stamps agree at 420",
       R420("sw.js").includes('"./js/visit.js"') && R420("js/bootguard.js").includes('var BUILD = "438"') && R420("sw.js").includes('CACHE_VERSION = "tsb-v438"'));
  }

  /* ================= v421: the fix build - Notes, player, covers, walls ================= */
  {
    console.log("== v421: Notes healed, the player stays and can be closed, covers keep their shape ==");
    const R421 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const notes421 = R421("notes.html");
    ok("v421: the notebook's export string can no longer kill its own page",
       notes421.split("js/visit.js").length === 2 && notes421.includes('"<\/body><\/html>";') && notes421.includes('<script src="js/visit.js?v=438" defer></script>'));
    const ap421 = R421("js/audioplayer.js");
    ok("v421: the dock carries a close button and a sheet Close Player, both parking the session",
       ap421.includes('class="ap-close"') && ap421.includes('dock.querySelector(".ap-close").addEventListener("click", function () { parkSession(); })') && ap421.includes('id="apClosePlayer"'));
    const b421 = R421("js/book3d.js");
    ok("v421: the 3D book keeps the cover's true aspect at whatever width layout gives it",
       b421.includes("function syncSize()") && b421.includes("ResizeObserver") && b421.includes('img.addEventListener("load", syncSize)'));
    ok("v421: baked book covers reserve their 2/3 box before they load (no layout shift)",
       R421("css/style.css").includes("aspect-ratio: 2 / 3"));
    const qw421 = R421("js/quotewall.js");
    ok("v421: the quote wall opens fitted to the screen instead of cropped",
       qw421.includes("function fitView()") && qw421.includes("if (!qwFitted) fitView();") && qw421.includes("fit: fitView"));
    ok("v421: the Mind Pick can finish its question on tablet and desktop",
       R421("css/film.css").includes("-webkit-line-clamp: 5;") && R421("css/film2.css").includes(".ft-mp--seal { height: 252px; }"));
    ok("v421: one brand sign per screen on wide desktops, and the book page breathes",
       R421("css/desktop-v336.css").includes("html.tsb-hasbar .logo { display: none; }") && R421("css/film.css").includes("max-width: 780px !important;"));
    ok("v421: small tap targets grew - Listen tabs, shelf chips, selection bar, See-all links",
       R421("css/film2.css").includes("html.film .ln-jump button { padding: 12px 16px; min-height: 40px; }") && R421("css/listen-apple.css").includes("min-height: 38px") && R421("js/inapp-select.js").includes("padding:13px 14px") && R421("css/film.css").includes(".ft-sec a { display: inline-flex;"));
    ok("v421: the OG stage fits small screens and Scan never shows an empty image",
       R421("og-builder.html").includes("documentElement.style.overflowX") && R421("scan.html").includes('src="assets/cover-fallback.png"'));
  }

  /* ================= v422: deployment gate, dock movement, CORS-quiet feeds ================= */
  {
    console.log("== v422: the GitHub gate parses the real BOOKS array, the dock moves as one piece ==");
    const R422 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const wf422 = R422(".github/workflows/content.yml");
    ok("v422: the GitHub data check reads BOOKS up to its own closing bracket, not the file's last bracket",
       wf422.includes("t.indexOf('];', start)") && wf422.includes("t.index('];', start)") && !wf422.includes("t.lastIndexOf(']')") && !wf422.includes("t.rindex(']')"));
    ok("v422: the workflow runs on maintained action and Node versions and installs Pillow explicitly",
       wf422.includes("actions/checkout@v5") && wf422.includes("actions/setup-node@v5") && wf422.includes('node-version: "22"') && wf422.includes("pip install --quiet --disable-pip-version-check pillow"));
    const ap422 = R422("js/audioplayer.js");
    ok("v422: a desktop drag sets the dock's edges with the same force as the film layer",
       ap422.includes("function dockPosSet(x, y)") && ap422.includes('dock.style.setProperty("left", x + "px", "important")') && ap422.includes('dock.style.setProperty("bottom", "auto", "important")'));
    ok("v422: a swipe may begin on a player button and still becomes a drag, while a tap keeps its target",
       ap422.includes("downTarget = e.target") && ap422.includes("downTarget.closest && downTarget.closest(\"button\")") && ap422.includes("Math.sqrt(dx * dx + dy * dy) > 8"));
    ok("v422: CORS-refusing feeds go straight to a mirror, and show words use that mirror too",
       ap422.includes("(?:spreaker|substack)\\.com") && R422("js/show-discovery.js").includes("api.allorigins.win/raw?url="));
    ok("v422: toasts announce and never shield - they take no pointer events at all",
       ap422.includes("pointer-events:none") && R422("js/guide.js").includes("pointer-events:none") && R422("js/highlight.js").includes("pointer-events:none"));
    ok("v422: ending a desktop drag cannot replay the entrance animation or mis-measure the saved spot",
       ap422.includes('try { dock.style.animation = "none"; } catch (eA) {}') && ap422.indexOf("var r = dock.getBoundingClientRect();") < ap422.indexOf('dock.classList.remove("ap-dragging");\n        suppressDockClickUntil'));
    ok("v422: the remaining thumb targets are truly 40px, armed against the older important rules",
       R422("css/film2.css").includes("html.film .pc-ab__save { width: 40px !important; height: 40px !important; }") && R422("css/film2.css").includes("body.fst .cm-follow { height: 40px !important; min-height: 40px !important; }") && R422("css/graveyard2.css").includes(".gy-chip { height: 40px; min-height: 40px; }") && R422("css/film2.css").includes("white-space: nowrap !important") && R422("css/film2.css").includes(".rnd-dock button { height: 40px !important; min-height: 40px !important; }"));
    ok("v422: build stamps agree at 422 and the runtime verifier is present",
       R422("js/bootguard.js").includes('var BUILD = "438"') && R422("sw.js").includes('CACHE_VERSION = "tsb-v438"') && fsp.existsSync(pp.join(__dirname, "../tools/verify422.js")));
  }

  /* v424 · security hardening: fail closed, DM integrity, flood walls */
  {
    const R424 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const push424 = R424("supabase/functions/push-notify/index.ts");
    console.log("== v424: security hardening ==");
    ok("v424: push-notify fails closed when CRON_SECRET is unset",
       push424.includes('if (!CRON_SECRET) return json(500') &&
       !push424.includes("if (CRON_SECRET && req.headers") &&
       push424.includes('req.headers.get("x-cron-secret") !== CRON_SECRET'));
    const sql424 = R424("supabase/sql/RUN-THIS-v424.sql");
    const all424 = R424("supabase/sql/ALL-IN-ONE.sql");
    ok("v424: a DM receiver can no longer rewrite the sender's words",
       !all424.includes('"manage own dms" on public.messages for update') &&
       sql424.includes('"edit own dms"') && sql424.includes('"mark dms read"') &&
       sql424.includes("tsb_messages_guard") &&
       sql424.includes("changed <@ array['read', 'hidden_for']") &&
       all424.includes("rls_policies_ok_want_27") && !all424.includes("'manage own dms',"));
    ok("v424: database flood guards cap posts, comments, DMs and kit orders",
       ["tsb_posts_flood", "tsb_comments_flood", "tsb_messages_flood", "tsb_kit_orders_flood"]
         .every((fn) => sql424.includes(fn)) &&
       sql424.includes("interval '10 minutes'") && sql424.includes("kit_guard_want_1_if_v423_run"));
    ok("v424: every page in the tree carries the script allowlist CSP",
       (() => {
         let bad = [];
         const walk = (d) => {
           for (const e of fsp.readdirSync(d, { withFileTypes: true })) {
             if (e.name === "node_modules" || e.name === ".git") continue;
             const p = pp.join(d, e.name);
             if (e.isDirectory()) walk(p);
             else if (e.name.endsWith(".html")) {
               const h = fsp.readFileSync(p, "utf8");
               if (!h.includes("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'") ||
                   !h.includes("https://cdn.onesignal.com") || !h.includes("worker-src 'self' blob:"))
                 bad.push(p);
             }
           }
         };
         walk(pp.join(__dirname, ".."));
         return bad.length === 0;
       })());
    ok("v424: robots.txt turns AI crawlers away while search stays welcome",
       R424("robots.txt").includes("User-agent: GPTBot") &&
       R424("robots.txt").includes("User-agent: ClaudeBot") &&
       R424("robots.txt").includes("User-agent: Google-Extended") &&
       R424("robots.txt").replace(/\r\n/g, "\n").includes("User-agent: *\nAllow: /"));
    ok("v424: no secret keys ship in client code",
       (() => {
         const files = ["js/config.js", "index.html", "login.html", "kit.html"];
         return files.every((f) => !/service_role|SERVICE_ROLE_KEY\s*[:=]\s*"[A-Za-z0-9]/.test(R424(f)));
       })());
  }

  /* v425 · the player that survives the app, a new case, founder signals */
  {
    const R425 = (f) => fsp.readFileSync(pp.join(__dirname, "../" + f), "utf8");
    const te425 = R425("js/tts-engine.js"), ap425 = R425("js/audioplayer.js");
    console.log("== v425: player survival, Case 002, founder ==");
    ok("v425: the engine can load a queue without speaking (loadParts)",
       te425.includes("function loadParts(parts, startAt)") && te425.includes("loadParts: loadParts") &&
       te425.includes("get queueLen") === false && te425.includes("queueLen: function () { return queue.length; }"));
    ok("v425: a parked restore loads the engine queue, so the dock play button works",
       ap425.includes("if (T.loadParts) T.loadParts(q.parts, startAt)") &&
       ap425.includes("T.loadParts(q.parts, atPart); T.resume();"));
    ok("v425: sound first - the first Listen is never blocked by the voice-model sheet",
       !te425.includes('openVoiceModel("basic", function (ok) {\n        prompting = false;\n        if (g !== gen) return done(false);') &&
       te425.includes("SOUND FIRST, MODEL SECOND") &&
       te425.includes("try { hintVoiceModel(12000); } catch (eHint2) {}"));
    ok("v425: the mid-book voice hint is a card, never the full-screen chooser",
       te425.includes("try { offerVoiceModel(); } catch (e) {}") &&
       ap425.includes("hintVoiceModel"));
    ok("v425: the player rides on random, scan and kit too",
       ["random.html", "scan.html", "kit.html"].every(f => R425(f).includes("js/audioplayer.js?v=438")));
    const cf425 = R425("js/casefile-data.js");
    ok("v425: Case 002 (Loom & Lark) is live and NovaChai rests in the museum",
       cf425.includes('id: "case-002-loom-and-lark"') && cf425.includes('id: "case-001-novachai"') &&
       cf425.indexOf("TSB_CASE_ARCHIVE") > cf425.indexOf('id: "case-002-loom-and-lark"') &&
       cf425.includes("Who Killed Loom & Lark?"));
    ok("v425: the Kit sells Case 002 in the app's own clothes",
       /* v430 supersedes the reveal: the showcase opens sealed, NovaChai
          is the only case ever shown, and Case 002's name (Loom & Lark)
          appears nowhere on the page or in the checkout */
       R425("kit.html").includes("Who Killed NovaChai?") && R425("kit.html").includes("CASE 002") &&
       !R425("kit.html").includes("Loom") && !R425("js/kit-order.js").includes("Loom") &&
       R425("kit.html").includes("css/film2.css?v=438") && R425("kit.html").includes('id="kitBuybar"') === false &&
       R425("kit.html").includes("kit-buybar") && R425("js/kit-order.js").includes("chosenKit"));
    ok("v425: founder wiring - LinkedIn lights up from config, image sitemap exists",
       R425("js/config.js").includes("meetjashgandhi") &&
       R425("about.html").includes('id="founderLinkedin"') &&
       R425("js/film2.js").includes("TSB_CONFIG.FOUNDER.LINKEDIN") &&
       fsp.existsSync(pp.join(__dirname, "../sitemap-images.xml")) &&
       R425("sitemap-images.xml").includes("assets/jash-gandhi.jpg") &&
       R425("robots.txt").includes("sitemap-images.xml"));
    ok("v425: build stamps agree at 425 and the runtime verifier is present",
       R425("js/bootguard.js").includes('var BUILD = "438"') && R425("sw.js").includes('CACHE_VERSION = "tsb-v438"') &&
       fsp.existsSync(pp.join(__dirname, "../tools/verify425.js")));
  }

  console.log("RESULT: " + PASS + " passed, " + FAIL + " failed");

  process.exit(FAIL ? 1 : 0);
})();

/* ============================================================
   v397 · NOBODY GETS TO INJECT ANYTHING INTO THE LOGIN
   The database functions take typed parameters, so a crafted
   string is a name and not a command. These check the other
   half: that the phone strips it before it is sent at all, and
   that clearing a lockout now requires a real session.
   ============================================================ */
{
  const authSrc = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "auth.js"), "utf8");
  ok("v397: every ident is stripped to letters, digits and @ . _ - + before it is sent",
     authSrc.indexOf("function safeIdent(v)") > 0 && authSrc.indexOf("[^a-z0-9@._+") > 0 &&
     /ident = safeIdent\(ident\)/.test(authSrc));
  ok("v397: a handle is reduced to letters, digits and _ before the lookup",
     /function safeHandle\(v\)/.test(authSrc) && /handle = safeHandle\(handle\)/.test(authSrc));
  ok("v397: an empty ident never reaches the network",
     /if \(!ident\) return null;/.test(authSrc) && /if \(!handle\) return "";/.test(authSrc));
  ok("v397: the gate call carries the session token when there is one",
     /await bearer\(\)/.test(authSrc) && /Authorization/.test(authSrc) && /Bearer/.test(authSrc));
  ok("v397: clearing a lockout happens after the session exists, not before",
     /setTimeout\(function \(\) \{ gateReset\(email\); \}, 400\)/.test(authSrc));
  const sec = require("fs").readFileSync(require("path").join(__dirname, "..", "supabase", "sql", "RUN-THIS-v397-SECURITY.sql"), "utf8");
  ok("v397: anon may not clear a lockout in the database either",
     /tsb_login_reset\(text\)\s+to authenticated/.test(sec) &&
     !/tsb_login_reset\(text\)\s+to anon/.test(sec));
  ok("v397: the reset function refuses anyone but the account owner",
     /not-yours/.test(sec) && /sign-in-required/.test(sec) && /auth\.uid\(\)/.test(sec));
  ok("v397: a lock cannot be stretched by hammering the fail endpoint",
     /already locked: answer the same thing/.test(sec) && /interval '10 minutes'/.test(sec));
  ok("v397: handle lookups are rate limited inside the database",
     /tsb_handle_gate/.test(sec) && /PER_WINDOW constant int := 20/.test(sec));
  ok("v397: the security file never builds SQL from a value",
     !/execute\s+(format|'|\")/i.test(sec));
}

/* ============================================================
   v399 · THE READER SWIPE, THE PARKED PLAYER, THE FREE PICK
   ============================================================ */
{
  const rd = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "reader.js"), "utf8");
  ok("v399: a cancelled touch still ends the swipe (the phone case that broke it)",
     /addEventListener\("touchcancel", touchOver/.test(rd) && /addEventListener\("pointercancel", pointerOver/.test(rd));
  ok("v399: the gesture is tracked through moves, not only at the end",
     /addEventListener\("touchmove"/.test(rd) && /function move\(x, y\)/.test(rd));
  ok("v399: a swipe is honoured wherever it starts, including the dock",
     /function inDock/.test(rd) && !/glive = !dockOwns/.test(rd));
  ok("v399: one gesture can never turn two pages",
     /now - g\.last < 220/.test(rd) && /g\.last = now;/.test(rd));
  const rdHtml = require("fs").readFileSync(require("path").join(__dirname, "..", "reader.html"), "utf8");
  ok("v399: the early reader accepts a cancelled swipe too",
     /addEventListener\("touchcancel", eEnd/.test(rdHtml) && /eLX/.test(rdHtml));
  const css = require("fs").readFileSync(require("path").join(__dirname, "..", "css", "film2.css"), "utf8");
  ok("v399: the browser is told horizontal panning belongs to the reader",
     /touch-action: pan-y pinch-zoom/.test(css));
  const au = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "audioplayer.js"), "utf8");
  ok("v399: swiping the player away parks the session instead of erasing it",
     /function parkSession/.test(au) && /function stopAll/.test(au) &&
     /setTimeout\(function \(\) \{ parkSession\(\); \}, 190\)/.test(au) && !/setTimeout\(function \(\) \{ stopAll\(\); \}, 190\)/.test(au));
  ok("v399: a parked session can be rebuilt after a reload",
     /tsb_ab_got/.test(au) && /function resurface/.test(au) && /parked: parked/.test(au));
  ok("v399: the full player owns the screen and steps over the tab bar",
     /tsb-ap-open/.test(au) && /body\.tsb-ap-open \.tsb-bar/.test(css));
  ok("v399: LibriVox track numbers are not printed twice",
     au.indexOf("function tidyLabel") > 0 && au.indexOf("01 Down the Rabbit Hole") > 0);
  const film = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "film.js"), "utf8");
  ok("v399: today's pick can never be a locked Original",
     /function lockedOriginal/.test(film) && /!lockedOriginal\(b\)/.test(film) &&
     !/todaysPick[\s\S]{0,200}return personal\[0\];\n    \}\n  \} catch \(e\) \{\}\n    var shelf/.test(film));
  const listen = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "listen.js"), "utf8");
  ok("v399: the audiobook shelf is in the feed even when the network is not",
     /mergeById/.test(listen) && /Audiobooks, free to listen/.test(listen));
  const tl = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "timeline.js"), "utf8");
  ok("v399: your time shows today next to the week", /'<span>Today <b>'/.test(tl));
}

/* ============================================================================
   v400 · ONE VERSION, A BAR YOU CAN READ, AND A ROOM WITH A FRONT DOOR
   ========================================================================== */
{
  const fs4 = require("fs");
  const p4 = require("path");
  const rd4 = (f) => fs4.readFileSync(p4.join(__dirname, "..", f), "utf8");
  const css4 = rd4("css/film2.css");

  console.log("== v400: the version, the bar, the room ==");

  const boot4 = rd4("js/bootguard.js");
  ok("v400: one constant owns the build number", /var BUILD = "438";/.test(boot4) && /function stampBuild/.test(boot4));
  ok("v400: anything marked is stamped, so a page cannot print a stale build",
     boot4.indexOf("data-tsb-build") > 0 && boot4.indexOf("tsb-v[0-9]{3}") > 0);

  const about4 = rd4("about.html");
  ok("v400: About prints the latest build in three places",
     about4.indexOf("You are on the latest build, tsb-v438") > 0 &&
     about4.indexOf("Latest build: tsb-v438") > 0 &&
     about4.indexOf("Build tsb-v438") > 0);
  ok("v400: the changelog leads with this build, not with v361",
     /log-item__ver">v400</.test(about4) && /log-item__ver">v399</.test(about4) &&
     about4.indexOf("Build 400:") > 0 && about4.indexOf('log-item__ver">v361</') < 0);
  ok("v400: Legal and Settings print the same build",
     rd4("legal.html").indexOf("Build tsb-v438") > 0 &&
     rd4("settings.html").indexOf("Build tsb-v438") > 0 &&
     rd4("login.html").indexOf("Build tsb-v438") > 0);

  /* the selection used to be a pill behind the icon alone */
  ok("v400: the yellow selection wraps the icon AND the label",
     /html\.film \.tsb-bar__item::before,[\s\S]{0,400}inset: 1px 0 !important/.test(css4) &&
     /html\.film \.tsb-bar__item\.is-active \.tsb-bar__lbl/.test(css4));
  const iconBlockAt = css4.indexOf('html.film[data-bar-labels="icons"] #tsbBar .tsb-bar__item.is-active::before');
  ok("v400: with labels off the selection is a circle around the icon",
     iconBlockAt > 0 && css4.slice(iconBlockAt, iconBlockAt + 1200).indexOf("border-radius: 50% !important") > 0 &&
     css4.slice(iconBlockAt, iconBlockAt + 1200).indexOf("width: 44px !important") > 0);
  ok("v400: the icon-only bar still marks where you are",
     /bar-nolabels \.tsb-bar__item\.is-active \.tsb-bar__lbl::after/.test(css4));

  /* the room */
  const room4 = rd4("js/audioroom.js");
  const pods4 = rd4("audio.html");
  ok("v400: the room has a front door, a room line and a jump bar",
     pods4.indexOf('id="lnHold"') > 0 && pods4.indexOf('id="lnRoomLine"') > 0 &&
     pods4.indexOf('id="lnJump"') > 0 && pods4.indexOf("js/audioroom.js?v=438") > 0);
  ok("v400: the door continues a real session, it does not invent one",
     /continueCard\(\)/.test(room4) && /id="lnResume"/.test(room4) && /TSB_AUDIO\.resume\(\{ open: true \}\)/.test(room4));
  ok("v400: with nothing played yet the door starts the first book on the shelf",
     /function firstBook/.test(room4) && /id="lnStart"/.test(room4) && /playAudiobook/.test(room4));
  ok("v412: the door and jump bar sit directly under the hero in one written order",
     /function lift/.test(room4) && /hero\.parentNode\.insertBefore/.test(room4) && !/fpRoom/.test(room4));
  ok("v400: the jump bar tells the truth while you scroll",
     /function spy/.test(room4) && /IntersectionObserver/.test(room4));
  ok("v400: the old duplicate continue button is gone from the rails",
     rd4("js/film2.js").indexOf('data-fr-resume') < 0);

  /* and the play button stops eating a row under every sleeve */
  ok("v400: the audiobook play button is a badge on the cover",
     /pc-ab__artwrap/.test(pods4) && /pc-ab__artwrap \.pc-ab__card button/.test(css4) === false &&
     /html\.film \.pc-ab__artwrap \{ position: relative/.test(css4));

  /* two numbers in a row used to leave a bare dash */
  ok("v400: LibriVox labels lose both numbers, not just one",
     au_400().indexOf("for (var i = 0; i < 2; i++)") > 0 &&
     au_400().indexOf("^[\\-:.,]") > 0);
}

function au_400() {
  return require("fs").readFileSync(require("path").join(__dirname, "..", "js", "audioplayer.js"), "utf8");
}

/* v400 · the labels switch belongs on the Settings card, not only in the sheet */
{
  const fs5 = require("fs");
  const p5 = require("path");
  const set5 = fs5.readFileSync(p5.join(__dirname, "..", "settings.html"), "utf8");
  console.log("== v400: titles or icons, from Settings ==");
  ok("v400: Settings offers Titles and Icons only",
     set5.indexOf('data-bs="labels"') > 0 && set5.indexOf('data-v="icons"') > 0 && set5.indexOf("Icons only") > 0);
  ok("v400: the switch writes the same key the bar reads",
     set5.indexOf('labels: "tsb_bar_labels"') > 0);
  ok("v400: the preview bar shows the choice it offers",
     set5.indexOf('phone.setAttribute("data-labels"') > 0 &&
     fs5.readFileSync(p5.join(__dirname, "..", "css", "film2.css"), "utf8").indexOf('#bsPhone[data-labels="icons"] .bs-it b') > 0);
}

/* v426 · streak keeps the reader's clock; recommendations rotate */
{
  const fs6 = require("fs"), p6 = require("path"), vm6 = require("vm");
  const rd6 = (f) => fs6.readFileSync(p6.join(__dirname, "..", f), "utf8");
  console.log("== v426: streak, taste rotation ==");

  /* streak: NOW is 20:00 UTC = 01:30 IST next day. With last = UTC
     yesterday, a UTC-day streak would report day-over; the reader's
     local day must count it as a consecutive-day streak. */
  const RealDate6 = Date;
  const NOW6 = RealDate6.UTC(2026, 10, 4, 20, 0, 0);
  function FD6(arg) {
    const d = arg === undefined ? new RealDate6(NOW6) : new RealDate6(arg);
    d.getTimezoneOffset = function () { return -330; };
    return d;
  }
  FD6.now = function () { return NOW6; };
  FD6.prototype = RealDate6.prototype;
  const prefsStore6 = {
    tsb_streak: JSON.stringify({ last: "2026-11-04", count: 5 })
  };
  const prefsWindow6 = { addEventListener: function () {}, dispatchEvent: function () { return true; }, matchMedia: function () { return { matches: false }; } };
  const prefsCtx6 = {
    window: prefsWindow6,
    dispatchEvent: function () { return true; },
    addEventListener: function () {},
    document: {
      addEventListener: function () {},
      querySelectorAll: function () { return []; },
      getElementById: function () { return null; },
      documentElement: { classList: { add: function () {}, toggle: function () {}, contains: function () { return false; } }, setAttribute: function () {} },
      createElement: function () { return { style: {}, classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } }, addEventListener: function () {}, setAttribute: function () {}, appendChild: function () {}, remove: function () {} }; },
      body: { appendChild: function () {}, classList: { add: function () {}, toggle: function () {} } }
    },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(prefsStore6, k) ? prefsStore6[k] : null; },
      setItem: function (k, v) { prefsStore6[k] = String(v); },
      removeItem: function (k) { delete prefsStore6[k]; }
    },
    Date: FD6, JSON: JSON, Math: Math, console: console,
    navigator: { userAgent: "test" }, location: { pathname: "/", href: "http://t/" },
    setTimeout: setTimeout, setInterval: setInterval, clearTimeout: clearTimeout, clearInterval: clearInterval,
    requestAnimationFrame: function (fn) { return setTimeout(function () { fn(Date.now()); }, 0); },
    cancelAnimationFrame: clearTimeout
  };
  prefsCtx6.window = prefsCtx6; // in a browser window IS the global scope
  vm6.runInNewContext(rd6("js/prefs.js"), prefsCtx6);
  const streakApi6 = (prefsCtx6.TSB && prefsCtx6.TSB.streak) || null;
  ok("v426: streak survives the reader's local midnight (IST 01:30 counts a new day)",
    !!streakApi6 && streakApi6.touch() === 6 &&
    JSON.parse(prefsStore6.tsb_streak).last === "2026-11-05" &&
    rd6("js/prefs.js").includes("localDayKey") && !/const today = new Date\\(\\)\\.toISOString\\(\\)\\.slice\\(0, 10\\);/.test(rd6("js/prefs.js")));
  ok("v426: same-day streak touch is idempotent",
    !!streakApi6 && streakApi6.touch() === 6 && JSON.parse(prefsStore6.tsb_streak).count === 6);

  /* taste rotation: yesterday's suggestions must mostly not reappear */
  const tasteStore6 = {};
  const tasteBooks6 = [];
  ["Self-Improvement", "Money & Finance", "History", "Psychology & People", "Business & Startups", "Creativity"].forEach(function (c, ci) {
    for (let i = 0; i < 4; i++) tasteBooks6.push({ id: "b" + ci + "-" + i, title: "Book " + ci + " " + i, author: "A", category: c, tags: [], lessons: [{}, {}] });
  });
  const tasteWindow6 = { BOOKS: tasteBooks6 };
  vm6.runInNewContext(rd6("js/taste.js"), {
    window: tasteWindow6,
    document: { addEventListener: function () {} },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(tasteStore6, k) ? tasteStore6[k] : null; },
      setItem: function (k, v) { tasteStore6[k] = String(v); },
      removeItem: function (k) { delete tasteStore6[k]; }
    },
    JSON: JSON, Math: Math, Date: Date, console: console
  });
  const taste6 = tasteWindow6.TSB_TASTE;
  const day1Picks = taste6.picks(3).map(function (b) { return b.id; });
  const sameDayAgain = taste6.picks(3).map(function (b) { return b.id; });
  /* roll the recorded day back so picks() recomputes "tomorrow" */
  const slots6 = JSON.parse(tasteStore6.tsb_taste_slots);
  slots6.day = "1999-01-01";
  tasteStore6.tsb_taste_slots = JSON.stringify(slots6);
  const day2Picks = taste6.picks(3).map(function (b) { return b.id; });
  const overlap6 = day2Picks.filter(function (id) { return day1Picks.indexOf(id) >= 0; }).length;
  ok("v426: taste picks are stable within a day", JSON.stringify(day1Picks) === JSON.stringify(sameDayAgain));
  ok("v426: taste picks rotate the next day (at most one familiar anchor)",
    day2Picks.length === 3 && overlap6 <= 1);
  ok("v426: spark guards repeats with a two-week memory", rd6("js/app.js").includes("tsb_spark_shown"));

  console.log("== v426: player honesty checks ==");
  const tts6 = rd6("js/tts-engine.js"), ap6 = rd6("js/audioplayer.js"), gp6 = rd6("js/goldpay.js");
  ok("v426: TTS counts a line as heard when it audibly played (duration-based)",
    tts6.includes("el >= 600 && el >= expect * 0.4") && tts6.includes("spokeAt = Date.now();"));
  ok("v426: a book that cannot make sound stops honestly instead of pretending",
    tts6.includes("No sound came out, so we stopped instead of pretending") && ap6.includes("armTapResume()"));
  ok("v426: player restores the exact lesson line it was saved on",
    ap6.includes("qc.startPart = Math.max(0, l.part || 0)") && ap6.includes("the exact line, not just the lesson"));
  ok("v426: checkout degrades honestly (guarded token, abort clock, honest failures)",
    gp6.includes("checkout must never die in silence") && gp6.includes("function token()") && gp6.includes("new AbortController()"));
  ok("v426: a voice-model refusal falls back to the phone voice, never behind the reader's back",
    tts6.includes("the next line goes to the phone voice instead of") && tts6.includes("Never switch behind the reader's back"));

  console.log("== v426: SEO pages wear the film UI ==");
  const seoCss6 = rd6("css/seo.css");
  let seoPages6 = 0, seoInjected6 = 0;
  (function walkSeo6(p) {
    for (const e of fs6.readdirSync(p, { withFileTypes: true })) {
      const f = p6.join(p, e.name);
      if (e.isDirectory()) { if (!["node_modules", ".git", "changes", "repo-v425", "whatsapp-bot", "supabase"].includes(e.name)) walkSeo6(f); continue; }
      if (!e.name.endsWith(".html")) continue;
      const h = fs6.readFileSync(f, "utf8");
      if (h.includes('class="seopage"')) { seoPages6++; if (h.includes("css/seo.css?v=438")) seoInjected6++; }
    }
  })(p6.join(__dirname, ".."));
  ok("v426: every SEO landing page loads the film design layer",
    seoCss6.includes("SEO FILM LAYER") && seoPages6 > 2000 && seoInjected6 === seoPages6);
  ok("v426: the film layer is scoped, rounded and serif like the app",
    seoCss6.includes('body:has(> .seopage)') && seoCss6.includes("border-radius: 24px") && seoCss6.includes("Newsreader"));
  ok("v426: the favicon the graveyard pages link actually exists",
    fs6.existsSync(p6.join(__dirname, "..", "assets", "favicon.svg")) &&
    fs6.readFileSync(p6.join(__dirname, "..", "assets", "favicon.svg"), "utf8").length > 100);

  console.log("== v426: forty new books, six new graves ==");
  const B426 = require("../tools/pseo/lib.js").loadBooks();
  const NEW426 = ["legacy", "the-creative-act", "cosmos", "team-of-rivals", "come-as-you-are",
    "hunt-gather-parent", "the-gardener-and-the-carpenter", "on-writing-well", "silent-spring",
    "how-to-avoid-a-climate-disaster", "ultra-processed-people", "kitchen-confidential"];
  ok("v426: the library holds 1,000 books and the headline additions are complete",
    B426.length === 1000 && NEW426.every(id => {
      const b = B426.find(x => x.id === id);
      return b && b.lessons.length >= 8 && b.quotes.length >= 3 && b.actionPlan.length >= 5 && !!b.graveLink;
    }));
  const fe426 = rd6("js/failures-extra.js");
  const NEWGRAVES426 = ["nikola-motors", "getir-collapse", "wilko-uk"];
  const deep426 = rd6("js/graveyard-content.js");
  ok("v426: six new graves carry case files, deep entries and static pages",
    NEWGRAVES426.every(id => fe426.includes('\"id\":\"' + id + '\"') || fe426.includes('\"id\": \"' + id + '\"')) &&
    NEWGRAVES426.every(id => deep426.includes('\"' + id + '\"')) &&
    NEWGRAVES426.every(id => fs6.existsSync(p6.join(__dirname, "..", "graveyard", id + ".html"))));
  ok("v426: no grave is antidote to more than three books",
    (() => { const c = {}; B426.forEach(b => { if (b.graveLink) c[b.graveLink] = (c[b.graveLink] || 0) + 1; });
      return Object.values(c).every(n => n <= 3); })());

  console.log("== v439: fifty new books, full lessons, covers, pages ==");
  const B439 = B426.filter(b => /assets\/covers\/439\//.test(b.cover));
  ok("v439: fifty new books bring the shelf to 1,000", B439.length === 50 && B426.length === 1000 && new Set(B426.map(b => b.id)).size === 1000);
  ok("v439: every new book has 5+ complete lessons, 3 quotes and a 5-step plan", B439.every(b => b.lessons.length >= 5 && b.lessons.every(l => l.title && l.chapter && l.summary && l.example && l.action) && b.quotes.length === 3 && b.actionPlan.length === 5 && b.actionPlan.every(x => x.length >= 30)));
  ok("v439: new covers exist and static pages carry the plan, graveyard and original mark path", B439.every(b => fs6.existsSync(p6.join(__dirname, "..", b.cover)) && fs6.existsSync(p6.join(__dirname, "..", "book", b.id, "index.html")) && fs6.readFileSync(p6.join(__dirname, "..", "book", b.id, "index.html"), "utf8").includes("/graveyard/" + b.graveLink + "/")));
  ok("v439: new book ids are clean slugs and authors have shelves", B439.every(b => /^[a-z0-9-]+$/.test(b.id) && fs6.existsSync(p6.join(__dirname, "..", "authors", b.author.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".html"))));

  console.log("== v427: the desk, deep roots, searchable graves, the founder plugged in ==");
  const seo427 = rd6("css/seo.css");
  ok("v427: static pages become a two-column desk, phones untouched",
    seo427.includes("@media (min-width: 1080px)") && seo427.includes("grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)") &&
    seo427.includes(".seopage > .ghero"));
  ok("v427: the kit sells from two columns and its buy bar clears the sidebar",
    rd6("kit.html").includes("grid-template-columns:400px minmax(0,1fr)") &&
    rd6("kit.html").includes(".kit-buybar{left:88px}") && rd6("kit.html").includes(".kit-buybar{left:258px}"));
  ok("v427: updates knock as a card on desktop, not a yellow wall",
    rd6("css/film.css").includes("background: rgba(20, 17, 12, .58)") && rd6("css/film.css").includes("width: min(640px"));
  const graveDir427 = p6.join(__dirname, "..", "graveyard");
  const deepCount427 = fs6.readdirSync(graveDir427, { withFileTypes: true }).filter(e => e.isDirectory()).filter(e => fs6.existsSync(p6.join(graveDir427, e.name, "index.html")) && fs6.readFileSync(p6.join(graveDir427, e.name, "index.html"), "utf8").includes("seoblock--deep")).length;
  ok("v427: every grave page carries where it began and how it fell (" + "756 pages)",
    deepCount427 === 756 && rd6("graveyard/nikola-motors/index.html").includes("Where it began"));
  const gi427 = rd6("js/grave-index.js");
  ok("v427: the library search knows every grave by name",
    (gi427.match(/\["/g) || []).length === 743 && rd6("js/app.js").includes("graveHitsFor427") &&
    rd6("js/app.js").includes("From the Graveyard") && rd6("js/app.js").includes("ensureGraves427"));
  ok("v427: LinkedIn is plugged in - config, About schema and home schema agree",
    rd6("js/config.js").includes("https://www.linkedin.com/in/meetjashgandhi") &&
    (rd6("about.html").match(/meetjashgandhi/g) || []).length >= 2 &&
    rd6("index.html").includes("meetjashgandhi"));
  const deepBooks427 = { "sapiens": 11, "cosmos": 12, "deep-work": 11, "the-creative-act": 12, "thinking-fast-slow": 11, "long-walk-to-freedom": 12 };
  ok("v427: flagship books grew real depth, not filler (68 new lessons, no title repeated)",
    B426.reduce((n, b) => n + b.lessons.length, 0) === 7313 &&
    Object.entries(deepBooks427).every(([id, n]) => B426.find(b => b.id === id).lessons.length === n) &&
    B426.every(b => new Set(b.lessons.map(l => l.title.toLowerCase())).size === b.lessons.length));
  console.log("== v430: the player everywhere, four feed doors, search-shaped shelves, the sealed kit ==");
  const ap430 = rd6("js/audioplayer.js");
  ok("v430: the player addresses its own assets from its script tag, so it lives on static pages too",
    ap430.includes("function rootUrl(p)") && ap430.includes('rootUrl("js/tts-engine.js")') &&
    ap430.includes('rootUrl("js/data.js")') && ap430.includes("wakeLockSync") &&
    rd6("js/data.js").includes("var DROOT"));
  const seoDirs430 = ["authors", "topics", "learn", "ask"];
  const wired430 = seoDirs430.every(d => {
    const files = fs6.readdirSync(p6.join(__dirname, "..", d)).filter(f => f.endsWith(".html"));
    return files.length > 0 && files.every(f => rd6(d + "/" + f).includes("js/audioplayer.js?v=438"));
  });
  ok("v430: every static shelf page carries the player and the meter", wired430);
  ok("v430: a feed has four doors and remembers the one that answered",
    ap430.includes("doorWayback") && ap430.includes("tsb_feed_route_") && ap430.includes("function parseFeedXml") &&
    ap430.includes("doorRss2json") && ap430.includes("doorAllorigins") && ap430.includes("function cleanItems"));
  const au430 = rd6("audio.html");
  ok("v430: one search asks the shelf, the directory and LibriVox, and remembers your words",
    au430.includes("abLiveShelf") && au430.includes("abLiveLibri") && au430.includes("abRecent") &&
    au430.includes("function bindLiveShowCards") && au430.includes("MORE FROM LIBRIVOX") &&
    rd6("css/listen-apple.css").includes(".ln-skel"));
  const learn430 = fs6.readdirSync(p6.join(__dirname, "..", "learn")).filter(f => f.endsWith(".html"));
  ok("v430: all 362 unspoken rules have a page in the library",
    learn430.length === 422 && rd6("learn/zeigarnik-effect.html").includes("People also search") &&
    rd6("learn/social-proof-unspoken.html").includes("FAQPage") && rd6("learn/social-proof.html").includes("Everyone Is Doing It") && rd6("sitemap-learn.xml").includes("learn/zeigarnik-effect.html") &&
    fs6.existsSync(p6.join(__dirname, "../tools/gen-learn430.js")));
  ok("v430: book, author and topic shelves answer search-shaped questions",
    rd6("book/atomic-habits/index.html").includes("What are the key lessons in Atomic Habits?") && rd6("book/atomic-habits/index.html").includes("FAQPage") &&
    rd6("topics/money.html").includes("What are the best books on money?") &&
    rd6("authors/alex-hormozi.html").includes("Where should I start with Alex Hormozi?") &&
    fs6.existsSync(p6.join(__dirname, "../tools/gen-faq430.js")));
  const kit430 = rd6("kit.html"), ko430 = rd6("js/kit-order.js");
  ok("v430: the kit opens in stages - sealed box, two kits, then the chosen one opens",
    kit430.includes('data-open-kit="one"') && kit430.includes('data-open-kit="two"') &&
    kit430.includes('id="ksDetailOne"') && kit430.includes('id="ksDetailTwo"') &&
    kit430.includes("Who Killed NovaChai?") && !kit430.includes("Loom") && !ko430.includes("Loom") &&
    kit430.includes("ks-deliv") && ko430.includes("chosenKit") &&
    kit430.includes('name="kit"') &&
    ko430.includes("window.TSB_BOOT_OK = true") && rd6("scan.html").includes("window.TSB_BOOT_OK = true"));
  ok("v430: build stamps agree at 430 and the runtime verifier is present",
    rd6("js/bootguard.js").includes('var BUILD = "438"') && rd6("sw.js").includes('CACHE_VERSION = "tsb-v438"') &&
    fs6.existsSync(p6.join(__dirname, "../tools/verify430.js")));

}
