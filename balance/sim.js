(function runBalanceWorker() {
  if (typeof window !== 'undefined') {
    if (location.protocol === 'file:') window.localBattleWorker = runBalanceWorker;
    return;
  }
/* 승률 시험 — 일꾼(Worker) 하나가 맡은 판을 게임과 같은 규칙·AI로 끝까지 둔다 */
if (!self.TLEngine) importScripts('engine.js');
const E = TLEngine;

/** 한 판의 양쪽 편성. 같은 번호면 언제나 같은 편성이라 '게시 중'과 '편집 중'을 같은 판으로 견줄 수 있다 */
function teams(i, mode, focus) {
  let x = (i * 48271 + 11) % 2147483647;
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 5; k++) rand();
  if (mode === 'decks') { const a = E.aiDeck(rand), b = E.aiDeck(rand, a.deckId); return [a, b]; }
  const pick = () => { const t = E.randomTeam(rand); return Object.assign({ chars: t }, E.buildTeam(t)); };
  const a = pick(), b = pick();
  if (focus && !a.chars.includes(focus)) {
    const rare = !!E.CHAR[focus].rar, at = rare ? Math.max(0, a.chars.findIndex(c => E.CHAR[c].rar)) || 5 : Math.floor(rand() * 5);
    a.chars = a.chars.slice(); a.chars[at] = focus; Object.assign(a, E.buildTeam(a.chars));
  }
  return [a, b];
}

onmessage = ({ data }) => {
  const { patches, from, to, mode, focus } = data;
  for (let i = from; i < to; i++) {
    const t = teams(i, mode, focus), swap = i % 2, pair = swap ? [t[1], t[0]] : t;
    const games = patches.map(p => {
      E.applyBalance(p);
      try {
        const s = E.playOut({ seed: i + 1, first: (i >> 1) & 1, decks: pair.map(x => x.deck), formations: pair.map(x => x.formation), plans: pair.map(x => x.plan || null) });
        return { win: s.winner < 0 ? -1 : swap ? 1 - s.winner : s.winner, rounds: s.round };
      } catch (e) { return null; }
    });
    postMessage({ i, chars: t.map(x => x.chars), decks: t.map(x => x.deckName || ''), games });
  }
  postMessage({ done: true });
};

})();
