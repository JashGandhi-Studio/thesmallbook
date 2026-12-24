/* ============================================================
   THESMALLBOOK, 🔐 SIGN-IN ENGINE (auth.js)
   - "Log in with Google" via Supabase Auth (PKCE, no CDN, SW friendly)
   - v253: EMAIL + PASSWORD, create account (13+ age gate), sign in again
     on any device, reset by email. Still zero secrets in the browser.
   - v258: SERVER login gate (5 wrong → 10-min lock), 6-digit email-code
           sign-up confirm / sign-in / reset, @name claim-or-change from You
   - v257: sign in with @USERNAME OR EMAIL; first Google visit lands on a
     finish-line menu (what Google shared + claim @username + set password
     + 13+) instead of dropping straight into the app.
   - Anonymous progress (bookmarks + lessons) auto-migrates on login
   - Two-way sync: every device keeps the merged best of both
   - "Save your progress?" modal after 2nd completed book
   - If Supabase keys are empty in config.js → everything turns off
     gracefully, site behaves exactly like before. (No errors.)
   Include AFTER config.js on every app page.
   ============================================================ */
(function () {
  const CFG = window.TSB_CONFIG || {};
  const URL = (CFG.SUPABASE_URL || "").replace(/\/$/, "");
  const ANON = CFG.SUPABASE_ANON_KEY || "";
  const GCLIENT = CFG.GOOGLE_CLIENT_ID || ""; // direct-Google OAuth client (consent shows thesmallbook.in)
  /* v253 SECURITY: there is deliberately NO client-secret slot here. A secret
     in a static file ships to every visitor, the old code would happily POST
     it from the browser if someone pasted one into config.js. That path is
     gone for good; GoTrue (Supabase) holds the secret server-side. */
  const SITE_ORIGIN = CFG.SITE_URL || "https://thesmallbook.in"; // canonical origin (www vs bare doesn't matter)
  const REDIRECT_URI = SITE_ORIGIN + "/login.html"; // MUST be registered in Google Cloud Console
  const ENABLED = !!(URL && ANON);
  const COOKIE_DOMAIN = ".thesmallbook.in";

  /* ---------------- cookie helpers (verifier survives www ⇄ bare) ---------------- */
  function setCookie(name, val, mins) {
    try {
      document.cookie = name + "=" + encodeURIComponent(val) +
        "; domain=" + COOKIE_DOMAIN + "; path=/; max-age=" + (mins * 60) +
        "; samesite=lax" + (location.protocol === "https:" ? "; secure" : "");
    } catch (e) {}
  }
  function getCookie(name) {
    try {
      const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return m ? decodeURIComponent(m[1]) : "";
    } catch (e) { return ""; }
  }
  function delCookie(name) {
    try { document.cookie = name + "=; domain=" + COOKIE_DOMAIN + "; path=/; max-age=0; samesite=lax"; } catch (e) {}
  }
  function saveVerifier(v, n) {
    try { sessionStorage.setItem("tsb_code_verifier", v); sessionStorage.setItem("tsb_nonce", n || ""); } catch (e) {}
    setCookie("tsb_code_verifier", v, 10);
    setCookie("tsb_nonce", n || "", 10);
  }
  function readVerifier() {
    let v = ""; let n = "";
    try { v = sessionStorage.getItem("tsb_code_verifier") || ""; n = sessionStorage.getItem("tsb_nonce") || ""; } catch (e) {}
    if (!v) v = getCookie("tsb_code_verifier");
    if (!n) n = getCookie("tsb_nonce");
    return { v, n };
  }
  function clearVerifier() {
    try { sessionStorage.removeItem("tsb_code_verifier"); sessionStorage.removeItem("tsb_nonce"); } catch (e) {}
    delCookie("tsb_code_verifier"); delCookie("tsb_nonce");
  }

  const AUTH_KEY = "tsb_auth_session";      // session (tokens + user)
  const DONE_KEY = "tsb_auth_done";         // completed books count (pre-login)
  const OFFER_KEY = "tsb_auth_offer";       // has the modal been shown once?
  const TABLE = URL ? URL + "/rest/v1/progress" : "";
  const TABLE_PROFILES = URL ? URL + "/rest/v1/profiles" : "";
  const TABLE_STATE = URL ? URL + "/rest/v1/reading_state" : ""; // v337: canonical cross-device reading state

  const PROGRESS_KEY = "tsb_progress";      // { bookId: [lesson indexes] }
  const MARKS_KEY = "tsb_bookmarks";        // [bookId, ...]

  /* ---------------- tiny helpers ---------------- */
  function lsGet(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uid() { const s = sessionStorage; return (s && s.getItem("tsb_code_verifier")) || ""; }
  function now() { return Math.floor(Date.now() / 1000); }

  function b64url(bytes) {
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function sha256(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return b64url(new Uint8Array(buf));
  }
  function genVerifier() {
    const arr = new Uint8Array(48);
    crypto.getRandomValues(arr);
    return b64url(arr);
  }

  /* ---------------- session ---------------- */
  let session = lsGet(AUTH_KEY, null);

  async function refreshSession() {
    if (!session || !session.refresh_token) return false;
    try {
      const res = await fetch(URL + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      if (!res.ok) throw new Error("refresh " + res.status);
      session = await res.json();
      lsSet(AUTH_KEY, session);
      return true;
    } catch (e) { console.warn("TSB auth refresh failed:", e); }
    return false;
  }

  async function ensureToken() {
    if (!session) { try { var s0 = JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); if (s0 && s0.user) session = s0; } catch (e0) {} }
    if (!session) return "";
    if (session.expires_at && now() >= session.expires_at - 90) {
      /* v438: a token refresh can fail on a weak network. Keep the local
         session, shelf and reading time intact and retry on the next call;
         only an explicit logout clears the reader's data. */
      if (!(await refreshSession())) { return session.access_token || ""; }
    }
    return session.access_token || "";
  }

  /* ---------------- OAuth (Google) via Supabase PKCE ---------------- */
  function signIn(provider) {
    provider = provider || "google";
    if (!ENABLED) return;
    // remember where to return after login (unless we're ON the login page)
    if (!/login\.html/.test(location.pathname)) {
      try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search); } catch (e) {}
    }
    // ✅ THE PROVEN FLOW, Supabase-hosted redirect (the one that always
    // worked, no secret, no JS origins, no extra Google config):
    //   site → supabase.co/auth/v1/authorize → Google consent (GoTrue holds
    //   the client secret server-side) → back to login.html → session.
    hostedSignIn(provider);
  }

  function hostedSignIn(provider) {
    const verifier = genVerifier();
    const nonce = genVerifier();
    saveVerifier(verifier, nonce);
    sha256(verifier).then((challenge) => {
      // use the CANONICAL origin so www ⇄ bare both work (Supabase URL
      // config allows thesmallbook.in/** only)
      const redirectTo = SITE_ORIGIN + "/login.html";
      const params = new URLSearchParams({
        redirect_to: redirectTo,
        response_type: "code",
        provider: provider,
        flow_type: "pkce",
        code_challenge: challenge,
        code_challenge_method: "S256",
        scope: "openid email profile"
      });
      const url = URL + "/auth/v1/authorize?" + params.toString();
      window.TSB_AUTH && (window.TSB_AUTH._lastAuthUrl = url);
      location.href = url;
    });
  }

  /* exchange Google's ?code= for an id_token (public client, PKCE, no secret) */
  async function googleCodeToIdToken(code, verifier) {
    const body = {
      code: code,
      client_id: GCLIENT,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
      code_verifier: verifier
    };
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error("google token " + res.status + " " + txt.slice(0, 120));
    }
    return await res.json(); // { id_token, access_token, expires_in, ... }
  }

  /* mint a Supabase session from Google's id_token */
  async function supabaseIdTokenSession(idToken) {
    const res = await fetch(URL + "/auth/v1/token?grant_type=id_token", {
      method: "POST",
      headers: { "apikey": ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "google", id_token: idToken })
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error("supabase id_token " + res.status + " " + txt.slice(0, 120));
    }
    return await res.json(); // standard session
  }

  /* soft nonce check on the id_token payload */
  function nonceOk(idToken) {
    try {
      const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      const stored = readVerifier().n;
      return !payload.nonce || !stored || payload.nonce === stored;
    } catch (e) { return true; }
  }

  /* exchange ?code= for a session right after Google redirects back */
  async function handleCallback() {
    const p = new URLSearchParams(location.search);
    const code = p.get("code");
    if (!code) return false;
    const { v: verifier } = readVerifier();
    let ret = "";
    try { ret = sessionStorage.getItem("tsb_auth_return") || ""; } catch (e) {}

    // SUPABASE-HOSTED flow (the ONLY flow): exchange the auth_code
    //    GoTrue gave us (it landed us here with ?code=). No secret needed.
    try {
      const res = await fetch(URL + "/auth/v1/token?grant_type=pkce", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ auth_code: code, code_verifier: verifier || "" })
      });
      if (!res.ok) throw new Error("exchange " + res.status);
      session = await res.json();
      lsSet(AUTH_KEY, session);
      history.replaceState({}, "", location.pathname);
      clearVerifier();
      return true;
    } catch (e) {
      console.warn("TSB auth callback failed:", e);
      try { history.replaceState({}, "", location.pathname); } catch (e) {}
      clearVerifier();
      // tell the login page: something went wrong, show friendly retry
      try { window.dispatchEvent(new CustomEvent("tsb:auth-error", { detail: "login-failed" })); } catch (e) {}
      return false;
    }
  }

  /* ============ v259 · THE LINK FALLBACK ============
     While a project runs Supabase's default email templates (before
     custom SMTP is set), the auth emails carry a LINK instead of a
     6-digit code. Clicking it lands on this app with the session in
     the URL fragment, catch it, hydrate the reader, store the
     session, clean the address bar. Nothing dead-ends in the interim;
     the code flow takes over the moment custom templates go live. */
  async function handleFragmentSession() {
    let h = "";
    try { h = location.hash || ""; } catch (e) { return false; }
    if (!h || h.indexOf("access_token=") === -1) return false;
    const p = new URLSearchParams(h.replace(/^#/, ""));
    const at = p.get("access_token"), rt = p.get("refresh_token"),
          exp = Number(p.get("expires_in") || 3600);
    try { history.replaceState({}, "", location.pathname + location.search); } catch (e1) {}
    if (!at || !rt) {
      try { window.dispatchEvent(new CustomEvent("tsb:auth-error", { detail: p.get("error") || "login-failed" })); } catch (e2) {}
      return false;
    }
    session = {
      access_token: at, refresh_token: rt,
      token_type: p.get("token_type") || "bearer",
      expires_in: exp, expires_at: now() + exp, user: null
    };
    try {
      const res = await fetch(URL + "/auth/v1/user", {
        headers: authHeaders({ "Authorization": "Bearer " + at })
      });
      if (res.ok) session.user = await res.json();
    } catch (e3) {}
    lsSet(AUTH_KEY, session);
    clearVerifier();
    return true;
  }

  /* ================= v253 · EMAIL + PASSWORD =================
     Create account → sign in again on any device → reset by mail.
     Same session plumbing as Google (AUTH_KEY + refresh), so progress
     sync, the You page and the composer all work unchanged. */

  /* polite client-side rate limit (checklist #17): after 5 failed tries the
     form cools down, doubling to a 15-minute ceiling. Supabase adds its own
     server-side limits on top, this just keeps honest people from
     thumb-bashing a wrong password into a lockout. */
  const FAILS_KEY = "tsb_auth_fails";
  function failState() { try { return JSON.parse(localStorage.getItem(FAILS_KEY)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } }
  function authCooldown() {
    const f = failState();
    return f.until > now() ? f.until - now() : 0;
  }
  function noteFail() {
    const f = failState();
    f.n += 1;
    if (f.n >= 5) f.until = now() + 600;   /* 5 strikes → 10 minutes, flat, mirrors the server gate */
    try { localStorage.setItem(FAILS_KEY, JSON.stringify(f)); } catch (e) {}
  }
  function noteSuccess() { try { localStorage.removeItem(FAILS_KEY); } catch (e) {} }

  function authErr(res, txt) {
    txt = (txt || "").toLowerCase();
    if (res.status === 422 && /already|registered|exists/.test(txt)) return "exists";
    if (/email not confirmed|not confirmed/.test(txt)) return "confirm";
    if (res.status === 400 && /invalid|credentials|password/.test(txt)) return "bad";
    if (res.status === 429) return "slow";
    if (/password.*short|weak|at least/.test(txt)) return "weak";
    return "net";
  }

  /* the session token, when there is one. v397: "clear my lockout" is now a
     signed-in-only action, because a callable-from-anywhere reset made the
     five-strike lock free to bypass: fail, reset, fail, reset, forever. */
  async function bearer() {
    try {
      if (typeof ensureToken !== "function") return {};
      const t = await ensureToken();
      return t ? { "Authorization": "Bearer " + t } : {};
    } catch (e) { return {}; }
  }

  /* ============ v258 · THE LOGIN GATE (server-side) ============
     The database counts the strikes, a tampered browser changes
     nothing. 5 wrong passwords on one account → 10-minute lock. */
  /* v397: WHAT LEAVES THE PHONE
     Every value handed to the database goes through these two first. They are
     not the defence (the functions take typed parameters and never build SQL
     text); they are the guarantee that no crafted string is forwarded at all.
     An ident is an email or an @handle: letters, digits, and @ . _ - + only. */
  function safeIdent(v) {
    var s = String(v == null ? "" : v).trim().toLowerCase();
    s = s.replace(/[^a-z0-9@._+\-]/g, "");
    return s.slice(0, 120);
  }
  function safeHandle(v) {
    return String(v == null ? "" : v).trim().toLowerCase().replace(/[^a-z0-9_@]/g, "").slice(0, 24);
  }
  async function gateCall(fn, ident) {
    ident = safeIdent(ident);
    if (!ident) return null;
    try {
      const res = await fetch(URL + "/rest/v1/rpc/" + fn, {
        method: "POST",
        headers: Object.assign({ "apikey": ANON, "Content-Type": "application/json" }, await bearer()),
        body: JSON.stringify({ p_ident: ident })
      });
      if (!res.ok) return null;
      const j = await res.json();
      return (j && typeof j === "object") ? j : { locked: false, wait: 0 };
    } catch (e) { return null; }        // gate down ≠ login down
  }
  function gateStatus(ident) { return gateCall("tsb_login_status", ident); }
  function gateFail(ident)   { return gateCall("tsb_login_fail", ident); }
  function gateReset(ident)  { return gateCall("tsb_login_reset", ident); }


  /* fields: { display, first, last, username }, the full account card.
     Everything travels as user metadata; SQL #12 turns username into a real,
     unique, lowercase handle inside profiles. */
  async function signUpEmail(fields, email, password, birthYear) {
    if (!ENABLED) return { ok: false, code: "off" };
    var f = fields || {};
    var display = (f.display || f.first || "").trim();
    try {
      const res = await fetch(URL + "/auth/v1/signup", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email, password: password,
          data: {
            full_name: display,
            first_name: (f.first || "").trim(),
            last_name: (f.last || "").trim(),
            username: (f.username || "").trim(),
            birth_year: birthYear || null,
            provider: "email"
          }
        })
      });
      const txt = await res.text().catch(() => "");
      if (!res.ok) return { ok: false, code: authErr(res, txt) };
      const j = JSON.parse(txt || "{}");
      if (j && j.access_token) {           // email-confirm OFF → straight in
        session = j; lsSet(AUTH_KEY, session); noteSuccess();
        return { ok: true, confirmed: true };
      }
      return { ok: true, needsConfirm: true }; // email-confirm ON → verify mail
    } catch (e) { return { ok: false, code: "net" }; }
  }

  /* is that handle free? public profiles are readable, so the form can check
     while the reader types, no account exists yet to reserve it. */
  async function usernameFree(u) {
    if (!ENABLED) return true;
    /* v331: ask the database function first (works even when profiles are private) */
    try {
      const r = await fetch(URL + "/rest/v1/rpc/username_available", {
        method: "POST", headers: { "apikey": ANON, "Content-Type": "application/json" }, body: JSON.stringify({ u: u })
      });
      if (r.ok) { const v = await r.json(); if (typeof v === "boolean") return v; }
    } catch (e) {}
    try {
      const res = await fetch(TABLE_PROFILES + "?username=eq." + encodeURIComponent(u) + "&select=id",
        { headers: { "apikey": ANON } });
      if (!res.ok) return true;            // never block the form on a lookup
      const rows = await res.json();
      return !Array.isArray(rows) || rows.length === 0;
    } catch (e) { return true; }
  }

  /* for readers who joined with Google: set a password on the SAME account, so
     email + password works from then on. Closes the "signed out and Google
     feels heavy" gap without a single new account. */
  async function setPassword(pw) {
    if (!ENABLED || !session) return { ok: false, code: "sign-in" };
    try {
      const tok = await ensureToken();
      const res = await fetch(URL + "/auth/v1/user", {
        method: "PUT",
        headers: { "apikey": ANON, "Content-Type": "application/json", "Authorization": "Bearer " + tok },
        body: JSON.stringify({ password: pw })
      });
      if (!res.ok) return { ok: false, code: "net" };
      return { ok: true };
    } catch (e) { return { ok: false, code: "net" }; }
  }

  async function signInEmail(email, password) {
    if (!ENABLED) return { ok: false, code: "off" };
    const wait = authCooldown();
    if (wait > 0) return { ok: false, code: "cooldown", wait: wait };
    try {
      const res = await fetch(URL + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password })
      });
      const txt = await res.text().catch(() => "");
      if (!res.ok) { noteFail(); return { ok: false, code: authErr(res, txt) }; }
      session = JSON.parse(txt);
      lsSet(AUTH_KEY, session);
      noteSuccess();
      return { ok: true };
    } catch (e) { return { ok: false, code: "net" }; }
  }

  /* ================= v257 · SIGN IN WITH @USERNAME OR EMAIL =================
     The forever login: the reader picked @asha_writes once, from then on
     "@asha_writes + password" signs them in on every phone, with or without
     Google. The handle → email step runs through a tiny server function
     (tsb_email_for_username, added by the SQL file) so the browser never
     needs a table dump; the password itself is still checked by GoTrue. */
  function mailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  const HANDLE_RE = /^[a-z0-9_]{3,20}$/;

  /* v391: a missing lookup function and an unknown handle are not the same
     thing. If supabase/sql/RUN-THIS-v391.sql has not been run, every @username
     used to be answered with "no account with that username", which is a lie
     about the reader's own account. The caller now gets a different answer for
     each case and can say something true. */
  let handleLookupDown = false;
  async function emailForUsername(handle) {
    handle = safeHandle(handle);
    if (!handle) return "";
    handleLookupDown = false;
    try {
      const res = await fetch(URL + "/rest/v1/rpc/tsb_email_for_username", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ p_username: handle })
      });
      /* any answer that is not a successful lookup means we do not know, and
         "no account with that username" is then a claim we cannot make */
      if (!res.ok) { handleLookupDown = true; return ""; }
      const txt = (await res.text() || "").trim();
      let out = txt;
      try { out = JSON.parse(txt); } catch (e) {}   // PostgREST quotes plain text
      return typeof out === "string" ? out.trim().toLowerCase() : "";
    } catch (e) { return ""; }
  }

  async function signInId(identifier, password) {
    if (!ENABLED) return { ok: false, code: "off" };
    const raw = String(identifier || "").trim();
    if (!raw) return { ok: false, code: "empty" };
    /* v391: the field invites "Email or @username, both work", and then any
       value with an @ was treated as an email, so the @username form the
       placeholder asks for was answered with "that doesn't look like an email
       or an @username". A leading @ with no domain is a handle, not an email. */
    const handleShaped = /^@[a-z0-9_]{3,20}$/i.test(raw);
    if (raw.indexOf("@") !== -1 && !handleShaped) {    // an email, straight in
      if (!mailOk(raw)) return { ok: false, code: "badmail" };
      return signInGated(raw.toLowerCase(), password);
    }
    const handle = raw.replace(/^@+/, "").toLowerCase();
    if (!HANDLE_RE.test(handle)) return { ok: false, code: "badhandle" };
    const email = await emailForUsername(handle);
    if (!email) {
      if (handleLookupDown) return { ok: false, code: "handle_off" };
      noteFail(); await gateFail(handle); return { ok: false, code: "nohandle" };
    }
    return signInGated(email, password);
  }

  /* the password attempt, wrapped in the SERVER gate:
     locked accounts are refused before GoTrue is even asked, failures are
     counted in the database, success clears the ledger. */
  async function signInGated(email, password) {
    const g = await gateStatus(email);
    if (g && g.locked) return { ok: false, code: "locked", wait: g.wait || 600 };
    const r = await signInEmail(email, password);
    /* v397: clearing the lockout now needs the session that success just
       created, so the call is made after the token exists */
    if (r.ok) { setTimeout(function () { gateReset(email); }, 400); return r; }
    if (r.code === "bad") {
      const gf = await gateFail(email);
      if (gf && gf.locked) return { ok: false, code: "locked", wait: gf.wait || 600 };
    }
    return r;
  }

  /* ============ v258 · THE CODE, verification by email ============
     · sign-up confirmation: enter the 6 digits, no inbox-link hunting
     · sign-in: "email me a code", no password at all
     · forgot password: the code unlocks a new-password field
     The code itself is created and checked by Supabase's server; the
     browser only types it through. */
  /* the server counts every request for a code: 60 s apart, 6 an hour.
     It answers { allowed, wait, left }. If the gate is down we let the
     request through, because a broken counter must never lock people out. */
  function otpOn() {
    try { return !!(window.TSB_CONFIG && window.TSB_CONFIG.OTP_ENABLED === true); } catch (e) { return false; }
  }

  async function otpGate(email) {
    /* v394: no mail provider, no code. Refuse locally instead of showing a
       reader a screen that quietly cannot work. */
    if (!otpOn()) return { ok: false, allowed: false, code: "otp_off", wait: 0, left: 0 };
    var k = String(email || "").trim().toLowerCase();
    if (!k) return { allowed: false, wait: 0, left: 0 };
    try {
      const res = await fetch(URL + "/rest/v1/rpc/tsb_otp_gate", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ p_ident: k })
      });
      if (!res.ok) return { allowed: true, wait: 0, left: 99 };
      var j = await res.json();
      if (!j || typeof j !== "object") return { allowed: true, wait: 0, left: 99 };
      return { allowed: j.allowed !== false, wait: Number(j.wait || 0), left: Number(j.left || 0) };
    } catch (e) { return { allowed: true, wait: 0, left: 99 }; }
  }
  async function otpClear(email) {
    try {
      await fetch(URL + "/rest/v1/rpc/tsb_otp_reset", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json", Authorization: "Bearer " + (session && session.access_token ? session.access_token : ANON) },
        body: JSON.stringify({ p_ident: String(email || "").trim().toLowerCase() })
      });
    } catch (e) {}
  }

  async function requestLoginCode(email) {
    if (!ENABLED) return { ok: false, code: "off" };
    if (!otpOn()) return { ok: false, code: "otp_off" };   /* v394: no mail provider wired up */
    const g = await otpGate(email);
    if (g.code === "otp_off") return { ok: false, code: "otp_off" };
    if (!g.allowed) return { ok: false, code: "slow", wait: g.wait, left: g.left };
    try {
      await fetch(URL + "/auth/v1/otp", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, create_user: false })
      });
    } catch (e) {}
    return { ok: true, wait: 0, left: g.left };   /* never reveals who has an account */
  }

  async function resendSignupCode(email) {
    if (!ENABLED) return { ok: false, code: "off" };
    const g = await otpGate(email);
    if (!g.allowed) return { ok: false, code: "slow", wait: g.wait, left: g.left };
    try {
      await fetch(URL + "/auth/v1/resend", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ type: "signup", email: email })
      });
    } catch (e) {}
    return { ok: true };
  }

  async function verifyCode(email, token, types) {
    if (!ENABLED) return { ok: false, code: "off" };
    const tok = String(token || "").replace(/\D/g, "");
    if (tok.length < 4) return { ok: false, code: "code" };
    for (const t of types) {
      try {
        const res = await fetch(URL + "/auth/v1/verify", {
          method: "POST",
          headers: { "apikey": ANON, "Content-Type": "application/json" },
          body: JSON.stringify({ type: t, email: email, token: tok })
        });
        if (res.ok) {
          const j = await res.json().catch(() => null);
          if (j && j.access_token) {
            session = j; lsSet(AUTH_KEY, session); noteSuccess();
            otpClear(email);
            return { ok: true };
          }
        }
      } catch (e) {}
    }
    return { ok: false, code: "code" };
  }
  const verifyLoginCode  = (email, token) => verifyCode(email, token, ["email", "magiclink"]);
  const verifySignupCode = (email, token) => verifyCode(email, token, ["signup"]);
  const verifyRecoveryCode = (email, token) => verifyCode(email, token, ["recovery"]);

  /* ============ v258 · CLAIM / CHANGE MY @NAME (server-checked) ============
     Old accounts, legacy names, random-era ids, claim or change their
     handle any time, from the You window. The DATABASE decides "taken":
     a tampered browser cannot claim a second @name, a bad format, or
     somebody else's handle. */
  async function setMyUsername(handle) {
    const u = String(handle || "").trim().toLowerCase().replace(/^@+/, "");
    if (!HANDLE_RE.test(u)) return { ok: false, code: "bad" };
    if (!ENABLED || !session) return { ok: false, code: "sign-in" };
    try {
      const tok = await ensureToken();
      const res = await fetch(URL + "/rest/v1/rpc/set_my_username", {
        method: "POST",
        headers: authHeaders({ "Authorization": "Bearer " + tok }),
        body: JSON.stringify({ p_username: u })
      });
      if (!res.ok) return { ok: false, code: "net" };
      const verdict = ((await res.text()) || "").replace(/"/g, "").trim();
      if (verdict !== "ok") return { ok: false, code: verdict === "taken" ? "taken" : "bad" };
      session.user = session.user || {};
      session.user.user_metadata = Object.assign({}, session.user.user_metadata || {}, { username: u });
      lsSet(AUTH_KEY, session);
      return { ok: true, username: u };
    } catch (e) { return { ok: false, code: "net" }; }
  }

  /* the finish-line can be skipped, "just keep using Google", and the
     gate remembers, so it never nags twice. The You window still offers
     the @name any time. */
  async function skipFinish() {
    /* v317: retired. A new account claims an @username, no side door -
       the finish sheet is the only way forward (and it takes seconds). */
    return { ok: false, code: "retired" };
  }

  /* ================= v257 · THE GOOGLE FINISH-LINE =================
     First Google visit does NOT land you in the app. Google shows its own
     "approve & continue" consent first; when the reader comes back, the
     login page holds them at one short menu: what Google shared (which they
     just approved), a username to claim, a password to set, and the 13+
     tick. From that moment @username + password opens the same account
     forever, Google stays just one of two doors. */
  /* v331: EVERY signed-in reader (Google or email, new or old) completes one
     short profile before the app opens: name, birth year (13+) and a unique
     @username. Old accounts that already hold a username only add the rest. */
  function needsFinish() {
    const u = user();
    if (!u) return false;
    const md = u.user_metadata || {};
    if (md.username && md.birth_year && md.profile_v331) return false;
    return true;
  }

  async function finishGoogleAccount(fields) {
    const f = fields || {};
    if (!ENABLED || !session) return { ok: false, code: "sign-in" };
    const u = user() || {};
    const md = u.user_metadata || {};
    const handle = String(f.username || "").trim().toLowerCase();
    const pw = String(f.password || "");
    const by = parseInt(f.birth_year, 10);
    const nowY = new Date().getFullYear();
    if (!HANDLE_RE.test(handle)) return { ok: false, code: "badhandle" };
    if (!(by > nowY - 110 && nowY - by >= 13)) return { ok: false, code: "age" };
    if (pw && pw.length < 8) return { ok: false, code: "weak" };
    const mine = String(md.username || "").toLowerCase() === handle;
    if (!mine) {
      const free = await usernameFree(handle);
      if (!free) return { ok: false, code: "taken" };
    }
    const display = String(f.display || md.full_name || md.name || handle).trim().slice(0, 40) || handle;
    const meta = {
      username: handle, full_name: display, name: display, birth_year: by,
      first_name: md.first_name || md.given_name || "", last_name: md.last_name || md.family_name || "",
      google_finished: true, profile_v331: true
    };
    try {
      const tok = await ensureToken();
      const body = { data: meta };
      if (pw) body.password = pw;
      /* v331: claim the handle in profiles FIRST. The unique index is the referee:
         a 409 means someone else took it a moment ago, so nothing else is saved. */
      const full = { username: handle, name: display, full_name: display, profile_done_at: new Date().toISOString(), avatar_url: md.avatar_url || null };
      const base = { username: handle, name: display, avatar_url: md.avatar_url || null };
      const H = authHeaders({ "Authorization": "Bearer " + tok, "Prefer": "return=minimal" });
      const tryPatch = (b) => fetch(TABLE_PROFILES + "?id=eq." + encodeURIComponent(u.id), { method: "PATCH", headers: H, body: JSON.stringify(b) });
      const TAKEN = { ok: false, code: "taken" };
      let patch = await tryPatch(full);
      if (patch.status === 409) return TAKEN;
      if (!patch.ok) { patch = await tryPatch(base); if (patch.status === 409) return TAKEN; }
      if (!patch.ok) {
        let ins = await fetch(TABLE_PROFILES, { method: "POST", headers: H, body: JSON.stringify(Object.assign({ id: u.id }, full)) });
        if (ins.status === 409 && !/profiles_pkey/.test(await ins.text().catch(function () { return ""; }))) return TAKEN;
        if (!ins.ok) { ins = await fetch(TABLE_PROFILES, { method: "POST", headers: H, body: JSON.stringify(Object.assign({ id: u.id }, base)) }); if (ins.status === 409) return TAKEN; }
      }
      const res = await fetch(URL + "/auth/v1/user", {
        method: "PUT",
        headers: { "apikey": ANON, "Content-Type": "application/json", "Authorization": "Bearer " + tok },
        body: JSON.stringify(body)
      });
      if (!res.ok) return { ok: false, code: "net" };
      session.user = session.user || {};
      session.user.user_metadata = Object.assign({}, md, meta);
      lsSet(AUTH_KEY, session);
      try { localStorage.setItem("tsb_reader_name", JSON.stringify(display.split(" ")[0])); } catch (e) {}
      return { ok: true };
    } catch (e) { return { ok: false, code: "net" }; }
  }

  /* v331: nobody uses the app half signed up. Any page sends an unfinished
     account to the one short profile step, then straight back. */
  function finishGate() {
    try {
      if (!needsFinish()) return;
      if (/(login|legal|privacy|terms|offline)\.html$/.test(location.pathname)) return;
      try { sessionStorage.setItem("tsb_auth_return", location.pathname.split("/").pop() + location.search); } catch (e) {}
      location.replace("login.html#finish");
    } catch (e) {}
  }

  /* always answers ok, never reveals whether the address has an account */
  async function sendReset(email) {
    if (!ENABLED) return { ok: false, code: "off" };
    const g = await otpGate(email);
    if (!g.allowed) return { ok: false, code: "slow", wait: g.wait, left: g.left };
    try {
      await fetch(URL + "/auth/v1/recover", {
        method: "POST",
        headers: { "apikey": ANON, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email })
      });
    } catch (e) {}
    return { ok: true };
  }

  function signOut() {
    /* v406: park this account's work in its vault before the session
       goes, so the next person on this phone starts from their own
       shelf, never from yours. */
    try { switchAccount(""); } catch (e) {}
    session = null;
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("tsb:auth")); } catch (e) {}
    /* v433: signing out returns the reader to the landing page. */
    try { if (!/login\.html|index\.html/.test(location.pathname)) location.replace("index.html"); } catch (eS) {}
  }

  function user() {
    if (session && session.user) return session.user;
    /* v432: the in-memory session can lag behind the stored one (another tab
       signed in, or the page booted before storage was read). Fall back to the
       stored session so a signed-in reader is never told to "sign in" again. */
    try {
      var s0 = JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
      if (s0 && s0.user) { session = s0; return s0.user; }
    } catch (e0) {}
    return null;
  }
  /* v432: keep the one device avatar in step with the account metadata, so
     the profile picture shows on every page right after sign-in. */
  function syncAvatarFromSession() {
    try {
      const u = user(); if (!u) return;
      const md = u.user_metadata || {};
      const av = md.avatar_url || md.picture || "";
      if (av) { try { localStorage.setItem("tsb_avatar_url", av); } catch (eA) {} }
      try { if (window.TSB_AVA && window.TSB_AVA.sync) window.TSB_AVA.sync(); } catch (eB) {}
    } catch (e) {}
  }

  /* ---------------- progress sync ---------------- */
  function authHeaders(extra) {
    return Object.assign({
      "apikey": ANON,
      "Content-Type": "application/json"
    }, extra || {});
  }

  async function pullRemote() {
    const tok = await ensureToken();
    if (!tok) return [];
    try {
      const res = await fetch(TABLE + "?select=*&user_id=eq." + encodeURIComponent(session.user.id), {
        headers: authHeaders({ "Authorization": "Bearer " + tok })
      });
      if (!res.ok) throw new Error("pull " + res.status);
      return await res.json();
    } catch (e) { console.warn("TSB sync pull failed:", e); return []; }
  }

  function pushRow(tok, bookId, lessons, bookmarked) {
    return fetch(TABLE + "?on_conflict=user_id,book_id", {
      method: "POST",
      headers: authHeaders({
        "Authorization": "Bearer " + tok,
        "Prefer": "resolution=merge-duplicates,return=minimal"
      }),
      body: JSON.stringify({
        user_id: session.user.id,
        book_id: bookId,
        lessons_done: lessons,
        bookmarked: !!bookmarked,
        updated_at: new Date().toISOString()
      })
    }).then((r) => {
      if (!r.ok) throw new Error("push " + r.status);
      return true;
    });
  }

  /* merge remote rows into localStorage (union of both worlds) */
  function applyMerge(rows) {
    const prog = lsGet(PROGRESS_KEY, {});
    let marks = lsGet(MARKS_KEY, []);
    let changed = false;

    for (const r of rows) {
      const rid = r.book_id;
      const remoteLessons = Array.isArray(r.lessons_done) ? r.lessons_done.filter((n) => Number.isFinite(+n)).map(Number) : [];
      const localLessons = prog[rid] || [];

      const merged = [...new Set([...localLessons, ...remoteLessons])].sort((a, b) => a - b);
      if (merged.length !== localLessons.length || merged.some((v, i) => v !== localLessons[i])) {
        prog[rid] = merged;
        changed = true;
      }

      if (r.bookmarked && !marks.includes(rid)) { marks.push(rid); changed = true; }
    }
    if (changed) {
      lsSet(PROGRESS_KEY, prog);
      lsSet(MARKS_KEY, marks);
      try { window.dispatchEvent(new CustomEvent("tsb:sync")); } catch (e) {}
    }
    return changed;
  }

  /* push every local book the cloud doesn't know / is behind on */
  async function pushLocal() {
    const tok = await ensureToken();
    if (!tok) return false;
    const rows = await pullRemote();
    const remoteMap = {};
    rows.forEach((r) => { remoteMap[r.book_id] = r; });

    const prog = lsGet(PROGRESS_KEY, {});
    const marks = lsGet(MARKS_KEY, []);
    let pushed = 0;
    const seen = new Set();
    const tasks = [];

    for (const id of Object.keys(prog)) {
      seen.add(id);
      const lessons = (prog[id] || []).filter((n) => Number.isFinite(+n)).map(Number);
      const bookmarked = marks.includes(id);
      const r = remoteMap[id];
      if (!r) { tasks.push(pushRow(tok, id, lessons, bookmarked).then(() => pushed++)); }
      else {
        const remoteLessons = Array.isArray(r.lessons_done) ? r.lessons_done.map(Number) : [];
        const same = lessons.length === remoteLessons.length && lessons.every((v, i) => v === remoteLessons[i]);
        /* v415: the local bookmark flag is the truth here. OR-ing the remote
           flag back in resurrected every removed bookmark on the next sync. */
        if (!same || !!r.bookmarked !== bookmarked) tasks.push(pushRow(tok, id, [...new Set([...remoteLessons, ...lessons])].sort((a, b) => a - b), bookmarked).then(() => pushed++));
      }
    }
    for (const id of marks) {
      if (seen.has(id)) continue;
      const r = remoteMap[id];
      if (!r || !r.bookmarked) tasks.push(pushRow(tok, id, (r && Array.isArray(r.lessons_done) ? r.lessons_done : []), true).then(() => pushed++));
    }
    /* carry the local streak on the first row we push (any book_id) */
    try {
      const st = JSON.parse(localStorage.getItem("tsb_streak")) || null;
      if (st && st.last) {
        const sid = Object.keys(remoteMap)[0] || "tsb-streak";
        const r0 = remoteMap[sid];
        const rStreak = r0 && r0.streak ? r0.streak : null;
        const localHasNewer = !rStreak || (st.last >= rStreak.last && (st.count || 0) >= (rStreak.count || 0));
        if (localHasNewer) {
          tasks.push(fetch(TABLE + "?on_conflict=user_id,book_id", {
            method: "POST",
            headers: authHeaders({ "Authorization": "Bearer " + tok, "Prefer": "resolution=merge-duplicates,return=minimal" }),
            body: JSON.stringify({ user_id: session.user.id, book_id: sid, lessons_done: r0 && r0.lessons_done ? r0.lessons_done : [], bookmarked: !!(r0 && r0.bookmarked), streak: st, updated_at: new Date().toISOString() })
          }).then(() => pushed++).catch(() => {}));
        }
      }
    } catch (e) {}
    await Promise.all(tasks);
    return pushed > 0;
  }

  /* streak cross-device merge: latest 'last' date wins, same date → max count */
  function mergeStreak(remote) {
    try {
      const local = JSON.parse(localStorage.getItem("tsb_streak")) || { last: "", count: 0 };
      const r = (remote && remote.streak) || null;
      if (!r) return false;
      const a = local.last || "", b = r.last || "";
      if (a === b) {
        if ((r.count || 0) > (local.count || 0)) {
          local.count = r.count;
          localStorage.setItem("tsb_streak", JSON.stringify(local));
          return true;
        }
        return false;
      }
      if (b > a) {
        localStorage.setItem("tsb_streak", JSON.stringify({ last: b, count: r.count || 0 }));
        return true;
      }
      return false;
    } catch (e) { return false; }
  }

  /* full sync: pull → merge → push back */
  async function syncProgress() {
    if (!ENABLED || !user()) return { ok: false, reason: "no-user" };
    try {
      const rows = await pullRemote();
      applyMerge(rows);
      await pushLocal();
      return { ok: true };
    } catch (e) { console.warn("TSB sync failed:", e); return { ok: false, reason: "error" }; }
  }

  /* debounced per-book sync (called on every mark-read / bookmark) */
  let syncTimer = null;
  function queueSync() {
    if (!ENABLED || !user()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncProgress(); }, 2500);
  }


  /* ---------------- v337 reading state sync ----------------
     Account sync is deliberately narrow. It carries the reader's work:
     lessons, shelf, resume point, plans, streak history and the journey they
     chose. It never carries appearance, action-bar layout, text size, theme,
     notification sounds or other device comfort settings. */
  const STATE_KEYS = ["tsb_interests", "tsb_ob_lead", "tsb_mind", "tsb_read_minutes", "tsb_read_style", "tsb_read_when", "tsb_starter_shelf", "tsb_plans", "tsb_days", "tsb_birthday", "tsb_read_books", "tsb_highlights_v1", "tsb_last_book", "tsb_pack", "tsb_min_log", "tsb_taste_events", "tsb_kids_stars", "tsb_notes_v1", "tsb_served", "tsb_reader_name", "tsb_avatar_url", "tsb_day_acts"];
  /* ================= v406: the account vault =================
     Reading and listening data used to live under global localStorage
     keys. On a shared phone, signing in as a second person inherited
     the first person's shelf, minutes and positions, and the union
     merge then pushed that mixture into the second account's cloud
     row. From v406 every account's work is parked in its own vault
     (tsb_state_vault_<uid>) whenever a different identity becomes
     active, and only that account's vault is restored into the live
     keys. Device comforts (theme, action bar layout, text size) are
     deliberately NOT in this list: they belong to the phone, not
     the person. */
  const ACCOUNT_EXACT = ["tsb_progress", "tsb_bookmarks", "tsb_streak", "tsb_reading_state_updated_at", "tsb_ep_saved", "tsb_audio_last", "tsb_audio_playing", "tsb_audio_cancelled", "tsb_tts_session",
    /* v409: the Listen room's memory is the listener's, not the phone's.
       Fetched audiobooks and shows, the taste profile, today's fresh
       shelf: a second account on this phone starts with its own ear,
       and the first account finds its shelf exactly as it left it. */
    "tsb_ab_got", "tsb_ab_pool", "tsb_ab_pool_at", "tsb_show_got", "tsb_show_seen", "tsb_show_desc", "tsb_show_taste", "tsb_show_recent", "tsb_listen_taste", "tsb_listen_daily"].concat(STATE_KEYS);
  const ACCOUNT_PREFIXES = ["tsb_reader_pos_", "tsb_reader_pos_updated_", "tsb_audio_pos_", "tsb_tts_pos_"];
  const ACTIVE_UID_KEY = "tsb_active_uid";
  function accountLiveKeys() {
    const out = [];
    try {
      ACCOUNT_EXACT.forEach((k) => { if (localStorage.getItem(k) !== null) out.push(k); });
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ""; if (ACCOUNT_PREFIXES.some((p) => k.indexOf(p) === 0) && out.indexOf(k) < 0) out.push(k); }
    } catch (e) {}
    return out;
  }
  function clearAccountKeys() {
    try { accountLiveKeys().forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} }); } catch (e) {}
  }
  function parkAccount(uid) {
    if (!uid) return;
    try {
      const keys = accountLiveKeys(); if (!keys.length && localStorage.getItem("tsb_state_vault_" + uid)) return;
      const vault = {}; keys.forEach((k) => { const v = localStorage.getItem(k); if (v !== null) vault[k] = v; });
      localStorage.setItem("tsb_state_vault_" + uid, JSON.stringify(vault));
    } catch (e) {}
  }
  function restoreVault(uid) {
    try {
      const raw = localStorage.getItem("tsb_state_vault_" + uid); if (!raw) return false;
      const vault = JSON.parse(raw) || {}; clearAccountKeys();
      Object.keys(vault).forEach((k) => { try { localStorage.setItem(k, vault[k]); } catch (e) {} });
      return true;
    } catch (e) { return false; }
  }
  /* Guest work is adopted by the first real account that signs in on
     this device, and only when that account has no vault of its own.
     After adoption the guest vault is gone, so a second account can
     never inherit it. */
  function adoptGuestVault(uid) {
    try {
      if (localStorage.getItem("tsb_state_vault_" + uid)) return false;
      if (!localStorage.getItem("tsb_state_vault_guest")) return false;
      const ok = restoreVault("guest");
      if (ok) { localStorage.removeItem("tsb_state_vault_guest"); parkAccount(uid); }
      return ok;
    } catch (e) { return false; }
  }
  function switchAccount(newUid) {
    try {
      const cur = localStorage.getItem(ACTIVE_UID_KEY) || "";
      const next = newUid || "guest";
      if (cur === next) return;
      /* v410: on the first identity decision there is no current
         account, but the live keys may already hold this session's
         first signals (a book opened before auth settled). Park them
         as the guest's work instead of clearing them into nothing;
         the guest restore below, or adoption by the first account,
         hands them straight back. */
      if (cur) { parkAccount(cur); }
      else { parkAccount("guest"); }
      clearAccountKeys();
      if (next !== "guest") { if (!restoreVault(next)) adoptGuestVault(next); }
      else { restoreVault("guest"); }
      localStorage.setItem(ACTIVE_UID_KEY, next);
      try { window.dispatchEvent(new CustomEvent("tsb:account-switch")); } catch (e) {}
    } catch (e) {}
  }
  function reconcileAccount() {
    const u = user();
    switchAccount(u ? (u.id || "") : "");
  }
  function rawGet(k, d) { try { const v = localStorage.getItem(k); if (v === null) return d; try { return JSON.parse(v); } catch (e1) { return v; } } catch (e) { return d; } }
  function rawSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function union(a, b) { return [...new Set([].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []))]; }
  function statePositions() {
    const out = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ""; if (k.indexOf("tsb_reader_pos_") === 0) { const n = parseInt(localStorage.getItem(k), 10); if (!isNaN(n)) out[k.slice(15)] = { page: n, updated_at: +(rawGet("tsb_reader_pos_updated_" + k.slice(15), 0) || 0) }; } } } catch (e) {}
    return out;
  }
  /* v419: the last 30 days of the notification read ledger, pruned -
     the shape that rides in the reading state (see mergeReadingState) */
  function notifLedger30() {
    const raw = rawGet("tsb_notif_read", {}) || {};
    const cut = Date.now() - 30 * 864e5, out = {};
    Object.keys(raw).forEach((k) => { const t = +raw[k]; if (t >= cut) out[k] = t; });
    return out;
  }
  function stateSnapshot() {
    const journey = {};
    ["tsb_interests", "tsb_ob_lead", "tsb_mind", "tsb_read_minutes", "tsb_read_style", "tsb_read_when", "tsb_starter_shelf", "tsb_pack", "tsb_min_log", "tsb_taste_events", "tsb_kids_stars", "tsb_notes_v1", "tsb_served", "tsb_reader_name", "tsb_avatar_url", "tsb_day_acts"].forEach((k) => { journey[k] = rawGet(k, null); });
    return { v: 1, notif_read: notifLedger30(), progress: lsGet(PROGRESS_KEY, {}), bookmarks: lsGet(MARKS_KEY, []), streak: rawGet("tsb_streak", null), plans: rawGet("tsb_plans", {}), days: rawGet("tsb_days", []), birthday: rawGet("tsb_birthday", ""), read_books: rawGet("tsb_read_books", []), highlights: rawGet("tsb_highlights_v1", {}), last_book: rawGet("tsb_last_book", ""), reader_positions: statePositions(), journey: journey, listen: stateListen(), updated_at: +(rawGet("tsb_reading_state_updated_at", 0) || 0) };
  }
  /* v406: listening follows the account too. Saved episodes, per show
     and audiobook positions, the last thing in the player and the
     spoken book session all ride in the same snapshot. Theme, action
     bar layout and text size stay on the device on purpose. */
  function prefixedPositions(prefix) {
    const out = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ""; if (k.indexOf(prefix) === 0) { const v = rawGet(k, null); if (v !== null) out[k.slice(prefix.length)] = v; } } } catch (e) {}
    return out;
  }
  function stateListen() {
    /* v409: the shelf itself travels. A heart on this phone saves an id
       in tsb_bookmarks (already synced); the record behind that id, the
       fetched show or audiobook, now rides along in compact form, so
       the shelf on a new device has something real to play. Taste
       weights merge by keeping the stronger signal per word. */
    const compactShows = [];
    const gotShows = rawGet("tsb_show_got", {}) || {};
    Object.keys(gotShows).slice(-60).forEach((k) => { const s = gotShows[k] || {}; if (s.id && s.rss) compactShows.push({ id: s.id, name: s.name || "", host: s.host || "", rss: s.rss, art: s.art || "", tag: s.tag || "", cat: s.cat || "all", why: String(s.why || "").slice(0, 175) }); });
    const compactBooks = [];
    const gotBooks = rawGet("tsb_ab_got", {}) || {};
    Object.keys(gotBooks).slice(-120).forEach((k) => { const r = gotBooks[k] || {}; if (r.id) compactBooks.push({ key: k, id: r.id, title: r.title || "", author: r.author || "", desc: String(r.desc || "").slice(0, 220), lang: r.lang || "en", discovered: true }); });
    return { saved_episodes: rawGet("tsb_ep_saved", []), audio_positions: prefixedPositions("tsb_audio_pos_"), tts_positions: prefixedPositions("tsb_tts_pos_"), last: rawGet("tsb_audio_last", null), tts_session: rawGet("tsb_tts_session", null), shelf_shows: compactShows, shelf_books: compactBooks, listen_taste: rawGet("tsb_listen_taste", null), show_taste: rawGet("tsb_show_taste", null) };
  }
  function mergePositions(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((k) => { const r = out[k], l = b[k]; if (!r || +((l && l.at) || 0) >= +((r && r.at) || 0)) out[k] = l; });
    return out;
  }
  function mergeListen(local, remote) {
    local = local || {}; remote = remote || {};
    function unionRecs(a, b, idOf) {
      const seen = {}, out = [];
      [].concat(Array.isArray(b) ? b : [], Array.isArray(a) ? a : []).forEach((x) => { if (!x) return; const k = idOf(x); if (!k || seen[k]) return; seen[k] = 1; out.push(x); });
      return out;
    }
    function mergeTaste(a, b) {
      if (!a) return b || null;
      if (!b) return a;
      const out = { terms: {}, hosts: {}, cats: {}, plays: Math.max(+(a.plays || 0), +(b.plays || 0)), at: Math.max(+(a.at || 0), +(b.at || 0)) };
      ["terms", "hosts", "cats"].forEach((bag) => { Object.keys(b[bag] || {}).forEach((k) => { out[bag][k] = +((b[bag] || {})[k] || 0); }); Object.keys(a[bag] || {}).forEach((k) => { out[bag][k] = Math.max(out[bag][k] || 0, +((a[bag] || {})[k] || 0)); }); });
      return out;
    }
    return {
      saved_episodes: union(remote.saved_episodes, local.saved_episodes),
      audio_positions: mergePositions(remote.audio_positions, local.audio_positions),
      tts_positions: mergePositions(remote.tts_positions, local.tts_positions),
      last: local.last || remote.last || null,
      tts_session: local.tts_session || remote.tts_session || null,
      shelf_shows: unionRecs(local.shelf_shows, remote.shelf_shows, (x) => x.id).slice(-60),
      shelf_books: unionRecs(local.shelf_books, remote.shelf_books, (x) => x.key || x.id).slice(-120),
      listen_taste: mergeTaste(local.listen_taste, remote.listen_taste),
      show_taste: local.show_taste || remote.show_taste || null
    };
  }
  function mergeMapArrays(a, b) {
    const out = Object.assign({}, a || {}); Object.keys(b || {}).forEach((k) => { out[k] = union(out[k], b[k]).map(Number).filter((n) => Number.isFinite(n)).sort((x, y) => x - y); }); return out;
  }
  function mergeHighlights(a, b) {
    const out = Object.assign({}, a || {}); Object.keys(b || {}).forEach((k) => { const seen = {}; out[k] = [].concat(out[k] || [], b[k] || []).filter((x) => { const id = String((x && (x.ts || x.text)) || ""); if (seen[id]) return false; seen[id] = 1; return true; }).slice(-200); }); return out;
  }
  function unionBy(a, b, keyFn) {
    const seen = {}, out = [];
    [].concat(Array.isArray(b) ? b : [], Array.isArray(a) ? a : []).forEach((x) => {
      if (!x) return; const k = keyFn(x); if (seen[k]) return; seen[k] = 1; out.push(x);
    });
    return out;
  }
  /* v418: served history merges as a union of days. Each side keeps,
     per kind and item, the most recent day it was served, so two
     devices never re-show each other what the other already saw. */
  function mergeServed(a, b) {
    const out = {};
    [b, a].forEach((m) => { Object.keys(m || {}).forEach((kind) => { out[kind] = out[kind] || {}; Object.keys(m[kind] || {}).forEach((k) => { const d = +(m[kind][k] || 0); if (!(out[kind][k] >= d)) out[kind][k] = d; }); }); });
    Object.keys(out).forEach((kind) => { Object.keys(out[kind]).sort((x, y) => out[kind][y] - out[kind][x]).slice(400).forEach((k) => { delete out[kind][k]; }); });
    return out;
  }
  function mergeMinLog(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((d) => { out[d] = Math.max(Number(out[d] || 0), Number(b[d] || 0)); });
    return out;
  }
  /* v434: day activity (pages, listen seconds, books) merges day by day,
     taking the larger value per field, so two devices on one account add up
     without double counting the same synced day. */
  function mergeDayActs(a, b) {
    const out = {};
    [a || {}, b || {}].forEach((m) => {
      Object.keys(m || {}).forEach((day) => {
        const y = m[day];
        if (!y || typeof y !== "object") return;
        const x = out[day] || {};
        const books = Object.assign({}, x.b || {});
        Object.keys(y.b || {}).forEach((id) => { books[id] = Math.max(Number(books[id] || 0), Number(y.b[id] || 0)); });
        out[day] = { p: Math.max(Number(x.p || 0), Number(y.p || 0)), l: Math.max(Number(x.l || 0), Number(y.l || 0)), b: books };
      });
    });
    return out;
  }
  function hasJourney(j) { return !!(j && Object.keys(j).some((k) => { const v = j[k]; return Array.isArray(v) ? v.length : v !== null && v !== undefined && v !== ""; })); }
  function mergeReadingState(local, remote) {
    remote = remote && typeof remote === "object" ? remote : {}; const newerRemote = +(remote.updated_at || 0) > +(local.updated_at || 0);
    const out = Object.assign({}, local);
    /* Lesson progress, plans, days and highlights are append-only in the
       app (nothing un-ticks a lesson), so they merge as monotonic unions:
       an empty new device can never erase them.
       Bookmarks and finished books are different: both have a real toggle,
       so a union would resurrect every deliberate removal on the other
       device. Those two follow the newer side wholesale (v415). The first
       sync from a brand new device still inherits the cloud copy, because
       an empty local list only wins when it is genuinely the newer edit. */
    out.progress = mergeMapArrays(remote.progress, local.progress);
    out.bookmarks = newerRemote ? (Array.isArray(remote.bookmarks) ? remote.bookmarks.slice() : []) : union([], local.bookmarks);
    out.read_books = newerRemote ? (Array.isArray(remote.read_books) ? remote.read_books.slice() : []) : union([], local.read_books);
    out.days = union(remote.days, local.days).sort().slice(-400); out.plans = mergeMapArrays(remote.plans, local.plans); out.highlights = mergeHighlights(remote.highlights, local.highlights);
    const rs = remote.streak || null, ls = local.streak || null; out.streak = !ls ? rs : !rs ? ls : (String(rs.last || "") > String(ls.last || "") || (rs.last === ls.last && +(rs.count || 0) > +(ls.count || 0)) ? rs : ls);
    const localJourney = local.journey || {}, remoteJourney = remote.journey || {};
    out.birthday = local.birthday || remote.birthday || "";
    /* A newly opened device has blank choices. It must inherit the reader's
       cloud journey even if its local clock is newer than the saved row. */
    out.journey = !hasJourney(localJourney) && hasJourney(remoteJourney) ? remoteJourney : !hasJourney(remoteJourney) ? localJourney : (newerRemote ? remoteJourney : localJourney);
    /* v353: minutes, the taste log and kids stars merge as unions,
       never last-writer-wins. Reading five minutes on the phone
       and ten on the laptop has to add up to fifteen on both. */
    out.journey = Object.assign({}, out.journey);
    /* v434: a device with only local reading time must never wipe the
       account's name, picture, interests or shelves. Any field that is
       empty on the winning side takes the other side's value. */
    const otherJourney = newerRemote ? localJourney : remoteJourney;
    Object.keys(otherJourney || {}).forEach((k) => {
      const cur = out.journey[k], oth = otherJourney[k];
      const empty = cur === null || cur === undefined || cur === "" || (Array.isArray(cur) && !cur.length);
      const has = oth !== null && oth !== undefined && oth !== "" && (!Array.isArray(oth) || oth.length > 0);
      if (empty && has) out.journey[k] = oth;
    });
    ["tsb_reader_name", "tsb_avatar_url"].forEach((k) => {
      const v = out.journey[k] == null ? "" : String(out.journey[k]).replace(/^"|"$/g, "").trim();
      out.journey[k] = v || null;
    });
    out.journey.tsb_min_log = mergeMinLog(localJourney.tsb_min_log, remoteJourney.tsb_min_log);
    out.journey.tsb_day_acts = mergeDayActs(localJourney.tsb_day_acts, remoteJourney.tsb_day_acts);
    ["tsb_taste_events"].forEach((k) => {
      out.journey[k] = unionBy(localJourney[k], remoteJourney[k], (x) => String((x && (x.i || x.t || "")) + "|" + (x && (x.d || x.v || "")))).slice(-300);
    });
    out.journey.tsb_kids_stars = Object.assign({}, (remoteJourney.tsb_kids_stars || {}), (localJourney.tsb_kids_stars || {}));
    out.journey.tsb_served = mergeServed(localJourney.tsb_served, remoteJourney.tsb_served);
    out.journey.tsb_notes_v1 = localJourney.tsb_notes_v1 || remoteJourney.tsb_notes_v1 || null;
    out.last_book = !local.last_book ? (remote.last_book || "") : !remote.last_book ? local.last_book : (newerRemote ? remote.last_book : local.last_book);
    out.reader_positions = Object.assign({}, remote.reader_positions || {}); Object.keys(local.reader_positions || {}).forEach((id) => { const r = out.reader_positions[id], l = local.reader_positions[id]; if (!r || +(l.updated_at || 0) >= +(r.updated_at || 0)) out.reader_positions[id] = l; });
    out.listen = mergeListen(local.listen, remote.listen);
    /* v419: the notification read ledger travels with the account (last
       30 days), so a notification opened on one device can never rise
       again as unread on another. Union merge: a read anywhere is a
       read everywhere. */
    out.notif_read = Object.assign({}, remote.notif_read || {}, local.notif_read || {});
    out.updated_at = Date.now(); return out;
  }
  function applyReadingState(st) {
    if (!st || typeof st !== "object") return;
    lsSet(PROGRESS_KEY, st.progress || {}); lsSet(MARKS_KEY, st.bookmarks || []); rawSet("tsb_read_books", st.read_books || []); rawSet("tsb_plans", st.plans || {}); rawSet("tsb_days", st.days || []); rawSet("tsb_highlights_v1", st.highlights || {});
    if (st.streak) rawSet("tsb_streak", st.streak); if (st.birthday) rawSet("tsb_birthday", st.birthday); if (st.last_book) rawSet("tsb_last_book", st.last_book); if (st.journey && st.journey.tsb_pack) rawSet("tsb_pack", st.journey.tsb_pack);
    Object.keys(st.journey || {}).forEach((k) => {
      if (STATE_KEYS.indexOf(k) < 0 || st.journey[k] === null || st.journey[k] === undefined) return;
      /* v432: minutes must merge, never overwrite. A late cloud sync used to
         replace today's live minutes with an older copy, so time tracking
         looked broken. Take the larger value per day. */
      if (k === "tsb_min_log") { rawSet(k, mergeMinLog(rawGet(k, {}) || {}, st.journey[k] || {})); return; }
      if (k === "tsb_day_acts") { rawSet(k, mergeDayActs(rawGet(k, {}) || {}, st.journey[k] || {})); return; }
      /* v434: the picture is stored as a plain URL string on every device
         (avatar.js expects it plain). A JSON-encoded value broke the <img>. */
      if (k === "tsb_avatar_url") {
        const av = String(st.journey[k] == null ? "" : st.journey[k]).replace(/^"|"$/g, "").trim();
        if (!av) return;
        try { if (window.TSB_AVA && typeof window.TSB_AVA.applyRemote === "function") window.TSB_AVA.applyRemote(av); else localStorage.setItem(k, av); } catch (eAv2) {}
        return;
      }
      rawSet(k, st.journey[k]);
    });
    try { if (window.TSB_AVA && window.TSB_AVA.paint) window.TSB_AVA.paint(); } catch (eAv) {}
    Object.keys(st.reader_positions || {}).forEach((id) => { const p = st.reader_positions[id] || {}; if (Number.isFinite(+p.page)) { try { localStorage.setItem("tsb_reader_pos_" + id, String(+p.page)); rawSet("tsb_reader_pos_updated_" + id, +(p.updated_at || Date.now())); } catch (e) {} } });
    if (st.listen) {
      if (Array.isArray(st.listen.saved_episodes)) rawSet("tsb_ep_saved", st.listen.saved_episodes);
      Object.keys(st.listen.audio_positions || {}).forEach((k) => { rawSet("tsb_audio_pos_" + k, st.listen.audio_positions[k]); });
      Object.keys(st.listen.tts_positions || {}).forEach((k) => { rawSet("tsb_tts_pos_" + k, st.listen.tts_positions[k]); });
      if (st.listen.last && !rawGet("tsb_audio_last", null)) rawSet("tsb_audio_last", st.listen.last);
      if (st.listen.tts_session && !rawGet("tsb_tts_session", null)) rawSet("tsb_tts_session", st.listen.tts_session);
      /* v409: put the travelled shelf back where the room reads it,
         then let the discovery modules adopt it into the live lists */
      if (Array.isArray(st.listen.shelf_shows) && st.listen.shelf_shows.length) {
        const curS = rawGet("tsb_show_got", {}) || {};
        st.listen.shelf_shows.forEach((s) => { if (s && s.id && !curS[s.id]) curS[s.id] = s; });
        rawSet("tsb_show_got", curS);
      }
      if (Array.isArray(st.listen.shelf_books) && st.listen.shelf_books.length) {
        const curB = rawGet("tsb_ab_got", {}) || {};
        st.listen.shelf_books.forEach((r) => { if (r && r.key && !curB[r.key]) curB[r.key] = r; });
        rawSet("tsb_ab_got", curB);
      }
      if (st.listen.listen_taste && !rawGet("tsb_listen_taste", null)) rawSet("tsb_listen_taste", st.listen.listen_taste);
      if (st.listen.show_taste && !rawGet("tsb_show_taste", null)) rawSet("tsb_show_taste", st.listen.show_taste);
      try { if (window.TSB_SHOWMORE && TSB_SHOWMORE.boot) TSB_SHOWMORE.boot(); } catch (e) {}
      try { if (window.TSB_ABMORE && TSB_ABMORE.boot) TSB_ABMORE.boot(); } catch (e) {}
    }
    if (st.notif_read) {
      const curN = rawGet("tsb_notif_read", {}) || {}; let dirtyN = false;
      Object.keys(st.notif_read).forEach((k) => { if (!curN[k] || +st.notif_read[k] > +curN[k]) { curN[k] = st.notif_read[k]; dirtyN = true; } });
      if (dirtyN) rawSet("tsb_notif_read", curN);
    }
    rawSet("tsb_reading_state_updated_at", +(st.updated_at || Date.now()));
    try { window.dispatchEvent(new CustomEvent("tsb:reading-state")); window.dispatchEvent(new CustomEvent("tsb:sync")); } catch (e) {}
  }
  async function pullReadingState() {
    const tok = await ensureToken(); if (!tok || !TABLE_STATE) return null;
    const res = await fetch(TABLE_STATE + "?select=state,updated_at&user_id=eq." + encodeURIComponent(session.user.id), { headers: authHeaders({ "Authorization": "Bearer " + tok }) });
    if (res.status === 404) return null; if (!res.ok) throw new Error("reading state pull " + res.status); const rows = await res.json(); if (!rows || !rows[0]) return null; const st = rows[0].state || {}; st.updated_at = Date.parse(rows[0].updated_at || "") || st.updated_at || 0; return st;
  }
  async function pushReadingState(st) {
    const tok = await ensureToken(); if (!tok || !TABLE_STATE) return false;
    const res = await fetch(TABLE_STATE + "?on_conflict=user_id", { method: "POST", headers: authHeaders({ "Authorization": "Bearer " + tok, "Prefer": "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify({ user_id: session.user.id, state: st, updated_at: new Date().toISOString() }) });
    if (!res.ok) throw new Error("reading state push " + res.status); return true;
  }
  /* v434: one sync at a time. Two overlapping syncs on a fresh device used
     to snapshot the same half-empty local state twice; the second push could
     then overwrite the cloud choices it had just received. Queued calls run
     one after another, so every snapshot sees the previous result. */
  let stateSyncChain = Promise.resolve();
  function syncReadingState() {
    stateSyncChain = stateSyncChain.catch(() => {}).then(async () => {
      if (!ENABLED || !user()) return { ok: false, reason: "no-user" };
      try { const local = stateSnapshot(), remote = await pullReadingState(), merged = mergeReadingState(local, remote); applyReadingState(merged); await pushReadingState(merged); return { ok: true }; } catch (e) { console.warn("TSB reading state sync failed:", e); return { ok: false, reason: "error" }; }
    });
    return stateSyncChain;
  }
  let stateTimer = null;
  function queueStateSync() { if (!ENABLED || !user()) return; rawSet("tsb_reading_state_updated_at", Date.now()); clearTimeout(stateTimer); stateTimer = setTimeout(() => { syncReadingState(); }, 1400); }
  function trackReadingState() { queueSync(); queueStateSync(); }

  /* ---------------- "Save your progress?" modal ---------------- */
  function injectStyles() {
    if (document.getElementById("tsb-auth-style")) return;
    const st = document.createElement("style");
    st.id = "tsb-auth-style";
    st.textContent = `
      #tsb-auth-slot{margin-top:14px;text-align:center}
      .tsb-auth-chip{display:inline-flex;align-items:center;gap:8px;border:var(--bw) solid var(--edge);background:#fffdf5;box-shadow:var(--sh-2);padding:8px 16px;font-family:"Archivo Black",sans-serif;font-size:12px;letter-spacing:.5px;cursor:pointer;color:#111;text-decoration:none}
      .tsb-auth-chip:hover{transform:translate(-1px,-1px);box-shadow:var(--sh-3)}
      .tsb-auth-chip--in{background:#00c48c;color:#111}
      .tsb-auth-chip--out{background:#fff;color:#111;border:var(--bw) solid var(--edge);box-shadow:var(--sh-2);gap:8px;padding:10px 18px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;align-items:center;justify-content:center;text-decoration:none;display:inline-flex}
      .tsb-auth-chip--out svg{flex:none}
      .tsb-auth-chip--out:hover{transform:translate(-1px,-1px);box-shadow:var(--sh-3)}
      /* ---- navbar user chip / login button ---- */
      .tsb-navuser{display:inline-flex;align-items:center;gap:7px;border:var(--bw) solid var(--edge);font-family:"Space Grotesk",sans-serif;font-weight:700;font-size:12px;letter-spacing:1px;text-transform:uppercase;padding:9px 14px;cursor:pointer;text-decoration:none;line-height:1;transition:transform .12s ease, box-shadow .12s ease;color:#111}
      .tsb-navuser:hover{transform:translate(-1px,-1px)}
      .tsb-navuser--login{background:var(--blue);box-shadow:var(--sh-2)}
      .tsb-navuser--login:hover{box-shadow:var(--sh-3)}
      .tsb-navuser--in{background:var(--paper);color:var(--ink);text-transform:none;letter-spacing:0;font-size:12px;font-weight:600;padding:7px 12px;box-shadow:var(--sh-2)}
      .tsb-navuser--in:hover{box-shadow:var(--sh-3)}
      .tsb-navuser__dot{width:8px;height:8px;border-radius:50%;background:var(--green);border:var(--bw) solid var(--edge);flex:none;animation:tsbDotPulse 2.2s ease-in-out infinite}
      @keyframes tsbDotPulse{0%,100%{opacity:1}50%{opacity:.35}}
      .tsb-auth-toast--welcome{background:#ffc800;color:#111;border-color:var(--ink);box-shadow:var(--sh-3)}
      .tsb-auth-ov{position:fixed;inset:0;background:rgba(17,17,17,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px;animation:tsbAuthFade .25s ease}
      .tsb-auth-box{background:#fffdf5;border:var(--bw) solid var(--edge);box-shadow:var(--sh-y);max-width:400px;width:100%;padding:26px 22px;text-align:center;position:relative;animation:tsbAuthPop .3s cubic-bezier(.16, 1, .3, 1)}
      .tsb-auth-x{position:absolute;top:10px;right:12px;border:var(--bw) solid var(--edge);background:#fffdf5;width:32px;height:32px;cursor:pointer;font-weight:700}
      .tsb-auth-box h3{font-family:"Archivo Black",sans-serif;font-size:21px;margin:6px 0 8px}
      .tsb-auth-box p{font-size:14px;line-height:1.55;color:#333;margin:0 0 16px}
      .tsb-auth-g{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:var(--bw) solid var(--edge);background:#fff;box-shadow:var(--sh-2);padding:12px 16px;font-family:"Archivo Black",sans-serif;font-size:14px;cursor:pointer;color:#111;margin-bottom:10px}
      .tsb-auth-g:hover{transform:translate(-1px,-1px);box-shadow:var(--sh-3)}
      .tsb-auth-g img{width:20px;height:20px}
      .tsb-auth-later{background:none;border:none;text-decoration:underline;cursor:pointer;font-size:12.5px;color:#666;padding:6px}
      .tsb-auth-chips{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:12px}
      .tsb-auth-chips span{font-size:10.5px;font-weight:700;letter-spacing:.4px;border:var(--bw) solid var(--edge);padding:4px 8px;background:#ffc800}
      .tsb-auth-chips span:nth-child(2){background:#ff90e8}
      .tsb-auth-chips span:nth-child(3){background:#00c48c}
      .tsb-auth-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:10000;background:#111;color:#ffc800;border:3px solid #00c48c;box-shadow:var(--sh-3);padding:12px 22px;font-family:"Archivo Black",sans-serif;font-size:13px;letter-spacing:.5px;animation:tsbAuthFade .3s ease}
      @keyframes tsbAuthFade{from{opacity:0}to{opacity:1}}
      @keyframes tsbAuthPop{from{transform:scale(.85);opacity:0}to{transform:scale(1);opacity:1}}
    `;
    document.head.appendChild(st);
  }

  function toast(msg, variant) {
    try { document.querySelectorAll(".tsb-auth-toast").forEach((t) => t.remove()); } catch (e) {}
    const t = document.createElement("div");
    t.className = "tsb-auth-toast" + (variant === "welcome" ? " tsb-auth-toast--welcome" : "");
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  function showSaveModal() {
    if (!ENABLED || user()) return;
    try { if (lsGet(OFFER_KEY, false)) return; } catch (e) {}
    injectStyles();
    const ov = document.createElement("div");
    ov.className = "tsb-auth-ov";
    ov.innerHTML = `
      <div class="tsb-auth-box" role="dialog" aria-label="Save your progress">
        <button class="tsb-auth-x" aria-label="Close">✕</button>
        <div style="font-size:44px">🔥</div>
        <h3>2 BOOKS DOWN!</h3>
        <p>Read on one device, finish on another? <b>Save your progress</b>, bookmarks, lessons and streaks, all synced. One tap.</p>
        <div class="tsb-auth-chips"><span>📱 DEVICE SYNC</span><span>❤️ BOOKMARKS</span><span>🛡️ SAFE</span></div>
        <button class="tsb-auth-g" id="tsbAuthGoogle">
          <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
          LOG IN WITH GOOGLE
        </button>
        <button class="tsb-auth-later" id="tsbAuthLater">Maybe later</button>
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector(".tsb-auth-x").addEventListener("click", () => ov.remove());
    ov.querySelector("#tsbAuthLater").addEventListener("click", () => { lsSet(OFFER_KEY, true); ov.remove(); });
    ov.querySelector("#tsbAuthGoogle").addEventListener("click", () => { lsSet(OFFER_KEY, true); signIn("google"); });
  }

  /* count completed books (called by book.js on BOOK COMPLETE) */
  function onBookComplete(bookId) {
    if (!ENABLED) return;
    if (user()) { queueSync(); return; }
    let done = lsGet(DONE_KEY, []);
    if (!done.includes(bookId)) {
      done.push(bookId);
      lsSet(DONE_KEY, done);
    }
    if (done.length === 2) showSaveModal();
  }

  /* track any read/bookmark change for debounced cloud sync */
  function track() { if (ENABLED) trackReadingState(); }

  /* ---------------- display name (editable override) ---------------- */
  function displayName() {
    const u = user();
    if (!u) return "";
    const over = lsGet("tsb_display_name", "");
    if (over) return over;
    return (u.user_metadata && (u.user_metadata.name || u.user_metadata.full_name || u.user_metadata.user_name)) ||
           (u.email || "").split("@")[0] || "Reader";
  }
  function setDisplayName(nm) {
    nm = String(nm || "").trim().slice(0, 24);
    if (nm) lsSet("tsb_display_name", nm);
    renderNav(); renderChip();
    return nm;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------------- navbar login button / user chip (top-right slot) ---------------- */
  var GOOGLE_G = '<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  function renderNav() {
    const anchors = document.querySelectorAll("[data-nav-auth]");
    const chipSlot = document.getElementById("tsb-nav-auth");
    if (!anchors.length && !chipSlot) return;
    injectStyles();
    const u = user();
    /* flag on <html> so CSS can position the chip correctly on mobile */
    try { document.documentElement.classList.toggle("tsb-logged-in", !!u); } catch (e) {}
    /* legacy anchors (if any) are always hidden, login lives in the slot now */
    anchors.forEach((a) => { a.style.display = "none"; });
    /* top-right account slot: LOG IN button (out) or 👋 chip (in) */
    if (chipSlot) {
      if (u) {
        const nm = displayName();
        const first = nm.split(" ")[0].slice(0, 12);
        chipSlot.innerHTML = '<span class="tsb-navchip tsb-navchip--static" title="Signed in as ' + escapeHtml(nm) + '">👋 ' + escapeHtml(first) + '<i class="tsb-navuser__dot" aria-hidden="true"></i></span>';
      } else if (!/login\.html/.test(location.pathname)) {
        chipSlot.innerHTML = '<a class="tsb-loginbtn" href="login.html" title="Save your progress across devices">' + GOOGLE_G + '<span>LOG IN</span></a>';
        const btn = chipSlot.querySelector(".tsb-loginbtn");
        if (btn) btn.addEventListener("click", function () {
          try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search); } catch (e) {}
        });
      } else {
        chipSlot.innerHTML = "";
      }
    }
  }

  /* remember current page when user clicks a nav LOGIN link */
  function attachNavHandlers() {
    document.querySelectorAll("[data-nav-auth]").forEach((a) => {
      a.addEventListener("click", () => {
        if (!/login\.html/.test(location.pathname)) {
          try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search); } catch (e) {}
        }
      });
    });
  }

  /* ---------------- logout with confirmation ---------------- */
  function confirmLogout() {
    injectStyles();
    const ov = document.createElement("div");
    ov.className = "tsb-auth-ov";
    ov.innerHTML = `
      <div class="tsb-auth-box" role="alertdialog" aria-label="Log out?">
        <button class="tsb-auth-x" aria-label="Close">✕</button>
        <div style="font-size:40px">🚪</div>
        <h3>LOG OUT?</h3>
        <p>Are you sure you want to log out? Your progress stays <b>safe</b>, just log back in with Google anytime.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="tsb-auth-g" id="tsbLogoutYes" style="background:#D23A3A;color:#fff;margin-bottom:0">YES, LOG OUT</button>
          <button class="tsb-auth-g" id="tsbLogoutNo" style="background:#fffdf5;color:#111;margin-bottom:0">CANCEL</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.querySelector(".tsb-auth-x").addEventListener("click", close);
    ov.querySelector("#tsbLogoutNo").addEventListener("click", close);
    ov.querySelector("#tsbLogoutYes").addEventListener("click", () => {
      close();
      signOut();
      renderChip();
      renderNav();
    });
  }

  /* ---------------- footer chip ---------------- */
  function renderChip() {
    const slot = document.getElementById("tsb-auth-slot");
    if (!slot) return;
    injectStyles();
    const u = user();
    if (u) {
      const nm = displayName();
      slot.innerHTML = `<button class="tsb-auth-chip tsb-auth-chip--in" id="tsbAuthChip" title="Progress synced across devices">👋 ${escapeHtml(nm.split(" ")[0])} · SYNCED ✅</button>
        <button class="tsb-auth-chip" id="tsbAuthOut" style="margin-left:8px;background:#D23A3A;color:#fff">LOGOUT</button>`;
      slot.querySelector("#tsbAuthOut").addEventListener("click", confirmLogout);
    } else {
      slot.innerHTML = `<a class="tsb-auth-chip tsb-auth-chip--out" href="login.html" id="tsbAuthChip">${GOOGLE_G} LOG IN, SAVE PROGRESS</a>`;
      slot.querySelector("#tsbAuthChip").addEventListener("click", () => {
        try { sessionStorage.setItem("tsb_auth_return", location.pathname + location.search); } catch (e) {}
      });
    }
  }

  /* ---------------- returning-user welcome ("Welcome back") ---------------- */
  function visitDay() { try { return new Date().toISOString().slice(0, 10); } catch (e) { return ""; } }
  function trackVisit() {
    if (!user()) return 0;
    const today = visitDay();
    if (!today) return 0;
    let v = lsGet("tsb_auth_visits", { d: "", n: 0 });
    if (v.d !== today) { v = { d: today, n: (v.n || 0) + 1 }; lsSet("tsb_auth_visits", v); }
    return v.n;
  }
  function welcomeBack() {
    if (!user()) return;
    const n = trackVisit();
    if (n < 2) return; // only returning users (2nd+ distinct day)
    // (toast removed, no more black popups)
  }

  /* ---------------- boot ---------------- */
  /* ---- common post-login steps (GIS popup or redirect callback) ---- */
  function afterLogin(showToastMsg) {
    /* v406: swap the live keys to this account before any sync runs,
       so nothing from the previous person on this device can merge
       upward into this account. */
    try { const u = user(); if (u && u.id) switchAccount(u.id); } catch (e) {}
    try { syncAvatarFromSession(); } catch (eA) {}
    /* v433: a reader who already has a name keeps their setup. A brand new
       account still goes through the short setup, where the name is required. */
    try {
      var _nm = (localStorage.getItem("tsb_reader_name") || "").replace(/^"|"$/g, "").trim();
      if (_nm && _nm !== "Guest Reader") localStorage.setItem("tsb_onboarded", JSON.stringify(true));
    } catch (e) {}
    try { sessionStorage.removeItem("tsb_onboarded_pending"); } catch (e2) {}
    renderNav();
    renderChip();
    try { window.dispatchEvent(new CustomEvent("tsb:loggedin")); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("tsb:auth")); } catch (e) {}
    if (showToastMsg) {
      setTimeout(() => {
        syncProgress().then(() => syncReadingState()).catch(() => {});
      }, 200);
    } else {
      syncProgress().then(() => syncReadingState()).catch(() => {});
    }
  }

  /* ============================================================
     📱 PREMIUM SIGN-IN SHEET (v2), the "YOU" bottom sheet.
     Opens from the action bar's You tab when signed out.
     Same Google flow, zero new dependencies.
     ============================================================ */
  var sheetRoot = null;
  function buildSheet() {
    if (sheetRoot) return sheetRoot;
    sheetRoot = document.createElement("div");
    sheetRoot.className = "tsb-sheetwrap";
    sheetRoot.setAttribute("aria-hidden", "true");
    sheetRoot.innerHTML =
      '<div class="tsb-sheetveil" data-sheet-close></div>' +
      '<div class="tsb-sheet" role="dialog" aria-modal="true" aria-label="Sign in to TheSmallBook">' +
        '<div class="tsb-sheet__grip" aria-hidden="true"></div>' +
        '<div class="tsb-sheet__head">' +
          '<span class="tsb-sheet__title">YOU</span>' +
          '<button class="tsb-sheet__x" data-sheet-close aria-label="Close">✕</button>' +
        "</div>" +
        '<div class="tsb-sheet__wave" aria-hidden="true">👋</div>' +
        '<h2 class="tsb-sheet__h">Your shelf, everywhere</h2>' +
        '<p class="tsb-sheet__s">Sign in to keep what you read, and to start posting.</p>' +
        '<div class="tsb-sheet__perk"><span>📚</span> Progress and shelf on every device</div>' +
        '<div class="tsb-sheet__perk"><span>🔥</span> Streaks and badges that actually save</div>' +
        '<div class="tsb-sheet__perk"><span>✍️</span> Post under your own name</div>' +
        '<button class="tsb-sheet__google" data-sheet-google>Continue with Google</button>' +
        '<a class="tsb-sheet__mail" href="login.html#signin">✉️&nbsp; Sign in with email, @name or a code</a>' +
        '<p class="tsb-sheet__fine">No card. One tap.</p>' +
      "</div>";
    document.body.appendChild(sheetRoot);
    sheetRoot.addEventListener("click", function (e) {
      if (e.target.closest("[data-sheet-close]")) closeSheet();
      if (e.target.closest("[data-sheet-google]")) {
        if (ENABLED) signIn("google");
        else location.href = "login.html";
      }
    });
    return sheetRoot;
  }
  function openSheet() {
    buildSheet();
    sheetRoot.setAttribute("aria-hidden", "false");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { sheetRoot.classList.add("tsb-sheetwrap--on"); });
    });
  }
  function closeSheet() {
    if (!sheetRoot) return;
    sheetRoot.classList.remove("tsb-sheetwrap--on");
    sheetRoot.setAttribute("aria-hidden", "true");
  }

  async function boot() {
    try {
      if (!ENABLED) {
        /* sheet still works without cloud keys, Google button falls
           through to the sign-in page, which explains the setup */
        window.TSB_AUTH = { enabled: false, user: () => null, openSheet, closeSheet, token: async () => "", displayName: () => "", setDisplayName: () => {} };
        return;
      }
      /* v406: before anything reads the shelf, make sure the live keys
         belong to whoever is signed in on this device. */
      try { reconcileAccount(); } catch (e) {}
      const didCallback = await handleCallback();
      const didFragment = didCallback ? false : await handleFragmentSession();
      if ((didCallback || didFragment) && user()) {
        // update UI IMMEDIATELY, never make the user wait on network sync
        afterLogin(true);
      }
      if (user() && session.expires_at && now() >= session.expires_at - 90) await refreshSession();
      // A returning session must pull before the page paints its shelf.
      if (user()) { try { syncAvatarFromSession(); } catch (eAv) {} syncProgress().then(() => syncReadingState()).catch(() => {}); }
      /* v432: another tab signing in or out must wake this tab too */
      try { window.addEventListener("storage", (ev) => { if (ev && ev.key === AUTH_KEY) { try { session = JSON.parse(ev.newValue || "null"); } catch (eS) { session = null; } try { window.dispatchEvent(new CustomEvent("tsb:auth")); } catch (eT) {} renderNav(); renderChip(); } }); } catch (eL) {}
      finishGate();
      renderNav();
      renderChip();
      attachNavHandlers();
      welcomeBack();
      try { window.addEventListener("tsb:sync", () => { renderChip(); renderNav(); }); } catch (e) {}
      try { window.addEventListener("tsb:auth", () => { renderChip(); renderNav(); }); } catch (e) {}
      try { window.addEventListener("tsb:reading-change", () => { queueStateSync(); }); } catch (e) {}
      /* v434: a new profile picture is account work too, so push it. */
      try { window.addEventListener("tsb-avatar", () => { if (ENABLED && user()) queueStateSync(); }); } catch (e) {}
      window.TSB_AUTH = {
        enabled: true,
        user,
        signIn,
        signOut,
        confirmLogout,
        displayName,
        setDisplayName,
        syncProgress,
        queueSync,
        syncReadingState,
        switchAccount,
        reconcileAccount,
        queueStateSync,
        track,
        onBookComplete,
        renderNav,
        clientId: GCLIENT,
        openSheet,
        closeSheet,
        token: () => ensureToken(),
        signUpEmail, signInEmail, signInId, sendReset, authCooldown, usernameFree, setPassword,
        needsFinish, finishGoogleAccount, skipFinish,
        requestLoginCode, resendSignupCode, verifyLoginCode, verifySignupCode, verifyRecoveryCode,
        setMyUsername, gateStatus, emailForUsername,
        get handleLookupDown() { return handleLookupDown; },
        displayName,
        setDisplayName,
        me: user,
        visits: () => (user() ? lsGet("tsb_auth_visits", { d: "", n: 0 }).n : 0)
      };
      try { window.dispatchEvent(new CustomEvent("tsb:auth")); } catch (e) {}
    } catch (e) {
      console.warn("TSB boot error:", e);
      // never leave the app without TSB_AUTH, degrade gracefully
      window.TSB_AUTH = window.TSB_AUTH || { enabled: !!ENABLED, user, signIn, signOut, confirmLogout, displayName, setDisplayName, syncProgress, queueSync, syncReadingState, queueStateSync, track, onBookComplete, renderNav, clientId: GCLIENT, openSheet, closeSheet, token: () => ensureToken(), otpGate, otpClear, signUpEmail, signInEmail, signInId, sendReset, authCooldown, usernameFree, setPassword, needsFinish, finishGoogleAccount, skipFinish, requestLoginCode, resendSignupCode, verifyLoginCode, verifySignupCode, verifyRecoveryCode, setMyUsername, gateStatus };
      try { window.dispatchEvent(new CustomEvent("tsb:auth")); } catch (e) {}
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
