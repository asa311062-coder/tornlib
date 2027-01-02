// node balance/test.cjs
'use strict';
const assert=require('node:assert/strict');
const E=require('./engine.js');
const sim=require('./sim.js');
const heroes=E.CHARS.filter(c=>!c.summon);
// v110 · 마지막으로 낸 카드, 세 후보, 공격력과 상태 지속
{
  const fresh=()=>{
    const t=E.newGame({seed:47,first:0,formations:[{0:'kael',1:'warrior'},{0:'warrior',3:'archer'}]});
    E.advance(t);
    return t;
  };
  const play=(t,id,target={},sd=0)=>{
    t.current='A'+sd;t.phase='author';
    Object.assign(t.sides[sd],{hand:[id],ink:9});
    return E.act(t,{type:'card',hand:0,target});
  };
  const t=fresh(), [me,foe]=t.sides, uid=t.board[1][0], rear=t.board[1][3];
  me.hand=['palimpsest','whodunit'];me.ink=9;
  assert(!E.cardTargets(t,0,0).length);
  assert(E.cardTargets(t,0,1).length && !foe.lastPlayed);
  play(t,'u:mage',{slot:4},1);
  assert.equal(foe.lastPlayed,'u:mage');
  play(t,'palimpsest');
  assert.deepEqual(me.hand,['u:mage']);
  assert.equal(t.units[t.board[1][4]].cid,'mage');
  play(t,'ember',{uid:t.board[0][0]},1);
  play(t,'palimpsest');
  assert.deepEqual(me.hand,['ember']);
  assert.deepEqual(foe.spellGrave,['ember']);
  me.hand=['whodunit'];
  assert.equal(E.cardTargets(t,0,0).length,0);
  for(const hand of [['ward'],['ember','ember'],['u:mage','u:mage'],['u:mage','u:mage','ember'],['ward','delay','inkpot']]){
    foe.hand=hand;
    const before=t.rng, options=E.cardTargets(t,0,0).filter(a=>a.uid===uid);
    assert.equal(before,t.rng);
    assert.deepEqual(E.cardTargets(E.clone(t),0,0).filter(a=>a.uid===uid),options);
    const cards=E.testimony(t,0);
    assert.equal(t.rng,before);
    assert.deepEqual(E.testimony(E.clone(t),0),cards);
    assert.equal(new Set(cards).size,3);
    assert.equal(cards.filter(id=>hand.includes(id)).length,1);
    assert.equal(options.length,3);
    for(const target of options){
      const c=E.clone(t), hp=c.units[uid].hp, ok=hand.includes(cards[target.guess]);
      const ev=E.act(c,{type:'card',hand:0,target});
      assert.equal(c.units[uid].hp,hp-(ok?32:0));
      assert.equal(ev.find(e=>e.t==='verdict').correct,ok);
      assert.equal(ev.find(e=>e.t==='verdict').chosen,cards[target.guess]);
      assert.deepEqual(c.sides[1].hand,hand);
      assert.equal(c.sides[0].ink,me.ink-2);
    }
  }
  assert.throws(()=>E.act(t,{type:'card',hand:0,target:{uid,guess:3}}));
  for(let i=0;i<3;i++){
    const trial=E.clone(t);trial.units[uid].hp=4;
    const a=E.aiChoose(trial,()=>(i+.5)/3,{noise:0});
    assert.equal(a.target.guess,i);
  }
  const echo=E.clone(t);
  echo.sides[0].echo=1;
  const guess=E.testimony(t,0).findIndex(id=>foe.hand.includes(id));
  const ev=E.act(echo,{type:'card',hand:0,target:{uid,guess}});
  assert.deepEqual(ev.filter(e=>e.t==='verdict').map(e=>e.correct),[true,true]);
  const actNext=(c,id)=>{
    c.phase='ready';c.current=null;
    Object.assign(c.tl[id],{av:0,seq:-1e9});
    return E.advance(c);
  };
  const c=fresh(), u=c.units[uid], back=c.units[rear], a=E.effAtk(u), b=E.effAtk(back);
  play(c,'blunt');play(c,'blunt');
  assert.equal(E.effAtk(u),a-1);assert.equal(E.effAtk(back),b-1);
  actNext(c,uid);assert.equal(E.effAtk(u),a-1);
  E.act(c,E.legalActions(c).find(x=>x.kind==='basic'));
  assert.equal(E.effAtk(u),a);assert.equal(E.effAtk(back),b-1);
  play(c,'cleanrain',{},1);assert.equal(E.effAtk(back),b);
  play(c,'twinFlare',{uid});assert.equal(u.st.flame,2);assert.equal(u.st.burn,0);
  const hp=u.hp;actNext(c,uid);assert.equal(hp-u.hp,E.CHAR.kael.flameDmg);
  const k=c.board[0][0];actNext(c,k);c.sides[0].ink=5;
  const strike=E.act(c,{type:'unit',kind:'skill',target:{uid}});
  assert(strike.some(e=>e.t==='flameStack'&&e.n===3));assert.equal(u.st.flame,0);
  const f=fresh();
  assert.equal(E.SPELL.rime,undefined);
  play(f,'iceTag',{uid});assert.equal(f.units[uid].st.frozen,1);
  actNext(f,uid);assert.equal(f.units[uid].st.frozen,0);assert.equal(f.phase,'ready');
  console.log('OK four spells and iceTag');
}



for(const d of E.AI_DECKS)assert(E.rareOk(d.chars),d.id);

// 승률판: 같은 번호는 늘 같은 판이고, 짜인 편성은 게임 규칙을 지킨다.
{
  const seen={deck:{},team:{}};
  for(const pool of ['deck','team'])for(let i=0;i<4*sim.LAP;i++){
    const m=sim.pair(pool,i);
    assert.deepEqual(m,sim.pair(pool,i));
    for(const t of m.sides){
      assert.equal(new Set(t.chars).size,6);
      if(pool==='team')t.chars.slice(0,3).forEach((k,n)=>assert(E.canStart(k,t.chars.slice(0,n))));
      assert.equal(t.spells.length,14);
      assert(t.spells.every(id=>E.SPELL[id]));
      if(t.id)seen.deck[t.id]=(seen.deck[t.id]||0)+1;
    }
  }
  assert(Object.values(seen.deck).every(n=>n<=4));
  for(let i=0;i<6;i+=2){
    const [a,b]=[sim.pair('team',i),sim.pair('team',i+1)];
    assert.deepEqual(a.sides,b.sides);assert.notEqual(a.first,b.first);
    const code=sim.play('team',i),r=sim.read(code);
    assert.equal(code,sim.play('team',i));
    assert([-1,0,1].includes(r.win)&&r.round>0&&r.round<=24);
  }
  console.log('OK battles');
}

// 함께 올린 기록(base.js)은 지금 게임 파일의 수치로 잰 것이어야 한다. 어긋나면 node balance/measure.cjs 로 새로 만든다.
const read=name=>require('node:fs').readFileSync(require('node:path').join(__dirname,name),'utf8');
const browser={Battles:sim};
new Function('window',read('base.js'))(browser);
{
  const {deck,team,patch}=browser.LAB_BASE;
  assert.deepEqual(patch,{});
  assert.equal(deck.length,team.length);
  assert.equal(deck.length%(3*sim.LAP),0);
  for(const [pool,all] of Object.entries({deck,team}))for(let i=0;i<30;i++){
    const at=i*37%(all.length/3);
    assert.equal(sim.play(pool,at),all.slice(at*3,at*3+3),pool+at);
  }
  console.log('OK shipped results',2*deck.length/3);
}

// 수치를 고치면 그 인물이 나온 판만 비우고, 되돌리면 다시 재지 않고 채운다.
{
  const store={};
  const Lab=new Function('window','Battles','localStorage','navigator',read('lab.js')+';return window.BalanceLab')(browser,sim,{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},{});
  const lab=new Lab({version:1,shipped:browser.LAB_BASE,touch:p=>p.startsWith('c.')?[p.split('.')[1]]:['*'],onStep(){},onIdle(){}});
  lab.on=false;
  const holes=pool=>lab.cur[pool].map((c,i)=>c?-1:i).filter(i=>i>=0);
  lab.sync({},{});
  assert.equal(lab.left,0);
  assert(lab.same());
  lab.sync({},{'c.knight.hp':40});
  for(const pool of ['deck','team'])assert.deepEqual(holes(pool),lab.cur[pool].map((_,i)=>i).filter(i=>sim.pair(pool,i).sides.some(t=>t.chars.includes('knight'))));
  assert(lab.left>0&&lab.left<lab.goal.deck);
  const before=lab.stats().hero.knight;
  assert.equal(before.now,before.was);
  const [i]=holes('team');
  E.applyBalance({'c.knight.hp':40});
  lab.take({run:lab.run,pool:'team',list:[[i,sim.play('team',i)]]});
  E.applyBalance({});
  lab.sync({},{});
  assert.equal(lab.left,0);
  lab.sync({},{'c.knight.hp':40});
  assert(lab.cur.team[i]);
  lab.sync({},{'r.EMPOWER':9});
  assert.equal(lab.left,lab.goal.deck+lab.goal.team);
  console.log('OK lab');
}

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
  // 남은 체력 경계, 안내 문구, 소화 및 영구 성장까지 편집한 값 사용
  E.applyBalance({'c.leviathan.skill.eatBelow':.55,'c.leviathan.digestRate':.55,
    'c.leviathan.feastHp':16,'c.leviathan.feastAtk':4});
  {
    const trial=start(), v=trial.units[3], hunter=trial.units[1], {atk,maxhp}=hunter;
    v.maxhp=100;v.hp=56;
    assert.match(E.CHAR.leviathan.skill.text,/55%/);
    assert.match(E.unitActionAvailability(trial).skill.why,/55%/);
    assert.throws(()=>cast(trial,'skill',3));
    v.hp=55;
    cast(trial,'skill',3);
    assert.equal(v.inside,hunter.uid);
    assert.equal(trial.sides[1].specialInk,0);
    cast(trial,'basic',4);
    assert.equal(trial.sides[1].specialInk,0);
    assert.equal(hunter.maxhp,maxhp+16);
    assert.equal(hunter.atk,atk+4);
  }
  E.applyBalance({});
  assert.equal(E.CHAR.leviathan.skill.eatBelow,.4);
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

{
  const battle=(a,b)=>E.newGame({seed:14,formations:[a,b]});
  function use(s,id,kind,uid){
    s.phase='unit';s.current=String(id);
    if(kind==='ult')s.units[id].ult=100;
    return E.act(s,{type:'unit',kind,target:uid?{uid}:{}});
  }
  const s=battle({3:'engineer',4:'coppelia',5:'druid'},{0:'knight',1:'warrior'});
  assert.deepEqual(E.aliveUnits(s,0).map(x=>x.shield),[3,3,3]);
  s.sides[0].ink=0;use(s,2,'skill',1);
  assert.equal(s.units[1].ult,E.CHAR.coppelia.skill.fx[0][2]);assert.equal(s.sides[0].ink,1);
  s.sides[0].ink=5;
  use(s,1,'ult');use(s,3,'skill');
  assert.equal(s.units[6].shield,4);assert.equal(s.units[7].shield,5);
  const times=E.aliveUnits(s,0).map(u=>[u.uid,s.tl[u.uid].av]);
  s.units[4].hp=999;
  use(s,2,'ult');
  const actors=[];
  for(let i=0;i<5;i++){
    const turn=E.advance(s).find(e=>e.t==='turn');
    actors.push(turn.uid);
    if(s.phase==='unit'){
      const u=s.units[turn.uid];
      assert(Math.abs(E.effAtk(u)-u.atk*(1+E.CHAR.coppelia.ult.clockPower))<.051);
      use(s,u.uid,'basic',4);
    }
    assert.equal(s.units[turn.uid].st.windup,0);
  }
  assert.deepEqual(actors.sort(),[1,2,3,6,7]);
  for(const [id,av] of times)if(id!==2)assert.equal(s.tl[id].av,av);
  const m=battle({0:'vampire',4:'mortis'},{0:'duelist',1:'warrior',4:'priest'});
  m.sides[0].ink=5;m.sides[1].ink=5;
  for(let k=0;k<3;k++)assert(!use(m,2,'skill',3).some(e=>e.t==='hit'));
  const t=m.units[3];assert.equal(t.st.dirge,8);
  t.st.mark=1;t.st.vow=1;
  const hp=t.hp;use(m,3,'basic',1);assert.equal(t.hp,hp-8);assert.equal(t.st.dirge,8);
  use(m,5,'skill',3);assert.equal(t.st.dirge,0);
  use(m,2,'basic',4);assert.equal(m.units[4].st.dirge,1);
  m.units[1].hp=1;use(m,4,'basic',1);assert.equal(m.units[4].st.dirge,2);
  t.hp=3;t.st.dirge=8;t.st.vow=1;
  const ev=use(m,2,'ult');
  assert.deepEqual(ev.filter(e=>e.t==='hit').map(e=>e.dmg),[8,2,1].map(n=>n*E.CHAR.mortis.ult.perDirge));
  assert.equal(m.units[4].st.dirge,1);assert.equal(m.units[5].st.dirge,1);
  const a=battle({0:'elise'},{0:'warrior'}),u=a.units[1],w=a.units[2];
  a.sides[0].ink=5;
  assert.equal(E.effAtk(u),10.4);u.hp=20;u.shield=15;
  use(a,1,'skill',2);assert.equal(u.hp,17);assert.equal(u.shield,15);
  u.hp=1;w.hp=100;w.def=0;w.st.vigN=0;
  use(a,1,'skill',2);assert.equal(u.hp,1);
  w.st.vigN=0;
  const h=use(a,1,'ult',2).find(e=>e.t==='hit');
  assert.equal(h.dmg,Math.round((E.effAtk(u)*E.CHAR.elise.ult.fx[0][2]+(u.maxhp-1)*E.CHAR.elise.ult.lostPower)*(h.crit?1+E.RULES.CRIT_DMG:1)));
  const doomed=battle({0:'warrior',4:'coppelia'},{0:'mortis',1:'warrior'});
  doomed.units[2].hp=1;doomed.units[2].shield=0;doomed.units[2].st.dirge=2;
  use(doomed,2,'ult');
  assert(!doomed.units[2]);assert(!doomed.pendingExtra);
  assert.equal(doomed.units[1].st.dirge,1);
  assert.equal(E.advance(doomed).find(e=>e.t==='turn').uid,1);
  const solo=battle({4:'coppelia'},{1:'knight'});
  solo.sides[0].ink=0;use(solo,1,'skill',1);
  assert.equal(solo.units[1].ult,30+E.CHAR.coppelia.skill.fx[0][2]);
  const prowl=battle({0:'mortis'},{1:'knight',4:'engineer'});
  use(prowl,3,'ult');
  const turret=prowl.units[4];
  turret.hp=1;turret.st.dirge=2;
  prowl.tl[4].av=0;prowl.tl[4].seq=-1e6;
  const auto=E.advance(prowl);
  assert(auto.some(e=>e.t==='hit'&&e.kind==='dirge'&&e.dmg===2));
  assert(!prowl.units[4]);assert.equal(prowl.units[2].st.dirge,0);
  console.log('OK Coppelia, Mortis, Elise');
}

// 다이달 사망 후에도 남은 터렛은 자동 사격한다. 실반의 해골 병사는 기존 규칙을 따른다.
{
  function ownerDies(owner,friend=true){
    const s=E.newGame({seed:2,formations:[friend?{3:owner,5:'priest'}:{3:owner},{0:'archer'}]});
    const id=s.board[0][3],enemy=s.board[1][0];
    s.phase='unit';s.current=String(id);s.sides[0].ink=5;s.units[id].ult=100;
    const spawn=E.act(s,{type:'unit',kind:owner==='engineer'?'ult':'skill',target:{}}).find(e=>e.t==='raise');
    const m=s.units[spawn.uid],av=s.tl[m.uid].av;
    s.units[id].hp=1;s.current=String(enemy);s.phase='unit';
    const events=E.act(s,{type:'unit',kind:'basic',target:{uid:id}});
    assert(!s.units[id]);
    return {s,m,av,events,enemy};
  }
  const {s,m,av,events,enemy}=ownerDies('engineer');
  assert.equal(s.board[0][m.slot],m.uid);
  assert.equal(s.tl[m.uid].av,av);
  assert.equal(m.owner,undefined);
  assert(!events.some(e=>e.t==='crumble'));
  s.tl[m.uid].av=0;s.tl[m.uid].seq=-1e6;
  assert(E.advance(s).some(e=>e.t==='hit'&&e.src===m.uid&&e.uid===enemy));
  const again=s.units[s.board[0][5]];
  again.cid='engineer';again.ult=100;s.current=String(again.uid);s.phase='unit';
  assert.equal(E.unitActionAvailability(s).ult.why,'터렛 가동 중');
  const solo=ownerDies('engineer',false);
  assert.equal(solo.s.winner,1);
  const druid=ownerDies('druid');
  assert(!druid.s.units[druid.m.uid]);
  console.log('OK independent turret, summon limit, victory, skeleton');
}

{
 const battle=(n=4)=>{const s=E.newGame({seed:72,formations:[{1:'kael'},Object.fromEntries(['warrior','knight','lancer','archer','mage','priest'].slice(0,n).map((x,i)=>[i,x]))]});
 for(const v of E.aliveUnits(s,1))v.hp=v.maxhp=500;
 return s};
 const use=(s,kind,id=2)=>{
   s.phase='unit';s.current='1';s.sides[0].ink=5;
   const av=E.unitActionAvailability(s)[kind];
   assert(av.ok,kind+':'+av.why);
   return E.act(s,{type:'unit',kind,target:av.def.tgt==='none'?{}:{uid:id}});
 };
 const hits=ev=>ev.filter(e=>e.t==='hit'&&e.src===1);
 let s=battle(6),u=s.units[1];
 assert.equal(hits(use(s,'basic')).length,1);
 assert.equal(hits(use(s,'skill')).length,1);assert.equal(s.units[2].st.flame,1);
 u.ult=100;assert.equal(hits(use(s,'ult')).length,0);assert.equal(u.st.dragon,4);
 assert.equal(hits(use(s,'skill')).length,3);
 let ev=use(s,'skill');
 assert.deepEqual(ev.find(e=>e.t==='followUp').targets,[2]);
 assert.equal(s.units[2].st.flame,0);assert.equal(hits(ev).length,4);
 assert.equal(hits(use(s,'basic')).length,1);
 assert.equal(u.ult,E.ultMaxOf(u));assert.equal(u.st.dragon,1);
 assert.equal(hits(use(s,'ult')).length,6);assert.equal(u.st.dragon,0);
 assert.equal(E.skillDef(u,'ult',s).name,'염룡 개방');
 for(let n=1;n<=3;n++){
   s=battle(n);s.units[1].ult=100;use(s,'ult');
   for(let j=0;j<3;j++)assert.equal(hits(use(s,'skill')).length,n*(j===2?2:1));
   for(const v of E.aliveUnits(s,1))assert.equal(v.st.flame,0);
   use(s,'basic');assert.equal(s.units[1].st.dragon,0);
 }
 s=battle();s.units[2].st.bubble=1;use(s,'skill');assert.equal(s.units[2].st.flame,0);
 for(const n of [1,2]){
   s=battle();const v=s.units[2];v.st.flame=n;v.st.mark=1;
   s.phase='ready';for(const id in s.tl)s.tl[id].av=id==='2'?0:99;
   ev=E.advance(s);assert.equal(ev.find(e=>e.kind==='flame').dmg,E.CHAR.kael.flameDmg);
   assert.equal(v.hp,500-E.CHAR.kael.flameDmg);assert.equal(v.st.flame,n);assert.equal(v.st.mark,1);
 }
 console.log('OK Kael damage, stacks, follow-up, transformation, ultimate and expiry');
}

// Adventure progression and recommended decks
{
 const chars=new Set(E.BASE_UNLOCK_CHARS),spells=new Set([...E.BASE_SPELLS,'bubble','iceTag','palimpsest','whodunit','blunt','twinFlare']);
 const stages=E.ADV_STAGES,main=stages.filter(s=>!s.bonus);
 assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);
 assert.equal(new Set(E.AI_DECKS.map(d=>d.id)).size,E.AI_DECKS.length);
 const debuts=new Set();
 for(const [i,st] of stages.entries()){
   assert.equal(st.bonus,i>=main.length);
   assert(E.advPartOf(i)>=0);
   assert.equal(new Set(st.chars).size,6);
   assert.equal(st.chars.length,6);
   assert(st.chars.every(id=>E.CHAR[id]&&!E.CHAR[id].summon));
   assert(E.rareOk(st.chars));
   assert(st.chars.slice(0,3).some(id=>E.CHAR[id].row==='front'));
   st.chars.slice(0,3).forEach((x,k)=>assert(E.canStart(x,st.chars.slice(0,k))));
   assert.equal(st.spells.length,14);
   for(const x of st.spells)assert(st.spells.filter(y=>x===y).length<=(['epic','legend'].includes(E.SPELL[x].rar)?1:2));
   if(st.bonus)continue;
   assert(st.chars.some(x=>!chars.has(x)),st.id+' has no new character');
   if(st.face){
     assert(!chars.has(st.face)&&st.chars.includes(st.face));
     const deck=E.AI_DECKS.find(d=>d.id===st.deck);
     assert.deepEqual(deck.chars,st.chars);
     assert.deepEqual(deck.spells,st.spells);
     assert(deck.plan.core.includes(st.face));
     assert(!deck.plan.debut);
     debuts.add(st.face);
     const team=E.advTeam(st);
     if(team.plan.debut){
       for(const first of [0,1]){
         const s=E.newGame({first,seed:i+7,decks:[team.deck,team.deck],formations:[team.formation,team.formation],plans:[null,team.plan]});
         assert(s.sides[1].hand.includes('u:'+st.face));
         assert.deepEqual(s.sides[1].deck.concat(s.sides[1].hand).sort(),team.deck.concat(first===0&&E.RULES.SECOND_BONUS_SPELL?[E.RULES.SECOND_BONUS_SPELL]:[]).sort());
       }
     }
   }
   st.chars.forEach(x=>chars.add(x));st.spells.forEach(x=>spells.add(x));
 }
 assert.deepEqual(chars,new Set(heroes.map(x=>x.id)));
 assert.deepEqual(spells,new Set(E.SPELLS.map(x=>x.id)));
 assert.equal(debuts.size,25);
 console.log('OK',main.length,'main stages,',stages.length-main.length,'bonus battles,',debuts.size,'debut decks');
}


// A spell targets the defending side. Permanent adventure fields cover both teams.
{
 const sample=(caster,attacker,seed)=>{
   const decks=[Array(14).fill('fieldMoon'),Array(14).fill('fieldMoon')];
   const s=E.newGame({seed,first:caster===1?1:0,formations:[{1:'knight'},{1:'knight'}],decks,fields:caster===3?['moon']:[]});
   E.advance(s);
   if(caster<2){
     E.act(s,E.legalActions(s).find(a=>a.card==='fieldMoon'));
     assert.equal(s.sides[1-caster].fields.moon,5);
     assert(!s.sides[caster].fields.moon);
   }
   s.phase='unit';s.current=1+attacker;
   s.rng=seed;
   return E.act(s,E.legalActions(s).find(a=>a.kind==='basic')).find(e=>e.t==='hit');
 };
 const N=2000;
 for(const side of [0,1]){
   let normal=0,boosted=0;
   for(let i=1;i<=N;i++){
     const seed=Math.imul(i,177013);
     const a=sample(2,side,seed),b=sample(side,side,seed),c=sample(1-side,side,seed),d=sample(3,side,seed);
     assert(a.dmg===c.dmg&&a.crit===c.crit);
     assert(b.dmg===d.dmg&&b.crit===d.crit);
     assert(!a.crit||b.crit&&b.dmg>a.dmg);
     assert.equal(!!b.moon,b.crit);
     normal+=+a.crit;boosted+=+b.crit;
   }
   assert(Math.abs(normal/N-E.RULES.CRIT_RATE)<.02);
   assert(Math.abs(boosted/N-E.RULES.CRIT_RATE-E.RULES.FIELD.MOON_CRIT)<.02);
   console.log('OK moon',side,N,normal,boosted);
 }
}

// 오리온 · 수르트 · 앨리스 · 숨은 덫 · 바통 터치
{
  const start=(mine,foes,seed=5)=>{const s=E.newGame({seed,formations:[mine,foes]});s.phase='ready';return s;};
  const at=(s,side,slot)=>s.units[s.board[side][slot]];
  const turn=(s,u)=>{s.current=String(u.uid);s.phase='unit';u.ult=E.ultMaxOf(u);s.sides[u.side].ink=5;s.stats=null;};
  const use=(s,u,kind,target={})=>{turn(s,u);return E.act(s,{type:'unit',kind,target});};
  const author=(s,side,...cards)=>{s.current='A'+side;s.phase='author';s.sides[side].hand=cards;s.sides[side].ink=5;};
  const play=(s,card,target)=>E.act(s,{type:'card',hand:s.sides[E.authorSide(s.current)].hand.indexOf(card),target});
  /** 그 인물의 차례가 바로 오게 한다 */
  const next=(s,u)=>{s.current=null;s.phase='ready';s.tl[u.uid]={av:0,seq:-1e9};return E.advance(s);};
  const hits=ev=>ev.filter(e=>e.t==='hit');
  const plain=u=>{u.def=0;u.toughMax=u.tough=0;return u;};
  const dmg=h=>h.crit?h.dmg/(1+E.RULES.CRIT_DMG):h.dmg;

  // 외톨이: 상하좌우만 본다. 대각선은 붙은 것이 아니고, 허수아비는 붙은 것으로 센다
  let s=start({1:'hunter'},{0:'warrior',1:'mage',5:'rogue'});
  const orion=at(s,0,1),ambush=orion.atk*E.CHAR.hunter.skill.fx[0][2];
  for(const sl of [0,1,5])plain(at(s,1,sl));
  assert.deepEqual([0,1,5].map(sl=>E.isAlone(s,at(s,1,sl))),[false,false,true]);
  assert.equal(Math.round(dmg(hits(use(s,orion,'skill',{uid:at(s,1,5).uid}))[0])),Math.round(ambush*2));
  assert.equal(Math.round(dmg(hits(use(s,orion,'skill',{uid:at(s,1,0).uid}))[0])),Math.round(ambush));
  assert.deepEqual(hits(use(s,orion,'ult')).map(e=>[e.uid,e.lone]),[[at(s,1,5).uid,true]]);
  author(s,1,'scarecrow');play(s,'scarecrow',{slot:4});
  assert.equal(E.isAlone(s,at(s,1,5)),false);
  at(s,1,1).hp=5;
  assert.deepEqual(hits(use(s,orion,'ult')).map(e=>[e.uid,e.lone]),[[3,false]]);

  // 점화: 화상 5씩 · 독은 끝까지의 합 · 장송 3씩, 터뜨리면 사라진다
  s=start({1:'knight',4:'igniter'},{1:'warrior',4:'mage'});
  const surtr=at(s,0,4),foe=plain(at(s,1,4)),front=plain(at(s,1,1));
  turn(s,surtr);
  assert.equal(E.unitActionAvailability(s).skill.why,'터뜨릴 화상·독·장송 없음');
  Object.assign(foe.st,{burn:2,poison:3,dirge:2});
  assert.equal(E.dotLeft(foe),2*5+6+2*3);
  let ev=use(s,surtr,'skill',{uid:foe.uid});
  assert.equal(hits(ev)[0].dmg,Math.round(22*E.CHAR.igniter.skill.fx[0][2]));
  assert.deepEqual([foe.st.burn,foe.st.poison,foe.st.dirge],[0,0,0]);
  front.st.poison=2;
  ev=use(s,surtr,'ult');
  assert.deepEqual(hits(ev).map(e=>e.dmg),[5+3,5]);
  assert.deepEqual([front.st.burn,front.st.poison,foe.st.burn],[1,2,1]);

  // 병정: 세 번 행동하면 승급. 얼어서 쉰 차례는 세지 않고, 앨리스가 쓰러지면 모두 사라진다
  s=start({1:'knight',4:'alice'},{0:'paladin',1:'knight',2:'monk'});
  const alice=at(s,0,4);
  ev=use(s,alice,'skill');
  const pawn=s.units[ev.find(e=>e.t==='raise').uid];
  assert.equal(pawn.cid,'pawn');
  next(s,pawn);pawn.st.frozen=1;next(s,pawn);
  assert.equal(pawn.st.march,1);
  next(s,pawn);assert(s.units[pawn.uid]);
  ev=next(s,pawn);
  const knight=s.units[ev.find(e=>e.t==='promote').uid];
  assert.equal(knight.cid,'whiteknight');assert.equal(knight.slot,pawn.slot);assert(!s.units[pawn.uid]&&!s.tl[pawn.uid]&&s.tl[knight.uid]);
  use(s,alice,'skill');turn(s,alice);
  assert.equal(E.unitActionAvailability(s).skill.why,'소환물 2명이 모두 있음');
  ev=E.act(s,{type:'unit',kind:'ult',target:{uid:at(s,1,0).uid}});
  assert.equal(hits(ev).filter(e=>e.kind==='ult').length,3);
  alice.hp=1;author(s,1,'fireball');ev=play(s,'fireball',{uid:alice.uid});
  assert.equal(ev.filter(e=>e.t==='crumble').length,2);
  assert.equal(E.aliveUnits(s,0).filter(u=>E.CHAR[u.cid].summon).length,0);

  // 숨은 덫: 들어온 적만 한 차례 쉬고, 상대의 예상 결과에는 보이지 않는다
  s=start({1:'knight'},{1:'warrior'});
  author(s,0,'trap');play(s,'trap',{slot:0});E.act(s,{type:'end'});
  author(s,1,'u:mage','u:rogue');
  const guess=E.peek(s,1);
  assert.equal(E.act(guess,{type:'card',hand:0,target:{slot:0}}).some(e=>e.t==='trapSpring'),false);
  assert.equal(E.peek(s,0).traps.length,1);
  play(s,'u:mage',{slot:3});assert.equal(at(s,1,3).st.snare,0);
  s.sides[1].ink=5;ev=play(s,'u:rogue',{slot:0});
  assert(ev.some(e=>e.t==='trapSpring'));assert.equal(s.traps.length,0);
  const prey=at(s,1,0);
  ev=next(s,prey);assert(ev.some(e=>e.t==='snareOff'));assert.equal(s.phase,'ready');
  next(s,prey);assert.equal(s.phase,'unit');

  // 바통 터치: 체력 그대로 돌아왔다가 그 체력으로 다시 나온다
  s=start({1:'knight',4:'phoenix'},{1:'warrior'});
  const bird=at(s,0,4);bird.st.form=1;bird.hp=17;bird.st.burn=2;
  author(s,0,'baton','u:alice');
  ev=play(s,'baton',{uid:bird.uid,card:'u:alice'});
  assert.equal(at(s,0,4).cid,'alice');assert.deepEqual(s.sides[0].hand,['u:phoenix']);assert.equal(s.sides[0].ink,2);
  assert(!s.units[bird.uid]&&!s.tl[bird.uid]);
  const copy=E.clone(s);
  for(const x of [s,copy]){
    x.sides[0].ink=7;play(x,'u:phoenix',{slot:3});
    const back=at(x,0,3);
    assert.deepEqual([back.hp,back.st.form,back.atk,back.st.burn],[17,1,E.CHAR.phoenix.forms[1].atk,0]);
    assert.equal(x.sides[0].bench.length,0);
  }
  console.log('OK Orion, Surtr, Alice, trap, baton');
}

// 전설 인물: 편성 규칙 · 두려움과 즉사 · 치명타 봉인 · 질량과 차례 맞바꿈
{
  const commons=E.CHARS.filter(c=>!c.summon&&!c.rar).map(c=>c.id),rare=E.CHARS.filter(c=>c.rar==='rare').map(c=>c.id),epic=E.CHARS.filter(c=>c.rar==='epic').map(c=>c.id);
  const start=(mine,foes,seed=5)=>{const s=E.newGame({seed,formations:[mine,foes]});s.phase='ready';return s;};
  const at=(s,side,slot)=>s.units[s.board[side][slot]];
  const use=(s,u,kind,target={})=>{s.current=String(u.uid);s.phase='unit';u.ult=E.ultMaxOf(u);s.sides[u.side].ink=5;s.stats=null;return E.act(s,{type:'unit',kind,target});};
  const hits=ev=>ev.filter(e=>e.t==='hit');
  assert(E.rareOk(['musashi',rare[0],...commons.slice(0,4)]));
  assert(!E.rareOk(['musashi',rare[0],rare[1],...commons.slice(0,3)]));
  assert(!E.rareOk(['musashi',epic[0],...commons.slice(0,4)]));
  assert(!E.rareOk(['musashi','einstein',...commons.slice(0,4)]));
  assert(!E.canStart('musashi',[])&&!E.canStart('einstein',[]));
  for(const id of ['musashi','einstein']){
    const d=E.CHAR[id];
  }

  let s=start({1:'musashi'},{0:'warrior',1:'knight',2:'mage'});
  const m=at(s,0,1),foe=at(s,1,1),other=at(s,1,0);
  let ev=use(s,m,'basic',{uid:foe.uid});
  assert.equal(foe.st.fear,1);
  foe.hp=foe.maxhp;ev=use(s,m,'skill',{uid:foe.uid});
  assert.equal(foe.st.fear,2,'즉사시키지 못하면 두려움 +1');
  for(let i=0;i<3;i++){foe.hp=foe.maxhp;use(s,m,'basic',{uid:foe.uid});}
  assert.equal(foe.st.fear,E.RULES.FEAR_MAX,'두려움은 상한을 넘지 않는다');
  foe.hp=foe.maxhp;
  ev=use(s,m,'ult',{uid:foe.uid});
  assert(hits(ev).some(h=>h.uid===foe.uid&&h.slain==='fear'&&h.killed));
  assert.equal(s.units[foe.uid],undefined);
  assert.equal(other.st.fear,1,'쓰러뜨리면 남은 적에게 두려움 +1');

  s=start({1:'musashi'},{1:'knight',0:'warrior'});
  const low=at(s,1,1);low.hp=Math.floor(low.maxhp*E.CHAR.musashi.skill.cutLine);
  ev=use(s,at(s,0,1),'skill',{uid:low.uid});
  assert(hits(ev).some(h=>h.uid===low.uid&&h.killed));

  s=start({1:'knight',4:'einstein'},{0:'warrior',1:'knight',4:'mage'});
  const e=at(s,0,4),big=at(s,1,1);
  ev=use(s,e,'ult',{uid:big.uid});
  const mass=ev.find(x=>x.t==='mass');
  assert.equal(mass.m,big.maxhp);assert.equal(mass.e,Math.round(big.maxhp*E.CHAR.einstein.ult.fx[0][2]));
  assert.equal(new Set(hits(ev).filter(h=>h.kind==='ult').map(h=>h.uid)).size,3);

  s=start({1:'knight',4:'einstein'},{0:'warrior',1:'knight'});
  const ally=at(s,0,1),fast=at(s,1,1);
  s.tl[fast.uid].av=5;s.tl[ally.uid].av=60;
  ev=use(s,at(s,0,4),'skill',{uid:fast.uid,uid2:ally.uid});
  assert(ev.find(x=>x.t==='warp').swap);
  assert(s.tl[ally.uid].av<s.tl[fast.uid].av,'느린 아군이 먼저 움직인다');

  // 모차르트: 마디(내 편 차례가 끼지 않고 이어진 적들) · 번지는 절대음감 · 늦추기 · 마디만큼 세지는 궁극기
  assert(!E.rareOk(['mozart','einstein',...commons.slice(0,4)])&&!E.canStart('mozart',[]));
  const order=(s,list)=>list.forEach((u,i)=>{const id=typeof u==='string'?u:String(u.uid);s.tl[id].av=10+i*3;s.tl[id].seq=i;});
  const forte=E.RULES.FORTE_RATE;E.RULES.FORTE_RATE=0; // 강한 음은 아래에서 따로 본다
  const score=()=>{s=start({1:'knight',4:'mozart'},{0:'warrior',1:'knight',2:'rogue',4:'mage'});const [w,k,r,g]=[0,1,2,4].map(n=>at(s,1,n));return {z:at(s,0,4),me:at(s,0,1),w,k,r,g};};
  const bar=u=>E.barOf(s,0,u.uid).slice().sort((a,b)=>a-b);
  let p=score();
  order(s,[p.w,'A1',p.k,p.me,p.r,'A0',p.g]);s.tl[p.z.uid].av=60;s.current=null;
  assert.deepEqual(bar(p.w),[p.w.uid,p.k.uid],'상대 작가의 차례는 마디를 끊지 않는다');
  assert.deepEqual(bar(p.r),[p.r.uid],'우리 작가의 차례는 마디를 끊는다');
  assert.deepEqual(bar(p.k),bar(p.w));

  ev=use(s,p.z,'basic',{uid:p.w.uid});
  assert.deepEqual(hits(ev).map(h=>[h.uid,!!h.pitch]),[[p.w.uid,false],[p.k.uid,true]]);

  p=score();order(s,[p.w,p.me,p.k,p.r,'A0',p.g,'A1']);s.tl[p.z.uid].av=60;
  ev=use(s,p.z,'skill',{uid:p.w.uid});
  assert(s.tl[p.w.uid].av>s.tl[p.me.uid].av&&s.tl[p.w.uid].av<=s.tl[p.k.uid].av&&s.tl[p.w.uid].seq<s.tl[p.k.uid].seq,'다음 적 바로 앞');
  assert.deepEqual(hits(ev).map(h=>h.uid),[p.w.uid,p.k.uid,p.r.uid],'늦춘 뒤의 마디로 번진다');

  p=score();order(s,[p.w,p.me,p.k,'A0',p.r,'A1',p.g]);s.tl[p.z.uid].av=60;
  const last=s.tl[p.g.uid].av;ev=use(s,p.z,'skill',{uid:p.g.uid});
  assert(!ev.some(e=>e.t==='tlShift'&&e.uid===p.g.uid)&&last>0,'뒤에 적이 없으면 늦추지 않는다');

  p=score();for(const u of [p.w,p.k,p.r,p.g]){u.hp=u.maxhp=900;u.def=0;u.toughMax=0;}
  order(s,[p.w,p.k,p.r,p.me,p.g,'A0','A1']);s.tl[p.z.uid].av=60;
  ev=use(s,p.z,'ult');
  assert.deepEqual(ev.find(e=>e.t==='bars').foes.map(f=>f.n).sort(),[1,3,3,3]);
  const first=u=>hits(ev).find(h=>h.uid===u.uid&&!h.extra),[,A,B,INK]=E.CHAR.mozart.ult.fx[0].slice(1);
  if(![p.w,p.g].some(u=>first(u).crit))assert(Math.abs(first(p.w).dmg-first(p.g).dmg-2*B*p.z.atk)<=1.01,'마디');
  // 남은 잉크 1마다 적마다 피해 +4. 잉크는 그대로 남고, 빈칸 몫에는 붙지 않는다
  assert.equal(INK,4);
  const night=ink=>{p=score();for(const u of [p.w,p.k,p.r,p.g]){u.hp=u.maxhp=900;u.def=0;u.toughMax=0;}
    order(s,[p.w,p.me,p.k,'A0',p.r,p.g,'A1']);s.tl[p.z.uid].av=60;const crit=E.RULES.CRIT_RATE;E.RULES.CRIT_RATE=0;
    s.current=String(p.z.uid);s.phase='unit';p.z.ult=E.ultMaxOf(p.z);s.sides[0].ink=ink;s.sides[0].tempInk=0;s.stats=null;
    const got=E.act(s,{type:'unit',kind:'ult',target:{}});E.RULES.CRIT_RATE=crit;assert.equal(s.sides[0].ink,ink,'잉크는 줄지 않는다');return got;};
  const dry=night(0),wet=night(3);
  assert.deepEqual([wet.find(e=>e.t==='bars').ink,wet.find(e=>e.t==='bars').inked],[3,12]);
  for(const x of [false,true]){const [d0,d3]=[dry,wet].map(v=>hits(v).filter(h=>!!h.extra===x).map(h=>h.dmg));assert(d0.length>0);d0.forEach((d,i)=>assert(Math.abs(d3[i]-d-(x?0:12))<=1,'잉크 '+d+' '+d3[i]));}
  assert.equal(new Set(hits(ev).map(h=>h.uid)).size,4);

  // 음표마다의 몫 · 강한 음 · 기절
  p=score();order(s,[p.w,p.k,p.me,p.r,p.g,'A0','A1']);s.tl[p.z.uid].av=60;
  ev=use(s,p.z,'basic',{uid:p.w.uid});
  let note=hits(ev)[0];
  assert.equal(note.notes.length,E.CHAR.mozart.basic.notes);
  assert(!note.strong.length&&!hits(ev)[1].notes&&!ev.some(e=>e.t==='stun'),'번진 피해는 음표를 굴리지 않는다');
  E.RULES.FORTE_RATE=1;
  p=score();for(const u of [p.w,p.k,p.r,p.g]){u.hp=u.maxhp=900;u.def=0;}
  order(s,[p.w,p.k,p.me,p.r,p.g,'A0','A1']);s.tl[p.z.uid].av=60;
  ev=use(s,p.z,'basic',{uid:p.w.uid});note=hits(ev)[0];
  assert.equal(note.strong.length,note.notes.length);
  assert(Math.abs(note.notes.reduce((a,b)=>a+b,0)-(1+note.notes.length*E.RULES.FORTE_MUL))<1e-9);
  assert(p.w.st.stun===1&&!p.k.st.stun&&ev.filter(e=>e.t==='stun').length===1,'노린 적만 한 번 기절한다');
  for(const k in s.tl)s.tl[k].av=50;s.tl[p.w.uid].av=0;s.current=null;s.phase='ready';
  ev=E.advance(s);
  assert(ev.some(e=>e.t==='stunOff')&&p.w.st.stun===0&&s.current===null,'기절한 차례를 쉬고 풀린다');
  E.RULES.FORTE_RATE=forte;
  // 이순신: 열세만큼 방어율과 효과 저항 · 아군이 떠나면 결의 · 학익진 뒤로는 되풀이하는 기술에 적응 · 필사즉생은 결의를 태워 방어막과 차례, 다음 차례까지 체력 1로 버틴다
  assert(!E.rareOk(['yisunsin','mozart',...commons.slice(0,4)])&&!E.canStart('yisunsin',[]));
  const sea=(mine,foes,seed)=>{s=start(mine,foes,seed);for(const u of Object.values(s.units)){u.def=0;u.toughMax=0;}return at(s,0,1);};
  const YR=E.RULES,near=(a,b,e=1e-9)=>Math.abs(a-b)<e;
  sea({1:'knight'},{0:'warrior',1:'knight',2:'rogue'});
  assert(E.oddsDef(s,0)===0&&E.oddsRes(s,0)===0,'이순신이 없으면 오르지 않는다');
  let yi=sea({1:'yisunsin',0:'knight'},{0:'warrior',1:'knight',2:'rogue',4:'mage',5:'priest'});
  assert.equal(E.oddsOf(s,0),3);assert.equal(E.oddsOf(s,1),0);
  assert(near(E.oddsDef(s,0),3*YR.ODDS_DEF)&&near(E.oddsRes(s,0),3*YR.ODDS_RES)&&E.oddsDef(s,1)===0&&E.oddsRes(s,1)===0);
  const swing=(mine,foes)=>{sea(mine,foes);const a=at(s,1,0),t=at(s,0,1);t.hp=t.maxhp=900;a.atk=100;const h=hits(use(s,a,'basic',{uid:t.uid})).find(x=>x.uid===t.uid);return h.crit?null:h.dmg;};
  const even=swing({1:'yisunsin'},{0:'warrior'}),few=swing({1:'yisunsin'},{0:'warrior',1:'knight',2:'rogue'});
  if(even&&few)assert(near(few/even,1-2*YR.ODDS_DEF,.02),'적이 둘 더 많으면 방어율이 두 몫만큼 오른다');
  // 효과 저항: 두려움을 확률대로 막아 낸다
  const scared=(mine,foes)=>{let no=0,yes=0;for(let q=1;q<=120;q++){sea(mine,foes,q);const t=at(s,0,1);t.hp=t.maxhp=9000;ev=use(s,at(s,1,1),'basic',{uid:t.uid});no+=ev.filter(e=>e.t==='resist'&&e.uid===t.uid).length;yes+=t.st.fear;}return{no,yes};};
  const lone=scared({1:'yisunsin'},{1:'musashi',0:'warrior',2:'rogue',4:'mage'}),fair=scared({1:'yisunsin'},{1:'musashi'});
  assert(fair.no===0&&fair.yes>0,'열세가 아니면 저항도 없다');
  assert(near(lone.no/(lone.no+lone.yes),3*YR.ODDS_RES,.15)&&lone.yes>0,'효과 저항 '+lone.no+'/'+(lone.no+lone.yes));
  // 학익진: 적 모두를 치고, 그 뒤로 같은 기술을 되풀이할수록 덜 아프다
  yi=sea({1:'yisunsin',0:'knight'},{0:'warrior',1:'knight',2:'rogue'});
  for(const u of Object.values(s.units))u.hp=u.maxhp=9000;
  const mate=at(s,0,0),raider=at(s,1,0);
  ev=use(s,raider,'basic',{uid:mate.uid});
  assert(!ev.some(e=>e.t==='adapt')&&!yi.st.adapt,'학익진 전에는 익히지 않는다');
  ev=use(s,yi,'skill');
  assert.equal(ev.find(e=>e.t==='odds').n,1);
  assert.equal(new Set(hits(ev).map(h=>h.uid)).size,3);
  assert(yi.st.adapt===1&&ev.some(e=>e.t==='adaptOn'));
  // 일제 사격: 무대의 우리 인물 수만큼 되풀이한다. 소환물은 세지 않고, 실드와 맞은 적의 게이지는 첫 사격에만 움직인다
  const sail=s;
  for(const mine of [{1:'yisunsin'},{1:'yisunsin',0:'knight',4:'mage'},{1:'yisunsin',0:'knight',2:'rogue',4:'mage',5:'priest'}]){
    const y=sea(mine,{0:'warrior',1:'knight',2:'rogue'}),n=Object.keys(mine).length;
    for(const u of Object.values(s.units)){u.hp=u.maxhp=9000;u.ult=0;}
    const got=use(s,y,'skill'),h=hits(got).filter(x=>x.src===y.uid);
    assert.equal(got.find(e=>e.t==='odds').waves,n);
    assert.deepEqual(h.map(x=>x.wave),Array.from({length:3*n},(_,i)=>Math.floor(i/3)),'우리 인물 '+n+'명');
    for(const f of E.aliveUnits(s,1))assert.equal(f.ult,E.RULES.ULT_HIT,'게이지는 한 번만');
  }
  s=sail;
  for(let q=0;q<=Math.ceil(YR.ADAPT_MAX/YR.ADAPT_CUT)+1;q++){
    ev=use(s,raider,'basic',{uid:mate.uid});
    const h=hits(ev).find(x=>x.uid===mate.uid),l=ev.find(e=>e.t==='adapt');
    assert.equal(h.adapt||0,Math.round(100*Math.min(YR.ADAPT_MAX,q*YR.ADAPT_CUT)),'맞을 때마다 한 몫씩');
    assert(l.n===q+1&&near(l.cut,Math.min(YR.ADAPT_MAX,(q+1)*YR.ADAPT_CUT)));
  }
  ev=use(s,at(s,1,1),'basic',{uid:mate.uid});
  assert(!hits(ev).find(x=>x.uid===mate.uid).adapt,'다른 적의 기술은 처음부터');
  ev=use(s,mate,'basic',{uid:raider.uid});
  assert(!hits(ev).some(h=>h.adapt),'적에게는 적용되지 않는다');
  // 결의: 아군이 쓰러지거나 교대해 나갈 때마다 하나
  yi=sea({1:'yisunsin',0:'knight',2:'rogue',4:'mage'},{0:'warrior',1:'knight',2:'rogue'});
  const fall=slot=>{const t=at(s,0,slot),a=at(s,1,0);t.hp=1;a.atk=900;return use(s,a,'basic',{uid:t.uid});};
  ev=fall(0);
  assert(yi.st.resolve===1&&ev.some(e=>e.t==='resolve'&&e.uid===yi.uid&&e.n===1),'아군이 쓰러지면 결의 +1');
  ev=fall(2);
  assert.equal(yi.st.resolve,2);
  // 필사즉생: 결의를 모두 태우고, 결의와 열세만큼 방어막과 차례가 커진다
  const [,,S0,S1,P0,P1]=E.CHAR.yisunsin.ult.fx.find(f=>f[0]==='rally'),friend=at(s,0,4);
  for(const k in s.tl)s.tl[k].av=60;s.pulled={};
  ev=use(s,yi,'ult');
  const burnt=ev.find(e=>e.t==='resolve');
  assert(burnt.spent===2&&burnt.odds===1&&yi.st.resolve===0,'결의를 모두 쓴다');
  assert(ev.filter(e=>e.t==='shield').length===2&&ev.filter(e=>e.t==='shield').every(e=>e.amount===S0+3*S1),'아군 모두에게 방어막');
  const tug=ev.find(e=>e.t==='tlShift'&&e.uid===friend.uid&&e.kind==='pull');
  assert(near(tug.before-tug.after,(P0+3*P1)*10000/E.unitSpeed(friend),1e-6)&&!ev.some(e=>e.t==='tlShift'&&e.uid===yi.uid&&e.kind==='pull'),'다른 아군의 차례가 당겨진다');
  // 버티기
  yi=sea({1:'yisunsin',0:'knight'},{0:'warrior',1:'knight'});
  const pal=at(s,0,0),brute=at(s,1,0);
  ev=use(s,yi,'ult');
  assert(ev.some(e=>e.t==='stand')&&yi.st.stand===1&&E.stands(s,0)&&!E.stands(s,1));
  brute.atk=900;
  for(const t of [pal,yi]){ev=use(s,brute,'basic',{uid:t.uid});const h=hits(ev).find(x=>x.uid===t.uid);assert(h.stood&&!h.killed&&t.hp===1,'체력 1로 버틴다');}
  ev=use(s,brute,'basic',{uid:pal.uid});
  assert(pal.hp===1&&s.units[pal.uid]&&!hits(ev).some(h=>h.killed),'체력이 1이어도 쓰러지지 않는다');
  for(const k in s.tl)s.tl[k].av=50;s.tl[yi.uid].av=0;s.current=null;s.phase='ready';
  ev=E.advance(s);
  assert(ev.some(e=>e.t==='standOff')&&!yi.st.stand);
  ev=use(s,brute,'basic',{uid:pal.uid});
  assert(!s.units[pal.uid],'이순신의 차례가 오면 끝난다');
  s=start({1:'musashi'},{1:'yisunsin',0:'knight'});
  use(s,at(s,1,1),'ult');const kept=at(s,1,0);kept.st.fear=YR.FEAR_MAX;kept.hp=3;
  ev=use(s,at(s,0,1),'ult',{uid:kept.uid});
  assert(s.units[kept.uid]&&kept.hp===1&&!ev.some(e=>e.t==='hit'&&e.uid===kept.uid&&e.killed),'즉사도 버틴다');
  console.log('OK legends');
}

// 전설 인물 2: 피카소의 훔치기·콜라주·게르니카, 아르키메데스의 부력·거울·지렛대·깨달음
{
  const start=(mine,foes,seed=5)=>{const s=E.newGame({seed,formations:[mine,foes]});s.phase='ready';return s;};
  const at=(s,side,slot)=>s.units[s.board[side][slot]];
  const use=(s,u,kind,target={})=>{s.current=String(u.uid);s.phase='unit';u.ult=E.ultMaxOf(u);s.sides[u.side].ink=5;s.stats=null;return E.act(s,{type:'unit',kind,target});};
  const hits=ev=>ev.filter(e=>e.t==='hit');
  for(const id of ['picasso','archimedes'])assert(!E.canStart(id,[])&&E.CHAR[id].rar==='legend');

  let s=start({1:'knight',4:'picasso'},{0:'warrior',1:'knight',4:'mage'});
  const p=at(s,0,4),a=at(s,1,0),b=at(s,1,4),atk=p.atk,foeAtk=a.atk;
  let ev=use(s,p,'basic',{uid:a.uid});
  assert.equal(p.atk,atk+E.CHAR.picasso.theft);assert.equal(a.atk,foeAtk-E.CHAR.picasso.theft);
  a.st.burn=3;a.st.poison=2;b.st.poison=5;
  ev=use(s,p,'skill',{uid:a.uid,uid2:b.uid});
  assert.equal(b.st.burn,3,'화상이 그대로 붙는다');assert.equal(b.st.poison,5,'이미 더 많으면 줄지 않는다');assert(b.st.expose>0);
  assert.throws(()=>use(s,p,'skill',{uid:a.uid,uid2:a.uid}));
  const many=at(s,1,0),none=at(s,1,1);many.hp=many.maxhp;none.hp=none.maxhp;
  ev=use(s,p,'ult');
  const kinds=ev.find(e=>e.t==='guernica').kinds;
  assert(kinds[many.uid]>=2&&kinds[none.uid]===0);
  if(s.units[none.uid]){none.hp=none.maxhp=900;none.st.stun=1;ev=use(s,p,'ult');assert.equal(ev.find(e=>e.t==='guernica').kinds[none.uid],1,'기절도 나쁜 효과 한 종류');}
  assert.equal(new Set(hits(ev).filter(h=>h.kind==='ult').map(h=>h.uid)).size,3);

  s=start({1:'picasso'},{1:'knight'});
  use(s,at(s,0,1),'skill',{uid:at(s,1,1).uid});

  s=start({0:'warrior',1:'knight',4:'archimedes'},{0:'warrior',1:'knight',4:'mage'});
  const m=at(s,0,4),foe=at(s,1,4);
  ev=use(s,m,'skill',{uid:foe.uid});
  assert.equal(ev.find(e=>e.t==='mirrors').by.length,3);assert(foe.st.burn===2||!s.units[foe.uid]);
  const slots=[0,1,4].map(k=>s.board[1][k]);
  ev=use(s,m,'ult');
  const live=u=>s.units[u]?u:null;
  assert.deepEqual([3,4,1].map(k=>s.board[1][k]),slots.map(live),'앞줄과 뒷줄이 뒤바뀐다');
  assert(ev.filter(e=>e.t==='move').every(e=>e.lever));

  s=start({0:'warrior',1:'knight',4:'archimedes'},{1:'knight'});
  const hurt=at(s,0,0),me=at(s,0,4);
  hurt.hp=10;for(const id in s.tl)s.tl[id].av=id===String(me.uid)?0:99;
  ev=E.advance(s);
  assert(ev.some(e=>e.t==='buoy'&&e.to===hurt.uid));
  assert.equal(hurt.hp,10+Math.round((hurt.maxhp-10)*E.CHAR.archimedes.buoyancy));
  me.st.stun=1;s.current=null;s.phase='ready';for(const id in s.tl)s.tl[id].av=id===String(me.uid)?0:99;
  ev=E.advance(s);
  assert(ev.some(e=>e.t==='stunOff')&&!ev.some(e=>e.t==='buoy'),'기절해서 쉬는 차례에는 부력이 없다');

  s=start({4:'archimedes'},{0:'knight',1:'warrior',4:'mage'});
  const arc=at(s,0,4),foes3=s.board[1].filter(x=>x!=null);
  for(const id of foes3){const f=s.units[id];f.hp=f.maxhp=900;f.def=0;f.shield=0;}
  // 깨달음은 쌓이기만 하다가, 궁극기를 쓰면 쌓인 만큼(궁극기 몫 1 포함) 도형이 떨어진다
  for(const n of [1,2,3,4]){ev=use(s,arc,'basic',{uid:foes3[0]});assert.equal(arc.st.insight,n);assert(!ev.some(e=>e.t==='followUp'),'궁극기 전에는 터지지 않는다');}
  ev=use(s,arc,'ult');
  assert.equal(ev.find(e=>e.t==='followUp').kind,'proof');assert.equal(ev.find(e=>e.t==='followUp').n,5);assert.equal(arc.st.insight,0,'증명이 끝나면 비워진다');
  const cuts=hits(ev).filter(h=>h.solid);
  assert.deepEqual(cuts.map(h=>h.solid),[1,1,1,2,2,2,3,3,3,1,1,1,2,2,2],'원뿔, 구, 원기둥을 되풀이하며 적 모두');
  assert.deepEqual(cuts.map(h=>h.drop),Array.from({length:15},(_,i)=>Math.floor(i/3)));
  ev=use(s,arc,'ult');assert.equal(hits(ev).filter(h=>h.solid).length,3,'곧바로 다시 쓰면 하나');
  arc.st.insight=E.RULES.INSIGHT_MAX;use(s,arc,'basic',{uid:foes3[0]});assert.equal(arc.st.insight,E.RULES.INSIGHT_MAX,'상한');
  for(const id of foes3){const [x,y,z]=[1,2,3].map(k=>cuts.find(h=>h.uid===id&&h.solid===k));if(![x,y,z].some(h=>h.crit))assert(Math.abs(y.dmg-2*x.dmg)<=2&&Math.abs(z.dmg-3*x.dmg)<=3,'1 : 2 : 3');}
  console.log('OK Picasso, Archimedes');
}

// 합주의 고리: 코펠리아가 둘(선발 + 증원 카드)이고 원수·토트가 거들면 합주가 합주를 불러 상대에게 차례가 가지 않던 문제.
// 한 인물이 합주로 얻는 차례는 한 라운드에 한 번까지다. 군공·가속 같은 다른 추가 행동은 그대로 받는다.
{
  const side=(chars,spells)=>E.buildTeam(chars.split(' '),spells.split(' '));
  const a=side('sniper mage monk ninja strategist spellblade','execute recall revive bomb fog timestop revelation fieldForest renewal barrier clearSky siphon rewrite cleanrain');
  const b=side('coppelia hexer marshal assassin morgana acrobat','scarecrow ember rewrite silence imbue iceTag weaken renewal recall fog inkpot fieldFog gale assault');
  const over=E.playOut({seed:1566593205,first:0,decks:[a.deck,b.deck],formations:[a.formation,b.formation],plans:[null,null]});
  assert.equal(over.phase,'over');assert(over.round<=E.RULES.MAX_ROUNDS);

  const s=E.newGame({seed:14,formations:[{1:'knight',3:'marshal',4:'coppelia',5:'coppelia'},{1:'warrior'}]});
  const at=slot=>s.units[s.board[0][slot]],[k,m,c1,c2]=[1,3,4,5].map(at);
  for(const u of Object.values(s.units))u.hp=u.maxhp=9000;
  s.round=3;
  const cast=(u,kind,uid)=>{s.phase='unit';s.current=String(u.uid);if(kind==='ult')u.ult=100;s.sides[0].ink=5;return E.act(s,{type:'unit',kind,target:uid?{uid}:{}});};
  const given=ev=>ev.filter(e=>e.t==='extraTurn'||e.t==='tlShift'&&e.kind==='pull').map(e=>e.uid).sort();
  const all=[k,m,c1,c2].map(u=>u.uid).sort();
  assert.deepEqual(given(cast(c1,'ult')),all,'처음 합주는 모두를 움직인다');
  const wait=s.tl[k.uid].av;
  let ev=cast(c2,'ult');
  assert.deepEqual(given(ev),[],'같은 라운드의 두 번째 합주는 차례를 주지 않는다');
  assert.equal(ev.filter(e=>e.t==='pullBlocked').length,4);
  assert(k.st.windup===1&&s.tl[k.uid].av===wait,'공격력 증가는 받고, 먼저 받은 차례도 그대로다');
  // 받은 차례를 쓴 뒤에도 군공의 재행동은 막히지 않는다
  cast(k,'basic',s.board[1][1]);
  ev=cast(m,'ult',k.uid);
  assert(ev.some(e=>e.t==='merit'&&e.uid===k.uid&&e.why==='fire')&&s.tl[k.uid].av===0,'군공은 그대로 발동한다');
  s.pendingExtra=null;s.round++;
  assert.deepEqual(given(cast(c2,'ult')),all,'다음 라운드에는 다시 받는다');

  // 시간이 흐르지 않은 채 이어지는 차례에는 끝이 있어야 한다: 합주와 충전만 되풀이해도 상대에게 차례가 간다
  for(const helper of ['marshal','scribe']){
    const g=E.newGame({seed:3,formations:[{1:'knight',3:helper,4:'coppelia',5:'coppelia'},{1:'warrior'}]});
    for(const u of Object.values(g.units)){u.hp=u.maxhp=9000;if(!u.side)u.ult=100;}
    g.tl[g.board[0][4]].av=0;g.tl[g.board[0][4]].seq=-1e9;
    let turns=0;
    for(;turns<80;turns++){
      const t=g.time;E.advance(g);
      if(turns&&g.time>t+1e-9)break;
      if(g.phase!=='unit')break;
      const u=g.units[g.current],L=E.legalActions(g),cog=Object.values(g.units).filter(x=>x.cid==='coppelia').sort((x,y)=>y.ult-x.ult).find(x=>x.ult<100);
      E.act(g,L.find(x=>x.kind==='ult'&&u.cid==='coppelia')||L.find(x=>x.kind!=='basic'&&cog&&x.target.uid===cog.uid)||L.find(x=>x.kind==='skill')||L[0]);
    }
    assert(turns>4&&turns<20,helper+' '+turns);
  }
  console.log('OK ensemble once a round, no endless turns');
}

// 뉴턴 · 다윈 · 고흐
{
  const start=(mine,foes,seed=5)=>{const s=E.newGame({seed,formations:[mine,foes]});s.phase='ready';s.stats=null;return s;};
  const at=(s,side,slot)=>s.units[s.board[side][slot]];
  const use=(s,u,kind,target={})=>{s.current=String(u.uid);s.phase='unit';u.ult=kind==='ult'?E.ultMaxOf(u):0;s.sides[u.side].ink=5;return E.act(s,{type:'unit',kind,target});};
  const turn=(s,u)=>{for(const k in s.tl)s.tl[k].av=50;s.tl[u.uid].av=0;s.phase='ready';return E.advance(s);};
  const hits=(ev,kind)=>ev.filter(e=>e.t==='hit'&&(!kind||e.kind===kind));

  // 뉴턴: 띄운 적은 맞을수록 무거워지고 제 차례에 처박힌다
  const N=E.CHAR.newton,R=E.RULES;
  let s=start({4:'newton',1:'rogue',0:'knight'},{1:'knight',0:'warrior',2:'warrior'});
  let n=at(s,0,4),foe=at(s,1,1),ev;
  foe.hp=foe.maxhp=900;
  use(s,n,'basic',{uid:foe.uid});assert.equal(foe.st.grav,1);
  use(s,n,'skill',{uid:foe.uid});assert.equal(foe.st.grav,2);assert.equal(foe.st.lift,n.uid);
  use(s,at(s,0,0),'basic',{uid:foe.uid});assert.equal(foe.st.grav,3,'떠 있는 동안 맞으면 중력 +1');
  use(s,at(s,0,1),'ult',{uid:foe.uid});assert.equal(foe.st.grav,R.GRAV_MAX,'중력은 상한을 넘지 않는다');
  const fall=field=>{const c=E.clone(s);c.evalMode=false;c.rng=1;if(field)c.sides[1].fields.gravity=3;const e=turn(c,c.units[foe.uid]);assert.equal(c.units[foe.uid].st.lift,0);assert.equal(c.phase,'unit','떨어진 뒤 그대로 행동한다');return hits(e,'fall')[0].dmg;};
  const plain=fall(false),heavy=fall(true);
  assert(plain>=Math.floor(N.atk*(N.skill.fall+N.skill.fallPer*5)*(1-foe.def)));
  assert(Math.abs(heavy/plain-R.FIELD.GRAV_FALL)<.05,'중력장 위에서는 더 세게 떨어진다');

  // 궁극기: 중력과 떠오름만큼 더 아프고, 끝나면 중력이 사라진다
  const side=at(s,1,0),bare=at(s,1,2);side.hp=side.maxhp=bare.hp=bare.maxhp=900;side.st.grav=2;foe.st.vigN=0;
  ev=use(s,n,'ult');
  const got=uid=>hits(ev,'ult').find(h=>h.uid===uid).dmg,[a,b,c]=N.ult.fx[0].slice(1);
  assert(Math.abs(got(side.uid)/got(bare.uid)-(a+2*b)/a)<.2);
  assert(got(foe.uid)>got(side.uid));
  for(const u of [foe,side,bare]){assert.equal(u.st.grav,0);assert.equal(u.st.lift,0);}

  // 특성: 절반 이하에서 한 판에 한 번, 이미 깔린 필드를 덮어쓴다
  s=start({4:'newton',1:'knight'},{1:'knight',4:'mage'});n=at(s,0,4);
  s.sides[1].fields={moon:3,blaze:E.STAGE_FIELD};s.sides[0].fields={forest:3};
  n.hp=Math.ceil(n.maxhp/2)+3;
  ev=use(s,at(s,1,4),'skill',{uid:n.uid});
  assert(ev.some(e=>e.t==='followUp'&&e.kind==='gravity'));
  assert.deepEqual(s.sides[1].fields,{gravity:R.FIELD.GRAV_ROUNDS});assert.deepEqual(s.sides[0].fields,{forest:3});
  assert.equal(at(s,1,1).st.grav,1);
  n.hp=n.maxhp;s.sides[1].fields={};
  n.hp=Math.ceil(n.maxhp/2)+3;ev=use(s,at(s,1,4),'skill',{uid:n.uid});
  assert(!ev.some(e=>e.t==='followUp'),'한 판에 한 번');

  // 뉴턴이 쓰러지면 떠 있던 적은 피해 없이 내려온다. 정화하면 중력과 함께 풀린다
  s=start({4:'newton',1:'knight'},{1:'knight',4:'mage'});n=at(s,0,4);foe=at(s,1,1);
  use(s,n,'skill',{uid:foe.uid});n.hp=1;n.shield=0;
  ev=use(s,at(s,1,4),'skill',{uid:n.uid});
  assert(ev.some(e=>e.t==='liftOff'&&e.uid===foe.uid));assert.equal(foe.st.lift,0);
  console.log('OK Newton');

  // 다윈: 스킬과 피격으로 적응이 쌓이고, 셋마다 진화하며, 적응한 속성에는 덜 맞는다
  const D=E.CHAR.darwin,foes={0:'warrior',1:'knight',2:'rogue',4:'mage'};
  s=start({1:'darwin',0:'mage'},foes);let w=at(s,0,1);foe=at(s,1,1);
  for(const u of E.aliveUnits(s,1))u.hp=u.maxhp=900;
  assert.equal(E.skillDef(w,'skill',s),D.stages[0]);
  for(let i=1;i<=3;i++){ev=use(s,w,'skill',{uid:foe.uid});assert.equal(w.evo.rock,i);assert.equal(new Set(hits(ev).map(h=>h.uid)).size,1);}
  assert(ev.find(e=>e.t==='learn').up);assert.equal(E.skillDef(w,'skill',s),D.stages[1]);
  ev=use(s,w,'skill',{uid:foe.uid});assert.equal(new Set(hits(ev,'skill').map(h=>h.uid)).size,3,'에렉투스는 3명');
  w.st.evo=6;assert.equal(E.evoStage(w),2);
  assert(E.unitActionAvailability((s.current=String(w.uid),s.phase='unit',s)).skill.targets.some(x=>x.uid===at(s,1,4).uid),'창은 뒷줄까지');
  w.st.evo=9;ev=use(s,w,'skill',{uid:foe.uid});
  assert.equal(ev.find(e=>e.t==='assaultHit').uid,at(s,0,0).uid);assert(hits(ev).some(h=>h.src===at(s,0,0).uid));

  // 궁극기: 적응만큼 세지고 적응은 남는다
  const blow=n=>{const c=E.clone(s);c.units[w.uid].st.evo=n;for(const k in c.units)c.units[k].st.vigN=0;return hits(use(c,c.units[w.uid],'ult'),'ult').find(h=>h.uid===foe.uid).dmg;},O=D.ult.fx[0];
  assert(Math.abs(blow(10)/blow(0)-(O[1]+O[2]*10)/O[1])<.12);assert.equal(blow(R.EVO_MAX),blow(R.EVO_MAX+5));
  const had=w.st.evo;use(s,w,'ult');assert.equal(w.st.evo,had);

  // 자연선택: 연타는 한 번으로 세고, 10번 적응하면 1만 맞는다
  s=start({1:'darwin'},{1:'rogue',0:'mage'});w=at(s,0,1);w.hp=w.maxhp=900;const thief=at(s,1,1);
  s.stats={dmg:{},spawns:[],plays:[[],[]],actions:0,use:{}};
  const stab=()=>{s.current=String(thief.uid);s.phase='unit';thief.ult=E.ultMaxOf(thief);return hits(E.act(s,{type:'unit',kind:'ult',target:{uid:w.uid}}));};
  const first=stab();assert.equal(first.length,4);assert.equal(w.evo.dark,1);
  w.evo={dark:5};w.st.vigN=0;const mid=stab()[0];assert.equal(mid.fit,50);
  w.evo={dark:10};w.st.vigN=0;assert(stab().every(h=>h.dmg===1));
  console.log('OK Darwin');

  // 고흐: 두 색이 한 적에게 모이면 터지고 사라진다
  const G=E.CHAR.gogh,wide={0:'warrior',1:'knight',2:'rogue',4:'mage'};
  const calm=()=>{s=start({4:'gogh',1:'knight'},wide);w=at(s,0,4);foe=at(s,1,1);for(const u of E.aliveUnits(s,1))u.hp=u.maxhp=900;return s;};
  const pops=ev=>ev.filter(e=>e.t==='paintPop').map(e=>e.uid);
  calm();
  ev=use(s,w,'basic',{uid:foe.uid});assert.equal(foe.st.paintY,1);assert.deepEqual(pops(ev),[]);
  ev=use(s,w,'basic',{uid:foe.uid});assert.equal(foe.st.paintY,1,'같은 색은 겹치지 않는다');assert.deepEqual(pops(ev),[]);
  ev=use(s,w,'skill');
  assert.deepEqual(pops(ev),[foe.uid],'노랑이 있던 적만 터진다');assert.equal(hits(ev,'paint').length,1);
  assert.equal(foe.st.paintY+foe.st.paintB,0);
  for(const x of E.aliveUnits(s,1))if(x!==foe)assert.equal(x.st.paintB,1);
  assert.equal(w.st.brush,3);

  // 특성: 네 번째 행동에 모두 터지고 다시 0부터 센다
  ev=use(s,w,'basic',{uid:foe.uid});
  assert(ev.some(e=>e.t==='followUp'&&e.kind==='canvas'));assert.equal(pops(ev).length,4);assert.equal(w.st.brush,0);
  for(const x of E.aliveUnits(s,1))assert.equal(x.st.paintY+x.st.paintB,0);
  for(let i=0;i<3;i++)assert(!use(s,w,'basic',{uid:foe.uid}).some(e=>e.t==='followUp'));
  w.st.stun=1;assert.equal(w.st.brush,3);w.st.stun=0;

  // 궁극기: 색이 칠해진 적은 더 아프고, 색은 남는다
  calm();const lit=at(s,1,0),dry=at(s,1,2);lit.st.paintB=1;
  const deal=()=>{const c=E.clone(s);return hits(use(c,c.units[w.uid],'ult'),'ult');},O2=G.ult.fx[0];
  lit.def=dry.def=0;ev=deal();
  assert(Math.abs(ev.find(h=>h.uid===lit.uid&&!h.crit).dmg/(w.atk*(O2[1]+O2[2]))-1)<.12);
  use(s,w,'ult');assert.equal(lit.st.paintB,1);

  // 정화하면 물감도 씻긴다
  E.act((s.current=String(at(s,0,1).uid),s.phase='unit',s),{type:'unit',kind:'basic',target:{uid:foe.uid}});
  lit.st.paintY=0;assert.equal(lit.st.paintB,1);
  console.log('OK Gogh');
}

// 신화 세 인물: 네 칸 자리, 업보와 꿈, 대속과 사흘 만의 부활, 하중과 무너지는 하늘.
// 신화: 네 칸 · 강림 · 석가모니 · 예수 · 천공의 아틀라스
{
  const R=E.RULES,C=E.CHAR;
  const start=(mine,foes,seed=5)=>{const s=E.newGame({seed,formations:[mine,foes]});s.phase='ready';s.stats=null;return s;};
  const at=(s,side,slot)=>s.units[s.board[side][slot]];
  const use=(s,u,kind,target={})=>{s.current=String(u.uid);s.phase='unit';u.ult=kind==='ult'?E.ultMaxOf(u):0;s.sides[u.side].ink=5;return E.act(s,{type:'unit',kind,target});};
  const turn=(s,u)=>{s.phase='ready';for(const k in s.tl)s.tl[k].av=String(k)===String(u.uid)?0:99;return E.advance(s);};
  const hits=(ev,kind)=>ev.filter(e=>e.t==='hit'&&(!kind||e.kind===kind));
  const fat=s=>{for(const x of Object.values(s.units)){x.hp=x.maxhp=5000;x.def=0;x.st.vigN=0;}return s;};
  const aims=(s,u,kind)=>{const c=E.clone(s);c.current=String(u.uid);c.phase='unit';c.sides[u.side].ink=5;return E.unitActionAvailability(c)[kind].targets.map(t=>t.uid);};
  const near=(a,b,d=.12)=>assert(Math.abs(a/b-1)<d,a+' ~ '+b);
  let s,g,foe,ev;

  // 아군 사망은 그 편에만 누적된다. 소환물, 교대 및 자리 양보는 제외한다.
  for (const hasMyth of [false,true]) for (const victim of ['mage','skeleton']) {
    const t=start({0:victim,1:'knight'},{0:'warrior',1:'priest'});
    t.sides[0].hasMyth=hasMyth;
    at(t,0,0).hp=1;
    const events=use(t,at(t,1,0),'basic',{uid:at(t,0,0).uid});
    assert(events.some(e=>e.t==='death'&&e.cid===victim));
    assert.deepEqual(t.sides.map(x=>x.specialInk),[hasMyth&&victim==='mage'?1:0,0]);
    assert.equal(E.clone(t).sides[0].specialInk,t.sides[0].specialInk);
  }
  for(const id of ['jesus','shakyamuni','celestial']){
    const t=start({0:'warrior',1:'mage'},{0:'knight'}), side=t.sides[0], card='u:'+id;
    t.current='A0';t.phase='author';side.hand=[card];side.ink=9;
    assert.equal(E.cardInfo(card).specialCost,1);
    assert.deepEqual(E.cardTargets(t,0,0),[]);
    assert(!E.legalActions(t).some(a=>a.card===card));
    assert.throws(()=>E.act(t,{type:'card',hand:0,target:{slot:0}}),/special ink/);
    assert.deepEqual(side.hand,[card]);
    assert.equal(side.ink,9);
    side.discount=3;side.specialInk=2;side.ink=4;
    assert.equal(E.cardCost(t,0,E.cardInfo(card)),5);
    assert.deepEqual(E.cardTargets(t,0,0),[]);
    side.tempInk=1;
    const play=E.legalActions(t).find(a=>a.card===card);
    assert(play);
    E.act(t,play);
    assert.deepEqual([side.ink,side.tempInk,side.specialInk,side.discount],[0,0,1,3]);
  }
  const mixed=E.newGame({seed:2,decks:[['u:jesus'],['ward']]});
  assert.deepEqual(E.clone(mixed).sides.map(x=>x.hasMyth),[true,false]);
  mixed.current='A1';mixed.phase='author';mixed.sides[1].hand=['palimpsest'];mixed.sides[1].ink=3;
  mixed.sides[0].lastPlayed='u:jesus';
  E.act(mixed,{type:'card',hand:0,target:{}});
  assert.equal(mixed.sides[1].hasMyth,true);
  assert.equal(mixed.sides[1].specialInk,0);
  console.log('OK myth ink');
  // 흉내쟁이는 빌려 온 스킬의 소환 한도를 따른다.
  E.applyBalance({'c.druid.skill.fx.0.2':1});
  {
    const t=start({0:'mimic',1:'knight'},{0:'warrior'}), actor=at(t,0,0);
    actor.st.mem='druid';
    use(t,actor,'skill');
    t.current=String(actor.uid);t.phase='unit';t.sides[0].ink=5;
    assert.equal(E.unitActionAvailability(t).skill.why,'소환물 1명이 모두 있음');
  }
  E.applyBalance({});
  console.log('OK copied summon limit');
  // 네 칸: 한 몸이 네 칸을 차지하고, 광역 공격은 한 번만 맞는다
  for(const c of ['shakyamuni','jesus','celestial']){
    assert.equal(C[c].rar,'myth');assert(!E.canStart(c,[]));
    s=start({0:c,2:'knight',5:'mage'},{1:'warrior',4:'archer'});g=at(s,0,0);
    assert.deepEqual(E.cellsOf(g),[0,1,3,4]);
    for(const i of [0,1,3,4])assert.equal(E.occupant(s,0,i),g.uid);
    assert.equal(E.occupant(s,0,2),at(s,0,2).uid);assert.equal(E.occupant(s,0,5),at(s,0,5).uid);
    fat(s);ev=use(s,at(s,1,4),'ult');{const n=x=>hits(ev,'ult').filter(h=>h.uid===x.uid).length;assert(n(g)>0);assert.equal(n(g),n(at(s,0,2)),c+' 광역은 한 번만');}
  }
  assert(E.rareOk(['shakyamuni','knight','mage','archer','priest','miko'].filter(x=>C[x].rar!=='rare')));
  assert(!E.rareOk(['shakyamuni','jesus']));assert(!E.rareOk(['shakyamuni','kael']));assert(!E.rareOk(['jesus','gogh']));

  // 강림: 자리가 차 있어도 내려온다. 아군은 옆줄로 비켜서고 남으면 체력 그대로 손으로
  s=start({0:'knight',1:'warrior',3:'mage',4:'priest'},{1:'warrior',4:'archer'});
  const four=[0,1,3,4].map(i=>at(s,0,i));four.forEach((u,i)=>u.hp=Math.round(u.maxhp*[.9,.3,.8,.5][i]));
  s.sides[0].hand=['u:celestial'];s.sides[0].ink=9;s.sides[0].specialInk=1;s.current='A0';s.phase='author';
  const drop=E.legalActions(s).filter(a=>a.type==='card'&&a.card==='u:celestial');
  assert.deepEqual(drop.map(a=>a.target.slot).sort(),[0,1]);
  const hp=four.map(u=>u.hp);ev=E.act(s,drop.find(a=>a.target.slot===0));
  g=at(s,0,0);assert.equal(g.cid,'celestial');
  assert.deepEqual([at(s,0,2).cid,at(s,0,5).cid].sort(),['knight','mage']);
  assert.deepEqual(s.sides[0].hand.filter(c=>c.startsWith('u:')).sort(),['u:priest','u:warrior']);
  for(const b of s.sides[0].bench)assert.equal(b.hp,hp[b.cid==='warrior'?1:3]);
  assert.equal(ev.filter(e=>e.t==='yield').length,2);
  assert.equal(s.sides[0].specialInk,0);
  // 손이 가득 차면 내려올 수 없다
  s=start({0:'knight',1:'warrior',3:'mage',4:'priest'},{1:'warrior'});
  s.sides[0].hand=['u:celestial',...Array(R.HAND_MAX-1).fill('fireball')];s.sides[0].ink=9;s.sides[0].specialInk=1;s.current='A0';s.phase='author';
  assert.equal(E.legalActions(s).filter(a=>a.card==='u:celestial').length,0);

  // 석가모니: 맞을 때마다 업보, 최대 4개
  s=fat(start({0:'shakyamuni',2:'knight',5:'mage'},{1:'warrior',4:'archer'}));g=at(s,0,0);foe=at(s,1,1);const ally=at(s,0,2);
  use(s,foe,'basic',{uid:ally.uid});assert.equal(foe.st.karma,1);
  const mage=at(s,1,4);use(s,mage,'ult');assert.equal(mage.st.karma,1,'광역 공격도 업보는 하나');
  for(let i=0;i<5;i++)use(s,foe,'basic',{uid:ally.uid});
  assert.equal(foe.st.karma,R.KARMA_MAX);assert.equal(foe.karma.length,R.KARMA_MAX);
  // 탄지: 60%로 되돌아가고 남아 있되 약해진다
  foe.karma=[{p:100,k:'attack',t:ally.uid,f:0}];foe.st.karma=1;
  const back=()=>hits(use(s,g,'basic',{uid:foe.uid}),'karma')[0].dmg,elem=back();
  assert.equal(foe.st.karma,1);assert.equal(foe.karma[0].f,1);near(back()/elem,(R.KARMA_RATE-R.KARMA_FADE)/R.KARMA_RATE);
  for(let i=0;i<4;i++)use(s,g,'basic',{uid:foe.uid});near(back()/elem,R.KARMA_MIN/R.KARMA_RATE);
  // 일장춘몽: 피해와 해로운 효과가 없던 일이 되고 업보 2
  foe.karma=[];foe.st.karma=0;use(s,g,'skill',{uid:ally.uid});assert.equal(ally.st.dream,2);
  let was=ally.hp;use(s,foe,'basic',{uid:ally.uid});assert.equal(ally.hp,was);assert.equal(ally.st.dream,0);assert.equal(foe.st.karma,2);
  use(s,foe,'basic',{uid:ally.uid});assert(ally.hp<was,'꿈은 한 번만 막는다');
  // 삼천대천세계: 업보가 모두 돌아가고 사라지며, 네 개면 기절
  foe.karma=[1,2,3,4].map(()=>({p:50,k:'attack',t:ally.uid,f:0}));foe.st.karma=4;mage.karma=[];mage.st.karma=0;
  ev=use(s,g,'ult');assert.equal(hits(ev,'karma').length,4);assert.equal(foe.st.karma,0);assert.deepEqual(foe.karma,[]);
  assert.equal(foe.st.stun,1);assert(!mage.st.stun);
  // 복제한 판은 원래 판의 업보를 건드리지 않는다
  foe.karma=[{p:9,k:'attack',t:ally.uid,f:0}];foe.st.karma=1;{const c=E.clone(s);use(c,c.units[g.uid],'basic',{uid:foe.uid});assert.equal(foe.karma[0].f,0);}

  // 예수 대속: 70%와 해로운 효과를 대신 받고, 쓰러질 때 대신 쓰러진다
  s=fat(start({0:'jesus',2:'knight',5:'mage'},{1:'warrior',4:'archer'}));g=at(s,0,0);foe=at(s,1,1);
  const son=at(s,0,2),kid=at(s,0,5);kid.hp=100;
  assert.deepEqual(aims(s,g,'skill'),[son.uid,kid.uid]);
  use(s,g,'skill',{uid:son.uid});assert.equal(son.st.atoneSrc,g.uid);
  ev=use(s,foe,'basic',{uid:son.uid});
  {const own=hits(ev).find(h=>h.uid===son.uid),bear=hits(ev,'share').find(h=>h.uid===g.uid);assert.equal(bear.by,'atone');near(bear.dmg/(bear.dmg+own.dmg),R.ATONE);assert.equal(kid.hp,100+Math.round(bear.dmg*R.ATONE_HEAL));}
  son.st.atone=2;son.st.atoneSrc=g.uid;son.hp=1;foe.atk=3000;g.st.stun=0;
  ev=use(s,foe,'basic',{uid:son.uid});foe.atk=C.warrior.atk;
  assert.equal(son.hp,son.maxhp);assert(!s.units[g.uid]);assert(ev.some(e=>e.t==='atoneFall'));

  // 사흘 만의 부활: 네 칸이 비워지지 않고, 하루씩 지나 셋째 날에 돌아와 곧바로 행동한다
  const tomb=Object.values(s.units).find(u=>u.cid==='tomb');assert(tomb&&tomb.tomb);
  assert(!s.sides[0].grave.includes('jesus'));
  assert(!aims(s,foe,'basic').includes(tomb.uid),'무덤은 때릴 수 없다');
  {const c=E.clone(s);c.phase='author';c.current='A0';c.sides[0].hand=['u:rogue'];c.sides[0].ink=9;assert.equal(E.legalActions(c).filter(a=>a.type==='card').length,0,'무덤 자리는 비지 않는다');}
  kid.hp=100;ev=turn(s,tomb);assert.equal(kid.hp,100+Math.round(kid.maxhp*R.TOMB_HEAL));
  turn(s,tomb);assert.equal(kid.shield,Math.round(kid.maxhp*R.TOMB_SHIELD));
  ev=turn(s,tomb);assert(ev.some(e=>e.t==='rise'));g=at(s,0,0);assert.equal(g.cid,'jesus');assert.equal(g.hp,g.maxhp);assert.equal(g.st.risen,1);
  assert(!s.units[tomb.uid]);E.advance(s);assert.equal(s.current,String(g.uid));
  // 두 번째로 쓰러지면 돌아오지 않는다
  g.hp=1;use(s,foe,'basic',{uid:g.uid});assert(!Object.values(s.units).some(u=>u.cid==='tomb'));assert(s.sides[0].grave.includes('jesus'));
  // 무덤만 남으면 진다
  s=start({0:'jesus'},{1:'warrior'});at(s,0,0).hp=1;use(s,at(s,1,1),'basic',{uid:at(s,0,0).uid});assert.equal(s.phase,'over');assert.equal(s.winner,1);

  // 최후의 만찬: 쓰러진 아군이 돌아오고 영생을 얻는다. 한 판에 한 번
  s=start({0:'jesus',2:'knight'},{1:'warrior',4:'archer'});g=at(s,0,0);foe=at(s,1,1);const kn=at(s,0,2);kn.hp=5;
  s.sides[0].grave=['mage','archer'];s.sides[0].hand=[];
  ev=use(s,g,'ult');assert.equal(at(s,0,5).cid==='mage'||at(s,0,5).cid==='archer',true);
  assert.equal(at(s,0,5).hp,Math.ceil(at(s,0,5).maxhp/2));assert.equal(kn.hp,kn.maxhp);assert.equal(s.sides[0].hand.length,1);assert.equal(s.sides[0].bench.length,1);
  assert.equal(kn.st.eternal,1);assert.equal(at(s,0,5).st.eternal,1);assert(Object.values(s.units).some(u=>u.tomb));assert.equal(s.phase==='over',false);
  kn.hp=3;foe.atk=3000;use(s,foe,'basic',{uid:kn.uid});assert.equal(kn.hp,1);assert.equal(kn.st.eternal,0);
  use(s,foe,'basic',{uid:kn.uid});assert(!s.units[kn.uid]);
  // 십자가: 적 모두가 맞고, 그것으로 모두 쓰러지면 예수가 쓰러지기 전에 이긴다
  s=start({0:'jesus',2:'knight'},{1:'warrior',4:'archer'});g=at(s,0,0);ev=use(s,g,'ult');assert.equal(new Set(hits(ev).filter(h=>s.units[h.uid]?.side===1||h.side===1).map(h=>h.uid)).size,2);
  s=start({0:'jesus',2:'knight'},{1:'warrior'});g=at(s,0,0);at(s,1,1).hp=1;use(s,g,'ult');assert.equal(s.phase,'over');assert.equal(s.winner,0);assert(s.units[g.uid]);
  s=start({0:'jesus',2:'knight'},{1:'warrior'});s.sides[0].supper=1;g=at(s,0,0);g.ult=999;s.current=String(g.uid);s.phase='unit';assert.equal(E.unitActionAvailability(s).ult.ok,false);

  // 최후의 만찬의 충격 11번은 체력을 실제로 차례로 깎고, 마지막 일격이 가장 세다.
  {
    const rate = R.CRIT_RATE;
    try {
      R.CRIT_RATE=0;
      s=fat(start({0:'jesus',2:'knight'},{1:'warrior',4:'archer'}));
      g=at(s,0,0);g.atk=100;
      const a=at(s,1,1), b=at(s,1,4);
      b.shield=15;
      ev=use(s,g,'ult');
      const strikes=hits(ev,'ult');
      assert.deepEqual(strikes.map(h=>h.hitIndex),Array.from({length:22},(_,i)=>Math.floor(i/2)));
      for(const target of [a,b]){
        const series=strikes.filter(h=>h.uid===target.uid);
        assert.deepEqual(series.map(h=>h.dmg),[...Array(10).fill(12),30]);
        assert.equal(series.at(-1).hp,target.hp);
        assert.equal(series.filter(h=>h.toughLoss>0).length<=1,true);
        assert.equal(new Set(series.map(h=>h.ult)).size,1);
      }
      assert.equal(a.hp,4850);assert.equal(b.hp,4865);assert.equal(b.shield,0);
      s=fat(start({0:'jesus',2:'knight'},{1:'warrior',4:'archer'}));
      g=at(s,0,0);foe=at(s,1,1);foe.hp=3;
      const live=at(s,1,4);live.st.bubble=1;
      const waves=hits(use(s,g,'ult'),'ult');
      assert.deepEqual(waves.filter(h=>h.uid===foe.uid).map(h=>h.hitIndex),[0,1]);
      assert.equal(waves.filter(h=>h.uid===live.uid).length,11);
      assert(waves.find(h=>h.uid===live.uid).bubble);
      assert(live.hp<live.maxhp);
    } finally { R.CRIT_RATE=rate; }
  }

  // 천공의 아틀라스: 다친 만큼 하중, 3 · 6 · 9에서 반동
  s=fat(start({0:'celestial',2:'knight',5:'mage'},{1:'warrior',4:'archer'}));g=at(s,0,0);foe=at(s,1,1);const kin=at(s,0,2);
  use(s,g,'skill');assert.equal(g.st.shoulder,2);
  g.maxhp=g.hp=5000;foe.atk=700;was=g.hp;
  ev=use(s,foe,'basic',{uid:kin.uid});
  {const own=hits(ev).find(h=>h.uid===kin.uid),sh=hits(ev,'share').find(h=>h.uid===g.uid);assert.equal(sh.by,'shoulder');near(sh.dmg/(1-R.SHOULDER_CUT)/(sh.dmg/(1-R.SHOULDER_CUT)+own.dmg),R.SHOULDER);
   assert.equal(g.st.load,Math.floor(Math.round(sh.dmg/(1-R.SHOULDER_CUT))/500));}
  g.st.shoulder=0;g.st.load=2;g.st.strain=0;foe.atk=300;g.hp=5000;
  {g.st.strain=499;ev=use(s,foe,'basic',{uid:g.uid});assert.equal(g.st.load,3);assert(ev.some(e=>e.t==='followUp'&&e.kind==='rebound'));assert.equal(hits(ev).filter(h=>h.src===g.uid).length,2);}
  assert(g.st.load<=R.LOAD_MAX);
  // 천공의 붕괴: 하중만큼 세지고, 가득 차면 기절. 하중은 0
  const crash=n=>{const c=E.clone(s),u=c.units[g.uid];u.st.load=n;for(const x of E.aliveUnits(c,1)){x.hp=x.maxhp=5000;x.shield=999;x.st.vigN=0;}const e=use(c,u,'ult');assert.equal(u.st.load,0);return{d:hits(e,'ult').filter(h=>!h.crit).map(h=>h.dmg)[0],stun:E.aliveUnits(c,1).filter(x=>x.st.stun).length,sh:Math.max(...E.aliveUnits(c,1).map(x=>x.shield))};};
  {const a=crash(0),b=crash(5);if(a.d&&b.d)near(b.d/a.d,1.5);assert.equal(a.stun,0);assert.equal(a.sh,0);assert.equal(crash(10).stun,2);}
  // 쓰러지면 하늘이 무너진다
  g.hp=1;g.st.load=0;for(const x of E.aliveUnits(s,1))x.hp=x.maxhp=5000;ev=use(s,foe,'basic',{uid:g.uid});
  assert(!s.units[g.uid]);assert.equal(hits(ev,'skyfall').length,2);
  console.log('OK myth gods');
}

// v113 · 거울 나라의 두 승급과 쌍둥이 늑대
{
 const next=(s,u)=>{s.current=null;s.phase='ready';s.tl[u.uid]={av:0,seq:-1e9};return E.advance(s);};
 const start=(mine,seed)=>{const s=E.newGame({seed,formations:[mine,{0:'warrior',1:'warrior',2:'warrior',3:'archer',4:'archer',5:'archer'}]});
   s.phase='ready';s.stats=null;
   for(const v of E.aliveUnits(s,1)){v.tough=v.toughMax=0;v.hp=v.maxhp=500+v.slot;}
   return s;};
 const use=(s,u,kind,slot=0)=>{
   s.current=String(u.uid);s.phase='unit';u.ult=E.ultMaxOf(u);s.sides[u.side].ink=5;
   return E.act(s,{type:'unit',kind,target:{uid:s.board[1][slot]}});
 };
 const counts={whitebishop:0,whiterook:0};
 for(let seed=1;seed<=128;seed++){
   const s=start({4:'alice'},seed),alice=s.units[s.board[0][4]],n=E.raiseSummon(s,alice,'whiteknight',[]);
   next(s,n);assert.equal(n.st.march,1);
   n.st.frozen=1;next(s,n);assert.equal(n.st.march,1);
   use(s,alice,'ult');assert.equal(n.st.march,1);
   const cloned=structuredClone(s),ev=next(s,n),p=ev.find(e=>e.t==='promote'),v=s.units[p.uid];
   assert.equal(next(cloned,cloned.units[n.uid]).find(e=>e.t==='promote').cid,v.cid);
   assert.equal(v.slot,n.slot);assert.equal(v.owner,alice.uid);assert(!s.tl[n.uid]&&s.tl[v.uid]);
   counts[v.cid]++;
   const before=alice.shield;
   s.units[s.board[1][0]].hp=1;
   const seq=next(s,v),hits=seq.filter(e=>e.t==='hit'&&e.src===v.uid&&e.kind==='basic');
   assert.equal(hits.length,2);
   assert.equal(hits[1].uid,s.board[1][v.cid==='whitebishop'?4:3]);
   assert.equal(alice.shield-before,v.cid==='whiterook'?8:0);
   assert(!seq.some(e=>e.t==='promote'));
   assert.equal(use(s,alice,'ult',1).filter(e=>e.t==='chessMove').length,2);
   alice.hp=1;alice.shield=0;s.current='A1';s.phase='author';Object.assign(s.sides[1],{hand:['fireball'],ink:5});
   E.act(s,{type:'card',hand:0,target:{uid:alice.uid}});
   assert(!s.units[v.uid]&&!s.tl[v.uid]);
 }
 assert(counts.whitebishop>0&&counts.whiterook>0);
 const s=start({1:'orthros'},2),w=s.units[s.board[0][1]],t=s.units[s.board[1][0]];
 const hits=seq=>seq.filter(e=>e.t==='hit'&&e.src===w.uid);
 assert.equal(hits(use(s,w,'basic')).length,1);
 assert.equal(t.st.burn,2);assert.equal(E.elementOf(w),'ice');
 const seq=use(s,w,'skill');
 assert(t.st.frozen);assert(hits(seq)[0].crit);assert.equal(E.elementOf(w),'fire');
 assert.equal(hits(use(s,w,'skill')).length,2);
 assert.equal(hits(use(s,w,'ult')).find(h=>h.eclipse)?.eclipse,'fusion');
 use(s,w,'basic',1);use(s,w,'basic',1);
 assert.equal(s.units[s.board[1][1]].st.frost,3);
 assert.equal(hits(use(s,w,'ult',2)).find(h=>h.eclipse)?.eclipse,'normal');
 console.log('OK v113',counts);
}

// v114 · 모든 추천 덱이 선발 순서 그대로 편성되고 대진표에 한 번씩 등장해야 한다.
{
  const ids = E.AI_DECKS.map(d => d.id);
  assert.equal(ids.length, 2 * sim.LAP);
  assert.deepEqual(E.DECK_KINDS.flatMap(([,group]) => group).sort(), ids.slice().sort());
  const lap = Array.from({length:sim.LAP}, (_,i) => sim.pair('deck',i).sides.map(d=>d.id)).flat();
  assert.deepEqual(lap.sort(), ids.slice().sort());
  for (const {id,chars,spells,plan} of E.AI_DECKS) {
    assert.equal(chars.length,6,id);
    assert.equal(new Set(chars).size,6,id);
    assert(chars.every(k => E.CHAR[k] && !E.CHAR[k].summon),id);
    assert.deepEqual(E.startersOf(chars),chars.slice(0,3),id);
    assert.equal(spells.length,14,id);
    for (const k of new Set(spells)) {
      assert(E.SPELL[k],id+' '+k);
      const max=['epic','legend'].includes(E.SPELL[k].rar)?1:2;
      assert(spells.filter(x=>x===k).length<=max,id+' '+k);
    }
    assert(plan.core.every(k=>chars.includes(k)),id);
    assert([...plan.setup,...plan.hold].every(k=>spells.includes(k)),id);
  }
  assert(E.AI_DECKS.some(d=>d.plan.core.includes('alice')&&d.plan.core.includes('orthros')));
  console.log('OK recommended decks',ids.length);
}

// 순환선·잔상·기생·조판·방벽 재배치
{
 const start=id=>{
   const s=E.newGame({seed:47,first:0,formations:[{0:id,1:'warrior',2:'wind'},{0:'warrior',1:'archer',2:'mage',3:'wind',4:'bard',5:'lancer'}]});
   s.sides[0].ink=8;s.phase='unit';s.current=1;
   for(const v of Object.values(s.units)){v.hp=v.maxhp=1000;v.tough=v.toughMax=0;}
   return s;
 };
 const use=(s,kind,filter=()=>true)=>{
   s.phase='unit';s.current=1;s.units[1].ult=E.ultMaxOf(s.units[1]);
   const av=E.unitActionAvailability(s)[kind];assert(av.ok,av.why);
   const target=av.targets.find(filter);assert(target);
   return E.act(s,{type:'unit',kind,target});
 };
 const advance=(s,id)=>{s.phase='ready';s.current=null;s.tl[id].av=0;s.tl[id].seq=-1e12;return E.advance(s)};
 let s=start('toto'),u=s.units[1],ev=use(s,'skill',t=>t.dir===-1);
 assert.deepEqual(ev.filter(e=>e.t==='rail').map(e=>e.steps),[2,1]);assert.equal(u.st.train,3);assert.equal(u.st.cars,1);
 u.st.cars=3;ev=use(s,'ult');assert.equal(ev.filter(e=>e.railSteps===6).length,6);assert.equal(u.st.cars,0);
 s=start('veil');u=s.units[1];ev=use(s,'skill',t=>t.uid2===2);assert.equal(u.st.shades,'0');assert.equal(u.slot,1);assert(!s.pulled[2]);
 ev=use(s,'ult');assert.equal(ev.find(e=>e.t==='hit').uid,s.board[1][2]);assert.equal(u.st.shades,'');
 s=start('bran');s.units[2].shield=13;s.units[3].shield=7;use(s,'skill',t=>t.uid===2&&t.uid2===3);
 assert.equal(s.units[3].shield,20);assert.equal(s.units[2].shield,0);use(s,'ult',t=>t.uid===1);assert.equal(s.units[1].shield,20);assert.equal(s.units[3].shield,0);
 s=start('ruben');s.sides[0].hand=['ember','fireball'];use(s,'skill',t=>t.card===1);assert.deepEqual(s.sides[0].hand,['ember']);assert.equal(E.inkOf(s,0),6);
 ev=advance(s,1);assert(ev.some(e=>e.t==='printPage'&&!e.miss));assert(!s.units[1].st.printCard);
 s=start('mycor');const v=s.units[s.board[1][0]];v.st.burn=v.st.poison=4;use(s,'skill',t=>t.uid===v.uid);
 advance(s,v.uid);assert.equal(v.st.spore,2);advance(s,v.uid);assert.equal(v.st.spore,3);
 ev=advance(s,v.uid);assert.equal(v.st.spore,0);assert.equal(ev.filter(e=>e.kind==='spore').length,3);
 console.log('OK Toto, Veil, Bran, Ruben, Mycor');
}
