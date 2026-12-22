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

/* ---------- 값 ---------- */
const ITEMS = E.BALANCE, AT = new Map(ITEMS.map(b => [b.path, b]));
const HEROES = E.CHARS.filter(c => !c.passive), NAMES = Object.fromEntries(E.CHARS.map(c => [c.id, c.name]));
const CARD_ART = {"atlas":"art/atlas.webp","kael":"art/kael.webp","coppelia":"art/coppelia-69.webp","mortis":"art/mortis-69.webp","elise":"art/elise-69.webp","knight":"art/knight.webp","rogue":"art/rogue.webp","mage":"art/mage.webp","monk":"art/monk.webp","warrior":"art/warrior.webp","archer":"art/archer.webp","priest":"art/priest.webp","bard":"art/bard.webp","alchemist":"art/alchemist.webp","lancer":"art/lancer.webp","scribe":"art/scribe.webp","pyro":"art/pyro.webp","wind":"art/wind.webp","duelist":"art/duelist.webp","bladedancer":"art/bladedancer.webp","paladin":"art/paladin.webp","bannerman":"art/bannerman.webp","vampire":"art/vampire.webp","cavalry":"art/cavalry.webp","hussar":"art/hussar.webp","blacksmith":"art/blacksmith.webp","miko":"art/miko.webp","hexer":"art/hexer.webp","marshal":"art/marshal.webp","astrologer":"art/astrologer.webp","dummy":"art/dummy.webp","skeleton":"art/skeleton.webp","assassin":"art/assassin.jpg","yukionna":"art/yukionna.webp","druid":"art/druid.webp","sniper":"art/sniper.webp","ninja":"art/ninja.webp","berserker":"art/berserker.webp","puppeteer":"art/puppeteer.webp","spiritcaller":"art/spiritcaller.webp","chrono":"art/chrono.webp","necromancer":"art/necromancer.webp","gambler":"art/gambler.webp","grail":"art/grail.webp","mimic":"art/mimic.webp","stormgod":"art/stormgod.webp","dragoon":"art/dragoon.webp","bladesaint":"art/bladesaint.webp","spellblade":"art/spellblade.webp","prophet":"art/prophet.webp","asura":"art/asura.webp","timestop":"art/timestop.webp","cleanrain":"art/cleanrain.webp","blink":"art/blink.webp","rewrite":"art/rewrite.webp","cinders":"art/cinders.webp","renewal":"art/renewal.webp","barrier":"art/barrier.webp","cheer":"art/cheer.webp","clearSky":"art/clearSky.webp","chain":"art/chain.webp","execute":"art/execute.webp","meteor":"art/meteor.webp","gale":"art/gale.webp","swift":"art/swift.webp","expose":"art/expose.webp","inspire":"art/inspire.webp","revelation":"art/revelation.webp","keeneye":"art/keeneye.webp","fog":"art/fog.webp","fieldFog":"art/fieldFog.webp","fieldStorm":"art/fieldStorm.webp","fieldBlaze":"art/fieldBlaze.webp","fieldForest":"art/fieldForest.webp","fieldBlizzard":"art/fieldBlizzard.webp","fieldMoon":"art/fieldMoon.webp","imbue":"art/imbue.webp","press":"art/press.webp","shatter":"art/shatter.webp","revive":"art/revive.webp","awaken":"art/awaken.webp","echo":"art/echo.webp","assault":"art/assault.webp","fieldSwap":"art/fieldSwap.webp","strategist":"art/strategist.webp","acrobat":"art/acrobat.webp","catapult":"art/catapult.webp","storm":"art/storm.webp","inkpot":"art/inkpot.webp","ward":"art/ward.webp","ember":"art/ember.webp","fireball":"art/fireball.webp","heallight":"art/heallight.webp","haste":"art/haste.webp","delay":"art/delay.webp","manuscript":"art/manuscript.webp","double":"art/double.webp","royalty":"art/royalty.webp","invite":"art/invite.webp","scarecrow":"art/scarecrow.webp","bomb":"art/bomb.webp","warcry":"art/warcry.webp","whet":"art/whet.webp","silence":"art/silence.webp","mirror":"art/mirror.webp","recall":"art/recall.webp","shove":"art/shove.webp","siphon":"art/siphon.webp","taunt":"art/taunt.webp","fieldBreak":"art/fieldBreak.webp","wall":"art/wall.webp","aim":"art/aim.webp","swap":"art/swap.webp","ghostwrite":"art/ghostwrite.webp","weaken":"art/weaken.webp","lumi":"art/lumi.jpg","orthros":"art/orthros.jpg","morgana":"art/morgana.jpg","engineer":"art/engineer.jpg","cutpurse":"art/cutpurse.jpg","conductor":"art/conductor.jpg","heimdall":"art/heimdall.jpg","iceTag":"art/iceTag.jpg","bubble":"art/bubble.jpg","turret":"art/turret.jpg","billy":"art/billy-69.webp","leviathan":"art/leviathan-69.webp","faust":"art/faust-69.webp","gilgamesh":"art/gilgamesh-69.webp","phoenix":"art/phoenix-69.webp"};
const ART_CENTER = {"atlas":[0.5,0.4],"kael":[0.52,0.35],"assassin":[0.51,0.27],"yukionna":[0.44,0.28],"druid":[0.6,0.3],"sniper":[0.4,0.44],"chrono":[0.43,0.29],"necromancer":[0.49,0.28],"gambler":[0.56,0.28],"grail":[0.43,0.24],"mimic":[0.6,0.31],"stormgod":[0.55,0.24],"dragoon":[0.53,0.29],"bladesaint":[0.53,0.27],"spellblade":[0.59,0.24],"prophet":[0.47,0.3],"asura":[0.52,0.32],"knight":[0.57,0.21],"mage":[0.49,0.3],"rogue":[0.5,0.32],"warrior":[0.56,0.32],"archer":[0.51,0.28],"priest":[0.54,0.29],"bard":[0.48,0.29],"monk":[0.4,0.22],"alchemist":[0.4,0.3],"lancer":[0.55,0.3],"scribe":[0.49,0.32],"strategist":[0.45,0.24],"pyro":[0.49,0.28],"storm":[0.45,0.26],"wind":[0.59,0.25],"duelist":[0.58,0.26],"bladedancer":[0.58,0.28],"paladin":[0.51,0.28],"bannerman":[0.55,0.4],"vampire":[0.55,0.32],"cavalry":[0.52,0.25],"hussar":[0.46,0.29],"acrobat":[0.58,0.55],"blacksmith":[0.52,0.21],"catapult":[0.39,0.36],"miko":[0.48,0.28],"hexer":[0.52,0.28],"marshal":[0.54,0.26],"astrologer":[0.47,0.3],"dummy":[0.47,0.36],"skeleton":[0.46,0.32],"ninja":[0.81,0.34],"berserker":[0.61,0.27],"puppeteer":[0.67,0.3],"spiritcaller":[0.41,0.36],"coppelia":[0.47,0.4],"mortis":[0.52,0.42],"elise":[0.55,0.4],"billy":[0.55,0.44],"leviathan":[0.44,0.47],"faust":[0.51,0.38],"gilgamesh":[0.54,0.36],"phoenix":[0.53,0.4]};
const RAR = { common: '일반', rare: '희귀', epic: '영웅', legend: '전설' }, RANK = { common: 0, rare: 1, epic: 2, legend: 3 };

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

function setPub(p) { pub = p; E.applyBalance(p.data); PUB = snapshot(); E.applyBalance(draft); }
function setDraft(d, keep) { if (keep !== false) undo.push(JSON.stringify(draft)); draft = E.applyBalance(d); save('tl_balance_draft', draft); save('tl_balance_base', pub.at); }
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
const face = (id, cls = '') => {
  const label = esc((E.CHAR[id] || E.SPELL[id]).name);
  const url = CARD_ART[id];
  if (!url || window.offlineLab) return `<span class="face ${cls}" style="display:inline-grid;place-items:center;background:#182239;color:#f3dbab">${label[0]}</span>`;
  const [x,y] = ART_CENTER[id] || [.5,.5];
  const pic = `<img class="face ${cls}" src="../${url}" style="object-fit:cover;object-position:${x*100}% ${y*100}%;display:block" alt="${label}">`;
  return cls === 'big' ? `<button type="button" data-art="${id}" style="padding:0;border:0;cursor:zoom-in" title="원본 그림 보기">${pic}</button>` : pic;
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
  return `<div class="f${ch ? ' ch' : ''}"><div class="lb"><span>${esc(label || b.label)}</span>${ch ? `<div class="was">게시 중 ${say(b, now)}<button class="plain" data-back="${b.path}">되돌리기</button></div>` : base !== now ? `<small>처음 값 ${say(b, base)}</small>` : ''}${b.path.startsWith('r.') && tab === 'hero' && shared(b) ? '<small>같은 효과를 쓰는 곳 모두에 적용</small>' : ''}</div>${b.f === 'el' ? elBox(b) : numBox(b)}</div>`;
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
  return `<div class="two"><div class="list"><input id="find" type="search" placeholder="이름·직업 찾기" value="${esc(heroFind)}" aria-label="인물 찾기">${segs([['', '전체'], ['common', '일반'], ['rare', '희귀'], ['epic', '영웅']], heroRar, 'rar')}<div class="items">${listHTML(list, heroId, 'hero')}</div></div>
    <div><div class="top">${face(c.id, 'big')}<div><h2>${esc(c.name)}<small>${esc(c.job || '')}</small></h2><div class="chips"><span>${c.summon ? '소환물' : RAR[c.rar || 'common']}</span><span>${c.row === 'front' ? '앞줄' : '뒷줄'}</span><span>${c.reach === 'melee' ? '근거리' : '원거리'}</span></div></div><span class="sp"></span>${c.summon ? '' : `<button data-focus="${c.id}">이 인물 승률 시험</button>`}${heroChanged(c) ? `<button data-backhero="${c.id}">이 인물 되돌리기</button>` : ''}</div>
    <section class="card"><h3>능력치</h3>${fields(top.filter(b => !isTrait(b)))}</section>
    ${!c.summon && (c.traitText || tr.length) ? `<section class="card"><h3>특성${c.traitText ? ` 「${esc(c.traitName)}」` : ''}</h3>${fields(tr)}${c.traitText ? words(c.id + '.trait') : ''}</section>` : ''}${skills.join('')}</div></div>`;
}

/* ---------- 한눈에 표 ---------- */
const COLS = [['hp', '체력'], ['atk', '공격력'], ['def', '방어율 %'], ['spd', '속도'], ['tough', '실드'], ['vig', '경계 %'], ['ultMax', '궁극기 게이지']];
const WHO = { all: ['전체', () => true], common: ['일반', c => !c.rar], rare: ['희귀', c => c.rar === 'rare'], epic: ['영웅', c => c.rar === 'epic'], front: ['앞줄', c => c.row === 'front'], back: ['뒷줄', c => c.row === 'back'] };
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
    <div><div class="top">${face(s.id, 'big')}<div><h2>${esc(s.name)}</h2><div class="chips"><span>${s.cat}</span><span>${RAR[s.rar]}</span></div></div><span class="sp"></span><button data-focus="${s.id}">이 마법 승률 시험</button></div>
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
  return `<p class="note" style="margin:0 0 12px">적 체력은 배수입니다. 0.8이면 적 인물 체력이 80%가 됩니다. AI 수준은 1(${E.AI_LEVELS[1].name})부터 ${E.AI_LEVELS.length - 1}(${E.AI_LEVELS.at(-1).name})까지입니다.</p><div class="tbl"><table><thead><tr><th>단계</th><th>적 체력 배수</th><th>AI 수준</th><th style="text-align:left"></th></tr></thead><tbody>${E.ADV_STAGES.map((st, i) => `<tr><td><button class="it" style="pointer-events:none">${face(st.chars.slice().sort((a, b) => RANK[E.CHAR[b].rar || 'common'] - RANK[E.CHAR[a].rar || 'common'])[0])}<span class="nm">${i + 1}. ${esc(st.foe)}<small>${esc(E.ADV_CHAPTERS[st.ch])}</small></span></button></td>${box(AT.get(`a.${st.id}.hp`))}${box(AT.get(`a.${st.id}.level`))}<td style="text-align:left" class="mute">${E.AI_LEVELS[st.level].name}</td></tr>`).join('')}</tbody></table></div>`;
}

/* 승률 시험. 설정 스냅샷과 결과를 묶어, 편집 도중 서로 다른 실험이 섞이지 않게 한다. */
const SIM = { mode:'random', n:300, seed:317, focus:'', party:'', enemy:'', alt:'', run:0, workers:[], res:null, error:'', expand:false };
const testHeroes=HEROES.filter(c=>!c.summon);
const targetName=id=>(E.CHAR[id]||E.SPELL[id]).name;
const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'–';
const avg=(n,d)=>d?(n/d).toFixed(2):'–';
const delta=x=>(x>0?'+':'')+x.toFixed(1)+'%p';
const cell=(r,k)=>r[k]||(r[k]={n:0,w:0,draws:0,prev:0,other:0,up:0,down:0,used:0,uw:0,rounds:0,
  all:{},wins:{},loss:{},replacement:{},prior:{},wN:0,lN:0});
const rate=r=>100*r.w/r.n, lift=r=>100*(r.w-r.other)/r.n;
function accumulate(r,d,side=0,used=false){
  const w=+(d.cur.win===side);
  r.n++; r.w+=w; r.draws+=+(d.cur.win===-1); r.rounds+=d.cur.rounds;
  if(used){r.used++;r.uw+=w;}
  if(d.baseline)r.prev+=+(d.baseline.win===side);
  if(!d.control)return;
  for(const [key,game] of [['replacement',d.control],['prior',d.baseline]])if(game){
    for(const [k,v] of Object.entries(game.metrics))r[key][k]=(r[key][k]||0)+v;
  }
  const other=+(d.control.win===side);
  r.other+=other;
  if(w>other)r.up++; if(w<other)r.down++;
  const win=d.cur.win===0, lose=d.cur.win===1;
  if(win)r.wN++; if(lose)r.lN++;
  for(const [k,v] of Object.entries(d.cur.metrics)){
    for(const bag of [r.all,...(win?[r.wins]:lose?[r.loss]:[])]) bag[k]=(bag[k]||0)+v;
  }
}
function record(R,d){
  if(d.error){R.bad++;R.error ||= d.error;return;}
  R.n++; R.rounds+=d.cur.rounds;
  if(R.config.focus){
    accumulate(cell(R,'total'),d);
    accumulate(cell(R.parties,d.j),d);
    accumulate(cell(R.enemies,d.enemy),d);
    accumulate(cell(R.order,d.first?'선공':'후공'),d);
    return;
  }
  d.teams.forEach((t,sd)=>{
    for(const id of t.chars)accumulate(cell(R.heroes,id),d,sd);
    for(const id of t.spells)accumulate(cell(R.cards,id),d,sd,d.cur.used[sd].includes(id));
    if(t.name)accumulate(cell(R.decks,t.name),d,sd);
  });
}
function simStop(){
  for(const w of SIM.workers)w.terminate();
  SIM.workers=[]; SIM.run=0;
}
function clearTrial(){
  simStop(); SIM.res=null; SIM.error='';
}
function simFocus(id){
  clearTrial();
  Object.assign(SIM,{focus:id,party:'',alt:'',enemy:'',expand:false});
  openTab('sim');
}
function simStart(probe){
  clearTrial();
  const {focus,party,alt,enemy,mode,n,seed}=SIM;
  const config={focus,party,alt,enemy,mode,n,seed,patches:structuredClone(diffs().length?[pub.data,draft]:[draft])};
  if(probe)config.patches=structuredClone([draft,probe.patch]);
  let tests;
  try{tests=window.balanceParties(config);}catch(e){SIM.error=e.message;draw();return;}
  const R=SIM.res={config,tests,n:0,done:0,bad:0,rounds:0,parties:{},enemies:{},order:{},heroes:{},cards:{},decks:{},
    snapshot:JSON.stringify([draft,pub.data]),probe:probe?.title,ref:probe?'원래 초안':ready?'게시본':'기본값'};
  SIM.run=n; SIM.expand=false;
  let next=0, stamp=0;
  const fail=e=>{
    if(SIM.res!==R)return;
    simStop(); SIM.error='시험 중단 · '+(e.message||'전투 엔진을 불러오지 못했어요.');
    if(tab==='sim')draw();
  };
  function jobs(w){
    if(next>=n){
      w.terminate(); SIM.workers=SIM.workers.filter(x=>x!==w);
      if(!SIM.workers.length){SIM.run=0;if(tab==='sim')draw();}
      return;
    }
    const from=next; next=Math.min(n,next+4);
    w.postMessage({config,from,to:next});
  }
  try{
    const count=Math.min(6,Math.max(1,(navigator.hardwareConcurrency||4)-1),Math.ceil(n/4));
    for(let i=0;i<count;i++){
      let url='sim.js?v=78';
      if(location.protocol==='file:'||window.offlineLab){
        const source='('+window.localBattleEngine+')(self);('+window.localBattleWorker+')();';
        url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      }
      const w=new Worker(url);if(url.startsWith('blob:'))URL.revokeObjectURL(url);
      SIM.workers.push(w); w.onerror=fail;
      w.onmessage=({data})=>{
        if(SIM.res!==R || !SIM.run)return;
        for(const d of data)record(R,d);
        R.done+=data.length;
        if(tab==='sim' && $('#sim-n')){
          $('#sim-n').textContent=progress(R); $('.prog i').style.width=(100*R.done/n)+'%';
          if(performance.now()-stamp>1000){ stamp=performance.now(); $('#sim-res').innerHTML=simRows(); }
        }
        jobs(w);
      };
      jobs(w);
    }
  }catch(e){fail(e);return;}
  draw();
}
const progress=R=>R.done+' / '+R.config.n+'개 조건 · 유효 '+R.n+' · 오류 '+R.bad;
function gridTable(head,body){
  return '<div class="tbl"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
const entries=(map,f=rate)=>Object.entries(map).sort(([k,a],[l,b])=>f(b)-f(a)||k.localeCompare(l,'ko'));
const tag=(str,kind='')=>'<span class="lab-tag '+kind+'">'+str+'</span>';
function overview(R){
  const two=R.config.patches.length===2;
  function tableFor(label,rows,spell,deck){
    if(!rows.length)return '';
    return '<section class="card"><h3>'+label+'</h3>'+gridTable(
      [deck?'파티':'시험 대상','편성 수','편성 승률',...(two?[R.ref,'전후 차이']:[]),...(spell?['사용률','사용 시 승률','미사용 시 승률']:[]),'평균 라운드'],
      rows.map(([id,r])=>'<tr><td>'+(deck?esc(id):'<button data-focus="'+id+'" class="lab-link">'+esc(targetName(id))+' ↗</button>')+'</td><td>'+r.n+'</td><td>'+pct(r.w,r.n)+'</td>'+
        (two?'<td>'+pct(r.prev,r.n)+'</td><td>'+delta(100*(r.w-r.prev)/r.n)+'</td>':'')+
        (spell?'<td>'+pct(r.used,r.n)+'</td><td>'+pct(r.uw,r.used)+'</td><td>'+pct(r.w-r.uw,r.n-r.used)+'</td>':'')+
        '<td>'+avg(r.rounds,r.n)+'</td></tr>').join(''))+'</section>';
  }
  return '<p class="note">양쪽 덱의 편성을 각각 셉니다. 이름을 누르면 파티별 교체 시험으로 이동합니다. 사용 시 승률에는 이미 유리한 상황에서만 쓰기 쉬운 카드의 영향도 들어갑니다.</p>'+
    tableFor('마법 · '+Object.keys(R.cards).length+'종',entries(R.cards),true,false)+
    tableFor('인물 · '+Object.keys(R.heroes).length+'명',entries(R.heroes),false,false)+tableFor('추천 파티',entries(R.decks),false,true);
}
// 같은 시드의 승리 여부가 바뀐 쌍만 이용한 양측 부호 검정. 로그 공간에서 이항 꼬리를 계산한다.
function paired(r){
  const n=r.up+r.down,k=Math.min(r.up,r.down);
  if(!n)return 1;
  let term=-n*Math.LN2,sum=0;
  for(let i=0;i<=k;i++){sum+=Math.exp(term);term+=Math.log(n-i)-Math.log(i+1);}
  return Math.min(1,2*sum);
}
function verdict(r,groups=1){
  if(r.n<40)return tag('표본 부족');
  if(paired(r)*groups>=.05)return tag('차이 불확실');
  return r.up>r.down?tag('편성 이득','plus'):tag('편성 손해','minus');
}
function signals(r,spell){
  const m=r.all;
  if(spell)return [
    ['손패 기회 없음',r.n-m.seen,'작가가 선택할 때 손에 없었어. 같은 카드의 위력을 올려도 뽑히지 않은 판에는 영향이 제한돼. 드로우 마법이 있는 파티와 비교해 봐.',''],
    ['잉크 부족',m.seen-m.afford,'손에는 있었지만 비용을 감당할 순간이 없었어. 잉크 비용을 1 낮춘 뒤 사용률과 교체 차이를 비교해 봐.','cost'],
    ['조건·대상 제한',m.afford-m.legal,'잉크는 충분했지만 조건을 만족하는 대상이 없었어. 발동 조건을 만드는 인물이나 마법이 있는 덱을 먼저 시험해 봐.',''],
    ['AI 선택 보류',m.legal-m.played,'사용 가능한 순간이 있었지만 AI가 다른 행동을 골랐어. 효과를 높이기 전에 같은 비용의 경쟁 카드와 AI의 우선순위를 확인해 봐.',''],
  ];
  return [
    ['미출전',r.n-m.spawn,'전투에 나오지 못했어. 선발이 가능한 등급이면 선발 덱을, 영웅이라면 소환을 돕는 덱을 먼저 비교해 봐.',''],
    ['첫 행동 전 사망',m.early,'첫 행동 전에 쓰러졌어. 체력을 약 10% 올리거나 보호막 파티에 넣고 첫 행동 전 사망이 줄어드는지 확인해 봐.','hp'],
    ['출전 후 행동 없음',m.spawn-m.early-m.acted,'등장했지만 행동 전에 전투가 끝났어. 속도를 5 올려 첫 행동 시점이 앞당겨지는지 확인해 봐.','spd'],
  ];
}
function diagnosis(r,id){
  const magic=!!E.SPELL[id],m=r.all;
  const gaps=signals(r,magic).sort((a,b)=>b[1]-a[1]);
  if(!magic && m.actions && m.blocked/m.actions>=.3 && m.acted>gaps[0][1]){
    return ['스킬 잉크 부족',m.blocked+' / '+m.actions+'행동','잉크가 모자라 스킬을 선택하지 못했어. 스킬 비용을 1 줄인 뒤 스킬 횟수와 편성 승률이 함께 오르는지 확인해 봐.','skill.ink'];
  }
  if(gaps[0][1]>0 && gaps[0][1]>=r.n*.15){
    const [label,v,why,key]=gaps[0]; return [label,v+' / '+r.n+'판',why,key];
  }
  if(!magic && m.acted && m.ultGame/m.acted<.3 && AT.has('c.'+id+'.ultMax'))
    return ['궁극기 도달 부족',m.ultGame+' / '+m.acted+'판 사용','행동한 판 중 궁극기를 사용한 비율이 30% 미만이야. 게이지 상한을 5 낮춰 사용 빈도와 승률 변화를 함께 확인해 봐.','ultMax'];
  return ['뚜렷한 병목 없음',r.n+'판', '현재 지표만으로 한 가지 원인을 고르기 어려워. 같은 상대를 고정하고 효과 수치 하나만 바꿔 다시 비교해 봐.',''];
}
const stat=(key,value,sub)=>'<div><small>'+key+'</small><strong>'+value+'</strong><small>'+sub+'</small></div>';
function compareEvidence(r,magic){
  const rows=magic?[['손패 기회','seen'],['비용 충족','afford'],['사용 가능','legal'],['실제 사용','played'],['사용 횟수','casts',1]]:
    [['출전','spawn'],['첫 행동 전 사망','early'],['행동 횟수','actions',1],['스킬 횟수','skill',1],['잉크 부족 행동','blocked',1],['궁극기 사용','ultGame']];
  rows.push(['적 체력 피해','damage',1],['아군 회복','heal',1],['방어막 부여','shield',1],['적 격파','breaks',1]);
  if('killHeal' in r.all)rows.push(['적 사망으로 늘어난 최대 체력 (회복에 포함)','killHeal',1]);
  return gridTable(['관찰 지표','전체 '+r.n+'판','승리 '+r.wN+'판','패배 '+r.lN+'판'],
    rows.map(([label,key,num])=>'<tr><td>'+label+(num?' / 판':'')+'</td>'+[[r.all,r.n],[r.wins,r.wN],[r.loss,r.lN]].map(([row,n])=>'<td>'+(num?avg:pct)(row[key]||0,n)+'</td>').join('')+'</tr>').join(''));
}
function profile(r,magic){
  const m=r.all;
  return magic?'손패 기회 '+pct(m.seen,r.n)+' · 사용 가능 '+pct(m.legal,r.n)+' · 사용 '+pct(m.played,r.n):
    '출전 '+pct(m.spawn,r.n)+' · 행동 '+avg(m.actions,r.n)+'회 · 스킬 '+avg(m.skill,r.n)+'회 · 궁극기 '+pct(m.ultGame,r.n);
}
function roleReport(r,id,other,two){
  const magic=!!E.SPELL[id],m=r.all,b=r.replacement, name=esc(targetName(id)),alt=esc(targetName(other));
  const roles=[
    ['teamHeal','회복','회복을 맡을 아군을 유지한 편성으로 시험해 봐.'],
    ['teamShield','방어막','전열에 보호막을 줄 수 있는 인물을 남겨 봐.'],
    ['teamDamage','적 체력 피해','주력 공격수를 남긴 채 다른 자리에 넣어 봐.'],
    ['teamBreak','격파','상대 약점을 공략할 속성이 빠졌는지 확인해 봐.'],
    ['teamActs','행동 횟수','가속·지연 카드와 생존 수단을 비교해 봐.']
  ];
  const score=k=>(m[k]-b[k])/Math.max(m[k],b[k],r.n);
  const dir=lift(r)<0?-1:1;
  const [key,role,hint]=roles.slice().sort(([k],[l])=>dir*(score(l)-score(k)))[0];
  const gap=dir*score(key)>.1 && lift(r)!==0;
  let msg=gap?name+' 편성에서 파티 전체의 판당 '+role+' 지표가 '+avg(m[key],r.n)+'로, '+alt+' 편성의 '+avg(b[key],r.n)+'보다 '+(dir>0?'높았어.':'낮았어. '+hint):'교체 후 승률 방향과 일치하는 큰 지표 차이가 없어. 상대를 고정하고 표본을 늘려 봐.';
  if(gap && dir<0 && key==='teamHeal' && b.heal>m.heal)msg+=' '+alt+' 본인의 행동 중 발생한 회복만 판당 '+avg(b.heal,r.n)+'이야.';
  const extra=magic?[['played','마법 사용률',1],['casts','마법 사용 횟수']]:[['spawn','출전율',1],['skill','스킬 횟수'],['ult','궁극기 횟수']];
  return '<p><strong>교체 후 달라진 역할</strong>　'+msg+'</p>'+
    gridTable(['판당 지표',name,alt,...(two?['변경 전 '+name]:[])],[...roles,...extra].map(([k,label,isRate])=>'<tr><td>'+label+'</td>'+[m,b,...(two?[r.prior]:[])].map(data=>'<td>'+(isRate===1?pct:avg)(data[k],r.n)+'</td>').join('')+'</tr>').join(''))+
    '<p class="note">위 5개는 우리 팀의 행동 중 발생한 합계입니다. 아수라의 특성 회복은 행동 순서와 관계없이 포함합니다. 오래 버틴 파티는 누적량도 커질 수 있습니다. 나머지는 해당 카드만 셉니다.</p>';
}
function detail(R){
  const id=R.config.focus,magic=!!E.SPELL[id], r=R.total,m=r.all, two=R.config.patches.length===2;
  const parties=entries(R.parties,lift), [best,worst]=[parties[0],parties.at(-1)];
  const [problem,how,advice,key]=diagnosis(r,id);
  const follow=R.suggestion && !isStale(R) ? esc(R.suggestion) : R.probe && r.w-r.prev<.02*r.n ? '이번 변경으로 승률이 뚜렷하게 오르지 않았어. 파티별로 교체하면서 잃은 역할이 있는지 먼저 확인해 봐.' : advice;

  const nm=esc(targetName(id));
  const testN=R.tests.length;
  const label=k=>esc(R.tests[k].main.name);
  let h='<div class="lab-stats">'+stat('편성 승률',pct(r.w,r.n),r.w+'승 '+r.lN+'패 '+r.draws+'무')+
    stat('교체 효과',delta(lift(r)),'대체 편성 '+pct(r.other,r.n))+
    (magic?stat('실제 사용률',pct(m.played,r.n),'사용한 판 승률 '+pct(r.wins.played||0,m.played)):stat('출전율',pct(m.spawn,r.n),'판당 행동 '+avg(m.actions,r.n)+'회'))+
    (two?stat(R.ref+' 대비',delta(100*(r.w-r.prev)/r.n),'변경 전 '+pct(r.prev,r.n)):stat('평균 길이',avg(r.rounds,r.n)+'R','조건당 2회 대전'))+'</div>';
  h+='<section class="card lab-insight"><h3>'+nm+' · 가장 먼저 확인할 지점</h3><b>'+problem+' <span>'+how+'</span></b><p>'+follow+'</p>';
  const fieldKey=(magic?'s.':'c.')+id+'.'+key, b=key&&AT.get(fieldKey);
  if(b&&!R.probe&&!SIM.run && !isStale(R) && lift(r)<=0){
    const v=show(b), next=key==='hp'?Math.ceil(v*1.1):key==='spd'?v+5:key==='ultMax'?v-5:v-1;
    if(next>=b.min && next<=b.max)h+='<button class="lab-link" data-probe="'+fieldKey+'" data-val="'+next+'">'+b.label+' '+v+' → '+next+' 변경안 시험</button> <small class="mute">현재 초안과 비교 · 자동 저장 안 함</small>';
  }
  if(parties.length>1){
    const a=best[1],z=worst[1];
    if(lift(a)!==lift(z)){
      h+='<p>교체 효과가 가장 큰 <b>'+label(best[0])+'</b>('+delta(lift(a))+')와 가장 작은 <b>'+label(worst[0])+'</b>('+delta(lift(z))+')의 차이를 보면, ';
      const metrics=magic?[['손패 기회','seen'],['사용 가능 비율','legal'],['실제 사용률','played']]:[['출전율','spawn'],['한 번 이상 행동한 비율','acted'],['궁극기 사용률','ultGame'],['첫 행동 전 사망률','early'],['스킬 사용률','skillGame']];
      const [name,k]=metrics.sort(([,u],[,v])=>Math.abs(a.all[v]/a.n-z.all[v]/z.n)-Math.abs(a.all[u]/a.n-z.all[u]/z.n))[0];
      h+=Math.abs(a.all[k]/a.n-z.all[k]/z.n)>.001?name+'이 각각 '+pct(a.all[k],a.n)+'와 '+pct(z.all[k],z.n)+'야.':'측정한 발동 비율은 같아.';
      h+=' 교체 대상과 나머지 카드도 함께 확인해 봐.</p>';
    }
  }
  h+='<p class="note">승패와 함께 나타난 현상이야. 전투 길이, 상대 구성, AI 판단에 따라 달라질 수 있어. 수치 변경은 같은 조건에서 재시험한 뒤 결정해.</p></section>';
  if(two){
    const key=magic?'casts':'skill',diff=r.w-r.prev;
    const comment=Math.abs(diff)/r.n<.02?'승률 변화가 2%p 미만이어서 이 조정만으로 개선됐다고 보기 어려워.':diff<0?'승률이 낮아졌어. 다른 수치나 파티 변경을 먼저 시험해 봐.':'승률이 올랐어. 시드를 바꿔 같은 경향이 반복되는지 확인해 봐.';
    h+='<section class="card"><h3>수치 변경 전후</h3>판당 '+(magic?'마법':'스킬')+' 사용 '+avg(r.prior[key],r.n)+' → '+avg(m[key],r.n)+'회 · 승률 '+pct(r.prev,r.n)+' → '+pct(r.w,r.n)+'<p>'+comment+'</p></section>';
  }
  if(R.probe)h='<section class="card"><h3>변경안 시험 · '+esc(R.probe)+'</h3>원래 초안 '+pct(r.prev,r.n)+' → 변경안 '+pct(r.w,r.n)+' ('+delta(100*(r.w-r.prev)/r.n)+') <b>· 초안은 그대로</b></section>'+h;
  h+='<section class="card"><h3>파티별 교체 결과</h3><p class="note">같은 파티에서 한 자리만 대체했을 때와 비교합니다. 아래에서 파티를 펼치면 실제 구성과 승패별 지표가 나옵니다.</p>';
  for(const [k,x] of parties){
    const t=R.tests[k], [title,num,why]=diagnosis(x,id);
    h+='<details class="lab-party"><summary><span>'+label(k)+'<small>'+esc(targetName(t.other))+' 대신 '+nm+' · '+(magic?'마법 1장':t.at<3?'선발':'후보')+' · '+x.n+'판</small></span>'+
      '<span>'+pct(x.w,x.n)+'<small>대체 '+pct(x.other,x.n)+'</small></span><strong class="'+(lift(x)>0?'plus':lift(x)<0?'minus':'')+'">'+delta(lift(x))+'</strong>'+verdict(x,testN)+'</summary>'+
      '<div class="lab-body"><b>'+title+' · '+num+'</b><p>'+why+'</p><p>'+profile(x,magic)+' · 판당 체력 피해 '+avg(x.all.damage,x.n)+'</p>'+
      '<p>선발　'+t.main.chars.slice(0,3).map(targetName).join(' · ')+'<br>후보　'+t.main.chars.slice(3).map(targetName).join(' · ')+'<br>마법　'+t.main.spells.map(targetName).join(' · ')+'</p>'+
      '<p>승리로 바뀜 '+x.up+'판 · 승리를 놓침 '+x.down+'판'+(two?' · '+R.ref+' 대비 '+delta(100*(x.w-x.prev)/x.n):'')+'</p>'+roleReport(x,id,t.other,two)+compareEvidence(x,magic)+'</div></details>';
  }
  h+='</section><div class="lab-pair"><section class="card"><h3>승패별 전투 기록</h3>'+compareEvidence(r,magic)+
    '<p class="note">피해·회복·방어막·격파는 선택한 인물의 행동 또는 카드 사용 중 발생한 사건입니다. 아수라의 특성 회복은 누가 적을 처치하든 아수라에게 기록합니다. 지연 효과와 후속 행동은 별도로 귀속하지 않습니다.</p></section>';
  const match=[...entries(R.order),...entries(R.enemies)];
  h+='<section class="card"><h3>선후공과 상대 파티</h3>'+gridTable(['조건','판 수','편성 승률','교체 효과'],match.map(([k,x])=>'<tr><td>'+esc(k)+'</td><td>'+x.n+'</td><td>'+pct(x.w,x.n)+'</td><td>'+delta(lift(x))+'</td></tr>').join(''))+
    '<p class="note">상대별 결과는 시험 파티를 합산합니다. 표본이 작은 상대는 상대 덱을 고정해 재시험하세요.</p></section></div>';
  return h+'<details class="card"><summary>수치 해석과 시험 방식</summary><p>승률은 무승부를 포함한 전체 판 중 승리 비율입니다. 같은 상대·난수 시드·선후공으로 대전하며, 다른 행동을 고르면 이후 난수 소비가 달라질 수 있습니다. 파티별로 승리 여부가 달라진 쌍에 양측 부호 검정을 적용합니다. 40판 미만은 표본 부족, 그 이상은 유의수준 5%를 파티 수로 나눠 판정합니다. 승률 순위는 인과관계를 증명하지 않습니다.</p><p>마법은 한 장만 넣고 비교합니다. 동일 카드가 이미 두 장이면 공통 슬롯을 다른 카드로 채웁니다. 후공 보너스 불씨도 사용 통계에 포함됩니다. 손패 기회는 작가가 카드를 선택하는 시점에만 셉니다. 가장 큰 미사용 구간 또는 미출전·행동 실패가 15% 이상이면 점검 대상으로 표시합니다.</p></details>';
}
const isStale=R=>R.snapshot!==JSON.stringify([draft,pub.data]);
function simRows(){
  const R=SIM.res;
  if(!R)return '';
  return (R.example?'<div class="card"><b>아수라 처치 효과 추가 전 기록 · '+esc(targetName(R.config.focus))+' 600조건</b>'+(R.followUp?'<p>'+esc(R.followUp)+'</p>':'')+'</div>':'')+
    (isStale(R)?'<p class="lab-warn">이전 수치로 얻은 결과입니다. 다시 시험해 주세요.</p>':'')+
    (R.bad?'<p class="lab-warn">제외한 조건 '+R.bad+'개 · '+esc(R.error)+'</p>':'')+
    (R.n?'<p class="note">'+(SIM.run?'진행 중':R.done<R.config.n?'중간 결과':'완료')+' · 유효 조건 '+R.n+'개 · 시드 '+R.config.seed+' · 평균 '+avg(R.rounds,R.n)+'라운드</p>'+(R.config.focus?detail(R):overview(R)):'');
}

const DECK_TRIAL = {"games":320,"results":{"bulwark":[81,88,0],"breaker":[61,82,0],"siege":[75,85,0],"spirit":[56,59,0],"gale":[64,76,0],"shadow":[88,83,0],"deadeye":[68,80,0],"blight":[65,64,0],"dragon":[74,76,0],"petal":[85,90,0],"riposte":[76,98,1],"storm":[62,73,0],"cavalry":[70,89,0],"puppet":[85,82,0],"spellblade":[60,76,0],"fogblade":[71,73,0],"fortress":[74,69,0],"thunder":[75,78,0],"frostlock":[93,83,0],"bloodmoon":[87,102,0],"inkflood":[67,67,0],"inferno":[81,74,0],"circus":[72,81,0],"legion":[72,67,0],"mirrorwall":[67,73,0],"forge":[88,86,0],"necro":[75,73,0],"casino":[67,61,0],"oracle":[80,68,0],"roundtable":[85,83,1],"asuraroad":[74,90,0],"gravethrone":[70,81,0],"sixblades":[75,82,0],"martyr":[67,73,0],"graildragon":[81,85,0],"vanguard":[67,91,0],"highroller":[70,84,0],"twinfate":[71,79,0],"soulbarrage":[65,76,0],"shackle":[71,90,0],"countdown":[70,82,0],"unison":[73,85,0],"thunderlaw":[82,82,0],"echochamber":[79,85,0],"clockwork":[79,95,0],"quickmint":[74,64,0],"alleyshot":[69,63,0],"frostfang":[86,94,0],"bloodoath":[71,69,0],"daybreak":[86,86,0],"watchtower":[91,95,0],"ransom":[87,100,0],"echoart":[76,90,0],"belltower":[81,86,0],"vigil":[64,57,0],"firstsnow":[78,106,0],"reprise":[84,85,0],"finale":[80,80,0],"cadence":[91,89,0],"pursuit":[74,98,0],"crimson":[81,75,0],"winterink":[88,88,0],"thaw":[74,71,0],"crescendo":[88,90,0],"seedstorm":[79,78,0],"crossfire":[76,83,0],"sundial":[62,57,0],"chainmail":[93,82,0],"winding":[43,36,0],"lastvigil":[60,63,0],"redvow":[59,44,0],"firstlight":[94,91,0],"overture":[106,107,0],"lastbell":[98,96,0],"sixshot":[89,91,0],"tidal":[88,94,0],"vault":[110,125,0],"sunrise":[87,93,0],"soliloquy":[107,97,0],"redmoon":[127,125,0],"titan":[97,96,0]}};
function deckArchive() {
  const n = DECK_TRIAL.games;
  const pct = wins => (100 * wins / n).toFixed(1) + '%';
  const rows = E.AI_DECKS.filter(d => DECK_TRIAL.results[d.id]).map(d => {
    const [first, second, draws] = DECK_TRIAL.results[d.id];
    return { d, first, second, draws, wins: first + second };
  }).sort((a,b) => b.wins - a.wins);
  return `<details class="card" style="margin:12px 0">
    <summary style="cursor:pointer;font-weight:700">v78 · 추천 덱 ${rows.length}개 전체 대전 승률 (${(n * rows.length / 2).toLocaleString('ko-KR')}판)</summary>
    <p class="note">기본 수치로 각 덱이 나머지 ${rows.length - 1}개 덱과 선공 2판, 후공 2판씩 총 ${n}판을 치렀습니다. 편집 중인 수치나 새 시험 결과는 이 표에 반영되지 않습니다.</p>
    <div class="tbl" style="max-height:55vh;overflow:auto"><table><thead><tr><th>추천 덱</th><th>유형</th><th>승</th><th>패</th><th>무</th><th>전체 승률</th><th>선공</th><th>후공</th></tr></thead><tbody>
    ${rows.map(({d,first,second,draws,wins}) => `<tr><td>${esc(d.name)}</td><td>${esc(d.kind)}</td><td>${wins}</td><td>${n-wins-draws}</td><td>${draws}</td><td>${pct(wins)}</td><td>${pct(first*2)}</td><td>${pct(second*2)}</td></tr>`).join('')}
    </tbody></table></div></details>`;
}

const options=(xs,value)=>xs.map(([id,label])=>'<option value="'+id+'"'+(String(id)===String(value)?' selected':'')+'>'+esc(label)+'</option>').join('');
function labFields(id){
  const spell=!!E.SPELL[id], prefix=(spell?'s.':'c.')+id+'.';
  const list=ITEMS.filter(b=>b.path.startsWith(prefix));
  if(spell)list.push(...(SPELL_RULES[id]||[]).map(k=>AT.get(k)).filter(Boolean));
  else list.push(...rulesFor(E.CHAR[id]));
  if(id==='engineer')list.push(...ITEMS.filter(b=>b.path.startsWith('c.turret.')));
  const groups={};
  for(const b of new Set(list)){
    const name=b.path.startsWith('c.turret.')?'터렛 · '+b.sec:b.path.startsWith('r.')?'공통 규칙 · 다른 카드도 변경':b.sec||'카드 효과';
    (groups[name] ||= []).push(b);
  }
  return Object.entries(groups).map(([name,items])=>'<h4>'+esc(name)+'</h4>'+fields(items)).join('');
}
function simulate(){
  const {focus,run,n,party,alt,enemy,mode,seed,res}=SIM;
  const magic=!!E.SPELL[focus], id=focus, name=id?targetName(id):'전체';
  const list=magic?E.SPELLS:testHeroes;
  const choices=items=>items.map(x=>[x.id,x.name+' · '+(x.cat||x.job||'')]);
  const decks=E.AI_DECKS.map(d=>[d.id,d.name+' · '+d.kind]);
  const pick=(k,title,choices,v)=>'<label>'+title+'<select id="lab-'+k+'" data-lab="'+k+'">'+options(choices,v)+'</select></label>';
  const controls=focus?
    pick('party','우리 파티',[['','추천 6개 비교'],...decks],party)+
    pick('alt','교체 대상',[['','파티별 자동 선택'],...choices(list.filter(x=>x.id!==id))],alt)+
    pick('enemy','상대 파티',[['','추천 덱 무작위'],...decks],enemy):
    pick('mode','편성 방식',[['random','전체 인물 + 무작위 마법'],['decks','추천 덱끼리']],mode);
  let preview='',invalid='';
  if(id){
    try {
      const ts=window.balanceParties(SIM);
      preview=ts.map(t=>'<div><b>'+esc(t.main.name)+'</b> · '+esc(targetName(t.other))+' 대신 '+esc(name)+' ('+(magic?'마법':t.at<3?'선발':'후보')+')<small>'+t.main.chars.map(targetName).join(' · ')+'</small></div>').join('');
    }catch(e){invalid=e.message;}
  }
  const diff=diffs().length;
  const count=1+Number(!!focus)+Number(!!diff);
  const featured = new Set(E.ADV_STAGES.map(st => st.face).filter(Boolean));
  const heroChoices=[...testHeroes].sort((a,b)=>Number(featured.has(b.id))-Number(featured.has(a.id)));
  return '<div class="lab"><section class="card lab-controls"><div class="tools"><h2>밸런스 시뮬레이션</h2>'+
    tag(diff?'초안 '+diff+'곳 변경':ready?'게시 수치':'기본 수치')+
    '<span class="sp"></span><button data-focus="" class="'+(!id?'on':'')+'">전체</button><button data-focus="'+(id&&!magic?id:heroId&& !E.CHAR[heroId].summon?heroId:'conductor')+'" class="'+(id&&!magic?'on':'')+'">인물</button><button data-focus="'+(magic?id:spellId)+'" class="'+(magic?'on':'')+'">마법</button></div>'+
    '<fieldset '+(run?'disabled':'')+'><div class="lab-form"><label>시험 대상<select id="lab-focus" data-lab="focus"><option value="">전체 편성</option><optgroup label="인물">'+options(choices(heroChoices),id)+'</optgroup><optgroup label="마법">'+options(choices(E.SPELLS),id)+'</optgroup></select></label>'+controls+'</div>'+
    (id?'<details id="lab-edit" '+(SIM.expand?'open':'')+'><summary>'+esc(name)+' 수치 조절 · '+(magic?'잉크와 효과':'능력치와 스킬')+'</summary>'+labFields(id)+'</details>':'')+
    (preview?'<details class="lab-preview"><summary>시험 파티와 교체 대상 미리 보기</summary><div>'+preview+'</div></details>':'')+
    '<div class="lab-inputs">'+pick('n','조건 수',[12,60,300,600,1000,4000].map(v=>[v,v+'개']),n)+
    '<label>시드<input id="lab-seed" type="number" data-lab="seed" step="1" min="1" max="99999999" value="'+seed+'"></label>'+
    '<p class="note">총 '+(n*count).toLocaleString()+'판 예정'+(id&&!party?' · 파티당 약 '+Math.floor(n/6)+'개 조건':'')+'<br>같은 시드는 같은 대진을 재현합니다.</p></div></fieldset>'+
    (invalid||SIM.error?'<p role="alert" class="lab-warn">'+esc(invalid||SIM.error)+'</p>':'')+
    '<div class="lab-run"><div class="note" aria-live="polite" id="sim-n">'+(run?progress(res):id?'대상 편성과 교체 편성을 같은 조건에서 비교합니다.':'전체 결과에서 이름을 누르면 파티별 시험이 열립니다.')+'</div>'+
    (run?'<button id="sim-stop">중단</button>':'<button id="sim-go" class="gold" '+(invalid?'disabled':'')+'>시험 시작</button>')+'</div>'+
    (run?'<div class="prog"><i style="width:'+(100*res.done/run)+'%"></i></div>':'')+'</section>'+
    (window.labExamples && !run?'<div class="tools"><strong>결과 바로 보기</strong><button data-example="conductor">아리아 600조건</button><button data-example="fireball">화염구 600조건</button></div>':'')+
    '<div id="sim-res">'+simRows()+'</div>'+
    (!res?'<section class="card lab-intro"><h3>무엇을 비교할까요?</h3><p>인물은 출전과 생존, 스킬·궁극기 사용을 추적합니다. 마법은 손패에 들어온 뒤 잉크가 부족했는지, 대상이 없었는지, AI가 다른 행동을 택했는지 구분합니다.</p><p>값을 바꾸면 변경 전후 대전도 추가합니다. 전투는 게임의 빠른 AI로 진행하며 편집한 값은 게시 전까지 실전에 적용되지 않습니다.</p><div class="tools">'+['asura','conductor','engineer','cutpurse','heimdall','lumi','orthros','morgana','fireball'].map(k=>'<button data-focus="'+k+'">'+targetName(k)+'</button>').join('')+'</div></section>':'')+
    deckArchive()+'</div>';
}

/* ---------- 게시 기록 ---------- */
let log = null;
const when = t => { const d = new Date(t); return `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function pubLog() {
  if (!log) { readLog(); return '<p class="note">불러오는 중</p>'; }
  const row = (p, i) => `<div class="log"><div class="m"><b>${esc(p.note || '메모 없음')}</b><small>${p.at ? when(p.at) : '게임 파일에 적힌 값'} · 처음 값에서 ${Object.keys(p.data).length}곳 바뀜</small></div>${p.at === pub.at ? '<span class="tag">게시 중</span>' : ''}<button data-log="${i}">불러오기</button></div>`;
  return `<section class="card"><h3>게시 기록</h3>${log.map(row).join('')}${row({ at: 0, note: '처음 값', data: {} }, -1)}<p class="note">불러오기를 누르면 편집 화면에 그때 수치가 들어옵니다. 게시를 눌러야 게임에 적용됩니다.</p></section>`;
}
async function readLog() {
  try { const r = await fetch(`${FB.databaseURL}/balance/log.json`, { cache: 'no-store' }), o = r.ok ? await r.json() : null; log = Object.values(o || {}).map(x => ({ at: x.at, note: x.note || '', data: JSON.parse(x.data) })).sort((a, b) => b.at - a.at); } catch (e) { log = []; toast('게시 기록을 불러오지 못했습니다'); }
  if (tab === 'log') draw();
}

/* ---------- 화면 ---------- */
const TABS = { hero: ['인물', heroes], table: ['한눈에 표', table], spell: ['마법', spells], rule: ['공통 규칙', rules], adv: ['모험', adventure], sim: ['시뮬레이션', simulate], log: ['게시 기록', pubLog] };
let tab = 'hero', drawing = false;
function draw() {
  if(tab==='sim' && $('#lab-edit'))SIM.expand=$('#lab-edit').open;
  const f = document.activeElement, keep = f && f.dataset && f.dataset.p ? f.dataset.p : f && f.id === 'find' ? '#find' : null, scr = [...document.querySelectorAll('.items,.tbl')].map(x => [x.scrollTop, x.scrollLeft]), y = scrollY;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
  drawing = true; if (f && f !== document.body) f.blur(); // 지우는 칸에서 나오는 change 는 무시한다
  $('#view').innerHTML = TABS[tab][1](); drawing = false;
  document.querySelectorAll('.items,.tbl').forEach((x, i) => { if (scr[i]) [x.scrollTop, x.scrollLeft] = scr[i]; }); scrollTo(0, y);
  if (keep) { const el = keep === '#find' ? $('#find') : $(`input[data-p="${CSS.escape(keep)}"],select[data-p="${CSS.escape(keep)}"]`); if (el) { el.focus(); if (keep === '#find') el.setSelectionRange(99, 99); } }
  if(tab==='sim')$('#tabs .on')?.scrollIntoView({block:'nearest',inline:'nearest'});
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
function openTab(t) { if(!TABS[t])return; tab = t; editing = null; $('#view').innerHTML = ''; scrollTo(0, 0); window.history.replaceState(null, '', '#' + tab); draw(); }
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
  else if (d.example && window.labExamples?.[d.example]) {
    const R=structuredClone(window.labExamples[d.example]);
    R.tests=window.balanceParties(R.config);
    clearTrial();
    const {focus,party,alt,enemy,mode,n,seed}=R.config;
    Object.assign(SIM,{focus,party,alt,enemy,mode,n,seed,res:R,expand:false});
    openTab('sim');
  }
  else if ('focus' in d) simFocus(d.focus);
  else if (d.probe) {
    const field=AT.get(d.probe), patch={...draft};
    put(patch,field,+d.val);
    simStart({patch,title:field.label+' '+show(field)+' → '+d.val});
  }
  else if (d.log) { setDraft(+d.log < 0 ? {} : { ...log[+d.log].data }); toast('불러왔습니다. 게시를 눌러야 게임에 적용됩니다'); draw(); }
  else if ('close' in d) $('#drawer').classList.remove('on');
  else if (b.id === 'bk-go') { const x = { ...draft }; let n = 0; HEROES.filter(c => !c.summon && WHO[bulk.who][1](c)).forEach(c => { const it = AT.get(`c.${c.id}.${bulk.col}`); if (it) { put(x, it, it.f === 'pct' ? round(show(it) * (1 + bulk.pct / 100), 10) : Math.round(show(it) * (1 + bulk.pct / 100))); n++; } }); setDraft(x); toast(`${n}명에게 적용했습니다`); draw(); }
  else if (b.id === 'sim-go') simStart(); else if (b.id === 'sim-stop') { simStop(); SIM.run = 0; draw(); }
  else if (b.id === 'undo') stepBack();
  else if (b.id === 'changes' || b.id === 'publish') { $('#drawer').classList.add('on'); drawer(); if (b.id === 'publish') $('#memo').focus(); }
  else if (b.id === 'try') { save('tl_balance_draft', draft); open('../index.html?balance=test', 'storybreaker-test'); }
  else if (b.id === 'go-pub') publish();
});
document.addEventListener('change', e => {
  if (drawing) return; const x = e.target, p = x.dataset.p;
  if (x.dataset.lab) {
    const k=x.dataset.lab;
    if (k==='focus')return simFocus(x.value);
    clearTrial(); SIM[k]=k==='seed'?Math.min(99999999,Math.max(1,Math.trunc(+x.value)||1)):k==='n'?+x.value:x.value;
    draw();return;
  }
  if (p) { const b = AT.get(p), d = { ...draft }; put(d, b, b.f === 'el' ? x.value : x.value === '' ? NaN : +x.value); setDraft(d); draw(); }
  else if (x.id === 'kw') { kwId = x.value; editing = null; draw(); }
  else if (x.id === 'bk-who') bulk.who = x.value; else if (x.id === 'bk-col') bulk.col = x.value; else if (x.id === 'bk-pct') bulk.pct = +x.value || 0;
});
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
  if(window.offlineLab)return;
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
  if(window.offlineLab)return;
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
  const saved = load('tl_balance_draft', null), base = load('tl_balance_base', 0);
  if(window.offlineLab)delete TABS.log;
  if (TABS[location.hash.slice(1)]) tab = location.hash.slice(1);
  draft = E.applyBalance(saved || {});
  if(window.offlineLab){
    tab = TABS[location.hash.slice(1)] ? tab : 'sim';
    $('#try').hidden=true; $('#publish').hidden=true;
    draw(); return;
  }
  draw();
  try {
    const r = await fetch(`${FB.databaseURL}/balance/current.json`, { cache: 'no-store' }), x = r.ok ? await r.json() : null;
    const now = x ? { at: x.at, note: x.note || '', data: JSON.parse(x.data) } : pub;
    if (!saved && !undo.length) draft = E.applyBalance(now.data);
    setPub(now); ready = true;
    if (saved && now.at && now.at !== base && diffs().length) { notice(`<span>그사이 다른 곳에서 새로 게시했습니다 (${when(now.at)}). 지금 편집하던 값은 그대로 두었습니다.</span><button id="take">새로 게시된 값으로 바꾸기</button><button class="plain" id="keep">그대로 두기</button>`); $('#take').onclick = () => { setDraft({ ...now.data }); notice(''); draw(); }; $('#keep').onclick = () => { save('tl_balance_base', now.at); notice(''); }; }
  } catch (e) { notice('<span>게시 중인 수치를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</span><button id="again">다시 시도</button>'); $('#again').onclick = () => location.reload(); }
  draw();
}
start();

})();
