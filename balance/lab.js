/* 승률판의 기록. 판마다 결과를 들고 있다가, 수치가 바뀌면 상관있는 판만 지우고 다시 채운다.
   base: 게시 중인 수치의 기록 · cur: 편집 중인 수치의 기록 (바뀐 곳과 상관없는 판은 base 와 같다) */
window.BalanceLab = class {
  /** touch(경로) → 그 수치와 상관있는 인물·마법 id 들. '*' 이면 모든 판 */
  constructor({ version, shipped, touch, onStep, onIdle }) {
    Object.assign(this, { version, touch, onStep, onIdle, run: 0, on: true, front: 'team', workers: [], queue: [], total: 0, left: 0, past: [], error: '' });
    this.pairs = { deck: [], team: [] };
    this.base = this.unpack(shipped);
    this.cur = this.copy(this.base);
    this.goal = { deck: this.base.deck.length, team: this.base.team.length };
    let saved = null; // past: 지나온 수치의 기록. 값을 되돌리면 다시 재지 않고 꺼내 쓴다
    try { saved = JSON.parse(localStorage.getItem('tl_lab')); } catch (e) { /* 저장본이 없으면 함께 온 기록만 쓴다 */ }
    if (saved && saved.version === version) {
      this.past = [this.unpack(saved.cur), this.unpack(saved.base)];
      for (const s of this.past) for (const pool in this.goal) this.goal[pool] = Math.max(this.goal[pool], s[pool].length);
    }
  }
  unpack(x) {
    const cut = str => Array.from({ length: str.length / 3 }, (_, i) => { const c = str.slice(i * 3, i * 3 + 3); return c === '   ' ? null : c; });
    return { patch: x.patch, deck: cut(x.deck), team: cut(x.team) };
  }
  pack(x) { const join = list => Array.from(list, c => c || '   ').join(''); return { patch: x.patch, deck: join(x.deck), team: join(x.team) }; }
  copy(x) { return { patch: x.patch, deck: x.deck.slice(), team: x.team.slice() }; }
  pair(pool, i) { return (this.pairs[pool][i] ||= Battles.pair(pool, i)); }

  /** 두 수치가 다른 곳과 상관있는 id 들 */
  affected(a, b) {
    const out = new Set();
    for (const path of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (!(a[path] === b[path] || Math.abs(a[path] - b[path]) < 1e-6)) for (const id of this.touch(path)) out.add(id);
    return out;
  }
  hit(ids, pool, i) { return ids.size > 0 && (ids.has('*') || this.pair(pool, i).sides.some(t => t.chars.some(c => ids.has(c)) || t.spells.some(s => ids.has(s)))); }
  /** patch 의 기록을, 가진 기록들 가운데 그대로 쓸 수 있는 판만 모아 만든다 */
  gather(patch, sources) {
    const out = { patch, deck: [], team: [] }, list = sources.map(s => [s, this.affected(s.patch, patch)]);
    for (const pool of ['deck', 'team'])
      for (let i = 0; i < this.goal[pool]; i++) out[pool][i] = list.map(([s, ids]) => s[pool][i] && !this.hit(ids, pool, i) ? s[pool][i] : null).find(Boolean) || null;
    return out;
  }
  /** 게시 중인 수치와 편집 중인 수치를 알려 준다. 바뀐 것이 있으면 그만큼만 다시 돌린다 */
  sync(pub, draft) {
    if (this.affected(this.cur.patch, draft).size) this.past = [this.cur, ...this.past].slice(0, 5);
    const from = [this.cur, this.base, ...this.past];
    this.base = this.gather({ ...pub }, from);
    this.cur = this.gather({ ...draft }, [this.base, ...from]);
    this.refill();
  }
  more(laps = 100) { this.goal.deck += laps * Battles.LAP; this.goal.team += laps * Battles.LAP; this.on = true; this.sync(this.base.patch, this.cur.patch); }
  same() { return !this.affected(this.base.patch, this.cur.patch).size; }

  refill() {
    this.run++;
    const back = this.front === 'team' ? 'deck' : 'team', missing = pool => Array.from({ length: this.goal[pool] }, (_, i) => i).filter(i => !this.cur[pool][i]);
    const a = missing(this.front), b = missing(back);
    this.queue = []; // 보고 있는 쪽을 먼저, 세 묶음에 하나씩 다른 쪽을 섞는다
    for (let n = 0; a.length || b.length; n++) { const own = a.length && (n % 4 < 3 || !b.length); this.queue.push([own ? this.front : back, (own ? a : b).splice(0, 4)]); }
    this.total = this.queue.reduce((n, [, l]) => n + l.length, 0);
    this.left = this.total;
    this.error = '';
    this.feed();
  }
  feed() {
    if (!this.on || !this.queue.length) return;
    try { while (this.workers.length < Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1))) this.workers.push(this.hire()); } catch (e) { this.fail(e); return; }
    for (const w of this.workers) if (!w.busy) this.give(w);
  }
  hire() {
    let url = 'sim.js?v=' + this.version;
    if (location.protocol === 'file:') url = URL.createObjectURL(new Blob([`(${window.localBattleEngine})(self);(${window.battleWorker})(self);`], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onerror = e => this.fail(e);
    w.onmessage = ({ data }) => { w.busy = false; this.take(data); this.give(w); };
    return w;
  }
  give(w) {
    const job = this.on && this.queue.shift();
    if (!job) return;
    w.busy = true;
    w.postMessage({ run: this.run, patch: this.cur.patch, pool: job[0], list: job[1] });
  }
  take({ run, pool, list }) {
    if (run !== this.run) return; // 그사이 수치가 또 바뀌었으면 버린다
    const same = this.same();
    for (const [i, code, why] of list) {
      this.left--;
      if (!code) { this.error = why; continue; }
      this.cur[pool][i] = code;
      if (same) this.base[pool][i] = code;
    }
    if (this.left) this.onStep(); else { this.save(); this.onIdle(); }
  }
  fail(e) { this.stop(); this.error = e.message || '전투 엔진을 불러오지 못했습니다'; this.onIdle(); }
  get busy() { return this.on && this.left > 0; }
  start() { this.on = true; this.refill(); }
  stop() { this.on = false; for (const w of this.workers) w.terminate(); this.workers = []; this.refill(); this.save(); }
  save() { try { localStorage.setItem('tl_lab', JSON.stringify({ version: this.version, base: this.pack(this.base), cur: this.pack(this.cur) })); } catch (e) { /* 자리가 없으면 다음에 다시 잰다 */ } }

  /** 인물·마법은 무작위 팀에서, 덱과 상성은 추천 덱끼리의 판에서 센다 */
  stats() {
    const out = { hero: {}, spell: {}, deck: {}, kind: {}, games: 0 };
    const add = (map, key, b, c) => {
      const r = map[key] || (map[key] = { n: 0, w: 0, bn: 0, bw: 0, pn: 0, pd: 0 });
      if (c != null) { r.n++; r.w += c; }
      if (b != null) { r.bn++; r.bw += b; }
      if (b != null && c != null) { r.pn++; r.pd += c - b; }
      return r;
    };
    const won = (code, side) => { if (!code) return null; const w = Battles.read(code).win; return w < 0 ? .5 : +(w === side); };
    for (const pool of ['deck', 'team'])
      for (let i = 0; i < this.goal[pool]; i++) {
        const c = this.cur[pool][i], b = this.base[pool][i];
        if (!c && !b) continue;
        if (c) out.games++;
        const { sides } = this.pair(pool, i);
        for (const side of [0, 1]) {
          const t = sides[side], y = won(b, side), x = won(c, side);
          if (pool === 'team') {
            const came = c && Battles.read(c).out[side];
            t.chars.forEach((id, k) => { const r = add(out.hero, id, y, x); if (c) r.came = (r.came || 0) + (came >> k & 1); });
            for (const id of t.spells) add(out.spell, id, y, x);
          } else {
            const foe = sides[1 - side].kind;
            add(out.deck, t.id, y, x); add(out.deck, t.id + '>' + foe, y, x);
            add(out.kind, t.kind, y, x); if (t.kind !== foe) add(out.kind, t.kind + '>' + foe, y, x);
          }
        }
      }
    // 고친 뒤의 승률은 '같은 판끼리 견준 차이'를 게시 중 승률에 더해 어림한다. 다 돌고 나면 실제 승률과 같다
    for (const map of [out.hero, out.spell, out.deck, out.kind])
      for (const k in map) { const r = map[k]; r.was = 100 * r.bw / r.bn; const enough = r.pn >= Math.min(40, r.bn); r.now = r.bn ? r.was + (enough ? 100 * r.pd / r.pn : 0) : 100 * r.w / r.n; }
    return out;
  }
};
