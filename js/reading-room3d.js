/* The Reading Room: an explorable 3D winter room on the Quote Wall.
   Built fully from code with three.js: a real cork notice board with pinned
   reader quotes, a decorated Christmas tree with lights, a snowy window, walking
   readers, gift boxes, string lights and a wish wall. Readers can walk around
   (drag to look, WASD / arrow keys or the on-screen pad) and leave a wish that
   stays on the tree in this browser.
   Falls back silently when WebGL or three.js is missing. */
(function () {
  "use strict";
  var THREE = window.THREE;
  if (!THREE) return;
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  var CSS =
    "#rrOpen{position:fixed;right:16px;bottom:140px;z-index:70;display:inline-flex;align-items:center;gap:8px;" +
    "min-height:46px;padding:0 18px;border-radius:999px;border:2px solid #14110c;background:#ffc800;color:#14110c;" +
    "font:700 12.5px/1 'Space Grotesk',system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;box-shadow:0 3px 0 #14110c;touch-action:manipulation}" +
    "#rrOpen:active{transform:translate(1px,2px);box-shadow:0 1px 0 #14110c}" +
    "#rrWorld{position:fixed;inset:0;z-index:9990;background:#0d0906;color:#f7efdf;font-family:'Space Grotesk',system-ui,sans-serif}" +
    "#rrWorld[hidden]{display:none!important}" +
    "#rrWorld canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}" +
    "#rrWorld canvas:active{cursor:grabbing}" +
    ".rr-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:12px 14px;z-index:3;" +
    "background:linear-gradient(180deg,rgba(8,6,4,.82),rgba(8,6,4,0));pointer-events:none}" +
    ".rr-top b{font:600 17px/1.2 Newsreader,Georgia,serif;letter-spacing:-.01em}" +
    ".rr-top small{display:block;font:500 11px/1.3 'Space Grotesk',sans-serif;opacity:.72;margin-top:3px}" +
    ".rr-top button{margin-left:auto;pointer-events:auto;min-width:46px;width:46px;height:46px;border-radius:50%;border:1.5px solid rgba(247,239,217,.5);" +
    "background:rgba(15,11,8,.65);color:#f7efdf;font:700 17px/1 'Space Grotesk',sans-serif;cursor:pointer}" +
    ".rr-hint{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:3;padding:8px 14px;border-radius:999px;" +
    "background:rgba(10,7,5,.72);font:600 11.5px/1.3 'Space Grotesk',sans-serif;opacity:.9;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}" +
    ".rr-joy{position:absolute;left:18px;bottom:58px;z-index:4;width:104px;height:104px;border-radius:50%;border:1.5px solid rgba(247,239,217,.34);" +
    "background:radial-gradient(circle at 40% 32%,rgba(247,239,217,.14),rgba(10,7,5,.55) 70%);touch-action:none;user-select:none;-webkit-user-select:none}" +
    ".rr-joy__knob{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;" +
    "background:radial-gradient(circle at 36% 30%,#ffe08a,#ffc800 62%,#c98f00);box-shadow:0 6px 16px rgba(0,0,0,.55);pointer-events:none;will-change:transform}" +
    ".rr-joy span{position:absolute;left:0;right:0;bottom:-17px;text-align:center;font:600 9.5px/1 'Space Grotesk',sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.6}" +
    ".rr-wishbtn{position:absolute;right:16px;bottom:120px;z-index:3;min-height:46px;padding:0 18px;border-radius:999px;border:2px solid #ffc800;" +
    "background:#17110b;color:#ffc800;font:700 13px/1 'Space Grotesk',sans-serif;cursor:pointer;box-shadow:0 0 24px -6px rgba(255,200,0,.55)}" +
    ".rr-wishbtn:active{transform:scale(.96)}" +
    ".rr-treebtn{position:absolute;right:16px;bottom:66px;z-index:3;min-height:46px;padding:0 18px;border-radius:999px;border:1.5px solid rgba(247,239,217,.45);" +
    "background:rgba(15,11,8,.66);color:#f7efdf;font:700 12.5px/1 'Space Grotesk',sans-serif;cursor:pointer}" +
    ".rr-treebtn:active{transform:scale(.96)}" +
    ".rr-bookmodal{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,4,3,.62)}" +
    ".rr-bookmodal[hidden]{display:none!important}" +
    ".rr-bookcard{width:min(360px,100%);background:#fbf6ea;color:#17110b;border-radius:22px;padding:20px;box-shadow:0 30px 70px -24px rgba(0,0,0,.8);text-align:center}" +
    ".rr-bookcard small{font:700 10px/1 'Space Grotesk',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a7a5c}" +
    ".rr-bookcard h3{margin:9px 0 4px;font:600 24px/1.15 Newsreader,Georgia,serif}" +
    ".rr-bookcard p{margin:0 0 14px;font:500 13px/1.45 'Space Grotesk',sans-serif;color:#5d5546}" +
    ".rr-bookcard .rr-row{display:flex;gap:8px}" +
    ".rr-bookcard a,.rr-bookcard button{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:46px;border-radius:999px;border:1.5px solid #17110b;font:700 13px/1 'Space Grotesk',sans-serif;cursor:pointer;text-decoration:none}" +
    ".rr-bookcard a{background:#17110b;color:#fff9ec}" +
    ".rr-bookcard button{background:transparent;color:#17110b}" +
    ".rr-modal{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,4,3,.62)}" +
    ".rr-modal[hidden]{display:none!important}" +
    ".rr-card{width:min(420px,100%);background:#fbf6ea;color:#17110b;border-radius:22px;padding:20px;box-shadow:0 30px 70px -24px rgba(0,0,0,.8)}" +
    ".rr-card h3{margin:0 0 6px;font:600 24px/1.15 Newsreader,Georgia,serif}" +
    ".rr-card p{margin:0 0 12px;font:500 13px/1.45 'Space Grotesk',sans-serif;color:#5d5546}" +
    ".rr-card textarea{width:100%;box-sizing:border-box;min-height:92px;resize:none;border:1.5px solid rgba(23,17,11,.22);border-radius:14px;padding:10px 12px;" +
    "font:500 16px/1.45 'Space Grotesk',sans-serif;background:#fff;color:#17110b}" +
    ".rr-card .rr-row{display:flex;gap:8px;margin-top:12px}" +
    ".rr-card button{flex:1;min-height:46px;border-radius:999px;border:1.5px solid #17110b;font:700 13px/1 'Space Grotesk',sans-serif;cursor:pointer}" +
    ".rr-card .rr-save{background:#17110b;color:#fff9ec}" +
    ".rr-card .rr-cancel{background:transparent;color:#17110b}" +
    "@media (max-width:640px){.rr-hint{bottom:14px;left:124px;right:12px;transform:none;text-align:left;white-space:normal;font-size:10px;line-height:1.35}.rr-joy{left:14px;bottom:48px;width:96px;height:96px}.rr-joy__knob{width:46px;height:46px;margin:-23px 0 0 -23px}.rr-wishbtn{bottom:118px;right:12px;min-height:46px;padding:0 16px;font-size:12.5px}.rr-treebtn{bottom:170px;right:12px;min-height:46px;padding:0 16px;font-size:12.5px}#rrOpen{bottom:132px;right:12px;min-height:46px}.rr-top button{min-width:48px;width:48px;height:48px}.rr-top b{font-size:16px}.rr-top small{font-size:10px;max-width:236px}}" +
    "@media (prefers-reduced-motion: reduce){#rrOpen,.rr-card button{transition:none}}";
  var st = document.createElement("style"); st.id = "rrCss"; st.textContent = CSS; document.head.appendChild(st);

  var openBtn = document.createElement("button");
  openBtn.id = "rrOpen"; openBtn.type = "button";
  openBtn.innerHTML = '<span aria-hidden="true">\uD83C\uDF84</span> Enter 3D Reading Room';
  document.body.appendChild(openBtn);

  var world = document.createElement("div");
  world.id = "rrWorld"; world.hidden = true;
  world.setAttribute("role", "dialog"); world.setAttribute("aria-modal", "true"); world.setAttribute("aria-label", "3D Reading Room");
  world.innerHTML =
    '<div class="rr-top"><div><b>The Reading Room</b><small>A winter night \u00B7 walk, look around, leave a wish on the tree</small></div>' +
    '<button type="button" class="rr-close" aria-label="Close 3D room">\u2715</button></div>' +
    '<div class="rr-joy" aria-label="Walk joystick"><i class="rr-joy__knob"></i><span>Walk</span></div>' +
    '<button type="button" class="rr-wishbtn">\u2728 Leave a wish</button>' +
    '<button type="button" class="rr-treebtn">\uD83C\uDF84 Place my tree</button>' +
    '<div class="rr-bookmodal" hidden><div class="rr-bookcard" role="document"><small>From the shelf</small><h3></h3><p></p>' +
    '<div class="rr-row"><button type="button" class="rr-bookcancel">Maybe later</button><a class="rr-bookgo" href="book.html">Read this book</a></div></div></div>' +
    '<div class="rr-hint">Drag to look around \u00B7 WASD or arrows to walk \u00B7 Tap the tree to leave a wish</div>' +
    '<div class="rr-modal" hidden><div class="rr-card" role="document"><h3>Leave a wish on the tree</h3>' +
    '<p>Your wish glows on the tree. It stays on this device and shows every time you enter the room.</p>' +
    '<textarea maxlength="100" placeholder="I wish that..."></textarea><div class="rr-row">' +
    '<button type="button" class="rr-cancel">Cancel</button><button type="button" class="rr-save">Place my wish</button></div></div></div>';
  document.body.appendChild(world);

  var canvas = document.createElement("canvas");
  canvas.id = "rrCanvas"; world.insertBefore(canvas, world.firstChild);

  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { openBtn.remove(); world.remove(); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120c08);
  scene.fog = new THREE.Fog(0x120c08, 13, 30);
  var camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 60);
  camera.position.set(0, 1.65, 6.2);
  var yaw = 0, pitch = -0.03, drag = false, lastX = 0, lastY = 0, moved = 0;

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xffe9c9, 0x2a1a0e, 0.62));
  scene.add(new THREE.AmbientLight(0xffe2b8, 0.22));
  var warm = new THREE.PointLight(0xffb85c, 26, 22, 2); warm.position.set(4.6, 3.4, -3.6); scene.add(warm);
  var boardLight = new THREE.SpotLight(0xffe6c2, 46, 22, 0.72, 0.55, 1.5); boardLight.position.set(0.5, 5.9, 3.2); boardLight.target.position.set(-0.6, 2.4, -7.6); scene.add(boardLight); scene.add(boardLight.target);
  var moon = new THREE.PointLight(0x9cc4ff, 14, 16, 2); moon.position.set(-4.4, 3.6, -6.2); scene.add(moon);
  /* soft key light with real shadows */
  var keyLight = new THREE.DirectionalLight(0xffe4bd, 1.35);
  keyLight.position.set(5.5, 9.0, 4.0); keyLight.target.position.set(0, 0.6, -3.5);
  keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -11; keyLight.shadow.camera.right = 11; keyLight.shadow.camera.top = 10; keyLight.shadow.camera.bottom = -9;
  keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 26; keyLight.shadow.bias = -0.0006; keyLight.shadow.radius = 3;
  scene.add(keyLight); scene.add(keyLight.target);

  /* ---------- helpers ---------- */
  function canvasTex(w, h, draw) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  /* cheap studio environment for warm reflections on wood, glass and metal */
  var envTex = canvasTex(512, 256, function (g, w, h) {
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#2a1a0e"); gr.addColorStop(.42, "#6b4423"); gr.addColorStop(.56, "#1c120a"); gr.addColorStop(1, "#0b0705");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    [[150, 86, 70, "#ffcb7a"], [350, 70, 54, "#fff0cc"], [440, 110, 46, "#ffb04d"], [60, 120, 40, "#9cc4ff"]].forEach(function (b) {
      var rg = g.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]); rg.addColorStop(0, b[3]); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(b[0] - b[2], b[1] - b[2], b[2] * 2, b[2] * 2);
    });
  });
  envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
  try { scene.environment = envTex; } catch (e) {}

  /* ---------- room shell ---------- */
  var floorTex = canvasTex(512, 512, function (g, w, h) {
    g.fillStyle = "#3b2516"; g.fillRect(0, 0, w, h);
    var r = rnd(11);
    for (var i = 0; i < 9; i++) {
      var y = i * 58 + 6;
      g.fillStyle = i % 2 ? "rgba(0,0,0,.10)" : "rgba(255,210,150,.05)"; g.fillRect(0, y, w, 52);
      g.strokeStyle = "rgba(15,8,4,.55)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y + 56); g.lineTo(w, y + 56); g.stroke();
      for (var k = 0; k < 14; k++) { g.strokeStyle = "rgba(0,0,0,.10)"; g.beginPath(); var gx = r() * w, gy = y + r() * 46; g.moveTo(gx, gy); g.lineTo(gx + 40 + r() * 60, gy); g.stroke(); }
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 4);
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.18 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -4); scene.add(floor);

  var wallMat = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.92 });
  var backWall = new THREE.Mesh(new THREE.PlaneGeometry(34, 11), wallMat); backWall.position.set(0, 5.5, -8.4); scene.add(backWall);
  var leftWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 11), wallMat.clone()); leftWall.rotation.y = Math.PI / 2; leftWall.position.set(-11, 5.5, -1.5); scene.add(leftWall);
  var rightWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 11), wallMat.clone()); rightWall.rotation.y = -Math.PI / 2; rightWall.position.set(11, 5.5, -1.5); scene.add(rightWall);
  var ceil = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), new THREE.MeshStandardMaterial({ color: 0x1c120b, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 7.4, -4); scene.add(ceil);

  /* rug under the tree and reading chairs */
  var rugTex = canvasTex(256, 256, function (g, w, h) {
    g.fillStyle = "#5d1f1c"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d9a441"; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32);
    g.strokeStyle = "#8a3a2a"; g.lineWidth = 6; g.strokeRect(40, 40, w - 80, h - 80);
  });
  var rug = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.6), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(1.2, 0.012, -4.4); scene.add(rug);

  /* ---------- the real cork notice board on the back wall ---------- */
  var boardGroup = new THREE.Group(); scene.add(boardGroup);
  var frame = new THREE.Mesh(new THREE.BoxGeometry(8.3, 4.9, 0.24), new THREE.MeshStandardMaterial({ color: 0x5a3a1d, roughness: 0.55, metalness: 0.12 }));
  frame.position.set(-1.2, 3.15, -8.12); boardGroup.add(frame);
  var corkTex = canvasTex(1024, 600, function (g, w, h) {
    g.fillStyle = "#b98545"; g.fillRect(0, 0, w, h);
    var r = rnd(77);
    for (var i = 0; i < 15000; i++) {
      var x = r() * w, y = r() * h, s = 1 + r() * 2.2;
      g.fillStyle = r() > 0.5 ? "rgba(90,52,18," + (0.08 + r() * 0.22) + ")" : "rgba(255,214,150," + (0.05 + r() * 0.16) + ")";
      g.fillRect(x, y, s, s);
    }
  });
  var cork = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 4.5), new THREE.MeshStandardMaterial({ map: corkTex, roughness: 0.96 }));
  cork.position.set(-1.2, 3.15, -7.985); boardGroup.add(cork);

  var QUOTES = [
    ["You do not rise to the level of your goals. You fall to the level of your systems.", "reader, on Atomic Habits", "#fff4b8"],
    ["The man who moves a mountain begins by carrying away small stones.", "reader, on Confucius", "#ffe0a3"],
    ["Waste no more time arguing what a good person should be. Be one.", "reader, on Marcus Aurelius", "#ffd9e6"],
    ["Small daily improvements are the key to staggering long-term results.", "reader, on habits", "#d9e8ff"],
    ["A budget is telling your money where to go instead of wondering where it went.", "reader, on money", "#d6f5e3"],
    ["Deep work is the ability to focus without distraction on a demanding task.", "reader, on Deep Work", "#fff6c9"],
    ["The best time to plant a tree was twenty years ago. The second best time is now.", "reader, on starting", "#e3f3d0"],
    ["Peace is this moment without judgment. That is all.", "reader, on calm", "#ffe4c9"]
  ];
  function noteTex(q, who, col) {
    return canvasTex(360, 280, function (g, w, h) {
      g.fillStyle = col; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(0,0,0,.06)"; g.fillRect(0, h - 46, w, 46);
      g.fillStyle = "#2a2118"; g.textAlign = "left"; g.textBaseline = "top";
      function wrap(text, x, y, maxW, lh) {
        var words = text.split(" "), line = "", yy = y;
        for (var i = 0; i < words.length; i++) {
          var test = line ? line + " " + words[i] : words[i];
          if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); yy += lh; line = words[i]; }
          else line = test;
        }
        if (line) g.fillText(line, x, yy);
        return yy + lh;
      }
      g.font = "600 31px 'Segoe Script','Comic Sans MS',cursive";
      var end = wrap(q, 26, 30, w - 52, 38);
      g.font = "600 20px 'Space Grotesk',sans-serif"; g.fillStyle = "rgba(42,33,24,.65)";
      g.fillText("\u2014 " + who, 26, Math.min(end + 10, h - 52));
    });
  }
  var pinGeo = new THREE.SphereGeometry(0.055, 10, 10);
  var pinCols = [0xff5a5f, 0xffc800, 0x4da3ff, 0x5ad18a, 0xff8ad1, 0xffffff];
  var notes = [];
  for (var qi = 0; qi < QUOTES.length; qi++) {
    var qd = QUOTES[qi];
    var col = qi % 4, row = Math.floor(qi / 4);
    var nm = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.26), new THREE.MeshStandardMaterial({ map: noteTex(qd[0], qd[1], qd[2]), roughness: 0.9 }));
    nm.position.set(-4.15 + col * 1.96 + (qi % 2) * 0.1, 4.05 - row * 1.72 - (col % 2) * 0.14, -7.955 + qi * 0.002);
    nm.rotation.z = (qi % 3 - 1) * 0.035;
    boardGroup.add(nm);
    var pin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: pinCols[qi % pinCols.length], metalness: 0.5, roughness: 0.25, emissive: pinCols[qi % pinCols.length], emissiveIntensity: 0.35 }));
    pin.position.set(nm.position.x, nm.position.y + 0.5, nm.position.z + 0.03); boardGroup.add(pin);
    notes.push(nm);
  }

  /* top strip on the wall: room name + seasonal greeting */
  var nowD = new Date(), moD = nowD.getMonth(), dayD = nowD.getDate();
  var season = (moD === 11 && dayD === 31) || (moD === 0 && dayD === 1) ? "HAPPY NEW YEAR FROM THESMALLBOOK" : moD === 11 ? "MERRY CHRISTMAS FROM THESMALLBOOK" : "THE SMALLBOOK COMMUNITY ROOM";
  var banner = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 0.86), new THREE.MeshBasicMaterial({ map: canvasTex(1400, 172, function (g, w, h) {
    var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#3b1414"); gr.addColorStop(.5, "#1d3a29"); gr.addColorStop(1, "#3b1414");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ffc800"; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#ffe39a"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 58px 'Space Grotesk', Arial, sans-serif"; g.fillText("\u2726  THE SMALLBOOK READING ROOM  \u2726", w / 2, h / 2 - 24);
    g.font = "700 29px 'Space Grotesk', Arial, sans-serif"; g.fillStyle = "#f7efdf"; g.fillText(season, w / 2, h / 2 + 36);
  }) }));
  banner.position.set(-1.2, 6.2, -8.33); scene.add(banner);

  /* shelves with real, clickable books on the left wall */
  var shelfBooks = [], SB = (window.BOOKS || []).slice(0, 18);
  if (SB.length < 6) SB = [{ id: "atomic-habits", title: "Atomic Habits", author: "James Clear" }, { id: "deep-work", title: "Deep Work", author: "Cal Newport" }, { id: "the-psychology-of-money", title: "The Psychology of Money", author: "Morgan Housel" }];
  for (var sh = 0; sh < 3; sh++) {
    var shelf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 4.5), new THREE.MeshStandardMaterial({ color: 0x7a4e27, roughness: 0.55, metalness: 0.08 }));
    shelf.position.set(-10.72, 2.2 + sh * 1.18, -1.2); scene.add(shelf);
    var shGlow = new THREE.PointLight(0xffc46b, 4.5, 4.2, 2); shGlow.position.set(-9.9, 3.05 + sh * 1.18, -1.2); scene.add(shGlow);
    for (var bk = 0; bk < 6; bk++) {
      var bd = SB[sh * 6 + bk] || SB[(bk + sh) % SB.length];
      var bh = 0.72 + ((bk * 5 + sh * 3) % 4) * 0.07;
      var book = new THREE.Mesh(new THREE.BoxGeometry(0.34, bh, 0.34), new THREE.MeshStandardMaterial({ color: [0x8a2f2f, 0x2f4d7a, 0x3f6b45, 0xb58a2a, 0x6a3d7a, 0x2f6f7a][(bk + sh) % 6], roughness: 0.55, metalness: 0.06 }));
      book.position.set(-10.48, 2.25 + sh * 1.18 + bh / 2, -2.95 + bk * 0.64); scene.add(book);
      book.userData.book = bd; shelfBooks.push(book);
      /* gold spine label makes each book read as a real book, not a block */
      var lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, bh * 0.6), new THREE.MeshBasicMaterial({ color: 0xf3dfae }));
      lbl.position.set(-10.305, book.position.y, book.position.z); lbl.rotation.y = Math.PI / 2; book.add(lbl); lbl.position.set(0, 0, 0.172); lbl.rotation.set(0, 0, 0);
    }
  }

  /* ---------- snowy window on the back wall ---------- */
  var win = new THREE.Group(); scene.add(win);
  var pane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.4), new THREE.MeshStandardMaterial({ color: 0x1d3a5c, roughness: 0.2, metalness: 0.1, emissive: 0x122a47, emissiveIntensity: 0.9 }));
  pane.position.set(5.92, 3.7, -8.37); win.add(pane);
  var wframeMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.7 });
  [[5.92 - 1.68, 3.7, 0.16, 3.52], [5.92 + 1.68, 3.7, 0.16, 3.52]].forEach(function (a) { var m = new THREE.Mesh(new THREE.BoxGeometry(a[2], a[3], 0.14), wframeMat); m.position.set(a[0], a[1], -8.34); win.add(m); });
  [[5.92, 3.7 - 1.76, 3.52, 0.16], [5.92, 3.7 + 1.76, 3.52, 0.16], [5.92, 3.7, 3.4, 0.09], [5.92, 3.7, 0.09, 3.4]].forEach(function (a) { var m = new THREE.Mesh(new THREE.BoxGeometry(a[2], a[3], 0.14), wframeMat); m.position.set(a[0], a[1], -8.34); win.add(m); });

  /* snow outside (visible through the window) */
  var snowN = 260, snowPos = new Float32Array(snowN * 3);
  for (var sn = 0; sn < snowN; sn++) { snowPos[sn * 3] = 4.2 + Math.random() * 3.4; snowPos[sn * 3 + 1] = 1.8 + Math.random() * 4.0; snowPos[sn * 3 + 2] = -8.55 + Math.random() * 0.12; }
  var snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  var snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.075, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(snow);

  /* ---------- Christmas tree (procedural, interactive) ---------- */
  var treeGroup = new THREE.Group(); treeGroup.position.set(4.5, 0, -5.2); scene.add(treeGroup);
  var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.0, 14), new THREE.MeshStandardMaterial({ color: 0x5a3517, roughness: 0.85 }));
  trunk.position.y = 0.5; treeGroup.add(trunk);
  var greenMats = [0x0f4d2a, 0x14633a, 0x1a7544, 0x0d4426];
  var tiers = [[2.0, 2.6, 1.9], [1.72, 2.3, 2.95], [1.4, 2.0, 3.9], [1.08, 1.8, 4.8], [0.76, 1.5, 5.55]];
  tiers.forEach(function (t, i) {
    var cone = new THREE.Mesh(new THREE.ConeGeometry(t[0], t[1], 22, 2), new THREE.MeshStandardMaterial({ color: greenMats[i % greenMats.length], roughness: 0.82, flatShading: true }));
    cone.position.y = t[2]; treeGroup.add(cone);
    /* fake snow dusting on each tier edge */
    var rim = new THREE.Mesh(new THREE.TorusGeometry(t[0] * 0.72, 0.035, 6, 26), new THREE.MeshStandardMaterial({ color: 0xf4f6ff, roughness: 0.9 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = t[2] - t[1] * 0.2; treeGroup.add(rim);
  });
  var star = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0xffd75e, emissive: 0xffc800, emissiveIntensity: 1.8, metalness: 0.7, roughness: 0.25 }));
  star.position.y = 6.55; star.scale.set(1, 1.45, 0.45); treeGroup.add(star);
  var starLight = new THREE.PointLight(0xffe08a, 14, 9, 2); starLight.position.set(0, 6.55, 0.2); treeGroup.add(starLight);

  var bulbs = [], bulbGeo = new THREE.SphereGeometry(0.095, 12, 12);
  var bulbCols = [0xff3d4e, 0xffc800, 0x39b9ff, 0x59e08e, 0xff7bd5, 0xffffff, 0xff8a2e];
  for (var bl = 0; bl < 64; bl++) {
    var tier = bl % tiers.length, rad = tiers[tier][0] * (0.55 + ((bl * 13) % 10) / 26), ang = bl * 2.39996;
    var bulb = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: bulbCols[bl % bulbCols.length], emissive: bulbCols[bl % bulbCols.length], emissiveIntensity: 1.1 + (bl % 3) * 0.35, metalness: 0.2, roughness: 0.25 }));
    bulb.position.set(Math.cos(ang) * rad, tiers[tier][2] - tiers[tier][1] * 0.45 + ((bl * 7) % 10) * 0.13, Math.sin(ang) * rad);
    treeGroup.add(bulb); bulbs.push({ m: bulb, ph: bl * 0.63, base: 0.9 + (bl % 3) * 0.3 });
  }

  /* gifts under the tree */
  [[0.9, -0.4, 0.85, 0xd23a3a, 0xffc800], [-0.7, -0.25, 0.7, 0x2a6fb0, 0xf7efdf], [0.15, 0.75, 0.55, 0x2f8a55, 0xd9a441]].forEach(function (g, i) {
    var box = new THREE.Mesh(new THREE.BoxGeometry(g[2], g[2] * 0.72, g[2]), new THREE.MeshStandardMaterial({ color: g[3], roughness: 0.55 }));
    box.position.set(4.5 + g[0], g[2] * 0.36, -5.2 + g[1]); box.rotation.y = i * 0.5; scene.add(box);
    var rib1 = new THREE.Mesh(new THREE.BoxGeometry(g[2] * 1.03, g[2] * 0.74, g[2] * 0.13), new THREE.MeshStandardMaterial({ color: g[4], roughness: 0.5, metalness: 0.2 }));
    rib1.position.copy(box.position); rib1.rotation.copy(box.rotation); scene.add(rib1);
    var rib2 = rib1.clone(); rib2.rotation.y += Math.PI / 2; scene.add(rib2);
  });

  /* string lights across the ceiling */
  var lightsN = 46, lightCols = [0xffd27a, 0xffb35c, 0xfff0c2, 0xff8f6b, 0x9fd6ff];
  for (var li = 0; li < lightsN; li++) {
    var t = li / (lightsN - 1);
    var lx = -10 + t * 20, lz = -7.2 + Math.sin(t * Math.PI) * 3.6, ly = 6.8 - Math.sin(t * Math.PI) * 0.55 - Math.sin(t * Math.PI * 3) * 0.12;
    var lb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: lightCols[li % lightCols.length] }));
    lb.position.set(lx, ly, lz); scene.add(lb);
  }

  /* ---------- hanging lanterns with warm glow and gentle sway ---------- */
  var lanterns = [];
  [[-5.8, -2.0], [-0.4, -1.2], [4.9, -2.6], [-3.0, 1.6], [3.2, 1.2]].forEach(function (p, i) {
    var pivot = new THREE.Group(); pivot.position.set(p[0], 7.4, p[1]); scene.add(pivot);
    var cordLen = 1.95 + (i % 2) * 0.35;
    var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, cordLen, 6), new THREE.MeshStandardMaterial({ color: 0x1c140d, roughness: .8 }));
    cord.position.y = -cordLen / 2; cord.castShadow = false; pivot.add(cord);
    var body = new THREE.Group(); body.position.y = -cordLen - 0.02; pivot.add(body);
    var capMat = new THREE.MeshStandardMaterial({ color: 0xb8862f, metalness: 0.85, roughness: 0.28 });
    var topCap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 10), capMat); topCap.position.y = 0; body.add(topCap);
    var glass = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.44, 14), new THREE.MeshStandardMaterial({ color: 0xffd98c, emissive: 0xffb24a, emissiveIntensity: 1.5, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86 }));
    glass.position.y = -0.3; body.add(glass);
    var flame = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); flame.position.y = -0.32; body.add(flame);
    var baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.08, 12), capMat); baseCap.position.y = -0.55; body.add(baseCap);
    var lp = new THREE.PointLight(0xffb85c, 9 + (i % 2) * 2, 8.5, 2); lp.position.y = -0.32; body.add(lp);
    lanterns.push({ pivot: pivot, body: body, light: lp, glass: glass, flame: flame, ph: i * 1.3, base: 9 + (i % 2) * 2 });
  });

  /* ---------- tea table with cups, saucers and books ---------- */
  var table = new THREE.Group(); table.position.set(-2.6, 0, 1.4); scene.add(table);
  var woodMat = new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.32, metalness: 0.25, envMapIntensity: 1.1 });
  var top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.09, 32), woodMat); top.position.y = 0.86; table.add(top);
  var rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.04, 8, 36), new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.3, metalness: 0.3 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; table.add(rim);
  var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.82, 12), woodMat); leg.position.y = 0.41; table.add(leg);
  var foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.08, 20), woodMat); foot.position.y = 0.04; table.add(foot);
  var cupMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d5, roughness: 0.22, metalness: 0.05, envMapIntensity: 1.2 });
  var teaMat = new THREE.MeshStandardMaterial({ color: 0x5a2c10, roughness: 0.25, metalness: 0.1 });
  [[-0.38, 0.3], [0.28, 0.42], [0.42, -0.28]].forEach(function (c, i) {
    var cup = new THREE.Group(); cup.position.set(c[0], 0.91, c[1]); table.add(cup);
    var saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.025, 20), cupMat); saucer.position.y = 0.012; cup.add(saucer);
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.07, 0.16, 18, 1, true), cupMat); body.position.y = 0.1; body.material.side = THREE.DoubleSide; cup.add(body);
    var drink = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.01, 18), teaMat); drink.position.y = 0.165; cup.add(drink);
    var handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 8, 14, Math.PI * 1.15), cupMat); handle.position.set(0.1, 0.1, 0); handle.rotation.z = -Math.PI * 0.55; handle.rotation.y = i * 0.8; cup.add(handle);
  });
  /* a small stack of books and a lit candle on the table */
  var tbook1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.34), new THREE.MeshStandardMaterial({ color: 0x2f4d7a, roughness: 0.5 })); tbook1.position.set(-0.15, 0.955, -0.28); tbook1.rotation.y = 0.35; table.add(tbook1);
  var tbook2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.075, 0.3), new THREE.MeshStandardMaterial({ color: 0x8a2f2f, roughness: 0.5 })); tbook2.position.set(-0.13, 1.035, -0.27); tbook2.rotation.y = 0.62; table.add(tbook2);
  var candle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.26, 12), new THREE.MeshStandardMaterial({ color: 0xf7ecd2, roughness: 0.6 })); candle.position.set(0.02, 1.04, 0.02); table.add(candle);
  var cflame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a6 })); cflame.position.set(0.02, 1.2, 0.02); cflame.scale.y = 1.5; table.add(cflame);
  var candleLight = new THREE.PointLight(0xffb85c, 7, 4.5, 2); candleLight.position.set(0.02, 1.4, 0.02); table.add(candleLight);
  /* incense holder with two sticks on the tea table */
  var incHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 14), new THREE.MeshStandardMaterial({ color: 0xb8862f, metalness: 0.8, roughness: 0.3 })); incHolder.position.set(0.6, 0.935, 0.32); table.add(incHolder);
  var incMat = new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.9 });
  var inc1 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6), incMat); inc1.position.set(0.6, 1.17, 0.32); inc1.rotation.z = 0.12; table.add(inc1);
  var inc2 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 6), incMat); inc2.position.set(0.57, 1.14, 0.36); inc2.rotation.z = -0.18; table.add(inc2);
  var incTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff7a2e })); incTip.position.set(0.626, 1.38, 0.32); table.add(incTip);
  var incTip2 = incTip.clone(); incTip2.position.set(0.538, 1.32, 0.36); table.add(incTip2);

  /* ---------- procedurally synthesised PBR maps (normal + roughness) ---------- */
  function mulberry(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function periodicNoise(cells, seed) {
    var r = mulberry(seed), grid = new Float32Array(cells * cells);
    for (var i = 0; i < grid.length; i++) grid[i] = r();
    return function (u, v) {
      var x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      var sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      var x0 = ((xi % cells) + cells) % cells, x1 = (x0 + 1) % cells, y0 = ((yi % cells) + cells) % cells, y1 = (y0 + 1) % cells;
      var a = grid[y0 * cells + x0], b = grid[y0 * cells + x1], c = grid[y1 * cells + x0], d = grid[y1 * cells + x1];
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    };
  }
  function heightField(size, freq, seed) {
    var d = new Float32Array(size * size);
    var n1 = periodicNoise(Math.max(2, freq), seed * 17 + 3), n2 = periodicNoise(Math.max(4, freq * 2), seed * 31 + 7), n3 = periodicNoise(Math.max(8, freq * 4), seed * 53 + 11);
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var u = x / size, v = y / size;
      d[y * size + x] = (n1(u, v) * 0.58 + n2(u, v) * 0.28 + n3(u, v) * 0.14) * 2 - 1;
    }
    return d;
  }
  function normalFromHeight(size, freq, seed, strength) {
    var h = heightField(size, freq, seed), data = new Uint8Array(size * size * 4);
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var l = h[y * size + (x - 1 + size) % size], r = h[y * size + (x + 1) % size], u = h[((y - 1 + size) % size) * size + x], dn = h[((y + 1) % size) * size + x];
      var nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1, len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      var i = (y * size + x) * 4;
      data[i] = Math.round((nx / len * 0.5 + 0.5) * 255); data[i + 1] = Math.round((ny / len * 0.5 + 0.5) * 255); data[i + 2] = Math.round((nz / len * 0.5 + 0.5) * 255); data[i + 3] = 255;
    }
    var t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  }
  function roughFromHeight(size, freq, seed) {
    var h = heightField(size, freq, seed), data = new Uint8Array(size * size * 4);
    for (var i = 0; i < h.length; i++) { var v = Math.round((h[i] * 0.5 + 0.5) * 180 + 50); data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255; }
    var t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  }
  var nWood = normalFromHeight(128, 3, 1, 3.4), rWood = roughFromHeight(128, 3, 1);
  var nPlaster = normalFromHeight(128, 5, 2, 2.2), rPlaster = roughFromHeight(128, 5, 2);
  var nCork = normalFromHeight(128, 9, 3, 4.2);
  floor.material.normalMap = nWood; floor.material.normalScale = new THREE.Vector2(0.38, 0.38); floor.material.roughnessMap = rWood; floor.material.needsUpdate = true;
  woodMat.normalMap = nWood; woodMat.normalScale = new THREE.Vector2(0.28, 0.28); woodMat.roughnessMap = rWood; woodMat.needsUpdate = true;
  [backWall, leftWall, rightWall].forEach(function (w) { w.material.normalMap = nPlaster; w.material.normalScale = new THREE.Vector2(0.22, 0.22); w.material.roughnessMap = rPlaster; w.material.needsUpdate = true; });
  cork.material.normalMap = nCork; cork.material.normalScale = new THREE.Vector2(0.55, 0.55); cork.material.needsUpdate = true;

  /* ---------- instanced fireflies and drifting embers (one draw call) ---------- */
  var FIRE_N = 90, fireMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffc861, transparent: true, opacity: 0.85 }), FIRE_N);
  fireMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fireMesh.frustumCulled = false; scene.add(fireMesh);
  var fireSeeds = [];
  for (var fi = 0; fi < FIRE_N; fi++) fireSeeds.push({ x: -8 + Math.random() * 17, y: 0.7 + Math.random() * 5.6, z: -7 + Math.random() * 11, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.6 });
  var fireDummy = new THREE.Object3D();

  /* ---------- CPU particle atmospheres: incense smoke + fireworks outside the window ---------- */
  function softDisc() {
    return canvasTex(64, 64, function (g, w, h) { var rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.45, "rgba(255,255,255,.45)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, w, h); });
  }
  var discTex = softDisc();
  /* incense smoke: 90 soft sprites rising from the two stick tips */
  var SMOKE_N = 90, smokePos = new Float32Array(SMOKE_N * 3), smokeSeeds = [];
  for (var si = 0; si < SMOKE_N; si++) {
    var tip = si % 2 ? new THREE.Vector3(0.538, 1.32, 0.36) : new THREE.Vector3(0.626, 1.38, 0.32);
    tip.applyMatrix4(table.matrixWorld);
    smokeSeeds.push({ ox: tip.x, oy: tip.y, oz: tip.z, life: Math.random(), sp: 0.25 + Math.random() * 0.22, dx: (Math.random() - 0.5) * 0.35, dz: (Math.random() - 0.5) * 0.35, ph: Math.random() * 6.28, amp: 0.08 + Math.random() * 0.16 });
  }
  table.updateMatrixWorld(true);
  for (var sj = 0; sj < SMOKE_N; sj++) { var sd = smokeSeeds[sj]; var tip2 = sj % 2 ? new THREE.Vector3(0.538, 1.32, 0.36) : new THREE.Vector3(0.626, 1.38, 0.32); tip2.applyMatrix4(table.matrixWorld); sd.ox = tip2.x; sd.oy = tip2.y; sd.oz = tip2.z; smokePos[sj * 3] = sd.ox; smokePos[sj * 3 + 1] = sd.oy; smokePos[sj * 3 + 2] = sd.oz; }
  var smokeGeo = new THREE.BufferGeometry(); smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  var smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ map: discTex, color: 0xd8dde6, size: 0.19, transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true }));
  smoke.frustumCulled = false; scene.add(smoke);
  /* fireworks through the window: three bursts, 3 colors, loop every few seconds */
  var FW_N = 240, fwPos = new Float32Array(FW_N * 3), fwCol = new Float32Array(FW_N * 3), fwSeeds = [], fwCols = [new THREE.Color(0xffb347), new THREE.Color(0xff5f8f), new THREE.Color(0x8fd3ff), new THREE.Color(0xffe38a)];
  for (var fwi = 0; fwi < FW_N; fwi++) {
    var burst = fwi % 4, col = fwCols[burst];
    var th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), sp = 0.55 + Math.random() * 0.9;
    fwSeeds.push({ vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: 0, delay: burst * 0.9 + Math.random() * 0.25 });
    fwCol[fwi * 3] = col.r; fwCol[fwi * 3 + 1] = col.g; fwCol[fwi * 3 + 2] = col.b;
    fwPos[fwi * 3] = 5.9; fwPos[fwi * 3 + 1] = 4.2; fwPos[fwi * 3 + 2] = -8.3;
  }
  var fwGeo = new THREE.BufferGeometry(); fwGeo.setAttribute("position", new THREE.BufferAttribute(fwPos, 3)); fwGeo.setAttribute("color", new THREE.BufferAttribute(fwCol, 3));
  var fw = new THREE.Points(fwGeo, new THREE.PointsMaterial({ map: discTex, vertexColors: true, size: 0.14, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); fw.frustumCulled = false; scene.add(fw);
  var fwCenters = [[5.9, 4.2], [6.6, 4.9], [5.4, 4.7], [6.3, 3.7]];

  /* ---------- walking readers ---------- */
  var readers = [];
  var coatCols = [0xb84a3c, 0x3c6aa8, 0x4b8a5a, 0x7d5aa6, 0xc9923e, 0x4a7c86];
  for (var ri = 0; ri < 6; ri++) {
    var grp = new THREE.Group();
    var coat = coatCols[ri];
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.95, 12), new THREE.MeshStandardMaterial({ color: coat, roughness: 0.78 }));
    body.position.y = 1.08; grp.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), new THREE.MeshStandardMaterial({ color: [0xe8b48f, 0xd39a74, 0xf0c6a4, 0xb87e58][ri % 4], roughness: 0.75 }));
    head.position.y = 1.74; grp.add(head);
    var hat = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.32, 12), new THREE.MeshStandardMaterial({ color: [0xd23a3a, 0x2f6f7a, 0xf0e9da, 0x3f7d4a][ri % 4], roughness: 0.7 }));
    hat.position.y = 1.98; grp.add(hat);
    var legMat = new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.85 });
    var legL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 8), legMat); legL.position.set(-0.11, 0.36, 0); grp.add(legL);
    var legR = legL.clone(); legR.position.x = 0.11; grp.add(legR);
    scene.add(grp);
    readers.push({ g: grp, legL: legL, legR: legR, cx: -2 + (ri % 3) * 2.3, cz: -2.2 - Math.floor(ri / 3) * 1.4, rx: 1.4 + (ri % 2) * 0.7, rz: 0.75 + (ri % 3) * 0.22, sp: (ri % 2 ? -1 : 1) * (0.16 + ri * 0.022), ph: ri * 1.1 });
  }

  /* ---------- reader trees + wishes on every tree ---------- */
  var TREE_KEY = "tsb_room_trees";
  var activeTree = "official";
  function treeKey(id) { return "tsb_tree_wishes" + (id && id !== "official" ? ":" + id : ""); }
  function loadWishes(id) { try { var a = JSON.parse(localStorage.getItem(treeKey(id || "official")) || "[]"); return Array.isArray(a) ? a.filter(function (x) { return x && x.t; }) : []; } catch (e) { return []; } }
  var wishGroup = new THREE.Group(); treeGroup.add(wishGroup);
  var userTrees = [];
  function clearGroup(g) { while (g.children.length) { var c = g.children.pop(); if (c.geometry) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } } }
  function wishLabelTex(text) {
    return canvasTex(360, 130, function (g, w, h) {
      g.fillStyle = "#fff8e6"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#ffc800"; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = "#2a2118"; g.font = "700 23px 'Space Grotesk',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      var words = String(text).split(" "), lines = [], line = "";
      for (var i = 0; i < words.length; i++) { var test = line ? line + " " + words[i] : words[i]; if (g.measureText(test).width > w - 44 && line) { lines.push(line); line = words[i]; } else line = test; }
      if (line) lines.push(line); lines = lines.slice(0, 3);
      lines.forEach(function (l, idx) { g.fillText(l, w / 2, h / 2 + (idx - (lines.length - 1) / 2) * 28); });
    });
  }
  function addWishLabels(id, group, rad, size, yBase) {
    var ws = loadWishes(id).slice(-6);
    ws.forEach(function (w, i) {
      var ang = -0.9 + i * (1.8 / Math.max(1, ws.length - 1));
      var lab = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * size, 0.4 * size), new THREE.MeshStandardMaterial({ map: wishLabelTex(w.t), emissive: 0xffc861, emissiveIntensity: 0.4, roughness: 0.8, side: THREE.DoubleSide }));
      lab.position.set(Math.sin(ang) * rad, yBase + (i % 3) * 0.62 * size, Math.cos(ang) * rad * 0.7);
      lab.rotation.y = ang * 0.85;
      lab.userData.wish = true;
      group.add(lab);
    });
  }
  function miniTree(name, index) {
    var spots = [[-6.4, -4.9], [-8.1, -2.1], [-4.4, -5.6], [7.4, -2.4]];
    var sp = spots[index % spots.length];
    var g = new THREE.Group(); g.position.set(sp[0], 0, sp[1]); g.scale.setScalar(0.62 + (index % 2) * 0.07);
    var id = "tree" + index;
    g.userData.treeId = id;
    var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x5a3517, roughness: .85 })); tr.position.y = .45; g.add(tr);
    var cc = [0x0f4d2a, 0x14633a, 0x1a7544, 0x0d4426];
    [[1.85, 2.4, 1.7], [1.55, 2.1, 2.75], [1.22, 1.9, 3.65], [0.86, 1.7, 4.45], [0.56, 1.4, 5.1]].forEach(function (t, i) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(t[0], t[1], 18, 2), new THREE.MeshStandardMaterial({ color: cc[(i + index) % 4], roughness: .82, flatShading: true }));
      cone.position.y = t[2]; g.add(cone);
    });
    var st = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xffd75e, emissive: 0xffc800, emissiveIntensity: 1.7, metalness: .7, roughness: .25 })); st.position.y = 5.95; g.add(st);
    var bcols = [0xff5a6a, 0xffd95c, 0x6fd3ff, 0x8ef0ad, 0xff9bdc];
    var bg = new THREE.SphereGeometry(0.085, 10, 10);
    for (var i2 = 0; i2 < 24; i2++) {
      var tier = i2 % 4, rad = [1.85, 1.55, 1.22, 0.86][tier] * (0.55 + ((i2 * 7) % 10) / 26), a = i2 * 2.39996;
      var bl2 = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: bcols[(i2 + index) % 5], emissive: bcols[(i2 + index) % 5], emissiveIntensity: 1.1, roughness: .3 }));
      bl2.position.set(Math.cos(a) * rad, [1.7, 2.75, 3.65, 4.45][tier] - [2.4, 2.1, 1.9, 1.7][tier] * 0.42, Math.sin(a) * rad); g.add(bl2);
    }
    var namePlane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.62), new THREE.MeshBasicMaterial({ map: canvasTex(520, 136, function (gg, w, h) {
      gg.fillStyle = "#fff6df"; gg.fillRect(0, 0, w, h); gg.strokeStyle = "#ffc800"; gg.lineWidth = 8; gg.strokeRect(4, 4, w - 8, h - 8);
      gg.fillStyle = "#2a2118"; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.font = "800 44px 'Space Grotesk', Arial, sans-serif";
      gg.fillText(String(name).slice(0, 12) + "'s tree", w / 2, h / 2);
    }), side: THREE.DoubleSide }));
    namePlane.position.set(0, 6.75, 0); namePlane.userData.treeId = id; g.add(namePlane);
    var wg = new THREE.Group(); g.add(wg);
    scene.add(g);
    userTrees.push({ id: id, name: name, group: g, wg: wg });
  }
  function loadUserTrees() { try { var a = JSON.parse(localStorage.getItem(TREE_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function applyShadows() {
    scene.traverse(function (o) {
      if (!o.isMesh) return;
      var mat = o.material;
      if (mat && mat.transparent && mat.opacity < 0.9) return;
      if (o === snow) return;
      o.castShadow = true; o.receiveShadow = true;
    });
    floor.receiveShadow = true; rug.receiveShadow = true;
  }
  function renderUserTrees() {
    userTrees.forEach(function (t) { scene.remove(t.group); });
    userTrees = [];
    loadUserTrees().slice(0, 4).forEach(function (t, i) { miniTree(t.name || "Reader", i); });
    applyShadows();
    renderWishes();
  }
  function renderWishes() {
    clearGroup(wishGroup);
    addWishLabels("official", wishGroup, 2.35, 1, 2.3);
    userTrees.forEach(function (t) { clearGroup(t.wg); addWishLabels(t.id, t.wg, 2.7, 0.85, 2.3); });
    needRender = true;
  }

  /* ---------- wish dialog ---------- */
  var modal = world.querySelector(".rr-modal"), ta = world.querySelector("textarea");
  function openWish() { wishOpenedAt = Date.now(); modal.hidden = false; setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60); }
  function closeWish() { modal.hidden = true; }
  world.querySelector(".rr-wishbtn").addEventListener("click", function () { activeTree = "official"; openWish(); });
  world.querySelector(".rr-cancel").addEventListener("click", closeWish);
  var wishOpenedAt = 0;
  modal.addEventListener("pointerdown", function (e) {
    if (e.target === modal && Date.now() - wishOpenedAt > 220) closeWish();
  });
  world.querySelector(".rr-treebtn").addEventListener("click", function () {
    var nm = ""; try { nm = window.prompt("Whose tree is this? Type a name (it shows above your tree):", "") || ""; } catch (e) {}
    nm = String(nm).replace(/[<>]/g, "").trim().slice(0, 14);
    if (!nm) return;
    var arr = loadUserTrees(); arr.push({ name: nm, at: Date.now() }); try { localStorage.setItem(TREE_KEY, JSON.stringify(arr.slice(-4))); } catch (e) {}
    renderUserTrees();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e2) {}
  });
  world.querySelector(".rr-save").addEventListener("click", function () {
    var t = String(ta.value || "").trim().slice(0, 100);
    if (!t) { ta.focus(); return; }
    var ws = loadWishes(activeTree); ws.push({ t: t, at: Date.now() }); try { localStorage.setItem(treeKey(activeTree), JSON.stringify(ws.slice(-20))); } catch (e) {}
    ta.value = ""; closeWish(); renderWishes();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e2) {}
  });

  /* ---------- movement + look controls ---------- */
  var keys = {}, pad = {};
  var fine = false;
  try { fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches; } catch (e) {}
  canvas.addEventListener("pointerdown", function (e) { drag = true; moved = 0; lastX = e.clientX; lastY = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} });
  canvas.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.0042; pitch = Math.max(-0.7, Math.min(0.55, pitch - dy * 0.0032));
  });
  canvas.addEventListener("pointerup", function (e) {
    drag = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (er) {}
    if (moved < 6) rayPick(e);
  });
  canvas.addEventListener("pointercancel", function () { drag = false; });
  var bookModal = world.querySelector(".rr-bookmodal");
  var bookOpenedAt = 0;
  function openBook(b) {
    if (!b || !bookModal) return;
    bookOpenedAt = Date.now();
    bookModal.querySelector("h3").textContent = b.title || "This book";
    bookModal.querySelector("p").textContent = (b.author ? "by " + b.author + " \u00B7 " : "") + "Do you want to read this book? Open the summary and 5-step action plan.";
    bookModal.querySelector(".rr-bookgo").setAttribute("href", "book.html?id=" + encodeURIComponent(b.id || ""));
    bookModal.hidden = false;
  }
  function closeBook() { if (bookModal) bookModal.hidden = true; }
  if (bookModal) {
    bookModal.querySelector(".rr-bookcancel").addEventListener("click", closeBook);
    /* close on pointerdown, never on the delayed touch click: a finger tap that
       opens the card used to bounce its ghost click onto the new backdrop and
       close the card at once. Pointerdown also ignores that ghost click. */
    bookModal.addEventListener("pointerdown", function (e) {
      if (e.target === bookModal && Date.now() - bookOpenedAt > 220) closeBook();
    });
  }
  function rayPick(e) {
    var r = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    var ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObjects(scene.children, true);
    for (var hi = 0; hi < hits.length; hi++) {
      var o = hits[hi].object;
      while (o) {
        if (o.userData && o.userData.book) { openBook(o.userData.book); return; }
        if (o.userData && o.userData.treeId) { activeTree = o.userData.treeId; openWish(); return; }
        if (o === treeGroup) { activeTree = "official"; openWish(); return; }
        o = o.parent;
      }
    }
  }
  document.addEventListener("keydown", function (e) {
    if (world.hidden) return;
    var k = e.key.toLowerCase();
    if (k === "escape") { if (bookModal && !bookModal.hidden) closeBook(); else if (!modal.hidden) closeWish(); else closeRoom(); return; }
    if (k === "w" || k === "arrowup") keys.f = 1;
    if (k === "s" || k === "arrowdown") keys.b = 1;
    if (k === "a" || k === "arrowleft") keys.l = 1;
    if (k === "d" || k === "arrowright") keys.r = 1;
  });
  document.addEventListener("keyup", function (e) {
    var k = e.key.toLowerCase();
    if (k === "w" || k === "arrowup") keys.f = 0;
    if (k === "s" || k === "arrowdown") keys.b = 0;
    if (k === "a" || k === "arrowleft") keys.l = 0;
    if (k === "d" || k === "arrowright") keys.r = 0;
  });
  /* mobile joystick: drag the gold knob, the camera walks that way */
  var joy = { x: 0, y: 0, on: false }, joyEl = world.querySelector(".rr-joy"), joyKnob = world.querySelector(".rr-joy__knob");
  function joyMove(e) {
    if (!joy.on || !joyEl) return;
    var r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (e.clientX || 0) - cx, dy = (e.clientY || 0) - cy, max = r.width * 0.34;
    var len = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(1, len / max);
    var ux = dx / len * k, uy = dy / len * k;
    joy.x = ux; joy.y = uy;
    if (joyKnob) joyKnob.style.transform = "translate(" + (ux * max) + "px," + (uy * max) + "px)";
  }
  function joyEnd() { joy.on = false; joy.x = 0; joy.y = 0; if (joyKnob) joyKnob.style.transform = "translate(0,0)"; }
  if (joyEl) {
    joyEl.addEventListener("pointerdown", function (e) { e.preventDefault(); joy.on = true; try { joyEl.setPointerCapture(e.pointerId); } catch (er) {} joyMove(e); });
    joyEl.addEventListener("pointermove", joyMove);
    joyEl.addEventListener("pointerup", joyEnd); joyEl.addEventListener("pointercancel", joyEnd); joyEl.addEventListener("lostpointercapture", joyEnd);
  }

  /* ---------- lifecycle ---------- */
  var raf = 0, last = 0, t = 0, needRender = true, active = false;
  function resize() {
    var w = world.clientWidth || window.innerWidth || 1, h = world.clientHeight || window.innerHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (rtScene && rtBlurA && rtBlurB) sizePost();
  }
  function openRoom() {
    world.hidden = false; openBtn.style.display = "none";
    resize();
    /* on narrow phones step back so the whole board and the tree fit in view */
    if ((world.clientWidth || window.innerWidth) < 640) { camera.position.set(0, 1.65, 9.6); yaw = 0; pitch = -0.02; }
    else { camera.position.set(0, 1.65, 6.2); yaw = 0; pitch = -0.03; }
    active = true; last = 0; if (!raf) raf = requestAnimationFrame(tick);
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
  }
  function closeRoom() {
    modal.hidden = true; world.hidden = true; openBtn.style.display = ""; active = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  openBtn.addEventListener("click", openRoom);
  world.querySelector(".rr-close").addEventListener("click", closeRoom);
  window.addEventListener("resize", function () { if (active) resize(); }, { passive: true });

  /* ---------- planar wall mirror: a second camera renders the room reflected ---------- */
  var MIRROR_X = 10.8, mirrorRT = new THREE.WebGLRenderTarget(512, 512);
  try { mirrorRT.texture.colorSpace = THREE.SRGBColorSpace; } catch (eM) {}
  var mirrorMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: mirrorRT.texture }, textureMatrix: { value: new THREE.Matrix4() } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv4; void main(){ vUv4 = textureMatrix * modelMatrix * vec4(position,1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform sampler2D tDiffuse; varying vec4 vUv4; void main(){ vec3 c = texture2DProj(tDiffuse, vUv4).rgb; vec3 v = vec3(0.88,0.94,1.0); float d = distance(vUv4.xy / vUv4.w, vec2(0.5)); c = mix(c, v, 0.06 + smoothstep(0.3, 0.72, d) * 0.16); gl_FragColor = vec4(c, 1.0); }",
    depthWrite: true
  });
  var mirrorMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.6), mirrorMat); mirrorMesh.position.set(MIRROR_X, 2.7, -0.8); mirrorMesh.rotation.y = -Math.PI / 2; scene.add(mirrorMesh);
  var mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.9, 3.3), new THREE.MeshStandardMaterial({ color: 0xb8862f, metalness: 0.85, roughness: 0.3 })); mirrorFrame.position.set(MIRROR_X + 0.07, 2.7, -0.8); scene.add(mirrorFrame);
  var reflCam = new THREE.PerspectiveCamera();
  var reflMatrix = new THREE.Matrix4(), reflForward = new THREE.Vector3(), reflTarget = new THREE.Vector3(), reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function renderMirror() {
    reflCam.fov = camera.fov; reflCam.aspect = camera.aspect; reflCam.near = camera.near; reflCam.far = camera.far;
    reflCam.position.set(2 * MIRROR_X - camera.position.x, camera.position.y, camera.position.z);
    camera.getWorldDirection(reflForward); reflTarget.copy(camera.position).add(reflForward);
    reflCam.up.set(0, 1, 0); reflCam.lookAt(2 * MIRROR_X - reflTarget.x, reflTarget.y, reflTarget.z);
    reflCam.updateMatrixWorld(true); reflCam.updateProjectionMatrix();
    reflMatrix.copy(reflBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    mirrorMat.uniforms.textureMatrix.value.copy(reflMatrix);
    mirrorMesh.visible = false; mirrorFrame.visible = false; rightWall.visible = false;
    var oldTarget = renderer.getRenderTarget();
    try { renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, reflCam); } catch (eR) {}
    renderer.setRenderTarget(oldTarget);
    mirrorMesh.visible = true; mirrorFrame.visible = true; rightWall.visible = true;
  }

  /* ---------- emissive bloom: threshold + separable blur + additive composite ---------- */
  var rtScene = null, rtBlurA = null, rtBlurB = null, quadScene = null, quadCam = null, quadMesh = null, brightMat = null, blurMat = null, compMat = null;
  try {
    var rtOpt = { type: THREE.HalfFloatType, depthBuffer: true };
    rtScene = new THREE.WebGLRenderTarget(4, 4, rtOpt); rtBlurA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); rtBlurB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    try { rtScene.texture.colorSpace = THREE.SRGBColorSpace; } catch (eC1) {}
    quadScene = new THREE.Scene(); quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quadScene.add(quadMesh);
    var VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
    brightMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = max(c.r, max(c.g, c.b)); float k = smoothstep(0.82, 0.99, l); gl_FragColor = vec4(c * k, 1.0); }" });
    blurMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, res: { value: new THREE.Vector2(1, 1) } }, vertexShader: VS, fragmentShader: "uniform sampler2D tDiffuse; uniform vec2 dir; uniform vec2 res; varying vec2 vUv; void main(){ vec2 px = dir / res; vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227; s += texture2D(tDiffuse, vUv + px * 1.3846).rgb * 0.316; s += texture2D(tDiffuse, vUv - px * 1.3846).rgb * 0.316; s += texture2D(tDiffuse, vUv + px * 3.2308).rgb * 0.070; s += texture2D(tDiffuse, vUv - px * 3.2308).rgb * 0.070; gl_FragColor = vec4(s, 1.0); }" });
    compMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tScene: { value: null }, tBloom: { value: null }, strength: { value: 0.42 } }, vertexShader: VS, fragmentShader: "uniform sampler2D tScene; uniform sampler2D tBloom; uniform float strength; varying vec2 vUv; void main(){ vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * strength; gl_FragColor = vec4(c, 1.0); }" });
    sizePost();
  } catch (eB) { rtScene = null; }
  function sizePost() {
    var w = Math.max(2, canvas.width || world.clientWidth || 2), h = Math.max(2, canvas.height || world.clientHeight || 2);
    rtScene.setSize(w, h); rtBlurA.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); rtBlurB.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
  }
  var frameNo = 0;
  function renderFrame() {
    frameNo++;
    var canMirror = canvas.width >= 700 || (frameNo % 4 === 0);
    if (canMirror) { try { renderMirror(); } catch (eM2) {} }
    if (!rtScene) { renderer.render(scene, camera); return; }
    try {
      renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, camera);
      quadMesh.material = brightMat; brightMat.uniforms.tDiffuse.value = rtScene.texture; renderer.setRenderTarget(rtBlurA); renderer.render(quadScene, quadCam);
      quadMesh.material = blurMat; blurMat.uniforms.tDiffuse.value = rtBlurA.texture; blurMat.uniforms.dir.value.set(1, 0); blurMat.uniforms.res.value.set(rtBlurA.width, rtBlurA.height); renderer.setRenderTarget(rtBlurB); renderer.render(quadScene, quadCam);
      blurMat.uniforms.tDiffuse.value = rtBlurB.texture; blurMat.uniforms.dir.value.set(0, 1); renderer.setRenderTarget(rtBlurA); renderer.render(quadScene, quadCam);
      quadMesh.material = compMat; compMat.uniforms.tScene.value = rtScene.texture; compMat.uniforms.tBloom.value = rtBlurA.texture; renderer.setRenderTarget(null); renderer.clear(); renderer.render(quadScene, quadCam);
    } catch (eP) { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  }

  function tick(now) {
    raf = 0;
    if (!active) return;
    raf = requestAnimationFrame(tick);
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    /* keyboard + joystick combine: joystick y is forward/back, x is strafe */
    var fw = ((keys.f ? 1 : 0) - (keys.b ? 1 : 0)) - joy.y;
    var st = ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) + joy.x;
    fw = Math.max(-1, Math.min(1, fw)); st = Math.max(-1, Math.min(1, st));
    var speed = 2.6 * dt;
    if (fw) { camera.position.x += Math.sin(yaw) * -speed * fw; camera.position.z += Math.cos(yaw) * -speed * fw; }
    if (st) { camera.position.x += Math.cos(yaw) * speed * st; camera.position.z += -Math.sin(yaw) * speed * st; }
    camera.position.x = Math.max(-9.2, Math.min(9.2, camera.position.x));
    camera.position.z = Math.max(-6.6, Math.min(8.6, camera.position.z));
    camera.position.y = 1.65;
    camera.rotation.order = "YXZ"; camera.rotation.y = yaw; camera.rotation.x = pitch;

    if (!reduce) {
      for (var r = 0; r < readers.length; r++) {
        var rd = readers[r], a = t * rd.sp + rd.ph;
        rd.g.position.set(rd.cx + Math.cos(a) * rd.rx, Math.abs(Math.sin(a * 3.1)) * 0.06, rd.cz + Math.sin(a) * rd.rz);
        rd.g.rotation.y = -a + (rd.sp > 0 ? Math.PI : 0);
        rd.legL.rotation.x = Math.sin(t * 6 + rd.ph) * 0.45; rd.legR.rotation.x = -Math.sin(t * 6 + rd.ph) * 0.45;
      }
      for (var b = 0; b < bulbs.length; b++) bulbs[b].m.material.emissiveIntensity = bulbs[b].base + Math.sin(t * 2.2 + bulbs[b].ph) * 0.45;
      star.rotation.y = t * 0.6; star.material.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.35;
      starLight.intensity = 13 + Math.sin(t * 3) * 3;
      var p = snowGeo.attributes.position;
      for (var s = 0; s < snowN; s++) {
        var yy = p.getY(s) - dt * (0.55 + (s % 5) * 0.08);
        if (yy < 1.7) yy = 5.9;
        p.setY(s, yy); p.setX(s, p.getX(s) + Math.sin(t * 0.8 + s) * dt * 0.18);
      }
      p.needsUpdate = true;
      warm.intensity = 24 + Math.sin(t * 2.4) * 3;
      for (var ln = 0; ln < lanterns.length; ln++) {
        var L = lanterns[ln];
        L.body.rotation.z = Math.sin(t * 0.7 + L.ph) * 0.055;
        L.body.rotation.x = Math.cos(t * 0.53 + L.ph) * 0.04;
        var fl = 0.86 + 0.14 * Math.sin(t * 7.3 + L.ph * 3.1) * Math.sin(t * 3.1 + L.ph);
        L.light.intensity = L.base * fl;
        L.glass.material.emissiveIntensity = 1.35 + fl * 0.35;
      }
      cflame.scale.y = 1.4 + Math.sin(t * 9) * 0.18;
      candleLight.intensity = 6.4 + Math.sin(t * 8.2) * 1.1;
      /* instanced fireflies drift through the room */
      for (var fi2 = 0; fi2 < FIRE_N; fi2++) {
        var fs = fireSeeds[fi2];
        fireDummy.position.set(fs.x + Math.sin(t * fs.sp + fs.ph) * 0.4, fs.y + Math.cos(t * fs.sp * 0.8 + fs.ph) * 0.3, fs.z + Math.sin(t * fs.sp * 0.6 + fs.ph) * 0.25);
        fireDummy.scale.setScalar(0.55 + 0.55 * Math.abs(Math.sin(t * 1.4 + fs.ph)));
        fireDummy.updateMatrix(); fireMesh.setMatrixAt(fi2, fireDummy.matrix);
      }
      fireMesh.instanceMatrix.needsUpdate = true;
      /* incense smoke rises from the two sticks and curls with the air */
      var smp = smokeGeo.attributes.position;
      for (var s2 = 0; s2 < SMOKE_N; s2++) {
        var sd2 = smokeSeeds[s2]; sd2.life += dt * (0.1 + sd2.sp * 0.18);
        if (sd2.life > 1) sd2.life -= 1;
        var lf = sd2.life;
        smp.setXYZ(s2, sd2.ox + Math.sin(t * 0.7 + sd2.ph + lf * 4) * sd2.amp * lf + sd2.dx * lf * 1.4, sd2.oy + lf * 1.15, sd2.oz + Math.cos(t * 0.5 + sd2.ph + lf * 3) * sd2.amp * lf + sd2.dz * lf);
      }
      smp.needsUpdate = true;
      /* fireworks bloom outside the window in repeating bursts */
      var fwp = fwGeo.attributes.position, cyc = t % 6.5;
      for (var f2 = 0; f2 < FW_N; f2++) {
        var fseed = fwSeeds[f2], lt = cyc - fseed.delay;
        var fc = fwCenters[f2 % 4];
        if (lt < 0 || lt > 1.9) fwp.setXYZ(f2, fc[0], fc[1], -8.3);
        else fwp.setXYZ(f2, fc[0] + fseed.vx * lt * 2.1, fc[1] + fseed.vy * lt * 1.7 - 0.55 * lt * lt, -8.3);
      }
      fwp.needsUpdate = true;
    }
    renderFrame();
  }
  renderUserTrees();
  resize();
  /* small read-only helpers so tests and dev tools can project 3D points */
  window.TSB_ROOM = {
    objects: function () { return { shelfBooks: shelfBooks, official: treeGroup, userTrees: userTrees }; },
    project: function (v) {
      camera.updateMatrixWorld(true);
      var w = world.clientWidth || window.innerWidth || 1, h = world.clientHeight || window.innerHeight || 1;
      var p = new THREE.Vector3(v.x, v.y, v.z).project(camera);
      return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h };
    },
    activeTree: function () { return activeTree; },
    setView: function (x, z, y) {
      camera.position.set(x, 1.65, z); yaw = y || 0; pitch = 0;
      camera.rotation.order = "YXZ"; camera.rotation.y = yaw; camera.rotation.x = pitch;
      camera.updateMatrixWorld(true);
    },
    cameraPos: function () { return { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: yaw }; }
  };
})();
