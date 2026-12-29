// node shot.mjs '<A>' '<B>' '<js>' '<times|a:b:step>' out [w h phone dpr] [pre-js]
import { open, setup, film, drain } from './h.mjs';
const [A, B, js, ts, out, w = 960, h = 540, phone = 0, dpr = 1, pre = ''] = process.argv.slice(2);
const times = ts.includes(':') ? (([a, b, s]) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s))(ts.split(':').map(Number)) : ts.split(',').map(Number);
const t0 = Date.now(), H = await open({ w: +w, h: +h, phone: !!+phone, dpr: +dpr });
await setup(H.p, eval('(' + A + ')'), eval('(' + B + ')'));
if (pre) await H.p.evaluate(s => (0, eval)(s), pre);
await H.p.waitForTimeout(3200);
await film(H.p, js, times, out);
console.log('ms', Date.now() - t0, 'end', await drain(H.p));
console.log([...new Set(H.errs)].filter(e => !/KHR_parallel|cloud TypeError/.test(e)).slice(0, 12).join('\n'));
await H.close();
