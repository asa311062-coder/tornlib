// 검증용: 게임을 띄우고 시계를 손으로 돌리며 장면을 찍는다
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(new URL(import.meta.url).pathname), ROOT = path.dirname(HERE), TH = HERE + '/node_modules/three';
const MIME = { html:'text/html', js:'text/javascript', webp:'image/webp', jpg:'image/jpeg', png:'image/png', json:'application/json', css:'text/css' };
export async function open({ w = 960, h = 540, phone = false, dpr = 1, query = '' } = {}) {
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    fs.readFile(f.endsWith('/') ? f + 'index.html' : f, (e, d) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'text/html' }), r.end(d)));
  }).listen(0);
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const cx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: 'block', ...(phone ? { hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {}) });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGE ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/net::ERR|Failed to load resource|GPU stall|GL Driver/.test(t)) errs.push(m.type() + ' ' + t.slice(0, 1500)); } });
  await p.route('**/*', rt => {
    const u = rt.request().url();
    if (u.includes('localhost:' + port)) return rt.continue();
    const m = u.match(/three@0\.160\.0\/(.+)$/);
    if (m) return rt.fulfill({ path: path.join(TH, m[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    return rt.abort();
  });
  await p.goto(`http://localhost:${port}/index.html${query}`);
  await p.waitForFunction(() => window.__TL && !document.getElementById('boot')?.offsetParent, null, { timeout: 240000 }).catch(e => errs.push('BOOT ' + e.message));
  await p.waitForTimeout(3000); await p.keyboard.press('Enter'); await p.mouse.click(w / 2, h - 5); await p.waitForTimeout(900); await p.evaluate(() => document.getElementById('boot')?.remove());
  return { p, b, errs, async close() { await b.close(); srv.close(); } };
}
/** 편성: {칸: 인물} */
export async function setup(p, A, B, seed = 7) {
  await p.evaluate(async ([A, B, seed]) => { const T = window.__TL; await T.setup(A, B, seed); }, [A, B, seed]);
  await p.waitForTimeout(500);
}
/** 행동을 시작하고 시계를 손으로 돌리며 times(ms) 마다 찍는다 */
export async function film(p, start, times, out, { step = 1000 / 60 } = {}) {
  await p.evaluate(s => { const T = window.__TL; T.setManual(true); window.__done = false; window.__err = null; Promise.resolve((0, eval)(s)).then(() => (window.__done = true), e => (window.__err = String(e && e.stack || e))); }, start);
  let t = 0; const files = [];
  for (const at of times) {
    await p.evaluate(async ([n]) => { const T = window.__TL; for (let i = 0; i < n; i++) { T.tickOnly(); await null; if (i % 4 === 3) await new Promise(r => setTimeout(r, 0)); } }, [Math.max(0, Math.round((at - t) / (1000 / 60)))]);
    t = at;
    await p.evaluate(() => window.__TL.step(1000 / 60));
    const f = `${out}_${String(Math.round(at)).padStart(5, '0')}.png`;
    await p.screenshot({ path: f }); files.push(f);
  }
  return files;
}
export const drain = p => p.evaluate(async () => { for (let i = 0; i < 4000 && !window.__done && !window.__err; i++) { window.__TL.tickOnly(); if (i % 3 === 2) await new Promise(r => setTimeout(r, 0)); } return [window.__done, window.__err]; });
