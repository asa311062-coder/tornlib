  /* #####################################################################
     뉴턴 — 무게
     ##################################################################### */
  const marks = {}, // 화면 다른 곳에서 부르는 함수들
    BRASS = C(2.2, 1.7, 0.9);
  /** 뉴턴의 고리: 볼록한 유리와 평평한 유리 사이의 얇은 틈이 빛을 겹쳐 만드는 무지개 고리. r2: 가운데에서 떨어진 거리의 제곱 */
  const RINGS = `vec3 newtonRings(float r2){ vec3 h=r2*vec3(1.,1.21,1.45); vec3 s=sin(h*3.1416); return s*s*exp(-r2*.085); }`;

  /** 사과: 돌려 깎은 몸에 꼭지와 잎 */
  const apple = (() => {
    let geo = null,
      skin = null;
    return () => {
      if (!geo) {
        const P = Array.from({ length: 40 }, (_, i) => {
          const a = (i / 39) * Math.PI,
            x = Math.sin(a) * (0.5 - 0.055 * (1 - Math.cos(a)));
          return V2(Math.max(0.0001, x), Math.cos(a) * 0.45 - Math.sign(Math.cos(a)) * (a < 1.6 ? 0.2 : 0.09) * Math.exp(-((x / 0.17) ** 2)));
        }).reverse();
        geo = new T.LatheGeometry(P, 48);
        const cv = document.createElement('canvas');
        cv.width = cv.height = 256;
        const c = cv.getContext('2d'),
          R = prng(1666),
          g = c.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, '#d9a53a');
        g.addColorStop(0.16, '#c23a22');
        g.addColorStop(0.55, '#a3130f');
        g.addColorStop(1, '#6d0a0c');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 260; i++) {
          c.fillStyle = `rgba(${R() < 0.5 ? '255,190,90' : '90,4,8'},${0.05 + 0.13 * R()})`;
          c.fillRect(R() * 256, R() * 150, 0.6 + R() * 2.2, 30 + R() * 120);
        }
        for (let i = 0; i < 160; i++) {
          c.fillStyle = 'rgba(255,225,170,.5)';
          c.fillRect(R() * 256, 60 + R() * 180, 1.2, 1.2);
        }
        const map = new T.CanvasTexture(cv);
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = T.RepeatWrapping;
        skin = [
          new T.MeshPhysicalMaterial({ map, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 1.1 }),
          new T.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.9 }),
          new T.MeshStandardMaterial({ color: 0x3f6a22, roughness: 0.6, side: T.DoubleSide }),
        ];
        skin.forEach(m => (m.keep = true));
      }
      const g = new T.Group(),
        body = new T.Mesh(geo, skin[0]),
        stem = new T.Mesh(new T.CylinderGeometry(0.018, 0.026, 0.3, 7), skin[1]),
        leaf = new T.Mesh(new T.SphereGeometry(0.16, 12, 6), skin[2]);
      body.castShadow = true;
      stem.position.set(0.02, 0.38, 0);
      stem.rotation.z = -0.2;
      leaf.scale.set(1, 0.09, 0.45);
      leaf.position.set(0.16, 0.46, 0);
      leaf.rotation.set(0.2, 0.3, 0.35);
      g.add(body, stem, leaf);
      return g;
    };
  })();
  /** 함께 쓰는 모양과 재질은 남기고 치운다 */
  const drop = g => {
    g.traverse(o => o.geometry && o.geometry.type !== 'LatheGeometry' && o.geometry.dispose());
    if (g.parent) g.parent.remove(g);
  };

  /** 탁자에 비친 무지개 고리 */
  const ringPlate = (size, order = 3) => {
    const m = fxQuad(
      fxMat({ k: F(0), n: F(9), z: F(0) }, `uniform float k,n,z; ${RINGS} void main(){ vec2 p=v*2.-1.; float r2=dot(p,p); vec3 c=newtonRings(r2*n+z)*smoothstep(1.,.35,r2); gl_FragColor=vec4(c*k*a,1.); }`),
      order,
      size,
      size,
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  function ringFlash(p, size, ms = 900, gain = 1.1) {
    const m = ringPlate(size);
    m.position.copy(up(p, 0.03));
    return play(stageGroup().add(m), ms, e => {
      m.u.k.value = gain * (1 - e) ** 1.5;
      m.u.n.value = mix(26, 7, ease.outCubic(e));
      m.u.z.value = 1.6 * (1 - ease.outCubic(e));
    });
  }

  /* ---------- 표식: 중력은 발밑으로 말려드는 고리의 수, 떠오름은 실제로 떠 있는 카드 ---------- */
  marks.weight = v =>
    markLoop(v, () => {
      const m = fxQuad(
        fxMat(
          { n: F(0) },
          `uniform float n; void main(){ vec2 p=(v*2.-1.)*vec2(1.,1.28); float r=length(p), w=0.; if(r>1.05) discard;
            for(int i=0;i<5;i++){ float on=clamp(n-float(i),0.,1.); if(on<=0.) break; float R=.94-.085*float(i)-.05*fract(t*.35+float(i)*.2); w+=on*smoothstep(.016,.004,abs(r-R))*(.65+.35*sin(atan(p.y,p.x)*2.+t*(1.+float(i)*.4)+float(i)*2.)); }
            float dark=smoothstep(1.,.45,r)*.5*n/5.; gl_FragColor=vec4(vec3(1.5,1.2,.72)*w*(1.+.5*step(4.5,n)),max(w,dark)*a); }`,
          { add: false },
        ),
        2,
        v.wide ? 4.4 : 2.7,
        2.7,
      );
      m.rotation.x = -Math.PI / 2;
      fxGroup.add(m);
      return {
        tick(t, a) {
          m.position.set(v.root.position.x, 0.028, v.root.position.z);
          m.u.t.value = t;
          m.u.a.value = a;
          m.u.n.value = damp(m.u.n.value, v.v.st.grav || 0, 8, 1 / 60);
        },
        dispose() {
          disposeTree(m);
        },
      };
    });
  marks.afloat = v => {
    const seed = v.uid * 1.7,
      loop = markLoop(v, () => ({
        tick(t, a) {
          fx.y = a * (1.02 + 0.1 * Math.sin(t * 1.5 + seed));
          if (fx.still) return;
          v.extraRot.y += (0.09 * Math.sin(t * 0.9 + seed) * a - v.extraRot.y) * 0.1;
          v.extraRot.z += (0.12 * Math.sin(t * 1.2 + seed) * a - v.extraRot.z) * 0.1;
          if (Math.random() < 0.22) PA.emit({ pos: up(v.root.position, 0.05).add(V3((Math.random() - 0.5) * 1.3, 0, (Math.random() - 0.5) * 1.6)), vel: V3(0, 0.55, 0), age: 0, life: 1.3, c1: C(1.1, 1.3, 1.6), size: 0.022, fadeIn: 0.3 });
        },
        dispose() {},
      })),
      fx = { y: 0, still: false, stop: loop.stop };
    return fx;
  };
  marks.heavier = (v, ev) => {
    const full = ev.total >= E.RULES.GRAV_MAX;
    v.v.st.grav = ev.total;
    v.drawStatus();
    v.syncMarks();
    if (v.fogged) return;
    popLabel(v.worldTop.clone().add(V3(0, 0.15, 0)), full ? '중력 가득' : `중력 ${ev.total}/${E.RULES.GRAV_MAX}`, full ? 'kill' : 'debuff');
    log(`${nameOfView(v)} 중력 ${ev.total}/${E.RULES.GRAV_MAX}`);
    Snd.tone([[0, 84 - ev.total * 6], [1, 34]], 0.4, 0.3);
  };
  marks.raise = (v, ev) => {
    v.v.st.lift = ev.from;
    v.drawStatus();
    v.syncMarks();
    popLabel(v.worldTop, '떠오름 — 다음 차례에 떨어짐', 'debuff');
    log(`${nameOfView(v)} 땅에서 <b>떠오름</b> — 자기 차례에 처박힌다`);
  };
  /** 떠 있던 인물이 제 차례에 처박힌다 */
  marks.plunge = async (ev, seg) => {
    const v = units[ev.uid],
      uv = units[ev.from];
    if (!v || !uv) return;
    const c = makeCtx(uv, { kind: 'follow', uid: uv.uid, target: {} }, seg, v),
      n = ev.grav,
      Y = v.liftFx ? v.liftFx.y : 0.9,
      AIR = 330,
      HIT = AIR + 120;
    if (v.liftFx) v.liftFx.still = true;
    log(`${nameOfView(v)} 땅에 <b>처박힘</b> (중력 ${n}${ev.field ? ' · 중력장' : ''})`);
    cam(v.home, 0, 5.4, 5.4, { y: 0.35 }, 42, 5);
    Snd.hiss(2400, 300, 0.4, 0.22, { a: 0.02, q: 0.8 });
    const beams = Array.from({ length: 5 }, (_, i) => {
      const m = fxQuad(fxMat({}, 'void main(){ float x=abs(v.x*2.-1.); gl_FragColor=vec4(vec3(1.5,1.3,1.)*exp(-x*x*9.)*v.y*smoothstep(1.,.7,v.y)*a,1.); }'), 24, 0.05 + 0.03 * (i % 3), 3.4);
      m.position.set(v.home.x + (i - 2) * 0.26, 1.7, v.home.z + (i % 2 ? 0.25 : -0.1));
      return m;
    });
    await play(stageGroup().add(...beams), HIT + 420, (_, t, cue) => {
      const f = phase(t, AIR, HIT);
      v.offset.y = t < HIT ? 0.55 * ease.outCubic(phase(t, 0, AIR)) - (Y + 0.55) * f * f : -Y * (v.liftFx ? 1 : 0);
      v.extraRot.x = t < HIT ? -0.12 * phase(t, 0, AIR) + 0.12 * f : 0;
      for (const m of beams) m.u.a.value = 0.9 * pulse(t, HIT - 20, 90);
      cue(HIT, () => {
        v.v.st.lift = 0;
        v.syncMarks();
        v.offset.y = 0;
        v.drawStatus();
        const k = n / E.RULES.GRAV_MAX;
        Sfx.quake(0.7 + 0.5 * k);
        Snd.drum(1.1 + 0.8 * k);
        Snd.stone(0.8 + 0.6 * k);
        crack(v.home, 1.9 + 1.7 * k);
        dust(v.home, few(26 + 34 * k), 0.6 + 0.4 * k);
        ringBurst(up(v.home, 0.06), V3(0, 1, 0), BRASS, 2 + 1.8 * k, 380);
        if (ev.field) (ringFlash(v.home, 5.2), Snd.bronze(196, 0.14));
        popLabel(v.worldTop.clone().add(V3(0, 0.3, 0)), ev.field ? '중력장 ×' + E.RULES.FIELD.GRAV_FALL : '처박힘!', 'critl');
        c.impact(null, { hitstop: 80 + 70 * k, shake: 0.4 + 0.5 * k, knock: 0, heavy: true, sparks: false, crit: k > 0.7 });
      });
    });
    settle(v);
    await c.rest();
    await flushDeaths();
    CamRig.reset(2.6);
  };

  /* ---------- 기본기 「중력 구슬」: 놋쇠 구슬이 1 · 3 · 5 · 7 칸씩 빨라지며 떨어진다 ---------- */
  const bead = () => {
    const m = new T.Mesh(new T.SphereGeometry(0.34, 40, 24), new T.MeshStandardMaterial({ color: 0x3a3128, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 })),
      belt = new T.Mesh(new T.TorusGeometry(0.345, 0.018, 10, 64), new T.MeshStandardMaterial({ color: 0xc79a4a, metalness: 1, roughness: 0.25, emissive: 0x3a2408 })),
      belt2 = belt.clone(),
      g = new T.Group();
    belt.rotation.x = Math.PI / 2;
    m.castShadow = true;
    g.add(m, belt, belt2);
    return g;
  };
  async function fallingBead(c) {
    const { uv, tv } = c;
    if (!tv) return;
    const b = bead(),
      from = uv.home.clone().setY(1.1),
      top = up(tv.home, 4.7),
      floor = 0.45,
      GO = 460,
      HANG = GO + 130,
      HIT = HANG + 330,
      ticks = [1, 4, 9, 16].map(n => {
        const m = fxQuad(fxMat({}, 'void main(){ float r=length(v*2.-1.); gl_FragColor=vec4(vec3(1.9,1.45,.75)*(smoothstep(.035,.0,abs(r-.86))+.25*smoothstep(.02,.0,abs(r-.74)))*a,1.); }'), 21, 1.5, 1.5);
        m.rotation.x = -Math.PI / 2;
        m.position.copy(up(tv.home, mix(top.y, floor, n / 16)));
        m.at = Math.sqrt(n / 16);
        return m;
      });
    Snd.bronze(220, 0.1);
    cam(tv.home, 0, 6, 5.8, { y: 0.9 }, 42, 4);
    uv.extraRot.x = -0.14;
    await play(stageGroup().add(b, ...ticks), HIT + 380, (_, t, cue) => {
      const k = ease.inOutCubic(phase(t, 0, GO)),
        f = phase(t, HANG, HIT);
      b.position.lerpVectors(from, top, k);
      b.position.y += Math.sin(k * Math.PI) * 0.8;
      if (t > GO) b.position.y = mix(top.y, floor, f * f);
      b.scale.setScalar(0.25 + 0.75 * ease.outBack(phase(t, 0, 260)));
      b.rotation.set(t * 0.002, t * 0.003, 0.4);
      b.visible = t < HIT + 130;
      ticks.forEach((m, i) => (m.u.a.value = f >= m.at ? 0.95 * (1 - phase(t, HANG + (HIT - HANG) * m.at, HANG + (HIT - HANG) * m.at + 420)) : 0));
      [0, 1, 2, 3].forEach(i => cue(HANG + (HIT - HANG) * ticks[i].at, () => Snd.pluck([294, 392, 494, 659][i], 0.09)));
      cue(HANG, () => (uv.extraRot.x = 0.1));
      cue(HIT, () => {
        Snd.drum(1.3);
        Snd.stone(0.7);
        crack(tv.home, 1.7);
        dust(tv.home, few(18), 0.5);
        ringBurst(up(tv.home, 0.07), V3(0, 1, 0), BRASS, 2, 360);
        ringFlash(tv.home, 3, 620, 0.7);
        tv.offset.y = -0.05;
        c.impact(null, { hitstop: 85, shake: 0.34, knock: 0, sparkColor: [C(3, 2.2, 1), C(2, 1.4, 0.7)], nsparks: 10 });
      });
      if (t > HIT) uv.extraRot.x = 0.1 * (1 - phase(t, HIT, HIT + 240));
    });
    await c.applyType(['status']);
    await returnHome(uv, 200);
  }

  /* ---------- 전투 스킬 「떠오르는 사과」: 사과가 위로 떨어진다. 카드가 그 뒤를 따른다 ---------- */
  async function fallingUp(c) {
    const { uv, tv } = c,
      foe = tv || units[c.a.target.uid];
    if (!foe) return;
    const a = apple(),
      at = foe.home.clone().add(V3(0.78, 0, 0.55)),
      RISE = 620,
      LIFT = RISE + 230,
      END = LIFT + 760;
    a.scale.setScalar(0.62);
    cam(foe.home, 0, 4.6, 5.2, { y: 0.7 }, 42, 4);
    Snd.tone([[0, 520], [1, 180]], 0.5, 0.05, { a: 0.02 });
    await play(
      stageGroup().add(a),
      END,
      (_, t, cue) => {
        const f = phase(t, 0, 260),
          r = phase(t, RISE, END);
        // 땅에 떨어져 멎었다가, 떨린 뒤, 거꾸로 떨어진다
        a.position.copy(up(at, t < 260 ? mix(3.4, 0.27, f * f) : t < 340 ? 0.27 + 0.16 * Math.sin(phase(t, 260, 340) * Math.PI) : 0.27 + 5.4 * r * r));
        const j = 0.018 * smooth(phase(t, 380, RISE)) * (t < RISE ? 1 : 0);
        a.position.x += Math.sin(t * 0.21) * j;
        a.position.z += Math.cos(t * 0.27) * j;
        a.rotation.set(0.12 + r * 3, 0.5 + t * 0.0006, 0.16);
        cue(258, () => (Snd.stone(0.25), Snd.tone([[0, 190], [1, 90]], 0.12, 0.3)));
        cue(RISE, () => {
          Snd.tone([[0, 70], [1, 420]], 0.8, 0.16, { a: 0.1 });
          Snd.hiss(300, 2200, 0.7, 0.22, { a: 0.3, q: 0.8 });
          dust(at, 10, 0.3);
        });
        cue(LIFT, () => {
          for (const e of c.seg) if (e.t === 'lift') (c.mark(e), marks.raise(foe, e));
          dust(foe.home, few(22), 0.6);
          ringBurst(up(foe.home, 0.05), V3(0, 1, 0), C(1, 1.3, 1.7), 2.4, 520);
          CamRig.shake(0.12);
        });
        uv.extraRot.x = -0.2 * Math.sin(Math.PI * phase(t, RISE - 120, RISE + 420));
      },
      () => drop(a),
    );
    await c.applyType(['status', 'resist']);
    await returnHome(uv, 200);
    CamRig.reset(2.4);
  }

  /* ---------- 빛: 덧문의 구멍 하나, 프리즘, 일곱 빛깔 ---------- */
  const OPTICS = `
    vec3 hueOf(float x){ vec3 k=vec3(exp(-sq((x-.10)/.20))+.42*exp(-sq((x-1.)/.13)), .86*exp(-sq((x-.40)/.19)), 1.05*exp(-sq((x-.76)/.20))); return mix(k,vec3(dot(k,vec3(.34))),.16); }
    // 길쭉한 유리 막대. x: 테두리까지 (안이면 음수) · y: 세 면이 만나는 모서리의 빛
    vec2 bar(vec2 p,float an,float L){ float c=cos(an), s=sin(an); p=mat2(c,-s,s,c)*p; vec2 q=abs(p)-vec2(L,L*.23); float e=length(max(q,0.))+min(max(q.x,q.y),0.); float cap=smoothstep(.006,.001,abs(abs(p.x)-L+abs(p.y+L*.05)*.5)), rid=smoothstep(.006,.001,abs(p.y+L*.05)); return vec2(e,max(rid,cap)*step(e,0.)); }
    float beam(vec2 p,vec2 a0,vec2 b0,float w){ vec2 d=b0-a0; float l=max(.0001,length(d)); d/=l; vec2 q=p-a0; float s=dot(q,d), e=abs(dot(q,vec2(-d.y,d.x))); return exp(-e*e/(w*w))*smoothstep(-.01,.02,s)*smoothstep(l+.01,l-.02,s); }
    // P 에서 dir 쪽으로 hw 만큼 벌어지는 무지개. k: 뻗어 나간 길이
    vec3 fan(vec2 p,vec2 P,float dir,float hw,float k){ vec2 q=p-P; float r=length(q), an=atan(q.y,q.x)-dir; an=atan(sin(an),cos(an)); float x=an/hw*.5+.5; float on=smoothstep(-.02,.06,x)*smoothstep(1.02,.94,x)*smoothstep(k,k-.12,r)*smoothstep(.02,.10,r); return hueOf(x)*on; }`;
  /** 방 안을 떠도는 먼지: 빛이 닿을 때만 보인다 */
  const MOTES = 'float motes(vec2 p,float t){ float s=0.; for(int i=0;i<2;i++){ float f=float(i); vec2 q=p*(13.+9.*f)+vec2(t*.3,-t*(.22+.1*f))+f*17.; vec4 h=rnd(floor(q)+f*31.); vec2 e=fract(q)-.25-.5*h.xy; s+=step(.72,h.z)*exp(-dot(e,e)*160.)*(.5+.5*sin(t*2.+h.w*40.)); } return s; }';

  /* ---------- 등장: 1666년, 덧문을 닫은 방. 구멍 하나로 든 햇빛이 일곱 빛깔로 갈라졌다가 다시 흰빛이 된다 ---------- */
  const shutterMat = () =>
    flat(
      { m: Screen.now, dark: F(0), hole: F(0), ray: F(0), spread: F(0), join: F(0), white: F(0), at: F(V2(0, 0)) },
      `uniform sampler2D m; uniform float asp,dark,hole,ray,spread,join,white; uniform vec2 at; ${OPTICS}${MOTES}
      void main(){
        vec2 p=v*vec2(asp,1.); float W=min(1.,asp/1.5); vec3 c=texture2D(m,v*.5+.5).rgb;
        vec2 H=vec2(asp*.60,1.06), P=vec2(.10*W,.36); float R=.20*W+.05;
        vec3 room=c*vec3(.15,.13,.12)+vec3(.010,.008,.007); room*=1.+hole*2.2*exp(-length(p-P)*1.6); // 덧문을 닫은 방. 눈이 어둠에 익는다
        float dust=.55+.9*fb(p*3.+vec2(t*.10,-t*.05))+3.*motes(p,t);
        // 들어온 빛
        vec2 tip=mix(H,P,max(.001,ray)); float b=beam(p,H,tip,.018), wide=beam(p,H,tip,.075);
        vec3 L=vec3(1.,.95,.84)*(b*.75+wide*.24*dust)*step(.001,ray);
        // 갈라진 빛 → 카드가 놓일 자리로 모인다
        vec2 d=at-P; float dir=atan(d.y,d.x), hw=mix(.62,.02,smoothstep(0.,1.,join)), fr=length(p-P), st=.62+.75*ns(vec2(atan(p.y-P.y,p.x-P.x)*40.,fr*1.6-t*.6)); vec3 s=fan(p,P,dir,hw,spread*mix(2.4,length(d),join)+.05);
        L+=s*(.16+.62*dust*st)*(.38+.8*exp(-fr*1.2))*mix(1.,2.4,join); L+=vec3(1.)*exp(-length(p-at)*mix(26.,6.,white))*join*(.7+2.*white);
        // 프리즘
        vec2 bb=bar(p-P,.18,R); float e=bb.x; vec3 g=texture2D(m,(v*.5+.5)+vec2(.03,.06)).rgb*.35+vec3(.05,.06,.07)+.45*L+hueOf(fract((p.x-P.x)/R*.9+.5))*.22*ray; float edge=max(smoothstep(.007,.002,abs(e)),bb.y*.7);
        vec3 o=room+L; o=mix(o,g,smoothstep(.004,-.004,e)*smoothstep(0.,.3,hole)); o+=vec3(.75,.85,1.)*edge*(.16+.55*ray)*hole;
        o=mix(c,o,dark); o+=vec3(1.05,1.02,.95)*white*exp(-length(p-at)*1.7); gl_FragColor=vec4(o,1.); }`,
      { vert: COVER },
    );
  async function shutters(nv, dest) {
    const L = Screen.open(),
      bars = film(),
      show = clearTable(),
      q = fxQuad(shutterMat(), 1),
      RAY = 640,
      SPLIT = 1020,
      JOIN = 2250,
      LAND = 3080,
      END = 3760;
    L.g.add(q);
    nv.root.position.copy(nv.home);
    nv.root.visible = false;
    cam(dest, 0, 5.4, 5.6, { y: 0.4 }, 42, 5);
    Snd.creak(0.35);
    Snd.stone(0.5, 0.32);
    await play(
      L.g,
      END,
      (_, t, cue) => {
        const { u } = q;
        u.t.value = t / 1000;
        u.dark.value = ease.outCubic(phase(t, 0, 420)) * (1 - smooth(phase(t, LAND, LAND + 380)));
        u.hole.value = smooth(phase(t, 420, 560));
        u.ray.value = ease.outCubic(phase(t, RAY, RAY + 330));
        u.spread.value = ease.outCubic(phase(t, SPLIT, SPLIT + 620));
        u.join.value = ease.inOutCubic(phase(t, JOIN, LAND - 60));
        u.white.value = 0.95 * pulse(t, LAND, 95);
        u.at.value.copy(Screen.at(dest.clone().setY(0.3)));
        cue(430, () => (Snd.stone(0.3), Snd.hiss(3000, 5000, 0.2, 0.06)));
        cue(RAY, () => Snd.tone([[0, 392], [1, 784]], 0.5, 0.05, { a: 0.1 }));
        [262, 294, 330, 349, 392, 440, 494].forEach((f, i) => cue(SPLIT + i * 75, () => (Snd.tone(f * 2, 1.9, 0.045, { a: 0.02 }), Snd.tone(f, 1.6, 0.05, { type: 'triangle', a: 0.02 }))));
        cue(JOIN, () => Snd.hiss(700, 4200, 0.8, 0.2, { a: 0.6, q: 0.8 }));
        cue(LAND, () => {
          show();
          nv.root.visible = true;
          Snd.bronze(392, 0.16);
          Snd.drum(1.4);
          Snd.strum([196, 262, 330, 392, 523], 0.12, 0.03);
          hitstop(60);
          CamRig.shake(0.5);
          crack(dest, 2);
          dust(dest, 24, 0.6);
          ringFlash(dest, 6, 1300, 1.2);
          landed(nv);
        });
        if (t >= LAND) nv.scale = 1 + 0.18 * (1 - ease.outBack(phase(t, LAND, LAND + 380)));
      },
      () => {
        L.free();
        show();
        settle(nv);
      },
    );
    bars();
    updatePanels();
    CamRig.reset(2.4);
  }

  /* ---------- 특성 「거인의 어깨」: 무게가 사라져 모두 떠오른다. 빛이 갈라진다. 그리고 몇 곱절이 되어 돌아온다 ---------- */
  const DROPS = 9;
  const floatMat = () =>
    flat(
      { m: Screen.now, cold: F(0), P: F(V2(0, 0)), E: F(V2(0, 0)), ray: F(0), spread: F(0), fold: F(0), glass: F(0), wave: F(9), ring: F(0), slam: F(0), D: F(Array.from({ length: DROPS }, () => new T.Vector4(0, -9, 0.05, 0))) },
      `uniform sampler2D m; uniform float asp,cold,ray,spread,fold,glass,wave,ring,slam; uniform vec2 P,E; uniform vec4 D[${DROPS}]; ${OPTICS}${MOTES}${RINGS}${LUM}
      void main(){
        vec2 p=v*vec2(asp,1.), u=p; float r=length((p-E)*vec2(1.,1.35));
        // 바닥이 꺼지며 화면이 그 자리로 출렁인다
        float w=(r-wave)/.10, f=exp(-w*w); u-=normalize(p-E+1e-4)*f*.075*slam; u.y+=slam*.05*exp(-r*2.2);
        vec3 c=texture2D(m,u/vec2(asp,1.)*.5+.5).rgb; float l=lum(c); vec3 o=mix(c,vec3(.62,.80,1.02)*l*.86+vec3(.004,.010,.020),cold);
        o+=vec3(.55,.68,.85)*motes(p+vec2(0.,-t*.05),t)*.35*cold;
        // 햇빛 한 줄기 → 프리즘 → 무지개
        vec2 from=vec2(asp*.75,1.1); float b=beam(p,from,mix(from,P,ray),.016)+.18*beam(p,from,mix(from,P,ray),.06);
        vec2 d=E-P; float dir=atan(d.y,d.x), hw=mix(.62,.10,fold); vec3 s=fan(p,P,dir,hw,spread*2.6);
        float dust=.6+.8*fb(p*3.4-vec2(0.,t*.12)); float fr=length(p-P), st=.62+.75*ns(vec2(atan(p.y-P.y,p.x-P.x)*46.,fr*1.3-t*.5)); vec3 L=vec3(1.,.96,.88)*b*step(.001,ray)+s*(.20+.55*dust*st)*(.42+.75*exp(-fr*1.1))*(1.+1.2*fold);
        o=o*(1.-.18*spread*(1.-slam))+L*(1.-o*.45)*glass;
        vec2 bb=bar(p-P,-.14,.15); float e=bb.x; vec3 g=texture2D(m,(u+vec2(e*.9,.05))/vec2(asp,1.)*.5+.5).rgb*.6+vec3(.10,.13,.17)+L*.4; o=mix(o,g,smoothstep(.004,-.004,e)*glass); o+=vec3(.8,.9,1.)*max(smoothstep(.007,.002,abs(e)),bb.y*.7)*glass*.7;
        // 떠오른 잉크 방울: 뒤의 판이 거꾸로 비친다
        for(int i=0;i<${DROPS};i++){ vec4 k=D[i]; vec2 q=(p-k.xy)/k.z; float a0=1.+.06*sin(atan(q.y,q.x)*2.+t*3.+k.w*6.); float z2=a0-dot(q,q); if(z2<=0.) continue; float z=sqrt(z2); vec3 n=vec3(q,z);
          vec3 re=texture2D(m,((p-q*k.z*(1.6+.8*z))/vec2(asp,1.))*.5+.5).rgb; float fr=pow(1.-z,2.4); vec3 ink=mix(vec3(.012,.020,.055),re*vec3(.42,.55,.9),.42+.3*z); ink+=vec3(.50,.66,.95)*fr*.55+vec3(1.)*pow(max(0.,dot(n,normalize(vec3(-.45,.62,.64)))),46.)*1.1+s*fr; o=mix(o,ink,smoothstep(0.,.10,z2)); }
        // 뉴턴의 고리
        float r2=r*r*(5.+26.*exp(-ring*3.2)); vec3 nr=newtonRings(r2+1.2*(1.-ring)); nr=mix(nr,vec3(dot(nr,vec3(.33))),.22); float en=smoothstep(wave+.05,wave-.12,r)*slam*exp(-r*r*.9); o=mix(o,o*(.45+.9*nr)+nr*(.16+.34*l),en);
        o+=vec3(1.,.95,.86)*exp(-w*w*26.)*slam*.8*exp(-wave*.9); float va=length(v*vec2(.8,1.)); o*=1.-.35*max(cold*.6,slam)*smoothstep(.6,1.5,va);
        gl_FragColor=vec4(o,1.); }`,
      { vert: COVER },
    );
  async function weightless(c) {
    const { uv } = c,
      foes = foesOf(c),
      fe = c.seg.find(e => e.t === 'field'),
      side = 1 - uv.side,
      region = fieldRegion(side).c,
      L = Screen.open(),
      q = fxQuad(floatMat(), 1),
      R = prng(uv.uid * 31 + 5),
      A = camera.aspect,
      all = Object.values(units).filter(v => v.alive && v.root.visible),
      base = new Map(all.map(v => [v, [R() * TAU, 0.6 + 0.75 * R(), R() - 0.5, R() - 0.5]])),
      ink = Array.from({ length: weak() ? 6 : DROPS }, (_, i) => ({ x: ((i + 0.5) / DROPS + (R() - 0.5) * 0.08) * 2 * A - A, y: -0.75 + 1.1 * R(), s: 0.035 + 0.1 * R() ** 2, k: R() })),
      BEAM = 760,
      SPLIT = 1080,
      SLAM = 2480,
      HIT = SLAM + 130,
      END = SLAM + 1500;
    if (fe) c.mark(fe);
    L.g.add(q);
    const light = dress('afloat');
    let heavy = null;
    const show = clearTable();
    cam(V3(0, 0, 0), 0, 8.2, 8.2, { y: 0.3, z: 0.2 }, 44, 2);
    popLabel(uv.worldTop, E.CHAR.newton.traitName, 'critl');
    // 소리가 빨려 나가듯 사라진다
    Snd.tone([[0, 240], [1, 40]], 0.7, 0.2);
    Snd.hiss(2600, 160, 0.7, 0.3, { a: 0.02, q: 0.6 });
    Snd.room(0.8);
    await play(
      L.g,
      END,
      (_, t, cue) => {
        const { u } = q,
          fall = phase(t, SLAM - 110, SLAM),
          rise = smooth(phase(t, 60, 1500)) * (1 - fall * fall),
          after = Math.max(0, t - SLAM) / 1000;
        u.t.value = t / 1000;
        u.cold.value = smooth(phase(t, 0, 600)) * (1 - phase(t, SLAM, SLAM + 260));
        for (const [v, [a, h, rx, rz]] of base) {
          if (v.alive === false) continue;
          v.offset.y = h * rise * (1 + 0.12 * Math.sin(t * 0.0021 + a));
          v.extraRot.set(rx * 0.6 * rise, rz * 0.7 * rise + 0.05 * rise * Math.sin(t * 0.0016 + a), rx * 0.7 * rise);
          if (t > SLAM) v.offset.y = 0.11 * Math.abs(Math.sin(after * 26)) * Math.exp(-after * 9);
        }
        ink.forEach((k, i) => {
          const g = ease.outBack(phase(t, 160 + 60 * i, 900 + 60 * i));
          u.D.value[i].set(k.x + 0.02 * Math.sin(t * 0.0011 + i), k.y + 0.3 * smooth(phase(t, 160 + 60 * i, SLAM)) + 0.012 * Math.sin(t * 0.0019 + i * 2) - 3.4 * fall * fall, Math.max(0.0001, k.s * g), k.k);
        });
        u.P.value.copy(Screen.at(up(uv.root.position, 1.5)));
        u.E.value.copy(Screen.at(region));
        u.glass.value = smooth(phase(t, BEAM - 260, BEAM)) * (1 - phase(t, SLAM - 30, SLAM + 30));
        u.ray.value = ease.outCubic(phase(t, BEAM, SPLIT));
        u.spread.value = ease.outCubic(phase(t, SPLIT, SPLIT + 620));
        u.fold.value = ease.inCubic(phase(t, SLAM - 420, SLAM));
        u.slam.value = t < SLAM ? 0 : 1 - smooth(phase(t, SLAM + 620, END - 60));
        u.wave.value = t < SLAM ? 9 : 0.05 + 2.6 * ease.outCubic(phase(t, SLAM, SLAM + 760));
        u.ring.value = ease.outCubic(phase(t, SLAM, SLAM + 900));
        if (t < SLAM) uv.ringState.cur = Math.max(uv.ringState.cur, 0.5);
        cue(BEAM, () => Snd.tone([[0, 660], [1, 1320]], 0.5, 0.045, { a: 0.1 }));
        [330, 392, 440, 494, 587, 659, 784].forEach((f, i) => cue(SPLIT + i * 60, () => Snd.tone(f, 1.3, 0.05, { type: 'triangle', a: 0.02 })));
        cue(SLAM - 420, () => {
          Snd.tone([[0, 420], [1, 36]], 0.44, 0.3, { type: 'sawtooth', lp: 900, a: 0.02 });
          Snd.hiss(400, 4200, 0.42, 0.5, { a: 0.36, q: 0.6 });
        });
        cue(SLAM, () => {
          light();
          show();
          heavy = dress('slammed');
          Snd.room(0);
          Sfx.quake(1.6);
          Snd.drum(2.1);
          Snd.stone(1.6);
          Snd.glass(0.02);
          Snd.bronze(147, 0.2);
          CamRig.shake(1.1);
          impactFrame(40);
          crack(region, 5.4);
          foes.forEach(v => dust(v.home, few(16), 0.6));
          for (const v of all) if (v.alive) crack(v.home, 1.5);
        });
        cue(HIT, () => {
          c.impact(null, { hitstop: 120, shake: 0.7, knock: 0, heavy: true, sparks: false });
          if (fe) {
            for (const k of fe.over || []) delete VF[side][k];
            VF[side].gravity = fe.n;
            syncFieldFx();
            banner(`${sideTitle(side)} 편에 필드 · 중력장<small>떠오른 인물이 ${E.RULES.FIELD.GRAV_FALL}배로 처박힌다 (${fe.n}라운드)</small>`, side === viewSide() ? 'red' : 'blue', 1700);
            log(`<b style="color:${FIELD_COL.gravity}">필드 · 중력장</b> → ${sideTitle(side)} 편`);
          }
        });
      },
      () => {
        light();
        show();
        if (heavy) heavy();
        Snd.room(0);
        L.free();
        for (const v of all) if (v.alive) settle(v);
      },
    );
    await c.applyType(['status', 'resist'], null, 40);
    CamRig.reset(2.4);
  }

  /* ---------- 궁극기 「달이 떨어진다」: 사과가 떨어진다. 그렇다면 달도 떨어진다. 보는 사람 위로 ---------- */
  /** 운석 구덩이가 이어 붙는 달 거죽 (기울기 x · y, 밝기, 높이) */
  const lunar = (() => {
    let tex = null;
    return () => {
      if (tex) return tex;
      const n = 512,
        H = new Float32Array(n * n),
        B = new Float32Array(n * n).fill(0.62),
        R = prng(1687);
      for (let i = 0; i < 1500; i++) {
        const r = Math.min(74, 2.1 / Math.pow(R() * 0.97 + 0.004, 0.62)),
          cx = R() * n,
          cy = R() * n,
          w = Math.ceil(r * 1.9),
          fresh = R() ** 5,
          deep = r * (0.16 + 0.1 * R()) * (r > 40 ? 0.55 : 1),
          wob = R() * TAU;
        for (let y = -w; y <= w; y++)
          for (let x = -w; x <= w; x++) {
            const an = Math.atan2(y, x),
              d = Math.hypot(x, y) / (r * (1 + 0.06 * Math.sin(an * 3 + wob) + 0.04 * Math.sin(an * 7 + wob * 3)));
            if (d > 1.9) continue;
            const k = (((cy + y + n) | 0) % n) * n + (((cx + x + n) | 0) % n),
              inn = d < 1 ? 1 - d ** 6 : 0,
              shape = d < 1 ? -1 + 1.36 * d ** 3.2 + (r > 22 ? 0.42 * Math.exp(-d * d * 34) : 0) : 0.36 * Math.exp(-(d - 1) * 5.5);
            H[k] = H[k] * (1 - 0.82 * inn) + shape * deep;
            B[k] += (d < 1 ? -0.03 : 0.05 * (1.9 - d)) * (0.4 + 3 * fresh);
          }
      }
      const px = new Uint8Array(n * n * 4);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const k = y * n + x,
            sx = H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)],
            sy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x];
          px[k * 4] = clamp(128 + sx * 46, 0, 255);
          px[k * 4 + 1] = clamp(128 + sy * 46, 0, 255);
          px[k * 4 + 2] = clamp((B[k] + (R() - 0.5) * 0.05) * 255, 0, 255);
          px[k * 4 + 3] = clamp(128 + H[k] * 9, 0, 255);
        }
      tex = new T.DataTexture(px, n, n, T.RGBAFormat);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.magFilter = T.LinearFilter;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    };
  })();
  const LID = 'float limbAt(float x){ float s=R*R-x*x; return s>0. ? lid+R-sqrt(s) : 9.; }';
  const moonMat = () =>
    flat(
      { m: Screen.now, cr: F(null), lid: F(1.4), R: F(2), roll: F(0), press: F(0), grey: F(0), tun: F(0), beat: F(0), dirt: F(0), black: F(0), flash: F(0), spring: F(1), wave: F(9), shade: F(0), jolt: F(V2(0, 0)), red: F(V3(0, 0, 0)), warm: F(0) },
      `uniform sampler2D m,cr; uniform float asp,lid,R,roll,press,grey,tun,beat,dirt,black,flash,spring,wave,shade,warm; uniform vec2 jolt; uniform vec3 red; ${LUM}${LID}
      vec3 moon(vec2 q){
        float z=sqrt(max(0.,1.-dot(q,q))); vec3 n=vec3(q,z); float la=asin(clamp(q.x,-1.,1.)), lo=atan(q.y,max(.0001,z)); vec2 u=vec2(la,lo+roll);
        vec4 a0=texture2D(cr,u*.42+.13), a1=texture2D(cr,u.yx*1.07+.37), a2=texture2D(cr,u*3.1+.71), a3=texture2D(cr,u.yx*8.7+.2);
        float near=smoothstep(1.6,4.6,R); vec2 g=(a0.xy-.5)*1.25+(a1.yx-.5)*1.05+(a2.xy-.5)*mix(.35,.85,near)+(a3.yx-.5)*.75*near;
        float sl=sin(lo), cl=cos(lo); vec3 X=vec3(cos(la),-sin(la)*sl,-sin(la)*cl), Y=vec3(0.,cl,-sl); vec3 b=normalize(n-(X*g.x+Y*g.y)*1.15);
        float al=(.35+.55*a0.z+.35*a1.z+.25*a2.z)*mix(.60,1.08,smoothstep(.34,.62,fb(u*2.3+4.)));
        float key=max(0.,dot(b,normalize(vec3(-.55,.02,.62)))), rim=pow(1.-z,3.);
        float belly=max(0.,dot(b,normalize(vec3(.05,-.93,.36))));
        vec3 c=vec3(.95,.97,1.)*al*(key*1.22+.022)+vec3(1.,.60,.30)*al*belly*belly*warm*.40*smoothstep(-.35,-1.,q.y)+vec3(.30,.38,.52)*rim*.28*smoothstep(-.6,.6,-q.x+q.y*.4);
        return c*(.86+.28*ns(u*260.)*near); }
      vec3 view(vec2 u){ return texture2D(m,clamp(u*.5+.5,.002,.998)).rgb; }
      void main(){
        vec2 p=v*vec2(asp,1.)+jolt; float limb=limbAt(p.x), top=mix(1.,min(1.,limb),press);
        // 판: 달과 바닥 사이에 남은 틈으로 화면이 통째로 구겨 넣어진다
        float s=(p.y+1.)/max(.03,top+1.); s=mix(s,pow(max(s,0.),1.+.55*press),.8); vec2 u=vec2(p.x/asp*(1.-.34*press*smoothstep(0.,1.,s)),(s*spring)*2.-1.);
        float rr=length(p-vec2(0.,-.1)), w=(rr-wave)/.12, f=exp(-w*w); u-=normalize(p+vec2(0.,.1)+1e-4)*f*.10;
        float far=smoothstep(.35,1.35,length(p*vec2(.85/max(.6,asp*.62),1.)-vec2(0.,-.15)));
        vec3 c=view(u); vec2 bl=vec2(0.,.030)*tun*far+vec2(0.,.05)*press*press; float jt=ns(gl_FragCoord.xy*1.7+t*60.); for(int i=0;i<5;i++) c+=view(u+bl*((float(i)+jt)*.4-1.)); c/=6.;
        float l=lum(c), keep=smoothstep(red.z*1.25,red.z*.9,length(p-red.xy)); c=mix(c,vec3(l*.88,l*.95,l*1.05),grey*(1.-keep));
        c*=1.-shade*smoothstep(.05,.9,1.-length((p-vec2(0.,.1))*vec2(.62,1.)));
        // 달에 가까울수록 어두워지고, 틈으로 따뜻한 빛이 샌다
        float gap=limb-p.y; c*=1.-.92*press*exp(-max(0.,gap)*7.5); c+=vec3(1.,.62,.30)*warm*.10*exp(-max(0.,gap)*3.);
        vec2 q=(p-vec2(0.,lid+R))/R; float on=smoothstep(1.+.004/R,1.-.004/R,length(q));
        if(on>0.) c=mix(c,moon(q),on);
        // 거죽에서 흘러내리는 흙먼지
        float st=fb(vec2(p.x*5.+1.6*fb(vec2(p.x*3.,gap*2.+t)),gap*2.2+t*2.2))*.75+ns(vec2(p.x*60.,gap*22.+t*30.))*.38; c=mix(c,vec3(.42,.41,.40)*(.4+st*.8),dirt*smoothstep(.0,.03,gap)*exp(-max(0.,gap)*3.2)*smoothstep(.40,.98,st)*.8*(1.-on));
        // 피가 쏠려 눈앞이 좁아진다
        float edge=smoothstep(.95-.62*tun-.10*beat*tun,1.62-.42*tun,length(v*vec2(.86,1.)+vec2(0.,.06))); c*=1.-edge*min(1.,tun*1.6)*mix(1.,.72,on); c=mix(c,vec3(lum(c)),.6*tun*edge); c*=1.-.16*beat*tun;
        c+=vec3(1.,.95,.86)*exp(-w*w*30.)*.55*step(wave,8.)*exp(-wave*.7); c=mix(c,vec3(0.),black); c=mix(c,vec3(1.,.98,.94),flash);
        gl_FragColor=vec4(c,1.); }`,
      { vert: COVER },
    );
  /** 달에서 떨어져 나오는 돌 (한 번에 그린다) */
  function rocks(n) {
    const g = new T.InstancedBufferGeometry(),
      base = new T.IcosahedronGeometry(1, 0),
      R = prng(33);
    for (const k of ['position', 'normal']) g.setAttribute(k, base.attributes[k]);
    g.instanceCount = n;
    g.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, R)), 4));
    return mesh(
      g,
      flat(
        { lid: F(1.4), R: F(2), k: F(0), warm: F(0) },
        'varying vec3 n; uniform float k,warm; void main(){ vec3 b=normalize(n); float d=.10+.72*max(0.,dot(b,normalize(vec3(-.6,.55,.5)))); gl_FragColor=vec4(vec3(.62,.62,.64)*d+vec3(.9,.5,.25)*max(0.,-b.y)*warm*.5,k); }',
        {
          depth: true,
          write: true,
          vert: `attribute vec4 aS; varying vec2 v; varying vec3 n; uniform float lid,R,asp,t,k; ${LID}
            void main(){ v=uv; float T0=1.5+aS.w, h=fract(t/T0+aS.y), x=(aS.x*2.-1.)*asp*1.15; float a=t*(1.+3.*aS.z)+aS.w*30., b=a*.7; mat3 M=mat3(cos(a),0.,sin(a),0.,1.,0.,-sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),-sin(b),0.,sin(b),cos(b));
              float s=(.008+.034*aS.z*aS.z*aS.z)*(.6+.8*k); vec3 q=normalize(position)*(.7+.5*fract(dot(position,vec3(3.1,7.7,5.3)))); n=M*normal;
              vec3 p=M*q*s+vec3(x+(aS.w-.5)*.5*h,limbAt(x)-.02-3.2*h*h,.25+1.1*aS.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        },
      ),
      5,
    );
  }
  PREP.newton = async () => {
    lunar();
    await brew(rack([moonMat(), floatMat(), shutterMat(), rocks(1)]), camera, null);
  };
  async function moonfall(c) {
    const { uv } = c,
      foes = foesOf(c),
      note = c.seg.find(e => e.t === 'crush') || { foes: [] },
      mid = middle(foes.length ? foes : [uv]),
      L = Screen.open(),
      q = fxQuad(moonMat(), 1),
      deb = rocks(few(90)),
      fruit = apple(),
      show = clearTable(),
      sink = dress('sinking'),
      APPLE = 620, // 사과가 놓인다
      THUD = APPLE + 520,
      MOON = THUD + 420,
      PRESS = MOON + 1650,
      // 심장이 뛸 때마다 한 뼘씩 내려앉는다
      BEATS = [0, 430, 800, 1100, 1340, 1530].map(x => PRESS + x),
      LIDS = [0.34, 0.12, -0.1, -0.31, -0.5, -0.66, -0.78],
      LAST = BEATS[5] + 260,
      DARK = LAST + 330,
      HIT = DARK + 360,
      END = HIT + 1350;
    let bars = null;
    L.g.add(q, deb);
    q.u.cr.value = lunar();
    fxGroup.add(fruit);
    fruit.scale.setScalar(0.95);
    fruit.visible = false;
    const freeFruit = once(() => drop(fruit));
    cam(mid, 0, 4.3, 7.4, { y: 0.7, z: 0.6 }, 46, 2.4);
    Snd.tone([[0, 180], [1, 32]], 0.9, 0.4, { a: 0.02 });
    Snd.hiss(1800, 90, 0.8, 0.35, { a: 0.02, q: 0.5 });
    Snd.room(0.9);
    await play(
      L.g,
      END,
      (_, t, cue) => {
        const { u } = q,
          T1 = t / 1000;
        u.t.value = deb.u.t.value = T1;
        // ── 사과
        fruit.visible = t > 260 && t < DARK;
        const fall = phase(t, APPLE, THUD),
          y = t < THUD ? mix(3.5, 0.42, fall * fall) + 0.05 * Math.sin(t * 0.004) * (1 - fall) : 0.42;
        fruit.position.set(mid.x, y, mid.z + 1.25);
        fruit.rotation.set(0.1, 0.4 + t * 0.0004, 0.1);
        fruit.scale.set(0.95, 0.95 * (t > THUD ? 1 - 0.16 * pulse(t, THUD + 40, 40) : 1), 0.95).multiplyScalar(ease.outBack(phase(t, 260, 520)) || 0.001);
        const a = Screen.at(fruit.position);
        u.red.value.set(a.x, a.y, 0.26);
        // ── 달
        const near = smooth(phase(t, MOON, PRESS)),
          step = BEATS.filter(b => t >= b).length,
          from = step ? LIDS[step - 1] : 0,
          creep = step ? mix(from, LIDS[step], ease.outExpo ? ease.outExpo(phase(t, BEATS[step - 1], BEATS[step - 1] + 240)) : ease.outCubic(phase(t, BEATS[step - 1], BEATS[step - 1] + 200))) : mix(1.5, LIDS[0], 1 - (1 - phase(t, MOON, PRESS)) ** 2.1),
          last = phase(t, LAST, DARK - 60) ** 2;
        u.lid.value = deb.u.lid.value = t < MOON ? 1.6 : mix(creep, -1.12, last);
        u.R.value = deb.u.R.value = mix(mix(1.7, 3.1, near), 6.4, phase(t, PRESS, DARK));
        u.roll.value = 0.9 - 0.32 * phase(t, MOON, DARK);
        u.press.value = smooth(phase(t, MOON + 900, PRESS + 300));
        u.warm.value = 0.75 * smooth(phase(t, PRESS - 500, BEATS[4]));
        deb.u.warm.value = u.warm.value;
        deb.visible = t > MOON + 500 && t < DARK;
        deb.u.k.value = smooth(phase(t, MOON + 500, PRESS));
        u.dirt.value = smooth(phase(t, MOON + 700, BEATS[2]));
        // ── 몸
        u.grey.value = t < HIT ? smooth(phase(t, 60, 700)) : 0.55 * (1 - smooth(phase(t, HIT + 200, END)));
        u.shade.value = 0.85 * smooth(phase(t, THUD + 40, MOON + 700)) * (t < DARK ? 1 : 0);
        u.tun.value = t < DARK ? smooth(phase(t, PRESS - 300, LAST)) : 0;
        u.beat.value = BEATS.reduce((s, b) => s + pulse(t, b + 30, 70) + 0.6 * pulse(t, b + 190, 60), 0);
        const sh = t < DARK ? 0.0035 * phase(t, MOON, PRESS) + 0.007 * phase(t, PRESS, LAST) + 0.03 * BEATS.reduce((s, b) => s + (t >= b ? Math.exp(-(t - b) / 90) : 0), 0) : 0;
        u.jolt.value.set(Math.sin(t * 0.13) * sh, Math.cos(t * 0.17) * sh);
        // ── 어둠, 그리고 되튐
        u.black.value = t >= DARK && t < HIT ? 1 : 0;
        const w = Math.max(0, t - HIT) / 1000;
        if (t >= HIT) (u.press.value = 0), (u.lid.value = 3);
        u.spring.value = t < HIT ? 1 : 1 / (1 + 0.55 * Math.exp(-w * 7) * Math.cos(w * 26) - 0.9 * Math.exp(-w * 30));
        u.wave.value = t < HIT ? 9 : 0.02 + 3 * ease.outCubic(phase(t, HIT, HIT + 700));
        u.flash.value = 0.8 * pulse(t, HIT, 22);
        // ── 소리
        cue(APPLE - 340, () => Snd.tone(1318, 0.7, 0.03, { a: 0.02 }));
        cue(420, () => (bars = film()));
        cue(APPLE, () => Snd.tone([[0, 900], [1, 320]], 0.5, 0.05, { a: 0.02 }));
        cue(THUD, () => {
          Snd.stone(0.4);
          Snd.tone([[0, 170], [1, 60]], 0.18, 0.5);
          dust(up(fruit.position, 0), 12, 0.3);
          for (const v of Object.values(units)) if (v.alive) v.offset.y = 0.12;
          CamRig.shake(0.1);
        });
        cue(THUD + 160, () => Snd.tone([[0, 58], [1, 38]], 0.3, 0.6));
        cue(MOON, () => {
          Snd.tone([[0, 27], [0.5, 34], [1, 46]], 4.2, 0.9, { a: 1.6 });
          Snd.tone([[0, 41], [1, 62]], 3.8, 0.34, { type: 'sawtooth', lp: 190, a: 2 });
          Snd.hiss(60, 260, 3.9, 0.7, { type: 'lowpass', a: 2.4, q: 0.5 });
          for (const f of [98, 147, 196, 294]) Snd.tone([[0, f], [1, f * 0.94]], 2.6, 0.05, { type: 'triangle', a: 0.9 });
        });
        BEATS.forEach((b, i) =>
          cue(b, () => {
            Snd.tone([[0, 66], [1, 36]], 0.16, 1);
            Snd.tone([[0, 56], [1, 32]], 0.18, 0.8, { at: 0.16 });
            Snd.stone(0.5 + 0.16 * i);
            Snd.creak(0.24);
            if (i < 3) crack(mid.clone().add(V3((i - 1) * 1.9, 0, 1.2)), 2.4);
            for (const v of Object.values(units)) if (v.alive) v.extraRot.x = 0.05 * (i % 2 ? 1 : -1);
          }),
        );
        cue(LAST, () => (Snd.tone([[0, 60], [1, 240]], 0.34, 0.5, { type: 'sawtooth', lp: 700, a: 0.2 }), Snd.hiss(300, 3200, 0.32, 0.8, { a: 0.28, q: 0.5 })));
        cue(DARK, () => Snd.room(0));
        cue(HIT - 150, () => {
          cam(mid, 0, 6.4, 5.4, { y: 0.1, z: 0.2 }, 44, 9);
          snapCam();
          freeFruit();
        });
        cue(HIT, () => {
          show();
          Sfx.quake(2);
          Sfx.explode();
          Snd.drum(2.4);
          Snd.stone(2);
          Snd.tone([[0, 52], [1, 20]], 1.8, 1, { a: 0.004 });
          Snd.hiss(900, 60, 1.6, 0.9, { type: 'lowpass', a: 0.005 });
          CamRig.shake(1.6);
          crack(mid, 5.4);
          for (let i = 0; i < 3; i++) wait(i * 90).then(() => ringBurst(up(mid, 0.05), V3(0, 1, 0), C(2.4 - i * 0.5, 2.1 - i * 0.4, 1.7 - i * 0.2), 5 + i * 2.6, 620));
          for (let i = 0; i < few(26); i++) {
            const an = (i / few(26)) * TAU;
            dust(up(mid, 0).add(V3(Math.cos(an) * 1.7, 0, Math.sin(an) * 1.7)), 5, 0.7);
          }
          burst(up(mid, 0.2), { count: few(90), speed: 7, up: 1, color: [C(0.5, 0.48, 0.46), C(1.6, 1.4, 1.1)], size: 0.05, life: 1.1, gravity: 9, stretch: 0.03, jitter: 1.4 });
          for (const f of note.foes) {
            const v = units[f.uid];
            if (!v) continue;
            crack(v.home, 2 + 0.3 * f.grav);
            dust(v.home, few(20 + 5 * f.grav), 0.8);
            if (f.grav) ringFlash(v.home, 2.6 + 0.5 * f.grav, 1100);
            if (f.grav || f.up) popLabel(v.worldTop.clone().add(V3(0, 0.45, 0)), [f.grav ? `중력 ×${f.grav}` : '', f.up ? '추락!' : ''].filter(Boolean).join(' · '), 'critl');
            if (v.liftFx) (v.v.st.lift = 0), v.syncMarks();
          }
        });
        cue(HIT + 60, () => c.impact(null, { hitstop: 170, shake: 1.2, knock: 0, heavy: true, crit: true, sparks: false }));
        c.extras.forEach((h, i) =>
          cue(HIT + 300 + i * 95, () => {
            const v = units[h.uid];
            if (v) (dust(v.home, 10, 0.5), Snd.stone(0.6));
            c.impact([h], { hitstop: 30, shake: 0.3, knock: 0 });
          }),
        );
        cue(HIT + 620, () => {
          sink();
          if (bars) bars();
        });
      },
      () => {
        freeFruit();
        sink();
        Snd.room(0);
        L.free();
        show();
      },
    );
    if (bars) bars();
    await returnHome(uv, 200);
    CamRig.reset(2.2);
  }

  AMBIENT.gravity = sd =>
    ambientLoop(() => {
      const R0 = fieldRegion(sd),
        m = ringPlate(7.4, 1);
      m.position.copy(R0.c).setY(0.021);
      fxGroup.add(m);
      return {
        tick(t, a, dr) {
          m.u.k.value = a * (0.16 + 0.03 * Math.sin(t * 0.9));
          m.u.n.value = 11 + 0.5 * Math.sin(t * 0.35);
          m.u.z.value = 0.35 * Math.sin(t * 0.5);
          // 먼지가 쏟아지듯 곧게 떨어진다
          if (Math.random() < dr * 26 * a) PA.emit({ pos: regionPoint(sd, 1.4 + Math.random() * 1.2), vel: V3(0, -3.2, 0), age: 0, life: 0.42, c1: C(1.3, 1.1, 0.8), size: 0.018, stretch: 0.09 });
        },
        dispose() {
          disposeTree(m);
        },
      };
    });
  FIELD_ARRIVE.gravity = async sd => {
    const { c } = fieldRegion(sd);
    Sfx.quake(1);
    Snd.stone(1);
    crack(c, 4.6);
    ringFlash(c, 8, 1200, 1.2);
    await wait(500);
  };
  RareStage.arrivals.newton = shutters;
  CHOREO.newton = { basic: fallingBead, skill: fallingUp, ult: moonfall };
  FOLLOW.gravity = weightless;

