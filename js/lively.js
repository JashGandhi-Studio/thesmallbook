/* ============================================================
   Build 435 · lively UI interactions
   Magnetic buttons, card tilt, liquid hearts, search focus,
   underline links, pointer-origin menus and landing letter roll.
   Everything is optional polish: pages work the same without it.
   ============================================================ */
(function () {
  "use strict";
  if (window.__TSB_LIVELY) return;
  window.__TSB_LIVELY = true;
  var reduce = false, fine = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  try { fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  /* ---------- landing headline: letter roll ---------- */
  function rollHeadlines() {
    if (reduce) return;
    document.querySelectorAll("[data-letter-roll]").forEach(function (el) {
      if (el.getAttribute("data-roll-done")) return;
      el.setAttribute("data-roll-done", "1");
      var label = el.textContent.trim();
      el.setAttribute("aria-label", label);
      var walk = function (node) {
        if (node.nodeType === 3) {
          var frag = document.createDocumentFragment();
          String(node.nodeValue).split(/(\s+)/).forEach(function (word) {
            if (!word.trim()) { frag.appendChild(document.createTextNode(word)); return; }
            var w = document.createElement("span");
            w.className = "lively-roll"; w.setAttribute("aria-hidden", "true");
            w.style.setProperty("--d", (rollHeadlines.i = (rollHeadlines.i || 0) + 1) * 42 + "ms");
            var i = document.createElement("i"); i.textContent = word;
            w.appendChild(i); frag.appendChild(w);
          });
          node.parentNode.replaceChild(frag, node);
        } else if (node.nodeType === 1 && node.tagName !== "BR" && node.tagName !== "SCRIPT") {
          Array.prototype.slice.call(node.childNodes).forEach(walk);
        }
      };
      Array.prototype.slice.call(el.childNodes).forEach(walk);
    });
  }

  function addClasses() {
    document.querySelectorAll("[data-like],.cm-like,.like-btn,.heart-btn").forEach(function (el) { el.classList.add("lively-heart"); });
    document.querySelectorAll(".head-nav a,.ld-nav a,.site-foot a,.footer a").forEach(function (a) { a.classList.add("lively-ul"); });
    document.querySelectorAll(".lib-card,.hubcard").forEach(function (el) { el.classList.add("lively-tilt"); });
  }

  /* ---------- events (delegated, so later content is covered too) ---------- */
  document.addEventListener("pointerdown", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var h = t.closest("[data-like],.cm-like,.like-btn,.heart-btn");
    if (h) {
      h.classList.remove("lively-pop"); void h.offsetWidth;
      h.classList.add("lively-pop", "lively-fill");
      clearTimeout(h.__livelyT);
      h.__livelyT = setTimeout(function () { h.classList.remove("lively-fill"); }, 1600);
      setTimeout(function () { h.classList.remove("lively-pop"); }, 420);
    }
    /* pointer-origin menus */
    var trig = t.closest("[aria-haspopup],[data-menu]");
    if (trig) {
      var menu = document.querySelector('[role="menu"].open,[role="menu"].is-open,.menu.open,.popover.open');
      if (menu) {
        var r = trig.getBoundingClientRect(), mr = menu.getBoundingClientRect();
        menu.style.setProperty("--transform-origin", Math.round(r.left + r.width / 2 - mr.left) + "px " + Math.round(r.bottom - mr.top) + "px");
      }
    }
  }, true);

  /* search focus expand */
  document.addEventListener("focusin", function (e) {
    var w = e.target && e.target.closest ? e.target.closest(".searchwrap,.searchbox,.search") : null;
    if (w) { w.classList.add("is-focus"); var sw = w.closest(".searchwrap"); if (sw) sw.classList.add("is-focus"); }
  });
  document.addEventListener("focusout", function () {
    setTimeout(function () {
      var a = document.activeElement;
      document.querySelectorAll(".searchwrap.is-focus,.searchbox.is-focus,.search.is-focus").forEach(function (w) {
        if (!a || !w.contains(a)) { w.classList.remove("is-focus"); var p = w.closest(".searchwrap"); if (p) p.classList.remove("is-focus"); }
      });
    }, 0);
  });

  /* magnet buttons + card tilt on fine pointers */
  var MAG_SEL = ".ld-btn,.hero-cta a,.v435p__btn,.kit-cta,#searchGo,.sec-cta a,.cm-write,.hubcta a";
  if (!reduce && fine) {
    var mag = null, magRect = null;
    document.addEventListener("pointermove", function (e) {
      var target = e.target && e.target.closest ? e.target.closest(MAG_SEL) : null;
      if (target !== mag) {
        if (mag) mag.style.transform = "";
        mag = target;
        if (mag) { mag.classList.add("lively-mag", "is-mag"); magRect = mag.getBoundingClientRect(); }
      }
      if (!mag || !magRect) return;
      var dx = Math.max(-1, Math.min(1, ((e.clientX - (magRect.left + magRect.width / 2)) / magRect.width) * 2));
      var dy = Math.max(-1, Math.min(1, ((e.clientY - (magRect.top + magRect.height / 2)) / magRect.height) * 2));
      mag.style.transform = "translate(" + (dx * 4).toFixed(2) + "px," + (dy * 3).toFixed(2) + "px)";
    }, { passive: true });
    document.addEventListener("pointerleave", function () { if (mag) { mag.style.transform = ""; mag = null; magRect = null; } }, true);
    document.addEventListener("pointerout", function (e) {
      if (!mag || (e.relatedTarget && mag.contains(e.relatedTarget))) return;
      mag.style.transform = ""; mag.classList.remove("is-mag"); mag = null; magRect = null;
    }, true);

    /* card tilt */
    var card = null, cardRect = null;
    document.addEventListener("pointermove", function (e) {
      var target = e.target && e.target.closest ? e.target.closest(".lively-tilt") : null;
      if (target !== card) {
        if (card) { card.style.transform = ""; card.classList.remove("is-tilting"); }
        card = target;
        if (card && !card.closest(".ld-motion, .drag,.dragging")) { card.classList.add("is-tilting"); cardRect = card.getBoundingClientRect(); }
      }
      if (!card || !cardRect) return;
      var cx = Math.max(-1, Math.min(1, ((e.clientX - (cardRect.left + cardRect.width / 2)) / cardRect.width) * 2));
      var cy = Math.max(-1, Math.min(1, ((e.clientY - (cardRect.top + cardRect.height / 2)) / cardRect.height) * 2));
      card.style.transform = "perspective(700px) rotateX(" + (-cy * 3).toFixed(2) + "deg) rotateY(" + (cx * 3.5).toFixed(2) + "deg) translateY(-2px)";
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      if (card && e.target && card.contains(e.target) && !card.contains(e.relatedTarget)) {
        card.style.transform = ""; card.classList.remove("is-tilting"); card = null; cardRect = null;
      }
    }, true);
  }

  ready(function () { rollHeadlines(); addClasses(); });
})();
