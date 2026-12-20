// node balance/test.cjs
'use strict';
const assert=require('node:assert/strict');
const E=require('./engine.js');
const sim=require('./sim.js');
const heroes=E.CHARS.filter(c=>!c.summon);
let count=0;
for (const {id:focus} of [...heroes,...E.SPELLS]) {
  assert(E.BALANCE.some(x=>x.path.startsWith((E.SPELL[focus]?'s.':'c.')+focus+'.')),focus);
  for (const {id:party} of E.AI_DECKS) {
    const [{main,control,other}]=sim.parties({focus,party});
    for (const t of [main,control]) {
      assert.equal(t.chars.length,6);
      assert.equal(new Set(t.chars).size,6);
      t.chars.slice(0,3).forEach((k,i)=>assert(E.canStart(k,t.chars.slice(0,i))));
      assert.equal(t.spells.length,14);
      assert(t.spells.every(id=>E.SPELL[id] && t.spells.filter(x=>x===id).length<=2));
    }
    assert.equal(main.deck.filter((x,i)=>x!==control.deck[i]).length,1);
    const list=E.SPELL[focus]?'spells':'chars';
    assert.equal(main[list].filter(k=>k===focus).length,1);
    assert(!control[list].includes(focus));
    assert(control[list].includes(other));
    count++;
  }
}
for(const focus of ['fireball','conductor','lumi','morgana','orthros','engineer','cutpurse','heimdall']){
  const cfg={focus,seed:317,patches:[{}]};
  const tests=sim.parties(cfg);
  const d=sim.trial(0,cfg,tests);
  const edited=sim.trial(0,{...cfg,patches:[{},E.SPELL[focus]?{'s.fireball.cost':0}:{['c.'+focus+'.hp']:100}]},tests);
  assert.deepEqual(d.cur,edited.baseline);
  assert.deepEqual(tests,sim.parties(cfg));
  assert.deepEqual(d,sim.trial(0,cfg,tests));
  assert(Object.values(d.cur.metrics).every(Number.isFinite));
}
const fire={focus:'fireball',seed:317,patches:[{}]};
const metric=sim.trial(1,fire,sim.parties(fire)).cur.metrics;
assert(metric.seen && metric.afford && metric.legal && metric.played && metric.casts);
console.log('OK', count, 'fixtures, baseline, deterministic replay, spell usage');

// 아수라의 체력 증가는 적 인물별로 한 번, 회복과 동시에 처리해야 한다.
function asuraCase({actor=1,kind='basic',foe='mage',injury=0,arms=0,ally=false}={}){
  const s=E.newGame({seed:17,formations:[{0:'asura',1:'knight',2:'wind'},{0:foe,1:'warrior',2:'monk'}]});
  const a=s.units[1], start=a.maxhp;
  s.phase='unit'; s.current=actor;
  a.hp-=injury; a.st.arms=arms; a.ult=E.ultMaxOf(a);
  for(const u of Object.values(s.units))if(u.side===(ally?0:1) && u.cid!=='asura')u.hp=1;
  const action=E.legalActions(s).find(x=>x.kind===kind && (kind==='ult'||x.target.uid===(ally?2:4)));
  assert(action);
  const events=E.act(s,action);
  assert(events.some(e=>e.t==='death'));
  const heals=events.filter(e=>e.asuraKill && e.t==='heal');
  return [a.maxhp-start,a.hp-(start-injury),heals.map(e=>e.amount),a.st.arms];
}
assert.deepEqual(asuraCase(),[6,6,[6],1]);
assert.deepEqual(asuraCase({actor:2,injury:24}),[6,6,[6],1]);
assert.deepEqual(asuraCase({actor:2,arms:4}),[6,6,[6],4]);
assert.deepEqual(asuraCase({actor:2,arms:3,injury:24}),[6,30,[6],4]);
assert.deepEqual(asuraCase({kind:'ult',injury:24}),[18,18,[6,6,6],3]);
assert.deepEqual(asuraCase({actor:2,foe:'skeleton'}),[0,0,[],0]);
assert.deepEqual(asuraCase({actor:4,ally:true}),[0,0,[],0]);
E.applyBalance({'c.asura.killHp':0});
assert.deepEqual(asuraCase({actor:2}),[0,0,[],1]);
E.applyBalance({'c.asura.killHp':8});
assert.deepEqual(asuraCase({actor:2}),[8,8,[8],1]);
assert(E.CHAR.asura.traitText.includes('최대 체력 +8'));
E.applyBalance({});
console.log('OK Asura');
