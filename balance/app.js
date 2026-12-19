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
const CARD_ART = {"knight":"art/knight.webp","rogue":"art/rogue.webp","mage":"art/mage.webp","monk":"art/monk.webp","warrior":"art/warrior.webp","archer":"art/archer.webp","priest":"art/priest.webp","bard":"art/bard.webp","alchemist":"art/alchemist.webp","lancer":"art/lancer.webp","scribe":"art/scribe.webp","pyro":"art/pyro.webp","wind":"art/wind.webp","duelist":"art/duelist.webp","bladedancer":"art/bladedancer.webp","paladin":"art/paladin.webp","bannerman":"art/bannerman.webp","vampire":"art/vampire.webp","cavalry":"art/cavalry.webp","hussar":"art/hussar.webp","blacksmith":"art/blacksmith.webp","miko":"art/miko.webp","hexer":"art/hexer.webp","marshal":"art/marshal.webp","astrologer":"art/astrologer.webp","dummy":"art/dummy.webp","skeleton":"art/skeleton.webp","assassin":"art/assassin.jpg","yukionna":"art/yukionna.webp","druid":"art/druid.webp","sniper":"art/sniper.webp","ninja":"art/ninja.webp","berserker":"art/berserker.webp","puppeteer":"art/puppeteer.webp","spiritcaller":"art/spiritcaller.webp","chrono":"art/chrono.webp","necromancer":"art/necromancer.webp","gambler":"art/gambler.webp","grail":"art/grail.webp","mimic":"art/mimic.webp","stormgod":"art/stormgod.webp","dragoon":"art/dragoon.webp","bladesaint":"art/bladesaint.webp","spellblade":"art/spellblade.webp","prophet":"art/prophet.webp","asura":"art/asura.webp","timestop":"art/timestop.webp","cleanrain":"art/cleanrain.webp","blink":"art/blink.webp","rewrite":"art/rewrite.webp","cinders":"art/cinders.webp","renewal":"art/renewal.webp","barrier":"art/barrier.webp","cheer":"art/cheer.webp","clearSky":"art/clearSky.webp","chain":"art/chain.webp","execute":"art/execute.webp","meteor":"art/meteor.webp","gale":"art/gale.webp","swift":"art/swift.webp","expose":"art/expose.webp","inspire":"art/inspire.webp","revelation":"art/revelation.webp","keeneye":"art/keeneye.webp","fog":"art/fog.webp","fieldFog":"art/fieldFog.webp","fieldStorm":"art/fieldStorm.webp","fieldBlaze":"art/fieldBlaze.webp","fieldForest":"art/fieldForest.webp","fieldBlizzard":"art/fieldBlizzard.webp","fieldMoon":"art/fieldMoon.webp","imbue":"art/imbue.webp","press":"art/press.webp","shatter":"art/shatter.webp","revive":"art/revive.webp","awaken":"art/awaken.webp","echo":"art/echo.webp","assault":"art/assault.webp","fieldSwap":"art/fieldSwap.webp","strategist":"art/strategist.webp","acrobat":"art/acrobat.webp","catapult":"art/catapult.webp","storm":"art/storm.webp","inkpot":"art/inkpot.webp","ward":"art/ward.webp","ember":"art/ember.webp","fireball":"art/fireball.webp","heallight":"art/heallight.webp","haste":"art/haste.webp","delay":"art/delay.webp","manuscript":"art/manuscript.webp","double":"art/double.webp","royalty":"art/royalty.webp","invite":"art/invite.webp","scarecrow":"art/scarecrow.webp","bomb":"art/bomb.webp","warcry":"art/warcry.webp","whet":"art/whet.webp","silence":"art/silence.webp","mirror":"art/mirror.webp","recall":"art/recall.webp","shove":"art/shove.webp","siphon":"art/siphon.webp","taunt":"art/taunt.webp","fieldBreak":"art/fieldBreak.webp","wall":"art/wall.webp","aim":"art/aim.webp","swap":"art/swap.webp","ghostwrite":"art/ghostwrite.webp","weaken":"art/weaken.webp","lumi":"art/lumi.jpg","orthros":"art/orthros.jpg","morgana":"art/morgana.jpg","engineer":"art/engineer.jpg","cutpurse":"art/cutpurse.jpg","conductor":"art/conductor.jpg","heimdall":"art/heimdall.jpg","iceTag":"art/iceTag.jpg","bubble":"art/bubble.jpg","turret":"art/turret.jpg"};
const ART_CENTER = {"assassin":[0.51,0.27],"yukionna":[0.44,0.28],"druid":[0.6,0.3],"sniper":[0.4,0.44],"chrono":[0.43,0.29],"necromancer":[0.49,0.28],"gambler":[0.56,0.28],"grail":[0.43,0.24],"mimic":[0.6,0.31],"stormgod":[0.55,0.24],"dragoon":[0.53,0.29],"bladesaint":[0.53,0.27],"spellblade":[0.59,0.24],"prophet":[0.47,0.3],"asura":[0.52,0.32],"knight":[0.57,0.21],"mage":[0.49,0.3],"rogue":[0.5,0.32],"warrior":[0.56,0.32],"archer":[0.51,0.28],"priest":[0.54,0.29],"bard":[0.48,0.29],"monk":[0.4,0.22],"alchemist":[0.4,0.3],"lancer":[0.55,0.3],"scribe":[0.49,0.32],"strategist":[0.45,0.24],"pyro":[0.49,0.28],"storm":[0.45,0.26],"wind":[0.59,0.25],"duelist":[0.58,0.26],"bladedancer":[0.58,0.28],"paladin":[0.51,0.28],"bannerman":[0.55,0.4],"vampire":[0.55,0.32],"cavalry":[0.52,0.25],"hussar":[0.46,0.29],"acrobat":[0.58,0.55],"blacksmith":[0.52,0.21],"catapult":[0.39,0.36],"miko":[0.48,0.28],"hexer":[0.52,0.28],"marshal":[0.54,0.26],"astrologer":[0.47,0.3],"dummy":[0.47,0.36],"skeleton":[0.46,0.32],"ninja":[0.81,0.34],"berserker":[0.61,0.27],"puppeteer":[0.67,0.3],"spiritcaller":[0.41,0.36]};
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
const changedAt = path => (path.startsWith('x.') ? draft[path] !== pub.data[path] : !same(raw(AT.get(path)), PUB.raw.get(path)));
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
  if (!url) return `<span class="face ${cls}" style="display:inline-grid;place-items:center;background:#182239;color:#f3dbab">${label[0]}</span>`;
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
    <div><div class="top">${face(s.id, 'big')}<div><h2>${esc(s.name)}</h2><div class="chips"><span>${s.cat}</span><span>${RAR[s.rar]}</span></div></div></div>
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

/* ---------- 승률 시험 ---------- */
const SIM = { mode: 'random', n: 1000, focus: '', run: 0, done: 0, workers: [], res: null };
function simStop() { SIM.workers.forEach(w => w.terminate()); SIM.workers = []; }
function simStart() {
  simStop(); const n = SIM.n, cores = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)), patches = diffs().length ? [pub.data, draft] : [draft];
  Object.assign(SIM, { run: n, done: 0, bad: 0, two: patches.length > 1, res: { ch: {}, deck: {}, rounds: [0, 0], n: 0 } });
  const add = (o, k, g, won) => { const r = o[k] || (o[k] = { n: 0, w: [0, 0] }); r.n++; won.forEach((x, i) => (r.w[i] += x)); };
  const size = 10; let next = 0; const jobs = w => { if (next >= n) { w.terminate(); SIM.workers = SIM.workers.filter(x => x !== w); if (!SIM.workers.length) { SIM.run = 0; draw(); } return; } w.postMessage({ patches, from: next, to: (next = Math.min(n, next + size)), mode: SIM.focus ? 'random' : SIM.mode, focus: SIM.focus }); };
  for (let k = 0; k < cores; k++) {
    let url = 'sim.js';
    if (location.protocol === 'file:') {
      const source = '(' + window.localBattleEngine + ')(self);(' + window.localBattleWorker + ')();';
      url = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
    }
    const w = new Worker(url);
    if (url !== 'sim.js') URL.revokeObjectURL(url);
    SIM.workers.push(w);
    w.onerror = () => { simStop(); SIM.run = 0; toast('시험을 돌리지 못했습니다. 새로고침한 뒤 다시 해 주세요'); draw(); };
    w.onmessage = ({ data: d }) => {
      if (d.done) return jobs(w);
      SIM.done++; const bar = $('.prog i'); if (bar) { bar.style.width = (SIM.done / n) * 100 + '%'; $('#sim-n').textContent = `${SIM.done} / ${n}판`; }
      if (d.games.some(g => !g)) { SIM.bad++; return; }
      const R = SIM.res; R.n++; d.games.forEach((g, i) => (R.rounds[i] += g.rounds));
      [0, 1].forEach(sd => { const won = d.games.map(g => (g.win < 0 ? 0.5 : g.win === sd ? 1 : 0)); if (!SIM.focus || sd === 0) d.chars[sd].forEach(c => add(R.ch, c, d, won)); if (d.decks[sd]) add(R.deck, d.decks[sd], d, won); });
      if (SIM.done % 50 === 0 && tab === 'sim') simDraw();
    };
    jobs(w);
  }
  draw();
}
function simRows() {
  const R = SIM.res; if (!R || !R.n) return ''; const last = SIM.two ? 1 : 0;
  const err = r => round(98 / Math.sqrt(r.n), 10);
  const row = (html, r) => { const p = r.w[last] / r.n, o = r.w[0] / r.n, d = (p - o) * 100, a = Math.min(0.5, p), z = Math.max(0.5, p), at = x => Math.max(0, Math.min(100, (x - 0.2) / 0.6 * 100)); return `<div class="r">${html}<span class="trk"><i style="left:${at(a)}%;width:${at(z) - at(a)}%;background:${p >= 0.5 ? 'var(--up)' : 'var(--down)'}"></i>${SIM.two ? `<u style="left:${at(o)}%" title="게시 중 ${round(o * 100, 10)}%"></u>` : ''}</span><b>${(p * 100).toFixed(1)}%</b><span class="${!SIM.two || Math.abs(d) < err(r) ? 'mute' : d > 0 ? 'plus' : 'minus'}">${SIM.two ? (d > 0 ? '+' : '') + d.toFixed(1) : r.n + '판'}</span></div>`; };
  const ent = o => Object.entries(o).sort((a, b) => b[1].w[last] / b[1].n - a[1].w[last] / a[1].n);
  const hero = id => `<span class="it">${face(id)}<span class="nm">${esc(E.CHAR[id].name)}<small>${E.CHAR[id].job}</small></span></span>`, ch = SIM.focus ? ent(R.ch).filter(([k]) => k === SIM.focus) : ent(R.ch), some = ch.length ? ch[ch.length >> 1][1] : { n: 1 };
  return `<section class="card"><h3>${SIM.focus ? `승률 — ${esc(NAMES[SIM.focus])} 편성` : '인물별 승률'}</h3><p class="note" style="margin:0 0 8px">${SIM.two ? '맨 오른쪽은 게시 중인 수치보다 얼마나 달라졌는지입니다(%p). ' : ''}우연으로 ±${err(some)}%p쯤은 흔들리고, 그보다 작은 차이는 회색입니다. 평균 ${round(R.rounds[last] / R.n, 10)}라운드${SIM.two ? ` (게시 중 ${round(R.rounds[0] / R.n, 10)})` : ''}.${SIM.bad ? ` 끝내지 못한 판 ${SIM.bad}.` : ''}</p><div class="wr">${ch.map(([k, r]) => row(hero(k), r)).join('')}</div></section>
    ${Object.keys(R.deck).length ? `<section class="card"><h3>AI 덱별 승률</h3><div class="wr">${ent(R.deck).map(([k, r]) => row(`<span style="text-align:left">${esc(k)}<small class="mute"> ${r.n}판</small></span>`, r)).join('')}</div></section>` : ''}`;
}
const simDraw = () => { const x = $('#sim-res'); if (x) x.innerHTML = simRows(); };
const DECK_TRIAL = {"games":268,"results":{"bulwark":[65,71,0],"breaker":[65,67,0],"siege":[72,79,0],"spirit":[52,56,0],"gale":[60,71,0],"shadow":[70,74,0],"deadeye":[47,66,0],"blight":[65,64,0],"dragon":[69,79,0],"petal":[55,61,0],"riposte":[68,73,0],"storm":[58,68,0],"cavalry":[62,69,0],"puppet":[80,85,0],"spellblade":[56,67,0],"fogblade":[50,58,0],"fortress":[66,75,0],"thunder":[58,66,0],"frostlock":[74,77,0],"bloodmoon":[62,70,0],"inkflood":[57,60,0],"inferno":[70,78,0],"circus":[54,60,0],"legion":[71,81,0],"mirrorwall":[55,72,0],"forge":[68,74,0],"necro":[63,71,0],"casino":[52,57,0],"oracle":[71,65,0],"roundtable":[61,85,0],"asuraroad":[68,67,0],"gravethrone":[68,58,0],"sixblades":[56,68,0],"martyr":[69,69,0],"graildragon":[72,71,0],"vanguard":[69,73,0],"highroller":[50,63,0],"twinfate":[56,72,0],"soulbarrage":[61,66,0],"shackle":[70,71,0],"countdown":[69,74,0],"unison":[67,70,0],"thunderlaw":[61,79,0],"echochamber":[71,77,0],"clockwork":[65,68,0],"quickmint":[58,63,0],"alleyshot":[58,55,0],"frostfang":[57,66,0],"bloodoath":[64,60,0],"daybreak":[61,65,0],"watchtower":[88,82,0],"ransom":[73,93,0],"echoart":[64,74,0],"belltower":[71,69,0],"vigil":[60,70,0],"firstsnow":[75,71,0],"reprise":[68,74,0],"finale":[49,68,0],"cadence":[71,73,0],"pursuit":[68,72,0],"crimson":[57,65,0],"winterink":[66,72,0],"thaw":[60,76,0],"crescendo":[68,85,0],"seedstorm":[60,67,0],"crossfire":[62,63,0],"sundial":[54,57,0],"chainmail":[83,84,0]}};
function deckArchive() {
  const n = DECK_TRIAL.games;
  const pct = wins => (100 * wins / n).toFixed(1) + '%';
  const rows = E.AI_DECKS.filter(d => DECK_TRIAL.results[d.id]).map(d => {
    const [first, second, draws] = DECK_TRIAL.results[d.id];
    return { d, first, second, draws, wins: first + second };
  }).sort((a,b) => b.wins - a.wins);
  return `<details class="card" style="margin:12px 0">
    <summary style="cursor:pointer;font-weight:700">기본 밸런스 · 추천 덱 68개 승률 기록 (9,112판)</summary>
    <p class="note">각 덱이 다른 67개 덱과 선공 2판, 후공 2판씩 총 268판을 치른 기록입니다. 편집 중인 수치나 새 시험 결과는 이 표에 반영되지 않습니다.</p>
    <div class="tbl" style="max-height:55vh;overflow:auto"><table><thead><tr><th>추천 덱</th><th>유형</th><th>승</th><th>패</th><th>무</th><th>전체 승률</th><th>선공</th><th>후공</th></tr></thead><tbody>
    ${rows.map(({d,first,second,draws,wins}) => `<tr><td>${esc(d.name)}</td><td>${esc(d.kind)}</td><td>${wins}</td><td>${n-wins-draws}</td><td>${draws}</td><td>${pct(wins)}</td><td>${pct(first*2)}</td><td>${pct(second*2)}</td></tr>`).join('')}
    </tbody></table></div></details>`;
}

function simulate() {
  const on = SIM.run > 0, dif = diffs().length;
  return `<div class="tools">${SIM.focus ? `<span class="it" style="width:auto;pointer-events:none">${face(SIM.focus)}<span class="nm">${esc(NAMES[SIM.focus])}<small>한쪽 편성에 늘 넣고 시험</small></span></span><button data-focus="">모든 인물로</button>` : segs([['random', '무작위 편성끼리'], ['decks', 'AI 덱끼리']], SIM.mode, 'mode')}${segs([[300, '빠르게 300판'], [1000, '1000판'], [4000, '꼼꼼히 4000판']].map(([v, n]) => [String(v), n]), String(SIM.n), 'games')}<span class="sp"></span>${on ? '<button id="sim-stop">멈춤</button>' : '<button id="sim-go" class="gold">시험 시작</button>'}</div>
    ${on ? `<div class="prog"><i style="width:${(SIM.done / SIM.run) * 100}%"></i></div><p class="note" id="sim-n">${SIM.done} / ${SIM.run}판</p>` : ''}
    ${!SIM.res ? `<section class="card"><h3>컴퓨터끼리 붙여 승률을 잽니다</h3><p class="note">${dif ? `게시 중인 수치와 편집 중인 수치(${dif}곳 바뀜)를 똑같은 판으로 붙여 견줍니다.` : '아직 바뀐 값이 없어 지금 수치의 승률만 잽니다. 값을 바꾸고 시작하면 전후를 견줍니다.'} 게임과 같은 규칙을 쓰고, AI는 한 수 앞만 보는 빠른 AI입니다.</p></section>` : ''}<div id="sim-res">${simRows()}</div>
    ${deckArchive()}`;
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
const TABS = { hero: ['인물', heroes], table: ['한눈에 표', table], spell: ['마법', spells], rule: ['공통 규칙', rules], adv: ['모험', adventure], sim: ['승률 시험', simulate], log: ['게시 기록', pubLog] };
let tab = 'hero', drawing = false;
function draw() {
  const f = document.activeElement, keep = f && f.dataset && f.dataset.p ? f.dataset.p : f && f.id === 'find' ? '#find' : null, scr = [...document.querySelectorAll('.items,.tbl')].map(x => [x.scrollTop, x.scrollLeft]), y = scrollY;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
  drawing = true; if (f && f !== document.body) f.blur(); // 지우는 칸에서 나오는 change 는 무시한다
  $('#view').innerHTML = TABS[tab][1](); drawing = false;
  document.querySelectorAll('.items,.tbl').forEach((x, i) => { if (scr[i]) [x.scrollTop, x.scrollLeft] = scr[i]; }); scrollTo(0, y);
  if (keep) { const el = keep === '#find' ? $('#find') : $(`input[data-p="${CSS.escape(keep)}"],select[data-p="${CSS.escape(keep)}"]`); if (el) { el.focus(); if (keep === '#find') el.setSelectionRange(99, 99); } }
  const n = diffs().length; $('#changes').innerHTML = `바뀐 값 <b>${n}</b>`; $('#changes').classList.toggle('has', n > 0); $('#undo').disabled = !undo.length; $('#publish').disabled = !ready || !n;
  if ($('#drawer').classList.contains('on')) drawer();
}
function nameAt(path) {
  const [k, id] = path.split('.');
  if (k === 'x') { const key = path.slice(2), at = key.split('.'); return [at[0] === 'kw' ? `용어 「${at.slice(1).join('.')}」` : at[0] === 'sp' ? E.SPELL[at[1]].name : at[0] === 'field' ? E.FIELDS[at[1]].name : NAMES[at[0]], '설명 글']; }
  const b = AT.get(path);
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
function openTab(t) { tab = t; editing = null; $('#view').innerHTML = ''; scrollTo(0, 0); window.history.replaceState(null, '', '#' + tab); draw(); }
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
  else if ('focus' in d) { SIM.focus = d.focus; SIM.res = null; simStop(); SIM.run = 0; openTab('sim'); }
  else if (d.mode) { SIM.mode = d.mode; draw(); } else if (d.games) { SIM.n = +d.games; draw(); }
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
  const saved = load('tl_balance_draft', null), base = load('tl_balance_base', 0);
  if (TABS[location.hash.slice(1)]) tab = location.hash.slice(1);
  draft = E.applyBalance(saved || {}); draw();
  try {
    const r = await fetch(`${FB.databaseURL}/balance/current.json`, { cache: 'no-store' }), x = r.ok ? await r.json() : null;
    const now = x ? { at: x.at, note: x.note || '', data: JSON.parse(x.data) } : pub;
    if (!saved) draft = { ...now.data };
    setPub(now); ready = true;
    if (saved && now.at && now.at !== base && diffs().length) { notice(`<span>그사이 다른 곳에서 새로 게시했습니다 (${when(now.at)}). 지금 편집하던 값은 그대로 두었습니다.</span><button id="take">새로 게시된 값으로 바꾸기</button><button class="plain" id="keep">그대로 두기</button>`); $('#take').onclick = () => { setDraft({ ...now.data }); notice(''); draw(); }; $('#keep').onclick = () => { save('tl_balance_base', now.at); notice(''); }; }
  } catch (e) { notice('<span>게시 중인 수치를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</span><button id="again">다시 시도</button>'); $('#again').onclick = () => location.reload(); }
  draw();
}
start();

})();
