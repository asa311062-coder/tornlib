/* 승률판의 대전. 판 번호 하나가 대진·선후공·난수를 모두 정한다 — 같은 번호는 언제나 같은 판이라,
   수치를 고치면 그 수치와 상관있는 판만 골라 다시 돌리고 앞뒤를 그대로 견줄 수 있다.
   · deck: 추천 덱끼리 (한 바퀴에 모든 덱이 한 번씩)   · team: 무작위 인물 6명 + 무작위 마법 14장 (두 판씩 선후공만 바꿈)
   화면(window), 일꾼(Worker), Node 가 함께 쓴다 */
(function battles(root) {
  'use strict';
  const inPage = typeof document !== 'undefined', inNode = typeof module !== 'undefined' && module.exports;
  if (!root.TLEngine) inNode ? require('./engine.js') : importScripts('engine.js?v=125');
  const E = root.TLEngine, HEROES = E.CHARS.filter(c => !c.summon).map(c => c.id), SPELLS = E.SPELLS.map(s => s.id), HALF = E.AI_DECKS.length >> 1;

  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (x + 0x6D2B79F5) | 0;
      let t = Math.imul(x ^ x >>> 15, 1 | x);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  function randomTeam(rand) {
    const order = shuffle(HEROES, rand), chars = [];
    for (const id of order) if (chars.length < 3 && E.canStart(id, chars)) chars.push(id);
    for (const id of order) if (chars.length < 6 && !chars.includes(id) && E.rareOk(chars.concat(id))) chars.push(id);
    return { chars, spells: shuffle(SPELLS, rand).slice(0, 14) };
  }
  /** i번째 판의 두 편과 선공 */
  function pair(pool, i) {
    if (pool === 'team') { const rand = rng(5e8 + (i >> 1)); return { sides: [randomTeam(rand), randomTeam(rand)], first: i & 1, seed: 1 + Math.floor(rand() * 2147483645) }; }
    const lap = Math.floor(i / HALF), at = 2 * (i % HALF), order = shuffle(E.AI_DECKS, rng(1e6 + lap));
    return { sides: [order[at], order[at + 1]], first: lap & 1, seed: 1 + Math.floor(rng(2e9 + i)() * 2147483645) };
  }
  /** 한 판을 두고 세 글자로 적는다: 승패와 라운드 · 두 편에서 실제로 나온 인물 */
  function play(pool, i) {
    const { sides, first, seed } = pair(pool, i), teams = sides.map(t => E.buildTeam(t.chars, t.spells));
    const s = E.playOut({ seed, first, decks: teams.map(t => t.deck), formations: teams.map(t => t.formation), plans: sides.map(t => t.plan || null) });
    const out = [0, 0];
    for (const u of s.stats.spawns) { const at = sides[u.side].chars.indexOf(u.cid); if (at >= 0) out[u.side] |= 1 << at; }
    return String.fromCharCode(48 + (s.winner + 1) * 25 + Math.min(24, s.round), 48 + out[0], 48 + out[1]);
  }
  /** 세 글자 → { win: 이긴 편(-1 무승부), round, out } */
  const read = code => { const v = code.charCodeAt(0) - 48; return { win: Math.floor(v / 25) - 1, round: v % 25, out: [code.charCodeAt(1) - 48, code.charCodeAt(2) - 48] }; };

  const API = { pair, play, read, LAP: HALF };
  if (inNode) module.exports = API;
  else if (inPage) { root.Battles = API; root.battleWorker = battles; }
  else {
    let run = 0;
    root.onmessage = ({ data }) => {
      if (data.run !== run) { E.applyBalance(data.patch); run = data.run; }
      root.postMessage({ run, pool: data.pool, list: data.list.map(i => { try { return [i, play(data.pool, i)]; } catch (e) { return [i, null, String(e.message || e)]; } }) });
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
