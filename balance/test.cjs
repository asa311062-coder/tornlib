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

// 파우스트의 결말 선택은 별도 행동이다. 기존 차례를 마치거나 잉크를 더 쓰지 않는다.
{
  const choose=(s,ending)=>E.act(s,{type:'draft',ending});
  function cast(s,id,kind,uid){
    s.current=String(id);
    s.phase='unit';
    s.units[id].ult=E.ultMaxOf(s.units[id]);
    s.sides[s.units[id].side].ink=5;
    return E.act(s,{type:'unit',kind,target:uid?{uid}:{}});
  }
  function start(ending){
    const s=E.newGame({seed:321,formations:[{4:'faust',0:'knight'},{0:'warrior',1:'knight',2:'lancer',3:'mage'}]});
    E.advance(s);
    assert.equal(s.time,0);
    assert.equal(E.legalActions(s).length,3);
    choose(s,ending);
    assert.equal(s.phase,'ready');
    return s;
  }
  const s=start(1), writer=s.units[2].st;
  s.units[3].hp=200;
  cast(s,2,'basic',3);
  cast(s,2,'basic',3);
  assert.equal(writer.written,1);
  cast(s,2,'skill',4);
  assert.equal(s.sides[0].ink,4);
  const copy=E.clone(s);
  choose(copy,3);
  assert.equal(copy.units[2].st.written,0);
  choose(s,1);
  assert.equal(writer.written,2);
  const hits=ev=>ev.filter(x=>x.t==='hit'&&x.kind==='script');
  assert.equal(hits(cast(s,2,'basic',5)).length,4);
  assert.throws(()=>choose(s,1));
  choose(s,3);
  cast(s,2,'basic',3);
  assert.equal(writer.written,1);
  cast(s,6,'basic',2);
  assert.equal(writer.written,0);
  cast(s,2,'basic',3);
  assert.equal(hits(cast(s,2,'basic',3)).length,4);

  const tragic=start(2);
  tragic.units[3].hp=tragic.units[4].hp=1;
  tragic.units[6].hp=7;
  cast(tragic,1,'basic',3);
  assert.equal(tragic.units[2].st.written,1);
  assert.equal(cast(tragic,1,'basic',4).find(e=>e.t==='scriptFinale').target,6);
  for(const i of [1,2,3]){
    const t=start(i);
    t.units[3].hp=300;
    const ev=cast(t,2,'ult',i===3?3:null);
    assert.equal(t.units[2].ult,0);
    assert.equal(ev.find(x=>x.t==='scriptFinale').ending,i);
    assert.equal(ev.filter(e=>e.t==='hit'&&e.kind==='ult').length,i===2?1:4);
    assert.equal(E.legalActions(t).length,2);
  }
  const both=E.newGame({seed:1,formations:[{4:'faust'},{3:'faust'}]});
  E.advance(both);
  choose(both,1);
  assert.equal(both.current,'2');
  choose(both,2);
  assert.equal(both.phase,'ready');
  E.advance(both);
  assert.equal(both.phase,'author');
  console.log('OK Faust');
}

// 레비아탄: 보드에서 사라져도 차례와 생존, 예약한 칸은 유지된다.
{
  function start(foes={0:'warrior',1:'knight',2:'archer',3:'mage'}){
    const s=E.newGame({seed:319,formations:[{0:'leviathan',2:'knight'},foes]});
    s.sides[0].ink=5;
    s.current='1';s.phase='unit';
    return s;
  }
  function cast(s,kind,uid){
    s.current='1';s.phase='unit';s.units[1].ult=E.ultMaxOf(s.units[1]);
    return E.act(s,{type:'unit',kind,target:uid?{uid}:{}});
  }
  function nextInside(s){
    s.tl[3].av=0;s.tl[3].seq=-1e9;
    return E.advance(s);
  }
  const s=start(),prey=s.units[3];
  prey.hp=Math.floor(.4*prey.maxhp)+1;
  assert.throws(()=>cast(s,'skill',3));
  prey.hp--;
  const hp=prey.hp;
  cast(s,'skill',3);
  assert.equal(s.sides[0].ink,3);
  assert.equal(prey.hp,hp);
  assert.equal(s.board[1][0],null);
  assert(E.reserved(s,1,0));
  assert.equal(E.skillDef(s.units[1],'skill',s).name,'소화');
  const copy=E.clone(s);
  copy.units[1].hp=1;
  assert(nextInside(copy).some(e=>e.t==='surface'));
  assert.equal(copy.board[1][0],3);
  assert.equal(copy.units[3].hp,hp);
  assert(!E.reserved(copy,1,0));
  assert(nextInside(s).some(e=>e.t==='hit'&&e.uid===1));
  cast(s,'basic',4);
  assert.equal(prey.hp,hp-Math.round(prey.maxhp*.2));
  const before=s.units[1].maxhp,atk=s.units[1].atk;
  assert(cast(s,'skill').some(e=>e.t==='feast'));
  assert.equal(s.units[1].maxhp,before+10);
  assert.equal(s.units[1].atk,atk+2);
  assert(!E.reserved(s,1,0));
  const last=start({0:'knight'});
  const ev=cast(last,'ult');
  assert(ev.findIndex(e=>e.t==='hit') < ev.findIndex(e=>e.t==='swallow'));
  assert(last.units[3].hp>last.units[3].maxhp*.4);
  assert.equal(last.units[3].inside,1);
  assert(!ev.some(e=>e.t==='digest'));
  assert.equal(last.phase,'ready');
  nextInside(last);
  assert(cast(last,'basic').some(e=>e.t==='digest'));
  const author=E.clone(last);
  author.phase='author';author.current='A1';author.sides[1].ink=5;author.sides[1].hand=['u:warrior'];
  const slots=E.legalActions(author).filter(x=>x.card==='u:warrior').map(x=>x.target.slot);
  assert.equal(slots.length,5);
  assert(!slots.includes(0));
  console.log('OK Leviathan');
}

// 빌리의 연속 사격, 탄환 효과, 재장전 및 결투 대상 고정
{
  function duel(){
    const s=E.newGame({seed:1,formations:[{4:'billy'},{0:'knight',1:'warrior',2:'lancer',4:'archer'}]});
    s.phase='unit';s.current='1';s.sides[0].ink=5;
    return s;
  }
  const shoot=(s,ammo)=>E.act(s,{type:'unit',kind:'basic',target:{uid:3,ammo}});
  const refill=s=>E.act(s,{type:'unit',kind:'skill',target:{}});
  const fan=s=>{
    s.units[1].ult=E.ultMaxOf(s.units[1]);
    return E.act(s,{type:'unit',kind:'ult',target:{uid:3}});
  };
  const s=duel(),u=s.units[1],side=s.sides[0];
  assert.equal(u.st.ammo,'000123');
  assert.equal(E.unitActionAvailability(s).basic.targets[0].ammo,0);
  assert.equal(E.legalActions(s).filter(a=>a.kind==='basic').length,16);
  assert.throws(()=>refill(s));
  assert.throws(()=>shoot(s,-1));
  assert.equal(shoot(s,3).find(e=>e.t==='hit').hpLoss,16);
  assert.equal(side.ink,5);
  assert.equal(s.phase,'unit');
  assert.throws(()=>shoot(s,3));
  side.tempInk=1;
  shoot(s,0);
  assert.equal(side.tempInk,0);
  assert.equal(side.ink,5);
  shoot(s,0);
  assert.equal(side.ink,4);
  shoot(s,0);
  assert.throws(()=>shoot(s,0));
  E.act(s,{type:'holster'});
  assert.equal(s.phase,'ready');
  assert.equal(u.st.fired,0);
  assert.equal(u.st.ammo,'12');
  s.phase='unit';s.current='1';side.ink=0;
  shoot(s,1);
  assert.equal(side.ink,0);
  assert.throws(()=>shoot(s,2));
  refill(s);
  assert.equal(u.st.ammo,'000123');
  assert.equal(s.phase,'ready');
  const a=duel(),enemy=a.units[3];
  enemy.def=.88;enemy.shield=50;enemy.ward=10;enemy.st.bubble=1;
  assert.equal(shoot(a,1).find(e=>e.t==='hit').hpLoss,10);
  assert.equal(enemy.shield,50);
  assert.equal(enemy.ward,10);
  assert.equal(enemy.st.bubble,1);
  const b=duel(),blast=shoot(b,2).filter(e=>e.t==='hit');
  assert.equal(blast.map(e=>e.uid).sort().join(','),'2,3,4,5');
  b.sides[0].ink=0;
  assert.equal(fan(b).filter(e=>e.t==='billyShot').map(e=>e.round).join(''),'00013');
  assert.equal(b.sides[0].ink,0);
  assert.equal(b.units[1].st.ammo,'');
  const c=duel();c.units[3].hp=1;
  const ev=fan(c);
  assert.equal(ev.filter(e=>e.t==='billyShot'&&e.miss).length,5);
  assert.equal(ev.filter(e=>e.t==='hit').length,1);
  assert.equal(c.units[1].st.ammo,'');
  assert.equal(c.phase,'ready');
  console.log('OK Billy');
}
