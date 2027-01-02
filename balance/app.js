(function () {
'use strict';
/* =====================================================================
   스토리브레이커 밸런스 — 게임과 같은 규칙 엔진(engine.js)을 불러 수치를 고치고, 시험하고, 게시한다.
   · 편집 중인 값은 { 경로: 값 } 하나(draft)뿐이고 이 브라우저에 바로 저장된다
   · 게시하면 Firebase 의 balance/current 에 올라가고, 게임은 시작할 때 그것을 읽는다
   ===================================================================== */
const E = window.TLEngine;
const FB = {
  apiKey: 'AIzaSyBiQz1hMwvk0x_aKlN4QQlnMJ7YDyk_HA0',
  authDomain: 'dice-defense-50f68.firebaseapp.com',
  databaseURL: 'https://dice-defense-50f68-default-rtdb.firebaseio.com',
  projectId: 'dice-defense-50f68',
  appId: '1:881564344754:web:9393bcc03b3774df3cc4ab',
};
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/', CONSOLE = `https://console.firebase.google.com/project/${FB.projectId}/`, LOG_MAX = 40;
const $ = q => document.querySelector(q);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('이 브라우저에 저장하지 못했습니다'); } };

/** at 까지 게시한 수치는 게임 파일에 합쳐 적었다. was: 합치면서 바뀐 자리의 예전 값 (그때의 게시 기록과 편집값을 읽을 때 쓴다) */
const MERGED = { at: 1797850692223, was: {"c.knight.hp":36,"c.knight.atk":7,"c.knight.def":0.2,"c.knight.ult.fx.0.2":13,"c.warrior.atk":8,"c.warrior.skill.fx.0.2":0.6,"c.rogue.skill.fx.0.2":1.7,"c.archer.atk":8,"c.mage.hp":28,"c.mage.atk":11,"c.priest.hp":29,"c.priest.basic.fx.0.2":0.6,"c.priest.skill.fx.0.2":14,"c.priest.ult.fx.0.2":17,"c.monk.hp":36,"c.monk.def":0.15,"c.monk.ult.fx.0.3":2.4,"c.alchemist.skill.fx.0.3":4,"c.alchemist.ult.fx.1.2":0.3,"c.scribe.hp":30,"c.scribe.skill.fx.1.2":30,"c.strategist.hp":30,"c.strategist.atk":8,"c.strategist.basic.fx.0.2":0.6,"c.pyro.ult.fx.1.2":0.7,"c.storm.hp":24,"c.storm.atk":9,"c.wind.skill.fx.0.2":1.4,"c.wind.ult.fx.0.2":0.9,"c.duelist.hp":30,"c.duelist.atk":7,"c.bladedancer.skill.fx.0.2":0.55,"c.paladin.skill.fx.0.2":7,"c.paladin.ult.fx.1.2":22,"c.bannerman.hp":36,"c.vampire.hp":31,"c.vampire.atk":8,"c.vampire.skill.fx.1.2":0.5,"c.vampire.ult.fx.1.2":0.5,"c.cavalry.hp":26,"c.hussar.hp":25,"c.acrobat.hp":28,"c.acrobat.skill.fx.0.2":1.1,"c.acrobat.ult.fx.1.2":0.25,"c.blacksmith.hp":30,"c.catapult.atk":8,"c.assassin.atk":13,"c.assassin.skill.fx.0.2":1.7,"c.yukionna.spd":115,"c.druid.hp":30,"c.druid.atk":10,"c.druid.tough":45,"c.sniper.hp":25,"c.sniper.atk":16,"c.sniper.skill2.fx.0.2":3,"c.ninja.hp":22,"c.ninja.atk":10,"c.dragoon.hp":29.4,"c.dragoon.spd":100,"c.dragoon.vig":0.15,"c.berserker.ult.fx.0.2":1.05,"c.miko.hp":30,"c.miko.atk":8,"c.miko.spd":98,"c.miko.basic.fx.0.2":0.6,"c.miko.skill.ultGain":30,"c.hexer.hp":27,"c.hexer.atk":9,"c.hexer.skill.fx.1.2":0.6,"c.hexer.ult.fx.1.2":0.35,"c.puppeteer.hp":28,"c.puppeteer.skill.fx.1.2":0.6,"c.puppeteer.skill.fx.2.2":0.6,"c.marshal.basic.fx.0.2":0.6,"c.spiritcaller.hp":30,"c.spiritcaller.atk":10,"c.spiritcaller.skill.fx.0.2":7,"c.spiritcaller.ult.fx.0.2":6,"c.astrologer.hp":29,"c.astrologer.spd":106,"c.astrologer.basic.fx.0.2":0.6,"c.chrono.hp":28,"c.chrono.atk":9,"c.chrono.basic.fx.0.2":0.6,"c.chrono.skill.fx.0.3":3,"c.chrono.skill.ultGain":30,"c.necromancer.hp":27,"c.necromancer.atk":9,"c.necromancer.skill.fx.0.2":0.8,"c.necromancer.ult2.fx.0.1":0.4,"c.gambler.skill.fx.0.3":0.1,"c.grail.hp":38,"c.bladesaint.hp":33,"c.bladesaint.blossom.0.0":0.35,"c.bladesaint.blossom.0.1":0.1,"c.bladesaint.blossom.1.0":0.35,"c.bladesaint.blossom.1.1":0.1,"c.bladesaint.blossom.2.0":0.7,"c.bladesaint.blossom.2.1":0.18,"c.spellblade.hp":32,"c.spellblade.atk":13,"c.spellblade.ult.fx.0.1":0.6,"c.prophet.hp":30,"c.prophet.atk":13,"c.asura.hp":30,"c.asura.atk":11,"c.asura.skill.fx.0.1":0.55,"c.mimic.hp":28,"c.mimic.atk":10,"c.stormgod.ult.fx.0.2":0.6,"c.coppelia.skill.fx.0.2":25,"c.coppelia.ult.clockPower":0.3,"c.mortis.hp":26,"c.mortis.ult.perDirge":5,"c.elise.hp":32,"c.elise.skill.fx.1.2":1.7,"c.elise.ult.lostPower":0.8,"c.elise.ult.fx.0.2":1.8,"c.billy.hp":29,"c.leviathan.hp":42,"c.faust.hp":29,"c.faust.atk":10,"c.gilgamesh.hp":30,"c.kael.hp":38,"c.kael.atk":11,"c.kael.skill.fx.0.2":1.75,"c.kael.flameDmg":3,"c.kael.awakened.skill.fx.0.2":1.55,"c.kael.awakened.ult.fx.0.2":2.9,"c.atlas.hp":80.5,"c.phoenix.hp":38,"c.phoenix.atk":10,"c.phoenix.spd":98,"c.phoenix.skill.fx.0.2":1.4,"c.phoenix.skill.fx.1.1":8,"c.phoenix.ult.fx.0.2":1.2,"c.phoenix.forms.1.ult.fx.0.2":1.7,"c.phoenix.forms.2.skill.fx.0.2":1.1,"c.phoenix.forms.2.skill.fx.1.1":5,"c.phoenix.forms.2.ult.fx.0.2":2.5,"c.heimdall.hp":35,"c.heimdall.basic.ultGain":20,"c.heimdall.skill.ultGain":30,"c.heimdall.watchShield":4,"c.lumi.hp":26,"c.lumi.atk":8,"c.lumi.spd":119,"c.orthros.atk":11,"c.orthros.ult.fx.0.2":0.3,"c.orthros.ult.fx.0.3":8,"c.morgana.hp":29,"c.morgana.atk":10,"c.morgana.skill.ink":1,"c.morgana.skill.ultGain":30,"c.morgana.storeRate":0.3,"c.morgana.cupMax":60,"c.morgana.ult.moonHeal":6,"c.morgana.ult.healRate":0.3,"c.engineer.hp":27,"c.engineer.skill.fx.0.2":0.45,"c.engineer.skill.ink":2,"c.conductor.hp":29,"c.conductor.atk":8,"c.conductor.skill.ink":2,"c.cutpurse.hp":31,"c.dummy.hp":10,"c.turret.hp":26,"c.turret.atk":11,"c.turret.spd":108,"c.turret.tough":15,"c.skeleton.hp":24,"c.skeleton.atk":9,"c.skeleton.tough":10,"s.ember.fx.0.2":6,"s.fireball.fx.0.2":20,"s.chain.fx.0.2":11,"s.meteor.fx.0.2":14,"s.ward.fx.0.2":10,"s.heallight.fx.0.2":10,"s.wall.fx.0.2":6,"s.siphon.cost":1,"s.cinders.fx.0.2":7,"s.renewal.fx.0.2":7,"s.barrier.fx.0.2":6,"s.shatter.fx.0.2":35,"r.HP_MUL":1.8,"r.EXECUTE_HP":18,"r.CORRODE_UP":0.3,"r.EMPOWER":3,"r.BRKDMG":0.5,"r.PIERCE":0.6,"r.BURN_DMG":4,"r.REFLECT":0.5,"r.VOW_COUNTER":1.5,"r.FU_MUL.coins":1,"r.FU_MUL.combo":0.25,"r.FU_MUL.salvo":0.9,"r.SALVO_MAX":4,"r.FLIP_MUL":1.4,"r.SHARE_CUT":0.5,"r.BOLT_STEP":0.2,"r.FIELD.STORM_DMG":10,"r.FIELD.BLAZE_DMG":3,"r.FIELD.FOREST_HEAL":4,"r.FIELD.MOON_CRIT":0.3,"r.BOMB_DMG":18,"r.BOMB_NEAR":9,"a.s1.hp":0.55,"a.s2.hp":0.75,"a.s16.hp":0.85,"a.s3.hp":0.74,"a.hero_firstlight.hp":0.69,"a.s4.hp":0.85} };
const fromOld = (data, at) => (at <= MERGED.at ? { ...MERGED.was, ...data } : data);

/* ---------- 값 ---------- */
const ITEMS = E.BALANCE, AT = new Map(ITEMS.map(b => [b.path, b]));
const HEROES = E.CHARS.filter(c => !c.passive), NAMES = Object.fromEntries(E.CHARS.map(c => [c.id, c.name])), targetName = id => (E.CHAR[id] || E.SPELL[id]).name;
const CARD_ART = {"toto":"art/toto.webp","mycor":"art/mycor.webp","veil":"art/veil.webp","bran":"art/bran.webp","ruben":"art/ruben.webp","atlas":"art/atlas-wide-91.png","kael":"art/kael.webp","coppelia":"art/coppelia-69.webp","mortis":"art/mortis-69.webp","elise":"art/elise-69.webp","knight":"art/knight.webp","rogue":"art/rogue.webp","mage":"art/mage.webp","monk":"art/monk.webp","warrior":"art/warrior.webp","archer":"art/archer.webp","priest":"art/priest.webp","bard":"art/bard.webp","alchemist":"art/alchemist.webp","lancer":"art/lancer.webp","scribe":"art/scribe.webp","pyro":"art/pyro.webp","wind":"art/wind.webp","duelist":"art/duelist.webp","bladedancer":"art/bladedancer.webp","paladin":"art/paladin.webp","bannerman":"art/bannerman.webp","vampire":"art/vampire.webp","cavalry":"art/cavalry.webp","hussar":"art/hussar.webp","blacksmith":"art/blacksmith.webp","miko":"art/miko.webp","hexer":"art/hexer.webp","marshal":"art/marshal.webp","astrologer":"art/astrologer.webp","dummy":"art/dummy.webp","skeleton":"art/skeleton.webp","assassin":"art/assassin.jpg","yukionna":"art/yukionna.webp","druid":"art/druid.webp","sniper":"art/sniper.webp","ninja":"art/ninja.webp","berserker":"art/berserker.webp","puppeteer":"art/puppeteer.webp","spiritcaller":"art/spiritcaller.webp","chrono":"art/chrono.webp","necromancer":"art/necromancer.webp","gambler":"art/gambler.webp","grail":"art/grail.webp","mimic":"art/mimic.webp","stormgod":"art/stormgod.webp","dragoon":"art/dragoon.webp","bladesaint":"art/bladesaint.webp","spellblade":"art/spellblade.webp","prophet":"art/prophet.webp","asura":"art/asura.webp","timestop":"art/timestop.webp","cleanrain":"art/cleanrain.webp","blink":"art/blink.webp","rewrite":"art/rewrite.webp","cinders":"art/cinders.webp","renewal":"art/renewal.webp","barrier":"art/barrier.webp","cheer":"art/cheer.webp","clearSky":"art/clearSky.webp","chain":"art/chain.webp","execute":"art/execute.webp","meteor":"art/meteor.webp","gale":"art/gale.webp","swift":"art/swift.webp","expose":"art/expose.webp","inspire":"art/inspire.webp","revelation":"art/revelation.webp","keeneye":"art/keeneye.webp","fog":"art/fog.webp","fieldFog":"art/fieldFog.webp","fieldStorm":"art/fieldStorm.webp","fieldBlaze":"art/fieldBlaze.webp","fieldForest":"art/fieldForest.webp","fieldBlizzard":"art/fieldBlizzard.webp","fieldMoon":"art/fieldMoon.webp","imbue":"art/imbue.webp","press":"art/press.webp","shatter":"art/shatter.webp","revive":"art/revive.webp","awaken":"art/awaken.webp","echo":"art/echo.webp","assault":"art/assault.webp","fieldSwap":"art/fieldSwap.webp","strategist":"art/strategist.webp","acrobat":"art/acrobat.webp","catapult":"art/catapult.webp","storm":"art/storm.webp","inkpot":"art/inkpot.webp","ward":"art/ward.webp","ember":"art/ember.webp","fireball":"art/fireball.webp","heallight":"art/heallight.webp","haste":"art/haste.webp","delay":"art/delay.webp","manuscript":"art/manuscript.webp","double":"art/double.webp","royalty":"art/royalty.webp","invite":"art/invite.webp","scarecrow":"art/scarecrow.webp","bomb":"art/bomb.webp","warcry":"art/warcry.webp","whet":"art/whet.webp","silence":"art/silence.webp","mirror":"art/mirror.webp","recall":"art/recall.webp","shove":"art/shove.webp","siphon":"art/siphon.webp","taunt":"art/taunt.webp","fieldBreak":"art/fieldBreak.webp","wall":"art/wall.webp","aim":"art/aim.webp","swap":"art/swap.webp","ghostwrite":"art/ghostwrite.webp","weaken":"art/weaken.webp","lumi":"art/lumi.jpg","orthros":"art/orthros.jpg","morgana":"art/morgana.jpg","engineer":"art/engineer.jpg","cutpurse":"art/cutpurse.jpg","conductor":"art/conductor.jpg","heimdall":"art/heimdall.jpg","iceTag":"art/iceTag.jpg","bubble":"art/bubble.jpg","turret":"art/turret.jpg","billy":"art/billy-69.webp","leviathan":"art/leviathan-69.webp","faust":"art/faust-69.webp","gilgamesh":"art/gilgamesh-69.webp","phoenix":"art/phoenix-69.webp","musashi":"art/musashi-90.jpg","einstein":"art/einstein-90.jpg","mozart":"art/mozart-90.jpg","yisunsin":"art/yisunsin-90.jpg","picasso":"art/picasso-90.jpg","archimedes":"art/archimedes-90.jpg","hunter":"art/hunter-90.jpg","igniter":"art/igniter-90.jpg","alice":"art/alice-90.jpg","newton":"art/newton-100.jpg","darwin":"art/darwin-100.jpg","gogh":"art/gogh-100.jpg","shakyamuni":"art/shakyamuni-101.jpg","jesus":"art/jesus-101.jpg","celestial":"art/celestial-101.jpg","tomb":"art/tomb-101.jpg","pawn":"art/pawn-90.jpg","whiteknight":"art/whiteknight-90.jpg","whitebishop":"art/whitebishop-113.webp","whiterook":"art/whiterook-113.webp","trap":"art/trap-90.jpg","baton":"art/baton-90.jpg"};
const ART_CENTER = {"toto":[0.49,0.305],"veil":[0.5,0.3],"mycor":[0.49,0.34],"bran":[0.49,0.26],"ruben":[0.5,0.3],"atlas":[0.5,0.34],"kael":[0.52,0.35],"assassin":[0.51,0.27],"yukionna":[0.44,0.28],"druid":[0.6,0.3],"sniper":[0.4,0.44],"chrono":[0.43,0.29],"necromancer":[0.49,0.28],"gambler":[0.56,0.28],"grail":[0.43,0.24],"mimic":[0.6,0.31],"stormgod":[0.55,0.24],"dragoon":[0.53,0.29],"bladesaint":[0.53,0.27],"spellblade":[0.59,0.24],"prophet":[0.47,0.3],"asura":[0.52,0.32],"knight":[0.57,0.21],"mage":[0.49,0.3],"rogue":[0.5,0.32],"warrior":[0.56,0.32],"archer":[0.51,0.28],"priest":[0.54,0.29],"bard":[0.48,0.29],"monk":[0.4,0.22],"alchemist":[0.4,0.3],"lancer":[0.55,0.3],"scribe":[0.49,0.32],"strategist":[0.45,0.24],"pyro":[0.49,0.28],"storm":[0.45,0.26],"wind":[0.59,0.25],"duelist":[0.58,0.26],"bladedancer":[0.58,0.28],"paladin":[0.51,0.28],"bannerman":[0.55,0.4],"vampire":[0.55,0.32],"cavalry":[0.52,0.25],"hussar":[0.46,0.29],"acrobat":[0.58,0.55],"blacksmith":[0.52,0.21],"catapult":[0.39,0.36],"miko":[0.48,0.28],"hexer":[0.52,0.28],"marshal":[0.54,0.26],"astrologer":[0.47,0.3],"dummy":[0.47,0.36],"skeleton":[0.46,0.32],"ninja":[0.81,0.34],"berserker":[0.61,0.27],"puppeteer":[0.67,0.3],"spiritcaller":[0.41,0.36],"coppelia":[0.47,0.4],"mortis":[0.52,0.42],"elise":[0.55,0.4],"billy":[0.55,0.44],"leviathan":[0.44,0.47],"faust":[0.51,0.38],"gilgamesh":[0.54,0.36],"phoenix":[0.53,0.4],"musashi":[0.55,0.27],"einstein":[0.6,0.34],"mozart":[0.49,0.29],"yisunsin":[0.51,0.26],"picasso":[0.44,0.32],"archimedes":[0.54,0.23],"hunter":[0.41,0.31],"igniter":[0.52,0.32],"alice":[0.5,0.35],"newton":[0.55,0.18],"darwin":[0.5,0.27],"gogh":[0.5,0.25],"shakyamuni":[0.5,0.2],"jesus":[0.5,0.2],"celestial":[0.5,0.2],"tomb":[0.5,0.5],"pawn":[0.52,0.29],"whiteknight":[0.45,0.26],"whitebishop":[0.51,0.31],"whiterook":[0.53,0.22],"trap":[0.5,0.5],"baton":[0.5,0.5]};
const RAR = { common: '일반', rare: '희귀', epic: '영웅', legend: '전설', myth: '신화' }, RANK = { common: 0, rare: 1, epic: 2, legend: 3, myth: 4 };

const raw = b => (b.o[b.k] != null ? b.o[b.k] : b.base ? b.base() : undefined);
const round = (v, n = 100) => Math.round(v * n) / n;
/** 저장하는 값 ↔ 화면에 적는 값. 체력은 게임에 보이는 체력, 비율은 %, 배수는 배로 적는다 */
const SHOW = { pct: v => round(v * 100), hp: v => Math.round(v * E.RULES.HP_MUL), more: v => round(1 + v), mul: v => round(v), el: v => v };
const READ = { pct: n => n / 100, hp: n => n / E.RULES.HP_MUL, more: n => n - 1 };
const UNIT = { pct: '%', more: '배', mul: '배', act: '행동' };
const show = b => (SHOW[b.f] || (v => round(v)))(raw(b));
const unit = b => (b.f === 'act' && b.label.includes('라운드') ? '' : UNIT[b.f] || '');
const step = b => (b.f === 'pct' ? (b.max >= 2 && show(b) >= 20 ? 5 : 1) : b.f === 'more' || b.f === 'mul' ? 0.1 : b.k === 'tough' || /ULT|ult/.test(b.k) ? 5 : 1);
const say = (b, v) => (b.f === 'el' ? E.EL_NAME[v] : v + unit(b));
const snapshot = () => ({ raw: new Map(ITEMS.map(b => [b.path, raw(b)])), show: new Map(ITEMS.map(b => [b.path, show(b)])), text: Object.fromEntries(Object.entries(E.TEXTS).map(([k, [o, p]]) => [k, o[p]])) });

E.applyBalance({});
const BASE = snapshot();
let pub = { at: 0, data: {}, note: '' }, PUB = BASE, draft = {}, undo = [], ready = false;

const same = (a, b) => a === b || (typeof a === 'number' && Math.abs(a - b) < 1e-6);
const changedAt = path => (path.startsWith('x.') ? draft[path] !== pub.data[path] : AT.has(path) && !same(raw(AT.get(path)), PUB.raw.get(path)));
/** 게시 중인 것과 다른 값의 경로들 */
const diffs = () => [...new Set([...Object.keys(draft), ...Object.keys(pub.data)])].filter(changedAt);

/** 승률판을 보고 있으면 바뀐 수치와 상관있는 판만 다시 잰다 */
const syncLab = () => { if (tab === 'sim') lab.sync(pub.data, draft); };
function setPub(p) { pub = p; E.applyBalance(p.data); PUB = snapshot(); E.applyBalance(draft); syncLab(); }
function setDraft(d, keep) { if (keep !== false) undo.push(JSON.stringify(draft)); draft = E.applyBalance(d); save('tl_balance_draft', draft); save('tl_balance_base', pub.at); save('tl_balance_file', MERGED.at); syncLab(); }
/** 화면에 적은 값 n 을 넣는다. 게임 파일의 값과 같아지면 덮어쓰기에서 뺀다 */
function put(d, b, n) {
  if (b.f === 'el') { if (n === b.def) delete d[b.path]; else d[b.path] = n; return; }
  if (!isFinite(n)) return;
  const base = (SHOW[b.f] || (v => round(v)))(b.def != null ? b.def : b.base());
  if (n === base) { delete d[b.path]; return; }
  const v = E.balanceValue(b, (READ[b.f] || (x => x))(n)); if (v !== undefined) d[b.path] = v;
}
const back = path => { const d = { ...draft }; if (path in pub.data) d[path] = pub.data[path]; else delete d[path]; return d; };

/* ---------- 조각 ---------- */
/** 얼굴 그림. 작은 것은 모아 둔 한 장(faces.webp)에서 잘라 쓰고, 큰 것은 누르면 원본이 열린다 */
const FACE_COLS = 12, FACE_N = 130, FACE_AT = Object.keys(CARD_ART).slice(0, FACE_N);
// 새 그림과 최신 원본으로 바뀐 그림은 이전 얼굴 스프라이트 대신 카드 원본을 사용한다.
const DIRECT_FACE = new Set(["hunter","igniter","atlas","alice","musashi","einstein","mozart","yisunsin","picasso","archimedes","newton","darwin","gogh","shakyamuni","jesus","celestial","tomb","pawn","whiteknight","whitebishop","whiterook","trap","baton"]);
const face = (id, cls = '') => {
  const label = esc(targetName(id)), url = CARD_ART[id], n = FACE_AT.indexOf(id), rows = Math.ceil(FACE_N / FACE_COLS);
  if (cls === 'big' && url) {
    const [x, y] = ART_CENTER[id] || [.5, .5];
    return `<button type="button" class="zoom" data-art="${id}" title="원본 그림 보기"><img class="face big" src="../${url}" style="object-position:${x * 100}% ${y * 100}%" alt="${label}"></button>`;
  }
  if (n >= 0 && !DIRECT_FACE.has(id)) return `<span class="face ${cls}" role="img" aria-label="${label}" style="background-position:${n % FACE_COLS / (FACE_COLS - 1) * 100}% ${Math.floor(n / FACE_COLS) / (rows - 1) * 100}%"></span>`;
  const [x, y] = ART_CENTER[id] || [.5, .5];
  return url ? `<img class="face ${cls}" src="../${url}" style="object-position:${x * 100}% ${y * 100}%" loading="lazy" decoding="async" alt="${label}">` : `<span class="face none ${cls}">${label[0]}</span>`;
};
document.addEventListener('click', e => {
  const id = e.target.closest('[data-art]')?.dataset.art;
  if (!id || !CARD_ART[id]) return;
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'padding:0;border:none;width:fit-content;max-width:94vw;max-height:92vh;cursor:zoom-out';
  dialog.innerHTML = `<img src="../${CARD_ART[id]}" alt="원본 그림" style="display:block;max-width:94vw;max-height:92vh;object-fit:contain">`;
  document.body.append(dialog);
  dialog.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
});
const numBox = b => `<span class="num"><button data-step="-1" data-p="${b.path}" tabindex="-1" aria-label="줄이기">−</button><input type="number" step="any" inputmode="decimal" data-p="${b.path}" value="${show(b)}" aria-label="${esc(b.label)}"><i>${unit(b)}</i><button data-step="1" data-p="${b.path}" tabindex="-1" aria-label="늘리기">+</button></span>`;
const elBox = b => `<select data-p="${b.path}" aria-label="${esc(b.label)}">${Object.entries(E.EL_NAME).map(([k, n]) => `<option value="${k}"${k === raw(b) ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
function field(b, label) {
  const ch = changedAt(b.path), base = BASE.show.get(b.path), now = PUB.show.get(b.path);
  return `<div class="f${ch ? ' ch' : ''}"><div class="lb"><span>${esc(label || b.label)}</span>${ch ? `<div class="was">게시 중 ${say(b, now)}<button class="plain" data-back="${b.path}">되돌리기</button></div>` : base !== now ? `<small>처음 값 ${say(b, base)}</small>` : ''}${b.path.startsWith('r.') && tab !== 'rule' && shared(b) ? '<small>같은 효과를 쓰는 곳 모두에 적용</small>' : ''}</div>${b.f === 'el' ? elBox(b) : numBox(b)}</div>`;
}
const fields = list => (list.length ? `<div class="grid">${list.map(b => field(b)).join('')}</div>` : '');
/** 설명 글. 게시 중인 글과 다른 숫자는 밝게 */
function words(key) {
  const [o, p] = E.TEXTS[key], t = o[p], cut = s => s.split(/(\d[\d.]*[%배]?)/), a = cut(t), b = cut(PUB.text[key]), path = 'x.' + key, own = path in draft;
  if (editing === key) return `<div class="say"><label>설명 글<textarea id="words" maxlength="400">${esc(t)}</textarea></label><div class="row"><button data-words="${key}" class="gold">저장</button>${own ? `<button data-auto="${key}">숫자에 맞춰 자동으로</button>` : ''}<button data-edit="">취소</button></div></div>`;
  return `<div class="say"><button class="plain ed" data-edit="${key}">글 고치기</button>${a.length === b.length ? a.map((x, i) => (x !== b[i] ? `<mark>${esc(x)}</mark>` : esc(x))).join('') : esc(t)}${own ? '<p class="note">직접 쓴 글이라 수치를 바꿔도 글은 그대로입니다.</p>' : ''}</div>`;
}
const changedIn = (test, texts) => ITEMS.some(b => test(b) && changedAt(b.path)) || (texts || []).some(k => changedAt('x.' + k));
const keysOf = id => Object.keys(E.TEXTS).filter(k => k.startsWith(id + '.'));

/* ---------- 인물 ---------- */
let heroId = 'knight', heroFind = '', heroRar = '', editing = null;
const RULE = ITEMS.filter(b => b.path.startsWith('r.')), owners = b => b.text.filter(k => !/^(kw|field)\./.test(k)).map(k => (k.startsWith('sp.') ? k : k.split('.')[0]));
/** 그 글(기술·특성)이 쓰는 공통 규칙 */
const ruleOf = key => RULE.filter(b => b.text.includes(key));
const shared = b => new Set(owners(b)).size > 1 || ['r.CRIT_RATE', 'r.CRIT_DMG', 'r.BREAK_CUT'].includes(b.path);
/** 특성 칸에 둘 규칙: 특성 글에 적힌 것 + 어느 기술 글에도 없는 그 직업의 규칙 */
const trait = c => RULE.filter(b => b.text.includes(c.id + '.trait') || (b.sec === '인물 특성' && (b.label.startsWith(c.job + ' ') || b.label.startsWith(c.job + ':')) && !owners(b).includes(c.id)));
const rulesFor = c => [...new Set([...trait(c), ...keysOf(c.id).flatMap(ruleOf)])];
const heroChanged = c => changedIn(b => b.path.startsWith(`c.${c.id}.`), keysOf(c.id)) || rulesFor(c).some(b => changedAt(b.path));
function listHTML(list, on, kind) { return list.map(x => `<button class="it${x.id === on ? ' on' : ''}" data-${kind}="${x.id}">${face(x.id)}<span class="nm">${esc(x.name)}<small>${kind === 'hero' ? `${x.job || ''} · ${x.summon ? '소환물' : RAR[x.rar || 'common']}` : `${x.cat} · 잉크 ${x.cost}`}</small></span>${(kind === 'hero' ? heroChanged(x) : spellChanged(x)) ? '<span class="dot" title="바뀐 값 있음"></span>' : ''}</button>`).join(''); }
const segs = (opts, cur, attr) => `<div class="seg">${opts.map(([v, n]) => `<button data-${attr}="${v}" class="${v === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
function heroes() {
  const q = heroFind.trim(), list = HEROES.filter(c => (!heroRar || (c.rar || 'common') === heroRar) && (!q || (c.name + c.job).includes(q))).sort((a, b) => RANK[a.rar || 'common'] - RANK[b.rar || 'common'] || !!a.summon - !!b.summon);
  const c = E.CHAR[heroId], P = `c.${c.id}.`, mine = ITEMS.filter(b => b.path.startsWith(P)), keys = keysOf(c.id);
  const top = mine.filter(b => b.path.slice(P.length).indexOf('.') < 0), isTrait = b => b.text.includes(c.id + '.trait');
  const skills = keys.filter(k => !k.endsWith('.trait')).map(k => {
    const at = k.slice(c.id.length + 1), its = mine.filter(b => b.path.startsWith(P + at + '.') || (at === 'ult' && b.path.startsWith(P + 'blossom.')));
    return `<section class="card"><h3>${esc(its.length ? its[0].sec : `${{ skill: '전투 스킬', ult: '궁극기' }[at] || '기본기'} 「${(c[at] || c.basic).name}」`)}</h3>${fields([...its, ...ruleOf(k).filter(b => !b.text.includes(c.id + '.trait'))])}${words(k)}</section>`;
  });
  const tr = top.filter(isTrait).concat(trait(c));
  return `<div class="two"><div class="list"><input id="find" type="search" placeholder="이름·직업 찾기" value="${esc(heroFind)}" aria-label="인물 찾기">${segs([['', '전체'], ['common', '일반'], ['rare', '희귀'], ['epic', '영웅'], ['legend', '전설'], ['myth', '신화']], heroRar, 'rar')}<div class="items">${listHTML(list, heroId, 'hero')}</div></div>
    <div><div class="top">${face(c.id, 'big')}<div><h2>${esc(c.name)}<small>${esc(c.job || '')}</small></h2><div class="chips"><span>${c.summon ? '소환물' : RAR[c.rar || 'common']}</span><span>${c.row === 'front' ? '앞줄' : '뒷줄'}</span><span>${c.reach === 'melee' ? '근거리' : '원거리'}</span></div></div><span class="sp"></span>${c.summon ? '' : `<button data-see="hero:${c.id}">승률 보기</button>`}${heroChanged(c) ? `<button data-backhero="${c.id}">이 인물 되돌리기</button>` : ''}</div>
    <section class="card"><h3>능력치</h3>${fields(top.filter(b => !isTrait(b)))}</section>
    ${!c.summon && (c.traitText || tr.length) ? `<section class="card"><h3>특성${c.traitText ? ` 「${esc(c.traitName)}」` : ''}</h3>${fields(tr)}${c.traitText ? words(c.id + '.trait') : ''}</section>` : ''}${skills.join('')}</div></div>`;
}

/* ---------- 한눈에 표 ---------- */
const COLS = [['hp', '체력'], ['atk', '공격력'], ['def', '방어율 %'], ['spd', '속도'], ['tough', '실드'], ['vig', '경계 %'], ['ultMax', '궁극기 게이지']];
const WHO = { all: ['전체', () => true], common: ['일반', c => !c.rar], rare: ['희귀', c => c.rar === 'rare'], epic: ['영웅', c => c.rar === 'epic'], legend: ['전설', c => c.rar === 'legend'], myth: ['신화', c => c.rar === 'myth'], front: ['앞줄', c => c.row === 'front'], back: ['뒷줄', c => c.row === 'back'] };
let sort = ['', 1], bulk = { who: 'all', col: 'hp', pct: -10 };
function table() {
  const cell = (c, k) => { const b = AT.get(`c.${c.id}.${k}`); return b ? `<td><input type="number" step="any" class="${changedAt(b.path) ? 'ch' : ''}" data-p="${b.path}" value="${show(b)}" aria-label="${c.name} ${b.label}" title="게시 중 ${say(b, PUB.show.get(b.path))}"></td>` : '<td class="mute">–</td>'; };
  const val = c => { const b = AT.get(`c.${c.id}.${sort[0]}`); return b ? show(b) : -1; };
  const list = HEROES.filter(c => !c.summon).sort((a, b) => (sort[0] ? (val(b) - val(a)) * sort[1] : RANK[a.rar || 'common'] - RANK[b.rar || 'common']));
  const opt = (o, cur) => Object.entries(o).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${Array.isArray(v) ? v[0] : v}</option>`).join('');
  return `<div class="tools"><b>한꺼번에</b><select id="bk-who" aria-label="누구">${opt(WHO, bulk.who)}</select><select id="bk-col" aria-label="무엇">${opt(Object.fromEntries(COLS.slice(0, 5)), bulk.col)}</select><input id="bk-pct" type="number" value="${bulk.pct}" aria-label="퍼센트"> % <button id="bk-go">적용</button><span class="note" style="margin:0">지금 값의 +10%, -10%처럼 올리고 내립니다</span></div>
    <div class="tbl"><table><thead><tr><th data-sort="">인물</th>${COLS.map(([k, n]) => `<th data-sort="${k}">${n}${sort[0] === k ? (sort[1] > 0 ? ' ▼' : ' ▲') : ''}</th>`).join('')}</tr></thead><tbody>${list.map(c => `<tr><td><button class="it" data-go="${c.id}">${face(c.id)}<span class="nm">${esc(c.name)}<small>${c.job} · ${RAR[c.rar || 'common']}</small></span></button></td>${COLS.map(([k]) => cell(c, k)).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- 마법 ---------- */
let spellId = 'ember', spellFind = '', spellCat = '';
const spellChanged = s => changedIn(b => b.path.startsWith(`s.${s.id}.`), ['sp.' + s.id]);
const SPELL_RULES = { execute: ['r.EXECUTE_HP'], bomb: ['r.BOMB_DMG', 'r.BOMB_NEAR'], revive: ['r.REVIVE_HP'], expose: ['r.EXPOSE_UP'], weaken: ['r.WEAKEN'], whet: ['r.EMPOWER'], warcry: ['r.WARCRY'], swift: ['r.HASTE'], keeneye: ['r.FOCUS_RATE'], scarecrow: ['c.dummy.hp'], fieldStorm: ['r.FIELD.STORM_P', 'r.FIELD.STORM_DMG'], fieldBlaze: ['r.FIELD.BLAZE_DMG'], fieldForest: ['r.FIELD.FOREST_HEAL'], fieldBlizzard: ['r.FIELD.CHILL_DMG'], fieldMoon: ['r.FIELD.MOON_CRIT', 'r.FIELD.MOON_CDMG'] };
function spells() {
  const q = spellFind.trim(), cats = [...new Set(E.SPELLS.map(s => s.cat))], list = E.SPELLS.filter(s => (!spellCat || s.cat === spellCat) && (!q || s.name.includes(q)));
  const s = E.SPELL[spellId], mine = ITEMS.filter(b => b.path.startsWith(`s.${s.id}.`)), more = (SPELL_RULES[s.id] || []).map(p => AT.get(p));
  return `<div class="two"><div class="list"><input id="find" type="search" placeholder="마법 찾기" value="${esc(spellFind)}" aria-label="마법 찾기">${segs([['', '전체'], ...cats.map(c => [c, c])], spellCat, 'cat')}<div class="items">${listHTML(list, spellId, 'spell')}</div></div>
    <div><div class="top">${face(s.id, 'big')}<div><h2>${esc(s.name)}</h2><div class="chips"><span>${s.cat}</span><span>${RAR[s.rar]}</span></div></div><span class="sp"></span><button data-see="spell:${s.id}">승률 보기</button></div>
    <section class="card"><h3>이 카드</h3>${fields(mine)}${words('sp.' + s.id)}</section>${more.length ? `<section class="card"><h3>이 카드가 쓰는 규칙</h3>${fields(more)}<p class="note">같은 효과를 쓰는 다른 카드·인물에도 함께 적용됩니다.</p></section>` : ''}</div></div>`;
}

/* ---------- 공통 규칙 · 모험 ---------- */
function rules() {
  const secs = [...new Set(ITEMS.filter(b => b.path.startsWith('r.')).map(b => b.sec))], kw = Object.keys(E.KEYWORDS);
  return secs.map(sec => `<section class="card"><h3>${sec}</h3>${fields(ITEMS.filter(b => b.path.startsWith('r.') && b.sec === sec))}</section>`).join('') +
    `<section class="card"><h3>속성 약점 표</h3>${fields(ITEMS.filter(b => b.path.startsWith('w.')))}<p class="note">속성마다 약점 2개. 약점 속성 공격을 맞으면 실드가 깎입니다.</p></section>
    <section class="card"><h3>용어 설명 글</h3><select id="kw" aria-label="용어">${kw.map(k => `<option${k === kwId ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>${words('kw.' + kwId)}</section>`;
}
let kwId = '표식';
function adventure() {
  const box = b => `<td><input type="number" step="any" class="${changedAt(b.path) ? 'ch' : ''}" data-p="${b.path}" value="${show(b)}" aria-label="${b.label}" title="게시 중 ${PUB.show.get(b.path)}"></td>`;
  return `<p class="note" style="margin:0 0 12px">적 체력은 배수입니다. 0.8이면 적 인물 체력이 80%가 됩니다. AI 수준은 1(${E.AI_LEVELS[1].name})부터 ${E.AI_LEVELS.length - 1}(${E.AI_LEVELS.at(-1).name})까지입니다.</p><div class="tbl"><table><thead><tr><th>단계</th><th>적 체력 배수</th><th>AI 수준</th><th style="text-align:left"></th></tr></thead><tbody>${E.ADV_STAGES.map((st, i) => `<tr><td><div class="stage"><span class="nm">${i + 1}. ${esc(st.foe)}<small>${esc(E.ADV_CHAPTERS[st.ch])}</small></span>${lineup(st)}</div></td>${box(AT.get(`a.${st.id}.hp`))}${box(AT.get(`a.${st.id}.level`))}<td style="text-align:left" class="mute">${E.AI_LEVELS[st.level].name}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- 승률판 ----------
   기록과 계산은 lab.js, 대전은 sim.js 가 맡는다. 여기서는 그리기만 한다 */
const HERO_LIST = HEROES.filter(c => !c.summon), DECK = Object.fromEntries(E.AI_DECKS.map(d => [d.id, d])), KINDS = E.DECK_KINDS.map(k => k[0]);
const SUMMONER = { skeleton: ['druid'], turret: ['engineer'], dummy: ['scarecrow'], pawn: ['alice'], whiteknight: ['alice'], whitebishop: ['alice'], whiterook: ['alice'] };
/** 이 수치를 바꾸면 결과가 달라지는 인물·마법. 글과 모험 수치는 아무것도, 공통 규칙은 모든 판이 달라진다 */
function touch(path) {
  const [kind, id] = path.split('.'), b = AT.get(path);
  if (kind === 'x' || kind === 'a' || !b) return [];
  if (kind === 'c') return SUMMONER[id] || [id];
  if (kind === 's') return id === E.RULES.SECOND_BONUS_SPELL ? ['*'] : [id]; // 후공이 늘 받는 카드는 모든 판에 나온다
  const own = kind === 'r' && b.sec === '인물 특성' ? HERO_LIST.filter(c => trait(c).includes(b) || owners(b).includes(c.id)).map(c => c.id) : [];
  return own.length ? own : ['*'];
}
const BOARD = { view: 'hero', pick: null, rar: '', kind: '', open: new Set(['능력치']) };
const lab = new BalanceLab({ version: 114, shipped: window.LAB_BASE, touch, onStep: () => { if (!BOARD.wait) BOARD.wait = setTimeout(refresh, 400); }, onIdle: () => { if (tab === 'sim') draw(); } });
let stat = null; // 마지막으로 센 승률

/* 50%에서 얼마나 벗어나면 말을 바꿀지. 마법은 14장 중 1장이라 조금만 벗어나도 크다 */
const BAND = { hero: [2.5, 5], deck: [5, 10], spell: [1.5, 3] };
const LEVELS = [[2, '너무 셈'], [1, '조금 셈'], [0, '딱 좋음'], [-1, '조금 약함'], [-2, '너무 약함']], LEVEL = Object.fromEntries(LEVELS);
const levelOf = (view, now) => { const d = now - 50, [a, b] = BAND[view], n = Math.abs(d) <= a ? 0 : Math.abs(d) <= b ? 1 : 2; return d < 0 ? -n || 0 : n; };
const HOW = {
  hero: '무작위로 짠 팀에 이 인물이 있을 때 이긴 비율입니다. 그림을 누르면 바로 고칠 수 있습니다.',
  deck: '추천 덱끼리 붙었을 때 이긴 비율입니다. 앞의 세 명이 선발입니다.',
  spell: '무작위로 짠 덱에 이 마법이 있을 때 이긴 비율입니다. 그림을 누르면 바로 고칠 수 있습니다.',
  kind: '왼쪽 덱이 위쪽 덱을 이긴 비율입니다. 덱 종류를 누르면 그 덱들만 봅니다.',
};
const pc = v => (isFinite(v) ? v.toFixed(1) + '%' : '–');
/** 덱 이름은 들어 있는 핵심 인물로 부른다 */
const deckTitle = d => d.plan.core.filter(id => d.chars.includes(id)).slice(0, 2).map(id => NAMES[id]).join(' · ') + ' 덱';
const lineup = d => `<span class="six">${E.normTeam(d.chars).map((id, i) => `<span class="one${i === 3 ? ' sub' : ''}">${face(id)}<small>${esc(NAMES[id])}</small></span>`).join('')}</span>`;
/** 고친 뒤 달라진 만큼. 그대로면 비운다 */
const moved = r => { const d = r.pn ? r.now - r.was : 0; return Math.abs(d) < .05 ? '' : `<em class="${d > 0 ? 'plus' : 'minus'}">${d > 0 ? '▲' : '▼'}${Math.abs(d).toFixed(1)}</em>`; };
const scoreOf = (view, id) => stat[view][id] || { n: 0, now: NaN, was: NaN, pn: 0 };
const boardItems = () => (BOARD.view === 'hero' ? HERO_LIST.filter(c => !BOARD.rar || (c.rar || 'common') === BOARD.rar) : BOARD.view === 'deck' ? E.AI_DECKS.filter(d => !BOARD.kind || d.kind === BOARD.kind) : E.SPELLS);

function tile(x) {
  const { view, pick } = BOARD, r = scoreOf(view, x.id), on = pick === x.id ? ' on' : '', win = `<span class="win"><b data-win="${x.id}">${pc(r.now)}</b><span data-move="${x.id}">${moved(r)}</span></span>`;
  if (view === 'deck') return `<button class="deck lv${levelOf(view, r.now)}${on}" data-pick="${x.id}"><span class="cap"><strong>${esc(deckTitle(x))}</strong><small>${esc(x.kind)}</small>${win}</span>${lineup(x)}</button>`;
  const dot = (view === 'hero' ? heroChanged(x) : spellChanged(x)) ? '<span class="dot" title="고친 값 있음"></span>' : '';
  return `<button class="tile lv${levelOf(view, r.now)}${on}" data-pick="${x.id}">${face(x.id)}${dot}<strong>${esc(x.name)}</strong>${win}</button>`;
}
function lanes() {
  const { view } = BOARD, list = boardItems().sort((a, b) => scoreOf(view, b.id).now - scoreOf(view, a.id).now), [a, b] = BAND[view];
  const range = { 2: `${50 + b}% 넘음`, 1: `${50 + a}~${50 + b}%`, 0: `${50 - a}~${50 + a}%`, '-1': `${50 - b}~${50 - a}%`, '-2': `${50 - b}% 아래` };
  return LEVELS.map(([lv, name]) => {
    const own = list.filter(x => levelOf(view, scoreOf(view, x.id).now) === lv);
    return own.length ? `<section class="lane lv${lv}"><h3>${name}<b>${own.length}</b><small>${range[lv]}</small></h3><div class="${view === 'deck' ? 'decks' : 'tiles'}">${own.map(tile).join('')}</div></section>` : '';
  }).join('');
}
function matchups() {
  const cell = (a, b) => { const r = stat.kind[a + '>' + b]; if (!r) return '<td class="mute">–</td>'; const d = r.now - 50; return `<td class="${Math.abs(d) < 3 ? '' : d > 0 ? 'good' : 'bad'}" style="--k:${Math.min(1, Math.abs(d) / 14).toFixed(2)}">${r.now.toFixed(0)}%</td>`; };
  const edges = KINDS.flatMap(a => KINDS.filter(b => a !== b).map(b => [a, b, stat.kind[a + '>' + b]?.now || 50])).sort((x, y) => y[2] - x[2]).slice(0, 4);
  return `<section class="card vs"><div class="tbl"><table><thead><tr><th></th>${KINDS.map(k => `<th>${k}</th>`).join('')}<th>전체</th></tr></thead><tbody>${KINDS.map(a => `<tr><td><button class="plain" data-kindof="${a}">${a}</button></td>${KINDS.map(b => (a === b ? '<td class="mute">·</td>' : cell(a, b))).join('')}<td><b>${pc(stat.kind[a]?.now)}</b></td></tr>`).join('')}</tbody></table></div>
    <h3>가장 뚜렷한 상성</h3><ul>${edges.map(([a, b, v]) => `<li><b>${a}</b> → ${b} <span class="plus">${v.toFixed(0)}%</span></li>`).join('')}</ul></section>`;
}

/* 오른쪽 칸: 고른 것의 승률과 고칠 수치 */
const gauge = (view, r) => {
  const span = view === 'deck' ? 30 : view === 'hero' ? 15 : 8, at = v => Math.min(100, Math.max(0, 50 + (v - 50) / span * 50)), [a] = BAND[view];
  return `<div class="gauge"><i class="ok" style="left:${at(50 - a)}%;right:${100 - at(50 + a)}%"></i>${r.pn && Math.abs(r.now - r.was) >= .05 ? `<u style="left:${at(r.was)}%" title="고치기 전 ${pc(r.was)}"></u>` : ''}<b style="left:${at(r.now)}%"></b></div>`;
};
function score(view, id) {
  const r = scoreOf(view, id), lv = levelOf(view, r.now), d = r.pn ? r.now - r.was : 0, wait = lab.busy && r.bn > r.n;
  return `<div class="score lv${lv}"><strong>${pc(r.now)}</strong><span class="mark">${LEVEL[lv]}</span>${gauge(view, r)}<p>${wait ? `다시 재는 중 · ${Math.round(100 * r.n / r.bn)}%` : Math.abs(d) >= .05 ? `고치기 전 ${pc(r.was)} → 지금 <b>${pc(r.now)}</b>` : `${r.n.toLocaleString('ko-KR')}판을 센 결과`}</p></div>`;
}
/** 고칠 수치. 묶음을 접었다 펼 수 있고, 펼친 것은 기억한다 */
function knobs(id) {
  const spell = !!E.SPELL[id], own = [id, ...Object.keys(SUMMONER).filter(k => SUMMONER[k][0] === id)], groups = {};
  const list = spell ? [...ITEMS.filter(b => b.path.startsWith(`s.${id}.`)), ...(SPELL_RULES[id] || []).map(p => AT.get(p))] : [...ITEMS.filter(b => own.some(k => b.path.startsWith(`c.${k}.`))), ...rulesFor(E.CHAR[id])];
  for (const b of new Set(list)) {
    const [kind, who] = b.path.split('.'), name = kind === 'r' && b.sec !== '인물 특성' ? '함께 쓰는 규칙 (모두에게 적용)' : kind === 'r' ? '특성' : kind === 'c' && who !== id ? `${NAMES[who]} · ${b.sec}` : b.sec || '이 카드';
    (groups[name] ||= []).push(b);
  }
  return Object.entries(groups).map(([name, items]) => `<details data-group="${esc(name)}"${spell || BOARD.open.has(name) ? ' open' : ''}><summary>${esc(name)}${items.some(b => changedAt(b.path)) ? '<span class="dot"></span>' : ''}</summary>${items.map(b => field(b)).join('')}</details>`).join('');
}
const deckRow = d => `<button class="deck lv${levelOf('deck', scoreOf('deck', d.id).now)}" data-see="deck:${d.id}"><span class="cap"><strong>${esc(deckTitle(d))}</strong><span class="win"><b>${pc(scoreOf('deck', d.id).now)}</b></span></span>${lineup(d)}</button>`;
function side() {
  const { view, pick: id } = BOARD;
  if (view === 'kind') return '';
  if (!id) return `<aside class="side none"><p>그림을 누르면<br>여기에 자세한 내용이 나옵니다</p></aside>`;
  const close = '<button class="plain x" data-pick="" aria-label="닫기">✕</button>';
  if (view === 'deck') {
    const d = DECK[id], team = E.normTeam(d.chars), who = i => `<div class="who">${team.slice(i, i + 3).map(c => `<button data-see="hero:${c}">${face(c)}<b>${esc(NAMES[c])}</b><small>${esc(E.CHAR[c].job)}</small></button>`).join('')}</div>`;
    const cards = [...new Set(d.spells)].map(s => `<button data-see="spell:${s}">${face(s)}<small>${esc(E.SPELL[s].name)}${d.spells.filter(x => x === s).length > 1 ? ' ×2' : ''}</small></button>`).join('');
    const vs = KINDS.map(k => [k, stat.deck[id + '>' + k]]).filter(([, r]) => r && r.bn + r.n > 0).map(([k, r]) => `<div class="bar"><span>${k}</span><i><u style="width:${r.now}%"></u></i><b>${r.now.toFixed(0)}%</b></div>`).join('');
    return `<aside class="side"><div class="hd"><div><h2>${esc(deckTitle(d))}</h2><small>${esc(d.name)} · ${esc(d.kind)}</small></div>${close}</div><div id="score">${score(view, id)}</div><h4>선발</h4>${who(0)}<h4>후보</h4>${who(3)}<p class="note">${esc(d.desc)}</p><h4>누구를 만났을 때</h4>${vs}<h4>마법</h4><div class="cards">${cards}</div></aside>`;
  }
  const x = view === 'hero' ? E.CHAR[id] : E.SPELL[id], sub = view === 'hero' ? `${x.job} · ${RAR[x.rar || 'common']}` : `${x.cat} · 잉크 ${x.cost}`, used = E.AI_DECKS.filter(d => (view === 'hero' ? d.chars : d.spells).includes(id)).sort((a, b) => scoreOf('deck', b.id).now - scoreOf('deck', a.id).now);
  const changed = view === 'hero' ? heroChanged(x) : spellChanged(x);
  return `<aside class="side"><div class="hd">${face(id, 'big')}<div><h2>${esc(x.name)}</h2><small>${esc(sub)}</small></div>${close}</div><div id="score">${score(view, id)}</div>${changed ? `<button class="wide" data-${view === 'hero' ? 'backhero' : 'backspell'}="${id}">고치기 전으로 되돌리기</button>` : ''}${view === 'spell' ? `<p class="note">${esc(x.text)}</p>` : ''}
    <div class="knobs">${knobs(id)}</div>${view === 'hero' ? `<button class="wide" data-go="${id}">설명 글까지 고치기</button>` : ''}
    ${used.length ? `<details data-group="덱"${BOARD.open.has('덱') ? ' open' : ''}><summary>${esc(x.name)} 넣은 추천 덱 ${used.length}개</summary><div class="decks">${used.map(deckRow).join('')}</div></details>` : ''}</aside>`;
}
function progress() {
  const done = lab.total - lab.left;
  if (lab.error) return `<span class="minus">멈췄습니다 · ${esc(lab.error)}</span><button id="lab-go">다시 시도</button>`;
  if (lab.busy) return `<span>${lab.same() ? '더 많은 판을 돌리는 중' : '고친 것과 상관있는 판만 다시 재는 중'} <b>${done.toLocaleString('ko-KR')}</b> / ${lab.total.toLocaleString('ko-KR')}판</span><button id="lab-stop">멈추기</button><i class="prog"><i style="width:${100 * done / lab.total}%"></i></i>`;
  if (lab.left) return `<span>${lab.left.toLocaleString('ko-KR')}판이 남았습니다</span><button id="lab-go" class="gold">이어서 재기</button>`;
  return `<span>${stat.games.toLocaleString('ko-KR')}판을 센 결과</span><button id="lab-more">더 정확하게 재기</button>`;
}
function simulate() {
  lab.front = BOARD.view === 'hero' || BOARD.view === 'spell' ? 'team' : 'deck';
  stat = lab.stats();
  const { view } = BOARD, pickers = view === 'hero' ? segs([['', '전체'], ['common', '일반'], ['rare', '희귀'], ['epic', '영웅'], ['legend', '전설'], ['myth', '신화']], BOARD.rar, 'boardrar') : view === 'deck' ? segs([['', '전체'], ...KINDS.map(k => [k, k])], BOARD.kind, 'kindof') : '';
  return `<div class="board"><div class="ctl">${segs([['hero', '인물'], ['deck', '덱'], ['spell', '마법'], ['kind', '상성']], view, 'view')}<div id="lab-now">${progress()}</div></div>
    <div class="how"><p>${HOW[view]}</p>${pickers}</div><div class="${view === 'kind' ? '' : 'cols'}"><div>${view === 'kind' ? matchups() : lanes()}</div>${side()}</div></div>`;
}
/** 재는 동안에는 숫자만 갈아 끼운다. 자리 옮기기는 다 잰 뒤에 한다 (누르려는 그림이 달아나지 않게) */
function refresh() {
  BOARD.wait = 0;
  if (tab !== 'sim' || !$('#lab-now')) return;
  stat = lab.stats();
  $('#lab-now').innerHTML = progress();
  const { view, pick } = BOARD;
  document.querySelectorAll('[data-win]').forEach(x => { x.textContent = pc(scoreOf(view, x.dataset.win).now); });
  document.querySelectorAll('[data-move]').forEach(x => { x.innerHTML = moved(scoreOf(view, x.dataset.move)); });
  if ($('#score')) $('#score').innerHTML = score(view, pick);
}
/** 다른 화면에서 이 인물·마법의 승률로 */
function seeOnBoard(view, id) { Object.assign(BOARD, { view, pick: id, rar: '', kind: '' }); if (tab !== 'sim') openTab('sim'); else draw(); $('.board .on[data-pick]')?.scrollIntoView({ block: 'nearest' }); }

/* ---------- 게시 기록 ---------- */
let log = null;
const when = t => { const d = new Date(t); return `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function pubLog() {
  if (!log) { readLog(); return '<p class="note">불러오는 중</p>'; }
  const row = (p, i) => `<div class="log"><div class="m"><b>${esc(p.note || '메모 없음')}</b><small>${p.at ? when(p.at) : '게임 파일에 적힌 값'} · ${Object.keys(p.data).length}곳 고침</small></div>${p.at === pub.at ? '<span class="tag">게시 중</span>' : ''}<button data-log="${i}">불러오기</button></div>`;
  return `<section class="card"><h3>게시 기록</h3>${log.map(row).join('')}${row({ at: 0, note: '지금 게임 파일', data: {} }, -1)}<p class="note">불러오기를 누르면 편집 화면에 그때 수치가 들어옵니다. 게시를 눌러야 게임에 적용됩니다.</p></section>`;
}
async function readLog() {
  try { const r = await fetch(`${FB.databaseURL}/balance/log.json`, { cache: 'no-store' }), o = r.ok ? await r.json() : null; log = Object.values(o || {}).map(x => ({ at: x.at, note: x.note || '', data: JSON.parse(x.data) })).sort((a, b) => b.at - a.at); } catch (e) { log = []; toast('게시 기록을 불러오지 못했습니다'); }
  if (tab === 'log') draw();
}

/* ---------- 화면 ---------- */
const TABS = { sim: ['승률판', simulate], hero: ['인물', heroes], spell: ['마법', spells], table: ['한눈에 표', table], rule: ['공통 규칙', rules], adv: ['모험', adventure], log: ['게시 기록', pubLog] };
let tab = 'sim', drawing = false;
function draw() {
  const f = document.activeElement, keep = f && f.dataset && f.dataset.p ? f.dataset.p : f && f.id === 'find' ? '#find' : null, scr = [...document.querySelectorAll('.items,.tbl,.side')].map(x => [x.scrollTop, x.scrollLeft]), y = scrollY;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
  drawing = true; if (f && f !== document.body) f.blur(); // 지우는 칸에서 나오는 change 는 무시한다
  $('#view').innerHTML = TABS[tab][1](); drawing = false;
  document.querySelectorAll('.items,.tbl,.side').forEach((x, i) => { if (scr[i]) [x.scrollTop, x.scrollLeft] = scr[i]; }); scrollTo(0, y);
  if (keep) { const el = keep === '#find' ? $('#find') : $(`input[data-p="${CSS.escape(keep)}"],select[data-p="${CSS.escape(keep)}"]`); if (el) { el.focus(); if (keep === '#find') el.setSelectionRange(99, 99); } }
  const n = diffs().length; $('#changes').innerHTML = `바뀐 값 <b>${n}</b>`; $('#changes').classList.toggle('has', n > 0); $('#undo').disabled = !undo.length; $('#publish').disabled = !ready || !n;
  if ($('#drawer').classList.contains('on')) drawer();
}
function nameAt(path) {
  const [k, id] = path.split('.');
  if (k === 'x') { const key = path.slice(2), at = key.split('.'); return [at[0] === 'kw' ? `용어 「${at.slice(1).join('.')}」` : at[0] === 'sp' ? E.SPELL[at[1]].name : at[0] === 'field' ? E.FIELDS[at[1]].name : NAMES[at[0]], '설명 글']; }
  const b = AT.get(path);
  if (!b) return ['이전 버전',path];
  if (k === 'a') { const i = E.ADV_STAGES.findIndex(s => s.id === id); return [`모험 ${i + 1}단계`, b.label]; }
  return [k === 'c' ? NAMES[id] : k === 's' ? E.SPELL[id].name : k === 'w' ? '속성 약점 표' : b.sec, (k === 'c' && b.sec !== '능력치' ? b.sec.replace(/ 「.*/, '') + ' · ' : '') + b.label];
}
const noteOf = list => [...new Set(list.map(p => nameAt(p)[0]))].slice(0, 4).join(', ') + ' 조정';
let memo = '';
function drawer() {
  const list = diffs();
  $('#drawer').innerHTML = `<div class="hd"><b>바뀐 값 ${list.length}곳</b><button class="plain" data-close aria-label="닫기">✕</button></div><div class="bd">${list.map(p => { const [who, what] = nameAt(p), b = AT.get(p); return `<div class="chg"><div class="m">${esc(who)}<small>${esc(what)}</small></div><div class="v">${b ? `<s>${say(b, PUB.show.get(p))}</s> → <b>${say(b, show(b))}</b>` : '글 바뀜'}</div><button class="plain" data-back="${p}" aria-label="되돌리기" title="되돌리기">↺</button></div>`; }).join('') || '<p class="note">게시 중인 수치와 같습니다.</p>'}</div>
    <div class="ft"><input id="memo" maxlength="80" placeholder="메모 (예: ${list.length ? esc(noteOf(list)) : '기사 체력 조정'})" value="${esc(memo)}" aria-label="메모"><button class="gold" id="go-pub"${ready && list.length ? '' : ' disabled'}>게임에 게시하기</button>${list.length ? '<button data-backall>모두 되돌리기</button>' : ''}</div>`;
}
let toastT; function toast(t) { const x = $('#toast'); x.textContent = t; x.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => x.classList.remove('on'), 3600); }
const copy = async (t, btn) => { try { await navigator.clipboard.writeText(t); btn.textContent = '복사했습니다'; } catch (e) { toast('복사하지 못했습니다. 직접 선택해 복사해 주세요'); } };
const notice = (html) => { const b = $('#bar'); b.hidden = !html; b.innerHTML = html || ''; };

/* ---------- 조작 ---------- */
function openTab(t) { tab = t; editing = null; $('#view').innerHTML = ''; scrollTo(0, 0); window.history.replaceState(null, '', '#' + tab); syncLab(); draw(); }
document.addEventListener('click', e => {
  const b = e.target.closest('button,th,[data-close]'); if (!b) return; const d = b.dataset;
  if (d.tab) openTab(d.tab);
  else if (d.step) { const it = AT.get(d.p), n = round(show(it) + d.step * step(it)), x = { ...draft }; put(x, it, n); setDraft(x); draw(); }
  else if (d.back) { setDraft(back(d.back)); draw(); }
  else if ('backall' in d) { setDraft({ ...pub.data }); draw(); }
  else if (d.backhero) { const c = E.CHAR[d.backhero], mine = p => p.startsWith(`c.${c.id}.`) || p.startsWith(`x.${c.id}.`) || rulesFor(c).some(t => t.path === p && !shared(t)), x = {}; for (const p in draft) if (!mine(p)) x[p] = draft[p]; for (const p in pub.data) if (mine(p)) x[p] = pub.data[p]; setDraft(x); draw(); }
  else if (d.hero || d.go) { heroId = d.hero || d.go; if (d.go) openTab('hero'); else { editing = null; scrollTo(0, 0); draw(); } }
  else if (d.spell) { spellId = d.spell; editing = null; draw(); }
  else if ('rar' in d) { heroRar = d.rar; draw(); } else if ('cat' in d) { spellCat = d.cat; draw(); }
  else if ('edit' in d) { editing = d.edit || null; draw(); if (editing) $('#words').focus(); }
  else if (d.words) { const t = $('#words').value.trim().replace(/[<>&]/g, ''), x = { ...draft }, p = 'x.' + d.words; delete x[p]; E.applyBalance(x); const [o, k] = E.TEXTS[d.words]; if (t && t !== o[k]) x[p] = t; editing = null; setDraft(x); draw(); }
  else if (d.auto) { const x = { ...draft }; delete x['x.' + d.auto]; editing = null; setDraft(x); draw(); }
  else if ('sort' in d) { sort = d.sort && sort[0] === d.sort ? [d.sort, -sort[1]] : [d.sort, 1]; draw(); }
  else if (d.view) { Object.assign(BOARD, { view: d.view, pick: null }); syncLab(); draw(); }
  else if ('pick' in d) { BOARD.pick = d.pick === BOARD.pick ? null : d.pick || null; draw(); }
  else if (d.see) seeOnBoard(...d.see.split(':'));
  else if ('boardrar' in d) { BOARD.rar = d.boardrar; draw(); }
  else if ('kindof' in d) { Object.assign(BOARD, { view: 'deck', kind: d.kindof, pick: null }); syncLab(); draw(); }
  else if (d.backspell) { const x = { ...draft }; for (const p of ['x.sp.' + d.backspell, ...ITEMS.filter(t => t.path.startsWith(`s.${d.backspell}.`)).map(t => t.path)]) if (p in pub.data) x[p] = pub.data[p]; else delete x[p]; setDraft(x); draw(); }
  else if (b.id === 'lab-go') { lab.start(); draw(); } else if (b.id === 'lab-stop') { lab.stop(); draw(); } else if (b.id === 'lab-more') { lab.more(); draw(); }
  else if (d.log) { setDraft(+d.log < 0 ? {} : fromOld(log[+d.log].data, log[+d.log].at)); toast('불러왔습니다. 게시를 눌러야 게임에 적용됩니다'); draw(); }
  else if ('close' in d) $('#drawer').classList.remove('on');
  else if (b.id === 'bk-go') { const x = { ...draft }; let n = 0; HEROES.filter(c => !c.summon && WHO[bulk.who][1](c)).forEach(c => { const it = AT.get(`c.${c.id}.${bulk.col}`); if (it) { put(x, it, it.f === 'pct' ? round(show(it) * (1 + bulk.pct / 100), 10) : Math.round(show(it) * (1 + bulk.pct / 100))); n++; } }); setDraft(x); toast(`${n}명에게 적용했습니다`); draw(); }
  else if (b.id === 'undo') stepBack();
  else if (b.id === 'changes' || b.id === 'publish') { $('#drawer').classList.add('on'); drawer(); if (b.id === 'publish') $('#memo').focus(); }
  else if (b.id === 'try') { save('tl_balance_draft', draft); open('../index.html?balance=test', 'storybreaker-test'); }
  else if (b.id === 'go-pub') publish();
});
document.addEventListener('change', e => {
  if (drawing) return; const x = e.target, p = x.dataset.p;
  if (p) { const b = AT.get(p), d = { ...draft }; put(d, b, b.f === 'el' ? x.value : x.value === '' ? NaN : +x.value); setDraft(d); draw(); }
  else if (x.id === 'kw') { kwId = x.value; editing = null; draw(); }
  else if (x.id === 'bk-who') bulk.who = x.value; else if (x.id === 'bk-col') bulk.col = x.value; else if (x.id === 'bk-pct') bulk.pct = +x.value || 0;
});
document.addEventListener('toggle', e => { const g = e.target.dataset?.group; if (g && !drawing) BOARD.open[e.target.open ? 'add' : 'delete'](g); }, true);
document.addEventListener('input', e => {
  if (e.target.id === 'find' && !e.isComposing) { if (tab === 'hero') heroFind = e.target.value; else spellFind = e.target.value; draw(); }
  if (e.target.id === 'memo') memo = e.target.value;
});
document.addEventListener('compositionend', e => { if (e.target.id === 'find') { if (tab === 'hero') heroFind = e.target.value; else spellFind = e.target.value; setTimeout(draw); } });
document.addEventListener('keydown', e => {
  if (e.target.matches('input[data-p]') && e.key === 'Enter') e.target.dispatchEvent(new Event('change', { bubbles: true }));
  if (e.key === 'Escape') $('#drawer').classList.remove('on');
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('textarea,#find,#memo')) { e.preventDefault(); stepBack(); }
});
function stepBack() { if (!undo.length) return; setDraft(JSON.parse(undo.pop()), false); draw(); }

/* ---------- 계정 · 게시 ---------- */
let fb = null, user = null;
const sdk = (async () => {
  const [app, auth, db] = await Promise.all(['app', 'auth', 'database'].map(m => import(`${SDK}firebase-${m}.js`)));
  const a = app.initializeApp(FB), at = auth.getAuth(a); await at.authStateReady(); user = at.currentUser; auth.onAuthStateChanged(at, u => (user = u));
  return (fb = { auth, db, at, store: db.getDatabase(a) });
})();
sdk.catch(e => console.warn('sdk', e));
async function login() {
  if (!fb) await sdk;
  const g = new fb.auth.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
  user = (await fb.auth.signInWithPopup(fb.at, g)).user;
}
async function publish() {
  const btn = $('#go-pub'); btn.disabled = true; btn.textContent = '게시하는 중';
  const list = diffs(), at = Date.now(), p = { at, note: (memo.trim() || noteOf(list)).slice(0, 80), data: JSON.stringify(draft) };
  try {
    if (!user) await login();
    const { ref, update, get, query, orderByKey, limitToFirst } = fb.db, up = { current: p, ['log/' + at]: p };
    if (log && log.length >= LOG_MAX) log.slice(LOG_MAX - 1).forEach(x => (up['log/' + x.at] = null));
    await Promise.race([update(ref(fb.store, 'balance'), up), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000))]);
    memo = ''; log = null; undo = []; setPub({ at, note: p.note, data: { ...draft } }); save('tl_balance_base', at); $('#drawer').classList.remove('on'); $('#dlg').close(); notice('');
    toast('게시했습니다. 게임을 새로 열면 바로 적용됩니다');
  } catch (e) {
    const c = e.code || e.message || ''; console.warn('publish', c);
    if (/unauthorized-domain|permission|PERMISSION/i.test(c)) setup(/domain/.test(c));
    else if (!/popup-closed|cancelled/.test(c)) toast(/popup-blocked/.test(c) ? '로그인 창이 막혔습니다. 팝업을 허용해 주세요' : /timeout|network/.test(c) ? '인터넷 연결을 확인하고 다시 눌러 주세요' : '게시하지 못했습니다. 잠시 뒤 다시 눌러 주세요');
  }
  draw(); if ($('#drawer').classList.contains('on')) drawer();
}
/** 처음 한 번 하는 Firebase 설정 안내 */
async function setup(domain) {
  let stories = true; // 게임 진행 저장 규칙도 아직이면 함께 알려 준다
  if (user) try { await fb.db.get(fb.db.ref(fb.store, 'stories/' + user.uid)); } catch (e) { stories = false; }
  const rule = user ? `"balance": { ".read": true, ".write": "auth != null && auth.uid === '${user.uid}'" },` + (stories ? '' : `\n"stories": { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } },`) : '';
  const d = $('#dlg');
  d.innerHTML = `<h2>처음 한 번만 설정해 주세요</h2><p class="mute" style="margin:0">아무나 밸런스를 바꾸지 못하게, 내 계정만 게시할 수 있도록 정하는 과정입니다.</p><ol>
    ${domain ? `<li><a href="${CONSOLE}authentication/settings" target="_blank" rel="noopener">승인된 도메인 화면</a>에서 <b>도메인 추가</b>를 누르고 이 주소를 넣습니다.<pre>${location.hostname}</pre><button id="cp-d">주소 복사</button></li><li>여기로 돌아와 <b>다시 게시</b>를 누르고 구글로 로그인합니다.</li>` : `<li>이 규칙을 복사합니다. <b>${esc(user ? user.email || '' : '')}</b> 계정만 게시할 수 있게 됩니다.<pre>${esc(rule)}</pre><button id="cp-r">규칙 복사</button></li><li><a href="${CONSOLE}database/${FB.projectId}-default-rtdb/rules" target="_blank" rel="noopener">규칙 화면</a>을 열고 <code>"rules": {</code> 바로 아랫줄에 붙여넣은 뒤 <b>게시</b>를 누릅니다. 원래 있던 규칙은 지우지 않습니다.</li><li>여기로 돌아와 <b>다시 게시</b>를 누릅니다.</li>`}
  </ol><div class="row"><button id="dl-x">닫기</button><button id="dl-go" class="gold">다시 게시</button></div>`;
  if (domain) $('#cp-d').onclick = e => copy(location.hostname, e.target); else $('#cp-r').onclick = e => copy(rule, e.target);
  $('#dl-x').onclick = () => d.close(); $('#dl-go').onclick = () => { d.close(); $('#drawer').classList.add('on'); drawer(); publish(); };
  if (!d.open) d.showModal();
}

/* ---------- 시작 ---------- */
async function start() {
  const kept = load('tl_balance_draft', null), base = load('tl_balance_base', 0), old = kept && load('tl_balance_file', 0) !== MERGED.at, saved = old ? null : kept;
  if (TABS[location.hash.slice(1)]) tab = location.hash.slice(1);
  draft = E.applyBalance(saved || {});
  draw();
  try {
    const r = await fetch(`${FB.databaseURL}/balance/current.json`, { cache: 'no-store' }), x = r.ok ? await r.json() : null, live = x ? { at: x.at, note: x.note || '', data: JSON.parse(x.data) } : pub;
    const now = live.at <= MERGED.at ? pub : live;
    if (!saved && !undo.length) draft = E.applyBalance(now.data);
    setPub(now); ready = true;
    if (saved && now.at && now.at !== base && diffs().length) { notice(`<span>그사이 다른 곳에서 새로 게시했습니다 (${when(now.at)}). 지금 편집하던 값은 그대로 두었습니다.</span><button id="take">새로 게시된 값으로 바꾸기</button><button class="plain" id="keep">그대로 두기</button>`); $('#take').onclick = () => { setDraft({ ...now.data }); notice(''); draw(); }; $('#keep').onclick = () => { save('tl_balance_base', now.at); notice(''); }; }
    if (old && live !== now) { // 합치기 전에 고치고 게시하지 않은 값이 남아 있으면 물어본다
      const left = Object.fromEntries([...new Set([...Object.keys(kept), ...Object.keys(live.data)])].filter(k => !same(kept[k], live.data[k])).map(k => [k, kept[k] ?? MERGED.was[k]]));
      if (Object.keys(left).length) { notice(`<span>전에 고치고 게시하지 않은 값이 ${Object.keys(left).length}곳 있습니다.</span><button id="take">이어서 편집하기</button><button class="plain" id="keep">버리기</button>`); $('#take').onclick = () => { setDraft(left); notice(''); draw(); }; $('#keep').onclick = () => { save('tl_balance_draft', draft); save('tl_balance_file', MERGED.at); notice(''); }; }
    }
  } catch (e) { syncLab(); notice('<span>게시 중인 수치를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</span><button id="again">다시 시도</button>'); $('#again').onclick = () => location.reload(); }
  draw();
}
start();

})();
