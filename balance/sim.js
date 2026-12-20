(function runBalanceWorker() {
  'use strict';
  const ui = typeof window !== 'undefined';
  if (!globalThis.TLEngine) importScripts('engine.js?v=57');
  const E = globalThis.TLEngine;
  const heroes = E.CHARS.filter(c => !c.summon);
  const decks = E.AI_DECKS;
  // 초안으로 마법 비용을 바꿔도 기본 비교 카드와 교체 슬롯을 고정한다.
  const baseCost = Object.fromEntries(E.SPELLS.map(x=>[x.id,x.cost]));
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (x + 0x6D2B79F5) | 0;
      let t = Math.imul(x ^ x >>> 15, 1 | x);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, random) {
    const out = list.slice();
    for (let i=out.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  // 한 슬롯만 바꾼다. 시험 대상이 두 장이면 나머지 한 장은 양쪽 공통 카드로 바꾼다.
  function fixture(d, id, alt) {
    const spell = !!E.SPELL[id], pool = spell ? E.SPELLS : heroes;
    const list = spell ? d.spells.slice() : E.normTeam(d.chars);
    const model = E.SPELL[id] || E.CHAR[id];
    const score = x => (x.rar === model.rar ? 4 : 0) +
      (spell ? (x.cat===model.cat ? 6 : 0)+(baseCost[x.id]===baseCost[id] ? 2 : 0) : (x.row===model.row ? 2 : 0)+(x.reach===model.reach ? 1 : 0));
    const ranked = pool.filter(x=>x.id!==id).sort((a,b)=>score(b)-score(a));
    const legal = (k,i) => spell || i>=3 || E.canStart(k,list.slice(0,3).filter((_,j)=>i!==j));
    let at=list.indexOf(id);
    if (at<0) {
      const choices=list.map((k,i)=>i).filter(i=>legal(id,i) && (!alt || legal(alt,i)));
      choices.sort((a,b)=> Number(list[b]===alt)-Number(list[a]===alt) ||
        score((spell?E.SPELL:E.CHAR)[list[b]])-score((spell?E.SPELL:E.CHAR)[list[a]]));
      at=choices[0];
    }
    if (at==null) throw Error('이 선발 위치에는 비교 인물을 넣을 수 없어요.');
    const old=list[at];
    const other=alt || (old!==id ? old : ranked.find(x=>!list.includes(x.id)&&legal(x.id,at))?.id);
    if (!other || other===id || !legal(other,at)) throw Error('비교 인물의 등급이 선발 규칙에 맞지 않아요. 자동 교체를 선택해 주세요.');
    if (!spell && list.some((k,i)=>i!==at && k===other)) throw Error('비교 인물이 이미 파티에 있어요. 다른 인물을 선택해 주세요.');
    if (spell) for(let i=0;i<list.length;i++) {
      if (i!==at && (list[i]===id || list[i]===other)) list[i]=ranked.find(x=>x.id!==other&&!list.includes(x.id)).id;
    }
    const build = k => {
      const slots = list.slice(); slots[at]=k;
      const chars=spell ? E.normTeam(d.chars) : slots, spells=spell ? slots : d.spells;
      // AI가 교체된 자리도 같은 역할로 다루게 한다.
      const plan=Object.fromEntries(Object.entries(d.plan || {}).map(([key,v])=>[key,Array.isArray(v)?v.map(t=>t===old?k:t):v]));
      return {chars, spells, plan, name:d.name, ...E.buildTeam(chars,spells)};
    };
    return {main:build(id),control:build(other),at,other,old};
  }
  function parties({focus,party,alt}) {
    if (!focus) return [];
    let list=decks.filter(d=>d.id===party);
    if (!list.length) {
      const has=d=>(E.SPELL[focus]?d.spells:d.chars).includes(focus);
      const candidates=decks.filter(has).concat(decks.filter(d=>!has(d)));
      const diverse=[];
      for(const d of candidates) if(!diverse.some(x=>x.kind===d.kind)) diverse.push(d);
      list=[...new Set([...candidates.filter(has).slice(0,3),...diverse,...candidates])].slice(0,6);
    }
    return list.map(d=>fixture(d,focus,alt));
  }
  function sampleTeam(r) {
    const starts=[];
    for(const c of shuffle(heroes,r)) {
      if(starts.length<3 && E.canStart(c.id,starts)) starts.push(c.id);
      if(starts.length===3) break;
    }
    // 희귀/영웅을 후보 독점으로 만들지 않도록 남은 전체 명단에서 뽑는다.
    const chars=starts.concat(shuffle(heroes.filter(c=>!starts.includes(c.id)),r).slice(0,3).map(c=>c.id));
    const spells=shuffle(E.SPELLS,r).slice(0,14).map(c=>c.id);
    return {chars, ...E.buildTeam(chars,spells)};
  }
  function measure(id,sd) {
    const m={actions:0,skill:0,ult:0,blocked:0,damage:0,heal:0,shield:0,
      seen:0,afford:0,legal:0,casts:0,played:0,first:0,spawn:0,early:0,life:0,breaks:0};
    const spell=!!E.SPELL[id];
    if(id==='asura')m.killHeal=0;
    function cardObserver(s,side,a) {
      if(side!==sd) return;
      if(spell) {
        if(s.phase!=='author') return;
        const i=s.sides[sd].hand.indexOf(id);
        if(i<0) return;
        m.seen=1;
        if(E.cardCost(s,sd,E.playInfo(s,sd,id))<=E.inkOf(s,sd)) {
          m.afford=1;
          if(E.cardTargets(s,sd,i).length) m.legal=1;
        }
        if(a.type!=='card'||s.sides[sd].hand[a.hand]!==id) return;
        m.casts++; m.played=1; m.first ||= s.round;
      } else {
        if(a.type!=='unit'||s.units[s.current]?.cid!==id) return;
        m.actions++; m.first ||= s.round;
        if(a.kind==='skill') m.skill++;
        if(a.kind==='ult') m.ult++;
        if(E.unitActionAvailability(s).skill.why==='잉크 부족') m.blocked++;
      }
      const ally=new Set(s.board[sd].filter(Boolean)), enemies=new Set(s.board[1-sd].filter(Boolean));
      return events=>{
        for(const e of events) {
          if(e.t==='hit'&&enemies.has(e.uid)) m.damage+=e.hpLoss||0;
          if(e.t==='heal'&&!e.asuraKill&&ally.has(e.uid)) m.heal+=e.amount||0;
          if(e.t==='shield'&&ally.has(e.uid)) m.shield+=e.amount||0;
          if(e.t==='break'&&enemies.has(e.uid)) m.breaks++;
        }
      };
    }
    Object.assign(m,{teamDamage:0,teamHeal:0,teamShield:0,teamBreak:0,teamActs:0});
    function observe(s,side,a) {
      const action=cardObserver(s,side,a);
      // 아수라의 특성 회복은 행동자와 무관하게 아수라에게만 귀속한다.
      const growth=events=>{
        for(const e of events)if(e.asuraKill && s.stats.spawns.some(u=>u.uid===e.uid && u.side===sd)){
          if(id==='asura'){
            m.killHeal+=e.amount;
            m.heal+=e.amount;
          }
          m.teamHeal+=e.amount;
        }
      };
      if(side!==sd)return growth;
      return events=>{
        if(action)action(events);
        growth(events);
        for(const e of events){
          if(e.asuraKill)continue;
          const owner=s.units[e.uid]?.side ?? s.stats.spawns.find(x=>x.uid===e.uid)?.side;
          if(owner===sd){
            if(e.t==='heal')m.teamHeal+=e.amount||0;
            if(e.t==='shield')m.teamShield+=e.amount||0;
          }else if(owner===1-sd){
            if(e.t==='hit')m.teamDamage+=e.hpLoss||0;
            if(e.t==='break')m.teamBreak++;
          }
        }
      };
    }
    function finish(s) {
      const units=s.stats.spawns.filter(x=>x.side===sd && x.cid===id);
      if(units.length) {
        m.spawn=1;
        m.life=units.reduce((v,u)=>v+((u.died??s.time)-u.born)/100,0);
        m.early=Number(!m.actions && units.every(u=>u.died!=null));
      }
      m.acted=Number(m.actions>0); m.ultGame=Number(m.ult>0); m.skillGame=Number(m.skill>0);
      return m;
    }
    return {observe,finish};
  }
  function trial(i,config,tests) {
    const {mode,focus,enemy,patches,seed}=config;
    const j=tests.length?i%tests.length:0, block=tests.length?Math.floor(i/tests.length):i;
    const rand=rng(seed+block), f=tests[j];
    const side=(block>>1)&1, first=side^(block&1);
    const a=f?f.main:mode==='decks'?E.aiDeck(rand):sampleTeam(rand);
    const fixed=enemy&&decks.find(d=>d.id===enemy);
    const b=fixed ? {chars:fixed.chars,deckName:fixed.name,plan:fixed.plan,...E.buildTeam(fixed.chars,fixed.spells)} :
      (mode==='decks'||focus)?E.aiDeck(rand,a.deckId):sampleTeam(rand);
    const battleSeed=1+Math.floor(rand()*2147483645);
    function play(team,patch,detail) {
      E.applyBalance(patch);
      const pair=side?[b,team]:[team,b];
      const monitor=focus ? measure(team===f.control?f.other:focus,side) : null;
      const s=E.playOut({seed:battleSeed,first,decks:pair.map(t=>t.deck),formations:pair.map(t=>t.formation),
        plans:pair.map(t=>t.plan||null),observe:monitor?.observe});
      const win=s.winner<0?-1:s.winner===side?0:1;
      return {win,rounds:s.round,metrics:monitor?.finish(s),
        used:detail&&!focus?[0,1].map(k=>[...new Set(s.stats.plays[k^side])]):null};
    }
    const cur=play(a,patches.at(-1),true);
    const baseline=patches.length>1?play(a,patches[0],false):null;
    const control=f?play(f.control,patches.at(-1),false):null;
    return {i,j,cur,baseline,control,first:side===first,enemy:b.deckName,
      teams:focus?null:[a,b].map(t=>({chars:t.chars,name:t.deckName,spells:[...new Set(t.deck.filter(x=>E.SPELL[x]))]}))};
  }
  if(ui) {
    window.balanceParties=parties;
    window.localBattleWorker=runBalanceWorker;
  } else if(typeof module!=='undefined' && module.exports) {
    module.exports={parties,trial};
  } else {
    self.onmessage=({data})=>{
      const {config,from,to}=data, tests=parties(config), batch=[];
      for(let i=from;i<to;i++) {
        try { batch.push(trial(i,config,tests)); }
        catch(e) { batch.push({error:String(e.message||e),i}); }
      }
      self.postMessage(batch);
    };
  }
})();
