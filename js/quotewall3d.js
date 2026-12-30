/* Quote Wall 3D backdrop (three.js).
   A quiet, warm notice-board room behind the pannable notes: slow chalk dust
   and soft amber bokeh that drift with the pointer. No solid shapes, so the
   cork board and the pinned notes stay clean and readable on every screen.
   Falls back to the flat board when WebGL, three.js or motion is unavailable. */
(function () {
  "use strict";
  var vp = document.getElementById("qwVp");
  var board = document.getElementById("qwBoard");
  if (!vp || !board || !window.THREE) return;
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce) return;

  var canvas = document.getElementById("qw3d");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "qw3d";
    canvas.className = "qw-3d";
    canvas.setAttribute("aria-hidden", "true");
    vp.insertBefore(canvas, vp.firstChild);
  }
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (e) { canvas.style.display = "none"; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 60);
  camera.position.set(0, 0, 10);

  var group = new THREE.Group();
  scene.add(group);

  /* chalk dust: tiny warm points, additive so they glow without blocking notes */
  var dustGeo = new THREE.BufferGeometry();
  var N = 150, pos = new Float32Array(N * 3);
  for (var k = 0; k < N; k++) {
    pos[k * 3] = (Math.random() - 0.5) * 17;
    pos[k * 3 + 1] = (Math.random() - 0.5) * 11;
    pos[k * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xfff0c8, size: 0.055, transparent: true, opacity: 0.42,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  }));
  group.add(dust);

  /* soft amber bokeh discs: large, very faint circles far behind the board */
  var bokeh = [];
  var bokehGeo = new THREE.CircleGeometry(1, 32);
  for (var b = 0; b < 7; b++) {
    var mat = new THREE.MeshBasicMaterial({
      color: b % 3 === 0 ? 0xffd98a : 0xfff2d0,
      transparent: true, opacity: 0.045 + (b % 3) * 0.012,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    var disc = new THREE.Mesh(bokehGeo, mat);
    disc.position.set((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 9, -4 - Math.random() * 4);
    disc.scale.setScalar(0.9 + Math.random() * 1.8);
    group.add(disc);
    bokeh.push({ m: disc, bx: disc.position.x, by: disc.position.y, ph: Math.random() * 6.28 });
  }

  var W = 1, H = 1, visible = true, sx = 0, sy = 0, tx = 0, ty = 0, t = 0, last = 0, raf = 0;
  function resize() {
    W = vp.clientWidth || 1;
    H = vp.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  vp.addEventListener("pointermove", function (e) {
    var r = vp.getBoundingClientRect();
    tx = ((e.clientX - r.left) / (r.width || 1) - 0.5);
    ty = ((e.clientY - r.top) / (r.height || 1) - 0.5);
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    }, { threshold: 0.01 }).observe(vp);
  }
  function tick(now) {
    raf = 0;
    if (!visible) return;
    raf = requestAnimationFrame(tick);
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; t += dt;
    sx += (tx - sx) * 0.05;
    sy += (ty - sy) * 0.05;
    for (var i = 0; i < bokeh.length; i++) {
      var q = bokeh[i];
      q.m.position.x = q.bx + Math.sin(t * 0.16 + q.ph) * 0.6;
      q.m.position.y = q.by + Math.cos(t * 0.2 + q.ph) * 0.45;
      q.m.material.opacity = 0.04 + 0.025 * (0.5 + 0.5 * Math.sin(t * 0.5 + q.ph));
    }
    group.rotation.y = sx * 0.12;
    group.rotation.x = -sy * 0.08;
    dust.rotation.y = t * 0.01;
    camera.position.x = sx * 0.5;
    camera.position.y = -sy * 0.35;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);
  canvas.classList.add("is-on");
})();
