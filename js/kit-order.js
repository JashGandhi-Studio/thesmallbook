/* ============================================================
   v423 · CASE FILE KIT — CHECKOUT (kit.html)
   Locked pricing (js/config.js → TSB_CONFIG.KIT): Android ₹129 /
   iPhone ₹159 within 5 km, +₹30 (5–10 km), +₹60 (>10 km).
   ₹99 first-order price ONLY via a referral/coupon code handed out
   outside the app; codes are checked as SHA-256 hashes, never in
   plain text. COD or UPI (5-minute window), delivery 5–10 days,
   cancel within 24 hours, one live order per buyer.
   Every order: unique ID + itemised bill, saved on this device,
   inserted into Supabase kit_orders when reachable, and handed to
   the operator on WhatsApp (the notification that always works).
   ============================================================ */
(function () {
  "use strict";
  var CFG = (window.TSB_CONFIG && window.TSB_CONFIG.KIT) || {};
  var PRICES = CFG.PRICE || { one: { android: 129, iphone: 159 }, two: { android: 199, iphone: 229 } };
  var BANDS = CFG.DISTANCE || [
    { id: "near", label: "Within 5 km", add: 0 },
    { id: "mid", label: "5 to 10 km", add: 30 },
    { id: "far", label: "Beyond 10 km", add: 60 }
  ];
  var FIRST = CFG.FIRST_ORDER_PRICE || 99;
  var CANCEL_MS = (CFG.CANCEL_HOURS || 24) * 3600 * 1000;
  var LS = "tsb_kit_orders";

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var inr = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); };
  var fmtD = function (t) {
    return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  function loadOrders() {
    try { var a = JSON.parse(localStorage.getItem(LS) || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function saveOrders(a) { try { localStorage.setItem(LS, JSON.stringify(a)); } catch (e) {} }
  /* v435: one live order blocks a new one only until the delivery window
     ends (5-10 days). Before this, a placed order locked the form forever:
     after 24 hours the cancel button was gone, so the reader could never
     order again. */
  var HOLD_MS = 10 * 864e5;
  function isLive(o) {
    return !!o && o.status !== "cancelled" && o.status !== "delivered" && (Date.now() - o.ts) < HOLD_MS;
  }
  function activeOrder() {
    var a = loadOrders();
    for (var i = a.length - 1; i >= 0; i--) {
      if (isLive(a[i])) return a[i];
    }
    return null;
  }

  function bandOf(id) { for (var i = 0; i < BANDS.length; i++) if (BANDS[i].id === id) return BANDS[i]; return BANDS[0]; }
  function chosen(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  /* v432: device and distance are detected, not asked. The order fields
     (device, band) stay the same, so the table, bill and WhatsApp keep working. */
  var ORIGIN = CFG.ORIGIN || { lat: 19.076, lng: 72.8777 };
  function detectDevice() {
    var ua = navigator.userAgent || "";
    var touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    return /iPhone|iPad|iPod/i.test(ua) || touchMac ? "iphone" : "android";
  }
  function haversineKm(lat1, lng1, lat2, lng2) {
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  var auto = { device: detectDevice(), band: bandOf("near"), km: null, geo: "pending" };

  function detectLocation() {
    if (!navigator.geolocation) { auto.geo = "none"; paintTotals(); return; }
    var done = false;
    function finish(state, band) {
      if (done) return; done = true;
      auto.geo = state;
      if (band) auto.band = band;
      paintTotals();
    }
    try {
      navigator.geolocation.getCurrentPosition(function (pos) {
        var km = haversineKm(pos.coords.latitude, pos.coords.longitude, ORIGIN.lat, ORIGIN.lng);
        auto.km = km;
        finish("ok", km <= 5 ? bandOf("near") : km <= 10 ? bandOf("mid") : bandOf("far"));
      }, function () { finish("denied"); }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    } catch (e) { finish("none"); }
    setTimeout(function () { finish("timeout"); }, 9000);
  }

  function totals(couponOk) {
    var device = auto.device;
    var band = auto.band;
    /* v431: the price belongs to the kit now - Kit One 129/159,
       Kit Two 199/229; the referral first-order price is still 99 */
    var kitPrices = PRICES[chosenKit()] || PRICES.one || {};
    var base = couponOk ? FIRST : (kitPrices[device] || 129);
    return { device: device, band: band, base: base, delivery: band.add, total: base + band.add, couponOk: !!couponOk };
  }

  /* v430: two kits, one checkout. v432: Kit Two is named on the box,
     Who Killed Loom & Lark? - the evidence inside stays sealed. */
  var KITS = {
    one: { label: "Kit One · Who Killed NovaChai?", short: "KIT ONE" },
    two: { label: "Kit Two · Who Killed Loom & Lark?", short: "KIT TWO" }
  };
  function chosenKit() { return KITS[chosen("kit")] ? chosen("kit") : "one"; }

  var couponOkNow = false;
  function paintTotals() {
    var t = totals(couponOkNow);
    var kit = KITS[chosenKit()];
    t.kit = chosenKit();
    var lines = "";
    lines += "<div><span>Case File Kit · " + esc(kit.label) + " · " + (t.device === "iphone" ? "iPhone" : "Android") + " edition, PDF included" + (t.couponOk ? " (referral first-order price)" : "") + "</span><b>" + inr(t.base) + "</b></div>";
    lines += "<div><span>Delivery · " + esc(t.band.label) + "</span><b>" + (t.delivery ? inr(t.delivery) : "FREE") + "</b></div>";
    var kp = PRICES[chosenKit()] || PRICES.one || {};
    var devEl = $("kAutoDevice");
    if (devEl) devEl.innerHTML = "Edition: <b>" + (t.device === "iphone" ? "iPhone" : "Android") + "</b> detected · " +
      (t.couponOk ? inr(t.base) + " referral price" : inr(kp[t.device] || t.base));
    var distEl = $("kAutoDist");
    if (distEl) {
      if (auto.geo === "ok") distEl.innerHTML = "Delivery: <b>" + esc(t.band.label) + "</b>" +
        (auto.km != null ? " (about " + Math.max(1, Math.round(auto.km)) + " km)" : "") +
        " · " + (t.delivery ? inr(t.delivery) : "FREE");
      else if (auto.geo === "pending") distEl.innerHTML = "Delivery: detecting your distance…";
      else distEl.innerHTML = "Delivery: <b>" + esc(t.band.label) + "</b> · " + (t.delivery ? inr(t.delivery) : "FREE") + " (location not shared)";
    }
    $("kitLines").innerHTML = lines;
    $("kitTotal").textContent = inr(t.total);
    var tag = $("kitTotalTag"); if (tag) tag.textContent = "TOTAL · " + kit.short;
    /* v435: while a live order locks the form, the bar shows that order,
       not the kit currently picked in the form */
    var act = activeOrder();
    if (act) {
      var ak = KITS[act.kit] || KITS.one;
      $("kitTotal").textContent = inr(act.total);
      if (tag) tag.textContent = "ORDERED · " + ak.short;
    }
    return t;
  }

  function sha256hex(text) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve("");
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ("0" + b.toString(16)).slice(-2);
      }).join("");
    }).catch(function () { return ""; });
  }
  function checkCoupon(code) {
    code = String(code || "").trim().toUpperCase();
    if (!code || !CFG.COUPON_SHA256 || !CFG.COUPON_SHA256.length) return Promise.resolve(false);
    return sha256hex(code).then(function (h) { return h && CFG.COUPON_SHA256.indexOf(h) !== -1; });
  }

  function newOrderId(existing) {
    var alpha = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    var d = new Date();
    var yy = String(d.getFullYear()).slice(2) + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
    for (var tries = 0; tries < 12; tries++) {
      var rnd = "";
      for (var i = 0; i < 5; i++) rnd += alpha[Math.floor(Math.random() * alpha.length)];
      var body = "TSBK-" + yy + "-" + rnd;
      var sum = 0; for (var j = 0; j < body.length; j++) sum += body.charCodeAt(j);
      var id = body + alpha[sum % alpha.length];
      if (!existing.some(function (o) { return o.id === id; })) return id;
    }
    return "TSBK-" + yy + "-" + Date.now().toString(36).toUpperCase();
  }

  function supabaseInsert(order) {
    var C = window.TSB_CONFIG || {};
    if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) return Promise.resolve(false);
    return fetch(C.SUPABASE_URL + "/rest/v1/kit_orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": C.SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + C.SUPABASE_ANON_KEY,
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        order_id: order.id, buyer_name: order.name, phone: order.phone,
        address: order.address, pincode: order.pincode, device: order.device,
        band: order.band.id, kit: order.kit || "one",
        base_paise: order.base * 100, delivery_paise: order.delivery * 100,
        total_paise: order.total * 100, coupon_used: !!order.couponOk,
        payment: order.payment, status: order.status
      })
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

  function waText(order, kind) {
    var lines = [
      (kind === "cancel" ? "❌ CANCEL my Kit order" : kind === "help" ? "🛠 HELP with my Kit order (please fix, don't cancel)" : kind === "paid" ? "✅ UPI PAID · PLEASE CONFIRM MY KIT ORDER" : "📦 NEW KIT ORDER") + " · TheSmallBook",
      "Order ID: " + order.id,
      "Name: " + order.name,
      "Phone: " + order.phone,
      "Address: " + order.address + " — " + order.pincode,
      "Kit: " + ((KITS[order.kit] || KITS.one).label) + " (PDF tonight, box in 5-10 days)",
      "Edition: " + (order.device === "iphone" ? "iPhone" : "Android") + " · Delivery: " + order.band.label,
      "Price: " + inr(order.base) + (order.couponOk ? " (₹99 referral first-order price)" : "") + " · Delivery fee: " + inr(order.delivery) + " · TOTAL: " + inr(order.total),
      "Payment: " + order.payment + (order.payment === "UPI" ? (kind === "paid" ? " · PAID, please verify and send the PDF tonight" : " (paying within the 5-minute window)") : " (cash on delivery)"),
      ...(order.utr ? ["UTR: " + order.utr + " (match this in the UPI statement)"] : []),
      "Ordered: " + new Date(order.ts).toLocaleString("en-IN")
    ];
    return lines.join("\n");
  }
  function waLink(order, kind) {
    return "https://wa.me/" + (CFG.OPERATOR_WHATSAPP || "") + "?text=" + encodeURIComponent(waText(order, kind));
  }

  function supabaseUtr(order) {
    var C = window.TSB_CONFIG || {};
    if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !order.utr) return Promise.resolve(false);
    return fetch(C.SUPABASE_URL + "/rest/v1/rpc/kit_save_utr", {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": C.SUPABASE_ANON_KEY, "Authorization": "Bearer " + C.SUPABASE_ANON_KEY },
      body: JSON.stringify({ p_order_id: order.id, p_utr: order.utr })
    }).then(function (r) {
      if (!r.ok) return false;
      return r.json().then(function (v) { return v === true || v === "true"; }).catch(function () { return false; });
    }).catch(function () { return false; });
  }

  var upiTimer = null;
  function startUpiCountdown(order) {
    var el = $("kitUpiClock"); if (!el) return;
    var mins = CFG.UPI_WINDOW_MINUTES || 5;
    var deadline = order.ts + mins * 60 * 1000;
    clearInterval(upiTimer);
    function tick() {
      var left = deadline - Date.now();
      if (left <= 0) {
        el.textContent = "⏰ The 5-minute window has passed. You can still pay and send the screenshot on WhatsApp — we confirm UPI orders by hand.";
        clearInterval(upiTimer); return;
      }
      var s = Math.ceil(left / 1000);
      el.textContent = "⏱ Pay within " + Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2) + " so we can lock your Kit at this price.";
    }
    tick(); upiTimer = setInterval(tick, 1000);
  }

  function billHTML(order) {
    var canCancel = (Date.now() - order.ts) < CANCEL_MS && order.status !== "cancelled";
    var eta1 = fmtD(order.ts + 5 * 864e5), eta2 = fmtD(order.ts + 10 * 864e5);
    var h = "";
    h += '<section class="kit-card"><h2>' + (order.status === "cancelled" ? "❌ Order cancelled" : "✅ Order placed — this is your bill") + "</h2>";
    h += '<div class="kit-bill"><h3>🧾 TheSmallBook · Case File Kit · ' + esc((KITS[order.kit] || KITS.one).label) + "</h3>";
    h += '<div class="row"><span>Order ID</span><b>' + esc(order.id) + "</b></div>";
    h += '<div class="row"><span>Ordered</span><b>' + esc(new Date(order.ts).toLocaleString("en-IN")) + "</b></div>";
    h += '<div class="row"><span>Buyer</span><b>' + esc(order.name) + " · " + esc(order.phone) + "</b></div>";
    h += '<div class="row"><span>Deliver to</span><b style="text-align:right;max-width:60%">' + esc(order.address) + " — " + esc(order.pincode) + "</b></div>";
    h += '<div class="row"><span>Case File Kit (' + (order.device === "iphone" ? "iPhone" : "Android") + " edition)" + (order.couponOk ? " · referral first-order price" : "") + "</span><b>" + inr(order.base) + "</b></div>";
    h += '<div class="row"><span>Delivery · ' + esc(order.band.label) + "</span><b>" + (order.delivery ? inr(order.delivery) : "FREE") + "</b></div>";
    h += '<div class="row" style="border-top:2px dashed var(--ink);margin-top:6px;padding-top:6px"><span><b>Total (' + esc(order.payment) + ")</b></span><b>" + inr(order.total) + "</b></div>";
    h += '<p class="kit-note">📄 The full PDF reaches your WhatsApp <b>tonight</b>. 📦 The printed box arrives between <b>' + eta1 + "</b> and <b>" + eta2 + "</b> (5–10 days). Keep this order ID — it is your bill and your tracking reference.</p>";
    if (order.status !== "cancelled") {
      h += '<p class="kit-note" id="kitSyncNote">' + (order.serverSynced
        ? "✓ Received in our order book."
        : "Saved on this device. Tap the WhatsApp button below so we receive it instantly.") + "</p>";
    }
    if (order.payment === "UPI" && order.status !== "cancelled") {
      var upi = "upi://pay?pa=" + encodeURIComponent(CFG.UPI_ID || "") + "&pn=" + encodeURIComponent(CFG.PAYEE_NAME || "TheSmallBook") + "&am=" + order.total + "&cu=INR&tn=" + encodeURIComponent(order.id) + "&tr=" + encodeURIComponent(order.id.replace(/[^A-Za-z0-9]/g, ""));
      h += '<div class="kit-noprint"><a class="kit-cta" style="display:block;text-align:center;text-decoration:none" href="' + upi + '">📱 PAY ' + inr(order.total) + " BY UPI →</a>";
      h += '<p class="kit-note" id="kitUpiClock"></p>';
      h += '<p class="kit-note">UPI ID: <b>' + esc(CFG.UPI_ID || "") + "</b> · Amount: <b>" + inr(order.total) + "</b> · Note: <b>" + esc(order.id) + "</b></p>";
      if (order.utr) {
        h += '<p class="kit-note">✅ <b>UTR saved: …' + esc(String(order.utr).slice(-4)) + '</b> <span id="kitUtrSync">' + (order.utrSynced ? "· sent to our order book." : "· saved on this phone only — send it on WhatsApp.") + '</span> — now send the paid message on WhatsApp so we confirm your payment and deliver the PDF tonight.</p>';
      } else {
        h += '<div class="kit-utr"><label for="kitUtr"><b>Paid? Save your UTR and skip the screenshot.</b></label>'
          + '<p class="kit-note">Open your UPI app → this payment → <b>UTR / UPI Ref No.</b> (12 digits). We match it to your order automatically - no screenshot needed.</p>'
          + '<div style="display:flex;gap:8px;margin-top:6px"><input id="kitUtr" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="12-digit UTR" style="flex:1;min-width:0">'
          + '<button class="kit-cta" id="kitUtrSave" style="white-space:nowrap">SAVE UTR</button></div>'
          + '<p class="kit-note" id="kitUtrErr" role="alert"></p></div>';
      }
      h += '<div class="kit-noprint" style="margin-top:10px">'
        + '<button class="kit-cta" id="kitPaidBtn" type="button" style="width:100%;background:#1faa55;color:#fff;box-shadow:0 10px 22px -10px rgba(31,170,85,.7)">✅ I\'VE PAID · SEND ON WHATSAPP →</button>'
        + '<button class="kit-ghost" id="kitCopyUpi" type="button">📋 COPY UPI ID · ' + esc(CFG.UPI_ID || "") + '</button>'
        + '<p class="kit-note" id="kitPaidNote" role="status"></p></div>';
      h += "</div>";
    }
    h += '<div class="kit-noprint" style="margin-top:10px">';
    if (order.status !== "cancelled") {
      h += '<a class="kit-cta" style="display:block;text-align:center;text-decoration:none;background:#1faa55" target="_blank" rel="noopener" href="' + waLink(order) + '">💬 SEND THIS ORDER TO US ON WHATSAPP →</a>';
      h += '<button class="kit-ghost" onclick="window.print()">🖨 Print / save this bill</button>';
      if (canCancel) h += '<button class="kit-ghost" id="kitCancelBtn">Something wrong with this order?</button><div id="kitCancelPanel"></div>';
      else h += '<p class="kit-note">The 24-hour cancellation window for this order has closed. For anything else, WhatsApp us with your order ID.</p>';
    } else {
      h += '<p class="kit-note">This order is cancelled and will not be delivered. If you paid by UPI, WhatsApp us with this order ID for your refund.</p>';
      h += '<a class="kit-ghost" style="display:block;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="' + waLink(order, "cancel") + '">💬 TELL US ON WHATSAPP</a>';
    }
    h += "</div></div></section>";
    return h;
  }

  function saveOrderUtr(latest, v) {
    var arr = loadOrders();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === latest.id) { arr[i].utr = v; arr[i].utrTs = Date.now(); }
    saveOrders(arr);
    var saved = null; for (var j = 0; j < arr.length; j++) if (arr[j].id === latest.id) saved = arr[j];
    if (saved) {
      supabaseUtr(saved).then(function (ok) {
        var a2 = loadOrders();
        for (var k = 0; k < a2.length; k++) if (a2[k].id === saved.id) { a2[k].utrSynced = !!ok; }
        saveOrders(a2);
        var sync = $("kitUtrSync");
        if (sync) sync.textContent = ok ? "· sent to our order book." : "· saved on this phone only — send it on WhatsApp.";
      });
    }
    return saved;
  }
  function paintMine() {
    var a = loadOrders();
    var mine = $("kitMine"); if (!mine) return;
    if (!a.length) { mine.innerHTML = ""; return; }
    var latest = a[a.length - 1];
    mine.innerHTML = billHTML(latest);
    if (latest.payment === "UPI" && latest.status !== "cancelled") startUpiCountdown(latest);
    var ub = $("kitUtrSave");
    if (ub) ub.addEventListener("click", function () {
      var inp = $("kitUtr"), err = $("kitUtrErr");
      var v = (inp.value || "").replace(/\D/g, "");
      if (!/^\d{12}$/.test(v)) { err.textContent = "That doesn't look like a UTR yet - it is exactly 12 digits, in your UPI app under this payment's details."; inp.focus(); return; }
      saveOrderUtr(latest, v);
      if (window.TSB && TSB.toast) TSB.toast("UTR saved on this phone. Now tap the green WhatsApp button so we confirm your payment.");
      paintMine();
    });
    var cu = $("kitCopyUpi");
    if (cu) cu.addEventListener("click", function () {
      var val = CFG.UPI_ID || "";
      var done = function () { cu.textContent = "📋 COPIED · " + val; if (window.TSB && TSB.toast) TSB.toast("UPI ID copied."); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).then(done).catch(done);
        else done();
      } catch (e) { done(); }
    });
    var pb = $("kitPaidBtn");
    if (pb) pb.addEventListener("click", function () {
      var noteEl = $("kitPaidNote");
      var cur = latest;
      if (cur.payment === "UPI" && cur.status !== "cancelled") {
        var inp = $("kitUtr"), err = $("kitUtrErr");
        if (!cur.utr && inp) {
          var v = (inp.value || "").replace(/\D/g, "");
          if (!/^\d{12}$/.test(v)) {
            if (err) err.textContent = "Add the 12-digit UTR from your UPI app first (this payment → UTR / Ref No.).";
            inp.focus(); return;
          }
          cur = saveOrderUtr(cur, v) || cur;
        }
      }
      /* opening WhatsApp inside the tap so the browser lets the new tab through */
      var link = waLink(cur, cur.payment === "UPI" ? "paid" : "new");
      try { window.open(link, "_blank", "noopener"); } catch (e) { window.location.href = link; }
      if (noteEl) noteEl.textContent = cur.payment === "UPI"
        ? "WhatsApp opened with your order ID, amount and UTR. Tap Send there — we confirm payment and send your PDF tonight."
        : "WhatsApp opened with your order. Send it and we confirm on the same number.";
    });
    var cb = $("kitCancelBtn");
    if (cb) cb.addEventListener("click", function () {
      /* v429: no bare cancel button. Most "cancels" are a wrong address
         or a changed phone - fixable in one message, keeping the order.
         The honest exit stays, one honest step further in. */
      var panel = $("kitCancelPanel");
      if (!panel || panel.innerHTML) return;
      cb.style.display = "none";
      panel.innerHTML = '<div style="border:1.5px solid var(--line,#ECE5D6);border-radius:16px;padding:14px;margin-top:8px;text-align:left">'
        + '<p class="kit-note" style="margin:0 0 8px"><b>Before you cancel -</b> your box is packed with your name on the case board, and most problems are a wrong address, a wrong phone, or a delivery date. WhatsApp us and we fix it on this same order; nothing to re-order.</p>'
        + '<a class="kit-cta" style="display:block;text-align:center;text-decoration:none;background:#1faa55" target="_blank" rel="noopener" href="' + waLink(latest, "help") + '">💬 FIX IT ON WHATSAPP</a>'
        + '<button class="kit-ghost" id="kitCancelSure" style="margin-top:8px">I still want to cancel this order</button></div>';
      var sure = $("kitCancelSure");
      if (sure) sure.addEventListener("click", function () {
        if (!window.confirm("Cancel order " + latest.id + "? This cannot be undone.")) return;
        var arr = loadOrders();
        for (var i = 0; i < arr.length; i++) if (arr[i].id === latest.id) arr[i].status = "cancelled";
        saveOrders(arr);
        if (window.TSB && TSB.toast) TSB.toast("Order cancelled. If you paid by UPI, WhatsApp us for the refund.");
        paintMine(); syncFormLock(); paintTotals();
      });
    });
  }

  function syncFormLock() {
    var act = activeOrder();
    var btn = $("kitSubmit"), err = $("kitErr");
    if (!btn) return;
    if (act) {
      btn.disabled = true;
      btn.textContent = "ONE LIVE ORDER AT A TIME ✓";
      if (err) {
        var canCancel = (Date.now() - act.ts) < CANCEL_MS;
        if (canCancel) err.textContent = "You already have a live order (" + act.id + "). Cancel it below (within 24 hours) or wait for delivery before ordering another.";
        else err.textContent = "Your order (" + act.id + ") is on its way. It should arrive between " + fmtD(act.ts + 5 * 864e5) + " and " + fmtD(act.ts + 10 * 864e5) + ". You can place another order after that.";
      }
    } else {
      btn.disabled = false;
      btn.textContent = "PLACE ORDER →";
      if (err && /live order|on its way/.test(err.textContent)) err.textContent = "";
    }
  }

  function init() {
    var form = $("kitForm"); if (!form) return;
    /* kit.html carries bootguard but not the app boot (prefs.js) that
       vouches for it - vouch here, or the 9s watchdog mistakes this
       healthy page for a stuck one and reloads mid-order */
    window.TSB_BOOT_OK = true;
    /* v435: on reload, pick the kit and band of the live order so the bill,
       lines and bar all show the same Kit and price */
    var live0 = activeOrder();
    if (live0) {
      var kr = document.querySelector('input[name="kit"][value="' + (KITS[live0.kit] ? live0.kit : "one") + '"]');
      if (kr) kr.checked = true;
      if (live0.band && live0.band.id) auto.band = bandOf(live0.band.id);
    }
    paintTotals(); paintMine(); syncFormLock();
    detectLocation();
    form.addEventListener("change", function () { paintTotals(); });
    var coupon = $("kCoupon");
    coupon.addEventListener("input", function () {
      couponOkNow = false; delete coupon.dataset.confirmed; delete coupon.dataset.tried; paintTotals();
    });
    var placing = false;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (placing) return;
      var err = $("kitErr"); err.textContent = "";
      if (activeOrder()) { syncFormLock(); var m = $("kitMine"); if (m) m.scrollIntoView({ behavior: "smooth" }); return; }
      var name = $("kName").value.trim();
      var phone = $("kPhone").value.replace(/\D/g, "");
      if (phone.length === 12 && phone.indexOf("91") === 0) phone = phone.slice(2);
      if (phone.length === 11 && phone[0] === "0") phone = phone.slice(1);
      var addr = $("kAddr").value.trim();
      var pin = $("kPin").value.replace(/\D/g, "");
      if (name.length < 3) { err.textContent = "Please write your full name."; return; }
      if (!/^[6-9]\d{9}$/.test(phone)) { err.textContent = "That mobile number doesn't look right — 10 digits, starting 6–9."; return; }
      if (addr.length < 12) { err.textContent = "Please write the full address (house, street, area, landmark)."; return; }
      if (!/^\d{6}$/.test(pin)) { err.textContent = "PIN code is 6 digits."; return; }
      var code = coupon.value;
      /* v435: block a second tap while the code check runs, so one tap
         never places two orders */
      placing = true;
      var sb = $("kitSubmit");
      if (sb) sb.disabled = true;
      checkCoupon(code).then(function (ok) {
        if (activeOrder()) { placing = false; syncFormLock(); paintTotals(); return; }
        couponOkNow = ok;
        if (code.trim() && !ok) {
          err.textContent = "That code isn't one of ours, so the ₹99 referral price can't be applied. Tap PLACE ORDER again to continue at the normal price.";
          paintTotals();
          code = ""; /* fall through and place at normal price on second tap */
          coupon.dataset.tried = "1";
          if (!coupon.dataset.confirmed) { coupon.dataset.confirmed = "1"; placing = false; syncFormLock(); return; }
        }
        placing = false;
        var t = paintTotals();
        var orders = loadOrders();
        var order = {
          id: newOrderId(orders), ts: Date.now(), name: name, phone: phone, address: addr,
          pincode: pin, kit: t.kit || "one", device: t.device, band: { id: t.band.id, label: t.band.label },
          base: t.base, delivery: t.delivery, total: t.total, couponOk: t.couponOk,
          payment: chosen("payment") || "COD", status: "placed", serverSynced: false
        };
        orders.push(order); saveOrders(orders);
        if (window.TSB && TSB.toast) TSB.toast("Order " + order.id + " placed. Your bill is below.");
        paintMine(); syncFormLock(); paintTotals();
        supabaseInsert(order).then(function (okSync) {
          var arr = loadOrders();
          for (var i = 0; i < arr.length; i++) if (arr[i].id === order.id) arr[i].serverSynced = !!okSync;
          saveOrders(arr);
          var note = $("kitSyncNote");
          if (note) note.textContent = okSync ? "✓ Received in our order book." : "Saved on this device. Tap the WhatsApp button below so we receive it instantly.";
        });
        var m = $("kitMine"); if (m) m.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  /* v430: the staged showcase. The box starts sealed (and opens itself
     once when it scrolls into view, so nobody misses the moment);
     opening it reveals the two kits. Opening a kit slides its detail
     panel in and pre-selects that kit in the order form below; buying
     scrolls to the form with the kit already chosen. */
  function kitShowcase() {
    var sc = document.getElementById("kbScene"), btn = document.getElementById("kbToggle");
    if (!sc || !btn) return;
    var cap = document.getElementById("ksCap");
    function setOpen(open) {
      sc.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "📦 SEAL THE BOX AGAIN" : "📦 OPEN THE BOX";
      if (cap) cap.textContent = open
        ? "Two cases: Who Killed NovaChai? and Who Killed Loom & Lark? Open a kit to preview it."
        : "The box is sealed. What happened in either case stays sealed with it - open the box.";
    }
    btn.addEventListener("click", function () { setOpen(!sc.classList.contains("open")); });
    function pickKit(which, scroll) {
      var one = document.getElementById("ksDetailOne"), two = document.getElementById("ksDetailTwo");
      if (one) one.hidden = which !== "one";
      if (two) two.hidden = which !== "two";
      /* v431: the chosen 3D pack flips its flap and the case
         documents fan out of it, up on the stage */
      document.querySelectorAll(".k3-pack").forEach(function (p) {
        p.classList.toggle("burst", p.getAttribute("data-open-kit") === which);
      });
      var radio = document.querySelector('input[name="kit"][value="' + which + '"]');
      if (radio && !radio.checked) { radio.checked = true; try { radio.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {} }
      paintTotals();
      var el = which === "one" ? one : two;
      if (scroll && el) setTimeout(function () { el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    }
    document.querySelectorAll("[data-open-kit]").forEach(function (b) {
      b.addEventListener("click", function () { pickKit(b.getAttribute("data-open-kit"), true); });
    });
    document.querySelectorAll("[data-buy-kit]").forEach(function (b) {
      b.addEventListener("click", function () {
        pickKit(b.getAttribute("data-buy-kit"), false);
        var card = document.getElementById("kitOrderCard");
        if (card) card.scrollIntoView({ behavior: "smooth" });
      });
    });
    document.querySelectorAll("[data-back-kits]").forEach(function (b) {
      b.addEventListener("click", function () {
        var one = document.getElementById("ksDetailOne"), two = document.getElementById("ksDetailTwo");
        if (one) one.hidden = true;
        if (two) two.hidden = true;
        document.querySelectorAll(".k3-pack").forEach(function (p) { p.classList.remove("burst"); });
        sc.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    document.querySelectorAll(".k3-pack").forEach(function (p) {
      p.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickKit(p.getAttribute("data-open-kit"), true); }
      });
    });
    try {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { setOpen(true); io.disconnect(); } });
      }, { threshold: 0.4 });
      io.observe(sc);
    } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kitShowcase);
  else kitShowcase();
})();
