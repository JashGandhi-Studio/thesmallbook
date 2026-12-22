/* Build 435 · landing spiral gallery: scroll turns the shelf ring.
   Reduced motion keeps the ring still. */
(function () {
  "use strict";
  var stage = document.getElementById("orbitStage");
  var ring = document.getElementById("orbitRing");
  if (!stage || !ring) return;
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function sizeRing() {
    var w = stage.clientWidth || 800;
    var r = Math.max(150, Math.min(260, w * 0.3));
    stage.style.setProperty("--orbit-r", r.toFixed(0) + "px");
  }
  sizeRing();
  window.addEventListener("resize", sizeRing, { passive: true });
  if (reduce) return;
  var ticking = false;
  function frame() {
    ticking = false;
    var rect = stage.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    var p = (vh - rect.top) / (vh + rect.height);
    p = Math.max(0, Math.min(1, p));
    ring.style.setProperty("--orbit-rot", (-24 + p * -120).toFixed(2) + "deg");
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req, { passive: true });
  frame();
})();
