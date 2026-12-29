/* Build 438 · rich house-style covers for the 97 newer books (435 + 438).
   Same visual language as the library: muted grounds, serif display title,
   category label and year up top, one drawn motif, author and imprint below,
   light paper grain. Deterministic. Run: node tools/covers-rich.js
*/
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");

const FAMILIES = [
  { test: /money|finance|invest|econ|business|startup|market|trade/i, key: "money" },
  { test: /power|strategy|history|politic|war|law|society/i, key: "power" },
  { test: /psych|mind|habit|emotion|people|leader/i, key: "mind" },
  { test: /health|body|diet|food|sleep|fitness|medic|weight/i, key: "health" },
  { test: /parent|family|love|relation|self|memoir|biography/i, key: "heart" },
  { test: /science|physic|math|nature|planet|climate|animal|brain|gene|tech|future|ai|digital|reading|writing|creativ/i, key: "science" },
  { test: /philosoph|spirit|relig|stoic/i, key: "philosophy" }
];
const LOOKS = {
  money:     { mode: "paper", bg: "#F4EDDD", ink: "#16130F", accent: "#1F6F50", soft: "#E7DDC7" },
  power:     { mode: "deep",  bg: "#211C12", ink: "#F4EDDD", accent: "#B3261E", soft: "#3A3124" },
  mind:      { mode: "paper", bg: "#F5EEE0", ink: "#1B1A18", accent: "#7B5EA7", soft: "#E8DDCB" },
  health:    { mode: "paper", bg: "#F2EEE3", ink: "#182C2B", accent: "#1F6F6B", soft: "#DDE7E2" },
  heart:     { mode: "paper", bg: "#F7EFE4", ink: "#2A1D22", accent: "#B2556A", soft: "#EBDDCC" },
  science:   { mode: "deep",  bg: "#1B3740", ink: "#F5EEDD", accent: "#E3A94D", soft: "#264854" },
  philosophy:{ mode: "paper", bg: "#F3EDDD", ink: "#241D17", accent: "#8A6A2E", soft: "#E6DBC4" },
  default:   { mode: "deep",  bg: "#1A2A44", ink: "#F5EEDD", accent: "#D9A441", soft: "#263A58" }
};
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function lookFor(cat, id) {
  for (const f of FAMILIES) if (f.test.test(String(cat || ""))) return { key: f.key, look: LOOKS[f.key] };
  const keys = Object.keys(LOOKS).filter((k) => k !== "default");
  const k = keys[hash32(id) % keys.length];
  return { key: k, look: LOOKS[k] };
}

/* ---------- simple line motifs (drawn on a 200x200 box) ---------- */
function motif(kind, ink, accent) {
  const S = 'fill="none" stroke="' + ink + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"';
  const F = 'fill="' + ink + '"';
  switch (kind) {
    case "money":
      return '<circle cx="100" cy="100" r="62" ' + S + '/><path d="M100 52v96M118 72c-6-8-36-10-36 12 0 14 16 16 24 20 12 5 18 9 18 20 0 18-30 20-42 8" ' + S + '/>';
    case "power":
      return '<path d="M52 140h96M58 140l-8-62 30 26 20-50 20 50 30-26-8 62" ' + S + '/><circle cx="100" cy="160" r="7" ' + F + '/>';
    case "mind":
      return '<path d="M68 150v-20a34 34 0 0 1-4-62 42 42 0 0 1 78 12 32 32 0 0 1 2 62v8" ' + S + '/><path d="M100 54v96M82 86h36M80 116h40" ' + S + '/>';
    case "health":
      return '<path d="M100 44c-18 32-38 52-38 78a38 38 0 0 0 76 0c0-26-20-46-38-78z" ' + S + '/><path d="M86 124c6 10 18 12 28 4" ' + S + '/>';
    case "heart":
      return '<path d="M100 154s-52-30-52-68a28 28 0 0 1 52-14 28 28 0 0 1 52 14c0 38-52 68-52 68z" ' + S + '/>';
    case "science":
      return '<circle cx="100" cy="100" r="18" ' + S + '/><ellipse cx="100" cy="100" rx="66" ry="26" ' + S + '/><ellipse cx="100" cy="100" rx="66" ry="26" transform="rotate(60 100 100)" ' + S + '/><ellipse cx="100" cy="100" rx="66" ry="26" transform="rotate(-60 100 100)" ' + S + '/>';
    case "philosophy":
      return '<circle cx="100" cy="100" r="56" ' + S + '/><path d="M70 150h60M78 62h44l-22 36 22 36H78l22-36z" ' + S + '/>';
    default:
      return '<rect x="56" y="46" width="88" height="112" rx="8" ' + S + '/><path d="M56 84h88M76 112h48M76 132h34" ' + S + '/>';
  }
}
function wrap(title, maxChars) {
  const clean = String(title || "").replace(/\s+/g, " ").trim();
  const words = clean.split(" ");
  const lines = []; let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) cur = (cur + " " + w).trim();
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function grain(id) {
  return '<filter id="grain' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".055"/></feComponentTransfer></filter>';
}
function cover(b, seq) {
  const cat = String(b.category || "TheSmallBook Library");
  const fam = lookFor(cat, b.id);
  const L = fam.look;
  const gid = seq;
  let titleLines = wrap(b.title, 14);
  let fs0 = 66;
  while (titleLines.length > 4 && fs0 > 42) { fs0 -= 6; titleLines = wrap(b.title, Math.floor(14 * 66 / fs0)); }
  if (titleLines.length > 5) titleLines = titleLines.slice(0, 5);
  const author = /^unknown$/i.test(b.author || "") ? "THE SMALLBOOK ORIGINAL" : String(b.author || "").toUpperCase();
  const year = String(b.year || "");
  let body = "";
  if (L.mode === "deep") {
    const totalH = (titleLines.length - 1) * Math.round(fs0 * 1.12);
    const startY = 470 - Math.round(totalH / 2);
    const t = titleLines.map((l, i) => '<tspan x="58" dy="' + (i === 0 ? 0 : Math.round(fs0 * 1.12)) + '">' + esc(l) + "</tspan>").join("");
    body += '<circle cx="300" cy="250" r="128" fill="' + L.accent + '" opacity=".95"/>' +
      '<g transform="translate(200 150) scale(.9)" opacity=".92">' + motif(fam.key, "#16130F", L.accent) + "</g>" +
      '<text x="58" y="' + startY + '" fill="' + L.ink + '" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="' + fs0 + '">' + t + "</text>" +
      '<rect x="58" y="' + (startY + totalH + 34) + '" width="86" height="7" rx="3" fill="' + L.accent + '"/>' +
      '<text x="58" y="772" fill="' + L.ink + '" font-family="Arial,Helvetica,sans-serif" font-size="26" font-weight="700" letter-spacing="3.5">' + esc(author) + "</text>" +
      '<text x="58" y="850" fill="' + L.accent + '" font-family="Arial,Helvetica,sans-serif" font-size="18" letter-spacing="5">THESMALLBOOK · ORIGINAL SUMMARY</text>';
  } else {
    const totalH = (titleLines.length - 1) * Math.round(fs0 * 1.12);
    const startY = 300;
    const t = titleLines.map((l, i) => '<tspan x="58" dy="' + (i === 0 ? 0 : Math.round(fs0 * 1.12)) + '">' + esc(l) + "</tspan>").join("");
    body += '<text x="58" y="' + startY + '" fill="' + L.ink + '" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="' + fs0 + '">' + t + "</text>" +
      '<rect x="58" y="' + (startY + totalH + 30) + '" width="82" height="7" rx="3" fill="' + L.accent + '"/>' +
      '<rect x="422" y="604" width="124" height="124" rx="22" fill="' + L.accent + '"/>' +
      '<rect x="430" y="612" width="108" height="108" rx="16" fill="none" stroke="' + L.bg + '" stroke-opacity=".35" stroke-width="2"/>' +
      '<g transform="translate(442 624) scale(.42)">' + motif(fam.key, L.bg, L.accent) + "</g>" +
      '<text x="58" y="770" fill="' + L.ink + '" font-family="Arial,Helvetica,sans-serif" font-size="26" font-weight="700" letter-spacing="3.5">' + esc(author) + "</text>" +
      '<text x="58" y="850" fill="' + L.accent + '" font-family="Arial,Helvetica,sans-serif" font-size="18" letter-spacing="5">THESMALLBOOK · ORIGINAL SUMMARY</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900" role="img" aria-label="' + esc(b.title) + " cover" + '">\n' +
    "<title>" + esc(b.title) + " by " + esc(b.author || "TheSmallBook") + "</title>\n" +
    "<defs>" +
      '<linearGradient id="bg' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + L.bg + '"/><stop offset=".55" stop-color="' + L.soft + '"/><stop offset="1" stop-color="' + L.bg + '"/></linearGradient>' +
      grain(gid) +
    "</defs>\n" +
    '<rect width="600" height="900" fill="url(#bg' + gid + ')"/>\n' +
    '<rect width="14" height="900" fill="' + L.accent + '"/>\n' +
    '<rect width="600" height="900" filter="url(#grain' + gid + ')" opacity=".9"/>\n' +
    '<circle cx="520" cy="770" r="190" fill="' + L.accent + '" opacity=".08"/>\n' +
    '<circle cx="90" cy="110" r="52" fill="' + L.accent + '" opacity=".10"/>\n' +
    '<text x="58" y="76" fill="' + L.accent + '" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="700" letter-spacing="4.5">' + esc(cat.toUpperCase().slice(0, 30)) + "</text>\n" +
    '<text x="542" y="76" text-anchor="end" fill="' + L.ink + '" opacity=".7" font-family="Arial,Helvetica,sans-serif" font-size="17" letter-spacing="2">' + esc(year) + "</text>\n" +
    '<line x1="58" y1="98" x2="542" y2="98" stroke="' + L.ink + '" stroke-opacity=".22" stroke-width="1.5"/>\n' +
    body + "\n" +
    '<line x1="58" y1="820" x2="542" y2="820" stroke="' + L.ink + '" stroke-opacity=".18" stroke-width="1.5"/>\n' +
    "</svg>\n";
}

const lib = require(path.join(ROOT, "tools/pseo/lib.js"));
const books = lib.loadBooks();
let n = 0;
books.forEach((b, i) => {
  if (!b.cover || !b.cover.endsWith(".svg")) return;
  const out = path.join(ROOT, b.cover);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, cover(b, i), "utf8");
  n++;
});
console.log("rich svg covers written:", n);
