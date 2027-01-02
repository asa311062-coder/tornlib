/* =====================================================================
   스토리브레이커 — 규칙 엔진 (순수 함수 / DOM·three.js 의존 없음)
   브라우저: window.TLEngine, Node: module.exports
   ===================================================================== */
(function initBattleEngine(root) {
  'use strict';
  if (typeof window !== "undefined" && location.protocol === "file:") root.localBattleEngine = initBattleEngine;

  /* ---------------------------------------------------------------
   1. 규칙 상수
   --------------------------------------------------------------- */
  const RULES = {
    INK_MAX: 5,
    INK_START: 3,
    HAND_START: 4,
    HAND_MAX: 8,
    AUTHOR_SPEED: 85,
    MAX_ROUNDS: 24, // 작가 속도: 대부분의 인물보다 느리게 — 인물 행동 약 2.8번에 작가 차례 1번. 판의 중심은 인물 플레이 (75~105 비교: 실력 반영도·전투 스킬 사용 비율은 차이 없음)
    ULT_MAX: 100,
    ULT_BASIC: 20,
    ULT_SKILL: 30,
    ULT_HIT: 10,
    BURN_DMG: 5,
    CRIT_RATE: 0.05,
    CRIT_DMG: 0.2, // 치명타: 기본 5% 확률, 피해 +20%
    FOCUS_RATE: 0.5,
    FERVOR_DMG: 1.0, // 집중: 치명타 확률 +50%, 기세: 치명타 피해 +100%
    // '지연 +50%' / '질풍 -25%' 해석: 'base' = 그 인물의 전체 행동 값(10000/속도)의 %만큼 남은 값을 늘리거나 줄임 (스타레일 방식)
    //                               'remaining' = 남은 값 자체에 ×1.5 / ×0.75
    AV_SHIFT_MODE: 'base',
    // 후공 보정 (밸런스 조정용, 시뮬레이션으로 결정)
    SECOND_BONUS_INK: 0,
    SECOND_BONUS_CARDS: 0,
    // 선공 교대(라운드마다 먼저 움직이는 작가가 바뀜) + 후공은 시작 손패에 '불씨' 1장을 덤으로 받음.
    // 시뮬레이션(3만 6천 판): 기본 덱 선공 49.8% · 속도 카드 많은 덱 47.6% · 속도 카드 없는 덱 50.8%
    // (예전: 교대 없이 후공 손패 +1 → 각각 50.5% · 45.3% · 52.2%로 속도 카드가 많을수록 후공이 유리했음)
    SECOND_BONUS_SPELL: 'ember',
    // 속성 약점 격파: 실드가 0이 되면 격파 피해(공격한 인물 공격력 × BREAK_MUL × 실드 최대치/BREAK_TOUGH_REF, 방어 무시) + 다운
    // 2026-12 격파 개편 (시뮬레이션 2만여 판으로 결정)
    //  · 실드 1.5배 (20/30/40 → 30/45/60) · 광역 공격은 실드를 절반만 깎음 · 격파 전문 인물(광전사·대장장이·창병·투석병 +100%, 주술사·무녀·정령사 +50%)
    //  · 다운: 차례를 통째로 쉬던 것을 '실드 최대치만큼 뒤로 밀림'으로 (30 → 50%, 45 → 75%, 60 → 한 차례 통째로) — 날렵한 인물은 금방, 중장갑은 오래 쓰러짐
    //  · 격파되면 방어 태세가 무너짐: 방어막·방패 들기·도발·경계가 모두 풀림 → 격파 덱이 방어 덱을 이기는 이유
    //  · 격파 피해는 실드 최대치에 비례 (60이면 2배) → 단단한 인물일수록 무너질 때 크게 다침
    BREAK_MUL: 1.5,
    BREAK_VULN: 1.2,
    BREAK_TOUGH_REF: 30,
    DOWN_REF: 60,
    DOWN_MIN: 0.25,
    AOE_CUT: 0.5,
    BREAK_CUT: 10, // 약점 공격 한 번이 깎는 실드 (속성 약점 격파 +100%면 20, 광역 공격은 절반)
    // 2026-12 경계: 적의 공격·마법에 맞을 때마다 쌓여 다음에 받는 피해가 인물별 경계 수치만큼 줄어듦 (최대 3번, 제 차례가 오면 0)
    //  다운 중엔 경계 없음 · 치명타는 경계를 꿰뚫음 — 집중 공격으로 1~2라운드 만에 인물이 녹아내리던 문제의 해법
    VIG_MAX: 3, // 격파 전문 인물의 공격은 경계를 무시 → 격파 덱이 방어 덱을 이기는 이유
    // 2026-12 뒷줄 엄호: 원거리 인물도 같은 열 앞줄이 서 있으면 그 뒤 칸을 고를 수 없다 ('뒷줄 포함' 기술·마법·광역은 그대로)
    BACK_COVER: true,
    // 2026-12 서포터 3인: 지휘관 군공 · 점성술사 별의 가호 · 공격력 증가(%)
    MERIT_MAX: 3, // 군공 게이지 칸 수 — 가득 차면 그 아군이 곧바로 한 번 더 행동 (2026-12: 6칸·기본기 2번 → 3칸·재행동, 전투 스킬 +2 · 궁극기 +3)
    ASTRO_RATE: 0.25,
    ASTRO_DMG: 0.5,
    ASTRO_MAX: 5, // 별의 가호: 행동마다 별 +1, 별 1개당 치명타 확률 +25% · 치명타 피해 +50%. 그 아군의 '제 차례'가 두 번째 돌아오면 끝 (덤 행동은 세지 않음)
    ATKUP: 0.3, // 공격력 증가: 공격력 +30% (출처가 다르면 겹침)
    // 2026-12 판 길이: 인물 체력 ×1.8 (1.26에서 올림 — 마법 고정 피해도 같은 비율로 ×1.43) · 내 무대 인물이 1명뿐이면 작가 차례 잉크 +1
    // 경계·뒷줄 엄호와 함께 1라운드에 인물이 쓰러지는 판 46% → 7%, 판 길이 중간값 5 → 8라운드 (시뮬레이션)
    HP_MUL: 2.16,
    LAST_ONE_INK: 1,
    EXECUTE_HP: 22, // 처형 기준 체력도 같은 비율 (14 → 18)
    // 잉크: 작가 차례마다 · 기본기를 쓸 때마다
    INK_TURN: 1,
    INK_BASIC: 1,
    // 증원 비용 [최소, 최대] — 내 무대의 인물 수에 따라 오른다
    SUMMON_COST: { common: [3, 5], rare: [4, 6], epic: [5, 7], legend: [5, 7], myth: [5, 5] },
    MYTH_INK: 1,
    LEGEND_RARE: 1, // 전설과 한 편성에 둘 수 있는 희귀 수 (영웅은 함께 둘 수 없다)
    REVIVE_HP: 0.5, // 되살아날 때 체력
    // 상태 효과의 세기
    MARK_UP: 0.25,
    EXPOSE_UP: 0.5,
    CORRODE_UP: 0.65,
    BOUNTY_UP: 1.0, // 받는 피해 증가: 표식 · 약점 노출 · 부식 · 현상금
    EMPOWER: 5,
    WEAKEN: 3,
    WARCRY: 4,
    HASTE: 30, // 강화 · 약화 · 함성 · 신속
    BRKUP: 0.5,
    BRKDMG: 1.5,
    PIERCE: 0.8, // 연꽃 결계(속성 약점 격파·격파 피해) · 방어 무시 (겹치면 더해짐)
    GUARD_DEF: 0.2,
    FROST_MAX: 5,
    XWEAK: 3, // 방패 들기 방어율 · 빙결까지 서리 · 약점 각인 지속
    // 인물 특성
    REFLECT: 0.7, // 수도승 반탄: 막고 되돌리는 비율
    COUNTER: 1.0,
    VOW_COUNTER: 2,
    VOW_CUT: 0.3, // 결투가 반격 · 맞받아치기 중 반격 · 맞받아치기 받는 피해 감소
    FU_MUL: { rebound: 0.8, gravity: 0.7, proof:.15, inferno:2.1, coins: 0.85, combo: 0.4, thirst: 1.3, salvo: 0.5 }, // 추가 공격 배율: 검무사 연무 · 흡혈귀 피의 갈증 · 투석병 일제 포격
    THIRST_MAX: 7,
    SALVO_MAX: 2, INSIGHT_MAX: 9, // 갈증 · 포탄 칸 수 · 아르키메데스 깨달음(궁극기 때 떨어지는 도형 수)
    FLAG_ULT: 5, // 깃발 기수: 깃발 아군이 맞을 때 궁극기 게이지
    GALLOP_STEP: 0.1,
    GALLOP_MAX: 0.5, // 돌격 기병 질주: 속도 차이 10마다 · 최대
    PURSUIT_GAP: 20,
    PURSUIT_MUL: 0.5, // 경기병 추격: 필요한 속도 차이 · 피해
    FLIP_MUL: 1.5, // 곡예사 공중제비: 다음 공격 피해 배수
    SUPER_PER: 0.6, // 대장장이 초격파: 깎았을 실드 10당 공격력
    CHAIN_BASE: 3, // 닌자 재행동 게이지
    LINK_SHARE: 0.5, // 인형술사 운명의 실: 나눠 받는 피해
    SOUL_MAX: 5,
    MANA_MAX: 6, // 사령술사 영혼 · 마검사 마력 최대
    GAMBLE_P: 0.5,
    LUCK_MAX: 5,
    JACKPOT: [3.0, 0.7], // 도박사: 앞면 확률 · 잭팟까지 행운 카드 · 잭팟 피해 [그 적, 다른 적 모두]
    OMEN_MUL: [0, 2.1, 2.1, 3.0],
    OMEN_PTS: [0, 1, 1, 2], // 예언가: 적중 피해 · 점괘 [–, 기본기, 전투 스킬, 궁극기]
    SHARE_RATE: 0.4,
    SHARE_CUT: 0.3, // 성배 기사 고통 분담: 대신 받는 비율 · 그 피해를 줄이는 비율
    ARM_ATK: 0.3,
    ARM_LEECH: 0.25,
    ARM_SPD: 25, // 투신 수라의 팔: 1번째 공격력 · 2번째 흡혈 · 3번째 속도
    PETAL_ACT: 2, // 검성: 팀의 디버프로 한 행동에 얻는 꽃잎 상한
    FEAR_MAX: 3, // 무사시: 궁극기가 즉사로 바뀌는 두려움
    GRAV_MAX: 5, // 뉴턴: 한 적에게 쌓이는 중력
    EVO_STEP: 3, // 다윈: 한 단계 진화하는 데 필요한 적응
    EVO_CUT: 0.1, // 다윈: 적응 1마다 그 속성에게 덜 맞는 비율
    EVO_MAX: 15, // 다윈: 궁극기가 세는 적응의 상한
    BRUSH_MAX: 4, // 고흐: 지평선이 열리기까지의 행동 수
    PAINT_POP: 0.8, // 고흐: 노랑과 파랑이 만나 터지는 피해 (공격력의 몇 배)
    KARMA_MAX: 4, // 석가모니: 한 적이 지닐 수 있는 업보
    KARMA_RATE: 0.6, // 업보가 되돌려 주는 비율 (그 공격의 위력 기준)
    KARMA_FADE: 0.1, // 탄지로 같은 업보를 다시 깨울 때마다 줄어드는 비율
    KARMA_MIN: 0.3,
    CALM: 0.2, // 예수 잠잠하라: 다음 공격 피해 감소
    ATONE: 0.7, // 예수 대속: 대신 받는 비율
    ATONE_HEAL: 0.3, // 대신 받은 피해 가운데 다른 아군이 회복하는 비율
    TOMB_HEAL: 0.3, // 무덤 첫째 날 회복 · 둘째 날 방어막 (최대 체력 기준)
    TOMB_SHIELD: 0.4,
    RISEN_ATK: 0.5, // 부활한 예수의 공격력 증가
    SHOULDER: 0.6, // 아틀라스(신화) 거인의 어깨: 대신 받는 비율 · 그 피해를 줄이는 비율
    SHOULDER_CUT: 0.4,
    LOAD_HP: 0.1, // 하중 하나가 쌓이는 피해 (최대 체력 기준)
    LOAD_MAX: 10, LOAD_STEP: 3,
    LOAD_DEF: 0.25, // 하중 3 · 6마다 방어율 증가
    LOAD_ATK: 0.3, // 하중 6부터 공격력 증가
    LOAD_CUT: 0.15, // 하중 9부터 받는 피해 감소
    SKYFALL: 2.5, // 아틀라스가 쓰러질 때 적 모두에게 주는 피해
    PITCH_MUL: 0.5, // 모차르트 절대음감: 같은 마디의 다른 적에게 번지는 피해
    FORTE_RATE: 0.06, // 모차르트의 음표 하나가 강한 음이 될 확률
    FORTE_MUL: 0.6, // 강한 음 하나의 추가 피해 (공격력의 몇 배)
    ODDS_DEF: 0.06, // 이순신: 열세 1마다 아군 모두 방어율 증가
    ODDS_RES: 0.15, // 이순신: 열세 1마다 아군 모두 효과 저항 증가
    RESOLVE_MAX: 5, // 이순신: 쌓을 수 있는 결의
    ADAPT_CUT: 0.1, // 이순신 적응: 적이 같은 기술을 되풀이할 때마다 그 기술에 덜 맞는 비율
    ADAPT_MAX: 0.5,
    BOLT_MUL: 0.8,
    BOLT_STEP: 0.25, // 뇌신 번개 구슬: 피해 · 겹칠 때마다 더해지는 양
    VOLLEY_MUL: 1.0, // 광역 궁극기의 빈칸 몫 배율
    BOMB_DMG: 22,
    BOMB_NEAR: 11, // 시한폭탄: 본인 · 옆
    FIELD: { STORM_P: 0.25, STORM_DMG: 12, BLAZE_DMG: 4, FOREST_HEAL: 5, MOON_CRIT: 0.25, MOON_CDMG: 0.4, CHILL_DMG: 2, GRAV_ROUNDS: 5, GRAV_FALL: 1.5 }, // 필드
    CLIMAX_ROUND: 16,
    CLIMAX_STEP: 0.2, // 이야기의 절정: 16라운드부터 라운드마다 모든 피해 +20%, 회복은 그만큼 줄어듦 (16R ×1.2 → 20R ×2.0) — 판이 늘어지지 않고 끝을 향해 치닫는다
  };

  /* ---------------------------------------------------------------
   2. 카드 데이터 — 한 줄에 하나. 새 인물·마법은 줄만 추가하면 된다.
   효과(fx)는 [연산, 대상 선택자, ...값] 배열의 목록.
   tgt: 'enemy'(인물 사거리), 'enemyAny'(아무 칸), 'enemyFront', 'ally', 'allyUnpulled',
        'none', 'swap', 'revive', 'slot'
   --------------------------------------------------------------- */
  // prettier-ignore
  const CHARS = [
  { id:'knight',  name:'기사',   row:'front', reach:'melee',  cost:3, hp:36.7, atk:8, def:0.22, spd:90,
    basic:{ name:'베기',       tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'방패 들기',  tgt:'none',  fx:[['guard','self']],                text:'다음 내 차례까지 받는 피해 -20% + 바로 뒤 아군 대신 맞기' },
    ult:  { name:'성벽',       tgt:'none',  fx:[['shield','allies',19]],          text:'아군 모두 방어막 19' } },
  { id:'warrior', name:'전사',   row:'front', reach:'melee',  cost:3, hp:30, atk:10, def:0.13, spd:95,
    basic:{ name:'내려치기',   tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'휩쓸기',     tgt:'none',  req:'enemyFront', fx:[['dmg','enemyFront',0.7]], text:'앞줄 적 모두에게 공격력 70% 피해' },
    ult:  { name:'광폭',       tgt:'enemy', fx:[['dmg','T',1.3],['extraTurn','self']], text:'적 1명에게 공격력 130% 피해 + 한 번 더 행동' } },
  { id:'rogue',   name:'도적',   row:'front', reach:'melee',  cost:3, hp:30, atk:10, def:0.05, spd:125,
    basic:{ name:'찌르기',     tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'급소',       tgt:'enemyAny', fx:[['dmg','T',1.4]],              text:'뒷줄 포함 적 1명에게 공격력 140% 피해' },
    ult:  { name:'난도질',     tgt:'enemy', fx:[['dmg','T',0.6,4]],               text:'적 1명을 공격력 60%로 4번 공격' } },
  { id:'archer',  name:'궁수',   row:'back',  reach:'ranged', cost:3, hp:26, atk:9, def:0.00, spd:110,
    basic:{ name:'사격',       tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'표식 사격',  tgt:'enemy', fx:[['dmg','T',0.8],['status','T','mark',2]], text:'적 1명에게 공격력 80% 피해 + 표식' },
    ult:  { name:'화살비',     tgt:'none',  fx:[['dmg','enemies',0.75]],          text:'적 모두에게 공격력 75% 피해' } },
  { id:'mage',    name:'마법사', row:'back',  reach:'ranged', cost:3, hp:29.4, atk:13, def:0.00, spd:95,
    basic:{ name:'마법 화살',  tgt:'enemy', fx:[['dmg','T',0.9]],                 text:'적 1명에게 공격력 90% 피해' },
    skill:{ name:'화염구',     tgt:'enemyAny', fx:[['dmg','T',1.2],['dmg','adjacent',0.5]], text:'뒷줄 포함 적 1명에게 공격력 120% 피해, 상하좌우 한 칸의 적에게 50%' },
    ult:  { name:'시간 정지',  tgt:'enemyAny', fx:[['dmg','T',1.5],['toBack','T']],  text:'뒷줄 포함 적 1명에게 공격력 150% 피해 + 그 적의 차례를 맨 뒤로' } },
  { id:'priest',  name:'사제',   row:'back',  reach:'ranged', cost:3, hp:30, atk:6, def:0.10, spd:100,
    basic:{ name:'빛의 지팡이',tgt:'enemy', fx:[['dmg','T',0.8]],                 text:'적 1명에게 공격력 80% 피해' },
    skill:{ name:'치유',       tgt:'ally',  fx:[['heal','T',22],['cleanse','T']], text:'아군 1명 체력 22 회복 + 해제' },
    ult:  { name:'기도',       tgt:'none',  fx:[['heal','allies',24],['cleanse','allies']], text:'아군 모두 체력 24 회복 + 해제' } },
  // ── 확장 인물 ── (참고: 붕괴 스타레일 브로냐·로빈 / 오버워치 겐지·야스오 / 다키스트 던전 역병의사·스타레일 페라)
  { id:'bard',    name:'음악가', row:'back',  reach:'ranged', cost:3, hp:28, atk:6, def:0.12, spd:85,
    basic:{ name:'불협화음',   tgt:'enemy', fx:[['dmg','T',0.6]],                 text:'적 1명에게 공격력 60% 피해' },
    skill:{ name:'진군가',     tgt:'allyPull', fx:[['next','T'],['status','T','warcry',1],['status','T','empower',3]], text:'다른 아군 1명이 바로 다음에 행동 + 3행동 동안 공격력 +5 · 다음 공격 피해 +4' },
    ult:  { name:'앙코르',     tgt:'none',  fx:[['pull','alliesOther',0.5],['status','alliesOther','warcry',1],['status','alliesOther','empower',2]], text:'다른 아군 모두 차례가 50% 빨리 옴 + 2행동 동안 공격력 +5 · 다음 공격 피해 +4' } },
  { id:'monk',    name:'수도승', row:'front', reach:'melee',  cost:3, hp:37, atk:9, def:0.17, spd:80, trait:'reflect',
    traitName:'반탄', traitText:'원거리 공격은 피해를 절반만 받고, 막은 만큼 되돌려 줌',
    basic:{ name:'장타',       tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'반탄 자세',  tgt:'none',  fx:[['deflect','self']],              text:'다음 내 차례까지 아군을 노린 원거리 공격을 대신 맞음' },
    ult:  { name:'백보신권',   tgt:'enemyAny', fx:[['snipe','T',1.2,2.2]],        text:'뒷줄 포함 적 1명에게 공격력 120% 피해 (원거리 인물이면 220%)' } },
  { id:'alchemist', name:'연금술사', row:'back', reach:'ranged', cost:3, hp:28, atk:8, def:0.05, spd:110,
    basic:{ name:'산성 플라스크', tgt:'enemy', fx:[['dmg','T',0.55],['status','T','corrode',2]], text:'적 1명에게 공격력 55% 피해 + 2행동 동안 받는 피해 +65%' },
    skill:{ name:'강화 물약',  tgt:'ally',  fx:[['status','T','empower',2]],      text:'아군 1명 2행동 동안 공격력 +5' },
    ult:  { name:'연쇄 반응',  tgt:'none',  fx:[['status','enemies','corrode',1],['dmg','enemies',0.4]], text:'적 모두에게 공격력 40% 피해 + 1행동 동안 받는 피해 +65%' } },
  { id:'lancer',  name:'창병',   row:'front', reach:'melee',  cost:3, hp:31, atk:8, def:0.10, spd:90, trait:'brkpro',
    traitName:'격파 전문', traitText:'모든 공격의 속성 약점 격파 +100% · 경계 무시',
    basic:{ name:'찌르기',     tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'관통',       tgt:'enemy', fx:[['dmg','T',0.9],['dmg','behind',0.9]], text:'적 1명과 바로 뒤 적에게 각각 공격력 90% 피해 (방패 무시)' },
    ult:  { name:'창진 돌파',  tgt:'enemy', fx:[['dmg','T',1.3],['dmg','behind',1.3],['shove','T']], text:'적 1명과 바로 뒤 적에게 공격력 130% 피해 + 두 적의 자리를 바꿈' } },
  { id:'scribe',  name:'서기관', row:'back',  reach:'ranged', cost:3, hp:32, atk:9, def:0.05, spd:105, trait:'margin', ultMax:70,
    traitName:'여백', traitText:'살아 있는 동안 잉크 최대치 +1 · 궁극기 게이지 70이면 사용',
    basic:{ name:'먹물 튀기기', tgt:'enemy', fx:[['dmg','T',0.6]],               text:'적 1명에게 공격력 60% 피해' },
    skill:{ name:'필사',       tgt:'none',  fx:[['draw',1],['ult','allies',25]],   text:'카드 1장 뽑기 + 아군 모두 궁극기 게이지 +25' },
    ult:  { name:'대작 집필',  tgt:'none',  fx:[['ink',4,'bank'],['status','allies','focus',2]], text:'잉크 +4 (넘치면 다음 차례로) + 아군 모두 2행동 동안 치명타 확률 +50%' } },
  // 참고: 붕괴 스타레일 스파클·로빈(치명 버프), 원신 베넷(공격 버프) / 원신 원소 반응·디아블로 소서리스(연쇄 번개·화염 회오리)
  { id:'strategist', name:'전략가', row:'back', reach:'ranged', cost:3, hp:32, atk:9, def:0.10, spd:120,
    basic:{ name:'부채 바람',  tgt:'enemy', fx:[['dmg','T',0.9]],                 text:'적 1명에게 공격력 90% 피해' },
    skill:{ name:'약점 간파',  tgt:'ally',  fx:[['status','T','focus',4],['status','T','fervor',4]], text:'아군 1명 4행동 동안 치명타 확률 +50%, 치명타 피해 +100%' },
    ult:  { name:'필승의 계책', tgt:'none', fx:[['status','allies','focus',3],['status','allies','fervor',3]], text:'아군 모두 3행동 동안 치명타 확률 +50%, 치명타 피해 +100%' } },
  // 원소 3인 — 참고: 디아블로 소서리스·원신 원소 캐릭터, 다키스트 던전 화상, 스타레일 순서 지연(밀기)
  { id:'pyro',    name:'불꽃 무희', row:'back', reach:'ranged', cost:3, hp:29, atk:9, def:0.00, spd:105,
    basic:{ name:'불꽃 화살', tgt:'enemy', fx:[['dmg','T',0.8],['status','T','burn',2]], text:'적 1명에게 공격력 80% 피해 + 화상 2' },
    skill:{ name:'불바다',    tgt:'enemy', fx:[['dmg','T',0.6],['dmg','adjacent',0.6],['status','T','burn',2],['status','adjacent','burn',2]], text:'적 1명과 상하좌우 한 칸의 적에게 공격력 60% 피해 + 화상 2' },
    ult:  { name:'대화재',    tgt:'none',  fx:[['status','enemies','burn',3],['dmg','enemies',0.6]], text:'적 모두에게 공격력 60% 피해 + 화상 3' } },
  { id:'storm',   name:'뇌전 현자', row:'back', reach:'ranged', cost:3, hp:25.6, atk:10, def:0.00, spd:106,
    basic:{ name:'전격',      tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'연쇄 번개', tgt:'enemy', fx:[['dmg','T',0.9],['dmg','chain2',0.4],['push','T',0.25]], text:'적 1명에게 공격력 90% 피해, 다른 적 2명에게 튀어 40% + 첫 적의 차례 25% 늦춤' },
    ult:  { name:'뇌우',      tgt:'none',  fx:[['dmg','enemies',0.7],['push','enemies',0.3]], text:'적 모두에게 공격력 70% 피해 + 차례 30% 늦춤' } },
  { id:'wind',    name:'바람 방랑자', row:'back', reach:'ranged', cost:3, hp:30, atk:9, def:0.05, spd:108,
    basic:{ name:'바람 칼날', tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'돌풍',      tgt:'enemyFront', fx:[['dmg','T',1.2],['shove','T']], text:'앞줄 적 1명에게 공격력 120% 피해 + 바로 뒤 적과 자리를 바꿈' },
    ult:  { name:'대회오리',  tgt:'enemyAny', fx:[['dmg','enemies',0.8],['fling','T']], text:'적 모두에게 공격력 80% 피해 + 고른 적 1명을 반대 줄로 날려 보냄 (그 칸의 적과 자리를 바꿈)' } },
  // 참고: 붕괴 스타레일 클라라(맞으면 반격, 나를 친 적에게 더 큰 피해, 궁극기로 반격 강화) · 파이어 엠블렘 반격
  { id:'duelist', name:'결투가', row:'front', reach:'melee', cost:3, hp:34, atk:8, def:0.10, spd:90, trait:'counter',
    traitName:'반격', traitText:'근거리 공격을 맞고 버티면 그 적에게 공격력 100%로 반격 · 나를 공격한 적에게 앙갚음 표식',
    basic:{ name:'칼끝 찌르기', tgt:'enemy', fx:[['dmg','T',1.0]],                       text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'앙갚음',     tgt:'none',  req:'enemyAny', fx:[['dmg','enemies',0.5],['grudge','enemies',1.0]], text:'적 모두에게 공격력 50% 피해 · 앙갚음 표식이 있는 적은 100% 더' },
    ult:  { name:'맞받아치기', tgt:'none',  fx:[['status','self','vow',2]],                  text:'2행동 동안 받는 피해 -30% · 원거리 공격에도 반격 · 반격 공격력 200%' } },
  // ── 2026-12 추가 일반 인물 ── 참고: 붕괴 스타레일 헤르타(적 체력이 절반 아래로 떨어지면 추가 공격, 이어서 터짐) · 블레이드(맞을수록 차는 게이지 → 광역 반격)
  { id:'bladedancer', name:'검무사', row:'front', reach:'melee', cost:3, hp:28, atk:8, def:0.08, spd:101, trait:'combo',
    traitName:'연무', traitText:'적의 체력이 50% 이하로 떨어질 때마다 닿는 적 최대 3명에게 공격력 40% 추가 공격',
    basic:{ name:'물결 베기',  tgt:'enemy', fx:[['dmg','T',1.0]],                  text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'삼단 물보라', tgt:'none', req:'enemyAny', fx:[['dmg','reach3',0.6]], text:'닿는 적 모두(최대 3명)에게 공격력 60% 피해' },
    ult:  { name:'해일 검무',  tgt:'none',  fx:[['dmg','enemies',0.7]],            text:'적 모두에게 공격력 70% 피해' } },
  { id:'paladin', name:'성기사', row:'front', reach:'melee', cost:3, hp:34, atk:6, def:0.18, spd:92,
    basic:{ name:'정의의 일격', tgt:'enemy', fx:[['dmg','T',1.0]],                 text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'빛의 가호',  tgt:'none',  fx:[['ward','allies',9,3]],           text:'아군 모두 축복 방어막 9' },
    ult:  { name:'불굴의 맹세', tgt:'none', fx:[['status','self','taunt',1],['shield','self',31]], text:'적 모두 도발 + 나에게 방어막 31' } },
  { id:'bannerman', name:'깃발 기수', row:'front', reach:'melee', cost:3, hp:34.4, atk:8, def:0.14, spd:94, trait:'standard',
    traitName:'기수의 긍지', traitText:'깃발이 꽂힌 아군이 공격받을 때마다 내 궁극기 게이지 +5',
    basic:{ name:'깃대 찌르기', tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'도전의 깃발', tgt:'ally',  fx:[['flag','T'],['status','T','taunt',1]], text:'아군 1명(나 포함)에게 깃발 — 내 다음 차례까지 적 인물은 그 아군만 골라 공격할 수 있음' },
    ult:  { name:'돌격의 깃발', tgt:'none',  fx:[['dmg','enemyFront',1.1],['pull','allies',0.25]], text:'앞줄 적 모두에게 공격력 110% 피해 + 아군 모두 다음 차례가 25% 빨리 옴' } },
  { id:'vampire', name:'흡혈귀', row:'front', reach:'melee', cost:3, hp:29, atk:9, def:0.06, spd:98, trait:'thirst',
    traitName:'피의 갈증', traitText:'체력이 깎일 때마다 갈증 +1 · 7이 되면 닿는 적 최대 3명에게 공격력 130% 피해',
    basic:{ name:'핏빛 손톱',  tgt:'enemy', fx:[['dmg','T',1.0]],                  text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'피의 만찬',  tgt:'enemy', fx:[['dmg','T',0.75],['dmg','adjacent',0.4],['leech','self',0.4]], text:'적 1명에게 75%, 상하좌우 한 칸의 적에게 40% 피해 + 준 피해의 40% 회복' },
    ult:  { name:'진홍 송곳니', tgt:'enemyAny', fx:[['dmg','T',2.1],['leech','self',0.7]], text:'뒷줄 포함 적 1명에게 공격력 210% 피해 + 준 피해의 70% 회복' } },
  // ── 2026-12 속도·진형 인물 ── 참고: 토탈 워·마운트 앤 블레이드 기병 돌격(속도 차이가 곧 충격력) · 나폴레옹 시대 경기병 추격 · 서커스 곡예(자리 바꾸기로 순서를 밀어 줌)
  { id:'cavalry', name:'돌격 기병', row:'front', reach:'melee', cost:3, hp:27.3, atk:9, def:0.08, spd:115, trait:'gallop',
    traitName:'질주', traitText:'나보다 느린 적을 칠수록 피해가 커짐 (속도 차이 10마다 +10%, 최대 +50%)',
    basic:{ name:'창 돌격',    tgt:'enemy', fx:[['dmg','T',1.0]],                     text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'꿰뚫는 돌파', tgt:'enemy', fx:[['dmg','T',1.3],['dmg','behind',0.6]], text:'적 1명에게 공격력 130% 피해 + 바로 뒤 적에게 60%' },
    ult:  { name:'기병 돌진',  tgt:'none', req:'enemyFront', quick:0.5, fx:[['dmg','enemyFront',1.1]], text:'앞줄 적 모두에게 공격력 110% 피해 + 내 다음 차례가 50% 빨리 옴' } },
  { id:'hussar', name:'경기병', row:'front', reach:'melee', cost:3, hp:28.2, atk:9, def:0.08, spd:111, trait:'pursuit',
    traitName:'추격', traitText:'나보다 속도가 20 이상 느린 적을 공격하면, 같은 적을 공격력 50%로 한 번 더 벰',
    basic:{ name:'세이버 베기', tgt:'enemy', fx:[['dmg','T',1.0]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'박차',       tgt:'enemy', fx:[['status','self','haste',2],['dmg','T',0.8]], text:'2행동 동안 내 속도 +30, 그리고 적 1명에게 공격력 80% 피해' },
    ult:  { name:'돌파 질주',  tgt:'none', req:'slowerFoe', fx:[['dmg','slower',0.8]], text:'나보다 느린 적 모두에게 각각 공격력 80% 피해 (추격도 터짐)' } },
  { id:'acrobat', name:'곡예사', row:'front', reach:'melee', cost:3, hp:29, atk:9, def:0.10, spd:118, trait:'flip',
    traitName:'공중제비', traitText:'자리를 옮길 때마다 다음 공격 피해 +50%',
    basic:{ name:'발차기',      tgt:'enemy', fx:[['dmg','T',1.0]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'넘어 들어가기', tgt:'enemyAlly', fx:[['dmg','T',1.25],['vault','T2',0.25]], text:'적 1명에게 공격력 125% 피해 + 내 아군 1명과 자리를 바꿈. 자리를 바꾼 아군은 차례가 25% 빨리 옴' },
    ult:  { name:'공중 난무', tgt:'enemyAlly', fx:[['dmg','T',0.6,3],['vault','T2',0.45]], text:'높이 뛰어올라 적 1명을 3번 공격 (한 번에 공격력 60%) + 착지하며 내 아군 1명과 자리를 바꿈. 자리를 바꾼 아군은 차례가 45% 빨리 옴' } },
  // ── 2026-12 격파 마무리·포격 인물 ── 참고: 붕괴 스타레일 반딧불이(초격파 — 다운된 적을 치면 깎았을 실드만큼 추가 피해) · 중세 공성전 투석기(격파가 쌓이면 일제 포격)
  { id:'blacksmith', name:'대장장이', row:'front', reach:'melee', cost:3, hp:32, atk:8, def:0.10, spd:85, trait:'temper',
    traitName:'담금질', traitText:'다운된 적을 때리면 실드 대신 깎았을 양만큼 초격파 추가 피해 (실드 10당 공격력 60%) · 모든 공격의 속성 약점 격파 +100% · 경계 무시',
    basic:{ name:'망치질',     tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'모루 치기',  tgt:'enemy', breakAnyEl:true, fx:[['dmg','T',1.0]],   text:'적 1명에게 공격력 100% 피해 + 속성과 상관없이 실드 10' },
    ult:  { name:'용광로 일격', tgt:'enemy', breakAnyEl:true, breakBonus:1.0, superMul:2, fx:[['dmg','T',1.7]], text:'적 1명에게 공격력 170% 피해 + 속성과 상관없이 실드 20 · 이미 다운된 적이면 초격파 2배' } },
  { id:'catapult', name:'투석병', row:'back', reach:'ranged', cost:3, hp:26, atk:9, def:0.04, spd:94, trait:'salvo',
    traitName:'일제 포격', traitText:'적이 약점 격파될 때마다 포탄 +1 · 2개가 차면 적 3명(체력 낮은 순)에게 공격력 50% 추가 공격 · 모든 공격의 속성 약점 격파 +100% · 경계 무시',
    basic:{ name:'돌팔매',     tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'산탄 투석',  tgt:'enemy', fx:[['dmg','T',0.75],['dmg','chain2',0.75]], text:'적 1명과 다른 적 2명에게 각각 공격력 75% 피해' },
    ult:  { name:'불바위 폭격', tgt:'none', req:'enemyAny', fx:[['dmg','enemies',1.0]], text:'적 모두에게 공격력 100% 피해' } },
  // 참고: 리그 오브 레전드 카직스(고립) — 뭉치면 안전하지만 광역에 약해지고, 흩어지면 사냥당한다. 허수아비·소환물도 '아군'으로 센다
  { id:'hunter', name:'사냥꾼', row:'front', reach:'melee', cost:3, hp:31, atk:10, def:0.06, spd:112, trait:'lone',
    traitName:'외톨이 사냥', traitText:'상하좌우에 아군이 없는 외톨이 적에게 주는 피해 2배',
    basic:{ name:'별빛 창',     tgt:'enemy', fx:[['dmg','T',1.0]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'덤불 매복',   tgt:'enemyAny', fx:[['dmg','T',1.2]],                 text:'뒷줄 포함 적 1명에게 공격력 120% 피해' },
    ult:  { name:'겨울밤의 사냥', tgt:'none', req:'enemyAny', fx:[['dmg','lone',1.8]],  text:'외톨이 적 모두에게 각각 공격력 180% 피해 (외톨이가 없으면 체력이 가장 낮은 적 1명)' } },
  // ── 희귀 인물 ── 비용이 높다. 선발에는 1명까지 (영웅은 선발 불가).
  // 참고: 하스스톤 '은신', 오버워치 리퍼·겐지, 붕괴 스타레일 제플 / 원신 감우·아야카(빙결), 스타레일 '동결'
  { id:'assassin', name:'암살자', rar:'rare', row:'front', reach:'melee', cost:4, hp:18, atk:14, def:0.05, spd:120, trait:'stealth', hunt:1,
    traitName:'그림자', traitText:'투명으로 등장 · 내 차례가 오면 다시 투명 · 영웅·전설에게 주는 피해 2배, 적 영웅·전설이 등장하면 바로 다음에 행동',
    basic:{ name:'그림자 찌르기', tgt:'enemyAny', fx:[['dmg','T',1.0]],              text:'뒷줄 포함 적 1명에게 공격력 100% 피해 (모습이 드러남)' },
    skill:{ name:'월광 일섬',  tgt:'enemyAny', fx:[['dmg','T',1.6]],              text:'뒷줄 포함 적 1명에게 공격력 160% 피해 (투명 유지)' },
    ult:  { name:'흑월 돌진',  tgt:'enemyAny', fx:[['dmg','T',3.2]],              text:'뒷줄 포함 적 1명에게 공격력 320% 피해 (모습이 드러남)' } },
  { id:'yukionna', name:'설녀', rar:'rare', row:'back', reach:'ranged', cost:4, hp:26, atk:11, def:0.05, spd:118,
    basic:{ name:'얼음 송곳',  tgt:'enemy', fx:[['dmg','T',0.9],['frost','T',2]], text:'적 1명에게 공격력 90% 피해 + 서리 2' },
    skill:{ name:'눈보라',     tgt:'none',  req:'enemyFront', fx:[['dmg','enemyFront',0.7],['frost','enemyFront',3]], text:'앞줄 적 모두에게 공격력 70% 피해 + 서리 3' },
    ult:  { name:'빙화 난무',  tgt:'none',  fx:[['shatter','enemies',3.0,0.5,2]], text:'얼어 있는 적은 공격력 300%로 깨뜨림 · 나머지 적은 50% 피해 + 서리 2' } },
  // 참고: 디아블로 강령술사(해골 소환), 슬레이 더 스파이어 '독'(쌓인 만큼 피해 후 1 감소), 하스스톤 드루이드
  { id:'druid', name:'드루이드', rar:'rare', row:'back', reach:'ranged', cost:4, hp:40, atk:8, def:0.05, spd:100,
    basic:{ name:'독새 날리기', tgt:'enemy', fx:[['dmg','T',1.0],['status','T','poison',2]], text:'적 1명에게 공격력 100% 피해 + 독 2' },
    skill:{ name:'해골 일으키기', tgt:'none', ink:2, req:'raiseRoom', fx:[['raise','skeleton',2]], text:'잉크 2로 해골 병사 소환 (최대 2명)' },
    ult:  { name:'역병의 숲',  tgt:'enemyAny', fx:[['dmg','T',1.0],['status','T','poison',7],['healSummons']], text:'뒷줄 포함 적 1명에게 공격력 100% 피해 + 독 7 · 해골 병사 체력 모두 회복' } },
  // 참고: 배틀필드·발로란트 저격수(장전 → 한 발), 레드 데드 리뎀션 현상금 / 붕괴 스타레일 제레(적을 쓰러뜨리면 재행동)
  { id:'sniper', name:'저격수', rar:'rare', row:'back', reach:'ranged', cost:4, hp:24, atk:14, def:0.0, spd:92, trait:'deadeye', coldStart:true, hunt:1, critDmg:0.6, ultMul:1.5,
    traitName:'명사수', traitText:'증원으로 나오면 장전된 채 등장 (선발은 장전 없이 시작) · 치명타 피해 +60% · 궁극기 게이지 1.5배 빨리 참 · 영웅·전설에게 주는 피해 2배, 적 영웅·전설이 등장하면 바로 다음에 행동',
    basic:{ name:'견제 사격',  tgt:'enemyAny', fx:[['dmg','T',1.0]],               text:'뒷줄 포함 적 1명에게 공격력 100% 피해' },
    skill:{ name:'장전',       tgt:'none', ink:0, quick:0.4, fx:[['load']],        text:'잉크 없이 장전 + 다음 차례가 40% 빨리 옴' },
    skill2:{ name:'저격',      tgt:'enemyAny', ink:1, critBonus:0.3, fx:[['dmg','T',2.7],['unload']], text:'뒷줄 포함 적 1명에게 공격력 270% 피해 · 치명타 확률 +30%' },
    ult:  { name:'현상금',     tgt:'enemyAny', fx:[['status','T','bounty',3]],     text:'뒷줄 포함 적 1명에게 현상금 (3행동 동안)' } },
  { id:'ninja', name:'닌자', rar:'rare', row:'front', reach:'melee', cost:4, hp:23, atk:12, def:0.05, spd:132, trait:'reaper',
    traitName:'재행동', traitText:'내 공격으로 적을 쓰러뜨리면 재행동',
    basic:{ name:'쌍인',       tgt:'enemyAny', fx:[['dmg','T',1.0]],                  text:'뒷줄 포함 적 1명에게 공격력 100% 피해' },
    skill:{ name:'질풍참',     tgt:'enemyAny', fx:[['dmg','T',1.5]],               text:'뒷줄 포함 적 1명에게 공격력 150% 피해' },
    ult:  { name:'무영참',     tgt:'enemyAny', fx:[['chainMax','self',5],['dmg','T',2.8]], text:'재행동 게이지 5칸 + 뒷줄 포함 적 1명에게 공격력 280% 피해' } },
  // 참고: 붕괴 스타레일 음월(전투 스킬로 기본기를 단계별로 강화, 궁극기로 한 단계 더 + 잉크를 대신하는 칸) — 물의 용, 파도·은하 소용돌이·블랙홀 빛기둥
  { id:'dragoon', name:'용기사', rar:'epic', row:'front', reach:'melee', cost:5, hp:38, atk:12, def:0.12, spd:103, trait:'surge',
    traitName:'연속 강화', traitText:'전투 스킬·궁극기는 차례를 끝내지 않고 기본기를 강화함',
    basic:{ name:'창 찌르기',  tgt:'enemy', fx:[['dmg','T',1.0]],                  text:'맨 앞 적 1명에게 공격력 100% 피해 · 강화 단계가 오를수록 강해짐' },
    basics:[
      { name:'창 찌르기',   tgt:'enemy', ultGain:20, fx:[['dmg','T',1.0]],          text:'0단: 적 1명에게 공격력 100% 피해' },
      { name:'쌍룡 찌르기', tgt:'enemy', ultGain:25, fx:[['dmg','T',0.8,2]],        text:'1단: 적 1명을 2번 찌름 (한 번에 공격력 80%)' },
      { name:'파도 창술',   tgt:'enemy', ultGain:30, fx:[['dmg','T',0.75,3]],       text:'2단: 물결을 감은 창으로 적 1명을 3번 공격 (한 번에 75%)' },
      { name:'용오름 낙하', tgt:'enemy', ultGain:35, fx:[['dmg','T',0.75,4]],       text:'3단: 은하 소용돌이를 타고 뛰어올라 적 1명을 4번 꿰뚫음 (한 번에 75%)' },
      { name:'은하 낙룡',   tgt:'enemy', ultGain:40, fx:[['dmg','T',0.5,4],['dmg','T',2.6],['dmg','adjacent',1.0]], text:'4단 최종형: 적 1명을 4번(50%) 꿰뚫고 하늘에서 내리꽂는 거대한 빛의 창으로 260% 피해 + 상하좌우 한 칸의 적 100% 피해' },
    ],
    skill:{ name:'용의 숨결', tgt:'none', keep:true, pip:true, ultGain:10, req:'surgeRoom', fx:[['surge','skill']], text:'잉크 1(용린이 있으면 용린)로 기본기 1단 강화 · 3단까지' },
    ult:  { name:'용린 해방', tgt:'none', keep:true, req:'surgeUlt', fx:[['surge','ult'],['pips',2]], text:'기본기 1단 더 강화 (3단이면 4단 최종형) + 용린 2칸' } },
  // 참고: 붕괴 스타레일 반디(약점 격파 특화 — 실드를 크게 깎는 스킬, 격파 피해 증가, 궁극기 뒤 재행동) — 불, 붉은 방사선 섬광·땅에서 솟는 결정
  { id:'berserker', name:'광전사', rar:'rare', row:'front', reach:'melee', cost:4, hp:27, atk:10, def:0.12, spd:99, trait:'breaker', breakDmg:1.0,
    traitName:'약점 격파 피해 증가', traitText:'내가 실드를 부수면 격파 피해 2배 · 모든 공격의 속성 약점 격파 +100% · 경계 무시',
    basic:{ name:'도끼 찍기',  tgt:'enemy', fx:[['dmg','T',1.0]],                  text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'파쇄 일격',  tgt:'enemy', breakBonus:1.0, fx:[['dmg','T',1.4]], text:'적 1명에게 공격력 140% 피해 · 속성 약점 격파 +100%' },
    ult:  { name:'업화 돌격',  tgt:'none', req:'enemyFront', breakBonus:0.5, breakAnyEl:true, fx:[['dmg','enemyFront',0.95],['extraTurn','self']], text:'앞줄 적 모두에게 공격력 95% 피해 · 속성과 상관없이 실드를 깎음 + 한 번 더 행동' } },
  // 격파 서포터 — 참고: 붕괴 스타레일 완매(아군 격파 강화 장막) — 연꽃 마법진, 빛 고리 단상
  { id:'miko', name:'무녀', row:'back', reach:'ranged', cost:3, hp:35, atk:9, def:0.08, spd:108, trait:'brkpro',
    traitName:'격파 전문', traitText:'모든 공격의 속성 약점 격파 +50% · 경계 무시',
    basic:{ name:'방울 부적',  tgt:'enemy', fx:[['dmg','T',0.9]],                  text:'적 1명에게 공격력 90% 피해' },
    skill:{ ultGain:40, name:'연꽃 결계',  tgt:'none', fx:[['status','allies','brkup',3]],      text:'아군 모두 3행동 동안 속성 약점 격파 +50%, 약점 격파 피해 +150%' },
    ult:  { name:'파갑 신무',  tgt:'none', fx:[['status','allies','pierce',3]],     text:'아군 모두 3행동 동안 방어 무시 80%' } },
  // 참고: 붕괴 스타레일 은랑(적에게 아군 속성의 약점을 심음) — 초록 빛줄기와 투명한 고리 막, 고리를 두른 나선 빛줄기
  { id:'hexer', name:'주술사', row:'back', reach:'ranged', cost:3, hp:30, atk:10, def:0.05, spd:101, trait:'brkpro',
    traitName:'격파 전문', traitText:'모든 공격의 속성 약점 격파 +50% · 경계 무시',
    basic:{ name:'저주 구슬',  tgt:'enemy', fx:[['dmg','T',0.6]],                  text:'적 1명에게 공격력 60% 피해' },
    skill:{ name:'약점 각인',  tgt:'enemyAny', fx:[['implant','T'],['dmg','T',0.8]], text:'뒷줄 포함 적 1명에게 공격력 80% 피해 + 약점 각인' },
    ult:  { name:'만상 저주',  tgt:'none', fx:[['implant','enemies'],['dmg','enemies',0.5]], text:'적 모두에게 공격력 50% 피해 + 약점 각인' } },
  // 참고: 다키스트 던전·발더스 게이트 '고통 공유' 연결, 스타레일 블랙 스완·원신 꼭두각시(현혹) — 보랏빛 실과 해골 망령, 소용돌이 구슬
  { id:'puppeteer', name:'인형술사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:30, atk:10, def:0.05, spd:100,
    basic:{ name:'실 당기기',  tgt:'enemy', fx:[['dmg','T',1.0]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'운명의 실',  tgt:'enemyPair', fx:[['link','T',2],['dmg','T',0.8],['dmg','T2',0.8]], text:'적 2명을 실로 묶고 (2행동 동안 한 명이 받은 피해의 50%를 다른 한 명도 받음) 실을 홱 당겨 두 적에게 각각 공격력 80% 피해' },
    ult:  { name:'꼭두각시',   tgt:'enemyPuppet', fx:[['puppet','T']],              text:'적 1명이 다음 차례에 자기 편 인물 하나를 공격함 (대상은 내가 고름)' } },
  // ── 2026-12 서포터 3인 ──
  // 참고: 붕괴 스타레일 케리드라(한 아군에게 '군공'을 걸고 충전이 차면 그 아군의 기술이 강화됨) — 황금 화살 문장이 솟는 빛기둥과 기울어진 빛 고리
  { id:'marshal', name:'지휘관', row:'back', reach:'ranged', cost:3, hp:29, atk:8, def:0.08, spd:112,
    basic:{ name:'지휘봉 낙뢰', tgt:'enemy', fx:[['dmg','T',0.8]],                   text:'적 1명에게 공격력 80% 피해' },
    skill:{ name:'연격 명령',  tgt:'allyOther', fx:[['merit','T',2]],               text:'다른 아군 1명에게 군공 +2' },
    ult:  { name:'대관 칙령',  tgt:'allyOther', fx:[['merit','T',3],['status','T','atkup',3],['status','T','pierce',3]], text:'다른 아군 1명에게 군공 +3 (곧바로 한 번 더 행동) + 3행동 동안 공격력 +30%, 방어 무시 80%' } },
  // 참고: 원신 바바라·스타레일 링샤(전체 회복 + 공격 버프), 초록 나선 회오리 이펙트 — 바람의 정령
  { id:'spiritcaller', name:'정령사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:29, atk:8, def:0.06, spd:104, trait:'brkpro',
    traitName:'격파 전문', traitText:'모든 공격의 속성 약점 격파 +50% · 경계 무시',
    basic:{ name:'정령 구슬',  tgt:'enemy', fx:[['dmg','T',0.6]],                   text:'적 1명에게 공격력 60% 피해' },
    skill:{ name:'숲의 숨결',  tgt:'none', fx:[['heal','allies',6],['status','allies','empower',2]], text:'아군 모두 체력 6 회복 + 2행동 동안 공격력 +5' },
    ult:  { name:'정령 폭풍',  tgt:'none', breakBonus:1.0, fx:[['maxhp','allies',4.444444,3],['dmg','enemies',0.5]], text:'아군 모두 3행동 동안 최대 체력 +10 (겹치지 않음) + 적 모두에게 공격력 50% 피해 (속성 약점 격파 +100%)' } },
  // 참고: 붕괴 스타레일 스파클·선데이(치명 버프) — 푸른 별자리 마법진과 겹겹이 떠오르는 고리, 가운데 빛줄기
  { id:'astrologer', name:'점성술사', row:'back', reach:'ranged', cost:3, hp:31, atk:9, def:0.05, spd:112,
    basic:{ name:'별똥 화살', tgt:'enemy', fx:[['dmg','T',1]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'성좌 축복', tgt:'allyReal', fx:[['astro','T',1]],                 text:'아군 1명에게 별의 가호' },
    ult:  { name:'별의 계시', tgt:'allyReal', fx:[['status','T','atkup',3],['status','T','focus',3]], text:'아군 1명 3행동 동안 공격력 +30%, 치명타 확률 +50%' } },
  // ── 2026-12 덤 행동 서포터 · 영웅 ──
  // 참고: 붕괴 스타레일 선데이·브로냐(한 아군 강화 + 곧바로 다시 행동) — 바닥의 금빛 의식 고리와 떠도는 금빛 잎, 위아래 고리가 빛나는 푸른 빛 원통
  { id:'chrono', name:'시간술사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:33.3, atk:10, def:0.06, spd:110,
    basic:{ name:'모래 화살', tgt:'enemy', fx:[['dmg','T',1]],                     text:'적 1명에게 공격력 100% 피해' },
    skill:{ ultGain:20, name:'시간 풍화', tgt:'allyReal', fx:[['status','T','pierce',2]],        text:'아군 1명 2행동 동안 방어 무시 80%' },
    ult:  { name:'되감기',   tgt:'allyOther', fx:[['encore','T']],                    text:'다른 아군 1명에게 되감기' } },
  // 참고: 디아블로 강령술사(시체를 거둬 되살림)·다키스트 던전 영혼 — 무대에서 누가 쓰러지든 영혼을 모아 창으로 쏘거나 아군을 되살린다. 보랏빛·청록 망령불
  { id:'necromancer', name:'사령술사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:30, atk:11, def:0.05, spd:100, trait:'soul',
    traitName:'영혼 수확', traitText:'무대에서 누구든(적·아군 모두) 쓰러질 때마다 영혼 +1 (최대 5)',
    basic:{ name:'망령의 손길', tgt:'enemy', fx:[['dmg','T',1.0]],                  text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'영혼 창',    tgt:'enemyAny', soulAdd:0.25, fx:[['dmg','T',1.1]],  text:'뒷줄 포함 적 1명에게 공격력 110% 피해 + 영혼 1개당 +25%' },
    ult:  { name:'망자의 귀환', tgt:'revive', fx:[['soulSpend',3],['revive']],      text:'영혼 3개를 써서 쓰러진 아군 1명을 체력 50%로 빈칸에 되살림' },
    ult2: { name:'영혼 폭풍',  tgt:'none', req:'enemyAny', fx:[['soulBurst',0.65]],  text:'영혼을 모두 써서 적 모두에게 영혼 1개당 공격력 65% 피해 (영혼이 없어도 1개 몫)' } },
  // 2026-12 도박사 — 직접 설계: 판 위에 카드를 던져 앞면이면 행운 카드가 쌓이고, 5장이면 잭팟. 행운 카드는 도박사 둘레를 돈다
  { id:'gambler', name:'도박사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:27, atk:10, def:0.05, spd:108, trait:'luck',
    traitName:'행운 카드', traitText:'전투 스킬로 던진 카드가 앞면(50%)이면 행운 카드 +1 · 5장이 모이면 그 자리에서 잭팟 (그 적 300% + 다른 적 모두 70%)',
    basic:{ name:'카드 튕기기', tgt:'enemy', fx:[['dmg','T',1.0]],                    text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'운명의 패',  tgt:'enemyAny', keep:true, ultGain:5, fx:[['gamble','T',0.4,0.15]], text:'카드를 던져 뒷줄 포함 적 1명에게 공격력 40% 피해 (행운 카드 1장당 +15%) · 앞면이면 행운 카드 +1 · 잉크가 있으면 계속 던질 수 있음' },
    ult:  { name:'올인',       tgt:'none', req:'enemyAny', fx:[['allin',5,0.45,0.1]],      text:'카드 5장을 적들에게 흩뿌림 (한 장에 공격력 45%, 행운 카드 1장당 +10%) · 앞면마다 행운 카드 +1' } },
  // 2026-12 성배 기사 — 직접 설계: 아군이 받는 피해 일부를 대신 받아 성배에 모으고, 궁극기로 성배를 흘려 아군 모두를 회복
  { id:'grail', name:'성배 기사', rar:'rare', row:'front', reach:'melee', cost:4, hp:33.3, atk:9, def:0.18, spd:98,
    basic:{ name:'은빛 베기',  tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'고통 분담',  tgt:'none',  fx:[['share','self',2]],                text:'2행동 동안 다른 아군이 적에게 받는 피해의 40%를 절반으로 줄여 대신 받음' },
    ult:  { name:'성배의 기적', tgt:'none', fx:[['heal','allies',24]],              text:'아군 모두 체력 24 회복' } },
  // 참고: 붕괴 스타레일 아케론(적에게 표식을 쌓아 궁극기 자원을 모으고, 세 번 베는 궁극기 끝에 화면이 갈라짐) — 보랏빛 초승달·솟는 결정, 블랙홀, 하늘에서 내리꽂는 흰 번개, 깨지는 화면
  { id:'bladesaint', name:'검성', rar:'epic', row:'front', reach:'melee', cost:5, hp:34.4, atk:12, def:0.12, spd:103, trait:'petal', ultMax:11,
    traitName:'꽃잎', traitText:'궁극기 게이지 대신 꽃잎 11장 · 다른 아군이나 작가의 마법이 적에게 디버프를 걸면 그 적마다 꽃 표식 1개 (꽃잎은 한 행동에 최대 2장) · 등장할 때 이미 디버프에 걸린 적마다 꽃 표식 1개와 꽃잎 1장',
    blossom:[[0.6, 0.2], [0.6, 0.2], [1.2, 0.3]],
    basic:{ name:'일섬',   tgt:'enemy', ultGain:0, fx:[['dmg','T',1.0]],             text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'삼화참', tgt:'enemy', ultGain:0, fx:[['bloom', 1.1, 0.55]],         text:'적 1명을 공격력 110%, 다른 적 2명을 55%로 벰 + 꽃 표식 (첫 적 2개, 나머지 1개)' },
    ult:  { name:'만개',   tgt:'none', req:'enemyAny', fx:[['blossom']],              text:'적 모두를 3번 벰 · 꽃 표식이 많은 적일수록 큰 피해' } },
  // 참고: 파이널 판타지 마검사·엘든 링 마법검(주문을 검에 새김), 스타레일 '마력 충전' 계열 — 얼음 마법진 구슬, 홀로그램 큐브, 하늘을 꿰는 빛줄기와 물보라 고리, 겹겹이 퍼지는 고리 기둥
  { id:'spellblade', name:'마검사', rar:'epic', row:'front', reach:'melee', cost:5, hp:37, atk:15, def:0.12, spd:102, trait:'mana',
    traitName:'마력 흡수', traitText:'내 작가가 마법 카드를 쓸 때마다 마력 +1 (최대 6)',
    basic:{ name:'마검 베기',  tgt:'enemy', manaScale:0.15, fx:[['dmg','T',1.0]],     text:'적 1명에게 공격력 100% 피해 (마력 1당 +15%)' },
    skill:{ name:'주문 각인',  tgt:'none', fx:[['engrave']],                        text:'다음에 내 작가가 쓰는 피해 마법이 내 공격력만큼 더 강해짐' },
    ult:  { name:'마력 해방',  tgt:'alloc', req:'manaAny', fx:[['release',1]],    text:'마력을 모두 쓰고, 마력 1당 적 1명에게 공격력 100% 피해를 원하는 적에게 나눠 침' } },
  // 참고: 수 싸움(가위바위보·포커의 읽기), 파이널 판타지 예언자, 붕괴 스타레일 '운명' — 상대의 다음 수를 맞히면 운명이 그 적을 친다.
  // 세 버튼은 겉으로 똑같은 「예지」(잉크 +1, 같은 피해) — 상대는 무엇을 예언했는지 알 수 없다. 점괘 3개가 차면 세 버튼이 서로 다른 「운명」 기술로 바뀐다.
  { id:'prophet', name:'예언가', rar:'epic', row:'back', reach:'ranged', cost:5, hp:31, atk:16, def:0.06, spd:108, trait:'oracle', ultMax:3,
    traitName:'예지', traitText:'기본기·전투 스킬·궁극기 버튼으로 다음에 움직일 적 인물이 무엇을 쓸지 예언 (상대에게는 보이지 않음). 맞히면 그 적에게 강한 피해를 주고 해당 예언의 점괘 획득. 점괘 3개면 세 버튼이 「운명」 기술로 바뀜',
    basic:{ name:'예지', omen:1, tgt:'enemyAny', ultGain:0, fx:[['dmg','T',0.8],['omen',1]],                    text:'뒷줄 포함 적 1명에게 공격력 80% 피해 + 다음 적이 「기본기」를 쓴다고 예언 · 맞히면 그 적에게 210%, 점괘 +1' },
    skill:{ name:'예지', omen:2, tgt:'enemyAny', ink:0, inkGain:1, ultGain:0, fx:[['dmg','T',0.8],['omen',2]],   text:'뒷줄 포함 적 1명에게 공격력 80% 피해 + 다음 적이 「전투 스킬」을 쓴다고 예언 · 맞히면 그 적에게 210%, 점괘 +1' },
    ult:  { name:'예지', omen:3, tgt:'enemyAny', inkGain:1, keepUlt:true, fx:[['dmg','T',0.8],['omen',3]],      text:'뒷줄 포함 적 1명에게 공격력 80% 피해 + 다음 적이 「궁극기」를 쓴다고 예언 · 맞히면 그 적에게 300%, 점괘 +2' },
    reveal:{
      basic:{ name:'별이 지는 밤', reveal:true, tgt:'none', req:'enemyAny', fx:[['dmg','enemies',1.3]],                 text:'점괘 3개를 모두 써서 적 모두에게 공격력 130% 피해' },
      skill:{ name:'깨어진 미래', reveal:true, tgt:'enemyAny', ink:0, fx:[['dmg','T',3.6],['toBack','T']],               text:'점괘 3개를 모두 써서 뒷줄 포함 적 1명에게 공격력 360% 피해 + 그 적의 차례를 맨 뒤로' },
      ult:  { name:'사건의 지평선', reveal:true, tgt:'none', req:'enemyAny', fx:[['dmg','enemies',1.0],['push','enemies',0.35]], text:'점괘 3개를 모두 써서 적 모두에게 공격력 100% 피해 + 적 모두 차례 35% 늦춤' } } },
  // 2026-12 투신 — 직접 설계: 적이 쓰러질 때마다 등 뒤에 팔이 하나씩 자라 영구히 강해지는 아수라. 팔마다 다른 힘, 전투 스킬은 팔 수만큼 벤다
  { id:'asura', name:'투신', rar:'epic', row:'front', reach:'melee', cost:5, hp:33, atk:12, def:0.10, spd:103, trait:'asura',
    traitName:'수라의 팔', traitText:'전장에 있는 동안 적 인물이 쓰러질 때마다 최대 체력 +6, 즉시 같은 양 회복 (전투 끝까지 중첩) · 팔도 최대 4개까지 추가로 자라며 강화 — 1번째 공격력 +30% · 2번째 준 피해의 25% 회복 · 3번째 속도 +25 · 4번째 체력 모두 회복 + 궁극기 즉시 준비',
    basic:{ name:'업화 베기',  tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'육도참',     tgt:'enemy', fx:[['arms',0.5]],                     text:'적 1명을 팔 하나당 한 번씩 공격 (한 번에 공격력 50%, 팔 2개에서 시작) · 쓰러뜨리면 남은 공격은 다른 적에게' },
    ult:  { name:'파천무',     tgt:'none',  req:'enemyAny', fx:[['dmg','enemies',0.8]], text:'적 모두에게 공격력 80% 피해' } },
  // 2026-12 흉내쟁이 — 직접 설계: 마지막으로 나온 전투 스킬(적·아군 모두)을 기억해 그대로 따라 쓴다
  { id:'mimic', name:'흉내쟁이', rar:'rare', row:'back', reach:'ranged', cost:4, hp:29, atk:11, def:0.06, spd:107, trait:'mimic',
    traitName:'되받은 소리', traitText:'적이든 아군이든, 마지막으로 나온 전투 스킬을 기억함',
    basic:{ name:'돌아온 소리', tgt:'enemy', fx:[['dmg','T',0.9]],                  text:'적 1명에게 공격력 90% 피해' },
    skill:{ name:'따라 하기',  tgt:'enemy', fx:[['dmg','T',1.3]],                   text:'기억한 전투 스킬을 그대로 씀 (아직 없으면 적 1명에게 공격력 130% 피해)' },
    ult:  { name:'끝없는 메아리', tgt:'none', req:'enemyAny', fx:[['dmg','enemies',0.6],['extraTurn']], text:'적 모두에게 공격력 60% 피해 · 곧바로 한 번 더 행동' } },
  // 2026-12 뇌신(희귀) — 직접 설계: 행동 순서의 한 자리에 번개 구슬을 심는다. 그 자리 바로 뒤에 차례를 맞는 적이 맞으므로, 지연·가속으로 누가 맞을지를 다툰다
  { id:'stormgod', name:'뇌신', rar:'rare', row:'back', reach:'ranged', cost:4, hp:27, atk:10, def:0.05, spd:102, trait:'bolt',
    traitName:'번개 구슬', traitText:'번개 구슬을 심은 자리 바로 뒤에 차례를 맞는 적에게 벼락이 떨어짐 (공격력 80%, 방어 무시) · 여러 개가 겹치면 한꺼번에 떨어지고 하나마다 더 세짐 (+25%)',
    basic:{ name:'섬광',       tgt:'enemy', fx:[['dmg','T',1.0]],                   text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'번개 심기',  tgt:'enemyAny', fx:[['dmg','T',0.6],['cloud','T']],  text:'뒷줄 포함 적 1명에게 공격력 60% 피해 · 그 적의 차례 바로 앞에 번개 구슬 1개' },
    ult:  { name:'천벌',       tgt:'none',  req:'enemyAny', fx:[['dmg','enemies',0.7],['cloud','enemies']], text:'적 모두에게 공격력 70% 피해 · 모든 적의 차례 앞에 번개 구슬 1개씩' } },
  { id:'coppelia',name:'태엽 장인',rar:'rare',row:'back',reach:'ranged',cost:4,hp:27,atk:8,def:.07,spd:106,trait:'winder',
    traitName:'태엽 감기',traitText:'아군 등장 시 그 아군에게 전장 아군 1명당 방어막 1 부여. 자신과 소환물도 포함한다.',
    basic:{name:'방전 톱니',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'긴급 정비',tgt:'repair',ink:0,fx:[['ult','T',20],['ink',1]],text:'아군 1명 궁극기 게이지 +20 · 잉크 +1'},
    ult:{name:'열두 시의 합주',tgt:'none',fx:[['clockwork']],text:'자신과 소환물을 포함한 아군 모두 즉시 1회 추가 행동 (한 인물은 한 라운드에 1번까지) · 다음 1행동 동안 공격력 +20%'} },
  { id:'mortis',name:'장의사',rar:'rare',row:'back',reach:'ranged',cost:4,hp:28,atk:9,def:.06,spd:96,trait:'funeral',
    traitName:'장례식',traitText:'적 또는 아군 인물이 사망할 때마다 모든 적에게 장송 1중첩. 장송은 행동 종료 시 중첩당 피해 1을 준다. 최대 8중첩 · 정화 가능',
    basic:{name:'촛불',tgt:'enemy',fx:[['dmg','T',.8],['status','T','dirge',1]],text:'적 1명에게 공격력 80% 피해 · 장송 1중첩'},
    skill:{name:'죽음의 선고',tgt:'enemyAny',fx:[['status','T','dirge',3]],text:'적 1명에게 장송 3중첩'},
    ult:{name:'진혼곡',tgt:'none',req:'enemyAny',fx:[['requiem']],text:'모든 적의 장송을 소모해 중첩당 고정 피해 9'} },
  // 참고: 붕괴 스타레일 카프카(지속 피해 폭발). 터뜨리면 사라지므로 '지금 잡을지, 더 쌓을지'를 고른다
  { id:'igniter',name:'점화사',rar:'rare',row:'back',reach:'ranged',cost:4,hp:28,atk:9,def:.05,spd:106,
    basic:{name:'잉걸불',tgt:'enemy',fx:[['dmg','T',.7],['status','T','burn',2]],text:'적 1명에게 공격력 70% 피해 + 화상 2'},
    skill:{name:'점화',tgt:'enemyDot',fx:[['ignite','T',2]],text:'뒷줄 포함 적 1명에게 남은 화상·독·장송을 지금 한꺼번에 터뜨리고 지움 · 남은 피해의 200%'},
    ult:{name:'세계를 사르는 검',tgt:'none',req:'enemyAny',fx:[['status','enemies','burn',1],['ignite','enemies',1.0,true]],text:'적 모두에게 화상 1 + 남은 화상·독·장송을 지우지 않고 터뜨림 · 남은 피해의 100%'} },
  { id:'elise',name:'광신도',row:'front',reach:'melee',cost:3,hp:28,atk:8,def:.10,spd:101,trait:'devotion',
    traitName:'불타는 신앙',traitText:'현재 체력 비율에 비례해 공격력 증가. 체력이 가득 차면 +30%',
    basic:{name:'참회',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'희생',tgt:'enemy',fx:[['offering'],['dmg','T',1.5]],text:'현재 체력의 15% 소모 (최소 1 남김) · 적 1명에게 공격력 150% 피해'},
    ult:{name:'순교',tgt:'enemy',fx:[['dmg','T',1.6]],text:'적 1명에게 공격력 160% + 잃은 체력의 70% 피해'} },
  // 소환물 (편성·덱에 들어가지 않음). auto: 자기 차례에 알아서 공격
  { id:'billy',name:'천재 총잡이',rar:'epic',row:'back',reach:'ranged',cost:5,hp:31,atk:12,def:.05,spd:108,trait:'revolver',
    traitName:'리볼버',traitText:'일반탄 3발과 관통탄·폭발탄·황금탄 각 1발을 장전한다. 첫 발은 무료, 같은 차례의 추가 사격은 한 발당 잉크 1. 원하는 순간에 차례를 끝낼 수 있다.',
    basic:{name:'사격',tgt:'enemyAny',keep:true,fx:[['dmg','T',.6]],text:'탄환 1발을 골라 사격한다. 일반탄 60%, 관통탄 80%, 폭발탄 60%, 황금탄 150%'},
    skill:{name:'재장전',tgt:'none',ink:0,fx:[['refillBilly']],text:'남은 탄환을 버리고 새로 6발을 장전한다. 차례 종료'},
    ult:{name:'황야의 결투',tgt:'enemyAny',fx:[['fanBilly']],text:'남은 탄환을 순서대로 한 적에게 전부 발사한다. 잉크 소모 없이 대상을 끝까지 유지한다.'},
    rounds:[null,
      {name:'관통탄',fx:[['dmg','T',.8]],text:'방어율과 방어막을 무시하고 80% 피해'},
      {name:'폭발탄',fx:[['dmg','T',.6]],text:'대상과 상하좌우 적에게 60% 피해'},
      {name:'황금탄',fx:[['dmg','T',1.5]],text:'한 명에게 150% 피해'}]
  },
  { id:'leviathan',name:'심해의 포식자',rar:'epic',row:'front',reach:'melee',cost:5,hp:46.7,atk:11,def:.10,spd:88,trait:'abyss',
    traitName:'위장',traitText:'적 하나를 삼켜 원래 칸을 비워 둔다. 삼켜진 적은 자기 차례마다 안에서 기본 공격. 포식한 행동 이후 매 행동 끝에 적 최대 체력의 20%를 소화한다. 안에서 적이 죽으면 최대 체력 +10, 공격력 +2. 먼저 쓰러지면 적이 돌아온다.',
    basic:{name:'물어뜯기',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 100% 피해'},
    skill:{name:'포식',tgt:'enemy',ink:2,fx:[['swallow']],text:'체력이 40% 이하인 적 인물 1명을 삼킨다'},
    skill2:{name:'소화',tgt:'none',ink:1,fx:[['dmg','belly',1.2]],text:'뱃속의 적에게 120% 피해'},
    ult:{name:'심해의 아귀',tgt:'none',fx:[['dmg','enemies',1.2],['swallow',true]],text:'적 전체에 120% 피해. 뱃속이 비었다면 남은 체력이 가장 낮은 적 인물 1명을 삼킨다'} },
  { id:'faust',name:'극작가',rar:'epic',row:'back',reach:'ranged',cost:5,hp:30,atk:11,def:.06,spd:102,trait:'dramatist',
    traitName:'미완성 원고',traitText:'등장 시 결말 선택. 서로 다른 적 3명 공격 시 학살극(전체 180%), 인물 2명 사망 시 비극(최저 체력 350%), 무피해 2행동 시 독백(한 명에게 100% 4회). 완성 후 다른 결말을 쓴다.',
    basic:{name:'만년필',tgt:'enemyAny',fx:[['dmg','T',1]],text:'적 1명에게 100% 피해'},
    skill:{name:'퇴고',tgt:'enemyAny',ink:1,fx:[['dmg','T',1.3]],text:'적 1명에게 130% 피해 · 결말 교체 가능. 교체 시 진행도 초기화'},
    ult:{name:'작가의 권한',tgt:'none',fx:[['curtain']],text:'조건에 관계없이 지금 쓰는 결말을 즉시 완성한다'},
    acts:[null,
      {name:'학살극',fx:[['dmg','enemies',1.8]],text:'적 전체에 180% 피해'},
      {name:'비극',fx:[['dmg','T',3.5]],text:'체력이 가장 낮은 적에게 350% 피해'},
      {name:'독백',fx:[['dmg','T',1,4]],text:'같은 적에게 100% 피해 4회'}
    ] },
  { id:'gilgamesh',name:'검의 군주',rar:'epic',row:'back',reach:'ranged',cost:5,hp:33.3,atk:11,def:.08,spd:101,trait:'armory',
    traitName:'왕의 무기고',traitText:'검 6자루로 시작. 던진 검은 적이 떠나도 그 칸에 남는다. 남은 검이 없으면 기본기가 귀환으로 바뀐다.',
    basic:{name:'투검',tgt:'enemyAny',fx:[['royal','throw',1.1]],text:'검 1자루를 던져 적 1명에게 110% 피해'},
    recall:{name:'귀환',tgt:'none',fx:[['royal','recall',.5]],text:'꽂힌 검을 모두 회수한다. 해당 칸에 검마다 50% 피해'},
    skill:{name:'왕의 명령',tgt:'alloc',ink:2,fx:[['royal','order',.7]],text:'검 1~3자루를 원하는 적에게 분배 · 한 자루당 70% 피해'},
    ult:{name:'왕의 심판',tgt:'none',fx:[['royal','judge',1,.3]],text:'검마다 꽂힌 칸에 100% · 상하좌우에 30% 피해 후 모두 회수'} },
  { id:'kael',name:'염룡 검사',rar:'epic',row:'front',reach:'melee',cost:5,hp:39,atk:12,def:.1,spd:102,trait:'dragonFire',
    traitName:'역린',traitText:'전투 스킬 적중 시 화염 +1. 대상 차례마다 고정 피해 4. 3중첩 시 모두 소모해 해당 적에게 210% 추가 공격.',
    basic:{name:'발도',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 100% 피해'},
    skill:{name:'적월참',tgt:'enemy',ink:1,fx:[['dmg','T',1.9]],text:'적 1명에게 190% 피해 · 화염 +1'},
    ult:{name:'염룡 개방',tgt:'none',fx:[['awakenKael']],text:'이후 4회 행동 동안 변신 · 기본기 145% · 전투 스킬 3명 135% · 다시 궁극기 사용 시 적 전체 230%'},
    awakened:{
      basic:{name:'용아섬',tgt:'enemy',ultGain:35,fx:[['dmg','T',1.45]],text:'적 1명에게 145% 피해 · 게이지 +35'},
      skill:{name:'삼천화륜',tgt:'enemyAny',ink:1,ultGain:40,fx:[['dmg','kaelThree',1.35]],text:'지정한 적과 체력이 낮은 다른 적 2명에게 135% 피해 · 화염 +1 · 게이지 +40'},
      ult:{name:'종언 · 천룡멸세',tgt:'none',fx:[['dmg','enemies',2.3]],text:'적 전체에게 230% 피해'}
    } },
  { id:'atlas',name:'거인왕',rar:'epic',row:'front',reach:'melee',cost:5,hp:78,atk:17,def:.15,spd:72,trait:'colossus',wide:true,
    traitName:'거대한 육체',traitText:'전열의 나란히 붙은 두 칸을 차지한다. 두 칸이 비어 있어야 등장하며 자리를 옮기지 않는다. 광역 공격이 두 칸에 모두 적중하면 두 번째 피해는 50%만 받는다.',
    basic:{name:'내려찍기',tgt:'enemy',fx:[['dmg','T',1.2],['dmg','behind',.6]],text:'적 1명에게 공격력 120% 피해 · 바로 뒤에 있는 적에게 60% 피해'},
    skill:{name:'집어 던지기',tgt:'hurl',ink:2,fx:[['hurl',1,1.5]],text:'적 전열 인물 1명을 들어 올려 다른 적에게 던진다. 던져진 인물에게 공격력 100%, 충돌한 인물에게 150% 피해. 두 인물의 위치가 서로 바뀐다'},
    ult:{name:'천지가 무너지다',tgt:'quake',fx:[['quake',3]],text:'상대 전장에서 연결된 4칸을 골라 다음 자신의 차례까지 준비한다. 준비하는 동안 범위가 상대에게도 보인다. 다음 차례에 그 칸의 적들에게 공격력 300% 피해. 준비 중 약점이 격파되면 취소된다'} },
  { id:'phoenix',name:'불사조 기사',rar:'epic',row:'front',reach:'melee',cost:5,hp:26.4,atk:9,def:.08,spd:95,trait:'rebirth',
    traitName:'윤회',traitText:'인간 기사 → 화염 기사(체력 50 · 공격 15 · 속도 115) → 불사조(26 · 22 · 140). 변신 시 강화와 상태 이상을 지우고 게이지 유지. 마지막 죽음만 처치로 인정.',
    basic:{name:'여명의 검',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 100% 피해'},
    skill:{name:'불씨 베기',tgt:'enemy',ink:1,fx:[['dmg','T',1.3],['sunCost',10]],text:'적 1명에게 130% 피해 · 체력 10 소모'},
    ult:{name:'최후의 태양',tgt:'none',fx:[['dmg','enemies',1],['sunCost',0]],text:'현재 생명 소모 · 적 전체 100% 피해 (화염 기사 150% / 불사조 190%)'},
    forms:[null,{ hp:23.3,atk:15,spd:115,
      basic:{name:'화염검',tgt:'enemy',fx:[['dmg','T',1],['status','T','burn',3]],text:'적 1명에게 100% 피해 · 화상 3'},
      skill:{name:'홍련의 날개',tgt:'none',ink:1,fx:[['dmg','enemyFront',1],['status','enemyFront','burn',3]],text:'앞줄 적 전체 100% 피해 · 화상 3'},
      ult:{name:'최후의 태양',tgt:'none',fx:[['dmg','enemies',1.5],['sunCost',0]],text:'적 전체 150% 피해 · 불사조로 변신'}
    },{ hp:12.2,atk:22,spd:140,
      basic:{name:'일광의 발톱',tgt:'enemy',fx:[['dmg','T',1.3]],text:'적 1명에게 130% 피해'},
      skill:{name:'불멸의 비상',tgt:'none',ink:1,fx:[['dmg','enemies',0.95],['sunCost',6]],text:'적 전체 95% 피해 · 체력 6 소모'},
      ult:{name:'최후의 태양',tgt:'none',fx:[['dmg','enemies',1.9],['sunCost',0]],text:'적 전체 190% 피해 · 마지막 생명 소모'}
    }] },
  { id:'heimdall', name:'마지막 문지기', rar:'rare',row:'front',reach:'melee',cost:4,hp:39.4,atk:8,def:.15,spd:94,trait:'watch',
    traitName:'경계 태세',traitText:'아군이 반격하면 그 아군에게 방어막 5 부여, 내 궁극기 게이지 +8',
    basic:{ ultGain:15,name:'방패 강타',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{ ultGain:25,name:'수호자의 맹세',tgt:'ally',fx:[['gift','T','oath',2]],text:'아군 1명 2행동 동안 받는 피해 25% 감소 · 반격 피해 50% 증가'},
    ult:{name:'종말의 나팔',tgt:'none',fx:[['gift','allies','horn',1]],text:'아군 전원 다음 피격 시 1회 80% 반격 · 기존 반격에는 같은 계수 추가'} },
  { id:'lumi', name:'백토끼',rar:'rare',row:'back',reach:'ranged',cost:4,hp:29,atk:10,def:.05,spd:129,trait:'hurry',
    traitName:'바쁜 발걸음',traitText:'아군이 더 느린 적을 공격하면 다음 차례 10% 당김 · 행동당 한 번',
    basic:{name:'시계 던지기',tgt:'enemy',fx:[['dmg','T',.9],['gift','T','tardy',2]],text:'적 1명에게 90% 피해 · 2행동 동안 속도 -5'},
    skill:{name:'지각이야!',tgt:'ally',fx:[['gift','T','rush',2],['gift','fastest','delayClock',2]],text:'2행동 동안 아군 한 명 속도 +30 · 가장 빠른 적 속도 -20'},
    ult:{name:'이상한 나라의 시간',tgt:'none',fx:[['gift','allies','hour',2],['gift','enemies','delayClock',2]],text:'2행동 동안 아군 전체 속도 +20 · 적 전체 속도 -20'} },
  { id:'orthros',name:'쌍둥이 늑대',rar:'epic',row:'front',reach:'melee',cost:5,hp:32,atk:15,def:.09,spd:106,trait:'twins',
    traitName:'쌍성의 사냥',traitText:'행동 후 불 ↔ 얼음 교대. 불은 화상·서리·빙결 중 하나라도 있으면 50% 추가타 1회. 얼음은 화상 적에게 서리 2 추가, 빙결 적에게 확정 치명타',
    basic:{name:'불꽃 송곳니',tgt:'enemy',fx:[['dmg','T',1],['status','T','burn',2]],text:'적 1명에게 100% 피해 + 화상 2'},
    skill:{name:'붉은 늑대',tgt:'enemy',fx:[['dmg','T',1.5],['status','T','burn',3]],text:'150% 피해 + 화상 3 · 행동 후 얼음으로 교대'},
    iceBasic:{name:'서리 송곳니',tgt:'enemy',fx:[['frost','T',1],['dmg','T',1]],text:'서리 1 부여 후 100% 피해 · 화상 적은 서리 2 추가'},
    iceSkill:{name:'푸른 늑대',tgt:'enemy',fx:[['frost','T',3],['dmg','T',1.2]],text:'서리 3 부여 후 120% 피해 · 화상 적은 서리 2 추가로 즉시 빙결'},
    ult:{name:'일식과 월식',tgt:'enemyAny',fx:[['dmg','T',0.25,10],['eclipse','T']],text:'적 한 명에게 25%씩 10회 + 100% 폭발 · 화상과 서리 또는 빙결이 함께 있으면 폭발 160%'} },
  { id:'morgana',name:'생명의 대가',rar:'epic',row:'back',reach:'ranged',cost:5,hp:38.3,atk:11,def:.08,spd:103,trait:'chalice',
    traitName:'붉은 성배',traitText:'아군이 실제로 잃은 체력의 35%를 혈액으로 저장 (최대 72)',
    basic:{name:'흡혈',tgt:'enemy',fx:[['dmg','T',1],['leech','self',.3]],text:'적 한 명에게 100% 피해 · 준 피해의 30% 회복'},
    skill:{ ultGain:50, ink:0,name:'피의 계약',tgt:'allyReal',fx:[['pact','T']],text:'아군 현재 체력 20% 소모 (1 이상 유지) · 2행동 동안 공격력 +60%, 치명타 확률 +30%'},
    ult:{name:'영원한 밤',tgt:'none',fx:[['redMoon','enemies']],text:'혈액 전부 소모 · 아군 전체 10 + 혈액의 35% 회복 · 적 전체 공격력 50% + 혈액의 25% 피해'} },
  { id:'engineer', name:'포탑 기술자', rar:'rare', row:'back', reach:'ranged', cost:4, hp:31.7, atk:10, def:0.05, spd:102,
    basic:{ name:'정밀 사격', tgt:'enemy', fx:[['dmg','T',1]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'오연탄', tgt:'enemyAny', ink:1, fx:[['ricochet','T',0.5]], text:'적 사이를 튕기며 총 5회 공격 · 각 50% (적이 하나면 집중 사격)' },
    ult:{ name:'자동 포대', tgt:'none', req:'turretRoom', fx:[['raise','turret',1]], text:'빈칸에 터렛 설치 · 다이달이 쓰러져도 체력이 낮은 적을 자동 공격 (아군 1기 한정)' } },
  { id:'conductor', name:'지휘자', rar:'rare', row:'back', reach:'ranged', cost:4, hp:34.7, atk:10, def:0.06, spd:108,
    basic:{ name:'지휘봉', tgt:'enemy', fx:[['dmg','T',1]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'합주', tgt:'partner', ink:1, fx:[['conduct','T']], text:'다른 아군 1명과 그 소환수들이 바로 행동 · 1행동 동안 공격력 +30%' },
    ult:{ name:'다 카포', tgt:'chargeAlly', fx:[['ult','T',35],['status','T','atkup',2],['extraTurn','self']], text:'다른 아군 1명 게이지 +35 · 2행동 동안 공격력 +30% · 자신은 재행동' } },
  { id:'cutpurse', name:'의적', rar:'rare', row:'front', reach:'melee', cost:4, hp:32, atk:10, def:0.1, spd:112, trait:'coins',
    traitName:'전리품', traitText:'다른 아군의 공격마다 코인 +1 (연타·광역은 한 번). 10개를 모을 때마다 체력이 가장 낮은 적에게 85% 추가 공격',
    basic:{ name:'단검', tgt:'enemy', fx:[['dmg','T',1]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'슬쩍', tgt:'enemyAny', fx:[['steal','T',3],['dmg','T',1.0]], text:'적 1명에게 100% 피해 · 코인 최대 3개 훔침 (적 차례마다 3개 보충)' },
    ult:{ name:'황금 일격', tgt:'enemyAny', fx:[['cashout','T',1.5,0.15]], text:'코인 전부 소모 · 적 1명에게 공격력 150% + 코인당 15% 피해' } },
  // 참고: 체스의 폰 승급 · 거울 나라의 앨리스(하얀 기사)
  { id:'alice', name:'체스 소녀', rar:'epic', row:'back', reach:'ranged', cost:5, hp:38, atk:13, def:0.08, spd:106,
    basic:{ name:'비숍의 사선', tgt:'enemy', fx:[['dmg','T',1.0]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'병정 행진', tgt:'none', ink:1, req:'raiseRoom', fx:[['raise','pawn',2]], text:'카드 병정 소환 (최대 2명) · 3번 행동하면 하얀 기사, 이후 2번 공격하면 하얀 비숍 또는 하얀 룩 (각 50%)' },
    ult:{ name:'체크메이트', tgt:'enemyAny', fx:[['checkmate',1.8,0.7]], text:'뒷줄 포함 적 1명에게 공격력 180% 피해 + 내 체스 말 하나마다 70% 피해' } },
  { id:'toto', name:'장난감 기관사', rar:'epic', row:'back', reach:'ranged', cost:5, hp:32, atk:11, def:.06, spd:104, trait:'toyRail',
    traitName:'꼬마 순환선', traitText:'정규 행동 후 열차가 1칸 전진. 기관차는 공격력 70%, 뒤따르는 객차는 각각 35%로 해당 칸 타격. 3회 적중마다 객차 +1 (최대 3량).',
    basic:{name:'칙칙폭폭!',tgt:'enemy',fx:[['dmg','T',.8]],text:'적 1명에게 공격력 80% 피해'},
    skill:{name:'출발합니다!',tgt:'railDir',fx:[['railRun',2]],text:'진행 방향을 고른 뒤 열차가 2칸 더 달린다.'},
    ult:{name:'꿈나라 특급열차!',tgt:'none',fx:[['railRun',6]],text:'객차를 모두 분리하며 한 바퀴 질주. 모든 적에게 공격력 130% + 객차당 40% 피해. 이후 특성은 정상 발동.'} },
  { id:'veil', name:'무영검객', rar:'epic', row:'front', reach:'melee', cost:5, hp:36, atk:13, def:.12, spd:111, trait:'shadeStep',
    traitName:'무영', traitText:'자리가 바뀔 때마다 떠난 칸에 잔상을 남긴다. 최근 4개까지 유지하며 한 칸에 여럿이 겹칠 수 있다.',
    basic:{name:'일섬',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'교차 보법',tgt:'veilPair',fx:[['dmg','T',1.25],['vault','T2',0]],text:'적 1명에게 공격력 125% 피해 후 아군 1명과 자리를 바꾼다.'},
    ult:{name:'무영검진',tgt:'none',fx:[['shadeRush',1.35]],text:'잔상을 모두 소모. 각각 정면 열의 가장 가까운 적을 공격력 135%로 벤다. 빈 열은 빗나간다.'} },
  { id:'mycor', name:'균사술사', rar:'rare', row:'back', reach:'ranged', cost:4, hp:30, atk:11, def:.07, spd:102, trait:'sporeBloom',
    traitName:'포자 폭발', traitText:'기생한 적이 자기 정규 차례에 화상·독·장송으로 체력을 잃으면 버섯이 성장 (차례당 1회). 3회 성장 시 폭발해 심을 때 공격력의 200%, 상하좌우에는 80% 피해. 정화 가능.',
    basic:{name:'포자탄',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'기생',tgt:'cleanHost',fx:[['plantSpore',0]],text:'버섯이 없는 적 1명에게 버섯을 심는다.'},
    ult:{name:'균사림',tgt:'none',fx:[['plantSpore',1]],text:'화상·독·장송이 걸려 있고 버섯이 없는 모든 적에게 버섯을 심는다.'} },
  { id:'ruben', name:'금서의 인쇄공', rar:'rare', row:'back', reach:'ranged', cost:4, hp:31, atk:10, def:.08, spd:100, trait:'printing',
    traitName:'예약 인쇄',traitText:'조판한 주문은 다음 정규 차례 시작에 원래 피해의 150%로 인쇄된다. 지정한 칸이 비면 빗나간다.',
    basic:{name:'활자 발사',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'조판',tgt:'typeset',ink:0,fx:[['typeset',0]],text:'손의 불씨 또는 화염구 1장과 그 비용을 내고 적이 서 있는 칸에 예약 인쇄.'},
    ult:{name:'대량 인쇄',tgt:'typeset',fx:[['typeset',1]],text:'조판한 주문을 즉시 인쇄. 해당 칸에 200%, 상하좌우에 100% 피해. 예약이 없으면 불씨 또는 화염구와 그 비용을 낸다.'} },
  { id:'bran', name:'방패 세공사', rar:'common', row:'front', reach:'melee', cost:3, hp:38, atk:9, def:.16, spd:96, trait:'forgePlate',
    traitName:'이음새',traitText:'옮긴 방어막은 받는 아군의 방어막과 합쳐져 그 아군의 다음 차례까지 유지된다. 방어막 총량은 그대로다.',
    basic:{name:'방패 강타',tgt:'enemy',fx:[['dmg','T',1]],text:'적 1명에게 공격력 100% 피해'},
    skill:{name:'방벽 재배치',tgt:'shieldPair',fx:[['transferPlate',0]],text:'아군 한 명의 방어막을 전부 다른 아군에게 옮긴다.'},
    ult:{name:'철옹성',tgt:'plateTo',fx:[['transferPlate',1]],text:'아군 전원의 방어막을 선택한 아군 한 명에게 모은다.'} },

  // ── 전설 인물 ── 정말로 살았던 사람들. 한 편성에 한 명뿐이고 영웅과는 함께 둘 수 없다 (teamLimit)
  { id:'musashi', name:'이천일류 검호', rar:'legend', row:'front', reach:'melee', cost:5, hp:37, atk:15, def:0.12, spd:110, trait:'dread',
    full:'미야모토 무사시', years:'1584 – 1645',
    traitName:'예순 번의 승부', traitText:'적을 쓰러뜨릴 때마다 남은 적 모두에게 두려움 +1',
    basic:{ name:'석화의 일격', tgt:'enemy', fx:[['dmg','T',1.0],['status','T','fear',1]], text:'적 1명에게 공격력 100% 피해 + 두려움 1' },
    skill:{ name:'너는 이미 졌다', tgt:'enemy', fx:[['sever','T',1.3,'hp']], text:'적 1명에게 공격력 130% 피해. 남은 체력이 25% 이하면 즉사, 아니면 두려움 +1' },
    ult:  { name:'만리일공', tgt:'enemyAny', fx:[['sever','T',3.0,'fear']], text:'뒷줄 포함 적 1명에게 공격력 300% 피해. 두려움이 3이면 즉사' } },
  { id:'einstein', name:'상대성의 물리학자', rar:'legend', row:'back', reach:'ranged', cost:5, hp:31, atk:12, def:0.08, spd:104, trait:'certain',
    full:'알베르트 아인슈타인', years:'1879 – 1955',
    traitName:'신은 주사위를 던지지 않는다', traitText:'무대에 있는 동안 적의 공격은 치명타가 되지 않음',
    basic:{ name:'광전효과', tgt:'enemyAny', fx:[['dmg','T',1.0]], text:'뒷줄 포함 적 1명에게 공격력 100% 피해' },
    skill:{ name:'시공간 왜곡', tgt:'warp', fx:[['dmg','T',1.2],['warp']], text:'뒷줄 포함 적 1명에게 공격력 120% 피해 + 그 적의 차례가 내 아군 1명보다 빠르면 서로 맞바꿈' },
    ult:  { name:'E = mc²', tgt:'enemyAny', fx:[['emc2','T',0.35]], text:'고른 적의 질량(최대 체력) 35%만큼 적 모두에게 피해' } },
  { id:'mozart', name:'신동 작곡가', rar:'legend', row:'back', reach:'ranged', cost:5, hp:30, atk:13, def:0.06, spd:112, trait:'pitch',
    full:'볼프강 아마데우스 모차르트', years:'1756 – 1791',
    traitName:'절대음감', traitText:'적 1명을 공격하면 같은 마디의 다른 적에게도 공격력 50% 피해 · 떨어지는 음표마다 6% 확률로 강한 음 (공격력 60% 추가 피해 + 기절)',
    basic:{ name:'작은 별 변주곡', tgt:'enemyAny', notes:7, fx:[['dmg','T',1.0]], text:'뒷줄 포함 적 1명에게 음표 7개로 공격력 100% 피해' },
    skill:{ name:'터키 행진곡', tgt:'enemyAny', notes:10, fx:[['linger','T'],['dmg','T',1.2]], text:'뒷줄 포함 적 1명의 차례를 다음 적 바로 앞까지 늦추고 음표 10개로 공격력 120% 피해' },
    ult:  { name:'밤의 여왕', tgt:'none', req:'enemyAny', notes:5, fx:[['aria','enemies',0.7,0.25,4]], text:'적 모두에게 음표 5개씩 공격력 70% 피해 · 같은 마디의 다른 적 1명마다 25% 더 · 남은 잉크 1마다 피해 +4 (잉크는 줄지 않음)' } },
  { id:'yisunsin', name:'삼도수군통제사', rar:'legend', row:'front', reach:'ranged', cost:5, hp:36, atk:12, def:0.14, spd:98, trait:'odds',
    full:'이순신', years:'1545 – 1598',
    traitName:'신에게는 아직', traitText:'열세 1마다 아군 모두 방어율 +6%, 효과 저항 +15% · 아군이 떠날 때마다 결의 +1',
    basic:{ name:'천자총통', tgt:'enemy', fx:[['dmg','T',1.0]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'학익진', tgt:'none', req:'enemyAny', fx:[['crane','enemies',0.15,0.05],['adapt']], text:'적 모두에게 공격력 15% 피해를 무대의 우리 인물 수만큼 되풀이 · 열세 1마다 한 번에 5% 더 · 이제부터 적이 되풀이하는 기술에 적응' },
    ult:  { name:'필사즉생', tgt:'none', req:'enemyAny', fx:[['stand'],['rally','allies',6,4,0.1,0.1],['dmg','enemies',0.6]], text:'적 모두에게 공격력 60% 피해 · 내 다음 차례까지 아군 모두 체력 1로 버팀 · 결의를 모두 써서 아군 모두 방어막 6, 다른 아군은 차례가 10% 빨리 옴 (결의와 열세 1마다 방어막 4, 차례 10% 더)' } },
  { id:'picasso', name:'입체파 화가', rar:'legend', row:'back', reach:'ranged', cost:5, hp:34, atk:13, def:0.06, spd:106, trait:'steal',
    full:'파블로 피카소', years:'1881 – 1973',
    traitName:'위대한 예술가는 훔친다', traitText:'공격할 때마다 맞은 적 모두에게서 공격력 1씩 훔쳐 가짐 (그 판 끝까지)',
    basic:{ name:'빛으로 그린 황소', tgt:'enemyAny', fx:[['dmg','T',1.0]], text:'뒷줄 포함 적 1명에게 공격력 100% 피해' },
    skill:{ name:'콜라주', tgt:'collage', fx:[['dmg','T',1.1],['status','T','expose',1],['collage']], text:'뒷줄 포함 적 1명에게 공격력 110% 피해 + 약점 노출 1 · 그 적의 나쁜 효과를 모두 오려 다른 적 1명에게도 붙임' },
    ult:  { name:'게르니카', tgt:'none', fx:[['guernica',0.9,0.25]], text:'적 모두에게 공격력 90% 피해 · 그 적에게 걸린 나쁜 효과 한 종류마다 +25%' } },
  { id:'archimedes', name:'시라쿠사의 수학자', rar:'legend', row:'back', reach:'ranged', cost:5, hp:34, atk:12, def:0.10, spd:99, trait:'eureka',
    full:'아르키메데스', years:'기원전 287 – 212',
    traitName:'유레카', traitText:'공격할 때마다 깨달음 +1 (최대 9). 궁극기를 쓰면 깨달음을 모두 써서, 1마다 도형 하나가 떨어지며 적 모두에게 추가 공격 (원뿔 15% → 구 30% → 원기둥 45%를 되풀이) · 내 차례마다 가장 많이 다친 아군 1명이 잃은 체력의 15% 회복',
    basic:{ name:'내 원을 밟지 마라', tgt:'enemyAny', fx:[['dmg','T',1.0]], text:'뒷줄 포함 적 1명에게 공격력 100% 피해' },
    skill:{ name:'불타는 거울', tgt:'enemyAny', fx:[['mirrors','T',0.4],['status','T','burn',2]], text:'아군마다 거울 하나씩 햇빛을 모아, 뒷줄 포함 적 1명에게 거울 하나당 공격력 40% 피해 + 화상 2' },
    ult:  { name:'지렛대', tgt:'none', fx:[['dmg','enemies',1.1],['lever']], text:'적 모두에게 공격력 110% 피해 + 적의 앞줄과 뒷줄을 통째로 뒤바꿈' } },
  { id:'newton', name:'만유인력의 발견자', rar:'legend', row:'back', reach:'ranged', cost:5, hp:35, atk:14, def:0.10, spd:96, trait:'gravity',
    full:'아이작 뉴턴', years:'1642 – 1727',
    traitName:'만유인력', traitText:'체력이 50% 이하가 되면 한 판에 한 번, 상대 편에 중력장을 5라운드 펼치고 적 모두에게 공격력 70% 피해 + 중력 1',
    basic:{ name:'중력 구슬', tgt:'enemy', fx:[['dmg','T',1.0],['status','T','grav',1]], text:'적 1명에게 공격력 100% 피해 + 중력 1' },
    skill:{ name:'거꾸로 내리는 비', tgt:'enemy', ink:1, fx:[['levitate','T'],['status','T','grav',1]], text:'적 1명을 띄우고 중력 1 · 우리 편에게 맞을 때마다 중력 +1 · 그 적의 차례가 오면 땅에 처박혀 공격력 120% + 중력 1마다 40% 피해' },
    ult:  { name:'하늘이 내려앉는다', tgt:'none', req:'enemyAny', fx:[['crush',1.0,0.25,0.6]], text:'적 모두에게 공격력 100% 피해 · 중력 1마다 25% 더 · 떠 있던 적은 60% 더. 쓴 뒤 중력은 사라짐' } },
  { id:'darwin', name:'진화론의 박물학자', rar:'legend', row:'front', reach:'melee', cost:5, hp:40, atk:13, def:0.12, spd:104, trait:'evolve',
    full:'찰스 다윈', years:'1809 – 1882',
    traitName:'자연선택', traitText:'공격을 맞을 때마다 그 적의 속성에 적응 +1 · 적응 1마다 그 속성에게 받는 피해 10% 감소 (최소 1)',
    basic:{ name:'생명의 도약', tgt:'enemy', fx:[['dmg','T',1.0]], text:'적 1명에게 공격력 100% 피해' },
    skill:{ name:'진화', tgt:'enemy', ink:1, fx:[], text:'적을 공격하고 그 적의 속성에 적응 +1. 적응이 모두 합쳐 3개가 될 때마다 다음 단계로 진화해 공격이 바뀜' },
    stages:[
      { name:'호모 하빌리스 · 돌', tgt:'enemy', ink:1, fx:[['learn'],['dmg','T',1.3]], text:'적 1명에게 공격력 130% 피해 + 적응 1' },
      { name:'호모 에렉투스 · 불', tgt:'enemy', ink:1, fx:[['learn'],['dmg','T',0.9],['dmg','chain2',0.9]], text:'적 1명과 체력이 낮은 다른 적 2명에게 공격력 90% 피해 + 적응 1' },
      { name:'하이델베르크인 · 창', tgt:'enemyAny', ink:1, fx:[['learn'],['dmg','T',2.1]], text:'뒷줄 포함 적 1명에게 공격력 210% 피해 + 적응 1' },
      { name:'호모 사피엔스 · 협동', tgt:'enemy', ink:1, fx:[['learn'],['dmg','T',1.2],['dmg','chain2',1.2],['band']], text:'적 1명과 체력이 낮은 다른 적 2명에게 공격력 120% 피해 · 공격력이 가장 높은 아군 1명도 함께 기본기로 공격 + 적응 1' },
    ],
    ult:  { name:'종의 기원', tgt:'none', req:'enemyAny', fx:[['origin',0.9,0.06]], text:'적 모두에게 공격력 90% 피해 · 적응 1마다 6% 더 (15개까지). 적응은 사라지지 않음' } },
  { id:'gogh', name:'별을 칠하는 화가', rar:'legend', row:'back', reach:'ranged', cost:5, hp:31, atk:13, def:0.06, spd:112, trait:'canvas',
    full:'빈센트 반 고흐', years:'1853 – 1890',
    traitName:'지평선', traitText:'4번 행동할 때마다 저절로 발동: 적 모두에게 노랑과 파랑을 칠해 터뜨림 (공격력 80% 피해)',
    basic:{ name:'노란 붓질', tgt:'enemy', fx:[['dmg','T',1.0],['status','T','paintY',1]], text:'적 1명에게 공격력 100% 피해 + 노랑을 칠함' },
    skill:{ name:'밤하늘 한 획', tgt:'none', req:'enemyAny', ink:1, fx:[['dmg','enemies',0.55],['status','enemies','paintB',1]], text:'적 모두에게 공격력 55% 피해 + 파랑을 칠함' },
    ult:  { name:'별이 빛나는 밤', tgt:'none', req:'enemyAny', fx:[['starry',1.1,0.6]], text:'적 모두에게 공격력 110% 피해 · 색이 칠해진 적은 60% 더' } },
  { id:'shakyamuni', name:'깨달음에 도달한 자', rar:'myth', row:'front', reach:'ranged', cost:5, hp:66, atk:14, def:0.12, spd:100, trait:'karma', wide:true, huge:true, secondHit:0,
    traitName:'인과응보', traitText:'적이 아군을 공격할 때마다 그 적에게 업보 1 (적마다 최대 4개, 넘치면 가장 약한 것부터 바뀜). 업보는 그 공격의 위력을 기억하고, 깨어나면 60%로 제 주인에게 되돌아감',
    basic:{ name:'탄지', tgt:'enemy', fx:[['dmg','T',0.8],['karma','T']], text:'적 1명에게 공격력 80% 피해 + 그 적의 가장 강한 업보를 깨움. 업보는 사라지지 않지만 깨울 때마다 10%p 약해짐 (최소 30%)' },
    skill:{ name:'일장춘몽', tgt:'ally', ink:1, fx:[['dream','T',2]], text:'아군 1명을 2행동 동안 꿈으로 감쌈: 다음에 받는 공격 한 번의 피해와 해로운 효과를 없던 일로 하고, 그 적에게 업보 2' },
    ult:  { name:'삼천대천세계', tgt:'none', req:'enemyAny', fx:[['nirvana',1.5,1.0]], text:'적 모두에게 공격력 150% 피해 + 모든 업보가 원래 위력의 100%로 되돌아가고 사라짐 · 업보가 4개였던 적은 기절' } },
  { id:'jesus', name:'구세주', rar:'myth', row:'front', reach:'ranged', cost:5, hp:90, atk:15, def:0.12, spd:118, trait:'gospel', wide:true, huge:true, secondHit:0,
    traitName:'사흘 만의 부활', traitText:'처음 쓰러지면 그 자리에 무덤이 남고 아군의 해로운 효과를 모두 지움. 차례가 올 때마다 하루: 첫째 날 아군 모두 최대 체력 30% 회복 → 둘째 날 최대 체력 40% 방어막 → 셋째 날 체력을 모두 채워 부활하고 곧바로 행동. 부활한 뒤로는 공격력 50% 증가',
    basic:{ name:'잠잠하라', tgt:'enemy', fx:[['dmg','T',0.8],['status','T','calm',1]], text:'적 1명에게 공격력 80% 피해 + 그 적의 다음 공격 피해 20% 감소' },
    skill:{ name:'대속', tgt:'mate', ink:1, fx:[['atone','T',2]], text:'다른 아군 1명과 2행동 동안 이어짐: 그 아군이 받을 피해의 70%와 해로운 효과를 대신 받고, 대신 받은 피해의 30%만큼 다른 아군이 회복. 그 아군이 쓰러질 피해를 받으면 대신 쓰러지고 그 아군의 체력을 모두 회복' },
    ult:  { name:'최후의 만찬', tgt:'none', req:'supper', fx:[['supper',0.5,1.5]], text:'십자가가 내리찍힐 때마다 적 전체에 피해 (11회, 총 공격력 150% · 마지막 일격은 앞선 타격의 2.5배) · 자신은 쓰러지고, 쓰러진 아군 모두를 체력 50%로 되살림 (빈칸이 모자라면 손으로) · 살아 있는 아군의 체력을 모두 회복 · 모두에게 영생: 한 번 쓰러지지 않음. 한 판에 한 번' } },
  { id:'celestial', name:'천공을 짊어진 자', rar:'myth', row:'front', reach:'ranged', cost:5, hp:112, atk:7, def:0.16, spd:74, trait:'burden', wide:true, huge:true, secondHit:0,
    traitName:'천공의 하중', traitText:'최대 체력의 10%만큼 피해를 받을 때마다 하중 1 (최대 10, 대신 받은 피해는 줄어들기 전으로 셈). 하중 3마다 반동과 함께 순서대로 강화 (1단계 방어율 25% 증가, 2단계 방어율 한 번 더 증가 및 공격력 30% 증가, 3단계 받는 피해 15% 감소). 반동: 적 모두에게 공격력 80% 피해. 쓰러지면 하늘이 무너져 적 모두에게 공격력 250% 피해',
    basic:{ name:'대지의 울림', tgt:'enemy', fx:[['dmg','T',1.1],['dmg','adjacent',0.5]], text:'적 1명에게 공격력 110% 피해 · 상하좌우의 적에게 50% 피해' },
    skill:{ name:'거인의 어깨', tgt:'none', ink:1, fx:[['shoulder',2]], text:'2행동 동안 다른 아군이 받을 피해의 60%를 대신 받고, 그 피해를 40% 줄임. 그동안 기절 · 빙결 · 밀쳐내기에 걸리지 않음' },
    ult:  { name:'천공의 붕괴', tgt:'none', req:'enemyAny', fx:[['heavens',3.0,0.3]], text:'적 모두의 방어막을 부수고 공격력 300% 피해 · 하중 1마다 30% 더. 하중이 10이면 방어율을 70% 무시하고 기절시킴. 쓴 뒤 하중은 0' } },
  { id:'tomb', name:'무덤', summon:true, noHeal:true, wide:true, huge:true, secondHit:0, row:'front', reach:'ranged', cost:0, hp:1, atk:0, def:0, spd:104, trait:'tomb',
    traitName:'봉인된 무덤', traitText:'공격할 수 없다. 차례가 올 때마다 하루가 지나고, 셋째 날에 예수가 부활한다. 그 전에 나머지 아군이 모두 쓰러지면 패배한다',
    basic:{ name:'—', tgt:'none', fx:[], text:'없음' }, skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'dummy', name:'허수아비', summon:true, passive:true, trait:'scarecrow', noHeal:true, row:'front', reach:'melee', cost:0, hp:12, atk:0, def:0.0, spd:1,
    traitName:'허수아비', traitText:'공격하지 않고 행동 순서에도 들어가지 않음. 칸을 막아 근거리 공격이 뒷줄로 가지 못하게 함 (승패에는 세지 않음)',
    basic:{ name:'—', tgt:'none', fx:[], text:'없음' }, skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'turret', name:'터렛', summon:true, auto:true, noHeal:true, row:'back', reach:'ranged', cost:0, hp:56, atk:9, def:0.12, spd:131,
    traitName:'자동 포대', traitText:'체력이 가장 낮은 적을 자동 공격. 다이달이 쓰러져도 계속 자동 사격',
    basic:{ name:'자동 사격', tgt:'enemy', fx:[['dmg','T',1]], text:'체력이 가장 낮은 적에게 공격력 100% 피해' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'skeleton', name:'해골 병사', summon:true, auto:true, noHeal:true, row:'front', reach:'melee', cost:0, hp:34, atk:11, def:0.0, spd:115,
    traitName:'소환물', traitText:'자기 차례에 체력이 가장 낮은 적을 알아서 공격. 드루이드 궁극기로만 회복되고, 드루이드가 쓰러지면 함께 무너짐',
    basic:{ name:'녹슨 칼',    tgt:'enemy', fx:[['dmg','T',1.0],['status','T','poison',1]], text:'체력이 가장 낮은 적을 알아서 공격 (공격력 100%) + 독 1' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' },
    ult:  { name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'pawn', name:'카드 병정', summon:true, auto:true, noHeal:true, row:'front', reach:'melee', cost:0, hp:26, atk:6, def:0, spd:108,
    traitName:'승급', traitText:'3번 행동하면 하얀 기사로 승급. 앨리스가 쓰러지면 함께 사라짐',
    basic:{ name:'하트 창', tgt:'enemy', fx:[['dmg','T',1]], text:'체력이 가장 낮은 적을 알아서 공격 (공격력 100%)' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'whitebishop', name:'하얀 비숍', summon:true, auto:true, noHeal:true, row:'front', reach:'ranged', cost:0, hp:46, atk:20, def:0.08, spd:116,
    traitName:'거울 굴절', traitText:'체력이 가장 낮은 적을 노리고 그 대각선의 적 1명까지 관통. 앨리스와 함께 사라짐',
    basic:{ name:'보랏빛 굴절', tgt:'enemyAny', fx:[['dmg','T',1.1],['chessLine',.8]], text:'뒷줄 포함 체력이 가장 낮은 적에게 110% 피해. 대각선에서 체력이 가장 낮은 적 1명에게 80% 피해' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'whiterook', name:'하얀 룩', summon:true, auto:true, noHeal:true, row:'front', reach:'melee', cost:0, hp:58, atk:18, def:0.16, spd:108,
    traitName:'캐슬링', traitText:'같은 열을 꿰뚫고 앨리스에게 방어막 8 부여. 앨리스와 함께 사라짐',
    basic:{ name:'성채 돌진', tgt:'enemy', fx:[['dmg','T',1],['chessLine',.65],['shield','owner',8]], text:'공격할 수 있는 적 중 체력이 가장 낮은 적에게 100%, 바로 뒤 적에게 65% 피해. 앨리스에게 방어막 8' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
  { id:'whiteknight', name:'하얀 기사', summon:true, auto:true, noHeal:true, row:'front', reach:'melee', cost:0, hp:48, atk:17, def:0.1, spd:114,
    traitName:'도약', traitText:'뒷줄까지 도약. 2번 공격하면 하얀 비숍 또는 하얀 룩으로 승급 (각 50%). 앨리스와 함께 사라짐',
    basic:{ name:'나이트 도약', tgt:'enemyAny', fx:[['dmg','T',1]], text:'뒷줄 포함 체력이 가장 낮은 적을 알아서 공격 (공격력 100%)' },
    skill:{ name:'—', tgt:'none', fx:[], text:'없음' }, ult:{ name:'—', tgt:'none', fx:[], text:'없음' } },
];
  /* ---------- 속성과 약점 ----------
   속성마다 약점 속성 2개. 약점 속성 인물의 공격을 맞을 때마다 실드가 1칸 깎이고, 0이 되면 약점 격파 → 다운.
   표: 각 속성은 정확히 2개의 약점을 갖고, 동시에 다른 2개 속성의 약점을 찌른다. */
  const EL_NAME = {
    fire: '불',
    water: '물',
    thunder: '전기',
    rock: '바위',
    wind: '바람',
    ice: '얼음',
    light: '빛',
    dark: '어둠',
    poison: '독',
    earth: '땅',
  };
  // prettier-ignore
  const WEAK = { fire:['water','earth'], water:['thunder','ice'], thunder:['earth','rock'], rock:['water','wind'], wind:['thunder','ice'],
               ice:['fire','rock'], light:['dark','poison'], dark:['light','fire'], poison:['light','wind'], earth:['poison','dark'] };
  /** 인물별 [속성, 실드] — 앞줄·단단한 인물일수록 실드가 많다. 약점 공격 한 번에 10씩 깎인다 */
  // prettier-ignore
  const CHAR_EL = {
  veil:['wind',45], toto:['fire',45], mycor:['poison',30], ruben:['dark',45], bran:['rock',60],
  picasso:['earth',45], archimedes:['rock',60], newton:['earth',60], darwin:['rock',60], gogh:['wind',45], shakyamuni:['light',75], jesus:['light',75], celestial:['earth',100],
  knight:['rock',60], warrior:['earth',45], rogue:['dark',30], archer:['light',30], mage:['fire',30], priest:['light',45],
  bard:['water',45], monk:['earth',60], alchemist:['poison',30], lancer:['thunder',45], scribe:['water',30], strategist:['wind',30],
  pyro:['fire',30], storm:['thunder',30], wind:['wind',30], duelist:['fire',45], bladedancer:['water',30], paladin:['light',60], vampire:['dark',45],
  assassin:['dark',30], yukionna:['ice',45], druid:['poison',60], sniper:['light',30], ninja:['wind',30], dragoon:['water',45], berserker:['fire',60], miko:['wind',45], hexer:['dark',30],
  gambler:['poison',30], marshal:['thunder',30], spiritcaller:['wind',45], astrologer:['ice',30], chrono:['earth',45], bladesaint:['dark',45],
  cavalry:['thunder',30], hussar:['thunder',30], acrobat:['water',30], spellblade:['ice',45], puppeteer:['dark',30],
  blacksmith:['rock',60], bannerman:['rock',60], catapult:['earth',30], necromancer:['dark',30], prophet:['light',45],
  grail:['water',60], asura:['fire',45], mimic:['wind',30], stormgod:['thunder',30],
  coppelia:['thunder',45], mortis:['dark',30], elise:['fire',45],
  billy:['fire',45], leviathan:['water',75], faust:['dark',45],  gilgamesh:['light',45], kael:['fire',45], phoenix:['fire',45], atlas:['earth',100],
  heimdall:['light',60], lumi:['ice',30], orthros:['fire',45], morgana:['dark',45],
  engineer:['thunder',30], conductor:['wind',45], cutpurse:['dark',30], turret:['thunder',35],
  skeleton:['dark',20], hunter:['ice',30], igniter:['fire',30], alice:['rock',45], pawn:['rock',15], whiteknight:['rock',30], whitebishop:['rock',30], whiterook:['rock',45],
  musashi:['dark',60], einstein:['light',45], mozart:['fire',45], yisunsin:['water',60],
};
  CHARS.forEach(c => {
    const e = CHAR_EL[c.id];
    if (e) {
      c.el = e[0];
      c.tough = e[1];
    } else {
      c.el = null;
      c.tough = 0;
    }
  });
  /** 2026-12 경계: 맞을 때마다 받는 피해가 이만큼 줄어든다 (최대 3번 쌓임, 제 차례가 오면 0)
   탱커·서포터·캐리는 15% (버티며 빌드업해야 하는 인물) · 몸으로 싸우는 근접 딜러 10% · 순수 공격수는 0% (빠르게 치고 빠지는 대신 몰리면 약함) */
  // prettier-ignore
  const VIGIL = {
  veil:.10,toto:.10,mycor:.15,ruben:.15,bran:.2,
  picasso:.10, archimedes:.15, newton:.15, darwin:.10, gogh:.10, shakyamuni:.15, jesus:.15, celestial:.15,
  coppelia:.10, mortis:.10, elise:.10,
  knight:.25, paladin:.25, monk:.25, bannerman:.25, grail:.20, // 탱커: 여러 번 나눠 때리는 빠른 덱을 잘 버틴다
  warrior:.10, duelist:.10, vampire:.10,
  lancer:.05, berserker:.05, blacksmith:.05, miko:.05, hexer:.05, spiritcaller:.05, // 격파 덱: 준비가 끝나기 전에 빠르게 몰아치면 약하다
  priest:.15, bard:.15, chrono:.15, alchemist:.15, scribe:.15, strategist:.15, marshal:.15, astrologer:.15,
  druid:.10, puppeteer:.10, necromancer:.10, gambler:.10,
  heimdall:.08,lumi:.08,orthros:.08,morgana:.1,engineer:.05, conductor:.15, cutpurse:.10,
  igniter:.10, alice:.15, musashi:.10, einstein:.15, mozart:.10, yisunsin:.20,
  dragoon:0.17, bladesaint:.15, spellblade:.15, prophet:.15, asura:.15, mimic:.15, stormgod:.15,
};
  /** 2026-12 격파 전문: 모든 공격의 속성 약점 격파 +N (실드를 더 깎음) */
  const BREAK_PRO = { berserker: 1.0, blacksmith: 1.0, lancer: 1.0, catapult: 1.0, hexer: 0.5, miko: 0.5, spiritcaller: 0.5 };
  CHARS.forEach(c => {
    c.vig = c.summon ? 0 : VIGIL[c.id] || 0;
    c.brk = BREAK_PRO[c.id] || 0;
  });
  /** 2026-12 인물 이름: 찢어진 이야기에서 걸어 나온 인물들 — 신화·전설·고전 속 이름. 직업(job)은 작게 함께 보여 준다 */
  // prettier-ignore
  const HERO_NAME = { veil:'베일', toto:'토토', mycor:'미코르', ruben:'루벤', bran:'브란', newton:'뉴턴', darwin:'다윈', gogh:'고흐', shakyamuni:'석가모니', jesus:'예수', celestial:'천공의 아틀라스', picasso:'피카소', archimedes:'아르키메데스', musashi:'무사시', einstein:'아인슈타인', mozart:'모차르트', yisunsin:'이순신', hunter:'오리온', igniter:'수르트', alice:'앨리스', atlas:'아틀라스', kael:'카엘', coppelia:'코펠리아',mortis:'모르티스',elise:'엘리제',billy:'빌리', leviathan:'레비아탄', faust:'파우스트', gilgamesh:'길가메시', phoenix:'피닉스', heimdall:'해임달',lumi:'루미',orthros:'오르트로스',morgana:'모르가나',engineer:'다이달', conductor:'아리아', cutpurse:'로크', knight:'가웨인', warrior:'토르발', rogue:'레이나드', archer:'로빈', mage:'멀린', priest:'세라', bard:'오르페', monk:'삼장', alchemist:'헤르메스', lancer:'쿠훌린', scribe:'토트', strategist:'공명', pyro:'살로메', storm:'페룬', wind:'에올', duelist:'시라노', bladedancer:'에스메', paladin:'캐서린', bannerman:'롤랑', vampire:'카밀라', cavalry:'라그나', hussar:'미샤', acrobat:'콜롬비나', blacksmith:'웨이랜드', catapult:'다비드', miko:'사쿠야', hexer:'야가', marshal:'아서', astrologer:'우라니아', assassin:'레이븐', yukionna:'유키', druid:'실반', sniper:'텔', ninja:'하야테', berserker:'보드바르', puppeteer:'제페토', spiritcaller:'실피', chrono:'카이로스', necromancer:'코셰이', gambler:'포르투나', dragoon:'지크', bladesaint:'이자요이', spellblade:'스카디', prophet:'카산드라', grail:'갤러해드', asura:'아수라', mimic:'에코', stormgod:'인드라' };
  CHARS.forEach(c => {
    c.job = c.name;
    if (HERO_NAME[c.id]) c.name = HERO_NAME[c.id];
  });
  /** 유닛 기준 약점: 원래 약점 2개 + 주술사가 새긴 약점 */
  // 특수 기믹도 인물별 편집/되돌리기/시험 플레이에 동일하게 적용한다.
  const special = [
    ['leviathan','skill','eatBelow',.4,'포식 대상의 남은 체력 상한 (이하)','pct',0,1],
    ['leviathan','trait','digestRate',.2,'행동마다 소화하는 최대 체력 비율','pct',0,1],
    ['leviathan','trait','feastHp',10,'소화 처치 시 최대 체력 증가','num',0,100,v=>['최대 체력 +'+v]],
    ['leviathan','trait','feastAtk',2,'소화 처치 시 공격력 증가','num',0,50,v=>['공격력 +'+v]],
    ['newton','trait','gravityBelow',.5,'중력장 발동 체력 (이하)','pct',0,1],
    ['bladedancer','trait','comboBelow',.5,'연무 발동 체력 (이하)','pct',0,1],
    ['kael','trait','flameLimit',3,'역린 발동 화염 중첩','cnt',1,9,v=>[v+'중첩']],
    ['kael','ult','dragonTurns',4,'변신 지속 행동 수','act',1,12,v=>[v+'회 행동']],
    ['mortis','trait','dirgeDmg',1,'장송 중첩당 행동 종료 피해','num',0,20,v=>['피해 '+v]],
    ['mortis','trait','dirgeGain',1,'인물 사망 시 장송 중첩','cnt',0,12,v=>['장송 '+v+'중첩']],
    ['mortis','trait','dirgeCap',8,'장송 최대 중첩','cnt',1,30,v=>['최대 '+v+'중첩']],
    ['faust','trait','victims',3,'학살극에 필요한 서로 다른 적 수','cnt',1,6,v=>['서로 다른 적 '+v+'명']],
    ['faust','trait','deaths',2,'비극에 필요한 사망 수','cnt',1,12,v=>['인물 '+v+'명']],
    ['faust','trait','unhurt',2,'독백에 필요한 무피해 행동 수','act',1,12,v=>['무피해 '+v+'행동']],
    ['billy','trait','extraInk',1,'추가 사격당 잉크','num',0,9,v=>['잉크 '+v]],
    ['gilgamesh','trait','swordCount',6,'시작할 때 보유한 검','cnt',1,6,v=>['검 '+v+'자루']],
    ['gilgamesh','skill','salvo',3,'한 번에 던질 수 있는 검','cnt',1,3,v=>['1~'+v+'자루']],
    ['celestial','ult','fullPierce',.7,'최대 하중에서 방어율 무시','pct',0,1],
    ['shakyamuni','skill','dreamKarma',2,'꿈이 막아낸 공격의 업보 수','cnt',1,9,v=>['업보 '+v]],
    ['jesus','ult','lastWeight',2.5,'십자가 마지막 일격 배율 (총 피해 유지)','mul',1,10],
    ['archimedes','trait','sphere',.30,'구 피해','pct',0,6,v=>['구 '+asPct(v)]],
    ['archimedes','trait','cylinder',.45,'원기둥 피해','pct',0,9,v=>['원기둥 '+asPct(v)]],
    ['picasso','trait','theft',1,'훔치는 공격력','num',0,10,v=>['공격력 '+v]],
    ['archimedes','trait','buoyancy',.15,'잃은 체력 회복','pct',0,1],
    ['newton','skill','fall',1.2,'처박히는 피해','pct',0,5],
    ['newton','skill','fallPer',.4,'처박힐 때 중력 하나당 피해','pct',0,3],
    ['coppelia','trait','wardPerAlly',1,'아군 1명당 방어막','num',0,10,v=>['방어막 '+v]],
    ['coppelia','ult','clockPower',0.2,'추가 행동 공격력 증가','pct',0,2],
    ['mortis','ult','perDirge',9,'장송 중첩당 고정 피해','num',1,30],
    ['elise','trait','devotionMax',.30,'최대 공격력 증가','pct',0,2],
    ['elise','skill','hpCost',.15,'현재 체력 소모율','pct',0,1],
    ['elise','ult','lostPower',0.7,'잃은 체력 비례 피해','pct',0,3],
    ['hunter','trait','loneUp',1,'외톨이 적에게 주는 피해','more',0,5],
    ['igniter','skill','dirgeHit',3,'장송 1중첩의 남은 피해','num',0,20],
    ['alice','skill','crown',2,'기사 승급까지 공격 횟수','cnt',1,9],
    ['alice','skill','march',3,'병정 승급까지 행동 횟수','cnt',1,9],
    ['musashi','skill','cutLine',.25,'즉사 기준 체력','pct',0,1],
    ['atlas','trait','secondHit',.5,'두 칸 모두 맞을 때 두 번째 피해','pct',0,1],
    ['kael','trait','flameDmg',4,'화염: 차례마다 피해','num',0,60,v=>['고정 피해 '+v]],
    ['asura','trait','killHp',6,'적 인물 사망 시 최대 체력 증가 및 회복','num',0,100,v=>['최대 체력 +'+v]],
    // 인물, 구역, 키, 기본값, 이름, 단위, 하한, 상한, 설명에서 찾을 표기
    ['heimdall','trait','watchShield',5,'반격 시 방어막','num',0,60],
    ['heimdall','trait','watchGauge',8,'반격 시 게이지','num',0,100],
    ['heimdall','skill','oathCut',.25,'받는 피해 감소','pct',0,.95],
    ['heimdall','skill','oathBoost',.5,'반격 피해 증가','pct',0,3],
    ['heimdall','ult','hornPower',.8,'반격 추가 계수','pct',0,4],
    ['lumi','trait','hurryRate',.1,'행동 당김','pct',0,.9],
    ['lumi','basic','slow',5,'속도 감소','num',0,70],
    ['lumi','skill','rushSpeed',30,'아군 속도 증가','num',0,100],
    ['lumi','skill','enemySlow',20,'적 속도 감소 · 궁극기 공통','num',0,70,v=>['-'+v]],
    ['lumi','ult','teamSpeed',20,'아군 속도 증가','num',0,100,v=>['+'+v]],
    ['orthros','trait','coldBonus',2,'화상 대상 추가 서리','num',0,5],
    ['orthros','trait','fireHit',.5,'화상·서리·빙결 대상 추가 공격','pct',0,4],
    ['orthros','ult','burst',1,'기본 폭발','pct',0,6],
    ['orthros','ult','fusion',1.6,'화상과 서리 동시 폭발','pct',0,8],
    ['morgana','trait','storeRate',0.35,'혈액 저장 비율','pct',0,1],
    ['morgana','trait','cupMax',72,'혈액 한도','num',1,500],
    ['morgana','skill','pay',.2,'계약 체력 소모','pct',0,1],
    ['morgana','skill','pactTurns',2,'계약 지속','act',1,12],
    ['morgana','skill','pactAtk',.6,'공격력 증가','pct',0,3],
    ['morgana','skill','pactCrit',.3,'치명타 확률 증가','pct',0,1],
    ['morgana','ult','moonHeal',10,'기본 회복','num',0,100],
    ['morgana','ult','healRate',0.35,'혈액 회복 계수','pct',0,3],
    ['morgana','ult','moonAtk',.5,'광역 피해 계수','pct',0,5],
    ['morgana','ult','damageRate',.25,'혈액 피해 계수','pct',0,3],
    ['engineer','skill','shots',5,'총 발사 횟수','cnt',1,15,v=>[v+'회']],
    ['conductor','skill','conductTurns',1,'합주 공격력 증가 지속','act',1,12],
    ['conductor','skill','conductPower',.3,'합주·다 카포 공격력 증가','pct',0,3],
    ['cutpurse','trait','coinGain',1,'아군 공격당 코인','cnt',0,10,v=>['+'+v]],
    ['cutpurse','trait','coinStep',10,'추가 공격 필요 코인','cnt',1,50,v=>[v+'개']],
    ['cutpurse','skill','refill',3,'적 차례당 보충','cnt',0,6,v=>[v+'개 보충']],
  ];
  for (const [id,part,key,value] of special) { const unit=CHARS.find(c=>c.id===id); (part==='trait'?unit:unit[part])[key]=value; }
  const clockMod={
    get rush(){return CHAR.lumi.skill.rushSpeed}, get hour(){return CHAR.lumi.ult.teamSpeed},
    get delayClock(){return -CHAR.lumi.skill.enemySlow}, get tardy(){return -CHAR.lumi.basic.slow}
  };
  const giftKeys=['oath','rush','hour','delayClock','tardy','pact','windup'];
  function grant(s,u,key,n,ctx,ev){
    const before=unitSpeed(u);
    u.st[key]=n;
    if(ctx && u.uid===ctx.self)(ctx.fresh||(ctx.fresh={}))[key]=true;
    if(s.tl[u.uid] && before!==unitSpeed(u))s.tl[u.uid].av*=before/unitSpeed(u);
    ev.push({t:'gift',uid:u.uid,key,n});
  }
  function fillCup(s,u,lost,ev){
    if(!(lost>0))return;
    for(const id of s.board[u.side]){
      const w=s.units[id];
      if(!w || w.hp<=0 || w.cid!=='morgana' || w.st.blood>=CHAR.morgana.cupMax)continue;
      w.st.blood=Math.min(CHAR.morgana.cupMax,Math.round(((w.st.blood||0)+lost*CHAR.morgana.storeRate)*10)/10);
      ev.push({t:'blood',uid:id,n:w.st.blood,from:u.uid});
    }
  }
  function elementOf(u){
    return u.cid==='orthros' && u.st?.blue?'ice':CHAR[u.cid]?.el;
  }
  function unitWeakTo(t, scid) {
    const el=typeof scid==='object'?elementOf(scid):CHAR[scid]?.el;
    return !!el && (!!WEAK[elementOf(t)]?.includes(el) || (t.xwEl===el && t.st.xweak>0));
  }
  function raiseThirst(s,t,ev){
        t.st.thirst = Math.min(RULES.THIRST_MAX, (t.st.thirst || 0) + 1);
        ev.push({ t: 'thirst', uid: t.uid, n: t.st.thirst, max: RULES.THIRST_MAX });
        if (t.st.thirst >= RULES.THIRST_MAX && !t.st.thirstQ) {
          t.st.thirstQ = 1;
          queueFU(s, t.uid, 'thirst', t.uid);
        }
      }
  function isWeakTo(tcid, scid) {
    const t = CHAR[tcid],
      s2 = CHAR[scid];
    return !!(t && s2 && t.el && s2.el && WEAK[t.el].indexOf(s2.el) >= 0);
  }

  const ARM_MAX = 4; // 투신 수라의 팔: 1 공격력 · 2 흡혈 · 3 속도 · 4 체력 모두 회복 + 궁극기
  const FLOWER_DEBUFF = { dull:1, calm:1, paintY:1, paintB:1, grav:1, fear:1, flame:1, mark: 1, expose: 1, silence: 1, weaken: 1, corrode: 1, burn: 1, frost: 1, dirge: 1, poison: 1, bounty: 1 };
  const CLOUD_MAX = 8; // 뇌신 번개 구슬: 한 편이 심어 둘 수 있는 수
  const COPY_BAN = { veil:1,toto:1,mycor:1,ruben:1,bran:1, shakyamuni:1, jesus:1, celestial:1, newton:1, darwin:1, gogh:1, picasso:1, archimedes:1, musashi:1, einstein:1, mozart:1, yisunsin:1, atlas:1, kael:1, billy:1, leviathan:1, faust:1, gilgamesh:1, phoenix:1, orthros:1, cutpurse:1, sniper: 1, dragoon: 1, gambler: 1, prophet: 1, spellblade: 1, bladesaint: 1, mimic: 1 }; // 흉내쟁이가 기억하지 않는 전투 스킬 (그 인물만의 게이지가 있어야 하는 것)
  const MIMIC_DEF = {};
  /** 흉내쟁이: 기억한 전투 스킬의 정의 (잉크·대상은 원래대로, 피해는 흉내쟁이의 공격력) */
  function mimicDef(cid) {
    if (!MIMIC_DEF[cid]) {
      const d = CHAR[cid].skill;
      MIMIC_DEF[cid] = Object.assign({}, d, { mimic: cid });
    }
    return Object.assign(MIMIC_DEF[cid], { text: CHAR[cid].skill.text });
  }
  const STATUS_CAP = {
    dull: 1,
    flip: 1,
    mana: 6,
    link: 2,
    puppet: 1,
    flower: 5,
    encore: 1,
    atkup: 4,
    astro: 1,
    brkup: 4,
    pierce: 4,
    xweak: 3,
    mirror: 1,
    aim: 1,
    taunt: 1,
    vow: 2,
    corrode: 3,
    empower: 4,
    focus: 4,
    fervor: 4,
    burn: 4,
    dirge: 8,
    fear: 3,
    grav: 5,
    paintY: 1,
    paintB: 1,
    calm: 1,
    poison: 12,
    warcry: 4,
    bounty: 3,
  };
  const VOLLEY_N = 6; // 광역 궁극기: 적 6칸 몫을 다 쏜다 — 빈칸 몫은 살아 있는 적에게 추가 공격 (체력 낮은 적부터 고르게)
  const FU_BRK = { proof: -0.5, combo: -0.5, thirst: 0, salvo: 0 }; // 연무는 여러 번 자주 나가므로 실드를 절반(5)만 깎는다
  const FU_SEL = { rebound: 'enemies', canvas: 'enemies', gravity: 'enemies', proof: 'enemies', coins: 'lowest', salvo: 'low3' }; // 추가 공격 대상: 투석병 일제 포격은 체력 낮은 적 3명 (나머지는 근거리로 닿는 적 3명)

  /* ---------- 필드 ----------
   필드는 한쪽 편 전체에 걸리는 환경이다. s.sides[sd].fields = { 필드 id: 남은 라운드 } — 그 편 작가 차례마다 1씩 줄고, 0이면 걷힌다.
   모험 모드 단계의 필드는 양쪽 편에 늘 걸려 있다 (STAGE_FIELD 이상이면 줄지 않음). 필드 카드로 내 편·상대 편에 씌우거나 걷어 낸다. */
  // prettier-ignore
  const FIELDS = {
  fog:      { name:'안개',   good:true,  text:'상대가 이 편 인물의 정체·체력·유물을 볼 수 없다. 공격 연출도 안개 한가운데서 나온다' },
  storm:    { name:'낙뢰',   good:false, text:'이 편 인물이 행동할 때마다 25% 확률로 낙뢰가 떨어져 12 피해' },
  blaze:    { name:'불길',   good:false, text:'이 편 인물은 자기 차례가 올 때마다 불길에 4 피해' },
  forest:   { name:'숲',     good:true,  text:'이 편 작가의 차례마다 이 편 인물 모두 체력 5 회복' },
  blizzard: { name:'눈보라', good:false, text:'이 편 인물이 행동할 때마다 냉기 2 피해 + 서리 1 (5개면 빙결)' },
  moon:     { name:'핏빛 달', good:false, text:'이 필드 위의 인물을 공격하는 적은 치명타 확률 +25%p · 치명타 피해 +40%p' },
  gravity:  { name:'중력장', good:false, text:'떠 있던 이 편 인물이 땅에 처박힐 때 피해 1.5배. 깔릴 때 이 편의 다른 필드를 모두 걷어 낸다' },
};
  const STAGE_FIELD = 99;
  const fieldOn = (s, sd, k) => !!(s.sides[sd].fields && s.sides[sd].fields[k] > 0);

  // prettier-ignore
  const SPELLS = [
  { id:'palimpsest', name:'훔친 한 페이지', cat:'자원', cost:1, rar:'rare', tgt:'none', req:'lastPlayed', fx:[['transcribe']], text:'상대가 마지막으로 낸 카드를 복사해 내 손에 넣음 · 증원도 가능' },
  { id:'whodunit', name:'거짓 증언', cat:'피해', cost:2, rar:'rare', tgt:'deduce', fx:[['verdict','T',32]], text:'적 1명을 지정하고 세 장 중 상대 손패에 있는 카드를 맞히면 32 피해' },
  { id:'blunt', name:'무딘 칼날', cat:'방해', cost:1, rar:'common', tgt:'none', req:'enemyAny', fx:[['status','enemies','dull',1]], text:'적 모두의 공격력 -1 · 각자 1번 행동할 동안' },
  { id:'twinFlare', name:'쌍둥이 불꽃', cat:'피해', cost:1, rar:'rare', tgt:'enemyAny', cond:'canKindle', fx:[['kindle','T',2]], text:'적 1명에게 화염 2 부여 · 차례마다 고정 피해 4 · 카엘의 역린과 연계' },
  { id:'ember',     name:'불씨',       cat:'피해',     cost:0, rar:'common', tgt:'enemyAny', fx:[['fixed','T',7]],            text:'적 1명에게 7 피해' },
  { id:'fireball',  name:'화염구',     cat:'피해',     cost:2, rar:'common', tgt:'enemyAny', fx:[['fixed','T',24]],           text:'적 1명에게 24 피해' },
  { id:'chain',     name:'번개 사슬',  cat:'피해',     cost:2, rar:'rare',   tgt:'none', req:'enemyFront', fx:[['fixed','enemyFront',13]], text:'앞줄 적 모두에게 13 피해' },
  { id:'execute',   name:'처형',       cat:'피해',     cost:2, rar:'rare',   tgt:'enemyAny', cond:'hpLE10', fx:[['execute','T']], text:'체력 22 이하인 적 1명 처치' },
  { id:'meteor',    name:'유성',       cat:'피해',     cost:4, rar:'epic',   tgt:'none', fx:[['fixed','enemies',17]],          text:'적 모두에게 17 피해' },
  { id:'ward',      name:'수호',       cat:'방어·회복', cost:1, rar:'common', tgt:'ally', fx:[['shield','T',12]],             text:'아군 1명에게 피해 12를 막아 주는 방어막' },
  { id:'heallight', name:'치유의 빛',  cat:'방어·회복', cost:1, rar:'common', tgt:'ally', fx:[['heal','T',12]],               text:'아군 1명 12 회복' },
  { id:'wall',      name:'철벽 진형',  cat:'방어·회복', cost:2, rar:'rare',   tgt:'none', req:'allyFront', fx:[['shield','allyFront',8]], text:'앞줄 아군 모두에게 피해 8을 막아 주는 방어막' },
  { id:'revive',    name:'회생',       cat:'방어·회복', cost:3, rar:'epic',   tgt:'revive', fx:[['revive']],                 text:'쓰러진 아군 1명을 체력 50%로 되살림' },
  { id:'haste',     name:'가속',       cat:'순서',     cost:1, rar:'common', tgt:'allyUnpulled', fx:[['next','T']],           text:'아군 1명이 바로 다음에 행동' },
  { id:'delay',     name:'지연',       cat:'순서',     cost:1, rar:'common', tgt:'enemyAny', fx:[['push','T',0.5]],         text:'적 1명의 다음 차례가 50% 늦게 옴' },
  { id:'gale',      name:'질풍',       cat:'순서',     cost:2, rar:'rare',   tgt:'none', fx:[['pull','allies',0.25]],       text:'아군 모두 다음 차례가 25% 빨리 옴' },
  { id:'swift',     name:'신속',       cat:'순서',     cost:1, rar:'rare',   tgt:'ally', fx:[['status','T','haste',3]],    text:'아군 1명 속도 +30 (3번 행동할 동안)' },
  { id:'timestop',  name:'시간 정지',  cat:'순서',     cost:4, rar:'epic',   tgt:'none', fx:[['toBack','enemies']],         text:'적 모두의 차례를 맨 뒤로 미룸' },
  { id:'double',    name:'이중 타격',  cat:'강화',     cost:1, rar:'common', tgt:'ally', cond:'atkSkill', fx:[['status','T','double',1]],   text:'아군 1명의 다음 전투 스킬이 2번 나감' },
  { id:'warcry',    name:'전투의 함성',cat:'강화',     cost:1, rar:'rare',   tgt:'none', fx:[['status','allies','warcry',1]], text:'아군 모두 다음 공격 피해 +4' },
  { id:'expose',    name:'약점 노출',  cat:'강화',     cost:1, rar:'rare',   tgt:'enemyAny', fx:[['status','T','expose',2]], text:'적 1명이 다음에 받는 공격 2번은 피해 1.5배' },
  { id:'inspire',   name:'영감',       cat:'강화',     cost:2, rar:'rare',   tgt:'ally', cond:'ultable', fx:[['ult','T',50]], text:'아군 1명 궁극기 게이지 +50' },
  { id:'swap',      name:'자리 바꾸기',cat:'진형',     cost:0, rar:'common', tgt:'swap', fx:[['swap']],                     text:'내 인물 둘의 위치 교환' },
  { id:'shove',     name:'밀쳐내기',   cat:'진형',     cost:1, rar:'rare',   tgt:'enemyFront', fx:[['shove','T']],          text:'적 앞줄 1명을 뒷줄과 교환' },
  { id:'manuscript',name:'영감의 원고',cat:'자원',     cost:1, rar:'common', tgt:'none', fx:[['draw',2]],                   text:'카드 2장 뽑기' },
  { id:'siphon',    name:'잉크 흡수',  cat:'자원',     cost:2, rar:'rare',   tgt:'none', req:'enemyInk', fx:[['drain',2]],  text:'상대 잉크 2를 빼앗아 이번 차례에 내가 씀' },
  { id:'royalty',   name:'원고료',     cat:'자원',     cost:1, rar:'rare',   tgt:'none', fx:[['maxInk',1],['ink',1]], text:'이번 판 동안 잉크 최대치 +1 (+2까지) · 잉크 +1' },
  { id:'inkpot',    name:'잉크병',     cat:'자원',     cost:0, rar:'rare',   tgt:'none', fx:[['tempInk',1]],                text:'이번 차례에만 잉크 +1' },
  { id:'silence',   name:'침묵',       cat:'방해',     cost:1, rar:'rare',   tgt:'enemyAny', fx:[['status','T','silence',1]], text:'적 1명은 다음 행동 때 기본기만 쓸 수 있음' },
  // ── 2026-12 추가 마법 ──
  { id:'scarecrow', name:'허수아비',   cat:'방어·회복', cost:1, rar:'common', tgt:'slot', fx:[['dummy']],                    text:'내 빈칸에 체력 12 허수아비를 세워 칸을 막음' },
  { id:'mirror',    name:'반사의 거울',cat:'방어·회복', cost:2, rar:'rare',   tgt:'ally', fx:[['status','T','mirror',1]],    text:'아군 1명이 다음에 받는 공격 1번을 그대로 되돌림' },
  { id:'cleanrain', name:'정화의 비',  cat:'방어·회복', cost:1, rar:'common', tgt:'none', fx:[['cleanse','allies']],         text:'아군 모두의 나쁜 효과를 지움' },
  { id:'aim',       name:'정조준',     cat:'강화',     cost:3, rar:'rare',   tgt:'ally', fx:[['status','T','aim',1]],       text:'아군 1명의 다음 공격이 반드시 치명타' },
  { id:'taunt',     name:'도발',       cat:'강화',     cost:1, rar:'common', tgt:'ally', fx:[['status','T','taunt',1]],     text:'아군 1명의 다음 차례까지 적 인물은 그 아군만 공격' },
  { id:'awaken',    name:'각성',       cat:'강화',     cost:3, rar:'epic',   tgt:'ally', cond:'ultable', fx:[['ult','T',100]], text:'아군 1명의 궁극기 게이지를 가득 채움' },
  { id:'echo',      name:'메아리',     cat:'강화',     cost:1, rar:'rare',   tgt:'none', fx:[['echo']],                     text:'이번 차례에 다음으로 쓰는 마법 카드가 2번 발동' },
  { id:'blink',     name:'순간이동',   cat:'진형',     cost:1, rar:'common', tgt:'move', fx:[['moveTo']],                   text:'아군 1명을 원하는 빈칸으로 옮김' },
  { id:'rewrite',   name:'퇴고',       cat:'자원',     cost:0, rar:'common', tgt:'discard', fx:[['rewrite']],               text:'손패를 2장까지 골라 버리고 버린 만큼 새로 뽑기' },
  { id:'revelation',name:'계시',       cat:'자원',     cost:2, rar:'rare',   tgt:'none', fx:[['discount',3]],                text:'이번 차례에 다음 증원 비용 -3 (최소 1, 신화 제외)' },
  { id:'recall',    name:'회수',       cat:'자원',     cost:1, rar:'rare',   tgt:'recall', fx:[['recall']],                 text:'이번 판에 쓴 마법 카드 1장을 손으로 되돌림' },
  { id:'weaken',    name:'약화',       cat:'방해',     cost:1, rar:'common', tgt:'enemyAny', fx:[['status','T','weaken',2]],  text:'적 1명 공격력 -3 (2번 행동할 동안)' },
  // 2026-12 추가 마법 8장
  { id:'invite',    name:'초대장',     cat:'자원',     cost:1, rar:'rare',   tgt:'tutor', fx:[['tutor']],                   text:'덱에서 원하는 인물 카드 1장을 골라 손으로 가져옴' },
  { id:'cinders',   name:'불티 소나기', cat:'피해',    cost:2, rar:'rare',   tgt:'none', fx:[['fixed','enemies',8]],        text:'적 모두에게 8 피해' },
  { id:'renewal',   name:'재생의 봄',  cat:'방어·회복', cost:2, rar:'rare',   tgt:'none', fx:[['heal','allies',8]],          text:'아군 모두 8 회복' },
  { id:'barrier',   name:'결계',       cat:'방어·회복', cost:2, rar:'common', tgt:'none', fx:[['shield','allies',8]],        text:'아군 모두에게 피해 8을 막아 주는 방어막' },
  { id:'whet',      name:'날 세우기',  cat:'강화',     cost:1, rar:'common', tgt:'ally', fx:[['status','T','empower',3]],  text:'아군 1명 공격력 +5 (3번 행동할 동안)' },
  { id:'keeneye',   name:'예리한 눈',  cat:'강화',     cost:1, rar:'rare',   tgt:'ally', fx:[['status','T','focus',3]],    text:'아군 1명 치명타 확률 +50% (3번 행동할 동안)' },
  { id:'cheer',     name:'환호',       cat:'강화',     cost:1, rar:'common', tgt:'none', fx:[['ult','allies',20]],         text:'아군 모두 궁극기 게이지 +20' },
  { id:'fog',       name:'짙은 안개',  cat:'순서',     cost:2, rar:'rare',   tgt:'none', fx:[['push','enemies',0.25]],     text:'적 모두의 다음 차례가 25% 늦게 옴' },
  // 2026-12 필드 카드 — 모험 모드에서 그 필드가 깔린 단계를 이기면 얻는다
  { id:'fieldFog',     name:'안개 장막', cat:'필드', cost:2, rar:'rare',   tgt:'none', fx:[['field','self','fog',5]],       text:'내 편에 안개 (5라운드)\n상대에게 내 인물의 정체·체력·유물을 숨김' },
  { id:'fieldStorm',   name:'낙뢰 구름', cat:'필드', cost:2, rar:'rare',   tgt:'none', fx:[['field','enemy','storm',5]],    text:'상대 편에 낙뢰 (5라운드)\n행동할 때마다 25% 확률로 12 피해' },
  { id:'fieldBlaze',   name:'들불',     cat:'필드', cost:2, rar:'rare',   tgt:'none', fx:[['field','enemy','blaze',5]],    text:'상대 편에 불길 (5라운드)\n자기 차례마다 4 피해' },
  { id:'fieldForest',  name:'숲의 축복', cat:'필드', cost:2, rar:'rare',   tgt:'none', fx:[['field','self','forest',5]],    text:'내 편에 숲 (5라운드)\n내 작가 차례마다 모두 체력 5 회복' },
  { id:'fieldBlizzard',name:'눈보라',   cat:'필드', cost:2, rar:'rare',   tgt:'none', fx:[['field','enemy','blizzard',5]], text:'상대 편에 눈보라 (5라운드)\n행동할 때마다 2 피해 + 서리 1' },
  { id:'fieldMoon',    name:'핏빛 달',  cat:'필드', cost:1, rar:'rare',   tgt:'none', fx:[['field','enemy','moon',5]],     text:'상대 편에 핏빛 달 (5라운드)\n아군이 그 적을 공격할 때 치명타 확률 +25%p, 치명타 피해 +40%p' },
  { id:'clearSky',     name:'맑은 하늘', cat:'필드', cost:1, rar:'common', tgt:'none', req:'myField', fx:[['clearField','self']],  text:'내 편에 걸린 필드를 모두 걷어 냄' },
  { id:'fieldBreak',   name:'필드 붕괴', cat:'필드', cost:1, rar:'common', tgt:'none', req:'enemyField', fx:[['clearField','enemy']], text:'상대 편에 걸린 필드를 모두 걷어 냄' },
  { id:'fieldSwap',    name:'세계 뒤집기', cat:'필드', cost:2, rar:'legend', tgt:'none', req:'anyField', fx:[['swapField']],         text:'내 편과 상대 편의 필드를 통째로 맞바꿈' },
  // 2026-12 격파덱 마법 + 수싸움 마법
  { id:'imbue',     name:'속성 부여',  cat:'강화',     cost:2, rar:'rare',   tgt:'ally', cond:'imbuable', fx:[['imbue','T',2]], text:'아군 1명의 다음 공격 2번은 어떤 적에게나 약점으로 맞음' },
  { id:'press',     name:'짓누르기',   cat:'방해',     cost:1, rar:'rare',   tgt:'enemyAny', cond:'pressable', fx:[['press','T']], text:'다운된 적 1명이 다음 차례에도 일어나지 못함 (한 번 다운될 때 1번만)' },
  { id:'shatter',   name:'산산조각',   cat:'피해',     cost:2, rar:'rare',   tgt:'enemyAny', cond:'downed', fx:[['fixed','T',42]], text:'다운된 적 1명에게 42 피해' },
  { id:'assault',   name:'합동 공격',  cat:'피해',     cost:3, rar:'epic',   tgt:'enemyAny', req:'anyAble', fx:[['assault','T']], text:'내 인물 모두가 적 1명을 기본기로 한 번씩 공격' },
  { id:'ghostwrite',name:'대필',       cat:'자원',     cost:2, rar:'rare',   tgt:'none', req:'never', fx:[],                    text:'상대가 마지막으로 쓴 마법을 내가 그대로 씀' },
  { id:'bubble', name:'비눗방울', cat:'방어·회복', cost:2, rar:'rare', tgt:'ally', cond:'noBubble', fx:[['bubble','T']], text:'아군 1명이 다음에 받는 어떤 피해든 1회 무효화 · 연타는 첫 타만' },
  { id:'iceTag', name:'얼음땡', cat:'방해', cost:3, rar:'rare', tgt:'enemyAny', cond:'freezable', fx:[['iceTag','T']], text:'적 1명을 즉시 얼려 다음 차례를 한 번 건너뛰게 함' },
  { id:'trap',      name:'숨은 덫',    cat:'방해',     cost:1, rar:'rare',   tgt:'trapSlot', fx:[['trap']],                 text:'상대 칸 하나에 몰래 설치 · 그 칸에 새로 들어온 적은 다음 차례를 쉼' },
  { id:'baton',     name:'바통 터치',  cat:'진형',     cost:3, rar:'rare',   tgt:'baton', fx:[['baton']],                   text:'내 인물 1명을 체력 그대로 손으로 돌리고, 손의 인물 1명을 그 자리에 바로 냄' },
  { id:'bomb',      name:'시한폭탄',   cat:'방해',     cost:2, rar:'rare',   tgt:'enemyAny', cond:'noBomb', fx:[['bomb','T']], text:'적 1명의 다음 차례가 끝나면 터짐 · 그 적 22, 상하좌우 한 칸 11 피해' },
];
  /** 합동 공격에 나설 수 있는 인물: 소환물·허수아비가 아니고, 다운·빙결·기절되지 않음 */
  const ableUnit = u => !!u && !CHAR[u.cid].summon && !CHAR[u.cid].passive && !(u.st.broken > 0) && !(u.st.frozen > 0) && !(u.st.stun > 0);
  /* 마법 카드 등급 — 성능이 아니라 '얼마나 특이한가'로 나눈다 (비쌀수록 높은 등급이 많을 뿐). 덱에는 영웅·전설은 1장, 나머지는 2장까지 */
  // prettier-ignore
  const SPELL_GRADE = {
  common: ['ember','fireball','ward','heallight','haste','delay','double','swap','manuscript','scarecrow','cleanrain','taunt','blink','rewrite','weaken','barrier','whet','cheer','renewal','cinders','clearSky','fieldBreak'],
  rare:   ['bubble','iceTag','chain','execute','wall','gale','swift','warcry','expose','inspire','shove','siphon','royalty','inkpot','silence','aim','revelation','recall','invite','keeneye','fog','meteor','fieldFog','fieldStorm','fieldBlaze','fieldForest','fieldBlizzard','fieldMoon','imbue','press','shatter','ghostwrite','bomb','trap','baton'],
  epic:   ['assault','revive','mirror','echo','awaken'],
  legend: ['timestop','fieldSwap'],
};
  for (const g in SPELL_GRADE)
    for (const id of SPELL_GRADE[g]) {
      const sp = SPELLS.find(x => x.id === id);
      if (sp) sp.rar = g;
    }

  // prettier-ignore
  const BASE_DECK = [
  'u:knight','u:warrior','u:rogue','u:archer','u:mage','u:priest',
  'fireball','fireball','ward','ward','heallight','heallight','haste','haste','double','double',
  'delay','swap','siphon','ember',
];
  const START_FORMATION = { 1: 'knight', 0: 'rogue', 4: 'archer' }; // slot: 0..2 앞줄, 3..5 뒷줄 (1 = 앞줄 가운데)

  const CHAR = {};
  CHARS.forEach(c => (CHAR[c.id] = c));
  /** 영웅·전설: 덱에서 증원으로만 나오는 등급 */
  const isGrand = c => c.rar === 'epic' || c.rar === 'legend' || c.rar === 'myth';
  const SPELL = {};
  SPELLS.forEach(s => (SPELL[s.id] = s));

  // 키워드 사전 (툴팁)
  // prettier-ignore
  const KEYWORDS = {
  '빈칸 몫':'적 모두를 치는 궁극기는 적 6칸 몫을 모두 쏜다. 적이 6명보다 적으면 빈칸 몫만큼 살아 있는 적을 한 번씩 더 공격한다 (덜 맞은 적 → 체력 낮은 적 순서). 이 추가 공격은 실드를 깎지 않는다.',
  '홀로 남은 인물':'내 무대의 인물(소환물 제외)이 1명뿐이면 작가 차례마다 잉크를 1 더 얻는다.',
  '이야기의 절정':'16라운드부터 라운드마다 모든 피해가 +20%씩 커지고, 회복량은 그만큼 줄어든다. 24라운드가 끝나면 무대 위 인물의 체력 합이 많은 쪽이 이긴다.',
  '방어막':'피해를 먼저 막는다. 그 인물의 다음 차례에 사라진다.',
  '표식':'다음에 받는 공격 2번은 피해 +25%.',
  '약점 노출':'다음에 받는 공격 2번은 피해 ×1.5.',
  '이중 타격':'다음 전투 스킬 공격이 2번 나간다.',
  '함성':'다음 공격 피해 +4 (겹치면 더해진다).',
  '버프 출처':'인물이 걸어 준 버프는 그 인물이 쓰러지면 사라진다. 다른 인물이 건 같은 버프는 겹친다.',
  '선공 교대':'라운드마다 먼저 움직이는 작가가 바뀐다.',
  '침묵':'다음 행동은 기본기만 쓸 수 있다.',
  '약화':'공격 -3 (그 인물의 남은 행동 수만큼).',
  '신속':'속도 +30 (그 인물의 남은 행동 수만큼).',
  '방패':'바로 뒤 아군이 받을 공격을 대신 받고, 받는 피해 -20%.',
  '당기기':'더 빨리 행동하게 한다. 한 인물은 작가 차례 사이 한 번만.',
  '밀기':'남은 행동 값을 늘려 더 늦게 행동.',
  '근거리':'상대 앞줄만. 같은 열 앞줄이 비면 그 열 뒷줄도.',
  '원거리':'뒷줄에서 쏜다. 근거리처럼 같은 열 앞줄이 서 있으면 그 뒤 칸은 못 노린다 (뒷줄 엄호). 앞줄이 쓰러지면 뒷줄이 드러난다.',
  '뒷줄 엄호':'같은 열 앞줄에 인물이 서 있으면, 그 뒤 칸의 인물은 근거리·원거리 공격의 대상이 되지 않는다. \'뒷줄 포함\' 기술·마법·광역 공격은 막지 못한다.',
  '경계':'적의 공격·마법에 맞을 때마다 쌓여(최대 3번) 다음에 받는 피해가 인물의 경계 수치만큼씩 줄어든다 (경계 15%면 2번째 -15%, 3번째 -30%, 4번째부터 -45%). 한 번의 행동은 몇 번을 때려도 1번으로 센다. 제 차례가 오면 다시 0. 다운되면 풀리고, 치명타와 격파 전문 인물의 공격은 경계를 무시한다.',
  '잉크':'공용 자원(최대 5). 기본기 +1, 전투 스킬 -1, 작가 차례 +1.',
  '부식':'받는 피해 +65% (그 인물의 남은 행동 수만큼, 최대 3).',
  '강화':'공격 +5 (그 인물의 남은 행동 수만큼, 최대 4). 겹치면 더해진다.',
  '반탄':'원거리 공격은 절반만 받고, 막은 만큼 되돌린다.',
  '반탄 자세':'다음 차례까지 아군을 노린 원거리 단일 공격을 수도승이 대신 받는다.',
  '관통':'바로 뒤 적까지 찌른다. 방패 들기로 막을 수 없다.',
  '치명타':'인물의 공격은 5% 확률로 치명타가 되어 피해 +20%.',
  '화상':'차례를 시작할 때마다 5 피해 (숫자만큼 반복).',
  '감전':'순서가 밀려 더 늦게 행동한다.',
  '집중':'치명타 확률 +50% (그 인물의 남은 행동 수만큼). 겹치면 더해지고, 100%면 확정 치명타.',
  '기세':'치명타 피해 +100%.',
  '여백':'서기관이 살아 있는 동안 잉크 최대치가 6이 된다.',
  '이월':'최대치를 넘친 잉크는 다음 작가 차례에 그 차례 동안만 쓰는 임시 잉크로 들어온다.',
  '해제':'나쁜 효과(표식·약점·침묵·약화·부식·화상·독·서리·빙결·현상금·두려움·중력·물감)를 모두 지운다.',
  '투명':'적이 골라서 공격할 수 없다 (광역은 맞음). 혼자 남으면 통하지 않는다.',
  '그림자':'암살자는 기본기·궁극기를 쓰거나, 광역 공격이나 필드 피해를 받으면 드러난다.',
  '서리':'5개가 쌓이면 빙결.',
  '빙결':'다음 차례를 쉰다.',
  '장송':'행동을 마칠 때마다 중첩당 피해 1. 최대 8중첩이며 정화 또는 진혼곡으로 사라진다.',
  '독':'차례를 시작할 때마다 독 수만큼 피해, 그 뒤 독 1 감소.',
  '해골 병사':'체력 34 · 공격 11. 체력이 가장 낮은 적을 알아서 공격하고 독 1을 묻힘. 드루이드 궁극기로만 회복, 드루이드가 쓰러지면 무너진다.',
  '외톨이':'상하좌우 네 칸에 자기 편이 아무도 없는 인물 (대각선은 치지 않음). 소환물이나 허수아비가 붙어 있어도 외톨이가 아니다.',
  '점화':'남은 피해를 미리 당겨 터뜨린다. 화상은 남은 횟수만큼, 독은 다 떨어질 때까지의 합, 장송은 1중첩에 3으로 센다. 방어율은 무시하고 방어막에는 막힌다.',
  '카드 병정':'체력 26 · 공격 6. 체력이 가장 낮은 적을 알아서 공격하고, 3번 행동하면 하얀 기사가 된다. 얼거나 덫에 걸려 쉰 차례는 세지 않는다. 회복할 수 없고, 앨리스가 쓰러지면 사라진다.',
  '하얀 기사':'체력 48 · 공격 17. 뒷줄까지 도약한다. 자신의 차례에 2번 공격하면 하얀 비숍 또는 하얀 룩으로 승급한다 (각 50%). 모든 말은 회복할 수 없고 앨리스와 함께 사라진다.',
  '하얀 비숍':'체력 46 · 공격 20. 체력이 가장 낮은 적에게 110% 피해. 그 대각선의 적 중 체력이 가장 낮은 1명에게 80% 피해. 회복 불가 · 앨리스와 함께 사라진다.',
  '하얀 룩':'체력 58 · 공격 18. 한 열의 앞뒤 적에게 각각 100%, 65% 피해를 주고 앨리스에게 방어막 8을 준다. 회복 불가 · 앨리스와 함께 사라진다.',
  '숨은 덫':'상대에게는 어느 칸인지 보이지 않는다. 증원·소환·부활·자리 옮기기로 그 칸에 들어오면 발동하고 사라진다. 이미 서 있던 인물에게는 발동하지 않는다.',
  '덫에 걸림':'다음 차례를 쉰다.',
  '바통 터치':'돌아온 인물은 체력만 기억하고 효과와 게이지는 사라진다. 다시 내려면 증원 비용이 든다. 거인왕은 이 마법으로 나올 수 없다.',
  '희귀':'일반보다 강하고 증원 비용이 높은 인물. 선발에는 1명까지, 편성 전체에는 영웅과 합쳐 3명까지 둘 수 있다. 전설이 있는 편성에는 1명까지.',
  '영웅':'희귀보다 한 단계 높은 인물. 증원 비용이 높고(5~7) 덱에서만(증원으로) 나온다. 선발로 둘 수 없다.',
  '전설 인물':'영웅보다 한 단계 높은 인물. 한 편성에 1명만 둘 수 있고, 영웅과는 함께 둘 수 없으며 희귀는 1명까지만 둘 수 있다. 덱에서만(증원으로) 나온다.',
  '신화':'가장 높은 등급의 인물, 신. 증원 비용은 일반 잉크 5개와 특수 잉크 1개다. 아군 인물이 사망할 때마다 특수 잉크 1개를 얻는다(소환물 제외). 전장에서 네 칸(2×2)을 차지한다. 한 편성에 1명만 둘 수 있고, 영웅·전설과는 함께 둘 수 없으며 희귀는 1명까지만 둘 수 있다. 덱에서만(증원으로) 나온다. 광역 공격도 한 번만 맞고, 자리를 옮기지 않는다.',
  '강림':'신이 네 칸에 내려오면, 그 자리의 아군은 옆줄의 빈칸으로 비켜서고 빈칸이 모자라면 체력 그대로 손으로 돌아온다. 돌아온 인물은 다시 증원할 수 있다. 소환물은 사라진다.',
  '업보':'적이 우리 편을 공격할 때마다 그 적에게 쌓이고, 그 공격의 위력을 기억한다. 석가모니가 깨우면 똑같은 공격이 제 주인에게 되돌아간다. 해제로 지워지지 않는다.',
  '꿈':'다음에 받는 공격 한 번(여러 번 때리는 공격은 통째로)의 피해와 해로운 효과가 없던 일이 된다. 막고 나면 풀린다.',
  '대속':'예수와 이어진 아군. 받을 피해의 70%와 해로운 효과를 예수가 대신 받는다. 쓰러질 피해를 받으면 예수가 대신 쓰러지고 체력을 모두 회복한다. 다른 대신 받기와 겹치면 가장 큰 것 하나만 통한다.',
  '무덤':'공격할 수 없고 칸을 차지한다. 예수의 차례가 올 때마다 하루가 지나 셋째 날에 부활한다. 한 판에 한 번. 그 전에 나머지 아군이 모두 쓰러지면 패배한다.',
  '영생':'쓰러질 피해를 받아도 한 번은 체력 1로 버틴다. 그 공격이 끝날 때까지 더 다치지 않는다.',
  '하중':'천공의 아틀라스가 짊어진 무게. 최대 체력의 10%만큼 피해를 받을 때마다 1씩, 10까지 쌓인다. 많을수록 단단하고 강해지며 궁극기를 쓰면 0이 된다.',
  '두려움':'3까지 쌓인다. 가득 찬 적은 무사시의 만리일공에 즉사한다. 시간이 지나도 사라지지 않고, 해제하면 지워진다.',
  '속성 적응':'다윈이 속성마다 따로 모은다. 전투 스킬을 쓰거나 공격을 맞으면 그 적의 속성에 1씩 쌓이고, 그 판 끝까지 남는다. 한 번의 행동은 몇 번을 때려도 1번으로 센다.',
  '진화':'적응이 모두 합쳐 3개가 될 때마다 한 단계. 하빌리스(돌, 1명) → 에렉투스(불, 3명) → 하이델베르크인(창, 뒷줄까지 1명) → 사피엔스(3명 + 아군 1명이 함께).',
  '중력':'5까지 쌓인다. 많을수록 뉴턴의 기술에 크게 다친다. 시간이 지나도 사라지지 않고, 해제하면 지워진다.',
  '물감':'고흐가 칠하는 노랑과 파랑. 한 적에게 두 색이 모이면 터져 공격력 80% 피해를 주고 사라진다. 시간이 지나도 마르지 않고, 해제하면 지워진다.',
  '떠오름':'자기 차례가 오면 땅에 처박혀 피해를 받고, 그대로 행동한다. 떠 있는 동안 적에게 한 대 맞을 때마다 중력 +1. 뉴턴이 쓰러지면 피해 없이 내려온다.',
  '즉사':'남은 체력·방어막과 상관없이 쓰러진다. 방패 들기가 대신 맞으면 대신 맞은 인물로 따지고, 반사의 거울과 비눗방울에는 막힌다.',
  '질량':'그 인물의 최대 체력. 체력이 깎여 있어도 줄지 않는다.',
  '마디':'행동 순서에서 사이에 우리 편 차례가 끼지 않고 이어진 적들.',
  '강한 음':'모차르트가 노린 적에게 떨어지는 음표마다 6% 확률로 울린다. 공격력 60% 추가 피해를 주고 기절시킨다. 마디로 번진 피해에서는 울리지 않는다.',
  '기절':'다음 차례를 쉰다. 정화하면 풀린다.',
  '열세':'무대에 선 적 인물이 우리 인물보다 많은 수. 소환물은 세지 않는다.',
  '결의':'이순신이 무대에 있는 동안 아군이 쓰러지거나 무대를 떠날 때마다 1씩 쌓인다 (최대 5). 필사즉생을 쓰면 모두 쓴다.',
  '적응':'학익진을 쓴 뒤 이순신이 무대에 있는 동안, 적이 같은 기술로 공격할 때마다 아군 모두 그 기술에 받는 피해가 10%씩 준다 (최대 50%).',
  '효과 저항':'화상, 서리, 기절 같은 해로운 효과를 그 확률로 막는다.',
  '버팀':'어떤 피해를 받아도 체력이 1 아래로 내려가지 않는다. 즉사와 처형도 버틴다. 이순신의 차례가 오면 끝난다.',
  '반사':'다음에 받는 공격 1번을 공격한 적에게 그대로 되돌리고, 자신은 피해를 받지 않는다.',
  '정조준':'다음 공격 행동의 모든 타격이 치명타가 된다.',
  '도발':'다음 차례까지 적 인물은 이 인물만 골라 공격할 수 있다.',
  '메아리':'이번 차례에 다음으로 쓰는 마법 카드가 2번 발동한다.',
  '반격':'공격을 맞고 버티면 곧바로 그 적을 되받아친다 (광역 제외).',
  '앙갚음':'결투가를 공격한 적에게 남는 표식. 결투가의 전투 스킬에 큰 피해를 받고 사라진다.',
  '맞받아치기':'받는 피해 -30%, 원거리 공격에도 반격, 반격 공격력 200%.',
  '증원 비용':'인물 카드 비용은 내 무대의 인물 수로 정해진다. 일반: 3명 이하 3, 4명 4, 5명 이상 5 / 희귀: 4, 5, 6 / 영웅·전설: 5, 6, 7. 인물이 쓰러지면 다시 싸진다.',
  '장전':'다음 차례 전투 스킬이 「저격」(잉크 1)으로 바뀐다. 쏘기 전까지 유지.',
  '현상금':'받는 모든 피해 2배.',
  '속성':'모든 인물은 속성이 하나 있다 (불·물·전기·바위·바람·얼음·빛·어둠·독·땅). 속성마다 약점 속성이 2개 있다.',
  '실드':'체력 바 아래 흰 게이지. 약점 속성 공격을 맞을 때마다 10 깎이고 (광역 공격은 5, 격파 전문 인물은 더 많이), 0이 되면 약점 격파.',
  '격파 전문':'모든 공격이 약점을 찌를 때 실드를 더 깎는다.',
  '속성 약점 격파':'약점 공격이 실드를 더 깎는다 (+100%면 2배).',
  '약점 격파':'격파 피해(부순 인물 공격력 150% × 실드 최대치/30, 방어 무시)를 받고 다운된다. 방어막·방패 들기·도발·경계가 모두 풀린다.',
  '다운':'행동 순서에서 실드 최대치만큼 뒤로 밀리고 (실드 30이면 50%, 60이면 한 차례 통째로), 일어날 때까지 받는 피해 ×1.2. 차례가 오면 실드를 다시 채우고 그대로 행동한다.',
  '약점 격파 피해 증가':'실드를 부술 때 주는 격파 피해가 늘어난다.',
  '방어 무시':'적의 방어율을 그만큼 무시하고 공격한다.',
  '약점 각인':'내 인물 속성 하나를 그 적의 약점으로 더한다 (3행동 동안).',
  '용린':'용기사의 노란 칸 (최대 2). 전투 스킬에 잉크 대신 쓴다.',
  '강화 단계':'용기사 기본기 단계 (0~4단). 오를수록 강해지고, 기본기를 쓰면 0단으로 돌아간다.',
  '축복 방어막':'다음 차례에 사라지지 않는 방어막 (3행동 동안). 보통 방어막보다 나중에 깎인다.',
  '연무':'검무사 특성. 실드는 절반만 깎고, 추가 공격으로 또 발동 체력 이하가 되면 계속 이어진다.',
  '피의 갈증':'흡혈귀의 게이지 (7칸). 방어막으로 막은 피해는 세지 않는다.',
  '추가 공격':'자기 차례가 아닐 때 특성으로 나가는 공격.',
  '군공':'3칸이 차면 그 아군이 곧바로 한 번 더 행동한다 (기본기·전투 스킬·궁극기 무엇이든). 그 아군이 행동할 때마다 +1. 한 번에 한 아군에게만 걸린다.',
  '공격력 증가':'공격력 +30%. 다른 인물이 건 것은 겹친다.',
  '별의 가호':'행동할 때마다 별 +1 (최대 5) · 별 1개당 치명타 확률 +25%, 치명타 피해 +50%. 제 차례가 2번 지나면 사라진다.',
  '꽃 표식':'검성 궁극기가 꽃 표식이 많은 적을 더 크게 벤다 (적 하나에 최대 5개). 검성이 무대에 있으면 팀이 디버프를 건 적에게도 하나씩 피고, 검성이 등장할 때 이미 디버프에 걸린 적에게도 핀다.',
  '꽃잎':'검성이 전투 스킬로 꽃 표식을 남긴 만큼 쌓이고, 11장이면 궁극기. 다른 아군이나 작가의 마법이 적에게 디버프(화상·부식·독·서리·빙결·표식·약점 노출·약점 각인·약화·침묵·현상금·시한폭탄·운명의 실·꼭두각시)를 걸어도 꽃이 핀 적 수만큼, 한 행동에 최대 2장 쌓인다. 궁극기 게이지를 채우는 효과로는 채울 수 없다.',
  '되감기':'다음 행동을 마치면 곧바로 한 번 더 행동한다.',
  '덤 행동':'제 차례 말고 기술·카드로 더 얻은 행동.',
  '무대':'인물이 서는 내 쪽 6칸 — 앞줄 3칸, 뒷줄 3칸. 위아래로 같은 칸 두 개가 한 열이다.',
  '필드':'한쪽 편 전체에 걸리는 환경 (안개·낙뢰·불길·숲·눈보라·핏빛 달·중력장). 그 편 작가 차례마다 1라운드씩 줄어든다. 모험 단계의 필드는 양쪽에 계속 걸려 있다.',
  '안개':FIELDS.fog.text, '낙뢰':FIELDS.storm.text, '불길':FIELDS.blaze.text, '숲':FIELDS.forest.text, '눈보라':FIELDS.blizzard.text, '핏빛 달':FIELDS.moon.text, '중력장':FIELDS.gravity.text,
  '전설':'가장 특이한 마법 카드 등급. 덱에 1장만 넣을 수 있다.',
  '재행동':'적을 쓰러뜨려 한 번 더 행동할 때마다 게이지 1칸을 쓴다 (기본 3칸, 평소 차례에 다시 참).',
  '질주':'돌격 기병이 자기보다 느린 적을 칠 때 피해 증가. 속도 차이 10마다 +10% (최대 +50%).',
  '추격':'경기병이 자기보다 속도가 20 이상 느린 적을 공격하면, 같은 적을 공격력 50%로 한 번 더 벤다.',
  '공중제비':'곡예사가 자리를 옮기면(스킬·마법·적에게 밀려서 모두) 다음 공격 피해 +50%. 겹치지 않는다.',
  '마력':'마검사의 푸른 칸 (최대 6). 내 작가가 마법 카드를 쓸 때마다 1 찬다. 기본기를 강하게 하고, 궁극기로 모두 쓴다.',
  '주문 각인':'다음 피해 마법 1장의 피해에 마검사 공격력을 더한다 (적 여럿을 치는 마법은 적마다). 마검사가 쓰러지면 사라진다.',
  '운명의 실':'묶인 두 적 중 한 명이 피해를 받으면 그 50%를 다른 한 명도 받는다. 각자 2번 행동하면 풀린다.',
  '꼭두각시':'다음 차례에 원래 행동 대신 인형술사가 고른 자기 편 인물을 공격한다 (공격력 100%).',
  '초격파':'다운된 적은 실드가 없어 깎을 수 없다. 대장장이는 그때 깎았을 실드 10마다 공격력 60%의 추가 피해를 준다 (방어 무시). 속성 약점 격파가 늘면 초격파도 커진다.',
  '영혼':'사령술사의 보랏빛 칸 (최대 5). 적이든 아군이든 무대에서 누가 쓰러질 때마다 1 찬다. 영혼 3개면 궁극기로 부활, 모자라면 궁극기가 영혼 폭풍으로 바뀐다.',
  '행운 카드':'도박사 둘레를 도는 카드 (최대 5장). 전투 스킬·궁극기로 던진 카드가 앞면(50%)이면 1장씩 모이고, 행운 카드가 많을수록 던지는 카드가 세진다. 5장이 모이면 곧바로 잭팟.',
  '잭팟':'행운 카드 5장 — 그 적에게 공격력 300%, 다른 적 모두에게 공격력 70% 피해. 행운 카드는 다시 0장.',
  '깨달음':'아르키메데스가 공격할 때마다 1 얻는다. 첫째는 원뿔, 둘째는 구, 셋째는 원기둥이고 넷째부터는 다시 원뿔이다 (최대 9). 궁극기를 쓰면 모두 써서 깨달음 하나마다 도형이 하나씩 떨어진다. 피해는 부피의 비 1 : 2 : 3 그대로다. 궁극기도 공격이라 1을 얻고 나서 쓴다.',
'포탄':'투석병의 칸 (2칸). 적이 약점 격파될 때마다 1 찬다 (누가 부쉈든). 다 차면 곧바로 일제 포격.',
  '번개 구슬':'행동 순서에 심는 벼락. 그 자리를 지나 처음 차례를 맞는 적 인물이 행동하기 전에 맞는다. 순서표의 얼굴에 붙은 번개 표시가 벼락을 맞을 인물이다. 차례를 미루거나 당기면 맞는 인물이 바뀐다. 인드라가 쓰러지면 모두 사라진다.',
  '되받은 소리':'기억한 스킬은 다음 스킬이 나올 때까지 남는다. 잉크와 대상은 원래 스킬과 같고 피해는 에코의 공격력으로 잰다. 따로 모으는 게이지가 있어야 하는 스킬(텔·지크·포르투나·카산드라·스카디·이자요이)은 기억하지 못한다.',
  '고통 분담':'다른 아군이 적의 공격·마법에 받는 피해의 40%를 성배 기사가 대신 받는다. 성배가 담아 절반으로 줄고, 성배 기사의 방어율로 한 번 더 줄어든다. 성배 기사가 다운되면 풀린다.',
  '수라의 팔':'팔 2개에서 시작해 적 인물이 쓰러질 때마다 (누가 쓰러뜨렸든) 하나씩, 6개까지 자란다. 그 판 끝까지 유지된다. 소환물은 세지 않는다.',
  '예언':'다음에 움직일 적 인물이 기본기·전투 스킬·궁극기 중 무엇을 쓸지 맞히는 것. 세 버튼은 겉으로 똑같아 상대는 무엇을 예언했는지 모른다. 그 적이 행동하는 순간 맞았는지 열린다.',
  '점괘':'예언가의 금빛 칸 (3칸). 예언을 맞히면 +1 (궁극기 예언은 +2). 맞거나 마법으로는 차지 않는다. 3개가 차면 세 버튼이 서로 다른 운명 기술로 바뀐다.',
};

  /* ---------------------------------------------------------------
   3. 난수
   --------------------------------------------------------------- */
  function rngNext(s) {
    // mulberry32, 상태를 state.rng 에 보관
    let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function makeRng(seed) {
    const o = { rng: seed | 0 };
    return () => rngNext(o);
  }
  function shuffle(s, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rngNext(s) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ---------------------------------------------------------------
   4. 상태
   --------------------------------------------------------------- */
  const isAuthor = id => id === 'A0' || id === 'A1';
  const authorSide = id => (id === 'A0' ? 0 : 1);
  const slotRow = sl => (sl < 3 ? 0 : 1); // 0 앞줄, 1 뒷줄
  // 중심을 제외한 맨해튼 거리 1. 대각선·행 경계·빈칸 너머는 제외한다.
  function neighbors(s, side, slot) {
    if (slot == null) return [];
    const me = occupant(s, side, slot), at = me != null ? cellsOf(s.units[me]) : [slot], out = new Set();
    for (let i = 0; i < 6; i++) {
      if (!at.some(c => Math.abs(slotRow(i) - slotRow(c)) + Math.abs(slotCol(i) - slotCol(c)) === 1)) continue;
      const id = occupant(s, side, i);
      if (id != null && id !== me) out.add(id);
    }
    return [...out];
  }
  const slotCol = sl => sl % 3;
  /* 거인왕은 나란한 두 칸을 차지한다. 보드에는 왼쪽 칸에만 적고, 오른쪽 칸은 '차지된 빈칸'으로 다룬다. */
  const isWide = u => !!(u && CHAR[u.cid].wide);
  /** 신화 등급은 왼쪽 앞칸을 기준으로 네 칸(2×2)을 차지한다 */
  const isHuge = u => !!(u && CHAR[u.cid].huge);
  const hugeCells = c => [c, c + 1, c + 3, c + 4];
  const cellsOf = u => (isHuge(u) ? hugeCells(u.slot) : isWide(u) ? [u.slot, u.slot + 1] : [u.slot]);
  /** 그 칸에 서 있는 인물의 uid */
  function occupant(s, side, slot) {
    const id = s.board[side][slot];
    if (id != null) return id;
    const l = slotCol(slot) > 0 ? s.board[side][slot - 1] : null;
    if (l != null && isWide(s.units[l])) return l;
    if (slot > 2)
      for (const k of slotCol(slot) > 0 ? [slot - 3, slot - 4] : [slot - 3]) {
        const x = s.board[side][k];
        if (x != null && isHuge(s.units[x])) return x;
      }
    return null;
  }
  /** 거인왕이 설 수 있는 왼쪽 칸 */
  const widePlaces = (s, side) => [0, 1].filter(i => vacant(s, side, i) && vacant(s, side, i + 1));
  /** 네 칸이 모두 빈 자리 (되살릴 때) */
  const hugePlaces = (s, side) => [0, 1].filter(c => hugeCells(c).every(i => vacant(s, side, i)));
  /** 강림: 신이 설 네 칸을 비우는 계획 — 옆줄로 비켜설 아군, 손으로 돌아갈 아군, 사라질 소환물. 안 되면 null */
  function hugeRoom(s, side, c, held) {
    const cells = hugeCells(c),
      col = c ? 0 : 2,
      free = [col, col + 3].filter(i => vacant(s, side, i));
    if (cells.some(i => s.board[side][i] == null && reserved(s, side, i))) return null;
    const us = cells.map(i => s.units[s.board[side][i]]).filter(Boolean);
    if (us.some(isWide)) return null;
    us.sort((a, b) => !!CHAR[a.cid].summon - !!CHAR[b.cid].summon || b.hp / b.maxhp - a.hp / a.maxhp || a.uid - b.uid);
    const moves = us.slice(0, free.length).map(u => {
      const want = free.findIndex(i => slotRow(i) === (CHAR[u.cid].row === 'front' ? 0 : 1));
      return { u, to: free.splice(Math.max(0, want), 1)[0] };
    });
    const rest = us.slice(moves.length),
      back = rest.filter(u => !CHAR[u.cid].summon);
    if (s.sides[side].hand.length - (held ? 1 : 0) + back.length > RULES.HAND_MAX) return null;
    return { moves, back, gone: rest.filter(u => CHAR[u.cid].summon) };
  }
  function makeRoom(s, side, c, ev) {
    const { moves, back, gone } = hugeRoom(s, side, c),
      sd = s.sides[side];
    for (const u of gone) {
      removeUnit(s, u);
      ev.push({ t: 'crumble', uid: u.uid, side, slot: u.slot, cid: u.cid });
    }
    for (const u of back) {
      leaveField(s, u, ev, 'yield');
      sd.bench = [...sd.bench, { cid: u.cid, hp: u.hp, form: u.st.form || 0 }];
      sd.hand.push('u:' + u.cid);
      ev.push({ t: 'yield', uid: u.uid, side, cid: u.cid, hp: u.hp });
      clearTraces(s, u, ev);
    }
    for (const { u } of moves) s.board[side][u.slot] = null;
    for (const { u, to } of moves) {
      s.board[side][to] = u.uid;
      u.slot = to;
      ev.push({ t: 'move', uid: u.uid, slot: to, side });
    }
    for (const { u } of moves) if (s.units[u.uid]) onMoved(s, u, ev);
  }
  /** 상대 전장에서 상하좌우로 이어진 네 칸 (가운데 열이 모두 빠지거나 귀퉁이가 떨어져 나가는 모양 제외) */
  const QUAKES = (() => {
    const out = [];
    for (let m = 0; m < 64; m++) {
      const c = [0, 1, 2, 3, 4, 5].filter(i => (m >> i) & 1);
      if (c.length !== 4) continue;
      const seen = new Set([c[0]]);
      for (let k = 0; k < 4; k++)
        for (const a of c) for (const b of [...seen])
          if (Math.abs(slotRow(a) - slotRow(b)) + Math.abs(slotCol(a) - slotCol(b)) === 1) seen.add(a);
      if (seen.size === 4) out.push(c.join(''));
    }
    return out;
  })();

  /** 증원 비용은 내 필드에 있는 인물 수로 정해진다 (소환물·허수아비 제외).
    일반: 인물 3명 이하 3 → 4명 4 → 5명 이상 5 / 희귀: 4 → 5 → 6 / 영웅·전설: 5 → 6 → 7. 인물이 쓰러지면 다시 싸진다. */
  function summonCost(s, sd, rar) {
    if (rar === 'myth') return RULES.SUMMON_COST.myth[0];
    const [lo, hi] = RULES.SUMMON_COST[rar === true ? 'rare' : rar || 'common'];
    const n = realUnits(s, sd).length;
    return Math.min(hi, Math.max(lo, lo + n - 3));
  }
  function cardCost(s, sd, ci) {
    if (ci.kind !== 'unit') return ci.cost;
    const side = s.sides[sd];
    const c = summonCost(s, sd, ci.char.rar);
    if (ci.rar === 'myth') return c;
    return side.discount ? Math.max(1, c - side.discount) : c;
  }
  function lacksSpecialInk(s, sd, ci) {
    return (s.sides[sd].specialInk || 0) < (ci.specialCost || 0);
  }
  function cardInfo(cardId) {
    if (cardId.startsWith('u:')) {
      const c = CHAR[cardId.slice(2)];
      return {
        kind: 'unit',
        id: cardId,
        cid: c.id,
        name: c.name,
        cost: c.rar === 'myth' ? RULES.SUMMON_COST.myth[0] : c.cost,
        specialCost: c.rar === 'myth' ? RULES.MYTH_INK : 0,
        rar: c.rar || 'common',
        text: '증원: ' + c.basic.name + ' · ' + c.skill.name,
        tgt: c.huge ? 'slot4' : c.wide ? 'slot2' : 'slot',
        char: c,
      };
    }
    const sp = SPELL[cardId];
    return { kind: 'spell', id: cardId, name: sp.name, cost: sp.cost, rar: sp.rar, text: sp.text, tgt: sp.tgt, spell: sp };
  }

  /** 대필이 지금 따라 쓸 마법 (상대가 마지막으로 쓴 마법) */
  function ghostOf(s, sd) {
    const id = s && s.sides[1 - sd].lastSpell;
    return id && SPELL[id] && id !== 'ghostwrite' ? SPELL[id] : null;
  }
  /** 카드 정보 — 대필이면 따라 쓸 마법의 대상·효과로 바꿔서 돌려준다 */
  function playInfo(s, sd, cardId) {
    const ci = cardInfo(cardId);
    if (cardId !== 'ghostwrite') return ci;
    const g = ghostOf(s, sd);
    if (!g) return ci;
    return Object.assign({}, ci, { tgt: g.tgt, copy: g.id, spell: Object.assign({}, ci.spell, { tgt: g.tgt, req: g.req, cond: g.cond, fx: g.fx }) });
  }
  function newGame(opts) {
    opts = opts || {};
    const s = {
      rng: (opts.seed != null ? opts.seed : Math.random() * 1e9) | 0,
      hpMul: opts.hpMul || null, // [내 편, 상대 편] 인물 체력 배수 (모험 초반 단계에서 적 체력을 낮춤)
      time: 0,
      round: 0,
      seq: 10,
      nextUid: 1,
      hasteSeq: -1e9,
      first: opts.first != null ? opts.first : 0,
      sides: [0, 1].map(i => ({
        ink: RULES.INK_START,
        tempInk: 0,
        specialInk: 0,
        bank: 0,
        spring: 0,
        kills: 0,
        maxBonus: 0,
        summoned: 0,
        echo: 0,
        discount: 0,
        lastSpell: null,
        lastPlayed: null,
        spellGrave: [],
        deck: [],
        hand: [],
        grave: [],
        authorTurns: 0,
        engrave: [],
        fields: {},
        gravUsed: 0, // 이 편의 뉴턴이 이미 중력장을 펼쳤다
        tombed: 0, // 이 편의 예수가 이미 무덤에 들었다 · 최후의 만찬을 썼다
        supper: 0,
        bench: [], // 바통 터치로 손에 돌아온 인물의 남은 체력
        plan: (opts.plans && opts.plans[i]) || null,
      })),
      units: {},
      board: [
        [null, null, null, null, null, null],
        [null, null, null, null, null, null],
      ],
      tl: {},
      current: null,
      phase: 'setup',
      winner: null,
      endReason: null,
      lead: opts.first != null ? opts.first : 0,
      pulled: {},
      log: [],
      fu: [],
      traps: [], // 숨은 덫 { side: 덫이 놓인 편, slot }
      stats: { dmg: {}, spawns: [], plays: [[], []], actions: 0, use: {} },
    };
    for (let sd = 0; sd < 2; sd++) {
      const deck = opts.decks && opts.decks[sd] ? opts.decks[sd].slice() : BASE_DECK.slice();
      s.sides[sd].hasMyth = deck.some(id=>id.startsWith('u:') && CHAR[id.slice(2)]?.rar==='myth');
      s.sides[sd].deck = shuffle(s, deck);
      // 모험의 주인공 카드는 첫 손패에 포함한다. 카드 추가나 비용 할인은 없다.
      const focus = s.sides[sd].plan?.debut;
      if (focus) {
        const stack = s.sides[sd].deck, at = stack.indexOf('u:' + focus);
        if (at >= 0) stack.push(...stack.splice(at, 1));
      }
      const form = (opts.formations && opts.formations[sd]) || START_FORMATION;
      if(Object.values(form).some(id=>CHAR[id]?.rar==='myth')) s.sides[sd].hasMyth=true;
      for (const k in form) spawnUnit(s, sd, form[k], +k, 'start');
      for(const u of aliveUnits(s,sd)) windShield(s,u); // 시작 편성은 동시에 등장
    }
    const second = 1 - s.first;
    s.sides[second].ink += RULES.SECOND_BONUS_INK;
    for (let sd = 0; sd < 2; sd++) {
      const n = RULES.HAND_START + (sd === second ? RULES.SECOND_BONUS_CARDS : 0);
      for (let i = 0; i < n; i++) drawCard(s, sd, null);
      if (sd === second && RULES.SECOND_BONUS_SPELL) s.sides[sd].hand.push(RULES.SECOND_BONUS_SPELL); // 후공 덤 (덱 밖에서)
    }
    // 작가는 행동 값 0에서 시작: 라운드는 작가 차례로 열린다. 동률은 선공 우선.
    s.tl['A' + s.first] = { av: 0, seq: 0 };
    s.tl['A' + second] = { av: 0, seq: 1 };
    // 인물 동률도 선공 우선
    const ids = Object.keys(s.units)
      .map(Number)
      .sort((a, b) => (s.units[a].side === s.first ? 0 : 1) - (s.units[b].side === s.first ? 0 : 1) || a - b);
    ids.forEach((u, i) => (s.tl[u].seq = 2 + i));
    if (opts.fields) for (const k of opts.fields) if (FIELDS[k]) for (const sd of [0, 1]) s.sides[sd].fields[k] = STAGE_FIELD; // 모험 단계 필드: 양쪽 편에 늘
    s.phase = 'ready';
    return s;
  }

  function windShield(s,u,ev){
    const team=aliveUnits(s,u.side);
    const amount=team.length*team.filter(w=>w.cid==='coppelia').length*CHAR.coppelia.wardPerAlly;
    if(!amount)return;
    u.shield+=amount;
    if(ev)ev.push({t:'shield',uid:u.uid,amount,shield:u.shield,wind:true});
  }
  function spawnUnit(s, side, cid, slot, how) {
    const c = CHAR[cid];
    const uid = s.nextUid++;
    const hp0 = c.summon ? c.hp : Math.round(c.hp * (RULES.HP_MUL || 1) * (s.hpMul ? s.hpMul[side] : 1)); // 판 길이 계수: 인물 체력에 똑같이 곱함 (소환물 제외 → 인물끼리의 체급 비율은 그대로)
    const u = {
      uid,
      side,
      cid,
      hp: hp0,
      maxhp: hp0,
      atk: c.atk,
      def: c.def,
      spd: c.spd,
      ult: 0,
      shield: 0,
      ward: 0,
      guard: false,
      deflect: false,
      slot,
      stealth: c.trait === 'stealth',
      tough: c.tough || 0,
      toughMax: c.tough || 0,
      st: {
        broken: 0,
        surge: 0,
        surgeS: 0,
        surgeU: 0,
        pips: 0,
        mark: 0,
        expose: 0,
        silence: 0,
        weaken: 0,
        dull: 0,
        haste: 0,
        double: 0,
        warcry: 0,
        empower: 0,
        corrode: 0,
        focus: 0,
        fervor: 0,
        flame: 0,
        burn: 0,
        frost: 0,
        frozen: 0,
        dirge: 0, windup: 0,
        poison: 0,
        mirror: 0,
        aim: 0,
        taunt: 0,
        grudge: 0,
        vow: 0,
        bounty: 0,
        loaded: c.trait === 'deadeye' && !(c.coldStart && how === 'start') ? 1 : 0,
        chain: c.trait === 'reaper' ? RULES.CHAIN_BASE : 0,
        chainMax: c.trait === 'reaper' ? RULES.CHAIN_BASE : 0,
        empower_n: 0,
        focus_n: 0,
        fervor_n: 0,
        warcry_n: 0,
        brkup: 0,
        brkup_n: 0,
        pierce: 0,
        pierce_n: 0,
        xweak: 0,
        wardT: 0,
        thirst: 0,
        thirstQ: 0,
        atkup: 0,
        atkup_n: 0,
        merit: 0,
        meritSrc: 0,
        astro: 0,
        astroN: 0,
        astroSrc: 0,
        astroArm: 0,
        flower: 0,
        encore: 0,
        encoreSrc: 0,
        flip: 0,
        mana: 0,
        link: 0,
        puppet: 0,
        soul: 0,
        salvo: 0,
        salvoQ: 0,
        omen: 0,
        luck: 0,
        luckForce: 0,
        share: 0,
        arms: 0,
        mem: c.trait === 'mimic' ? s.lastSkill || '' : '',
        imbue: 0,
        press: 0,
        pressed: 0,
        bubble: 0,
        coins: 0, blue:0, blood:0, oath:0, horn:0, rush:0, hour:0, delayClock:0, tardy:0, pact:0,
        purse: 6,
        bomb: 0,
        snare: 0,
        stun: 0,
        stand: 0,
        resolve: 0,
        adapt: 0,
        march: 0,
        fear: 0,
        grav: 0,
        lift: 0, // 띄운 뉴턴의 uid
        paintY: 0,
        paintB: 0, // 고흐가 칠한 노랑 · 파랑
        brush: 0, // 고흐: 지난 지평선 뒤로 행동한 수
        karma: 0, // 석가모니에게 진 업보의 수 (내용은 u.karma)
        dream: 0, // 일장춘몽 남은 행동
        calm: 0, // 잠잠하라
        atone: 0, // 대속 남은 행동 · 대신 받는 예수의 uid
        atoneSrc: 0,
        eternal: 0, // 영생
        shoulder: 0, // 거인의 어깨 남은 행동
        load: 0, // 하중 · 다음 하중까지 받은 피해
        strain: 0,
        day: 0, // 무덤에서 지난 날
        evo: 0, // 다윈이 모은 적응 (속성마다 몇 개인지는 u.evo)
      },
      xwEl: null,
      linkTo: null,
      puppetT: null,
      bf: newBf(),
      born: s.time,
      dmgDealt: 0,
    };
    if(cid==='billy'){u.st.ammo=fullCylinder;u.st.fired=0;}
    if(cid==='leviathan'){s.hasLevi=true;u.st.prey=0;u.st.feasts=0;}
    if(cid==='faust'){s.hasFaust=true;writeEnding(u,0);u.st.lastEnding=0;}
    if(cid==='gilgamesh')u.st.swords=''; // 발사 순서대로 상대 슬롯 번호를 보관. 복제 시에도 불변.
    if(cid==='veil'){u.st.shades='';u.st.veilAt=slot;}
    if(cid==='toto')Object.assign(u.st,{train:0,railDir:1,cars:0,tickets:0});
    if(c.wide)u.st.quake='';
    if(cid==='kael')u.st.dragon=0;
    if(cid==='tomb')s.hasTomb=true;
    if(cid==='phoenix')u.st.form=0;
    s.units[uid] = u;
    s.board[side][slot] = uid;
    if (!c.passive) s.tl[uid] = { av: baseAV(u), seq: s.seq++ };
    if (s.stats) s.stats.spawns.push({ uid, side, cid, born: s.time, died: null, dmg: 0, how });
    return u;
  }

  function unitSpeed(u,after=0) {
    let speed=u.spd+(u.st.haste>after?RULES.HASTE:0);
    for(const k in clockMod)if(u.st[k]>after)speed+=clockMod[k];
    return Math.max(1,speed);
  }
  function baseAV(u) {
    return 10000 / unitSpeed(u);
  }
  function actorBase(s, id) {
    return isAuthor(id) ? 10000 / RULES.AUTHOR_SPEED : baseAV(s.units[id]);
  }
  function attackBoost(u) {
    const n = u.st.atkup_n || 0;
    const singers = n && CHAR.conductor.skill.conductPower!==RULES.ATKUP ? Object.keys(u.bf?.atkup || {}).filter(k=>k.startsWith('aria:')).length : 0;
    return RULES.ATKUP*(n-singers)+CHAR.conductor.skill.conductPower*singers;
  }
  function effAtk(u) {
    const b = Math.max(0, u.atk - (u.st.weaken > 0 ? RULES.WEAKEN : 0) + RULES.EMPOWER * u.st.empower_n);
    const faith=u.cid==='elise'?CHAR.elise.devotionMax*Math.max(0,u.hp)/u.maxhp:0;
    const bonus=faith+(u.st.risen?RULES.RISEN_ATK:0)+(u.st.load>=2*RULES.LOAD_STEP?RULES.LOAD_ATK:0)+(u.st.windup?CHAR.coppelia.ult.clockPower:0)+(u.st.pact?CHAR.morgana.skill.pactAtk:0);
    const atk = u.st.atkup_n || bonus ? Math.round(b*(1+attackBoost(u)+bonus)*10)/10:b;
    return u.st.dull ? Math.max(0,atk-1) : atk;
  }
  /** 하중(천공의 아틀라스)까지 셈한 방어율 */
  const defOf = u => (u.st.load >= RULES.LOAD_STEP ? u.def * (1 + RULES.LOAD_DEF * (u.st.load >= 2*RULES.LOAD_STEP ? 2 : 1)) : u.def);
  /* ---------- 출처가 있는 버프 (강화·집중·기세·함성) ----------
   버프마다 '누가 걸었는지'를 기억한다. 서로 다른 인물(같은 인물 2장 포함)이 건 같은 버프는 겹쳐서 효과가 커지고,
   같은 인물이 다시 걸면 지속(남은 행동 수)만 늘어난다. 버프를 건 인물이 쓰러지면 그 인물이 건 몫은 바로 사라진다.
   마법 카드로 건 버프는 출처 'spell' 하나로 친다 (그 판 끝까지 유지). */
  const SRC_BUFFS = ['empower', 'focus', 'fervor', 'warcry', 'brkup', 'pierce', 'atkup'];
  function newBf() {
    return { empower: {}, focus: {}, fervor: {}, warcry: {}, brkup: {}, pierce: {}, atkup: {} };
  }
  function cloneBf(bf) {
    return {
      empower: { ...bf.empower }, focus: { ...bf.focus }, fervor: { ...bf.fervor }, warcry: { ...bf.warcry },
      brkup: { ...bf.brkup }, pierce: { ...bf.pierce }, atkup: { ...bf.atkup },
    };
  }
  /** u.st[key] = 가장 긴 남은 지속, u.st[key_n] = 겹친 수 */
  function syncBuff(u, key) {
    const m = u.bf[key];
    let mx = 0,
      n = 0;
    for (const src in m) {
      if (m[src] > 0) {
        n++;
        if (m[src] > mx) mx = m[src];
      } else delete m[src];
    }
    u.st[key] = mx;
    u.st[key + '_n'] = n;
  }
  function addBuff(u, key, src, n) {
    const m = u.bf[key];
    m[src] = Math.min(STATUS_CAP[key] || 99, (m[src] || 0) + n);
    syncBuff(u, key);
  }
  /** 모든 출처의 지속을 1씩 줄임 (행동이 끝났을 때 / 함성은 공격할 때) */
  function tickBuff(u, key) {
    const m = u.bf[key];
    for (const src in m) m[src]--;
    syncBuff(u, key);
  }
  /** 군공 6칸이 찬 아군을 곧바로 한 번 더 행동시킨다 (다른 '한 번 더 행동'이 이미 걸려 있으면 다음 행동 뒤로 미룸).
   방금 행동한 인물이면 되감기처럼 바로 이어서, 다른 아군이면 원래 차례 자리는 그대로 둔 채 끼어든다. */
  function meritFire(s, actor, ev) {
    if (s.pendingExtra || s.phase === 'over') return;
    for (const k in s.units) {
      const w = s.units[k];
      if (w.side !== actor.side || !w.st.meritSrc || w.st.merit < RULES.MERIT_MAX || !s.units[w.st.meritSrc] || !s.tl[w.uid]) continue;
      w.st.merit = 0;
      s.pendingExtra = String(w.uid);
      if (w.uid !== actor.uid) {
        const e = s.tl[w.uid];
        w.st.meritAV = e.av;
        e.av = 0;
        e.seq = s.hasteSeq++;
      }
      ev.push({ t: 'merit', uid: w.uid, n: 0, src: w.st.meritSrc, why: 'fire', max: RULES.MERIT_MAX });
      return;
    }
  }
  /** 최대 체력 증가(정령 폭풍)가 끝남: 늘었던 만큼 최대 체력이 줄고, 체력이 넘치면 깎인다 */
  function endVital(u, ev) {
    const n = u.st.vitalN || 0;
    u.st.vitalT = 0;
    u.st.vitalN = 0;
    u.st.vitalSrc = 0;
    if (!n) return;
    u.maxhp -= n;
    if (u.hp > u.maxhp) u.hp = u.maxhp;
    ev.push({ t: 'maxhp', uid: u.uid, amount: -n, maxhp: u.maxhp, hp: u.hp, end: true });
  }
  /** 버프를 건 인물이 쓰러짐 → 그 인물이 건 몫을 모두 지운다 */
  function dropBuffsFrom(s, giverUid, ev) {
    const src = 'u' + giverUid;
    for (const k in s.units) {
      const w = s.units[k],
        lost = [];
      for (const key of SRC_BUFFS)
        if (w.bf[key][src] || w.bf[key]["aria:"+src]) {
          delete w.bf[key]["aria:"+src];
          delete w.bf[key][src];
          syncBuff(w, key);
          lost.push(key);
        }
      if (w.st.meritSrc === giverUid) {
        w.st.merit = 0;
        w.st.meritSrc = 0;
        lost.push('merit');
      }
      if (w.st.flagSrc === +giverUid + 1 && w.st.taunt) {
        w.st.taunt = 0;
        w.st.flagSrc = 0;
        ev.push({ t: 'tauntOff', uid: w.uid });
      } // 기수가 쓰러지면 깃발도 쓰러짐
      if (w.st.encoreSrc === giverUid && w.st.encore) {
        w.st.encore = 0;
        w.st.encoreSrc = 0;
        lost.push('encore');
      }
      if (w.st.astroSrc === giverUid) {
        w.st.astro = 0;
        w.st.astroN = 0;
        w.st.astroSrc = 0;
        lost.push('astro');
      }
      if (w.st.vitalSrc === giverUid && w.st.vitalT > 0 && w.uid !== giverUid) {
        endVital(w, ev);
        lost.push('vital');
      }
      if (lost.length) ev.push({ t: 'buffLost', uid: w.uid, from: giverUid, keys: lost, st: Object.assign({}, w.st) });
    }
  }
  const isRanged = u => !!u && CHAR[u.cid].reach === 'ranged';
  function inkOf(s, sd) {
    return s.sides[sd].ink + s.sides[sd].tempInk;
  }
  function inkMax(s, sd) {
    return (
      RULES.INK_MAX +
      Math.min(2, s.sides[sd].maxBonus) +
      (s.board[sd].some(x => x != null && s.units[x] && CHAR[s.units[x].cid].trait === 'margin') ? 1 : 0)
    );
  }
  /** 잉크 얻기. 최대치를 넘으면 bank='bank' 는 다음 작가 차례로 이월, 'temp' 는 이번 차례 임시 잉크, 없으면 버림 */
  function gainInk(s, sd, n, mode) {
    const side = s.sides[sd];
    if (mode === 'temp') {
      side.tempInk += n;
      return { gained: n, banked: 0, lost: 0 };
    }
    const room = Math.max(0, inkMax(s, sd) - side.ink),
      g = Math.min(room, n),
      over = n - g;
    side.ink += g;
    if (mode === 'bank' && over > 0) side.bank += over;
    return { gained: g, banked: mode === 'bank' ? over : 0, lost: mode === 'bank' ? 0 : over };
  }
  // 포식은 보드에서만 제거한다. 생존 판정과 행동 순서는 그대로 유지한다.
  function reserved(s,side,slot){
    if(s.board[side][slot]==null&&occupant(s,side,slot)!=null)return true;
    return !!(s.hasLevi||s.hasTomb) && Object.values(s.units).some(v=>(v.inside||v.tomb) && v.side===side && cellsOf(v).includes(slot));
  }
  const vacant=(s,side,slot)=>s.board[side][slot]==null&&!reserved(s,side,slot);
  const hasRoom=(s,side)=>s.board[side].some((x,i)=>x==null&&!reserved(s,side,i));
  function swallow(s,u,t,ev){
    if(!u||!t||u.st.prey||t.inside||t.side===u.side||CHAR[t.cid].summon)return;
    if(t.linkTo!=null)unlink(s,t,ev,'swallow');
    u.st.prey=t.uid;t.inside=u.uid;
    quakeStop(s,t,ev,'swallow');
    s.board[t.side][t.slot]=null;
    ev.push({t:'swallow',uid:u.uid,prey:t.uid,hp:t.hp,maxhp:t.maxhp});
  }
  function openBelly(s,u,ev){
    const t=s.units[u.st.prey],hunter=s.units[u.inside];
    if(t){
      delete t.inside;u.st.prey=0;
      s.board[t.side][t.slot]=t.uid;
      ev.push({t:'surface',uid:t.uid,from:u.uid,hp:t.hp});
    }
    if(hunter){
      hunter.st.prey=0;hunter.st.feasts++;
      hunter.atk+=CHAR.leviathan.feastAtk;hunter.maxhp+=CHAR.leviathan.feastHp;hunter.hp+=CHAR.leviathan.feastHp;
      ev.push({t:'feast',uid:hunter.uid,n:hunter.st.feasts,hp:hunter.hp,maxhp:hunter.maxhp,atk:hunter.atk});
    }
  }
  function digest(s,u,ev){
    const v=s.units[u.st.prey];
    if(!v||s.phase==='over')return;
    const amount=holdOut(s,v,Math.min(v.hp,Math.round(v.maxhp*CHAR.leviathan.digestRate)));
    v.hp-=amount;
    if(amount>0&&v.cid==='faust'&&v.st.manuscript===3)v.st.written=0;
    ev.push({t:'digest',uid:u.uid,prey:v.uid,amount,hp:v.hp});
    if(!v.hp&&!rekindle(s,v,ev))killUnit(s,v,ev,u.uid);
  }
  function struggle(s,v,id,ev){
    const u=s.units[v.inside],basic=skillDef(v,'basic',s);
    const bite=basic.fx.find(f=>f[0]==='dmg'||f[0]==='royal');
    ev.push({t:'struggle',uid:v.uid,host:u.uid,name:basic.name});
    for(let n=0;n<(bite?.[3]||1)&&v.inside&&s.units[id]&&s.phase!=='over';n++){
      dealHit(s,v.uid,u.uid,effAtk(v)*(bite?.[2]??1),ev,{attack:true,kind:'basic',sel:'belly',hitIndex:n});
    }
    resolveFU(s,ev);
    dirgeTick(s,v,ev);v.st.windup=0;
    endTurnTimeline(s,id);
    ev.push({t:'endTurn',actor:id});
    s.current=null;if(s.phase!=='over')s.phase='ready';
  }
  function aliveUnits(s, sd) {
    return s.board[sd].filter(x => x != null).map(x => s.units[x]);
  }
  /** 소환물(해골 병사)을 뺀 진짜 인물 — 승패 판정용 */
  function realUnits(s, sd) {
    if(s.hasLevi)return Object.values(s.units).filter(v=>v.side===sd&&!CHAR[v.cid].summon);
    return aliveUnits(s, sd).filter(u => !CHAR[u.cid].summon);
  }
  function turretLimitReached(s,side){
    return Object.values(s.units).filter(m=>m.side===side && m.cid==='turret').length >= CHAR.engineer.ult.fx[0][2];
  }
  function summonsOf(s, ownerUid) {
    return Object.values(s.units).filter(u => u.owner === ownerUid);
  }
  /** 투명: 적이 대상으로 고를 수 없음. 같은 편에 투명하지 않은 인물이 하나도 없으면(혼자 남으면) 통하지 않는다. */
  function isHidden(s, u) {
    if (!u || !u.stealth) return false;
    return s.board[u.side].some(x => x != null && x !== u.uid && !s.units[x].stealth);
  }

  /* ---------------------------------------------------------------
   5. 복제 (AI 미리보기·예측용)
   --------------------------------------------------------------- */
  function clone(s) {
    const n = {
      hpMul:s.hpMul,
      rng: s.rng,
      time: s.time,
      round: s.round,
      seq: s.seq,
      nextUid: s.nextUid,
      hasteSeq: s.hasteSeq,
      first: s.first,
      sides: s.sides.map(x => ({
        ink: x.ink,
        tempInk: x.tempInk,
        hasMyth: x.hasMyth,
        specialInk: x.specialInk || 0,
        bank: x.bank,
        spring: x.spring,
        kills: x.kills,
        maxBonus: x.maxBonus,
        summoned: x.summoned,
        echo: x.echo,
        discount: x.discount,
        lastSpell: x.lastSpell,
        lastPlayed: x.lastPlayed,
        spellGrave: x.spellGrave.slice(),
        deck: x.deck.slice(),
        hand: x.hand.slice(),
        grave: x.grave.slice(),
        authorTurns: x.authorTurns,
        engrave: (x.engrave || []).slice(),
        fields: Object.assign({}, x.fields || {}),
        gravUsed: x.gravUsed,
        tombed: x.tombed,
        supper: x.supper,
        bench: x.bench.slice(),
        plan: x.plan || null,
      })),
      units: {},
      board: [s.board[0].slice(), s.board[1].slice()],
      tl: {},
      current: s.current,
      phase: s.phase,
      lead: s.lead,
      winner: s.winner,
      endReason: s.endReason,
      lastSkill: s.lastSkill,
      clouds: (s.clouds || []).map(c => Object.assign({}, c)),
      traps: s.traps.slice(),
      pulled: Object.assign({}, s.pulled),
      log: null,
      stats: null,
      hasTomb:s.hasTomb,hasLevi:s.hasLevi,hasFaust:s.hasFaust,draft:s.draft?{...s.draft}:null,
      pendingExtra: s.pendingExtra,
      evalMode: true,
      fu: s.fu ? s.fu.slice() : [],
    };
    for (const k in s.units) {
      const u = s.units[k];
      n.units[k] = { ...u, st: { ...u.st }, bf: cloneBf(u.bf) };
    }
    for (const k in s.tl) n.tl[k] = { av: s.tl[k].av, seq: s.tl[k].seq, nx: s.tl[k].nx };
    return n;
  }

  /** sd 편이 알 수 있는 판: 상대가 숨겨 둔 덫을 뺀 사본 (AI 판단 · 화면의 예상 결과) */
  function peek(s, sd) {
    const c = clone(s);
    c.traps = c.traps.filter(t => t.side !== sd);
    return c;
  }
  const blind = (s, sd) => (s.traps.some(t => t.side === sd) ? peek(s, sd) : s);

  /* ---------------------------------------------------------------
   6. 타임라인
   --------------------------------------------------------------- */
  function nextActorId(s) {
    let best = null,
      bav = Infinity,
      bseq = Infinity;
    for (const id in s.tl) {
      const e = s.tl[id];
      if (e.av < bav - 1e-9 || (Math.abs(e.av - bav) <= 1e-9 && e.seq < bseq)) {
        best = id;
        bav = e.av;
        bseq = e.seq;
      }
    }
    return best;
  }

  /** 앞으로 n번의 행동 순서 예측. 현재 행동 중인 액터는 행동을 마치고 기본값으로 돌아간다고 본다. */
  function predictTimeline(s, n) {
    n = n || 8;
    const ents = [];
    for (const id in s.tl) {
      const e = s.tl[id];
      const u = isAuthor(id) ? null : s.units[id];
      let av = e.av;
      let haste = u ? u.st.haste : 0;
      const spd0 = u ? u.spd : RULES.AUTHOR_SPEED;
      if (id === String(s.current)) {
        if (s.pendingExtra === id) {
          av = 0;
        } else {
          if (u && haste > 0) haste--; // 행동을 마치면 1 감소
          av = u?.st.windAV ?? 10000 / (u?unitSpeed(u,1):spd0);
        }
      }
      ents.push({ id, windAV:id===String(s.current)?null:u?.st.windAV, av, seq: e.seq, spd0, haste, author: !u });
    }
    const turns = { A0: s.sides[0].authorTurns, A1: s.sides[1].authorTurns },
      entOf = id => ents.find(x => x.id === id);
    const lateAuthor = id => {
      const o = id === 'A0' ? 'A1' : 'A0';
      if (turns[id] === turns[o] && entOf(o)) entOf(id).seq = entOf(o).seq - 0.5;
    };
    if (s.current && isAuthor(s.current) && entOf(s.current)) lateAuthor(String(s.current)); // 지금 차례인 작가가 이번 라운드 두 번째면 다음 라운드 먼저
    const out = [],
      count = {},
      cl = (s.clouds || []).map(c => ({ side: c.side, av: c.av }));
    let seq = s.seq + 1;
    for (let k = 0; k < n && ents.length; k++) {
      let b = ents[0];
      for (const e of ents) if (e.av < b.av - 1e-9 || (Math.abs(e.av - b.av) <= 1e-9 && e.seq < b.seq)) b = e;
      const dt = b.av;
      for (const e of ents) e.av -= dt;
      count[b.id] = (count[b.id] || 0) + 1;
      let bolt = 0;
      if (cl.length) {
        for (const c of cl) c.av -= dt;
        if (!b.author) {
          const sd = s.units[b.id].side;
          for (let i = cl.length - 1; i >= 0; i--)
            if (cl[i].side !== sd && cl[i].av <= 1e-6) {
              cl.splice(i, 1);
              bolt++;
            }
        }
      }
      out.push({ id: b.id, k: count[b.id], key: b.id + '#' + count[b.id], bolt });
      if (!b.author && b.haste > 0) b.haste--;
      b.av = b.windAV ?? 10000 / (b.author?b.spd0:unitSpeed(s.units[b.id],count[b.id]+(b.id===String(s.current)?1:0)));
      b.windAV=null;
      b.seq = seq++;
      if (b.author) {
        turns[b.id]++;
        lateAuthor(b.id);
      }
    }
    return out;
  }

  /** 마디(모차르트): 행동 순서 줄에서 사이에 side 편 차례가 끼지 않고 이어진 적들. 순서가 없는 적은 혼자다 */
  function barOf(s, side, uid) {
    const foe = id => (isAuthor(id) ? authorSide(id) : s.units[id].side) !== side,
      L = predictTimeline(s, 16).map(e => e.id);
    let a = L.indexOf(String(uid)),
      b = a;
    if (a < 0) return [uid];
    while (a > 0 && foe(L[a - 1])) a--;
    while (b < L.length - 1 && foe(L[b + 1])) b++;
    return [...new Set(L.slice(a, b + 1))].filter(id => !isAuthor(id)).map(id => s.units[id].uid);
  }

  /** 다음 액터에게 차례를 넘긴다. 시작 처리(작가: 뽑기·잉크, 인물: 방어막 해제)까지 한다. */
  // 미완성 원고. 선택이 끼어들면 현재 차례를 잠시 보존한다. 선택에는 행동 값, 잉크, 버프를 쓰지 않는다.
  const endings=[null,
    {name:'학살극',get need(){return CHAR.faust.victims},get goal(){return '서로 다른 적 '+this.need+'명 공격'},get effect(){return CHAR.faust.acts[1].text}},
    {name:'비극',get need(){return CHAR.faust.deaths},get goal(){return '아군 또는 적 인물 '+this.need+'명 사망'},get effect(){return CHAR.faust.acts[2].text}},
    {name:'독백',get need(){return CHAR.faust.unhurt},get goal(){return '피해 없이 '+this.need+'번 행동'},get effect(){return CHAR.faust.acts[3].text}}
  ];
  function writeEnding(u,k){
    u.st.manuscript=k;u.st.written=0;u.st.readers='';u.st.editing=0;
  }
  function draftOptions(s){
    const u=s.units[s.current];
    return [1,2,3].filter(i=>i!==u.st.lastEnding).map(ending=>({type:'draft',ending}));
  }
  function offerDraft(s){
    if(s.phase==='over'||s.draft||!s.hasFaust)return;
    for(const id in s.units){
      const u=s.units[id];
      if(u.cid==='faust'&&!u.inside&&(!u.st.manuscript||u.st.editing)){
        s.draft={actor:s.current,phase:s.phase};
        s.current=id;s.phase='unit';return;
      }
    }
  }
  function selectDraft(s,a){
    const u=s.units[s.current],resume=s.draft;
    if(!resume||a.type!=='draft'||!draftOptions(s).some(x=>x.ending===a.ending))throw Error('선택할 수 없는 결말');
    const kept=a.ending===u.st.manuscript;
    if(!kept)writeEnding(u,a.ending);
    u.st.editing=0;
    s.draft=null;s.current=resume.actor;s.phase=resume.phase;
    offerDraft(s);
    return [{t:'scriptChoice',uid:u.uid,ending:a.ending,kept}];
  }
  function completeScript(s,u,ev,preferred,forced,context){
    const k=u.st.manuscript;
    if(!k||s.phase==='over')return;
    const foes=s.board[1-u.side].map(id=>s.units[id]).filter(Boolean).sort((a,b)=>a.hp-b.hp||a.slot-b.slot);
    const lowest=foes.find(x=>!CHAR[x.cid].summon)||foes[0];
    if(!lowest)return;
    const chosen=k===3&&foes.find(x=>x.uid===preferred)||lowest;
    u.st.lastEnding=k;writeEnding(u,0);
    ev.push({t:'scriptFinale',uid:u.uid,ending:k,forced,target:chosen.uid});
    const ctx={self:u.uid,target:{uid:chosen.uid},kind:forced?'ult':'script',bonus:context?.bonus||0,
      mul:context?.mul||1,reach:'ranged',volley:0,splash:k===2,critBonus:context?.critBonus||0};
    applyFx(s,u.side,CHAR.faust.acts[k].fx[0],ctx,ev);
    if(!forced){resolveFU(s,ev);ev.push({t:'scriptEnd',uid:u.uid});}
  }
  function finishScripts(s,ev){
    if(!s.hasFaust||s.phase==='over')return ev;
    const action=ev.find(e=>e.t==='action'&&e.cid==='faust');
    const actor=action&&s.units[action.uid];
    if(actor&&action.kind!=='ult'){
      const st=actor.st;
      if(st.manuscript===3 && !ev.some(e=>e.t==='hit'&&e.uid===actor.uid&&e.hpLoss>0))st.written++;
      if(action.kind==='skill')st.editing=1;
    }
    // 한 행동에서 여러 명이 쓰러져도 각 원고는 한 번만 완성된다.
    while(s.phase!=='over'){
      const ready=Object.values(s.units).find(x=>x.cid==='faust'&&!x.inside&&x.st.manuscript&&s.board[1-x.side].some(Boolean)&&x.st.written>=endings[x.st.manuscript].need);
      if(!ready)break;
      completeScript(s,ready,ev,action?.target?.uid,false);
    }
    if(s.phase==='unit'&&!s.units[s.current]){s.current=null;s.phase='ready';}
    offerDraft(s);return ev;
  }
  /** 한 번의 행동이 시작될 때: 꿈 · 영생 · 업보는 '공격 한 번'을 통째로 센다 */
  function freshAct(s) {
    for (const k in s.units) {
      const u = s.units[k];
      if (u.st.dreamed) u.st.dreamed = 0;
      if (u.st.deathless) u.st.deathless = 0;
      if (u.st.kTag) u.st.kTag = 0;
    }
  }
  function advance(s){
    offerDraft(s);
    if(s.draft)return [];
    freshAct(s);
    return finishScripts(s,advanceTimeline(s));
  }
  function act(s,a){
    if(s.draft)return selectDraft(s,a);
    freshAct(s);
    const ev = actCore(s,a);
    skipEmptyBoard(s, ev);
    return finishScripts(s,ev);
  }
  /** 레비아탄이 마지막 적까지 삼켜 칠 상대도 쓸 기술도 없으면 차례를 넘긴다 */
  function skipEmptyBoard(s, ev) {
    const u = s.hasLevi && s.phase === 'unit' && s.units[s.current];
    if (!u || s.board[1 - u.side].some(Boolean) || legalActions(s).length) return;
    endTurnTimeline(s, s.current);
    ev.push({ t: 'endTurn', actor: s.current });
    s.current = null;
    s.phase = 'ready';
  }
  function advanceTimeline(s) {
    const ev = [];
    if (s.phase === 'over') return ev;
    s.current = null;
    const id = nextActorId(s);
    const dt = s.tl[id].av;
    if (dt > 0) {
      for (const k in s.tl) s.tl[k].av -= dt;
      for (const c of s.clouds || []) c.av -= dt;
      s.time += dt;
    }
    s.tl[id].av = 0;
    if (isAuthor(id)) {
      const sd = authorSide(id);
      // 선공 교대: 두 작가의 차례 수가 같을 때 움직이는 작가가 이번 라운드를 연다 (라운드마다 번갈아 먼저 움직임)
      if (s.sides[sd].authorTurns === s.sides[1 - sd].authorTurns) {
        if (s.round >= RULES.MAX_ROUNDS) {
          finishByRounds(s, ev);
          return ev;
        }
        s.round++;
        s.lead = sd;
        ev.push({ t: 'round', round: s.round, lead: sd, climax: climaxMul(s) > 1 ? Math.round((climaxMul(s) - 1) * 100) : 0 });
      }
      s.current = id;
      s.phase = 'author';
      s.pulled = {};
      const side = s.sides[sd];
      side.authorTurns++;
      side.tempInk = 0;
      ev.push({ t: 'turn', actor: id, side: sd, author: true });
      drawCard(s, sd, ev);
      const before = side.ink;
      gainInk(s, sd, RULES.INK_TURN);
      ev.push({ t: 'ink', side: sd, ink: side.ink, delta: side.ink - before });
      if (side.spring > 0) {
        side.spring--;
        const b2 = side.ink;
        gainInk(s, sd, 1);
        ev.push({ t: 'springTick', side: sd, ink: side.ink, delta: side.ink - b2, left: side.spring });
      }
      if (side.bank > 0) {
        side.tempInk += side.bank;
        ev.push({ t: 'bankIn', side: sd, n: side.bank, temp: side.tempInk });
        side.bank = 0;
      }
      // 홀로 남은 인물: 내 필드의 인물(소환물 제외)이 1명뿐이면 작가 차례마다 잉크 +1 더
      if (RULES.LAST_ONE_INK && realUnits(s, sd).length === 1) {
        const b3 = side.ink;
        gainInk(s, sd, RULES.LAST_ONE_INK);
        ev.push({ t: 'lastOne', side: sd, ink: side.ink, delta: side.ink - b3 });
      }
      fieldAuthorTurn(s, sd, ev);
    } else {
      const u = s.units[id];
      s.current = id;
      s.phase = 'unit';
      u.st.purse = Math.min(6, (u.st.purse ?? 6) + CHAR.cutpurse.skill.refill);
      const extra = s.pendingExtra === id;
      if (extra) s.pendingExtra = null;
      ev.push({ t: 'turn', actor: id, side: u.side, author: false, uid: u.uid, extra });
      if(u.inside){delete s.tl[id].nx;struggle(s,u,id,ev);return ev;}
      if(u.tomb)return tombDay(s,u,id,ev);
      // 재행동(닌자): 재행동으로 받은 차례가 아닌 평소 차례가 오면 게이지가 다시 3칸
      if (CHAR[u.cid].trait === 'reaper' && !extra && (u.st.chain !== RULES.CHAIN_BASE || u.st.chainMax !== RULES.CHAIN_BASE)) {
        u.st.chain = u.st.chainMax = RULES.CHAIN_BASE;
        ev.push({ t: 'chain', uid: u.uid, n: u.st.chain, max: u.st.chainMax, why: 'reset' });
      }
      // 덤 행동: 한 번 더 행동·재행동(pendingExtra) 또는 「바로 다음에 행동」으로 끌려온 차례 (음악가 진군가·가속)
      const bonusTurn = extra || !!s.tl[id].nx;
      if(u.st.spore)u.st.skipGrowth=bonusTurn;
      if(u.cid==='toto')u.st.skipTrain=bonusTurn;
      delete s.tl[id].nx;
      // 별의 가호: 걸린 뒤 처음 맞는 제 차례는 그대로, 제 차례가 한 번 더 오면 별과 함께 사라짐 (덤 행동은 세지 않음)
      if (!bonusTurn && u.st.astro > 0) {
        if (u.st.astroArm) {
          u.st.astro = 0;
          u.st.astroN = 0;
          u.st.astroSrc = 0;
          u.st.astroArm = 0;
          ev.push({ t: 'astro', uid: u.uid, n: 0, left: 0, why: 'end' });
        } else u.st.astroArm = 1;
      }
      if (u.st.vigN) {
        u.st.vigN = 0;
        u.st.vigKey = null;
        ev.push({ t: 'vigil', uid: u.uid, n: 0 });
      } // 경계: 제 차례가 오면 다시 0
      if (u.st.evoKey) u.st.evoKey = null;
      if (u.shield > 0) {
        ev.push({ t: 'shieldOff', uid: u.uid, amount: u.shield });
        u.shield = 0;
      }
      if (u.guard) {
        u.guard = false;
        ev.push({ t: 'guardOff', uid: u.uid });
      }
      if (u.st.stand) {
        u.st.stand = 0;
        ev.push({ t: 'standOff', uid: u.uid, side: u.side });
      } // 필사즉생은 이순신의 다음 차례까지
      if (u.deflect) {
        u.deflect = false;
        ev.push({ t: 'deflectOff', uid: u.uid });
      }
      if (u.st.taunt && !(u.st.flagSrc && s.units[u.st.flagSrc - 1] && u.st.flagSrc - 1 !== u.uid)) {
        u.st.taunt = 0;
        u.st.flagSrc = 0;
        ev.push({ t: 'tauntOff', uid: u.uid });
      } // 깃발은 기수의 다음 차례까지
      for (const k in s.units) {
        const w = s.units[k];
        if (w !== u && w.st.taunt && w.st.flagSrc === u.uid + 1) {
          w.st.taunt = 0;
          w.st.flagSrc = 0;
          ev.push({ t: 'tauntOff', uid: w.uid });
        }
      } // 기수 차례: 꽂아 둔 깃발을 거둠
      if (CHAR[u.cid].trait === 'stealth' && !u.stealth) {
        u.stealth = true;
        ev.push({ t: 'stealth', uid: u.uid, on: true });
      }
      if (s.clouds && s.clouds.length && boltStrike(s, u, ev)) {
        ev.push({ t: 'endTurn', actor: id });
        s.current = null;
        if (s.phase !== 'over') s.phase = 'ready';
        return ev;
      }
      if (u.st.lift && fallDown(s, u, ev)) {
        ev.push({ t: 'endTurn', actor: id });
        s.current = null;
        if (s.phase !== 'over') s.phase = 'ready';
        return ev;
      }
      if (fieldOn(s, u.side, 'blaze')) {
        // 불길 필드: 자기 차례가 올 때마다 피해
        dealHit(s, null, u.uid, RULES.FIELD.BLAZE_DMG, ev, { attack: false, kind: 'blaze', aoe: true });
        resolveFU(s, ev);
        if (!s.units[id]) {
          ev.push({ t: 'endTurn', actor: id });
          s.current = null;
          if (s.phase !== 'over') s.phase = 'ready';
          return ev;
        }
      }
      if (u.st.flame) {
        dealHit(s,null,u.uid,CHAR.kael.flameDmg,ev,{attack:false,kind:'flame',exact:true,noMark:true,noClimax:true});
        resolveFU(s,ev);
        if(!s.units[id]){
          ev.push({t:'endTurn',actor:id});
          s.current=null;
          if(s.phase!=='over')s.phase='ready';
          return ev;
        }
      }
      if (u.st.burn > 0) {
        u.st.burn--;
        growSpore(s,u,ev,dealHit(s, null, u.uid, RULES.BURN_DMG, ev, { attack: false, kind: 'burn' }));
        resolveFU(s, ev);
        if (!s.units[id]) {
          ev.push({ t: 'endTurn', actor: id });
          s.current = null;
          if (s.phase !== 'over') s.phase = 'ready';
          return ev;
        }
      }
      if (u.st.poison > 0) {
        // 독: 쌓인 만큼 피해 후 1 감소
        const n = u.st.poison;
        u.st.poison--;
        growSpore(s,u,ev,dealHit(s, null, u.uid, n, ev, { attack: false, kind: 'poison' }));
        resolveFU(s, ev);
        if (!s.units[id]) {
          ev.push({ t: 'endTurn', actor: id });
          s.current = null;
          if (s.phase !== 'over') s.phase = 'ready';
          return ev;
        }
      }
      if(!bonusTurn&&u.cid==='ruben'&&u.st.printCard){
        printPage(s,u,ev,false);resolveFU(s,ev);
        if(s.phase==='over'||!s.units[id]){s.current=null;if(s.phase!=='over')s.phase='ready';return ev;}
      }
      if (CHAR[u.cid].trait === 'eureka' && !u.st.frozen && !u.st.snare && !u.st.stun && !u.st.press) buoyLift(s, u, ev);
      // 다운: 이미 뒤로 밀려났으므로, 차례가 오면 일어나 실드를 채우고 그대로 행동한다
      if (u.st.broken > 0 && u.st.press > 0) {
        // 짓누르기: 이번 차례에는 일어나지 못한다 (얼어 있었으면 얼음만 풀림)
        u.st.press = 0;
        ev.push({ t: 'pressHold', uid: u.uid });
        if (u.st.frozen > 0) {
          u.st.frozen = 0;
          ev.push({ t: 'thaw', uid: u.uid, quiet: true });
        }
        if (u.st.snare > 0) {
          u.st.snare = 0;
          ev.push({ t: 'snareOff', uid: u.uid, quiet: true });
        }
        if (u.st.stun > 0) {
          u.st.stun = 0;
          ev.push({ t: 'stunOff', uid: u.uid, quiet: true });
        }
        tickWard(u, ev);
        bombTick(s, u, ev);
        if (s.units[id]) endTurnTimeline(s, id);
        ev.push({ t: 'endTurn', actor: id });
        s.current = null;
        if (s.phase !== 'over') s.phase = 'ready';
        return ev;
      }
      const held = u.st.frozen > 0 || u.st.snare > 0 || u.st.stun > 0;
      if (u.st.broken > 0 && !held) {
        u.st.broken = 0;
        u.tough = u.toughMax;
        ev.push({ t: 'recover', uid: u.uid, tough: u.tough, act: true });
      }
      if (held) {
        // 빙결·덫·기절: 풀리며 이번 차례는 넘긴다 (다운이 겹쳐 있었으면 함께 일어남)
        if (u.st.broken > 0) {
          u.st.broken = 0;
          u.tough = u.toughMax;
          ev.push({ t: 'recover', uid: u.uid, tough: u.tough });
        }
        if (u.st.frozen > 0) {
          u.st.frozen = 0;
          ev.push({ t: 'thaw', uid: u.uid });
        }
        if (u.st.snare > 0) {
          u.st.snare = 0;
          ev.push({ t: 'snareOff', uid: u.uid });
        }
        if (u.st.stun > 0) {
          u.st.stun = 0;
          ev.push({ t: 'stunOff', uid: u.uid });
        }
        tickWard(u, ev);
        bombTick(s, u, ev);
        if (s.units[id]) endTurnTimeline(s, id);
        ev.push({ t: 'endTurn', actor: id });
        s.current = null;
        if (s.phase !== 'over') s.phase = 'ready';
      } else if (u.st.quake) quakeFall(s, u, ev); // 천지가 무너지다: 준비한 공격이 떨어진다
      else if (u.st.puppet > 0)
        puppetAct(s, u, ev); // 꼭두각시: 원래 행동 대신 자기 편을 공격
      else if (CHAR[u.cid].auto) autoAct(s, u, ev);
      else skipEmptyBoard(s, ev);
    }
    return ev;
  }

  /** 필드: 작가 차례 — 숲 회복, 그다음 이 편 필드의 남은 라운드를 1 줄인다 */
  function fieldAuthorTurn(s, sd, ev) {
    const F = s.sides[sd].fields || (s.sides[sd].fields = {});
    if (F.forest > 0) {
      const list = [];
      for (const u of aliveUnits(s, sd)) {
        if (CHAR[u.cid].noHeal || CHAR[u.cid].passive) continue;
        const amt = Math.min(Math.round(RULES.FIELD.FOREST_HEAL / climaxMul(s)), u.maxhp - u.hp);
        u.hp += amt;
        list.push({ uid: u.uid, amount: amt, hp: u.hp });
      }
      ev.push({ t: 'forestHeal', side: sd, list });
    }
    for (const k of Object.keys(F)) {
      if (F[k] >= STAGE_FIELD) continue;
      F[k]--;
      if (F[k] <= 0) {
        delete F[k];
        ev.push({ t: 'fieldOff', side: sd, key: k, why: 'time' });
      } else ev.push({ t: 'fieldTick', side: sd, key: k, n: F[k] });
    }
  }
  /** 필드: 인물이 행동을 마친 뒤 — 낙뢰(확률 피해) · 눈보라(서리 1) */
  function fieldAfterAct(s, u, ev) {
    if (!u || !s.units[u.uid] || s.phase === 'over') return;
    if (fieldOn(s, u.side, 'storm')) {
      if (s.evalMode) {
        // 예측용 사본에서는 운을 미리 보지 않고 기대값만큼
        dealHit(s, null, u.uid, Math.round(RULES.FIELD.STORM_DMG * RULES.FIELD.STORM_P), ev, {
          attack: false,
          kind: 'storm',
          aoe: true,
          noClimax: true,
        });
      } else if (rngNext(s) < RULES.FIELD.STORM_P) {
        ev.push({ t: 'stormStrike', uid: u.uid, side: u.side });
        dealHit(s, null, u.uid, RULES.FIELD.STORM_DMG, ev, { attack: false, kind: 'storm', aoe: true });
      }
      resolveFU(s, ev);
    }
    if (s.units[u.uid] && fieldOn(s, u.side, 'blizzard') && s.phase !== 'over') {
      ev.push({ t: 'blizzardChill', uid: u.uid, side: u.side });
      dealHit(s, null, u.uid, RULES.FIELD.CHILL_DMG, ev, { attack: false, kind: 'chill', aoe: true });
      if (s.units[u.uid]) addFrost(s, u, 1, ev);
      resolveFU(s, ev);
    }
  }
  /** AI의 안개: 안개 낀 편의 인물을 노리는 행동은 절반 확률로 같은 종류의 다른 대상으로 바뀐다 (누가 어디 있는지 모르므로) */
  function fogPick(s, a, rand) {
    if (!a || !a.target || a.target.uid == null || !s.units[a.target.uid]) return a;
    const me = s.phase === 'author' ? authorSide(s.current) : s.units[s.current] ? s.units[s.current].side : -1;
    const tside = s.units[a.target.uid].side;
    if (tside === me || !fieldOn(s, tside, 'fog')) return a;
    if ((rand || Math.random)() >= 0.5) return a;
    const alts = legalActions(s).filter(
      b =>
        b.type === a.type &&
        b.kind === a.kind &&
        b.hand === a.hand &&
        b.target &&
        b.target.uid != null &&
        s.units[b.target.uid] &&
        s.units[b.target.uid].side === tside &&
        b.target.ammo === a.target.ammo && b.target.uid2 == a.target.uid2,
    );
    return alts.length ? alts[Math.floor((rand || Math.random)() * alts.length)] : a;
  }
  /** 소환물의 자동 행동: 닿는 적 중 체력이 가장 낮은 적을 기본기로 공격 (잉크·게이지 변화 없음) */
  function autoAct(s, u, ev) {
    const id = String(u.uid),
      d = CHAR[u.cid].basic;
    const reach = d.tgt === 'enemyAny' ? 'ranged' : unitReach(u);
    const tg = enemyTargets(s, u.side, reach)
      .map(x => s.units[x])
      .sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
    ev.push({
      t: 'action',
      uid: u.uid,
      side: u.side,
      kind: 'basic',
      name: d.name,
      cid: u.cid,
      target: tg ? { uid: tg.uid } : {},
      reps: 1,
      used: {},
      ink: s.sides[u.side].ink,
      inkDelta: 0,
      ult: u.ult,
      auto: true,
    });
    if (tg) {
      const ctx = { self: u.uid, target: { uid: tg.uid }, bonus: RULES.WARCRY * u.st.warcry_n, kind: 'basic', reach, retarget: false };
      if (u.st.warcry_n > 0) tickBuff(u, 'warcry');
      for (const f of d.fx) {
        if (s.phase === 'over' || !s.units[u.uid]) break;
        applyFx(s, u.side, f, ctx, ev);
      }
      resolveFU(s, ev);
    }
    if (s.units[u.uid]) afterSimpleAct(s, u, ev);
    if ((u.cid === 'pawn' || (u.cid === 'whiteknight' && tg)) && s.units[u.uid] && s.phase !== 'over') marchPiece(s, u, ev);
    ev.push({ t: 'endTurn', actor: id });
    s.current = null;
    if (s.phase !== 'over') s.phase = 'ready';
  }
  // 자동 행동에서만 승급한다. 체크메이트 지원, 빙결, 덫은 세지 않는다.
  function marchPiece(s, u, ev) {
    const knight = u.cid === 'whiteknight';
    const max = knight ? CHAR.alice.skill.crown : CHAR.alice.skill.march;
    ev.push({ t: 'march', uid: u.uid, n: ++u.st.march, max });
    if (u.st.march < max) return;
    if (u.linkTo != null) unlink(s, u, ev, 'promote');
    removeUnit(s, u);
    const cid = !knight ? 'whiteknight' : rngNext(s) < .5 ? 'whitebishop' : 'whiterook';
    const k = spawnUnit(s, u.side, cid, u.slot, 'raise');
    k.owner = u.owner;
    ev.push({ t: 'promote', uid: k.uid, from: u.uid, side: k.side, slot: k.slot, cid: k.cid, hp: k.hp });
  }
  /** 거인왕 「천지가 무너지다」: 준비한 뒤 맞은 차례에, 골라 둔 네 칸에 서 있는 적들을 친다. 이 차례는 이 공격으로 끝난다 */
  function quakeFall(s, u, ev) {
    const cells = u.st.quake, foe = 1 - u.side, d = CHAR[u.cid].ult, used = {}, ev0 = ev.length;
    u.st.quake = '';
    let raw = effAtk(u) * d.fx[0][1];
    if (u.st.warcry_n > 0) {
      raw += RULES.WARCRY * u.st.warcry_n;
      used.warcry = u.st.warcry_n;
      tickBuff(u, 'warcry');
    }
    ev.push({ t: 'action', uid: u.uid, side: u.side, kind: 'ult', name: d.name, cid: u.cid, target: { cells }, reps: 1, used,
      ink: s.sides[u.side].ink, inkDelta: 0, ult: u.ult, auto: true, quake: true });
    const hit = new Map();
    for (const c of cells) {
      const id = occupant(s, foe, +c);
      if (id != null) hit.set(id, (hit.get(id) || 0) + 1);
    }
    for (const [id, n] of hit) {
      if (s.phase === 'over' || !s.units[u.uid]) break;
      if (s.units[id]) dealHit(s, u.uid, id, raw, ev, { attack: true, kind: 'ult', sel: 'quake', aoe: true, cells: n });
    }
    debuffFlowers(s, u.side, ev0, ev);
    resolveFU(s, ev);
    fieldAfterAct(s, u, ev);
    resolveOmen(s, u, 'ult', ev);
    finishUnit(s, u, { kind: 'ult' }, ev, {}, true, used, { fresh: {} }, false);
  }
  /** 준비하던 공격이 흩어진다 (약점 격파 · 포식) */
  function quakeStop(s, u, ev, why) {
    if (!u.st.quake) return;
    const cells = u.st.quake;
    u.st.quake = '';
    ev.push({ t: 'quakeOff', uid: u.uid, side: u.side, cells, why });
  }
  /** 기술을 고르지 않는 행동(소환물 자동 공격·꼭두각시)을 마친 뒤의 정리 */
  function dirgeTick(s,u,ev){
    if(s.phase!=='over' && s.units[u.uid] && u.st.dirge && CHAR.mortis.dirgeDmg)
      growSpore(s,u,ev,dealHit(s,null,u.uid,u.st.dirge*CHAR.mortis.dirgeDmg,ev,{attack:false,kind:'dirge',exact:true,noMark:true,noClimax:true}));
  }
  function afterSimpleAct(s, u, ev) {
    const id = String(u.uid);
    fieldAfterAct(s, u, ev);
    bombTick(s, u, ev);
    dirgeTick(s,u,ev);u.st.windup=0;
    if(u.st.dragon && s.units[id])ev.push({t:'kaelForm',uid:u.uid,n:--u.st.dragon});
    if (!s.units[u.uid]) return;
    tickWard(u, ev);
    if (u.st.aim) u.st.aim = 0;
    for (const k of ['weaken', 'corrode', 'haste', 'bounty']) if (u.st[k] > 0) u.st[k]--;
    if (u.st.xweak > 0 && !--u.st.xweak) u.xwEl = null;
    for (const k of ['empower', 'focus', 'fervor', 'brkup', 'pierce', 'atkup']) tickBuff(u, k);
    tickLink(s, u, ev);
    endTurnTimeline(s, id);
  }
  /** 꼭두각시(인형술사): 차례가 오면 원래 행동 대신, 인형술사가 고른 자기 편 인물을 공격력 100%로 친다 (그 인물이 없으면 체력이 가장 낮은 다른 아군) */
  function puppetAct(s, u, ev) {
    const id = String(u.uid);
    u.st.puppet = 0;
    let tg = u.puppetT != null ? s.units[u.puppetT] : null;
    u.puppetT = null;
    if (!tg || tg.side !== u.side || tg.uid === u.uid)
      tg =
        aliveUnits(s, u.side)
          .filter(x => x.uid !== u.uid && !CHAR[x.cid].passive)
          .sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0] || null;
    ev.push({ t: 'puppetAct', uid: u.uid, side: u.side, target: tg ? tg.uid : null });
    if (tg) {
      dealHit(s, u.uid, tg.uid, effAtk(u), ev, { attack: true, kind: 'puppet', sel: 'T' });
      resolveFU(s, ev);
    }
    if (s.units[u.uid]) afterSimpleAct(s, u, ev);
    ev.push({ t: 'endTurn', actor: id });
    s.current = null;
    if (s.phase !== 'over') s.phase = 'ready';
  }
  /** 시한폭탄: 폭탄을 단 인물의 차례가 끝나면 터진다 — 그 인물 18, 상하좌우 한 칸 9 */
  function bombTick(s, u, ev) {
    if (!u || !s.units[u.uid] || !u.st.bomb || s.phase === 'over') return;
    u.st.bomb = 0;
    const near = neighbors(s, u.side, u.slot);
    ev.push({ t: 'bombBoom', uid: u.uid, near: near.slice() });
    dealHit(s, null, u.uid, RULES.BOMB_DMG, ev, { attack: false, kind: 'bomb' });
    for (const x of near) if (s.units[x] && s.phase !== 'over') dealHit(s, null, x, RULES.BOMB_NEAR, ev, { attack: false, kind: 'bomb', aoe: true });
    resolveFU(s, ev);
    if (!s.units[u.uid] && s.pendingExtra === String(u.uid)) s.pendingExtra = null;
  }
  /** 축복 방어막: 그 인물이 행동(차례)을 마칠 때마다 지속 1 감소, 0이 되면 사라진다 */
  function tickWard(u, ev) {
    if (!(u.st.wardT > 0)) return;
    if (--u.st.wardT <= 0) {
      u.st.wardT = 0;
      if (u.ward > 0) ev.push({ t: 'wardOff', uid: u.uid, why: 'time' });
      u.ward = 0;
    } else if (u.ward > 0) ev.push({ t: 'wardTick', uid: u.uid, n: u.st.wardT, ward: u.ward });
  }
  /** 궁극기 게이지를 자기만의 자원으로 쓰는 인물: 검성 꽃잎 · 예언가 점괘 — 맞거나 마법으로는 차지 않는다 */
  const OWN_ULT = { petal: true, oracle: true };
  /** 특성 추가 공격(검무사 연무 · 흡혈귀 피의 갈증)을 줄 세워 둔 순서대로 처리한다. 추가 공격이 또 추가 공격을 부를 수 있다. */
  function changeCoins(s, u, delta, ev, from) {
    if (!delta) return;
    const old = u.st.coins || 0;
    u.st.coins = Math.max(0, old + delta);
    ev.push({t:'coins', uid:u.uid, n:u.st.coins, delta:u.st.coins-old, from});
    for (let n = Math.floor(old/CHAR.cutpurse.coinStep)+1; n*CHAR.cutpurse.coinStep <= u.st.coins; n++) queueFU(s, u.uid, 'coins', from);
  }

  // 한 행동에서 같은 공격자의 연타·광역은 한 번. 합동 공격은 참여자별로 계산.
  function collectCoins(s, attacker, kind, ev) {
    if (ev.some(e => e.t === 'hit' && e.src === attacker.uid && e.kind === kind)) return;
    for (const id of s.board[attacker.side]) {
      const w = id != null && s.units[id];
      if (w && w !== attacker && CHAR[w.cid].trait === 'coins') changeCoins(s, w, CHAR.cutpurse.coinGain, ev, attacker.uid);
    }
  }
  function popBubble(u, src, kind, ev, extra = {}) {
    u.st.bubble = 0;
    const hit = {t:'hit', uid:u.uid, src, kind, bubble:true, dmg:0, hpLoss:0, absorbed:0,
      hp:u.hp, shield:u.shield, ward:u.ward, tough:u.tough, toughLoss:0, ult:u.ult, ...extra};
    ev.push(hit);
    return hit;
  }
  function queueFU(s, uid, kind, by) {
    if (!s.fu) s.fu = [];
    s.fu.push({ uid, kind, by });
  }
  function resolveFU(s, ev) {
    let guard = 0;
    while (s.fu && s.fu.length && s.phase !== 'over' && guard++ < 60) {
      const q = s.fu.shift(),
        u = s.units[q.uid];
      if (!u) continue;
      if (q.kind === 'thirst') u.st.thirstQ = 0;
      if (q.kind === 'salvo') u.st.salvoQ = 0;
      if(u.inside)continue;
      if (u.st.broken > 0 || u.st.frozen > 0 || u.st.stun > 0) {
        ev.push({ t: 'fuBlocked', uid: u.uid, kind: q.kind });
        continue;
      } // 다운·빙결·기절 중에는 터지지 않음 (갈증·포탄은 가득 찬 채 남음)
      const fsel = FU_SEL[q.kind] || 'reach3';
      const tg = q.kind==='inferno' ? q.targets.filter(id=>s.units[id]&&!s.units[id].inside) :
        select(s, u.side, fsel, { self: u.uid });
      if (!tg.length) continue;
      u.st.kTag = 0;
      ev.push({ t: 'followUp', uid: u.uid, kind: q.kind, by: q.by, targets: tg.slice(), n: q.kind === 'proof' ? u.st.insight : undefined });
      if (s.stats) {
        s.stats.fu = s.stats.fu || {};
        s.stats.fu[q.kind] = (s.stats.fu[q.kind] || 0) + 1;
      }
      if (q.kind === 'thirst') u.st.thirst = 0;
      if (q.kind === 'salvo') {
        u.st.salvo = 0;
        ev.push({ t: 'salvo', uid: u.uid, n: 0, why: 'fire' });
      }
      if (q.kind === 'canvas') openCanvas(s, u, tg, ev);
      else if (q.kind === 'gravity') openGravity(s, u, tg, ev);
      else if (q.kind === 'proof') proofHits(s, u, tg, ev);
      else
      for (const t of tg) {
        if (s.phase === 'over' || !s.units[u.uid]) break;
        if (!s.units[t]) continue;
        dealHit(s, u.uid, t, effAtk(u) * RULES.FU_MUL[q.kind], ev, {
          attack: true,
          kind: 'follow',
          sel: q.kind==='inferno'?'adjacent':fsel,
          aoe: q.kind !== 'coins',
          fu: q.kind,
          breakBonus: FU_BRK[q.kind],
        });
      }
      if (s.units[u.uid] && !OWN_ULT[CHAR[u.cid].trait]) u.ult = Math.min(ultMaxOf(u), u.ult + (q.kind === 'combo' ? 5 : 10));
      ev.push({
        t: 'followDone',
        uid: u.uid,
        kind: q.kind,
        ult: s.units[u.uid] ? u.ult : 0,
        thirst: s.units[u.uid] ? u.st.thirst : 0,
        salvo: s.units[u.uid] ? u.st.salvo : 0,
      });
    }
    if (s.fu) s.fu.length = 0;
  }
  /** 번개 구슬: 이 자리를 지난 번개 구슬이 있으면 차례를 맞은 적에게 한꺼번에 떨어진다. 쓰러졌으면 true */
  function boltStrike(s, u, ev) {
    const hit = s.clouds.filter(c => c.side !== u.side && c.av <= 1e-6);
    if (!hit.length) return false;
    s.clouds = s.clouds.filter(c => !hit.includes(c));
    const n = hit.length;
    ev.push({ t: 'bolt', uid: u.uid, n, src: hit[0].src });
    dealHit(
      s,
      s.units[hit[0].src] ? hit[0].src : null,
      u.uid,
      hit.reduce((a, c) => a + c.atk, 0) * RULES.BOLT_MUL * (1 + RULES.BOLT_STEP * (n - 1)),
      ev,
      { attack: false, kind: 'bolt' },
    );
    resolveFU(s, ev);
    return !s.units[u.uid];
  }
  /** AI: 심어 둔 번개 구슬의 값어치 — 지금 순서대로라면 누가 맞는지 보고 잰다 */
  function cloudValue(s, sd) {
    const C = (s.clouds || []).filter(c => c.side === sd);
    if (!C.length) return 0;
    const F = s.board[1 - sd]
      .filter(x => x != null && s.tl[x] && x !== s.current)
      .map(x => ({ u: s.units[x], av: s.tl[x].av }))
      .sort((a, b) => a.av - b.av);
    if (!F.length) return 0;
    const by = new Map();
    for (const c of C) {
      const f = F.find(x => x.av >= c.av - 1e-6) || F[0];
      const g = by.get(f) || { n: 0, a: 0 };
      g.n++;
      g.a += c.atk;
      by.set(f, g);
    }
    let v = 0;
    by.forEach((g, f) => {
      const d = g.a * RULES.BOLT_MUL * (1 + RULES.BOLT_STEP * (g.n - 1));
      v += Math.min(d, f.u.hp) * 0.85 + (d >= f.u.hp ? 9 : 0);
    });
    return v;
  }
  function endTurnTimeline(s, id) {
    if (s.units[id]?.st.dull) s.units[id].st.dull--;
    const e = s.tl[id];
    if (!e) return;
    if (s.pendingExtra === id) {
      e.av = 0;
      e.seq = s.hasteSeq++;
      return;
    }
    {
      const w = s.units[id];
      if(w?.st.windAV!=null){
        e.av=w.st.windAV;delete w.st.windAV;e.seq=s.seq++;return;
      }
      if (w && w.st.meritAV != null) {
        e.av = w.st.meritAV;
        w.st.meritAV = null;
        e.seq = s.seq++;
        return;
      }
    } // 군공 재행동: 원래 기다리던 자리로
    e.av = actorBase(s, id);
    e.seq = s.seq++;
    // 선공 교대: 이번 라운드에 나중에 움직인 작가는 다음 라운드에 먼저 움직인다 (두 작가의 행동 값이 같을 때 순서로)
    if (isAuthor(id)) {
      const sd = authorSide(id),
        o = s.tl['A' + (1 - sd)];
      if (o && s.sides[sd].authorTurns === s.sides[1 - sd].authorTurns) e.seq = o.seq - 0.5;
    }
  }

  /* ---------------------------------------------------------------
   7. 카드 뽑기
   --------------------------------------------------------------- */
  function drawCard(s, sd, ev) {
    const side = s.sides[sd];
    if (!side.deck.length) {
      if (ev) ev.push({ t: 'deckEmpty', side: sd });
      return;
    }
    const c = side.deck.pop();
    if (side.hand.length >= RULES.HAND_MAX) {
      if (ev) ev.push({ t: 'burn', side: sd, card: c });
      return;
    }
    side.hand.push(c);
    if (ev) ev.push({ t: 'draw', side: sd, card: c, handIndex: side.hand.length - 1 });
  }

  /* ---------------------------------------------------------------
   8. 대상 고르기
   --------------------------------------------------------------- */
  /** 인물 공격의 사거리: 근거리 'melee' · 원거리 'shot' (둘 다 같은 열 앞줄이 서 있으면 그 뒤 칸을 못 고름). 'ranged'는 '뒷줄 포함'(아무 칸) */
  function unitReach(u) {
    return CHAR[u.cid].reach === 'ranged' ? (RULES.BACK_COVER ? 'shot' : 'ranged') : 'melee';
  }
  function enemyTargets(s, side, reach) {
    const opp = 1 - side,
      b = s.board[opp],
      out = [];
    const hid = uid => isHidden(s, s.units[uid]);
    for (let sl = 0; sl < 6; sl++) {
      const uid = b[sl];
      if (uid == null || hid(uid)) continue;
      // 투명한 앞줄 인물은 길을 막지 않는다
      const fore = slotRow(sl) === 1 ? occupant(s, opp, slotCol(sl)) : null;
      if ((reach === 'melee' || reach === 'shot') && fore != null && !hid(fore)) continue; // 뒷줄 엄호
      out.push(uid);
    }
    return out;
  }
  function allyTargets(s, side) {
    return s.board[side].filter(x => x != null);
  }

  /** 도발: 인물이 적을 고를 때, 닿는 대상 중 도발한 적이 있으면 그 적만 */
  function tauntFilter(s, list, actorUid) {
    if (actorUid == null) return list;
    const t = list.filter(x => s.units[x.uid] && s.units[x.uid].st.taunt > 0);
    return t.length ? t : list;
  }
  // 같은 판을 양쪽에서 보거나 미리보기로 다시 열어도 후보와 순서는 같다.
  // 전투 난수와 분리하며, 정답과 같은 카드를 손에 또 쥐고 있어도 중복을 만들지 않는다.
  function testimony(s, side) {
    const foe=s.sides[1-side];
    if (!foe.hand.length) return [];
    const local={rng:s.rng ^ 0x769b4b23 ^ foe.authorTurns};
    const pick=list=>list[Math.floor(rngNext(local)*list.length)];
    const answer=pick(foe.hand);
    const cards=[answer];
    // 같은 종류로 제시해야 증원 혼자만 다른 그림이라 정답이 드러나지 않는다.
    const pool=answer.startsWith('u:') ? CHARS.filter(c=>!c.summon).map(c=>'u:'+c.id) : SPELLS.map(sp=>sp.id);
    const others=pool.filter(id=>!foe.hand.includes(id));
    while (cards.length<3) cards.push(others.splice(Math.floor(rngNext(local)*others.length),1)[0]);
    return shuffle(local,cards);
  }
  function targetsFor(s, side, tgt, actorUid, reach, cond) {
    if ((tgt === 'enemy' || tgt === 'enemyAny') && actorUid != null) return tauntFilter(s, targetsFor(s, side, tgt, null, reach, cond), actorUid);
    switch (tgt) {
      case 'railDir':return [{dir:1},{dir:-1}];
      case 'cleanHost':return targetsFor(s,side,'enemyAny',actorUid,reach).filter(t=>!s.units[t.uid].st.spore);
      case 'shieldPair':case 'plateTo':{
        const ids=allyTargets(s,side),sources=ids.filter(id=>s.units[id].shield>0);
        if(tgt==='plateTo')return ids.filter(id=>sources.some(x=>x!==id)).map(uid=>({uid}));
        return sources.flatMap(uid=>ids.filter(id=>id!==uid).map(uid2=>({uid,uid2})));
      }
      case 'typeset':return s.sides[side].hand.flatMap((card,i)=>
        ['ember','fireball'].includes(card)&&inkOf(s,side)>=SPELL[card].cost
          ?targetsFor(s,side,'enemyAny',actorUid,reach).map(t=>({...t,card:i})):[]);
      case 'veilPair':return targetsFor(s,side,'enemyAlly',actorUid,reach).filter(t=>t.uid2!=null);
      case 'deduce': {
        if(!s.sides[1-side].hand.length)return [];
        return enemyTargets(s,side,'ranged').flatMap(uid=>[0,1,2].map(guess=>({uid,guess})));
      }
      case 'enemy':
        return enemyTargets(s, side, reach).map(u => ({ uid: u }));
      case 'enemyAny': {
        let l = enemyTargets(s, side, 'ranged');
        if (cond === 'hpLE10') l = l.filter(u => s.units[u].hp <= RULES.EXECUTE_HP); // 인물 체력 배율에 맞춤 (×1.8 → 18)
        if (cond === 'downed') l = l.filter(u => s.units[u].st.broken > 0);
        if (cond === 'pressable')
          l = l.filter(u => {
            const w = s.units[u].st;
            return w.broken > 0 && !w.pressed;
          });
        if (cond === 'noBomb') l = l.filter(u => !s.units[u].st.bomb && !CHAR[s.units[u].cid].passive);
        if (cond === 'canKindle') l = l.filter(id => s.units[id].st.flame < Math.min(SPELL.twinFlare.fx[0][2],CHAR.kael.flameLimit-1));
        if (cond === 'freezable') l = l.filter(id => !s.units[id].st.frozen && !CHAR[s.units[id].cid].passive);
        return l.map(u => ({ uid: u }));
      }
      case 'enemyDot': // 점화사: 터뜨릴 것이 남은 적
        return targetsFor(s, side, 'enemyAny', actorUid, 'ranged').filter(t => dotLeft(s.units[t.uid]) > 0);
      case 'trapSlot':
        return [0, 1, 2, 3, 4, 5].filter(slot => !s.traps.some(t => t.side !== side && t.slot === slot)).map(slot => ({ slot }));
      case 'baton': {
        const cards = [...new Set(s.sides[side].hand)].filter(c => c.startsWith('u:') && !CHAR[c.slice(2)].wide);
        return targetsFor(s, side, 'allyReal').flatMap(({ uid }) => cards.map(card => ({ uid, card })));
      }
      case 'enemyFront':
        return s.board[1 - side]
          .slice(0, 3)
          .filter(x => x != null && !isHidden(s, s.units[x]) && (actorUid != null || !isWide(s.units[x])))
          .map(u => ({ uid: u })); // 마법(밀쳐내기)으로는 거인왕을 밀 수 없다
      case 'ally':
        return allyTargets(s, side)
          .filter(
            u =>
              (cond !== 'noBubble' || !s.units[u].st.bubble) &&
              (cond !== 'atkSkill' || hasAtkSkill(s.units[u])) &&
              (cond !== 'ultable' || !OWN_ULT[CHAR[s.units[u].cid].trait]) &&
              (cond !== 'imbuable' || (CHAR[s.units[u].cid].el && !CHAR[s.units[u].cid].summon && s.units[u].st.imbue < 2)),
          )
          .map(u => ({ uid: u })); // 검성의 꽃잎은 마법으로 못 채움
      case 'allyUnpulled':
        return allyTargets(s, side)
          .filter(u => s.tl[u] && !s.pulled[u])
          .map(u => ({ uid: u }));
      case 'repair':
        return allyTargets(s,side).filter(id=>GAUGE_ULT(CHAR[s.units[id].cid])).map(uid=>({uid}));
      case 'partner':
      case 'chargeAlly':
        return allyTargets(s, side).filter(id => {
          const c = CHAR[s.units[id].cid];
          return id !== actorUid && !c.summon && !c.passive &&
            (tgt === 'partner' ? !s.pulled[id] : !OWN_ULT[c.trait]);
        }).map(uid => ({uid}));
      case 'allyPull':
        return allyTargets(s, side)
          .filter(u => s.tl[u] && !s.pulled[u] && u !== actorUid)
          .map(u => ({ uid: u }));
      case 'allyReal':
        return allyTargets(s, side)
          .filter(u => !CHAR[s.units[u].cid].summon)
          .map(u => ({ uid: u })); // 소환물·허수아비 제외
      case 'allyOther':
        return allyTargets(s, side)
          .filter(u => !CHAR[s.units[u].cid].summon && u !== actorUid)
          .map(u => ({ uid: u })); // 나를 뺀 진짜 인물
      case 'none':
        return [{}];
      case 'enemyAlly': {
        // 곡예사: 공격할 적 + 자리를 바꿀 아군 (아군이 없으면 적만)
        const es = targetsFor(s, side, 'enemy', actorUid, reach, cond);
        const al = allyTargets(s, side).filter(u => u !== actorUid && !isWide(s.units[u]));
        if (!al.length) return es;
        const out = [];
        es.forEach(e => al.forEach(a => out.push({ uid: e.uid, uid2: a })));
        return out;
      }
      case 'warp': {
        // 아인슈타인: 공격할 적 + 차례를 맞바꿀 아군. 이미 당겨진 아군은 고를 수 없다
        const es = targetsFor(s, side, 'enemyAny', actorUid, 'ranged'),
          al = allyTargets(s, side).filter(u => u !== actorUid && s.tl[u] && !s.pulled[u]);
        return al.length ? es.flatMap(e => al.map(a => ({ uid: e.uid, uid2: a }))) : es;
      }
      case 'collage': {
        // 피카소: 오려 낼 적 + 붙일 적. 적이 하나뿐이면 그 적만 친다
        const es = targetsFor(s, side, 'enemyAny', actorUid, 'ranged').map(t => t.uid);
        return es.length < 2 ? es.map(uid => ({ uid })) : es.flatMap(uid => es.filter(x => x !== uid).map(uid2 => ({ uid, uid2 })));
      }
      case 'enemyPair': {
        // 인형술사 운명의 실: 적 2명
        const es = targetsFor(s, side, 'enemyAny', null, 'ranged').map(t => t.uid),
          out = [];
        for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) out.push({ uid: es[i], uid2: es[j] });
        return out;
      }
      case 'hurl': {
        // 거인왕: 던질 앞줄 적 + 맞을 다른 적 (너무 큰 적은 들지 못함)
        const all = s.board[1 - side].filter(x => x != null && !isHidden(s, s.units[x])),
          lift = tauntFilter(s, all.filter(x => slotRow(s.units[x].slot) === 0 && !isWide(s.units[x])).map(uid => ({ uid })), actorUid),
          out = [];
        for (const { uid } of lift) for (const uid2 of all) if (uid2 !== uid) out.push({ uid, uid2 });
        return out;
      }
      case 'quake':
        return QUAKES.map(cells => ({ cells }));
      case 'enemyPuppet': {
        // 꼭두각시: 조종할 적 + 그 적이 칠 자기 편
        const es = targetsFor(s, side, 'enemyAny', null, 'ranged')
            .map(t => t.uid)
            .filter(u => !CHAR[s.units[u].cid].passive),
          out = [];
        es.forEach(x => {
          const o = s.units[x].side;
          s.board[o].forEach(y => {
            if (y != null && y !== x && !CHAR[s.units[y].cid].passive && !isHidden(s, s.units[y])) out.push({ uid: x, uid2: y });
          });
        });
        return out;
      }
      case 'formation':
        return formationCands(s, side); // 곡예사 서커스 행진 (사람은 어떤 배치든 직접 고를 수 있음)
      case 'alloc': {
        const u = actorUid != null ? s.units[actorUid] : null;
        return u ? allocCands(s, side, u) : [];
      } // 마검사 마력 해방
      case 'slot': {
        const out = [];
        for (let sl = 0; sl < 6; sl++) if (vacant(s,side,sl)) out.push({ slot: sl });
        return out;
      }
      case 'slot2':
        return widePlaces(s, side).map(slot => ({ slot })); // 거인왕: 나란한 전열 두 칸의 왼쪽
      case 'slot4':
        return [0, 1].filter(c => hugeRoom(s, side, c, true)).map(slot => ({ slot })); // 신화: 네 칸의 왼쪽 앞
      case 'mate':
        return allyTargets(s, side).filter(id => id !== actorUid && !CHAR[s.units[id].cid].summon).map(uid => ({ uid }));
      case 'swap': {
        const a = allyTargets(s, side).filter(u => !isWide(s.units[u])),
          out = [];
        for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) out.push({ uid: a[i], uid2: a[j] });
        return out;
      }
      case 'move': {
        // 순간이동: (아군, 빈칸)
        const out = [],
          empty = [];
        for (let sl = 0; sl < 6; sl++) if (vacant(s,side,sl)) empty.push(sl);
        allyTargets(s, side).forEach(u => {
          if (CHAR[s.units[u].cid].passive || isWide(s.units[u])) return;
          empty.forEach(sl => out.push({ uid: u, slot: sl }));
        });
        return out;
      }
      case 'discard': {
        // 퇴고: 버릴 카드 0~2장 (이 카드 자신 1장은 빼고)
        const h = s.sides[side].hand.slice();
        let me = h.indexOf('rewrite');
        if (me < 0) me = h.indexOf('ghostwrite');
        if (me >= 0) h.splice(me, 1);
        const ids = [...new Set(h)].sort(),
          out = [];
        ids.forEach((a, i) => {
          out.push({ cards: a });
          ids.slice(i).forEach(b => {
            if (b !== a || h.filter(x => x === a).length > 1) out.push({ cards: a + ',' + b });
          });
        });
        return out;
      }
      case 'recall': {
        const g = [...new Set(s.sides[side].spellGrave.filter(c => c !== 'recall'))];
        return g.map(c => ({ card: c }));
      }
      case 'tutor': {
        const g = [...new Set(s.sides[side].deck.filter(c => c.startsWith('u:')))];
        return g.map(c => ({ card: c }));
      } // 초대장: 덱에 남은 인물 카드 중 하나
      case 'revive': {
        const g = s.sides[side].grave,
          out = [];
        const empty = [];
        for (let sl = 0; sl < 6; sl++) if (vacant(s,side,sl)) empty.push(sl);
        const seen = {};
        g.forEach((cid, gi) => {
          if (seen[cid]) return;
          seen[cid] = 1;
          (CHAR[cid].huge ? hugePlaces(s, side) : CHAR[cid].wide ? widePlaces(s, side) : empty).forEach(sl => out.push({ grave: gi, slot: sl }));
        });
        return out;
      }
    }
    return [];
  }

  function reqOk(s, side, req, def) {
    if (!req) return true;
    if (req === 'enemyFront') return s.board[1 - side].slice(0, 3).some(x => x != null);
    if (req === 'supper') return !s.sides[side].supper && (s.board[side].some(x => x != null && String(x) !== String(s.current) && !CHAR[s.units[x].cid].summon) || s.sides[side].grave.some(c => !CHAR[c].wide));
    if (req === 'lastPlayed') return !!s.sides[1-side].lastPlayed;
    if (req === 'never') return false; // 대필: 상대가 아직 마법을 쓰지 않음
    if (req === 'anyAble') return s.board[side].some(x => x != null && ableUnit(s.units[x]));
    if (req === 'allyFront') return s.board[side].slice(0, 3).some(x => x != null);
    if (req === 'enemyInk') return s.sides[1 - side].ink > 0;
    if (req === 'taxed') return (s.sides[side].summoned || 0) > 0;
    if (req === 'enemyAny') return s.board[1 - side].some(x => x != null);
    if (req === 'surgeRoom' || req === 'surgeUlt') {
      const u = s.current != null ? s.units[s.current] : null;
      if (!u) return false;
      return req === 'surgeRoom' ? u.st.surge < 3 : u.st.surgeU < 1;
    }
    if (req === 'myField') return Object.keys(s.sides[side].fields || {}).length > 0;
    if (req === 'enemyField') return Object.keys(s.sides[1 - side].fields || {}).length > 0;
    if (req === 'anyField') return Object.keys(s.sides[0].fields || {}).length + Object.keys(s.sides[1].fields || {}).length > 0;
    if (req === 'slowerFoe') {
      const u = s.current != null ? s.units[s.current] : null;
      return !!u && s.board[1 - side].some(x => x != null && unitSpeed(s.units[x]) < unitSpeed(u));
    }
    if (req === 'manaAny') {
      const u = s.current != null ? s.units[s.current] : null;
      return !!u && u.st.mana > 0;
    }
    if (req === 'turretRoom') return hasRoom(s,side) && !turretLimitReached(s,side);
    if (req === 'raiseRoom') {
      const actor = s.units[s.current];
      return !!actor && hasRoom(s,side) && summonsOf(s, actor.uid).length < def.fx.find(f=>f[0]==='raise')[2];
    }
    return true;
  }

  /* ---------------------------------------------------------------
   9. 합법 행동 목록
   --------------------------------------------------------------- */
  /** 그 인물이 지금 쓸 수 있는 기술 정의. 저격수는 장전돼 있으면 전투 스킬이 '저격'으로 바뀐다. */
  /** 사령술사: 영혼 3개 이상 + 쓰러진 아군 + 빈칸이 있으면 궁극기가 부활, 아니면 영혼 폭풍 */
  function canSoulRevive(s, u) {
    if (!s) return true;
    return (u.st.soul || 0) >= CHAR.necromancer.ult.fx[0][1] && targetsFor(s, u.side, 'revive').length > 0;
  }
  /** 예언가: 점괘가 가득 차면 세 버튼이 운명 기술로 바뀐다 */
  function oracleFull(u) {
    return !!(u && CHAR[u.cid].reveal && u.ult >= ultMaxOf(u));
  }
  function skillDef(u, kind, s) {
    const c = CHAR[u.cid];
    if(u.cid==='leviathan'&&u.st?.prey){
      if(kind==='skill')return c.skill2;
      if(kind==='basic'&&s&&!s.board[1-u.side].some(Boolean))
        return {...c.basic,tgt:'none',fx:[['dmg','belly',c.basic.fx[0][2]]],text:'뱃속의 마지막 적을 물어뜯는다'};
    }
    if(u.cid==='faust'&&kind==='ult'&&u.st?.manuscript){
      const k=u.st.manuscript;
      return {...c.ult,tgt:k===3?'enemyAny':'none',text:endings[k].name+' 즉시 완성 · '+c.acts[k].text};
    }
    if(u.cid==='ruben'&&kind==='ult'&&u.st.printCard)return {...c.ult,tgt:'none'};
    if(u.cid==='gilgamesh' && kind==='basic' && u.st?.swords?.length>=CHAR.gilgamesh.swordCount)return c.recall;
    if(u.cid==='kael' && u.st?.dragon)return c.awakened[kind];
    if(u.cid==='phoenix' && u.st?.form)return c.forms[u.st.form][kind];
    if(u.cid==='orthros' && u.st?.blue && kind!=='ult')return kind==='skill'?c.iceSkill:c.iceBasic;
    if (c.reveal && u.st && oracleFull(u)) return c.reveal[kind];
    if (kind === 'ult' && c.ult2 && u.st && !canSoulRevive(s, u)) return c.ult2;
    if (kind === 'skill' && u.st && u.st.loaded && c.skill2) return c.skill2;
    if (kind === 'skill' && c.trait === 'mimic' && u.st && u.st.mem) return mimicDef(u.st.mem);
    if (kind === 'basic' && c.basics && u.st) return c.basics[Math.min(4, u.st.surge || 0)];
    if (kind === 'skill' && c.stages) return c.stages[evoStage(u)];
    return c[kind];
  }
  /** 다윈이 지금 몇 번째 인류인가 (0 하빌리스 … 3 사피엔스) */
  const evoStage = u => Math.min(3, Math.floor(((u.st && u.st.evo) || 0) / RULES.EVO_STEP));
  /** 용린(노란 칸)이 있으면 잉크 대신 쓴다 */
  /** 인물별 궁극기 게이지 최대치 (기본 100, 서기관처럼 더 적게 차면 쓸 수 있는 인물은 ultMax) */
  function ultMaxOf(u) {
    const c = u && CHAR[u.cid];
    return (c && c.ultMax) || RULES.ULT_MAX;
  }
  function usesPip(u, d) {
    return !!(d && d.pip && u.st && u.st.pips > 0);
  }
  function inkCost(d) {
    return d.ink != null ? d.ink : 1;
  }

  const fullCylinder='000123';
  function cartridge(i){
    const d=CHAR.billy.rounds[i]||CHAR.billy.basic;
    return {name:i===0?'일반탄':d.name,power:d.fx[0][2]};
  }
  function fireCylinder(s,u,ctx,ev,all){
    const st=u.st,original=ctx.target.uid;
    const rounds=all?st.ammo:String(ctx.target.ammo);
    st.ammo=all?'':st.ammo.replace(rounds,'');
    st.fired+=rounds.length;
    for(let i=0;i<rounds.length;i++){
      const k=+rounds[i],victim=s.units[original];
      const shot={t:'billyShot',uid:u.uid,aim:original,index:i,round:k,miss:!victim||s.phase==='over'||!s.units[u.uid]};
      ev.push(shot);
      if(shot.miss)continue;
      const ids=[original];
      if(k===2)ids.push(...neighbors(s,victim.side,victim.slot));
      const raw=effAtk(u)*cartridge(k).power*(ctx.mul||1)+ctx.bonus;
      for(const id of ids){
        if(s.phase==='over'||!s.units[u.uid]||!s.units[id])break;
        const h=dealHit(s,u.uid,id,raw,ev,{attack:true,kind:ctx.kind,hitIndex:i,
          sel:k===2?'adjacent':'T',aoe:k===2,billyPierce:k===1,critBonus:ctx.critBonus});
        if(h){h.billyShot=i;h.billyRound=k;ctx.dealt=(ctx.dealt||0)+h.dmg;}
      }
    }
  }
  function unitActionAvailability(s) {
    const u = s.units[s.current];
    const side = u.side;
    const res = {};
    for (const kind of ['basic', 'skill', 'ult']) {
      const d = skillDef(u, kind, s);
      let ok = true,
        why = '';
      if (kind !== 'basic' && u.st.silence > 0) {
        ok = false;
        why = '침묵';
      }
      if (kind === 'skill' && !usesPip(u, d) && inkOf(s, side) < inkCost(d)) {
        ok = false;
        why = why || '잉크 부족';
      }
      if (kind === 'ult' && !d.omen && u.ult < ultMaxOf(u)) {
        ok = false;
        why = why || '게이지 부족';
      }
      if(u.cid==='billy'){
        if(kind!=='skill'&&!u.st.ammo){ok=false;why='탄환 없음';}
        if(kind==='basic'&&u.st.fired&&inkOf(s,side)<CHAR.billy.extraInk){ok=false;why=why||'잉크 부족';}
        if(kind==='skill'&&u.st.ammo===fullCylinder){ok=false;why=why||'장전 완료';}
      }
      if(u.cid==='gilgamesh'){
        if(kind==='skill' && u.st.swords.length>=CHAR.gilgamesh.swordCount){ok=false;why='검 없음 · 귀환 필요';}
        if(kind==='ult' && !u.st.swords.length){ok=false;why='꽂힌 검 없음';}
      }
      if(u.cid==='phoenix' && kind==='skill' && u.st.form===1 && !s.board[1-side].slice(0,3).some(x=>x!=null)){
        ok=false;why='앞줄 적 없음';
      }
      if(kind==='ult'&&u.cid==='veil'&&!u.st.shades){ok=false;why='잔상 필요';}
      if(kind==='ult'&&u.cid==='mycor'&&!allyTargets(s,1-side).some(id=>validHost(s.units[id]))){ok=false;why='기생 가능한 화상·독·장송 대상 필요';}
      if(kind==='skill'&&u.cid==='ruben'&&u.st.printCard){ok=false;why='이미 조판 중';}
      if (ok && !reqOk(s, side, d.req, d)) {
        ok = false;
        why =
          d.req === 'supper' ? (s.sides[side].supper ? '한 판에 한 번' : '나누어 줄 아군 없음') :
          d.req === 'raiseRoom' ? (hasRoom(s,side) ? '소환물 '+d.fx.find(f=>f[0]==='raise')[2]+'명이 모두 있음' : '빈칸 필요') :
          d.req === 'turretRoom' ? (turretLimitReached(s,side) ? '터렛 가동 중' : '빈칸 필요') : d.req === 'surgeRoom'
            ? '이미 3단 (더는 궁극기로)'
            : d.req === 'surgeUlt'
              ? '이번 차례에 이미 씀'
              : d.req === 'slowerFoe'
                ? '나보다 느린 적 없음'
                : d.req === 'manaAny'
                  ? '마력 없음'
                  : '대상 없음';
      }
      const reach = kind === 'skill' && d.tgt === 'enemyAny' ? 'ranged' : unitReach(u);
      const targets = ok ? targetsFor(s, side, d.tgt, u.uid, reach) : [];
      if(s.hasLevi&&u.cid==='faust'&&kind==='ult'&&!s.board[1-side].some(Boolean)){ok=false;why='대상 없음';}
      if(u.cid==='leviathan'&&kind==='skill'&&!u.st.prey&&ok){
        for(let i=targets.length-1;i>=0;i--){
          const v=s.units[targets[i].uid];
          if(CHAR[v.cid].summon||v.hp/v.maxhp>CHAR.leviathan.skill.eatBelow)targets.splice(i,1);
        }
        if(!targets.length){ok=false;why='체력 '+asPct(CHAR.leviathan.skill.eatBelow)+' 이하 적 필요';}
      }
      if (ok && !targets.length) {
        ok = false;
        why = d.tgt === 'hurl' ? '던질 적과 맞을 적 필요' : d.tgt === 'enemyDot' ? '터뜨릴 화상·독·장송 없음' : '대상 없음';
        if(d.tgt==='typeset')why='불씨 또는 화염구와 해당 잉크 필요';
        if(d.tgt==='plateTo'||d.tgt==='shieldPair')why='옮길 방어막과 아군 필요';
      }
      if(ok&&kind==='basic'&&u.cid==='billy')for(const t of targets)t.ammo=Number(u.st.ammo[0]);
      res[kind] = { ok, why, targets, def: d };
    }
    return res;
  }

  function legalActions(s) {
    if(s.draft)return draftOptions(s);
    if (s.phase === 'unit') {
      const av = unitActionAvailability(s),
        out = [];
      const actor=s.units[s.current],billy=actor.cid==='billy';
      for(const kind of ['basic','skill','ult'])if(av[kind].ok){
        for(const t of av[kind].targets){
          if(billy&&kind==='basic'){
            for(const k of new Set(actor.st.ammo))out.push({type:'unit',kind,target:{...t,ammo:+k}});
          }else out.push({type:'unit',kind,target:t});
        }
      }
      if(billy)out.push({type:'holster'});
      return out;
    }
    if (s.phase === 'author') {
      const sd = authorSide(s.current),
        side = s.sides[sd],
        out = [{ type: 'end' }];
      const seen = {};
      side.hand.forEach((cid, hi) => {
        if (seen[cid]) return;
        seen[cid] = 1;
        const ci = playInfo(s, sd, cid);
        if (lacksSpecialInk(s, sd, ci) || cardCost(s, sd, ci) > inkOf(s, sd)) return;
        if (ci.kind === 'spell' && !reqOk(s, sd, ci.spell.req)) return;
        targetsFor(s, sd, ci.tgt, null, 'ranged', ci.kind === 'spell' ? ci.spell.cond : null).forEach(t =>
          out.push({ type: 'card', hand: hi, card: cid, target: t }),
        );
      });
      return out;
    }
    return [];
  }

  function cardTargets(s, sd, handIndex) {
    const cid = s.sides[sd].hand[handIndex];
    if (!cid) return [];
    const ci = playInfo(s, sd, cid);
    if (lacksSpecialInk(s, sd, ci) || cardCost(s, sd, ci) > inkOf(s, sd)) return [];
    if (ci.kind === 'spell' && !reqOk(s, sd, ci.spell.req)) return [];
    return targetsFor(s, sd, ci.tgt, null, 'ranged', ci.kind === 'spell' ? ci.spell.cond : null);
  }

  /* ---------------------------------------------------------------
   10. 효과 처리
   --------------------------------------------------------------- */
  function select(s, side, sel, ctx) {
    const opp = 1 - side;
    switch (sel) {
      case 'T':
        return ctx.target && ctx.target.uid != null && s.units[ctx.target.uid] ? [ctx.target.uid] : [];
      case 'self':
        return ctx.self != null && s.units[ctx.self] ? [ctx.self] : [];
      case 'owner': {
        const owner = s.units[ctx.self]?.owner;
        return s.units[owner] ? [owner] : [];
      }
      case 'belly': {
        const id=s.units[ctx.self]?.st.prey;
        return id&&s.units[id]?[id]:[];
      }
      case 'T2':
        return ctx.target && ctx.target.uid2 != null && s.units[ctx.target.uid2] ? [ctx.target.uid2] : [];
      case 'slower': {
        const me = s.units[ctx.self];
        if (!me) return [];
        return s.board[opp].filter(x => x != null && unitSpeed(s.units[x]) < unitSpeed(me));
      }
      case 'enemies':
        return s.board[opp].filter(x => x != null);
      case 'enemyFront':
        return s.board[opp].slice(0, 3).filter(x => x != null);
      case 'allies':
        return s.board[side].filter(x => x != null);
      case 'allyFront':
        return s.board[side].slice(0, 3).filter(x => x != null);
      case 'alliesOther':
        return s.board[side].filter(x => x != null && x !== ctx.self);
      case 'kaelThree': {
        const main=select(s,side,'T',ctx);
        return main.length ? main.concat(select(s,side,'chain2',ctx)) : select(s,side,'low3',ctx);
      }
      case 'chain2': {
        const tu = ctx.target && ctx.target.uid;
        return s.board[opp]
          .filter(x => x != null && x !== tu && !isHidden(s, s.units[x]))
          .sort((a, b) => s.units[a].hp - s.units[b].hp || s.units[a].slot - s.units[b].slot)
          .slice(0, 2);
      }
      case 'lone': {
        const seen = s.board[opp].filter(x => x != null && !isHidden(s, s.units[x]) && !CHAR[s.units[x].cid].passive);
        const alone = seen.filter(x => isAlone(s, s.units[x]));
        return alone.length ? alone : select(s, side, 'lowest', ctx);
      }
      case 'lowest': return select(s, side, 'low3', ctx).slice(0, 1);
      case 'low3':
        return s.board[opp]
          .filter(x => x != null && !isHidden(s, s.units[x]) && !CHAR[s.units[x].cid].passive)
          .sort((a, b) => s.units[a].hp - s.units[b].hp || s.units[a].slot - s.units[b].slot)
          .slice(0, 3); // 체력 낮은 적 3명 (투석병 일제 포격)
      case 'reach3': {
        // 근거리로 닿는 적: 열마다 맨 앞 (최대 3명)
        const b = s.board[opp],
          out = [];
        for (let c = 0; c < 3; c++) {
          const x = occupant(s, opp, c) ?? b[c + 3];
          if (x != null && !out.includes(x)) out.push(x);
        }
        return out;
      }
      case 'behind': {
        // 대상(앞줄)과 같은 열의 뒷줄
        const t = ctx.target && s.units[ctx.target.uid];
        const sl = t ? t.slot : ctx.targetSlot;
        if (sl == null || slotRow(sl) !== 0) return [];
        return (t ? cellsOf(t) : ctx.targetWide ? [sl, sl + 1] : [sl]).map(c => s.board[opp][c + 3]).filter(x => x != null);
      }
      case 'adjacent':
        return neighbors(s, opp, ctx.targetSlot ?? s.units[ctx.target?.uid]?.slot);
    }
    return [];
  }

  /** 소환자 곁 빈칸(앞줄 가운데부터)에 소환물을 세운다 */
  function raiseSummon(s, owner, cid, ev) {
    const side = owner.side,
      sl = (cid === 'turret' ? [4, 3, 5, 1, 0, 2] : [1, 0, 2, 4, 3, 5]).find(k => vacant(s, side, k));
    if (sl == null) return null;
    const m = spawnUnit(s, side, cid, sl, 'raise');
    m.owner = owner.uid;
    s.tl[m.uid].av *= 0.5; // 일어나자마자 금방 움직인다
    ev.push({ t: 'raise', uid: m.uid, side, slot: sl, cid, owner: owner.uid, hp: m.hp });
    windShield(s,m,ev);
    springTrap(s, m, ev);
    return m;
  }
  /** 피닉스의 모습에 맞는 능력치 */
  function wearForm(s,u,form){
    const f=CHAR.phoenix.forms[form];
    u.st.form=form;
    u.hp=u.maxhp=Math.max(1,Math.round(f.hp*RULES.HP_MUL*(s.hpMul?.[u.side]??1)));
    u.atk=f.atk;u.spd=f.spd;
  }
  /** 외톨이: 상하좌우에 자기 편이 아무도 없음 */
  const isAlone = (s, u) => !u.inside && !neighbors(s, u.side, u.slot).length;
  /** 아직 남은 지속 피해: 화상 · 독 · 장송 */
  const dotParts = u => ({ burn: u.st.burn * RULES.BURN_DMG, poison: (u.st.poison * (u.st.poison + 1)) / 2, dirge: u.st.dirge * CHAR.igniter.skill.dirgeHit });
  const dotLeft = u => { const d = dotParts(u); return d.burn + d.poison + d.dirge; };

  function rekindle(s,u,ev){
    if(u.st.eternal){
      // 영생: 한 번은 체력 1로 버티고, 이 공격이 끝날 때까지 더 다치지 않는다
      u.st.eternal=0;u.st.deathless=1;u.hp=1;
      ev.push({t:'eternal',uid:u.uid,on:false,hp:1});
      return true;
    }
    const j=atoner(s,u);
    if(j){
      // 대속: 예수가 대신 쓰러진다
      u.st.atone=u.st.atoneSrc=0;u.st.deathless=1;u.hp=u.maxhp;
      ev.push({t:'atoneFall',uid:j.uid,to:u.uid,hp:u.hp});
      j.hp=0;killUnit(s,j,ev,null);
      return true;
    }
    if(u.cid!=='phoenix'||u.st.form>=2)return false;
    const form=u.st.form+1, oldSpeed=unitSpeed(u);
    if(u.linkTo!=null)unlink(s,u,ev,'rebirth');
    for(const k in u.st)if(k!=='purse'&&k!=='coins')u.st[k]=0;
    u.bf=newBf();u.guard=u.deflect=u.stealth=false;
    u.xwEl=u.puppetT=null;
    u.shield=u.ward=0;u.tough=u.toughMax;
    wearForm(s,u,form);
    if(s.tl[u.uid])s.tl[u.uid].av*=oldSpeed/unitSpeed(u);
    ev.push({t:'rekindle',uid:u.uid,form,hp:u.hp,tough:u.tough,ult:u.ult});
    return true;
  }
  /** 판에서 들어낸다 (칸 · 행동 순서 · 기록) */
  function removeUnit(s, u) {
    s.board[u.side][u.slot] = null;
    delete s.tl[u.uid];
    delete s.units[u.uid];
    if (s.stats) {
      const sp = s.stats.spawns.find(x => x.uid === u.uid);
      if (sp) sp.died = s.time;
    }
  }
  /** 무대를 떠나는 인물이 붙들고 있던 것을 놓고 판에서 들어낸다 */
  function leaveField(s, u, ev, why) {
    if(u.inside||u.st.prey)openBelly(s,u,ev);
    if (u.linkTo != null) unlink(s, u, ev, why);
    for (const sd of s.sides)
      if (sd.engrave && sd.engrave.indexOf(u.uid) >= 0) {
        sd.engrave = sd.engrave.filter(x => x !== u.uid);
        ev.push({ t: 'engraveLost', uid: u.uid, side: u.side });
      }
    removeUnit(s, u);
  }
  /** 떠난 인물이 남긴 것을 거둔다: 번개 구슬 · 걸어 준 버프 · 소환물 */
  function clearTraces(s, u, ev) {
    if (s.clouds && s.clouds.some(c => c.src === u.uid)) {
      const n = s.clouds.length;
      s.clouds = s.clouds.filter(c => c.src !== u.uid);
      ev.push({ t: 'cloudOff', uid: u.uid, n: n - s.clouds.length });
    }
    dropBuffsFrom(s, u.uid, ev);
    for (const w of Object.values(s.units))
      if (w.st.lift === u.uid) {
        w.st.lift = 0;
        ev.push({ t: 'liftOff', uid: w.uid });
      }
    if (CHAR[u.cid].trait === 'gospel')
      for (const w of Object.values(s.units))
        if (w.st.atoneSrc === u.uid) {
          w.st.atone = w.st.atoneSrc = 0;
          ev.push({ t: 'atoneOff', uid: w.uid });
        }
    // 터렛은 소환자가 없어도 원래 체력과 행동 순서를 유지한다.
    for (const m of summonsOf(s, u.uid)) {
      if(m.cid==='turret'){delete m.owner;continue;}
      removeUnit(s, m);
      ev.push({ t: 'crumble', uid: m.uid, side: m.side, slot: m.slot, cid: m.cid });
    }
  }
  /** 오려 붙일 수 있는 나쁜 효과 (피카소) */
  const PASTE = ['mark', 'expose', 'silence', 'weaken', 'corrode', 'burn', 'poison', 'frost', 'dirge', 'bounty', 'fear'];
  const badKinds = u => [...PASTE, 'dull', 'flame', 'frozen', 'stun', 'xweak', 'broken', 'bomb', 'snare', 'link', 'puppet', 'flower'].filter(k => u.st[k] > 0).length;
  /** 훔치기(피카소): 이번 행동으로 때린 적마다 공격력을 빼앗는다 */
  function artTheft(s, u, from, kind, ev) {
    const seen = new Set(),
      n = CHAR.picasso.theft;
    if (!n || s.phase === 'over') return;
    for (const e of ev.slice(from)) {
      if (e.t !== 'hit' || e.src !== u.uid || e.kind !== kind || e.bubble || e.mirrored || seen.has(e.uid)) continue;
      const t = s.units[e.uid];
      if (t && t.side === u.side) continue;
      seen.add(e.uid);
      if (t) {
        t.atk = Math.max(1, t.atk - n);
        t.st.robbed = (t.st.robbed || 0) + n;
      }
    }
    if (!seen.size) return;
    u.atk += n * seen.size;
    u.st.stole = (u.st.stole || 0) + n * seen.size;
    ev.push({ t: 'artTheft', uid: u.uid, from: [...seen], n, total: u.st.stole });
  }
  /** 깨달음(아르키메데스): 공격할 때마다 하나씩 쌓이고, 궁극기를 쓰면 쌓인 만큼 도형이 떨어진다 */
  function gainInsight(s, u, kind, ev) {
    if (s.phase === 'over') return;
    u.st.insight = Math.min(RULES.INSIGHT_MAX, (u.st.insight || 0) + 1);
    ev.push({ t: 'insight', uid: u.uid, n: u.st.insight, spend: kind === 'ult' });
    if (kind === 'ult' && !(s.fu || []).some(q => q.uid === u.uid && q.kind === 'proof')) queueFU(s, u.uid, 'proof', u.uid);
  }
  /** 증명: 밑면의 지름과 높이가 같으면 원뿔 : 구 : 원기둥 = 1 : 2 : 3. 피해도 꼭 그만큼이다. 깨달음 하나에 도형 하나, 셋이 넘으면 원뿔부터 다시. 맞은 적의 게이지는 첫 도형에만 찬다 */
  function proofHits(s, u, foes, ev) {
    const n = u.st.insight;
    u.st.insight = 0;
    for (let i = 0; i < n; i++)
      for (const t of foes) {
        if (s.phase === 'over' || !s.units[u.uid]) return;
        if (!s.units[t]) continue;
        const k = (i % 3) + 1,
          h = dealHit(s, u.uid, t, effAtk(u) * (k===1 ? RULES.FU_MUL.proof : k===2 ? CHAR.archimedes.sphere : CHAR.archimedes.cylinder), ev, { attack: true, kind: 'follow', sel: 'enemies', aoe: true, fu: 'proof', breakBonus: FU_BRK.proof, noUlt: i > 0 });
        if (h) ((h.solid = k), (h.drop = i));
      }
  }
  /** 부력(아르키메데스): 가장 깊이 가라앉은 아군이 떠오른다 */
  function buoyLift(s, u, ev) {
    const t = aliveUnits(s, u.side)
      .filter(w => !CHAR[w.cid].noHeal && !CHAR[w.cid].passive && w.hp < w.maxhp && !w.inside)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp || a.uid - b.uid)[0];
    const n = t ? Math.min(t.maxhp - t.hp, Math.round(((t.maxhp - t.hp) * CHAR.archimedes.buoyancy) / climaxMul(s))) : 0;
    if (n <= 0) return;
    t.hp += n;
    ev.push({ t: 'buoy', uid: u.uid, to: t.uid });
    ev.push({ t: 'heal', uid: t.uid, amount: n, hp: t.hp });
  }
  /** 적응(다윈): 그 속성에 하나 더 익숙해진다 */
  function learnFrom(s, u, foe, why, ev) {
    const el = elementOf(foe);
    if (!el || s.phase === 'over') return;
    const was = evoStage(u);
    u.evo = { ...u.evo, [el]: ((u.evo && u.evo[el]) || 0) + 1 };
    u.st.evo++;
    ev.push({ t: 'learn', uid: u.uid, from: foe.uid, el, n: u.evo[el], total: u.st.evo, stage: evoStage(u), up: evoStage(u) > was, why });
  }
  /** 중력(뉴턴) */
  function addGrav(s, u, ev, from) {
    u = bearer(s, u, ev);
    if (u.st.grav >= RULES.GRAV_MAX || shrug(s, u, ev)) return;
    u.st.grav++;
    ev.push({ t: 'status', uid: u.uid, key: 'grav', n: 1, total: u.st.grav, from });
  }
  /** 떠 있던 인물이 제 차례에 땅에 처박힌다. 쓰러졌으면 true */
  function fallDown(s, u, ev) {
    const n = s.units[u.st.lift],
      d = CHAR.newton.skill,
      field = fieldOn(s, u.side, 'gravity');
    u.st.lift = 0;
    ev.push({ t: 'fall', uid: u.uid, from: n.uid, grav: u.st.grav, field });
    dealHit(s, n.uid, u.uid, effAtk(n) * (d.fall + d.fallPer * u.st.grav) * (field ? RULES.FIELD.GRAV_FALL : 1), ev, { attack: true, kind: 'fall', sel: 'adjacent', counter: true });
    resolveFU(s, ev);
    return !s.units[u.uid];
  }
  /** 만유인력(뉴턴): 절반 이하가 되면 한 판에 한 번 */
  function wakeGravity(s, u) {
    if (CHAR[u.cid].trait !== 'gravity' || s.sides[u.side].gravUsed || u.hp / u.maxhp > CHAR.newton.gravityBelow || s.phase === 'over' || (s.fu || []).some(q => q.uid === u.uid && q.kind === 'gravity')) return;
    queueFU(s, u.uid, 'gravity', u.uid);
  }
  function openGravity(s, u, foes, ev) {
    s.sides[u.side].gravUsed = 1;
    applyFx(s, u.side, ['field', 'enemy', 'gravity', RULES.FIELD.GRAV_ROUNDS], { self: u.uid }, ev);
    for (const t of foes) {
      if (s.phase === 'over' || !s.units[u.uid]) return;
      if (!s.units[t]) continue;
      dealHit(s, u.uid, t, effAtk(u) * RULES.FU_MUL.gravity, ev, { attack: true, kind: 'follow', sel: 'enemies', aoe: true, fu: 'gravity' });
      if (s.units[t]) addGrav(s, s.units[t], ev, u.uid);
    }
  }
  /** 물감(고흐): 노랑과 파랑이 한 적에게 모이면 터지고 사라진다 */
  function popPaint(s, src, u, ev, fu) {
    if (!src || !u.st.paintY || !u.st.paintB) return;
    u.st.paintY = u.st.paintB = 0;
    ev.push({ t: 'paintPop', uid: u.uid, from: src.uid });
    dealHit(s, src.uid, u.uid, effAtk(src) * RULES.PAINT_POP, ev, { attack: true, kind: fu ? 'follow' : 'paint', sel: 'adjacent', aoe: true, counter: true, fu, breakBonus: -0.5 });
  }
  /** 지평선(고흐): 적 모두에게 두 색을 칠해 터뜨린다 */
  function openCanvas(s, u, foes, ev) {
    u.st.brush = 0;
    ev.push({ t: 'brush', uid: u.uid, n: 0 });
    for (const t of foes) {
      if (s.phase === 'over' || !s.units[u.uid]) return;
      const w = bearer(s, s.units[t], ev);
      if (!w || shrug(s, w, ev)) continue;
      w.st.paintY = w.st.paintB = 1;
      popPaint(s, u, w, ev, 'canvas');
    }
  }
  function addFear(s, u, ev, from) {
    u = bearer(s, u, ev);
    if (u.st.fear >= RULES.FEAR_MAX || shrug(s, u, ev)) return;
    u.st.fear++;
    ev.push({ t: 'status', uid: u.uid, key: 'fear', n: 1, total: u.st.fear, from: from ?? null });
  }
  /** 즉사: 남은 체력·방어막과 상관없이 쓰러뜨린다. 이 타격(hit)이 마지막 일격으로 적힌다 */
  function slay(s, src, t, hit, why, ev) {
    if (stands(s, t.side)) {
      src.dmgDealt += t.hp - 1;
      t.hp = hit.hp = 1;
      hit.stood = true;
      return;
    }
    ev.push({ t: 'slay', uid: t.uid, src: src.uid, why, left: t.hp });
    src.dmgDealt += t.hp;
    t.hp = 0;
    if (rekindle(s, t, ev)) return;
    hit.killed = true;
    hit.hp = 0;
    hit.slain = why;
    killUnit(s, t, ev, src.uid);
  }
  function killUnit(s, u, ev, by) {
    const bury = CHAR[u.cid].trait === 'gospel' && !s.sides[u.side].tombed,
      av = s.tl[u.uid] && String(s.current) !== String(u.uid) ? s.tl[u.uid].av : null;
    leaveField(s, u, ev, 'death');
    if (!CHAR[u.cid].summon && !bury) s.sides[u.side].grave.push(u.cid);
    s.sides[1 - u.side].kills++;
    const team = s.sides[u.side];
    if (team.hasMyth && !CHAR[u.cid].summon) team.specialInk = (team.specialInk || 0) + 1;
    ev.push({ t: 'death', uid: u.uid, side: u.side, slot: u.slot, cid: u.cid, specialInk: team.specialInk });
    steel(s, u, ev);
    // 영혼 수확(사령술사): 무대에서 누구든 쓰러질 때마다 영혼 +1
    for (const k in s.units) {
      const w = s.units[k];
      if(w.cid==='mortis' && CHAR.mortis.dirgeGain && w.hp>0 && !w.inside && !CHAR[u.cid].summon)
        applyFx(s,w.side,['status','enemies','dirge',CHAR.mortis.dirgeGain],{self:w.uid},ev);
      if(w.cid==='faust'&&w.st.manuscript===2&&!CHAR[u.cid].summon)w.st.written++;
      if (CHAR[w.cid].trait === 'soul' && w.st.soul < RULES.SOUL_MAX) {
        w.st.soul++;
        ev.push({ t: 'soul', uid: w.uid, n: w.st.soul, why: 'harvest', from: u.uid, fside: u.side, fslot: u.slot });
      }
    }
    // 예순 번의 승부(무사시): 그가 벤 적을 보고 남은 적이 겁을 먹는다
    const slayer = by != null && s.units[by];
    if (slayer && slayer.side !== u.side && CHAR[slayer.cid].trait === 'dread' && !CHAR[u.cid].summon)
      for (const w of aliveUnits(s, u.side)) if (!CHAR[w.cid].passive) addFear(s, w, ev, u.uid);
    // 수라의 팔과 같은 발동 조건. 체력은 팔의 상한 및 정령 폭풍의 임시 체력과 독립적으로 누적한다.
    if (!CHAR[u.cid].summon) {
      for (const w of Object.values(s.units)) {
        if (w.side === u.side || CHAR[w.cid].trait !== 'asura' || w.hp <= 0) continue;
        const amount = CHAR.asura.killHp;
        if (amount > 0) {
          w.maxhp += amount;
          w.hp += amount;
          ev.push({ t: 'heal', uid: w.uid, amount, hp: w.hp, maxhp: w.maxhp, asuraKill: true });
        }
        if (w.st.arms < ARM_MAX) growArm(s, w, ev, u);
      }
    }
    clearTraces(s, u, ev);
    if (bury) entomb(s, u, av, ev);
    if (CHAR[u.cid].trait === 'burden') skyfall(s, u, ev);
    checkWin(s, ev);
  }

  /** 투신: 팔이 하나 자란다 — 1 공격력 +30% · 2 흡혈 25% · 3 속도 +25 · 4 체력 모두 회복 + 궁극기 즉시 준비 (모두 그 판 끝까지) */
  function growArm(s, w, ev, from) {
    const n = ++w.st.arms;
    let heal = 0;
    if (n === 1) w.atk = Math.round(w.atk * (1 + RULES.ARM_ATK) * 10) / 10;
    if (n === 3) {
      const v0 = unitSpeed(w);
      w.spd += RULES.ARM_SPD;
      const e = s.tl[w.uid];
      if (e) e.av *= v0 / unitSpeed(w);
    }
    if (n === 4) {
      heal = w.maxhp - w.hp;
      w.hp = w.maxhp;
      w.ult = ultMaxOf(w);
    }
    ev.push({ t: 'arm', uid: w.uid, n, from: from.uid, fside: from.side, fslot: from.slot, atk: w.atk, spd: w.spd, heal, hp: w.hp, ult: w.ult });
  }
  /** 고통 분담(성배 기사): 이 인물의 피해를 나눠 받을 아군 (다운되면 풀려 있음) */
  function shareGuard(s, t) {
    if (CHAR[t.cid].passive) return null;
    for (const x of s.board[t.side]) {
      const g = x != null && s.units[x];
      if (g && g.uid !== t.uid && g.st.share > 0 && !g.st.broken) return g;
    }
    return null;
  }
  function checkWin(s, ev) {
    if (s.phase === 'over' || s.holdWin) return;
    const a = realUnits(s, 0).length,
      b = realUnits(s, 1).length;
    if (a === 0 || b === 0) {
      s.phase = 'over';
      s.winner = a === 0 && b === 0 ? -1 : a === 0 ? 1 : 0;
      s.endReason = 'wipe';
      ev.push({ t: 'gameOver', winner: s.winner, reason: 'wipe' });
    }
  }

  function finishByRounds(s, ev) {
    const hp = [0, 1].map(sd => realUnits(s, sd).reduce((a, u) => a + u.hp, 0));
    s.phase = 'over';
    s.winner = hp[0] === hp[1] ? -1 : hp[0] > hp[1] ? 0 : 1;
    s.endReason = 'rounds';
    ev.push({ t: 'gameOver', winner: s.winner, reason: 'rounds', hp });
  }

  /** 열세(이순신): 무대에 선 적 인물이 이 편보다 많은 수 */
  const oddsOf = (s, sd) => Math.max(0, realUnits(s, 1 - sd).length - realUnits(s, sd).length);
  /** 신에게는 아직: 이순신이 무대에 있으면 열세만큼 그 편 모두의 방어율과 효과 저항이 오른다 */
  const oddsAura = (s, sd, per) => (s.board[sd].some(x => x != null && CHAR[s.units[x].cid].trait === 'odds') ? Math.min(0.9, per * oddsOf(s, sd)) : 0);
  const oddsDef = (s, sd) => oddsAura(s, sd, RULES.ODDS_DEF),
    oddsRes = (s, sd) => oddsAura(s, sd, RULES.ODDS_RES);
  /** 자기 차례가 아닌 인물이 한 적을 기본기로 함께 친다. 반격·반탄은 일어나지 않는다 */
  function joinIn(s, side, u, tid, ev) {
    const d = CHAR[u.cid].basic,
      c2 = { self: u.uid, target: { uid: tid }, bonus: 0, kind: 'basic', reach: 'ranged', retarget: false, breakAnyEl: !!d.breakAnyEl };
    ev.push({ t: 'assaultHit', uid: u.uid, target: tid });
    s.assault = true;
    try {
      for (const f of d.fx) {
        if (s.phase === 'over' || !s.units[u.uid]) break;
        if (f[0] === 'dmg' || (f[0] === 'status' && f[1] === 'T') || f[0] === 'frost' || f[0] === 'burn' || f[0] === 'poison') applyFx(s, side, f, c2, ev);
      }
    } finally {
      s.assault = false;
    }
    if (s.units[u.uid] && u.st.imbue > 0) {
      u.st.imbue--;
      ev.push({ t: 'imbue', uid: u.uid, n: u.st.imbue });
    }
  }
  /* ---------- 신화: 석가모니 · 예수 · 천공의 아틀라스 ---------- */
  // 최후의 만찬: 첫 충격 기준 시각(ms)과 총 피해에서 각 타격이 차지하는 비율(%).
  // 전투 판정과 십자가가 박히는 동작이 같은 순서표를 쓴다.
  const SUPPER_BEATS = [0, 330, 600, 820, 1000, 1150, 1280, 1900, 2260, 2540, 3140]
    .map((ms, i, list) => ({ ms, get share() { const w = CHAR.jesus.ult.lastWeight; return 100 * (i === list.length - 1 ? w : 1) / (list.length - 1 + w); } }));
  const dreaming = u => u.st.dream > 0 || !!u.st.dreamed;
  /** 꿈이 이 공격을 삼킨다: 풀리지만, 이번 행동이 끝날 때까지는 모두 없던 일이 된다 */
  function wakeDream(u, ev) {
    if (!u.st.dream) return;
    u.st.dream = 0;
    u.st.dreamed = 1;
    ev.push({ t: 'dreamOff', uid: u.uid, why: 'hit' });
  }
  const seesKarma = (s, sd) => s.board[sd].some(x => x != null && CHAR[s.units[x].cid].trait === 'karma');
  /** 업보: 한 번의 행동에 하나(꿈이 막았으면 둘). 여러 번 때린 공격은 한 사람이 받은 만큼을 더해 적는다 */
  function gatherKarma(s, foe, t, raw, opts, ev) {
    if (!seesKarma(s, t.side) || CHAR[foe.cid].passive) return;
    let list = (foe.karma || []).slice();
    const tag = Math.min(foe.st.kTag || 0, list.length),
      want = dreaming(t) ? CHAR.shakyamuni.skill.dreamKarma : 1;
    for (let i = list.length - tag; i < list.length; i++) list[i] = { ...list[i], p: list[i].t === t.uid ? list[i].p + raw : Math.max(list[i].p, raw) };
    const add = want - tag;
    if (add > 0) {
      const p = tag ? list[list.length - 1].p : raw;
      for (let i = 0; i < add; i++) list.push({ p, k: opts.fu ? 'follow' : opts.kind || 'attack', t: t.uid, f: 0 });
      foe.st.kTag = want;
      while (list.length > RULES.KARMA_MAX) {
        const old = list.slice(0, -want),
          weak = old.length ? old.reduce((a, b) => (karmaPower(b) < karmaPower(a) ? b : a)) : list[0];
        list = list.filter(k => k !== weak);
      }
    }
    foe.karma = list;
    foe.st.karma = list.length;
    if (add > 0) ev.push({ t: 'karma', uid: foe.uid, n: list.length, add });
  }
  const karmaRate = k => Math.max(RULES.KARMA_MIN, RULES.KARMA_RATE - RULES.KARMA_FADE * k.f);
  const karmaPower = k => k.p * karmaRate(k);
  function fireKarma(s, u, foe, k, power, ev, i) {
    ev.push({ t: 'karmaFire', uid: foe.uid, from: u.uid, k: k.k, i });
    return dealHit(s, u.uid, foe.uid, power, ev, { attack: true, kind: 'karma', hitIndex: i, sel: 'adjacent', counter: true, noMark: true, noCut: true });
  }
  /** 대속: 그 아군 대신 해로운 효과를 받을 인물 */
  const atoner = (s, u) => {
    const j = u && u.st.atone > 0 ? s.units[u.st.atoneSrc] : null;
    return j && j.uid !== u.uid && s.board[j.side][j.slot] === j.uid ? j : null;
  };
  function bearer(s, u, ev) {
    if (!u || dreaming(u)) return u;
    const j = atoner(s, u);
    if (!j) return u;
    ev.push({ t: 'bear', uid: j.uid, from: u.uid });
    return j;
  }
  /** 이 인물의 피해를 대신 받을 아군 — 겹치면 가장 큰 것 하나만 */
  function coverOf(s, t) {
    const out = [],
      g = shareGuard(s, t),
      j = atoner(s, t);
    if (g) out.push({ g, by: 'share', rate: RULES.SHARE_RATE, cut: RULES.SHARE_CUT });
    if (j) out.push({ g: j, by: 'atone', rate: RULES.ATONE, cut: 0 });
    if (!CHAR[t.cid].passive)
      for (const x of s.board[t.side]) {
        const w = x != null && s.units[x];
        if (w && w.uid !== t.uid && w.st.shoulder > 0 && !w.st.broken) out.push({ g: w, by: 'shoulder', rate: RULES.SHOULDER, cut: RULES.SHOULDER_CUT });
      }
    return out.sort((a, b) => b.rate - a.rate)[0] || null;
  }
  /** 하중: 받은 피해가 최대 체력의 10%씩 쌓일 때마다 1 */
  function addStrain(s, u, n, ev) {
    if (!(n > 0) || u.st.load >= RULES.LOAD_MAX) return;
    u.st.strain += Math.round(n);
    const step = Math.max(1, Math.round(u.maxhp * RULES.LOAD_HP));
    while (u.st.strain >= step && u.st.load < RULES.LOAD_MAX) {
      u.st.strain -= step;
      u.st.load++;
      ev.push({ t: 'load', uid: u.uid, n: u.st.load });
      if (u.st.load % RULES.LOAD_STEP === 0 && s.phase !== 'over') queueFU(s, u.uid, 'rebound', u.uid);
    }
    if (u.st.load >= RULES.LOAD_MAX) u.st.strain = 0;
  }
  /** 예수가 처음 쓰러진 자리에 무덤이 남는다 */
  function entomb(s, u, av, ev) {
    s.sides[u.side].tombed = 1;
    const m = spawnUnit(s, u.side, 'tomb', u.slot, 'raise');
    s.board[u.side][u.slot] = null;
    m.tomb = 1;
    if (av != null) s.tl[m.uid].av = av;
    ev.push({ t: 'tomb', uid: m.uid, from: u.uid, side: u.side, slot: u.slot });
    applyFx(s, u.side, ['cleanse', 'allies'], { self: null }, ev);
  }
  function tombDay(s, u, id, ev) {
    const day = ++u.st.day,
      { side, slot } = u;
    ev.push({ t: 'tombDay', uid: u.uid, day, side });
    if (day === 1)
      for (const w of aliveUnits(s, side)) {
        const n = CHAR[w.cid].noHeal ? 0 : Math.min(Math.round((w.maxhp * RULES.TOMB_HEAL) / climaxMul(s)), w.maxhp - w.hp);
        if (n <= 0) continue;
        w.hp += n;
        ev.push({ t: 'heal', uid: w.uid, amount: n, hp: w.hp });
      }
    else if (day === 2)
      for (const w of aliveUnits(s, side)) {
        const n = Math.round(w.maxhp * RULES.TOMB_SHIELD);
        w.shield += n;
        ev.push({ t: 'shield', uid: w.uid, amount: n, shield: w.shield });
      }
    else {
      removeUnit(s, u);
      const w = spawnUnit(s, side, 'jesus', slot, 'raise');
      w.st.risen = 1;
      Object.assign(s.tl[w.uid], { av: 0, seq: s.hasteSeq++, nx: 1 });
      ev.push({ t: 'rise', uid: w.uid, from: u.uid, side, slot, cid: w.cid, hp: w.hp });
      windShield(s, w, ev);
      springTrap(s, w, ev);
    }
    if (s.tl[id]) delete s.tl[id].nx;
    endTurnTimeline(s, id);
    ev.push({ t: 'endTurn', actor: id });
    s.current = null;
    if (s.phase !== 'over') s.phase = 'ready';
    return ev;
  }
  /** 하늘이 무너지다: 아틀라스가 쓰러지면 받쳐 줄 이가 없는 하늘이 적 모두에게 떨어진다 */
  function skyfall(s, u, ev) {
    const foes = select(s, u.side, 'enemies', {}),
      raw = effAtk(u) * RULES.SKYFALL;
    if (s.phase === 'over' || !foes.length) return;
    ev.push({ t: 'skyfall', uid: u.uid, side: u.side, slot: u.slot, foes });
    for (const id of foes) {
      if (s.phase === 'over') return;
      if (s.units[id]) dealHit(s, null, id, raw, ev, { attack: true, kind: 'skyfall', sel: 'enemies', aoe: true, counter: true });
    }
  }
  /** 해로운 효과를 막아 내면 true. AI 예측은 운을 미리 보지 않고, 절반이 넘을 때만 막는다고 본다 */
  function shrug(s, u, ev) {
    if (u && dreaming(u)) {
      wakeDream(u, ev);
      ev.push({ t: 'resist', uid: u.uid, dream: true });
      return true;
    }
    const p = u ? oddsRes(s, u.side) : 0;
    if (!p || (s.evalMode ? p <= 0.5 : rngNext(s) >= p)) return false;
    ev.push({ t: 'resist', uid: u.uid });
    return true;
  }
  /** 결의: 아군이 무대를 떠날 때마다 이순신에게 하나씩 */
  function steel(s, gone, ev) {
    if (CHAR[gone.cid].summon) return;
    for (const w of aliveUnits(s, gone.side)) {
      if (CHAR[w.cid].trait !== 'odds' || w.uid === gone.uid || w.st.resolve >= RULES.RESOLVE_MAX) continue;
      w.st.resolve++;
      ev.push({ t: 'resolve', uid: w.uid, n: w.st.resolve, from: gone.uid, slot: gone.slot });
    }
  }
  /** 적응: 이 편이 그 기술(인물:종류)에 덜 맞는 비율 */
  const adaptCut = (s, sd, key) => {
    let n = 0;
    for (const x of s.board[sd]) if (x != null && s.units[x].learn) n = Math.max(n, s.units[x].learn[key] || 0);
    return Math.min(RULES.ADAPT_MAX, n * RULES.ADAPT_CUT);
  };
  /** 적이 기술로 공격하고 나면, 적응 중인 이순신이 그 기술을 하나 더 익힌다 */
  function studyMove(s, u, kind, ev) {
    const key = u.cid + ':' + kind;
    for (const w of aliveUnits(s, 1 - u.side)) {
      if (!w.st.adapt) continue;
      w.learn = { ...w.learn, [key]: ((w.learn && w.learn[key]) || 0) + 1 };
      ev.push({ t: 'adapt', uid: w.uid, cid: u.cid, kind, cut: Math.min(RULES.ADAPT_MAX, w.learn[key] * RULES.ADAPT_CUT), n: w.learn[key] });
    }
  }
  /** 필사즉생: 이순신의 다음 차례까지 그 편은 체력 1로 버틴다 */
  const stands = (s, sd) => Object.values(s.units).some(u => u.side === sd && u.st.stand);
  const holdOut = (s, u, n) => (n >= u.hp && (u.st.deathless || stands(s, u.side)) ? Math.max(0, u.hp - 1) : n);
  /** 신은 주사위를 던지지 않는다(아인슈타인): 이 편을 향한 공격에는 치명타가 없다 */
  const noDice = (s, sd) => s.board[sd].some(x => x != null && CHAR[s.units[x].cid].trait === 'certain');
  /** 피해 1회. attack=true 면 인물 공격(방패 들기 대상), 아니면 마법 고정 피해. */
  function climaxMul(s) {
    return RULES.CLIMAX_ROUND && s.round >= RULES.CLIMAX_ROUND ? 1 + RULES.CLIMAX_STEP * (s.round - RULES.CLIMAX_ROUND + 1) : 1;
  }
  /** 두 칸을 차지한 인물이 광역 공격을 두 칸에서 모두 맞으면 한 번 더, 정해진 만큼만 맞는다 */
  const BOTH_CELLS = { enemies: 1, enemyFront: 1, reach3: 1 };
  function dealHit(s, srcUid, tgtUid, raw, ev, opts) {
    const u = s.units[tgtUid],
      both = isWide(u) && opts.aoe && (opts.sel === 'quake' ? opts.cells > 1 : BOTH_CELLS[opts.sel]);
    const e = dealOne(s, srcUid, tgtUid, raw, ev, opts);
    if (both && CHAR[u.cid].secondHit > 0 && s.units[tgtUid] && s.phase !== 'over' && (srcUid == null || s.units[srcUid])) {
      const e2 = dealOne(s, srcUid, tgtUid, raw * CHAR[u.cid].secondHit, ev, Object.assign({}, opts, { noCut: true, secondCell: true }));
      if (e2) e2.second = true;
      if (e && e2) e2.pair = e.dmg;
    }
    return e;
  }
  function dealOne(s, srcUid, tgtUid, raw, ev, opts) {
    let t = s.units[tgtUid];
    if (!t) return null;
    const raw0 = raw;
    if (!opts.noClimax) raw *= climaxMul(s); // 이야기의 절정: 늦은 라운드일수록 모든 피해가 커진다
    let redirected = null,
      deflected = false;
    const srcU = srcUid != null ? s.units[srcUid] : null;
    const rangedAtk = !!opts.attack && isRanged(srcU);
    // 반탄 자세: 원거리 인물의 단일 대상 공격을 수도승이 대신 받는다
    if (rangedAtk && opts.sel === 'T' && !t.deflect && !s.assault) {
      const m = s.board[t.side].map(x => (x != null ? s.units[x] : null)).find(x => x && x.deflect);
      if (m) {
        redirected = t.uid;
        deflected = true;
        t = m;
      }
    }
    // 방패 들기 (관통은 무시)
    if (!deflected && opts.attack && opts.sel !== 'belly' && opts.sel !== 'behind' && opts.sel !== 'adjacent' && slotRow(t.slot) === 1) {
      const guardUid = occupant(s, t.side, slotCol(t.slot));
      const g = guardUid != null && s.units[guardUid];
      if (g && g.guard) {
        redirected = t.uid;
        t = g;
      }
    }
    if (opts.attack && srcU && srcU.side !== t.side) collectCoins(s, srcU, opts.kind, ev);
    if (opts.attack && srcU && srcU.side !== t.side && opts.sel !== 'belly') gatherKarma(s, srcU, t, raw0, opts, ev);
    if (dreaming(t) && (opts.attack ? !srcU || srcU.side !== t.side : opts.kind === 'spell')) {
      wakeDream(t, ev);
      const h = popBubble(t, srcUid, opts.kind, ev, { redirectedFrom: redirected, deflected, hitIndex: opts.hitIndex || 0, spell: opts.spell, linkFrom: opts.from, shareFrom: opts.from, fu: opts.fu });
      h.dream = true;
      return h;
    }
    if (t.st.bubble && !opts.billyPierce) return popBubble(t, srcUid, opts.kind, ev, {
      redirectedFrom:redirected, deflected, hitIndex:opts.hitIndex || 0, spell:opts.spell, extra:opts.extra,
      linkFrom:opts.from, shareFrom:opts.from, fu:opts.fu
    });
    let mult = 1,
      markUsed = false,
      exposeUsed = false;
    // 경계: 적의 공격·마법에 맞을 때마다 쌓이고, 쌓인 만큼 이번 피해를 줄인다 (한 번의 행동은 몇 번을 때려도 1번으로 셈). 다운 중엔 없음
    let vigM = 1;
    {
      const vg = CHAR[t.cid].vig || 0,
        foe = opts.attack ? srcU && srcU.side !== t.side : opts.kind === 'spell';
      if (vg && foe && !(t.st.broken > 0) && !(opts.attack && CHAR[srcU.cid].brk)) {
        const hk = (s.stats ? s.stats.actions : 0) + ':' + (srcUid == null || s.assault ? 'S' : srcUid); // 합동 공격은 여럿이 때려도 한 번으로 셈
        if (t.st.vigKey !== hk) {
          t.st.vigKey = hk;
          t.st.vigUse = t.st.vigN || 0;
          t.st.vigN = Math.min(RULES.VIG_MAX, (t.st.vigN || 0) + 1);
        }
        vigM = 1 - vg * Math.min(RULES.VIG_MAX, t.st.vigUse || 0);
      }
    }
    if (t.st.mark > 0 && !opts.noMark) {
      mult *= 1 + RULES.MARK_UP;
      t.st.mark--;
      markUsed = true;
    }
    if (t.st.expose > 0 && !opts.noMark) {
      mult *= 1 + RULES.EXPOSE_UP;
      t.st.expose--;
      exposeUsed = true;
    }
    const downed = t.st.broken > 0 && opts.kind !== 'break';
    if (downed) mult *= RULES.BREAK_VULN; // 다운: 받는 피해 1.2배
    if (t.st.corrode > 0) mult *= 1 + RULES.CORRODE_UP; // 부식
    const bountied = t.st.bounty > 0;
    if (bountied) mult *= 1 + RULES.BOUNTY_UP; // 현상금
    // 표적 사냥(암살자·저격수·도적): 영웅·전설 인물을 치면 더 세게
    let hunted = false;
    if (opts.attack && srcU && srcU.side !== t.side && CHAR[srcU.cid].hunt && isGrand(CHAR[t.cid])) {
      hunted = true;
      mult *= 1 + CHAR[srcU.cid].hunt;
    }
    // 외톨이 사냥(사냥꾼)
    const lone = !!opts.attack && !!srcU && srcU.side !== t.side && CHAR[srcU.cid].trait === 'lone' && isAlone(s, t);
    if (lone) mult *= 1 + CHAR.hunter.loneUp;
    if (opts.attack && srcU && srcU.st.calm && srcU.side !== t.side) mult *= 1 - RULES.CALM; // 잠잠하라
    if (t.st.load >= 3*RULES.LOAD_STEP) mult *= 1 - RULES.LOAD_CUT; // 하중 9
    if(t.st.oath)mult*=1-CHAR.heimdall.skill.oathCut;
    if (t.st.vow > 0) mult *= 1 - RULES.VOW_CUT; // 맞받아치기
    const known = opts.attack && srcU && srcU.side !== t.side ? adaptCut(s, t.side, srcU.cid + ':' + opts.kind) : 0;
    if (known) mult *= 1 - known; // 적응
    const fit = opts.attack && srcU && srcU.side !== t.side && t.evo ? Math.min(1, (t.evo[elementOf(srcU)] || 0) * RULES.EVO_CUT) : 0;
    if (fit) mult *= 1 - fit; // 자연선택
    // 질주(돌격 기병): 나보다 느린 적일수록 세게 — 속도 차이 10마다 +10% (최대 +50%)
    let gallop = 0;
    if (opts.attack && srcU && srcU.side !== t.side && CHAR[srcU.cid].trait === 'gallop') {
      const gap = unitSpeed(srcU) - unitSpeed(t);
      if (gap >= 10) {
        gallop = Math.round(Math.min(RULES.GALLOP_MAX, Math.floor(gap / 10) * RULES.GALLOP_STEP) * 100) / 100;
        mult *= 1 + gallop;
      }
    }
    let dmg,
      crit = false;
    const sure = !!srcU && srcU.side !== t.side && noDice(s, t.side);
    if (opts.attack) {
      // 치명타 (AI 예측용 복제 상태에서는 굴리지 않고 기대값으로 계산 → 운을 미리 보지 않음)
      if (srcU) {
        const moon = srcU.side !== t.side && fieldOn(s, t.side, 'moon');
        const rate = sure
          ? 0
          : srcU.st.aim > 0 || (srcU.cid==='orthros' && srcU.st.blue && t.st.frozen)
            ? 1
            : Math.min(
                1,
                RULES.CRIT_RATE +
                  (srcU.st.pact ? CHAR.morgana.skill.pactCrit : 0) + RULES.FOCUS_RATE * srcU.st.focus_n +
                  RULES.ASTRO_RATE * (srcU.st.astroN || 0) +
                  (opts.critBonus || 0) +
                  (moon ? RULES.FIELD.MOON_CRIT : 0),
              );
        const cm =
          1 +
          RULES.CRIT_DMG +
          (CHAR[srcU.cid].critDmg || 0) +
          RULES.FERVOR_DMG * srcU.st.fervor_n +
          RULES.ASTRO_DMG * (srcU.st.astroN || 0) +
          (moon ? RULES.FIELD.MOON_CDMG : 0);
        if (s.evalMode) mult *= 1 + rate * (cm - 1);
        else if (rngNext(s) < rate) {
          crit = true;
          mult *= cm;
          if (moon) opts.moonCrit = true;
        }
      }
      // 경계는 치명타로 꿰뚫린다 (AI 예측 상태에서는 치명타 확률만큼 기대값)
      if (vigM < 1) {
        if (s.evalMode && srcU) {
          const r0 = sure
            ? 0
            : srcU.st.aim > 0
              ? 1
              : Math.min(1, RULES.CRIT_RATE + RULES.FOCUS_RATE * srcU.st.focus_n + RULES.ASTRO_RATE * (srcU.st.astroN || 0) + (opts.critBonus || 0));
          mult *= 1 - (1 - vigM) * (1 - r0);
        } else if (!crit) mult *= vigM;
      }
      const def = opts.billyPierce?0:Math.min(0.9, defOf(t) + (t.guard ? RULES.GUARD_DEF : 0) + oddsDef(s, t.side)) * (1 - (opts.pierce || 0)) * (srcU ? Math.max(0, 1 - RULES.PIERCE * srcU.st.pierce_n) : 1); // 파갑 신무: 방어 무시
      // 짧은 연타의 반올림 오차를 다음 타격으로 넘긴다. 광역의 각 대상과 두 번째 칸은 따로 센다.
      const precise = raw * (1 - def) * mult, carry = opts.supperCarry;
      if (carry) {
        const cell = opts.secondCell ? 1 : 0;
        const amount = precise + carry[cell];
        dmg = Math.max(1, Math.round(amount + 1e-9));
        carry[cell] = amount - dmg;
      } else dmg = Math.max(1, Math.round(precise));
    } else {
      mult *= vigM;
      dmg = Math.max(1, Math.round(opts.exact ? raw : raw * mult));
    }
    // 반사의 거울: 이 공격은 받지 않고 공격한 적에게 그대로 되돌린다
    let mirrored = 0;
    if (t.st.mirror > 0 && opts.attack && srcU && srcU.side !== t.side) {
      t.st.mirror = 0;
      mirrored = dmg;
      dmg = 0;
    }
    // 반탄 특성: 원거리 공격은 절반만 받고 막은 만큼 되돌림
    let reflect = 0;
    if (rangedAtk && CHAR[t.cid].trait === 'reflect') {
      reflect = Math.floor(dmg * RULES.REFLECT);
      dmg -= reflect;
    }
    // 고통 분담(성배 기사): 적에게 받는 피해 일부를 성배 기사가 대신 받는다
    let shareU = null,
      cover = null,
      shareN = 0;
    if (
      dmg > 1 &&
      !mirrored &&
      !opts.link &&
      (opts.attack ? srcU && srcU.side !== t.side : opts.kind === 'spell' || opts.kind === 'break' || opts.kind === 'superbreak')
    ) {
      cover = opts.sel==='belly'?null:coverOf(s, t);
      if (cover) {
        shareN = Math.round(dmg * cover.rate);
        if (shareN > 0) {
          shareU = cover.g.uid;
          dmg -= shareN;
        }
      }
    }
    const absorbed = opts.billyPierce?0:Math.min(t.shield, dmg);
    t.shield -= absorbed;
    // 축복 방어막(성기사): 보통 방어막 다음에 깎인다
    const wardAbs = opts.billyPierce?0:Math.min(t.ward || 0, dmg - absorbed);
    if (wardAbs > 0) {
      t.ward -= wardAbs;
      if (t.ward <= 0) {
        t.ward = 0;
        t.st.wardT = 0;
      }
    }
    const hpWound = dmg - absorbed - wardAbs,
      hpLoss = holdOut(s, t, hpWound),
      hpBefore = t.hp;
    if(t.cid==='faust' && t.st.manuscript===3 && hpLoss>0)t.st.written=0;
    if(srcU?.cid==='faust'&&srcU.st.manuscript===1&&srcU.side!==t.side&&opts.attack&&['basic','skill'].includes(opts.kind)){
      const key='|'+t.uid+'|';
      if(!srcU.st.readers.includes(key)){srcU.st.readers+=key;srcU.st.written++;}
    }
    t.hp -= hpLoss;
    if (opts.kind !== 'break' && opts.kind !== 'superbreak' && !opts.noUlt)
      t.ult = Math.min(ultMaxOf(t), t.ult + (OWN_ULT[CHAR[t.cid].trait] ? 0 : opts.kind === 'share' ? 5 : RULES.ULT_HIT));
    // 약점 격파: 약점 속성 인물의 공격은 실드를 깎는다 (마법·화상·독·반사는 깎지 않음)
    let toughLoss = 0,
      weakHit = false;
    if (opts.attack && srcU && srcU.side !== t.side && !mirrored && t.toughMax > 0 && !t.st.broken && t.hp > 0) {
      weakHit = srcU.st.imbue > 0 || unitWeakTo(t, srcU); // 속성 부여: 어떤 적에게나 약점
      const cut = opts.noCut
        ? 0
        : weakHit || opts.breakAnyEl
          ? Math.round(
              RULES.BREAK_CUT *
                (opts.aoe ? RULES.AOE_CUT : 1) *
                (1 + (opts.breakBonus || 0) + (CHAR[srcU.cid].brk || 0) + RULES.BRKUP * srcU.st.brkup_n),
            )
          : 0; // 광역은 절반 · 격파 전문 보너스
      if (cut > 0) {
        toughLoss = Math.min(t.tough, cut);
        t.tough -= toughLoss;
      }
    }
    // 담금질(대장장이): 이미 다운된 적을 치면, 실드 대신 깎았을 양만큼 초격파 추가 피해
    let superCut = 0;
    if (downed && opts.attack && srcU && srcU.side !== t.side && !mirrored && t.toughMax > 0 && t.hp > 0 && CHAR[srcU.cid].trait === 'temper') {
      const w = srcU.st.imbue > 0 || unitWeakTo(t, srcU);
      superCut = w || opts.breakAnyEl ? Math.round(RULES.BREAK_CUT * (1 + (opts.breakBonus || 0) + RULES.BRKUP * srcU.st.brkup_n)) : 0;
    }
    const src = srcUid != null ? s.units[srcUid] : null;
    if (src) {
      src.dmgDealt += hpLoss;
      if (s.stats) {
        const sp = s.stats.spawns.find(x => x.uid === src.uid);
        if (sp) sp.dmg += Math.min(hpLoss, hpLoss + Math.min(0, t.hp));
      }
    }
    // 그림자: 광역 공격(지정 대상이 아닌 공격·마법)이나 필드 피해를 받으면 투명이 풀린다
    let revealed = false;
    if (t.stealth && opts.aoe) {
      t.stealth = false;
      revealed = true;
    }
    const e = {
      t: 'hit',
      hunt: hunted,
      src: srcUid,
      uid: t.uid,
      dmg,
      absorbed,
      hpLoss,
      slower:!!(opts.attack && srcU && srcU.side!==t.side && unitSpeed(srcU)>unitSpeed(t)),
      hp: Math.max(0, t.hp),
      shield: t.shield,
      ult: t.ult,
      vig: t.st.vigN || 0,
      vigCut: vigM < 1 && !crit ? Math.round((1 - vigM) * 100) : 0,
      redirectedFrom: redirected,
      deflected,
      crit,
      reflected: reflect,
      corrode: t.st.corrode > 0,
      mark: markUsed,
      expose: exposeUsed,
      kind: opts.kind || 'attack',
      spell: opts.spell || null,
      hitIndex: opts.hitIndex || 0,
      revealed,
      frozen: t.st.frozen > 0,
      bounty: bountied,
      mirrored,
      toughLoss,
      tough: t.tough,
      toughMax: t.toughMax,
      weak: weakHit,
      downed,
      wardAbs,
      ward: t.ward || 0,
      fu: opts.fu || null,
      gallop,
      lone,
      pursuit: !!opts.pursuit,
      engrave: opts.engrave || 0,
      link: !!opts.link,
      linkFrom: opts.from != null ? opts.from : null,
      moon: !!opts.moonCrit,
      sbCut: opts.sbCut || 0,
      shared: shareN,
      shareTo: shareU,
      shareFrom: opts.kind === 'share' ? opts.from : null,
    };
    if (hpLoss < hpWound) e.stood = true; // 필사즉생으로 버팀
    if (known) e.adapt = Math.round(known * 100);
    if (fit) e.fit = Math.round(fit * 100);
    ev.push(e);
    fillCup(s,t,Math.min(hpLoss,hpBefore),ev);
    if (t.st.lift && t.hp > 0 && opts.kind !== 'fall' && (opts.attack ? srcU && srcU.side !== t.side : opts.kind === 'spell')) addGrav(s, t, ev, srcUid);
    if (CHAR[t.cid].trait === 'evolve' && t.hp > 0 && opts.attack && srcU && srcU.side !== t.side && !mirrored) {
      const act = (s.stats ? s.stats.actions : 0) + ':' + srcUid;
      if (t.st.evoKey !== act) {
        t.st.evoKey = act;
        learnFrom(s, t, srcU, 'hit', ev);
      }
    }
    if (hpLoss > 0 && t.hp > 0) wakeGravity(s, t);
    if (CHAR[t.cid].trait === 'burden' && t.hp > 0) addStrain(s, t, opts.burden || dmg, ev);
    // 특성 추가 공격 예약: 흡혈귀 피의 갈증 (체력이 깎일 때마다 1칸) / 검무사 연무 (적 인물이 절반 아래로 떨어질 때)
    if (hpLoss > 0 && t.hp > 0 && !CHAR[t.cid].summon) {
      if (CHAR[t.cid].trait === 'thirst') {
        raiseThirst(s,t,ev);
      }
      const threshold = CHAR.bladedancer.comboBelow;
      if (hpBefore / t.maxhp > threshold && t.hp / t.maxhp <= threshold) {
        let any = false;
        for (const x of s.board[1 - t.side])
          if (x != null && s.units[x] && CHAR[s.units[x].cid].trait === 'combo') {
            queueFU(s, x, 'combo', t.uid);
            any = true;
          }
        if (any) ev.push({ t: 'halfDrop', uid: t.uid });
      }
    }
    const monkUid = t.uid,
      monkSide = t.side;
    if (
      opts.attack &&
      srcU &&
      srcU.side !== t.side &&
      t.st.taunt > 0 &&
      t.st.flagSrc &&
      s.units[t.st.flagSrc - 1] &&
      s.units[t.st.flagSrc - 1].side === t.side
    ) {
      const fb = s.units[t.st.flagSrc - 1];
      const g0 = fb.ult;
      fb.ult = Math.min(ultMaxOf(fb), fb.ult + RULES.FLAG_ULT);
      if (fb.ult > g0) ev.push({ t: 'ultGain', uid: fb.uid, ult: fb.ult, n: fb.ult - g0, flag: true });
    } // 기수의 긍지
    const linkP = !opts.link && dmg > 0 && !mirrored && t.st.link > 0 && t.linkTo != null ? t.linkTo : null; // 운명의 실: 묶인 짝도 50%
    if (t.hp <= 0) {
      if(!rekindle(s,t,ev)){
        e.killed = true;
        killUnit(s, t, ev, srcUid);
      }
    } else if (toughLoss > 0 && t.tough <= 0 && s.phase !== 'over' && s.units[t.uid] && s.units[srcU.uid]) breakUnit(s, srcU, t, ev);
    if (superCut > 0 && s.phase !== 'over' && s.units[t.uid] && s.units[srcU.uid]) {
      ev.push({ t: 'superbreak', uid: t.uid, src: srcU.uid, cut: superCut, x: opts.superMul || 1 });
      dealHit(s, srcU.uid, t.uid, effAtk(srcU) * RULES.SUPER_PER * (superCut / RULES.BREAK_CUT) * (opts.superMul || 1), ev, {
        attack: false,
        kind: 'superbreak',
        noMark: true,
        sbCut: superCut,
      });
    }
    if (linkP != null && s.phase !== 'over' && s.units[linkP])
      dealHit(s, null, linkP, Math.max(1, Math.round(dmg * RULES.LINK_SHARE)), ev, {
        attack: false,
        kind: 'link',
        link: true,
        noClimax: true,
        noMark: true,
        from: monkUid,
      });
    if (shareU != null && s.phase !== 'over' && s.units[shareU])
    {
      const h = dealHit(s, srcUid, shareU, shareN * (1 - cover.cut) * (1 - defOf(s.units[shareU])), ev, {
        attack: false,
        kind: 'share',
        noClimax: true,
        noMark: true,
        from: monkUid,
        burden: shareN,
      });
      if (h && cover.by !== 'share') h.by = cover.by;
      // 대속: 대신 받은 고통이 다른 아군의 회복이 된다
      if (h && cover.by === 'atone' && s.phase !== 'over')
        for (const w of aliveUnits(s, monkSide)) {
          const n = w.uid === monkUid || w.uid === shareU || CHAR[w.cid].noHeal ? 0 : Math.min(Math.round((h.dmg * RULES.ATONE_HEAL) / climaxMul(s)), w.maxhp - w.hp);
          if (n <= 0) continue;
          w.hp += n;
          ev.push({ t: 'heal', uid: w.uid, amount: n, hp: w.hp });
        }
    }
    // 반격(결투가): 지정 공격을 맞고 버티면 공격한 적을 곧바로 되받아침. 반격은 다시 반격되지 않는다.
    if (srcU && opts.attack && !opts.counter && !mirrored && (CHAR[t.cid].trait === 'counter' || t.st.horn) && srcU.side !== t.side && !s.assault) {
      const natural=CHAR[t.cid].trait==='counter' && opts.sel==='T' && (CHAR[srcU.cid].reach==='melee'||t.st.vow>0);
      if (CHAR[t.cid].trait==='counter' && opts.sel === 'T' && !srcU.st.grudge) {
        srcU.st.grudge = 1;
        ev.push({ t: 'status', uid: srcU.uid, key: 'grudge', n: 1, total: 1 });
      }
      if (
        (natural || t.st.horn) &&
        s.phase !== 'over' &&
        s.units[t.uid] &&
        s.units[srcUid] &&
        !t.st.broken &&
        !t.st.frozen &&
        !t.st.stun
      ) {
        // 다운·빙결·기절 중에는 반격하지 못함
        ev.push({ t: 'counterStart', uid: t.uid, target: srcUid, vow: t.st.vow > 0 });
        const power=(natural?(t.st.vow?RULES.VOW_COUNTER:RULES.COUNTER):0)+(t.st.horn ? CHAR.heimdall.ult.hornPower : 0);
        if(t.st.horn)grant(s,t,'horn',0,null,ev);
        dealHit(s, t.uid, srcUid, effAtk(t)*power*(t.st.oath?1+CHAR.heimdall.skill.oathBoost:1), ev, {
          attack: true,
          kind: 'counter',
          counter: true,
          sel: 'T',
        });
        for(const id of s.board[t.side]){
          const w=s.units[id];if(!w||w.cid!=='heimdall'||!s.units[t.uid])continue;
          t.shield+=CHAR.heimdall.watchShield;ev.push({t:'shield',uid:t.uid,amount:CHAR.heimdall.watchShield,shield:t.shield});
          const gain=Math.min(CHAR.heimdall.watchGauge,ultMaxOf(w)-w.ult);
          if(gain>0){w.ult+=gain;ev.push({t:'ultGain',uid:id,ult:w.ult,n:gain});}
        }
      }
    }
    if (mirrored > 0 && s.phase !== 'over' && s.units[srcUid])
      dealHit(s, s.units[monkUid] ? monkUid : null, srcUid, mirrored, ev, { attack: false, kind: 'mirror' });
    if (reflect > 0 && s.phase !== 'over' && s.units[srcUid])
      dealHit(s, s.units[monkUid] ? monkUid : null, srcUid, reflect, ev, { attack: false, kind: 'reflect' });
    return e;
  }

  /** 새길 속성 고르기: 내 필드 인물들의 속성 중 그 적의 약점이 아닌 것, 가장 많은 인물이 가진 속성 (같으면 공격력 합이 큰 쪽) */
  /** 광역 궁극기의 남는 몫: 빈칸으로 갈 공격을 살아 있는 적에게 다시 쏜다 — 적게 맞은 적, 체력 낮은 적부터 고르게 */
  function volleyExtra(s, src, used, rawFn, ev, ctx) {
    let left = VOLLEY_N - used;
    if (left <= 0) return;
    const cnt = {};
    let first = true;
    while (left-- > 0) {
      if (s.phase === 'over' || !s.units[src.uid]) return;
      const pool = s.board[1 - src.side].filter(x => x != null && s.units[x] && !CHAR[s.units[x].cid].passive).map(x => s.units[x]);
      if (!pool.length) return;
      pool.sort((a, b) => (cnt[a.uid] || 0) - (cnt[b.uid] || 0) || a.hp - b.hp || a.slot - b.slot);
      const t = pool[0];
      cnt[t.uid] = (cnt[t.uid] || 0) + 1;
      if (first) {
        ev.push({ t: 'volley', uid: src.uid, n: left + 1 });
        first = false;
      }
      const he = dealHit(s, src.uid, t.uid, rawFn(), ev, {
        attack: true,
        kind: ctx.kind,
        hitIndex: 1,
        sel: 'enemies',
        aoe: true,
        critBonus: ctx.critBonus,
        noCut: true,
      }); // 빈칸 몫은 실드를 깎지 않음
      if (he) {
        he.extra = true;
        ctx.dealt = (ctx.dealt || 0) + he.dmg;
      }
    }
  }
  function pickImplant(s, side, t) {
    const tally = {};
    for (const x of realUnits(s, side)) {
      const el = CHAR[x.cid].el;
      if (!el) continue;
      const k = tally[el] || (tally[el] = { n: 0, atk: 0 });
      k.n++;
      k.atk += effAtk(x);
    }
    const own = t.cid && CHAR[t.cid].el ? WEAK[CHAR[t.cid].el] : [];
    let best = null,
      bk = null;
    for (const el in tally) {
      if (own.indexOf(el) >= 0) continue;
      const k = tally[el];
      if (!bk || k.n > bk.n || (k.n === bk.n && k.atk > bk.atk)) {
        best = el;
        bk = k;
      }
    }
    return best;
  }
  /** 약점 격파: 다운 상태로 만들고 격파 피해(공격한 인물 공격력 × 0.8, 방어 무시)를 준다 */
  function breakUnit(s, srcU, t, ev) {
    quakeStop(s, t, ev, 'break');
    t.st.broken = 1;
    t.tough = 0;
    t.st.press = t.st.pressed = 0;
    const sc = CHAR[srcU.cid];
    ev.push({ t: 'break', uid: t.uid, src: srcU.uid, el: elementOf(srcU), tel: elementOf(t), side: t.side });
    // 방어 태세 붕괴: 방어막·방패 들기·도발·경계가 모두 풀린다
    if (t.shield > 0) {
      ev.push({ t: 'shieldOff', uid: t.uid, amount: t.shield, why: 'break' });
      t.shield = 0;
    }
    if (t.guard) {
      t.guard = false;
      ev.push({ t: 'guardOff', uid: t.uid, why: 'break' });
    }
    if (t.st.taunt) {
      t.st.taunt = 0;
      t.st.flagSrc = 0;
      ev.push({ t: 'tauntOff', uid: t.uid, why: 'break' });
    }
    if (t.st.vigN) {
      t.st.vigN = 0;
      t.st.vigKey = null;
      ev.push({ t: 'vigil', uid: t.uid, n: 0 });
    }
    if (t.st.share) {
      t.st.share = 0;
      ev.push({ t: 'shareOff', uid: t.uid, why: 'break' });
    }
    if (t.st.shoulder) {
      t.st.shoulder = 0;
      ev.push({ t: 'shoulderOff', uid: t.uid, why: 'break' });
    }
    // 다운: 실드 최대치만큼 행동 순서에서 뒤로 밀린다 (실드 60이면 한 차례 통째로)
    if (s.tl[t.uid]) {
      const push = Math.max(RULES.DOWN_MIN, (t.toughMax || 0) / RULES.DOWN_REF);
      s.tl[t.uid].av += baseAV(t) * push;
      ev.push({ t: 'downPush', uid: t.uid, pct: Math.round(push * 100) });
    }
    if (s.stats) s.stats.breaks = (s.stats.breaks || 0) + 1;
    // 일제 포격(투석병): 적이 약점 격파될 때마다 포탄 +1, 4개면 추가 공격 예약
    for (const x of s.board[1 - t.side]) {
      const w = x != null && s.units[x];
      if (!w || CHAR[w.cid].trait !== 'salvo') continue;
      if (w.st.salvo < RULES.SALVO_MAX) {
        w.st.salvo++;
        ev.push({ t: 'salvo', uid: w.uid, n: w.st.salvo, why: 'break', from: t.uid });
      }
      if (w.st.salvo >= RULES.SALVO_MAX && !w.st.salvoQ) {
        w.st.salvoQ = 1;
        queueFU(s, w.uid, 'salvo', t.uid);
      }
    }
    dealHit(
      s,
      srcU.uid,
      t.uid,
      effAtk(srcU) *
        RULES.BREAK_MUL *
        ((t.toughMax || RULES.BREAK_TOUGH_REF) / RULES.BREAK_TOUGH_REF) *
        (1 + (sc.breakDmg || 0) + RULES.BRKDMG * srcU.st.brkup_n),
      ev,
      { attack: false, kind: 'break', noMark: true },
    ); // 실드가 컸을수록 크게 다침
  }

  function toBack(s, uids, ev) {
    uids = uids.filter(u => s.tl[u]);
    if (!uids.length) return;
    let M = 0;
    for (const id in s.tl) {
      if (uids.indexOf(+id) >= 0 || uids.indexOf(id) >= 0) continue;
      let av = s.tl[id].av;
      if (String(id) === String(s.current) && s.pendingExtra !== id) av = actorBase(s, id);
      M = Math.max(M, av);
    }
    uids.sort((a, b) => s.tl[a].av - s.tl[b].av || s.tl[a].seq - s.tl[b].seq);
    uids.forEach((u, i) => {
      const before = s.tl[u].av;
      s.tl[u].av = M + 1 + i;
      s.tl[u].seq = s.seq++;
      ev.push({ t: 'tlShift', uid: u, kind: 'back', before, after: s.tl[u].av });
    });
  }

  const AOE_SEL = { kaelThree:true, low3: true, enemies: true, enemyFront: true, adjacent: true, behind: true, chain2: true, reach3: true };
  /** 음표(모차르트): 음표 수(notes)만큼 나뉘어 떨어지고, 저마다 낮은 확률로 강한 음이 된다. add: 강한 음의 추가 피해 (AI 예측은 기대값) */
  function rollNotes(s, src, kind) {
    const n = (CHAR[src.cid][kind] || {}).notes || 1,
      strong = [];
    if (s.evalMode) return { n, strong, add: n * RULES.FORTE_RATE * RULES.FORTE_MUL };
    for (let i = 0; i < n; i++) if (rngNext(s) < RULES.FORTE_RATE) strong.push(i);
    return { n, strong, add: strong.length * RULES.FORTE_MUL };
  }
  /** 친 뒤: 음표마다의 몫을 적어 두고(화면이 음에 맞춰 나눠 보여 준다), 강한 음이 울렸으면 기절시킨다 */
  function ringNotes(s, h, r, base, ev) {
    if (!h || h.bubble || h.mirrored) return;
    h.strong = r.strong;
    h.notes = Array.from({ length: r.n }, (_, i) => base / r.n + (r.strong.includes(i) ? RULES.FORTE_MUL : 0));
    if (!r.strong.length || s.phase === 'over') return;
    const u = bearer(s, s.units[h.uid], ev);
    if (!u || CHAR[u.cid].passive || u.st.stun || u.st.shoulder || shrug(s, u, ev)) return;
    u.st.stun = 1;
    ev.push({ t: 'stun', uid: u.uid });
  }
  /** 서리 쌓기. 5가 되면 얼어붙고 서리는 0. 이미 얼어 있으면 쌓이지 않는다. */
  function addFrost(s, u, n, ev, coldBonus=0) {
    u = bearer(s, u, ev);
    if (!u || u.st.frozen || u.st.shoulder || shrug(s, u, ev)) return;
    if(u.st.burn) n+=coldBonus;
    u.st.frost = Math.min(RULES.FROST_MAX, u.st.frost + n);
    ev.push({ t: 'status', uid: u.uid, key: 'frost', n, total: u.st.frost });
    if (u.st.frost >= RULES.FROST_MAX) {
      u.st.frost = 0;
      u.st.frozen = 1;
      ev.push({ t: 'freeze', uid: u.uid });
    }
  }
  /** 곡예사 공중제비: 자리를 옮기면(누가 옮겼든) 다음 공격 피해 +40% (겹치지 않음) */
  // 순환선의 좌표는 적의 편성 기준. 이벤트에는 출발 시점의 편성을 고정한다.
  const TOY_TRACK=[0,1,2,5,4,3];
  function runTrain(s,u,steps,ev){
    if(!u||u.cid!=='toto'||s.phase==='over')return;
    const st=u.st,dir=st.railDir,cars=st.cars,express=steps===6,seen=new Set();
    const route={t:'rail',uid:u.uid,side:1-u.side,start:st.train,dir,cars,steps,express,stops:[]};
    ev.push(route);
    for(let i=0;i<steps&&s.units[u.uid]&&s.phase!=='over';i++){
      st.train=(st.train+6+dir)%6;
      const stop=[];route.stops.push(stop);
      for(let j=0;j<=(express?0:cars)&&s.units[u.uid]&&s.phase!=='over';j++){
        const slot=TOY_TRACK[(st.train+6-j*dir)%6],id=occupant(s,1-u.side,slot);
        if(id==null||seen.has(j+':'+id))continue;
        seen.add(j+':'+id);stop.push(slot);
        const hit=dealHit(s,u.uid,id,effAtk(u)*(express?1.3+.4*cars:j?.35:.7),ev,{attack:true,kind:express?'ult':steps===2?'skill':'follow',aoe:true});
        if(hit){hit.rail=route.stops.length;hit.railSteps=steps;}
        if(!express&&hit&&hit.dmg>0&&st.cars<3&&++st.tickets>=3){st.tickets=0;st.cars++;}
      }
    }
    if(express)st.cars=st.tickets=0;
  }
  function crossHit(s,side,slot,ev,center,mul,opts){
    const seen=new Set();
    for(const k of [slot,slot-3,slot+3,slot-1,slot+1]){
      if(k<0||k>5||Math.abs(k%3-slot%3)>1||s.phase==='over')continue;
      const id=occupant(s,side,k);
      if(id==null||seen.has(id))continue;
      seen.add(id);
      dealHit(s,null,id,center*(k===slot?1:mul),ev,opts);
    }
  }
  function printPage(s,u,ev,large){
    const card=u.st.printCard,slot=u.st.printSlot;
    if(!card)return;
    u.st.printCard='';u.st.printSlot=-1;
    const miss=occupant(s,1-u.side,slot)==null;
    ev.push({t:'printPage',uid:u.uid,side:1-u.side,slot,card,large,miss});
    if(miss)return;
    const raw=SPELL[card].fx[0][2],opts={attack:false,kind:'spell',spell:card};
    if(large)crossHit(s,1-u.side,slot,ev,2*raw,.5,opts);
    else dealHit(s,null,occupant(s,1-u.side,slot),raw*1.5,ev,opts);
  }
  function validHost(v){return !v.st.spore&&(v.st.burn||v.st.poison||v.st.dirge);}
  function growSpore(s,u,ev,hit){
    if(!u.st.spore||u.st.skipGrowth||!s.units[u.uid]||!hit||!hit.hpLoss||s.phase==='over')return;
    u.st.skipGrowth=true;
    const n=++u.st.spore;
    ev.push({t:'bloomSpore',uid:u.uid,n});
    if(n===4){
      u.st.spore=0;
      crossHit(s,u.side,u.slot,ev,u.st.sporeAtk*2,.4,{attack:false,kind:'spore'});
    }
  }

  function onMoved(s, u, ev) {
    if(u?.cid==='veil'&&u.st.veilAt!==u.slot){
      u.st.shades=(u.st.shades+u.st.veilAt).slice(-4);u.st.veilAt=u.slot;
    }
    springTrap(s, u, ev);
    if (u && CHAR[u.cid].trait === 'flip' && !u.st.flip) {
      u.st.flip = 1;
      ev.push({ t: 'flip', uid: u.uid, on: true });
    }
  }
  /** 숨은 덫: 그 칸에 새로 들어온 인물이 밟는다 (허수아비가 밟으면 덫만 사라짐) */
  function springTrap(s, u, ev) {
    const i = s.traps.findIndex(t => t.side === u.side && cellsOf(u).includes(t.slot));
    if (i < 0 || !s.units[u.uid]) return;
    const { slot } = s.traps[i];
    s.traps = s.traps.filter((_, k) => k !== i);
    if (!CHAR[u.cid].passive && !u.st.shoulder && !shrug(s, u, ev)) u.st.snare = 1;
    ev.push({ t: 'trapSpring', uid: u.uid, side: u.side, slot, held: u.st.snare });
  }
  /** 손의 인물을 무대에 세운다. 바통 터치로 돌아왔던 인물은 그때의 체력으로 나온다 */
  function enterField(s, sd, cid, slot, ev) {
    const bench = s.sides[sd].bench,
      u = spawnUnit(s, sd, cid, slot, 'summon'),
      i = bench.findIndex(b => b.cid === cid);
    if (i >= 0) {
      const { hp, form } = bench[i];
      s.sides[sd].bench = bench.filter((_, k) => k !== i);
      if (form) wearForm(s, u, form);
      u.hp = Math.min(hp, u.maxhp);
    }
    ev.push({ t: 'summon', uid: u.uid, side: sd, slot: u.slot, cid: u.cid, hp: u.hp });
    windShield(s,u,ev);
    arriveFlowers(s, u, ev);
    if (isGrand(CHAR[u.cid]))
      for (const x of s.board[1 - sd]) {
        const w = x != null && s.units[x];
        if (w && CHAR[w.cid].hunt) applyFx(s, 1 - sd, ['next', 'T'], { self: null, target: { uid: x }, bonus: 0 }, ev);
      }
    springTrap(s, u, ev);
    return u;
  }
  /** 운명의 실 풀기 — 한쪽이 풀리면 짝도 함께 풀린다 */
  function unlink(s, u, ev, why) {
    if (!u || !(u.st.link > 0 || u.linkTo != null)) return;
    const p = u.linkTo != null ? s.units[u.linkTo] : null;
    u.st.link = 0;
    u.linkTo = null;
    if (p && p.linkTo === u.uid) {
      p.st.link = 0;
      p.linkTo = null;
    }
    ev.push({ t: 'linkOff', uid: u.uid, other: p ? p.uid : null, why });
  }
  /** 운명의 실은 묶인 인물이 행동할 때마다 1씩 줄고, 0이 되면 짝과 함께 풀린다 */
  function tickLink(s, u, ev) {
    if (!(u.st.link > 0)) return;
    if (--u.st.link <= 0) unlink(s, u, ev, 'time');
    else ev.push({ t: 'linkTick', uid: u.uid, n: u.st.link });
  }
  /** 서커스 행진 배치 문자열 'uid:slot,uid:slot,…' (uid 순) */
  function parseLayout(str) {
    return String(str || '')
      .split(',')
      .filter(Boolean)
      .map(p => {
        const q = p.split(':');
        return { uid: +q[0], slot: +q[1] };
      });
  }
  function layoutKey(L) {
    return L.slice()
      .sort((a, b) => a.uid - b.uid)
      .map(p => p.uid + ':' + p.slot)
      .join(',');
  }
  function validLayout(s, side, str) {
    const L = parseLayout(str),
      have = s.board[side].filter(x => x != null);
    if (L.length !== have.length) return false;
    const us = new Set(),
      ss = new Set();
    for (const p of L) {
      if (reserved(s,side,p.slot)||isWide(s.units[p.uid])&&p.slot!==s.units[p.uid].slot||have.indexOf(p.uid) < 0 || us.has(p.uid) || !(p.slot >= 0 && p.slot < 6) || ss.has(p.slot)) return false;
      us.add(p.uid);
      ss.add(p.slot);
    }
    return true;
  }
  /** AI가 볼 배치 후보: 그대로 · 앞뒤 통째로 · 두 인물 맞바꾸기 · 한 인물을 빈칸으로 */
  function formationCands(s, side) {
    const cur = s.board[side].map((x, sl) => (x != null ? { uid: x, slot: sl } : null)).filter(Boolean);
    const out = new Map(),
      add = L => {
        if(L.some(p=>reserved(s,side,p.slot)||isWide(s.units[p.uid])&&p.slot!==s.units[p.uid].slot))return;
        const k = layoutKey(L);
        if (!out.has(k)) out.set(k, { layout: k });
      };
    add(cur);
    add(cur.map(p => ({ uid: p.uid, slot: p.slot < 3 ? p.slot + 3 : p.slot - 3 })));
    for (const a of cur)
      for (const b of cur)
        if (a.uid < b.uid) add(cur.map(p => (p.uid === a.uid ? { uid: p.uid, slot: b.slot } : p.uid === b.uid ? { uid: p.uid, slot: a.slot } : p)));
    const empty = [0, 1, 2, 3, 4, 5].filter(sl => vacant(s,side,sl));
    for (const a of cur) for (const e of empty) add(cur.map(p => (p.uid === a.uid ? { uid: p.uid, slot: e } : p)));
    return [...out.values()];
  }
  /** 마력 해방 나눠 치기 'uid,uid,…' (마력 수만큼). AI 후보: 한 적에게 몰기 · 고루 · 처치 순서대로 */
  function allocCands(s, side, u) {
    const m = u.cid==='gilgamesh' ? Math.min(CHAR.gilgamesh.skill.salvo,CHAR.gilgamesh.swordCount-u.st.swords.length) : u.st.mana;
    if (!(m > 0)) return [];
    const E0 = targetsFor(s, side, 'enemyAny', u.uid, 'ranged').map(t => t.uid);
    if (!E0.length) return [];
    const out = new Set(),
      byHp = E0.slice().sort((a, b) => s.units[a].hp - s.units[b].hp);
    E0.forEach(e => out.add(Array(m).fill(e).join(',')));
    out.add(Array.from({ length: m }, (_, i) => byHp[i % byHp.length]).join(','));
    const per = Math.max(1, effAtk(u) * (u.cid==='gilgamesh'?.7:.6)),
      seq = [];
    for (const e of byHp) {
      const t = s.units[e];
      let need = Math.ceil((t.hp + t.shield + (t.ward || 0)) / Math.max(1, per * (1 - t.def)));
      while (need-- > 0 && seq.length < m) seq.push(e);
      if (seq.length >= m) break;
    }
    while (seq.length < m) seq.push(byHp[0]);
    if(u.cid==='gilgamesh')for(let n=1;n<m;n++)for(const e of E0)out.add(Array(n).fill(e).join(','));
    out.add(seq.join(','));
    return [...out].map(a => ({ alloc: a }));
  }
  function validAlloc(s, side, u, str) {
    if(u?.cid==='gilgamesh' && (typeof str!=='string'||!/^\d+(,\d+){0,2}$/.test(str)))return false;
    const L = String(str || '')
      .split(',')
      .filter(Boolean)
      .map(Number);
    if (!u || (u.cid==='gilgamesh' ? L.length>Math.min(CHAR.gilgamesh.skill.salvo,CHAR.gilgamesh.swordCount-u.st.swords.length) : L.length!==u.st.mana) || !L.length) return false;
    const E0 = new Set(targetsFor(s, side, 'enemyAny', u.uid, 'ranged').map(t => t.uid));
    return L.every(x => E0.has(x));
  }
  function applyFx(s, side, fx, ctx, ev) {
    const op = fx[0];
    switch (op) {
      case 'railRun': {
        const me=s.units[ctx.self];
        if(!me||me.cid!=='toto')return;
        if(fx[1]===2)me.st.railDir=ctx.target.dir;
        runTrain(s,me,fx[1],ev);return;
      }
      case 'shadeRush': {
        const me=s.units[ctx.self];if(!me?.st.shades)return;
        const slots=me.st.shades;me.st.shades='';
        ev.push({t:'shadeRush',uid:me.uid,side,slots});
        for(const sl of slots){
          const col=2-Number(sl)%3,id=occupant(s,1-side,col)??occupant(s,1-side,col+3);
          if(id!=null&&s.units[me.uid]&&s.phase!=='over')dealHit(s,me.uid,id,effAtk(me)*fx[1],ev,{attack:true,kind:'ult',aoe:true});
        }
        return;
      }
      case 'plantSpore': {
        const me=s.units[ctx.self];if(!me)return;
        for(const id of fx[1]?allyTargets(s,1-side):[ctx.target.uid]){
          const v=s.units[id];if(!v||v.st.spore||(fx[1]&&!validHost(v))||shrug(s,v,ev))continue;
          v.st.spore=1;v.st.sporeAtk=effAtk(me);
          ev.push({t:'bloomSpore',uid:id,n:1,src:me.uid});
        }
        return;
      }
      case 'typeset': {
        const me=s.units[ctx.self];if(me?.cid!=='ruben')return;
        if(!me.st.printCard){
          const sd=s.sides[side],idx=ctx.target.card,card=sd.hand[idx],v=s.units[ctx.target.uid];
          if(!v||!['ember','fireball'].includes(card)||inkOf(s,side)<SPELL[card].cost)return;
          const cost=SPELL[card].cost,temp=Math.min(sd.tempInk,cost);
          sd.tempInk-=temp;sd.ink-=cost-temp;sd.hand.splice(idx,1);
          me.st.printCard=card;me.st.printSlot=v.slot;
          ev.push({t:'discard',side,cards:[card],index:idx},{t:'pressSet',uid:me.uid,side:1-side,slot:v.slot,card});
        }
        if(fx[1])printPage(s,me,ev,true);
        return;
      }
      case 'transferPlate': {
        const dst=s.units[fx[1]?ctx.target.uid:ctx.target.uid2];
        if(!dst||dst.side!==side)return;
        let sum=0;
        for(const id of fx[1]?allyTargets(s,side):[ctx.target.uid]){
          const src=s.units[id];
          if(!src||src===dst||!src.shield||src.side!==side)continue;
          sum+=src.shield;
          ev.push({t:'plateFlight',uid:id,to:dst.uid},{t:'shieldOff',uid:id,amount:src.shield});
          src.shield=0;
        }
        if(sum){dst.shield+=sum;ev.push({t:'shield',uid:dst.uid,amount:sum,shield:dst.shield});}
        return;
      }
      case 'transcribe': {
        const dst=s.sides[side], card=s.sides[1-side].lastPlayed;
        if (!card) return;
        if (dst.hand.length>=RULES.HAND_MAX) ev.push({t:'burn',side,card});
        else {
          if(card.startsWith('u:') && CHAR[card.slice(2)]?.rar==='myth') dst.hasMyth=true;
          dst.hand.push(card);
          ev.push({t:'transcribe',side,card,handIndex:dst.hand.length-1});
        }
        return;
      }
      case 'verdict': {
        const {answer,chosen,correct}=ctx.verdict;
        ev.push({t:'verdict',side,chosen,answer,correct,uid:ctx.target.uid});
        if(correct) applyFx(s,side,['fixed','T',ctx.estimate?Math.round(fx[2]/3):fx[2]],ctx,ev);
        return;
      }
      case 'kindle': {
        const target=s.units[ctx.target.uid], v=target && bearer(s,target,ev);
        if(!v || shrug(s,v,ev)) return;
        // 역린의 마지막 한 중첩은 카엘이 직접 쌓는다.
        const n=Math.min(CHAR.kael.flameLimit-1,Math.max(v.st.flame||0,fx[2]));
        if(n>v.st.flame) {v.st.flame=n;ev.push({t:'flameStack',uid:v.uid,n});}
        return;
      }
      case 'swallow':{
        const u=s.units[ctx.self];
        const prey=fx[1]?aliveUnits(s,1-side).filter(v=>!CHAR[v.cid].summon).sort((x,y)=>x.hp-y.hp||x.slot-y.slot)[0]:s.units[ctx.target.uid];
        swallow(s,u,prey,ev);return;
      }
      case 'refillBilly':s.units[ctx.self].st.ammo=fullCylinder;return;
      case 'fanBilly':fireCylinder(s,s.units[ctx.self],ctx,ev,true);return;
      case 'curtain':
        completeScript(s,s.units[ctx.self],ev,ctx.target.uid,true,ctx);return;
      case 'royal': {
        const u=s.units[ctx.self], field=s.board[1-side], mode=fx[1], before=u.st.swords;
        const recall=mode==='recall'||mode==='judge';
        // 1타에 처치되어도 나머지 검의 목적지는 바뀌지 않는다.
        if(!ctx.royalSlots && !recall){
          const ids=mode==='order'?ctx.target.alloc.split(',').map(Number):[ctx.target.uid];
          ctx.royalSlots=ids.map(id=>s.units[id].slot);
        }
        const slots=recall?Array.from(before,Number):ctx.royalSlots.slice(0,CHAR.gilgamesh.swordCount-before.length);
        u.st.swords=recall?'':before+slots.join('');
        ev.push({t:'royal',uid:u.uid,mode,before,slots,after:u.st.swords});
        for(let i=0;i<slots.length;i++){
          const sl=slots[i];
          const hit=(id,mul)=>{
            if(!s.units[id]||s.phase==='over'||!s.units[u.uid])return;
            const h=dealHit(s,u.uid,id,effAtk(u)*mul*(ctx.mul||1)+ctx.bonus,ev,{
              attack:true,kind:ctx.kind,hitIndex:i,sel:recall?'adjacent':'T',aoe:recall,critBonus:ctx.critBonus
            });
            if(h){h.sword=i;ctx.dealt=(ctx.dealt||0)+h.dmg;}
          };
          hit(occupant(s,1-side,sl),fx[2]);
          if(mode==='judge')for(const id of neighbors(s,1-side,sl))hit(id,fx[3]);
        }
        return;
      }
      case 'offering': {
        const u=s.units[ctx.self], cost=Math.min(u.hp-1,Math.max(CHAR.elise.skill.hpCost?1:0,Math.round(u.hp*CHAR.elise.skill.hpCost)));
        u.hp-=cost;
        ev.push({t:'offering',uid:u.uid,cost,hp:u.hp});
        fillCup(s,u,cost,ev);
        return;
      }
      case 'requiem': {
        // 동시에 소모한 뒤 판정해야 앞선 처치로 생긴 장송이 다음 대상에 섞이지 않는다.
        const marks=aliveUnits(s,1-side).filter(v=>v.st.dirge).map(v=>({uid:v.uid,n:v.st.dirge}));
        for(const {uid,n} of marks){
          s.units[uid].st.dirge=0;
          ev.push({t:'toll',uid,n});
        }
        for(const {uid,n} of marks) if(s.units[uid] && s.phase!=='over')
          dealHit(s,ctx.self,uid,n*CHAR.mortis.ult.perDirge,ev,{attack:false,kind:'requiem',aoe:true,exact:true,noMark:true,noClimax:true});
        return;
      }
      case 'clockwork': {
        if(ctx.wound)return;
        ctx.wound=true;
        for(const v of aliveUnits(s,side)){
          const e=s.tl[v.uid];
          if(!e)continue;
          grant(s,v,'windup',1,ctx,ev);
          // 합주로 얻는 차례는 한 인물이 한 라운드에 한 번까지다. 합주가 합주를 불러 상대에게 차례가 가지 않던 고리를 끊는다.
          if(v.st.ensemble===s.round){ev.push({t:'pullBlocked',uid:v.uid});continue;}
          v.st.ensemble=s.round;
          if(v.uid===ctx.self){
            ctx.again=true;
            // 시전자의 보너스 차례는 현재 행동을 마친 뒤 예약한다.
            ev.push({t:'extraTurn',uid:v.uid});
          }else{
            // 보너스 행동 뒤 원래 차례까지 기다리던 시간으로 복귀한다.
            const before=e.av;
            if(v.st.windAV==null)v.st.windAV=before;
            e.av=0;e.seq=s.hasteSeq++;e.nx=1;
            ev.push({t:'tlShift',uid:v.uid,kind:'pull',before,after:0});
          }
        }
        return;
      }
      case 'awakenKael': {
        const u=s.units[ctx.self];
        u.st.dragon=CHAR.kael.ult.dragonTurns;
        ev.push({t:'kaelForm',uid:u.uid,n:u.st.dragon});
        return;
      }
      case 'sunCost': {
        const u=s.units[ctx.self];
        if(!u||u.st.form!==ctx.sunForm)return;
        const cost=Math.min(u.hp,fx[1]||u.hp);
        u.hp-=cost;
        const price={t:'sunCost',uid:u.uid,cost,hp:u.hp};ev.push(price);
        fillCup(s,u,cost,ev);
        if(!u.hp&&!rekindle(s,u,ev)){
          price.fatal=true;
          killUnit(s,u,ev,null);
        }
        return;
      }
      case 'gift':{
        const list=fx[1]==='fastest'?select(s,side,'enemies',ctx).filter(id=>s.tl[id]).sort((a,b)=>unitSpeed(s.units[b])-unitSpeed(s.units[a])).slice(0,1):select(s,side,fx[1],ctx);
        for(const id of list)if(s.units[id]&&!((fx[2]==='tardy'||fx[2]==='delayClock')&&s.units[id].side!==side&&shrug(s,s.units[id],ev)))grant(s,s.units[id],fx[2],fx[3],ctx,ev);
        return;
      }
      case 'pact':{
        const t=s.units[ctx.target.uid];if(!t)return;
        const cost=Math.min(t.hp-1,Math.ceil(t.hp*CHAR.morgana.skill.pay));
        if(cost>0){
          t.hp-=cost;
          ev.push({t:'price',uid:t.uid,hp:t.hp,cost});
          fillCup(s,t,cost,ev);
          if(CHAR[t.cid].trait==='thirst')raiseThirst(s,t,ev);
        }
        grant(s,t,'pact',CHAR.morgana.skill.pactTurns,ctx,ev);return;
      }
      case 'redMoon':{
        const u=s.units[ctx.self],n=u.st.blood||0;
        u.st.blood=0;ev.push({t:'blood',uid:u.uid,n:0,spent:n});
        applyFx(s,side,['heal','allies',CHAR.morgana.ult.moonHeal+Math.round(n*CHAR.morgana.ult.healRate)],ctx,ev);
        const base=ctx.bonus;
        ctx.bonus+=Math.round(n*CHAR.morgana.ult.damageRate);
        applyFx(s,side,['dmg','enemies',CHAR.morgana.ult.moonAtk],{...ctx,volley:0},ev);
        ctx.bonus=base;return;
      }
      case 'chessLine': {
        // 첫 타격으로 대상이 사라져도 원래 칸을 기준으로 관통한다.
        const at=ctx.targetSlot, bishop=s.units[ctx.self]?.cid==='whitebishop';
        if(at==null) return;
        const next=enemyTargets(s,side,'ranged').map(id=>s.units[id])
          .filter(v=>v.uid!==ctx.target.uid && (bishop
            ? slotRow(v.slot)!==slotRow(at) && Math.abs(slotCol(v.slot)-slotCol(at))===1
            : v.slot===at+3))
          .sort((a,b)=>a.hp-b.hp || a.slot-b.slot)[0];
        if(next) applyFx(s,side,['dmg','T',fx[1]],{...ctx,target:{uid:next.uid},bonus:0,splash:true},ev);
        return;
      }
      case 'eclipse':{
        const t=s.units[ctx.target.uid];if(!t)return;
        const fusion=!!(t.st.burn&&(t.st.frost||t.st.frozen)), start=ev.length;
        applyFx(s,side,['dmg','T',fusion?CHAR.orthros.ult.fusion:CHAR.orthros.ult.burst],ctx,ev);
        const blast=ev.slice(start).find(e=>e.t==='hit' && e.src===ctx.self && e.kind==='ult');
        if(blast)blast.eclipse=fusion?'fusion':'normal';
        return;
      }
      case 'bubble':
      case 'iceTag': {
        const u = op === 'iceTag' ? bearer(s, s.units[ctx.target.uid], ev) : s.units[ctx.target.uid];
        if (!u || (op === 'iceTag' && u.st.shoulder)) return;
        if (op === 'bubble' && !u.st.bubble) {
          u.st.bubble = 1;
          ev.push({t:'bubble', uid:u.uid});
        } else if (op === 'iceTag' && !u.st.frozen && !(u.side !== side && shrug(s, u, ev))) {
          u.st.frost = 0;
          u.st.frozen = 1;
          ev.push({t:'freeze', uid:u.uid});
        }
        return;
      }
      case 'conduct': {
        const ally = s.units[ctx.target.uid];
        if (!ally) return;
        // 같은 행동값에서는 먼저 넣은 순서대로 본인 → 소환수.
        for (const w of [ally, ...summonsOf(s, ally.uid)]) {
          if (!s.tl[w.uid]) continue;
          const one = {...ctx, target:{uid:w.uid}};
          applyFx(s, side, ['status','T','atkup',CHAR.conductor.skill.conductTurns], one, ev);
          applyFx(s, side, ['next','T'], one, ev);
        }
        return;
      }
      case 'ricochet': {
        const src = s.units[ctx.self];
        let id = ctx.target.uid;
        // 투사체의 경로는 치명타 난수와 분리해 미리보기·실전에서 같은 순서로 튕긴다.
        const roll = makeRng(s.rng ^ src.uid ^ id);
        for (let i = 0; i < CHAR.engineer.skill.shots && s.units[src.uid] && s.phase !== 'over'; i++) {
          if (i || !s.units[id]) {
            const alive = enemyTargets(s, side, 'ranged');
            const others = alive.filter(x => x !== id);
            const pool = others.length ? others : alive;
            if (!pool.length) break;
            id = pool[Math.floor(roll() * pool.length)];
          }
          dealHit(s, src.uid, id, effAtk(src)*fx[2]*(ctx.mul || 1) + ctx.bonus/CHAR.engineer.skill.shots, ev,
            {attack:true, kind:ctx.kind, sel:i ? 'ricochet' : 'T', hitIndex:i, aoe:i>0, critBonus:ctx.critBonus});
        }
        return;
      }
      case 'steal': {
        const thief = s.units[ctx.self], victim = s.units[ctx.target.uid];
        if (!victim || !thief) return;
        const held = Math.min(fx[2], victim.st.coins || 0);
        const pocket = Math.min(fx[2]-held, victim.st.purse ?? 6);
        victim.st.purse = (victim.st.purse ?? 6) - pocket;
        changeCoins(s, victim, -held, ev, thief.uid);
        changeCoins(s, thief, held+pocket, ev, victim.uid);
        return;
      }
      case 'cashout': {
        const thief = s.units[ctx.self], n = thief.st.coins || 0;
        changeCoins(s, thief, -n, ev, null);
        applyFx(s, side, ['dmg','T',fx[2]+n*fx[3]], ctx, ev);
        return;
      }
      case 'dmg': {
        const src = s.units[ctx.self];
        if (!src) return;
        const mult = fx[2] + (ctx.addMul || 0),
          hits = fx[3] || 1;
        for (let h = 0; h < hits; h++) {
          let tg = select(s, side, fx[1], ctx);
          if (!tg.length && fx[1] === 'T' && ctx.retarget) {
            const alt = enemyTargets(s, side, ctx.reach)
              .map(u => s.units[u])
              .sort((a, b) => a.hp - b.hp);
            if (alt.length) {
              ctx.target = { uid: alt[0].uid };
              tg = [alt[0].uid];
            }
          }
          if (fx[1] === 'T' && tg.length && h === 0) {
            ctx.targetSlot = s.units[tg[0]].slot;
            ctx.targetWide = isWide(s.units[tg[0]]);
          }
          const bar = CHAR[src.cid].trait === 'pitch' && fx[1] === 'T' && tg.length ? barOf(s, src.side, tg[0]) : [];
          for (const t of tg) {
            if (s.phase === 'over') return;
            const notes = CHAR[src.cid].trait === 'pitch' && fx[1] === 'T' ? rollNotes(s, src, ctx.kind) : null;
            const raw = effAtk(src) * (mult + (notes ? notes.add : 0)) * (ctx.mul || 1) + ctx.bonus + (src.cid==='elise' && ctx.kind==='ult' ? (src.maxhp-src.hp)*CHAR.elise.ult.lostPower : 0);
            const he = dealHit(s, src.uid, t, raw, ev, {
              attack: true,
              kind: ctx.kind,
              hitIndex: h,
              sel: ctx.splash && fx[1] === 'T' ? 'adjacent' : fx[1],
              aoe: AOE_SEL[fx[1]],
              critBonus: ctx.critBonus,
              breakBonus: ctx.breakBonus,
              breakAnyEl: ctx.breakAnyEl,
              superMul: ctx.superMul,
            });
            if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
            if (notes) ringNotes(s, he, notes, mult, ev);
            // 추격(경기병): 나보다 속도가 20 이상 느린 적이면 같은 적을 50%로 한 번 더
            const tu = s.units[t];
            if (
              CHAR[src.cid].trait === 'pursuit' &&
              s.phase !== 'over' &&
              s.units[src.uid] &&
              tu &&
              tu.side !== src.side &&
              unitSpeed(tu) <= unitSpeed(src) - RULES.PURSUIT_GAP
            ) {
              const h2 = dealHit(s, src.uid, t, effAtk(src) * RULES.PURSUIT_MUL * (ctx.mul || 1), ev, {
                attack: true,
                kind: ctx.kind,
                hitIndex: h,
                sel: fx[1],
                aoe: AOE_SEL[fx[1]],
                critBonus: ctx.critBonus,
                breakBonus: ctx.breakBonus,
                pursuit: true,
              });
              if (h2) ctx.dealt = (ctx.dealt || 0) + h2.dmg;
            }
          }
          // 절대음감(모차르트): 치기 전의 순서로 같은 마디였던 다른 적에게 번진다
          for (const t of bar) {
            if (s.phase === 'over' || !s.units[src.uid]) return;
            if (t === tg[0] || !s.units[t]) continue;
            const he = dealHit(s, src.uid, t, effAtk(src) * RULES.PITCH_MUL * (ctx.mul || 1), ev, { attack: true, kind: ctx.kind, hitIndex: h, sel: 'bar', aoe: true, critBonus: ctx.critBonus });
            if (he) {
              he.pitch = true;
              ctx.dealt = (ctx.dealt || 0) + he.dmg;
            }
          }
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (ctx.volley && fx[1] === 'enemies' && hits === 1)
            volleyExtra(s, src, tg.length, raw0 => effAtk(src) * mult * RULES.VOLLEY_MUL * (ctx.mul || 1) + ctx.bonus, ev, ctx);
        }
        return;
      }
      case 'sever': {
        // 무사시: 베고 나서, 실제로 베인 적이 끝까지 몰려 있으면 즉사 — 'hp' 체력이 기준 이하 · 'fear' 두려움이 가득
        const at = ev.length,
          me = s.units[ctx.self];
        applyFx(s, side, ['dmg', fx[1], fx[2]], ctx, ev);
        const h = ev.slice(at).find(e => e.t === 'hit' && e.src === ctx.self && e.kind === ctx.kind && !e.bubble && !e.mirrored),
          t = h && !h.killed && s.units[h.uid];
        if (!t || !s.units[ctx.self] || s.phase === 'over') return;
        if (fx[3] === 'fear' ? t.st.fear >= RULES.FEAR_MAX : t.hp <= t.maxhp * CHAR.musashi.skill.cutLine) slay(s, me, t, h, fx[3], ev);
        else if (fx[3] === 'hp') addFear(s, t, ev);
        return;
      }
      case 'warp': {
        // 아인슈타인: 고른 적이 고른 아군보다 먼저 움직일 차례면 둘의 행동 값을 맞바꾼다
        const t = s.tl[ctx.target.uid],
          a = s.tl[ctx.target.uid2];
        if (!t || !a || s.pulled[ctx.target.uid2]) return;
        const swap = t.av < a.av || (t.av === a.av && t.seq < a.seq),
          [t0, a0] = [t.av, a.av];
        if (swap) {
          [t.av, a.av] = [a.av, t.av];
          [t.seq, a.seq] = [a.seq, t.seq];
          s.pulled[ctx.target.uid2] = 1;
        }
        ev.push({ t: 'warp', uid: ctx.target.uid, uid2: ctx.target.uid2, swap });
        if (swap) {
          ev.push({ t: 'tlShift', uid: ctx.target.uid, kind: 'push', before: t0, after: t.av });
          ev.push({ t: 'tlShift', uid: ctx.target.uid2, kind: 'pull', before: a0, after: a.av });
        }
        return;
      }
      case 'linger': {
        // 모차르트: 고른 적의 차례를 그다음에 움직일 적 바로 앞까지 늦춘다. 뒤에 적이 없으면 그대로
        const uid = ctx.target.uid,
          e = s.tl[uid];
        if (!e) return;
        const next = s.board[1 - side]
          .filter(x => x != null && x !== uid && s.tl[x])
          .map(x => s.tl[x])
          .filter(n => n.av > e.av || (n.av === e.av && n.seq > e.seq))
          .sort((a, b) => a.av - b.av || a.seq - b.seq)[0];
        if (!next) return;
        const before = e.av;
        e.av = next.av;
        e.seq = next.seq - 0.25;
        ev.push({ t: 'tlShift', uid, kind: 'push', before, after: e.av });
        return;
      }
      case 'aria': {
        // 모차르트: 적 모두를 치되, 같은 마디로 묶인 다른 적이 많을수록 세진다 (마디는 첫 음이 울리기 전에 정해진다)
        // 남은 잉크 1마다 적마다 정해진 피해를 더한다. 잉크는 쓰지 않고, 빈칸 몫에는 붙지 않는다
        const src = s.units[ctx.self];
        if (!src) return;
        const ink = inkOf(s, side),
          inked = ink * (fx[4] || 0);
        const raw = m => effAtk(src) * (m + (ctx.addMul || 0)) * (ctx.mul || 1) + ctx.bonus,
          foes = select(s, side, 'enemies', ctx).map(uid => {
            const bar = barOf(s, side, uid);
            return { uid, n: bar.length, bar };
          });
        ev.push({ t: 'bars', uid: src.uid, foes, ink, inked });
        for (const { uid, n } of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[uid]) continue;
          const notes = rollNotes(s, src, ctx.kind),
            m = fx[2] + fx[3] * (n - 1),
            he = dealHit(s, src.uid, uid, raw(m + notes.add) + inked, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
          ringNotes(s, he, notes, m, ev);
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => raw(fx[2]) * RULES.VOLLEY_MUL, ev, ctx);
        return;
      }
      case 'crane': {
        // 이순신: 무대에 선 우리 인물마다 한 번씩 일제 사격. 적이 많을수록 넓게 에워싸 세게 친다 (인물 수와 열세는 첫 포가 울리기 전에 센다)
        // 실드 깎기와 맞은 적의 게이지는 첫 사격에만 붙고, 함성 같은 고정 피해는 사격 수로 나눈다
        const src = s.units[ctx.self];
        if (!src) return;
        const n = oddsOf(s, side),
          waves = realUnits(s, side).length,
          foes = select(s, side, 'enemies', ctx);
        ev.push({ t: 'odds', uid: src.uid, n, waves });
        for (let w = 0; w < waves; w++)
          for (const t of foes) {
            if (s.phase === 'over' || !s.units[src.uid]) return;
            if (!s.units[t]) continue;
            const he = dealHit(s, src.uid, t, effAtk(src) * (fx[2] + fx[3] * n + (ctx.addMul || 0)) * (ctx.mul || 1) + ctx.bonus / waves, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus, hitIndex: w, noCut: w > 0, noUlt: w > 0 });
            if (he) {
              he.wave = w;
              ctx.dealt = (ctx.dealt || 0) + he.dmg;
            }
          }
        return;
      }
      case 'stand': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.stand = 1;
        ev.push({ t: 'stand', uid: u.uid, side });
        return;
      }
      case 'adapt': {
        const u = s.units[ctx.self];
        if (!u || u.st.adapt || s.phase === 'over') return;
        u.st.adapt = 1;
        ev.push({ t: 'adaptOn', uid: u.uid });
        return;
      }
      case 'rally': {
        // 필사즉생: 결의를 모두 태워 아군 모두에게 방어막을 주고 차례를 당긴다. 열세가 클수록 크다
        const u = s.units[ctx.self];
        if (!u) return;
        const spent = u.st.resolve,
          k = spent + oddsOf(s, side);
        u.st.resolve = 0;
        ev.push({ t: 'resolve', uid: u.uid, n: 0, spent, odds: k - spent });
        applyFx(s, side, ['shield', fx[1], fx[2] + fx[3] * k], ctx, ev);
        applyFx(s, side, ['pull', 'alliesOther', Math.min(1, fx[4] + fx[5] * k)], ctx, ev);
        return;
      }
      case 'emc2': {
        // 아인슈타인: 고른 적의 질량(최대 체력)이 그대로 빛이 되어 적 모두를 친다
        const src = s.units[ctx.self],
          m = s.units[ctx.target.uid];
        if (!src || !m) return;
        const raw = m.maxhp * fx[2] * (ctx.mul || 1) + ctx.bonus,
          foes = select(s, side, 'enemies', ctx);
        ev.push({ t: 'mass', uid: m.uid, m: m.maxhp, e: Math.round(raw) });
        for (const t of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          const he = dealHit(s, src.uid, t, raw, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => raw * RULES.VOLLEY_MUL, ev, ctx);
        return;
      }
      case 'collage': {
        // 피카소: 첫 적에게 걸린 나쁜 효과를 오려 둘째 적에게 그대로 붙인다 (이미 더 많이 걸려 있으면 그대로)
        const a = s.units[ctx.target.uid],
          b = s.units[ctx.target.uid2],
          keys = a && b ? PASTE.filter(k => a.st[k] > (b.st[k] || 0)) : [];
        ev.push({ t: 'collage', uid: ctx.target.uid, uid2: b ? b.uid : null, keys });
        for (const k of keys) {
          const n = a.st[k] - (b.st[k] || 0);
          if (k === 'frost') addFrost(s, b, n, ev);
          else if (k === 'fear') for (let i = 0; i < n; i++) addFear(s, b, ev, a.uid);
          else applyFx(s, side, ['status', 'T2', k, n], ctx, ev);
        }
        return;
      }
      case 'guernica': {
        // 피카소: 적 모두를 치되, 고통(나쁜 효과)이 많은 적일수록 크게 그려진다
        const src = s.units[ctx.self];
        if (!src) return;
        const foes = select(s, side, 'enemies', ctx),
          raw = u => effAtk(src) * (fx[1] + fx[2] * badKinds(u)) * (ctx.mul || 1) + ctx.bonus;
        ev.push({ t: 'guernica', uid: src.uid, kinds: Object.fromEntries(foes.map(t => [t, badKinds(s.units[t])])) });
        for (const t of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[t]) continue;
          const he = dealHit(s, src.uid, t, raw(s.units[t]), ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => effAtk(src) * fx[1] * RULES.VOLLEY_MUL * (ctx.mul || 1) + ctx.bonus, ev, ctx);
        return;
      }
      case 'mirrors': {
        // 아르키메데스: 살아 있는 아군마다 거울 하나 — 거울이 많을수록 한 점이 뜨거워진다
        const by = aliveUnits(s, side).filter(u => !CHAR[u.cid].passive).map(u => u.uid);
        ev.push({ t: 'mirrors', uid: ctx.self, by });
        applyFx(s, side, ['dmg', fx[1], fx[2] * by.length], ctx, ev);
        return;
      }
      case 'levitate': {
        // 뉴턴: 적 1명을 띄운다. 제 차례가 오면 떨어진다 (fallDown)
        const u = bearer(s, s.units[ctx.target.uid], ev);
        if (!u || shrug(s, u, ev)) return;
        u.st.lift = ctx.self;
        ev.push({ t: 'lift', uid: u.uid, from: ctx.self });
        return;
      }
      case 'crush': {
        // 뉴턴: 적 모두를 짓누른다. 중력이 많을수록, 떠 있던 적일수록 크게. 끝나면 중력은 사라진다
        const src = s.units[ctx.self];
        if (!src) return;
        const foes = select(s, side, 'enemies', ctx).map(uid => {
          const { st } = s.units[uid], up = !!st.lift;
          st.lift = 0;
          return { uid, grav: st.grav, up, mul: fx[1] + fx[2] * st.grav + (up ? fx[3] : 0) };
        });
        ev.push({ t: 'crush', uid: src.uid, foes });
        for (const { uid, mul } of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[uid]) continue;
          const he = dealHit(s, src.uid, uid, effAtk(src) * mul * (ctx.mul || 1) + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => effAtk(src) * fx[1] * RULES.VOLLEY_MUL * (ctx.mul || 1) + ctx.bonus, ev, ctx);
        for (const { uid } of foes) if (s.units[uid]) s.units[uid].st.grav = 0;
        ev.push({ t: 'gravOff', uids: foes.map(f => f.uid) });
        return;
      }
      case 'starry': {
        // 고흐: 밤하늘이 쏟아진다. 색이 칠해진 적은 더 크게 다친다. 색은 남는다
        const src = s.units[ctx.self];
        if (!src) return;
        const foes = select(s, side, 'enemies', ctx).map(uid => ({ uid, lit: !!(s.units[uid].st.paintY || s.units[uid].st.paintB) }));
        ev.push({ t: 'starry', uid: src.uid, foes });
        for (const { uid, lit } of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[uid]) continue;
          const he = dealHit(s, src.uid, uid, effAtk(src) * (fx[1] + (lit ? fx[2] : 0)) * (ctx.mul || 1) + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => effAtk(src) * fx[1] * RULES.VOLLEY_MUL * (ctx.mul || 1) + ctx.bonus, ev, ctx);
        return;
      }
      case 'lever': {
        // 아르키메데스: 판을 들어 올려 적의 앞줄과 뒷줄을 뒤집는다
        const at = ev.length;
        applyFx(s, side, ['swapRows'], ctx, ev);
        for (const e of ev.slice(at)) if (e.t === 'move' && e.wind) ((e.lever = true), delete e.wind);
        return;
      }
      case 'imbue': {
        const u = ctx.target && s.units[ctx.target.uid];
        if (!u) return;
        u.st.imbue = fx[2];
        ev.push({ t: 'imbue', uid: u.uid, n: u.st.imbue, set: true });
        return;
      }
      case 'ignite': {
        // 점화사: 남은 지속 피해를 지금 터뜨린다. fx[3] 이면 지우지 않는다
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (s.phase === 'over' || !u || !dotLeft(u)) continue;
          const parts = dotParts(u),
            sum = dotLeft(u);
          if (!fx[3]) u.st.burn = u.st.poison = u.st.dirge = 0;
          ev.push({ t: 'ignite', uid: t, src: ctx.self, ...parts, keep: !!fx[3] });
          dealHit(s, ctx.self, t, sum * fx[2], ev, { attack: false, kind: 'ignite', sel: fx[1], aoe: AOE_SEL[fx[1]] });
        }
        return;
      }
      case 'checkmate': {
        // 앨리스: 체스 말이 하나씩 뛰어들고 마지막에 앨리스가 끝낸다. 대상이 쓰러지면 체력이 가장 낮은 적으로
        const src = s.units[ctx.self];
        let t = ctx.target.uid;
        [...summonsOf(s, src.uid).sort((a, b) => a.slot - b.slot), src].forEach((piece, i) => {
          const queen = piece === src;
          if (s.phase === 'over' || !s.units[src.uid] || !s.units[piece.uid]) return;
          if (!s.units[t]) t = select(s, side, 'lowest', ctx)[0];
          if (t == null) return;
          ev.push({ t: 'chessMove', uid: piece.uid, target: t, i });
          const he = dealHit(s, src.uid, t, effAtk(src) * fx[queen ? 1 : 2] * (ctx.mul || 1) + (queen ? ctx.bonus : 0), ev, {
            attack: true, kind: ctx.kind, hitIndex: i, sel: 'T', critBonus: ctx.critBonus, breakBonus: queen ? ctx.breakBonus : -0.5 });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        });
        return;
      }
      case 'trap': {
        s.traps = [...s.traps.filter(t => t.side === side || t.slot !== ctx.target.slot), { side: 1 - side, slot: ctx.target.slot }];
        ev.push({ t: 'trapSet', side: 1 - side, by: side, slot: ctx.target.slot });
        return;
      }
      case 'baton': {
        const sd = s.sides[side],
          u = s.units[ctx.target.uid],
          i = sd.hand.indexOf(ctx.target.card);
        if (!u || i < 0) return;
        sd.hand.splice(i, 1);
        leaveField(s, u, ev, 'baton');
        sd.bench = [...sd.bench, { cid: u.cid, hp: u.hp, form: u.st.form || 0 }];
        sd.hand.push('u:' + u.cid);
        sd.summoned++;
        ev.push({ t: 'batonOut', uid: u.uid, side, cid: u.cid, hp: u.hp, card: ctx.target.card, hand: i });
        steel(s, u, ev);
        clearTraces(s, u, ev);
        enterField(s, side, ctx.target.card.slice(2), u.slot, ev);
        return;
      }
      case 'press': {
        const u = ctx.target && s.units[ctx.target.uid];
        if (!u || !(u.st.broken > 0) || u.st.pressed) return;
        u.st.press = u.st.pressed = 1;
        ev.push({ t: 'pressSet', uid: u.uid });
        return;
      }
      case 'bomb': {
        const u = bearer(s, ctx.target && s.units[ctx.target.uid], ev);
        if (!u || u.st.bomb || (u.side !== side && shrug(s, u, ev))) return;
        u.st.bomb = 1;
        ev.push({ t: 'bombSet', uid: u.uid });
        return;
      }
      case 'assault': {
        // 합동 공격: 무대 왼쪽 앞부터 차례로 기본기 한 번씩. 반격·반탄은 일어나지 않는다. 대상이 쓰러지면 거기서 끝
        const tid = ctx.target && ctx.target.uid;
        for (const x of s.board[side].slice()) {
          if (s.phase === 'over' || !s.units[tid]) break;
          const u = x != null && s.units[x];
          if (!ableUnit(u)) continue;
          joinIn(s, side, u, tid, ev);
        }
        return;
      }
      case 'learn': {
        const u = s.units[ctx.self],
          t = s.units[ctx.target.uid];
        if (u && t) learnFrom(s, u, t, 'skill', ev);
        return;
      }
      case 'band': {
        // 사피엔스: 공격력이 가장 높은 아군 1명이 함께 친다. 노리던 적이 쓰러졌으면 체력이 가장 낮은 적을
        const mate = aliveUnits(s, side)
            .filter(u => u.uid !== ctx.self && ableUnit(u))
            .sort((a, b) => effAtk(b) - effAtk(a) || a.slot - b.slot)[0],
          tid = s.units[ctx.target.uid] ? ctx.target.uid : select(s, side, 'lowest', ctx)[0];
        if (mate && tid != null && s.phase !== 'over') joinIn(s, side, mate, tid, ev);
        return;
      }
      case 'origin': {
        // 다윈: 지금까지 적응한 만큼 센 한 방. 적응은 그대로 남는다
        const src = s.units[ctx.self];
        if (!src) return;
        const n = Math.min(RULES.EVO_MAX, src.st.evo),
          raw = effAtk(src) * (fx[1] + fx[2] * n) * (ctx.mul || 1) + ctx.bonus,
          foes = select(s, side, 'enemies', ctx);
        ev.push({ t: 'origin', uid: src.uid, n });
        for (const t of foes) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[t]) continue;
          const he = dealHit(s, src.uid, t, raw, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        if (s.phase !== 'over' && s.units[src.uid]) volleyExtra(s, src, foes.length, () => raw * RULES.VOLLEY_MUL, ev, ctx);
        return;
      }
      case 'share': {
        // 성배 기사 고통 분담
        const u = s.units[ctx.self];
        if (!u) return;
        const fresh = !u.st.share;
        u.st.share = fx[2];
        ev.push({ t: 'share', uid: u.uid, n: fx[2], fresh });
        return;
      }
      case 'arms': {
        // 투신 육도참: 팔 하나당 한 번씩. 도중에 팔이 자라면 그만큼 더 베고, 대상이 쓰러지면 남은 공격은 닿는 다른 적에게
        const src = s.units[ctx.self];
        if (!src) return;
        let t = ctx.target && ctx.target.uid;
        for (let i = 0; i < 2 + src.st.arms; i++) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          let hop = false;
          if (t == null || !s.units[t]) {
            const a = enemyTargets(s, side, ctx.reach)
              .map(x => s.units[x])
              .sort((p, q) => p.hp - q.hp || p.slot - q.slot)[0];
            if (!a) return;
            t = a.uid;
            hop = i > 0;
          }
          ctx.targetSlot = s.units[t].slot;
          ev.push({ t: 'armCut', uid: src.uid, target: t, i, n: 2 + src.st.arms, hop });
          const he = dealHit(s, src.uid, t, effAtk(src) * fx[1] * (ctx.mul || 1) + (i === 0 ? ctx.bonus : 0), ev, {
            attack: true,
            kind: ctx.kind,
            hitIndex: i,
            sel: 'T',
            critBonus: ctx.critBonus,
            breakBonus: i < 2 ? ctx.breakBonus : -0.5,
          });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        return;
      }
      case 'cloud': {
        // 뇌신 번개 구슬 심기: 그 적의 차례 바로 앞
        const src = s.units[ctx.self];
        if (!src) return;
        s.clouds = s.clouds || [];
        for (const t of select(s, side, fx[1], ctx)) {
          const e = s.tl[t];
          if (!e || s.clouds.filter(c => c.side === side).length >= CLOUD_MAX) continue;
          s.clouds.push({ side, src: src.uid, atk: effAtk(src), av: e.av });
          ev.push({ t: 'cloud', uid: t, src: src.uid });
        }
        return;
      }
      case 'fling': {
        // 바람 방랑자 대회오리: 고른 적 1명을 반대 줄로 날려 보냄 (그 칸의 적과 자리를 바꿈)
        const u = ctx.target && s.units[ctx.target.uid];
        if (!u || u.side === side) return;
        const opp = u.side,
          to = slotRow(u.slot) === 0 ? u.slot + 3 : u.slot - 3,
          other = s.board[opp][to],
          from = u.slot;
        if(isWide(u)||isWide(s.units[other])||reserved(s,opp,to))return void(isWide(u)&&ev.push({t:'rooted',uid:u.uid}));
        s.board[opp][from] = other;
        s.board[opp][to] = u.uid;
        if (other != null) {
          s.units[other].slot = from;
          ev.push({ t: 'move', uid: other, slot: from, side: opp });
        }
        u.slot = to;
        ev.push({ t: 'move', uid: u.uid, slot: to, side: opp, fling: true });
        onMoved(s, u, ev);
        if (other != null) onMoved(s, s.units[other], ev);
        return;
      }
      case 'omen': {
        // 예언가: 다음에 움직일 적 인물의 행동을 예언 (1 기본기 · 2 전투 스킬 · 3 궁극기)
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.omen = fx[1];
        ev.push({ t: 'omenSet', uid: u.uid, side: u.side, k: fx[1] });
        return;
      }
      case 'gamble': {
        // 도박사 운명의 패: 판에 카드를 던져 앞뒤를 보고 → 행운 카드만큼 강해진 카드가 적에게 날아감
        const src = s.units[ctx.self];
        if (!src) return;
        const t = select(s, side, fx[1], ctx)[0];
        if (t == null) return;
        ctx.targetSlot = s.units[t].slot;
        const up = gambleFlip(s, src, ev, 0);
        const he = dealHit(s, src.uid, t, effAtk(src) * (fx[2] + fx[3] * src.st.luck) * (ctx.mul || 1) + ctx.bonus, ev, {
          attack: true,
          kind: ctx.kind,
          sel: 'T',
          critBonus: ctx.critBonus,
          breakBonus: ctx.breakBonus,
          card: up ? 2 : 1,
        });
        if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        if (up && src.st.luck >= RULES.LUCK_MAX && s.phase !== 'over' && s.units[src.uid]) jackpot(s, src, t, ev, ctx);
        return;
      }
      case 'allin': {
        // 도박사 올인: 카드 여러 장을 무작위 적에게 (AI 예측 사본에서는 운을 보지 않고 체력 낮은 순)
        const src = s.units[ctx.self];
        if (!src) return;
        for (let i = 0; i < fx[1]; i++) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          const es = enemyTargets(s, side, 'ranged');
          if (!es.length) return;
          const t = s.evalMode ? es.slice().sort((a, b) => s.units[a].hp - s.units[b].hp)[i % es.length] : es[Math.floor(rngNext(s) * es.length)];
          ev.push({ t: 'cardThrow', uid: src.uid, target: t, i });
          const up = gambleFlip(s, src, ev, i);
          dealHit(s, src.uid, t, effAtk(src) * (fx[2] + fx[3] * src.st.luck) * (ctx.mul || 1) + ctx.bonus, ev, {
            attack: true,
            kind: ctx.kind,
            sel: 'T',
            hitIndex: i,
            critBonus: ctx.critBonus,
            breakBonus: ctx.breakBonus,
            card: up ? 2 : 1,
          });
          if (up && src.st.luck >= RULES.LUCK_MAX && s.phase !== 'over' && s.units[src.uid]) jackpot(s, src, t, ev, ctx);
        }
        return;
      }
      case 'soulSpend': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.soul = Math.max(0, u.st.soul - fx[1]);
        ev.push({ t: 'soul', uid: u.uid, n: u.st.soul, why: 'spend', spent: fx[1] });
        return;
      }
      case 'soulBurst': {
        // 사령술사 영혼 폭풍: 영혼을 모두 쓰고 적 모두에게 영혼 1개당 공격력 40% (최소 1개 몫)
        const src = s.units[ctx.self];
        if (!src) return;
        const n = src.st.soul || 0;
        src.st.soul = 0;
        ev.push({ t: 'soul', uid: src.uid, n: 0, why: 'burst', spent: n });
        const m = fx[1] * Math.max(1, n);
        for (const t of select(s, side, 'enemies', ctx)) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[t]) continue;
          const he = dealHit(s, src.uid, t, effAtk(src) * m * (ctx.mul || 1) + ctx.bonus, ev, {
            attack: true,
            kind: ctx.kind,
            sel: 'enemies',
            aoe: true,
            critBonus: ctx.critBonus,
            breakBonus: ctx.breakBonus,
            souls: n,
          });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        return;
      }
      case 'field': {
        // 필드 씌우기: self = 내 편, enemy = 상대 편
        const sd = fx[1] === 'enemy' ? 1 - side : side,
          F = s.sides[sd].fields || (s.sides[sd].fields = {});
        const before = F[fx[2]] || 0,
          over = fx[2] === 'gravity' ? Object.keys(F).filter(k => k !== 'gravity') : []; // 중력장은 이미 깔린 필드를 덮어쓴다
        for (const k of over) delete F[k];
        F[fx[2]] = before >= STAGE_FIELD ? before : Math.max(before, fx[3]);
        ev.push({ t: 'field', side: sd, key: fx[2], n: F[fx[2]], fresh: !before, by: side, over });
        return;
      }
      case 'clearField': {
        const sd = fx[1] === 'enemy' ? 1 - side : side,
          F = s.sides[sd].fields || {};
        const keys = Object.keys(F);
        s.sides[sd].fields = {};
        ev.push({ t: 'fieldClear', side: sd, keys, by: side });
        return;
      }
      case 'swapField': {
        const a = s.sides[0].fields || {},
          b = s.sides[1].fields || {};
        s.sides[0].fields = b;
        s.sides[1].fields = a;
        ev.push({ t: 'fieldSwap', f0: Object.assign({}, b), f1: Object.assign({}, a), by: side });
        return;
      }
      case 'vault': {
        // 곡예사 넘어 들어가기: 고른 아군과 자리를 바꾸고 그 아군을 당김
        const me = s.units[ctx.self],
          al = ctx.target && ctx.target.uid2 != null ? s.units[ctx.target.uid2] : null;
        if (!me || !al || al.side !== me.side || al.uid === me.uid || isWide(al)) return;
        const sa = me.slot,
          sb = al.slot;
        me.slot = sb;
        al.slot = sa;
        s.board[side][sa] = al.uid;
        s.board[side][sb] = me.uid;
        ev.push({ t: 'move', uid: me.uid, slot: me.slot, side, vault: true, lead: true });
        ev.push({ t: 'move', uid: al.uid, slot: al.slot, side, vault: true });
        onMoved(s, me, ev);
        onMoved(s, al, ev);
        if(!fx[2])return;
        const e = s.tl[al.uid];
        if (e) {
          if (s.pulled[al.uid]) ev.push({ t: 'pullBlocked', uid: al.uid });
          else {
            const before = e.av;
            e.av = Math.max(0, e.av - fx[2] * baseAV(al));
            s.pulled[al.uid] = 1;
            ev.push({ t: 'tlShift', uid: al.uid, kind: 'pull', before, after: e.av, pct: fx[2] });
          }
        }
        return;
      }
      case 'parade': {
        // 곡예사 서커스 행진: 아군 전체를 원하는 대로 다시 배치
        if (!ctx.target || !validLayout(s, side, ctx.target.layout)) return;
        const L = parseLayout(ctx.target.layout),
          b = [null, null, null, null, null, null],
          moved = [];
        for (const p of L) {
          b[p.slot] = p.uid;
          const u = s.units[p.uid];
          if (u.slot !== p.slot) {
            moved.push({ u, from: u.slot });
            u.slot = p.slot;
          }
        }
        s.board[side] = b;
        ev.push({ t: 'parade', side, uid: ctx.self, moves: moved.map(m => ({ uid: m.u.uid, from: m.from, slot: m.u.slot })) });
        for (const m of moved) ev.push({ t: 'move', uid: m.u.uid, slot: m.u.slot, side, parade: true });
        for (const m of moved) onMoved(s, m.u, ev);
        return;
      }
      case 'link': {
        // 인형술사 운명의 실
        const a = ctx.target && s.units[ctx.target.uid],
          b = ctx.target && s.units[ctx.target.uid2];
        if (!a || !b || a === b || (a.side !== side && shrug(s, a, ev))) return;
        for (const u of [a, b]) if (u.linkTo != null && u.linkTo !== a.uid && u.linkTo !== b.uid) unlink(s, u, ev, 'replace');
        a.st.link = b.st.link = fx[2];
        a.linkTo = b.uid;
        b.linkTo = a.uid;
        ev.push({ t: 'link', uid: a.uid, other: b.uid, n: fx[2], src: ctx.self });
        return;
      }
      case 'puppet': {
        // 인형술사 꼭두각시
        const u = bearer(s, ctx.target && s.units[ctx.target.uid], ev);
        if (!u || (u.side !== side && shrug(s, u, ev))) return;
        u.st.puppet = 1;
        u.puppetT = ctx.target.uid2 != null ? ctx.target.uid2 : null;
        ev.push({ t: 'puppet', uid: u.uid, tgt: u.puppetT, src: ctx.self });
        return;
      }
      case 'engrave': {
        // 마검사 주문 각인: 다음 피해 마법에 내 공격력을 더함
        const u = s.units[ctx.self];
        if (!u) return;
        const sd = s.sides[side];
        if (!sd.engrave) sd.engrave = [];
        const fresh = sd.engrave.indexOf(u.uid) < 0;
        if (fresh) sd.engrave.push(u.uid);
        ev.push({ t: 'engrave', uid: u.uid, side, n: sd.engrave.length, add: Math.round(effAtk(u)), fresh });
        return;
      }
      case 'release': {
        // 마검사 마력 해방: 마력 1당 한 번씩, 고른 적들에게 나눠 친다 (쓰러진 적 몫은 다음 고른 적에게)
        const src = s.units[ctx.self];
        if (!src) return;
        const L = String((ctx.target && ctx.target.alloc) || '')
          .split(',')
          .filter(Boolean)
          .map(Number);
        const spent = src.st.mana;
        src.st.mana = 0;
        ev.push({ t: 'mana', uid: src.uid, n: 0, why: 'release', spent });
        for (let i = 0; i < L.length; i++) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          let t = L[i];
          if (!s.units[t]) {
            let alt = L.slice(i + 1).find(x => s.units[x]);
            if (alt == null) {
              const a2 = enemyTargets(s, side, 'ranged')
                .map(x => s.units[x])
                .sort((a, b) => a.hp - b.hp)[0];
              alt = a2 ? a2.uid : null;
            }
            if (alt == null) return;
            t = alt;
          }
          ev.push({ t: 'releaseHit', uid: t, i, n: L.length });
          const he = dealHit(s, src.uid, t, effAtk(src) * fx[1] * (ctx.mul || 1) + ctx.bonus, ev, {
            attack: true,
            kind: ctx.kind,
            hitIndex: i,
            sel: 'T',
            critBonus: ctx.critBonus,
            breakBonus: ctx.breakBonus,
          });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        return;
      }
      case 'snipe': {
        // 원거리 인물에게 더 큰 배율
        const src = s.units[ctx.self];
        if (!src) return;
        for (const t of select(s, side, fx[1], ctx)) {
          if (s.phase === 'over') return;
          ctx.targetSlot = s.units[t].slot;
          const mult = isRanged(s.units[t]) ? fx[3] : fx[2];
          dealHit(s, src.uid, t, effAtk(src) * mult + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: fx[1], snipe: mult === fx[3] });
        }
        return;
      }
      case 'leech': {
        // 흡혈: 이번 기술로 준 피해의 일정 비율만큼 회복
        const u = s.units[ctx.self];
        if (!u) return;
        const amt0 = Math.round((ctx.dealt || 0) * fx[2]);
        ctx.dealt = 0;
        if (amt0 <= 0) return;
        const amt = Math.min(amt0, u.maxhp - u.hp);
        u.hp += amt;
        ev.push({ t: 'heal', uid: u.uid, amount: amt, hp: u.hp, leech: true });
        return;
      }
      case 'ward': {
        // 축복 방어막: 큰 쪽으로 채우고 지속을 다시 3으로
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u || CHAR[u.cid].passive) continue;
          u.ward = Math.max(u.ward || 0, fx[2]);
          u.st.wardT = fx[3];
          ev.push({ t: 'ward', uid: t, amount: fx[2], ward: u.ward, n: u.st.wardT, src: ctx.self });
        }
        return;
      }
      case 'deflect': {
        const u = s.units[ctx.self];
        u.deflect = true;
        ev.push({ t: 'deflect', uid: u.uid });
        return;
      }
      case 'dummy': {
        if (!vacant(s, side, ctx.target.slot)) return; // 메아리로 두 번째 나갈 때는 이미 서 있다
        const u = spawnUnit(s, side, 'dummy', ctx.target.slot, 'dummy');
        ev.push({ t: 'summon', uid: u.uid, side, slot: u.slot, cid: 'dummy', hp: u.hp, dummy: true });
        windShield(s,u,ev);
        springTrap(s, u, ev);
        return;
      }
      case 'echo': {
        s.sides[side].echo = 1;
        ev.push({ t: 'echoSet', side });
        return;
      }
      case 'discount': {
        s.sides[side].discount = fx[1];
        ev.push({ t: 'discount', side, n: fx[1] });
        return;
      }
      case 'untax': {
        const sd2 = s.sides[side],
          before = sd2.summoned || 0;
        sd2.summoned = Math.max(0, before - fx[1]);
        ev.push({ t: 'untax', side, before, after: sd2.summoned });
        return;
      }
      case 'moveTo': {
        const u = s.units[ctx.target.uid];
        if (!u || isWide(u) || !vacant(s,side,ctx.target.slot)) return;
        s.board[side][u.slot] = null;
        s.board[side][ctx.target.slot] = u.uid;
        u.slot = ctx.target.slot;
        ev.push({ t: 'move', uid: u.uid, slot: u.slot, side, blink: true });
        onMoved(s, u, ev);
        return;
      }
      case 'rewrite': {
        const sd = s.sides[side],
          list = ctx.target.cards ? ctx.target.cards.split(',') : [];
        const gone = [];
        for (const c of list) {
          const i = sd.hand.indexOf(c);
          if (i >= 0) {
            sd.hand.splice(i, 1);
            gone.push(c);
          }
        }
        ev.push({ t: 'discard', side, cards: gone });
        for (let i = 0; i < gone.length; i++) drawCard(s, side, ev);
        return;
      }
      case 'tutor': {
        const sd = s.sides[side],
          i = sd.deck.indexOf(ctx.target.card);
        if (i < 0) return;
        sd.deck.splice(i, 1);
        if (sd.hand.length >= RULES.HAND_MAX) {
          ev.push({ t: 'burn', side, card: ctx.target.card });
          return;
        }
        sd.hand.push(ctx.target.card);
        ev.push({ t: 'tutor', side, card: ctx.target.card, handIndex: sd.hand.length - 1 });
        return;
      }
      case 'recall': {
        const sd = s.sides[side],
          i = sd.spellGrave.lastIndexOf(ctx.target.card);
        if (i < 0) return;
        sd.spellGrave.splice(i, 1);
        if (sd.hand.length >= RULES.HAND_MAX) {
          ev.push({ t: 'burn', side, card: ctx.target.card });
          return;
        }
        sd.hand.push(ctx.target.card);
        ev.push({ t: 'recall', side, card: ctx.target.card, handIndex: sd.hand.length - 1 });
        return;
      }
      case 'grudge': {
        // 앙갚음 표식이 있는 적에게 추가 피해 후 표식 제거
        const src = s.units[ctx.self];
        if (!src) return;
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u || !u.st.grudge || s.phase === 'over') continue;
          u.st.grudge = 0;
          ev.push({ t: 'grudgeHit', uid: t });
          dealHit(s, src.uid, t, effAtk(src) * fx[2] + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: 'grudge', aoe: true });
        }
        return;
      }
      case 'implant': {
        // 주술사: 내 인물 한 명의 속성을 적의 약점으로 새긴다
        for (const t0 of select(s, side, fx[1], ctx)) {
          const u = bearer(s, s.units[t0], ev),
            t = u && u.uid;
          if (!u || !CHAR[u.cid].el) continue;
          const el = pickImplant(s, side, u);
          if (!el || (u.side !== side && shrug(s, u, ev))) continue;
          u.xwEl = el;
          u.st.xweak = RULES.XWEAK;
          ev.push({ t: 'implant', uid: t, el, n: u.st.xweak, src: ctx.self });
        }
        return;
      }
      case 'bloom': {
        // 검성 삼화참: 대상 → 다른 적 2명 (모자라면 대상 다시), 벤 적마다 꽃 표식 +1 · 꽃잎 +1
        const src = s.units[ctx.self];
        if (!src) return;
        const t0 = ctx.target && ctx.target.uid;
        const order = [t0].concat(select(s, side, 'chain2', ctx));
        while (order.length < 3) order.push(t0);
        if (t0 != null && s.units[t0]) ctx.targetSlot = s.units[t0].slot;
        for (let i = 0; i < 3; i++) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          let t = order[i];
          if (!s.units[t]) {
            const alt = enemyTargets(s, side, 'ranged')
              .map(x => s.units[x])
              .sort((a, b) => a.hp - b.hp)[0];
            if (!alt) return;
            t = alt.uid;
          }
          ev.push({ t: 'bloomCut', uid: t, i });
          const he = dealHit(s, src.uid, t, effAtk(src) * (i === 0 ? fx[1] : fx[2]) + ctx.bonus, ev, {
            attack: true,
            kind: ctx.kind,
            hitIndex: i,
            sel: i ? 'chain2' : 'T',
            aoe: i > 0,
            critBonus: ctx.critBonus,
            breakBonus: ctx.breakBonus,
          });
          const k = i === 0 ? 2 : 1; // 처음 벤 적에게는 꽃 2송이
          const u = s.units[t];
          if (u) u.st.flower = Math.min(STATUS_CAP.flower, (u.st.flower || 0) + k);
          if (s.units[src.uid]) src.ult = Math.min(ultMaxOf(src), src.ult + k);
          ev.push({ t: 'flower', uid: t, n: u ? u.st.flower : 0, add: k, src: src.uid, petals: src.ult, max: ultMaxOf(src), dead: !u });
          if (he) ctx.dealt = (ctx.dealt || 0) + he.dmg;
        }
        return;
      }
      case 'blossom': {
        // 검성 만개: 세 번, 적 모두를 꽃 표식 수만큼 더 세게 → 꽃 표식이 흩어짐
        const src = s.units[ctx.self];
        if (!src) return;
        const W = CHAR[src.cid].blossom;
        for (let w = 0; w < W.length; w++) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          ev.push({ t: 'blossomWave', uid: src.uid, i: w });
          for (const t of select(s, side, 'enemies', ctx)) {
            if (s.phase === 'over' || !s.units[src.uid]) return;
            const u = s.units[t];
            if (!u) continue;
            const m = Math.min(STATUS_CAP.flower, u.st.flower || 0);
            dealHit(s, src.uid, t, effAtk(src) * (W[w][0] + W[w][1] * m) + ctx.bonus, ev, {
              attack: true,
              kind: ctx.kind,
              hitIndex: w,
              sel: 'enemies',
              aoe: true,
              petals: m,
            });
          }
        }
        const gone = [];
        for (const t of s.board[1 - side])
          if (t != null && s.units[t] && s.units[t].st.flower) {
            s.units[t].st.flower = 0;
            gone.push(t);
          }
        ev.push({ t: 'flowerOff', uids: gone });
        return;
      }
      case 'encore': {
        // 시간술사 되감기: 다음 행동을 마치면 곧바로 한 번 더
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u) continue;
          u.st.encore = 1;
          u.st.encoreSrc = ctx.self != null ? ctx.self : 0;
          ev.push({ t: 'encore', uid: t, why: 'set', src: ctx.self });
        }
        return;
      }
      case 'merit': {
        // 지휘관 군공: 한 번에 한 아군에게만. 다른 아군에게 쓰면 게이지째 옮겨간다
        const giver = ctx.self;
        if (giver == null || !s.units[giver]) return;
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u) continue;
          let carry = 0,
            from = null;
          for (const k in s.units) {
            const w = s.units[k];
            if (w.uid !== u.uid && w.side === side && w.st.meritSrc === giver) {
              carry = w.st.merit;
              w.st.merit = 0;
              w.st.meritSrc = 0;
              from = w.uid;
              ev.push({ t: 'merit', uid: w.uid, n: 0, src: 0, why: 'moveOut', to: u.uid });
            }
          }
          const before = u.st.meritSrc ? u.st.merit : 0,
            fresh = u.st.meritSrc !== giver;
          u.st.meritSrc = giver;
          u.st.merit = Math.min(RULES.MERIT_MAX, Math.max(before, carry) + fx[2]);
          ev.push({ t: 'merit', uid: t, n: u.st.merit, src: giver, gain: fx[2], why: ctx.kind, from, fresh, max: RULES.MERIT_MAX });
        }
        return;
      }
      case 'astro': {
        // 점성술사 별의 가호: 지속을 다시 채우고 별은 유지
        const giver = ctx.self;
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u) continue;
          const fresh = !(u.st.astro > 0);
          u.st.astro = Math.min(STATUS_CAP.astro, fx[2]);
          u.st.astroArm = 0;
          u.st.astroSrc = giver != null ? giver : 0;
          ev.push({ t: 'astro', uid: t, n: u.st.astroN, left: u.st.astro, src: giver, why: 'cast', fresh });
        }
        return;
      }
      case 'surge': {
        // 용기사: 기본기 강화 단계 +1 (전투 스킬로 3단까지, 궁극기로 1단 더)
        const u = s.units[ctx.self];
        if (!u) return;
        if (fx[1] === 'ult') u.st.surgeU = 1;
        else u.st.surgeS = Math.min(3 - u.st.surgeU, u.st.surgeS + 1);
        u.st.surge = Math.min(4, u.st.surgeS + u.st.surgeU);
        ev.push({ t: 'surge', uid: u.uid, n: u.st.surge, why: fx[1], pips: u.st.pips });
        return;
      }
      case 'pips': {
        const u = s.units[ctx.self];
        if (!u) return;
        const before = u.st.pips;
        u.st.pips = Math.min(2, u.st.pips + fx[1]);
        ev.push({ t: 'pips', uid: u.uid, n: u.st.pips, gain: u.st.pips - before });
        return;
      }
      case 'load': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.loaded = 1;
        ev.push({ t: 'load', uid: u.uid });
        return;
      }
      case 'unload': {
        const u = s.units[ctx.self];
        if (!u || !u.st.loaded) return;
        u.st.loaded = 0;
        ev.push({ t: 'unload', uid: u.uid });
        return;
      }
      case 'chainMax': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.chain = u.st.chainMax = fx[2];
        ev.push({ t: 'chain', uid: u.uid, n: u.st.chain, max: u.st.chainMax, why: 'ult' });
        return;
      }
      case 'raise': {
        const owner = s.units[ctx.self];
        if (!owner) return;
        if (summonsOf(s, owner.uid).length >= fx[2]) return;
        raiseSummon(s, owner, fx[1], ev);
        return;
      }
      case 'healSummons': {
        for (const m of summonsOf(s, ctx.self)) {
          const amt = m.maxhp - m.hp;
          m.hp = m.maxhp;
          ev.push({ t: 'heal', uid: m.uid, amount: amt, hp: m.hp, summon: true });
        }
        return;
      }
      case 'frost': {
        const wolf=s.units[ctx.self];
        const bonus=wolf?.cid==='orthros' && wolf.st.blue ? CHAR.orthros.coldBonus : 0;
        for (const t of select(s, side, fx[1], ctx)) addFrost(s, s.units[t], fx[2], ev, bonus);
        return;
      }
      case 'shatter': {
        // 얼어 있는 적은 산산조각(큰 배율, 얼음 풀림), 나머지는 작은 피해 + 서리
        const src = s.units[ctx.self];
        if (!src) return;
        const tg = select(s, side, fx[1], ctx);
        const frozen = tg.filter(t => s.units[t].st.frozen > 0),
          rest = tg.filter(t => !s.units[t].st.frozen);
        for (const t of frozen) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          const u = s.units[t];
          if (!u) continue;
          u.st.frozen = 0;
          ev.push({ t: 'shatter', uid: t });
          dealHit(s, src.uid, t, effAtk(src) * fx[2] + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: fx[1], aoe: true, shatter: true });
        }
        for (const t of rest) {
          if (s.phase === 'over' || !s.units[src.uid]) return;
          if (!s.units[t]) continue;
          dealHit(s, src.uid, t, effAtk(src) * fx[3] + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: fx[1], aoe: true });
          if (s.units[t]) addFrost(s, s.units[t], fx[4], ev);
        }
        return;
      }
      case 'fixed': {
        for (const t of select(s, side, fx[1], ctx)) {
          if (s.phase === 'over') return;
          dealHit(s, null, t, fx[2] + (ctx.engrave || 0), ev, {
            attack: false,
            kind: 'spell',
            spell: ctx.spell,
            aoe: AOE_SEL[fx[1]],
            sel: fx[1],
            engrave: ctx.engrave || 0,
          });
        }
        return;
      }
      case 'execute': {
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (u && u.hp <= RULES.EXECUTE_HP) {
            if (u.st.bubble) { popBubble(u, null, 'spell', ev); continue; }
            if (stands(s, u.side)) {
              u.hp = 1;
              ev.push({ t: 'stood', uid: t, hp: 1 });
              continue;
            }
            ev.push({ t: 'execute', uid: t });
            u.hp = 0;
            if(!rekindle(s,u,ev))killUnit(s, u, ev, null);
          }
        }
        return;
      }
      case 'heal': {
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (CHAR[u.cid].noHeal) {
            ev.push({ t: 'healBlocked', uid: t });
            continue;
          }
          const amt = Math.min(Math.round(fx[2] / climaxMul(s)), u.maxhp - u.hp);
          u.hp += amt;
          ev.push({ t: 'heal', uid: t, amount: amt, hp: u.hp });
        } // 절정: 회복량은 피해가 커지는 만큼 줄어듦
        return;
      }
      case 'shield': {
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          u.shield += fx[2];
          ev.push({ t: 'shield', uid: t, amount: fx[2], shield: u.shield });
        }
        return;
      }
      case 'maxhp': {
        // 최대 체력 증가: [maxhp, 대상, 기본량(체력 배율을 곱함), 지속 행동 수] — 겹치지 않고, 다시 걸면 지속만 처음으로
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (!u || CHAR[u.cid].summon) continue;
          if (u.st.vitalT > 0) {
            u.st.vitalT = Math.max(u.st.vitalT, fx[3]);
            u.st.vitalSrc = ctx.self;
            ev.push({ t: 'maxhp', uid: t, amount: 0, maxhp: u.maxhp, hp: u.hp, refresh: true, left: u.st.vitalT });
            continue;
          }
          const n = Math.round(fx[2] * (RULES.HP_MUL || 1));
          u.st.vitalN = n;
          u.st.vitalT = fx[3];
          u.st.vitalSrc = ctx.self;
          u.maxhp += n;
          u.hp += n;
          ev.push({ t: 'maxhp', uid: t, amount: n, maxhp: u.maxhp, hp: u.hp, left: u.st.vitalT });
        }
        return;
      }
      case 'flag': {
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (u) u.st.flagSrc = ctx.self + 1;
        }
        return;
      } // 0번 인물도 구별되도록 +1 // 깃발 기수: 이 도발은 내 깃발
      case 'guard': {
        const u = s.units[ctx.self];
        u.guard = true;
        const cov = slotRow(u.slot) === 0 ? s.board[u.side][u.slot + 3] : null;
        ev.push({ t: 'guard', uid: u.uid, covers: cov });
        return;
      }
      case 'cleanse': {
        for (const t of select(s, side, fx[1], ctx)) {
          for(const key of ['tardy','delayClock'])if(s.units[t].st[key])grant(s,s.units[t],key,0,null,ev);
          const u = s.units[t];
          const had =
            (u.st.spore || 0) +
            (u.st.flower || 0) +
            (u.st.link || 0) +
            (u.st.puppet || 0) +
            u.st.mark +
            u.st.expose +
            u.st.silence +
            u.st.dull +
            u.st.weaken +
            u.st.corrode +
            (u.st.flame||0) +
            u.st.burn +
            u.st.frost +
            u.st.frozen +
            u.st.dirge +
            u.st.poison +
            u.st.bounty +
            (u.st.bomb || 0) +
            u.st.snare +
            u.st.stun +
            u.st.grav +
            u.st.lift +
            u.st.calm +
            u.st.paintY +
            u.st.paintB +
            u.st.fear;
          const wasFrozen = u.st.frozen > 0;
          const hadX = u.st.xweak > 0;
          u.st.flower =
            u.st.mark =
            u.st.expose =
            u.st.silence =
            u.st.dull =
            u.st.weaken =
            u.st.corrode =
            u.st.flame =
            u.st.spore =
            u.st.burn =
            u.st.frost =
            u.st.frozen =
            u.st.dirge =
            u.st.poison =
            u.st.bounty =
            u.st.xweak =
            u.st.bomb =
            u.st.snare =
            u.st.stun =
            u.st.grav =
            u.st.lift =
            u.st.calm =
            u.st.paintY =
            u.st.paintB =
            u.st.fear =
              0;
          u.xwEl = null;
          if (u.linkTo != null) unlink(s, u, ev, 'cleanse');
          u.st.puppet = 0;
          u.puppetT = null;
          if (had || hadX) ev.push({ t: 'cleanse', uid: t, thaw: wasFrozen });
        }
        return;
      }
      case 'status': {
        for (const t0 of select(s, side, fx[1], ctx)) {
          if (s.phase === 'over') continue;
          const key = fx[2],
            n = fx[3],
            w0 = s.units[t0],
            u = w0 && FLOWER_DEBUFF[key] && w0.side !== side ? bearer(s, w0, ev) : w0;
          if (!u) continue;
          const t = u.uid;
          if (FLOWER_DEBUFF[key] && u.side !== side && shrug(s, u, ev)) continue;
          if (key === 'haste' && u.st.haste === 0 && s.tl[t]) {
            // 속도 변화: 남은 행동 값을 속도 비율로 다시 계산
            const e = s.tl[t];
            const before = e.av;
            e.av = (e.av * unitSpeed(u)) / (unitSpeed(u) + RULES.HASTE);
            ev.push({ t: 'tlShift', uid: t, kind: 'speed', before, after: e.av });
          }
          if (SRC_BUFFS.includes(key)) {
            const src = ctx.self != null && s.units[ctx.self] ? 'u' + ctx.self : 'spell';
            addBuff(u, key, key==='atkup' && CHAR.conductor.skill.conductPower!==RULES.ATKUP && s.units[ctx.self]?.cid==='conductor' ? 'aria:'+src : src, n);
            ev.push({ t: 'status', uid: t, key, n, total: u.st[key], stacks: u.st[key + '_n'], from: ctx.self != null ? ctx.self : null });
            continue;
          }
          if(key==='dirge' && u.st.dirge===STATUS_CAP.dirge)continue;
          u.st[key] = STATUS_CAP[key] ? Math.min(STATUS_CAP[key], u.st[key] + n) : u.st[key] + n;
          ev.push({ t: 'status', uid: t, key, n, total: u.st[key], flagSrc: key === 'taunt' ? u.st.flagSrc || 0 : undefined });
          if (key === 'paintY' || key === 'paintB') popPaint(s, s.units[ctx.self], u, ev);
        }
        return;
      }
      case 'karma': {
        // 석가모니 탄지: 가장 강한 업보 하나가 깨어난다
        const u = s.units[ctx.self],
          foe = s.units[ctx.target.uid];
        if (!u || !foe || !foe.karma || !foe.karma.length || s.phase === 'over') return;
        const k = foe.karma.reduce((a, b) => (karmaPower(b) > karmaPower(a) ? b : a)),
          power = karmaPower(k);
        foe.karma = foe.karma.map(x => (x === k ? { ...x, f: x.f + 1 } : x));
        const h = fireKarma(s, u, foe, k, power, ev, 0);
        if (h) ctx.dealt = (ctx.dealt || 0) + h.dmg;
        return;
      }
      case 'nirvana': {
        // 석가모니 삼천대천세계: 모두 치고, 저마다 저지른 공격을 한꺼번에 돌려받는다
        const u = s.units[ctx.self];
        if (!u) return;
        const foes = select(s, side, 'enemies', ctx).map(id => ({ uid: id, n: (s.units[id].karma || []).length }));
        ev.push({ t: 'nirvana', uid: u.uid, foes });
        for (const { uid, n } of foes) {
          const foe = s.units[uid];
          if (s.phase === 'over' || !s.units[u.uid]) return;
          if (!foe) continue;
          const list = foe.karma || [];
          foe.karma = [];
          foe.st.karma = 0;
          const h = dealHit(s, u.uid, uid, effAtk(u) * fx[1] * (ctx.mul || 1) + ctx.bonus, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus });
          if (h) ctx.dealt = (ctx.dealt || 0) + h.dmg;
          list.forEach((k, i) => {
            if (s.phase !== 'over' && s.units[uid] && s.units[u.uid]) fireKarma(s, u, foe, k, k.p * fx[2], ev, i);
          });
          const w = n >= RULES.KARMA_MAX && s.phase !== 'over' && s.units[uid] ? bearer(s, foe, ev) : null;
          if (w && !CHAR[w.cid].passive && !w.st.stun && !w.st.shoulder && !shrug(s, w, ev)) {
            w.st.stun = 1;
            ev.push({ t: 'stun', uid: w.uid });
          }
        }
        return;
      }
      case 'dream': {
        const u = s.units[ctx.target.uid];
        if (!u) return;
        u.st.dream = fx[2];
        if (u.uid === ctx.self) (ctx.fresh ||= {}).dream = true;
        ev.push({ t: 'dream', uid: u.uid, n: fx[2] });
        return;
      }
      case 'atone': {
        const u = s.units[ctx.target.uid];
        if (!u) return;
        for (const w of aliveUnits(s, side))
          if (w !== u && w.st.atoneSrc === ctx.self) {
            w.st.atone = w.st.atoneSrc = 0;
            ev.push({ t: 'atoneOff', uid: w.uid });
          }
        u.st.atone = fx[2];
        u.st.atoneSrc = ctx.self;
        ev.push({ t: 'atone', uid: u.uid, from: ctx.self, n: fx[2] });
        return;
      }
      case 'shoulder': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.shoulder = fx[1];
        ev.push({ t: 'shoulder', uid: u.uid, n: fx[1] });
        return;
      }
      case 'heavens': {
        // 아틀라스 천공의 붕괴
        const u = s.units[ctx.self];
        if (!u) return;
        const load = u.st.load,
          full = load >= RULES.LOAD_MAX,
          raw = effAtk(u) * (fx[1] + fx[2] * load) * (ctx.mul || 1) + ctx.bonus,
          foes = select(s, side, 'enemies', ctx);
        ev.push({ t: 'heavens', uid: u.uid, load, foes });
        u.st.load = u.st.strain = 0;
        ev.push({ t: 'load', uid: u.uid, n: 0 });
        for (const id of foes) {
          const w = s.units[id];
          if (s.phase === 'over' || !s.units[u.uid]) return;
          if (!w) continue;
          if ((w.shield > 0 || w.ward > 0) && !dreaming(w)) {
            ev.push({ t: 'shieldOff', uid: id, amount: w.shield + (w.ward || 0), why: 'break' });
            w.shield = w.ward = w.st.wardT = 0;
          }
          const h = dealHit(s, u.uid, id, raw, ev, { attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus, pierce: full ? CHAR.celestial.ult.fullPierce : 0 });
          if (h) ctx.dealt = (ctx.dealt || 0) + h.dmg;
          const v = full && s.phase !== 'over' && s.units[id] ? bearer(s, w, ev) : null;
          if (v && !CHAR[v.cid].passive && !v.st.stun && !v.st.shoulder && !shrug(s, v, ev)) {
            v.st.stun = 1;
            ev.push({ t: 'stun', uid: v.uid });
          }
        }
        return;
      }
      case 'supper': {
        // 예수 최후의 만찬: 자신은 쓰러지고 모두가 일어난다
        const u = s.units[ctx.self],
          sd = s.sides[side];
        if (!u) return;
        sd.supper = 1;
        const fallen = sd.grave.filter(cid => !CHAR[cid].wide);
        sd.grave = sd.grave.filter(cid => CHAR[cid].wide);
        const foes = select(s, side, 'enemies', ctx);
        ev.push({ t: 'supper', uid: u.uid, side, fallen: fallen.slice(), foes });
        // 매 충격마다 살아 있는 적 전원을 다시 판정한다. 격파와 피격 궁극기 충전은 한 번만.
        const total = effAtk(u) * fx[2] * (ctx.mul || 1) + ctx.bonus,
          remainders = new Map(foes.map(id => [id, [0, 0]]));
        beats: for (const [hitIndex, beat] of SUPPER_BEATS.entries()) {
          for (const id of foes) {
            if (s.phase === 'over' || !s.units[u.uid]) break beats;
            if (!s.units[id]) continue;
            const h = dealHit(s, u.uid, id, total * beat.share / 100, ev, {
              attack: true, kind: ctx.kind, sel: 'enemies', aoe: true, critBonus: ctx.critBonus,
              hitIndex, noCut: hitIndex > 0, noUlt: hitIndex > 0, supperCarry: remainders.get(id),
            });
            if (h) ctx.dealt = (ctx.dealt || 0) + h.dmg;
          }
        }
        if (s.phase === 'over') return;
        s.holdWin = true;
        if (s.units[u.uid]) {
          u.hp = 0;
          killUnit(s, u, ev, null);
        }
        for (const cid of fallen.reverse()) {
          const want = CHAR[cid].row === 'front' ? [1, 0, 2, 4, 3, 5] : [4, 3, 5, 1, 0, 2],
            slot = want.find(i => vacant(s, side, i));
          if (slot != null) {
            const w = spawnUnit(s, side, cid, slot, 'revive');
            w.hp = Math.max(1, Math.ceil(w.maxhp * fx[1]));
            ev.push({ t: 'summon', uid: w.uid, side, slot, cid, revive: true, hp: w.hp });
            windShield(s, w, ev);
            springTrap(s, w, ev);
          } else if (sd.hand.length < RULES.HAND_MAX) {
            const hp = Math.ceil(Math.round(CHAR[cid].hp * RULES.HP_MUL * (s.hpMul ? s.hpMul[side] : 1)) * fx[1]);
            sd.bench = [...sd.bench, { cid, hp, form: 0 }];
            sd.hand.push('u:' + cid);
            ev.push({ t: 'handBack', side, cid, hp });
          } else sd.grave.push(cid);
        }
        for (const w of aliveUnits(s, side)) {
          if (CHAR[w.cid].passive) continue;
          const n = CHAR[w.cid].noHeal || (w.st && ev.some(e => e.t === 'summon' && e.uid === w.uid && e.revive)) ? 0 : w.maxhp - w.hp;
          if (n > 0) {
            w.hp += n;
            ev.push({ t: 'heal', uid: w.uid, amount: n, hp: w.hp });
          }
          if (CHAR[w.cid].summon) continue;
          w.st.eternal = 1;
          ev.push({ t: 'eternal', uid: w.uid, on: true });
        }
        s.holdWin = false;
        checkWin(s, ev);
        return;
      }
      case 'extraTurn': {
        s.pendingExtra = String(ctx.self);
        ev.push({ t: 'extraTurn', uid: ctx.self });
        return;
      }
      case 'toBack': {
        toBack(s, select(s, side, fx[1], ctx), ev);
        return;
      }
      case 'next': {
        for (const t of select(s, side, fx[1], ctx)) {
          const e = s.tl[t];
          if (!e) continue;
          const before = e.av;
          e.av = 0;
          e.seq = s.hasteSeq++;
          e.nx = 1;
          s.pulled[t] = 1;
          ev.push({ t: 'tlShift', uid: t, kind: 'pull', before, after: 0 });
        }
        return;
      }
      case 'push':
      case 'pull': {
        for (const t of select(s, side, fx[1], ctx)) {
          if (op === 'pull' && s.pulled[t]) {
            ev.push({ t: 'pullBlocked', uid: t });
            continue;
          }
          const e = s.tl[t],
            u = s.units[t];
          if (!e) continue; // 허수아비·해골 같은 순서 없는 칸은 건너뜀
          const before = e.av;
          const delta = RULES.AV_SHIFT_MODE === 'base' ? fx[2] * baseAV(u) : fx[2] * e.av;
          e.av = Math.max(0, op === 'push' ? e.av + delta : e.av - delta);
          if (op === 'pull') s.pulled[t] = 1;
          ev.push({ t: 'tlShift', uid: t, kind: op, before, after: e.av });
        }
        return;
      }
      case 'ult': {
        for (const t of select(s, side, fx[1], ctx)) {
          const u = s.units[t];
          if (OWN_ULT[CHAR[u.cid].trait]) {
            ev.push({ t: 'ultBlocked', uid: t });
            continue;
          }
          /* 검성의 꽃잎은 자기 전투 스킬(꽃 표식)로만 찬다 */ const add = fx[2];
          u.ult = Math.min(ultMaxOf(u), u.ult + add);
          ev.push({ t: 'ultGain', uid: t, ult: u.ult, n: add, petal: CHAR[u.cid].trait === 'petal' });
        }
        return;
      }
      case 'swap': {
        const a = s.units[ctx.target.uid],
          b = s.units[ctx.target.uid2];
        if (isWide(a) || isWide(b)) return;
        const sa = a.slot,
          sb = b.slot;
        a.slot = sb;
        b.slot = sa;
        s.board[side][sa] = b.uid;
        s.board[side][sb] = a.uid;
        ev.push({ t: 'move', uid: a.uid, slot: a.slot, side });
        ev.push({ t: 'move', uid: b.uid, slot: b.slot, side });
        onMoved(s, a, ev);
        onMoved(s, b, ev);
        return;
      }
      case 'hurl': {
        // 거인왕: 앞줄 적을 집어 다른 적에게 던진다. 둘 다 서 있으면 자리가 서로 바뀐다
        const me = s.units[ctx.self];
        let a = s.units[ctx.target.uid],
          b = s.units[ctx.target.uid2];
        if (!me) return;
        if (a && b && slotRow(a.slot) && !slotRow(b.slot)) [a, b] = [b, a]; // 이중 타격: 방금 앞줄로 온 적을 되던진다
        if (!a || !b || slotRow(a.slot) || isWide(a)) {
          const next = ctx.retarget && targetsFor(s, side, 'hurl', me.uid)[0];
          if (!next) return;
          a = s.units[next.uid];
          b = s.units[next.uid2];
        }
        const opp = a.side, sa = a.slot, sb = b.slot;
        ev.push({ t: 'hurl', uid: me.uid, a: a.uid, b: b.uid, from: sa, to: sb, swap: !isWide(b) });
        [[a, fx[1], 'T'], [b, fx[2], 'adjacent']].forEach(([v, m, sel], i) => {
          if (s.phase === 'over' || !s.units[me.uid] || !s.units[v.uid]) return;
          const h = dealHit(s, me.uid, v.uid, effAtk(me) * m * (ctx.mul || 1) + ctx.bonus, ev, {
            attack: true, kind: ctx.kind, hitIndex: i, sel, critBonus: ctx.critBonus, breakBonus: ctx.breakBonus });
          if (h) {
            h.hurl = i + 1;
            ctx.dealt = (ctx.dealt || 0) + h.dmg;
          }
        });
        if (s.units[a.uid] !== a || s.units[b.uid] !== b || a.inside || b.inside || isWide(b)) return;
        s.board[opp][sa] = b.uid;
        s.board[opp][sb] = a.uid;
        a.slot = sb;
        b.slot = sa;
        for (const v of [a, b]) ev.push({ t: 'move', uid: v.uid, slot: v.slot, side: opp, hurl: true });
        onMoved(s, a, ev);
        onMoved(s, b, ev);
        return;
      }
      case 'quake': {
        const u = s.units[ctx.self];
        if (!u) return;
        u.st.quake = ctx.target.cells;
        ev.push({ t: 'quake', uid: u.uid, side: u.side, cells: u.st.quake });
        return;
      }
      case 'shove': {
        const u = s.units[ctx.target.uid];
        if (!u || slotRow(u.slot) !== 0) return;
        if (isWide(u)) return void ev.push({ t: 'rooted', uid: u.uid });
        const opp = u.side,
          back = u.slot + 3,
          other = s.board[opp][back];
        if(reserved(s,opp,back))return;
        s.board[opp][u.slot] = other;
        s.board[opp][back] = u.uid;
        if (other != null) {
          s.units[other].slot = u.slot;
          ev.push({ t: 'move', uid: other, slot: u.slot, side: opp });
        }
        u.slot = back;
        ev.push({ t: 'move', uid: u.uid, slot: back, side: opp });
        onMoved(s, u, ev);
        if (other != null) onMoved(s, s.units[other], ev);
        return;
      }
      case 'swapRows': {
        const opp = 1 - side,
          b = s.board[opp];
        for (let col = 0; col < 3; col++) {
          const f = b[col],
            k = b[col + 3];
          if (f == null && k == null) continue;
          if (isWide(s.units[f]) || reserved(s, opp, col)) continue; // 거인왕이 선 열은 뒤집히지 않는다
          b[col] = k;
          b[col + 3] = f;
          if (k != null) {
            s.units[k].slot = col;
            ev.push({ t: 'move', uid: k, slot: col, side: opp, wind: true });
            onMoved(s, s.units[k], ev);
          }
          if (f != null) {
            s.units[f].slot = col + 3;
            ev.push({ t: 'move', uid: f, slot: col + 3, side: opp, wind: true });
            onMoved(s, s.units[f], ev);
          }
        }
        return;
      }
      case 'draw': {
        for (let i = 0; i < fx[1]; i++) drawCard(s, side, ev);
        return;
      }
      case 'ink': {
        const r = gainInk(s, side, fx[1], fx[2]);
        ev.push({
          t: 'inkGain',
          side,
          uid: ctx.self,
          n: fx[1],
          gained: r.gained,
          banked: r.banked,
          temp: fx[2] === 'temp' ? fx[1] : 0,
          ink: s.sides[side].ink,
          tempInk: s.sides[side].tempInk,
          bank: s.sides[side].bank,
          spell: ctx.spell || null,
        });
        return;
      }
      case 'drain': {
        const o = s.sides[1 - side],
          n = Math.min(o.ink, fx[1]);
        o.ink -= n;
        gainInk(s, side, n, 'temp');
        ev.push({ t: 'drain', side, from: 1 - side, n, ink: s.sides[side].ink, tempInk: s.sides[side].tempInk, oppInk: o.ink });
        return;
      }
      case 'maxInk': {
        const sd2 = s.sides[side];
        const before = inkMax(s, side);
        sd2.maxBonus = Math.min(2, sd2.maxBonus + fx[1]);
        ev.push({ t: 'maxInk', side, max: inkMax(s, side), up: inkMax(s, side) - before });
        return;
      }
      case 'spring': {
        s.sides[side].spring += fx[1];
        ev.push({ t: 'spring', side, n: fx[1], total: s.sides[side].spring });
        return;
      }
      case 'tempInk': {
        s.sides[side].tempInk += fx[1];
        ev.push({ t: 'ink', side, ink: s.sides[side].ink, temp: s.sides[side].tempInk, delta: fx[1] });
        return;
      }
      case 'revive': {
        const g = s.sides[side].grave;
        const cid = g[ctx.target.grave];
        if (!cid || !vacant(s, side, ctx.target.slot)) return;
        g.splice(ctx.target.grave, 1);
        const u = spawnUnit(s, side, cid, ctx.target.slot, 'revive');
        u.hp = Math.max(1, Math.ceil(u.maxhp * RULES.REVIVE_HP));
        ev.push({ t: 'summon', uid: u.uid, side, slot: u.slot, cid, revive: true, hp: u.hp });
        windShield(s,u,ev);
        springTrap(s, u, ev);
        toBack(s, [u.uid], ev);
        return;
      }
    }
  }

  /** 도박사: 카드 한 장의 앞뒤. AI 예측용 사본에서는 운을 미리 보지 않는다(언제나 뒷면 — 기대값은 AI 판단에서 따로 더함) */
  function gambleFlip(s, u, ev, i) {
    let up = false;
    if (u.st.luckForce) {
      u.st.luckForce = 0;
      up = true;
    } else if (!s.evalMode) up = rngNext(s) < RULES.GAMBLE_P;
    if (up) u.st.luck = Math.min(RULES.LUCK_MAX, (u.st.luck || 0) + 1);
    ev.push({ t: 'cardFlip', uid: u.uid, up, n: u.st.luck || 0, i: i || 0 });
    return up;
  }
  /** 잭팟: 행운 카드 5장 — 그 적에게 공격력 300%, 다른 적 모두 70%. 행운 카드는 다시 0장 */
  function jackpot(s, u, t, ev, ctx) {
    u.st.luck = 0;
    if (!s.units[t]) {
      const a = enemyTargets(s, u.side, 'ranged')
        .map(x => s.units[x])
        .sort((a, b) => a.hp - b.hp)[0];
      t = a ? a.uid : null;
    }
    ev.push({ t: 'jackpot', uid: u.uid, target: t });
    if (s.stats) s.stats.jackpot = (s.stats.jackpot || 0) + 1;
    if (t != null && s.units[t]) dealHit(s, u.uid, t, effAtk(u) * RULES.JACKPOT[0] * (ctx.mul || 1), ev, { attack: true, kind: 'jackpot', sel: 'T' });
    for (const x of s.board[1 - u.side].slice()) {
      if (x == null || x === t) continue;
      if (s.phase === 'over' || !s.units[u.uid]) break;
      if (!s.units[x]) continue;
      dealHit(s, u.uid, x, effAtk(u) * RULES.JACKPOT[1] * (ctx.mul || 1), ev, { attack: true, kind: 'jackpot', sel: 'enemies', aoe: true });
    }
    ev.push({ t: 'jackpotDone', uid: u.uid });
  }
  /** 예언 판정: 적 인물이 행동하면, 그 적을 상대하는 예언가의 예언을 연다. 맞히면 운명이 그 적을 친다.
    AI 예측용 사본(evalMode)에서는 열지 않는다 — 상대가 무엇을 예언했는지 모르는 것으로 본다. */
  function resolveOmen(s, u, kind, ev) {
    if (s.evalMode || s.phase === 'over' || !u || CHAR[u.cid].summon || CHAR[u.cid].passive) return;
    const code = kind === 'basic' ? 1 : kind === 'skill' ? 2 : 3;
    for (const x of s.board[1 - u.side].slice()) {
      const p = x != null && s.units[x];
      if (!p || CHAR[p.cid].trait !== 'oracle' || !p.st.omen) continue;
      const want = p.st.omen,
        hit = want === code;
      p.st.omen = 0;
      ev.push({ t: 'followUp', uid: p.uid, kind: 'omen', by: u.uid, targets: [u.uid], want, got: code, hit });
      let gain = 0;
      if (hit && s.units[u.uid]) {
        dealHit(s, p.uid, u.uid, effAtk(p) * RULES.OMEN_MUL[want], ev, { attack: true, kind: 'omen', sel: 'T', omen: want });
        if (s.units[p.uid]) {
          const b = p.ult;
          p.ult = Math.min(ultMaxOf(p), p.ult + RULES.OMEN_PTS[want]);
          gain = p.ult - b;
        }
      }
      if (s.stats) {
        s.stats.omen = s.stats.omen || { n: 0, hit: 0 };
        s.stats.omen.n++;
        if (hit) s.stats.omen.hit++;
      }
      ev.push({ t: 'followDone', uid: p.uid, kind: 'omen', ult: s.units[p.uid] ? p.ult : 0, hit, want, got: code, gain, target: u.uid });
      resolveFU(s, ev);
      if (s.phase === 'over' || !s.units[u.uid]) return;
    }
  }

  /* ---------------------------------------------------------------
   11. 행동 실행
   --------------------------------------------------------------- */
  function actCore(s, a) {
    const ev = [];
    if (s.phase === 'over') return ev;
    if (s.stats) s.stats.actions++;
    if(a.type==='holster'){
      const u=s.units[s.current];
      if(s.phase!=='unit'||u?.cid!=='billy')throw Error('not Billy’s turn');
      if(!u.st.fired&&u.st.silence>0)u.st.silence--;
      return finishUnit(s,u,a,ev,{},false,{}, {},false);
    }
    if (a.type === 'unit') return actUnit(s, a, ev);
    if (a.type === 'card') return actCard(s, a, ev);
    if (a.type === 'end') {
      const sd = authorSide(s.current);
      s.sides[sd].tempInk = 0;
      s.sides[sd].kills = 0;
      s.sides[sd].echo = 0;
      s.sides[sd].discount = 0;
      endTurnTimeline(s, s.current);
      ev.push({ t: 'endTurn', actor: s.current });
      s.current = null;
      s.phase = 'ready';
      return ev;
    }
    throw new Error('unknown action');
  }

  /** 공격하는 전투 스킬이 있는 인물 (이중 타격 대상) — 저격수는 장전 뒤 저격 */
  function hasAtkSkill(u) {
    const c = u && CHAR[u.cid];
    return !!c && !c.passive && !c.auto && [c.skill, c.skill2, ...(c.stages || [])].some(d => d && isAttackSkill(d));
  }
  function isAttackSkill(d) {
    return d.fx.some(
      f =>
        f[0]==='railRun'||f[0]==='shadeRush'||
        f[0] === 'guernica' || f[0] === 'mirrors' || f[0] === 'crush' || f[0] === 'origin' || f[0] === 'starry' || f[0] === 'nirvana' || f[0] === 'heavens' || f[0] === 'supper' ||
        f[0] === 'sever' || f[0] === 'emc2' || f[0] === 'aria' || f[0] === 'crane' || f[0] === 'checkmate' || f[0] === 'hurl' || f[0] === 'fanBilly' || f[0] === 'curtain' ||
        f[0] === 'royal' ||
        f[0] === 'redMoon' || f[0] === 'grudge' ||
        f[0] === 'ricochet' || f[0] === 'cashout' ||
        f[0] === 'dmg' ||
        f[0] === 'snipe' ||
        f[0] === 'shatter' ||
        f[0] === 'bloom' ||
        f[0] === 'blossom' ||
        f[0] === 'release' ||
        f[0] === 'soulBurst' ||
        f[0] === 'gamble' ||
        f[0] === 'allin' ||
        f[0] === 'arms',
    );
  }

  function actUnit(s, a, ev) {
    const u = s.units[s.current];
    if (!u) throw new Error('no current unit');
    const side = u.side;
    const av = unitActionAvailability(s)[a.kind];
    if (!av.ok) throw new Error('illegal skill ' + a.kind + ' ' + av.why);
    const d = av.def;
    const legalT =
      d.tgt === 'formation'
        ? validLayout(s, side, a.target && a.target.layout)
        : d.tgt === 'alloc'
          ? validAlloc(s, side, u, a.target && a.target.alloc)
          : av.targets.some(t => sameTarget(t, a.target));
    if (!legalT) throw new Error('illegal target');
    const shot=u.cid==='billy'&&a.kind==='basic';
    if(shot&&(!Number.isInteger(a.target.ammo)||a.target.ammo<0||a.target.ammo>3||!u.st.ammo.includes(String(a.target.ammo))))throw Error('사용할 수 없는 탄환');
    if (s.stats) {
      const k = u.cid + ':' + a.kind;
      s.stats.use[k] = (s.stats.use[k] || 0) + 1;
    }
    const sdata = s.sides[side];
    const d0 = skillDef(u, a.kind, s);
    const inkBefore = sdata.ink;
    const um = CHAR[u.cid].ultMul || 1; // 명사수: 궁극기 게이지가 더 빨리 참
    const stage = CHAR[u.cid].basics ? u.st.surge : CHAR[u.cid].stages ? evoStage(u) : undefined; // 용기사: 이번 기본기의 강화 단계 · 다윈: 지금의 인류
    let usedPip = false;
    if (d0.reveal) {
      u.ult = 0;
      if (a.kind === 'basic') gainInk(s, side, RULES.INK_BASIC);
    } // 예언가 운명 기술: 점괘를 모두 씀
    else if (a.kind === 'basic') {
      if(shot){
        if(u.st.fired){const temp=Math.min(sdata.tempInk,CHAR.billy.extraInk);sdata.tempInk-=temp;sdata.ink-=CHAR.billy.extraInk-temp;}
      }else gainInk(s, side, RULES.INK_BASIC);
      u.ult = Math.min(ultMaxOf(u), u.ult + Math.round((d0.ultGain != null ? d0.ultGain : RULES.ULT_BASIC) * um));
    } else if (d0.omen) {
      gainInk(s, side, d0.inkGain || 0);
    } // 예언가 예지: 세 버튼 모두 겉으로 똑같이 잉크 +1 (궁극기 예언도 점괘를 쓰지 않음)
    else if (a.kind === 'skill') {
      if (usesPip(u, d0)) {
        u.st.pips--;
        usedPip = true;
      } // 용린: 잉크 대신
      else {
        const ic = inkCost(d0);
        const ft = Math.min(sdata.tempInk, ic);
        sdata.tempInk -= ft;
        sdata.ink -= ic - ft;
      }
      u.ult = Math.min(ultMaxOf(u), u.ult + Math.round((d0.ultGain != null ? d0.ultGain : RULES.ULT_SKILL) * um));
    } else {
      u.ult = 0;
    }
    if (u.st.silence > 0) u.st.silence--;
    const attack = isAttackSkill(d);
    let reps = 1,
      bonus = 0;
    const used = {};
    // 별의 가호(점성술사): 행동할 때마다(행동 직전) 별 +1 — 별은 그 차례 안에서만 남는다 (한 번 더 행동·재행동·차례 유지 기술로 쌓임)
    if (u.st.astro > 0 && u.st.astroN < RULES.ASTRO_MAX) {
      u.st.astroN++;
      used.astro = u.st.astroN;
    }
    if (attack) {
      if (u.st.double > 0 && a.kind === 'skill' && (u.cid!=='gilgamesh'||a.target.alloc.split(',').length<CHAR.gilgamesh.swordCount-u.st.swords.length)) {
        u.st.double--;
        reps = 2;
        used.double = true;
      } // 이중 타격: 전투 스킬에만
      // (2026-12) 군공 6칸은 이제 '기본기 2번'이 아니라 곧바로 재행동 — 행동 끝에서 처리
      if (u.st.warcry_n > 0) {
        bonus = RULES.WARCRY * u.st.warcry_n;
        used.warcry = u.st.warcry_n;
        tickBuff(u, 'warcry');
      }
    }
    let mul = 1;
    if (attack && u.st.flip) {
      u.st.flip = 0;
      mul *= RULES.FLIP_MUL;
      used.flip = true;
    } // 공중제비: 이번 공격 +40%
    if (d.manaScale && u.st.mana > 0) {
      mul *= 1 + d.manaScale * u.st.mana;
      used.mana = u.st.mana;
    } // 마검 베기: 마력 1당 +15%
    const addMul = d.soulAdd ? d.soulAdd * (u.st.soul || 0) : 0;
    if (addMul) used.soul = u.st.soul; // 영혼 창: 영혼 1개당 +25%
    ev.push({
      t: 'action',
      uid: u.uid,
      side,
      kind: a.kind,
      name: shot?cartridge(a.target.ammo).name:d.name,
      cid: u.cid,
      target: a.target,
      reps,
      used,
      ink: sdata.ink,
      inkDelta: sdata.ink - inkBefore,
      ult: u.ult,
      dragon:u.st.dragon, sunForm:u.st.form,
      stage,
      pip: usedPip,
      pips: u.st.pips,
      keep: !!d.keep,
      astroN: u.st.astroN,
      astroLeft: u.st.astro,
      omen: !!d.omen,
      reveal: !!d.reveal,
      as: d.mimic || null,
    });
    const ctx = {
      self: u.uid,
      target: Object.assign({}, a.target),
      bonus,
      kind: a.kind,
      reach: a.kind === 'skill' && d.tgt === 'enemyAny' ? 'ranged' : unitReach(u),
      splash: d.fx.some(f => f[1] === 'adjacent'),
      retarget: false,
      critBonus: d.critBonus || 0,
      breakBonus: d.breakBonus || 0,
      breakAnyEl: !!d.breakAnyEl,
      mul,
      addMul,
      superMul: d.superMul || 1,
      dragon:u.st.dragon, sunForm:u.st.form, volley: a.kind === 'ult' && u.cid!=='kael' && u.cid!=='phoenix' && u.cid!=='leviathan' && u.cid!=='atlas' && !CHAR[u.cid].huge ? VOLLEY_N : 0,
    };
    const quarry=s.units[ctx.target.uid];
    const held=u.st.prey;
    const fiery=u.cid==='orthros'&&!u.st.blue&&quarry && (quarry.st.burn || quarry.st.frost || quarry.st.frozen);
    const ev0 = ev.length;
    for (let r = 0; r < reps; r++) {
      if (r > 0) {
        ctx.retarget = true;
        ev.push({ t: 'repeat', uid: u.uid });
        if (u.st.astro > 0 && u.st.astroN < RULES.ASTRO_MAX) {
          u.st.astroN++;
          ev.push({ t: 'astro', uid: u.uid, n: u.st.astroN, left: u.st.astro, why: 'star' });
        }
        if (used.merit) {
          // 군공: 두 번째 기본기도 온전한 기본기 (잉크 +1 · 궁극기 게이지)
          const b2 = sdata.ink;
          gainInk(s, side, 1);
          ev.push({ t: 'ink', side, ink: sdata.ink, delta: sdata.ink - b2, merit: true });
          const g = Math.round((d0.ultGain != null ? d0.ultGain : RULES.ULT_BASIC) * um);
          u.ult = Math.min(ultMaxOf(u), u.ult + g);
          ev.push({ t: 'ultGain', uid: u.uid, ult: u.ult, n: g, merit: true });
        }
      }
      for (const f of d.fx) {
        if(shot){fireCylinder(s,u,ctx,ev,false);break;}
        if(r>0 && u.cid==='phoenix' && u.st.form!==ctx.sunForm)break;
        if (r > 0 && f[0] === 'extraTurn') continue;
        if (s.phase === 'over' && f[0]!=='sunCost') break;
        if (!s.units[u.uid]) break;
        const start=ev.length;
        applyFx(s, side, f, ctx, ev);
        // 방패로 대신 맞은 인물에게만 부여. 중복 피격은 한 번만 센다.
        if(u.cid==='kael' && a.kind==='skill'){
          const marked=new Set(), burst=[];
          for(const h of ev.slice(start)){
            const v=s.units[h.uid];
            if(h.t!=='hit'||h.kind!=='skill'||h.src!==u.uid||!v||v.side===side||h.bubble||h.mirrored||h.killed||marked.has(h.uid))continue;
            marked.add(h.uid);
            if(shrug(s,v,ev))continue;
            const n=(v.st.flame||0)+1;
            v.st.flame=n>=CHAR.kael.flameLimit?0:n;
            ev.push({t:'flameStack',uid:h.uid,n});
            if(n>=CHAR.kael.flameLimit)burst.push(h.uid);
          }
          if(burst.length)(s.fu ||= []).push({uid:u.uid,kind:'inferno',by:u.uid,targets:burst});
        }
      }
    }
    if(fiery && s.units[u.uid] && s.units[quarry.uid] && s.phase!=='over'){
      applyFx(s,side,['dmg','T',CHAR.orthros.fireHit],{...ctx,bonus:0,addMul:0},ev);
    }
    const hasten=s.board[side].some(id=>s.units[id]?.cid==='lumi') &&
      ev.slice(ev0).some(e=>e.t==='hit' && e.src===u.uid && e.kind===a.kind && e.slower);
    if (s.units[u.uid] && CHAR[u.cid].trait === 'steal') artTheft(s, u, ev0, a.kind, ev);
    if (s.units[u.uid] && CHAR[u.cid].trait === 'eureka') gainInsight(s, u, a.kind, ev);
    // 투신: 팔이 둘 이상 자랐으면 준 피해의 25% 회복
    if (s.units[u.uid] && CHAR[u.cid].trait === 'asura' && u.st.arms >= 2 && ctx.dealt > 0 && s.phase !== 'over') {
      const amt = Math.min(Math.round(ctx.dealt * RULES.ARM_LEECH), u.maxhp - u.hp);
      if (amt > 0) {
        u.hp += amt;
        ev.push({ t: 'heal', uid: u.uid, amount: amt, hp: u.hp, leech: true });
      }
    }
    // 피의 갈증이 가득 찬 채 남아 있으면(다운·빙결로 못 터졌던 경우) 행동하면서 터진다
    if (s.units[u.uid] && CHAR[u.cid].trait === 'thirst' && u.st.thirst >= RULES.THIRST_MAX && !u.st.thirstQ && s.phase !== 'over') {
      u.st.thirstQ = 1;
      queueFU(s, u.uid, 'thirst', u.uid);
    }
    if (s.units[u.uid] && CHAR[u.cid].trait === 'canvas') {
      u.st.brush = Math.min(RULES.BRUSH_MAX, u.st.brush + 1);
      ev.push({ t: 'brush', uid: u.uid, n: u.st.brush });
      if (u.st.brush >= RULES.BRUSH_MAX && s.phase !== 'over') queueFU(s, u.uid, 'canvas', u.uid);
    }
    if (s.units[u.uid]) wakeGravity(s, u); // 다운·빙결로 못 펼쳤던 중력장
    if (s.units[u.uid] && CHAR[u.cid].trait === 'salvo' && u.st.salvo >= RULES.SALVO_MAX && !u.st.salvoQ && s.phase !== 'over') {
      u.st.salvoQ = 1;
      queueFU(s, u.uid, 'salvo', u.uid);
    } // 막혔던 일제 포격
    if (attack && s.phase !== 'over' && ev.slice(ev0).some(e => e.t === 'hit' && e.src === u.uid && e.kind === a.kind)) studyMove(s, u, a.kind, ev);
    if (CHAR[u.cid].trait !== 'petal') debuffFlowers(s, side, ev0, ev);
    if (a.kind === 'skill' && !COPY_BAN[u.cid] && !CHAR[u.cid].summon) {
      s.lastSkill = u.cid;
      for (const k in s.units) {
        const w = s.units[k];
        if (CHAR[w.cid].trait === 'mimic' && w.st.mem !== u.cid) {
          w.st.mem = u.cid;
          ev.push({ t: 'mimicMem', uid: w.uid, cid: u.cid, from: u.uid });
        }
      }
    }
    resolveFU(s, ev);
    if(held&&s.units[u.uid]&&held===u.st.prey)digest(s,u,ev);
    fieldAfterAct(s, u, ev); // 낙뢰·눈보라 필드
    resolveOmen(s, u, a.kind, ev); // 예언가: 이 인물을 노린 예언이 있으면 맞혔는지 본다
    // 재행동(닌자): 이번 행동의 공격으로 적을 쓰러뜨렸고 게이지가 남아 있으면 곧바로 한 번 더 행동
    if (
      CHAR[u.cid].trait === 'reaper' &&
      s.units[u.uid] &&
      s.phase !== 'over' &&
      u.st.chain > 0 &&
      ev.slice(ev0).some(e => e.t === 'hit' && e.killed && e.src === u.uid && e.kind !== 'reflect')
    ) {
      u.st.chain--;
      s.pendingExtra = String(u.uid);
      ev.push({ t: 'resurge', uid: u.uid, n: u.st.chain, max: u.st.chainMax });
    }
    // 차례를 끝내지 않는 기술 (용기사 강화): 같은 인물이 이어서 다시 고른다
    if (d.keep && s.units[u.uid] && s.phase !== 'over') {
      if (attack) u.st.aim = 0;
      ev.push({ t: 'keepTurn', uid: u.uid });
      return ev;
    }
    return finishUnit(s,u,a,ev,d,attack,used,ctx,hasten);
  }
  function finishUnit(s,u,a,ev,d,attack,used,ctx,hasten){
    if(u.cid==='kael' && ctx.dragon && s.units[u.uid])ev.push({t:'kaelForm',uid:u.uid,n:--u.st.dragon});
    if(u.cid==='billy')u.st.fired=0;
    if(u.cid==='toto'&&!u.st.skipTrain&&s.units[u.uid]){runTrain(s,u,1,ev);resolveFU(s,ev);}
    bombTick(s, u, ev); // 시한폭탄
    dirgeTick(s,u,ev);
    // 용기사: 기본기를 쓰면 강화 단계가 0으로
    if (CHAR[u.cid].basics && a.kind === 'basic' && s.units[u.uid] && (u.st.surge || u.st.surgeS || u.st.surgeU)) {
      u.st.surge = u.st.surgeS = u.st.surgeU = 0;
      ev.push({ t: 'surge', uid: u.uid, n: 0, why: 'reset', pips: u.st.pips });
    }
    // 그림자: 기본기·궁극기를 쓰면 모습이 드러난다 (전투 스킬은 유지)
    if (s.units[u.uid] && u.stealth && a.kind !== 'skill') {
      u.stealth = false;
      ev.push({ t: 'stealth', uid: u.uid, on: false, why: a.kind });
    }
    // 행동 후 처리
    if (s.units[u.uid]) {
      if(u.cid==='orthros'){
        u.st.blue=1-u.st.blue;
        ev.push({t:'shiftWolf',uid:u.uid,blue:u.st.blue});
      }
      for(const k of giftKeys)if(u.st[k]&&!ctx.fresh?.[k])u.st[k]--;
      if (u.st.weaken > 0) u.st.weaken--;
      if (u.st.corrode > 0) u.st.corrode--;
      if (u.st.bounty > 0) u.st.bounty--;
      tickLink(s, u, ev);
      if (u.st.xweak > 0 && !--u.st.xweak) {
        ev.push({ t: 'implantOff', uid: u.uid, el: u.xwEl });
        u.xwEl = null;
      }
      if (u.st.vow > 0 && a.kind !== 'ult') u.st.vow--;
      if (u.st.share > 0 && a.kind !== 'skill' && !--u.st.share) ev.push({ t: 'shareOff', uid: u.uid, why: 'time' });
      if (u.st.shoulder > 0 && a.kind !== 'skill' && !--u.st.shoulder) ev.push({ t: 'shoulderOff', uid: u.uid, why: 'time' });
      if (u.st.dream > 0 && !ctx.fresh?.dream && !--u.st.dream) ev.push({ t: 'dreamOff', uid: u.uid, why: 'time' });
      if (u.st.atone > 0 && !--u.st.atone) {
        u.st.atoneSrc = 0;
        ev.push({ t: 'atoneOff', uid: u.uid });
      }
      if (attack && u.st.calm) u.st.calm = 0;
      if (u.st.aim > 0 && attack) u.st.aim = 0;
      if (u.st.imbue > 0 && attack) {
        u.st.imbue--;
        ev.push({ t: 'imbue', uid: u.uid, n: u.st.imbue });
      }
      tickBuff(u, 'empower');
      tickBuff(u, 'focus');
      tickBuff(u, 'fervor');
      tickBuff(u, 'brkup');
      tickBuff(u, 'pierce');
      tickBuff(u, 'atkup');
      if (u.st.vitalT > 0 && !--u.st.vitalT) endVital(u, ev); // 정령 폭풍: 최대 체력 증가 끝
      // 되감기(시간술사): 행동을 마치면 곧바로 한 번 더 행동 (덤 행동). 다른 '한 번 더 행동'이 이미 걸려 있으면 그다음으로 미룸
      if (u.st.encore && !s.pendingExtra && s.phase !== 'over') {
        u.st.encore = 0;
        u.st.encoreSrc = 0;
        s.pendingExtra = String(u.uid);
        ev.push({ t: 'encore', uid: u.uid, why: 'fire' });
      }
      // 군공: 받은 아군이 행동할 때마다 +1 (2번 나가는 기본기로 비운 차례는 제외)
      if (u.st.meritSrc && !used.merit && u.st.merit < RULES.MERIT_MAX && s.units[u.st.meritSrc]) {
        u.st.merit++;
        ev.push({ t: 'merit', uid: u.uid, n: u.st.merit, src: u.st.meritSrc, gain: 1, why: 'act', max: RULES.MERIT_MAX });
      }
      meritFire(s, u, ev); // 군공 6칸: 그 아군이 곧바로 한 번 더 행동
      tickWard(u, ev);
      if (u.st.haste > 0) {
        u.st.haste--;
      }
      endTurnTimeline(s, String(u.uid));
      if(ctx.again && s.tl[u.uid] && s.phase!=='over'){
        const e=s.tl[u.uid];
        e.av=0;e.seq=s.hasteSeq++;e.nx=1;
      }
      if(hasten && s.tl[u.uid] && s.pendingExtra!==String(u.uid)){
        const e=s.tl[u.uid],before=e.av;e.av*=1-CHAR.lumi.hurryRate;
        ev.push({t:'tlShift',uid:u.uid,kind:'quick',before,after:e.av,pct:CHAR.lumi.hurryRate});
      }
      if (d.quick && s.pendingExtra !== String(u.uid)) {
        const e = s.tl[u.uid],
          before = e.av;
        e.av *= 1 - d.quick;
        ev.push({ t: 'tlShift', uid: u.uid, kind: 'quick', before, after: e.av, pct: d.quick });
      }
    }
    ev.push({ t: 'endTurn', actor: String(u.uid) });
    s.current = null;
    if (s.phase !== 'over') s.phase = 'ready';
    return ev;
  }

  function sameTarget(a, b) {
    a = a || {};
    b = b || {};
    return (
      a.uid == b.uid &&
      a.uid2 == b.uid2 &&
      a.slot == b.slot &&
      a.grave == b.grave &&
      a.guess === b.guess &&
      a.dir === b.dir &&
      a.card == b.card &&
      a.cards == b.cards &&
      a.layout == b.layout &&
      a.alloc == b.alloc &&
      a.cells == b.cells
    );
  }

  /** 검성 꽃잎: 이번 행동(ev[from..])에서 내 편이 디버프를 건 적마다 꽃 표식 1개, 꽃잎은 최대 PETAL_ACT장 */
  function debuffFlowers(s, side, from, ev) {
    if (s.phase === 'over') return;
    const P = s.board[side].filter(x => x != null && s.units[x] && CHAR[s.units[x].cid].trait === 'petal').map(x => s.units[x]);
    if (!P.length) return;
    const hit = [];
    for (let i = from; i < ev.length; i++) {
      const e = ev[i];
      if (
        !(e.t === 'status' ? FLOWER_DEBUFF[e.key] : e.t === 'flameStack' || e.t === 'freeze' || e.t === 'implant' || e.t === 'bombSet' || e.t === 'link' || e.t === 'puppet')
      )
        continue;
      for (const id of e.t === 'link' ? [e.uid, e.other] : [e.uid]) {
        const u = s.units[id];
        if (u && u.side !== side && !CHAR[u.cid].passive && !hit.includes(id)) hit.push(id);
      }
    }
    bloomOn(s, P, hit, RULES.PETAL_ACT, ev, 'debuff');
  }
  /** 검성 등장: 이미 디버프가 걸려 있던 적마다 꽃이 핀다 */
  function arriveFlowers(s, u, ev) {
    if (CHAR[u.cid].trait !== 'petal') return;
    bloomOn(
      s,
      [u],
      s.board[1 - u.side].filter(x => {
        const w = x != null && s.units[x];
        return (
          w &&
          !CHAR[w.cid].passive &&
          (Object.keys(FLOWER_DEBUFF).some(k => w.st[k] > 0) || w.st.frozen > 0 || w.st.xweak > 0 || w.st.bomb || w.st.link > 0 || w.st.puppet)
        );
      }),
      9,
      ev,
      'arrive',
    );
  }
  function bloomOn(s, P, hit, cap, ev, why) {
    if (!hit.length) return;
    const g = Math.min(cap, hit.length);
    for (const p of P) p.ult = Math.min(ultMaxOf(p), p.ult + g);
    for (const t of hit) {
      const u = s.units[t];
      u.st.flower = Math.min(STATUS_CAP.flower, (u.st.flower || 0) + 1);
      ev.push({ t: 'flower', uid: t, n: u.st.flower, add: 1, src: P[0].uid, petals: P[0].ult, max: ultMaxOf(P[0]), why, gain: t === hit[0] ? g : 0 });
    }
  }

  function actCard(s, a, ev) {
    const sd = authorSide(s.current),
      side = s.sides[sd];
    const hi = a.hand != null ? a.hand : side.hand.indexOf(a.card);
    const cid = side.hand[hi];
    if (!cid) throw new Error('no card');
    const ci = playInfo(s, sd, cid),
      eid = ci.copy || cid; // eid: 실제로 나가는 마법 (대필이면 따라 쓴 마법)
    if (lacksSpecialInk(s, sd, ci)) throw new Error('special ink');
    if (cardCost(s, sd, ci) > inkOf(s, sd)) throw new Error('ink');
    const legal = cardTargets(s, sd, hi);
    if (!legal.some(t => sameTarget(t, a.target))) throw new Error('illegal card target ' + cid + ' ' + JSON.stringify(a.target));
    let verdict;
    if(eid==='whodunit'){
      // 메아리 두 번째 타격도 처음에 고른 답으로 처리한다.
      const cards=testimony(s,sd), chosen=cards[a.target.guess];
      const answer=cards.find(id=>s.sides[1-sd].hand.includes(id));
      verdict={answer,chosen,correct:!!s.estimateGuess || chosen===answer};
    }
    side.hand.splice(hi, 1);
    let cost = cardCost(s, sd, ci);
    if (ci.kind === 'unit') side.summoned = (side.summoned || 0) + 1;
    const fromTemp = Math.min(side.tempInk, cost);
    side.tempInk -= fromTemp;
    cost -= fromTemp;
    side.ink -= cost;
    if (ci.specialCost) side.specialInk -= ci.specialCost;
    ev.push({ t: 'cardPlay', side: sd, card: cid, copy: ci.copy, specialInk: side.specialInk, hand: hi, target: a.target, ink: side.ink, temp: side.tempInk });
    side.lastPlayed = cid;
    if (s.stats) s.stats.plays[sd].push(cid);
    if (ci.kind === 'unit') {
      if (side.discount && ci.rar !== 'myth') {
        side.discount = 0;
      }
      if (ci.char.huge) makeRoom(s, sd, a.target.slot, ev);
      enterField(s, sd, ci.cid, a.target.slot, ev);
    } else {
      const twice = side.echo && eid !== 'echo';
      if (twice) side.echo = 0;
      side.lastSpell = eid;
      // 주문 각인(마검사): 이번 피해 마법에 각인한 마검사들의 공격력을 더한다 (메아리로 두 번 나가면 두 번 다)
      let eng = 0;
      if (ci.spell.fx.some(f => f[0] === 'fixed' || (f[0] === 'verdict' && verdict.correct)) && side.engrave && side.engrave.length) {
        const by = side.engrave.filter(x => s.units[x]);
        eng = Math.round(by.reduce((acc, x) => acc + effAtk(s.units[x]), 0));
        side.engrave = [];
        if (by.length) ev.push({ t: 'engraveFire', side: sd, uids: by, add: eng, card: cid });
      }
      for (let r = 0; r < (twice ? 2 : 1); r++) {
        if (r > 0) {
          if (s.phase === 'over') break;
          ev.push({ t: 'echo', side: sd, card: cid });
        }
        const ctx = { self: null, target: Object.assign({}, a.target), bonus: 0, spell: eid, engrave: eng, verdict, estimate:s.estimateGuess };
        for (const f of ci.spell.fx) {
          if (s.phase === 'over') break;
          applyFx(s, sd, f, ctx, ev);
        }
      }
      debuffFlowers(s, sd, 0, ev);
      side.spellGrave.push(cid);
      // 마력 흡수(마검사): 내 작가가 마법 카드를 쓸 때마다 마력 +1
      if (s.phase !== 'over')
        for (const x of s.board[sd]) {
          const w = x != null && s.units[x];
          if (w && CHAR[w.cid].trait === 'mana' && w.st.mana < RULES.MANA_MAX) {
            w.st.mana++;
            ev.push({ t: 'mana', uid: w.uid, n: w.st.mana, gain: 1, why: 'spell', card: cid });
          }
        }
    }
    resolveFU(s, ev);
    ev.push({ t: 'cardDone', side: sd, card: cid });
    return ev;
  }

  /* ---------------------------------------------------------------
   12. AI — 1수 앞 평가 (그리디)
   --------------------------------------------------------------- */
  const SURGE_EV = [1, 1.6, 2.25, 3.0, 5.2]; // 강화 단계별 기본기 기대 배율 (AI 판단용, 4단은 옆 적 피해 포함)
  const AI_W = { unitBase: 14, hp: 1.0, shield: 0.9, offense: 0.5, tempo: 0.9, ult: 0.05, ink: 1.3, hand: 1.6, deck: 0.15 }; // 2026-12 자가 대전 조정
  /* 빌드업 계수 — 손패·잉크를 '지금 쓰면 얻는 값'만이 아니라 '나중에 쓸 수 있는 값'으로도 본다 (자가 대전으로 조정) */
  const AI_P = {
    handCost: 0,
    inkHi: 6.0,
    inkLo: 0.8,
    endBonus: 0.6,
    focus: 0,
    danger: 0,
    ultBuff: 0,
    lowHp: 4,
    core: 0,
    setup: 2.5,
    hold: 0.3,
    coreBuff: 0,
    tSoon: 0,
    tCarry: 0,
    tUlt: 0,
    combo: 0.7,
    mix: 0.8,
  }; // 빌드업 계수: 자가 대전에서 실력은 그대로 두고 '모았다가 터뜨리는' 흐름이 생기는 값
  /* 빌드업 — 덱마다 작전(plan): core 핵심 인물 · setup 먼저 깔 준비 카드 · hold 터뜨릴 때까지 아껴 둘 결정타 카드.
   '폭발 타이밍'(핵심 인물의 궁극기가 찼거나, 잉크·손패가 가득 찼거나, 판 후반)이 오기 전까지 결정타를 쥐고 잉크를 모은다. */
  function burstWindow(s, sd) {
    const side = s.sides[sd],
      P = side.plan;
    if (!P) return true;
    if (s.round >= (P.burstRound || 9)) return true;
    if (side.ink >= inkMax(s, sd) || side.hand.length >= RULES.HAND_MAX - 1) return true;
    for (const uid of s.board[sd]) {
      if (uid == null) continue;
      const u = s.units[uid];
      if (P.core.includes(u.cid) && u.ult >= ultMaxOf(u)) return true;
    }
    for (const uid of s.board[1 - sd]) {
      if (uid == null) continue;
      const u = s.units[uid];
      if (u.hp <= 10 && !CHAR[u.cid].passive && !CHAR[u.cid].summon) return true;
    } // 마무리할 수 있을 때
    return false;
  } // inkHi: 손패에서 가장 비싼 카드 값까지 모은 잉크 / inkLo: 그 이상 남는 잉크

  function offense(u) {
    return (effAtk(u) * unitSpeed(u)) / 100;
  }

  /** 속성 부여의 값어치: 원래는 약점이 아닌, 실드가 남은 적의 비율 */
  function imbueGain(s, sd, u) {
    let n = 0,
      g = 0;
    for (const x of s.board[1 - sd]) {
      const t = x != null && s.units[x];
      if (!t || CHAR[t.cid].passive) continue;
      n++;
      if (t.toughMax > 0 && !t.st.broken && !unitWeakTo(t, u)) g++;
    }
    return n ? g / n : 0;
  }
  function bombNear(s, u) {
    return neighbors(s, u.side, u.slot).length;
  }
  function sideScore(s, sd) {
    let sc = 0;
    const late = s.round >= RULES.MAX_ROUNDS - 1;
    let meleeThreat = 0,
      enemyRangedOff = 0,
      maxHit = 0;
    const plan = s.sides[sd].plan,
      dread = s.board[1 - sd].some(x => x != null && s.units[x].cid === 'musashi'),
      watched = seesKarma(s, 1 - sd);
    for (const e of s.board[1 - sd])
      if (e != null && !CHAR[s.units[e].cid].passive) {
        const eu = s.units[e];
        if (CHAR[eu.cid].reach === 'melee') meleeThreat++;
        else enemyRangedOff += offense(eu);
        const h = effAtk(eu) * (eu.ult >= ultMaxOf(eu) ? 2.2 : 1.5) * climaxMul(s);
        if (h > maxHit) maxHit = h;
      }
    for (const uid of s.board[sd]) {
      if (uid == null) continue;
      const u = s.units[uid];
      const off = offense(u);
      if (CHAR[u.cid].passive) {
        sc += 2 + u.hp * 0.3;
        continue;
      }
      let v =
        (CHAR[u.cid].summon ? 4 : AI_W.unitBase) +
        u.hp * AI_W.hp * (late ? 1.6 : 1) +
        u.shield * AI_W.shield +
        off * 4 * AI_W.offense +
        u.ult * AI_W.ult;
      if(u.cid==='kael')v+=(u.st.dragon||0)*11;
      if(u.cid==='phoenix')v+=[0,1,2].slice(u.st.form+1).reduce((n,f)=>n+CHAR.phoenix.forms[f].hp*RULES.HP_MUL,0)*AI_W.hp;
      if(u.cid==='faust')v+=u.st.written*4;
      if(u.cid==='gilgamesh')for(const sl of u.st.swords){
        if(s.board[1-sd][sl]!=null)v+=.32*off;
      }
      const e = s.tl[uid];
      if (e) v += Math.max(0, 1 - e.av / baseAV(u)) * off * 1.5 * AI_W.tempo;
      const st = u.st;
      v +=
        st.double * 4.5 +
        st.warcry * 2.5 -
        st.mark * 1.5 -
        st.expose * 3 -
        st.silence * (2.5 + (u.ult >= ultMaxOf(u) ? 7 : 0)) -
        (st.dull||0) * 1.1 -
        st.weaken * 2 +
        st.haste * 2.2 +
        (u.guard ? 2 : 0) +
        st.empower * 2.2 -
        st.corrode * 2.2 -
        (st.flame||0)*5 - st.burn * 2.6 +
        (st.focus ? off * 0.9 + st.focus * 0.6 : 0) +
        (st.fervor ? off * 0.5 + st.fervor * 0.4 : 0) +
        (st.empower_n > 1 ? (st.empower_n - 1) * 2.4 : 0) +
        (st.focus_n > 1 ? (st.focus_n - 1) * off * 0.5 : 0) +
        (st.fervor_n > 1 ? (st.fervor_n - 1) * off * 0.4 : 0) +
        (st.warcry_n > 1 ? (st.warcry_n - 1) * 2 : 0) -
        st.dirge * 2.4 -
        (st.fear ? st.fear * 1.2 + (dread ? st.fear * st.fear * 1.6 : 0) : 0) - // 두려움: 무사시가 무대에 있으면 가득 찰수록 위태롭다
        st.grav * 1.6 -
        (st.calm ? off * 0.5 : 0) -
        (st.karma && watched ? u.karma.reduce((n, k) => n + k.p, 0) * 0.42 : 0) + // 업보: 석가모니가 되돌려 줄 몫
        (st.dream ? 7 + maxHit * 0.4 : 0) + (st.eternal ? 11 : 0) +
        (st.atone ? 7 + maxHit * 0.35 + (u.hp < u.maxhp * 0.45 ? 6 : 0) : 0) +
        (st.shoulder ? (6 + 9 * Math.max(0, realUnits(s, sd).length - 1)) * (0.6 + 0.2 * st.shoulder) : 0) +
        (st.load || 0) * 2.6 -
        (st.paintY + st.paintB) * 2.4 -
        (st.lift ? Math.min(u.hp, effAtk(s.units[st.lift]) * (CHAR.newton.skill.fall + CHAR.newton.skill.fallPer * st.grav) * (1 - u.def) * (fieldOn(s, sd, 'gravity') ? RULES.FIELD.GRAV_FALL : 1)) * 0.9 : 0) + // 중력 · 떨어질 때 받을 피해
        (st.stand ? realUnits(s, sd).reduce((n, w) => n + 1.2 + Math.max(0, 16 - w.hp) * 0.5, 0) : 0) + // 필사즉생
        st.resolve * 2.2 +
        (st.adapt ? 5 : 0) +
        (st.windup ? 3 : 0) -
        st.poison * (st.poison + 1) * 0.45 -
        st.frost * 1.3 -
        (st.frozen || st.snare || st.stun ? 5 + off * 2.2 : 0) +
        st.march * 6 + // 승급이 가까운 병정
        (isHidden(s, u) ? 5 + u.hp * 0.25 : 0) -
        (st.bounty ? 8 + u.hp * 0.5 + off * 0.8 + st.bounty * 1.5 : 0) + // 현상금: 받는 피해 2배
        (st.loaded ? effAtk(u) * (inkOf(s, sd) >= 1 ? 1.25 : 0.7) : 0) + // 장전: 다음 차례 저격 (쏠 잉크가 있어야 값어치)
        (st.chainMax ? st.chain * 0.8 : 0) +
        (st.horn ? 3+effAtk(u)*.36 : 0) + (st.oath||0)*(u.cid==='duelist'?4:2) +
        (st.blood||0)*.09 + (st.rush||0)*.86 + (st.hour||0)*.63 - (st.delayClock||0)*.69 -
        (st.tardy||0)*.23 + st.vow * 4 -
        (st.grudge ? 1.5 : 0) -
        (u.toughMax ? ((u.toughMax - u.tough) / u.toughMax) * 6 : 0) -
        (st.broken ? 6 + off * 2.4 + u.hp * 0.12 : 0) + // 실드가 깎일수록·다운이면 손해
        (st.brkup_n ? 1.6 * st.brkup_n + st.brkup * 0.4 : 0) +
        (st.pierce_n ? off * 0.5 * st.pierce_n + st.pierce * 0.3 : 0) -
        (st.xweak ? 2.2 + st.xweak * 0.5 : 0) +
        st.pips * 1.25 +
        (st.surge && String(s.current) === String(uid) ? effAtk(u) * SURGE_EV[st.surge] * 0.86 : 0) + // 용기사: 이번 차례에 나갈 강화 기본기
        (u.ward || 0) * 0.62 * Math.min(1, 0.4 + 0.3 * (st.wardT || 0)) +
        (CHAR[u.cid].trait === 'thirst' ? (st.thirst || 0) * 0.9 + (st.thirst >= 5 ? 2 : 0) : 0) + // 축복 방어막 · 피의 갈증
        (st.encore ? off * 2.6 + 4 : 0) -
        (st.flower || 0) * 1.6 +
        (CHAR[u.cid].trait === 'petal' ? u.ult * 1.4 : 0) + // 되감기 · 꽃 표식(적에게 남은 만큼 손해) · 꽃잎
        (st.meritSrc ? 1.5 + st.merit * (effAtk(u) + 3) * 0.25 : 0) + // 군공: 한 칸 ≈ 재행동 한 번의 1/6
        (st.astro ? off * (st.astroArm ? 0.35 : 0.8) + off * 0.3 * st.astroN : 0) +
        (st.atkup_n ? st.atkup * 0.4 * st.atkup_n : 0) + // 별의 가호 · 공격력 증가
        (st.flip ? off * 1.2 + 1 : 0) +
        (st.mana || 0) * (1.0 + effAtk(u) * 0.14) -
        (st.link ? 2.5 + st.link * 0.9 : 0) -
        (st.puppet ? off * 3 + 6 : 0) + // 공중제비 · 마력 · 운명의 실 · 꼭두각시
        (st.luck || 0) * (1.8 + (st.luck || 0) * 0.7) +
        (st.soul || 0) * 2.4 +
        (st.insight || 0) * 1.2 +
        (st.evo ? Math.min(9, st.evo) * 2.1 + Math.max(0, Math.min(RULES.EVO_MAX, st.evo) - 9) * 0.8 : 0) + // 적응
        (st.brush || 0) * 2.6 + // 고흐의 지평선
        (st.salvo || 0) * 1.6 +
        (CHAR[u.cid].trait === 'oracle' ? u.ult * 6 + (st.omen ? 3 : 0) : 0) + // 영혼 · 포탄 · 점괘
        (st.share ? (4.5 + 4.5 * Math.max(0, realUnits(s, sd).length - 1)) * (0.6 + 0.2 * st.share) : 0) +
        (st.arms >= 2 ? off * 0.8 : 0) + // 고통 분담 · 수라의 팔 흡혈
        (st.imbue ? st.imbue * (0.8 + (1 + (CHAR[u.cid].brk || 0)) * 2.6 * imbueGain(s, sd, u)) : 0) -
        (st.press ? 5 + off * 2.6 : 0) -
        (st.bomb ? Math.min(u.hp + 10, RULES.BOMB_DMG) * 0.85 + bombNear(s, u) * RULES.BOMB_NEAR * 0.8 : 0) + // 속성 부여 · 짓누르기 · 시한폭탄
        (st.bubble ? 10 : 0) + (st.coins || 0)*1.15 +
        (st.mirror ? 6 : 0) +
        (st.aim ? off * 1.3 + 2 : 0) +
        (st.taunt ? 2 + u.hp * 0.08 + u.def * 12 + (CHAR[u.cid].trait === 'counter' ? 5 : 0) : 0); // 재행동 게이지
      if (st.quake) {
        const seen = new Set();
        for (const c of st.quake) {
          const x = occupant(s, 1 - sd, +c);
          if (x == null || seen.has(x)) continue;
          seen.add(x);
          const w = s.units[x], hurt = effAtk(u) * CHAR[u.cid].ult.fx[0][1] * (1 - w.def) * climaxMul(s), left = w.hp + w.shield + (w.ward || 0);
          v += (Math.min(left, hurt) + (hurt >= left ? 12 : 0)) * (CHAR[w.cid].summon ? .35 : .72);
        }
      } // 천지가 무너지다: 떨어질 칸에 서 있는 적만큼 (약점이 격파되면 사라지므로 조금 낮게)
      if (u.deflect) v += enemyRangedOff * 1.4;
      if (u.ult >= ultMaxOf(u)) v += 6;
      // 노출: 상대 근거리 공격이 닿는 칸에 있는 약한 인물은 감점 (자리 바꾸기·밀쳐내기 판단용)
      if (meleeThreat > 0 && (slotRow(u.slot) === 0 || occupant(s, sd, slotCol(u.slot)) == null))
        v -= (off * 0.5 + (u.hp <= 12 ? 2.5 : 0)) * Math.min(1, meleeThreat / 2) * (CHAR[u.cid].row === 'back' ? 1.6 : 0.6);
      // 위험: 체력이 낮은 인물은 곧 잃을 수 있음
      if (u.hp <= 8) v -= AI_P.lowHp;
      if (plan && plan.core.includes(u.cid))
        v +=
          AI_P.core * (off * 4 + 8) +
          AI_P.coreBuff *
            ((st.double ? 1 : 0) +
              (st.empower ? 1 : 0) +
              (st.warcry ? 1 : 0) +
              (st.aim ? 1.5 : 0) +
              (st.atkup ? 0.8 : 0) +
              (st.focus ? 0.8 : 0) +
              (st.haste ? 0.6 : 0)); // 핵심 인물: 지키고 강화를 몰아준다
      if (AI_P.focus) {
        const lost = 1 - u.hp / u.maxhp;
        v -= AI_P.focus * (off * 4 + 4) * lost * lost;
      } // 집중 공격: 많이 다친 인물은 곧 쓰러질 인물
      if (AI_P.danger && u.hp + u.shield <= maxHit && !isHidden(s, u)) v -= AI_P.danger * (4 + off * 2); // 다음 한 방에 쓰러질 수 있는 인물
      if (AI_P.ultBuff && u.ult >= ultMaxOf(u))
        v +=
          AI_P.ultBuff *
          off *
          ((st.double ? 1 : 0) + (st.empower ? 1 : 0) + (st.warcry ? 1 : 0) + (st.focus ? 0.6 : 0) + (st.aim ? 1 : 0) + (st.atkup ? 0.6 : 0)); // 빌드업: 궁극기 직전에 쌓은 강화
      sc += v;
    }
    if (s.hasTomb)
      for (const k in s.units) {
        const m = s.units[k];
        if (m.tomb && m.side === sd) sc += (CHAR.jesus.hp * RULES.HP_MUL + 20) * [0.34, 0.5, 0.7][Math.min(2, m.st.day)];
      } // 무덤: 곧 돌아올 예수
    const side = s.sides[sd];
    for (const b of side.bench) if (side.hand.includes('u:' + b.cid)) sc += 5 + b.hp * 0.45; // 손으로 돌아온 인물
    let need = 0,
      hv = 0;
    for (const c of side.hand) {
      const ci = cardInfo(c);
      if (!ci) continue;
      const k = c.startsWith('u:') ? cardCost(s, sd, ci) : ci.cost;
      hv += k;
      if (k > need) need = k;
    }
    need = Math.min(need, inkMax(s, sd));
    if (plan) {
      const burst = burstWindow(s, sd);
      if (AI_P.combo && !burst) {
        let sum = 0;
        for (const c of side.hand) if (plan.hold.includes(c) && SPELL[c]) sum += SPELL[c].cost;
        need = Math.min(inkMax(s, sd), Math.max(need, Math.round(sum * AI_P.combo)));
      } // 결정타를 한꺼번에 낼 잉크까지 모은다
      for (const c of side.hand) {
        if (plan.setup.includes(c) && s.round <= (plan.setupRound || 4)) sc -= AI_P.setup;
        if (!burst && plan.hold.includes(c)) {
          const ci = SPELL[c];
          sc += AI_P.hold * (1 + (ci ? ci.cost : 1));
        }
      }
    }
    sc += Math.min(side.ink, need) * AI_P.inkHi + Math.max(0, side.ink - need) * AI_P.inkLo + hv * AI_P.handCost - side.ink * AI_W.ink;
    sc +=
      side.ink * AI_W.ink +
      side.tempInk * 1.2 +
      side.bank * 1.1 +
      side.spring * 1.3 +
      Math.min(2, side.maxBonus) * (s.round <= 8 ? 2.4 : 0.8) +
      side.hand.length * AI_W.hand +
      Math.min(side.deck.length, 6) * AI_W.deck;
    sc += cloudValue(s, sd);
    // 숨은 덫: 상대가 아직 인물을 더 부를 수 있을 때, 비어 있는 칸일수록
    for (const t of s.traps)
      if (t.side !== sd) {
        const foe = s.sides[t.side],
          more = foe.hand.length + foe.deck.length > 2;
        sc += vacant(s, t.side, t.slot) && more ? (t.slot === 1 ? 7 : t.slot < 3 ? 6 : 5) : 1;
      }
    {
      const F = side.fields || {},
        us = aliveUnits(s, sd).filter(u => !CHAR[u.cid].passive),
        r = k => Math.min(3, F[k] || 0); // 필드: 남은 라운드만큼의 손익
      if (F.forest) sc += us.length * 2.2 * r('forest');
      if (F.storm) sc -= us.length * 1.4 * r('storm');
      if (F.blaze) sc -= us.length * 2.2 * r('blaze');
      if (F.blizzard) sc -= us.length * 3.0 * r('blizzard');
      if (F.moon) sc -= us.reduce((a, u) => a + 1.2 + u.hp * 0.05, 0) * r('moon');
      if (F.fog) sc += us.length * 0.9 * r('fog');
      if (F.gravity) sc -= us.length * 0.8 * r('gravity');
    }
    if (side.engrave && side.engrave.length) {
      const dmgSp = side.hand.some(c => SPELL[c] && SPELL[c].fx.some(f => f[0] === 'fixed'));
      for (const x of side.engrave) if (s.units[x]) sc += effAtk(s.units[x]) * (dmgSp ? 0.75 : 0.35);
    } // 주문 각인
    return sc;
  }

  function evaluate(s, sd) {
    if (s.phase === 'over') return s.winner === sd ? 1e5 : s.winner === -1 ? 0 : -1e5;
    return sideScore(s, sd) - sideScore(s, 1 - sd);
  }

  /** 한 수 앞만 보는 AI가 값어치를 못 보는 '준비' 카드 보정 (그 뒤에 쓸 카드가 있을 때만) */
  function aiCardBonus(s, a) {
    if(a.type==='unit'&&a.kind==='skill'){
      const me=s.units[s.current],v=s.units[a.target?.uid];
      if(me?.cid==='mycor')return v&&validHost(v)?14:-4;
      if(me?.cid==='ruben')return s.sides[me.side].hand[a.target.card]==='fireball'?12:3;
      if(me?.cid==='veil')return me.st.shades.length<4?4:0;
    }
    if(a.type==='holster')return -1;
    if(a.type==='unit'&&s.units[s.current]?.cid==='billy'){
      const u=s.units[s.current],n=u.st.ammo.length;
      if(a.kind==='skill')return n===0?15:n===1?4:-6;
      if(a.kind==='ult')return n>=3?9:-4;
      return u.st.fired?1:6;
    }
    if(a.type==='unit'&&s.units[s.current]?.cid==='leviathan'&&a.kind==='skill')return s.units[s.current].st.prey?3:15;
    if(a.type==='draft'){
      const u=s.units[s.current],n=s.board[1-u.side].filter(Boolean).length;
      if(a.ending===u.st.manuscript&&u.st.written)return 9;
      return a.ending===1?(n>=3?5:0):a.ending===2?Object.values(s.units).filter(w=>w.hp<17).length*3:4;
    }
    if (a.type === 'unit') {
      // 용기사: 궁극기를 먼저 쓰면 용린 2칸으로 잉크 없이 강화할 수 있다
      const u = s.units[s.current];
      if(u?.cid==='mortis'){
        if(a.kind==='skill'){
          const t=s.units[a.target.uid];
          // 정화 전 진혼곡까지 노릴 수 있는 중첩만 평가. 반격을 유발하지 않는 이점도 고려한다.
          const n=Math.min(CHAR.mortis.skill.fx[0][3],STATUS_CAP.dirge-t.st.dirge);
          return n ? n*(u.ult>=60?3.5:2.6)+(t.st.horn||t.st.vow||t.deflect?3:0) : -12;
        }
        if(a.kind==='ult'){
          const n=aliveUnits(s,1-u.side).reduce((sum,t)=>sum+t.st.dirge,0);
          return n?Math.min(15,n*1.9):-30;
        }
      }
      if(u?.cid==='coppelia' && a.kind==='skill'){
        const t=s.units[a.target.uid],left=ultMaxOf(t)-t.ult;
        return left<=0?-10:left<=25?6:['engineer','druid'].includes(t.cid)?3:0;
      }
      if(u?.cid==='atlas')return a.kind==='skill'?2:0;
      if(u?.cid==='celestial')return a.kind==='ult'?(u.st.load-4)*1.5:0; // 하중을 모아 던진다
      if(u?.cid==='shakyamuni'&&a.kind==='ult')return aliveUnits(s,1-u.side).reduce((n,w)=>n+(w.st.karma||0),0)*1.2-6;
      if(u?.cid==='jesus'&&a.kind==='ult'){
        // 만찬은 여럿이 쓰러졌거나 스스로 곧 쓰러질 때
        const lost=s.sides[u.side].grave.length, others=realUnits(s,u.side).length-1;
        return (u.hp<u.maxhp*.3?14:-26)+lost*9+(others?0:-40);
      }
      if(u?.cid==='kael')return a.kind==='ult'?25:a.kind==='skill'?6:0;
      if(u?.cid==='elise' && a.kind==='skill')return u.hp>u.maxhp*.35?3:0;
      if(u?.cid==='duelist' && a.kind==='ult' && !u.st.vow)
        return 9 + Math.min(3,aliveUnits(s,1-u.side).filter(t=>isRanged(t)).length)*3;
      if(u?.cid==='heimdall')return a.kind==='ult'?10:a.kind==='skill'&&!s.units[a.target.uid]?.st.oath?(s.units[a.target.uid]?.cid==='duelist'?9:4):0;
      if(u?.cid==='lumi')return a.kind==='ult'?8:a.kind==='skill'?4:0;
      if(u?.cid==='morgana'&&a.kind==='skill'){const v=s.units[a.target.uid];return v&&!v.st.pact?v.atk*1.04:0;}
      if (u?.cid === 'cutpurse' && a.kind === 'skill') {
        const v = s.units[a.target.uid];
        return v && (v.st.coins || v.st.purse) ? 3 : 0;
      }
      if (u?.cid === 'engineer' && a.kind === 'skill') return 2;
      if (u?.cid === 'conductor' && a.kind === 'skill') return 1 + 3*summonsOf(s,a.target.uid).length;
      if (u && CHAR[u.cid].trait === 'surge' && a.kind === 'ult') return u.st.surge >= 3 ? 4 : -12; // 전투 스킬로 3단을 만든 뒤 궁극기 → 4단
      if (u && u.cid === 'spellblade' && a.kind === 'skill') {
        const side = s.sides[u.side];
        return side.hand.some(c => SPELL[c] && SPELL[c].fx.some(f => f[0] === 'fixed')) ? 2.5 : -3;
      } // 주문 각인: 쏠 피해 마법이 손에 있을 때만
      if (u && CHAR[u.cid].trait === 'oracle') {
        const d = skillDef(u, a.kind, s);
        if (d && d.omen) {
          const p = omenGuess(s, u.side),
            k = d.omen;
          return p[k] * (RULES.OMEN_MUL[k] * effAtk(u) * 0.85 + RULES.OMEN_PTS[k] * 6);
        }
        return 0;
      } // 예지: 다음 적이 무엇을 쓸지 어림
      if (u && CHAR[u.cid].trait === 'luck' && a.kind !== 'basic') {
        // 도박사: 사본에서는 늘 뒷면이므로 앞면 기대값을 더함
        const L = u.st.luck || 0,
          nE = enemyTargets(s, u.side, 'ranged').length,
          step = k => 1.8 + 1.4 * k + 0.7;
        if (a.kind === 'skill')
          return (
            4 +
            RULES.GAMBLE_P *
              (step(L) +
                effAtk(u) * CHAR[u.cid].skill.fx[0][3] * 0.85 +
                (L === RULES.LUCK_MAX - 1 ? effAtk(u) * (RULES.JACKPOT[0] + RULES.JACKPOT[1] * Math.max(0, nE - 1)) * 0.85 : 0))
          );
        return (
          2.5 * step(L) * 0.8 +
          (L >= 2 ? effAtk(u) * (RULES.JACKPOT[0] + RULES.JACKPOT[1] * Math.max(0, nE - 1)) * 0.85 * (L >= 4 ? 0.9 : L === 3 ? 0.8 : 0.5) : 0)
        );
      }
      if (u && u.cid === 'marshal' && a.kind === 'skill') {
        const t = s.units[a.target.uid];
        if (t) return (effAtk(t) + 3) * 0.55 + (t.st.meritSrc === u.uid ? 0 : -1.5);
      } // 군공은 쌓일수록 값어치 — 한 수 앞으론 안 보임
      return 0;
    }
    if (a.type !== 'card') return 0;
    if (a.card === 'ghostwrite') {
      const g = ghostOf(s, authorSide(s.current));
      if (g) a = Object.assign({}, a, { card: g.id });
    } // 대필: 따라 쓸 마법으로 본다
    const sd = authorSide(s.current),
      side = s.sides[sd],
      ink = inkOf(s, sd) - cardInfo(a.card).cost;
    if (a.type === 'card' && a.card.startsWith('u:') && CHAR[a.card.slice(2)].huge) return 14; // 신의 강림: 비켜선 아군은 곧 다시 나온다
    // 거인왕이 설 나란한 두 칸을 남겨 둔다
    if (a.target?.slot < 3 && a.card !== 'u:atlas' && (side.hand.includes('u:atlas') || side.deck.includes('u:atlas'))) {
      const open = widePlaces(s, sd);
      if (open.length && !open.some(i => i !== a.target.slot && i + 1 !== a.target.slot)) return -16;
    }
    const others = side.hand.filter((c, i) => i !== a.hand);
    const sp = SPELL[a.card];
    // 당장 낼 수 없는 카드를 이 수로 쓸 수 있게 되는지 검사한다.
    if (a.card==='inkpot' || a.card==='revelation') {
      const after=clone(s);
      act(after,a);
      const hand=after.sides[sd].hand;
      const unlock=side.hand.some((id,i)=>{
        if(i===a.hand || (a.card==='revelation' && !id.startsWith('u:')))return false;
        const j=hand.indexOf(id);
        return j>=0 && !cardTargets(s,sd,i).length && cardTargets(after,sd,j).length;
      });
      return unlock ? (a.card==='revelation'?17:10) : -5;
    }
    if (a.card==='awaken' || a.card==='inspire') {
      const t=s.units[a.target?.uid];
      if(t){
        const missing=ultMaxOf(t)-t.ult;
        const fill=Math.min(missing,sp.fx[0][2]);
        return fill>=missing && missing>=30 ? 6+fill*.14 : -4;
      }
    }
    if (
      sp &&
      sp.cat === '강화' &&
      sp.tgt === 'ally' &&
      a.target &&
      a.target.uid != null &&
      s.units[a.target.uid] &&
      (AI_P.tSoon || AI_P.tCarry || AI_P.tUlt)
    ) {
      // 빌드업 타이밍: 곧 움직일 핵심 인물에게, 궁극기 직전에
      const t = s.units[a.target.uid];
      let best = 0.01;
      for (const x of aliveUnits(s, sd)) if (!CHAR[x.cid].passive) best = Math.max(best, offense(x));
      const tl = predictTimeline(s, 10);
      let soon = 0;
      for (const e of tl) {
        if (e.id === 'A' + sd) break;
        if (e.id === String(t.uid)) {
          soon = 1;
          break;
        }
      }
      return AI_P.tSoon * (soon ? 1 : -1) + AI_P.tCarry * (offense(t) / best - 0.7) * 2 + AI_P.tUlt * (t.ult >= ultMaxOf(t) ? 1 : 0);
    }
    switch (a.card) {
      case 'echo':
        return others.some(
          c =>
            !c.startsWith('u:') &&
            SPELL[c] &&
            SPELL[c].cost <= ink &&
            SPELL[c].fx.some(f => f[0] === 'fixed' || f[0] === 'heal' || f[0] === 'shield'),
        )
          ? 5
          : -2;
      case 'palimpsest':
      case 'recall':
        return 3.2;
      case 'invite': {
        const c = CHAR[(a.target.card || '').slice(2)];
        if (!c) return 0;
        const units = others.filter(x => x.startsWith('u:')).length;
        return 1.2 + (isGrand(c) ? 1.6 : c.rar ? 1.1 : 0.5) + (units ? 0 : 1.6);
      }
      case 'cheer':
        return 1.2;
      case 'rewrite': {
        const dead = (a.target.cards || '')
          .split(',')
          .filter(Boolean)
          .filter(c => cardCost(s, sd, cardInfo(c)) > inkMax(s, sd) - 1 || c === 'rewrite').length;
        return 1.4 + dead * 1.2;
      }
    }
    return 0;
  }
  /** 예언가 AI의 어림: 다음에 움직일 적 인물이 기본기·전투 스킬·궁극기를 쓸 확률 [_, 기본기, 전투 스킬, 궁극기]
    (상대 손패·생각은 모르므로 보이는 정보 — 궁극기 게이지·잉크·기술 종류 — 로만 어림한다) */
  function omenGuess(s, sd) {
    const tl = predictTimeline(s, 14);
    for (const e of tl) {
      if (isAuthor(e.id)) continue;
      const w = s.units[e.id];
      if (!w || w.side === sd || CHAR[w.cid].summon || CHAR[w.cid].passive || w.st.frozen || w.st.broken) continue;
      if (w.st.quake) return [0, 0, 0, 1];
      if (w.st.silence) return [0, 1, 0, 0];
      const c = CHAR[w.cid];
      if (c.trait === 'oracle') return [0, 0.34, 0.33, 0.33];
      const ultReady = w.ult >= ultMaxOf(w),
        sk = skillDef(w, 'skill', s),
        ink = inkOf(s, w.side),
        canSkill = usesPip(w, sk) || ink >= inkCost(sk);
      let pu = ultReady ? 0.42 : 0,
        ps = canSkill ? (ultReady ? 0.22 : 0.34) : 0; // 자가 대전에서 본 실제 비율에 맞춤 (게이지가 차도 궁극기는 열에 넷쯤)
      if (c.trait === 'surge' && w.st.surge >= 3 && !w.st.surgeU && ultReady) {
        pu = 0.75;
        ps = 0.05;
      }
      return [0, Math.max(0, 1 - pu - ps), ps, pu];
    }
    return [0, 0.4, 0.4, 0.2];
  }
  // 모험에서만 첫 증원을 지정한다. 가능한 배치 중 본래 앞·뒷줄을 우선한다.
  function adventureDebut(s, acts) {
    if (s.phase !== 'author') return;
    const side = s.sides[authorSide(s.current)], cid = side.plan?.debut;
    if (!cid || side.summoned || !side.hand.includes('u:' + cid)) return;
    const plays = acts.filter(a => a.card === 'u:' + cid);
    if (plays.length) return plays.find(a => (a.target.slot < 3) === (CHAR[cid].row === 'front')) || plays[0];
    if (side.authorTurns === 1) return acts.find(a => a.type === 'end');
  }
  // AI는 정답 여부를 미리 시험하지 않는다. 기대 피해로 대상을 고르고 후보 번호는 무작위로 고정한다.
  function aiCandidates(s,rand) {
    const list=legalActions(s);
    if(!list.some(a=>a.target?.guess!=null))return list;
    const guess=Math.floor(rand()*3);
    return list.filter(a=>a.target?.guess==null||a.target.guess===guess);
  }
  function trialAct(c,a){
    if(a.target?.guess==null)return act(c,a);
    c.estimateGuess=true;
    try{return act(c,a);}finally{delete c.estimateGuess;}
  }
  function aiChoose(s, rand, opts) {
    opts = opts || {};
    rand = rand || Math.random;
    const noise = opts.noise != null ? opts.noise : 0.6;
    const acts = aiCandidates(s,rand);
    const debut = adventureDebut(s, acts);
    if (debut) return debut;
    if (!acts.length) return null;
    const sd = s.phase === 'author' ? authorSide(s.current) : s.units[s.current].side;
    s = blind(s, sd);
    const baseEval = evaluate(s, sd);
    let best = null,
      bestV = -Infinity;
    for (const a of acts) {
      let v;
      if (a.type === 'end') v = baseEval + AI_P.endBonus;
      else {
        const c = clone(s);
        try {
          trialAct(c, a);
        } catch (e) {
          continue;
        }
        v = evaluate(c, sd) + aiCardBonus(s, a);
        // 연출상 같은 대상 반복 방지용 작은 잡음
      }
      v += (rand() - 0.5) * noise;
      if (v > bestV) {
        bestV = v;
        best = a;
      }
    }
    return best;
  }

  /* ---------------------------------------------------------------
   12-1. 강한 AI — 앞을 내다보는 수읽기
   · 후보 행동을 1수 평가로 추린 뒤, 각 후보를 두고 '그 뒤 몇 차례'를 양쪽 모두 그리디로 굴려(롤아웃) 결과 판세로 고른다.
     → 가속·이중 타격·함성·약점 노출·메아리 같은 준비 카드의 연계, 다음에 움직일 적을 먼저 끊기, 상대의 반격을 피하는 수를 본다.
   · 작가 차례는 '이 카드를 내고 → 나머지 카드도 그리디로 이어 낸 뒤 → 인물들이 움직인 결과'로 카드 묶음(콤보)을 평가한다.
   · 정직하게: 상대 손패와 덱 순서는 모르는 것으로 보고(남은 카드를 섞어 다시 나눔), 치명타 같은 운도 미리 알지 못한다.
   · 렉 방지: 결정마다 시간 예산(ms)을 넘기지 않는다.
   --------------------------------------------------------------- */
  const AI_SMART = { unitK: 6, authorK: 7, horizon: 4, samples: 2, budgetUnit: 28, budgetAuthor: 55 };
  const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  /** 내가 모르는 정보를 섞는다: 상대 손패는 상대 덱+손패에서 다시 뽑은 것으로, 양쪽 덱 순서는 무작위로, 난수도 새로 */
  function determinize(c, sd, seed) {
    c.rng = seed | 0;
    const me = c.sides[sd],
      op = c.sides[1 - sd];
    shuffle(c, me.deck);
    const pool = shuffle(c, op.hand.concat(op.deck)),
      n = op.hand.length;
    op.hand = pool.slice(0, n);
    op.deck = pool.slice(n);
    return c;
  }
  /** 지금 차례가 끝날 때까지 그리디로 마저 둔 뒤, horizon 차례를 더 굴린다 */
  function rollout(c, sd, horizon, rand) {
    let turns = 0,
      guard = 0;
    while (c.phase !== 'over' && guard++ < 200) {
      if (c.phase === 'author' || c.phase === 'unit') {
        const a = aiChoose(c, rand, { noise: 0 });
        if (!a) break;
        try {
          trialAct(c, a);
        } catch (e) {
          break;
        }
        continue;
      }
      if (turns >= horizon) break;
      advance(c);
      turns++;
    }
    return evaluate(c, sd);
  }
  /** 제너레이터: 롤아웃 사이마다 yield — 브라우저에서는 프레임을 나눠 계산해 화면이 멈추지 않는다.
    opts.clock(): 지금까지 쓴 계산 시간(ms). 없으면 벽시계. */
  function* aiSmartGen(s, rand, opts) {
    opts = opts || {};
    rand = rand || Math.random;
    const P = Object.assign({}, AI_SMART, opts.smart || {});
    const acts = aiCandidates(s,rand);
    const debut = adventureDebut(s, acts);
    if (debut) return debut;
    if (acts.length <= 1) return acts[0] || null;
    const author = s.phase === 'author';
    const sd = author ? authorSide(s.current) : s.units[s.current].side;
    s = blind(s, sd);
    const t0 = nowMs(),
      used = opts.clock || (() => nowMs() - t0),
      budget = (author ? P.budgetAuthor : P.budgetUnit) * (opts.budgetMul || 1);
    // 1) 1수 평가로 후보 추리기
    const baseEval = evaluate(s, sd),
      scored = [];
    for (const a of acts) {
      let v;
      if (a.type === 'end') v = baseEval + AI_P.endBonus;
      else {
        const c = clone(s);
        c.rng = (rand() * 4294967296) | 0;
        try {
          trialAct(c, a);
        } catch (e) {
          continue;
        }
        v = evaluate(c, sd) + aiCardBonus(s, a);
      }
      scored.push({ a, v1: v });
    }
    if (!scored.length) return null;
    scored.sort((x, y) => y.v1 - x.v1);
    if (scored[0].v1 >= 5e4) return scored[0].a; // 바로 이기는 수
    yield;
    const K = author ? P.authorK : P.unitK,
      cand = scored.slice(0, K);
    if (author) {
      // 준비 카드(순서·강화)는 1수로는 손해처럼 보이니 몇 장은 꼭 후보에 넣는다 + '차례 마치기'
      const setup = scored
        .filter(
          x => x.a.type === 'card' && !cand.includes(x) && SPELL[x.a.card] && (SPELL[x.a.card].cat === '순서' || SPELL[x.a.card].cat === '강화'),
        )
        .slice(0, 3);
      cand.push(...setup);
      const end = scored.find(x => x.a.type === 'end');
      if (end && !cand.includes(end)) cand.push(end);
    }
    // 2) 롤아웃 — 같은 시드로 모든 후보를 비교 (공정한 비교), 예산이 남으면 시드를 늘림
    const seeds = [];
    for (let k = 0; k < P.samples; k++) seeds.push((rand() * 4294967296) | 0);
    for (const x of cand) {
      x.sum = 0;
      x.n = 0;
    }
    let done = 0;
    outer: for (let k = 0; k < seeds.length; k++) {
      for (const x of cand) {
        if (used() > budget * (k ? 1 : 2) && done >= 2) break outer;
        const c = determinize(clone(s), sd, seeds[k] + 7);
        const rr = makeRng(seeds[k] ^ 0x5bd1e995);
        try {
          trialAct(c, x.a);
        } catch (e) {
          x.bad = true;
          continue;
        }
        x.sum += rollout(c, sd, P.horizon, rr);
        x.n++;
        done++;
        yield;
      }
    }
    // 첫 표본에서 끊겼다면 모든 후보가 같은 수의 표본을 갖도록, 표본이 적은 후보는 뺀다
    const nMax = Math.max(...cand.map(x => x.n));
    let best = null,
      bestV = -Infinity;
    const noise = opts.noise != null ? opts.noise : 0.3;
    for (const x of cand) {
      if (x.bad || x.n < nMax) continue;
      const v = (x.sum / x.n) * AI_P.mix + x.v1 * (1 - AI_P.mix) + (rand() - 0.5) * noise;
      if (v > bestV) {
        bestV = v;
        best = x.a;
      }
    }
    return best || scored[0].a;
  }
  function aiChooseSmart(s, rand, opts) {
    const g = aiSmartGen(s, rand, opts);
    let r;
    while (!(r = g.next()).done);
    return r.value;
  }

  /* ---------------------------------------------------------------
   12-2. 편성 — 인물 6명(그중 선발 3명) + 마법 14장
   --------------------------------------------------------------- */
  const BASE_SPELLS = BASE_DECK.filter(c => !c.startsWith('u:'));
  /** 선발 3명을 앞줄/뒷줄 추천 자리에 놓는다. 앞줄 가운데(1)부터. */
  function autoFormation(starters, giant) {
    const f = {},
      front = giant === 'huge' ? [2, 1, 0] : giant ? [2, 0, 1] : [1, 0, 2],
      back = giant === 'huge' ? [5, 4, 3] : [4, 3, 5]; // 신이 내려올 네 칸의 옆줄부터 채운다
    starters.forEach(cid => {
      const want = CHAR[cid].row === 'front' ? front : back,
        other = want === front ? back : front;
      const sl = want.length ? want.shift() : other.shift();
      f[sl] = cid;
    });
    // 앞줄이 비면 근거리에 다 맞으므로 최소 한 명은 앞줄로
    if (![0, 1, 2].some(k => f[k])) {
      const k = Object.keys(f)[0];
      f[giant ? 2 : 1] = f[k];
      delete f[k];
    }
    return f;
  }
  /* ---------- AI 덱 — 인물 조합에 맞춘 테마 덱. 판마다 무작위로 하나를 골라 싸운다 ----------
   chars: 앞 3명이 선발(앞줄 1명 이상, 희귀는 1명까지), 뒤 3명이 덱의 증원 후보. spells: 14장 (영웅 마법 1장, 나머지 2장까지)
   희귀 인물은 선발에 두어야 제 몫을 한다 — 덱마다 어울리는 희귀 1명을 선발로 두고, 서로 수백 판씩 붙여 승률이 40~63% 안에 들도록 맞췄다 */
  // prettier-ignore
  const AI_DECKS = [
  { id:'bulwark', name:"철벽 수호", edition:'보완', desc:"무딘 칼날로 적 전체의 공격력을 낮추고 성기사와 기사로 정령사를 지킨다. 적의 연타가 시작되기 전에 써 보자.",
    chars:["paladin","knight","spiritcaller","monk","mage","priest"],
    spells:["wall","taunt","mirror","fieldForest","fieldForest","blunt","bomb","chain","chain","fireball","fireball","haste","ward","manuscript"],
    plan:{"core":["spiritcaller"],"setup":["wall","taunt","fieldForest","manuscript"],"hold":["chain"]} },
  { id:'breaker', name:'격파 연대', desc:'정령사·무녀가 격파를 키우고 약점을 새기면 광전사·창병이 실드를 부순다',
    chars:['lancer','blacksmith','spiritcaller','miko','berserker','hexer'],
    spells:['expose','expose','double','double','fieldMoon','assault','fireball','haste','revive','warcry','renewal','fieldMoon','heallight','manuscript'], plan:{ core:['berserker','lancer'], setup:['expose'], hold:['double','warcry'] } },
  { id:'siege', name:'공성 포대', desc:'기사·깃발 기수가 버티는 동안 약점을 새긴 적들을 투석병의 광역 포격으로 한꺼번에 격파한다',
    chars:['knight','catapult','spiritcaller','hexer','bannerman','lancer'],
    spells:['expose','expose','chain','chain','double','double','fireball','assault','press','ward','ward','heallight','haste','manuscript'], plan:{ core:['catapult'], setup:['expose'], hold:['chain','double'] } },
  { id:'spirit', name:'정령 방패진', desc:'성기사·정령사로 오래 버티며 창병·대장장이·광전사가 실드를 하나씩 부순다',
    chars:['paladin','lancer','spiritcaller','blacksmith','miko','berserker'],
    spells:['revive','execute','wall','heallight','assault','imbue','expose','expose','fireball','cinders','double','whet','warcry','manuscript'], plan:{ core:['lancer','blacksmith'], setup:['expose','wall'], hold:['double','warcry'] } },
  { id:'gale', name:'질풍 속공', desc:'음악가·가속으로 순서를 빼앗고 도적·닌자가 먼저 끊는다',
    chars:['rogue','wind','ninja','bard','acrobat','warrior'],
    spells:['haste','meteor','gale','gale','swift','fieldMoon','double','double','swift','warcry','fireball','warcry','invite','manuscript'], plan:{ core:['rogue','ninja'], setup:['gale'], hold:['double','warcry'] } },
  { id:'shadow', name:"그림자 연참", edition:'보완', desc:"오르페가 에스메의 차례를 당겨 적 여럿을 깎는다. 체력이 낮아진 적부터 하야테로 쓰러뜨려 다시 행동한다.",
    chars:["bladedancer","ninja","rogue","bard","wind","acrobat"],
    spells:["double","double","swift","haste","haste","delay","fireball","fireball","ward","heallight","execute","expose","warcry","manuscript"],
    plan:{"core":["ninja"],"setup":["expose","manuscript"],"hold":["double","execute","warcry"]} },
  { id:'deadeye', name:'치명 저격', desc:'암살자가 투명하게 파고들어 급소를 끊고, 전략가가 치명타를 실어 준 저격수가 한 방에 끝낸다',
    chars:['rogue','archer','assassin','sniper','strategist','mage'],
    spells:['aim','expose','expose','fireball','fireball','haste','haste','fieldMoon','fieldMoon','silence','silence','keeneye','ember','manuscript'], plan:{ core:['sniper','archer'], setup:['expose'], hold:['aim','keeneye'] } },
  { id:'blight', name:'서리와 독', desc:'불꽃 무희의 화상과 드루이드의 독이 깎는 동안 설녀가 하나씩 얼린다 — 기사·성기사가 시간을 번다',
    chars:['knight','pyro','yukionna','paladin','druid','priest'],
    spells:['delay','delay','ward','ward','heallight','heallight','fireball','fireball','ember','ember','scarecrow','haste','chain','manuscript'], plan:{ core:['yukionna','druid'], setup:['delay'], hold:[] } },
  { id:'dragon', name:'용의 군단', desc:'정령사가 공격력을 올리고 지휘관·음악가가 차례를 얹어 주는 용기사 — 초대장으로 일찍 불러 4단 최종형을 노린다',
    chars:['knight','warrior','spiritcaller','marshal','bard','dragoon'],
    spells:['inspire','heallight','ward','ward','double','haste','haste','warcry','fireball','fireball','royalty','manuscript','invite','invite'], plan:{ core:['dragoon'], setup:['royalty','manuscript'], hold:['double','warcry','inspire'] } },
  { id:'petal', name:"꽃의 검성", edition:'보완', desc:"살로메의 화상, 유키의 서리, 헤르메스의 부식이 닿는 곳마다 꽃이 핀다 — 이자요이가 나오면 한꺼번에 거둔다",
    chars:["paladin","pyro","yukionna","alchemist","scribe","bladesaint"],
    spells:["invite","invite","weaken","expose","expose","bomb","bomb","fieldBlizzard","fieldBlizzard","haste","fireball","fireball","ward","manuscript"],
    plan:{"core":["yukionna","bladesaint"],"setup":["weaken","expose","fieldBlizzard","manuscript"],"hold":[]} },
  { id:'riposte', name:"반격 결투", edition:'보완', desc:"깃발과 도발로 공격을 결투가·흡혈귀에게 몰아 되받아친다 — 정령사의 회복이 둘을 쓰러지지 않게 한다",
    chars:["duelist","vampire","spiritcaller","paladin","priest","bannerman"],
    spells:["taunt","taunt","mirror","barrier","ward","ward","heallight","fireball","fireball","haste","inspire","fieldForest","bomb","manuscript"],
    plan:{"core":["spiritcaller"],"setup":["taunt","fieldForest","manuscript"],"hold":["inspire"]} },
  { id:'storm', name:'연쇄 폭풍', desc:'검무사·뇌전 현자의 연쇄 공격에 설녀의 눈보라를 얹고, 메아리·번개 사슬로 한꺼번에 쓸어 버린다',
    chars:['storm','bladedancer','yukionna','warrior','wind','priest'],
    spells:['chain','haste','echo','delay','fireball','fireball','ward','warcry','fieldMoon','haste','gale','cinders','manuscript','swift'], plan:{ core:['bladedancer','storm'], setup:['delay'], hold:['echo','chain'] } },
  { id:'cavalry', name:"번개 기병대", edition:'보완', desc:"돌격 기병·경기병이 속도 카드로 더 빨라져 느린 적을 몰아치고, 닌자가 쓰러뜨리며 한 번 더 움직인다",
    chars:["cavalry","rogue","ninja","hussar","acrobat","bard"],
    spells:["swift","double","double","haste","haste","fieldMoon","delay","delay","bomb","fireball","fireball","warcry","expose","manuscript"],
    plan:{"core":["ninja"],"setup":["fieldMoon","expose","manuscript"],"hold":["double","warcry"]} },
  { id:'puppet', name:'인형 극장', desc:'인형술사가 적을 실로 묶고, 마법사·불꽃 무희의 줄 공격으로 묶인 적을 함께 무너뜨린다 — 성배 기사가 아군을 지킨다',
    chars:['grail','mage','pyro','puppeteer','vampire','priest'],
    spells:['chain','chain','cinders','bomb','fireball','bomb','expose','expose','ward','ward','heallight','haste','manuscript','echo'], plan:{ core:['puppeteer','vampire'], setup:['expose'], hold:['chain','cinders','echo'] } },
  { id:'spellblade', name:"마검의 서재", edition:'보완', desc:"설녀가 발을 묶는 동안 저비용 마법으로 마검사의 마력을 채운다. 주문 각인 후 거짓 증언을 맞히면 각인 피해가 더해진다.",
    chars:["knight","scribe","yukionna","mage","spellblade","priest"],
    spells:["invite","invite","ember","ember","fireball","fireball","chain","echo","haste","whodunit","fieldBlizzard","ward","manuscript","manuscript"],
    plan:{"core":["yukionna","spellblade"],"setup":["fieldBlizzard","manuscript"],"hold":["chain","echo"]} },
  // ---- 2026-12 추가: 필드·새 인물을 쓰는 실전 덱 ----
  { id:'fogblade', name:'안개 속 칼날', desc:'안개로 진형을 숨기고 주술사가 약점을 새기면 암살자·닌자가 뒷줄부터 끊어 낸다',
    chars:['rogue','hexer','assassin','bard','marshal','ninja'],
    spells:['fieldFog','fieldFog','expose','expose','double','double','haste','haste','execute','execute','silence','ember','aim','manuscript'],
    plan:{ core:['ninja','assassin','rogue'], setup:['fieldFog','expose'], hold:['execute','aim','double'] } },
  { id:'fortress', name:'숲의 요새', desc:'숲과 정령사의 회복으로 버티며 들불로 적을 태운다. 적 여럿이 연달아 움직일 때 무딘 칼날로 피해를 줄이자.',
    chars:['paladin','archer','spiritcaller','druid','priest','vampire'],
    spells:['delay','fieldForest','fieldBlaze','fieldBlaze','fireball','scarecrow','blunt','ward','barrier','renewal','taunt','fireball','cinders','manuscript'],
    plan:{ core:['archer','druid'], setup:['fieldForest','fieldBlaze','scarecrow'], hold:['cinders'], burstRound:12 } },
  { id:'thunder', name:'낙뢰 기병', desc:'인드라의 번개 구슬과 낙뢰를 깔아 두고, 지연으로 묶은 느린 적을 기병들이 몰아친다',
    chars:['cavalry','wind','stormgod','hussar','bard','coppelia'],
    spells:['fieldStorm','fieldStorm','fireball','delay','haste','haste','swift','swift','gale','double','double','fireball','meteor','manuscript'],
    plan:{ core:['cavalry','hussar'], setup:['fieldStorm','delay'], hold:['double','gale'] } },
  { id:'frostlock', name:'빙결 감옥', desc:'눈보라와 설녀로 서리를 쌓고 지연·뇌전 현자로 발을 묶은 뒤, 얼어붙은 적을 한꺼번에 깨뜨린다',
    chars:['knight','wind','yukionna','paladin','storm','chrono'],
    spells:['fieldBlizzard','fieldBlizzard','delay','delay','fireball','ward','fireball','bomb','ember','ember','haste','haste','bomb','manuscript'], plan:{ core:['yukionna'], setup:['fieldBlizzard'], hold:['fireball'] } },
  { id:'bloodmoon', name:'핏빛 사냥', desc:'상대에게 핏빛 달을 띄우고 전략가·점성술사가 치명타를, 시간술사가 방어 무시를 실어 준 한 발을 저격수가 꽂는다',
    chars:['rogue','strategist','sniper','archer','astrologer','chrono'],
    spells:['fieldMoon','fieldMoon','aim','keeneye','expose','expose','double','double','haste','haste','ward','fireball','silence','manuscript'],
    plan:{ core:['sniper','rogue'], setup:['fieldMoon','expose'], hold:['aim','double','keeneye'] } },
  { id:'inkflood', name:'잉크 범람', desc:'서기관과 원고료로 불린 잉크를 도박사의 카드와 마검사의 마법에 쏟아붓는다 — 마지막은 유성과 시간 정지',
    chars:['vampire','scribe','gambler','knight','mage','spellblade'],
    spells:['manuscript','whet','royalty','royalty','invite','execute','revelation','meteor','meteor','timestop','fireball','fireball','double','execute'],
    plan:{ core:['spellblade','mage'], setup:['manuscript','royalty'], hold:['meteor','timestop','fireball'] } },
  { id:'inferno', name:'불지옥', desc:'상대 진영을 불길로 덮고 불꽃 무희의 화상, 드루이드의 독으로 태우다가 광전사가 앞줄을 쓸어 버린다',
    chars:['vampire','pyro','berserker','alchemist','priest','druid'],
    spells:['fieldBlaze','fieldBlaze','cinders','cinders','fireball','weaken','ward','ward','heallight','renewal','delay','delay','chain','manuscript'],
    plan:{ core:['pyro','druid'], setup:['fieldBlaze','weaken'], hold:['chain','cinders'], burstRound:10 } },
  { id:'circus', name:'서커스 행진', desc:'곡예사가 자리를 바꿀 때마다 세지고, 바람 방랑자가 진형을 흔든다 — 도박사의 카드가 어디로 날아올지 모른다',
    chars:['acrobat','wind','gambler','warrior','bard','cavalry'],
    spells:['swap','blink','swift','haste','haste','double','warcry','ward','ward','fireball','fireball','heallight','delay','manuscript'],
    plan:{ core:['acrobat','cavalry'], setup:['swap','blink'], hold:['double','warcry'] } },
  { id:'legion', name:'군단 행진', desc:'지휘관이 군공을, 정령사가 공격력을 얹어 주고 함성·고무로 올린 전열이 한꺼번에 밀고 들어간다',
    chars:['rogue','vampire','spiritcaller','marshal','bladedancer','warrior'],
    spells:['inspire','execute','warcry','revive','double','double','cheer','cheer','assault','invite','haste','fireball','fireball','manuscript'], plan:{ core:['rogue','bladedancer'], setup:['cheer'], hold:['warcry','inspire','double'] } },
  { id:'mirrorwall', name:'반사 결계', desc:'수도승·결투가가 원거리와 근거리를 모두 되받아치고, 장벽·반사의 거울로 공격을 돌려보낸다',
    chars:['duelist','bannerman','spiritcaller','paladin','monk','priest'],
    spells:['mirror','taunt','taunt','wall','barrier','barrier','ward','ward','heallight','heallight','weaken','fireball','fireball','manuscript'],
    plan:{ core:['duelist','monk'], setup:['wall','taunt'], hold:['mirror'], burstRound:11 } },
  { id:'forge', name:"불꽃 대장간", edition:'보완', desc:"주술사·무녀가 약점을 열고 광전사가 실드를 부수면 대장장이가 다운된 적을 두들겨 초격파 — 격파가 쌓이면 투석병이 일제 포격",
    chars:["catapult","pyro","berserker","blacksmith","hexer","miko"],
    spells:["imbue","imbue","press","shatter","double","double","assault","warcry","expose","haste","fireball","fireball","ward","manuscript"],
    plan:{"core":["berserker"],"setup":["expose","manuscript"],"hold":["double","assault","warcry"]} },
  { id:'necro', name:'망자의 서고', desc:'광전사·흡혈귀가 앞줄을 쓸어 쓰러뜨릴수록 사령술사의 영혼이 차오른다 — 영혼 창으로 꿰뚫고, 쓰러진 아군을 되살린다',
    chars:['vampire','pyro','berserker','alchemist','priest','necromancer'],
    spells:['cinders','fieldMoon','fireball','assault','execute','execute','expose','ward','heallight','meteor','delay','warcry','scarecrow','haste'],
    plan:{ core:['necromancer'], setup:['scarecrow'], hold:['execute','cinders'] } },
  { id:'casino', name:'행운의 도박장', desc:'이중 타격으로 카드를 두 번 던지고 별의 가호로 치명타를 얹는다 — 행운 카드 5장이 모이면 잭팟',
    chars:['rogue','archer','gambler','bard','astrologer','priest'],
    spells:['double','double','haste','haste','invite','warcry','expose','expose','fireball','fireball','ward','ward','manuscript','royalty'],
    plan:{ core:['gambler'], setup:['royalty'], hold:['double'] } },
  { id:'oracle', name:'운명을 읽는 자', desc:'설녀의 빙결과 침묵으로 상대의 선택지를 줄여 예언가의 적중을 돕는다. 거짓 증언으로 상대가 손에 남겨 둔 카드까지 맞혀 보자.',
    chars:['paladin','scribe','yukionna','knight','priest','prophet'],
    spells:['silence','invite','royalty','delay','whodunit','ward','heallight','haste','haste','double','double','fireball','ghostwrite','manuscript'], plan:{ core:['prophet'], setup:['royalty'], hold:['fireball'] } },
  { id:'roundtable', name:"성배의 원탁", edition:'보완', desc:"갤러해드가 동료의 피해를 나눠 지고 성배로 모두를 회복한다 — 그 뒤에서 멀린·로빈이 쏜다",
    chars:["grail","mage","marshal","knight","priest","archer"],
    spells:["ward","ward","heallight","inspire","bomb","bomb","fieldForest","chain","fireball","fireball","haste","haste","expose","manuscript"],
    plan:{"core":["grail"],"setup":["fieldForest","expose","manuscript"],"hold":["inspire","chain"]} },
  { id:'asuraroad', name:'수라도', desc:'암살자·도적이 먼저 쓰러뜨리고 투신을 부른다 — 적이 쓰러질 때마다 팔이 자라 걷잡을 수 없어진다',
    chars:['rogue','bladedancer','assassin','scribe','strategist','asura'],
    spells:['invite','expose','expose','double','double','haste','haste','execute','fireball','fireball','ember','warcry','ward','manuscript'],
    plan:{ core:['asura','rogue'], setup:['expose'], hold:['execute','double'] } },
  // ---- 2026-12 추가: 새로 들어온 인물들을 주인공으로 한 덱 ----
  { id:'gravethrone', name:"시체 위의 왕좌", edition:'보완', desc:"쓰러진 적은 아수라의 팔이 되고 코셰이의 영혼이 된다 — 한 명만 쓰러뜨리면 둘이 함께 강해진다",
    chars:["vampire","pyro","necromancer","rogue","storm","asura"],
    spells:["invite","invite","double","expose","execute","cinders","bomb","bomb","fieldMoon","fieldMoon","fireball","fireball","haste","manuscript"],
    plan:{"core":["necromancer","asura"],"setup":["expose","fieldMoon","manuscript"],"hold":["double","execute","cinders"]} },
  { id:'sixblades', name:'여섯 칼의 질주', desc:'음악가가 투신의 차례를 당기고 에코가 투신의 칼부림까지 따라 한다 — 팔이 자랄수록 한 차례에 쏟아지는 칼이 늘어난다',
    chars:['rogue','warrior','mimic','bard','acrobat','asura'],
    spells:['invite','invite','haste','haste','swift','gale','double','double','warcry','expose','fireball','fireball','execute','manuscript'],
    plan:{ core:['asura','rogue'], setup:['manuscript'], hold:['double','warcry','execute'] } },
  { id:'martyr', name:'순교자의 깃발', desc:'롤랑이 깃발로 공격을 한 사람에게 몰고, 갤러해드가 그 피해를 나눠 진다 — 시라노는 맞을수록 되받아친다',
    chars:['bannerman','grail','mage','duelist','priest','vampire'],
    spells:['revive','warcry','heallight','meteor','barrier','taunt','mirror','weaken','weaken','expose','fireball','fireball','chain','manuscript'],
    plan:{ core:['duelist','grail'], setup:['weaken','taunt'], hold:['mirror','fireball'] } },
  { id:'graildragon', name:'성배와 용', desc:'갤러해드가 피해를 나눠 지며 시간을 벌면 지크가 안전하게 최종형까지 오른다',
    chars:['knight','bard','grail','marshal','warrior','dragoon'],
    spells:['invite','invite','royalty','manuscript','ward','ward','heallight','haste','haste','double','warcry','inspire','fireball','fireball'],
    plan:{ core:['dragoon'], setup:['royalty','manuscript'], hold:['double','warcry','inspire'] } },
  { id:'vanguard', name:'깃발 돌격대', desc:'롤랑의 깃발과 아서의 군공을 앞세워 기병들이 몰아치고, 에코가 그 돌격을 되풀이한다',
    chars:['bannerman','wind','mimic','cavalry','marshal','hussar'],
    spells:['haste','haste','delay','delay','swift','cheer','double','double','warcry','fieldMoon','fireball','fireball','ward','manuscript'],
    plan:{ core:['cavalry','hussar'], setup:['delay','cheer'], hold:['double','warcry'] } },
  { id:'highroller', name:'별빛 판돈', desc:'우라니아의 가호와 원고료로 판돈을 불려 포르투나가 한 차례에 카드를 몰아 던진다',
    chars:['rogue','scribe','gambler','bard','archer','astrologer'],
    spells:['royalty','manuscript','invite','invite','inkpot','double','double','haste','haste','expose','fireball','fireball','ward','ward'],
    plan:{ core:['gambler'], setup:['royalty','manuscript'], hold:['double','inkpot'] } },
  { id:'twinfate', name:"얽힌 운명", edition:'보완', desc:"제페토가 적 둘을 실로 묶고 카산드라가 다음 수를 읽는다 — 하나를 맞히면 둘이 함께 쓰러진다",
    chars:["pyro","bannerman","puppeteer","vampire","mage","prophet"],
    spells:["invite","invite","chain","chain","cinders","bomb","fireball","bomb","expose","expose","ward","haste","manuscript","echo"],
    plan:{"core":["puppeteer","prophet"],"setup":["expose","manuscript"],"hold":["chain","cinders","echo"]} },
  { id:'soulbarrage', name:'영혼 포격', desc:'보드바르와 다비드가 여럿을 한꺼번에 무너뜨리면 코셰이의 영혼 창이 그만큼 길어진다',
    chars:['warrior','catapult','berserker','pyro','hexer','necromancer'],
    spells:['expose','expose','chain','chain','cinders','double','double','execute','fireball','fireball','haste','ward','delay','manuscript'],
    plan:{ core:['catapult','necromancer'], setup:['expose'], hold:['chain','cinders','execute'] } },
  // ---- 2026-12 추가: 격파덱 마법 · 합동 공격 · 시한폭탄을 중심에 둔 덱 ----
  { id:'shackle', name:'족쇄와 망치', desc:'속성을 부여해 실드를 부수고, 짓눌러 일어나지 못하게 묶은 뒤 웨이랜드가 두들기고 산산조각 낸다',
    chars:['pyro','bannerman','berserker','blacksmith','hexer','lancer'],
    spells:['expose','expose','press','press','shatter','shatter','imbue','double','warcry','fireball','assault','ward','haste','manuscript'],
    plan:{ core:['blacksmith','berserker'], setup:['expose'], hold:['double','warcry'] } },
  { id:'countdown', name:"초읽기", edition:'보완', desc:"시한폭탄과 인드라의 번개 구슬을 달아 두고 지연으로 발을 묶는다 — 화상이 깎는 동안 초침이 끝을 향해 간다",
    chars:["knight","pyro","stormgod","alchemist","storm","priest"],
    spells:["bomb","bomb","cinders","cinders","chain","delay","delay","fieldBlizzard","fieldBlizzard","fireball","fireball","ward","haste","manuscript"],
    plan:{"core":["stormgod"],"setup":["fieldBlizzard","manuscript"],"hold":["cinders","chain"]} },
  { id:'unison', name:'합동 작전', desc:'성배 기사가 피해를 나눠 지며 인물을 많이 살려 두었다가 합동 공격으로 한 명을 지운다 — 메아리로 두 번, 회수로 다시 한 번',
    chars:['vampire','bannerman','grail','spiritcaller','pyro','warrior'],
    spells:['assault','echo','haste','bomb','warcry','warcry','meteor','expose','fireball','cinders','heallight','fireball','manuscript','royalty'],
    plan:{ core:['pyro'], setup:['royalty'], hold:['warcry'] } },
  // ---- 2026-12: 번개 · 흉내쟁이 ----
  { id:'thunderlaw', name:'천둥의 법', desc:'인드라가 순서표에 번개 구슬을 심고 지연·밀어내기로 적을 그 자리에 세운다 — 겹칠수록 한 번에 무너진다',
    chars:['knight','wind','stormgod','bard','strategist','paladin'],
    spells:['invite','invite','delay','delay','haste','silence','ward','swift','ember','expose','fireball','fireball','chain','manuscript'],
    plan:{ core:['stormgod'], setup:['manuscript'], hold:['delay'] } },
  { id:'echochamber', name:'메아리 극장', desc:'에코가 적의 전투 스킬을 따라 하고, 훔친 한 페이지로 상대가 마지막에 낸 카드까지 복사한다.',
    chars:['rogue','mimic','wind','marshal','cavalry','bard'],
    spells:['haste','haste','swift','double','double','warcry','expose','expose','palimpsest','fireball','ward','heallight','inspire','manuscript'],
    plan:{ core:['mimic','rogue'], setup:['expose'], hold:['double','warcry'] } },
  // 태엽과 쌍월 · 신규 추천 덱
  { id:'clockwork', name:"태엽의 지휘자", edition:'신규', desc:"다이달의 궁극기로 터렛을 세운 뒤 아리아가 둘을 함께 지휘한다. 터렛을 놓을 빈칸을 남겨 두자.",
    chars:["bannerman","wind","engineer","conductor","vampire","scribe"],
    spells:["invite","inspire","double","double","haste","haste","ward","fireball","fireball","bomb","bomb","fieldMoon","expose","manuscript"],
    plan:{"core":["engineer","conductor"],"setup":["fieldMoon","expose","manuscript"],"hold":["inspire","double"]} },
  { id:'quickmint', name:"골목의 번개", edition:'신규', desc:"레이나드와 토르발의 공격으로 로크가 코인을 모은다. 루미가 합류하면 속도 차를 벌려 다음 공격을 앞당긴다.",
    chars:["rogue","warrior","cutpurse","lumi","mage","archer"],
    spells:["haste","haste","double","double","fireball","assault","fireball","revive","heallight","heallight","delay","ember","fieldMoon","siphon"],
    plan:{"core":["cutpurse","lumi"],"setup":[],"hold":["double"]} },
  { id:'alleyshot', name:"골목의 명사수", edition:'신규', desc:"앞줄은 토르발이, 뒷줄은 레이나드가 압박한다. 다이달의 탄환이 흩어진 뒤 체력이 낮은 적은 로크가 마무리한다.",
    chars:["rogue","warrior","cutpurse","engineer","archer","bard"],
    spells:["haste","haste","double","assault","fireball","fireball","ward","invite","heallight","heallight","delay","revive","meteor","siphon"],
    plan:{"core":["cutpurse","engineer"],"setup":[],"hold":["double"]} },
  { id:'frostfang', name:"쌍월의 사냥", edition:'신규', desc:"살로메가 불을 붙인 적에게 푸른 늑대의 스킬로 서리 5를 채운다. 화상과 빙결이 겹친 순간에 일식과 월식을 쓰면 마지막 폭발이 강해진다.",
    chars:["bannerman","pyro","yukionna","priest","wind","orthros"],
    spells:["invite","invite","revelation","iceTag","cinders","fieldBlizzard","double","haste","bomb","bomb","ward","fireball","manuscript","expose"],
    plan:{"core":["yukionna","orthros"],"setup":["fieldBlizzard","manuscript","expose"],"hold":["iceTag","cinders","double"]} },
  { id:'bloodoath', name:"붉은 원탁", edition:'신규', desc:"갤러해드가 피해를 분담하고 카밀라가 흡혈로 버틴다. 모르가나가 모은 혈액으로 전열을 다시 세운다.",
    chars:["grail","vampire","priest","bannerman","bard","morgana"],
    spells:["double","revelation","meteor","revive","fieldForest","awaken","double","haste","execute","fireball","fireball","manuscript","expose","iceTag"],
    plan:{"core":["grail","morgana"],"setup":["fieldForest","manuscript","expose"],"hold":["awaken","double","iceTag"]} },
  { id:'daybreak', name:"새벽 기병대", edition:'신규', desc:"루미가 속도 차를 벌리면 라그나의 관통과 미샤의 추격이 강해진다. 느린 적부터 무너뜨린다.",
    chars:["cavalry","hussar","lumi","wind","bard","ninja"],
    spells:["swift","swift","haste","haste","double","double","delay","delay","bomb","bomb","fieldMoon","fireball","fireball","manuscript"],
    plan:{"core":["lumi","ninja"],"setup":["fieldMoon","manuscript"],"hold":["double"]} },
  { id:'watchtower', name:"반향의 성벽", edition:'신규', desc:"실피가 회복으로 시라노를 살리고 롤랑이 공격을 유도한다. 해임달이 오면 시라노의 반격에 방어막까지 더한다.",
    chars:["duelist","bannerman","spiritcaller","heimdall","pyro","vampire"],
    spells:["invite","taunt","mirror","haste","haste","inspire","ward","fireball","fireball","heallight","warcry","bomb","fieldForest","manuscript"],
    plan:{"core":["spiritcaller","heimdall"],"setup":["taunt","fieldForest","manuscript"],"hold":["inspire","warcry"]} },
  { id:'ransom', name:"그림자 징수단", edition:'신규', desc:"레이나드가 적의 체력을 절반 아래로 떨어뜨려 에스메의 추가타를 부른다. 로크가 코인을 모으는 동안 하야테가 빈틈을 노린다.",
    chars:["cutpurse","rogue","bladedancer","ninja","bard","archer"],
    spells:["invite","double","double","expose","expose","execute","haste","haste","fieldMoon","fireball","fireball","ward","assault","manuscript"],
    plan:{"core":["cutpurse","ninja"],"setup":["expose","fieldMoon","manuscript"],"hold":["double","execute","assault"]} },
  { id:'echoart', name:"두 번째 포성", edition:'신규', desc:"적이 줄어들수록 다이달의 탄환이 한곳에 모인다. 에코가 도탄을 기억한 순간 바로 한 번 더 쏜다.",
    chars:["rogue","wind","mimic","engineer","conductor","bard"],
    spells:["warcry","inspire","haste","haste","swift","double","double","warcry","expose","expose","fireball","fireball","bomb","manuscript"],
    plan:{"core":["mimic","engineer"],"setup":["expose","manuscript"],"hold":["inspire","double","warcry"]} },
  { id:'belltower', name:"성벽 파쇄단", edition:'신규', desc:"야가가 약점을 열면 쿠훌린이 실드를 깎는다. 다운된 적은 웨이랜드에게 맡기고 다이달은 남은 적을 정리한다.",
    chars:["lancer","pyro","berserker","engineer","blacksmith","hexer"],
    spells:["imbue","shatter","double","double","assault","haste","fireball","fireball","press","ward","ward","heallight","manuscript","expose"],
    plan:{"core":["berserker","engineer"],"setup":["manuscript","expose"],"hold":["double","assault"]} },
  { id:'vigil', name:"불침번", edition:'신규', desc:"해임달의 반격과 카밀라의 흡혈로 앞줄을 지킨다. 시라노가 합류하면 반격을 강화하고 모르가나가 혈액을 모을 시간을 번다.",
    chars:["vampire","duelist","spiritcaller","heimdall","bannerman","morgana"],
    spells:["invite","taunt","mirror","fieldForest","fieldMoon","double","haste","haste","bomb","bomb","fireball","fireball","ward","manuscript"],
    plan:{"core":["heimdall","morgana"],"setup":["taunt","fieldForest","fieldMoon","manuscript"],"hold":["double"]} },
  { id:'firstsnow', name:'설원의 매복', edition:'보완', desc:'에올이 끌어낸 적에게 유키와 눈보라로 서리를 쌓자. 레이나드와 바통을 터치한 붉은 늑대가 추격하고, 가속으로 푸른 늑대가 곧바로 덮친다.',
    chars:["rogue","wind","yukionna","bard","pyro","orthros"],
    spells:["invite","invite","haste","haste","fireball","fireball","manuscript","manuscript","fieldMoon","fieldBlizzard","fieldBlizzard","double","baton","baton"],
    plan:{"core":["orthros","yukionna"],"setup":["invite","manuscript","fieldMoon","fieldBlizzard"],"hold":["double"]} },
  { id:'reprise', name:"용의 앙코르", edition:'신규', desc:"지크가 합류하면 아리아와 오르페가 차례를 몰아준다. 강화에 필요한 스킬과 궁극기를 빠르게 채우는 용의 군단 변형이다.",
    chars:["bannerman","wind","conductor","marshal","bard","dragoon"],
    spells:["invite","invite","double","double","swift","warcry","haste","haste","expose","fieldMoon","bomb","fireball","fireball","manuscript"],
    plan:{"core":["conductor","dragoon"],"setup":["expose","fieldMoon","manuscript"],"hold":["double","warcry"]} },
  { id:'finale', name:"검무의 피날레", edition:'신규', desc:"아리아가 아수라의 게이지를 채운 뒤 곧바로 전투 스킬로 차례를 넘긴다. 한 명에게 공격을 집중한다.",
    chars:["bannerman","rogue","conductor","wind","warrior","asura"],
    spells:["invite","invite","double","double","haste","haste","fieldMoon","fieldMoon","bomb","bomb","fireball","fireball","manuscript","expose"],
    plan:{"core":["conductor","asura"],"setup":["fieldMoon","manuscript","expose"],"hold":["double"]} },
  { id:'cadence', name:"끊기지 않는 선율", edition:'신규', desc:"루미와 아서의 행동 지원으로 빠른 아군을 계속 움직인다. 로크를 일찍 불러 매 공격을 코인으로 바꾼다.",
    chars:["rogue","wind","cutpurse","lumi","marshal","warrior"],
    spells:["invite","gale","haste","haste","double","double","warcry","warcry","assault","fireball","fireball","ward","swift","manuscript"],
    plan:{"core":["cutpurse","lumi"],"setup":["manuscript"],"hold":["double","warcry","assault"]} },
  { id:'pursuit', name:"밤의 추격대", edition:'신규', desc:"에올이 앞뒤 줄을 뒤집으면 레이나드가 약한 적을 끊는다. 레이븐은 적 영웅을 노리고 루미는 미샤의 추격을 돕는다.",
    chars:["rogue","wind","assassin","lumi","strategist","hussar"],
    spells:["swift","haste","haste","delay","delay","fieldMoon","aim","double","execute","fireball","fireball","ward","expose","manuscript"],
    plan:{"core":["assassin","lumi"],"setup":["fieldMoon","expose","manuscript"],"hold":["aim","double","execute"]} },
  { id:'crimson', name:"갈증의 끝", edition:'신규', desc:"카밀라가 잃은 체력을 흡혈로 보충한다. 모르가나는 피의 계약을 걸어 보드바르의 격파 한 방을 키운다.",
    chars:["vampire","pyro","berserker","alchemist","priest","morgana"],
    spells:["invite","revelation","fieldMoon","weaken","double","warcry","inspire","haste","bubble","heallight","fireball","iceTag","manuscript","expose"],
    plan:{"core":["berserker","morgana"],"setup":["fieldMoon","weaken","manuscript","expose"],"hold":["double","warcry","inspire","iceTag"]} },
  { id:'winterink', name:"얼어붙은 잉크", edition:'신규', desc:"얼음땡과 유키로 적의 행동을 묶고 토트가 잉크를 늘린다. 값싼 마법으로 마력을 쌓아 스카디가 마무리한다.",
    chars:["rogue","scribe","yukionna","pyro","knight","spellblade"],
    spells:["invite","ember","ember","bomb","fireball","fireball","chain","iceTag","haste","double","fieldBlizzard","ward","manuscript","manuscript"],
    plan:{"core":["yukionna","spellblade"],"setup":["fieldBlizzard","manuscript"],"hold":["chain","iceTag","double"]} },
  { id:'thaw', name:"해빙 전선", edition:'신규', desc:"인드라가 차례표에 구슬을 심고 살로메가 불을 붙인다. 눈보라로 서리를 겹쳐 오르트로스의 폭발을 키운다.",
    chars:["bannerman","pyro","stormgod","wind","storm","orthros"],
    spells:["invite","invite","whet","delay","fieldBlizzard","assault","bomb","bomb","cinders","fireball","fireball","whet","haste","manuscript"],
    plan:{"core":["stormgod","orthros"],"setup":["fieldBlizzard","manuscript"],"hold":["cinders"]} },
  { id:'crescendo', name:"격파의 지휘봉", edition:'신규', desc:"사쿠야가 격파를 강화하고 아리아가 쿠훌린의 차례를 당긴다. 다운 직후 웨이랜드에게 한 번 더 기회를 준다.",
    chars:["lancer","pyro","berserker","conductor","blacksmith","miko"],
    spells:["invite","imbue","double","double","press","haste","haste","warcry","expose","bomb","bomb","fireball","fireball","manuscript"],
    plan:{"core":["berserker","conductor"],"setup":["expose","manuscript"],"hold":["double","warcry"]} },
  { id:'seedstorm', name:"꽃비의 서곡", edition:'신규', desc:"제페토가 적 둘을 묶으면 살로메가 화상을 퍼뜨린다. 눈보라와 약점 노출로 꽃잎을 모은 이자요이가 한꺼번에 벤다.",
    chars:["bannerman","pyro","puppeteer","vampire","priest","bladesaint"],
    spells:["invite","invite","chain","cinders","bomb","bomb","expose","expose","fieldBlizzard","ward","haste","fireball","fireball","manuscript"],
    plan:{"core":["puppeteer","bladesaint"],"setup":["expose","fieldBlizzard","manuscript"],"hold":["chain","cinders"]} },
  { id:'crossfire', name:"잔돈과 탄환", edition:'신규', desc:"로크가 코인을 모으는 동안 다이달을 초대한다. 터렛을 세운 뒤 오르페로 다이달의 차례를 당겨 남은 한 명에게 도탄을 집중한다.",
    chars:["cutpurse","rogue","warrior","engineer","bard","priest"],
    spells:["invite","inspire","assault","haste","haste","double","double","expose","bomb","bomb","fireball","fireball","ward","manuscript"],
    plan:{"core":["cutpurse","engineer"],"setup":["expose","manuscript"],"hold":["inspire","assault","double"]} },
  { id:'sundial', name:"멈춘 해시계", edition:'신규', desc:"루미가 속도 차를 벌리고 카이로스가 미샤에게 되감기를 건다. 미샤의 추격이 닿는 느린 적을 연달아 노린다.",
    chars:["cavalry","hussar","lumi","wind","chrono","bard"],
    spells:["swift","delay","timestop","fieldForest","fieldMoon","bomb","bomb","haste","haste","fireball","fireball","manuscript","expose","double"],
    plan:{"core":["lumi","chrono"],"setup":["fieldForest","fieldMoon","manuscript","expose"],"hold":["timestop","double"]} },
  { id:'chainmail', name:"철갑 돌파대", edition:'신규', desc:"롤랑이 표적을 돌리는 동안 실피와 쿠훌린이 약점을 격파해 다비드의 포탄을 채운다. 해임달의 반격으로 앞줄을 지킨다.",
    chars:["bannerman","catapult","spiritcaller","heimdall","blacksmith","lancer"],
    spells:["invite","imbue","imbue","press","mirror","double","double","warcry","expose","fireball","fireball","ward","haste","manuscript"],
    plan:{"core":["spiritcaller","heimdall"],"setup":["expose","manuscript"],"hold":["double","warcry"]} },
  { id:'winding', name:'태엽 공방', edition:'신규', desc:'코펠리아가 다이달의 궁극기를 앞당기고, 모은 잉크로 실반이 해골 병사를 부른다. 터렛과 해골 병사가 등장하면 태엽을 감아 모두 한 번 더 움직인다.',
    chars:['knight','storm','coppelia','engineer','druid','warrior'],
    spells:['invite','heallight','inspire','inspire','bubble','ward','bomb','haste','haste','warcry','fireball','expose','manuscript','manuscript'],
    plan:{core:['coppelia','engineer','druid'],setup:['manuscript','invite'],hold:['inspire','haste','warcry']} },
  { id:'lastvigil', name:'여덟 번째 촛불', edition:'신규', desc:'카밀라가 버티는 동안 모르티스가 반격을 피해 장송을 쌓는다. 인물이 쓰러질 때마다 코셰이와 아수라가 강해지고 진혼곡의 위력도 커진다.',
    chars:['vampire','mortis','priest','necromancer','asura','rogue'],
    spells:['invite','invite','haste','haste','inspire','bubble','ward','silence','bomb','bomb','execute','fireball','manuscript','manuscript'],
    plan:{core:['mortis','asura','necromancer'],setup:['manuscript','invite'],hold:['inspire','silence','execute']} },
  { id:'redvow', name:'불꽃의 서약', edition:'신규', desc:'엘리제가 희생으로 체력을 지불하면 모르가나의 잔이 찬다. 방어막으로 버티며 순교로 마무리하거나 치유로 공격력을 회복한다.',
    chars:['elise','priest','berserker','morgana','vampire','bard'],
    spells:['inspire','haste','double','expose','bubble','heallight','heallight','ward','assault','fireball','weaken','swift','manuscript','swift'],
    plan:{core:['elise','morgana'],setup:['expose','ward'],hold:['inspire','bubble','haste']} },
  {"id":"firstlight","name":"새벽의 첫 화살","edition":"신규","desc":"로빈이 표식을 남기면 오르페로 엘리제에게 다시 차례를 주자. 첫 희생은 체력이 가득할 때 쓰고, 체력이 줄면 순교로 마무리한다.","chars":["elise","bard","archer","rogue","warrior","mage"],"spells":["haste","haste","double","double","fireball","fireball","expose","expose","warcry","warcry","bubble","ward","fieldMoon","fieldMoon"],"plan":{"core":["elise","bard"],"setup":["expose","fieldMoon"],"hold":["double","haste","bubble"]}},
  {"id":"overture","name":"인형의 전주곡","edition":"신규","desc":"토트가 아군 전체의 게이지를 올리고 코펠리아가 남은 게이지를 채운다. 증원을 먼저 부른 뒤 모두에게 추가 행동을 주자.","chars":["elise","archer","scribe","coppelia","rogue","warrior"],"spells":["haste","haste","double","double","fireball","fireball","ward","bubble","warcry","expose","fieldMoon","fieldMoon","manuscript","manuscript"],"plan":{"core":["coppelia","scribe"],"setup":["expose","ward","manuscript"],"hold":["double","haste","bubble"]}},
  {"id":"lastbell","name":"마지막 종소리","edition":"신규","desc":"엘리제로 한 명을 집중 공격한다. 모르티스가 나온 뒤 첫 처치를 따내면 나머지 적에게 장송이 쌓인다. 진혼곡은 여러 명에게 중첩이 남았을 때 쓴다.","chars":["rogue","scribe","elise","mortis","archer","bard"],"spells":["invite","invite","haste","haste","fireball","fireball","double","double","bomb","bomb","expose","warcry","manuscript","manuscript"],"plan":{"core":["mortis","elise"],"setup":["expose","manuscript"],"hold":["double","haste"]}},
  {"id":"sixshot","name":"여섯 발의 정오","edition":"신규","desc":"토트와 코펠리아로 잉크를 모아 빌리의 추가 사격에 쓴다. 궁극기가 가까우면 새 탄창을 채우고 다음 차례에 여섯 발을 한 적에게 쏟아붓자.","chars":["rogue","coppelia","scribe","billy","mage","archer"],"spells":["invite","invite","haste","haste","double","double","fireball","fireball","expose","expose","inspire","inspire","manuscript","manuscript"],"plan":{"core":["billy","scribe"],"setup":["expose","manuscript"],"hold":["double","haste","inspire"]}},
  {"id":"tidal","name":"심연의 만찬","edition":"신규","desc":"레이나드와 엘리제가 한 적의 체력을 40% 이하로 깎으면 레비아탄이 삼킨다. 포식 후에는 가속으로 다음 소화를 앞당기자.","chars":["rogue","archer","elise","leviathan","warrior","mage"],"spells":["invite","invite","haste","haste","fireball","fireball","double","double","expose","expose","fieldMoon","fieldMoon","manuscript","manuscript"],"plan":{"core":["leviathan","elise"],"setup":["expose","fieldMoon","manuscript"],"hold":["double","haste"]}},
  {"id":"vault","name":"왕의 검비","edition":"신규","desc":"토트의 잉크와 코펠리아의 추가 행동으로 검을 연달아 꽂는다. 적이 모인 칸을 노려 검을 던지고 궁극기로 주변까지 휩쓸자.","chars":["elise","coppelia","scribe","gilgamesh","bard","rogue"],"spells":["invite","invite","haste","haste","fireball","fireball","double","double","bomb","bomb","expose","warcry","manuscript","manuscript"],"plan":{"core":["gilgamesh","scribe"],"setup":["expose","manuscript"],"hold":["double","haste"]}},
  {"id":"sunrise","name":"세 번 뜨는 해","edition":"신규","desc":"카밀라가 앞줄을 버티는 동안 피닉스를 부른다. 부활하면 강화가 사라지므로 오르페의 공격력 강화와 추가 행동은 새 모습에 맞춰 쓰자.","chars":["vampire","scribe","bard","phoenix","archer","rogue"],"spells":["invite","invite","haste","haste","fireball","fireball","double","double","bomb","bomb","expose","warcry","manuscript","manuscript"],"plan":{"core":["phoenix","bard"],"setup":["expose","manuscript"],"hold":["double","haste"]}},
  {"id":"soliloquy","name":"막이 내리기 전","edition":"신규","desc":"코펠리아가 등장하는 파우스트를 방어막으로 감싼다. 독백을 고른 뒤 추가 행동으로 무피해 두 번을 노리자. 피해를 받았다면 궁극기로 결말을 완성한다.","chars":["rogue","scribe","coppelia","faust","bard","mage"],"spells":["invite","invite","haste","haste","fireball","fireball","double","double","bomb","bomb","fieldMoon","fieldMoon","manuscript","expose"],"plan":{"core":["faust","coppelia"],"setup":["expose","fieldMoon","manuscript"],"hold":["double","haste"]}},
  { id:'titan', name:'거인의 발자국', edition:'신규', desc:'앞줄 두 칸을 비워 두고 아틀라스를 부른다. 코펠리아와 토트로 게이지를 채워 준비를 시작하고, 방어막과 도발로 실드가 깨지지 않게 지키자.',
    chars:['knight','scribe','coppelia','atlas','priest','bard'],
    spells:['invite','invite','haste','haste','fireball','fireball','inspire','inspire','ward','delay','expose','expose','manuscript','manuscript'],
    plan:{core:['atlas'],setup:['manuscript','invite'],hold:['inspire','expose']} },
  {"id":"redmoon","name":"열두 시의 역린","edition":"신규","desc":"쌍둥이 불꽃으로 화염 2를 쌓고 카엘의 전투 스킬로 역린을 터뜨리자. 토트와 코펠리아로 변신을 앞당기면 여러 적을 한꺼번에 벨 수 있다.","chars":["elise","scribe","coppelia","kael","bard","archer"],"spells":["invite","invite","haste","haste","twinFlare","twinFlare","double","double","expose","expose","fieldMoon","fieldMoon","manuscript","manuscript"],"plan":{"core":["kael","coppelia"],"setup":["twinFlare","expose","fieldMoon","manuscript"],"hold":["double","haste"]}},
  { id:'lonehunt', name:'외톨이 사냥', edition:'신규', desc:'살로메의 불바다와 유키의 눈보라가 뭉친 적을 덮친다. 흩어지거나 에올이 한 명을 떼어 놓으면 오리온이 외톨이를 사냥한다.',
    chars:['hunter','pyro','yukionna','wind','rogue','ninja'],
    spells:['trap','trap','bomb','double','double','haste','haste','expose','execute','cinders','fireball','fireball','delay','manuscript'],
    plan:{core:['hunter','ninja'],setup:['trap','manuscript'],hold:['expose','double','execute']} },
  { id:'wildfire', name:'재가 될 때까지', edition:'신규', desc:'살로메의 화상, 실반의 독, 모르티스의 장송을 쌓아 두고 수르트가 한꺼번에 터뜨린다. 정화되기 전에 터뜨릴 때를 고르자.',
    chars:['bannerman','pyro','igniter','druid','priest','mortis'],
    spells:['expose','expose','fieldBlaze','fieldBlaze','delay','ward','ward','bomb','cinders','haste','haste','fireball','fireball','manuscript'],
    plan:{core:['igniter'],setup:['fieldBlaze','manuscript'],hold:['expose']} },
  { id:'chessboard', name:'거울 나라의 체스판', edition:'신규', desc:'바통 터치로 앨리스를 부르고 롤랑에게 깃발을 꽂아 병정을 지킨다. 하얀 기사가 두 번 공격하면 비숍이나 룩으로 승급한다.',
    chars:['vampire','bannerman','spiritcaller','alice','coppelia','scribe'],
    spells:['invite','invite','baton','baton','haste','haste','ward','taunt','inspire','barrier','fireball','fireball','bubble','manuscript'],
    plan:{core:['alice'],setup:['invite','manuscript'],hold:['inspire']} },
  { id:'oneblade', name:'일필휘지', edition:'신규', desc:'롤랑의 깃발로 무사시를 지키고 다비드의 포격으로 적의 체력을 고루 깎는다. 25% 아래로 떨어진 적은 발도술이 끝내고, 두려움이 셋 쌓인 적은 만리일공이 끝낸다.',
    chars:['bannerman','catapult','strategist','musashi','acrobat','puppeteer'],
    spells:['invite','invite','haste','haste','fireball','fireball','inspire','inspire','manuscript','manuscript','taunt','execute','warcry','bomb'],
    plan:{core:['musashi'],setup:['manuscript','invite'],hold:['inspire','execute']} },
  { id:'prodigy', name:'극장의 신동', edition:'신규', desc:'적의 차례를 늦춰 한 마디로 모으는 덱. 시간 정지로 적을 모두 맨 뒤에 이어 붙였다면 밤의 여왕을 부를 때다. 잉크를 남겨 두고 부르면 더 아프다. 흩어져 있을 때는 터키 행진곡으로 두 명씩 잇자.',
    chars:['warrior','storm','scribe','mozart','strategist','marshal'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','delay','delay','timestop','inspire','bomb','cinders'],
    plan:{core:['mozart'],setup:['manuscript','invite'],hold:['inspire','timestop']} },
  { id:'twelveships', name:'열두 척의 바다', edition:'신규', desc:'길게 버티는 덱. 아군이 줄어도 물러서지 말자. 학익진은 우리 인물이 많으면 여러 번 쏘고, 적보다 수가 적으면 한 번 한 번이 세진다. 학익진으로 일찍 적응을 켜 두고, 결의가 쌓였을 때 필사즉생으로 한꺼번에 뒤집자.',
    chars:['knight','scribe','priest','yisunsin','bannerman','lumi'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','royalty','trap','execute','cheer'],
    plan:{core:['yisunsin'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'relativity', name:'질량과 빛', edition:'신규', desc:'가웨인과 해임달이 버티는 동안 게이지를 모은다. E = mc²는 고른 적의 최대 체력만큼 세지니, 체력이 가장 큰 적을 고르고 헤르메스로 받는 피해를 늘려 두자.',
    chars:['knight','priest','bannerman','einstein','alchemist','heimdall'],
    spells:['invite','invite','haste','haste','fireball','fireball','inspire','inspire','manuscript','manuscript','chain','bomb','execute','royalty'],
    plan:{core:['einstein'],setup:['manuscript','invite'],hold:['inspire','execute']} },
  { id:'guernica', name:'오려 붙인 비명', edition:'신규', desc:'롤랑과 보드바르가 앞에서 버티는 동안 헤르메스의 부식과 화상·약화를 한 적에게 모은 뒤, 콜라주로 옆 적에게 똑같이 붙인다. 나쁜 효과가 여러 가지 걸린 적일수록 게르니카에 크게 다친다.',
    chars:['bannerman','priest','berserker','picasso','vampire','alchemist'],
    spells:['invite','invite','haste','haste','fireball','fireball','inspire','inspire','manuscript','manuscript','expose','weaken','cinders','execute'],
    plan:{core:['picasso'],setup:['manuscript','expose'],hold:['inspire','execute']} },
  { id:'lever', name:'움직이는 지구', edition:'신규', desc:'아르키메데스는 공격할 때마다 깨달음을 쌓고, 지렛대를 쓰는 순간 쌓은 만큼 도형이 적 모두에게 떨어진다. 아군이 많이 살아 있을수록 불타는 거울도 뜨겁다. 가웨인과 롤랑이 앞줄을 지키고 세라가 모두를 살리는 동안, 지렛대로 적의 뒷줄을 앞으로 끌어낸 뒤 다비드와 해임달이 몰아친다.',
    chars:['knight','priest','bannerman','archimedes','heimdall','catapult'],
    spells:['invite','invite','haste','haste','fireball','fireball','inspire','inspire','manuscript','manuscript','chain','bomb','execute','royalty'],
    plan:{core:['archimedes'],setup:['manuscript','invite'],hold:['inspire','execute']} },
  { id:'drumbeat', name:'발도의 장단', edition:'신규', desc:'오르페와 아서가 무사시의 차례를 연달아 만드는 덱. 안개와 시간 정지로 적을 늦춰 두고 무사시만 여러 번 움직여 두려움을 셋까지 쌓은 뒤, 만리일공으로 가장 단단한 적을 끝내자. 롤랑의 깃발은 무사시가 맞을 공격을 돌려 준다.',
    chars:['bannerman','bard','stormgod','musashi','marshal','miko'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','revelation','inspire','fog','fog','imbue','timestop'],
    plan:{core:['musashi'],setup:['manuscript','invite'],hold:['inspire','timestop']} },
  { id:'halfcut', name:'반으로 베는 밤', edition:'신규', desc:'적 모두의 체력을 고루 깎아 한꺼번에 무너뜨리는 덱. 절반 아래로 떨어지는 적마다 에스메가 더 베고, 25% 아래로 떨어진 적은 무사시의 「너는 이미 졌다」와 처형이 거둔다. 하나가 쓰러지면 남은 적에게 두려움과 모르티스의 장송이 함께 쌓인다.',
    chars:['rogue','bladedancer','mortis','musashi','storm','wind'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','execute','execute','cinders','cinders','heallight','heallight'],
    plan:{core:['musashi','bladedancer'],setup:['manuscript','invite'],hold:['execute']} },
  { id:'slowlight', name:'늦게 온 빛', edition:'신규', desc:'느린 포격수들을 아인슈타인이 앞당기는 덱. 시공간 왜곡으로 빠른 적과 느린 우리 인물의 차례를 맞바꿔 다비드와 멀린이 먼저 쏘게 하자. 캐서린과 해임달이 앞줄에서 시간을 벌고, 지연과 시간 정지가 그 틈을 더 벌린다.',
    chars:['paladin','catapult','heimdall','einstein','mage','archer'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','revelation','inspire','delay','delay','timestop','bomb','wall'],
    plan:{core:['einstein'],setup:['manuscript','invite'],hold:['inspire','timestop']} },
  { id:'critmass', name:'임계 질량', edition:'신규', desc:'E = mc²를 한 판에 여러 번 터뜨리는 덱. 토트와 영감·각성으로 아인슈타인의 게이지를 빠르게 채우고, 헤르메스의 부식으로 적 모두가 받는 피해를 늘린 다음 체력이 가장 큰 적을 고르자. 가웨인과 갤러해드가 그때까지 모두를 지킨다.',
    chars:['alchemist','scribe','grail','einstein','knight','priest'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','royalty','inspire','inspire','awaken','bomb','meteor'],
    plan:{core:['einstein'],setup:['manuscript','invite'],hold:['inspire','awaken']} },
  { id:'wetquill', name:'마르지 않는 악보', edition:'신규', desc:'잉크를 아껴 밤의 여왕에 싣는 덱. 원고료와 토트로 잉크 그릇을 키우고, 잉크병과 잉크 흡수로 채운 잉크를 쓰지 않은 채 모차르트의 궁극기를 부르자. 남은 잉크 하나마다 적 모두가 더 아프다. 보드바르가 앞에서 버티며 실드를 부순다.',
    chars:['knight','scribe','priest','mozart','berserker','alchemist'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','royalty','royalty','inspire','inspire','inkpot','siphon'],
    plan:{core:['mozart','scribe'],setup:['manuscript','invite','royalty'],hold:['inspire']} },
  { id:'sonata', name:'두 번째 악장', edition:'신규', desc:'이중 타격으로 터키 행진곡을 두 번 연주하는 덱. 적의 차례를 하나씩 뒤로 이어 붙여 같은 마디로 묶으면 한 명만 쳐도 옆 적까지 울린다. 공명의 치명타와 오르페·실피의 공격력을 받은 모차르트가 마지막 악장을 맡는다.',
    chars:['elise','bard','scribe','mozart','strategist','spiritcaller'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','revelation','double','double','inspire','delay','delay','timestop'],
    plan:{core:['mozart'],setup:['manuscript','invite'],hold:['inspire','double','timestop']} },
  { id:'fullsail', name:'만선의 학익진', edition:'신규', desc:'무대를 가득 채우고 학익진을 펼치는 덱. 우리 인물이 많을수록 여러 번 쏘니 한 명도 잃지 않는 것이 먼저다. 실피와 헤르메스가 이순신의 공격력을 올려 두면 되풀이하는 포격마다 그만큼 더 아프다.',
    chars:['knight','bannerman','alchemist','yisunsin','spiritcaller','priest'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','warcry','warcry','inspire','inspire','renewal','wall'],
    plan:{core:['yisunsin'],setup:['manuscript','invite'],hold:['warcry','inspire']} },
  { id:'noryang', name:'노량의 새벽', edition:'신규', desc:'적은 수로 버티다 뒤집는 덱. 빈자리를 서둘러 채우지 말고, 이순신이 열세일 때 주는 방어율과 적응에 기대자. 시라노와 해임달이 맞을 때마다 반격하고, 결의가 쌓이면 필사즉생으로 살아남아 되받아친다.',
    chars:['strategist','priest','heimdall','yisunsin','duelist','mage'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','revelation','inspire','inspire','taunt','bubble','execute','warcry'],
    plan:{core:['yisunsin'],setup:['manuscript','invite'],hold:['inspire','bubble']} },
  { id:'scars', name:'덧칠한 상처', edition:'신규', desc:'나쁜 효과를 종류별로 모으는 덱. 살로메의 화상, 헤르메스의 부식, 모르티스의 장송에 약화와 약점 노출까지 한 적에게 겹친 뒤 콜라주로 다른 적에게도 붙이자. 종류가 많을수록 게르니카가 세진다.',
    chars:['knight','pyro','alchemist','picasso','mortis','priest'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','revelation','weaken','expose','cinders','inspire','bomb'],
    plan:{core:['picasso'],setup:['manuscript','invite','expose'],hold:['inspire']} },
  { id:'bluethief', name:'훔친 푸른색', edition:'신규', desc:'피카소가 적의 공격력을 훔치는 동안 훔친 한 페이지로 상대의 강한 증원을 복사하자. 오르페와 가속으로 피카소의 차례를 앞당기면 게르니카를 빨리 쓸 수 있다.',
    chars:['knight','bannerman','bard','picasso','grail','alchemist'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','double','inspire','inspire','expose','palimpsest','meteor'],
    plan:{core:['picasso'],setup:['manuscript','invite'],hold:['inspire','double']} },
  { id:'bathtub', name:'넘치는 욕조', edition:'신규', desc:'깨달음을 가득 채워 지렛대를 터뜨리는 덱. 오르페·아서·코펠리아가 아르키메데스를 여러 번 움직여 깨달음을 쌓게 한다. 게이지가 찼다고 바로 쓰지 말고 한두 번 더 공격한 뒤 쓰면 떨어지는 도형이 그만큼 늘어난다.',
    chars:['bannerman','bard','knight','archimedes','coppelia','marshal'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','double','double','bomb','execute'],
    plan:{core:['archimedes'],setup:['manuscript','invite'],hold:['inspire','double']} },
  { id:'sunmirror', name:'천 개의 거울', edition:'신규', desc:'불타는 거울의 수를 늘리는 덱. 실반이 부르는 해골 병사도 거울을 하나씩 든다. 무대를 가득 채워 한 적에게 햇빛을 모으고, 살로메의 화상으로 남은 적을 태우자. 세라와 아르키메데스가 다친 아군을 돌본다.',
    chars:['knight','bannerman','priest','archimedes','druid','pyro'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','double','warcry','bomb','meteor'],
    plan:{core:['archimedes','druid'],setup:['manuscript','invite'],hold:['inspire','double']} },
  { id:'principia', name:'만유인력', edition:'신규', desc:'한 적을 띄워 놓고 모두가 때리는 덱. 떠 있는 적은 맞을 때마다 중력이 쌓이니 살로메와 토르발의 광역, 다이달의 오연탄을 몰아주자. 지연과 안개로 그 적의 차례를 미루고 오르페로 우리 차례를 당기면 더 오래 때릴 수 있다. 중력이 차오르면 하늘을 떨어뜨리자.',
    chars:['knight','pyro','bard','newton','engineer','warrior'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','delay','delay','inspire','fog','cinders','chain'],
    plan:{core:['newton'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'heavysky', name:'무거운 하늘', edition:'신규', desc:'뉴턴을 살려 두고 중력장을 펼치는 덱. 체력이 절반 밑으로 내려가도 가웨인과 롤랑이 막고 세라가 되살린다. 중력장이 깔리면 떠오른 적이 훨씬 세게 떨어지니, 그때부터 가장 단단한 적을 띄우자.',
    chars:['knight','bannerman','priest','newton','pyro','bard'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','ward','ward','inspire','inspire','delay','chain'],
    plan:{core:['newton'],setup:['manuscript','invite'],hold:['inspire','chain']} },
  { id:'beagle', name:'비글호의 항해', edition:'신규', desc:'다윈이 맞으면서 강해지는 덱. 롤랑의 깃발과 도발로 공격을 다윈에게 몰아주면 적의 속성마다 적응이 쌓여 점점 덜 아프고 빨리 진화한다. 그동안 세라와 실피가 다윈을 살려 두고 살로메가 화상을 깔자.',
    chars:['bannerman','priest','spiritcaller','darwin','knight','pyro'],
    spells:['invite','invite','taunt','taunt','ward','ward','heallight','fireball','fireball','manuscript','manuscript','haste','haste','inspire'],
    plan:{core:['darwin'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'descent', name:'인간의 유래', edition:'신규', desc:'다윈을 여러 번 움직여 사피엔스까지 빠르게 진화시키는 덱. 오르페와 아서가 다윈의 차례를 늘리고, 이중 타격은 적응도 두 번 쌓는다. 사피엔스가 되면 공격력이 가장 높은 멀린이 함께 공격한다.',
    chars:['alchemist','knight','marshal','darwin','mage','bard'],
    spells:['invite','invite','double','double','haste','haste','manuscript','manuscript','fireball','fireball','inspire','inspire','ward','chain'],
    plan:{core:['darwin'],setup:['manuscript','invite'],hold:['inspire','double']} },
  { id:'yellowhouse', name:'노란 집', edition:'신규', desc:'고흐의 두 색을 빨리 모으는 덱. 파랑은 전투 스킬로 모두에게, 노랑은 기본기로 한 명에게 칠하자. 오르페와 가속으로 고흐를 자주 움직이면 네 번째 행동마다 지평선이 열려 적 모두에게서 색이 터진다.',
    chars:['knight','pyro','bard','gogh','priest','bannerman'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['gogh'],setup:['manuscript','invite'],hold:['inspire','double']} },
  { id:'bodhi', name:'보리수 아래', edition:'신규', desc:'석가모니가 내려오면 적은 때릴수록 업보가 쌓인다. 삼장이 오래 버티며 맞아 주는 동안 업보를 모으고, 업보가 가득 찬 적이 많을 때 삼천대천세계를 열자.',
    chars:['monk','scribe','acrobat','shakyamuni','hexer','bladedancer'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['shakyamuni'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'stillpond', name:'물 위의 달', edition:'신규', desc:'아군이 꿈속에서 한 대 맞을 때마다 업보가 두 개씩 쌓인다. 탄지로 가장 센 업보를 거듭 깨우고, 적이 한 번 크게 휘두르면 바로 돌려주자.',
    chars:['acrobat','blacksmith','miko','shakyamuni','marshal','lumi'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['shakyamuni'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'thirdday', name:'셋째 날 아침', edition:'신규', desc:'예수가 가장 아픈 아군의 고통을 대신 진다. 쓰러져도 무덤에서 사흘 동안 아군을 일으키니, 가웨인과 토르발로 버티며 나머지 아군을 살려 두자.',
    chars:['knight','miko','bard','jesus','vampire','warrior'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['jesus'],setup:['manuscript','invite'],hold:['double']} },
  { id:'upperroom', name:'다락방의 불빛', edition:'신규', desc:'공명과 포르투나로 몰아치다가, 쓰러진 아군이 둘 이상이면 만찬을 차려 모두를 일으킨다. 영생을 두른 아군이 무덤을 지키게 하자.',
    chars:['strategist','acrobat','blacksmith','jesus','knight','gambler'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['jesus'],setup:['manuscript','invite'],hold:['double']} },
  { id:'firmament', name:'하늘을 진 어깨', edition:'신규', desc:'천공의 아틀라스가 모두의 피해를 짊어지고 하중을 쌓는다. 하중이 3 · 6 · 9가 될 때마다 하늘이 출렁이고, 가득 차면 천공의 붕괴가 전장을 쓸어버린다.',
    chars:['archer','bard','bannerman','celestial','knight','grail'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','ward','double','chain'],
    plan:{core:['celestial'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'pleiades', name:'일곱 별의 딸들', edition:'신규', desc:'거인의 어깨로 약한 아군을 감싸고 그 사이에 몰아친다. 많이 맞을수록 하중이 빨리 차니, 세라의 회복으로 오래 버티게 하자.',
    chars:['bannerman','bard','priest','celestial','lancer','stormgod'],
    spells:['invite','invite','haste','haste','fireball','fireball','manuscript','manuscript','inspire','inspire','ward','delay','double','expose'],
    plan:{core:['celestial'],setup:['manuscript','invite'],hold:['inspire']} },
  { id:'wheatfield', name:'까마귀 나는 밀밭', edition:'신규', desc:'광역 공격으로 온 무대를 물들이는 덱. 고흐가 적 모두에게 파랑을 칠해 두면 별이 빛나는 밤이 훨씬 아프다. 살로메와 멀린이 함께 몰아치고, 아서가 고흐의 차례를 늘린다.',
    chars:['alchemist','knight','pyro','gogh','marshal','mage'],
    spells:['invite','invite','haste','haste','manuscript','manuscript','fireball','fireball','inspire','inspire','double','ward','meteor','chain'],
    plan:{core:['gogh'],setup:['manuscript','invite'],hold:['inspire','double']} },
  // 앨리스의 2차 승급 · 오르트로스의 속성 교대
  { id:'queensbeat', name:'여왕의 앙코르', edition:'신규', desc:'초대장으로 앨리스를 찾고 병정을 부를 두 칸을 남긴다. 병정이 나오면 아리아로 앨리스를 지휘하고 코펠리아의 합주로 말들을 한 번 더 움직인다.',
    chars:["elise","scribe","coppelia","alice","conductor","bard"],
    spells:["invite","invite","haste","haste","fireball","fireball","manuscript","manuscript","inspire","inspire","fieldMoon","fieldMoon","baton","baton"],
    plan:{"core":["alice","coppelia"],"setup":["invite","manuscript","fieldMoon"],"hold":["inspire"]} },
  { id:'ivorykeep', name:'백색 요새', edition:'신규', desc:'캐서린의 방어막과 결계로 회복할 수 없는 병정을 지킨다. 병정에게 신속을 걸고 하얀 기사가 되면 가속으로 두 번째 공격을 앞당긴다.',
    chars:["paladin","scribe","coppelia","alice","conductor","bard"],
    spells:["invite","invite","haste","haste","fireball","fireball","manuscript","manuscript","inspire","fieldMoon","fieldMoon","ward","barrier","swift"],
    plan:{"core":["alice","coppelia"],"setup":["invite","manuscript","fieldMoon"],"hold":["inspire"]} },
  { id:'solstice', name:'태엽 늑대의 사냥', edition:'신규', desc:'가웨인과 바통을 터치해 오르트로스를 앞줄에 세운다. 붉은 늑대가 불을 붙이면 코펠리아의 합주로 차례를 당겨 푸른 늑대의 스킬로 같은 적을 얼리자.',
    chars:["knight","scribe","coppelia","orthros","pyro","priest"],
    spells:["invite","invite","haste","haste","fireball","fireball","manuscript","manuscript","fieldMoon","fieldBlizzard","fieldBlizzard","double","baton","baton"],
    plan:{"core":["orthros"],"setup":["invite","manuscript","fieldMoon","fieldBlizzard"],"hold":["double"]} },
  { id:'lookingmoon', name:'거울 속 쌍월', edition:'신규', desc:'엘리제를 바통 터치로 오르트로스와 교대해 앨리스의 병정 두 칸을 남긴다. 늑대가 적을 얼리면 승급이 한 번 남은 말에 가속을 쓰자.',
    chars:["elise","scribe","coppelia","alice","orthros","pyro"],
    spells:["invite","invite","haste","haste","fireball","fireball","manuscript","manuscript","inspire","inspire","fieldMoon","fieldMoon","baton","baton"],
    plan:{"core":["alice","orthros"],"setup":["invite","manuscript","fieldMoon"],"hold":["haste"]} },
];
  /** 정석덱의 갈래 — 밸런스 시뮬레이션에서 갈래끼리의 상성을 볼 때 쓴다 */
  // prettier-ignore
  const DECK_KINDS = [
  ['격파덱', ['belltower', 'crescendo', 'chainmail', 'breaker', 'siege', 'spirit', 'forge', 'shackle']],
  ['속도덱', ['queensbeat', 'solstice', 'overture', 'winding', 'quickmint', 'daybreak', 'cadence', 'sundial', 'gale', 'shadow', 'cavalry', 'thunder', 'circus', 'legion', 'vanguard', 'unison', 'echochamber', 'drumbeat']],
  ['방어덱', ['ivorykeep', 'soliloquy', 'bloodoath', 'watchtower', 'vigil', 'bulwark', 'fortress', 'mirrorwall', 'riposte', 'roundtable', 'martyr', 'noryang']],
  ['주력 딜러덱', ['lookingmoon', 'bodhi', 'stillpond', 'thirdday', 'upperroom', 'firmament', 'pleiades', 'yellowhouse', 'wheatfield', 'beagle', 'descent', 'principia', 'heavysky', 'guernica', 'lever', 'oneblade', 'relativity', 'prodigy', 'twelveships', 'halfcut', 'slowlight', 'critmass', 'wetquill', 'sonata', 'fullsail', 'bluethief', 'bathtub', 'sunmirror', 'chessboard', 'titan', 'redmoon', 'sunrise', 'sixshot', 'firstlight', 'redvow', 'clockwork', 'echoart', 'reprise', 'finale', 'crimson', 'dragon', 'petal', 'spellblade', 'inkflood', 'casino', 'oracle', 'asuraroad', 'sixblades', 'graildragon', 'highroller']],
  ['암살덱', ['lonehunt', 'tidal', 'alleyshot', 'ransom', 'firstsnow', 'pursuit', 'crossfire', 'deadeye', 'fogblade', 'bloodmoon']],
  ['광역·디버프덱', ['wildfire', 'vault', 'lastbell', 'lastvigil', 'frostfang', 'winterink', 'thaw', 'seedstorm', 'blight', 'frostlock', 'inferno', 'storm', 'puppet', 'necro', 'gravethrone', 'twinfate', 'soulbarrage', 'countdown', 'thunderlaw', 'scars']],
];
  AI_DECKS.forEach(d => {
    const k = DECK_KINDS.find(x => x[1].includes(d.id));
    d.kind = k ? k[0] : '기타';
  });
  /** 조합덱 시뮬레이션의 대진: 모든 정석덱이 거의 같은 횟수로 나오게 섞어서 둘씩 짝짓는다 */
  function deckPairs(rand) {
    rand = rand || Math.random;
    let q = [];
    return () => {
      if (q.length < 2) {
        q = AI_DECKS.slice();
        for (let i = q.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [q[i], q[j]] = [q[j], q[i]];
        }
      }
      return [q.pop(), q.pop()];
    };
  }
  function aiDeck(rand, exclude) {
    rand = rand || Math.random;
    const pool = AI_DECKS.filter(d => d.id !== exclude && d.chars.every(c => CHAR[c]) && d.spells.every(x => SPELL[x]));
    const d = pool[Math.floor(rand() * pool.length)];
    return Object.assign({ deckId: d.id, deckName: d.name, chars: d.chars, plan: d.plan || null }, buildTeam(d.chars, d.spells));
  }
  /** 선발 규칙: 선발 3명 중 희귀는 1명까지, 영웅·전설은 선발 불가. 어긋난 인물은 후보로 내리고 후보에서 알맞은 인물을 올린다.
   *  편성 화면과 실제 대전이 같은 함수를 써서, 화면의 「선발」 표시가 실제 선발과 항상 같다. */
  function canStart(id, starters) {
    const c = CHAR[id];
    if (!c) return false;
    if (isGrand(c)) return false;
    if (c.rar) return !starters.some(x => CHAR[x] && CHAR[x].rar);
    return true;
  }
  /** 편성 6명 가운데 희귀·영웅은 합쳐서 여기까지 (선발의 희귀는 따로 1명까지) */
  const RARE_MAX = 3;
  /** 편성 규칙에 어긋난 까닭. 맞으면 '' — 전설은 한 명뿐이고, 전설이 있으면 영웅은 못 두고 희귀는 LEGEND_RARE 명까지 */
  function teamLimit(team) {
    const n = rar => team.filter(c => CHAR[c] && CHAR[c].rar === rar).length;
    if (n('myth')) {
      if (n('myth') > 1) return '신화는 편성에 1명까지';
      if (n('legend') || n('epic')) return '신화는 영웅 · 전설과 함께 편성할 수 없음';
      if (n('rare') > RULES.LEGEND_RARE) return RULES.LEGEND_RARE ? `신화가 있으면 희귀는 ${RULES.LEGEND_RARE}명까지` : '신화와 희귀는 함께 편성할 수 없음';
    }
    if (n('legend') > 1) return '전설은 편성에 1명까지';
    if (n('legend') && n('epic')) return '전설과 영웅은 함께 편성할 수 없음';
    if (n('legend') && n('rare') > RULES.LEGEND_RARE) return RULES.LEGEND_RARE ? `전설이 있으면 희귀는 ${RULES.LEGEND_RARE}명까지` : '전설과 희귀는 함께 편성할 수 없음';
    return n('rare') + n('epic') > RARE_MAX ? `희귀·영웅은 합쳐서 ${RARE_MAX}명까지` : '';
  }
  const rareOk = team => !teamLimit(team);
  function splitTeam(picks) {
    const st = [],
      rest = [];
    picks.forEach((id, i) => {
      if (i < 3 && canStart(id, st)) st.push(id);
      else rest.push(id);
    });
    for (let i = 0; i < rest.length && st.length < 3; ) {
      if (canStart(rest[i], st)) st.push(rest.splice(i, 1)[0]);
      else i++;
    }
    return { st, rest };
  }
  function normTeam(picks) {
    const p = splitTeam(picks);
    return p.st.concat(p.rest);
  }
  function startersOf(picks) {
    return splitTeam(picks).st;
  }
  function buildTeam(picks, spells) {
    // picks: 인물 id 6개, 앞 3개가 선발 (희귀 1명까지 · 영웅·전설 불가 → 후보로 내림)
    picks = normTeam(picks);
    return { deck: picks.map(c => 'u:' + c).concat((spells || BASE_SPELLS).slice()), formation: autoFormation(picks.slice(0, 3), picks.some(c => CHAR[c]?.huge) ? 'huge' : picks.some(c => CHAR[c]?.wide)) };
  }
  /* ---------- 덱 추천 ----------
   무작위 편성끼리 수만 판을 붙여 잰 값 (단위: 승률 %p).
   POWER 인물 하나의 힘 · START 선발로 둘 때의 이득(후보로 둘 때와의 차이) · PAIR 두 인물이 함께 있을 때 더 붙는 궁합 (뚜렷한 것만) */
  /*@@SYN*/
  // prettier-ignore
  const POWER = {
  acrobat: -0.9, alchemist: -1.7, archer: -0.2, assassin: 3.4, astrologer: -2.9, asura: 1.7, bannerman: 1.7, bard: 0.7, berserker: 2.3,
  blacksmith: 1.1, bladedancer: 0.8, bladesaint: -1.4, catapult: 0.6, cavalry: 0.8, chrono: -1.9, dragoon: -0.5, druid: -1.2, duelist: -1.6,
  gambler: -0.8, grail: 3, hexer: -1.6, hussar: 0.4, knight: 0.3, lancer: 0.5, mage: -1.4, marshal: -0.3, miko: -2.8, mimic: -0.1, monk: 1.1,
  necromancer: -2.4, ninja: 1.4, paladin: -0.3, priest: -0.2, prophet: -0.2, puppeteer: -2.8, pyro: 0.5, rogue: 3.9, scribe: 2.3, sniper: 3,
  spellblade: 0.3, spiritcaller: 1.4, storm: -1.2, stormgod: -2, strategist: -3.9, vampire: 1.3, warrior: 1.1, wind: 1.2, yukionna: -2.4,
};
  // prettier-ignore
  const START = {
  acrobat: -5.2, alchemist: -5.3, archer: -2.9, assassin: -1.7, astrologer: -10.4, bannerman: 3.3, bard: -5.5, berserker: 7.5, blacksmith: -2.6,
  bladedancer: -4.8, catapult: 1.4, cavalry: -3.2, chrono: -12.8, druid: 2.8, duelist: -4.3, gambler: 12.9, grail: 14.4, hexer: -4.6, hussar: -3.9,
  knight: -1.6, lancer: -0.1, mage: -5.4, marshal: -3.4, miko: -13.6, mimic: 6.4, monk: -5.1, necromancer: -1.5, ninja: -5.4, paladin: 0.2,
  priest: -7, puppeteer: -0.5, pyro: 5.3, rogue: 1.7, scribe: -2, sniper: 12, spiritcaller: 11.9, storm: 1, stormgod: 10.8, strategist: -8.4,
  vampire: 1.3, warrior: -2.7, wind: 4.8, yukionna: 13.3,
};
  // prettier-ignore
  const PAIR = {
  'igniter+pyro': 3, 'druid+igniter': 3, 'igniter+mortis': 2, 'hunter+wind': 2, 'hunter+pyro': 1.5, 'hunter+yukionna': 1.5,
  'alice+spiritcaller': 3, 'alice+coppelia': 2, 'alice+bannerman': 2, 'alice+conductor': 2,
  'conductor+engineer': 3, 'engineer+mimic': 2, 'conductor+dragoon': 2, 'duelist+heimdall': 3, 'bannerman+heimdall': 2,
  'cavalry+lumi': 3, 'hussar+lumi': 3, 'cutpurse+lumi': 2, 'bladedancer+cutpurse': 2, 'orthros+pyro': 3, 'orthros+yukionna': 3,
  'morgana+vampire': 3, 'grail+morgana': 2, 'conductor+lancer': 1.5, 'engineer+scribe': 1.5,
  'marshal+yukionna': 3.4, 'prophet+scribe': 3.1, 'dragoon+scribe': 3.1, 'chrono+spiritcaller': 3.1, 'gambler+stormgod': 2.8, 'chrono+prophet': 2.8,
  'bladesaint+chrono': 2.7, 'assassin+rogue': 2.6, 'asura+scribe': 2.6, 'paladin+yukionna': 2.6, 'lancer+spiritcaller': 2.6,
  'strategist+vampire': 2.5, 'scribe+sniper': 2.5, 'assassin+marshal': 2.5, 'grail+mage': 2.4, 'ninja+spellblade': 2.4, 'druid+vampire': 2.3,
  'spiritcaller+vampire': 2.2, 'mimic+scribe': 2.2, 'bladesaint+prophet': 2.2, 'archer+assassin': 2.1, 'duelist+pyro': 2.1, 'asura+ninja': 2.1,
  'spiritcaller+warrior': 2.1, 'chrono+gambler': 2.1, 'knight+strategist': 2.1, 'astrologer+dragoon': 2.1, 'asura+chrono': 2, 'bard+storm': 2,
  'bannerman+spiritcaller': 2, 'assassin+dragoon': 2, 'priest+yukionna': 2, 'acrobat+catapult': 1.9, 'archer+berserker': 1.9,
  'bladesaint+yukionna': 1.9, 'berserker+necromancer': 1.9, 'berserker+priest': 1.8, 'duelist+sniper': 1.8, 'bladesaint+scribe': 1.8,
  'ninja+rogue': 1.8, 'chrono+spellblade': 1.8, 'cavalry+gambler': 1.8, 'astrologer+gambler': 1.8, 'puppeteer+vampire': 1.8,
  'paladin+strategist': 1.8, 'bard+stormgod': 1.8, 'druid+necromancer': 1.8, 'gambler+scribe': 1.7, 'priest+stormgod': 1.7, 'asura+warrior': 1.7,
  'puppeteer+storm': 1.7, 'scribe+stormgod': 1.7, 'lancer+yukionna': 1.6, 'bladesaint+miko': 1.6, 'berserker+spellblade': 1.6,
  'priest+strategist': 1.6, 'acrobat+lancer': 1.6, 'miko+pyro': 1.6, 'hussar+stormgod': 1.6, 'archer+prophet': 1.5, 'hexer+mage': 1.5,
  'druid+knight': 1.5, 'lancer+puppeteer': 1.5, 'knight+spiritcaller': 1.5, 'blacksmith+wind': 1.5, 'necromancer+ninja': 1.5, 'marshal+storm': 1.5,
  'gambler+hexer': 1.5, 'bannerman+wind': 1.5, 'cavalry+ninja': 1.5, 'grail+wind': 1.4, 'astrologer+stormgod': 1.4, 'duelist+puppeteer': 1.4,
  'grail+pyro': 1.4, 'alchemist+monk': 1.4, 'dragoon+necromancer': 1.4, 'catapult+duelist': 1.4, 'assassin+bladesaint': 1.4,
  'bladedancer+yukionna': 1.4, 'grail+strategist': 1.4, 'archer+grail': 1.4, 'archer+puppeteer': 1.4, 'necromancer+rogue': 1.4,
  'blacksmith+priest': 1.4, 'alchemist+chrono': -1.4, 'assassin+bannerman': -1.4, 'asura+dragoon': -1.4, 'duelist+necromancer': -1.4,
  'gambler+grail': -1.4, 'mimic+monk': -1.4, 'necromancer+priest': -1.4, 'blacksmith+chrono': -1.4, 'druid+yukionna': -1.4, 'asura+druid': -1.4,
  'necromancer+storm': -1.5, 'astrologer+bannerman': -1.5, 'astrologer+wind': -1.5, 'mimic+wind': -1.5, 'acrobat+druid': -1.5, 'chrono+miko': -1.5,
  'catapult+yukionna': -1.5, 'assassin+puppeteer': -1.5, 'acrobat+prophet': -1.5, 'dragoon+marshal': -1.5, 'mage+marshal': -1.6,
  'marshal+scribe': -1.6, 'asura+gambler': -1.6, 'grail+yukionna': -1.6, 'gambler+ninja': -1.6, 'vampire+wind': -1.6, 'miko+scribe': -1.6,
  'rogue+spiritcaller': -1.6, 'assassin+monk': -1.6, 'assassin+catapult': -1.6, 'assassin+grail': -1.6, 'prophet+spiritcaller': -1.7,
  'asura+pyro': -1.7, 'assassin+pyro': -1.7, 'bard+ninja': -1.7, 'druid+wind': -1.7, 'hexer+stormgod': -1.7, 'archer+miko': -1.7,
  'gambler+spellblade': -1.7, 'bard+hussar': -1.7, 'bladedancer+knight': -1.8, 'mimic+pyro': -1.8, 'stormgod+strategist': -1.8, 'stormgod+wind': -1.8,
  'cavalry+vampire': -1.8, 'acrobat+puppeteer': -1.8, 'archer+mimic': -1.8, 'bard+rogue': -1.8, 'bard+scribe': -1.8, 'gambler+puppeteer': -1.8,
  'prophet+stormgod': -1.9, 'assassin+bard': -1.9, 'hussar+monk': -1.9, 'bladedancer+priest': -1.9, 'assassin+stormgod': -1.9,
  'berserker+vampire': -2, 'bladesaint+strategist': -2, 'grail+sniper': -2, 'acrobat+gambler': -2, 'bladesaint+gambler': -2, 'gambler+yukionna': -2.1,
  'acrobat+asura': -2.1, 'chrono+marshal': -2.1, 'duelist+warrior': -2.1, 'lancer+paladin': -2.2, 'grail+spiritcaller': -2.2, 'gambler+prophet': -2.2,
  'puppeteer+spiritcaller': -2.2, 'prophet+strategist': -2.2, 'gambler+necromancer': -2.2, 'gambler+spiritcaller': -2.2, 'ninja+vampire': -2.3,
  'mage+yukionna': -2.3, 'chrono+duelist': -2.3, 'berserker+duelist': -2.4, 'alchemist+astrologer': -2.5, 'druid+prophet': -2.7,
  'sniper+spiritcaller': -2.8, 'puppeteer+yukionna': -2.9, 'assassin+berserker': -2.9, 'duelist+scribe': -3.1,
};
  /*SYN@@*/
  const pairOf = (a, b) => PAIR[a < b ? a + '+' + b : b + '+' + a] || 0;
  const teamScore = t => t.reduce((sum, a, i) => sum + (POWER[a] || 0) + t.slice(i + 1).reduce((x, b) => x + pairOf(a, b), 0), 0);
  /** 6명 중 선발 3명을 고른다: 규칙(희귀 1명까지 · 영웅 불가)과 앞줄 1명 이상을 지키면서 선발 이득이 가장 큰 조합 */
  function pickStarters(team) {
    let best = null,
      top = -Infinity;
    for (let i = 0; i < 6; i++)
      for (let j = i + 1; j < 6; j++)
        for (let k = j + 1; k < 6; k++) {
          const st = [team[i], team[j], team[k]];
          if (startersOf(st).length < 3) continue;
          const front = st.filter(c => CHAR[c].row === 'front').length;
          if (!front) continue;
          const v = st.reduce((x, c) => x + (START[c] || 0), 0) - (front === 3 ? 1 : 0);
          if (v > top) {
            top = v;
            best = st;
          }
        }
    return best && best.concat(team.filter(c => !best.includes(c)));
  }
  /** 편성과 가장 닮은 정석덱의 마법을 바탕으로, 없는 카드는 가진 카드로 메운다 */
  function suggestSpells(team, like, open) {
    const cap = id => (SPELL[id].rar === 'epic' || SPELL[id].rar === 'legend' ? 1 : 2),
      out = [],
      n = {};
    const add = id => {
      if (out.length < 14 && open.includes(id) && (n[id] || 0) < cap(id)) {
        n[id] = (n[id] || 0) + 1;
        out.push(id);
      }
    };
    if (team.some(c => isGrand(CHAR[c]))) add('invite');
    like.spells.forEach(add);
    ['fireball', 'fireball', 'ward', 'ward', 'haste', 'manuscript', 'heallight', ...BASE_SPELLS, ...open].forEach(add);
    return out;
  }
  /** 덱 갈래마다 제 몫을 하는 인물. 힘만 센 인물을 아무 덱에나 넣지 않기 위한 목록 (희귀·영웅은 직접 고르거나 닮은 정석덱에 있을 때만 넣는다) */
  const KIND_CHARS = {
    '격파덱': 'blacksmith,lancer,catapult,miko,hexer,knight,bannerman,warrior,pyro',
    '속도덱': 'rogue,bard,acrobat,storm,wind,warrior,bladedancer,cavalry,hussar,marshal,strategist,archer',
    '방어덱': 'knight,paladin,monk,priest,bannerman,duelist,vampire,archer,mage,alchemist,pyro',
    '주력 딜러덱': 'bard,marshal,scribe,strategist,astrologer,knight,paladin,priest,bannerman,vampire,rogue,warrior,archer,mage,pyro,alchemist',
    '암살덱': 'hunter,rogue,strategist,archer,bard,hexer,alchemist,storm,marshal,astrologer,warrior',
    '광역·디버프덱': 'pyro,alchemist,storm,mage,catapult,priest,knight,paladin,warrior,vampire,hexer,wind,bladedancer',
  };
  /** must 의 인물을 모두 넣고 pool 안의 인물만으로 덱을 짠다 → [{ chars, spells, kind, why }]. 닮은 정석덱을 뼈대로 삼고, 빈자리는 그 갈래에 맞는 인물 중 힘과 궁합이 좋은 쪽으로 채운다 */
  function suggestDecks(must, pool, spells, n) {
    if (!must.length || must.length > 6 || !rareOk(must)) return [];
    const near = d => d.chars.reduce((x, c) => x + (must.includes(c) ? 8 : pool.includes(c) ? 1 : 0), 0),
      out = [];
    const suits = d => must.every(c => d.chars.includes(c) || KIND_CHARS[d.kind].split(',').includes(c)) && must.some(c => d.chars.includes(c)),
      fit = AI_DECKS.filter(suits);
    for (const like of (fit.length ? fit : AI_DECKS.slice()).sort((a, b) => near(b) - near(a))) {
      if (out.length >= n) break;
      if (out.some(o => o.kind === like.kind)) continue; // 서로 다른 갈래로 보여 준다
      const fits = KIND_CHARS[like.kind].split(',').concat(like.chars),
        team = must.slice();
      while (team.length < 6) {
        const can = pool.filter(c => !team.includes(c) && rareOk(team.concat(c))),
          right = can.filter(c => fits.includes(c)),
          value = c => teamScore(team.concat(c)) + (like.chars.includes(c) ? 6 : 0);
        const best = (right.length ? right : can.filter(c => !CHAR[c].rar)).sort((a, b) => value(b) - value(a))[0];
        if (!best) break;
        team.push(best);
      }
      const chars = team.length === 6 && pickStarters(team);
      if (!chars || like.chars.every(c => chars.includes(c))) continue; // 정석덱과 똑같으면 '완성 덱'에서 보여 준다
      const links = [];
      chars.forEach((a, i) =>
        chars.slice(i + 1).forEach(b => {
          if (pairOf(a, b) > 0) links.push([pairOf(a, b) + (must.includes(a) || must.includes(b) ? 1 : 0), a, b]);
        }),
      );
      const why = links
        .sort((a, b) => b[0] - a[0])
        .slice(0, 2)
        .map(([, a, b]) => `${CHAR[a].name}·${CHAR[b].name}`)
        .join(', ');
      out.push({
        chars,
        spells: suggestSpells(chars, like, spells),
        kind: like.kind,
        why: `「${like.name}」 바탕` + (why ? `. 함께 있으면 강한 짝: ${why}` : ''),
      });
    }
    return out;
  }
  /* ---------------------------------------------------------------
   12-3. 모험 모드 — 단계마다 테마 덱을 든 적. 이기면 그 적이 쓴 인물·마법을 해금한다.
   level: AI 성능 단계 (AI_LEVELS 의 번호). 단계가 오를수록 수읽기가 깊어지고 실수가 줄어든다.
   chars: 앞 3명이 선발(앞줄 1명 이상, 희귀 1명까지), 뒤 3명이 증원 후보(희귀·영웅은 합쳐 3명까지). spells: 14장
   hp: 적 체력 배수. 그때까지 얻을 수 있는 카드로 짠 보통 덱과 붙여 보고 맞춘 값
   --------------------------------------------------------------- */
  const BASE_UNLOCK_CHARS = ['knight', 'warrior', 'rogue', 'archer', 'mage', 'priest','toto','veil','ruben','mycor','bran'];
  const ADV_CHAPTERS = [
    '1장 · 먼지 쌓인 입구',
    '2장 · 젖은 서가',
    '3장 · 그림자 열람실',
    '4장 · 찢어진 마지막 장',
    '5장 · 깃발이 선 전장',
    '6장 · 되살아난 문장',
    '7장 · 신들의 여백',
    '8장 · 거꾸로 도는 시계탑',
    '9장 · 붉은 달과 푸른 달',
    '10장 · 마지막 서약',
    '외전 · 전장의 기록',
    '외전 · 신들의 시험',
    '외전 · 시계탑의 잔상',
  ];
  /** 본편과 외전은 같은 단계 ID로 이전 클리어 기록을 읽는다. */
  const ADV_PARTS = [
    { name: '1부', sub: '찢어진 책', ch: [0, 1] },
    { name: '2부', sub: '그림자의 서가', ch: [2, 3] },
    { name: '3부', sub: '다시 쓰는 이야기', ch: [4, 5] },
    { name: '4부', sub: '신들과 태엽', ch: [6, 7] },
    { name: '5부', sub: '쌍월의 결말', ch: [8, 9] },
    { name: '외전', sub: '추가 도전', ch: [10, 11, 12] },
  ];
  const advPartOf = i => ADV_PARTS.findIndex(p => p.ch.includes(ADV_STAGES[i].ch));
  // prettier-ignore
  const ADV_LIBRARY = [
  // 1장
  // 초반 단계는 적 체력(hp 배수)을 낮춰 빨리 끝나게 한다 — 내 덱에 공격수가 적을 때 지루해지지 않게. 단계가 오르며 원래 체력(1)으로 돌아온다
  { id:'s1', hp:0.46, fields:[], ch:0, level:1, foe:'견습 수문장', name:'성문지기', desc:'앞줄의 성기사부터 무너뜨려라',
    chars:['paladin','rogue','archer','monk','mage','warrior'],
    spells:['barrier','ward','taunt','scarecrow','wall','fireball','fireball','ember','haste','haste','manuscript','double','heallight','ember'] },
  { id:'s2', hp:0.63, fields:[], ch:0, level:2, foe:'떠돌이 악단장', name:'질풍 악단', desc:'음악가·질풍으로 순서를 당겨 도적이 먼저 끊는다 — 지연으로 박자를 끊어라',
    chars:['rogue','bard','mage','alchemist','warrior','archer'],
    spells:['haste','haste','gale','gale','swift','double','double','whet','warcry','fireball','fireball','delay','ember','manuscript'] },
  { id:'s16', hp:0.71, fields:['storm'], ch:0, level:3, foe:'번개 기병대장', name:'번개 기병대', desc:'돌격 기병·경기병이 빠른 속도로 느린 인물을 몰아친다 — 곡예사가 자리를 바꿔 차례를 당긴다. 지연으로 발을 묶어라',
    chars:['cavalry','hussar','acrobat','bard','archer','rogue'],
    spells:['haste','haste','swift','swift','gale','fog','double','warcry','fireball','fireball','ward','delay','manuscript','fieldStorm'] },
  { id:'s3', hp:0.62, fields:['blaze'], ch:0, level:3, foe:'불꽃 곡예단', name:'불꽃 서커스', desc:'불꽃 무희의 화상과 결투가의 반격 — 근거리로 결투가를 치면 되받아친다',
    chars:['duelist','pyro','mage','alchemist','priest','knight'],
    spells:['fireball','fireball','cinders','ember','expose','expose','weaken','weaken','ward','ward','heallight','echo','manuscript','fieldBlaze'] },
  { id:'s4', hp:0.71, fields:['fog'], ch:0, level:4, boss:true, foe:'그림자 길드장', name:'암살자 길드', desc:'투명한 암살자가 뒷줄을 노린다 — 전략가가 치명타를 실어 주고 정조준으로 한 방에 끝낸다',
    chars:['rogue','strategist','assassin','vampire','mage','priest'],
    spells:['aim','expose','expose','double','double','silence','silence','haste','haste','delay','ember','ember','fireball','fieldFog'] },
  // 2장
  { id:'s5', hp:0.9, fields:['storm'], ch:1, level:4, foe:'뇌운의 현자', name:'연쇄 폭풍', desc:'검무사·뇌전 현자의 연쇄 공격에 번개 사슬과 메아리를 겹친다 — 앞줄이 한꺼번에 쓸려 나간다',
    chars:['bladedancer','storm','archer','mage','warrior','alchemist'],
    spells:['chain','chain','echo','delay','delay','haste','gale','fireball','fireball','warcry','ward','heallight','manuscript','clearSky'] },
  { id:'s6', hp:0.75, fields:['blizzard'], ch:1, level:5, foe:'눈의 여왕', name:'서리 결계', desc:'설녀가 서리를 쌓아 얼리고 점성술사가 별을 실어 준다 — 정화의 비로 빙결을 풀며 버틴다',
    chars:['knight','astrologer','yukionna','paladin','priest','alchemist'],
    spells:['delay','delay','cleanrain','weaken','weaken','silence','scarecrow','scarecrow','ward','ward','heallight','fieldBlizzard','manuscript','fireball'] },
  { id:'s7', hp:0.65, fields:['forest'], ch:1, level:5, foe:'역병의 숲지기', name:'역병 숲', desc:'드루이드의 해골 병사와 독, 불꽃 무희의 화상 — 버티며 지속 피해로 녹인다',
    chars:['paladin','pyro','druid','alchemist','priest','hexer'],
    spells:['scarecrow','scarecrow','ward','ward','renewal','heallight','cleanrain','weaken','weaken','delay','delay','revive','fieldBreak','manuscript'] },
  { id:'s17', hp:0.9, fields:['moon'], ch:1, level:5, foe:'실 잣는 인형사', name:'인형 극장', desc:'인형술사가 두 인물을 실로 묶어 피해를 나눠 받게 하고, 꼭두각시로 자기 편을 치게 한다 — 묶인 둘을 떨어뜨려라',
    chars:['vampire','pyro','puppeteer','alchemist','priest','hexer'],
    spells:['chain','chain','cinders','expose','expose','weaken','silence','ward','ward','heallight','delay','echo','fieldMoon','manuscript'] },
  { id:'s19', hp:0.9, fields:['blaze'], ch:1, level:6, foe:'불꽃 대장장이', name:'불꽃 대장간', desc:'주술사·무녀가 실드를 부수면 대장장이가 다운된 적을 두들겨 초격파를 낸다 — 격파가 네 번 쌓이면 투석병이 일제 포격. 다운당하지 마라',
    chars:['blacksmith','catapult','berserker','hexer','miko','warrior'],
    spells:['expose','expose','double','double','warcry','chain','press','fireball','shatter','haste','ward','ward','fieldBreak','manuscript'] },
  { id:'s8', hp:0.9, fields:['fog'], ch:1, level:6, boss:true, foe:'매복한 사수', name:'저격수 매복', desc:'서기관이 잉크를 모으고 시간술사가 방어를 뚫는다 — 장전된 저격수의 한 발을 조심하라',
    chars:['knight','strategist','sniper','scribe','astrologer','chrono'],
    spells:['aim','keeneye','expose','inspire','haste','haste','delay','delay','ward','ward','royalty','clearSky','manuscript','fireball'] },
  // 3장
  { id:'s9', hp:0.82, fields:['moon'], ch:2, level:6, foe:'검은 그림자', name:'닌자 연쇄', desc:'뇌전 현자가 체력을 깎아 두면 닌자가 쓰러뜨리며 연달아 움직인다 — 처형까지 노린다',
    chars:['rogue','acrobat','ninja','bard','storm','assassin'],
    spells:['haste','haste','execute','execute','blink','delay','double','double','expose','swift','shove','ember','fireball','fieldMoon'] },
  { id:'s10', hp:0.8, fields:['blaze'], ch:2, level:7, foe:'격파 연대장', name:'격파 연대', desc:'주술사가 약점을 새기고 무녀가 격파를 키워 창병·광전사가 실드를 부순다 — 격파가 쌓이면 투석병이 일제 포격',
    chars:['lancer','pyro','berserker','hexer','miko','catapult'],
    spells:['expose','expose','double','double','fireball','fireball','chain','imbue','warcry','inspire','haste','press','fieldBreak','manuscript'] },
  { id:'s11', hp:0.9, fields:['forest'], ch:2, level:7, foe:'피의 결투장 주인', name:'반격 결투', desc:'결투가·흡혈귀가 맞을수록 강해지고 정령사가 회복으로 받쳐 준다 — 도발과 반사의 거울로 공격을 되받아친다',
    chars:['duelist','vampire','spiritcaller','paladin','priest','monk'],
    spells:['taunt','taunt','mirror','barrier','ward','ward','heallight','heallight','weaken','weaken','wall','fieldForest','fireball','manuscript'] },
  { id:'s18', hp:0.9, fields:['blizzard'], ch:2, level:7, foe:'서리의 마검사', name:'마검의 서재', desc:'설녀가 발을 묶는 동안 마검사의 마력이 차오른다 — 주문 각인한 화염구가 날아들고, 마력이 가득 차면 마력 해방으로 쏟아 낸다',
    chars:['knight','scribe','yukionna','mage','priest','spellblade'],
    spells:['fireball','fireball','inkpot','ember','cinders','chain','echo','manuscript','manuscript','royalty','ward','heallight','rewrite','fieldBlizzard'] },
  { id:'s20', hp:1.04, fields:['moon'], ch:2, level:7, foe:'망자의 사서', name:'망자의 서고', desc:'누가 쓰러지든 사령술사의 영혼이 차오른다 — 불길과 투석으로 쓰러뜨린 만큼 영혼 창이 길어지고, 쓰러진 아군이 되살아난다',
    chars:['vampire','pyro','druid','catapult','priest','necromancer'],
    spells:['recall','cinders','chain','fireball','fireball','execute','execute','ward','ward','heallight','delay','scarecrow','fieldMoon','manuscript'] },
  { id:'s22', hp:0.82, fields:['moon'], ch:2, level:7, foe:'달빛 도박장 주인', name:'행운의 도박장', desc:'도박사가 판 위에 카드를 던질 때마다 행운이 쌓인다 — 이중 타격으로 두 장씩 던지고, 다섯 장이 모이면 잭팟. 쌓이기 전에 끊어라',
    chars:['rogue','archer','gambler','bard','astrologer','assassin'],
    spells:['double','double','haste','haste','aim','warcry','expose','expose','fireball','fireball','ward','ward','fieldMoon','royalty'] },
  { id:'s23', hp:1.02, fields:['forest'], ch:2, level:7, foe:'원탁의 성배지기', name:'성배의 원탁', desc:'갤러해드가 동료의 피해를 나눠 받고 성배로 모두를 회복한다 — 갤러해드부터 다운시키면 고통 분담이 풀린다',
    chars:['knight','mage','grail','bannerman','priest','marshal'],
    spells:['ward','ward','heallight','renewal','barrier','cheer','weaken','expose','chain','assault','fireball','inspire','fieldForest','manuscript'] },
  { id:'s12', hp:0.8, fields:['storm'], ch:2, level:8, boss:true, foe:'용의 군주', name:'용의 군단', desc:'정령사·지휘관·음악가가 받쳐 주는 용기사 — 잉크를 모아 4단 최종형을 노린다',
    chars:['knight','vampire','spiritcaller','marshal','bard','dragoon'],
    spells:['inspire','awaken','heallight','ward','double','scarecrow','haste','haste','warcry','weaken','royalty','manuscript','fieldStorm','delay'] },
  // 2부 · 4장
  { id:'s13', hp:0.88, fields:['fog'], ch:3, level:8, foe:'시간의 사서', name:'멈춘 시계', desc:'시간 정지와 질풍으로 순서를 독점하고 바람 방랑자가 진형을 뒤집는다 — 설녀가 얼리고 원고료로 잉크를 불린다',
    chars:['knight','wind','yukionna','scribe','priest','chrono'],
    spells:['timestop','fog','delay','gale','gale','haste','haste','ward','ward','royalty','royalty','fieldFog','manuscript','fireball'] },
  { id:'s14', hp:0.95, fields:['moon'], ch:3, level:9, foe:'꽃잎의 검객', name:'꽃의 검성', desc:'디버프에 걸린 인물마다 꽃 표식이 핀다 — 꽃잎 11장이 모이기 전에 정화의 비로 씻어 내거나 이자요이부터 쓰러뜨려라',
    chars:['paladin','pyro','yukionna','scribe','alchemist','bladesaint'],
    spells:['weaken','weaken','expose','expose','fieldMoon','meteor','fireball','fireball','delay','chain','haste','haste','ward','manuscript'] },
  { id:'s24', hp:1.05, fields:['blaze'], ch:3, level:9, foe:'여섯 팔의 투신', name:'수라도', desc:'아수라는 네 인물이 쓰러질 때마다 팔이 하나씩 자란다 — 여섯 팔이 되기 전에 끊어라',
    chars:['rogue','warrior','assassin','bladedancer','vampire','asura'],
    spells:['invite','invite','expose','expose','double','haste','haste','execute','execute','fireball','fireball','warcry','fieldBlaze','manuscript'] },
  { id:'s21', hp:0.9, fields:['fog'], ch:3, level:9, boss:true, foe:'운명을 읽는 자', name:'예언의 탑', desc:'예언가가 네 다음 수를 읽는다 — 빙결과 침묵으로 수를 좁히고, 맞히면 운명이 너를 친다. 점괘 셋이 차면 하늘이 열린다',
    chars:['paladin','strategist','yukionna','bard','priest','prophet'],
    spells:['revelation','silence','weaken','delay','delay','ward','ward','heallight','haste','haste','expose','timestop','fieldFog','manuscript'] },
  { id:'s15', fields:['storm'], ch:3, level:10, boss:true, foe:'찢어진 책의 주인', name:'마지막 장', desc:'용기사와 검성을 함께 부리는 최강의 작가 — 각성·시간 정지로 한 번에 판을 뒤집는다',
    chars:['paladin','vampire','marshal','bard','dragoon','bladesaint'],
    spells:['invite','invite','awaken','timestop','expose','ward','ward','haste','haste','warcry','double','fireball','fieldSwap','manuscript'] },
  // 5장
  { id:'p1', hp:0.95, fields:[], ch:4, level:8, foe:'깃발 아래의 선봉장', name:'깃발 돌격대', desc:'깃발이 꽂힌 적만 공격할 수 있다 — 깃발을 든 롤랑을 다운시키거나 깃발이 걷힌 차례를 노려라',
    chars:['bannerman','cavalry','spiritcaller','marshal','hussar','bard'],
    spells:['haste','haste','delay','delay','swift','cheer','cheer','double','double','warcry','fireball','assault','ward','manuscript'] },
  { id:'p2', hp:0.9, fields:['forest'], ch:4, level:8, foe:'하늘을 걷는 곡예단장', name:'공중 서커스', desc:'콜롬비나가 자리를 바꿀 때마다 차례가 빨라지고 공격이 세진다 — 뒷줄에 숨긴 인물도 앞으로 끌려 나온다',
    chars:['acrobat','wind','gambler','cavalry','bard','warrior'],
    spells:['blink','blink','swap','shove','haste','haste','swift','gale','double','double','warcry','fireball','fireball','manuscript'] },
  { id:'p3', hp:0.88, fields:['blaze'], ch:4, level:8, foe:'잠들지 않는 대장장이', name:'강철 포화', desc:'보드바르가 실드를 부수면 웨이랜드가 다운된 적을 두들기고 다비드가 일제 포격을 퍼붓는다 — 실드가 부서지기 전에 약점 인물부터 물려라',
    chars:['blacksmith','catapult','berserker','hexer','miko','bannerman'],
    spells:['expose','expose','double','double','warcry','chain','chain','cinders','fireball','fireball','haste','ward','ward','manuscript'] },
  { id:'p4', hp:0.85, fields:[], ch:4, level:8, foe:'맞을수록 웃는 결투사', name:'순교자의 깃발', desc:'깃발이 공격을 시라노에게 몰고 갤러해드가 피해를 나눠 진다 — 반격당하지 않게 원거리로 쳐라',
    chars:['bannerman','mage','grail','duelist','priest','vampire'],
    spells:['ward','ward','heallight','heallight','barrier','taunt','mirror','weaken','weaken','expose','chain','fireball','fireball','manuscript'] },
  { id:'p15', hp:0.8, fields:[], ch:4, level:8, foe:'남의 노래를 부르는 요정', name:'메아리 극장', desc:'에코는 마지막으로 나온 전투 스킬을 그대로 따라 쓴다 — 내 강한 스킬을 들려준 채 차례를 넘기지 마라',
    chars:['rogue','wind','mimic','marshal','cavalry','bard'],
    spells:['haste','haste','swift','double','double','warcry','fieldSwap','expose','fireball','fireball','ward','heallight','inspire','manuscript'] },
  { id:'p5', fields:['storm'], ch:4, level:9, boss:true, foe:'성배를 품은 용왕', name:'성배와 용', desc:'갤러해드가 시간을 버는 동안 지크가 최종형으로 오른다 — 방패 뒤의 용을 먼저 끊거나, 오르기 전에 끝내라',
    chars:['knight','bard','grail','marshal','priest','dragoon'],
    spells:['invite','revelation','royalty','manuscript','ward','ward','heallight','haste','haste','double','warcry','inspire','awaken','fireball'] },
  // 6장
  { id:'p6', hp:0.9, fields:['fog'], ch:5, level:8, foe:'영혼을 세는 자', name:'영혼 포격', desc:'누가 쓰러지든 코셰이의 영혼이 된다 — 체력이 비슷하게 깎인 인물들이 한꺼번에 무너지지 않게 하라',
    chars:['warrior','catapult','berserker','pyro','hexer','necromancer'],
    spells:['expose','expose','chain','chain','cinders','double','double','execute','recall','fireball','fireball','ward','ward','manuscript'] },
  { id:'p7', hp:0.87, fields:['moon'], ch:5, level:9, foe:'판돈을 올리는 여왕', name:'별빛 판돈', desc:'포르투나는 잉크가 남아 있는 한 카드를 계속 던진다 — 잉크가 넘치는 차례가 가장 위험하다',
    chars:['rogue','scribe','gambler','bard','archer','astrologer'],
    spells:['royalty','manuscript','invite','invite','inkpot','inkpot','double','double','rewrite','expose','fireball','fireball','haste','ward'] },
  { id:'p8', hp:0.8, fields:['fog'], ch:5, level:9, foe:'실을 쥔 극장주', name:'거울 극장', desc:'실에 묶인 둘은 피해를 함께 입고, 꼭두각시가 된 인물은 제 편을 친다 — 갤러해드가 극장주를 지키고 있다',
    chars:['mage','pyro','grail','vampire','puppeteer','priest'],
    spells:['chain','bomb','cinders','bomb','expose','expose','silence','mirror','fireball','fireball','ward','heallight','fieldFog','manuscript'] },
  { id:'p9', hp:0.82, fields:['blizzard'], ch:5, level:9, foe:'주문을 삼킨 검사', name:'폭주하는 마력', desc:'유키가 발을 묶는 사이 마법 한 장마다 스카디의 마력이 한 칸 찬다 — 0잉크 마법까지 쏟아부어 금세 해방한다',
    chars:['paladin','scribe','yukionna','mage','priest','spellblade'],
    spells:['ember','ember','inkpot','inkpot','rewrite','fireball','fireball','invite','echo','royalty','manuscript','manuscript','ward','chain'] },
  { id:'p10', fields:['blaze'], ch:5, level:9, boss:true, foe:'시체 위의 왕', name:'시체 위의 왕좌', desc:'한 명이 쓰러지면 아수라의 팔과 코셰이의 영혼이 함께 자란다 — 첫 번째 인물을 잃지 마라',
    chars:['warrior','pyro','necromancer','vampire','storm','asura'],
    spells:['invite','revelation','expose','expose','double','haste','haste','execute','execute','fireball','fireball','cinders','ward','manuscript'] },
  // 3부 · 7장
  { id:'p11', hp:0.95, fields:['fog'], ch:6, level:9, foe:'두 겹의 예언자', name:'얽힌 운명', desc:'카산드라가 맞힌 피해가 제페토의 실을 타고 둘에게 번진다 — 묶인 인물로는 뻔한 수를 두지 마라',
    chars:['pyro','bannerman','puppeteer','vampire','mage','prophet'],
    spells:['invite','silence','silence','expose','expose','chain','cinders','fireball','fireball','ward','heallight','ghostwrite','recall','manuscript'] },
  { id:'p12', hp:0.93, fields:['blizzard'], ch:6, level:10, foe:'폭풍을 부르는 투신', name:'여섯 칼의 질주', desc:'오르페가 아수라의 차례를 당기고 에코가 그 칼부림을 따라 한다 — 팔이 셋을 넘으면 한 차례에 한 명씩 사라진다',
    chars:['rogue','bard','mimic','acrobat','warrior','asura'],
    spells:['invite','revelation','haste','haste','swift','gale','double','double','warcry','expose','fireball','fireball','execute','manuscript'] },
  { id:'p17', hp:0.92, fields:['storm'], ch:6, level:10, foe:'하늘을 가르는 번개', name:'천둥의 법', desc:'순서표에 번개가 붙은 인물이 다음 벼락을 맞는다 — 순서를 바꿔 튼튼한 인물이 대신 맞게 하라',
    chars:['knight','wind','stormgod','bard','storm','priest'],
    spells:['invite','invite','delay','delay','haste','haste','ghostwrite','ward','heallight','expose','fireball','fireball','chain','manuscript'] },
  { id:'p13', hp:0.95, fields:['forest','moon'], ch:6, level:10, boss:true, foe:'마지막 성배기사', name:'꺼지지 않는 성배', desc:'갤러해드가 지키는 이자요이 — 꽃 표식이 열한 개가 되기 전에 고통 분담을 깨라',
    chars:['pyro','alchemist','grail','scribe','priest','bladesaint'],
    spells:['invite','ward','ward','heallight','warcry','warcry','expose','expose','echo','chain','haste','haste','fireball','manuscript'] },
  { id:'p14', hp:1.2, fields:['storm','fog'], ch:6, level:10, boss:true, foe:'이야기를 찢은 자', name:'지워진 결말', desc:'투신과 예언자를 함께 부리는 마지막 작가 — 읽히고, 베이고, 되감긴다. 이 이야기의 끝은 네가 써라',
    chars:['paladin','strategist','rogue','bard','prophet','asura'],
    spells:['invite','revelation','timestop','awaken','haste','haste','double','double','expose','silence','execute','ward','fireball','manuscript'] },
  // 추천 덱을 그대로 상대한다. 이기면 해당 덱을 즉시 편성할 수 있다.
  ...[
  {"id":"hero_firstlight","hp":0.57,"fields":[],"level":4,"ch":0,"foe":"새벽의 결투자","name":"새벽의 첫 화살","desc":"표식이 찍혔다면 방어막을 남겨 두자. 엘리제의 첫 일격은 체력이 높을수록 강하다.","deck":"firstlight","face":"elise"},
  {"id":"hero_overture","hp":0.78,"fields":[],"level":6,"ch":1,"foe":"시계 장인의 제자","name":"인형의 전주곡","desc":"인형이 태엽을 다 감으면 적 전원이 움직인다. 증원이 쌓이기 전에 토트를 끊어라.","deck":"overture","face":"coppelia","boss":true},
  {"id":"hero_lastbell","hp":0.81,"fields":[],"level":8,"ch":5,"foe":"서고의 종지기","name":"마지막 종소리","desc":"한 명씩 쓰러질 때마다 남은 아군에게 장송이 쌓인다. 진혼곡 전에 장송을 정화하자.","deck":"lastbell","face":"mortis"},
  {"id":"hero_sixshot","hp":0.81,"fields":[],"level":7,"ch":2,"foe":"정오의 사수","name":"여섯 발의 정오","desc":"사수가 재장전한 직후가 위험하다. 토트를 먼저 쓰러뜨려 추가 사격에 쓸 잉크를 줄이자.","deck":"sixshot","face":"billy","boss":true},
  {"id":"hero_tidal","hp":0.94,"fields":[],"level":9,"ch":4,"foe":"심연의 주인","name":"심연의 만찬","desc":"체력이 40% 아래로 떨어진 아군부터 회복하자. 삼켜진 동료가 있다면 레비아탄을 집중 공격해 구할 수 있다.","deck":"tidal","face":"leviathan","boss":true},
  {"id":"hero_vault","hp":0.9,"fields":[],"level":10,"ch":6,"foe":"여섯 검의 왕","name":"왕의 검비","desc":"검은 사람이 떠나도 그 칸에 남는다. 검이 꽂힌 칸 곁에 증원을 모으지 말자.","deck":"vault","face":"gilgamesh","boss":true},
  {"id":"hero_sunrise","hp":0.88,"fields":[],"level":9,"ch":5,"foe":"불씨를 품은 기사","name":"세 번 뜨는 해","desc":"기사가 되살아날수록 빨라진다. 마지막 변신 직후에 쓸 공격 마법을 손에 남겨 두자.","deck":"sunrise","face":"phoenix","boss":true},
  {"id":"hero_titan","hp":0.9,"fields":[],"level":10,"ch":7,"foe":"하늘을 떠받치던 왕","name":"거인의 발자국","desc":"바닥에 금이 간 칸은 다음 차례에 무너진다. 그 칸에서 벗어나거나, 땅의 약점인 독과 어둠으로 실드를 깨 거인왕을 멈춰 세우자.","deck":"titan","face":"atlas","boss":true},
  {"id":"hero_soliloquy","hp":1.01,"fields":[],"level":10,"ch":8,"foe":"결말을 지우는 극작가","name":"막이 내리기 전","desc":"방어막을 먼저 벗겨야 독백을 끊을 수 있다. 파우스트가 두 번 움직이기 전에 피해를 입혀라.","deck":"soliloquy","face":"faust"},
  {"id":"hero_lonehunt","hp":0.88,"fields":[],"level":8,"ch":3,"foe":"겨울 하늘의 사냥꾼","name":"외톨이 사냥","desc":"상하좌우에 아군이 없는 인물은 오리온에게 두 배로 맞는다. 붙어 서되, 뭉친 자리에 떨어질 불바다와 눈보라도 대비하자.","deck":"lonehunt","face":"hunter"},
  {"id":"hero_wildfire","hp":0.88,"fields":[],"level":9,"ch":5,"foe":"불씨를 세는 거인","name":"재가 될 때까지","desc":"쌓인 화상과 독과 장송은 수르트가 한꺼번에 터뜨린다. 많이 쌓인 아군부터 정화하자.","deck":"wildfire","face":"igniter"},
  {"id":"hero_chessboard","hp":1.15,"fields":[],"level":10,"ch":8,"foe":"거울 너머의 소녀","name":"거울 나라의 체스판","desc":"카드 병정은 세 번 움직이면 하얀 기사가 된다. 기사가 두 번 공격해 비숍이나 룩이 되기 전에 앨리스를 노리자.","deck":"chessboard","face":"alice","boss":true},
  {"id":"hero_oneblade","hp":1,"fields":[],"level":10,"ch":7,"foe":"예순 번을 이긴 검호","name":"일필휘지","desc":"무사시의 발도술은 체력이 25% 이하인 아군을 한칼에 쓰러뜨린다. 다친 아군부터 회복하고, 두려움이 셋 쌓이기 전에 정화하자.","deck":"oneblade","face":"musashi","boss":true},
  {"id":"hero_prodigy","hp":0.82,"fields":[],"level":8,"ch":6,"foe":"붉은 막 뒤의 신동","name":"극장의 신동","desc":"아군의 차례가 줄줄이 이어질수록 모차르트의 음악이 멀리 번진다. 가속과 당기기로 상대 차례 사이에 끼어들어 마디를 끊자.","deck":"prodigy","face":"mozart","boss":true},
  {"id":"hero_twelveships","hp":1,"fields":[],"level":10,"ch":7,"foe":"안개 속의 통제사","name":"열두 척의 바다","desc":"이순신은 우리 인물이 더 많을수록 단단해지고, 같은 기술에는 금세 적응한다. 여러 인물의 기술을 번갈아 쓰고, 결의가 쌓이기 전에 이순신부터 쓰러뜨리자.","deck":"twelveships","face":"yisunsin","boss":true},
  {"id":"hero_relativity","hp":1,"fields":[],"level":10,"ch":8,"foe":"시계를 늦추는 물리학자","name":"질량과 빛","desc":"체력이 큰 아군일수록 E = mc²가 세진다. 궁극기 게이지가 차기 전에 뒷줄의 아인슈타인을 노리자.","deck":"relativity","face":"einstein","boss":true},
  {"id":"hero_redmoon","hp":0.8,"fields":[],"level":9,"ch":3,"foe":"붉은 달의 검사","name":"열두 시의 역린","desc":"화염이 세 번 쌓이면 추가 공격이 터진다. 코펠리아가 합주를 시작하기 전에 끊고 변신에 대비하자.","deck":"redmoon","face":"kael","boss":true},

  {"id":"hero_lever","hp":1,"fields":[],"level":10,"ch":7,"foe":"원을 그리는 노인","name":"움직이는 지구","desc":"아르키메데스는 공격할 때마다 깨달음을 쌓고, 궁극기를 쓰면 쌓은 만큼 도형을 떨어뜨린다. 깨달음이 많이 쌓이기 전에 쓰러뜨리고, 지렛대에 앞뒤가 뒤집혀도 버틸 뒷줄을 세우자.","deck":"lever","face":"archimedes","boss":true},
  {"id":"hero_guernica","hp":1,"fields":[],"level":10,"ch":8,"foe":"세상을 조각내는 화가","name":"오려 붙인 비명","desc":"피카소는 때릴 때마다 공격력을 훔치고, 나쁜 효과가 여러 가지 걸린 아군을 크게 다치게 한다. 게르니카가 완성되기 전에 정화하거나 쓰러뜨리자.","deck":"guernica","face":"picasso","boss":true},
  {"id":"hero_yellowhouse","hp":0.73,"fields":[],"level":6,"ch":8,"foe":"별을 세는 화가","name":"노란 집","desc":"노랑과 파랑이 한 아군에게 모이면 터진다. 한 색이 칠해진 아군을 정화로 씻어 내고, 고흐가 네 번째로 행동하기 전에 쓰러뜨리거나 행동을 늦추자.","deck":"yellowhouse","face":"gogh","boss":true},
  {"id":"hero_bodhi","hp":0.84,"fields":[],"level":9,"ch":8,"foe":"눈을 감은 자","name":"보리수 아래","desc":"석가모니 앞에서 휘두른 공격은 업보가 되어 돌아온다. 센 공격을 여러 번 나누지 말고, 한 인물에게 업보 4개가 쌓이기 전에 쓰러뜨리자.","deck":"bodhi","face":"shakyamuni","boss":true},
  {"id":"hero_thirdday","hp":1,"fields":[],"level":10,"ch":8,"foe":"빈 무덤","name":"셋째 날 아침","desc":"예수를 쓰러뜨려도 셋째 날에 돌아온다. 무덤이 남아 있는 동안 나머지 적을 모두 쓰러뜨리면 그대로 이긴다.","deck":"thirdday","face":"jesus","boss":true},
  {"id":"hero_firmament","hp":1,"fields":[],"level":10,"ch":8,"foe":"하늘을 진 자","name":"하늘을 진 어깨","desc":"천공의 아틀라스는 맞을수록 무거워지고 강해진다. 하중이 가득 차기 전에 몰아치고, 쓰러질 때 무너지는 하늘에 대비해 체력을 남겨 두자.","deck":"firmament","face":"celestial","boss":true},
  {"id":"hero_beagle","hp":0.88,"fields":[],"level":9,"ch":8,"foe":"핀치를 세는 항해자","name":"비글호의 항해","desc":"다윈은 맞을 때마다 그 속성에 익숙해져 점점 덜 아파한다. 한 속성으로만 때리지 말고 여러 속성을 섞거나, 사피엔스로 진화하기 전에 한꺼번에 몰아치자.","deck":"beagle","face":"darwin","boss":true},
  {"id":"hero_principia","hp":1,"fields":[],"level":10,"ch":8,"foe":"별의 무게를 재는 학자","name":"만유인력","desc":"공중에 뜬 아군은 맞을 때마다 무거워지고, 제 차례에 땅에 처박힌다. 띄워진 아군의 중력을 정화로 지우고, 뉴턴의 체력이 절반이 되면 펼쳐질 중력장에 대비하자.","deck":"principia","face":"newton","boss":true},
  {"id":"clock1","hp":1.08,"fields":[],"level":9,"ch":7,"foe":"길 잃은 배달부","name":"사라진 태엽","desc":"책을 덮자 마지막 장에서 태엽 하나가 굴러떨어졌다. 로크가 주워 달아나기 전에 붙잡자. 동료들이 공격할수록 로크의 코인이 쌓인다.","deck":"alleyshot"},
  {"id":"clock2","hp":1.01,"fields":["storm"],"level":9,"ch":7,"foe":"시계탑의 토끼","name":"열세 시의 추격전","desc":"거꾸로 움직이는 시곗바늘을 따라 루미의 기병대가 달려온다. 속도가 느린 아군에게 가속을 걸어 미샤의 추격을 끊자.","deck":"daybreak"},
  {"id":"clock3","hp":0.96,"fields":["moon"],"level":9,"ch":7,"foe":"목소리를 훔친 광대","name":"메아리 골목","desc":"골목 안쪽에서 같은 포성이 두 번 울린다. 에코가 마지막 전투 스킬을 따라 하니 강한 기술을 쓰기 전 에코의 다음 차례를 확인하자.","deck":"echoart"},
  {"id":"clock4","hp":0.94,"fields":["forest"],"level":10,"ch":7,"foe":"문 앞의 마지막 파수꾼","name":"일곱 겹의 성문","desc":"시계탑 문지기는 맞을수록 단단해진다. 시라노의 반격을 피해 원거리에서 실피부터 끊고 해임달의 합류에 대비하자.","deck":"watchtower"},
  {"id":"clock5","hp":1.06,"fields":["storm"],"level":10,"ch":7,"boss":true,"foe":"시계탑의 지휘자","name":"멈추지 않는 오르골","desc":"오르골의 손잡이가 돌아가자 포탑이 박자에 맞춰 불을 뿜었다. 다이달을 먼저 쓰러뜨리면 터렛도 멈춘다.","deck":"clockwork"},
  {"id":"clock6","hp":1.02,"fields":["blaze"],"level":9,"ch":8,"foe":"재의 대장장이","name":"잿더미에 찍힌 발자국","desc":"태엽 속에서 두 갈래 발자국이 나타났다. 실드가 깨진 동료를 보호하자. 웨이랜드는 다운된 상대에게 더 큰 피해를 준다.","deck":"crescendo"},
  {"id":"clock7","hp":0.95,"fields":["blizzard"],"level":10,"ch":8,"foe":"얼음 서고의 사서","name":"얼어붙은 문장","desc":"서고의 문장을 읽을 때마다 스카디의 검에 마력이 깃든다. 토트가 잉크를 보태기 전에 그를 압박하고 빙결에 대비하자.","deck":"winterink"},
  {"id":"clock8","hp":0.92,"fields":["blizzard","blaze"],"level":9,"ch":8,"boss":true,"foe":"해와 달을 쫓는 늑대","name":"서로 다른 두 울음","desc":"발자국이 하나로 합쳐지며 쌍둥이 늑대가 눈을 뜬다. 화상과 서리가 겹친 아군을 정화해 오르트로스의 폭발을 견디자.","deck":"frostfang"},
  {"id":"clock9","hp":1.07,"fields":["moon"],"level":10,"ch":8,"foe":"깨어 있는 문지기","name":"밤을 지키는 맹세","desc":"문 너머로 새어 나온 붉은 빛이 상처를 빨아들인다. 반격을 견딜 방어막을 남기고 시라노와 해임달의 연결을 끊자.","deck":"vigil"},
  {"id":"clock10","hp":1.19,"fields":["forest","moon"],"level":10,"ch":8,"boss":true,"foe":"붉은 서약의 주인","name":"마지막 한 방울","desc":"모르가나가 성배를 기울이자 태엽이 다시 뛰기 시작했다. 무리한 광역기는 성배를 채워 준다. 모르가나가 나타나면 한 명에게 화력을 모아 밤을 끝내자.","deck":"bloodoath"},
  ].map(st => {
    const { chars, spells, plan } = AI_DECKS.find(d => d.id === st.deck);
    return { ...st, chars: chars.slice(), spells: spells.slice(), plan };
  }),
];
  // 본편에서는 매 승리마다 새 인물을 만난다. 중복 대전은 본편 이후 자유롭게 고른다.
  const ADV_STAGES = [
    's1 s2 s16 s3 hero_firstlight s4',
    's5 s6 s7 s17 s8 hero_yellowhouse',
    's19 hero_overture s9 s10 s11 hero_sixshot',
    's18 s20 s22 s23 s12 hero_prodigy',
    's13 hero_lonehunt s14 s24 hero_redmoon s21',
    'p15 hero_tidal hero_lastbell hero_wildfire hero_beagle hero_bodhi',
    'p17 hero_vault hero_titan hero_sunrise clock1 clock2',
    'clock4 hero_lever hero_oneblade hero_twelveships clock5',
    'clock8 hero_soliloquy hero_chessboard hero_relativity hero_principia',
    'hero_guernica hero_thirdday hero_firmament clock10',
    's15 p1 p2 p3 p4 p5',
    'p6 p7 p8 p9 p10 p11 p12 p13 p14',
    'clock3 clock6 clock7 clock9',
  ].flatMap((ids, ch) => ids.split(' ').map(id => {
    const stage = ADV_LIBRARY.find(st => st.id === id);
    if (!stage) throw new Error('Unknown adventure stage ' + id);
    return { ...stage, ch, bonus: ADV_PARTS[ADV_PARTS.length - 1].ch.includes(ch) };
  }));
  /** AI 성능 단계 — greedy(한 수 평가) + 잡음·실수 → smart(수읽기)로 갈수록 깊고 정확해진다 */
  // prettier-ignore
  const AI_LEVELS = [
  null,
  { name:'입문', noise:6.0, blunder:0.40 },
  { name:'초급', noise:4.0, blunder:0.26 },
  { name:'초급+', noise:2.5, blunder:0.15 },
  { name:'중급', noise:1.2, blunder:0.07 },
  { name:'중급+', noise:0.5, blunder:0.02 },
  { name:'상급', smart:{ unitK:4, authorK:5, horizon:2, samples:1 }, budgetMul:0.6, noise:0.6 },
  { name:'상급+', smart:{ unitK:5, authorK:6, horizon:3, samples:1 }, budgetMul:0.8, noise:0.45 },
  { name:'고수', smart:{}, budgetMul:1, noise:0.3 },
  { name:'달인', smart:{ unitK:7, authorK:9, horizon:5, samples:3 }, budgetMul:1.5, noise:0.15 },
  { name:'전설', smart:{ unitK:8, authorK:10, horizon:6, samples:4 }, budgetMul:2.0, noise:0.05 },
];
  /** 단계 AI: 실수(무작위 행동)는 '차례 마치기'를 빼고 고른다 — 작가 차례를 그냥 버리는 바보짓까지는 안 함 */
  function aiBlunder(s, rand, lv) {
    const L = AI_LEVELS[lv];
    if (!L || !L.blunder || rand() >= L.blunder) return null;
    const acts = legalActions(s).filter(a => a.type !== 'end');
    for (let k = 0; k < 4 && acts.length; k++) {
      // 실제로 둘 수 있는 수인지 사본에 먼저 둬 본다
      const i = Math.floor(rand() * acts.length),
        a = acts[i];
      try {
        act(clone(s), a);
        return a;
      } catch (e) {
        acts.splice(i, 1);
      }
    }
    return null;
  }
  /** 덱 구성에서 작전을 뽑는다 — 핵심: 희귀·영웅 인물(없으면 가장 센 공격수) · 준비: 필드·잉크·약점 카드 · 결정타: 비싼 카드·강화·연쇄 */
  function autoPlan(chars, spells) {
    let core = chars.filter(c => CHAR[c] && CHAR[c].rar);
    if (!core.length)
      core = chars
        .slice()
        .sort((a, b) => CHAR[b].atk * CHAR[b].spd - CHAR[a].atk * CHAR[a].spd)
        .slice(0, 1);
    const SETUP = ['manuscript', 'royalty', 'inkpot', 'expose', 'weaken', 'scarecrow', 'wall', 'taunt', 'cheer'],
      HOLD = ['double', 'warcry', 'inspire', 'aim', 'keeneye', 'echo', 'execute', 'chain', 'cinders'];
    const u = [...new Set(spells)];
    return {
      core,
      setup: u.filter(x => SETUP.includes(x) || (SPELL[x] && SPELL[x].cat === '필드' && !['clearSky', 'fieldBreak', 'fieldSwap'].includes(x))),
      hold: u.filter(x => HOLD.includes(x) || (SPELL[x] && SPELL[x].cost >= 3)),
    };
  }
  function advTeam(st) {
    const plan = st.plan || autoPlan(st.chars, st.spells);
    const debut = st.face && st.chars.slice(3).includes(st.face);
    return Object.assign(
      { deckId: st.id, deckName: st.name, chars: st.chars, fields: st.fields || [], plan: debut ? { ...plan, debut: st.face } : plan },
      buildTeam(st.chars, st.spells),
    );
  }
  function randomTeam(rand, pool) {
    rand = rand || Math.random;
    pool = (pool || CHARS.filter(c => !c.summon).map(c => c.id)).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // 희귀 인물은 편성당 최대 1명, 후보 자리에만
    const rares = pool.filter(c => CHAR[c].rar),
      commons = pool.filter(c => !CHAR[c].rar);
    const picks = commons.slice(0, 5).concat(rares.length && rand() < 0.75 ? [rares[0]] : [commons[5]]);
    // 선발에 앞줄 인물이 하나는 있게
    if (!picks.slice(0, 3).some(c => CHAR[c].row === 'front')) {
      const k = picks.findIndex(c => CHAR[c].row === 'front' && !isGrand(CHAR[c])); // 영웅 · 전설 · 신화는 선발로 서지 못한다
      if (k >= 3) [picks[0], picks[k]] = [picks[k], picks[0]];
      else picks[0] = commons.find(c => CHAR[c].row === 'front') || picks[0];
    }
    return picks;
  }

  /* ---------------------------------------------------------------
   13. 헤드리스 대전 (시뮬레이션)
   --------------------------------------------------------------- */
  function playOut(opts) {
    opts = opts || {};
    const s = newGame(opts);
    const rand = makeRng((opts.seed || 1) * 7919 + 13);
    let guard = 0;
    while (s.phase !== 'over') {
      advance(s);
      if (s.phase === 'over') break;
      let inner = 0;
      while (s.phase === 'author' || s.phase === 'unit') {
        const csd = s.phase === 'author' ? authorSide(s.current) : s.units[s.current].side;
        const a = fogPick(s, opts.smart && opts.smart[csd] ? aiChooseSmart(s, rand, opts.aiOpts) : aiChoose(s, rand, opts.aiOpts), rand);
        if (!a) throw new Error('no action');
        const after = opts.observe?.(s, csd, a);
        const events = act(s, a);
        if (after) after(events);
        if (++inner > 60) throw new Error('author loop');
      }
      if (++guard > 5000) throw new Error('turn guard');
    }
    return s;
  }

  /* ---------------------------------------------------------------
   14. 밸런스 덮어쓰기
   바꿀 수 있는 수치를 모두 목록(BALANCE)으로 만들어, 게임과 편집 페이지(balance/)가 같은 목록을 쓴다.
   덮어쓰기 값은 { 경로: 값 } 꼴이고, 경로 앞 글자가 종류다 — c 인물 · s 마법 · r 규칙 · w 약점 표 · a 모험 · x 설명 글.
   수치가 바뀌면 설명 글 속의 그 숫자도 함께 바뀐다 (text: 그 수치가 적힌 글).
   --------------------------------------------------------------- */
  const asPct = v => Math.round(v * 1000) / 10 + '%',
    tidy = v => String(Math.round(v * 1000) / 1000);
  /** 수치 종류별로 글에 적히는 꼴. 앞에 있는 꼴부터 찾는다 */
  const SAY = {
    pct: v => [asPct(v)],
    num: v => [tidy(v)],
    act: v => [v + '행동', v + '번', v + '라운드', tidy(v)],
    cnt: v => [v + '번', '×' + v, v + '장', v + '칸', v + '개', tidy(v)],
    more: v => [tidy(1 + v) + '배', '×' + tidy(1 + v), asPct(v)], // 0.5 → 1.5배 / ×1.5 / 50%
    mul: v => [tidy(v) + '배', '×' + tidy(v), asPct(v - 1), asPct(v)],
    hp: v => [tidy(Math.round(v * RULES.HP_MUL))],
  };
  const SEL_NAME = {
    kaelThree: '세 명 각각',
    T: '고른 대상',
    T2: '두 번째 대상',
    self: '나',
    enemies: '적 모두',
    enemyFront: '앞줄 적',
    adjacent: '상하좌우 한 칸의 적',
    behind: '바로 뒤 적',
    chain2: '다른 적 2명',
    reach3: '닿는 적 3명',
    slower: '느린 적',
    lone: '외톨이 적',
    allies: '아군 모두',
    alliesOther: '다른 아군 모두',
    allyFront: '앞줄 아군',
  };
  const STATUS_NAME = {
    mark: '표식 횟수',
    expose: '약점 노출 횟수',
    silence: '침묵 횟수',
    dull: '무딘 칼날 지속',
    weaken: '약화 지속',
    corrode: '부식 지속',
    burn: '화상 횟수',
    dirge: '장송',
    fear: '두려움',
    poison: '독',
    grav: '중력',
    paintY: '노랑',
    paintB: '파랑',
    calm: '잠잠하라',
    bounty: '현상금 지속',
    empower: '강화 지속',
    focus: '집중 지속',
    fervor: '기세 지속',
    haste: '신속 지속',
    vow: '맞받아치기 지속',
    brkup: '격파 강화 지속',
    pierce: '방어 무시 지속',
    atkup: '공격력 증가 지속',
    double: '이중 타격 횟수',
  };
  /** 효과마다 바꿀 수 있는 값: [자리, 이름, 종류, 최소, 최대] */
  const FX_ARGS = {
    raise: [[2,'최대 소환 수','cnt',1,5]],
    soulSpend: [[1,'부활에 필요한 영혼','cnt',1,7]],
    pips: [[1,'용린 획득량','cnt',1,2]],
    guernica: [[1,'피해','pct',0,10],[2,'나쁜 효과 하나당 추가 피해','pct',0,3]],
    origin: [[1,'피해','pct',0,10],[2,'적응 하나당 추가 피해','pct',0,2]],
    starry: [[1,'피해','pct',0,10],[2,'색이 칠해진 적 추가 피해','pct',0,5]],
    nirvana: [[1,'피해','pct',0,10],[2,'업보가 되돌아가는 위력','pct',0,3]],
    heavens: [[1,'피해','pct',0,10],[2,'하중 하나당 추가 피해','pct',0,2]],
    supper: [[1,'되살아날 때 체력','pct',0.05,1],[2,'십자가 총 피해','pct',0,10]],
    dream: [[2,'꿈의 지속','act',1,9]],
    atone: [[2,'대속의 지속','act',1,9]],
    shoulder: [[1,'지속','act',1,9]],
    mirrors: [[2,'거울 하나당 피해','pct',0,5]],
    crush: [[1,'피해','pct',0,10],[2,'중력 하나당 추가 피해','pct',0,3],[3,'떠 있던 적 추가 피해','pct',0,5]],
    sunCost: [[1, '쓰는 체력', 'num', 1, 90]],
    steal: [[2,'훔칠 수 있는 코인','cnt',0,20]],
    ignite: [[2,'터지는 피해','pct',0,10]],
    sever: [[2,'피해','pct',0,10]],
    emc2: [[2,'질량이 바뀌는 비율','pct',0,3]],
    aria: [[2,'피해','pct',0,10],[3,'같은 마디의 다른 적 하나당 피해','pct',0,5],[4,'남은 잉크 하나당 피해','num',0,30]],
    crane: [[2,'사격 한 번의 피해','pct',0,10],[3,'열세 하나당 사격 한 번의 피해','pct',0,5]],
    rally: [[2,'방어막','num',0,200],[3,'결의·열세 하나당 방어막','num',0,60],[4,'차례 당김','pct',0,1],[5,'결의·열세 하나당 차례 당김','pct',0,1]],
    chessLine: [[1,'관통 피해','pct',0,4]],
    checkmate: [[1,'앨리스의 피해','pct',0,10],[2,'체스 말 하나당 피해','pct',0,10]],
    hurl:[[1,'던져진 적 피해','pct',0,10],[2,'충돌한 적 피해','pct',0,10]],
    quake:[[1,'준비 후 피해','pct',0,10]],
    royal:[[2,'검 한 자루당 피해','pct',0,5],[3,'상하좌우 피해','pct',0,3]],
    ricochet: [[2,'한 발당 피해','pct',0,3]],
    cashout: [[2,'기본 피해','pct',0,10], [3,'코인당 추가 피해','pct',0,1]],
    dmg: [
      [2, '피해', 'pct', 0, 10],
      [3, '공격 횟수', 'cnt', 1, 10],
    ],
    verdict: [[2, '정답 피해', 'num', 0, 200]],
    kindle: [[2, '화염 중첩', 'cnt', 1, 2]],
    fixed: [[2, '피해', 'num', 0, 200]],
    shield: [[2, '방어막', 'num', 0, 200]],
    heal: [[2, '회복', 'num', 0, 200]],
    ward: [
      [2, '축복 방어막', 'num', 0, 200],
      [3, '지속 행동', 'act', 1, 9],
    ],
    maxhp: [
      [2, '최대 체력', 'hp', 0, 100],
      [3, '지속 행동', 'act', 1, 9],
    ],
    ult: [[2, '궁극기 게이지', 'num', 0, 200]],
    ink: [[1, '잉크', 'num', 0, 10]],
    tempInk: [[1, '임시 잉크', 'num', 0, 10]],
    maxInk: [[1, '잉크 최대치', 'num', 0, 2]],
    drain: [[1, '빼앗는 잉크', 'num', 0, 10]],
    draw: [[1, '뽑는 카드', 'cnt', 0, 8]],
    discount: [[1, '증원 할인', 'num', 0, 7]],
    push: [[2, '차례 늦춤', 'pct', 0, 3]],
    pull: [[2, '차례 당김', 'pct', 0, 1]],
    vault: [[2, '아군 차례 당김', 'pct', 0, 1]],
    snipe: [
      [2, '피해', 'pct', 0, 10],
      [3, '원거리 인물에게 피해', 'pct', 0, 10],
    ],
    leech: [[2, '흡혈', 'pct', 0, 3]],
    grudge: [[2, '앙갚음 추가 피해', 'pct', 0, 10]],
    frost: [[2, '서리', 'num', 0, 10]],
    shatter: [
      [2, '언 적에게 피해', 'pct', 0, 10],
      [3, '나머지 적에게 피해', 'pct', 0, 10],
      [4, '서리', 'num', 0, 10],
    ],
    chainMax: [[2, '재행동 게이지', 'cnt', 1, 9]],
    merit: [[2, '군공', 'num', 0, 6]],
    bloom: [
      [1, '첫 적 피해', 'pct', 0, 10],
      [2, '다른 적 2명 피해', 'pct', 0, 10],
    ],
    soulBurst: [[1, '영혼 1개당 피해', 'pct', 0, 5]],
    gamble: [
      [2, '피해', 'pct', 0, 10],
      [3, '행운 카드 1장당 추가', 'pct', 0, 3],
    ],
    allin: [
      [1, '던지는 카드', 'cnt', 1, 10],
      [2, '한 장 피해', 'pct', 0, 10],
      [3, '행운 카드 1장당 추가', 'pct', 0, 3],
    ],
    release: [[1, '마력 1당 피해', 'pct', 0, 5]],
    arms: [[1, '한 번 피해', 'pct', 0, 5]],
    share: [[2, '지속 행동', 'act', 1, 9]],
    link: [[2, '지속 행동', 'act', 1, 9]],
    imbue: [[2, '공격 횟수', 'cnt', 1, 9]],
    field: [[3, '지속 라운드', 'act', 1, 20]],
  };
  /** 기술에 붙는 값: [이름, 종류, 최소, 최대] */
  const DEF_ARGS = {
    quick: ['내 다음 차례 당김', 'pct', 0, 1],
    critBonus: ['치명타 확률 추가', 'pct', 0, 1],
    breakBonus: ['속성 약점 격파 추가', 'pct', -1, 5],
    superMul: ['다운된 적 초격파 배수', 'mul', 1, 10],
    soulAdd: ['영혼 1개당 추가 피해', 'pct', 0, 3],
    manaScale: ['마력 1당 추가 피해', 'pct', 0, 3],
    notes: ['음표 수', 'cnt', 1, 12],
  };
  const CHAR_ARGS = {
    brk: ['속성 약점 격파 추가', 'pct', 0, 5],
    hunt: ['영웅·전설에게 주는 피해 증가', 'more', 0, 5],
    critDmg: ['치명타 피해 추가', 'pct', 0, 5],
    ultMul: ['궁극기 게이지 배속', 'mul', 0.1, 5],
    breakDmg: ['약점 격파 피해 추가', 'more', 0, 5],
  };
  /** 공통 규칙: [묶음, 경로, 이름, 종류, 최소, 최대, 그 수치가 적힌 글] */
  const RULE_ARGS = [
    ['판의 흐름', 'HP_MUL', '인물 체력 배수', 'mul', 0.2, 6],
    ['판의 흐름', 'MAX_ROUNDS', '최대 라운드', 'num', 4, 60, ['kw.이야기의 절정']],
    ['판의 흐름', 'CLIMAX_ROUND', '절정이 시작되는 라운드', 'num', 2, 60, ['kw.이야기의 절정']],
    ['판의 흐름', 'CLIMAX_STEP', '절정: 라운드마다 피해 증가', 'pct', 0, 2, ['kw.이야기의 절정']],
    ['판의 흐름', 'AUTHOR_SPEED', '작가 속도', 'num', 20, 250],
    ['판의 흐름', 'HAND_START', '시작 손패', 'num', 0, 8],
    ['판의 흐름', 'HAND_MAX', '손패 최대', 'num', 3, 10],
    ['잉크·증원', 'INK_START', '시작 잉크', 'num', 0, 10],
    ['잉크·증원', 'INK_MAX', '잉크 최대', 'num', 1, 8, ['kw.잉크']],
    ['잉크·증원', 'INK_TURN', '작가 차례마다 얻는 잉크', 'num', 0, 5],
    ['잉크·증원', 'INK_BASIC', '기본기로 얻는 잉크', 'num', 0, 5],
    ['잉크·증원', 'LAST_ONE_INK', '홀로 남았을 때 추가 잉크', 'num', 0, 5],
    ['잉크·증원', 'SUMMON_COST.common.0', '일반 증원 최소 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.common.1', '일반 증원 최대 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.rare.0', '희귀 증원 최소 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.rare.1', '희귀 증원 최대 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.epic.0', '영웅 증원 최소 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.epic.1', '영웅 증원 최대 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.legend.0', '전설 증원 최소 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.legend.1', '전설 증원 최대 비용', 'num', 0, 9],
    ['잉크·증원', 'SUMMON_COST.myth.0', '신화 증원 일반 잉크', 'num', 0, 9],
    ['잉크·증원', 'MYTH_INK', '신화 증원 특수 잉크', 'num', 1, 9],
    ['잉크·증원', 'LEGEND_RARE', '전설과 함께 둘 수 있는 희귀 수', 'num', 0, 3, ['kw.전설 인물', 'kw.희귀']],
    ['잉크·증원', 'REVIVE_HP', '되살아날 때 체력', 'pct', 0.01, 1, ['sp.revive', 'necromancer.ult']],
    ['잉크·증원', 'EXECUTE_HP', '처형 기준 체력', 'num', 1, 200, ['sp.execute']],
    ['궁극기 게이지', 'ULT_MAX', '게이지 최대', 'num', 20, 300],
    ['궁극기 게이지', 'ULT_BASIC', '기본기로 참', 'num', 0, 200],
    ['궁극기 게이지', 'ULT_SKILL', '전투 스킬로 참', 'num', 0, 200],
    ['궁극기 게이지', 'ULT_HIT', '맞을 때 참', 'num', 0, 200],
    ['궁극기 게이지', 'VOLLEY_MUL', '광역 궁극기 빈칸 몫 피해', 'pct', 0, 3],
    ['치명타', 'CRIT_RATE', '기본 치명타 확률', 'pct', 0, 1, ['kw.치명타']],
    ['치명타', 'CRIT_DMG', '기본 치명타 피해', 'pct', 0, 5, ['kw.치명타']],
    [
      '치명타',
      'FOCUS_RATE',
      '집중: 치명타 확률',
      'pct',
      0,
      1,
      ['kw.집중', 'scribe.ult', 'strategist.skill', 'strategist.ult', 'astrologer.ult', 'sp.keeneye'],
    ],
    ['치명타', 'FERVOR_DMG', '기세: 치명타 피해', 'pct', 0, 5, ['kw.기세', 'strategist.skill', 'strategist.ult']],
    ['약점 격파', 'BREAK_CUT', '약점 공격 한 번이 깎는 실드', 'num', 0, 100, ['kw.실드', 'blacksmith.skill']],
    ['약점 격파', 'AOE_CUT', '광역 공격이 실드를 깎는 비율', 'pct', 0, 2],
    ['약점 격파', 'BREAK_MUL', '격파 피해', 'pct', 0, 10, ['kw.약점 격파']],
    ['약점 격파', 'BREAK_VULN', '다운 중 받는 피해', 'mul', 1, 5, ['kw.다운']],
    ['약점 격파', 'DOWN_REF', '한 차례 통째로 밀리는 실드', 'num', 10, 200],
    ['약점 격파', 'DOWN_MIN', '다운 때 최소로 밀리는 정도', 'pct', 0, 2],
    ['약점 격파', 'VIG_MAX', '경계 최대 횟수', 'cnt', 0, 3, ['kw.경계']],
    ['상태 효과', 'MARK_UP', '표식: 받는 피해', 'pct', 0, 5, ['kw.표식']],
    ['상태 효과', 'EXPOSE_UP', '약점 노출: 받는 피해', 'more', 0, 5, ['kw.약점 노출', 'sp.expose']],
    ['상태 효과', 'CORRODE_UP', '부식: 받는 피해', 'pct', 0, 5, ['kw.부식', 'alchemist.basic', 'alchemist.ult']],
    ['상태 효과', 'BOUNTY_UP', '현상금: 받는 피해', 'more', 0, 5, ['kw.현상금']],
    ['상태 효과', 'EMPOWER', '강화: 공격력', 'num', 0, 50, ['kw.강화', 'alchemist.skill', 'bard.skill', 'bard.ult', 'spiritcaller.skill', 'sp.whet']],
    ['상태 효과', 'WEAKEN', '약화: 공격력 감소', 'num', 0, 50, ['kw.약화', 'sp.weaken']],
    ['상태 효과', 'WARCRY', '함성: 다음 공격 피해', 'num', 0, 100, ['kw.함성', 'bard.skill', 'bard.ult', 'sp.warcry']],
    ['상태 효과', 'HASTE', '신속: 속도', 'num', 0, 200, ['kw.신속', 'hussar.skill', 'sp.swift']],
    ['상태 효과', 'ATKUP', '공격력 증가', 'pct', 0, 5, ['kw.공격력 증가', 'marshal.ult', 'astrologer.ult']],
    ['상태 효과', 'BRKUP', '격파 강화: 속성 약점 격파', 'pct', 0, 5, ['miko.skill']],
    ['상태 효과', 'BRKDMG', '격파 강화: 약점 격파 피해', 'pct', 0, 5, ['miko.skill']],
    ['상태 효과', 'PIERCE', '방어 무시', 'pct', 0, 1, ['miko.ult', 'marshal.ult', 'chrono.skill']],
    ['상태 효과', 'GUARD_DEF', '방패 들기: 방어율', 'pct', 0, 0.9, ['kw.방패', 'knight.skill']],
    ['상태 효과', 'BURN_DMG', '화상 피해', 'num', 0, 100, ['kw.화상']],
    ['상태 효과', 'FROST_MAX', '빙결까지 서리', 'cnt', 2, 10, ['kw.서리']],
    ['상태 효과', 'XWEAK', '약점 각인 지속', 'act', 1, 9, ['kw.약점 각인']],
    ['인물 특성', 'REFLECT', '수도승 반탄: 막고 되돌림', 'pct', 0, 1],
    ['인물 특성', 'COUNTER', '결투가 반격 피해', 'pct', 0, 5, ['duelist.trait']],
    ['인물 특성', 'VOW_COUNTER', '결투가 맞받아치기 중 반격', 'pct', 0, 5, ['duelist.ult', 'kw.맞받아치기']],
    ['인물 특성', 'VOW_CUT', '결투가 맞받아치기: 받는 피해 감소', 'pct', 0, 0.9, ['duelist.ult', 'kw.맞받아치기']],
    ['인물 특성', 'FU_MUL.inferno', '카엘 역린 추가 공격 피해', 'pct', 0, 5, ['kael.trait']],
    ['인물 특성', 'FU_MUL.proof', '아르키메데스 원뿔 피해', 'pct', 0, 3, ['archimedes.trait']],
  ['인물 특성', 'FU_MUL.coins', '의적 전리품 추가 공격 피해', 'pct', 0, 5, ['cutpurse.trait']],
    ['인물 특성', 'FU_MUL.combo', '검무사 연무 피해', 'pct', 0, 5, ['bladedancer.trait']],
    ['인물 특성', 'FU_MUL.thirst', '흡혈귀 피의 갈증 피해', 'pct', 0, 5, ['vampire.trait']],
    ['인물 특성', 'THIRST_MAX', '흡혈귀 갈증 칸', 'cnt', 2, 9, ['vampire.trait', 'kw.피의 갈증']],
    ['인물 특성', 'FU_MUL.salvo', '투석병 일제 포격 피해', 'pct', 0, 5, ['catapult.trait']],
    ['인물 특성', 'SALVO_MAX', '투석병 포탄 칸', 'cnt', 1, 6, ['catapult.trait', 'kw.포탄']],
    ['인물 특성', 'FLAG_ULT', '깃발 기수: 맞을 때 궁극기', 'num', 0, 100, ['bannerman.trait']],
    ['인물 특성', 'GALLOP_STEP', '돌격 기병 질주: 속도 10마다', 'pct', 0, 1, ['cavalry.trait', 'kw.질주']],
    ['인물 특성', 'GALLOP_MAX', '돌격 기병 질주: 최대', 'pct', 0, 5, ['cavalry.trait', 'kw.질주']],
    ['인물 특성', 'PURSUIT_GAP', '경기병 추격: 필요한 속도 차이', 'num', 0, 100, ['hussar.trait', 'kw.추격']],
    ['인물 특성', 'PURSUIT_MUL', '경기병 추격 피해', 'pct', 0, 5, ['hussar.trait', 'kw.추격']],
    ['인물 특성', 'FLIP_MUL', '곡예사 공중제비: 다음 공격', 'mul', 1, 5, ['acrobat.trait', 'kw.공중제비']],
    ['인물 특성', 'SUPER_PER', '대장장이 초격파: 실드 10당', 'pct', 0, 5, ['blacksmith.trait', 'kw.초격파']],
    ['인물 특성', 'CHAIN_BASE', '닌자 재행동 게이지', 'cnt', 0, 5, ['kw.재행동']],
    ['인물 특성', 'MERIT_MAX', '지휘관 군공 칸', 'cnt', 2, 6, ['kw.군공']],
    ['인물 특성', 'ASTRO_MAX', '점성술사 별 최대', 'num', 1, 9, ['kw.별의 가호']],
    ['인물 특성', 'ASTRO_RATE', '점성술사 별 1개당 치명타 확률', 'pct', 0, 1, ['kw.별의 가호']],
    ['인물 특성', 'ASTRO_DMG', '점성술사 별 1개당 치명타 피해', 'pct', 0, 3, ['kw.별의 가호']],
    ['인물 특성', 'LINK_SHARE', '인형술사 운명의 실: 나눠 받는 피해', 'pct', 0, 2, ['puppeteer.skill', 'kw.운명의 실']],
    ['인물 특성', 'SOUL_MAX', '사령술사 영혼 최대', 'num', 3, 7, ['necromancer.trait', 'kw.영혼']],
    ['인물 특성', 'MANA_MAX', '마검사 마력 최대', 'num', 1, 8, ['spellblade.trait', 'kw.마력']],
    ['인물 특성', 'GAMBLE_P', '도박사 앞면 확률', 'pct', 0, 1, ['gambler.trait', 'kw.행운 카드']],
    ['인물 특성', 'LUCK_MAX', '도박사 잭팟까지 행운 카드', 'cnt', 2, 7, ['gambler.trait', 'kw.행운 카드', 'kw.잭팟']],
    ['인물 특성', 'JACKPOT.0', '도박사 잭팟: 그 적', 'pct', 0, 10, ['gambler.trait', 'kw.잭팟']],
    ['인물 특성', 'JACKPOT.1', '도박사 잭팟: 다른 적 모두', 'pct', 0, 10, ['gambler.trait', 'kw.잭팟']],
    ['인물 특성', 'OMEN_PTS.1', '예언가 기본기 예언 적중 시 점괘', 'cnt', 0, 9, ['prophet.basic']],
    ['인물 특성', 'OMEN_PTS.2', '예언가 스킬 예언 적중 시 점괘', 'cnt', 0, 9, ['prophet.skill']],
    ['인물 특성', 'OMEN_PTS.3', '예언가 궁극기 예언 적중 시 점괘', 'cnt', 0, 9, ['prophet.ult']],
    ['인물 특성', 'OMEN_MUL.1', '예언가 적중: 기본기', 'pct', 0, 10, ['prophet.basic']],
    ['인물 특성', 'OMEN_MUL.2', '예언가 적중: 전투 스킬', 'pct', 0, 10, ['prophet.skill']],
    ['인물 특성', 'OMEN_MUL.3', '예언가 적중: 궁극기', 'pct', 0, 10, ['prophet.ult']],
    ['인물 특성', 'SHARE_RATE', '성배 기사: 대신 받는 비율', 'pct', 0, 1, ['grail.skill', 'kw.고통 분담']],
    ['인물 특성', 'SHARE_CUT', '성배 기사: 대신 받는 피해 감소', 'pct', 0, 1],
    ['인물 특성', 'ARM_ATK', '투신 1번째 팔: 공격력', 'pct', 0, 3, ['asura.trait']],
    ['인물 특성', 'ARM_LEECH', '투신 2번째 팔: 흡혈', 'pct', 0, 3, ['asura.trait']],
    ['인물 특성', 'ARM_SPD', '투신 3번째 팔: 속도', 'num', 0, 150, ['asura.trait']],
    ['인물 특성', 'PETAL_ACT', '검성: 한 행동에 얻는 꽃잎 최대', 'cnt', 0, 6, ['bladesaint.trait', 'kw.꽃잎']],
    ['인물 특성', 'FEAR_MAX', '무사시 즉사까지 두려움', 'num', 1, 9, ['musashi.ult', 'kw.두려움']],
    ['인물 특성', 'GRAV_MAX', '뉴턴: 중력 최대', 'num', 1, 9, ['kw.중력']],
    ['인물 특성', 'EVO_STEP', '다윈: 한 단계 진화하는 적응', 'num', 1, 9, ['darwin.skill', 'kw.진화']],
    ['인물 특성', 'EVO_CUT', '다윈: 적응 하나당 받는 피해 감소', 'pct', 0, 1, ['darwin.trait']],
    ['인물 특성', 'EVO_MAX', '다윈: 궁극기가 세는 적응 최대', 'num', 1, 40, ['darwin.ult']],
    ['인물 특성', 'BRUSH_MAX', '고흐 특성: 발동까지 행동 수', 'num', 1, 9, ['gogh.trait']],
    ['인물 특성', 'PAINT_POP', '고흐: 두 색이 터지는 피해', 'pct', 0, 5, ['gogh.trait', 'kw.물감']],
    ['인물 특성', 'KARMA_MAX', '석가모니: 업보 최대', 'num', 1, 9, ['shakyamuni.trait','shakyamuni.ult']],
    ['인물 특성', 'KARMA_RATE', '석가모니: 업보가 되돌려 주는 비율', 'pct', 0, 3, ['shakyamuni.trait']],
    ['인물 특성', 'KARMA_FADE', '석가모니: 깨울 때마다 약해지는 비율', 'pct', 0, 1, []],
    ['인물 특성', 'KARMA_MIN', '석가모니: 업보의 최소 비율', 'pct', 0, 1, ['shakyamuni.basic']],
    ['인물 특성', 'CALM', '예수 잠잠하라: 다음 공격 피해 감소', 'pct', 0, 1, ['jesus.basic']],
    ['인물 특성', 'ATONE', '예수 대속: 대신 받는 비율', 'pct', 0, 1, ['jesus.skill', 'kw.대속']],
    ['인물 특성', 'ATONE_HEAL', '예수 대속: 다른 아군 회복 비율', 'pct', 0, 2, ['jesus.skill']],
    ['인물 특성', 'TOMB_HEAL', '예수 첫째 날 회복', 'pct', 0, 1, ['jesus.trait']],
    ['인물 특성', 'TOMB_SHIELD', '예수 둘째 날 방어막', 'pct', 0, 2, ['jesus.trait']],
    ['인물 특성', 'RISEN_ATK', '예수: 부활한 뒤 공격력 증가', 'pct', 0, 3, ['jesus.trait']],
    ['인물 특성', 'SHOULDER', '천공의 아틀라스: 대신 받는 비율', 'pct', 0, 1, ['celestial.skill']],
    ['인물 특성', 'SHOULDER_CUT', '천공의 아틀라스: 대신 받는 피해 감소', 'pct', 0, 1, ['celestial.skill']],
    ['인물 특성', 'INSIGHT_MAX', '아르키메데스 깨달음 최대', 'num', 1, 18, ['archimedes.trait']],
    ['인물 특성', 'LOAD_MAX', '천공의 아틀라스 하중 최대', 'num', 1, 30, ['celestial.trait','celestial.ult','kw.하중']],
    ['인물 특성', 'LOAD_HP', '천공의 아틀라스: 하중 하나가 쌓이는 피해', 'pct', 0.02, 1, ['celestial.trait', 'kw.하중']],
    ['인물 특성', 'LOAD_STEP', '천공의 아틀라스 반동 및 강화 간격', 'cnt', 1, 10, ['celestial.trait']],
    ['인물 특성', 'LOAD_DEF', '천공의 아틀라스: 1·2단계 방어율 증가', 'pct', 0, 3, ['celestial.trait']],
    ['인물 특성', 'LOAD_ATK', '천공의 아틀라스: 2단계 공격력 증가', 'pct', 0, 3, ['celestial.trait']],
    ['인물 특성', 'LOAD_CUT', '천공의 아틀라스: 3단계 피해 감소', 'pct', 0, 0.9, ['celestial.trait']],
    ['인물 특성', 'FU_MUL.rebound', '천공의 아틀라스: 반동 피해', 'pct', 0, 5, ['celestial.trait']],
    ['인물 특성', 'SKYFALL', '천공의 아틀라스: 쓰러질 때 피해', 'pct', 0, 10, ['celestial.trait']],
    ['인물 특성', 'FU_MUL.gravity', '뉴턴 특성: 중력장을 펼칠 때 피해', 'pct', 0, 5, ['newton.trait']],
    ['인물 특성', 'PITCH_MUL', '모차르트 절대음감 피해', 'pct', 0, 5, ['mozart.trait']],
    ['인물 특성', 'FORTE_RATE', '모차르트 강한 음 확률 (음표마다)', 'pct', 0, 1, ['mozart.trait', 'kw.강한 음']],
    ['인물 특성', 'FORTE_MUL', '모차르트 강한 음 추가 피해', 'pct', 0, 5, ['mozart.trait', 'kw.강한 음']],
    ['인물 특성', 'ODDS_DEF', '이순신: 열세 하나당 방어율', 'pct', 0, 0.3, ['yisunsin.trait']],
    ['인물 특성', 'ODDS_RES', '이순신: 열세 하나당 효과 저항', 'pct', 0, 0.5, ['yisunsin.trait']],
    ['인물 특성', 'RESOLVE_MAX', '이순신: 결의 최대', 'cnt', 1, 9, ['kw.결의']],
    ['인물 특성', 'ADAPT_CUT', '이순신 적응: 되풀이마다 덜 맞는 비율', 'pct', 0, 0.5, ['kw.적응']],
    ['인물 특성', 'ADAPT_MAX', '이순신 적응: 최대', 'pct', 0, 0.9, ['kw.적응']],
    ['인물 특성', 'BOLT_MUL', '뇌신 번개 구슬 피해', 'pct', 0, 5, ['stormgod.trait']],
    ['인물 특성', 'BOLT_STEP', '뇌신 구슬이 겹칠 때마다', 'pct', 0, 3, ['stormgod.trait']],
    ['필드·폭탄', 'FIELD.STORM_P', '낙뢰 확률', 'pct', 0, 1, ['field.storm', 'kw.낙뢰', 'sp.fieldStorm']],
    ['필드·폭탄', 'FIELD.STORM_DMG', '낙뢰 피해', 'num', 0, 100, ['field.storm', 'kw.낙뢰', 'sp.fieldStorm']],
    ['필드·폭탄', 'FIELD.BLAZE_DMG', '불길 피해', 'num', 0, 100, ['field.blaze', 'kw.불길', 'sp.fieldBlaze']],
    ['필드·폭탄', 'FIELD.FOREST_HEAL', '숲 회복', 'num', 0, 100, ['field.forest', 'kw.숲', 'sp.fieldForest']],
    ['필드·폭탄', 'FIELD.CHILL_DMG', '눈보라 피해', 'num', 0, 100, ['field.blizzard', 'kw.눈보라', 'sp.fieldBlizzard']],
    ['필드·폭탄', 'FIELD.MOON_CRIT', '핏빛 달: 치명타 확률', 'pct', 0, 1, ['field.moon', 'kw.핏빛 달', 'sp.fieldMoon']],
    ['필드·폭탄', 'FIELD.MOON_CDMG', '핏빛 달: 치명타 피해', 'pct', 0, 5, ['field.moon', 'kw.핏빛 달', 'sp.fieldMoon']],
    ['필드·폭탄', 'FIELD.GRAV_ROUNDS', '중력장: 지속 라운드', 'cnt', 1, 20, ['newton.trait']],
    ['필드·폭탄', 'FIELD.GRAV_FALL', '중력장: 처박히는 피해', 'mul', 1, 5, ['field.gravity', 'kw.중력장']],
    ['필드·폭탄', 'BOMB_DMG', '시한폭탄 피해', 'num', 0, 200, ['sp.bomb']],
    ['필드·폭탄', 'BOMB_NEAR', '시한폭탄 상하좌우 한 칸 피해', 'num', 0, 200, ['sp.bomb']],
  ];
  const GAUGE_ULT = c => !OWN_ULT[c.trait] && !c.summon; // 보통 궁극기 게이지를 쓰는 인물

  /** 설명 글 자리: 이름 → [담긴 객체, 속성] */
  const TEXTS = {};
  /** 바꿀 수 있는 수치 목록. def: 게임 파일에 적힌 값, base: 값이 비어 있을 때 쓰이는 공통 규칙 값 */
  const BALANCE = (() => {
    const L = [],
      add = (path, o, k, label, f, min, max, more) => {
        if (typeof o[k] === 'number' || f === 'el' || (more && more.base != null))
          L.push(Object.assign({ path, o, k, label, f, min, max, def: o[k], text: [] }, more));
      };
    const whole = f => f !== 'pct' && f !== 'mul' && f !== 'more';
    const addFx = (fx, path, sec, text) =>
      fx.forEach((f, i) => {
        if (f[0] === 'gift' && f[2] !== 'horn') {
          const names = {oath:'맹세',rush:'가속',hour:'전체 가속',delayClock:'적 감속',tardy:'시계 감속'};
          return add(path+'.'+i+'.3',f,3,names[f[2]]+' 지속','act',1,12,{sec,text,whole:true});
        }
        if (f[0] === 'status' && f[2] === 'dull') return add(path+'.'+i+'.3', f, 3, STATUS_NAME.dull, 'act', 1, 12, {sec,text,whole:true,say:n=>[n+'번']});
        if (f[0] === 'status' && STATUS_NAME[f[2]]) return add(`${path}.${i}.3`, f, 3, STATUS_NAME[f[2]], 'act', 1, 12, { sec, text, whole: true });
        if (f[0] === 'sunCost' && !f[1]) return; // 0은 남은 체력을 모두 쓴다는 뜻
        for (const [k, name, kind, min, max] of FX_ARGS[f[0]] || [])
          add(`${path}.${i}.${k}`, f, k, (f[0] === 'dmg' && k === 2 && f[1] !== 'T' ? SEL_NAME[f[1]] + ' ' : '') + name, kind, min, max, {
            sec,
            text,
            whole: whole(kind),
          });
      });
    for (const c of CHARS) {
      const P = 'c.' + c.id,
        sec = '능력치',
        who = KEYWORDS[c.name] && c.auto ? ['kw.' + c.name] : c.id === 'dummy' ? ['sp.scarecrow'] : [];
      add(P + '.hp', c, 'hp', '체력', c.summon ? 'num' : 'hp', 1, 400, { sec, text: who, whole: true });
      if (!c.passive) {
        add(P + '.atk', c, 'atk', '공격력', 'num', 0, 100, { sec, text: who });
        add(P + '.spd', c, 'spd', '속도', 'num', 10, 300, { sec, whole: true });
      }
      add(P + '.def', c, 'def', '방어율', 'pct', 0, 0.9, { sec });
      if (c.el) {
        add(P + '.el', c, 'el', '속성', 'el', 0, 0, { sec });
        add(P + '.tough', c, 'tough', '실드', 'num', 0, 200, { sec, whole: true });
      }
      if (!c.summon) add(P + '.vig', c, 'vig', '경계', 'pct', 0, 0.33, { sec });
      if (GAUGE_ULT(c))
        add(P + '.ultMax', c, 'ultMax', '궁극기 게이지 최대', 'num', 10, 300, {
          sec,
          whole: true,
          text: c.ultMax ? [c.id + '.trait'] : [],
          base: () => RULES.ULT_MAX,
        });
      else if (c.trait === 'petal')
        add(P + '.ultMax', c, 'ultMax', '필요한 꽃잎', 'cnt', 3, 20, { sec, whole: true, text: [c.id + '.trait', 'kw.꽃잎'] });
      for (const k in CHAR_ARGS) if (c[k]) add(`${P}.${k}`, c, k, ...CHAR_ARGS[k], { sec, text: [c.id + '.trait'] });
      if (c.traitText) TEXTS[c.id + '.trait'] = [c, 'traitText'];
      const skill = (d, at, title, kind) => {
        if (!d || d.text === '없음') return;
        const key = `${c.id}.${at}`,
          p = `${P}.${at}`,
          sec2 = `${title} 「${d.name}」`;
        TEXTS[key] = [d, 'text'];
        addFx(d.fx, p + '.fx', sec2, [key]);
        for (const k in DEF_ARGS) if (d[k]) add(`${p}.${k}`, d, k, ...DEF_ARGS[k], { sec: sec2, text: [key] });
        if (kind === 'skill' && !d.omen && !d.reveal)
          add(p + '.ink', d, 'ink', '쓰는 잉크', 'num', 0, 8, { sec: sec2, whole: true, text: [key], base: () => 1, say: v => ['잉크 ' + v] });
        if ((kind === 'basic' || kind === 'skill') && GAUGE_ULT(c) && !c.auto)
          add(p + '.ultGain', d, 'ultGain', '차는 궁극기 게이지', 'num', 0, 300, {
            sec: sec2,
            whole: true,
            base: () => (kind === 'basic' ? RULES.ULT_BASIC : RULES.ULT_SKILL),
          });
      };
      if (c.basics) {
        TEXTS[c.id + '.basic'] = [c.basic, 'text'];
        c.basics.forEach((d, i) => skill(d, 'basics.' + i, `기본기 ${i}단`, 'basic'));
      } else skill(c.basic, 'basic', '기본기', 'basic');
      if (c.stages) c.stages.forEach((d, i) => skill(d, 'stages.' + i, `진화 ${i}단`, 'skill'));
      skill(c.skill, 'skill', '전투 스킬', 'skill');
      skill(c.iceBasic,'iceBasic','얼음 기본기','basic');
      skill(c.iceSkill,'iceSkill','얼음 스킬','skill');
      for (const [id, part, key, value, label, f, min, max, say] of special) {
        if (id !== c.id) continue;
        const main = part==='trait', obj = main ? c : c[part];
        const text = [id+'.'+part];
        if (key==='enemySlow'||key==='conductPower') text.push(id+'.ult');
        if (key==='crown') text.push('whiteknight.trait','kw.하얀 기사');
        if (key==='march') text.push('pawn.trait','kw.카드 병정');
        if (key==='dirgeHit') text.push('kw.점화');
        const title = {basic:'기본기',skill:'전투 스킬',ult:'궁극기'}[part];
        add(P+'.'+(main?'':part+'.')+key,obj,key,label,f,min,max,
          {sec:main?'특성':title+' 「'+obj.name+'」',text,whole:whole(f),say});
      }
      skill(c.skill2, 'skill2', c.id==='leviathan'?'포식 중':'장전 후', 'skill');
      skill(c.ult, 'ult', '궁극기');
      skill(c.ult2, 'ult2', '영혼이 모자랄 때');
      if(c.rounds)for(let j=1;j<=3;j++)skill(c.rounds[j],'rounds.'+j,'탄환','');
      if(c.acts)for(let j=1;j<=3;j++)skill(c.acts[j],'acts.'+j,'결말','');
      if(c.recall)skill(c.recall,'recall','검을 모두 쓴 후','basic');
      if(c.forms)for(let i=1;i<c.forms.length;i++){
        const form=c.forms[i],at=P+'.forms.'+i,name=i===1?'화염 기사':'불사조',more={sec:name+' 능력치',text:[c.id+'.trait']};
        add(at+'.hp',form,'hp','체력','hp',1,400,{...more,whole:true});add(at+'.atk',form,'atk','공격력','num',0,100,more);add(at+'.spd',form,'spd','속도','num',10,300,{...more,whole:true});
        for(const key of ['basic','skill','ult'])skill(form[key],'forms.'+i+'.'+key,name,key);
      }
      if (c.awakened) for (const k in c.awakened) skill(c.awakened[k], 'awakened.' + k, '변신 후 ' + { basic: '기본기', skill: '전투 스킬', ult: '궁극기' }[k], k);
      if (c.reveal) for (const k in c.reveal) skill(c.reveal[k], 'reveal.' + k, '점괘 3개 ·', '');
      if (c.blossom)
        c.blossom.forEach((w, i) => {
          add(`${P}.blossom.${i}.0`, w, 0, `${i + 1}번째 베기 피해`, 'pct', 0, 10, { sec: `궁극기 「${c.ult.name}」` });
          add(`${P}.blossom.${i}.1`, w, 1, `${i + 1}번째 베기: 꽃 표식 1개당`, 'pct', 0, 5, { sec: `궁극기 「${c.ult.name}」` });
        });
    }
    for (const sp of SPELLS) {
      const key = 'sp.' + sp.id;
      TEXTS[key] = [sp, 'text'];
      add(`s.${sp.id}.cost`, sp, 'cost', '비용', 'num', 0, 10, { whole: true });
      addFx(sp.fx, `s.${sp.id}.fx`, '', [key]);
    }
    for (const k in KEYWORDS) TEXTS['kw.' + k] = [KEYWORDS, k];
    for (const k in FIELDS) TEXTS['field.' + k] = [FIELDS[k], 'text'];
    for (const [sec, at, label, f, min, max, text] of RULE_ARGS) {
      const p = at.split('.'),
        k = p.pop(),
        o = p.reduce((x, y) => x[y], RULES);
      add('r.' + at, o, k, label, f, min, max, { sec, text: text || [], whole: whole(f) });
    }
    for (const el in WEAK) [0, 1].forEach(i => add(`w.${el}.${i}`, WEAK[el], i, `${EL_NAME[el]}의 약점 ${i + 1}`, 'el', 0, 0, {}));
    for (const st of ADV_STAGES) {
      add(`a.${st.id}.hp`, st, 'hp', '적 체력 배수', 'mul', 0.1, 5, { base: () => 1 });
      add(`a.${st.id}.level`, st, 'level', 'AI 수준', 'num', 1, AI_LEVELS.length - 1, { whole: true });
    }
    // 다른 기술 글에 함께 적힌 수치 (변신·결말·탄환의 피해)
    for (const b of L) for (const [at, key] of [['c.kael.awakened.', 'kael.ult'], ['c.phoenix.forms.1.ult.', 'phoenix.ult'], ['c.phoenix.forms.2.ult.', 'phoenix.ult'], ['c.faust.acts.', 'faust.trait'], ['c.billy.rounds.', 'billy.basic']])
      if (b.path.startsWith(at) && b.path.includes('.fx.')) b.text.push(key);
    for(const b of L){
      if (b.path==='c.cutpurse.skill.fx.0.2') b.say=v=>['최대 '+v+'개'];
      if (b.path==='c.orthros.ult.fx.0.3') b.say=v=>[v+'회'];
      if (b.path.startsWith('r.OMEN_PTS.')) b.say=v=>['점괘 +'+v];
      if (b.path==='r.FU_MUL.proof') b.say=v=>['원뿔 '+asPct(v)];
      if (b.path==='c.archimedes.buoyancy') b.say=v=>['체력의 '+asPct(v)];
      if (b.path==='c.engineer.ult.fx.0.2') b.say=v=>['아군 '+v+'기'];
      if (b.path==='c.druid.skill.fx.0.2' || b.path==='c.alice.skill.fx.0.2') b.say=v=>['최대 '+v+'명'];
      if (b.path==='r.INSIGHT_MAX') b.say=v=>['최대 '+v];
      if (b.path==='r.LOAD_STEP') b.say=v=>['하중 '+v+'마다'];
      if (b.path==='r.SUMMON_COST.myth.0') { b.text.push('kw.신화'); b.say=v=>['일반 잉크 '+v+'개']; }
      if (b.path==='r.MYTH_INK') { b.text.push('kw.신화'); b.say=v=>['특수 잉크 '+v+'개다']; }
      if (b.path==='r.LEGEND_RARE') b.say=v=>['희귀는 '+v+'명','편성에는 '+v+'명'];
    }
    for (const b of L) b.say0 = b.f === 'el' ? [] : (b.say || SAY[b.f])(b.def != null ? b.def : b.base());
    return L;
  })();
  const BALANCE_AT = new Map(BALANCE.map(b => [b.path, b])),
    BALANCE_IN = {},
    TEXT0 = {},
    CAP0 = Object.assign({}, STATUS_CAP);
  for (const k in TEXTS) {
    TEXT0[k] = TEXTS[k][0][TEXTS[k][1]];
    BALANCE_IN[k] = BALANCE.filter(b => b.text.includes(k));
  }

  /** 쓸 수 있는 값으로 다듬는다. 쓸 수 없으면 undefined */
  function balanceValue(b, v) {
    if (b.f === 'el') return WEAK[v] ? v : undefined;
    if (typeof v !== 'number' || !isFinite(v)) return undefined;
    if (b.whole && b.f !== 'hp') v = Math.round(v);
    return Math.min(b.max, Math.max(b.min, Math.round(v * 1e6) / 1e6));
  }
  /** 설명 글 속의 숫자를 지금 수치로 바꾼다. 같은 숫자가 여럿이면 적힌 순서대로 짝짓고, 하나로 묶어 적혀 있으면 「75%·80%」처럼 나눠 적는다 */
  function balanceText(key, str) {
    const groups = new Map(),
      cuts = [];
    for (const b of BALANCE_IN[key] || []) {
      const now = (b.say || SAY[b.f])(b.o[b.k] != null ? b.o[b.k] : b.base());
      const i = b.say0.findIndex(t => hits(str, t).length);
      if (i < 0) continue;
      const g = groups.get(b.say0[i]) || [];
      g.push(now[i]);
      groups.set(b.say0[i], g);
    }
    [...groups]
      .sort((a, b) => b[0].length - a[0].length)
      .forEach(([old, now]) => {
        // 긴 꼴(3행동)부터 자리를 잡아 짧은 꼴(3)과 겹치지 않게 한다
        const at = hits(str, old).filter(i => !cuts.some(([j, n]) => i < j + n && j < i + old.length));
        if (!at.length) return;
        if (at.length >= now.length) now.forEach((t, i) => cuts.push([at[i], old.length, t]));
        else cuts.push([at[0], old.length, [...new Set(now)].join('·')]);
      });
    return cuts.sort((a, b) => b[0] - a[0]).reduce((s, [i, n, t]) => s.slice(0, i) + t + josa(t, s.slice(i + n)), str);
  }
  /** 숫자 바로 뒤의 조사를 읽는 소리에 맞춘다 (6을 · 9를) */
  function josa(num, rest) {
    if (!/\d$/.test(num)) return rest;
    const b = /[013678]$/.test(num);
    return rest.replace(/^(을|를|이|가)(?=\s)/, j => (j === '을' || j === '를' ? (b ? '을' : '를') : b ? '이' : '가'));
  }
  function hits(str, token) {
    const out = [],
      re = new RegExp('(?<![\\d.])' + token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/\d$/.test(token) ? '(?![.]?\\d|%|명|번째|배|단)' : ''), 'g');
    for (let m; (m = re.exec(str)); ) out.push(m.index);
    return out;
  }
  /** 덮어쓰기 값을 적용한다 (없으면 게임 파일의 값으로 되돌림). 모르는 경로·이상한 값은 무시하고, 실제로 적용한 것만 돌려준다 */
  function applyBalance(patch) {
    const on = {},
      words = {};
    for (const b of BALANCE)
      if (b.def === undefined) delete b.o[b.k];
      else b.o[b.k] = b.def;
    for (const path in patch || {}) {
      if (path.startsWith('x.')) {
        const k = path.slice(2),
          t = patch[path];
        if (TEXTS[k] && typeof t === 'string' && t.trim()) on[path] = words[k] = t.replace(/[<>&]/g, '').slice(0, 400);
        continue;
      }
      const b = BALANCE_AT.get(path),
        v = b && balanceValue(b, patch[path]);
      if (v !== undefined && b) on[path] = b.o[b.k] = v;
    }
    Object.assign(STATUS_CAP, CAP0, { dirge: CHAR.mortis.dirgeCap, fear: RULES.FEAR_MAX, grav: RULES.GRAV_MAX }); // 지속을 늘렸으면 그 효과의 상한도 함께 올린다
    const cap = fx =>
      fx.forEach(f => {
        if (f[0] === 'status' && f[2] !== 'dirge' && STATUS_CAP[f[2]]) STATUS_CAP[f[2]] = Math.max(STATUS_CAP[f[2]], f[3]);
      });
    for (const c of CHARS) for (const d of [c.basic, c.skill, c.skill2, c.ult]) if (d) cap(d.fx);
    for (const sp of SPELLS) cap(sp.fx);
    STATUS_CAP.atkup = Math.max(STATUS_CAP.atkup,CHAR.conductor.skill.conductTurns);
    if (!('c.conductor.skill.conductPower' in on)) CHAR.conductor.skill.conductPower=RULES.ATKUP;
    for (const k in TEXTS) TEXTS[k][0][TEXTS[k][1]] = words[k] || balanceText(k, TEXT0[k]);
    // 게시본에 남아 있는 반탄의 이전 설명만 정정한다.
    if (words['monk.trait']==='원거리 공격은 피해를 80%만 받고, 막은 만큼 되돌려 줌' || !words['monk.trait'])
      CHAR.monk.traitText='원거리 공격 피해의 '+asPct(RULES.REFLECT)+'를 막고, 막은 만큼 되돌려 줌';
    for (const k in MIMIC_DEF) delete MIMIC_DEF[k];
    return on;
  }

  /* 화면 쪽에서 쓰는 것만 내보낸다 */
  const API = {
    RULES,
    SUPPER_BEATS,
    CHARS,
    SPELLS,
    CHAR,
    SPELL,
    ultMaxOf,
    EL_NAME,
    WEAK,
    unitWeakTo,elementOf,
    usesPip,
    neighbors, occupant, cellsOf, widePlaces, hugeCells, hugeRoom, QUAKES,
    isHidden,
    BASE_DECK,
    BASE_SPELLS,
    KEYWORDS,
    isRanged,
    buildTeam,
    randomTeam,
    FIELDS,
    STAGE_FIELD,
    fogPick,
    playInfo,
    ghostOf,
    ARM_MAX,
    oracleFull,
    validLayout,
    layoutKey,
    newGame,
    advance,
    act,
    legalActions,
    cartridge,fullCylinder,reserved,endings,writeEnding,
    unitActionAvailability,
    skillDef,
    evoStage,
    cardCost,
    summonCost,
    inkCost,
    cardTargets,
    testimony,
    cardInfo,
    predictTimeline,
    barOf,
    oddsOf,
    oddsDef,
    oddsRes,
    stands,
    clone,
    peek,
    isAlone,
    dotLeft,
    raiseSummon,
    aiChoose,
    aiSmartGen,
    AI_DECKS,
    DECK_KINDS,
    deckPairs,
    suggestDecks,
    aiDeck,
    playOut,
    isAuthor,
    authorSide,
    BASE_UNLOCK_CHARS,
    ADV_CHAPTERS,
    ADV_STAGES,
    ADV_PARTS,
    advPartOf,
    AI_LEVELS,
    aiBlunder,
    advTeam,
    burstWindow,
    climaxMul,
    normTeam,
    canStart,
    RARE_MAX,
    teamLimit,
    rareOk,
    isGrand,
    startersOf,
    inkOf,
    inkMax,
    aliveUnits,
    unitSpeed,
    effAtk, attackBoost,
    BALANCE,
    TEXTS,
    TEXT0,
    balanceValue,
    balanceText,
    applyBalance,
    asPct,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TLEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
