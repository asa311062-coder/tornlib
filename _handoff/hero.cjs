// 무작위 편성에서 전설끼리 승률 비교 (전설 1명 + 나머지 무작위, 상대도 무작위)
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const E = require(__dirname + '/../balance/engine.js');
if (process.env.PATCH) E.applyBalance(JSON.parse(process.env.PATCH));
const ids = process.argv[3].split(','), N = +process.argv[2];
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SP = E.SPELLS.map(s => s.id), C = E.CHARS.filter(c => !c.summon && !E.isGrand(c)).map(c => c.id);
const mix = (l, r) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const team = (r, h) => { const o = mix(C, r), t = []; for (const c of o) if (t.length < 3 && E.canStart(c, t)) t.push(c); t.push(h); for (const c of o) if (t.length < 6 && !t.includes(c) && E.rareOk(t.concat(c))) t.push(c); return E.buildTeam(t, ['invite', 'invite', ...mix(SP, r).slice(0, 12)]); };
if (isMainThread) { const a = {}; let live = 2; for (let k = 0; k < 2; k++) new Worker(__filename, { argv: process.argv.slice(2), workerData: k }).on('message', m => { for (const h in m) { a[h] = a[h] || [0, 0]; a[h][0] += m[h][0]; a[h][1] += m[h][1]; } }).on('exit', () => { if (!--live) console.log(Object.entries(a).map(([h, [n, w]]) => h + ' ' + (100 * w / n).toFixed(1)).join('  ')); }); }
else { const o = {}; for (let i = workerData; i < N; i += 2) for (const h of ids) { const r = rng(i * 77 + 5), foe = ids[Math.floor(r() * ids.length)], B = team(r, foe), A = team(r, h); const s = E.playOut({ seed: i + 1, first: i & 1, decks: [A.deck, B.deck], formations: [A.formation, B.formation] }); (o[h] ||= [0, 0])[0]++; o[h][1] += s.winner === 0 ? 1 : s.winner < 0 ? .5 : 0; } parentPort.postMessage(o); }
