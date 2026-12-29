/* Layout shift harness: index.html + graveyard.html at mobile/desktop, slow 4G, no cache. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LABEL = process.argv[2] || 'before';
const BASE = 'http://127.0.0.1:8765/';
const OUT = path.join(__dirname, '..', 'out', 'layout-shift', LABEL);
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = [
  ['index', 'index.html'],
  ['graveyard', 'graveyard.html']
];
const VIEWPORTS = [
  ['mobile', { width: 390, height: 844 }, true],
  ['desktop', { width: 1440, height: 900 }, false]
];

const INIT = () => {
  window.__shifts = [];
  const sel = (n) => {
    if (!n || !n.tagName) return '?';
    const parts = [];
    let e = n, d = 0;
    while (e && e.nodeType === 1 && d < 3) {
      let s = e.tagName.toLowerCase();
      if (e.id) s += '#' + e.id;
      const c = String(e.className || '').split(/\s+/).filter(Boolean).slice(0, 3);
      if (c.length) s += '.' + c.join('.');
      parts.unshift(s);
      e = e.parentElement; d++;
    }
    return parts.join('>');
  };
  const flash = (r) => {
    try {
      if (!r || window.__flashOff) return;
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;border:3px solid red;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;transition:opacity .8s;';
      (document.body || document.documentElement).appendChild(d);
      setTimeout(() => { d.style.opacity = '0'; }, 700);
      setTimeout(() => d.remove(), 1600);
    } catch (e) {}
  };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const sources = (e.sources || []).map((s) => ({
        node: sel(s.node),
        interactive: !!(s.node && s.node.parentElement && s.node.parentElement.closest('a, button, input, select, textarea, [role=button], [role=tab]')),
        from: s.previousRect ? [Math.round(s.previousRect.left), Math.round(s.previousRect.top), Math.round(s.previousRect.width), Math.round(s.previousRect.height)] : null,
        to: s.currentRect ? [Math.round(s.currentRect.left), Math.round(s.currentRect.top), Math.round(s.currentRect.width), Math.round(s.currentRect.height)] : null
      }));
      window.__shifts.push({ t: Math.round(e.startTime), value: e.value, afterInput: e.hadRecentInput, sources });
      sources.forEach((s) => { if (s.to) flash({ left: s.to[0], top: s.to[1], width: s.to[2], height: s.to[3] }); });
    }
  }).observe({ type: 'layout-shift', buffered: true });
};

function cls(shifts) {
  const s = shifts.filter((x) => !x.afterInput).sort((a, b) => a.t - b.t);
  let max = 0, i = 0;
  while (i < s.length) {
    let j = i, end = s[i].t + 5000, prev = s[i].t, sum = 0;
    while (j < s.length && s[j].t < end && (j === i || s[j].t - prev < 1000)) { sum += s[j].value; prev = s[j].t; j++; }
    if (sum > max) max = sum;
    i = j;
  }
  return max;
}

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const rows = [];
  for (const [rname, route] of ROUTES) {
    for (const [vname, vp, mobile] of VIEWPORTS) {
      const label = rname + '-' + vname;
      const ctx = await browser.newContext({
        viewport: vp, isMobile: mobile, hasTouch: mobile,
        recordVideo: { dir: OUT, size: { width: vp.width, height: vp.height } }
      });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 562.5 * 0.9, downloadThroughput: 1.6 * 1024 * 1024 / 8 * 0.9, uploadThroughput: 750 * 1024 / 8 * 0.9
      });
      if (mobile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.addInitScript(INIT);
      const errors = [];
      page.on('pageerror', (e) => errors.push('JS: ' + e.message.slice(0, 90)));
      await page.goto(BASE + route, { waitUntil: 'load', timeout: 120000 }).catch((e) => errors.push('load: ' + e.message.slice(0, 60)));
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(3000);
      const res = await page.evaluate(() => ({
        shifts: window.__shifts,
        url: location.pathname + location.search,
        sw: document.documentElement.scrollWidth, iw: innerWidth,
        font: document.fonts ? document.fonts.status : 'n/a'
      }));
      const vid = page.video();
      await ctx.close();
      if (vid) { const vpth = await vid.path(); fs.renameSync(vpth, path.join(OUT, label + '.webm')); }
      const loadShifts = res.shifts;
      rows.push({ label, url: res.url, cls: +cls(loadShifts).toFixed(4), shifts: loadShifts.length, interactive: loadShifts.filter((s) => s.sources.some((x) => x.interactive)).length, sw: res.sw, iw: res.iw, font: res.font, errors, loadShifts });
    }
  }
  const md = ['# Layout shift report — ' + LABEL, '', '| Page | Width | Loaded URL | CLS | Shifts | Interactive moved | Overflow |', '|---|---|---|---|---|---|---|'];
  for (const r of rows) md.push('| ' + r.label + ' | ' + r.iw + 'px | ' + r.url + ' | ' + r.cls + ' | ' + r.shifts + ' | ' + r.interactive + ' | ' + (r.sw > r.iw + 1 ? 'YES ' + r.sw : 'no') + ' |');
  md.push('', '## Shifts', '');
  for (const r of rows) {
    md.push('### ' + r.label + (r.errors.length ? ' (errors: ' + r.errors.join('; ') + ')' : ''));
    if (!r.loadShifts.length) { md.push('- none', ''); continue; }
    for (const s of r.loadShifts) {
      md.push('- t=' + s.t + 'ms score=' + s.value.toFixed(4) + (s.afterInput ? ' (after input)' : ''));
      for (const x of s.sources) md.push('  - ' + x.node + (x.interactive ? ' [interactive]' : '') + ' ' + JSON.stringify(x.from) + ' -> ' + JSON.stringify(x.to));
    }
    md.push('');
  }
  fs.writeFileSync(path.join(OUT, 'report.md'), md.join('\n'));
  for (const r of rows) console.log(r.label.padEnd(18), 'cls=' + r.cls, 'shifts=' + r.shifts, 'inter=' + r.interactive, 'url=' + r.url, r.errors.length ? 'ERR ' + r.errors.join('; ') : '');
  await browser.close();
})();
