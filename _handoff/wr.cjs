// 덱 승률: node wr.cjs <판 배수> <덱id...>  — 모든 다른 덱과 선후공 번갈아
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const E = require(__dirname + '/../balance/engine.js');
if (process.env.PATCH) E.applyBalance(JSON.parse(process.env.PATCH));
if (process.env.DECK) for (const [k, v] of Object.entries(JSON.parse(process.env.DECK))) Object.assign(E.AI_DECKS.find(d => d.id === k), v);
const [laps, ...ids] = process.argv.slice(2);
const only = process.env.VS ? process.env.VS.split(',') : null;
function run(jobs) { const r = {}; for (const [id, foe, k] of jobs) { const A = E.AI_DECKS.find(d => d.id === id), B = E.AI_DECKS.find(d => d.id === foe), t = [A, B].map(d => E.buildTeam(d.chars, d.spells));
  const s = E.playOut({ seed: 1000 + k * 7919 + foe.length * 31 + foe.charCodeAt(0) * 17 + foe.charCodeAt(1), first: k & 1, decks: t.map(x => x.deck), formations: t.map(x => x.formation), plans: [A.plan, B.plan] });
  const o = r[id] ||= { n: 0, w: 0, rd: 0, use: {}, fu: {}, vs: {} }; o.n++; o.w += s.winner === 0 ? 1 : s.winner === -1 ? .5 : 0; o.rd += s.round;
  const v = o.vs[B.kind] ||= [0, 0]; v[0]++; v[1] += s.winner === 0 ? 1 : 0;
  for (const u in s.stats.use) if (A.chars.slice(3).some(c => u.startsWith(c + ':')) && E.CHAR[u.split(':')[0]].rar === 'legend' && !B.chars.includes(u.split(':')[0])) o.use[u] = (o.use[u] || 0) + s.stats.use[u];
  for (const f in s.stats.fu || {}) if (['gravity', 'canvas'].includes(f)) o.fu[f] = (o.fu[f] || 0) + s.stats.fu[f]; } return r; }
if (isMainThread) {
  const jobs = []; for (const id of ids) for (const f of E.AI_DECKS) if (f.id !== id && (!only || only.includes(f.kind))) for (let k = 0; k < +laps * 2; k++) jobs.push([id, f.id, k]);
  const N = 2, all = {}; let live = N;
  for (let i = 0; i < N; i++) new Worker(__filename, { argv: process.argv.slice(2), workerData: jobs.filter((_, j) => j % N === i) }).on('message', r => { for (const id in r) { const a = all[id] ||= { n: 0, w: 0, rd: 0, use: {}, fu: {}, vs: {} }, b = r[id]; a.n += b.n; a.w += b.w; a.rd += b.rd; for (const k in b.use) a.use[k] = (a.use[k] || 0) + b.use[k]; for (const k in b.fu) a.fu[k] = (a.fu[k] || 0) + b.fu[k]; for (const k in b.vs) { const v = a.vs[k] ||= [0, 0]; v[0] += b.vs[k][0]; v[1] += b.vs[k][1]; } } }).on('error', e => { console.error(e); process.exit(1); }).on('exit', () => { if (--live) return; for (const id in all) { const a = all[id]; console.log(id, a.n + '판', (100 * a.w / a.n).toFixed(1) + '%', 'R' + (a.rd / a.n).toFixed(1), Object.entries(a.use).map(([k, v]) => k + ' ' + (v / a.n).toFixed(2)).join(' '), JSON.stringify(a.fu), Object.entries(a.vs).map(([k, v]) => k + (100 * v[1] / v[0]).toFixed(0)).join(' ')); } });
} else { parentPort.postMessage(run(workerData)); }
