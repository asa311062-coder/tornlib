/* =====================================================================
   거인 — 뉴턴 · 다윈 · 고흐의 연출
   · 뉴턴: 화면 자체가 무게를 얻는다. 글자판이 떨어지고, 내려앉는 달 밑에서 게임 화면이 납작하게 눌린다
   ===================================================================== */
const Giants = (() => {
  const T = THREE,
    TAU = Math.PI * 2,
    { cam, NOISE, noiseTex } = GrandStage.kit,
    { PREP, Screen, Snd, once, stageGroup, clearTable, film, snapCam, landed, settle, fxMat, flat, mesh, fxQuad, rack, brew, COVER, LUM, quad, weak, few } = Muses.kit,
    play = RareStage.play,
    sat = x => clamp(x, 0, 1),
    smooth = x => ((x = sat(x)), x * x * (3 - 2 * x)),
    phase = (t, a, b) => sat((t - a) / (b - a)),
    mix = (a, b, k) => a + (b - a) * k,
    pulse = (t, at, w) => Math.exp(-(((t - at) / w) ** 2)),
    up = (p, y) => p.clone().setY(y),
    V2 = (x, y) => new T.Vector2(x, y),
    F = x => ({ value: x }),
    foesOf = c => c.shotViews().filter((v, i, a) => a.indexOf(v) === i),
    middle = views => views.reduce((m, v) => m.add(v.home), V3()).divideScalar(Math.max(1, views.length)).setY(0);
  /** 화면에 뜬 글자판(행동 순서 · 작가 · 버튼)에 잠시 표정을 준다 */
  const dress = cls => (document.body.classList.add(cls), once(() => document.body.classList.remove(cls)));

