/* Landing hero scroll scene (three.js).
   Floating paper sheets and amber motes drift behind the headline.
   Scroll tilts the camera; pointer adds a small parallax.
   Falls back to a static hero when WebGL, three.js or motion is unavailable. */
(function () {
  "use strict";
  var hero = document.querySelector(".hero");
  if (!hero || !window.THREE) return;
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce) return;

  var canvas = document.createElement("canvas");
  canvas.className = "hero-3d";
  canvas.setAttribute("aria-hidden", "true");
  hero.insertBefore(canvas, hero.firstChild);

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (e) { canvas.remove(); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xfbf8f1, 0.055);
  var camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
  camera.position.set(0, 0, 11);

  scene.add(new THREE.AmbientLight(0xfff6e0, 1.15));
  var key = new THREE.DirectionalLight(0xffd977, 1.9);
  key.position.set(-4, 6, 8);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0x9fb6c9, 0.8);
  rim.position.set(6, -3, 4);
  scene.add(rim);

  var group = new THREE.Group();
  scene.add(group);

  /* shared geometries keep the draw cost low on phones */
  var pageGeo = new THREE.PlaneGeometry(1.5, 2.05, 1, 1);
  var papers = [];
  var palette = [0xfffaf0, 0xf7f0df, 0xffe9a8, 0xf2e6cc, 0xfff3c4, 0xe9e1d2];
  for (var i = 0; i < 24; i++) {
    var mat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length],
      roughness: 0.94,
      metalness: 0,
      transparent: true,
      opacity: 0.24 + (i % 4) * 0.07,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var page = new THREE.Mesh(pageGeo, mat);
    var r = 3.8 + (i % 6) * 0.7;
    var a = (i / 24) * Math.PI * 2 + (i % 3) * 0.4;
    /* keep most sheets to the right and behind the cover stack, so the
       headline stays easy to read and the hero feels airy, not cluttered */
    page.position.set(Math.abs(Math.cos(a)) * r * 0.9 + 1.2, Math.sin(a * 1.3) * 3.8 + 0.5, -4 - (i % 6) * 1.5);
    page.rotation.set(Math.random() * 0.9 - 0.45, Math.random() * 1.2 - 0.6, Math.random() * 1.1 - 0.55);
    page.scale.setScalar(0.34 + (i % 4) * 0.14);
    group.add(page);
    papers.push({ m: page, bx: page.position.x, by: page.position.y, bz: page.position.z, ph: i * 0.7, sp: 0.25 + (i % 5) * 0.08 });
  }

  /* thin ink lines on hero pages: a second sheet with a darker edge, cheap and readable */
  var edgeGeo = new THREE.PlaneGeometry(1.5, 0.035);
  var inkMat = new THREE.MeshBasicMaterial({ color: 0x17110b, transparent: true, opacity: 0.28 });
  for (var j = 0; j < 6; j++) {
    var line = new THREE.Mesh(edgeGeo, inkMat);
    line.position.set(0, 0.55 - (j % 4) * 0.16, 0.01);
    papers[j * 2].m.add(line);
  }

  var moteGeo = new THREE.SphereGeometry(0.055, 8, 8);
  var moteMat = new THREE.MeshBasicMaterial({ color: 0xffc800, transparent: true, opacity: 0.75 });
  var motes = [];
  for (var k = 0; k < 46; k++) {
    var mote = new THREE.Mesh(moteGeo, moteMat);
    mote.position.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 12 - 3);
    group.add(mote);
    motes.push({ m: mote, ph: Math.random() * 6.28, y: mote.position.y, x: mote.position.x });
  }

  var W = 1, H = 1, visible = true, sx = 0, sy = 0, tx = 0, ty = 0, scrollP = 0, t = 0;
  function resize() {
    W = hero.clientWidth || 1;
    H = Math.max(hero.clientHeight || 1, 420);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  window.addEventListener("scroll", function () {
    var r = hero.getBoundingClientRect();
    var span = Math.max(hero.offsetHeight, 1);
    scrollP = Math.min(1, Math.max(0, -r.top / span));
  }, { passive: true });

  window.addEventListener("pointermove", function (e) {
    tx = (e.clientX / (window.innerWidth || 1) - 0.5);
    ty = (e.clientY / (window.innerHeight || 1) - 0.5);
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !raf) { raf = requestAnimationFrame(tick); }
    }, { threshold: 0.01 }).observe(hero);
  }

  var raf = 0, last = 0;
  function tick(now) {
    raf = 0;
    if (!visible) return;
    raf = requestAnimationFrame(tick);
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    sx += (tx - sx) * 0.045;
    sy += (ty - sy) * 0.045;

    for (var i = 0; i < papers.length; i++) {
      var p = papers[i];
      p.m.position.x = p.bx + Math.sin(t * 0.35 + p.ph) * 0.32 + sx * -0.9 * (1 + (i % 3));
      p.m.position.y = p.by + Math.cos(t * 0.42 + p.ph) * 0.28 + scrollP * 2.6 + sy * 0.5;
      p.m.position.z = p.bz + scrollP * 2.2;
      p.m.rotation.y += dt * p.sp * 0.35;
      p.m.rotation.x = Math.sin(t * 0.3 + p.ph) * 0.22 + sy * 0.25;
    }
    for (var m = 0; m < motes.length; m++) {
      var q = motes[m];
      q.m.position.y = q.y + Math.sin(t * 0.6 + q.ph) * 0.4 + ((t * 0.12 + q.ph) % 4) * 0.25;
      q.m.position.x = q.x + Math.sin(t * 0.25 + q.ph) * 0.5;
    }
    camera.position.x = sx * 0.9;
    camera.position.y = -sy * 0.55 + scrollP * 0.9;
    camera.position.z = 11 - scrollP * 2.4;
    camera.lookAt(0, scrollP * 0.4, 0);
    group.rotation.z = scrollP * 0.08;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);
  canvas.classList.add("is-on");
  /* if webgl context creation failed silently, hide the empty layer */
  try { if (!renderer.getContext()) canvas.remove(); } catch (e) {}
})();
